const $ = (id) => document.getElementById(id);
const audio = $('audio');
let lyricRows = [];
let selectedTrack = null;
let objectUrl = null;
let isSeeking = false;

function timeLabel(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
function setStatus(text) { $('syncTag').textContent = text; }
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function renderLyrics(lines, synced) {
  lyricRows = lines || [];
  const host = $('lyrics');
  if (!lyricRows.length) {
    host.innerHTML = '<div class="empty-lyrics"><div class="wave">〰</div><strong>Nie znaleziono tekstu.</strong><p>Spróbuj innej wersji utworu lub dodaj plik LRC w kolejnej aktualizacji.</p></div>';
    setStatus('NO LYRICS'); $('syncInfo').textContent = 'Brak tekstu'; return;
  }
  host.innerHTML = lyricRows.map((row, i) => `<div class="lyric-line" data-index="${i}" ${row.time != null ? `data-time="${row.time}"` : ''}>${escapeHTML(row.text)}</div>`).join('');
  host.querySelectorAll('.lyric-line').forEach(el => el.addEventListener('click', () => {
    const row = lyricRows[Number(el.dataset.index)];
    if (row && row.time != null && Number.isFinite(audio.duration)) audio.currentTime = row.time;
  }));
  setStatus(synced ? 'SYNCED LYRICS' : 'PLAIN LYRICS');
  $('syncInfo').textContent = synced ? 'Tekst z timestampami' : 'Tekst bez synchronizacji';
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

// Kolejne zapytania pomagają znaleźć wersje, gdy pełna fraza nie daje wyników.
// Nowe źródła można dopinać jako osobne adaptery po uzyskaniu oficjalnego dostępu i praw.
async function searchLyrics() {
  const q = $('trackSearch').value.trim();
  if (!q) { $('trackSearch').focus(); return; }
  $('searchBtn').disabled = true; $('searchBtn').textContent = 'Szukam…';
  $('results').innerHTML = '<p class="hint">Przeszukuję LRCLIB i sprawdzam alternatywne warianty zapytania…</p>';
  try {
    const queries = [q];
    const split = q.split(/\\s+-\\s+|\\s+by\\s+/i).map(x => x.trim()).filter(Boolean);
    if (split.length > 1) {
      queries.push(split[0]);
      queries.push(split.slice(1).join(' '));
    }
    const words = q.split(/\\s+/).filter(Boolean);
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
        displayTrack(track);
        const lines = track.syncedLyrics ? parseLRC(track.syncedLyrics) : (track.plainLyrics || '').split(/\\r?\\n/).filter(Boolean).map(text => ({time:null,text}));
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
audio.addEventListener('play', () => $('playBtn').textContent = 'Ⅱ');
audio.addEventListener('pause', () => $('playBtn').textContent = '▶');
audio.addEventListener('loadedmetadata', () => $('duration').textContent = timeLabel(audio.duration));
audio.addEventListener('timeupdate', () => {
  $('currentTime').textContent = timeLabel(audio.currentTime);
  if (!isSeeking && Number.isFinite(audio.duration) && audio.duration > 0) $('seek').value = Math.round(audio.currentTime / audio.duration * 1000);
  if (!lyricRows.length || lyricRows[0].time == null) return;
  let active = -1;
  for (let i=0; i<lyricRows.length; i++) { if (lyricRows[i].time <= audio.currentTime) active = i; else break; }
  document.querySelectorAll('.lyric-line').forEach((el,i) => el.classList.toggle('active', i === active));
  const activeEl = document.querySelector('.lyric-line.active');
  if (activeEl) activeEl.scrollIntoView({block:'center',behavior:'smooth'});
});
$('seek').addEventListener('input', () => { isSeeking = true; });
$('seek').addEventListener('change', e => { if (Number.isFinite(audio.duration)) audio.currentTime = Number(e.target.value) / 1000 * audio.duration; isSeeking = false; });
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
