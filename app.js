const $=s=>document.querySelector(s);
const audio=$("#audio"), art=$("#visualArt"), play=$("#playBtn"), fill=$("#progressFill");
const bars=$("#bars");
for(let i=0;i<42;i++){const b=document.createElement("i");b.style.setProperty("--h",(5+Math.random()*23)+"px");bars.append(b)}
function toast(t){const el=$("#toast");el.textContent=t;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
$("#spotifyBtn").addEventListener("click",()=>toast("Spotify OAuth będzie dostępny po skonfigurowaniu aplikacji deweloperskiej."));
$("#audioFile").addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;audio.src=URL.createObjectURL(f);$("#trackName").textContent=f.name.replace(/\.[^.]+$/,"");$("#trackArtist").textContent="Local audio · stored only in this browser";audio.play().catch(()=>{});});
play.addEventListener("click",()=>{if(!audio.src){toast("Najpierw wybierz plik audio.");return}if(audio.paused)audio.play();else audio.pause()});
$("#stopBtn").addEventListener("click",()=>{audio.pause();audio.currentTime=0});
audio.addEventListener("play",()=>{art.classList.add("playing");play.textContent="Ⅱ";$("#visualState").textContent="PLAYING"});
audio.addEventListener("pause",()=>{art.classList.remove("playing");play.textContent="▶";$("#visualState").textContent="PAUSED"});
audio.addEventListener("timeupdate",()=>{const d=audio.duration||0;fill.style.width=d?audio.currentTime/d*100+"%":"0";$("#currentTime").textContent=fmt(audio.currentTime);$("#duration").textContent=fmt(d);highlightLyric(audio.currentTime)});
audio.addEventListener("loadedmetadata",()=>$("#duration").textContent=fmt(audio.duration));
function fmt(s){if(!isFinite(s))return"0:00";return Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")}
let lyricLines=[];
$("#searchForm").addEventListener("submit",async e=>{e.preventDefault();const artist=$("#artistInput").value.trim(),title=$("#titleInput").value.trim(),box=$("#lyricsResult");box.innerHTML="<p>Searching synced lyrics…</p>";try{const u=new URL("https://lrclib.net/api/get");u.searchParams.set("artist_name",artist);u.searchParams.set("track_name",title);const r=await fetch(u);if(!r.ok)throw Error("No synced lyrics found");const data=await r.json();if(!data.syncedLyrics)throw Error("This track has no synced lyrics in the database.");lyricLines=parseLrc(data.syncedLyrics);$("#trackName").textContent=data.trackName||title;$("#trackArtist").textContent=data.artistName||artist;box.innerHTML=lyricLines.map((l,i)=>`<div class="lyric-line" data-i="${i}" data-time="${l.time}">${escapeHtml(l.text)}</div>`).join("");box.querySelectorAll(".lyric-line").forEach(el=>el.addEventListener("click",()=>{if(audio.src)audio.currentTime=Number(el.dataset.time)}));}catch(err){lyricLines=[];box.innerHTML=`<div class="empty-icon">♫</div><p>${escapeHtml(err.message)} Try another title or spelling.</p>`}}); 
function parseLrc(s){return s.split(/\r?\n/).flatMap(line=>{const m=[...line.matchAll(/\[(\d{2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];const text=line.replace(/\[[^\]]+\]/g,"").trim();if(!text||!m.length)return[];return m.map(x=>({time:Number(x[1])*60+Number(x[2])+Number("0."+(x[3]||"0")),text}))}).sort((a,b)=>a.time-b.time)}
function highlightLyric(t){let active=-1;for(let i=0;i<lyricLines.length;i++){if(lyricLines[i].time<=t)active=i;else break}document.querySelectorAll(".lyric-line").forEach((el,i)=>el.classList.toggle("active",i===active));}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
