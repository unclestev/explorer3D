/* Sounds of the world round the car (owner 2026-12-21, "start phase 3": "better tyre and rain sounds"): rain (falling outside, drumming on
   the roof from the seat), tyres hissing on a wet road, the whoosh of traffic going by on its own side (left / right), the scrape along a
   wall, and thunder after each flash. All made from noise in code, no recordings; on the engine's sound output (js/enh/sound.js), so the
   cabin muffles them too. Heard on foot and parked as well. ⚙️ A/V: Weather and traffic volume, 0 to 10, and the Sound switch. */
(()=>{
'use strict';
const AT=YD.AT, WX=YD.WX; let vol=6; try{ const v=localStorage.getItem('ydAmbVol'); if(v!==null&&isFinite(+v)) vol=clampV(+v); }catch(e){}
function clampV(v){ return Math.max(0,Math.min(10,Math.round(v)||0)); }
const LV={rain:.10,roof:.5,hiss:.16,pass:.5,scrape:.3,thunder:.9};
let N=null, last={}, bolt=0, tN=0; const L={rain:0,roof:0,hiss:0,scrape:0,pass:[0,0]};
const SO=()=>window.SOUND, raining=()=>AT&&AT.wx&&AT.wx.type==='rain'?Math.min(1.4,AT.wx.int||.6):0;
const afoot=()=>mode==='walk', driving=()=>mode==='car'||mode==='tractor';
/* is there anything here to hear with the engine off? (sound.js lets the audio sleep otherwise) */
const live=()=>!!(SO()&&SO().on)&&vol>0&&!document.hidden&&(driving()||afoot())&&(raining()>0||!!(AT&&AT.wx&&AT.wx.thunder)||L.pass[0]>.004||L.scrape>.01);
function build(c,out){
  const sr=c.sampleRate, white=c.createBuffer(1,sr*2,sr), d=white.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  /* the roof: ~110 drops a second, each a short knock at its own pitch */
  const roof=c.createBuffer(1,sr*3,sr), r=roof.getChannelData(0), n=r.length;
  for(let k=0;k<330;k++){ const t0=Math.floor(Math.random()*n), f=(240+Math.random()*760)*6.283/sr, a=.12+.5*Math.pow(Math.random(),3), q=sr*(.004+Math.random()*.01), len=Math.min(q*6,n)|0;
    for(let i=0;i<len;i++) r[(t0+i)%n]+=Math.sin(i*f)*Math.exp(-i/q)*a; }
  const loop=b=>{ const s=c.createBufferSource(); s.buffer=b; s.loop=true; s.start(0,Math.random()); return s; }, W=loop(white);
  const ch=(src,type,f,q)=>{ const b=c.createBiquadFilter(), g=c.createGain(); b.type=type; b.frequency.value=f; b.Q.value=q; g.gain.value=0; src.connect(b); b.connect(g); g.connect(out); return {f:b.frequency,g:g.gain,n:g}; };
  const o={c,out,white,rain:ch(W,'highpass',1400,.3),roof:ch(loop(roof),'lowpass',1600,.4),hiss:ch(W,'bandpass',2900,.5),scrape:ch(W,'bandpass',1700,2.2),pass:[]};
  for(let i=0;i<2;i++){ const p=ch(W,'bandpass',620,.6); if(c.createStereoPanner){ const s=c.createStereoPanner(); p.n.disconnect(); p.n.connect(s); s.connect(out); p.pan=s.pan; } o.pass.push(p); }
  return o; }
function set(k,param,v,tc){ if(Math.abs((last[k]??-9)-v)<Math.max(.0015,Math.abs(v)*.03)) return; last[k]=v; param.setTargetAtTime(v,N.c.currentTime,tc||.1); }
function thunder(far){ const c=N.c, t=c.currentTime+far, s=c.createBufferSource(), b=c.createBiquadFilter(), g=c.createGain(), k=LV.thunder*vol/6*(1-.12*far); s.buffer=N.white; s.loop=true;
  b.type='lowpass'; b.frequency.setValueAtTime(far<1?900:260,t); b.frequency.exponentialRampToValueAtTime(70,t+2.4); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(k,t+.05+far*.08);
  for(let i=1;i<7;i++) g.gain.linearRampToValueAtTime(k*(.25+.6*Math.random())*Math.exp(-i*.38),t+.1+far*.08+i*.5); g.gain.linearRampToValueAtTime(0,t+4.4);
  s.connect(b); b.connect(g); g.connect(N.out); s.start(t); s.stop(t+4.5); s.onended=()=>g.disconnect(); }
/* the two nearest cars: how loud, which side, coming or going */
function traffic(){ const T=window.TRAFFIC&&TRAFFIC.state, a=[]; if(!T||!T.on||flying()) return a; const px=S.lng*MLNG, py=S.lat*MLAT, h=rad(afoot()?S.camB:S.hdg), sh=Math.sin(h), ch=Math.cos(h), mv=Math.abs(S.v||0);
  for(const g of T.agents){ if(!g.mesh||!(g.fade>.5)) continue; const dx=g.px-px, dy=g.py-py, d=Math.hypot(dx,dy); if(d>70) continue; const v=g.v/SPEEDUP; if(v<1&&mv<1) continue;
    const vx=Math.sin(g.hd)*v-(afoot()?0:sh*(S.v||0)), vy=Math.cos(g.hd)*v-(afoot()?0:ch*(S.v||0)), rel=Math.hypot(vx,vy), away=(vx*dx+vy*dy)/Math.max(1,d);
    a.push({d,l:Math.min(1,rel/26)*(.35+.65*Math.min(1,v/12))/(1+(d/7)*(d/7)),pan:Math.max(-.85,Math.min(.85,(dx*ch-dy*sh)/Math.max(6,d))),f:(430+rel*13)*(1-Math.max(-.12,Math.min(.12,away/340*2)))}); }
  return a.sort((x,y)=>y.l-x.l); }
FRAME_HOOKS.push(function ambience(dt){ const so=SO(); if(!so) return false; const A=so.state; tN-=dt||.016; if(tN>0) return false; tN=.033;
  const on=so.on&&vol>0&&!document.hidden&&(driving()||afoot()), k=on?vol/6:0, R=raining(), dry=1-.9*(WX&&WX.in||0), seat=driving()&&!!(window.COCKPIT&&COCKPIT.on), v=driving()?Math.abs(S.v||0):0;
  L.rain=k*LV.rain*R*dry*(seat?.8:1); L.roof=k*LV.roof*R*dry*(seat?1:0); L.hiss=driving()&&onRoad?k*LV.hiss*Math.min(1,R*1.6)*Math.pow(Math.min(1,v/30),1.3)*dry:0; L.scrape=k*LV.scrape*(window.FEEL?FEEL.rub||0:0);
  const tr=on?traffic():[]; for(let i=0;i<2;i++) L.pass[i]=tr[i]?k*LV.pass*tr[i].l*dry*(R?1.25:1):0;
  if(!A.ctx||!A.bus) return false; if(!N||N.c!==A.ctx){ if(!live()) return false; try{ N=build(A.ctx,A.bus); last={}; }catch(e){ console.warn('ambience',e); vol=0; return false; } }
  if(A.ctx.state!=='running') return false;
  set('rain',N.rain.g,L.rain,.3); set('roof',N.roof.g,L.roof,.25); set('hiss',N.hiss.g,L.hiss); set('hf',N.hiss.f,2300+v*28,.2); set('scr',N.scrape.g,L.scrape*(.7+.6*Math.random()),.03); set('sf',N.scrape.f,1100+v*60,.1);
  for(let i=0;i<2;i++){ const p=N.pass[i], c=tr[i]; set('p'+i,p.g,L.pass[i],.07); if(c){ set('pf'+i,p.f,c.f,.1); if(p.pan) set('pp'+i,p.pan,c.pan,.08); } }
  const fl=WX&&WX.flash||0; if(on&&AT.wx.thunder&&fl>bolt+.2) thunder(.35+Math.random()*3); bolt=fl; return false; });
function setVol(v){ vol=clampV(v); try{ localStorage.setItem('ydAmbVol',String(vol)); }catch(e){} paint(); }
const el=document.getElementById('ambVol'), num=document.getElementById('ambVolN');
function paint(){ if(el&&+el.value!==vol) el.value=vol; if(num) num.textContent=vol; }
if(el){ el.addEventListener('input',e=>{ e.stopPropagation(); setVol(el.value); }); el.addEventListener('click',e=>e.stopPropagation()); } paint();
if(SO()) SO().state.hold=live;
window.AMBIENCE={levels:L,LV,live,setVol,build,thunder:()=>N&&thunder(.4),get vol(){ return vol; }};
})();
