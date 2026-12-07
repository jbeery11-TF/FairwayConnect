/* ================= FIGURE ENGINE ================= */
const DG=Math.PI/180;
const LEN={t:52,ua:30,fa:27,th:42,sh:40,ft:12};
const ANG=['t','h','a','f','a2','f2','l','s','l2','s2','fa','fa2'];
function norm(p){
  const q=Object.assign({},p);
  q.h=q.h??q.t;
  if(q.vw==='f'){q.a2=q.a2??180-q.a;q.f2=q.f2??180-q.f;q.l2=q.l2??180-q.l;q.s2=q.s2??180-q.s;q.fa=q.fa??0;q.fa2=q.fa2??180}
  else{q.a2=q.a2??q.a;q.f2=q.f2??q.f;q.l2=q.l2??q.l;q.s2=q.s2??q.s;q.fa=q.fa??q.s+90;q.fa2=q.fa2??(p.fa!=null?p.fa:q.s2+90)}
  q.tc=q.tc||0;return q;
}
function lerpPose(A,B,k){
  const a=norm(A),b=norm(B),o={vw:a.vw};
  o.x=a.x+(b.x-a.x)*k;o.y=a.y+(b.y-a.y)*k;o.tc=a.tc+(b.tc-a.tc)*k;
  for(const n of ANG){const d=((b[n]-a[n]+540)%360)-180;o[n]=a[n]+d*k}
  return o;
}
const PT=(o,ang,len)=>[o[0]+len*Math.cos(ang*DG),o[1]-len*Math.sin(ang*DG)];
function joints(p){
  const q=norm(p),J={q};
  J.hip=[q.x,q.y];
  if(q.vw==='f'){
    const rv=[Math.cos((q.t-90)*DG),-Math.sin((q.t-90)*DG)];
    const nk=PT(J.hip,q.t,LEN.t);
    J.nk=nk;J.hd=PT(nk,q.h,18);
    J.sh=[nk[0]+16*rv[0],nk[1]+16*rv[1]];J.sh2=[nk[0]-16*rv[0],nk[1]-16*rv[1]];
    J.hp=[q.x+9*rv[0],q.y+9*rv[1]];J.hp2=[q.x-9*rv[0],q.y-9*rv[1]];
    J.el=PT(J.sh,q.a,LEN.ua);J.ha=PT(J.el,q.f,LEN.fa);J.el2=PT(J.sh2,q.a2,LEN.ua);J.ha2=PT(J.el2,q.f2,LEN.fa);
    J.kn=PT(J.hp,q.l,LEN.th);J.an=PT(J.kn,q.s,LEN.sh);J.kn2=PT(J.hp2,q.l2,LEN.th);J.an2=PT(J.kn2,q.s2,LEN.sh);
    J.to=PT(J.an,q.fa,8);J.to2=PT(J.an2,q.fa2,8);
  }else{
    J.sh=PT(J.hip,q.t,LEN.t);J.sh2=J.sh;J.hd=PT(J.sh,q.h,18);J.hp=J.hip;J.hp2=J.hip;
    J.el=PT(J.sh,q.a,LEN.ua);J.ha=PT(J.el,q.f,LEN.fa);J.el2=PT(J.sh,q.a2,LEN.ua);J.ha2=PT(J.el2,q.f2,LEN.fa);
    J.kn=PT(J.hip,q.l,LEN.th);J.an=PT(J.kn,q.s,LEN.sh);J.kn2=PT(J.hip,q.l2,LEN.th);J.an2=PT(J.kn2,q.s2,LEN.sh);
    J.to=PT(J.an,q.fa,LEN.ft);J.to2=PT(J.an2,q.fa2,LEN.ft);
  }
  return J;
}
const f1=n=>Math.round(n*10)/10;
const ln=(a,b,w,c,extra='')=>`<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const SEGMAP={chest:'torso',lats:'torso',upperback:'torso',lowerback:'torso',abs:'torso',obliques:'torso',traps:'torso',biceps:'ua',triceps:'ua',fdelt:'ua',sdelt:'ua',rdelt:'ua',forearms:'fa',quads:'th',hams:'th',glutes:'th',adductors:'th',hipflex:'th',calves:'sh'};
function hlFor(ex){const h={};(ex.p||[]).forEach(m=>{if(SEGMAP[m])h[SEGMAP[m]]=1});return h}
const EQC='var(--eq)';
function propsSvg(pp,J,front){
  let back='',fr='';
  for(const pr of pp||[]){
    const k=Array.isArray(pr)?pr[0]:pr,a=Array.isArray(pr)?pr:[];
    if(k==='b'){const[,x1,x2,y]=a;back+=`<rect x="${x1}" y="${y}" width="${x2-x1}" height="9" rx="3" fill="${EQC}"/>`+ln([x1+8,y+9],[x1+8,180],4,EQC)+ln([x2-8,y+9],[x2-8,180],4,EQC)}
    else if(k==='ib'){const[,x,y,ang,len,noSeat]=a;const e=PT([x,y],ang,len);back+=ln([x,y],e,9,EQC);if(!noSeat)back+=ln([x-8,y],[x+34,y],9,EQC);back+=ln([x+12,y+4],[x+12,180],4,EQC)+ln([x-14,180],[x+38,180],4,EQC)}
    else if(k==='c'){const[,ax,ay,tw]=a;if(tw)back+=`<rect x="${ax-6}" y="-12" width="12" height="192" rx="3" fill="${EQC}" opacity=".55"/>`;const hs=front?[J.ha]:[J.ha2,J.ha];fr+=hs.map(h=>ln(h,[ax,ay],1.8,'var(--cyan)')).join('')+`<circle cx="${ax}" cy="${ay}" r="5" fill="var(--bg2)" stroke="var(--cyan)" stroke-width="2"/>`}
    else if(k==='rope'){fr+=ln(J.ha,[J.ha[0]-4,J.ha[1]+9],3,'var(--cyan)')+ln(J.ha,[J.ha[0]+4,J.ha[1]+9],3,'var(--cyan)')}
    else if(k==='bar'){fr+=ln([J.ha[0]-14,J.ha[1]],[J.ha[0]+14,J.ha[1]],4,EQC)}
    else if(k==='db'||k==='db1'){const hs=k==='db1'?[J.ha]:(front?[J.ha,J.ha2]:[J.ha2,J.ha]);fr+=hs.map((h,i)=>`<circle cx="${f1(h[0])}" cy="${f1(h[1])}" r="7.5" fill="${EQC}" stroke="var(--bg3)" stroke-width="2" ${(!front&&i===0&&hs.length>1)?'opacity=".6"':''}/><circle cx="${f1(h[0])}" cy="${f1(h[1])}" r="2.5" fill="var(--bg3)"/>`).join('')}
    else if(k==='dbc'){const h=J.ha;fr+=`<rect x="${f1(h[0]-5)}" y="${f1(h[1]-11)}" width="10" height="22" rx="3" fill="${EQC}" stroke="var(--bg3)" stroke-width="1.5"/>`}
    else if(k==='dbh'){fr+=`<circle cx="${f1(J.hip[0])}" cy="${f1(J.hip[1]-11)}" r="8" fill="${EQC}" stroke="var(--bg3)" stroke-width="2"/>`}
    else if(k==='smith'){const rx=a[1];back+=ln([rx,-12],[rx,180],6,EQC)+ln([rx-12,152],[rx+12,152],4,'var(--warn)');fr+=ln([rx,J.sh[1]-3],[J.sh[0]-5,J.sh[1]-3],2,EQC)+`<circle cx="${f1(J.sh[0]-5)}" cy="${f1(J.sh[1]-3)}" r="6.5" fill="${EQC}" stroke="var(--bg3)" stroke-width="2"/>`}
    else if(k==='tm'||k==='tmi'){back+=`<g ${k==='tmi'?'transform="rotate(-5 120 182)"':''}><rect x="36" y="180" width="178" height="8" rx="3" fill="${EQC}"/>${ln([206,180],[200,96],5,EQC)}<rect x="186" y="84" width="30" height="12" rx="3" fill="${EQC}"/>${ln([200,112],[176,112],4,EQC)}</g>`}
    else if(k==='bike'){const hp=J.hip,cr=[hp[0]+28,hp[1]+52];back+=ln([hp[0]-11,hp[1]+9],[hp[0]+11,hp[1]+9],6,EQC)+ln([hp[0],hp[1]+9],cr,5,EQC)+`<circle cx="${cr[0]+46}" cy="${cr[1]}" r="22" fill="none" stroke="${EQC}" stroke-width="5"/>`+ln(cr,[cr[0]+46,cr[1]],5,EQC)+ln([cr[0]+46,cr[1]],[J.ha[0]+2,J.ha[1]+6],5,EQC)+ln([J.ha[0]-6,J.ha[1]+2],[J.ha[0]+8,J.ha[1]+2],5,EQC)+ln([cr[0]-30,180],[cr[0]+76,180],5,EQC)+ln(cr,[cr[0]-20,180],4,EQC)}
    else if(k==='stair'){back+=`<rect x="128" y="152" width="74" height="7" rx="2" fill="${EQC}"/><rect x="104" y="173" width="98" height="7" rx="2" fill="${EQC}"/>`+ln([210,40],[210,180],6,EQC)+ln([150,92],[210,92],5,EQC)}
    else if(k==='ell'){back+=`<rect x="40" y="168" width="170" height="8" rx="3" fill="${EQC}"/>`+ln([196,172],[190,62],5,EQC)+ln(J.ha,[188,150],4,EQC)+ln(J.ha2,[188,150],3,EQC,'opacity=".6"')+ln([J.an[0]-8,J.an[1]+6],[J.an[0]+12,J.an[1]+6],4,EQC)+ln([J.an2[0]-8,J.an2[1]+6],[J.an2[0]+12,J.an2[1]+6],4,EQC,'opacity=".6"')}
    else if(k==='mat'){back+=`<rect x="10" y="181" width="220" height="5" rx="2" fill="${EQC}" opacity=".55"/>`}
    else if(k==='wall'){back+=`<rect x="${a[1]-8}" y="-12" width="8" height="196" fill="${EQC}" opacity=".5"/>`}
    else if(k==='lp'){const hp=J.hip,e=PT([hp[0]-7,hp[1]+8],J.q.t,62);back+=ln([hp[0]-7,hp[1]+8],e,9,EQC)+ln([hp[0]-14,hp[1]+12],[hp[0]+22,hp[1]+12],7,EQC)+ln([hp[0]+4,hp[1]+14],[hp[0]+4,180],5,EQC)+ln([30,180],[226,180],5,EQC);const px=J.an[0]+8;fr+=ln([px,J.an[1]-26],[px,J.an[1]+20],7,EQC);back+=ln([px+6,J.an[1]],[226,J.an[1]+30],4,EQC,'opacity=".6"')}
    else if(k==='pd'){back+=`<rect x="176" y="-12" width="11" height="192" rx="3" fill="${EQC}"/>`+ln([181,-6],[J.ha[0],-6],5,EQC)+ln([J.hip[0]-22,J.hip[1]+9],[J.hip[0]+30,J.hip[1]+9],7,EQC)+ln([J.hip[0]+4,J.hip[1]+12],[J.hip[0]+4,180],5,EQC)+`<circle cx="${f1(J.kn[0]-4)}" cy="${f1(J.kn[1]-12)}" r="6.5" fill="${EQC}"/>`;fr+=ln([J.ha[0],-6],J.ha,1.8,'var(--cyan)')+ln([J.ha[0]-24,J.ha[1]],[J.ha[0]+24,J.ha[1]],4,EQC)}
    else if(k==='ext'){back+=ln([J.hip[0]-16,J.hip[1]+9],[J.kn[0]+2,J.hip[1]+9],7,EQC)+ln([J.hip[0]-12,J.hip[1]+6],[J.hip[0]-14,J.hip[1]-50],8,EQC)+ln([J.hip[0]+10,J.hip[1]+12],[J.hip[0]+10,180],5,EQC)+ln([40,180],[200,180],5,EQC);const sp=PT(J.an,J.q.s+90,-6);fr+=`<circle cx="${f1(sp[0])}" cy="${f1(sp[1])}" r="6.5" fill="${EQC}"/>`}
    else if(k==='fp'){fr+=ln([J.an[0]+8,J.an[1]-22],[J.an[0]+8,180],7,EQC)}
  }
  return{back,fr};
}
function figSvg(p,ex,opt={}){
  const J=joints(p),q=J.q,front=q.vw==='f',hl=opt.hl||{};
  const C='var(--fig)',C2='var(--fig2)',H='var(--blue)';
  const c=(seg,base)=>hl[seg]?H:base;
  const {back,fr}=propsSvg(ex?ex.pp:opt.pp,J,front);
  let s=`<svg viewBox="0 -20 240 210" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`;
  s+=ln([4,183],[236,183],1.5,'var(--line)');
  s+=back;
  if(front){
    s+=ln(J.hp2,J.kn2,13,c('th',C))+ln(J.kn2,J.an2,10.5,c('sh',C))+ln(J.an2,J.to2,6,C);
    s+=ln(J.hp,J.kn,13,c('th',C))+ln(J.kn,J.an,10.5,c('sh',C))+ln(J.an,J.to,6,C);
    s+=`<path d="M${f1(J.sh[0])} ${f1(J.sh[1])} L${f1(J.sh2[0])} ${f1(J.sh2[1])} L${f1(J.hp2[0])} ${f1(J.hp2[1])} L${f1(J.hp[0])} ${f1(J.hp[1])} Z" fill="${c('torso',C)}" stroke="${c('torso',C)}" stroke-width="10" stroke-linejoin="round"/>`;
    s+=ln(J.sh2,J.el2,10,c('ua',C))+ln(J.el2,J.ha2,8.5,c('fa',C));
    s+=ln(J.sh,J.el,10,c('ua',C))+ln(J.el,J.ha,8.5,c('fa',C));
    s+=ln(J.nk,PT(J.nk,q.h,8),7,C)+`<circle cx="${f1(J.hd[0])}" cy="${f1(J.hd[1])}" r="10" fill="${C}"/>`;
  }else{
    s+=ln(J.hip,J.kn2,13,hl.th?'var(--blue2)':C2)+ln(J.kn2,J.an2,10.5,hl.sh?'var(--blue2)':C2)+ln(J.an2,J.to2,6,C2);
    s+=ln(J.sh,J.el2,10,hl.ua?'var(--blue2)':C2)+ln(J.el2,J.ha2,8.5,hl.fa?'var(--blue2)':C2);
    const mid=[(J.hip[0]+J.sh[0])/2,(J.hip[1]+J.sh[1])/2],lp=[Math.cos((q.t+90)*DG),-Math.sin((q.t+90)*DG)];
    const cp=[mid[0]+lp[0]*q.tc*2,mid[1]+lp[1]*q.tc*2];
    s+=`<path d="M${f1(J.hip[0])} ${f1(J.hip[1])} Q${f1(cp[0])} ${f1(cp[1])} ${f1(J.sh[0])} ${f1(J.sh[1])}" fill="none" stroke="${c('torso',C)}" stroke-width="16" stroke-linecap="round"/>`;
    s+=ln(J.sh,PT(J.sh,q.h,9),7,C)+`<circle cx="${f1(J.hd[0])}" cy="${f1(J.hd[1])}" r="10" fill="${C}"/>`;
    s+=ln(J.hip,J.kn,13,c('th',C))+ln(J.kn,J.an,10.5,c('sh',C))+ln(J.an,J.to,6,C);
    s+=ln(J.sh,J.el,10,c('ua',C))+ln(J.el,J.ha,8.5,c('fa',C));
  }
  s+=fr+'</svg>';
  return s;
}
function thumb(id,which){const ex=X[id];if(!ex)return '';return figSvg(which==='A'?ex.A:ex.B,ex,{hl:hlFor(ex)})}

/* ================= MUSCLE MAP ================= */
const MSH={f:[],b:[]};
function el(id,cx,cy,rx,ry,r,side,mir=1){MSH[side].push([id,`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${cx} ${cy})"/>`]);if(mir)MSH[side].push([id,`<ellipse cx="${120-cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${-r} ${120-cx} ${cy})"/>`])}
el('sdelt',32,53,6.5,9,22,'f');el('fdelt',39,55,6,8.5,8,'f');el('chest',47,63,12,8.5,-6,'f');el('biceps',30,81,5.5,12,6,'f');el('forearms',25.5,108,5,13,8,'f');
MSH.f.push(['abs','<rect x="51.5" y="70" width="17" height="42" rx="6"/>']);el('obliques',44,94,5,13,-6,'f');el('hipflex',50,121,5,7,-22,'f');el('quads',46.5,151,8.5,22,4,'f');el('adductors',56,146,3.6,15,-4,'f');el('calves',45,206,5,15,3,'f');
MSH.b.push(['traps','<path d="M60 37 L77 49 L60 80 L43 49 Z"/>']);el('sdelt',31,52,5,8,28,'b');el('rdelt',36,56,6.5,8,14,'b');el('triceps',30,82,6,13,6,'b');el('forearms',25.5,108,5,13,8,'b');el('upperback',51,64,5.5,9,-8,'b');el('lats',44.5,86,8.5,17,12,'b');
MSH.b.push(['lowerback','<rect x="53" y="92" width="14" height="20" rx="5"/>']);el('glutes',50,126,10,11,0,'b');el('hams',47.5,158,8,20,2,'b');el('calves',47,201,6.2,14,2,'b');
const SIL=`<circle cx="60" cy="18" r="11"/><rect x="54" y="27" width="12" height="12" rx="4"/><path d="M34 44 Q60 37 86 44 L90 58 Q85 90 80 112 L82 132 Q60 140 38 132 L40 112 Q35 90 30 58 Z"/>`+[[1,0],[0,1]].map(([m])=>{const X=x=>m?120-x:x;return `<line x1="${X(31)}" y1="50" x2="${X(27)}" y2="93" stroke-width="13"/><line x1="${X(27)}" y1="93" x2="${X(23)}" y2="122" stroke-width="10"/><circle cx="${X(22)}" cy="129" r="5.5"/><line x1="${X(48)}" y1="130" x2="${X(46)}" y2="182" stroke-width="18"/><line x1="${X(46)}" y1="182" x2="${X(47)}" y2="236" stroke-width="12"/><line x1="${X(47)}" y1="240" x2="${X(m?42:52)}" y2="244" stroke-width="7"/>`}).join('');
function bodySvg(side,prim,sec,sel){
  const P=new Set(prim||[]),Sx=new Set(sec||[]);
  let s=`<svg viewBox="0 0 120 252" role="img" aria-label="${side==='f'?'Front':'Back'} muscle map"><g fill="var(--sil)" stroke="var(--sil)" stroke-linecap="round">${SIL}</g>`;
  for(const[id,sh] of MSH[side]){const f=P.has(id)?'var(--blue)':Sx.has(id)?'var(--sec)':'var(--mus)';s+=`<g data-m="${id}" fill="${f}" ${sel?'style="cursor:pointer"':''} ${sel===id?'stroke="var(--cyan)" stroke-width="2"':''}><title>${MUS[id]}</title>${sh}</g>`}
  return s+'</svg>';
}
function muscleMap(prim,sec,sel){return `<div class="mm"><div>${bodySvg('f',prim,sec,sel)}<div class="lab">Front</div></div><div>${bodySvg('b',prim,sec,sel)}<div class="lab">Back</div></div></div>`}
