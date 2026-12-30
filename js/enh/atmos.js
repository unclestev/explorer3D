/* Real time of day and live weather. */
(()=>{
'use strict';
const {ENH,EMPTY,PXM,UNDER,mz,mzE,safe,addUnder,srcName,img,addImg,onReady,onTick,psd,polyDist,segX,abbr,post,octa,rrect,ISZ,BILL}=YD;

/* ---------- 4. REAL TIME OF DAY + LIVE WEATHER ----------
   The sun's real position over the car sets how dark the map is, the sky, which way buildings are lit,
   lit windows after dark and the SUV's headlights. Current conditions from Open-Meteo (free, no key) add
   rain, snow, fog, cloud dimming and lightning. For testing, ?hour=21.5 fixes the clock and ?wx=63 fixes
   the weather (WMO code). */
const QS=(()=>{ try{ return new URLSearchParams(location.search); }catch(e){ return {get:()=>null}; } })();
const FIX_HOUR=QS.get('hour')!=null&&isFinite(+QS.get('hour'))?+QS.get('hour'):null, FIX_WX=QS.get('wx')!=null&&isFinite(+QS.get('wx'))?+QS.get('wx'):null;
function nowDate(){ if(FIX_HOUR==null) return new Date(); const d=new Date(); d.setHours(0,0,0,0); return new Date(d.getTime()+FIX_HOUR*3600000); }
// solar altitude/azimuth in degrees (azimuth clockwise from north); accurate to well under a degree
function sunPos(date,lat,lng){
  const R=Math.PI/180, d=date.getTime()/86400000-10957.5;
  const g=(357.529+.98560028*d)*R, q=280.459+.98564736*d, L=(q+1.915*Math.sin(g)+.020*Math.sin(2*g))*R, e=(23.439-.00000036*d)*R;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)), dec=Math.asin(Math.sin(e)*Math.sin(L));
  const gmst=(18.697374558+24.06570982441908*d)%24, H=(gmst*15+lng)*R-ra, la=lat*R;
  const alt=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(H));
  return {alt:alt/R,az:((az/R)+360)%360};
}
// WMO weather code -> what to draw
function wxFrom(code){
  const c=+code, W={code:c,type:null,int:0,fog:0,thunder:false,icon:'☀️',text:'Clear'};
  if(c===1){ W.icon='🌤️'; W.text='Mostly clear'; } else if(c===2){ W.icon='⛅'; W.text='Partly cloudy'; } else if(c===3){ W.icon='☁️'; W.text='Overcast'; }
  else if(c===45||c===48){ W.icon='🌫️'; W.text=c===48?'Freezing fog':'Fog'; W.fog=.85; }
  else if(c>=51&&c<=57){ W.icon='🌦️'; W.text=c>=56?'Freezing drizzle':'Drizzle'; W.type='rain'; W.int=c===51||c===56?.2:c===53?.3:.4; }
  else if(c>=61&&c<=67){ W.icon='🌧️'; W.text=(c>=66?'Freezing rain':c===61?'Light rain':c===63?'Rain':'Heavy rain'); W.type='rain'; W.int=c===61||c===66?.4:c===63?.7:1; }
  else if(c>=71&&c<=77){ W.icon='🌨️'; W.text=c===77?'Snow grains':c===71?'Light snow':c===73?'Snow':'Heavy snow'; W.type='snow'; W.int=c===71||c===77?.35:c===73?.65:1; }
  else if(c>=80&&c<=82){ W.icon='🌧️'; W.text=c===80?'Rain showers':'Heavy showers'; W.type='rain'; W.int=c===80?.5:c===81?.8:1; }
  else if(c===85||c===86){ W.icon='🌨️'; W.text='Snow showers'; W.type='snow'; W.int=c===85?.5:.9; }
  else if(c>=95){ W.icon='⛈️'; W.text='Thunderstorm'; W.type='rain'; W.int=.9; W.thunder=true; }
  return W;
}
const AT={wx:wxFrom(FIX_WX!=null?FIX_WX:0), cloud:FIX_WX!=null?(FIX_WX>=3?1:FIX_WX===2?.5:0):0, temp:null, tzOff:null, wxAt:null, wxT:0, wxBusy:false,
  k:-1, windows:false, beams:null, lastKey:''};
const tintEl=document.getElementById('tint'), wxlEl=document.getElementById('wxl'), fogEl=document.getElementById('fog'), flashEl=document.getElementById('flash'), wxCv=document.getElementById('wx');
async function loadWeather(){
  if(AT.wxBusy||FIX_WX!=null) return; AT.wxBusy=true; AT.wxT=Date.now();
  const lat=S.lat, lng=S.lng, ctl=new AbortController(), to=setTimeout(()=>ctl.abort(),8000);
  try{
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}`+
      `&current=temperature_2m,weather_code,cloud_cover,visibility,precipitation,snowfall,snow_depth`+
      `&minutely_15=precipitation,snowfall&past_minutely_15=2&forecast_minutely_15=1&temperature_unit=fahrenheit&timezone=auto`,{signal:ctl.signal});
    if(!r.ok) throw new Error('weather '+r.status);
    const j=await r.json(), c=j.current||{};
    AT.wx=wxFrom(c.weather_code||0); AT.cloud=Math.max(0,Math.min(1,(c.cloud_cover??0)/100));
    // The weather code is a coarse summary and often still says "overcast" while light or patchy rain is falling.
    // Use the measured precipitation too: the current 15-minute amount and the 15-minute slots around now.
    const m=j.minutely_15||{}, sum=a=>Array.isArray(a)?a.reduce((x,y)=>Math.max(x,+y||0),0):0;
    const rate=Math.max(+c.precipitation||0,sum(m.precipitation))*4;             // mm per hour
    const snowing=(+c.snowfall||0)>0||sum(m.snowfall)>0||(c.temperature_2m!=null&&c.temperature_2m<=33);
    if(!AT.wx.type&&!AT.wx.fog&&rate>=.1){
      const code=snowing?(rate<1?71:rate<4?73:75):(rate<2.5?61:rate<7.6?63:65);
      AT.wx=wxFrom(code); AT.cloud=Math.max(AT.cloud,.85); }
    AT.rate=rate;
    if(c.visibility!=null&&c.visibility<3000) AT.wx.fog=Math.max(AT.wx.fog,Math.min(.9,(3000-c.visibility)/2500));
    AT.temp=c.temperature_2m!=null?Math.round(c.temperature_2m):null; AT.tzOff=j.utc_offset_seconds!=null?j.utc_offset_seconds:null;
    // snow already lying on the ground there (Open-Meteo's weather-model snow depth, metres -> inches): js/enh/snowcover.js
    // shows that much snow while ⚙️ Weather is Real (owner 2026-11-29); custom weather picks don't use it
    AT.snowIn=c.snow_depth!=null&&isFinite(+c.snow_depth)?Math.max(0,+c.snow_depth*39.37):null;
    AT.real={wx:AT.wx,cloud:AT.cloud,snowIn:AT.snowIn}; AT.wxAt=[lng,lat]; usePick(false);
  }catch(e){ console.warn('weather',e&&e.message||e); AT.wxAt=[lng,lat]; }
  finally{ clearTimeout(to); AT.wxBusy=false; }
}
// refresh every 5 minutes, after driving 8 km, and whenever you come back to the app after 2+ minutes away
onTick(5000,function weatherTick(){
  const moved=AT.wxAt?meters(AT.wxAt[1],AT.wxAt[0],S.lat,S.lng):1e9;
  if(moved>8000||Date.now()-AT.wxT>5*60000) loadWeather();
});
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&Date.now()-AT.wxT>2*60000) loadWeather(); });
// local clock at the car (Open-Meteo gives the place's UTC offset; the device clock otherwise)
function clock(){
  const d=nowDate(); let h,m;
  if(AT.tzOff!=null&&FIX_HOUR==null){ const t=new Date(d.getTime()+AT.tzOff*1000); h=t.getUTCHours(); m=t.getUTCMinutes(); } else { h=d.getHours(); m=d.getMinutes(); }
  return (h%12||12)+':'+String(m).padStart(2,'0')+(h<12?' AM':' PM');
}
function hudLine(){
  if(!wxlEl) return; const W=AT.wx, known=FIX_WX!=null||AT.temp!=null||pick!=='real';
  let t=(known?W.icon+' '+(AT.temp!=null?AT.temp+'°F · ':'')+W.text+' · ':(AT.k>.5?'🌙 ':'')) + clock();
  const sn=window.SNOWCOVER?SNOWCOVER.inches:0; if(sn>=.5) t=t.replace(/ · ([^·]+)$/,' · '+Math.round(sn)+' in of snow · $1');   // js/enh/snowcover.js: how deep it is
  if(wxlEl.textContent!==t) wxlEl.textContent=t;
}
// colours
const mix=(a,b,t)=>{ const A=parseInt(a.slice(1),16), B=parseInt(b.slice(1),16), f=(s)=>Math.round(((A>>s)&255)+(((B>>s)&255)-((A>>s)&255))*t);
  return '#'+((1<<24)|(f(16)<<16)|(f(8)<<8)|f(0)).toString(16).slice(1); };
const clamp01=v=>v<0?0:v>1?1:v;
// lit-window pattern for buildings after dark (dark walls, some warm windows)
function windowImage(){
  addImg('enh-win',img(64,64,(x,w,h)=>{ x.fillStyle='#262c3a'; x.fillRect(0,0,w,h);
    for(let r=0;r<4;r++) for(let c=0;c<4;c++){ const on=hash(r*5+1,c*3+2)<.55;
      x.fillStyle=on?(hash(c,r+9)<.3?'#fff3c4':'#ffc95c'):'#394154'; x.fillRect(4+c*16,4+r*16,8,9); } }));
}
// houses after dark (owner 2026-11-21: "windows on houses… like a skyscraper… all windows"): the grid of lit windows is only
// for buildings over 12 m; houses get dark lap siding instead, and the nearest ones show their own real windows
// (js/enh/buildings.js facades), some lit
function houseImage(){
  addImg('enh-house',img(64,64,(x,w,h)=>{ x.fillStyle='#2c3038'; x.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=8){ x.fillStyle='#363b44'; x.fillRect(0,y,w,5); x.fillStyle='#22262d'; x.fillRect(0,y+5,w,1); } }));
}
function setWindows(on){
  if(on===AT.windows) return; AT.windows=on; if(on) houseImage();
  const H=['coalesce',['get','render_height'],['get','height'],['get','h'],6];
  for(const id of blockIds) safe('windows',()=>{ if(!map.getLayer(id)) return;
    map.setPaintProperty(id,'fill-extrusion-pattern',on?['case',['>',H,12],'enh-win','enh-house']:undefined); });
}
/* headlight beams on the ground ahead of the car (chase view) and in the cockpit: one soft pool from the car's two lamps.
   Chase view (owner 2026-12-12: "just lines on the ground… doesn't look like it is coming from the headlights"): it was
   two hard-edged 18 m stripes, for every car. Now the same kind of pool as the cockpit's, lit from right at the bumper
   (brightest a few metres out, the two cones widening and merging), plus a soft glow at each lamp (makeGlow) so the light
   is seen to come from the headlights. Cockpit (owner 2026-11-21: "relocate the headlight beams in a more accurate
   location"): real low beams light the lane from a few metres ahead to ~35 m on the left and ~60 m on the right (US
   low-beam cut-off reaches further on the kerb side), brightest around 15-25 m, spreading to the shoulders; cut short in
   front of a building (cockpit.js blocksAt). */
function makeBeams(){
  const ck=!!(window.COCKPIT&&COCKPIT.on&&COCKPIT.lamps); if(ck) return makeCkBeams(COCKPIT.lamps());
  const C=(typeof CARSPEC!=='undefined'&&CARSPEC)||{lamp:.68,front:2.4};   // headlight spacing and bumper position of the chosen car
  return makePool({lamp:C.lamp,front:C.front,col:[255,246,222]},false);
}
function makeCkBeams(C){ return makePool(C,true); }
function makePool(C,ck){
  const W=ck?14:12, L=ck?64:40, cw=256, ch=ck?1024:640, c=document.createElement('canvas'); c.width=cw; c.height=ch;
  const x=c.getContext('2d'), im=x.createImageData(cw,ch), d=im.data, col=C.col||[255,248,232];
  const ss=(a,b,v)=>{ const t=Math.max(0,Math.min(1,(v-a)/(b-a))); return t*t*(3-2*t); };
  for(let j=0;j<ch;j++){ const dz=(1-(j+.5)/ch)*L;                              // metres ahead of the bumper (row 0 = far end)
    for(let i=0;i<cw;i++){ const lx=((i+.5)/cw-.5)*W;                        // metres right of the centre line
      let lat=0; for(const s of [-1,1]){ const w=(ck?.35:.22)+.3*dz, u=(lx-s*C.lamp-.12*dz*.25)/w; lat+=Math.exp(-u*u); }   // each lamp's cone, aimed a touch right
      lat=Math.min(1,lat*.75);
      const reach=(ck?34:24)+(ck?26:14)*ss(-1.5,3.5,lx);                     // cut-off: short on the left, long on the kerb side
      const along=ck?ss(.5,5,dz)*(.5+.5*Math.exp(-Math.pow((dz-19)/13,2)))*(1-ss(reach-10,reach+4,dz))
        :ss(0,1.2,dz)*(.45+.55*Math.exp(-Math.pow((dz-7)/7,2)))*(1-ss(reach-9,reach+3,dz));   /* chase: lit from the bumper, brightest ~7 m out */
      const a=Math.min(1,lat*along)*(ck?.62:.7)*(1-ss(W/2-2.2,W/2,Math.abs(lx))), k=(j*cw+i)*4;   // fades out before the decal's edges
      d[k]=col[0]; d[k+1]=col[1]; d[k+2]=col[2]; d[k+3]=Math.round(a*255); } }
  x.putImageData(im,0,0);
  const tex=new THREE.CanvasTexture(c);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(W,L),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2; m.position.set(0,ck?.05:.06,-(C.front+L/2)); m.visible=false; m.userData={ck,L,front:C.front,len:1}; car.add(m); return m;
}
/* a soft glow on each headlamp while the lights are on (chase view only: from the seat the lamps are out of sight), at
   the lamp's height on this car (LAMPY, m above the ground; anything else .8) */
const LAMPY={timemachine:.56,explorer:.99,explorerphoto:.86,explorerxlt:1.0,explorerxltv2:1.0,suv3:.92,raptor:1.15,escalade:1.13,navigator:.95,navi19:.93,aviator:.93,navi23:.95,javelin3d2:.62,muscle70:.62,modely:.90,modelx:.85,expedition:1.0,snowplow:1.3,garbagetruck:1.0,garbage:1.36,garbage2:1.41,tractor:1.91,snowmobile:.72};
let glowTex=null;
function makeGlow(){
  const C=(typeof CARSPEC!=='undefined'&&CARSPEC)||{lamp:.68,front:2.4}, key=typeof CARKEY==='string'?CARKEY:'';
  if(!glowTex){ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,250,1)'); g.addColorStop(.18,'rgba(255,250,235,.75)'); g.addColorStop(.5,'rgba(255,240,210,.18)'); g.addColorStop(1,'rgba(255,240,210,0)');
    x.fillStyle=g; x.fillRect(0,0,64,64); glowTex=new THREE.CanvasTexture(c); }
  const grp=new THREE.Group(), mat=new THREE.SpriteMaterial({map:glowTex,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:.8});
  const md=typeof MODELS==='object'&&MODELS[key], f=C.sig&&C.sig.front;
  if(f&&md&&md.g){                                                   // the car's measured headlights (CARS[key].sig.front), in the model's frame
    for(const s of [-1,1]){ const sp=new THREE.Sprite(mat), n=f[5]; sp.position.set(s*(f[0]+.03*Math.sin(n)),f[1],f[2]+.03*Math.cos(n)); const gz=(C.shine&&C.shine.glow)||.5; sp.scale.set(gz,gz,1); grp.add(sp); }
    grp.visible=false; grp.userData={key,onModel:true}; md.g.add(grp); return grp; }
  for(const s of [-1,1]){ const sp=new THREE.Sprite(mat); sp.position.set(s*C.lamp,LAMPY[key]||.8,-(C.front+.06)); sp.scale.set(.6,.6,1); grp.add(sp); }
  grp.visible=false; grp.userData={key,onModel:false}; car.add(grp); return grp;
}
// in the cockpit: stop the pool at the first building straight ahead (it would paint across the wall otherwise)
function cutCkBeams(b){ if(!b||!b.userData.ck||!window.COCKPIT||!COCKPIT.blocksAt) return; const u=b.userData;
  let f=1; try{ const h=S.hdg*Math.PI/180, kx=111320*Math.cos(S.lat*Math.PI/180);
    for(let dz=4;dz<=u.L;dz+=4){ const ah=u.front+dz, lng=S.lng+Math.sin(h)*ah/kx, lat=S.lat+Math.cos(h)*ah/111320;
      if(COCKPIT.blocksAt(lng,lat).some(g=>contains(g.geometry,lng,lat))){ f=Math.max(.06,(dz-2)/u.L); break; } } }catch(e){}
  if(Math.abs(f-u.len)<.01) return; u.len=f; b.scale.y=f; b.position.z=-(u.front+u.L*f/2); b.material.map.repeat.y=f; b.material.map.offset.y=0; dirty=true; }
AT.apply=()=>applyAtmos();
window.ATMOS={get k(){ return AT.k||0; },   /* how dark it is: 0 by day, 1 at night */ again:()=>{ AT.lastKey=''; safe('light again',applyAtmos); }};
function applyAtmos(){
  const W=AT.wx, sp=sunPos(nowDate(),S.lat,S.lng), alt=sp.alt;
  const k=clamp01((6-alt)/14);                                    // 0 in daylight (sun >6 deg), 1 by nautical dusk (-8 deg)
  const gold=alt>-4&&alt<10?1-Math.abs(alt-3)/7:0;                 // warm light around sunrise and sunset
  const wet=W.type?W.int:0, cl=Math.max(AT.cloud,W.fog*.8,wet*.8);
  const key=[k.toFixed(2),gold.toFixed(2),cl.toFixed(2),W.fog.toFixed(2),W.code,POWER?1:0,window.HAZE&&HAZE.active()?1:0].join();
  AT.k=k; AT.sun=sp; hudLine();
  if(key===AT.lastKey) return; AT.lastKey=key;
  // map darkness and colour
  const br=1-.47*k-.13*cl*(1-k), sat=1-.3*k-.3*cl, sep=.25*gold*(1-cl);
  if(POWER){ mapEl.style.filter='';                               // a plain overlay costs far less than filtering the map every frame
    if(tintEl){ const a=Math.min(.62,.5*k+.14*cl*(1-k)), g=.12*gold*(1-cl)*(1-k);
      tintEl.style.background=g>a?`rgba(255,150,70,${g.toFixed(3)})`:`rgba(10,16,38,${a.toFixed(3)})`; tintEl.style.opacity=(Math.max(a,g)>.01)?'1':'0'; } }
  else { if(tintEl) tintEl.style.opacity='0';
    mapEl.style.filter=(br>.99&&sat>.99&&sep<.01)?'':`brightness(${br.toFixed(3)}) saturate(${sat.toFixed(3)}) sepia(${sep.toFixed(3)})`; }
  // sky
  const grey='#b8c2cc';
  let sky=mix('#7ab8ea','#0b1a3a',k), hor=mix('#eaf3fb','#1e2d4f',k);
  if(gold>0){ hor=mix(hor,'#f6a35c',gold*.8*(1-cl)); sky=mix(sky,'#6d7fc4',gold*.3); }
  sky=mix(sky,mix(grey,'#141b2a',k),cl*.75); hor=mix(hor,mix('#dde3ea','#1c2433',k),cl*.75);
  AT.hor=hor; AT.sky=sky;                                                       // the haze's colour (js/enh/haze.js draws it: this MapLibre has no setSky)
  if(document.body) document.body.style.background=sky;
  // fog bank toward the horizon
  if(fogEl){ fogEl.style.opacity=String(window.HAZE&&HAZE.active()?0:Math.min(.8,W.fog+wet*.25)); fogEl.style.filter=k>.05?`brightness(${(1-.72*k).toFixed(2)})`:''; }
  // buildings lit from the real sun direction; moonlight-blue and dim at night
  safe('light',()=>map.setLight({anchor:'map',position:[1.15,sp.az,Math.max(12,Math.min(80,90-Math.max(alt,8)))],
    color:k>.5?'#a9b8ff':mix('#ffffff','#ffc58a',gold*.7),intensity:.45-.2*k}));
  setWindows(k>.6&&!POWER);                                         // textured buildings cost more to draw
  // the SUV: dimmer, cooler light on the model at night; headlights and brighter tail lights
  safe('carlight',()=>{
    const hemi=scene.children.find(o=>o&&o.isHemisphereLight), rink=!!(window.RINK&&RINK.playing&&RINK.playing()); if(hemi) hemi.intensity=rink?.85:.85-.5*k-.2*cl*(1-k);        /* under an arena's lights it is always day (js/enh/rink.js asks again on the way in and out) */
    sun.intensity=rink?.7:.9*(1-k)*(1-.5*cl)+.08;
    headM.color.setHex(lightsOn()?0xfffbe6:0xf4f8ff); tailOff.color.setHex(lightsOn()?0xc01820:0x8a1216);
    if(!AT.beams) AT.beams=makeBeams();
  });
  updateBeams(); dirty=true;
}
// a different car has its lamps elsewhere: rebuild the beams for it
const prevCar=window.onCarChange;
window.onCarChange=(k)=>{ if(prevCar) prevCar(k); safe('beams',()=>{ const b=AT.beams; if(b){ car.remove(b); b.geometry.dispose(); b.material.map.dispose(); b.material.dispose(); AT.beams=makeBeams(); updateBeams(); } }); };
/* headlight switch (owner 2026-11-22, Controls: L key / ◻ on the wheel / left stick click): Auto (on after dusk, as
   before) → On → Off. Saved on this device (ydLights). window.LIGHTS = {mode, on(), cycle()} */
var lightMode='auto'; try{ const v=localStorage.getItem('ydLights'); if(v==='on'||v==='off') lightMode=v; }catch(e){}
function lightsOn(){ return lightMode==='on'||lightMode!=='off'&&AT.k>.35; }   /* hoisted: applyAtmos can run first */
window.LIGHTS={get mode(){ return lightMode; }, on:lightsOn,
  cycle(){ lightMode=lightMode==='auto'?'on':lightMode==='on'?'off':'auto'; try{ localStorage.setItem('ydLights',lightMode); }catch(e){}
    if(typeof toast==='function') toast(lightMode==='auto'?'💡 Headlights: Auto':lightMode==='on'?'💡 Headlights: On':'Headlights: Off',1400);
    safe('carlight',()=>{ headM.color.setHex(lightsOn()?0xfffbe6:0xf4f8ff); tailOff.color.setHex(lightsOn()?0xc01820:0x8a1216); });
    if(!AT.beams) safe('beams',()=>{ AT.beams=makeBeams(); }); updateBeams(); dirty=true; } };
function updateBeams(){ let b=AT.beams; if(!b) return; const on=lightsOn()&&(mode==='car'||mode==='tractor')&&!(typeof carDark==='function'&&carDark());   /* switched off: no headlights */
  const ck=!!(window.COCKPIT&&COCKPIT.on&&COCKPIT.lamps);
  if(!!b.userData.ck!==ck||ck&&b.userData.key!==COCKPIT.lamps().key){   // into / out of the cockpit, or another car: the other kind of beam
    car.remove(b); b.geometry.dispose(); b.material.map.dispose(); b.material.dispose(); b=AT.beams=makeBeams(); if(ck) b.userData.key=COCKPIT.lamps().key; }
  if(b.visible!==on){ b.visible=on; dirty=true; }
  if(on&&ck) cutCkBeams(b);
  const key=typeof CARKEY==='string'?CARKEY:'';
  const wantModel=!!(CARSPEC&&CARSPEC.sig&&typeof MODELS==='object'&&MODELS[key]);   /* its model has loaded since: move the glow onto its lamps */
  if(AT.glow&&(AT.glow.userData.key!==key||AT.glow.userData.onModel!==wantModel)){ if(AT.glow.parent) AT.glow.parent.remove(AT.glow); AT.glow.children[0].material.dispose(); AT.glow=null; }   // another car: its lamps are elsewhere
  if(!AT.glow&&on) safe('beams',()=>{ AT.glow=makeGlow(); });
  const gv=on&&!ck; if(AT.glow&&AT.glow.visible!==gv){ AT.glow.visible=gv; dirty=true; } }
onTick(10000,function atmosTick(){ applyAtmos(); });
onTick(300,updateBeams);

// rain, snow and lightning on their own canvas; the loop only runs while something is falling
const WX={parts:[],run:false,last:0,flash:0,nextBolt:0};
function startWx(){
  const W=AT.wx, want=!!W.type||W.thunder;
  if(!wxCv) return;
  if(!want){ WX.parts.length=0; if(WX.run){ WX.run=false; } const x=wxCv.getContext('2d'); x.clearRect(0,0,wxCv.width,wxCv.height); return; }
  const n=Math.round((W.type==='snow'?300:260)*W.int*(POWER?.45:1));
  WX.parts=[]; for(let i=0;i<n;i++) WX.parts.push(newPart(true));
  if(!WX.run){ WX.run=true; WX.last=performance.now(); requestAnimationFrame(wxFrame); }
}
function newPart(anyY){ const w=innerWidth, h=innerHeight, W=AT.wx,   /* the page size: the canvas may still be its default 300 x 150 before its first frame */ snow=W.type==='snow', wind=W.wind||0;
  const big=snow&&Math.random()<.06+.08*Math.min(1,W.int-1);    // in heavy snow some flakes are close to you: bigger, faster
  const p={x:Math.random()*w*1.2-w*.1,y:anyY?Math.random()*h:-20-Math.random()*60,v:snow?(40+Math.random()*50)*(1+wind*1.6)*(big?1.8:1):650+Math.random()*450,
    l:snow?0:14+Math.random()*16,r:snow?(1.2+Math.random()*2)*(big?2.4:1)*(W.int>1?1.2:1):0,ph:Math.random()*6.3,a:.35+Math.random()*.4,w:snow?-(220+Math.random()*320)*wind*(big?1.6:1):0};
  if(!anyY&&wind&&Math.random()<.55){ p.x=w+10+Math.random()*40; p.y=Math.random()*h; }   // driven in from the side
  return p; }
function wxFrame(now){
  if(!WX.run) return;
  const idle=Math.abs(S.v)<.3&&!flying();
  if(POWER&&now-WX.last<(idle?120:32)){ requestAnimationFrame(wxFrame); return; }
  const dt=Math.min(.05,(now-WX.last)/1000); WX.last=now;
  const W=AT.wx, x=wxCv.getContext('2d');
  if(wxCv.width!==innerWidth||wxCv.height!==innerHeight){ wxCv.width=innerWidth; wxCv.height=innerHeight; }
  const w=wxCv.width, h=wxCv.height, drift=(S.steer||0)*-120-40, night=AT.k;
  x.clearRect(0,0,w,h);
  /* indoors (owner 2026-12-03: "when it is snowing it should not snow inside the buildings"): in a room on foot, or the car in a garage
     (js/enh/walk.js), nothing falls; it fades out / in over a moment as you step through the door. Fully indoors the flakes aren't
     even moved. */
  { const I=window.WALK&&WALK.inside, ind=!!(I&&I.rec); WX.in=(WX.in||0)+((ind?1:0)-(WX.in||0))*Math.min(1,dt*7);
    if(WX.in>.985){ if(flashEl.style.opacity!=='0') flashEl.style.opacity='0'; requestAnimationFrame(wxFrame); return; } x.globalAlpha=1-WX.in; }
  if(W.type==='rain'){ x.strokeStyle=night>.5?'rgba(170,190,220,.55)':'rgba(215,225,240,.6)'; x.lineWidth=1.2; x.beginPath();
    for(const p of WX.parts){ p.y+=p.v*dt; p.x+=drift*dt; const s=p.l/p.v; x.moveTo(p.x,p.y); x.lineTo(p.x-drift*s,p.y-p.l);
      if(p.y>h+20) Object.assign(p,newPart(false)); }
    x.stroke(); }
  else if(W.type==='snow'){ x.fillStyle=night>.5?'rgba(210,220,240,.8)':'rgba(255,255,255,.9)'; x.beginPath();
    const gust=(W.wind||0)*(1+.5*Math.sin(now/900)+.3*Math.sin(now/370));   // blizzard gusts
    for(const p of WX.parts){ p.ph+=dt*(1.7+gust*2); p.y+=p.v*dt*(1+.3*gust*Math.sin(p.ph*.7)); p.x+=(Math.sin(p.ph)*(30+gust*60)+drift*.4+(p.w||0)*(.6+.6*gust))*dt;
      x.moveTo(p.x+p.r,p.y); x.arc(p.x,p.y,p.r,0,6.3);
      if(p.y>h+10||p.x<-60) Object.assign(p,newPart(false)); }
    // over snowy white ground white flakes vanish: a faint blue-grey shadow under each one first, then the flake
    const cover=window.SNOWCOVER?SNOWCOVER.level:0;
    if(cover>.3||W.int>1){ x.save(); x.fillStyle='rgba(95,110,140,'+(.22+.2*Math.min(1,cover)).toFixed(2)+')'; x.translate(1.2,1.6); x.fill(); x.restore(); }
    x.fill(); }
  if(W.thunder){                                                  // a flash every 6-20 s, sometimes a double
    if(!WX.nextBolt) WX.nextBolt=now+4000+Math.random()*8000;
    if(now>WX.nextBolt){ WX.flash=.55+Math.random()*.3; WX.nextBolt=now+(Math.random()<.3?180:6000+Math.random()*14000); }
    if(WX.flash>0){ WX.flash=Math.max(0,WX.flash-dt*2.6); } flashEl.style.opacity=window.CALM?'0':WX.flash.toFixed(2); }
  else if(flashEl.style.opacity!=='0') flashEl.style.opacity='0';
  requestAnimationFrame(wxFrame);
}
/* pick the weather (owner 2026-11-23: "make a tab so I can pick the weather and you can use the actual weather"):
   ⚙️ Weather — Real (the actual weather where you're driving, from Open-Meteo, as before) or one you choose. The real
   temperature and clock still show; only the sky, rain / snow, fog and lightning follow the pick. Kept on this device.
   window.WEATHER = {set(name), get pick} — names: real clear cloudy rain heavy storm snow blizzard fog */
// [weather code, cloud, extra] (owner 2026-11-23: "add … light snow … make the snow heavier … the blizzard heavier, all over"):
// snow is heavy now, the blizzard is a whiteout with the snow driven sideways by the wind
const PICKS={clear:[0,0],cloudy:[3,1],rain:[63,.9],heavy:[65,1],storm:[95,1],lightsnow:[71,.85,{int:.35}],snow:[75,1,{int:1.3,fog:.22}],
  blizzard:[75,1,{int:2.8,wind:1,fog:.62,text:'Blizzard',icon:'❄️'}],fog:[45,.9]};
var pick='real'; try{ const v=localStorage.getItem('ydWxPick'); if(v&&(v==='real'||PICKS[v])) pick=v; }catch(e){}
function usePick(save){
  if(FIX_WX==null){ if(pick!=='real'){ const [c,cl,x]=PICKS[pick]; AT.wx=Object.assign(wxFrom(c),x||{}); AT.cloud=cl; } else if(AT.real){ AT.wx=AT.real.wx; AT.cloud=AT.real.cloud; } }
  if(save) try{ localStorage.setItem('ydWxPick',pick); }catch(e){}
  for(const b of document.querySelectorAll('#wxPick button')) b.classList.toggle('on',b.dataset.w===pick);
  const st=document.getElementById('wxPickStat'); if(st) st.textContent=pick==='real'?'Real: the actual weather where you\'re driving':'Your pick · the real temperature still shows';
  AT.lastKey=''; safe('wx pick',applyAtmos); safe('wx pick',startWx); safe('wx pick',hudLine); }
for(const b of document.querySelectorAll('#wxPick button')) b.addEventListener('click',e=>{ e.stopPropagation(); setPick(b.dataset.w); });
function setPick(k){ if(k!=='real'&&!PICKS[k]) return false; pick=k; usePick(true); return true; }
window.WEATHER={set:setPick,get pick(){ return pick; },names:['real',...Object.keys(PICKS)]};
onReady(function atmosInit(){ windowImage(); usePick(false); loadWeather(); });
// battery saver toggled: redo the look right away
window.onPowerChange=()=>{ AT.lastKey=''; safe('power',applyAtmos); safe('power',startWx); };
AT.now=nowDate;   /* the game's clock (?hour= fixes it): js/enh/sky.js */
Object.assign(YD,{AT,WX}); window.WXHUD=hudLine;   // js/enh/snowcover.js refreshes the weather line with the snow depth
})();
