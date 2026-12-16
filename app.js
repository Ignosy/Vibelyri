const $ = (id) => document.getElementById(id);
const audio = $('audio');
let lyricRows = [];
let selectedTrack = null;
let objectUrl = null;
let isSeeking = false;
let audioContext = null, audioAnalyser = null, audioSourceNode = null, audioAnalysisFrame = 0;
function startAudioReactivity() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      audioContext = new AudioContextClass();
      audioAnalyser = audioContext.createAnalyser();
      audioAnalyser.fftSize = 1024;
      audioAnalyser.smoothingTimeConstant = .78;
      audioSourceNode = audioContext.createMediaElementSource(audio);
      audioSourceNode.connect(audioAnalyser);
      audioAnalyser.connect(audioContext.destination);
    } catch (error) { console.warn('Audio visualizer unavailable:', error); return; }
  }
  audioContext.resume().catch(() => {});
  if (audioAnalysisFrame) cancelAnimationFrame(audioAnalysisFrame);
  const bins = new Uint8Array(audioAnalyser.frequencyBinCount);
  const tick = () => {
    if (!audioAnalyser || audio.paused || audio.ended) { audioAnalysisFrame = 0; return; }
    audioAnalyser.getByteFrequencyData(bins);
    const average = (from,to) => {
      let total=0,count=0;
      for(let i=from;i<Math.min(to,bins.length);i++){total+=bins[i];count++;}
      return count ? total/(count*255) : 0;
    };
    const bass = Math.min(1,average(1,9)*2.1);
    const mids = Math.min(1,average(9,65)*1.8);
    const highs = Math.min(1,average(65,220)*2.2);
    const stage = document.querySelector('.lyrics-panel .lyrics-content');
    if(stage) {
      stage.style.setProperty('--audio-bass',bass.toFixed(3));
      stage.style.setProperty('--audio-mids',mids.toFixed(3));
      stage.style.setProperty('--audio-highs',highs.toFixed(3));
      stage.style.setProperty('--audio-pulse',Math.min(1,bass*.72+mids*.18+highs*.1).toFixed(3));
    }
    audioAnalysisFrame=requestAnimationFrame(tick);
  };
  audioAnalysisFrame=requestAnimationFrame(tick);
}


// Optional desktop workaround: analyse audio captured from a shared browser tab/window.
let capturedAudioStream = null;
let capturedAudioContext = null;
let capturedAudioAnalyser = null;
let capturedAudioFrame = 0;
async function startSpotifyTabCapture() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    setCaptureStatus('Ta przeglądarka nie obsługuje przechwytywania dźwięku karty.');
    return;
  }
  try {
    stopSpotifyTabCapture(false);
    setCaptureStatus('Wybierz kartę Vibelyri i zaznacz udostępnianie dźwięku…');
    capturedAudioStream = await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
    const audioTracks = capturedAudioStream.getAudioTracks();
    if (!audioTracks.length) {
      stopSpotifyTabCapture(false);
      setCaptureStatus('Nie otrzymano dźwięku. Wybierz kartę przeglądarki i włącz udostępnianie audio.');
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    capturedAudioContext = new AudioContextClass();
    capturedAudioAnalyser = capturedAudioContext.createAnalyser();
    capturedAudioAnalyser.fftSize = 1024;
    capturedAudioAnalyser.smoothingTimeConstant = .78;
    capturedAudioContext.createMediaStreamSource(capturedAudioStream).connect(capturedAudioAnalyser);
    await capturedAudioContext.resume();
    const bins = new Uint8Array(capturedAudioAnalyser.frequencyBinCount);
    const stage = document.querySelector('.lyrics-panel .lyrics-content');
    const average = (from,to) => {
      let total=0,count=0;
      for(let i=from;i<Math.min(to,bins.length);i++){total+=bins[i];count++;}
      return count ? total/(count*255) : 0;
    };
    const tick = () => {
      if (!capturedAudioAnalyser || !capturedAudioStream?.getAudioTracks().some(track=>track.readyState==='live')) {
        stopSpotifyTabCapture(false);
        setCaptureStatus('Przechwytywanie zakończone.');
        return;
      }
      capturedAudioAnalyser.getByteFrequencyData(bins);
      const bass=Math.min(1,average(1,9)*2.1);
      const mids=Math.min(1,average(9,65)*1.8);
      const highs=Math.min(1,average(65,220)*2.2);
      if(stage) {
        stage.style.setProperty('--audio-bass',bass.toFixed(3));
        stage.style.setProperty('--audio-mids',mids.toFixed(3));
        stage.style.setProperty('--audio-highs',highs.toFixed(3));
        stage.style.setProperty('--audio-pulse',Math.min(1,bass*.72+mids*.18+highs*.1).toFixed(3));
      }
      capturedAudioFrame=requestAnimationFrame(tick);
    };
    capturedAudioStream.getTracks().forEach(track=>track.addEventListener('ended',()=> {
      stopSpotifyTabCapture(false);
      setCaptureStatus('Przechwytywanie zatrzymane.');
    },{once:true}));
    setCaptureStatus('DŹWIĘK PRZECHWYTYWANY · LIVE');
    tick();
  } catch(error) {
    stopSpotifyTabCapture(false);
    setCaptureStatus(error?.name==='NotAllowedError' ? 'Nie udzielono zgody na przechwytywanie.' : 'Nie udało się przechwycić dźwięku.');
  }
}
function stopSpotifyTabCapture(updateStatus=true) {
  if(capturedAudioFrame) cancelAnimationFrame(capturedAudioFrame);
  capturedAudioFrame=0;
  if(capturedAudioStream) capturedAudioStream.getTracks().forEach(track=>track.stop());
  capturedAudioStream=null;
  if(capturedAudioContext) capturedAudioContext.close().catch(()=>{});
  capturedAudioContext=null;
  capturedAudioAnalyser=null;
  if(updateStatus) setCaptureStatus('Przechwytywanie wyłączone.');
}
function setCaptureStatus(message) {
  const el=$('audioCaptureStatus');
  if(el) el.textContent=message;
}

function timeLabel(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
function setStatus(text) { $('syncTag').textContent = text; }
let activeLyricStyle = 'bloom';
let activeLyricPalette = 'white';
let lyricOrientation = 'bottom';
let lyricRainEnabled = false;
const lyricStyleNames = {
 bloom:'01 · BLOOM',spotlight:'02 · SPOTLIGHT',drift:'03 · DRIFT',echo:'04 · ECHO',
 slide:'06 · EMBER',stack:'07 · DOUBLE',splitmotion:'08 · FLARE',zoom:'09 · IMPACT',blur:'10 · GHOST',
 mirror:'11 · REFLECT',oversize:'12 · HEADLINE',rise:'13 · SPARK',cinematic:'14 · CINEMATIC',reference:'15 · SOFT FOCUS',gold:'16 · GOLD',cyan:'17 · CYAN'
};
const lyricStyleDefaults = {
 bloom:{size:110,speed:.55,glow:22,color:'#ffffff'},spotlight:{size:110,speed:.55,glow:18,color:'#ffffff'},
 drift:{size:104,speed:.8,glow:14,color:'#ffffff'},echo:{size:104,speed:.65,glow:20,color:'#ffffff'},
 slide:{size:116,speed:.55,glow:20,color:'#ff8245'},
 stack:{size:112,speed:.55,glow:18,color:'#ff9455'},splitmotion:{size:112,speed:.5,glow:18,color:'#ff8245'},
 zoom:{size:124,speed:.42,glow:28,color:'#ff9b55'},blur:{size:112,speed:.7,glow:18,color:'#ff744d'},
 mirror:{size:112,speed:.65,glow:18,color:'#ff8a55'},oversize:{size:132,speed:.5,glow:16,color:'#ff7845'},
 rise:{size:112,speed:.6,glow:22,color:'#ffad52'},cinematic:{size:128,speed:.62,glow:30,color:'#ff3e1f'},reference:{size:154,speed:.72,glow:12,color:'#d9c6e8',background:'#b69b68'},
 gold:{size:132,speed:.62,glow:22,color:'#f2d69a',background:'#b98a42',backgroundBase:'#090807',backgroundSecondary:'#b88b4d',backgroundLavender:'#d0b77e'},
 cyan:{size:126,speed:.48,glow:28,color:'#e6fbff',background:'#2b9db2',backgroundBase:'#050b10',backgroundSecondary:'#42b8d0',backgroundLavender:'#a6e9f2'}
};
let lyricStyleEdits = {};
try { lyricStyleEdits = JSON.parse(localStorage.getItem('vibelyri-style-edits') || '{}') || {}; } catch { lyricStyleEdits = {}; }
const lyricBackgroundDefaults = {backgroundBase:'#08090d',background:'#b9a36e',backgroundSecondary:'#9bb8a9',backgroundLavender:'#b8a5c9',backgroundIntensity:72,backgroundBlur:42,backgroundMotion:14};
function getLyricStyleEdit(style = activeLyricStyle) {
 return {...lyricBackgroundDefaults,...(lyricStyleDefaults[style] || lyricStyleDefaults.bloom), ...(lyricStyleEdits[style] || {})};
}
function applyLyricStyleEditor() {
 const panel=document.querySelector('.lyrics-panel'), edit=getLyricStyleEdit();
 if(panel) {
  panel.style.setProperty('--custom-word-size',edit.size+'px');
  panel.style.setProperty('--custom-animation-duration',edit.speed+'s');
  panel.style.setProperty('--custom-glow',edit.glow+'px');
  panel.style.setProperty('--custom-word-color',edit.color);
  panel.style.setProperty('--user-text-color',edit.color);
  panel.style.setProperty('--user-glow-color',edit.color);
  panel.style.setProperty('--user-shadow-color',edit.color);
  panel.style.setProperty('--user-accent-color',edit.color);
 }
 if($('styleEditorName')) $('styleEditorName').textContent=lyricStyleNames[activeLyricStyle] || activeLyricStyle;
 const controls=[['styleSize','size','styleSizeValue',v=>v+' px'],['styleSpeed','speed','styleSpeedValue',v=>Number(v).toFixed(2).replace('.',',')+' s'],['styleGlow','glow','styleGlowValue',v=>String(v)]];
 controls.forEach(([id,key,value,format])=>{if($(id)) $(id).value=edit[key];if($(value)) $(value).textContent=format(edit[key]);});
 if($('styleColor')) $('styleColor').value=edit.color;
 if($('styleBackgroundColor')) $('styleBackgroundColor').value=edit.background || '#b9a36e';
 if($('styleBackgroundBase')) $('styleBackgroundBase').value=edit.backgroundBase || '#08090d';
 if($('styleBackgroundSecondary')) $('styleBackgroundSecondary').value=edit.backgroundSecondary || '#9bb8a9';
 if($('styleBackgroundLavender')) $('styleBackgroundLavender').value=edit.backgroundLavender || '#b8a5c9';
 if($('styleBackgroundIntensity')) $('styleBackgroundIntensity').value=edit.backgroundIntensity ?? 72;
 if($('styleBackgroundBlur')) $('styleBackgroundBlur').value=edit.backgroundBlur ?? 42;
 if($('styleBackgroundMotion')) $('styleBackgroundMotion').value=edit.backgroundMotion ?? 14;
 if($('styleBackgroundIntensityValue')) $('styleBackgroundIntensityValue').textContent=(edit.backgroundIntensity ?? 72)+'%';
 if($('styleBackgroundBlurValue')) $('styleBackgroundBlurValue').textContent=(edit.backgroundBlur ?? 42)+' px';
 if($('styleBackgroundMotionValue')) $('styleBackgroundMotionValue').textContent=(edit.backgroundMotion ?? 14)+' s';
 if(panel) {
  panel.style.setProperty('--custom-bg-accent',edit.background || '#b9a36e');
  panel.style.setProperty('--custom-bg-base',edit.backgroundBase || '#08090d');
  panel.style.setProperty('--custom-bg-secondary',edit.backgroundSecondary || '#9bb8a9');
  panel.style.setProperty('--custom-bg-lavender',edit.backgroundLavender || '#b8a5c9');
  panel.style.setProperty('--custom-bg-intensity',String((edit.backgroundIntensity ?? 72)/100));
  panel.style.setProperty('--custom-bg-blur',(edit.backgroundBlur ?? 42)+'px');
  panel.style.setProperty('--custom-bg-motion',(edit.backgroundMotion ?? 14)+'s');
 }
}
function saveLyricStyleEdit(key,value) {
 lyricStyleEdits[activeLyricStyle]={...getLyricStyleEdit(),[key]:value};
 try {localStorage.setItem('vibelyri-style-edits',JSON.stringify(lyricStyleEdits));} catch {}
 applyLyricStyleEditor();
 const now=selectedTrack?.spotifyUri ? (spotifyPositionMs+(spotifyIsPlaying?Date.now()-spotifyPositionAt:0))/1000 : audio.currentTime;
 updateLyricsAt(now);
}

function applyLyricStyle(style) {
  const allowed = ['bloom','spotlight','drift','echo','slide','stack','splitmotion','zoom','blur','mirror','oversize','rise','cinematic','reference','gold','cyan'];
  if (!allowed.includes(style)) return;
  activeLyricStyle = style;
  const panel = document.querySelector('.lyrics-panel');
  if (panel) panel.dataset.style = style;
  applyLyricStyleEditor();
  document.querySelectorAll('[data-lyric-style]').forEach(button => {
    const selected = button.dataset.lyricStyle === style;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  updateLyricsAt(selectedTrack?.spotifyUri ? (spotifyPositionMs + (spotifyIsPlaying ? Date.now() - spotifyPositionAt : 0)) / 1000 : audio.currentTime);
}
function applyLyricPalette(palette) {
  const allowed = ['white','orchid','jade','orange','yellow','green','magenta','gold'];
  if (!allowed.includes(palette)) return;
  activeLyricPalette = palette;
  const panel = document.querySelector('.lyrics-panel');
  if (panel) {
    panel.dataset.palette = palette;
    const colors = {white:'#ffffff',orchid:'#dfc7ff',jade:'#b5ffe9',orange:'#ffd0a8',yellow:'#fff5a8',green:'#d8ffd2',magenta:'#ffb6e8',gold:'#ffe2a1'};
    const color = colors[palette];
    ['--user-text-color','--user-glow-color','--user-shadow-color','--user-accent-color','--custom-word-color'].forEach(name => panel.style.setProperty(name,color));
  }
  document.querySelectorAll('[data-lyric-palette]').forEach(button => {
    const selected = button.dataset.lyricPalette === palette;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}
function applyLyricOrientation(orientation) {
  if (!['right','bottom'].includes(orientation)) return;
  lyricOrientation = orientation;
  const panel = document.querySelector('.lyrics-panel');
  if (panel) panel.dataset.orientation = orientation;
  document.querySelectorAll('[data-lyric-orientation]').forEach(button => {
    const selected = button.dataset.lyricOrientation === orientation;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}
function applyLyricRain(enabled) {
  lyricRainEnabled = Boolean(enabled);
  const panel = document.querySelector('.lyrics-panel');
  if (panel) panel.classList.toggle('rain-enabled', lyricRainEnabled);
  const toggle = document.getElementById('lyricRainToggle');
  if (toggle) {
    toggle.classList.toggle('selected', lyricRainEnabled);
    toggle.setAttribute('aria-pressed', String(lyricRainEnabled));
    const label = toggle.querySelector('span:nth-child(2)');
    if (label) label.textContent = lyricRainEnabled ? 'Rain on' : 'Rain off';
  }
}
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function estimateWordTimings(lines, durationSeconds) {
  const rows = (lines || []).map(row => ({...row}));
  const duration = Number(durationSeconds);
  const timedIndexes = rows.map((row, i) => row.time != null && Number.isFinite(Number(row.time)) ? i : -1).filter(i => i >= 0);
  if (!timedIndexes.length && Number.isFinite(duration) && duration > 0) {
    const weights = rows.map(row => Math.max(1, (String(row.text || '').match(/\S+/g) || []).length));
    const total = weights.reduce((sum, n) => sum + n, 0) || 1;
    let consumed = 0;
    rows.forEach((row, i) => {
      row.time = duration * consumed / total;
      row._estimatedEnd = duration * (consumed + weights[i]) / total;
      consumed += weights[i];
    });
  }
  return rows.map((row, index) => {
    const words = String(row.text || '').match(/\S+/g) || [];
    if (!words.length || row.time == null) return {...row, words: []};
    const start = Number(row.time);
    const nextTimed = rows.slice(index + 1).find(item => item.time != null);
    const end = Number.isFinite(Number(row._estimatedEnd))
      ? Number(row._estimatedEnd)
      : nextTimed ? Number(nextTimed.time)
      : Number.isFinite(duration) && duration > start ? duration
      : start + Math.max(2, words.length * 0.32);
    const span = Math.max(0.25, end - start);
    if (Array.isArray(row.words) && row.words.length && row.words.every(w => Number.isFinite(Number(w.time)))) {
      return {...row, words: row.words.map(w => ({text: w.text, time: Number(w.time)})), wordTimingExact: true};
    }
    const weights = words.map(word => Math.max(1, word.replace(/[^\p{L}\p{N}]/gu, '').length) + (/[.!?,;:]$/.test(word) ? 1.4 : 0));
    const total = weights.reduce((sum, n) => sum + n, 0) || 1;
    let elapsed = 0;
    const timedWords = words.map((word, i) => {
      const result = {text: word, time: start + span * elapsed / total};
      elapsed += weights[i];
      return result;
    });
    return {...row, words: timedWords, wordTimingExact: false};
  });
}
function renderLyrics(lines, synced) {
  lyricRows = (lines || []).map(row => ({...row}));
  const durationForWords = Number(selectedTrack?.duration) || Number(spotifyDurationMs) / 1000 || (Number.isFinite(audio.duration) ? audio.duration : 0);
  const hasLineTimes = lyricRows.some(row => row.time != null);
  const hasExactWords = lyricRows.some(row => row.words?.length && row.wordTimingExact);
  lyricRows = estimateWordTimings(lyricRows, durationForWords);
  const hasWordTimes = lyricRows.some(row => row.words?.length);
  const host = $('lyrics');
  if (!lyricRows.length) {
    host.innerHTML = '<div class="empty-lyrics"><div class="wave">〰</div><strong>Nie znaleziono tekstu.</strong><p>Spróbuj innej wersji utworu lub dodaj plik LRC w kolejnej aktualizacji.</p></div>';
    setStatus('NO LYRICS'); $('syncInfo').textContent = 'Brak tekstu'; return;
  }
  host.innerHTML = lyricRows.map((row, i) => {
    const sourceWords = row.words?.length ? row.words :
      (String(row.text || '').match(/\S+/g) || []).map((text, wi) => ({text, time: row.time ?? null, _index: wi}));
    let inAside = false;
    let asideGroup = -1;
    const tokens = sourceWords.map((word, wi) => {
      const raw = String(word.text ?? '');
      const opens = (raw.match(/\(/g) || []).length;
      const closes = (raw.match(/\)/g) || []).length;
      const aside = inAside || opens > 0;
      if (opens > 0 && !inAside) asideGroup++;
      const clean = raw.replace(/[()]/g, '');
      const token = {text: clean, time: word.time, index: word._index ?? wi, aside, group: aside ? asideGroup : -1};
      if (opens > closes) inAside = true;
      else if (closes > 0) inAside = false;
      return token;
    }).filter(token => token.text);
    const main = [];
    const asideGroups = [];
    let currentGroup = null;
    tokens.forEach(token => {
      const wordHTML = '<span class="lyric-word' + (token.aside ? ' lyric-aside-word' : '') +
        '" data-word-index="' + token.index + '"' +
        (token.time != null ? ' data-word-time="' + Number(token.time) + '"' : '') +
        '>' + escapeHTML(token.text) + '</span>';
      if (!token.aside) {
        currentGroup = null;
        main.push(wordHTML);
      } else {
        if (!currentGroup || currentGroup.id !== token.group) {
          currentGroup = {id: token.group, words: []};
          asideGroups.push(currentGroup);
        }
        currentGroup.words.push(wordHTML);
      }
    });
    const mainHTML = '<span class="lyric-main">' + main.join(' ') + '</span>';
    const asideHTML = asideGroups.length
      ? '<span class="lyric-aside-layer">' + asideGroups.map((group, gi) =>
          '<span class="lyric-aside-group" data-aside-slot="' + gi + '">' + group.words.join(' ') + '</span>'
        ).join('') + '</span>'
      : '';
    return '<div class="lyric-line' + (asideGroups.length ? ' has-aside' : '') +
      '" data-index="' + i + '"' + (row.time != null ? ' data-time="' + row.time + '"' : '') +
      '>' + mainHTML + asideHTML + '</div>';
  }).join('');
  host.querySelectorAll('.lyric-line').forEach(el => el.addEventListener('click', async event => {
    const row = lyricRows[Number(el.dataset.index)];
    const wordEl = event.target.closest('.lyric-word');
    const seekTime = wordEl ? Number(wordEl.dataset.wordTime) : row?.time;
    if (!row || !Number.isFinite(seekTime)) return;
    if (selectedTrack?.spotifyUri) {
      try { await spotifyApi('/me/player/seek?position_ms=' + Math.round(seekTime * 1000), {method:'PUT'}); }
      catch (error) { spotifyMessage('Nie udało się przeskoczyć do tekstu: ' + error.message); }
    } else if (Number.isFinite(audio.duration)) {
      audio.currentTime = seekTime;
    }
  }));
  setStatus(hasWordTimes ? 'WORD SYNC' : 'PLAIN LYRICS');
  $('syncInfo').textContent = hasExactWords ? 'Dokładna synchronizacja słów' : hasWordTimes ? (hasLineTimes ? 'Słowa szacowane na podstawie timestampów linijek' : 'Słowa rozłożone w czasie utworu, synchronizacja przybliżona') : 'Brak danych do synchronizacji';
}
function parseLRC(lrc) {
  const out = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const matches = [...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const text = raw.replace(/\[[^\]]+\]/g, '').trim();
    if (!text) continue;
    for (const m of matches) {
      const fraction = m[3] ? Number(`0.${m[3].padEnd(3,'0')}`) : 0;
      out.push({time: Number(m[1]) * 60 + Number(m[2]) + fraction, text});
    }
  }
  return out.sort((a,b) => a.time - b.time);
}
function displayTrack(track) {
  selectedTrack = track;
  $('trackTitle').textContent = track.trackName || track.name || 'Nieznany utwór';
  $('trackArtist').textContent = track.artistName || track.artist || 'Nieznany wykonawca';
  $('cover').textContent = '♫';
  $('cover').style.background = 'linear-gradient(135deg,#4c3679,#176b70)';
}
async function searchLrclib(query) {
  const response = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`);
  if (!response.ok) throw new Error('LRCLIB chwilowo nie odpowiada.');
  return response.json();
}

let automaticLyricsRequest = 0;
function normalizeMatch(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
}
async function autoSelectLyricsForSpotify(track) {
  const requestId = ++automaticLyricsRequest;
  const title = track.name || track.trackName || '';
  const artists = (track.artists || []).map(a => a.name).join(', ') || track.artistName || '';
  const titleKey = normalizeMatch(title);
  const artistKey = normalizeMatch(artists);
  if (!titleKey || !artistKey) return;

  $('results').innerHTML = '<p class="hint">Automatycznie dopasowuję tekst do utworu…</p>';
  renderLyrics([], false);
  $('lyrics').innerHTML = '<div class="empty-lyrics"><div class="wave">〰</div><strong>Szukam tekstu…</strong><p>Vibelyri dobiera wersję pasującą do aktualnego utworu.</p></div>';
  try {
    const matches = await searchLrclib(title + ' ' + artists);
    if (requestId !== automaticLyricsRequest || selectedTrack?.spotifyUri !== (track.uri || 'spotify:track:' + track.id)) return;

    const ranked = matches.map(item => {
      const itemTitle = normalizeMatch(item.trackName);
      const itemArtist = normalizeMatch(item.artistName);
      const titleExact = itemTitle === titleKey;
      const titleContains = itemTitle.includes(titleKey) || titleKey.includes(itemTitle);
      const artistExact = itemArtist === artistKey;
      const artistContains = itemArtist.includes(artistKey) || artistKey.includes(itemArtist);
      const firstArtist = normalizeMatch((track.artists || [])[0]?.name || '');
      const artistFirstMatch = firstArtist && (itemArtist.includes(firstArtist) || firstArtist.includes(itemArtist));
      const durationDiff = Number.isFinite(Number(item.duration)) && Number.isFinite(Number(track.duration_ms))
        ? Math.abs(Number(item.duration) - Number(track.duration_ms) / 1000) : Infinity;
      let score = titleExact ? 100 : titleContains ? 35 : 0;
      score += artistExact ? 60 : artistContains || artistFirstMatch ? 30 : 0;
      if (durationDiff <= 3) score += 20;
      else if (durationDiff <= 8) score += 10;
      if (item.syncedLyrics) score += 8;
      return { item, score, titleExact, artistExact, artistFirstMatch, durationDiff };
    }).filter(x => x.titleExact && (x.artistExact || x.artistFirstMatch))
      .sort((a,b) => b.score - a.score);

    if (requestId !== automaticLyricsRequest) return;
    const best = ranked[0]?.item;
    if (!best) {
      $('results').innerHTML = '<p class="hint">Nie znaleziono pewnie dopasowanego tekstu dla tego utworu. Vibelyri nie wyświetli tekstu do innej piosenki.</p>';
      $('syncInfo').textContent = 'Brak dopasowanego tekstu';
      return;
    }
    const synced = best.syncedLyrics ? parseLRC(best.syncedLyrics) : [];
    const plain = (best.plainLyrics || '').split(/\r?\n/).filter(Boolean).map(text => ({time:null,text}));
    const lines = synced.length ? synced : plain;
    displayTrack({...best, spotifyUri:track.uri || 'spotify:track:' + track.id});
    renderLyrics(lines, Boolean(synced.length));
    $('results').innerHTML = '<p class="hint">Automatycznie wybrano tekst: ' + escapeHTML(best.trackName) + ' · ' + escapeHTML(best.artistName) + (synced.length ? ' · synchronizowany' : ' · bez timestampów') + '</p>';
  } catch (error) {
    if (requestId !== automaticLyricsRequest) return;
    $('results').innerHTML = '<p class="hint">Nie udało się automatycznie pobrać tekstu: ' + escapeHTML(error.message) + '</p>';
    $('syncInfo').textContent = 'Nie udało się pobrać tekstu';
  }
}

// Kolejne zapytania pomagają znaleźć wersje, gdy pełna fraza nie daje wyników.
// Nowe źródła można dopinać jako osobne adaptery po uzyskaniu oficjalnego dostępu i praw.
async function searchLyrics() {
  const q = $('trackSearch').value.trim();
  if (!q) { $('trackSearch').focus(); return; }
  $('searchBtn').disabled = true; $('searchBtn').textContent = 'Szukam…';
  $('results').innerHTML = '<p class="hint">Przeszukuję LRCLIB i sprawdzam alternatywne warianty zapytania…</p>';
  try {
    const queries = [q];
    const split = q.split(/\s+-\s+|\s+by\s+/i).map(x => x.trim()).filter(Boolean);
    if (split.length > 1) {
      queries.push(split[0]);
      queries.push(split.slice(1).join(' '));
    }
    const words = q.split(/\s+/).filter(Boolean);
    if (words.length >= 3) queries.push(words.slice(0, 2).join(' '));

    const uniqueQueries = [...new Set(queries)].slice(0, 4);
    const found = new Map();
    const errors = [];
    for (const query of uniqueQueries) {
      try {
        const items = await searchLrclib(query);
        for (const track of items) {
          const key = track.id ?? `${track.trackName}| ${track.artistName}|${track.duration}`.toLowerCase();
          if (!found.has(key)) found.set(key, track);
        }
        if (found.size >= 12) break;
      } catch (error) { errors.push(error); }
    }

    const data = [...found.values()];
    $('results').innerHTML = '';
    if (!data.length) {
      $('results').innerHTML = '<p class="hint">Nie znaleziono tekstu w LRCLIB. Możesz spróbować pełnego tytułu i wykonawcy. Dodatkowe katalogi będą dostępne po uzyskaniu oficjalnego dostępu i odpowiednich licencji.</p>';
      return;
    }
    const note = document.createElement('p');
    note.className = 'hint';
    note.textContent = `Znaleziono ${data.length} pasujących wersji · źródło: LRCLIB`;
    $('results').appendChild(note);
    data.slice(0, 12).forEach(track => {
      const btn = document.createElement('button');
      btn.className = 'result-item';
      const hasSynced = Boolean(track.syncedLyrics);
      btn.innerHTML = `<span><strong>${escapeHTML(track.trackName)}</strong><span>${escapeHTML(track.artistName)} · ${escapeHTML(track.albumName || 'Album nieznany')}</span></span><em>${hasSynced ? 'SYNCED' : 'PLAIN'} · LRCLIB</em>`;
      btn.addEventListener('click', () => {
        displayTrack({...track, spotifyUri:selectedTrack?.spotifyUri});
        const lines = track.syncedLyrics ? parseLRC(track.syncedLyrics) : (track.plainLyrics || '').split(/\r?\n/).filter(Boolean).map(text => ({time:null,text}));
        renderLyrics(lines, Boolean(track.syncedLyrics && lines.length));
        $('results').innerHTML = `<p class="hint">Wybrano: ${escapeHTML(track.trackName)} · ${escapeHTML(track.artistName)} · tekst z LRCLIB</p>`;
      });
      $('results').appendChild(btn);
    });
  } catch (error) {
    $('results').innerHTML = `<p class="hint">${escapeHTML(error.message)} Sprawdź połączenie internetowe.</p>`;
  } finally {
    $('searchBtn').disabled = false; $('searchBtn').textContent = 'Szukaj';
  }
}
$('searchBtn').addEventListener('click', searchLyrics);
$('trackSearch').addEventListener('keydown', e => { if (e.key === 'Enter') searchLyrics(); });
$('chooseFile').addEventListener('click', () => $('audioFile').click());
$('audioFile').addEventListener('change', e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  audio.src = objectUrl; audio.load();
  $('trackTitle').textContent = file.name.replace(/\.[^.]+$/, '');
  $('trackArtist').textContent = 'Plik lokalny · Twoje urządzenie';
  $('cover').textContent = '♫';
  setStatus('LOCAL AUDIO');
  $('syncInfo').textContent = 'Odtwarzanie lokalnego pliku';
});
$('dropZone').addEventListener('dragover', e => { e.preventDefault(); $('dropZone').classList.add('dragging'); });
$('dropZone').addEventListener('dragleave', () => $('dropZone').classList.remove('dragging'));
$('dropZone').addEventListener('drop', e => {
  e.preventDefault(); $('dropZone').classList.remove('dragging');
  const file = [...e.dataTransfer.files].find(f => f.type.startsWith('audio/'));
  if (!file) return;
  const transfer = new DataTransfer(); transfer.items.add(file); $('audioFile').files = transfer.files;
  $('audioFile').dispatchEvent(new Event('change'));
});
$('playBtn').addEventListener('click', async () => {
  if (!audio.src) { $('audioFile').click(); return; }
  if (audio.paused) { try { await audio.play(); } catch {} } else audio.pause();
});
audio.addEventListener('play', () => { $('playBtn').textContent = 'Ⅱ'; startAudioReactivity(); });
audio.addEventListener('pause', () => { if(audioAnalysisFrame) cancelAnimationFrame(audioAnalysisFrame); audioAnalysisFrame=0; });
audio.addEventListener('ended', () => { if(audioAnalysisFrame) cancelAnimationFrame(audioAnalysisFrame); audioAnalysisFrame=0; });
audio.addEventListener('pause', () => $('playBtn').textContent = '▶');
audio.addEventListener('loadedmetadata', () => $('duration').textContent = timeLabel(audio.duration));
function updateLyricsAt(seconds) {
  if (!lyricRows.length || !lyricRows.some(row => row.time != null) || !Number.isFinite(seconds)) return;
  let active = -1;
  for (let i=0; i<lyricRows.length; i++) { if (lyricRows[i].time != null && lyricRows[i].time <= seconds) active = i; else if (lyricRows[i].time != null) break; }
  document.querySelectorAll('.lyric-line').forEach((el,i) => el.classList.toggle('active', i === active));
  const activeLine = lyricRows[active];
  let activeWordIndex = -1;
  if (activeLine?.words?.length) {
    for (let i = 0; i < activeLine.words.length; i++) {
      if (Number(activeLine.words[i].time) <= seconds) activeWordIndex = i;
      else break;
    }
  }
  const nextWord = active >= 0 && activeWordIndex >= 0
    ? document.querySelector('.lyric-line[data-index="' + active + '"] .lyric-word[data-word-index="' + activeWordIndex + '"]')
    : null;
  const previousWord = document.querySelector('.lyric-word.current-word');
  if (previousWord && previousWord !== nextWord) {
    const leavingWord = previousWord.cloneNode(true);
    leavingWord.classList.remove('current-word','active-word');
    leavingWord.classList.add('word-leaving');
    leavingWord.removeAttribute('data-word-index');
    previousWord.classList.remove('current-word','active-word');
    const stage = previousWord.closest('.lyrics-content');
    if (stage) {
      stage.appendChild(leavingWord);
      leavingWord.addEventListener('animationend', () => leavingWord.remove(), {once:true});
    }
  }
  document.querySelectorAll('.lyric-word').forEach(el => {
    const rowIndex = Number(el.closest('.lyric-line')?.dataset.index);
    const wordIndex = Number(el.dataset.wordIndex);
    const current = rowIndex === active && wordIndex === activeWordIndex;
    el.classList.toggle('active-word', current);
    el.classList.toggle('current-word', current);
    if (current) {
      const word = activeLine.words[wordIndex]?.text || '';
      const allWords = lyricRows.flatMap((row, ri) => (row.words || []).map((item, wi) => ({text:item.text, row:ri, index:wi})));
      const flatIndex = allWords.findIndex(item => item.row === rowIndex && item.index === wordIndex);
      const referencePath = ['right','left','right','right','right','left','left','left','right','right','right','left','left'];
      const slotPosition = index => index >= 0 ? referencePath[index % referencePath.length] : 'center';
      el.dataset.previous = flatIndex > 0 ? allWords[flatIndex - 1].text : '';
      el.dataset.next = flatIndex >= 0 && flatIndex < allWords.length - 1 ? allWords[flatIndex + 1].text : '';
      el.dataset.previousPosition = slotPosition(flatIndex - 1);
      el.dataset.nextPosition = slotPosition(flatIndex + 1);
      el.dataset.marker = flatIndex >= 0 && (flatIndex % 5 === 0 || flatIndex % 7 === 0) ? 'true' : 'false';
      if (activeLyricStyle === 'reference' && el.dataset.stepIndex !== String(flatIndex)) {
        el.dataset.stepIndex = String(flatIndex);
        el.classList.remove('reference-step');
        void el.offsetWidth;
        el.classList.add('reference-step');
      }
      const area = el.closest('.lyrics-content');
      const available = Math.max(180, (area?.clientWidth || 320) - 48);
      const sizeFactor = 0.58;
      const maxSize = 190;
      const estimated = Math.min(maxSize, Math.max(46, available / Math.max(2.4, word.length * sizeFactor)));
      el.style.setProperty('--word-size', estimated + 'px');
      el.dataset.echo = word;
      el.dataset.word = word;
      const alternating = wordIndex % 2 === 0;
      el.dataset.wordPosition = ['drift','slide'].includes(activeLyricStyle) ? (alternating ? 'left' : 'right')
        : ['stack'].includes(activeLyricStyle) ? (alternating ? 'top' : 'bottom')
        : activeLyricStyle === 'echo' ? (alternating ? 'upper' : 'lower')
        : activeLyricStyle === 'mirror' ? (alternating ? 'normal' : 'flipped')
        : activeLyricStyle === 'splitmotion' ? (alternating ? 'split-left' : 'split-right')
        : activeLyricStyle === 'reference' ? (['right','left','right','right','right','left','left','left','right','right','right','left','left'][flatIndex % 13])
        : 'center';
    }
  });
  // Celowo bez scrollIntoView: synchronizacja tekstu nie może przesuwać całej strony.
}
audio.addEventListener('timeupdate', () => {
  $('currentTime').textContent = timeLabel(audio.currentTime);
  if (!isSeeking && Number.isFinite(audio.duration) && audio.duration > 0) $('seek').value = Math.round(audio.currentTime / audio.duration * 1000);
  updateLyricsAt(audio.currentTime);
});
$('seek').addEventListener('input', () => { isSeeking = true; });
$('seek').addEventListener('change', async e => { const ratio = Number(e.target.value) / 1000; if (selectedTrack?.spotifyUri) { try { await spotifyApi('/me/player/seek?position_ms=' + Math.round(ratio * (spotifyDurationMs || 0)), {method:'PUT'}); } catch (error) { spotifyMessage('Nie udało się przewinąć utworu: ' + error.message); } } else if (Number.isFinite(audio.duration)) { audio.currentTime = ratio * audio.duration; } isSeeking = false; });
$('volume').addEventListener('input', e => audio.volume = Number(e.target.value));
$('backBtn').addEventListener('click', () => audio.currentTime = Math.max(0, audio.currentTime - 10));
$('forwardBtn').addEventListener('click', () => { if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, audio.currentTime + 10); });
$('clearBtn').addEventListener('click', () => {
  audio.pause(); audio.removeAttribute('src'); audio.load();
  if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = null;
  lyricRows = []; selectedTrack = null;
  $('trackTitle').textContent = 'Wybierz swój utwór'; $('trackArtist').textContent = 'Twoja muzyka czeka';
  $('currentTime').textContent = '0:00'; $('duration').textContent = '0:00'; $('seek').value = 0;
  renderLyrics([], false);
  $('lyrics').innerHTML = '<div class="empty-lyrics"><div class="wave">〰</div><strong>Words will find their rhythm.</strong><p>Wyszukaj utwór albo dodaj plik audio i wybierz tekst.</p></div>';
  $('results').innerHTML = ''; setStatus('WAITING'); $('syncInfo').textContent = 'Synchronizacja oczekuje';
});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

/* Spotify OAuth 2.0 Authorization Code with PKCE. No Client Secret belongs in browser code. */
const SPOTIFY_CLIENT_ID = 'b416c0077f774ed9a334bb02fdbb9355';
const SPOTIFY_REDIRECT_URI = 'https://vibely-beryl-six.vercel.app/';
const SPOTIFY_SCOPES = ['user-read-private','user-read-email','user-read-playback-state','user-read-currently-playing','user-modify-playback-state','streaming'].join(' ');
const SPOTIFY_TOKEN_KEY='vibelyri_spotify_tokens', SPOTIFY_VERIFIER_KEY='vibelyri_spotify_verifier', SPOTIFY_STATE_KEY='vibelyri_spotify_state';
let spotifyPlayer=null, spotifyPoller=null, lastSpotifyTrackId=null, spotifyDeviceId=null, spotifyDeviceReadyPromise=null, resolveSpotifyDeviceReady=null;
let spotifyPositionMs=0, spotifyPositionAt=0, spotifyIsPlaying=false, spotifySyncTimer=null, spotifyDurationMs=0;

function spotifyMessage(message){$('spotifyMessage').textContent=message;}
function spotifyTime(ms){return timeLabel((Number(ms)||0)/1000);}
function spotifyRandom(length=64){const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';const bytes=new Uint8Array(length);crypto.getRandomValues(bytes);return [...bytes].map(b=>chars[b%chars.length]).join('');}
function spotifyB64(bytes){let s='';bytes.forEach(b=>s+=String.fromCharCode(b));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function spotifyHash(value){return spotifyB64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));}
function spotifyTokens(){try{const saved=localStorage.getItem(SPOTIFY_TOKEN_KEY);if(saved)return JSON.parse(saved);const legacy=sessionStorage.getItem(SPOTIFY_TOKEN_KEY);if(legacy){localStorage.setItem(SPOTIFY_TOKEN_KEY,legacy);sessionStorage.removeItem(SPOTIFY_TOKEN_KEY);return JSON.parse(legacy);}return null;}catch{return null;}}
function spotifySetConnected(yes){$('spotifyIndicator').textContent=yes?'CONNECTED':'DISCONNECTED';$('spotifyIndicator').classList.toggle('connected',yes);$('spotifyConnect').hidden=yes;$('spotifyDisconnect').hidden=false;}
async function spotifyAuthorize(){
 if(SPOTIFY_CLIENT_ID.startsWith('PASTE_')){spotifyMessage('Konfiguracja wymaga Client ID z Spotify Developer Dashboard. Zobacz instrukcję w README.');return;}
 const verifier=spotifyRandom(96),state=spotifyRandom(32);sessionStorage.setItem(SPOTIFY_VERIFIER_KEY,verifier);sessionStorage.setItem(SPOTIFY_STATE_KEY,state);
 const challenge=await spotifyHash(verifier);
 const params=new URLSearchParams({client_id:SPOTIFY_CLIENT_ID,response_type:'code',redirect_uri:SPOTIFY_REDIRECT_URI,code_challenge_method:'S256',code_challenge:challenge,state,scope:SPOTIFY_SCOPES,show_dialog:'true'});
 location.href='https://accounts.spotify.com/authorize?'+params.toString();
}
async function spotifyExchange(code){
 const verifier=sessionStorage.getItem(SPOTIFY_VERIFIER_KEY);if(!verifier)throw Error('Brakuje PKCE. Rozpocznij logowanie ponownie.');
 const body=new URLSearchParams({client_id:SPOTIFY_CLIENT_ID,grant_type:'authorization_code',code,redirect_uri:SPOTIFY_REDIRECT_URI,code_verifier:verifier});
 const res=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});const data=await res.json();
 if(!res.ok)throw Error(data.error_description||data.error||'Logowanie Spotify nie powiodło się.');
 localStorage.setItem(SPOTIFY_TOKEN_KEY,JSON.stringify({...data,expires_at:Date.now()+data.expires_in*1000}));sessionStorage.removeItem(SPOTIFY_VERIFIER_KEY);sessionStorage.removeItem(SPOTIFY_STATE_KEY);
}
async function spotifyAccess(){
 let t=spotifyTokens();if(!t?.access_token)throw Error('Połącz konto Spotify.');
 if(Date.now()<t.expires_at-60000)return t.access_token;
 if(!t.refresh_token)throw Error('Sesja wygasła. Połącz konto ponownie.');
 const body=new URLSearchParams({client_id:SPOTIFY_CLIENT_ID,grant_type:'refresh_token',refresh_token:t.refresh_token});
 const res=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});const data=await res.json();
 if(!res.ok){localStorage.removeItem(SPOTIFY_TOKEN_KEY);sessionStorage.removeItem(SPOTIFY_TOKEN_KEY);throw Error('Sesja Spotify wygasła. Połącz konto ponownie.');}
 t={...t,...data,expires_at:Date.now()+data.expires_in*1000};localStorage.setItem(SPOTIFY_TOKEN_KEY,JSON.stringify(t));return t.access_token;
}
async function spotifyApi(path,options={}){
 const token=await spotifyAccess();const res=await fetch('https://api.spotify.com/v1'+path,{...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(options.headers||{})}});
 if(res.status===204)return null;const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error?.message||'Spotify API: '+res.status);return data;
}
async function spotifySearch(){
 const q=$('spotifySearch').value.trim();if(!q)return;$('spotifySearchBtn').disabled=true;$('spotifyResults').innerHTML='<p class="hint">Szukam w katalogu Spotify…</p>';
 try{const data=await spotifyApi('/search?'+new URLSearchParams({q,type:'track',limit:'8'}));const tracks=data.tracks?.items||[];$('spotifyResults').innerHTML='';
 if(!tracks.length){$('spotifyResults').innerHTML='<p class="hint">Nie znaleziono utworów.</p>';return;}
 tracks.forEach(track=>{const artist=track.artists.map(a=>a.name).join(', '),btn=document.createElement('button');btn.className='result-item';btn.innerHTML='<span><strong>'+escapeHTML(track.name)+'</strong><span>'+escapeHTML(artist)+' · '+escapeHTML(track.album.name)+'</span></span><em>SPOTIFY</em>';
 btn.addEventListener('click',async()=>{$('trackSearch').value=track.name+' '+artist;displayTrack({trackName:track.name,artistName:artist,spotifyUri:track.uri});searchLyrics();if(track.album.images?.[0]?.url)$('cover').style.backgroundImage='url("'+track.album.images[0].url+'")';try{const deviceId=spotifyDeviceId||await spotifyStartPlayer();await spotifyApi('/me/player/play?device_id='+encodeURIComponent(deviceId),{method:'PUT',body:JSON.stringify({uris:[track.uri]})});spotifyMessage('Odtwarzanie uruchomione w Vibelyri.');}catch(e){spotifyMessage(e.message);}});$('spotifyResults').appendChild(btn);});
 }catch(e){$('spotifyResults').innerHTML='<p class="hint">'+escapeHTML(e.message)+'</p>';}finally{$('spotifySearchBtn').disabled=false;}
}
function spotifyShow(state){
 if(!state?.item){$('spotifyNow').hidden=true;spotifyMessage('Konto połączone. Włącz utwór w Spotify, aby wykryć odtwarzanie.');return;}
 const track=state.item,artist=track.artists?.map(a=>a.name).join(', ')||'';
 spotifyPositionMs=Number(state.progress_ms)||0;
 spotifyPositionAt=Date.now();
 spotifyIsPlaying=Boolean(state.is_playing);
 spotifyDurationMs=Number(track.duration_ms)||0;
 $('spotifyNow').hidden=false;$('spotifyNowTitle').textContent=track.name||'Nieznany utwór';$('spotifyNowArtist').textContent=artist;
 $('spotifyPosition').textContent=spotifyTime(spotifyPositionMs);$('spotifyDuration').textContent=spotifyTime(spotifyDurationMs);$('spotifyProgressBar').style.width=Math.min(100,(spotifyPositionMs/(spotifyDurationMs||1))*100)+'%';
 $('currentTime').textContent=spotifyTime(spotifyPositionMs);$('duration').textContent=spotifyTime(spotifyDurationMs);
 if(!isSeeking && spotifyDurationMs>0)$('seek').value=Math.round(spotifyPositionMs/spotifyDurationMs*1000);
 if(track.id&&track.id!==lastSpotifyTrackId){
  lastSpotifyTrackId=track.id;
  $('trackSearch').value=track.name+' '+artist;
  const spotifyTrack = {id:track.id,uri:track.uri || (track.id ? 'spotify:track:'+track.id : ''),name:track.name,artists:track.artists || artist.split(', ').map(name=>({name})),duration_ms:track.duration_ms};
  displayTrack({trackName:track.name,artistName:artist,spotifyUri:spotifyTrack.uri});
  autoSelectLyricsForSpotify(spotifyTrack);
 }
 updateLyricsAt(spotifyPositionMs/1000);
 spotifyMessage(state.is_playing?'Spotify odtwarza muzykę. Tekst synchronizuje się z pozycją utworu.':'Spotify połączone. Odtwarzanie wstrzymane.');
}
async function spotifyPoll(){try{const state=await spotifyApi('/me/player');if(state)spotifyShow(state);else{$('spotifyNow').hidden=true;spotifyMessage('Konto połączone. Nie wykryto aktywnego odtwarzania.');}}catch(e){spotifyMessage(e.message);}}
async function spotifyStartPlayer(){
 if(spotifyDeviceId)return spotifyDeviceId;
 if(spotifyDeviceReadyPromise)return spotifyDeviceReadyPromise;
 if(!window.Spotify){
  await new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://sdk.scdn.co/spotify-player.js';
   script.onload=resolve;script.onerror=()=>reject(Error('Nie udało się załadować Spotify Web Playback SDK.'));
   window.onSpotifyWebPlaybackSDKReady=resolve;
   document.head.appendChild(script);
  });
 }
 if(!window.Spotify?.Player)throw Error('Spotify Web Playback SDK nie jest dostępny.');
 spotifyDeviceReadyPromise=new Promise((resolve,reject)=>{
  resolveSpotifyDeviceReady=resolve;
  const timeout=setTimeout(()=>{
   spotifyDeviceReadyPromise=null;resolveSpotifyDeviceReady=null;
   reject(Error('Spotify nie udostępniło jeszcze odtwarzacza. Odczekaj chwilę i spróbuj ponownie.'));
  },20000);
  spotifyPlayer=new Spotify.Player({
   name:'Vibelyri Web Player',
   getOAuthToken:async cb=>{try{cb(await spotifyAccess());}catch(e){spotifyMessage(e.message);}},
   volume:0.75
  });
  spotifyPlayer.addListener('ready',async({device_id})=>{
   spotifyDeviceId=device_id;
   try{
    await spotifyApi('/me/player',{method:'PUT',body:JSON.stringify({device_ids:[device_id],play:false})});
    spotifyMessage('Odtwarzacz Vibelyri jest gotowy. Uruchamiam wybrany utwór…');
   }catch(e){spotifyMessage('Odtwarzacz gotowy, ale przełączenie urządzenia nie powiodło się: '+e.message);}
   clearTimeout(timeout);
   if(resolveSpotifyDeviceReady)resolveSpotifyDeviceReady(device_id);
   resolveSpotifyDeviceReady=null;
  });
  spotifyPlayer.addListener('not_ready',()=>spotifyMessage('Odtwarzacz Vibelyri jest chwilowo niedostępny.'));
  spotifyPlayer.addListener('player_state_changed',state=>{
   if(!state)return;
   const t=state.track_window.current_track;
   spotifyShow({item:{id:t.id,name:t.name,artists:t.artists,duration_ms:t.duration_ms},progress_ms:state.position,is_playing:!state.paused});
  });
  spotifyPlayer.addListener('initialization_error',e=>spotifyMessage('Błąd inicjalizacji odtwarzacza: '+e.message));
  spotifyPlayer.addListener('authentication_error',e=>spotifyMessage('Błąd autoryzacji odtwarzacza: '+e.message));
  spotifyPlayer.addListener('account_error',e=>spotifyMessage('Spotify Web Playback SDK wymaga Premium: '+e.message));
  spotifyPlayer.connect().then(connected=>{
   if(!connected && !spotifyDeviceId){
    clearTimeout(timeout);spotifyDeviceReadyPromise=null;resolveSpotifyDeviceReady=null;
    reject(Error('Nie udało się połączyć odtwarzacza Spotify.'));
   }
  }).catch(error=>{
   clearTimeout(timeout);spotifyDeviceReadyPromise=null;resolveSpotifyDeviceReady=null;reject(error);
  });
 });
 return spotifyDeviceReadyPromise;
}
async function spotifyDisconnect(){if(spotifyPoller){clearInterval(spotifyPoller);spotifyPoller=null;}if(spotifySyncTimer){clearInterval(spotifySyncTimer);spotifySyncTimer=null;}spotifyPositionAt=0;spotifyPositionMs=0;spotifyDurationMs=0;spotifyIsPlaying=false;if(spotifyPlayer){try{await spotifyPlayer.disconnect();}catch(e){console.warn('Spotify disconnect:',e);}spotifyPlayer=null;}spotifyDeviceId=null;spotifyDeviceReadyPromise=null;resolveSpotifyDeviceReady=null;localStorage.removeItem(SPOTIFY_TOKEN_KEY);sessionStorage.removeItem(SPOTIFY_TOKEN_KEY);sessionStorage.removeItem(SPOTIFY_VERIFIER_KEY);sessionStorage.removeItem(SPOTIFY_STATE_KEY);lastSpotifyTrackId=null;spotifySetConnected(false);$('spotifyNow').hidden=true;$('spotifyResults').innerHTML='';spotifyMessage('Wylogowano z Vibelyri. Możesz teraz połączyć inne konto Spotify.');}
async function spotifyCallback(){
 const p=new URLSearchParams(location.search),code=p.get('code');if(p.get('error')){spotifyMessage('Logowanie anulowane: '+p.get('error'));history.replaceState({},document.title,location.pathname);return;}
 if(!code)return;if(p.get('state')!==sessionStorage.getItem(SPOTIFY_STATE_KEY)){spotifyMessage('Nieprawidłowy parametr state. Zaloguj się ponownie.');history.replaceState({},document.title,location.pathname);return;}
 try{await spotifyExchange(code);}catch(e){spotifyMessage(e.message);}history.replaceState({},document.title,location.pathname);
}
async function spotifyInit(){
 $('spotifyConnect').addEventListener('click',spotifyAuthorize);$('spotifyDisconnect').addEventListener('click',spotifyDisconnect);$('spotifySearchBtn').addEventListener('click',spotifySearch);$('spotifySearch').addEventListener('keydown',e=>{if(e.key==='Enter')spotifySearch();});
 $('spotifyPlayPause').addEventListener('click',async()=>{try{if(spotifyPlayer)await spotifyPlayer.togglePlay();else await spotifyApi('/me/player/'+(spotifyLastPlaying?'pause':'play'),{method:'PUT'});}catch(e){spotifyMessage(e.message);}});
 $('spotifyPrevious').addEventListener('click',async()=>{try{await spotifyApi('/me/player/previous',{method:'POST'});}catch(e){spotifyMessage(e.message);}});
 $('spotifyNext').addEventListener('click',async()=>{try{await spotifyApi('/me/player/next',{method:'POST'});}catch(e){spotifyMessage(e.message);}});
 await spotifyCallback();if(spotifyTokens()){spotifySetConnected(true);spotifyMessage('Przywracanie połączenia ze Spotify…');try{await spotifyAccess();await spotifyPoll();if(spotifyPoller)clearInterval(spotifyPoller);spotifyPoller=setInterval(spotifyPoll,5000);if(spotifySyncTimer)clearInterval(spotifySyncTimer);spotifySyncTimer=setInterval(()=>{if(spotifyPositionAt)updateLyricsAt((spotifyPositionMs+(spotifyIsPlaying?Date.now()-spotifyPositionAt:0))/1000);},250);}catch(e){spotifyMessage(e.message);if(!spotifyTokens())spotifySetConnected(false);}}
}
let spotifyLastPlaying=false;const spotifyShowOriginal=spotifyShow;spotifyShow=function(state){spotifyLastPlaying=Boolean(state?.is_playing);spotifyShowOriginal(state);};
document.querySelectorAll('[data-lyric-style]').forEach(button => {
  button.addEventListener('click', () => applyLyricStyle(button.dataset.lyricStyle));
});
['styleSize','styleSpeed','styleGlow'].forEach(id => $(id)?.addEventListener('input', event => saveLyricStyleEdit(
  id === 'styleSize' ? 'size' : id === 'styleSpeed' ? 'speed' : 'glow',
  Number(event.target.value)
)));
$('styleColor')?.addEventListener('input', event => saveLyricStyleEdit('color', event.target.value));
$('styleBackgroundColor')?.addEventListener('input', event => saveLyricStyleEdit('background', event.target.value));
$('styleBackgroundBase')?.addEventListener('input', event => saveLyricStyleEdit('backgroundBase', event.target.value));
$('styleBackgroundSecondary')?.addEventListener('input', event => saveLyricStyleEdit('backgroundSecondary', event.target.value));
$('styleBackgroundLavender')?.addEventListener('input', event => saveLyricStyleEdit('backgroundLavender', event.target.value));
$('styleBackgroundIntensity')?.addEventListener('input', event => saveLyricStyleEdit('backgroundIntensity', Number(event.target.value)));
$('styleBackgroundBlur')?.addEventListener('input', event => saveLyricStyleEdit('backgroundBlur', Number(event.target.value)));
$('styleBackgroundMotion')?.addEventListener('input', event => saveLyricStyleEdit('backgroundMotion', Number(event.target.value)));
$('captureTabAudio')?.addEventListener('click', startSpotifyTabCapture);
$('stopTabAudio')?.addEventListener('click', () => stopSpotifyTabCapture(true));
$('styleReset')?.addEventListener('click', () => {
  delete lyricStyleEdits[activeLyricStyle];
  try { localStorage.setItem('vibelyri-style-edits', JSON.stringify(lyricStyleEdits)); } catch {}
  applyLyricStyleEditor();
  const now = selectedTrack?.spotifyUri ? (spotifyPositionMs + (spotifyIsPlaying ? Date.now() - spotifyPositionAt : 0)) / 1000 : audio.currentTime;
  updateLyricsAt(now);
});
document.querySelectorAll('[data-lyric-palette]').forEach(button => {
  button.addEventListener('click', () => applyLyricPalette(button.dataset.lyricPalette));
});
document.querySelectorAll('[data-lyric-orientation]').forEach(button => {
  button.addEventListener('click', () => applyLyricOrientation(button.dataset.lyricOrientation));
});
$('lyricRainToggle')?.addEventListener('click', () => applyLyricRain(!lyricRainEnabled));
applyLyricStyle('bloom');
applyLyricStyleEditor();
applyLyricPalette('white');
applyLyricOrientation('bottom');
applyLyricRain(false);
spotifyInit();


const lyricsFullscreenButton = $('lyricsFullscreen');
async function toggleLyricsFullscreen() {
  const panel = document.querySelector('.lyrics-panel');
  if (!panel) return;
  try {
    if (document.fullscreenElement === panel) await document.exitFullscreen();
    else if (!document.fullscreenElement && panel.requestFullscreen) await panel.requestFullscreen();
    else if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
  } catch (error) {
    spotifyMessage('Pełny ekran nie jest dostępny w tej przeglądarce: ' + error.message);
  }
}
lyricsFullscreenButton?.addEventListener('click', toggleLyricsFullscreen);
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === document.querySelector('.lyrics-panel');
  if (lyricsFullscreenButton) {
    lyricsFullscreenButton.setAttribute('aria-pressed', String(active));
    lyricsFullscreenButton.setAttribute('aria-label', active ? 'Wyłącz pełny ekran' : 'Włącz pełny ekran');
    const label = lyricsFullscreenButton.querySelector('span');
    if (label) label.textContent = active ? 'EXIT FULL SCREEN' : 'FULL SCREEN';
  }
});
