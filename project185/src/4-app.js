/* ================= STATE ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const today=()=>ymd(new Date());
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const dow=s=>(pd(s).getDay()+6)%7;
const monday=s=>addD(s,-dow(s));
const fmtD=s=>pd(s).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const mmss=sec=>{sec=Math.max(0,Math.round(sec));const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),x=sec%60;return h?`${h}:${pad(m)}:${pad(x)}`:`${m}:${pad(x)}`};
const parseT=v=>{if(v==null||v==='')return null;v=String(v).trim();if(/^\d+(\.\d+)?$/.test(v))return parseFloat(v)*60;const p=v.split(':').map(Number);if(p.some(isNaN))return null;return p.length===3?p[0]*3600+p[1]*60+p[2]:p[0]*60+(p[1]||0)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const LS='p185.v1';
const DEF={v:1,start:monday(today()),hour:6,hist:[],bw:[],runs:[],hyrox:[],rec:[],cur:null,media:{},upd:{}};
let st;
try{st=Object.assign({},DEF,JSON.parse(localStorage.getItem(LS)||'{}'))}catch(e){st=Object.assign({},DEF)}
st.upd=st.upd||{};st.media=st.media||{};st.hour=st.hour||6;
let ui={tab:'today',lib:'ex',cat:'All',q:'',eqf:'',mus:null,prog:'over',chartEx:null,confirm:null,satAct:null};
const monthKey=d=>'h-'+d.slice(0,7);
function save(keys){
  const now=Date.now();(keys||['core']).forEach(k=>{st.upd[k]=now;cloudQ.add(k)});
  try{localStorage.setItem(LS,JSON.stringify(st))}catch(e){}
  cloudFlushSoon();
}

/* ---------- cloud sync (private per-user db) ---------- */
let cloud=null,cloudMsg='Saved on this device. Cloud sync connecting…';const cloudQ=new Set();let cloudT=null,cloudBusy=false;
function coreDoc(){return{upd:st.upd.core||0,start:st.start,hour:st.hour,bw:st.bw,runs:st.runs,hyrox:st.hyrox,rec:st.rec,cur:st.cur,media:st.media}}
function cloudFlushSoon(){clearTimeout(cloudT);cloudT=setTimeout(cloudFlush,1200)}
async function cloudFlush(){
  if(!cloud||cloudBusy||!cloudQ.size)return;cloudBusy=true;
  try{
    for(const k of [...cloudQ]){cloudQ.delete(k);const ref=cloud.col.doc(k);
      const body=k==='core'?coreDoc():{upd:st.upd[k]||0,items:st.hist.filter(h=>monthKey(h.date)===k)};
      try{await ref.set(body)}catch(e){if(e&&e.code==='unavailable'){await new Promise(r=>setTimeout(r,800+Math.random()*800));try{await ref.set(body)}catch(e2){cloudQ.add(k)}}else{cloudMsg='Cloud sync paused ('+(e&&e.code||'error')+'). Data is still saved on this device.'}}}
    if(!cloudMsg.startsWith('Cloud sync paused'))cloudMsg='Synced to your private Claude storage (only you can read it).';
  }finally{cloudBusy=false;if(cloudQ.size)cloudFlushSoon()}
}
async function cloudInit(){
  try{
    if(!window.claude||!window.claude.use){cloudMsg='Saved on this device only (cloud storage unavailable in this view).';return}
    const [db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
    if(!db||!user){cloudMsg='Saved on this device only (sign in to Claude to sync across devices).';return}
    const id=await user.id();if(!id){cloudMsg='Saved on this device only.';return}
    const col=db.collection('data/users/'+id);
    const tm=setTimeout(()=>{cloudMsg='Cloud storage not reachable yet; saving on this device.'},10000);
    const snap=await col.get();clearTimeout(tm);
    cloud={db,col};let changed=false;const seen=new Set();
    for(const d of snap.docs){const b=d.data()||{},k=d.id;seen.add(k);
      if((b.upd||0)>(st.upd[k]||0)){
        if(k==='core'){['start','hour','bw','runs','hyrox','rec','cur','media'].forEach(f=>{if(b[f]!==undefined)st[f]=b[f]})}
        else if(k.startsWith('h-')){st.hist=st.hist.filter(h=>monthKey(h.date)!==k).concat(Array.isArray(b.items)?b.items:[])}
        st.upd[k]=b.upd;changed=true;
      }else if((b.upd||0)<(st.upd[k]||0))cloudQ.add(k);
    }
    Object.keys(st.upd).forEach(k=>{if(!seen.has(k))cloudQ.add(k)});
    st.hist.forEach(h=>{const k=monthKey(h.date);if(!seen.has(k)){cloudQ.add(k);st.upd[k]=st.upd[k]||Date.now()}});
    cloudMsg='Synced to your private Claude storage (only you can read it).';
    if(changed){try{localStorage.setItem(LS,JSON.stringify(st))}catch(e){}render()}
    cloudFlush();
  }catch(e){cloudMsg='Saved on this device only (cloud sync unavailable).'}
}

/* ================= PROGRAM LOGIC ================= */
function weekNo(d=today()){return Math.floor((pd(d)-pd(st.start))/864e5/7)+1}
function phaseIdx(w){return w<=3?0:w<=6?1:w<=9?2:3}
function curPhase(){const w=Math.min(12,Math.max(1,weekNo()));return{w,raw:weekNo(),i:phaseIdx(w),P:PH[phaseIdx(w)]}}
const RUNMIN=['25 min','30 min','35 min','30–35 min + 4 × 20 s strides'],ROUNDS=['2','3','3–4','4'];
function itemsFor(rid,pi,w){
  const r=R[rid];let it=r.it.map(x=>x.slice());
  if(r.lib||!WEEK.includes(rid))return it;
  it=it.map(([e,s,rp,rest,m])=>{
    if(m){if(pi===1)s=Math.min(5,s+1);if(pi===2){s=4;rp='6–8';rest=Math.max(rest,150)}if(pi===3){s=3;rp='5–6';rest=150}}
    if(rid==='wed'&&e==='run')rp=RUNMIN[pi];
    if(w===12&&s>1)s=Math.max(2,Math.round(s*.7));
    return[e,s,rp,rest,m];
  });
  if(pi===3&&rid==='mon')it.splice(1,0,['pushup',3,'5 explosive',60]);
  if(pi===3&&rid==='tue')it.splice(1,0,['squat_jump',3,'5',90]);
  if(pi===3&&rid==='thu')it[it.length-1]=['farmer_carry',3,'45 s',60];
  return it;
}
function roundsFor(rid,pi){const r=R[rid];if(!r.circ)return 0;if(r.rounds)return parseInt(r.rounds);return parseInt(ROUNDS[pi])}
function rirText(pi){return PH[pi].rir}
const repTop=r=>{const m=String(r).match(/\d+/g);return m?+m[m.length>1&&/[–-]/.test(r)?1:0]:null};
const repBot=r=>{const m=String(r).match(/\d+/g);return m?+m[0]:null};
function lastFor(e){for(let i=st.hist.length-1;i>=0;i--){const h=st.hist[i];const it=(h.items||[]).find(x=>x.e===e&&x.sets&&x.sets.length);if(it)return{date:h.date,sets:it.sets}}return null}
function incFor(e){const eq=X[e]?.eq||[];return eq.includes('smith')||eq.includes('lp')?10:5}
function suggest(e,rp){
  const ex=X[e];if(!ex)return null;const L=lastFor(e);
  if(ex.log==='c')return L?{txt:`Last: ${L.sets.map(s=>(s.t?Math.round(s.t)+' min':'')+(s.d?' · '+s.d+' mi':'')).join(', ')}`}:null;
  if(!L)return{txt:'First time: choose a load you could lift for 3 more reps (RIR 3). Log it and the app will suggest from there.',first:1};
  const ws=L.sets.filter(s=>s.w>0||s.r>0||s.t>0);if(!ws.length)return null;
  if(ex.log==='t'||ex.log==='wt'){const best=Math.max(...ws.map(s=>s.t||0));return{txt:`Last (${fmtD(L.date)}): ${ws.map(s=>(s.w?s.w+' lb × ':'')+(s.t||0)+' s').join(', ')}. Today: +5 s or same time with more load.`,w:ws[0].w||'',t:best+5}}
  if(ex.log==='r'){const best=Math.max(...ws.map(s=>s.r||0));return{txt:`Last: ${ws.map(s=>s.r).join(', ')} reps. Today: beat one set.`,r:best}}
  const top=repTop(rp),bot=repBot(rp),w=Math.max(...ws.map(s=>s.w||0));
  const allTop=top&&ws.every(s=>(s.r||0)>=top),miss=bot&&ws.some(s=>(s.r||0)<bot-1);
  const base=`Last (${fmtD(L.date)}): ${ws.map(s=>`${s.w||0}×${s.r||0}`).join(', ')}.`;
  if(allTop)return{txt:`${base} You hit the top of the range: go to ${w+incFor(e)} lb and build back up.`,w:w+incFor(e),r:bot,up:1};
  if(miss)return{txt:`${base} Reps fell short; stay at ${w} lb (or −${incFor(e)} lb if form slipped).`,w,r:bot};
  return{txt:`${base} Stay at ${w} lb and add a rep to at least one set.`,w,r:top||bot};
}
function e1(w,r){return w>0&&r>0?w*(1+r/30):0}

/* ---------- readiness & load ---------- */
function recFor(d){return st.rec.find(r=>r.date===d)}
function readiness(r){
  if(!r)return null;let sc=100*(.35*Math.min(r.sleep/8,1)+.25*(r.energy-1)/4+.25*(5-r.sore)/4+.15*(5-r.stress)/4);
  const prev=st.rec.filter(x=>x.date<r.date&&x.rhr).slice(-7);
  if(r.rhr&&prev.length>=3){const b=prev.reduce((a,x)=>a+ +x.rhr,0)/prev.length;if(r.rhr>b+5)sc-=10}
  return Math.max(0,Math.min(100,Math.round(sc)));
}
function band(sc){if(sc==null)return null;if(sc>=75)return{c:'ok',n:'Green',t:'Train as planned. Push the last set of main lifts to RIR 1–2.'};if(sc>=55)return{c:'warn',n:'Amber',t:'Train, but add 1 rep in reserve, drop the last set of each accessory, and do one fewer Friday round.'};return{c:'red',n:'Red',t:'Swap to the 30-minute active recovery or easy Zone 2. Heavy lifting today costs more than it builds.'}}
function loads(){
  const t=today(),sum=(a,b)=>st.hist.filter(h=>h.date>addD(t,-a)&&h.date<=addD(t,-b)).reduce((s,h)=>s+(h.rpe||6)*(h.min||45),0);
  const acute=sum(7,0),chronic=sum(28,0)/4;return{acute,chronic,ratio:chronic?acute/chronic:null};
}
function weekVolume(){
  const m=monday(today()),v={};Object.keys(GROUPS).forEach(g=>v[g]=0);
  const add=(e,n)=>{const ex=X[e];if(!ex||ex.log==='c'||ex.c==='Mobility')return;const gs=new Set(),g2=new Set();
    Object.entries(GROUPS).forEach(([g,ms])=>{if(ex.p.some(x=>ms.includes(x)))gs.add(g);else if(ex.s.some(x=>ms.includes(x)))g2.add(g)});
    gs.forEach(g=>v[g]+=n);g2.forEach(g=>v[g]+=n/2)};
  st.hist.filter(h=>h.date>=m).forEach(h=>(h.items||[]).forEach(it=>add(it.e,(it.sets||[]).length)));
  if(st.cur)st.cur.items.forEach(it=>add(it.e,it.sets.filter(s=>s.done).length));
  return v;
}
function prs(){
  const o={};
  st.hist.forEach(h=>(h.items||[]).forEach(it=>{const ex=X[it.e];if(!ex)return;(it.sets||[]).forEach(s=>{
    const cur=o[it.e]||{e:it.e};let sc=0,lbl='';
    if(ex.log==='wr'){sc=e1(s.w,s.r);lbl=`${s.w} lb × ${s.r}`}else if(ex.log==='r'){sc=s.r||0;lbl=`${s.r} reps`}else if(ex.log==='t'){sc=s.t||0;lbl=`${s.t} s`}else if(ex.log==='wt'){sc=(s.w||0)*(s.t||0);lbl=`${s.w} lb × ${s.t} s`}else return;
    if(sc>(cur.sc||0))o[it.e]=Object.assign(cur,{sc,lbl,date:h.date,e1:ex.log==='wr'?Math.round(sc):null});
  })}));
  return Object.values(o).sort((a,b)=>X[a.e].n.localeCompare(X[b.e].n));
}

/* ---------- samples (never saved) ---------- */
function sampleBW(){const t=today(),a=[];for(let i=0;i<8;i++)a.push({date:addD(t,-49+i*7),lb:+(162.2+i*.45+(i%2?.3:-.2)).toFixed(1)});return a}
function sampleRuns(){const t=today();return[[56,3,31.5],[49,3.1,32],[42,3.2,32.4],[35,3.4,33.6],[28,3.4,33],[21,3.5,33.6],[14,3.6,34.2],[7,3.7,34.8]].map(([d,dist,min])=>({date:addD(t,-d),type:'Zone 2',dist,sec:min*60,hr:142}))}
function sampleHyrox(){const t=today();return[{date:addD(t,-42),type:'Half sim (4 runs + 4 stations)',sec:2290},{date:addD(t,-14),type:'Half sim (4 runs + 4 stations)',sec:2165}]}

/* ================= TIMER ================= */
let tmr={end:0,dur:0,lbl:''},actx=null,tmrDoneAt=0;
function unlockAudio(){try{if(!actx){const A=window.AudioContext||window.webkitAudioContext;if(A)actx=new A()}if(actx&&actx.state==='suspended')actx.resume()}catch(e){}}
function beep(){try{if(!actx)return;[0,.22,.44].forEach(o=>{const g=actx.createGain(),os=actx.createOscillator();os.frequency.value=o>.4?1320:880;os.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.0001,actx.currentTime+o);g.gain.exponentialRampToValueAtTime(.3,actx.currentTime+o+.02);g.gain.exponentialRampToValueAtTime(.0001,actx.currentTime+o+.18);os.start(actx.currentTime+o);os.stop(actx.currentTime+o+.2)})}catch(e){}try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
function startTimer(sec,lbl){if(!sec)return;tmr={end:Date.now()+sec*1000,dur:sec,lbl:lbl||'Rest'};tmrDoneAt=0;$('#timer').classList.add('on');$('#timer').classList.remove('done');tick()}
function stopTimer(){tmr.end=0;$('#timer').classList.remove('on','done')}
function tick(){
  if(!tmr.end)return;const left=(tmr.end-Date.now())/1000;
  if(left<=0){if(!tmrDoneAt){tmrDoneAt=Date.now();beep();$('#timer').classList.add('done');$('#tT').textContent='Go';$('#tL').textContent='Rest done: next set';$('#tB').style.width='100%'}else if(Date.now()-tmrDoneAt>6000)stopTimer();return}
  $('#tT').textContent=mmss(Math.ceil(left));$('#tL').textContent=tmr.lbl;$('#tB').style.width=(100-left/tmr.dur*100)+'%';
}
setInterval(tick,250);
$('#tM').onclick=()=>{if(tmr.end){tmr.end-=15000;tmr.dur=Math.max(1,tmr.dur-15)}};
$('#tP').onclick=()=>{if(tmr.end){tmr.end+=15000;tmr.dur+=15}};
$('#tX').onclick=stopTimer;

/* ================= SESSION ================= */
function newSession(rid,date){
  const ph=curPhase(),it=itemsFor(rid,ph.i,ph.w),rounds=roundsFor(rid,ph.i);
  return{rid,date:date||today(),t0:Date.now(),items:it.map(([e,s,rp,rest])=>({e,s:rounds||s,rp,rest,sets:Array.from({length:rounds||s},()=>({}))})),rounds};
}
function sessionPct(c){if(!c)return 0;let n=0,d=0;c.items.forEach(i=>i.sets.forEach(s=>{n++;if(s.done)d++}));return n?d/n:0}
function startSession(rid){
  if(st.cur&&st.cur.items.some(i=>i.sets.some(s=>s.done))&&ui.confirm!==rid){ui.confirm=rid;toast('Current session has logged sets. Tap again to replace it.');render();return}
  ui.confirm=null;st.cur=newSession(rid);save();closeSheet();go('today');
}
function finishSession(rpe,notes){
  const c=st.cur;if(!c)return;const prev=prs(),prevMap={};prev.forEach(p=>prevMap[p.e]=p.sc);
  const items=c.items.map(i=>({e:i.e,sets:i.sets.filter(s=>s.done).map(s=>{const o={};['w','r','t','d'].forEach(k=>{if(s[k]!=null&&s[k]!=='')o[k]=+s[k]});return o})})).filter(i=>i.sets.length);
  const h={id:uid(),date:c.date,rid:c.rid,n:R[c.rid]?.n||'Workout',min:Math.max(1,Math.round((Date.now()-c.t0)/60000)),rpe:+rpe||null,notes:notes||'',items};
  if(h.min>150)h.min=R[c.rid]?.min||60;
  st.hist.push(h);st.hist.sort((a,b)=>a.date.localeCompare(b.date));st.cur=null;save(['core',monthKey(h.date)]);
  const now=prs().filter(p=>p.sc>(prevMap[p.e]||0)&&h.items.some(i=>i.e===p.e));
  closeSheet();stopTimer();go('today');
  toast(now.length?`Saved. New PR${now.length>1?'s':''}: ${now.map(p=>X[p.e].n).join(', ')}`:'Workout saved to history.');
}

/* ================= USER MEDIA ================= */
const LOCALM={};let idb=null;
function idbOpen(){return new Promise(r=>{try{const q=indexedDB.open('p185media',1);q.onupgradeneeded=()=>q.result.createObjectStore('m');q.onsuccess=()=>{idb=q.result;r(idb)};q.onerror=()=>r(null)}catch(e){r(null)}})}
function idbDo(mode,fn){return new Promise(r=>{if(!idb)return r(null);try{const tx=idb.transaction('m',mode),s=tx.objectStore('m'),q=fn(s);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}})}
async function loadLocalMedia(){await idbOpen();for(const[e,m] of Object.entries(st.media)){if(m.local){const b=await idbDo('readonly',s=>s.get(e));if(b)LOCALM[e]=URL.createObjectURL(b)}}if(Object.keys(LOCALM).length)render()}
function mediaUrl(e){const m=st.media[e];if(!m)return null;if(m.local)return LOCALM[e]||null;return m.id?'/_blob/'+m.id:null}
function shrink(file){return new Promise(res=>{if(!/^image\/(jpeg|png|webp)$/.test(file.type))return res(file);const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const k=Math.min(1,1200/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>{URL.revokeObjectURL(u);res(b||file)},'image/jpeg',.86)};img.onerror=()=>res(file);img.src=u})}
async function uploadMedia(e,file){
  if(!file)return;if(file.size>20*1048576){toast('File is over 20 MB.');return}
  toast('Uploading…');const blob=await shrink(file),type=file.type.startsWith('video')?'video':'image';
  let assets=null;try{assets=window.claude&&window.claude.use?await window.claude.use('assets'):null}catch(x){}
  if(assets){try{const r=await assets.upload(blob);st.media[e]={id:r.id,type,ts:Date.now()};save();openEx(e,ui.exIdx);toast('Saved. It now shows on this exercise on all your devices.');return}catch(x){}}
  if(!idb)await idbOpen();if(!idb){toast('Upload storage is unavailable in this view.');return}
  await idbDo('readwrite',s=>s.put(blob,e));LOCALM[e]=URL.createObjectURL(blob);st.media[e]={local:1,type,ts:Date.now()};save();openEx(e,ui.exIdx);toast('Saved on this device.');
}
async function removeMedia(e){const m=st.media[e];if(!m)return;if(m.local){await idbDo('readwrite',s=>s.delete(e));delete LOCALM[e]}else if(m.id){try{const as=await window.claude.use('assets');as&&await as.delete(m.id)}catch(x){}}delete st.media[e];save();openEx(e,ui.exIdx)}
function mediaFor(e,big){const u=mediaUrl(e),m=st.media[e];if(u)return (m.type==='video'?`<video src="${esc(u)}" autoplay muted loop playsinline></video>`:`<img src="${esc(u)}" alt="${esc(X[e].n)} demonstration (your upload)" loading="lazy">`)+'<span class="mtag">Your upload</span>';return pairSvg(e)}

/* ================= CALENDAR & SPOTR ================= */
function icsText(){
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Project185//EN','CALSCALE:GREGORIAN'],stamp=ymd(new Date()).replace(/-/g,'')+'T000000';
  for(let w=1;w<=12;w++){const pi=phaseIdx(w);for(let d=0;d<5;d++){const rid=WEEK[d],r=R[rid],date=addD(st.start,(w-1)*7+d),ds=date.replace(/-/g,''),end=new Date(pd(date).getTime()+st.hour*36e5+r.min*6e4);
    const desc=`Week ${w} · ${PH[pi].n} · RIR ${PH[pi].rir}\\n`+itemsFor(rid,pi,w).map(([e,s,rp])=>`${X[e].n}: ${r.circ?rp:s+' × '+rp}`).join('\\n').replace(/,/g,'\\,');
    L.push('BEGIN:VEVENT',`UID:p185-${ds}@project185`,`DTSTAMP:${stamp}`,`DTSTART:${ds}T${pad(st.hour)}0000`,`DTEND:${ymd(end).replace(/-/g,'')}T${pad(end.getHours())}${pad(end.getMinutes())}00`,`SUMMARY:P185 · ${r.n}`,`DESCRIPTION:${desc}`,'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:Workout in 30 min','END:VALARM','END:VEVENT')}}
  L.push('END:VCALENDAR');return L.join('\r\n');
}
async function saveIcs(){
  const txt=icsText();let dl=null;try{dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null}catch(e){}
  if(dl){try{await dl.save({filename:'project185-12-weeks.ics',data:txt});toast('Calendar file saved. Open it to add all 60 sessions to Apple Calendar.');return}catch(e){try{await dl.save({filename:'project185-12-weeks.ics',data:new Blob([txt],{type:'text/calendar'})});toast('Calendar file saved.');return}catch(e2){}}}
  toast('Downloads are not available in this view.');
}
function routineText(rid){const ph=curPhase(),r=R[rid],ro=roundsFor(rid,ph.i);return `${r.n} (${ro?ro+' rounds, ':''}~${r.min} min)\n`+itemsFor(rid,ph.i,ph.w).map(([e,s,rp,rest])=>`- ${X[e].n}: ${ro?rp:s+' x '+rp}${rest?` (rest ${mmss(rest)})`:''}`).join('\n')}

/* ================= RENDER HELPERS ================= */
const ICON={today:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="5"/>',plan:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',lib:'<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',prog:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',rec:'<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11Z"/>'};
const TABS=[['today','Today'],['plan','Plan'],['lib','Library'],['prog','Progress'],['rec','Recovery']];
const chk='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg>';
const xI='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),3200)}
function ringSvg(p,label){const r=38,c=2*Math.PI*r;return `<svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="${r}" fill="none" stroke="#1c2d55" stroke-width="8"/><circle cx="46" cy="46" r="${r}" fill="none" stroke="#2f7dff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}"/></svg><b>${Math.round(p*100)}%</b><small>${label}</small>`}
function exTags(ex){return `<span class="badge">${esc(ex.c)}</span> ${ex.eq.map(q=>{const E=EQ.find(z=>z.id===q);return `<span class="badge">${esc(E?E.n:q)}${E&&E.st==='unc'?' · verify':''}</span>`}).join(' ')}`}

/* ---------- header ---------- */
function header(){
  const ph=curPhase(),t=today(),rid=WEEK[dow(t)],c=st.cur;
  const wk=ph.raw>12?'Program complete: start a new 12-week block in Plan':ph.raw<1?`Starts ${fmtD(st.start)}`:`Week ${ph.w} of 12 · ${ph.P.n} · RIR ${ph.P.rir}`;
  let title='Project 185',sub=`${fmtD(t)} · ${wk}`,chips='';
  const sc=readiness(recFor(t)),b=band(sc);
  if(ui.tab==='today'){const r=R[c?c.rid:rid];title=r.n;chips=`<span class="chip">≈${r.min} min</span><span class="chip">6–7 AM</span>`+(b?`<span class="chip ${b.c}">Readiness ${sc}</span>`:'<span class="chip">No check-in yet</span>')}
  else title={plan:'Plan',lib:'Library',prog:'Progress',rec:'Recovery'}[ui.tab];
  $('#hTitle').textContent=title;$('#hSub').textContent=sub;$('#hChips').innerHTML=chips;
  const done=st.hist.filter(h=>h.date>=monday(t)&&h.rid!=='act').length;
  $('#hRing').innerHTML=ui.tab==='today'&&c?ringSvg(sessionPct(c),'session'):ringSvg(Math.min(1,done/5),`${done}/5 this week`);
}

/* ---------- TODAY ---------- */
function vToday(){
  const t=today(),c=st.cur,ph=curPhase();
  const sc=readiness(recFor(t)),b=band(sc);
  let h='';
  if(!c){
    const rid=WEEK[dow(t)],r=R[rid];
    if(b&&b.c!=='ok')h+=`<div class="notice"><b>${b.n} readiness (${sc}).</b> ${b.t}</div>`;
    if(!recFor(t))h+=`<div class="notice">Quick check-in first? Sleep, soreness and energy adjust today's plan. <button class="btn sm" data-act="go" data-v="rec">Check in</button></div>`;
    if(r.opt)return h+vSaturday();
    const doneToday=st.hist.filter(x=>x.date===t);
    if(doneToday.length)h+=`<div class="notice ok-box"><b>Done today:</b> ${doneToday.map(x=>esc(x.n)).join(', ')}. Nice work.</div>`;
    h+=`<div class="card"><div class="row"><div class="sp"><h2>${esc(r.n)}</h2><div class="mut sm">${esc(r.focus)}${r.circ?` · ${roundsFor(rid,ph.i)} rounds`:''}</div></div><button class="btn pri" data-act="start" data-v="${rid}">Start workout</button></div>${r.note?`<p class="sm mut">${esc(r.note)}</p>`:''}</div>`;
    h+=`<div class="grid2">`+itemsFor(rid,ph.i,ph.w).map(([e,s,rp,rest])=>previewCard(e,s,rp,rest,roundsFor(rid,ph.i))).join('')+`</div>`;
    h+=`<p class="xs mut">Not feeling today's session? Pick any workout in <a href="#plan" data-act="go" data-v="plan">Plan → Workout library</a>.</p>`;
    return h;
  }
  const r=R[c.rid];
  if(c.date!==t)h+=`<div class="notice">This session was started on ${fmtD(c.date)}. Finish it or <button class="btn sm" data-act="discard">Discard</button></div>`;
  if(b&&b.c!=='ok')h+=`<div class="notice"><b>${b.n} readiness (${sc}).</b> ${b.t}</div>`;
  h+=`<div class="card"><div class="row"><div class="sp"><h2>${esc(r.n)}</h2><div class="mut sm">${c.rounds?`${c.rounds} rounds · rest 90–120 s between rounds · `:''}Target RIR ${rirText(ph.i)} · ${Math.round(sessionPct(c)*100)}% done</div></div><button class="btn" data-act="timer" data-v="90">Rest 1:30</button></div></div>`;
  h+='<div class="grid2">'+c.items.map((it,i)=>liveCard(it,i,c)).join('')+'</div>';
  h+=`<div class="row" style="margin:18px 0"><button class="btn pri" data-act="finish" style="flex:1">Finish and save workout</button><button class="btn ghost" data-act="discard">Discard</button></div>`;
  return h;
}
function previewCard(e,s,rp,rest,rounds){
  const ex=X[e];if(!ex)return '';
  return `<div class="card excard"><button class="media" data-act="ex" data-v="${e}" aria-label="How to do ${esc(ex.n)}">${mediaFor(e)}</button><div class="row" style="margin-top:10px;align-items:flex-start"><div class="sp"><h3>${esc(ex.n)}</h3><div class="rx">${rounds?esc(rp):`${s} × ${esc(rp)}`}</div><div class="xs mut">${rest?`Rest ${mmss(rest)} · `:''}${ex.p.map(m=>MUS[m]).join(', ')}</div></div><button class="btn sm" data-act="ex" data-v="${e}">How to</button></div></div>`;
}
function liveCard(it,i,c){
  const ex=X[it.e];const sg=suggest(it.e,it.rp);const all=it.sets.every(s=>s.done);
  const L=ex.log;const head=L==='wr'?'<th>lb</th><th>Reps</th>':L==='r'?'<th>Reps</th><th></th>':L==='t'?'<th>Seconds</th><th></th>':L==='wt'?'<th>lb</th><th>Seconds</th>':'<th>Minutes</th><th>Miles</th>';
  const k1=L==='wr'||L==='wt'?'w':L==='r'?'r':'t',k2=L==='wr'?'r':L==='wt'?'t':L==='c'?'d':null;
  const ph1=k1==='w'?(sg&&sg.w)||'':k1==='r'?(sg&&sg.r)||'':k1==='t'&&L!=='c'?(sg&&sg.t)||'':'';
  const ph2=k2==='r'?(sg&&sg.r)||repTop(it.rp)||'':k2==='t'?(sg&&sg.t)||parseInt(it.rp)||'':'';
  const rows=it.sets.map((s,j)=>{const pv=j?it.sets[j-1]:null,p1=pv&&pv[k1]!=null&&pv[k1]!==''?pv[k1]:ph1,p2=pv&&k2&&pv[k2]!=null&&pv[k2]!==''?pv[k2]:ph2;return `<tr><td>${c.rounds?'R':''}${j+1}</td><td><input inputmode="decimal" id="in-${i}-${j}-a" data-i="${i}" data-j="${j}" data-k="${k1}" value="${esc(s[k1]??'')}" placeholder="${esc(p1)}" aria-label="${k1==='w'?'Weight':k1==='r'?'Reps':'Time'} set ${j+1}"></td><td>${k2?`<input inputmode="decimal" id="in-${i}-${j}-b" data-i="${i}" data-j="${j}" data-k="${k2}" value="${esc(s[k2]??'')}" placeholder="${esc(p2)}" aria-label="set ${j+1}">`:''}</td><td><button class="chk ${s.done?'on':''}" data-act="done" data-i="${i}" data-j="${j}" aria-label="Mark set ${j+1} done">${chk}</button></td></tr>`}).join('');
  return `<div class="card excard ${all?'complete':''}"><button class="media" data-act="ex" data-v="${it.e}" data-i="${i}" aria-label="How to do ${esc(ex.n)}">${mediaFor(it.e)}</button><div style="margin-top:10px"><h3>${esc(ex.n)} ${all?'<span class="done-tag">✓</span>':''}</h3><div class="row" style="gap:10px"><span class="rx">${c.rounds?esc(it.rp):`${it.s} × ${esc(it.rp)}`}</span><span class="xs mut">${it.rest?`Rest ${mmss(it.rest)}`:''} · ${ex.p.map(m=>MUS[m]).join(', ')}</span></div><div class="row" style="gap:6px;margin-top:8px"><button class="btn sm" data-act="ex" data-v="${it.e}" data-i="${i}">How to</button><button class="btn sm ghost" data-act="swap" data-i="${i}">Swap</button><button class="btn sm ghost" data-act="addset" data-i="${i}">+ Set</button></div></div>
  ${sg?`<div class="hint">${esc(sg.txt)}</div>`:''}
  <table class="sets"><thead><tr><th>Set</th>${head}<th>Done</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function vSaturday(){
  return `<div class="card"><h2>Optional athletic day</h2><p class="mut sm">Pick what you did and log it. Anything active counts; skip it entirely if Friday left you flat.</p><div class="grid3" style="margin-top:10px">${SAT.map(([n,d])=>`<button class="routine" data-act="sat" data-v="${esc(n)}"><span><b>${esc(n)}</b><br><span class="xs mut">${esc(d)}</span></span><span class="mins">+</span></button>`).join('')}</div></div>
  ${ui.satAct?`<div class="card"><h3>Log ${esc(ui.satAct)}</h3><div class="f" style="margin-top:8px"><div><label for="satMin">Minutes</label><input id="satMin" inputmode="numeric" value="60"></div><div><label for="satRpe">Effort (RPE 1–10)</label><input id="satRpe" inputmode="numeric" value="5"></div><div><button class="btn pri" data-act="satsave">Save activity</button></div></div></div>`:''}
  <div class="card"><h3>Or train</h3><div class="row" style="margin-top:8px"><button class="btn" data-act="routine" data-v="golf">Golf strength + mobility</button><button class="btn" data-act="routine" data-v="active30">30-min active recovery</button></div></div>`;
}

/* ---------- EXERCISE SHEET ---------- */
let animRaf=0;
function openEx(id,idx){ui.exIdx=idx;ui.exId=id;
  const ex=X[id];if(!ex)return;const ph=curPhase();
  const cur=idx!=null&&st.cur?st.cur.items[idx]:null;
  const rx=cur?`${cur.s} × ${cur.rp}`:ex.rx;const rest=cur?cur.rest:ex.rest;
  const q=encodeURIComponent(ex.n.replace(/\(.*?\)/g,'')+' proper form');
  const hist=st.hist.filter(h=>(h.items||[]).some(i=>i.e===id)).slice(-5).reverse();
  const pr=prs().find(p=>p.e===id);
  $('#pane').innerHTML=`<div class="hd"><button class="x" data-act="close" aria-label="Close">${xI}</button><div class="sp"><h2 style="font-size:24px">${esc(ex.n)}</h2></div>${cur?`<button class="btn sm" data-act="swap" data-i="${idx}">Swap</button>`:''}</div>
  <div class="bd">
   <div class="row" style="margin-top:10px;gap:6px">${exTags(ex)}</div>
   <div class="media big" style="margin-top:12px">${pairSvg(id)}</div>
   <div class="poses"><div class="pose"><span class="cap">Movement loop</span><div id="animBox">${figSvg(ex.A,ex)}</div></div><div class="pose up">${mediaUrl(id)?mediaFor(id):`<label class="upl" for="upf"><b>+ Add your own image, GIF or video</b><span>A photo of your gym's machine, your form check, or a demo you have the rights to use.</span></label>`}<input type="file" id="upf" accept="image/*,video/mp4,video/webm" hidden></div></div>
   ${mediaUrl(id)?`<div class="row" style="margin-top:6px"><label class="btn sm" for="upf">Replace upload</label><button class="btn sm ghost" data-act="rmmedia" data-v="${id}">Remove upload</button></div>`:''}
   <p class="xs mut" style="margin-top:8px"><b>Illustration, not a verified demonstration.</b> Anatomical figure drawn from joint angles: <span style="color:#e2462f;font-weight:700">red</span> = primary muscles, <span style="color:#f2a48f;font-weight:700">salmon</span> = secondary, blue arrow = direction of movement. Check form against a qualified coach or the video search below.</p>
   <div class="stat" style="margin-top:12px"><div><b>${esc(rx)}</b><span>Sets × reps (week ${ph.w})</span></div><div><b>${rest?mmss(rest):'—'}</b><span>Rest</span></div><div><b>RIR ${esc(rirText(ph.i))}</b><span>Reps in reserve</span></div>${pr?`<div><b>${esc(pr.lbl)}</b><span>Personal record</span></div>`:''}</div>
   ${rest?`<div class="row" style="margin-top:10px"><button class="btn pri" data-act="timer" data-v="${rest}">Start ${mmss(rest)} rest timer</button></div>`:''}
   <div class="grid2" style="margin-top:8px">
    <div><h3 style="margin-top:14px">Muscles</h3><div class="legend" style="margin:6px 0"><span><i style="background:var(--blue)"></i>Primary: ${ex.p.map(m=>esc(MUS[m])).join(', ')}</span>${ex.s.length?`<span><i style="background:var(--sec)"></i>Secondary: ${ex.s.map(m=>esc(MUS[m])).join(', ')}</span>`:''}</div>${muscleMap(ex.p,ex.s)}</div>
    <div><h3 style="margin-top:14px">How to do it</h3><ol class="steps">${ex.st.map(s=>`<li><span>${esc(s)}</span></li>`).join('')}</ol>
     <h3 style="margin-top:14px">Breathing</h3><p>${esc(ex.br)}</p>
     ${ex.mi.length?`<h3 style="margin-top:14px">Common mistakes</h3><ul class="list">${ex.mi.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}</div>
   </div>
   <h3 style="margin-top:14px">Variations</h3><div class="lv">${['Beginner','Intermediate','Advanced'].map((l,i)=>`<div><b>${l}</b>${esc(ex.v[i]||'')}</div>`).join('')}</div>
   <h3 style="margin-top:14px">Progression</h3><p>${esc(ex.pr)}</p>
   <h3 style="margin-top:14px">Equipment</h3><p>${ex.eq.map(q=>{const E=EQ.find(z=>z.id===q);return esc(E?E.n:q)+(E&&E.st==='unc'?' (verify in your gym)':'')}).join(' · ')}</p>
   <h3 style="margin-top:14px">Alternatives</h3><div class="alts">${ex.al.filter(a=>X[a]).map(a=>`<button class="btn sm" data-act="${cur?'doswap':'ex'}" data-v="${a}" ${cur?`data-i="${idx}"`:''}>${cur?'Swap to ':''}${esc(X[a].n)}</button>`).join('')}</div>
   <h3 style="margin-top:14px">Demonstration video</h3>
   <p class="sm">No verified video is bundled. Embedding verified demos needs a licensed exercise-media library (an external API this page cannot call). <a href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">Search YouTube for “${esc(ex.n)}” demos</a> <span class="mut">(opens outside the app; results are unverified, so prefer certified coaches and physical therapists).</span></p>
   <h3 style="margin-top:14px">Your log</h3>
   ${hist.length?`<div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Sets</th><th class="n">Best e1RM</th></tr></thead><tbody>${hist.map(h=>{const it=h.items.find(i=>i.e===id);return `<tr><td>${fmtD(h.date)}</td><td>${it.sets.map(s=>s.w!=null&&s.r!=null?`${s.w}×${s.r}`:s.t!=null?(s.w?s.w+' lb ':'')+s.t+(ex.log==='c'?' min':' s'):s.r!=null?s.r+' reps':'').join(', ')}</td><td class="n">${ex.log==='wr'?Math.round(Math.max(...it.sets.map(s=>e1(s.w,s.r))))||'—':'—'}</td></tr>`}).join('')}</tbody></table></div>`:`<p class="mut sm">No sets logged yet. ${cur?'Log them on the Today screen.':'Start a workout that includes this exercise to log it.'}</p>`}
  </div>`;
  openSheet();startAnim(ex);
}
function startAnim(ex){
  cancelAnimationFrame(animRaf);const box=$('#animBox');if(!box)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){box.parentNode.querySelector('.cap').textContent='Movement loop (paused: reduced motion)';return}
  const t0=performance.now();let last=-1;
  const f=now=>{if(!$('#sheet').classList.contains('on')||!document.body.contains(box))return;
    const ph=((now-t0)/3200)%1,k=ph<.4?ph/.4:ph<.5?1:ph<.9?1-(ph-.5)/.4:0,e=k<.5?2*k*k:1-((-2*k+2)**2)/2;
    const step=Math.round(e*60);if(step!==last){last=step;const old=box.querySelector('svg');old.outerHTML=figSvg(lerpPose(ex.A,ex.B,e),ex)}
    animRaf=requestAnimationFrame(f)};
  animRaf=requestAnimationFrame(f);
}
function openSheet(){$('#sheet').classList.add('on');$('#pane').scrollTop=0;document.body.style.overflow='hidden'}
function closeSheet(){$('#sheet').classList.remove('on');document.body.style.overflow='';cancelAnimationFrame(animRaf)}
function openSwap(i){
  const it=st.cur.items[i],ex=X[it.e];
  const same=Object.values(X).filter(x=>x.id!==it.e&&!ex.al.includes(x.id)&&x.p.some(m=>ex.p.includes(m))&&x.c!=='Mobility').slice(0,8);
  const list=[...ex.al.filter(a=>X[a]).map(a=>X[a]),...same];
  $('#pane').innerHTML=`<div class="hd"><button class="x" data-act="close" aria-label="Close">${xI}</button><div class="sp"><h2 style="font-size:24px">Swap ${esc(ex.n)}</h2><div class="xs mut">Machine taken, missing equipment or joint discomfort? Pick a substitute that trains the same muscles.</div></div></div><div class="bd"><div class="libgrid" style="margin-top:12px">${list.map(x=>`<button class="libcard" data-act="doswap" data-v="${x.id}" data-i="${i}"><span class="media">${mediaFor(x.id)}</span><span><b>${esc(x.n)}</b><span class="xs mut">${x.p.map(m=>MUS[m]).join(', ')}${ex.al.includes(x.id)?' · coach pick':''}</span></span></button>`).join('')}</div></div>`;
  openSheet();
}
function openRoutine(rid){
  const r=R[rid],ph=curPhase(),rounds=roundsFor(rid,ph.i);
  $('#pane').innerHTML=`<div class="hd"><button class="x" data-act="close" aria-label="Close">${xI}</button><div class="sp"><h2 style="font-size:24px">${esc(r.n)}</h2><div class="xs mut">≈${r.min} min · ${esc(r.focus)}${rounds?` · ${rounds} rounds`:''}</div></div></div><div class="bd">${r.note?`<div class="notice">${esc(r.note)}</div>`:''}<div class="row" style="margin:12px 0"><button class="btn pri" data-act="start" data-v="${rid}">${ui.confirm===rid?'Tap again to replace current session':'Start this workout'}</button><button class="btn" data-act="copyr" data-v="${rid}">Copy for Spotr</button></div><div class="grid2">${itemsFor(rid,ph.i,ph.w).map(([e,s,rp,rest])=>previewCard(e,s,rp,rest,rounds)).join('')}</div></div>`;
  openSheet();
}
function openFinish(){
  const c=st.cur,done=c.items.reduce((a,i)=>a+i.sets.filter(s=>s.done).length,0),vol=c.items.reduce((a,i)=>a+i.sets.filter(s=>s.done).reduce((b,s)=>b+(+s.w||0)*(+s.r||0),0),0);
  $('#pane').innerHTML=`<div class="hd"><button class="x" data-act="close" aria-label="Close">${xI}</button><div class="sp"><h2 style="font-size:24px">Finish ${esc(R[c.rid].n)}</h2></div></div><div class="bd">
  <div class="stat" style="margin-top:12px"><div><b>${done}</b><span>Sets completed</span></div><div><b>${Math.round(vol).toLocaleString()}</b><span>Volume (lb × reps)</span></div><div><b>${Math.round((Date.now()-c.t0)/60000)}</b><span>Minutes</span></div></div>
  ${done?'':'<div class="notice">No sets are marked done. Tick the ✓ on each completed set so it is saved.</div>'}
  <div style="margin-top:14px"><label for="fRpe">Session effort, RPE 1–10 (drives training load)</label><div class="slider"><input type="range" id="fRpe" min="1" max="10" value="7" oninput="this.nextElementSibling.textContent=this.value"><b class="num" style="font-size:24px">7</b></div></div>
  <div style="margin-top:10px"><label for="fNotes">Notes (pain, machine settings, how it felt)</label><textarea id="fNotes" rows="3"></textarea></div>
  <div class="row" style="margin-top:14px"><button class="btn pri" data-act="save" style="flex:1">Save workout</button></div></div>`;
  openSheet();
}

/* ---------- PLAN ---------- */
function vPlan(){
  const ph=curPhase(),t=today(),m=monday(t);
  let h=`<div class="card"><div class="row"><h2 class="sp">This week</h2><span class="chip">Week ${ph.w} · ${esc(ph.P.n)}</span></div><div class="week" style="margin-top:12px">${WEEK.map((rid,i)=>{const d=addD(m,i),did=st.hist.some(x=>x.date===d);return `<button class="day ${d===t?'today':''} ${did?'did':''}" data-act="routine" data-v="${rid}"><b>${DAYS[i]}</b><span class="n">${pd(d).getDate()}</span><span class="w">${esc(R[rid].sn||R[rid].n)}</span>${did?'<span class="xs" style="color:var(--ok)">✓ done</span>':''}</button>`}).join('')}</div><p class="xs mut" style="margin-top:8px">Tap a day to preview or start it. Train at 6–7 AM: 10-minute mobility on waking, small carb + coffee 30 min before.</p></div>`;
  h+=`<div class="card"><h2>Project 185 targets</h2><div class="stat" style="margin-top:10px"><div><b>185 lb</b><span>Long-term target · lean mass</span></div><div><b>5</b><span>Structured sessions / week</span></div><div><b>130–165 g</b><span>Daily protein</span></div><div><b>200–300</b><span>Daily kcal surplus (initial estimate)</span></div><div><b>0.25–0.5 lb</b><span>Weekly gain</span></div><div><b>12 wk</b><span>First cycle (≈90 days)</span></div></div>
  <div class="f" style="margin-top:12px"><div><label for="hourSel">Workout time</label><select id="hourSel"><option value="6" ${st.hour==6?'selected':''}>6:00 AM</option><option value="7" ${st.hour==7?'selected':''}>7:00 AM</option></select></div><div><button class="btn pri" data-act="ics">Add to Apple Calendar</button></div></div>
  <p class="xs mut">Saves an .ics file with every Monday–Friday session (exercises and phase in the notes, 30-minute alert). Open it on your iPhone to import. Re-export if you change the start date.</p>
  <h3 style="margin-top:14px">Where each piece lives</h3><div class="scroll"><table class="t"><tbody><tr><td>Project 185 (this app)</td><td>Visual playbook, progression, PRs, readiness and progress dashboard</td></tr><tr><td>Spotr</td><td>Daily logging if you prefer it: use “Copy for Spotr” on any workout</td></tr><tr><td>Apple Calendar</td><td>Session schedule via the export above</td></tr><tr><td>Amazfit (if purchased)</td><td>Heart rate, sleep and resting HR: enter in Recovery and Running</td></tr><tr><td>Apartment gym</td><td>Primary training facility</td></tr><tr><td>ClassPass</td><td>Saturday or swap-day athletic classes</td></tr><tr><td>Katy Trail</td><td>Outdoor Zone 2 and long runs</td></tr></tbody></table></div></div>`;
  h+=`<div class="card"><h2>12-week roadmap</h2><div class="road">${Array.from({length:12},(_,i)=>`<i class="p${phaseIdx(i+1)+1} ${i+1===ph.w&&ph.raw>=1&&ph.raw<=12?'cur':''}">${i+1}</i>`).join('')}</div><div class="xs mut">Phase 1 · 2 · 3 · 4 shaded light to dark; outlined cell is this week.</div>
  ${PH.map((p,i)=>`<div class="phase" style="${i===ph.i?'':'border-color:var(--line)'}"><h3>Phase ${i+1} · Weeks ${p.w[0]}–${p.w[1]}: ${esc(p.n)} ${i===ph.i?'<span class="chip">Now</span>':''}</h3><p class="sm"><b>RIR ${esc(p.rir)}.</b> ${esc(p.goal)}</p><ul class="list sm">${p.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ul></div>`).join('')}
  <div class="f" style="margin-top:10px"><div><label for="startD">Program start (a Monday)</label><input type="date" id="startD" value="${esc(st.start)}"></div><div><button class="btn" data-act="setstart">Update start date</button></div></div>
  <p class="xs mut">Bodyweight: 185 lb is the long-term target. Lean gain of about 0.25–0.5 lb per week is realistic, so expect roughly +3–6 lb over these 12 weeks; reassess at week 12 rather than chasing the scale.</p></div>`;
  h+=`<h2 style="margin-top:22px">Workout library</h2><p class="mut sm">16 ready-made sessions for short mornings, travel, or a busy gym.</p><div class="grid3">${LIB.map(id=>{const r=R[id];return `<button class="routine" data-act="routine" data-v="${id}"><span><b>${esc(r.n)}</b><br><span class="xs mut">${esc(r.focus)}</span></span><span class="mins">${r.min}′</span></button>`}).join('')}</div>`;
  h+=`<div class="card" style="margin-top:20px"><h3>What this app needs beyond the page</h3><ul class="list sm">
   <li><b>Persistent storage:</b> logs save instantly in this browser and sync to your private Claude storage when you are signed in (only you can read it). Export a backup in Progress → Data.</li>
   <li><b>Licensed exercise media:</b> verified videos/GIFs need a licensed library (e.g. a commercial exercise-media API). Not included; the figures here are schematic illustrations, labelled as such.</li>
   <li><b>External APIs not connected:</b> heart rate, GPS runs, sleep and HRV (Garmin, WHOOP, Apple Health). Enter these by hand in Running and Recovery.</li>
   <li><b>Gym photos:</b> none came through with the request, so equipment is taken from your list. Machines marked “verify” need a quick check in person.</li></ul></div>`;
  return h;
}

/* ---------- LIBRARY ---------- */
function vLib(){
  let h=`<div class="seg" role="tablist">${[['ex','Exercises'],['mm','Muscle map'],['eq','Equipment']].map(([k,n])=>`<button class="${ui.lib===k?'on':''}" data-act="lib" data-v="${k}">${n}</button>`).join('')}</div>`;
  if(ui.lib==='ex'){
    const cats=['All','Push','Pull','Legs','Core','Full body','Cardio','Mobility'];
    h+=`<input id="libq" type="search" placeholder="Search ${Object.keys(X).length} exercises" value="${esc(ui.q)}" aria-label="Search exercises"><div class="filter">${cats.map(c=>`<button class="${ui.cat===c?'on':''}" data-act="cat" data-v="${c}">${c}</button>`).join('')}</div>
    <select id="eqf" aria-label="Filter by equipment"><option value="">Any equipment</option>${EQ.map(e=>`<option value="${e.id}" ${ui.eqf===e.id?'selected':''}>${esc(e.n)}</option>`).join('')}</select><div class="libgrid" style="margin-top:12px" id="libList">${libList()}</div>`;
  }else if(ui.lib==='mm'){
    const m=ui.mus,pri=m?Object.values(X).filter(x=>x.p.includes(m)):[],sec=m?Object.values(X).filter(x=>x.s.includes(m)):[];
    h+=`<div class="card"><p class="sm mut" style="margin-top:0">Tap a muscle to see every exercise that trains it.${m?` Showing <b style="color:var(--ink)">${esc(MUS[m])}</b>.`:''}</p><div style="max-width:520px;margin:0 auto">${muscleMap(m?[m]:[],[],m||'_')}</div></div>
    ${m?`<h3>Primary mover (${pri.length})</h3><div class="libgrid" style="margin-top:8px">${pri.map(libCard).join('')||'<p class="mut">None</p>'}</div><h3 style="margin-top:16px">Also works it (${sec.length})</h3><div class="libgrid" style="margin-top:8px">${sec.map(libCard).join('')||'<p class="mut">None</p>'}</div>`:''}`;
  }else{
    h+=`<div class="notice"><b>Your gym photos did not come through</b>, so this directory uses the equipment you listed. Items marked <b>Verify</b> need a 2-minute check before you rely on them.</div><div class="eqg">${EQ.map(e=>{const n=Object.values(X).filter(x=>x.eq.includes(e.id)).length;return `<div class="card"><div class="row"><h3 class="sp">${esc(e.n)}</h3><span class="chip ${e.st==='unc'?'warn':'ok'}">${e.st==='unc'?'Verify':'Confirmed'}</span></div><p class="sm">${esc(e.use)}</p>${e.note?`<p class="xs mut">${esc(e.note)}</p>`:''}<button class="btn sm" data-act="eqgo" data-v="${e.id}">${n} exercises</button></div>`}).join('')}</div><div class="notice">${esc(MISSING)}</div>`;
  }
  return h;
}
function libCard(x){return `<button class="libcard" data-act="ex" data-v="${x.id}"><span class="media">${mediaFor(x.id)}</span><span><b>${esc(x.n)}</b><span class="xs mut">${esc(x.c)} · ${x.p.map(m=>MUS[m]).join(', ')}</span></span></button>`}
function libList(){
  const q=ui.q.toLowerCase();
  const l=Object.values(X).filter(x=>(ui.cat==='All'||x.c===ui.cat)&&(!ui.eqf||x.eq.includes(ui.eqf))&&(!q||(x.n+' '+x.p.map(m=>MUS[m]).join(' ')+' '+x.s.map(m=>MUS[m]).join(' ')).toLowerCase().includes(q)));
  return l.map(libCard).join('')||'<p class="empty">No exercises match. Clear the search or filters.</p>';
}

/* ---------- PROGRESS ---------- */
const CH={};
function vProg(){
  const segs=[['over','Overview'],['prs','PRs'],['body','Bodyweight'],['run','Running'],['hyrox','HYROX'],['hist','History'],['data','Data']];
  let h=`<div class="seg">${segs.map(([k,n])=>`<button class="${ui.prog===k?'on':''}" data-act="prog" data-v="${k}">${n}</button>`).join('')}</div>`;
  const t=today();
  if(ui.prog==='over'){
    const wk=st.hist.filter(x=>x.date>=monday(t)&&x.rid!=='act').length,v=weekVolume(),bw=st.bw.slice(-1)[0];
    let streak=0;for(let i=0;i<60;i++){const m=addD(monday(t),-7*i);if(st.hist.filter(x=>x.date>=m&&x.date<addD(m,7)).length>=3)streak++;else if(i>0)break}
    h+=`<div class="stat"><div><b>${wk}/5</b><span>Workouts this week</span></div><div><b>${st.hist.length}</b><span>Total sessions</span></div><div><b>${streak}</b><span>Week streak (3+)</span></div><div><b>${bw?bw.lb+' lb':'—'}</b><span>Bodyweight</span></div></div>
    <div class="card"><h3>Weekly muscle group volume</h3><p class="xs mut">Hard sets this week (primary = 1, secondary = ½). Green band is the productive range for hypertrophy.</p><div class="bars">${Object.entries(v).map(([g,n])=>{const[a,b]=VOL_TARGET[g],mx=22;return `<div class="r"><span>${g}</span><span class="tr"><u style="left:${a/mx*100}%;width:${(b-a)/mx*100}%"></u><i style="width:${Math.min(100,n/mx*100)}%"></i></span><span class="v">${+n.toFixed(1)} sets</span></div>`}).join('')}</div></div>
    ${exChartCard()}`;
  }else if(ui.prog==='prs'){
    const p=prs();
    h+=`<div class="card"><h3>Personal records</h3>${p.length?`<div class="scroll"><table class="t"><thead><tr><th>Exercise</th><th>Best set</th><th class="n">Est. 1RM</th><th>Date</th></tr></thead><tbody>${p.map(x=>`<tr><td><a href="#" data-act="ex" data-v="${x.e}">${esc(X[x.e].n)}</a></td><td>${esc(x.lbl)}</td><td class="n">${x.e1?x.e1+' lb':'—'}</td><td>${fmtD(x.date)}</td></tr>`).join('')}</tbody></table></div><p class="xs mut">Est. 1RM uses the Epley formula (weight × (1 + reps/30)); it is a tracking number, not a max to test.</p>`:'<p class="empty">No PRs yet. Finish a workout with logged sets and your records appear here.</p>'}</div>
    ${(()=>{const r=st.runs.length?st.runs:[];const best=[[1,'1 mile'],[3.1,'5 km']].map(([d,n])=>{const c=r.filter(x=>x.dist>=d);if(!c.length)return null;const b=c.reduce((a,x)=>x.sec/x.dist<a.sec/a.dist?x:a);return `<div><b>${mmss(b.sec/b.dist)}/mi</b><span>Best pace ≥ ${n} (${fmtD(b.date)})</span></div>`}).filter(Boolean);const hy=st.hyrox.length?st.hyrox.reduce((a,x)=>x.sec<a.sec?x:a):null;return best.length||hy?`<div class="stat">${best.join('')}${hy?`<div><b>${mmss(hy.sec)}</b><span>Best HYROX: ${esc(hy.type)}</span></div>`:''}</div>`:''})()}`;
  }else if(ui.prog==='body'){
    const real=st.bw.length>0,d=real?st.bw:sampleBW();CH.bw={pts:d.map(x=>({x:pd(x.date).getTime(),y:x.lb})),goal:185,unit:'lb',dec:1};
    const first=d[0],last=d[d.length-1],wks=Math.max(1,(pd(last.date)-pd(first.date))/6048e5),rate=(last.lb-first.lb)/wks,eta=rate>0?Math.ceil((185-last.lb)/rate):null;
    h+=`<div class="card"><div class="row"><h3 class="sp">Bodyweight → 185 lb</h3>${real?'':`<span class="chip warn">Sample</span>`}</div><div class="stat" style="margin-top:8px"><div><b>${last.lb}</b><span>Latest (lb)</span></div><div><b>${rate>=0?'+':''}${rate.toFixed(2)}</b><span>lb per week</span></div><div><b>${(185-last.lb).toFixed(1)}</b><span>lb to target</span></div><div><b>${eta&&eta<520?eta+' wk':'—'}</b><span>At this rate</span></div></div><div class="fig" data-chart="bw"></div>${real?'':`<p class="xs mut">${SAMPLE_NOTE}</p>`}
    <p class="xs mut">Target pace 0.25–0.5 lb/week. Faster than ~0.75 lb/week usually means more fat gain; below 0.2 for 3 weeks, add ~150 kcal/day. Weigh first thing after waking, 3+ mornings a week.</p>
    <div class="f"><div><label for="bwD">Date</label><input type="date" id="bwD" value="${t}"></div><div><label for="bwV">Weight (lb)</label><input id="bwV" inputmode="decimal" placeholder="163.0"></div><div><button class="btn pri" data-act="bwadd">Add</button></div></div>
    ${real?`<details style="margin-top:8px"><summary>All entries (${st.bw.length})</summary><table class="t"><tbody>${st.bw.slice().reverse().map((x,i)=>`<tr><td>${fmtD(x.date)}</td><td class="n">${x.lb} lb</td><td class="n"><button class="btn sm ghost" data-act="del" data-k="bw" data-v="${st.bw.length-1-i}">Delete</button></td></tr>`).join('')}</tbody></table></details>`:''}</div>`;
  }else if(ui.prog==='run'){
    const real=st.runs.length>0,d=real?st.runs:sampleRuns();const z=d.filter(x=>x.type==='Zone 2'||x.type==='Katy Trail run');
    CH.run={pts:(z.length>1?z:d).map(x=>({x:pd(x.date).getTime(),y:x.sec/60/x.dist})),unit:'min/mi',dec:2,inv:1,fmt:v=>mmss(v*60)};
    const tot=d.filter(x=>x.date>=addD(t,-27)).reduce((a,x)=>a+x.dist,0);
    h+=`<div class="card"><div class="row"><h3 class="sp">Running performance</h3>${real?'':`<span class="chip warn">Sample</span>`}</div><div class="stat" style="margin-top:8px"><div><b>${tot.toFixed(1)} mi</b><span>Last 28 days</span></div><div><b>${d.length}</b><span>Runs logged</span></div><div><b>${mmss(d[d.length-1].sec/d[d.length-1].dist)}</b><span>Latest pace /mi</span></div></div>
    <p class="xs mut" style="margin-top:8px">${z.length>1?'Zone 2 pace over time (lower = fitter at the same easy effort)':'Pace over time'}</p><div class="fig" data-chart="run"></div>${real?'':`<p class="xs mut">${SAMPLE_NOTE}</p>`}
    <div class="f"><div><label for="rD">Date</label><input type="date" id="rD" value="${t}"></div><div><label for="rT">Type</label><select id="rT">${['Zone 2','Katy Trail run','Intervals','Tempo','Long run','Race / test','Hybrid 800 m repeats'].map(x=>`<option>${x}</option>`).join('')}</select></div><div><label for="rDi">Distance (mi)</label><input id="rDi" inputmode="decimal" placeholder="3.1"></div><div><label for="rTi">Time (mm:ss)</label><input id="rTi" placeholder="31:30"></div><div><label for="rH">Avg HR (opt.)</label><input id="rH" inputmode="numeric" placeholder="142"></div><div><button class="btn pri" data-act="runadd">Add run</button></div></div>
    ${real?`<div class="scroll" style="margin-top:10px"><table class="t"><thead><tr><th>Date</th><th>Type</th><th class="n">Dist</th><th class="n">Time</th><th class="n">Pace</th><th></th></tr></thead><tbody>${st.runs.slice().reverse().map((x,i)=>`<tr><td>${fmtD(x.date)}</td><td>${esc(x.type)}</td><td class="n">${x.dist} mi</td><td class="n">${mmss(x.sec)}</td><td class="n">${mmss(x.sec/x.dist)}</td><td class="n"><button class="btn sm ghost" data-act="del" data-k="runs" data-v="${st.runs.length-1-i}">✕</button></td></tr>`).join('')}</tbody></table></div>`:''}</div>`;
  }else if(ui.prog==='hyrox'){
    const real=st.hyrox.length>0,d=real?st.hyrox:sampleHyrox();
    const ST=['Full simulation (8 × 1 km + 8 stations)','Half sim (4 runs + 4 stations)','1 km run (fresh)','Roxzone / transitions test','SkiErg sub: elliptical 4 min','Sled push sub: 15% walk 2 min','Sled pull sub: row 30','Burpee broad jumps / burpees 30','Row sub: bike 4 min','Farmers carry 4 × 45 s','Sandbag lunge sub: 40 DB lunges','Wall ball sub: 40 thrusters'];
    h+=`<div class="card"><div class="row"><h3 class="sp">HYROX performance</h3>${real?'':`<span class="chip warn">Sample</span>`}</div><p class="sm mut">Your gym lacks a SkiErg, rower, sled and wall-ball target, so times use the substitutes from the 60-minute HYROX session. Compare like with like over the 12 weeks.</p>
    <div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Test</th><th class="n">Time</th>${real?'<th></th>':''}</tr></thead><tbody>${d.slice().reverse().map((x,i)=>`<tr><td>${fmtD(x.date)}</td><td>${esc(x.type)}</td><td class="n">${mmss(x.sec)}</td>${real?`<td class="n"><button class="btn sm ghost" data-act="del" data-k="hyrox" data-v="${st.hyrox.length-1-i}">✕</button></td>`:''}</tr>`).join('')}</tbody></table></div>${real?'':`<p class="xs mut">${SAMPLE_NOTE}</p>`}
    <div class="f" style="margin-top:10px"><div><label for="hD">Date</label><input type="date" id="hD" value="${t}"></div><div style="grid-column:span 2"><label for="hT">Test</label><select id="hT">${ST.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div><div><label for="hTi">Time (h:mm:ss or mm:ss)</label><input id="hTi" placeholder="38:10"></div><div><button class="btn pri" data-act="hyadd">Add result</button></div></div></div>`;
  }else if(ui.prog==='hist'){
    h+=`<div class="card"><h3>Workout history</h3>${st.hist.length?st.hist.slice().reverse().map(x=>`<details><summary>${fmtD(x.date)} · ${esc(x.n)} <span class="mut sm" style="margin-left:8px">${x.min||'?'} min${x.rpe?` · RPE ${x.rpe}`:''}</span></summary><div class="sm" style="padding:0 0 10px">${(x.items||[]).map(i=>`<div><b>${esc(X[i.e]?X[i.e].n:i.e)}</b>: ${i.sets.map(s=>s.w!=null&&s.r!=null?`${s.w}×${s.r}`:s.t!=null?(s.w?s.w+' lb ':'')+s.t+(X[i.e]&&X[i.e].log==='c'?' min':' s')+(s.d?' · '+s.d+' mi':''):s.r!=null?s.r+' reps':'✓').join(', ')}</div>`).join('')}${x.notes?`<p class="mut">${esc(x.notes)}</p>`:''}<button class="btn sm ghost" data-act="delh" data-v="${esc(x.id)}">Delete this workout</button></div></details>`).join(''):'<p class="empty">No workouts yet. Your first finished session appears here.</p>'}</div>`;
  }else{
    h+=`<div class="card"><h3>Storage</h3><p class="sm">${esc(cloudMsg)}</p><p class="xs mut">Logs are written to this browser immediately. When cloud sync is on, they also sync to a private store tied to your Claude account so the app shows the same data on your phone and laptop.</p>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="export">Copy backup (JSON)</button></div>
    <label for="imp" style="margin-top:14px">Restore from backup: paste JSON, then Import</label><textarea id="imp" rows="3" placeholder='{"v":1,...}'></textarea><div class="row" style="margin-top:8px"><button class="btn" data-act="import">Import</button><span class="sp"></span><button class="btn ghost" data-act="reset" style="color:var(--red)">${ui.confirm==='reset'?'Tap again to erase everything':'Erase all data'}</button></div></div>`;
  }
  return h;
}
function exChartCard(){
  const used=[...new Set(st.hist.flatMap(h=>(h.items||[]).map(i=>i.e)))].filter(e=>X[e]&&X[e].log==='wr');
  if(!used.length)return `<div class="card"><h3>Strength progress</h3><p class="empty">Log a weighted exercise and its estimated-1RM trend appears here.</p></div>`;
  const e=used.includes(ui.chartEx)?ui.chartEx:used[0];
  const pts=st.hist.filter(h=>(h.items||[]).some(i=>i.e===e)).map(h=>{const it=h.items.find(i=>i.e===e);return{x:pd(h.date).getTime(),y:Math.round(Math.max(...it.sets.map(s=>e1(s.w,s.r))))}}).filter(p=>p.y>0);
  CH.ex={pts,unit:'lb',dec:0};
  return `<div class="card"><div class="row"><h3 class="sp">Strength progress</h3><select id="chEx" style="width:auto">${used.map(u=>`<option value="${u}" ${u===e?'selected':''}>${esc(X[u].n)}</option>`).join('')}</select></div><p class="xs mut">Estimated 1RM per session</p><div class="fig" data-chart="ex"></div></div>`;
}
function drawChart(box){
  const cfg=CH[box.dataset.chart];if(!cfg)return;
  const W=box.clientWidth,H=box.clientHeight;if(!W)return;
  const P=cfg.pts.slice().sort((a,b)=>a.x-b.x);
  if(P.length<2){box.innerHTML=`<p class="empty">Add at least two entries to draw a trend.</p>`;return}
  const m={l:46,r:16,t:16,b:28};let ys=P.map(p=>p.y);if(cfg.goal)ys.push(cfg.goal);
  let lo=Math.min(...ys),hi=Math.max(...ys);const padY=(hi-lo)*.12||1;lo-=padY;hi+=padY;
  const x0=P[0].x,x1=P[P.length-1].x||x0+1;
  const X_=x=>m.l+(x-x0)/(x1-x0||1)*(W-m.l-m.r),Y_=y=>cfg.inv?m.t+(y-lo)/(hi-lo)*(H-m.t-m.b):H-m.b-(y-lo)/(hi-lo)*(H-m.t-m.b);
  const fmt=cfg.fmt||(v=>v.toFixed(cfg.dec));
  let s=`<svg viewBox="0 0 ${W} ${H}">`;
  const nt=H<180?3:4;for(let i=0;i<=nt;i++){const v=lo+(hi-lo)*i/nt,y=Y_(v);s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${m.l-6}" y="${y+4}" text-anchor="end" font-size="12" fill="var(--mut)">${esc(fmt(v))}</text>`}
  const step=W<520?Math.ceil(P.length/3):Math.ceil(P.length/6);P.forEach((p,i)=>{if(i%step===0||i===P.length-1)s+=`<text x="${X_(p.x)}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mut)">${new Date(p.x).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</text>`});
  if(cfg.goal){const y=Y_(cfg.goal);s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="${W-m.r}" y="${y-6}" text-anchor="end" font-size="12" font-weight="600" fill="var(--ok)">Goal ${cfg.goal} ${cfg.unit}</text>`}
  const path=P.map((p,i)=>`${i?'L':'M'}${X_(p.x).toFixed(1)} ${Y_(p.y).toFixed(1)}`).join(' ');
  s+=`<path d="${path} L${X_(P[P.length-1].x)} ${H-m.b} L${X_(P[0].x)} ${H-m.b} Z" fill="var(--blue)" opacity=".12"/><path d="${path}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linejoin="round"/>`;
  P.forEach(p=>s+=`<circle cx="${X_(p.x)}" cy="${Y_(p.y)}" r="3.5" fill="var(--bg2)" stroke="var(--blue)" stroke-width="2"/>`);
  const L=P[P.length-1];s+=`<text x="${Math.min(X_(L.x),W-m.r-4)}" y="${Y_(L.y)-10}" text-anchor="end" font-size="13" font-weight="700" fill="var(--ink)" style="paint-order:stroke;stroke:var(--bg2);stroke-width:4px">${esc(fmt(L.y))} ${esc(cfg.unit)}</text>`;
  box.innerHTML=s+'</svg>';
}
const chartRO=new ResizeObserver(es=>es.forEach(e=>drawChart(e.target)));
function mountCharts(){document.querySelectorAll('.fig[data-chart]').forEach(b=>{drawChart(b);chartRO.observe(b)})}

/* ---------- RECOVERY ---------- */
function vRec(){
  const t=today(),r=recFor(t)||{sleep:7,sore:2,energy:3,stress:2,rhr:''},sc=readiness(recFor(t)),b=band(sc),L=loads();
  const last=[];for(let i=6;i>=0;i--){const d=addD(t,-i);last.push({d,sc:readiness(recFor(d))})}
  const sl=(id,lab,min,max,v,step=1,hint='')=>`<div style="margin:10px 0"><label for="${id}">${lab}</label><div class="slider"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}" oninput="this.nextElementSibling.textContent=this.value"><b class="num" style="font-size:24px">${v}</b></div>${hint?`<div class="xs mut">${hint}</div>`:''}</div>`;
  let h=`<div class="grid2"><div class="card"><h3>Morning check-in</h3><p class="xs mut">30 seconds, before you train. Drives today's adjustments.</p>
   ${sl('cS','Sleep (hours)',3,11,r.sleep,.5)}${sl('cE','Energy (1 flat – 5 great)',1,5,r.energy)}${sl('cSo','Muscle soreness (1 none – 5 very sore)',1,5,r.sore)}${sl('cSt','Life stress (1 low – 5 high)',1,5,r.stress)}
   <div style="margin:10px 0"><label for="cR">Resting heart rate (optional, from your Amazfit or other watch)</label><input id="cR" inputmode="numeric" value="${esc(r.rhr||'')}" placeholder="e.g. 52"></div>
   <button class="btn pri" data-act="checkin" style="width:100%">${recFor(t)?'Update':'Save'} check-in</button></div>
   <div class="card"><h3>Readiness today</h3>${sc!=null?`<div class="row" style="align-items:flex-end"><span class="readiness" style="color:var(--${b.c==='ok'?'ok':b.c==='warn'?'warn':'red'})">${sc}</span><span class="chip ${b.c}">${b.n}</span></div><p>${esc(b.t)}</p>`:'<p class="empty">Save a check-in to see your readiness score.</p>'}
   <div class="bars" style="margin-top:12px">${last.map(x=>`<div class="r"><span>${pd(x.d).toLocaleDateString(undefined,{weekday:'short'})}</span><span class="tr"><i style="width:${x.sc||0}%;background:${x.sc==null?'transparent':x.sc>=75?'var(--ok)':x.sc>=55?'var(--warn)':'var(--red)'}"></i></span><span class="v">${x.sc??'—'}</span></div>`).join('')}</div>
   <h3 style="margin-top:14px">Training load</h3><div class="stat" style="margin-top:6px"><div><b>${Math.round(L.acute)}</b><span>7-day load (RPE × min)</span></div><div><b>${L.ratio?L.ratio.toFixed(2):'—'}</b><span>Acute : chronic</span></div></div>
   <p class="xs mut">${L.ratio==null?'Ratio appears after a few weeks of logged sessions.':L.ratio>1.5?'Load is spiking (>1.5). Hold or reduce volume this week.':L.ratio<.8?'Load is well below your norm: fine for a deload, otherwise build back up.':'Load is in the productive 0.8–1.3 range.'}</p></div></div>
   <div class="card"><h3>Recovery sessions</h3><div class="grid3" style="margin-top:8px">${['mob10','active30','sun','golf'].map(id=>`<button class="routine" data-act="routine" data-v="${id}"><span><b>${esc(R[id].n)}</b><br><span class="xs mut">${esc(R[id].focus)}</span></span><span class="mins">${R[id].min}′</span></button>`).join('')}</div></div>
   <div class="card"><h3>Fatigue rules this program uses</h3><ul class="list sm"><li>Amber readiness: +1 RIR on everything, drop the last accessory set, Friday −1 round.</li><li>Red readiness, or two amber days in a row: swap to recovery or Zone 2.</li><li>A lift stalls for 2 sessions running: hold the weight, check sleep and food before adding load.</li><li>Sharp or joint pain (not muscle burn): stop that exercise and use Swap. Persistent pain is a reason to see a physio, not to push through.</li><li>Fuel for 6 AM training: a banana or toast + coffee 30 min before; protein breakfast after.</li></ul></div>`;
  return h;
}

/* ================= ROUTER & EVENTS ================= */
function render(){
  header();
  $('#tabs').innerHTML=TABS.map(([k,n])=>`<button class="${ui.tab===k?'on':''}" data-act="go" data-v="${k}" aria-label="${n}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>${n}</button>`).join('');
  const v={today:vToday,plan:vPlan,lib:vLib,prog:vProg,rec:vRec}[ui.tab]();
  $('#main').innerHTML=v;mountCharts();
}
function go(t){ui.tab=t;ui.confirm=null;if(location.hash!=='#'+t)history.replaceState(null,'','#'+t);render();window.scrollTo(0,0)}
function fromHash(){const h=location.hash.slice(1);if(['today','plan','lib','prog','rec'].includes(h))ui.tab=h}
window.addEventListener('hashchange',()=>{fromHash();render()});
document.addEventListener('click',ev=>{
  unlockAudio();
  const b=ev.target.closest('[data-act]');
  if(!b){if(ev.target===$('#sheet'))closeSheet();return}
  const a=b.dataset.act,v=b.dataset.v,i=b.dataset.i!=null?+b.dataset.i:null,j=b.dataset.j!=null?+b.dataset.j:null;
  if(b.tagName==='A')ev.preventDefault();
  const reS=()=>{save();render()};
  switch(a){
   case'go':closeSheet();go(v);break;
   case'close':closeSheet();break;
   case'ex':openEx(v,i);break;
   case'start':startSession(v);if(ui.confirm===v)openRoutine(v);break;
   case'routine':openRoutine(v);break;
   case'timer':startTimer(+v,'Rest');break;
   case'done':{const s=st.cur.items[i].sets[j],it=st.cur.items[i],ex=X[it.e];s.done=!s.done;
     if(s.done){document.querySelectorAll(`[data-i="${i}"][data-j="${j}"][data-k]`).forEach(inp=>{if(inp.value===''&&inp.placeholder!==''){inp.value=inp.placeholder;s[inp.dataset.k]=inp.placeholder}});
       if(st.cur.rounds){if(i===st.cur.items.length-1)startTimer(105,`Round ${j+1} done: rest`)}else if(it.rest)startTimer(it.rest,`Rest · next: ${j+1<it.sets.length?'set '+(j+2):'next exercise'}`)}
     reS();break}
   case'addset':st.cur.items[i].sets.push({});st.cur.items[i].s++;reS();break;
   case'swap':openSwap(i);break;
   case'doswap':st.cur.items[i].e=v;st.cur.items[i].sets.forEach(s=>{delete s.w;delete s.r;delete s.t;delete s.d});save();closeSheet();render();toast('Swapped to '+X[v].n);break;
   case'finish':openFinish();break;
   case'save':finishSession($('#fRpe').value,$('#fNotes').value);break;
   case'discard':if(ui.confirm!=='discard'){ui.confirm='discard';toast('Tap Discard again to delete this unsaved session.');break}ui.confirm=null;st.cur=null;stopTimer();reS();break;
   case'sat':ui.satAct=v;render();break;
   case'satsave':{const h={id:uid(),date:today(),rid:'act',n:ui.satAct,min:+$('#satMin').value||60,rpe:+$('#satRpe').value||5,items:[]};st.hist.push(h);ui.satAct=null;save(['core',monthKey(h.date)]);render();toast('Activity logged.');break}
   case'lib':ui.lib=v;render();break;
   case'rmmedia':removeMedia(v);break;
   case'ics':saveIcs();break;
   case'copyr':{const t=routineText(v);navigator.clipboard?.writeText(t).then(()=>toast('Copied. Paste it into Spotr.'),()=>toast('Clipboard blocked in this view.'));break}
   case'cat':ui.cat=v;render();break;
   case'eqgo':ui.lib='ex';ui.eqf=v;ui.cat='All';render();break;
   case'prog':ui.prog=v;ui.confirm=null;render();break;
   case'setstart':{const d=$('#startD').value;if(d){st.start=monday(d);save();render();toast('Program start set to '+fmtD(st.start))}break}
   case'bwadd':{const lb=parseFloat($('#bwV').value),d=$('#bwD').value;if(!(lb>80&&lb<400)||!d){toast('Enter a weight in lb.');break}st.bw=st.bw.filter(x=>x.date!==d).concat({date:d,lb:+lb.toFixed(1)}).sort((a,b)=>a.date.localeCompare(b.date));reS();break}
   case'runadd':{const dist=parseFloat($('#rDi').value),sec=parseT($('#rTi').value);if(!(dist>0)||!sec){toast('Enter distance and time (mm:ss).');break}st.runs.push({date:$('#rD').value||today(),type:$('#rT').value,dist,sec,hr:+$('#rH').value||null});st.runs.sort((a,b)=>a.date.localeCompare(b.date));reS();break}
   case'hyadd':{const sec=parseT($('#hTi').value);if(!sec){toast('Enter a time like 38:10.');break}st.hyrox.push({date:$('#hD').value||today(),type:$('#hT').value,sec});st.hyrox.sort((a,b)=>a.date.localeCompare(b.date));reS();break}
   case'del':st[b.dataset.k].splice(+v,1);reS();break;
   case'delh':{const h=st.hist.find(x=>x.id===v);if(ui.confirm!=='h'+v){ui.confirm='h'+v;b.textContent='Tap again to delete';break}st.hist=st.hist.filter(x=>x.id!==v);ui.confirm=null;save(['core',monthKey(h.date)]);render();break}
   case'checkin':{const t=today(),o={date:t,sleep:+$('#cS').value,energy:+$('#cE').value,sore:+$('#cSo').value,stress:+$('#cSt').value,rhr:+$('#cR').value||null};st.rec=st.rec.filter(x=>x.date!==t).concat(o).sort((a,b)=>a.date.localeCompare(b.date));reS();toast('Readiness '+readiness(o)+' · '+band(readiness(o)).n);break}
   case'export':{const txt=JSON.stringify(st);navigator.clipboard?.writeText(txt).then(()=>toast('Backup copied. Paste it into a note or email to yourself.'),()=>{$('#imp').value=txt;toast('Clipboard blocked: backup placed in the box below, copy it manually.')});break}
   case'import':{try{const o=JSON.parse($('#imp').value);if(!o||!Array.isArray(o.hist))throw 0;st=Object.assign({},DEF,o);st.upd={};const ks=new Set(['core']);st.hist.forEach(h=>ks.add(monthKey(h.date)));save([...ks]);render();toast('Backup restored.')}catch(e){toast('That does not look like a Project 185 backup.')}break}
   case'reset':if(ui.confirm!=='reset'){ui.confirm='reset';render();break}{const ks=new Set(['core']);st.hist.forEach(h=>ks.add(monthKey(h.date)));st=Object.assign({},DEF,{upd:{}});ui.confirm=null;save([...ks]);render();toast('All data erased.')}break;
  }
});
document.addEventListener('input',ev=>{
  const t=ev.target;
  if(t.dataset.k&&t.dataset.i!=null&&st.cur){const s=st.cur.items[+t.dataset.i].sets[+t.dataset.j];s[t.dataset.k]=t.value;clearTimeout(t._s);t._s=setTimeout(()=>save(),600)}
  else if(t.id==='libq'){ui.q=t.value;$('#libList').innerHTML=libList()}
});
document.addEventListener('change',ev=>{const t=ev.target;if(t.id==='upf'){const ex=document.querySelector('#pane h2');uploadMedia(ui.exId,t.files[0]);return}if(t.id==='hourSel'){st.hour=+t.value;save();return}if(t.id==='eqf'){ui.eqf=t.value;$('#libList').innerHTML=libList()}else if(t.id==='chEx'){ui.chartEx=t.value;render()}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('#sheet').classList.contains('on'))closeSheet()});
$('#main').addEventListener('click',ev=>{const m=ev.target.closest('[data-m]');if(m&&ui.tab==='lib'&&ui.lib==='mm'){ui.mus=m.dataset.m;render()}});
fromHash();render();cloudInit();loadLocalMedia();
window.P185={X,R,figSvg,thumb,pairSvg};
