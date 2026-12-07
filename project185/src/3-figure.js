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
/* anatomical renderer: shaded body, muscle bellies coloured by role */
const MC={body:'#eceef1',far:'#d5d9df',line:'#8f97a3',base:'#dde1e6',p:'#e2462f',s:'#f2a48f'};
function muscleLv(ex){const L={};(ex.s||[]).forEach(m=>L[m]=1);(ex.p||[]).forEach(m=>L[m]=2);return L}
const lvC=(v,far)=>v===2?MC.p:v===1?MC.s:(far?'#cdd2d9':MC.base);
function capsule(a,b,r1,r2,fill){
  const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
  return `<path d="M${f1(a[0]+nx*r1)} ${f1(a[1]+ny*r1)} L${f1(b[0]+nx*r2)} ${f1(b[1]+ny*r2)} L${f1(b[0]-nx*r2)} ${f1(b[1]-ny*r2)} L${f1(a[0]-nx*r1)} ${f1(a[1]-ny*r1)} Z" fill="${fill}"/><circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${r1}" fill="${fill}"/><circle cx="${f1(b[0])}" cy="${f1(b[1])}" r="${r2}" fill="${fill}"/>`;
}
function belly(a,b,at,off,F,rxk,ry,fill,op=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;let nx=-dy/L,ny=dx/L;
  if(nx*F[0]+ny*F[1]<0){nx=-nx;ny=-ny}
  const cx=a[0]+dx*at+nx*off,cy=a[1]+dy*at+ny*off,ang=Math.atan2(dy,dx)/DG;
  return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(L*rxk)}" ry="${ry}" transform="rotate(${f1(ang)} ${f1(cx)} ${f1(cy)})" fill="${fill}" opacity="${op}"/>`;
}
function limb(segs,far,lv,F){
  // segs: [a,b,r1,r2,bellies[]]  outline pass then fill pass then bellies
  const base=far?MC.far:MC.body;let o='',f='',m='';
  segs.forEach(([a,b,r1,r2])=>{o+=capsule(a,b,r1+1.3,r2+1.3,MC.line);f+=capsule(a,b,r1,r2,base)});
  segs.forEach(([a,b,r1,r2,bl])=>(bl||[]).forEach(([at,off,rxk,ry,v])=>{if(v||!far)m+=belly(a,b,at,off,F,rxk,ry,lvC(v,far),far?.8:1)}));
  return o+f+m;
}
function figInner(p,ex,opt={}){
  const J=joints(p),q=J.q,front=q.vw==='f',lv=opt.lv||muscleLv(ex||{});
  const g=k=>lv[k]||0,mx=(...k)=>Math.max(...k.map(g));
  const F=front?[0,-1]:[Math.cos((q.t-90)*DG),-Math.sin((q.t-90)*DG)];
  const {back,fr}=propsSvg(ex?ex.pp:opt.pp,J,front);
  const arm=(sh,el,ha,far)=>limb([[sh,el,6.2,4.8,front?[[.5,0,.32,4,g('biceps')]]:[[.5,1.6,.3,2.9,g('biceps')],[.5,-1.6,.3,2.9,g('triceps')]]],[el,ha,4.7,3.4,[[.35,0,.3,3,g('forearms')]]],[ha,ha,3.8,3.8]],far,lv,F)+`<circle cx="${f1(sh[0])}" cy="${f1(sh[1])}" r="6.6" fill="${lvC(mx('fdelt','sdelt','rdelt'),far)}" stroke="${MC.line}" stroke-width="1"/>`;
  const leg=(hp,kn,an,to,far)=>limb([[hp,kn,9,6.3,front?[[.45,0,.36,6,mx('quads','adductors')]]:[[.45,2.6,.34,4.4,mx('quads','adductors','hipflex')],[.48,-2.8,.32,4,g('hams')]]],[kn,an,6.1,3.7,[[.32,front?0:-1.8,.3,4,g('calves')]]],[an,to,3.4,2.6]],far,lv,F);
  let s='';
  s+=`<line x1="4" y1="183" x2="236" y2="183" stroke="#d3d8df" stroke-width="1.5"/>`+back;
  if(front){
    s+=leg(J.hp2,J.kn2,J.an2,J.to2,0)+leg(J.hp,J.kn,J.an,J.to,0);
    const T=[J.sh,J.sh2,J.hp2,J.hp];const poly=(pts,fill,sw)=>`<path d="M${pts.map(x=>f1(x[0])+' '+f1(x[1])).join(' L')} Z" fill="${fill}" stroke="${fill}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    s+=poly(T,MC.line,13)+poly(T,MC.body,10.5);
    const nk=J.nk,u=[(J.hip[0]-nk[0])/LEN.t,(J.hip[1]-nk[1])/LEN.t],r=[(J.sh[0]-J.sh2[0])/32,(J.sh[1]-J.sh2[1])/32];
    const at=(k,side)=>[nk[0]+u[0]*LEN.t*k+r[0]*side,nk[1]+u[1]*LEN.t*k+r[1]*side];
    const el2=(c,rx,ry,v)=>`<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${rx}" ry="${ry}" fill="${lvC(v)}" transform="rotate(${f1(q.t-90)} ${f1(c[0])} ${f1(c[1])})"/>`;
    s+=el2(at(.2,-7),7.5,5.5,g('chest'))+el2(at(.2,7),7.5,5.5,g('chest'))+el2(at(.62,0),6,11,mx('abs'))+el2(at(.6,-11),2.6,8,g('obliques'))+el2(at(.6,11),2.6,8,g('obliques'));
    s+=arm(J.sh2,J.el2,J.ha2,0)+arm(J.sh,J.el,J.ha,0);
    s+=capsule(J.nk,PT(J.nk,q.h,9),5.5,5,MC.line)+capsule(J.nk,PT(J.nk,q.h,9),4.3,4,MC.body)+`<circle cx="${f1(J.hd[0])}" cy="${f1(J.hd[1])}" r="10.5" fill="${MC.body}" stroke="${MC.line}" stroke-width="1.3"/>`;
  }else{
    s+=leg(J.hip,J.kn2,J.an2,J.to2,1)+arm(J.sh,J.el2,J.ha2,1);
    s+=limb([[J.hip,J.sh,10.5,12]],0,lv,F);
    const tl=(at,off,rk,ry,v)=>belly(J.hip,J.sh,at,off,F,rk,ry,lvC(v));
    s+=tl(.74,5.5,.2,5.2,g('chest'))+tl(.36,6.2,.22,4.6,g('abs'))+tl(.4,1.5,.16,4.5,g('obliques'))+tl(.66,-5.5,.24,5.4,mx('lats','upperback','traps'))+tl(.24,-6.2,.17,4.2,g('lowerback'));
    s+=belly(PT(J.hip,q.t+180,1),J.hip,0,-7,F,4,6.4,lvC(g('glutes')));
    s+=capsule(J.sh,PT(J.sh,q.h,10),5.6,5,MC.line)+capsule(J.sh,PT(J.sh,q.h,10),4.3,3.9,MC.body)+`<circle cx="${f1(J.hd[0])}" cy="${f1(J.hd[1])}" r="10.5" fill="${MC.body}" stroke="${MC.line}" stroke-width="1.3"/>`;
    const fc=PT(J.hd,q.h-90,7.5);s+=`<circle cx="${f1(fc[0])}" cy="${f1(fc[1])}" r="1.4" fill="${MC.line}"/>`;
    s+=leg(J.hip,J.kn,J.an,J.to,0)+arm(J.sh,J.el,J.ha,0);
  }
  return s+fr;
}
const VB='0 -20 240 210';
function figSvg(p,ex,opt={}){return `<svg viewBox="${VB}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${figInner(p,ex,opt)}</svg>`}
function moveArrow(ex){
  const A=joints(ex.A),B=joints(ex.B);let best=null,d=0;
  for(const k of ['ha','an','sh','hip','kn']){const dd=Math.hypot(A[k][0]-B[k][0],A[k][1]-B[k][1]);if(dd>d){d=dd;best=k}}
  if(d<14)return '';const a=A[best],b=B[best],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);
  const c=[mx-dy/L*L*.22,my+dx/L*L*.22],sa=[a[0]+dx*.12,a[1]+dy*.12],eb=[b[0]-dx*.12,b[1]-dy*.12];
  return `<path d="M${f1(sa[0])} ${f1(sa[1])} Q${f1(c[0])} ${f1(c[1])} ${f1(eb[0])} ${f1(eb[1])}" fill="none" stroke="#2f7dff" stroke-width="2.4" stroke-dasharray="5 4" marker-end="url(#ah)"/>`;
}
function pairSvg(id){
  const ex=X[id];if(!ex)return '';
  const lab=ex.lab||['Start','Finish'];
  return `<svg viewBox="0 -20 480 210" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(ex.n)}: ${esc(lab[0])} to ${esc(lab[1])}"><defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#2f7dff"/></marker></defs><g>${figInner(ex.A,ex)}</g><g transform="translate(240 0)">${figInner(ex.B,ex)}<g opacity=".9">${moveArrow(ex)}</g></g><line x1="240" y1="-6" x2="240" y2="176" stroke="#e3e6eb" stroke-width="1.5"/><text x="10" y="-4" font-size="12" font-weight="700" fill="#6b7280">START</text><text x="250" y="-4" font-size="12" font-weight="700" fill="#6b7280">FINISH</text></svg>`;
}
function thumb(id,which){const ex=X[id];if(!ex)return '';return figSvg(which==='A'?ex.A:ex.B,ex)}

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
