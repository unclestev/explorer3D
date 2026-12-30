/* Cockpit view — drive from behind the wheel (owner's request 2026-11-20: "a new view for 1st person driving from
   behind the wheel… use that wheel [G29] to drive like we are behind the wheel of each of the cars… hyper realistic
   interior… the same interior for all of the javelin versions").

   How it works
   - The map camera sits at the driver's eye: MapLibre always orbits a centre point, so the centre is put eyeH·tan(pitch)
     ahead of the eye and the zoom is chosen so the camera's height above the ground is the eye height (pitch 85°, the
     map's maximum; wider field of view through map.transform.fov). The three.js car layer gets the same camera
     (scene units = pixels at that zoom, the car's centre at the origin), so traffic, signs and beams line up.
   - While in the cockpit the world is real size (EXAG 1 — the chase view's bigger car would make traffic and signs
     giant), and the player's own car body/photo is hidden: you are inside it.
   - The interior is its own small three.js scene in metres around the eye, drawn after the car layer with the depth
     buffer cleared (so it is always in front, and the windows are simply where there is no interior).
   - Three original interiors in each car's class and era (no badges or logos): a modern sport SUV (Explorer ST:
     digital cluster, landscape centre screen, red stitching, brushed-metal strip, flat-bottom wheel), a luxury SUV
     (Navigator: panoramic screen across the dash, floating centre screen, two-tone leather, wood), and a 1972 muscle
     car (all three Javelins: wrap-around driver's pod with round gauges, woodgrain, chrome, thin three-spoke wheel),
     and the owner's 2023 Tesla Model Y (issue #5: no instrument cluster — speed, gear, signals and the road picture on
     the left of the 15" landscape centre screen, the map on its right; a deep, nearly horizontal black dash shelf from the
     windshield base back to a satin trim band pitched up toward the sky, thick round wheel (plain hub, scroll wheels, silver Y spoke) with its top just under the glass, column stalks, thin A pillars, white seats (or black, ⚙️),
     and the all-glass roof: a brighter cabin with the sky overhead).
   - Live: the steering wheel turns with the input (a G29's 900° = ±450° on screen, 1:1 with your hands), speedometer,
     tach (the engine sound's own drivetrain model), gear, fuel/temp, clock, outside temperature, trip, street name,
     speed limit, a moving map with the route on the centre screen, turn arrows; gauge lighting at night; sunlight and
     shadows from the real sun position (Medium/High); rain or snow on the windshield and automatic wipers.
   - ⚙️ View: Chase / Cockpit (saved ydView), C key, or a racing-wheel button learned in ⚙️ Wheel. Look around: drag
     (or hold Q / E to glance left / right). Cockpit view angle −/+ (ydCkFov, 45–60°). Only in the car — on foot, in
     the glider the chase camera comes back, and the cockpit returns when you're in the car, tractor or boat again. */
(function(){
'use strict';
const V3=THREE.Vector3, DEG=Math.PI/180;
const LSg=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:v; }catch(e){ return d; } };
const LSs=(k,v)=>{ try{ localStorage.setItem(k,v); }catch(e){} };
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t, sstep=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };

const CK={real:LSg('ydRealSpd','1')!=='0', hud:LSg('ydHud','1')!=='0', want:LSg('ydView','chase')==='cockpit', fov:clamp(+LSg('ydCkFov2',45)||45,30,60), on:false, exag:EXAG,
  cab:null, built:null, pad:.07, look:0, W:0, H:0, eyeWorld:null};
window.COCKPIT=CK; CK.afterRender=[];

/* ---------- per-car cabins (car frame: metres, x right, y up from the ground, z toward the back; car centre = 0) ---------- */
const SPECS={
  explorer:{style:'sport', ex:true, wiperK:[1.25,1.1], sunroof:{hw:.40,z0:.03,z1:.68}, eye:[-.38,1.37,.08], pitch:81,
    ws:{zB:-1.04,yB:1.09,hwB:.75,zT:-.33,yT:1.63,hwT:.67,bow:.05}, roof:{y:1.655,hw:.71,zR:1.75}, belt:1.16, winTop:1.58, door:.80, zBp:.52, zC:1.48,
    hood:{zr:-1.03,zf:-2.40,yr:1.085,yf:.985,hw:.99,crown:.03,gap:.80,nose:.07,crease:{x:.40,h:.016}},
    dash:[[1.062,-1.045],[1.086,-.84],[1.086,-.68],[1.064,-.615],[.99,-.595],[.87,-.605],[.75,-.55],[.62,-.43]],
    wheel:{c:[-.38,.975,-.37],r:.188,tilt:24,rim:.021,flat:false},
    cluster:{c:[-.38,1.003,-.672],w:.31,h:.118},
    screen:{c:[.0,1.1165,-.592],w:.148,h:.225,tilt:6},
    col:{dash:0x232427,top:0x1e1f22,trim:0x2a2b2f,lower:0x202124,seat:0x1d1d1f,head:0x3a3a3d,stitch:0,accent:'woodEx',carpet:0x111112},
    eng:'ecoboost30', vmaxG:160, red:6.25, tachMax:8},
  navigator:{style:'lux', eye:[-.42,1.565,.12], pitch:81,
    ws:{zB:-1.10,yB:1.30,hwB:.81,zT:-.30,yT:1.855,hwT:.73,bow:.05}, roof:{y:1.88,hw:.77,zR:1.95}, belt:1.36, winTop:1.79, door:.86, zBp:.58, zC:1.62,
    hood:{zr:-1.15,zf:-2.62,yr:1.288,yf:1.205,hw:1.05,crown:.022,gap:.86,nose:.08,crease:{x:.50,h:.012}},
    dash:[[1.272,-1.115],[1.292,-.94],[1.29,-.77],[1.268,-.70],[1.19,-.675],[1.06,-.69],[.93,-.635],[.79,-.50]],
    wheel:{c:[-.42,1.115,-.40],r:.192,tilt:24,rim:.0185,flat:false},
    pano:{x0:-.88,x1:.88,y:1.338,z:-.83,h:.072,tilt:22},
    screen:{c:[.02,1.13,-.652],w:.30,h:.17,tilt:14},
    col:{dash:0x2b2522,top:0x1f1b19,trim:0xc9b79c,lower:0xcbb99e,seat:0xd4c4a9,head:0xd9d1c3,stitch:0xa8977c,accent:'wood',carpet:0x3a332c},
    eng:'ecoboost35', vmaxG:160, red:6.0, tachMax:8},
  // 2025 Expedition (owner 2026-11-22, two photos of the real cabin; "put the stuff in the inside of the expedition"):
  // same platform and size as the Navigator, its own dash — a 24-inch panoramic display along the top of the dash in
  // front of the driver, a 13.2-inch touchscreen in a silver frame with tall chrome vents either side, a satin band
  // sweeping across the dash and down round the centre stack, a squared-off two-tone wheel, light grey seats
  expedition:{style:'sport', xp:true, consoleRoof:true, sunroof:{hw:.42,z0:.07,z1:.76}, eye:[-.42,1.565,.12], pitch:81,
    ws:{zB:-1.10,yB:1.30,hwB:.81,zT:-.30,yT:1.855,hwT:.73,bow:.05}, roof:{y:1.88,hw:.77,zR:1.95}, belt:1.36, winTop:1.79, door:.86, zBp:.58, zC:1.62,
    hood:{zr:-1.15,zf:-2.62,yr:1.288,yf:1.205,hw:1.05,crown:.03,gap:.86,nose:.08,crease:{x:.40,h:.014}},
    dash:[[1.262,-1.115],[1.282,-.94],[1.28,-.77],[1.258,-.70],[1.18,-.675],[1.05,-.69],[.93,-.635],[.79,-.50]],
    wheel:{c:[-.42,1.165,-.40],r:.19,tilt:24,rim:.017,flat:false},   /* owner 2026-11-22: 6 cm higher, its top just under the panoramic display as in the photo */
    pano:{x0:-.46,x1:.055,y:1.322,z:-.745,h:.11,tilt:16},   /* photo: from about the wheel's centre to above the middle of the centre screen, standing just above it */
    screen:{c:[.06,1.172,-.646],w:.33,h:.188,tilt:10},   /* owner 2026-11-22: bigger and wider, flush with the two vents beside it */
    col:{dash:0x2e3034,top:0x26282b,trim:0x3a3c40,lower:0x35373b,seat:0x9c9e9d,head:0xb3b3b0,stitch:0,accent:'alu',carpet:0x1c1d1f},
    eng:'ecoboost35', vmaxG:160, red:6.0, tachMax:8},
  javelin:{style:'classic', eye:[-.38,1.03,.22], pitch:82,
    ws:{zB:-.78,yB:.862,hwB:.71,zT:-.09,yT:1.205,hwT:.60,bow:.065}, roof:{y:1.225,hw:.64,zR:1.02}, belt:.875, winTop:1.165, door:.76, zBp:null, zC:1.02,
    hood:{zr:-.80,zf:-2.33,yr:.862,yf:.765,hw:.95,crown:.012,gap:.70,nose:.05,humps:{x:.79,h:.065,w:.085}},
    dash:[[.85,-.795],[.872,-.62],[.868,-.52],[.848,-.47],[.77,-.455],[.64,-.475],[.52,-.40]],
    wheel:{c:[-.38,.70,-.205],r:.197,tilt:21,rim:.0125,flat:false},
    pod:{x0:-.74,x1:-.03,z:-.435,y0:.66,y1:.835},
    col:{dash:0x111111,top:0x0d0d0d,trim:0x121212,lower:0x121212,seat:0x141414,head:0x171717,stitch:0x2a2a2a,accent:'walnut',carpet:0x0f0f0f},
    eng:'amc401', vmaxG:140, red:5.2, tachMax:8}
};
// 2023 Model Y Long Range (the owner's car): seats white or black (⚙️ Seats, saved as ydSeatsY).
// Tub, sport seats and door cards: cabinEV(). Dash, screen, wheel, stalks and pillars stay in the shared builders.
SPECS.modely={style:'ev', eye:[-.37,1.29,.31], pitch:79.5, yaw0:6, hfov:86, vmax:58,   /* owner 2026-12-14: aimed 6° toward the middle, the whole right side of the windshield and the driver's mirror in view, not much below the wheel */   /* eye ~30 cm under the glass roof (41" front headroom), ~60 cm behind the wheel's centre */
    ws:{zB:-1.13,yB:1.075,hwB:.70,zT:-.05,yT:1.57,hwT:.62,bow:.05}, roof:{y:1.595,hw:.70,zR:1.85}, glassRoof:true, belt:1.03, winTop:1.50, door:.79, zBp:.30, zC:1.55,
    hood:{zr:-1.15,zf:-2.18,yr:1.085,yf:.885,hw:.90,crown:.035,gap:.80,nose:.07},
    /* [y, z]. Shelf from the glass (z -1.12) to the satin lip (z -0.56): 56 cm, 4 cm of drop. Then the lower face. */
    dash:[[1.048,-1.118],[1.040,-.980],[1.030,-.820],[1.018,-.680],[1.006,-.560],[.968,-.512],[.920,-.500],[.860,-.520],[.780,-.570],[.700,-.640]],   /* owner 2026-12-14 photos: under the band the lower dash falls away forward, leaving the footwell and pedals open below the wheel */
    /* centreline .170, tube .0175: 37.5 cm outside, 3.5 cm grip. tilt is degrees from vertical (top raked toward the glass).
       Centre is high and a little closer to the driver so the rim's top sits just under the windshield. */
    wheel:{c:[-.37,1.03,-.40],r:.165,tilt:22,rim:.0175,flat:false},   /* owner 2026-12-14: "closer to the dashboard", a quarter of the dash wide as in driver's-seat photos; ~36 cm across like the real ~14" wheel */
    screen:{c:[.02,.985,-.43],w:.355,h:.21,tilt:8},   /* 15.4" 16:9 (34 x 19 cm glass, bezel 1 cm). Photos: it stands proud of the dash, the silver band passing behind its middle, top below the rim's top */
    col:{dash:0x1c1c1e,top:0x18181a,trim:0x222224,lower:0x1d1d1f,seat:0xe7e4dd,head:0x2a2a2c,stitch:0,accent:'ash',carpet:0x111112},
    eng:'tesla', vmaxG:140, red:0, tachMax:1};
// Tesla Model X: the cabin is the model's own (cabinX loads models/model-x-cabin.glb); the screen, column stalks, wipers,
// rain and mirrors are the game's, placed on it. Portrait 17" screen, the windshield running up over your head.
SPECS.modelx={style:'ev', glb:'models/model-x-cabin.bin?v=3', eye:[-.54,1.44,.02], pitch:78.5, yaw0:8, hfov:92, vmax:60,
    ws:{zB:-1.41,yB:1.13,hwB:.80,zT:.24,yT:1.68,hwT:.62,bow:.09}, belt:1.09, door:.88, glassRoof:true,
    wheel:{c:[-.544,1.035,-.617],r:.20,tilt:20.5,rim:.0175},
    screen:{c:[0,.878,-.758],w:.326,h:.405,tilt:13}, rv:[0,1.505,-.515],
    col:{dash:0x1c1c1e,top:0x18181a,trim:0x222224,lower:0x1d1d1f,seat:0xe7e4dd,head:0x2a2a2c,stitch:0,accent:'ash',carpet:0x111112},
    eng:'tesla', vmaxG:155, red:0, tachMax:1};
// 2019 Navigator: the cabin is the Sketchfab model's own (the same file as the outside car, tools/make-navigator-2019.py);
// the game's cluster, centre screen, gear keys, mirrors, wipers and buttons are placed on it.
SPECS.navi19={style:'lux', glb:'models/navigator-2019.glb?v=1', own:'navi', eye:[-.455,1.63,.02], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.36,yB:1.30,hwB:.86,zT:-.48,yT:1.80,hwT:.72,bow:.06}, belt:1.30, door:.90,
    wheel:{c:[-.459,1.292,-.545],r:.19,tilt:21,rim:.018},
    cluster:{c:[-.456,1.306,-.874],w:.288,h:.111,tilt:10},
    screen:{c:[-.012,1.345,-.727],w:.222,h:.134,tilt:0}, rv:[0,1.598,-.675],
    col:{dash:0x2b2522,top:0x1f1b19,trim:0x3a332c,lower:0x2b2522,seat:0x3a332c,head:0x2a2724,stitch:0,accent:'wood',carpet:0x17130f},
    eng:'ecoboost35', vmaxG:160, red:6.0, tachMax:8};
// 2020 Aviator (tools/make-aviator.py): the model's own cabin; the cluster, centre screen and inside mirror are the game's.
SPECS.aviator={style:'lux', glb:'models/aviator-cabin.glb?v=1', own:'avi', eye:[-.42,1.52,-.08], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.31,yB:1.20,hwB:.80,zT:-.42,yT:1.66,hwT:.68,bow:.06}, belt:1.17, door:.88,
    wheel:{c:[-.421,1.156,-.662],r:.175,tilt:22,rim:.018},
    cluster:{c:[-.421,1.205,-.80],w:.26,h:.10,tilt:8},
    screen:{c:[0,1.224,-.771],w:.248,h:.152,tilt:0}, rv:[0,1.532,-.59],
    col:{dash:0x1a1a1c,top:0x141416,trim:0x2a2a2e,lower:0x1a1a1c,seat:0x4a2a14,head:0x2a2724,stitch:0,accent:'wood',carpet:0x0e0e0f},
    eng:'ecoboost30', vmaxG:160, red:6.0, tachMax:8};
// 2020 Explorer XLT (tools/make-fords.py xltcab): the downloaded model's own cabin, its parts sorted into finishes (xlMat),
// with the game's screens, mirrors, overhead console (map and dome lights) and a sunroof in its glass-roof opening.
SPECS.explorerxlt={style:'sport', ex:true, wiperK:[1.25,1.1], glb:'models/explorer-xlt-cabin.glb?v=5', own:'xlt', eye:[-.50,1.46,-.16], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.30,yB:1.19,hwB:.80,zT:-.56,yT:1.66,hwT:.68,bow:.05}, roof:{y:1.712,hw:.66,zR:1.9}, consoleTilt:.26, belt:1.17, door:.84,
    sunroof:{hw:.47,z0:-.22,z1:.91,y:1.745},
    wheel:{c:[-.50,1.04,-.80],r:.2,tilt:24,rim:.02}, cluster:{c:[-.50,1.06,-.97],w:.24,h:.098,tilt:10},
    screen:{c:[.01,1.14,-.95],w:.19,h:.28,tilt:0}, rv:[0,1.55,-.58],
    col:SPECS.explorer.col, eng:'ecoboost30', vmaxG:160, red:6.25, tachMax:8};
// XLT v2: the same seat and screens, a fuller cabin file (tools/make-xlt-cabin-v2.py). The original XLT cabin stays as it is.
SPECS.explorerxltv2={...SPECS.explorerxlt, v2:true, glb:'models/explorer-xlt-v2-cabin.glb?v=3'};
// Explorer ST (owner: "starting with the final xlt version and updating colors and accents/st symboling"): the XLT's cabin in
// black with gray stitching and "ST" on the wheel and front seats (stTrim), its own seats and door panels (stSeats). Its download has no interior of its own.
SPECS.explorerst={...SPECS.explorerxlt, trim:'st', cluster:{c:[-.50,1.106,-1.012],w:.285,h:.098,tilt:12}, screen:{c:[0,1.152,-.908],w:.162,h:.246,tilt:3}};   /* its own dash: js/enh/stdash.js */
// 2024 Raptor R (tools/make-fords.py): the model's own cabin, like the Aviator's. It has no sunroof.
SPECS.raptor={style:'sport', glb:'models/raptor-cabin.glb?v=1', own:'rap', eye:[-.455,1.77,-.34], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.62,yB:1.45,hwB:.86,zT:-.75,yT:1.91,hwT:.74,bow:.06}, belt:1.42, door:.93,
    wheel:{c:[-.457,1.43,-.924],r:.2,tilt:23,rim:.019},
    cluster:{c:[-.456,1.44,-1.19],w:.285,h:.108,tilt:10},
    screen:{c:[0,1.425,-1.07],w:.278,h:.186,tilt:8}, rv:[0,1.79,-1.02],
    col:{dash:0x1a1a1c,top:0x141416,trim:0x2a2a2e,lower:0x1a1a1c,seat:0x161617,head:0x222224,stitch:0,accent:'ash',carpet:0x0e0e0f},
    eng:'sc52', vmaxG:160, red:6.65, tachMax:8};
// 2021 Escalade (tools/make-escalade.py): the model's own cabin in brandy leather under a black dash (escMat), the game's
// pictures on the file's own curved screens, overhead console and sunroof (escFit, escTrim).
SPECS.escalade={style:'lux', ex:true, wiperK:[1.3,1.15], glb:'models/escalade-cabin.glb?v=2', own:'esc', eye:[-.44,1.66,-.08], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.45,yB:1.38,hwB:.82,zT:-.58,yT:1.85,hwT:.70,bow:.06}, roof:{y:1.845,hw:.68,zR:2.4}, consoleTilt:.2, belt:1.36, door:.93,
    sunroof:{hw:.47,z0:-.30,z1:.62,y:1.875},
    wheel:{c:[-.441,1.337,-.639],r:.19,tilt:22.5,rim:.018}, cluster:{c:[-.44,1.368,-.86],w:.42,h:.145,tilt:6},
    screen:{c:[-.02,1.385,-.85],w:.36,h:.14,tilt:6}, rv:[0,1.712,-.745],
    col:{dash:0x1c1a19,top:0x151413,trim:0x5e2f1a,lower:0x1c1a19,seat:0x5e2f1a,head:0x34312e,stitch:0,accent:'wood',carpet:0x141211},
    eng:'l87', vmaxG:160, red:6.0, tachMax:8};
// The time machine (tools/make-delorean.py): the model's own cabin, textures and all.
SPECS.timemachine={style:'classic', glb:'models/delorean.glb?v=2', own:'dmc', eye:[-.40,.99,.20], pitch:79, yaw0:6, hfov:88, vmax:60,
    ws:{zB:-.73,yB:.77,hwB:.72,zT:-.07,yT:1.07,hwT:.60,bow:.05}, belt:.78, door:.80,
    wheel:{c:[-.398,.655,-.283],r:.152,tilt:18,rim:.016},
    screen:{c:[0,.56,-.40],w:.17,h:.105,tilt:22}, rv:[0,1.015,-.17],
    col:{dash:0x1a1a1c,top:0x141416,trim:0x2a2a2e,lower:0x1a1a1c,seat:0x202022,head:0x202022,stitch:0,accent:'ash',carpet:0x0e0e0f},
    eng:'prv', vmaxG:110, red:6.0, tachMax:8};
// 2023 Navigator (tools/make-navigator-2023.py): the owner's model outside, a cabin rebuilt from photos of the real car.
// The cluster, centre screen, piano keys, start, hazard, climate face and map lights are placed on it (nav23Controls).
SPECS.navi23={style:'lux', glb:'models/navigator-2023.glb?v=2', own:'navi23', eye:[-.47,1.63,.03], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.26,yB:1.29,hwB:.86,zT:-.47,yT:1.80,hwT:.72,bow:.06}, belt:1.28, door:.87,
    wheel:{c:[-.47,1.215,-.52],r:.186,tilt:22,rim:.0185},
    cluster:{c:[-.47,1.277,-.7335],w:.29,h:.108,tilt:0},
    screen:{c:[0,1.375,-.7395],w:.30,h:.17,tilt:0}, rv:[.02,1.60,-.65],
    climate:{c:[0,.985,-.648],w:.30,h:.155,tilt:52},
    col:{dash:0x151515,top:0x101011,trim:0x5a2c17,lower:0x151515,seat:0x141313,head:0x2a2724,stitch:0,accent:'wood',carpet:0x0e0e0e},
    eng:'ecoboost35', vmaxG:160, red:6.0, tachMax:8};
const SEATS={white:0xf2efe8,black:0x161618};
CK.seats=LSg('ydSeatsY','white')==='black'?'black':'white';
SPECS.tractor={style:'tractor', eye:[0,2.46,.9], pitch:76,
    wheel:{c:[0,2.03,.56],r:.205,tilt:52,rim:.017,flat:false},
    cluster:{c:[0,2.255,.36],w:.17,h:.075},
    screen:{c:[.5,2.2,.3],w:.2,h:.13},
    col:{dash:0x1a1b1d,top:0x161718,trim:0x2b2c2f,lower:0x1e1f21,seat:0x1d1e20,head:0x3d3f42,carpet:0x141516},
    eng:'jd68', vmaxG:60, red:2.3, tachMax:3, wipers:[.5]};
// bass boat (owner 2026-12-19, "Build it"): the helm the download already has (tools/make-bass-boat.py ... helm); open air
SPECS.boat={style:'boat', glb0:'models/bass-boat-helm.glb?v=1', eye:[.66,1.38,1.28], pitch:76, hfov:86, vmax:62,
    wheel:{c:[.672,.722,.591]}, screen:{c:[.645,1.005,.456],w:.14,h:.115},
    col:{}, eng:'boat', vmaxG:70, red:6, tachMax:7};
// snowmobile (CARS.snowmobile, js/enh/sled.js): open air — you sit on the seat behind a short windshield, hands on the bars
SPECS.sled={style:'sled', eye:[0,1.36,.32], pitch:66,   /* looking down at the dash and the trail, like the owner's photo (2026-12-03) */
    wheel:{c:[0,1.06,-.2]},
    gauge:{c:[0,1.06,-.43],w:.21,h:.108},
    col:{seat:0x18181a,carpet:0x111112},
    eng:'sled', vmaxG:100, red:8.6, tachMax:9};
// the garbage trucks (tools/make-garbage-trucks.py): the first truck's own cab, used by both; gauges in its binnacle, the
// centre screen on the engine cover, buttons and lamps added (gtTrim). The second truck's download has no interior.
SPECS.garbage={style:'sport', glb:'models/garbage-cabin.glb?v=1', own:'gt', lamps:true, eye:[-.741,1.95,0], pitch:79, yaw0:0, hfov:86,
    ws:{zB:-1.03,yB:1.19,hwB:1.06,zT:-.70,yT:2.45,hwT:1.02,bow:.03}, belt:1.60, door:1.18,
    wheel:{c:[-.741,1.608,-.648],r:.171,tilt:65,rim:.013},
    cluster:{c:[-.741,1.600,-.812],w:.215,h:.086,tilt:28},
    screen:{c:[-.34,1.885,-.66],w:.27,h:.17,tilt:8}, rv:[0,2.2,-.8],
    col:{dash:0x1b1c1e,top:0x161719,trim:0x4a4d52,lower:0x1b1c1e,seat:0x1b1c1e,head:0x55585c,stitch:0,accent:'ash',carpet:0x141415},
    eng:'jd68', vmaxG:90, red:2.3, tachMax:3, wiperK:[1.2,1.2]};
const ckKey=()=>mode==='boat'?'boat':CARKEY;   /* the boat has its own seat, whatever car you left behind */
/* where the Scooper's driver really sits, from the cab's own eye: 0.24 m right, 0.05 m down, 4.25 m forward (z runs backwards) */
const SCOOPER_SEAT=[.241,-.05,-4.25];
const specKey=k=>/^garbage2?$|^garbagetruck$/.test(k||'')?'garbage':k==='boat'?'boat':k==='snowmobile'?'sled':/^javelin|^muscle70$/.test(k||'')?'javelin':k==='navigator'?'navigator':k==='navi19'?'navi19':k==='navi23'?'navi23':k==='aviator'?'aviator':k==='raptor'?'raptor':k==='explorerxltv2'?'explorerxltv2':k==='explorerxlt'||k==='suv3'?'explorerxlt':k==='escalade'?'escalade':k==='explorer'?'explorerst':k==='tractor'?'tractor':k==='timemachine'?'timemachine':k==='modely'?'modely':k==='modelx'?'modelx':k==='expedition'||k==='snowplow'||k==='garbagetruck'?'expedition':'explorer';

/* ---------- procedural textures ---------- */
function cnv(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function rnd(seed){ let s=seed>>>0||1; return ()=>{ s=(s+0x6D2B79F5)>>>0; let t=s; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
function vnoise(seed,per){ const r=rnd(seed), G=new Float32Array(per*per); for(let i=0;i<G.length;i++) G[i]=r();
  const g=(x,y)=>G[((y%per+per)%per)*per+((x%per+per)%per)];
  return (x,y)=>{ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
    return lerp(lerp(g(xi,yi),g(xi+1,yi),u),lerp(g(xi,yi+1),g(xi+1,yi+1),u),v); }; }
function heightTex(N,fn){ const c=cnv(N,N), x=c.getContext('2d'), id=x.createImageData(N,N), d=id.data;
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const v=clamp(fn(i,j),0,1)*255, k=(j*N+i)*4; d[k]=d[k+1]=d[k+2]=v; d[k+3]=255; }
  x.putImageData(id,0,0); return c; }
function toNormal(hc,str){ const w=hc.width,h=hc.height, s=hc.getContext('2d').getImageData(0,0,w,h).data, o=cnv(w,h), x=o.getContext('2d'), id=x.createImageData(w,h), d=id.data;
  const H=(i,j)=>s[(((j+h)%h)*w+((i+w)%w))*4]/255;
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){ const dx=(H(i+1,j)-H(i-1,j))*str, dy=(H(i,j+1)-H(i,j-1))*str, l=Math.hypot(dx,dy,1), k=(j*w+i)*4;
    d[k]=(-dx/l*.5+.5)*255; d[k+1]=(dy/l*.5+.5)*255; d[k+2]=(1/l*.5+.5)*255; d[k+3]=255; }
  x.putImageData(id,0,0); const t=new THREE.CanvasTexture(o); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; }
const TX={};
function textures(){
  if(TX.done) return TX;
  const n1=vnoise(11,64), n2=vnoise(12,16), n3=vnoise(13,32), n4=vnoise(14,8);
  // soft-touch plastic: fine even grain
  TX.grain=toNormal(heightTex(256,(i,j)=>.5*n1(i/4,j/4)+.3*n3(i/8,j/8)+.2*n2(i/16,j/16)),1.6);
  // leather: pebbled cells with soft creases
  TX.leather=toNormal(heightTex(256,(i,j)=>{ const a=n1(i/3.2,j/3.2), b=n3(i/7,j/7); return .65*Math.pow(a,.7)+.35*(1-Math.abs(b*2-1)); }),2.6);
  // headliner fabric: fine weave
  TX.fabric=toNormal(heightTex(128,(i,j)=>.5+.25*Math.sin(i*1.6)*Math.sin(j*1.6)+.25*n1(i/2,j/2)),1.2);
  // carpet: coarse fuzz
  TX.carpet=toNormal(heightTex(128,(i,j)=>n1(i,j)*.7+n3(i/2,j/2)*.3),3);
  // brushed aluminium (colour map)
  { const W=512,Hh=64, c=cnv(W,Hh), x=c.getContext('2d'), r=rnd(5); x.fillStyle='#9aa0a6'; x.fillRect(0,0,W,Hh);
    for(let j=0;j<Hh;j++){ const v=150+r()*45|0; x.fillStyle=`rgba(${v},${v+3},${v+7},.55)`; x.fillRect(0,j,W,1); }
    for(let k=0;k<900;k++){ const v=120+r()*110|0; x.fillStyle=`rgba(${v},${v},${v+4},.25)`; x.fillRect(r()*W,r()*Hh,20+r()*140,1); }
    TX.alu=new THREE.CanvasTexture(c); TX.alu.wrapS=TX.alu.wrapT=THREE.RepeatWrapping; }
  // wood: dark walnut (Javelin) and light open-pore ash (Navigator)
  const wood=(dark,seed)=>{ const W=1024,Hh=256, c=cnv(W,Hh), x=c.getContext('2d'), id=x.createImageData(W,Hh), d=id.data, n=vnoise(seed,64), m=vnoise(seed+1,16);
    const A=dark?[52,28,14]:[150,118,84], B=dark?[96,56,28]:[196,166,128], C=dark?[30,15,8]:[118,88,60];
    for(let j=0;j<Hh;j++) for(let i=0;i<W;i++){ const w=j/16+1.6*n(i/90,j/30)+.6*m(i/200,j/24), g=.5+.5*Math.sin(w*Math.PI), f=Math.pow(g,dark?4:3)*.8+.2*n(i/3,j/1.5), pore=n(i/1.3,j/6)>.83?.6:1, k=(j*W+i)*4;
      for(let q=0;q<3;q++) d[k+q]=(A[q]+(B[q]-A[q])*(1-f)+(C[q]-A[q])*f*.6)*pore; d[k+3]=255; }
    x.putImageData(id,0,0); const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; };
  TX.walnut=wood(true,31); TX.ash=wood(false,41);
  // speaker / perforated metal: dots
  { const c=cnv(128,128), x=c.getContext('2d'); x.fillStyle='#b8b2a8'; x.fillRect(0,0,128,128); x.fillStyle='#2a2826';
    for(let j=0;j<16;j++) for(let i=0;i<16;i++){ x.beginPath(); x.arc(i*8+4+(j%2)*4,j*8+4,1.7,0,7); x.fill(); }
    TX.perf=new THREE.CanvasTexture(c); TX.perf.wrapS=TX.perf.wrapT=THREE.RepeatWrapping; }
  // dash vinyl (Javelin): fine "leather-look" grain
  TX.vinyl=toNormal(heightTex(256,(i,j)=>.6*n1(i/2.2,j/2.2)+.4*n4(i/32,j/32)),2.2);
  /* seat leather: perforated insert, smooth bolster, a stitched border. One 512 map, shared. */
  TX.seatN=toNormal(heightTex(512,(i,j)=>{
    const u=i/511, v=j/511, inU=u>0.16&&u<0.84, inV=v>0.08&&v<0.92;
    let h=0.62;
    if(inU&&inV){ const px=9, cx=(i%px)-4, cy=(j%px)-4; h-=Math.exp(-(cx*cx+cy*cy)/5.2)*0.55; }
    else h+=0.03*Math.sin(i*1.3)*Math.sin(j*1.1);
    const groove=d=>Math.exp(-(d*d)/2.1);
    const du=Math.min(Math.abs(u-0.16),Math.abs(u-0.84))*511, dv=Math.min(Math.abs(v-0.08),Math.abs(v-0.92))*511;
    if(du<8) h-=groove(du)*0.85;
    if(dv<8) h-=groove(dv)*0.7;
    if((du>1.2&&du<3.4&&(j%6)<3)||(dv>1.2&&dv<3.4&&(i%6)<3)) h+=0.28;
    return h;
  }),2.8);
  TX.done=true; return TX;
}

/* Model Y seat skins (owner 2026-12-15, photos of his own white seats): a colour map (seam lines, stitch dashes, perforation dots)
   and a normal map (grooves, dimples) drawn from the same line lists. u runs across, v up a back / from the front along a cushion;
   canvas row 0 is v=1. Cached per kind and colour. Front back: an arched shoulder panel over a perforated centre panel with four
   creases fanning up from the cushion; front cushion: perforated with two long creases sweeping back and across; rear: plain smooth
   leather with an inset panel and a seam on the outer backs, seams between the three sections of the bench. */
function seatSkin(kind,white){
  const key='sk'+kind+(white?'W':'B'); if(TX[key]) return TX[key];
  const SZ={fback:[512,1024],fcush:[512,512],rback:[512,512],rcush:[1024,384]}[kind], W=SZ[0], H=SZ[1];
  const SP={
    fback:{ lines:[[[.13,.03],[.115,.3],[.135,.5],[.2,.6]],[[.87,.03],[.885,.3],[.865,.5],[.8,.6]],
        [[.14,.44],[.2,.56],[.36,.625],[.5,.64],[.64,.625],[.8,.56],[.86,.44]],
        [[.30,.58],[.33,.40],[.38,.20],[.42,.04]],[[.42,.60],[.43,.40],[.45,.20],[.46,.04]],[[.56,.60],[.56,.40],[.55,.20],[.54,.04]],[[.70,.56],[.67,.38],[.64,.20],[.60,.05]]],
      perf:[[.2,.04],[.17,.3],[.2,.5],[.34,.6],[.66,.6],[.8,.5],[.83,.3],[.8,.04]] },
    fcush:{ lines:[[[.10,.30],[.34,.42],[.62,.60],[.92,.78]],[[.18,.10],[.45,.24],[.72,.42],[.9,.55]],[[.18,.04],[.2,.5],[.17,.96]],[[.82,.04],[.8,.5],[.83,.96]]],
      perf:[[.2,.06],[.2,.94],[.8,.94],[.8,.06]] },
    rback:{ lines:[[[.14,.04],[.125,.7],[.17,.82],[.32,.865],[.68,.865],[.83,.82],[.875,.7],[.86,.04]],[[.125,.58],[.5,.585],[.875,.58]]],
      panel:[[.14,.04],[.125,.7],[.17,.82],[.32,.865],[.68,.865],[.83,.82],[.875,.7],[.86,.04]] },
    rcush:{ lines:[[[.385,.12],[.385,1]],[[.642,.12],[.642,1]],[[.02,.30],[.5,.32],[.98,.30]]] }
  }[kind];
  const col=cnv(W,H), hc=cnv(W,H), cx=col.getContext('2d'), hx=hc.getContext('2d');
  const P=(u,v)=>[u*W,(1-v)*H];
  const trace=(c,pts,close)=>{ const a=pts.map(p=>P(p[0],p[1])); c.beginPath(); c.moveTo(a[0][0],a[0][1]);
    for(let i=1;i<a.length-1;i++) c.quadraticCurveTo(a[i][0],a[i][1],(a[i][0]+a[i+1][0])/2,(a[i][1]+a[i+1][1])/2);
    c.lineTo(a[a.length-1][0],a[a.length-1][1]); if(close) c.closePath(); };
  hx.fillStyle='#909090'; hx.fillRect(0,0,W,H); cx.fillStyle='#ffffff'; cx.fillRect(0,0,W,H);
  if(SP.panel){ trace(hx,SP.panel,true); hx.fillStyle='#9e9e9e'; hx.fill(); }
  if(SP.perf){ hx.save(); cx.save(); trace(hx,SP.perf,true); hx.clip(); trace(cx,SP.perf,true); cx.clip();
    for(let j=0;j<H/6+1;j++) for(let i=0;i<W/6+1;i++){ const X=i*6+(j%2)*3, Y=j*6;
      hx.fillStyle='#585858'; hx.beginPath(); hx.arc(X,Y,1.3,0,7); hx.fill();
      cx.fillStyle=white?'rgba(150,140,115,.5)':'rgba(255,255,255,.12)'; cx.beginPath(); cx.arc(X,Y,1.1,0,7); cx.fill(); }
    hx.restore(); cx.restore(); }
  for(const L of SP.lines){
    for(const [w,g] of [[9,'#707070'],[6,'#505050'],[3,'#2c2c2c']]){ hx.strokeStyle=g; hx.lineWidth=w; trace(hx,L); hx.stroke(); }
    cx.strokeStyle=white?'rgba(120,110,90,.5)':'rgba(255,255,255,.16)'; cx.lineWidth=3; trace(cx,L); cx.stroke();
    const a=P(L[0][0],L[0][1]), b=P(L[L.length-1][0],L[L.length-1][1]), flat=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1]);
    cx.setLineDash([6,5]); cx.lineWidth=1.3; cx.strokeStyle=white?'rgba(150,140,118,.7)':'rgba(255,255,255,.22)';
    for(const o of [-6,6]){ cx.save(); cx.translate(flat?0:o,flat?o:0); trace(cx,L); cx.stroke(); cx.restore(); } cx.setLineDash([]); }
  const map=new THREE.CanvasTexture(col); map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return (TX[key]={map,normal:toNormal(hc,2.2)}); }

/* ---------- environment (reflections): outdoor sky for the hood, paint and mirrors; darker cabin for the inside ---------- */
function gradEnv(top,hor,gnd,band,low){
  const es=new THREE.Scene(), geo=new THREE.SphereGeometry(10,32,low?64:16), pos=geo.attributes.position, col=[], c=new THREE.Color(),
        T=new THREE.Color(top), Hc=new THREE.Color(hor), G=new THREE.Color(gnd), B=band?new THREE.Color(band):null;
  for(let i=0;i<pos.count;i++){ const y=pos.getY(i)/10; if(y>=0) c.copy(Hc).lerp(T,Math.pow(y,.55)); else c.copy(Hc).lerp(G,Math.pow(-y,.35));
    if(B&&!low&&y>-.05&&y<.35) c.lerp(B,.55*(1-Math.abs(y-.15)/.2>0?1-Math.abs(y-.15)/.2:0));
    if(B&&low){ const t=1-Math.abs(y-.08)/.17; if(t>0) c.lerp(B,.8*Math.min(1,t*1.8)); }   // skyline: just above the horizon
    col.push(c.r,c.g,c.b); }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  es.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  const pm=new THREE.PMREMGenerator(renderer), t=pm.fromScene(es,.03).texture; pm.dispose(); geo.dispose(); return t;
}
const ENV={out:null,inn:null,key:''};
function skyCols(){ const k=YD.AT?(YD.AT.k||0):0, bg=(document.body&&getComputedStyle(document.body).backgroundColor)||'rgb(156,200,236)';
  const sky=new THREE.Color(); try{ const m=bg.match(/\d+/g); sky.setRGB(m[0]/255,m[1]/255,m[2]/255); }catch(e){ sky.setHex(0x9cc8ec); }
  const hor=sky.clone().lerp(new THREE.Color(k>.5?0x1c2433:0xeef3f8),.55), gnd=new THREE.Color(k>.5?0x0b0c0e:0x3d3f3b);
  return {k,sky,hor,gnd}; }
function updateEnv(force){
  const s=skyCols(), key=s.sky.getHexString()+s.k.toFixed(1);
  if(!force&&key===ENV.key) return; ENV.key=key;
  const o=ENV.out, i=ENV.inn;
  ENV.out=gradEnv(s.sky,s.hor,s.gnd,s.sky.clone().lerp(new THREE.Color(s.k>.5?0x0d1014:0x4c5548),.75),true); ENV.hor=s.hor.clone();   // paint reflects the skyline, not just sky
  const d=1-.75*s.k, cab=new THREE.Color(0x2a2a2c).multiplyScalar(d), win=s.hor.clone().multiplyScalar(.9);
  ENV.inn=gradEnv(cab,new THREE.Color(0x111214).multiplyScalar(d),new THREE.Color(0x060607),win);
  for(const m of MATS) if(m.envMap!==undefined){ m.envMap=m.userData.out?ENV.out:ENV.inn; m.needsUpdate=true; }
  if(o) o.dispose(); if(i) i.dispose();
}

/* ---------- materials + geometry helpers ---------- */
const MATS=[];
function M(o){ o=Object.assign({side:THREE.DoubleSide,roughness:.7,metalness:0},o); const out=!!o.out, ei=o.env; delete o.out; delete o.env;
  const m=o.clearcoat!=null?new THREE.MeshPhysicalMaterial(o):new THREE.MeshStandardMaterial(o);
  m.userData.out=out; m.envMap=out?ENV.out:ENV.inn; m.envMapIntensity=ei!=null?ei:1; MATS.push(m); return m; }
function rep(t,u,v){ const c=t.clone(); c.needsUpdate=true; c.repeat.set(u,v); c.wrapS=c.wrapT=THREE.RepeatWrapping; return c; }
function mesh(g,m,par,cast,recv){ const o=new THREE.Mesh(g,m); o.castShadow=cast!==false; o.receiveShadow=recv!==false; if(par) par.add(o); return o; }
function grid(nu,nv,f){ const pos=[],uv=[],idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=i/nu, v=j/nv, p=f(u,v); pos.push(p[0],p[1],p[2]); uv.push(u,v); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; idx.push(a,c,b,b,c,d); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g; }
/* Model Y satin band: one closed profile so the dash and every door share the pitch, the lip and the end caps.
   The spine is the top rear corner, on the shelf lip. The face runs toward the cabin and down. */
function modelYBand(P){
  const y1=1.006, y0=y1-.036, xd=P.door+.005, xEnd=P.door-.030;
  const end=x=>.10*sstep(.55,1,Math.abs(x)/xd);
  const zSpine=x=>-.560+end(x);
  return {y0,y1,xEnd,end,zSpine,zDoor:zSpine(xEnd)+.016};
}
/* Plain satin, no brushed map: at this pitch a repeating texture streaks into stripes. Offset so it
   doesn't z-fight the dash, and it does not take shadows (a grazing strip shadow-acnes into stairs). */
function modelYSatin(){
  const m=M({color:0xd7dadf,metalness:.62,roughness:.32,env:.9,emissive:0x8e949c,emissiveIntensity:.18});
  m.polygonOffset=true; m.polygonOffsetFactor=-3; m.polygonOffsetUnits=-3;
  return m;
}
/* samples: {x,z,nx,nz,d}. n points into the cabin. One clean slab: a short top face pitched up
   (about 18° off horizontal, so the driver's eye sees a thin line) and a 5.5 mm thickness. No folded slivers. */
function satinMould(mat,samples,y0,y1){
  const D=.024, drop=.008, th=.0055, lift=.004;
  const prof=[[0,y1+lift],[D,y1-drop+lift],[D,y1-drop-th+lift],[0,y1-th+lift]];
  const np=prof.length, ns=samples.length, pos=[], uv=[], idx=[];
  for(let i=0;i<ns;i++){ const s=samples[i];
    for(let k=0;k<np;k++){ const n=prof[k][0];
      pos.push(s.x+n*s.nx, prof[k][1], s.z+n*s.nz); uv.push(s.d*2.4, k/(np-1)); } }
  const at=(i,k)=>i*np+k;
  for(let i=0;i<ns-1;i++) for(let k=0;k<np;k++){
    const k2=(k+1)%np, a=at(i,k), b=at(i,k2), c=at(i+1,k), d=at(i+1,k2);
    idx.push(a,c,b, b,c,d); }
  const cap=(i,flip)=>{ const o=i*np; for(let k=1;k<np-1;k++){ if(flip) idx.push(o,o+k+1,o+k); else idx.push(o,o+k,o+k+1); } };
  cap(0,true); cap(ns-1,false);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* like grid(), but quads whose centre fails `hole(u,v)` are left out (the driver's headrest opening) */
function gridHole(nu,nv,f,hole){
  const pos=[],uv=[],idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=i/nu, v=j/nv, p=f(u,v); pos.push(p[0],p[1],p[2]); uv.push(u,v); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){
    if(hole&&hole((i+.5)/nu,(j+.5)/nv)) continue;
    const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; idx.push(a,c,b,b,c,d); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g; }
// a bar along a curve with an elliptical cross-section: w across, t along `face` (the direction its broad side faces)
function bar(pts,w,t,face,seg,rs){ seg=seg||24; rs=rs||12;
  const c=new THREE.CatmullRomCurve3(pts.map(p=>new V3(p[0],p[1],p[2])),false,'centripetal'), fv=new V3(face[0],face[1],face[2]).normalize();
  const W=Array.isArray(w)?w:[w,w], Tt=Array.isArray(t)?t:[t,t];
  return grid(rs,seg,(u,v)=>{ const p=c.getPoint(v), T=c.getTangent(v), A=new V3().crossVectors(T,fv).normalize(), B=new V3().crossVectors(A,T).normalize(), a=u*Math.PI*2;
    const ww=lerp(W[0],W[1],v)/2, tt=lerp(Tt[0],Tt[1],v)/2; const q=p.clone().addScaledVector(A,Math.cos(a)*ww).addScaledVector(B,Math.sin(a)*tt); return [q.x,q.y,q.z]; }); }
function rbox(w,h,d,r,cr){ r=Math.min(r,d/2-.0005,w/2-.0005,h/2-.0005); const iw=w/2-r, ih=h/2-r, k=Math.min(cr==null?r*1.5:cr,iw*.99,ih*.99), s=new THREE.Shape();
  s.moveTo(-iw+k,-ih); s.lineTo(iw-k,-ih); s.quadraticCurveTo(iw,-ih,iw,-ih+k); s.lineTo(iw,ih-k); s.quadraticCurveTo(iw,ih,iw-k,ih); s.lineTo(-iw+k,ih); s.quadraticCurveTo(-iw,ih,-iw,ih-k); s.lineTo(-iw,-ih+k); s.quadraticCurveTo(-iw,-ih,-iw+k,-ih);
  const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.0005,d-2*r),bevelEnabled:r>0,bevelThickness:r,bevelSize:r,bevelSegments:3,curveSegments:6});
  g.translate(0,0,-(d-2*r)/2); g.computeVertexNormals(); return g; }
function canvasTex(w,h,dyn){ const c=cnv(w,h), t=new THREE.CanvasTexture(c);
  if(dyn){ t.generateMipmaps=false; t.minFilter=THREE.LinearFilter; }   // redrawn while driving: rebuilding mipmaps on every upload costs more than the screen itself
  else { t.minFilter=THREE.LinearMipmapLinearFilter; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); } return {c,x:c.getContext('2d'),t}; }

/* ---------- the shared body shell: hood and fenders, cowl, windshield, pillars, roof, doors, mirrors ---------- */
/* garage door opener (owner 2026-11-22; js/enh/garage.js): the Navigator and Expedition have three buttons under the
   rear-view mirror; the others a clip-on remote on the driver's sun visor. Tap either (or press K) to work the garage. */
const hlMirror=P=>P.style==='lux'||!!P.xp;
function hlLed(par,x,y,z){ const m=new THREE.MeshBasicMaterial({color:0x2a1d0c}); const l=mesh(new THREE.CircleGeometry(.0022,10),m,par,false,false); l.position.set(x,y,z); CK.hlLeds.push(m); return l; }
function visorOpener(v){                                          // in the visor's frame: local -z faces down at the driver, +y toward the windshield
  const body=mesh(rbox(.078,.05,.02,.006,.012),new THREE.MeshStandardMaterial({color:0x5c6066,roughness:.55,metalness:.15}),v); body.position.set(-.085,.01,-.012-.01); CK.garageKeys.push(body);
  const b=mesh(new THREE.CylinderGeometry(.013,.014,.006,24),new THREE.MeshStandardMaterial({color:0x2b2d31,roughness:.4}),v,false,false); b.rotation.x=Math.PI/2; b.position.set(-.092,.01,-.012-.02-.003); CK.garageKeys.push(b);
  const clip=mesh(new THREE.BoxGeometry(.05,.006,.03),new THREE.MeshStandardMaterial({color:0x9ea3a8,metalness:.8,roughness:.3}),v,false,false); clip.position.set(-.085,.01,.014);
  const led=hlLed(v,-.06,.02,-.012-.0205); led.rotation.x=Math.PI; }
function mirrorHL(grp,mw,mh){                                     // three buttons and a lamp on a strip under the glass
  const y=-(mh/2+.012)-.009, pod=mesh(rbox(mw*.52,.018,.03,.006,.008),new THREE.MeshStandardMaterial({color:0x111112,roughness:.5}),grp); pod.position.set(-mw*.18,y,-.012); CK.garageKeys.push(pod);
  for(let i=0;i<3;i++){ const b=mesh(rbox(.022,.0085,.006,.002,.003),new THREE.MeshStandardMaterial({color:0x2c2e33,roughness:.35}),grp,false,false); b.position.set(-mw*.18-.03+i*.03,y,.004); CK.garageKeys.push(b); }
  hlLed(grp,-mw*.18+.058,y,.0035); }
function shell(G,P,mats){
  const ws=P.ws, hd=P.hood, eyeX=P.eye[0];
  // hood + fender tops: one painted surface across the car with the panel gaps (and the Javelin's stripes) painted on
  { const T=canvasTex(1024,1024), x=T.x, pc='#'+new THREE.Color(CARSPEC.paint||0x333333).getHexString();
    x.fillStyle=pc; x.fillRect(0,0,1024,1024);
    if(P.style==='classic'){ x.fillStyle='#b8902f'; const cx=512; x.fillRect(cx-70,30,140,900); x.fillRect(cx-300,860,600,70);   // gold T-stripe
      x.fillStyle=pc; x.fillRect(cx-58,30,116,830); x.fillRect(cx-288,872,576,46); x.fillStyle='#b8902f'; x.fillRect(cx-46,30,92,818); x.fillRect(cx-276,884,552,22); }
    if(hd.crease){ const cu=hd.crease.x/hd.hw; for(const s of [-1,1]){ const px=512+s*cu*512;   // the creases catch the light on their crest, shade just outboard
        x.fillStyle='rgba(255,255,255,.16)'; x.fillRect(px-2,0,4,1024); x.fillStyle='rgba(0,0,0,.18)'; x.fillRect(s>0?px+2:px-12,0,10,1024); } }
    const g=hd.gap/hd.hw; x.fillStyle='rgba(0,0,0,.92)'; for(const s of [-1,1]){ const px=512+s*g*512; x.fillRect(px-3,0,6,1024); } x.fillRect(0,4,1024,6);
    T.t.anisotropy=8; T.t.needsUpdate=true;
    const m=M({map:T.t,color:0xffffff,metalness:.08,roughness:.42,clearcoat:1,clearcoatRoughness:.05,out:true,env:.55});
    const hu=hd.humps;
    const geo=grid(64,48,(u,v)=>{ const s=u*2-1, as=Math.abs(s), z=lerp(hd.zr,hd.zf,v);
      let y=lerp(hd.yr,hd.yf,Math.pow(v,1.15))+hd.crown*(1-s*s);
      if(hu){ const xs=as*hd.hw; y+=hu.h*Math.exp(-Math.pow((xs-hu.x)/hu.w,2))*sstep(0,.15,v)*(1-.3*v); }
      if(hd.crease){ const xs=as*hd.hw, c=hd.crease; y+=c.h*(1-sstep(c.x-.025,c.x+.035,xs))*(1-.4*v); }   // raised centre section between two sharp creases (Explorer / Navigator)
      if(as>.86) y-=.11*Math.pow((as-.86)/.14,2);                   // fender tops roll down toward the sides
      if(v>.93) y-=hd.nose*Math.pow((v-.93)/.07,2);                 // and the nose rolls over
      const hw=hd.hw*(1-.05*Math.pow(v,3)); return [s*hw*(as>.97?1-.02*(as-.97)/.03:1),y,z]; });
    mesh(geo,m,G,false,true); }
  // cowl: black plastic between hood and glass, with the wipers
  { const m=M({color:0x0c0c0d,roughness:.85,normalMap:rep(textures().grain,6,1)});
    mesh(grid(24,6,(u,v)=>{ const s=u*2-1; return [s*lerp(hd.hw*.9,ws.hwB+.03,v),lerp(hd.yr-.035,ws.yB-.004,v),lerp(hd.zr-.16,ws.zB+.008,v)]; }),m,G,false); }   // runs forward under the hood's back edge, so no slit of road shows between them
  // under the hood: a dark engine-bay floor from the cowl to the nose (looking just under the hood's back edge you saw the road through the empty bay)
  mesh(grid(8,4,(u,v)=>{ const s=u*2-1; return [s*lerp(ws.hwB+.05,hd.hw*1.02,v),lerp(hd.yr-.035,hd.yf-.14,v),lerp(hd.zr-.16,hd.zf+.06,v)]; }),M({color:0x070708,roughness:.95}),G,false);
  // the dash top meets the glass: close the slit between the dash's front edge and the windshield base (the ground showed through)
  if(P.dash){ const y0=P.dash[0][0]-.015, z0=P.dash[0][1]; mesh(grid(16,2,(u,v)=>{ const sx=u*2-1; return [sx*(ws.hwB+.02),lerp(y0,ws.yB+.006,v),lerp(z0+.004,ws.zB+.004,v)-ws.bow*(1-sx*sx)*Math.sin(Math.PI*.3)*v]; }),
      M({color:P.col.top,roughness:.85,normalMap:rep(textures().grain,8,1)}),G,false); }
  // windshield glass + black ceramic band and (modern) dotted frit, light tint shade band at the top
  const wsP=(u,v)=>{ const s=u*2-1; return [s*lerp(ws.hwB,ws.hwT,v),lerp(ws.yB,ws.yT,v),lerp(ws.zB,ws.zT,v)-ws.bow*(1-s*s)*Math.sin(Math.PI*(.3+.7*v))]; };
  const pil=P.style==='classic'?{w:.055,t:.04}:{w:P.style==='lux'?.115:P.style==='ev'?.08:.105,t:P.style==='ev'?.055:.07};
  { const T=canvasTex(1024,512), x=T.x, W=1024, H=512; x.clearRect(0,0,W,H);
    const so=Math.max(0,Math.round((pil.w*.55-.012)/(2*ws.hwB)*W));   // owner 2026-11-22: the dots began under the A-pillar trim — start the side bands where it ends
    const top=x.createLinearGradient(0,0,0,H*.22); top.addColorStop(0,P.style==='classic'?'rgba(20,70,60,.55)':'rgba(20,40,70,.45)'); top.addColorStop(1,'rgba(20,40,70,0)'); x.fillStyle=top; x.fillRect(0,0,W,H*.22);
    x.fillStyle='rgba(60,80,90,.06)'; x.fillRect(0,0,W,H);
    if(P.style!=='classic'){ x.fillStyle='#050505'; const b=(w)=>{ x.fillRect(0,0,W,w*1.3); x.fillRect(0,H-w,W,w); x.fillRect(0,0,w+so,H); x.fillRect(W-w-so,0,w+so,H); }; b(14);
      for(let k=0;k<4;k++){ const r=2.6-k*.55, o=15+k*7; for(let i=o+so;i<W-o-so;i+=7){ x.beginPath(); x.arc(i,o+4,r,0,7); x.arc(i,H-o-2,r,0,7); x.fill(); } for(let j=o;j<H-o;j+=7){ x.beginPath(); x.arc(o+so,j,r,0,7); x.arc(W-o-so,j,r,0,7); x.fill(); } }
      x.fillRect(W/2-70,14,140,70); }                               // the mirror/sensor patch
    else { x.fillStyle='#0a0a0a'; x.fillRect(0,0,W,6); x.fillRect(0,H-6,W,6); }
    const gm=new THREE.MeshBasicMaterial({map:T.t,transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const g=mesh(grid(24,12,(u,v)=>wsP(u,v)),gm,G,false,false); g.renderOrder=5;
    // faint sky reflection on the glass
    const rm=M({color:0x000000,roughness:.02,metalness:1,transparent:true,opacity:.05,depthWrite:false,out:true,env:1});
    const r=mesh(grid(12,6,(u,v)=>{ const p=wsP(u,v); return [p[0],p[1],p[2]+.002]; }),rm,G,false,false); r.renderOrder=6; }
  // A-pillars (inner trim), front header with sun visors, headliner, roof rails
  const trimM=M({color:P.col.head,roughness:.95,normalMap:rep(textures().fabric,20,20),normalScale:new THREE.Vector2(.6,.6)});
  // the pillars are drawn after the glass (transparent pass, renderOrder 7), so the glass's black band and dots can never
  // show on top of them where the glass runs in front of the trim's edge (owner 2026-11-22)
  const pilM=M({color:P.style==='classic'?0x0f0f0f:P.col.head,roughness:P.style==='classic'?.8:.95,normalMap:rep(P.style==='classic'?textures().grain:textures().fabric,P.style==='classic'?4:20,P.style==='classic'?4:20),normalScale:new THREE.Vector2(.6,.6),transparent:true});
  for(const s of [-1,1]){ const bx=s*(ws.hwB+.012), tx=s*(ws.hwT+.012);
    mesh(bar([[bx,ws.yB-.02,ws.zB-.005],[lerp(bx,tx,.5),lerp(ws.yB,ws.yT,.5),lerp(ws.zB,ws.zT,.5)+.012],[tx,ws.yT+.01,ws.zT+.02]],[pil.w*1.1,pil.w],pil.t,[-s*.6,0,1]),pilM,G).renderOrder=7;
    if(P.xp){ // grab handle on each A-pillar (owner 2026-11-22, photo): a dark strap standing off the trim, a little above halfway up
      const B=new V3(bx,ws.yB-.02,ws.zB-.005), Tp=new V3(tx,ws.yT+.01,ws.zT+.02), dir=Tp.clone().sub(B).normalize(), n=new V3(-s*.6,0,1).normalize(), sd=new V3().crossVectors(dir,n).normalize();
      const at=(t,o)=>{ const v=B.clone().lerp(Tp,t).addScaledVector(n,o); return [v.x,v.y,v.z]; }, hm=pilM;   // owner 2026-11-22: same colour as the pillar, chunkier (photo)
      mesh(bar([at(.36,.03),at(.375,.075),at(.41,.098),at(.59,.098),at(.625,.075),at(.64,.03)],.026,.034,[sd.x,sd.y,sd.z],48,14),hm,G).renderOrder=8;
      for(const t of [.36,.64]){ const c=mesh(rbox(.05,.07,.022,.008,.018),hm,G); c.position.set(...at(t,.034)); c.up.copy(dir); c.lookAt(new V3(...at(t,.2))); c.renderOrder=8;
        const sm=mesh(new THREE.PlaneGeometry(.044,.004),M({color:0x7d7d7a,roughness:.9,transparent:true}),G,false,false); sm.position.set(...at(t,.0455)); sm.up.copy(dir); sm.lookAt(new V3(...at(t,.2))); sm.renderOrder=9; } } }
  mesh(bar([[-ws.hwT-.01,ws.yT+.015,ws.zT+.03],[0,ws.yT+.03,ws.zT+.04],[ws.hwT+.01,ws.yT+.015,ws.zT+.03]],.09,.05,[0,-1,.4]),trimM,G);
  // backing between the glass's top edge and the headliner (looking up you saw a sliver of sky there)
  mesh(grid(16,2,(u,v)=>{ const s=u*2-1; return [s*(ws.hwT+.02),lerp(ws.yT-.012,P.roof.y+.01,v),lerp(ws.zT-.012,ws.zT+.05,v)]; }),M({color:0x0a0a0b,roughness:.9}),G,false);
  { const R=P.roof, rf=(u,v)=>{ const s=u*2-1, z=lerp(ws.zT-.02,R.zR,v); return [s*R.hw,R.y-.025*s*s-(v>.85?.06*Math.pow((v-.85)/.15,2):0),z]; };
    if(P.sunroof){ const S=P.sunroof, zA=ws.zT-.02, V=z=>(z-zA)/(R.zR-zA), U=x=>(x/R.hw+1)/2, u0=U(-S.hw), u1=U(S.hw), v0=V(S.z0), v1=V(S.z1);
      const part=(ua,ub,va,vb,nu,nv)=>mesh(grid(nu,nv,(u,v)=>rf(lerp(ua,ub,u),lerp(va,vb,v))),trimM,G);
      part(0,1,0,v0,16,3); part(0,1,v1,1,16,10); part(0,u0,v0,v1,3,8); part(u1,1,v0,v1,3,8);
      sunroof(G,P,R,rf,trimM,mats); }
    else if(!P.glassRoof) mesh(grid(16,16,rf),trimM,G);
    else { // the Model Y's glass roof: tinted glass from the windshield header to the hatch (you see the sky), a black frit
      // border, and the black cross-member over the B pillars; it doesn't shade the cabin like a headliner would
      const T=canvasTex(256,512), x=T.x; x.fillStyle='rgba(8,16,26,.5)'; x.fillRect(0,0,256,512);
      x.fillStyle='rgba(6,6,7,.97)'; x.fillRect(0,0,20,512); x.fillRect(236,0,20,512); x.fillRect(0,0,256,14); x.fillRect(0,498,256,14);
      for(let k=0;k<3;k++){ x.globalAlpha=.75-k*.22; for(let j=12;j<500;j+=7){ x.beginPath(); x.arc(24+k*6,j,2.2-k*.5,0,7); x.arc(232-k*6,j,2.2-k*.5,0,7); x.fill(); } } x.globalAlpha=1;
      const gm=new THREE.MeshBasicMaterial({map:T.t,transparent:true,depthWrite:false,side:THREE.DoubleSide});
      const rg=mesh(grid(16,16,rf),gm,G,false,false); rg.renderOrder=5;
      const zb=(P.zBp||.3)+.05; mesh(bar([[-R.hw,R.y-.035,zb],[0,R.y-.005,zb],[R.hw,R.y-.035,zb]],.07,.035,[0,-1,0],16,8),trimM,G); }
    for(const s of [-1,1]) mesh(bar([[s*(ws.hwT+.01),ws.yT+.005,ws.zT+.03],[s*(R.hw+.01),P.winTop+.04,ws.zT+.5],[s*(R.hw+.015),P.winTop+.04,R.zR-.1]],.07,.06,[-s,-.3,0]),trimM,G); }
  // sun visors folded up against the headliner
  for(const s of [-1,1]){ const v=mesh(rbox(.36,.18,.024,.01,.03),trimM,G); v.position.set(s<0?eyeX:-eyeX,P.roof.y-.035,ws.zT+.14); v.rotation.x=-Math.PI/2+.08;
    if(s<0&&!hlMirror(P)&&P.style!=='tractor') visorOpener(v); }
  // Explorer overhead console (owner 2026-11-21, a photo of the real one: "put this at the top by the mirror")
  if(P.ex||P.xp) overheadEx(G,P,ws);
  // rear-view mirror
  { const hm=M({color:0x111112,roughness:.5}), mir=M({color:0xffffff,metalness:1,roughness:.04,out:true,env:1.15});
    const cx=0, cy=ws.yT-(P.style==='classic'?.085:P.style==='ev'?.155:.125), vg=(cy+.05-ws.yB)/(ws.yT-ws.yB), zg=lerp(ws.zB,ws.zT,vg)-ws.bow*Math.sin(Math.PI*(.3+.7*vg)), cz=zg+.075;
    const grp=new THREE.Group(); grp.position.set(cx,cy,cz); G.add(grp);
    const mw=P.style==='classic'?.225:.255, mh=P.style==='classic'?.05:.06;
    // the glass follows the housing's rounded corners (owner 2026-11-21: "the rearview mirror ... very rectangular not
    // fitting within the housing"): a rounded rectangle a little inside the housing's outline, so a thin even rim shows
    const cr=P.style==='classic'?.018:.027, rr=(w,h,r)=>{ const s=new THREE.Shape(), x=w/2, y=h/2; s.moveTo(-x+r,-y); s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r);
      s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y); s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r); s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y); return s; };
    const gg=()=>{ const q=new THREE.ShapeGeometry(rr(mw,mh,cr),10); uvFit(q); return q; };
    const h=mesh(rbox(mw+.024,mh+.024,.035,.012,cr),hm,grp); h.position.z=-.012;   // its flat face is exactly mw x mh with corner cr: the glass fills it, only the rounded edge shows black
    const g=mesh(MIR.uv(gg(),.30,.70),new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false}),grp,false,false); g.position.z=.0062; MIR.mats.push(g.material);
    const fr=canvasTex(512,128); drawRearFrame(fr.x,P); const fo=mesh(gg(),new THREE.MeshBasicMaterial({map:fr.t,transparent:true}),grp,false,false); fo.position.z=.0066; MIR.frames.push(fo.material);
    mesh(gg(),M({color:0,metalness:1,roughness:.05,transparent:true,opacity:.12,depthWrite:false,out:true}),grp,false,false).position.z=.007;
    if(hlMirror(P)) mirrorHL(grp,mw,mh);
    grp.lookAt(new V3(...P.eye).add(new V3(0,0,.3)));               // aimed back at the driver (and a little behind)
    const stalk=mesh(bar([[cx,cy+.025,cz-.015],[cx,cy+.05,zg+.012]],.016,.016,[0,1,0],4,8),hm,G); const ft=mesh(rbox(.05,.035,.012,.004,.008),hm,G); ft.position.set(cx,cy+.055,zg+.008); ft.rotation.x=-Math.atan2(ws.zT-ws.zB,ws.yT-ws.yB)+Math.PI/2*0; }
  // doors: inner panels with armrest, pull, window sill cap, switch pack (driver), speaker
  const doorM=M({color:P.col.lower,roughness:.62,normalMap:rep(textures().leather,14,9),normalScale:new THREE.Vector2(.22,.22)});
  const sillM=M({color:P.col.top,roughness:.75,normalMap:rep(textures().grain,8,2)});
  const zA=ws.zB+.06, zE=P.zBp!=null?P.zBp:P.zC-.1;
  /* Model Y doors, seats and floor are cabinEV(); the other cars keep this shell */
  if(P.style!=='ev') for(const s of [-1,1]){ const xd=s*P.door;
    mesh(grid(24,20,(u,v)=>{ const z=lerp(zA,zE,u), y=lerp(.34,P.belt,v), arm=.07*Math.exp(-Math.pow((y-(P.belt-.27))/.05,2))*sstep(.05,.3,u), top=.05*sstep(.88,1,v);
      return [xd-s*(arm+top+.02*Math.sin(Math.PI*v)),y,z]; }),doorM,G);
    mesh(bar([[xd-s*.03,P.belt+.01,zA],[xd-s*.045,P.belt+.018,(zA+zE)/2],[xd-s*.03,P.belt+.01,zE]],.075,.03,[0,1,0]),sillM,G);
    const sp=mesh(new THREE.CircleGeometry(.075,24),M({map:rep(textures().perf,3,3),roughness:.5,metalness:.6}),G,false); sp.position.set(xd-s*.012,.52,lerp(zA,zE,.25)); sp.rotation.y=s*Math.PI/2;
    if(s<0&&P.xp) doorXp(G,P,xd,zA,zE);
    else if(s<0&&P.style!=='classic'){ const pk=mesh(rbox(.06,.025,.22,.008,.01),M({color:0x101011,roughness:.3,metalness:.2}),G); pk.position.set(xd+.085,P.belt-.255,lerp(zA,zE,.45)); }
    if(P.style==='classic'){ const cr=M({color:0xd9dde2,metalness:1,roughness:.12,out:true}); const h=mesh(bar([[xd-s*.035,P.belt-.15,lerp(zA,zE,.3)],[xd-s*.07,P.belt-.15,lerp(zA,zE,.3)+.03],[xd-s*.09,P.belt-.17,lerp(zA,zE,.3)+.08]],.014,.014,[0,1,0],8,8),cr,G);
      const wc=mesh(new THREE.TorusGeometry(.03,.006,8,20),cr,G); wc.position.set(xd-s*.04,P.belt-.25,lerp(zA,zE,.55)); wc.rotation.y=Math.PI/2; } }
  // B pillar (not on the pillarless Javelin hardtop), rear doors, C pillar, rear seats — seen when you look round
  if(P.zBp!=null) for(const s of [-1,1]) mesh(bar([[s*(P.door-.01),P.belt,P.zBp],[s*(P.roof.hw-.005),P.winTop+.03,P.zBp+.03]],.13,.08,[-s,0,0],4,10),trimM,G);
  for(const s of [-1,1]){ mesh(bar([[s*(P.door-.02),P.belt,P.zC],[s*(P.roof.hw-.01),P.winTop+.02,P.zC+.12]],P.style==='classic'?.30:.2,.09,[-s,0,0],4,10),trimM,G);
    if(P.zBp!=null&&P.style!=='ev') mesh(grid(10,8,(u,v)=>[s*(P.door-.01),lerp(.34,P.belt,v),lerp(P.zBp+.06,P.zC,u)]),doorM,G); }
  if(P.style==='ev') cabinEV(G,P,doorM,sillM);
  else { const seatM=M({color:P.col.seat,roughness:.6,normalMap:rep(textures().leather,9,9),normalScale:new THREE.Vector2(.25,.25)});
    const zr=(P.zBp!=null?P.zBp:.5)+.55, rb=mesh(rbox(P.door*2-.1,.55,.16,.06,.12),seatM,G); rb.position.set(0,P.belt+.02,zr+.18); rb.rotation.x=-.18;
    const rc=mesh(rbox(P.door*2-.1,.14,.5,.05,.1),seatM,G); rc.position.set(0,P.belt-.36,zr-.05);
    // front passenger seat
    const px=-eyeX, sb=mesh(rbox(.52,.66,.14,.05,.1),seatM,G); sb.position.set(px,P.belt+.05,P.eye[2]+.25); sb.rotation.x=-.2;
    for(const q of [-1,1]){ const bl=mesh(rbox(.09,.6,.17,.04,.06),seatM,G); bl.position.set(px+q*.25,P.belt+.04,P.eye[2]+.22); bl.rotation.set(-.2,q*.25,0); }
    const sc=mesh(rbox(.52,.14,.52,.05,.1),seatM,G); sc.position.set(px,P.belt-.42,P.eye[2]-.12);
    if(P.style!=='classic'){ const hr=mesh(rbox(.26,.17,.1,.04,.06),seatM,G); hr.position.set(px,P.belt+.47,P.eye[2]+.34); }
    else { const hr=mesh(rbox(.24,.14,.09,.035,.05),seatM,G); hr.position.set(px,P.belt+.44,P.eye[2]+.32); }
  // carpet / floor
  mesh(grid(8,8,(u,v)=>[lerp(-P.door,P.door,u),.30+.04*Math.sin(u*Math.PI),lerp(ws.zB+.2,P.zC,v)]),M({color:P.col.carpet,roughness:1,normalMap:rep(textures().carpet,12,12)}),G); }
  // outside mirrors
  for(const s of [-1,1]){ const mir=M({color:0xc8ccd0,metalness:1,roughness:.03,out:true,env:.8});
    if(P.style==='classic'){ if(s>0) continue;
      const cr=M({color:0xd9dde2,metalness:1,roughness:.1,out:true}), g=new THREE.Group(); g.position.set(s*(P.door+.19),P.belt+.07,zA+.12); G.add(g);
      const hs=mesh(new THREE.SphereGeometry(.06,24,16,0,Math.PI*2,0,Math.PI/2),cr,g); hs.rotation.x=-Math.PI/2; hs.scale.set(1.25,1,.8);
      const gl=mesh(MIR.uv(new THREE.CircleGeometry(.058,28),.64,1),new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false}),g,false); gl.position.z=.002; gl.scale.set(1.25,1,1); MIR.mats.push(gl.material);
      mesh(bar([[s*(P.door+.02),P.belt+.0,zA+.12],[s*(P.door+.12),P.belt+.05,zA+.1],[s*(P.door+.17),P.belt+.07,zA+.1]],.02,.015,[0,0,1],6,8),cr,G);
      g.lookAt(new V3(...P.eye).add(new V3(.25,0,1.5))); continue; }
    // modern door mirror (owner 2026-11-21: "the mirrors on the explorer are just rectangles"): the glass is a rounded
    // trapezoid, short on the inboard edge and tall outboard with a big rounded lower-outer corner, in a black surround; the
    // body-colour housing wraps round it and swells out behind; a black foot on the door with the sail filling the window corner
    const lux=P.style==='lux', ev=P.style==='ev', ex=!!P.ex, W=lux?.27:ex?.25:ev?.235:.245, H=lux?.185:ex?.19:ev?.15:.165, g=new THREE.Group(); g.position.set(s*(P.door+.235),P.belt+(ex?.085:.075),zA+.16); G.add(g);
    const o=-s;                                                     // the group faces the driver: +x is the driver's right, so outboard is -s
    const shp=(w,h,grow,inb)=>ex?mirShapeEx(w,h,o,grow,inb):(ev?mirShapeEV:mirShape)(w+grow*2,h+grow*2,o);
    const glass=new THREE.ShapeGeometry(shp(W,H,0),12); uvFit(glass);
    const gl=mesh(MIR.uv(glass,s<0?.64:0,s<0?1:.36),new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false}),g,false); gl.position.z=.004; MIR.mats.push(gl.material);
    const sf=canvasTex(256,160); drawSideFrame(sf.x,s,ex); const sg=new THREE.ShapeGeometry(shp(W,H,0),12); uvFit(sg);
    const so=mesh(sg,new THREE.MeshBasicMaterial({map:sf.t,transparent:true}),g,false,false); so.position.z=.0045;
    mesh(new THREE.ShapeGeometry(shp(W,H,ex?.009:.008),12),M({color:0x060607,roughness:.5}),g,false).position.z=.0025;   // black glass surround
    // the Explorer's (owner 2026-11-21, a photo of the real one): a thick black textured housing, not body colour
    const pm=ex?M({color:0x161719,roughness:.72,normalMap:rep(textures().grain,5,5),normalScale:new THREE.Vector2(.15,.15),out:true,env:.35})
              :M({color:CARSPEC.paint||0x333333,metalness:.08,roughness:.42,clearcoat:1,clearcoatRoughness:.05,out:true,env:.55});
    if(ex){ // blind-spot symbol etched in the glass near its outer top corner: grey, lit amber when something's alongside
      const T=canvasTex(128,128), x=T.x; x.clearRect(0,0,128,128); x.fillStyle='#fff'; x.strokeStyle='#fff'; x.lineWidth=7; x.lineCap='round';
      x.fillRect(30,46,30,44); x.fillRect(36,34,18,14); x.clearRect(36,52,18,12);                 // a little car seen from behind
      for(const r of [20,34]){ x.beginPath(); x.arc(52,68,r+22,-.55,.55); x.stroke(); }          // and the waves beside it
      const bm=new THREE.MeshBasicMaterial({map:T.t,transparent:true,color:0x9a9ea4,opacity:.55,depthWrite:false,toneMapped:false});
      const bi=mesh(new THREE.PlaneGeometry(.026,.026),bm,g,false,false); bi.position.set(ex?-o*(W/2-.04):-o*(W/2-.042),ex?H/2-.34*H:H/2-.055,.0052); if(o<0) bi.scale.x=-1;
      (mats.blis||(mats.blis={}))[s]=bm; }
    const hg=new THREE.ExtrudeGeometry(ex?shp(W,H,.014,.05):shp(W,H,.012),{depth:ex?.035:.045,bevelEnabled:true,bevelThickness:ex?.03:.035,bevelSize:ex?.01:.012,bevelSegments:5,curveSegments:12});
    hg.translate(0,0,ex?-.065:-.045-.035); const pz=hg.attributes.position;
    for(let k=0;k<pz.count;k++){ const z=pz.getZ(k); if(z<-.05){ const t=(-.05-z)/.065; pz.setX(k,pz.getX(k)*(1-(ex?.34:.22)*t)+(ex?-o*.03:o*.012)*t); pz.setY(k,pz.getY(k)*(1-(ex?.3:.18)*t)+(ex?.022*t:0)); } }   // the back of the shell tapers and leans outboard
    hg.computeVertexNormals(); mesh(hg,pm,g);
    const blk=M({color:0x0b0b0c,roughness:.7,normalMap:rep(textures().grain,2,2)});
    // (the Explorer has no sail triangle: owner 2026-11-21, "remove those triangles")
    // Explorer (owner 2026-11-21: "it should attach to the car with the proper housing instead of the arm"): no arm — the
    // housing itself runs inboard as a thick neck and widens onto its mount on the door at the window's front corner
    if(ex){ g.lookAt(new V3(...P.eye).add(new V3(s>0?-.4:.5,.05,1.6))); g.updateMatrix();
      // built in the mirror's own frame, entirely behind the glass: it leaves the housing's body on the inboard side and
      // sweeps down and in to its mount on the door at the window's front corner, never crossing the glass
      const inv=new THREE.Matrix4().copy(g.matrix).invert(), b=new V3(s*(P.door+.004),P.belt+.035,zA+.06).applyMatrix4(inv);
      const e=new V3(o*(W/2+.02),-H*.16,-.07), sq=(c,k)=>Math.sign(c)*Math.pow(Math.abs(c),k);
      mesh(grid(28,16,(u,v)=>{ const a=u*Math.PI*2, t=v*v*(3-2*v), hh=lerp(H*.62,.10,t), dd=lerp(.07,.12,t);
        const x=lerp(e.x,b.x,v), y=lerp(e.y,b.y,t)+sq(Math.sin(a),.4)*hh/2, z=Math.min(lerp(e.z,b.z,t)+sq(Math.cos(a),.4)*dd/2,-.012-.02*(1-v));
        return [x,y,z]; }),pm,g);
      continue; }
    // foot: a tapered black arm from the door's front corner to the inboard lower edge of the shell
    { const xe=P.door+.235-W/2+.02; mesh(bar([[s*(P.door+.025),P.belt+.025,zA+.09],[s*lerp(P.door+.025,xe,.55),P.belt+.04,zA+.085],[s*xe,P.belt+.05,zA+.1]],[.07,.045],.04,[0,1,0],6,8),blk,G); }   // ends at the shell's inboard edge, in front of the glass
    // sail: the black triangle in the front corner of the door glass
    { const t=new THREE.Shape(); t.moveTo(0,0); t.lineTo(.2,0); t.quadraticCurveTo(.06,.07,0,.17); t.lineTo(0,0);
      const sm=mesh(new THREE.ShapeGeometry(t,8),M({color:0x0a0a0b,roughness:.8,side:THREE.DoubleSide}),G,false);
      sm.rotation.y=-Math.PI/2; sm.position.set(s*(P.door+.035),P.belt+.005,zA+.02); }   // shape x runs back along the sill, y up the pillar
    g.lookAt(new V3(...P.eye).add(new V3(s>0?-.4:.5,.05,1.6))); }
  // reflections in the glass: the dash top as a faint grey veil low on the windshield by day, the glowing screens at night
  { const T2=canvasTex(512,256), x=T2.x; x.clearRect(0,0,512,256);
    const g=x.createLinearGradient(0,256,0,120); g.addColorStop(0,'rgba(150,152,156,.9)'); g.addColorStop(.55,'rgba(150,152,156,.35)'); g.addColorStop(1,'rgba(150,152,156,0)');
    x.fillStyle=g; x.fillRect(0,120,512,136);
    const veil=new THREE.MeshBasicMaterial({map:T2.t,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});
    const v1=mesh(grid(16,8,(u,v)=>{ const p=wsP(u,v); return [p[0],p[1],p[2]+.003]; }),veil,G,false,false); v1.renderOrder=6;
    const T3=canvasTex(512,256), y=T3.x; y.clearRect(0,0,512,256); y.filter='blur(6px)';
    const blob=(u,w,col,v0)=>{ const cx=u*512; y.fillStyle=col; y.fillRect(cx-w*256,256-v0*256-26,w*512,26); };
    const uOf=xx=>(xx/((ws.hwB+ws.hwT)/2)+1)/2;
    if(P.cluster) blob(uOf(P.cluster.c[0]),.10,'rgba(90,150,255,.8)',.09);
    if(P.screen) blob(uOf(P.screen.c[0]),.09,'rgba(170,200,255,.9)',.07);
    if(P.pano) blob(.5,.62,'rgba(220,210,190,.6)',.06);
    if(P.pod) blob(uOf(P.eye[0]),.12,'rgba(255,150,70,.6)',.06);
    const glow=new THREE.MeshBasicMaterial({map:T3.t,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    const v2=mesh(grid(16,8,(u,v)=>{ const p=wsP(u,v); return [p[0],p[1],p[2]+.0035]; }),glow,G,false,false); v2.renderOrder=6;
    mats.refl={veil,glow}; }
  return {wsP};
}

// door-mirror glass outline, centred; o = which way is outboard (+1 / -1 along x)
// Expedition driver's door controls (owner 2026-11-22, photo): on the armrest a gloss-black switch panel sloping up toward
// you — four window switches, the window lock and the door lock / unlock keys, the mirror pad with its L / R selector — and
// higher up on the door, by the release handle, the seat-memory keys 1 2 3 and SET
function doorXp(G,P,xd,zA,zE){
  const gl=M({color:0x09090a,roughness:.15,metalness:.25,env:.9}), sw=M({color:0x17181a,roughness:.45}), ch=M({color:0xd8dce0,metalness:.85,roughness:.2,env:1.6});
  // switch panel on the armrest (local x = across toward the cabin, local z = back, local y = up off the panel)
  const g=new THREE.Group(); g.position.set(xd+.072,P.belt-.222,lerp(zA,zE,.46)); g.rotation.z=-.22; G.add(g);
  mesh(rbox(.078,.01,.235,.004,.02),gl,g);
  mesh(bar([[-.041,.004,-.118],[-.041,.004,.118]],.006,.004,[0,1,0],8,6),ch,g);                       // satin edge along the door side
  const T=canvasTex(160,480), x=T.x; x.fillStyle='#0a0a0b'; x.fillRect(0,0,160,480);
  x.fillStyle='#bfc4ca'; x.font='600 18px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle';
  x.fillText('L',46,40); x.fillText('R',114,40); const lock=(cx,cy,open)=>{ x.fillRect(cx-9,cy-2,18,14); x.beginPath(); x.arc(cx+(open?7:0),cy-4,6,Math.PI,0); x.stroke(); };   // padlocks: unlock, lock
  x.lineWidth=2.5; x.strokeStyle='#bfc4ca'; lock(46,410,true); lock(114,410,false); x.font='600 13px system-ui,Arial'; x.fillText('LOCK',80,330);
  x.strokeStyle='#bfc4ca'; x.lineWidth=2; for(const [cx,cy] of [[46,170],[114,170],[46,270],[114,270]]){ x.beginPath(); x.moveTo(cx-10,cy-30); x.lineTo(cx,cy-40); x.lineTo(cx+10,cy-30); x.stroke(); }
  const face=mesh(new THREE.PlaneGeometry(.074,.222),new THREE.MeshBasicMaterial({map:T.t}),g,false,false); face.rotation.x=-Math.PI/2; face.position.y=.0052;
  const X=px=>(px/160-.5)*.074, Z=py=>(py/480-.5)*.222;
  for(const [cx,cy] of [[46,170],[114,170],[46,270],[114,270]]){ const k=mesh(rbox(.019,.012,.03,.004,.006),sw,g); k.position.set(X(cx),.011,Z(cy)); k.rotation.x=.18; }   // window switches (pull up / push down)
  for(const cx of [46,114]){ const k=mesh(rbox(.024,.006,.016,.002,.005),sw,g); k.position.set(X(cx),.008,Z(410)); }                             // unlock / lock
  { const k=mesh(rbox(.018,.005,.014,.002,.005),sw,g); k.position.set(X(80),.008,Z(350)); }                                                       // window lock
  { const pad=mesh(new THREE.CylinderGeometry(.014,.015,.006,32),sw,g); pad.position.set(X(80),.008,Z(95));                                        // mirror pad + L/R selector
    const ring=mesh(new THREE.TorusGeometry(.016,.0016,8,32),ch,g); ring.rotation.x=Math.PI/2; ring.position.set(X(80),.0075,Z(95));
    const sel=mesh(rbox(.03,.006,.01,.002,.004),sw,g); sel.position.set(X(80),.008,Z(40)); }
  // seat memory keys on the upper door, ahead of the chrome release handle (facing the cabin)
  const m=new THREE.Group(); m.position.set(xd+.035,P.belt-.11,lerp(zA,zE,.33)); m.rotation.y=Math.PI/2; G.add(m);
  mesh(rbox(.085,.026,.006,.002,.008),gl,m);
  const T2=canvasTex(256,80), y=T2.x; y.fillStyle='#0a0a0b'; y.fillRect(0,0,256,80); y.fillStyle='#bfc4ca'; y.font='600 30px system-ui,Arial'; y.textAlign='center'; y.textBaseline='middle';
  ['SET','1','2','3'].forEach((t,i)=>{ y.font='600 '+(t==='SET'?20:30)+'px system-ui,Arial'; y.fillText(t,32+i*64,42); });
  const f2=mesh(new THREE.PlaneGeometry(.081,.024),new THREE.MeshBasicMaterial({map:T2.t}),m,false,false); f2.position.z=.0032;
  for(let i=0;i<4;i++){ const k=mesh(rbox(.016,.016,.004,.0015,.005),sw,m); k.position.set(-.0304+i*.0203,0,.004); k.scale.set(1,1,.6); }
  const h=mesh(bar([[xd+.022,P.belt-.11,lerp(zA,zE,.38)],[xd+.04,P.belt-.108,lerp(zA,zE,.41)],[xd+.042,P.belt-.11,lerp(zA,zE,.48)]],.018,.008,[1,0,0],16,8),ch,G);   // release handle
  const cup=mesh(rbox(.008,.04,.13,.003,.012),M({color:0x111214,roughness:.6}),G); cup.position.set(xd+.012,P.belt-.11,lerp(zA,zE,.43)); }
function mirShape(w,h,o){ const hw=w/2, hh=h/2, ti=hh*.78, bi=-hh*.70, to=hh, bo=-hh;    // inboard edge shorter, top rises outboard
  const r1=.018, r2=.03, r3=Math.min(.075,h*.42), r4=.025, X=v=>v*o, s=new THREE.Shape();
  s.moveTo(X(-hw),ti-r1); s.quadraticCurveTo(X(-hw),ti,X(-hw+r1),ti);
  s.quadraticCurveTo(X(0),hh*.97,X(hw-r2),to); s.quadraticCurveTo(X(hw),to,X(hw),to-r2);
  s.lineTo(X(hw),bo+r3); s.quadraticCurveTo(X(hw),bo,X(hw-r3),bo);
  s.quadraticCurveTo(X(-hw*.1),bo+.01,X(-hw+r4),bi); s.quadraticCurveTo(X(-hw),bi,X(-hw),bi+r4); s.lineTo(X(-hw),ti-r1); return s; }
// Explorer door-mirror glass (owner's photo): a big sweeping curve at the outer top corner (the end away from the car),
// straight top edge, small rounded corners by the car, straight sides and bottom
function mirShapeEx(w,h,o,rim,inb){ rim=rim||0; inb=inb||0; const hw=w/2, hh=h/2, X=v=>v*o, s=new THREE.Shape();
  // traced from the owner's photo of the real Explorer mirror (2026-11-21), in that photo's pixels: the outboard end comes
  // to a point like "<" about a third of the way down — a curved ~45° edge up to the top, a steep edge down to the bottom —
  // the top runs nearly level to a rounded corner, the inboard edge is almost upright and rounds off in a big curve into
  // the bottom, which rises gently toward the point. rim grows the outline evenly (the housing's thin frame); inb pushes
  // the inboard end further in (the housing's body, which shows beside the glass on the side nearest the car)
  const P=[[77,198,8],[121,122,60],[213,62,45],[572,73,35],[562,442,120],[119,375,25],[89,287,90]], k=w/495;   // [x, y, corner radius]
  const V0=P.map(([x,y])=>new THREE.Vector2(-hw+(x-77)/495*w,hh-(y-62)/380*h)), n=V0.length;
  const V=V0.map((v,i)=>{ const a=V0[(i+n-1)%n], b=V0[(i+1)%n], e1=v.clone().sub(a).normalize(), e2=b.clone().sub(v).normalize();
    const n1=new THREE.Vector2(-e1.y,e1.x), n2=new THREE.Vector2(-e2.y,e2.x), m=n1.clone().add(n2).normalize(), c=Math.max(.35,m.dot(n1));
    const q=v.clone().addScaledVector(m,rim/c); if(P[i][0]>500) q.x+=inb; return q; });
  for(let i=0;i<n;i++){ const v=V[i], A=V[(i+n-1)%n], B=V[(i+1)%n], r=Math.min(P[i][2]*k+rim+(P[i][0]>500?inb*1.4:0),A.distanceTo(v)/2,B.distanceTo(v)/2);   // the body rounds off generously
    const a=A.clone().sub(v).normalize().multiplyScalar(r).add(v), b=B.clone().sub(v).normalize().multiplyScalar(r).add(v);
    if(i===0) s.moveTo(X(a.x),a.y); else s.lineTo(X(a.x),a.y); s.quadraticCurveTo(X(v.x),v.y,X(b.x),b.y); }
  s.closePath(); return s; }
// Tesla door-mirror glass: frameless and soft — an arched top rising outboard, a big round outboard end, a nearly straight
// bottom edge that lifts toward the inboard end
function mirShapeEV(w,h,o){ const hw=w/2, hh=h/2, X=v=>v*o, s=new THREE.Shape();
  s.moveTo(X(-hw),hh*.25); s.quadraticCurveTo(X(-hw),hh*.62,X(-hw*.62),hh*.7);
  s.quadraticCurveTo(X(hw*.2),hh*1.08,X(hw*.72),hh*.96); s.quadraticCurveTo(X(hw),hh*.86,X(hw),hh*.2);
  s.quadraticCurveTo(X(hw),-hh*.92,X(hw*.55),-hh); s.lineTo(X(-hw*.55),-hh*.8);
  s.quadraticCurveTo(X(-hw),-hh*.7,X(-hw),-hh*.15); s.lineTo(X(-hw),hh*.25); return s; }
// ShapeGeometry UVs are in shape units: spread them over 0..1 so a texture covers the glass once
function uvFit(g){ g.computeBoundingBox(); const b=g.boundingBox, p=g.attributes.position, uv=g.attributes.uv;
  for(let i=0;i<p.count;i++) uv.setXY(i,(p.getX(i)-b.min.x)/(b.max.x-b.min.x),(p.getY(i)-b.min.y)/(b.max.y-b.min.y)); uv.needsUpdate=true; return g; }
/* ---------- mirrors: one small rear-facing render of the car layer (traffic, signs behind you) over a sky / road
   backdrop, mirrored; the inside mirror shows its middle framed by the rear window, each door mirror its own side ---------- */
const MIR={rt:null,cam:null,bg:null,bgT:null,mats:[],frames:[],t:0,
  tex(){ if(!this.rt) this.init(); return this.rt.texture; },
  // a render target's texture can't be cloned with its own offset, so each mirror maps its slice through its UVs (flipped: it's a mirror).
  // The picture looks backward, so its left part (u 0-.36) is the passenger's side and its right part (.64-1) the driver's
  // (owner 2026-11-22: the driver's mirror was showing the passenger side and vice versa)
  uv(g,u0,u1){ const a=g.attributes.uv; for(let i=0;i<a.count;i++) a.setX(i,u1-a.getX(i)*(u1-u0)); a.needsUpdate=true; return g; },
  init(){ this.rt=new THREE.WebGLRenderTarget(768,160,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    this.cam=new THREE.PerspectiveCamera(34,768/160,1,1e6);
    const c=cnv(4,128); this.bgC=c; this.bgT=new THREE.CanvasTexture(c); }
};
function mirrorBackdrop(){ const x=MIR.bgC.getContext('2d'), s=skyCols(), sky='#'+s.sky.getHexString(), hor='#'+s.hor.getHexString(), k=s.k;
  const g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,sky); g.addColorStop(.5,hor); g.addColorStop(.5,k>.5?'#15171a':'#6d7a5f'); g.addColorStop(.62,k>.5?'#101113':'#5b5f63'); g.addColorStop(1,k>.5?'#0d0e10':'#4a4d51');
  x.fillStyle=g; x.fillRect(0,0,4,128); MIR.bgT.needsUpdate=true; }
function renderMirror(dt){ if(!MIR.rt) return; MIR.t-=dt; if(MIR.t>0) return; MIR.t=[.25,.1,QL>=2?.05:.066][gfx('mir')];   /* Custom graphics: mirrors 4, 10 or 15-20 times a second */
  if(!MIR.bgKey||MIR.bgKey!==ENV.key){ MIR.bgKey=ENV.key; mirrorBackdrop(); }
  const e=CK.eyeLocal; if(!e) return; const mm=e.mm, d=(S.hdg-S.camB)*DEG, bx=-Math.sin(d), bz=Math.cos(d);
  const c=MIR.cam; c.position.set(e.r/mm,(e.h+.05)/mm,-e.f/mm); c.near=.5/mm; c.far=900/mm; c.up.set(0,1,0);
  c.lookAt(c.position.x+bx*100,c.position.y-1.2,c.position.z+bz*100); c.updateProjectionMatrix();
  const bg=scene.background, vis=car.visible; scene.background=MIR.bgT; car.visible=false;
  if(window.HAZE) HAZE.hold(true); renderer.setRenderTarget(MIR.rt); renderer.clear(); renderer.render(scene,c); renderer.setRenderTarget(null); if(window.HAZE) HAZE.hold(false);
  scene.background=bg; car.visible=vis; }
/* ---------- backup camera + parking sensors (owner 2026-11-21: "when backing up ... the screen in the explorer show a backup
   camera showing what is behind you and give audible beeps like a real car would make if you are about to hit something
   ... an onscreen warning on the backup camera"). In reverse, the centre screen shows a wide camera low on the tailgate
   (mirrored, as real ones are): other cars, and the buildings around you drawn from the map's footprints, with guide lines
   and a distance read-out. The sensors look up to ~2.4 m behind the bumper across the car's width, at buildings and other
   cars, and beep faster as you close in, solid under 30 cm — in any view, in the modern cars ---------- */
const BC={rt:null,cam:null,mat:null,t:0,d:null,beepT:0,tone:null,wasRev:false,hold:0,fwdT:0};
const powered=()=>!window.IGN||IGN.state==='on'||IGN.state==='crank';   // the car's electrics: on unless the engine's switched off
// the centre screen's own ⏻ key (owner 2026-11-22: "make the power button under the screen turn the screen on when the car is
// off"): with the car off it wakes the screen (accessory: video and music work), pressed again it goes dark; with the car on it
// switches the screen off and on. Switching the car on or off puts the screen back with the car.
CK.scrUser=null; let scrWas=null;
CK.screenOn=()=>{ const pw=powered(); if(pw!==scrWas){ scrWas=pw; CK.scrUser=null; } return pw?CK.scrUser!==false:CK.scrUser===true; };
CK.accessory=()=>!powered()&&CK.screenOn();
// the red hazard triangle under the centre screen (owner 2026-11-22): a tap target over it, and a red glow on it that flashes
// with the hazards
function hazKey(g,x,y,z,w,h){ const t=mesh(new THREE.BoxGeometry(w+.006,h+.006,.014),new THREE.MeshBasicMaterial({visible:false}),g,false,false); t.position.set(x,y,z); CK.hazKeys.push(t);
  const T=canvasTex(64,64), c=T.x; c.clearRect(0,0,64,64); c.fillStyle='#ff2a2a'; c.beginPath(); c.moveTo(32,8); c.lineTo(58,54); c.lineTo(6,54); c.closePath(); c.fill();
  const m=new THREE.MeshBasicMaterial({map:T.t,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  const l=mesh(new THREE.PlaneGeometry(w,h),m,g,false,false); l.position.set(x,y,z+.0015); CK.hazLamps.push(m); }
CK.powerKey=()=>{ const on=CK.screenOn(); CK.scrUser=!on; toast(!on?(powered()?'Screen on':'Screen on — car off'):'Screen off',1300); };
CK.powerKeys=[]; CK.climKeys=[];
const bcCar=()=>mode==='car'&&['explorer','navigator','navi19','navi23','aviator','explorerphoto','explorerxlt','explorerxltv2','suv3','escalade','raptor','modely','modelx','expedition','garbage','garbage2','garbagetruck'].includes(typeof CARKEY==='string'?CARKEY:'');
// in reverse: the wheel's selector says R, or (keys / touch) the car is actually rolling backwards. Holding the brake at a stop
// used to count too, so every stop brought the camera back up (owner 2026-11-21: "the backup camera is not switch to map ever")
const reversing=()=>(mode==='car'||mode==='tractor')&&(S.sel==='R'||(!S.sel&&S.v<-.2));
function rearLen(){ const L=LAMPS[specKey(CARKEY)]||LAMPS.explorer; return (L.front||2.4)+.18; }
// distance (m) from the rear bumper to the nearest building or car behind, out to 2.4 m; null if clear
function rearGap(){ const h=S.hdg*DEG, fx=Math.sin(h), fy=Math.cos(h), rx=Math.cos(h), ry=-Math.sin(h), px=S.lng*MLNG, py=S.lat*MLAT, Lr=rearLen();
  const T=window.TRAFFIC&&TRAFFIC.state, cars=(T&&T.on&&T.agents||[]).filter(a=>a.path&&a.mesh&&a.mesh.visible&&Math.hypot(a.px-px,a.py-py)<12);
  // posts: street lights, hydrants, mailboxes (js/enh/roadside.js) and sign / signal posts (js/enh/signs.js), [x, y, radius] in m
  const near=(x,y)=>Math.hypot(x-px,y-py)<10, posts=[];
  for(const o of (window.ROADSIDE&&ROADSIDE.state&&ROADSIDE.state.obs)||[]) if(near(o[0],o[1])) posts.push(o);
  for(const o of window.SIGN_PTS||[]) if(near(o.x,o.y)) posts.push([o.x,o.y,o.k==='sig'?.2:.1]);
  // the buildings round the back of the car, once (downtown cells hold big, many-cornered footprints: test each point
  // against a box first)
  const nb=new Set(); if(typeof geoBlocks==='function') for(const l of [-1,1]) for(const d of [0,1.2,2.4]) for(const f of geoBlocks((px-fx*(Lr+d)+rx*l)/MLNG,(py-fy*(Lr+d)+ry*l)/MLAT)) nb.add(f);
  const B=[...nb].map(f=>{ if(!f._bb){ let a=1e9,b=1e9,c=-1e9,e=-1e9; const g=f.geometry, P=g.type==='Polygon'?[g.coordinates]:g.coordinates||[]; for(const pl of P) for(const q of pl[0]||[]){ if(q[0]<a)a=q[0]; if(q[0]>c)c=q[0]; if(q[1]<b)b=q[1]; if(q[1]>e)e=q[1]; } f._bb=[a,b,c,e]; } return f; });
  for(let d=0;d<=2.4;d+=.15) for(const l of [-.95,0,.95]){ const x=px-fx*(Lr+d)+rx*l, y=py-fy*(Lr+d)+ry*l, lng=x/MLNG, lat=y/MLAT;
    for(const f of B){ const bb=f._bb; if(lng<bb[0]||lng>bb[2]||lat<bb[1]||lat>bb[3]) continue; if(typeof contains==='function'&&contains(f.geometry,lng,lat)) return d; }
    for(const o of posts) if(Math.hypot(x-o[0],y-o[1])<o[2]+.05) return d;
    for(const a of cars){ const sh=Math.sin(a.hd), ch=Math.cos(a.hd), dx=x-a.px, dy=y-a.py, al=dx*sh+dy*ch, ac=dx*ch-dy*sh; if(Math.abs(al)<2.4&&Math.abs(ac)<1.0) return d; } }
  return null; }
function beep(len){ const A=window.SOUND&&SOUND.state; if(!A||!A.ctx||!SOUND.on||A.ctx.state!=='running') return;
  try{ const c=A.ctx, t=c.currentTime, o=c.createOscillator(), o2=c.createOscillator(), g=c.createGain();
    o.frequency.value=1960; o2.frequency.value=3920; const g2=c.createGain(); g2.gain.value=.18; o2.connect(g2); g2.connect(g); o.connect(g);   // a clean ~2 kHz chirp, a little overtone
    const v=(CK.on?.16:.09); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.006); g.gain.setValueAtTime(v,t+len-.012); g.gain.linearRampToValueAtTime(0,t+len);
    g.connect(c.destination); o.start(t); o2.start(t); o.stop(t+len+.02); o2.stop(t+len+.02); }catch(e){} }
if(typeof FRAME_HOOKS!=="undefined") FRAME_HOOKS.push(function parkSensors(dt){
  const rev=reversing()&&bcCar();
  // the camera stays up a moment after you shift out of reverse (owner 2026-11-21): until you're going forward at 5 mph, or
  // after 3 seconds of moving forward, whichever comes first
  if(rev){ BC.hold=1; BC.fwdT=0; }
  else if(BC.hold){ if(!bcCar()||!powered()) BC.hold=0; else if((S.v||0)>.3){ BC.fwdT+=dt; if(S.v>=2.235||BC.fwdT>=3) BC.hold=0; } }
  if(!rev){ BC.d=null; BC.wasRev=false; return false; }
  BC.gapT=(BC.gapT||0)-dt; if(BC.gapT<=0){ BC.gapT=.15; BC.d=rearGap(); }
  const d=BC.d; if(!BC.wasRev){ BC.wasRev=true; BC.beepT=0; beep(.09); }                       // one chirp as you select reverse
  if(d!=null&&d<1.8){ BC.beepT-=dt; if(d<.3){ if(BC.beepT<=0){ beep(.26); BC.beepT=.24; } }        // under 30 cm: one long solid tone
    else if(BC.beepT<=0){ beep(.07); BC.beepT=lerp(.09,.6,(d-.3)/1.5); } }
  return false; });
/* the camera takes over the whole screen and the map goes (owner 2026-12-19). A flat screen is covered by a plane its own size;
   a screen draped on the file's curved glass (p.draped, escFit) shows the camera on that glass, so it fits its shape */
const SYNC_CAM={w:.64,y:.13,h:.32};   /* the camera's window on the Explorer's screen, as parts of its width and height */
function camSetup(p){ const d=p.draped, flat=p.grp.children[0], fg=flat.geometry.parameters, sync=!!p.sync&&!d, aspect0=d?d.aspect:fg.width/fg.height, aspect=sync?aspect0*SYNC_CAM.w/SYNC_CAM.h:aspect0;   /* sync: the camera fills only its window of the screen (the Explorer's) */
  const rt=new THREE.WebGLRenderTarget(640,Math.round(640/aspect),{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const OT=canvasTex(sync?640:512,Math.round((sync?640:512)/aspect0),true), cm=new THREE.MeshBasicMaterial({map:rt.texture,toneMapped:false,side:THREE.DoubleSide}),
    om=new THREE.MeshBasicMaterial({map:OT.t,transparent:true,toneMapped:false,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mirror=uv=>{ const m=uv.clone(); for(let i=0;i<m.count;i++) m.setX(i,1-m.getX(i)); return m; };   // mirrored, like a real backup camera
  let show;
  if(d){ const faces=d.meshes.map(o=>{ const uv=o.geometry.attributes.uv, over=new THREE.Mesh(o.geometry.clone(),om); over.visible=false; o.add(over); return {o,uv,back:mirror(uv),over}; });
    show=on=>{ for(const f of faces){ f.o.material=on?cm:d.mat; f.o.geometry.setAttribute('uv',on?f.back:f.uv); f.over.visible=on; } }; }
  else{ const cw=sync?fg.width*SYNC_CAM.w:fg.width, ch=sync?fg.height*SYNC_CAM.h:fg.height, g=new THREE.PlaneGeometry(cw,ch); g.setAttribute('uv',mirror(g.attributes.uv));
    const cam=mesh(g,cm,p.grp,false,false); cam.position.set(sync?(cw-fg.width)/2:0,sync?fg.height*(.5-SYNC_CAM.y)-ch/2:0,.0004); const ov=mesh(new THREE.PlaneGeometry(fg.width,fg.height),om,p.grp,false,false); ov.position.z=.0008;
    cam.visible=ov.visible=false; show=on=>{ cam.visible=ov.visible=on; flat.visible=!on; }; }
  return {show,rt,OT,aspect,on:false,key:''}; }
function backupCam(dt){ const p=CK.cab&&CK.cab.parts&&CK.cab.parts.screen; if(!p||!p.grp) return;
  const on=!!((reversing()||BC.hold)&&bcCar()&&powered()&&!(window.PARK&&PARK.active));   // Park Assist keeps its own screen while it backs in (owner 2026-11-23)
  if(!p.bc){ if(!on) return; BC.cam=BC.cam||new THREE.PerspectiveCamera(100,1,1,1e6); p.bc=camSetup(p); }
  if(p.bc.on!==on){ p.bc.on=on; p.bc.show(on); p.bc.key=''; BC.t=0; } if(!on) return;
  BC.t-=dt; if(BC.t>0) return; BC.t=QL>=2?.05:QL>=1?.066:.1;
  // the camera: on the tailgate, ~1 m up, looking back and down
  const e=CK.eyeLocal; if(!e) return; const mm=e.mm, d=(S.hdg-S.camB)*DEG, bx=-Math.sin(d), bz=Math.cos(d), Lr=rearLen()-.15;
  const c=BC.cam; c.aspect=p.bc.aspect; c.position.set(bx*Lr/mm,1.0/mm,bz*Lr/mm); c.near=.2/mm; c.far=300/mm; c.up.set(0,1,0);
  c.lookAt(c.position.x+bx*100,c.position.y-48,c.position.z+bz*100); c.updateProjectionMatrix();
  if(!BC.bmat) BC.bmat=new THREE.MeshLambertMaterial({color:0x8e939a});
  const occ=window.TRAFFIC&&TRAFFIC.occMesh&&TRAFFIC.occMesh(), om=occ&&occ.material, ov=occ&&occ.visible;
  if(!MIR.bgT){ MIR.tex(); mirrorBackdrop(); }
  const bg=scene.background, vis=car.visible; scene.background=MIR.bgT; car.visible=false; if(occ){ occ.material=BC.bmat; occ.visible=true; }
  if(window.HAZE) HAZE.hold(true); renderer.setRenderTarget(p.bc.rt); renderer.clear(); renderer.render(scene,c); renderer.setRenderTarget(null); if(window.HAZE) HAZE.hold(false);
  scene.background=bg; car.visible=vis; if(occ){ occ.material=om; occ.visible=ov; }
  // guide lines and the warning
  const gap=BC.d, key=(gap==null?'-':gap.toFixed(1))+(p.sync&&!p.draped?hhmm():''); if(key===p.bc.key) return; p.bc.key=key;
  if(p.sync&&!p.draped){ drawRearSync(p,gap); p.bc.OT.t.needsUpdate=true; return; }
  const x=p.bc.OT.x, W=p.bc.OT.c.width, H=p.bc.OT.c.height; x.clearRect(0,0,W,H);
  x.fillStyle='rgba(0,0,0,.55)'; x.fillRect(0,0,W,46); x.fillStyle='#e8eef8'; x.font='600 22px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('REAR CAMERA',W/2,23);
  const by=H-8, ty=H*.42, bl=W*.14, br=W*.86, tl=W*.34, tr=W*.66, at=k=>[lerp(bl,tl,k),lerp(br,tr,k),lerp(by,ty,k)];   // the car's path, narrowing away from you
  x.lineWidth=7; x.lineCap='round';
  for(const [k0,k1,col] of [[0,.28,'#ef4444'],[.28,.58,'#facc15'],[.58,1,'#22c55e']]){ const a=at(k0), b=at(k1); x.strokeStyle=col;
    x.beginPath(); x.moveTo(a[0],a[2]); x.lineTo(b[0],b[2]); x.moveTo(a[1],a[2]); x.lineTo(b[1],b[2]); x.stroke();
    x.beginPath(); x.moveTo(b[0],b[2]); x.lineTo(b[0]+(b[1]-b[0])*.16,b[2]); x.moveTo(b[1],b[2]); x.lineTo(b[1]-(b[1]-b[0])*.16,b[2]); x.stroke(); }
  x.font='500 16px system-ui,Arial'; x.fillStyle='rgba(232,238,248,.85)'; x.fillText('Check surroundings for safety',W/2,H-24-40);
  if(gap!=null&&gap<2.4){ const near=gap<.5, mid=gap<1.2, col=near?'#ef4444':mid?'#facc15':'#22c55e';
    x.fillStyle='rgba(0,0,0,.6)'; rr(x,W/2-150,62,300,near?96:64,14); x.fill();
    x.fillStyle=col; x.font='800 '+(near?44:30)+'px system-ui,Arial'; x.fillText(near?'STOP':gap.toFixed(1)+' m',W/2,near?96:94);
    if(near){ x.font='600 18px system-ui,Arial'; x.fillText('Obstacle behind · '+gap.toFixed(1)+' m',W/2,138); x.strokeStyle='#ef4444'; x.lineWidth=12; x.strokeRect(6,6,W-12,H-12); } }
  p.bc.OT.t.needsUpdate=true; }
function drawRearFrame(x,P){ const W=512,H=128; x.clearRect(0,0,W,H); x.fillStyle=P.style==='lux'?'#5a544b':'#1a1a1c';
  // (no painted headrests: owner 2026-11-21, "lets just remove the seat headrests")
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'rgba(255,255,255,.08)'); g.addColorStop(1,'rgba(0,0,0,.15)'); x.fillStyle=g; x.fillRect(0,0,W,H); }
function drawSideFrame(x,s,clean){ const W=256,H=160; x.clearRect(0,0,W,H); const pc='#'+new THREE.Color(CARSPEC.paint||0x333333).getHexString();
  // the car's own flank along the inner edge of each door mirror
  const ix=s<0?W:0, g=x.createLinearGradient(ix,0,ix+(s<0?-48:48),0); g.addColorStop(0,pc); g.addColorStop(1,'rgba(0,0,0,0)');
  x.fillStyle=g; x.beginPath(); x.moveTo(ix,H*.35); x.lineTo(ix+(s<0?-44:44),H*.62); x.lineTo(ix+(s<0?-52:52),H); x.lineTo(ix,H); x.fill();
  if(!clean){ x.fillStyle='rgba(255,255,255,.06)'; x.fillRect(0,0,W,H*.4); } }   // the Explorer's glass is kept clean (owner)

/* ---------- tractor cab (owner 2026-11-20: "make a cockpit view for tractor"): an original modern row-crop cab, glass all
   round on four posts; the long green hood with its stack and air pre-cleaner ahead, the front tyres turning below it,
   the big rear fenders and tyres beside you; a column display, a corner-post screen with the map, armrest console ---------- */
function tractorCab(G,P,parts){
  const T=textures(), green=M({color:0x23561c,roughness:.38,metalness:.05,clearcoat:.8,clearcoatRoughness:.08,out:true,env:.45}),
    yellow=M({color:0xf2c500,roughness:.45,out:true,env:.5}), blk=M({color:0x101112,roughness:.55,normalMap:rep(T.grain,4,4)}),
    rubber=M({color:0x151515,roughness:.95}), metal=M({color:0x9aa0a6,metalness:.9,roughness:.3,out:true});
  // hood: rounded green box with vents on top and the yellow side stripes; grille at the front
  const hood=mesh(rbox(.92,.8,2.06,.07,.12),green,G); hood.position.set(0,1.18,-.78);
  for(const x of [-.465,.465]) mesh(new THREE.BoxGeometry(.012,.06,1.9),yellow,G).position.set(x,1.38,-.8);
  for(let i=0;i<9;i++){ const v=mesh(new THREE.BoxGeometry(.5,.006,.035),blk,G,false); v.position.set(0,1.582,-1.55+i*.06); }
  mesh(rbox(.84,.6,.06,.02,.05),blk,G).position.set(0,1.14,-1.83);
  // exhaust stack with a rain cap and the air pre-cleaner, just ahead of the cab on the right
  const st=mesh(new THREE.CylinderGeometry(.065,.07,1.35,18),M({color:0x1a1a1a,roughness:.4,metalness:.6}),G); st.position.set(.3,2.2,-1.22);
  const cap=mesh(new THREE.CylinderGeometry(.08,.08,.02,18),metal,G); cap.position.set(.3,2.885,-1.22); cap.rotation.x=-.4;
  const pc=mesh(new THREE.CylinderGeometry(.09,.09,.35,18),blk,G); pc.position.set(-.28,1.78,-1.05);
  mesh(new THREE.CylinderGeometry(.11,.11,.08,18),blk,G).position.set(-.28,1.99,-1.05);
  // front tyres (steer and roll) and the big rear tyres under their fenders
  parts.tyres=[];
  const tyre=(x,z,r,w,front)=>{ const pv=new THREE.Group(); pv.position.set(x,r,z); G.add(pv); const sp=new THREE.Group(); pv.add(sp);
    const t=mesh(new THREE.CylinderGeometry(r,r,w,32),rubber,sp); t.rotation.z=Math.PI/2;
    const h=mesh(new THREE.CylinderGeometry(r*.6,r*.6,w+.02,24),yellow,sp); h.rotation.z=Math.PI/2;
    for(let i=0;i<18;i++){ const a=i/18*Math.PI*2, l=mesh(new THREE.BoxGeometry(w*.45,.06,r*.18),rubber,sp,false); l.position.set((i%2?1:-1)*w*.26,Math.cos(a)*r*1.01,Math.sin(a)*r*1.01); l.rotation.x=-a; l.rotation.y=(i%2?1:-1)*.35; }
    parts.tyres.push({pv,sp,front,r}); };
  tyre(-.72,-1.35,.48,.32,true); tyre(.72,-1.35,.48,.32,true); tyre(-1.0,.95,.85,.52,false); tyre(1.0,.95,.85,.52,false);
  for(const x of [-1,1]){ mesh(grid(16,2,(u,v)=>{ const a=lerp(-.15,Math.PI+.15,u); return [x*1.0+(v-.5)*.6,.95+Math.sin(a)*.98,.95-Math.cos(a)*.98]; }),green,G); }
  // cab: floor, posts, roof, headliner with an overhead console, glass, door rails
  mesh(new THREE.BoxGeometry(1.3,.06,1.3),M({color:P.col.carpet,roughness:1,normalMap:rep(T.carpet,8,8)}),G).position.set(0,1.45,.8);
  for(const [x,z] of [[-.62,.18],[.62,.18],[-.62,1.42],[.62,1.42]]) mesh(rbox(.075,1.3,.075,.02,.03),blk,G).position.set(x,2.1,z);
  mesh(rbox(1.56,.1,1.56,.04,.12),green,G).position.set(0,2.83,.8);
  mesh(grid(10,10,(u,v)=>[lerp(-.6,.6,u),2.76-.02*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),lerp(.2,1.4,v)]),M({color:P.col.head,roughness:.95,normalMap:rep(T.fabric,12,12)}),G);
  const oc=mesh(rbox(.9,.06,.3,.02,.05),M({color:0x2a2b2e,roughness:.6}),G); oc.position.set(0,2.71,.32);
  for(let i=0;i<6;i++){ const b=mesh(rbox(.05,.012,.03,.004,.008),M({color:0x111,roughness:.4}),G,false); b.position.set(-.2+i*.08,2.678,.33); }
  for(const x of [-.62,.62]) for(const y of [1.95]) mesh(new THREE.BoxGeometry(.02,.025,1.2),blk,G).position.set(x*.985,y,.8);   // door rails
  const glass=(geo)=>{ const g1=mesh(geo,new THREE.MeshBasicMaterial({color:0x6f8d84,transparent:true,opacity:.07,depthWrite:false,side:THREE.DoubleSide}),G,false,false); g1.renderOrder=5;
    const g2=mesh(geo,M({color:0,metalness:1,roughness:.04,transparent:true,opacity:.05,depthWrite:false,out:true}),G,false,false); g2.renderOrder=6; };
  glass(new THREE.PlaneGeometry(1.18,1.24).translate(0,2.09,.175));
  for(const x of [-.6,.6]){ const g=new THREE.PlaneGeometry(1.2,1.24); g.rotateY(Math.PI/2); g.translate(x,2.09,.8); glass(g); }
  // steering column and its display, corner-post screen, armrest console with joystick and hand throttle
  const colM=M({color:0x151617,roughness:.6,normalMap:rep(T.grain,3,3)});
  mesh(bar([[0,1.48,.28],[0,1.75,.4],[0,1.98,.53]],.1,.08,[0,0,1],8,10),colM,G);
  mesh(bar([[0,2.0,.5],[0,2.17,.36],[0,2.21,.32]],.05,.04,[0,0,1],6,8),colM,G);   // stalk up to the display
  { const bk=mesh(rbox(.19,.088,.03,.01,.02),colM,G); bk.position.set(0,2.255,.36); bk.lookAt(new V3(...P.eye)); bk.translateZ(-.022); }
  parts.cluster=screenMesh(G,P.cluster.c,P.cluster.w,P.cluster.h,0,768,P.eye);
  const post=mesh(bar([[.6,2.3,.2],[.55,2.22,.27]],.03,.03,[0,0,1],3,6),blk,G);
  parts.screen=screenMesh(G,P.screen.c,P.screen.w,P.screen.h,0,768,P.eye);
  const arm=mesh(rbox(.17,.12,.5,.03,.05),M({color:P.col.seat,roughness:.6,normalMap:rep(T.leather,4,6),normalScale:new THREE.Vector2(.3,.3)}),G); arm.position.set(.32,1.86,.92);
  const pad=mesh(rbox(.15,.03,.28,.01,.03),M({color:0x111214,roughness:.35}),G); pad.position.set(.32,1.935,.74);
  for(let i=0;i<8;i++){ const b=mesh(rbox(.022,.012,.022,.004,.006),M({color:[0xd8d8d8,0xf2c500,0x2f7a26,0xc81e1e][i%4],roughness:.4}),G,false); b.position.set(.27+(i%3)*.04,1.952,.66+Math.floor(i/3)*.04); }
  const js=mesh(new THREE.CylinderGeometry(.012,.016,.11,12),blk,G); js.position.set(.36,2.0,.82);
  mesh(new THREE.SphereGeometry(.03,16,12),M({color:0x111,roughness:.4}),G).position.set(.36,2.06,.82);
  const th=mesh(rbox(.03,.04,.09,.01,.015),M({color:0xc81e1e,roughness:.5}),G); th.position.set(.39,1.96,.62); parts.throttle=th;
  // big door mirrors on arms
  for(const s of [-1,1]){ const g=new THREE.Group(); g.position.set(s*1.02,2.5,.2); G.add(g);
    mesh(rbox(.24,.32,.05,.015,.04),blk,g).position.z=-.03;
    const gl=mesh(MIR.uv(new THREE.PlaneGeometry(.21,.29),s<0?.64:0,s<0?1:.36),new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false}),g,false); gl.position.z=-.003; MIR.mats.push(gl.material);
    g.lookAt(new V3(...P.eye).add(new V3(s*.6,0,1.8)));
    mesh(bar([[s*.62,2.55,.2],[s*.85,2.55,.22],[s*1.0,2.52,.21]],.025,.025,[0,1,0],6,8),blk,G); }
  return {wsP:(u,v)=>[(u*2-1)*.58,lerp(1.48,2.7,v),.16]};
}

/* ---------- bass boat helm (owner 2026-12-19): the download's own console, wheel, seats and deck, with live faces on its four
   dials, the map on its fish finder, two switches that work (running lights, horn) ---------- */
let HELM=null;                                   // the loaded file, kept for the next time you sit down
const BOATL={nav:false};
function boatCab(G,P,parts){
  const live=()=>CK.cab&&CK.cab.G===G;
  parts.wheel=new THREE.Group();
  const put=src=>{ if(!live()) return; const root=src.clone(true), mats=new Map();
    root.traverse(o=>{ if(!o.isMesh) return; o.geometry=o.geometry.clone();   /* dispose() frees them; the kept file stays whole */
      let m=mats.get(o.material); if(!m){ const t=o.material.map; let c=null; if(t){ c=t.clone(); c.encoding=THREE.LinearEncoding; c.anisotropy=8; c.needsUpdate=true; }
        mats.set(o.material,m=M({map:c,color:0xb4b4b4,roughness:.68,metalness:.04,out:true,env:.3})); } o.material=m; o.castShadow=true; o.receiveShadow=false; });
    const spin=root.getObjectByName('Spin');
    if(spin){ const q=new THREE.Quaternion().setFromUnitVectors(new V3(0,0,1),new V3(...spin.userData.axis).normalize());
      const col=new THREE.Group(); col.position.copy(spin.position); col.quaternion.copy(q); G.add(col); col.add(parts.wheel);
      const back=new THREE.Group(); back.quaternion.copy(q).invert(); parts.wheel.add(back); for(const k of spin.children.slice()) back.add(k); spin.parent.remove(spin); }
    G.add(root); dirty=true; };
  if(HELM) put(HELM); else gltfReady().then(()=>loadGLB(P.glb0,gl=>{ HELM=gl.scene; put(HELM); },e=>console.warn('boat helm could not load',e)),e=>console.warn(e));

  // the four dials: a face drawn here over each painted one, with a needle that moves
  const dial=(x,y,z,r,label,max,step,fmt)=>{ const T=canvasTex(256,256), c=T.x, A=v=>(-225+270*v/max)*DEG;
    c.fillStyle='#eceee9'; c.beginPath(); c.arc(128,128,127,0,7); c.fill(); c.strokeStyle='#15171a'; c.fillStyle='#15171a'; c.textAlign='center'; c.textBaseline='middle';
    for(let v=0;v<=max+1e-6;v+=step/2){ const a=A(v), big=Math.abs(v/step-Math.round(v/step))<1e-6; c.lineWidth=big?5:2.5; c.beginPath();
      c.moveTo(128+Math.cos(a)*118,128+Math.sin(a)*118); c.lineTo(128+Math.cos(a)*(big?98:106),128+Math.sin(a)*(big?98:106)); c.stroke();
      if(big){ c.font='600 26px system-ui,Arial'; c.fillText(fmt(v),128+Math.cos(a)*76,128+Math.sin(a)*76); } }
    c.font='700 24px system-ui,Arial'; c.fillText(label,128,182);
    const g=new THREE.Group(); g.position.set(x,y,z+.0025); G.add(g);
    const face=new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}); mesh(new THREE.CircleGeometry(r,40),face,g,false,false);
    const nm=new THREE.MeshBasicMaterial({color:0xd2261e,toneMapped:false}), n=new THREE.Group(); n.position.z=.0015; g.add(n);
    mesh(new THREE.PlaneGeometry(r*.9,r*.055).translate(r*.33,0,0),nm,n,false,false); mesh(new THREE.CircleGeometry(r*.11,20),new THREE.MeshBasicMaterial({color:0x16181b}),n,false,false).position.z=.0005;
    return {face,n,max,v:0}; };
  parts.dials={fuel:dial(.4013,.9874,.4335,.043,'FUEL',1,.5,v=>v<.1?'E':v>.9?'F':'½'), mph:dial(.9402,.9874,.4335,.043,'MPH',70,10,v=>String(v)),
    volt:dial(.3904,.8442,.4752,.031,'VOLTS',8,2,v=>String(8+v)), rpm:dial(.9486,.8442,.4752,.031,'RPM x1000',7,1,v=>String(v))};
  parts.screen=screenMesh(G,P.screen.c,P.screen.w,P.screen.h,0,512,null); parts.screen.kind='boat';
  parts.deck=new THREE.PointLight(0x9fbcff,0,2.4,2); parts.deck.position.set(.45,1.45,1.0); G.add(parts.deck);   /* courtesy light at night */

  // switches on the hood over the fish finder
  const key=(x,text,col,fn)=>{ const g=new THREE.Group(); g.position.set(x,1.1,.447); G.add(g);
    mesh(rbox(.052,.03,.01,.003,.005),M({color:0x17181b,roughness:.35}),g);
    const T=canvasTex(256,128), c=T.x; c.fillStyle=col; c.textAlign='center'; c.textBaseline='middle'; c.font='700 54px system-ui,Arial'; c.fillText(text,128,66);
    const m=new THREE.MeshBasicMaterial({map:T.t,transparent:true,toneMapped:false}); const f=mesh(new THREE.PlaneGeometry(.048,.024),m,g,false,false); f.position.z=.0062; f.userData.run=fn; CK.boatKeys.push(f); return m; };
  parts.navKey=key(.612,'LIGHTS','#ffd66b',()=>{ BOATL.nav=!BOATL.nav; toast(BOATL.nav?'Running lights on':'Running lights off',1200); dirty=true; });
  parts.hornKey=key(.678,'HORN','#8fd0ff',()=>{ boatHorn(); });
  // running lights: red to port and green to starboard at the bow, white on a pole at the stern
  parts.navLamps=[[-.14,.66,-2.82,0xff2a1a],[.14,.66,-2.82,0x22ff5a],[-.85,1.55,2.45,0xffffff]].map(([x,y,z,c])=>{
    const m=mesh(new THREE.SphereGeometry(.022,14,10),new THREE.MeshBasicMaterial({color:c,toneMapped:false}),G,false,false); m.position.set(x,y,z); m.visible=false; return m; });
  mesh(new THREE.CylinderGeometry(.008,.008,1.1,8),M({color:0xb9bec4,metalness:.8,roughness:.3,out:true}),G,false,false).position.set(-.85,1.0,2.45);
  return {};
}
function boatHorn(){ const A=window.SOUND&&SOUND.state; if(!A||!A.ctx||!SOUND.on) return; if(A.ctx.state==='suspended') A.ctx.resume();
  const x=A.ctx, t=x.currentTime, g=x.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.16,t+.03); g.gain.setValueAtTime(.16,t+.55); g.gain.linearRampToValueAtTime(0,t+.65); g.connect(A.ctx.destination);
  for(const f of [420,528]){ const o=x.createOscillator(); o.type='sawtooth'; o.frequency.value=f; const lp=x.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=1800; o.connect(lp); lp.connect(g); o.start(t); o.stop(t+.66); } }
function stepBoat(c,d,dt){ const p=c.parts, D=p.dials; if(!D) return;
  const v=Math.abs(S.v||0), gas=Math.max(0,S.gas||0), want={mph:d.mph, rpm:.75+Math.min(1,v/21)*4.3+gas*.8, volt:v>.3||gas>.05?6.1:4.6, fuel:Math.max(.12,.82-(S.dist||0)/4e5)};
  for(const k in D){ const g=D[k]; g.v+=(want[k]-g.v)*Math.min(1,dt*6); g.n.rotation.z=-(-225+270*clamp(g.v/g.max,0,1))*DEG*1; g.n.rotation.z=(225-270*clamp(g.v/g.max,0,1))*DEG; }
  const k=YD.AT?(YD.AT.k||0):0; for(const q in D) D[q].face.color.setScalar(1-.45*k);
  p.deck.intensity=k*(BOATL.nav?.75:.3);
  p.navKey.color.setScalar(BOATL.nav?1:.75); for(const m of p.navLamps) m.visible=BOATL.nav; }
// the fish finder: the map round the boat, speed and heading along the top
function drawBoat(sc,d){ const x=sc.T.x, W=sc.w, H=sc.h, top=Math.round(H*.2);
  drawMap(x,{x:0,y:top,w:W,h:H-top,cx:W*.5,cy:top+(H-top)*.68,s:(H*.6)/220},{land:'#cfe0b8',edge:'#b9b29a',road:'#f4efe0',route:'#d0217f',arrow:'#101418',arrowEdge:'#ffffff'});
  x.fillStyle='#0c1116'; x.fillRect(0,0,W,top); x.fillStyle='#fff'; x.textBaseline='middle'; x.textAlign='left'; x.font=`700 ${Math.round(top*.62)}px system-ui,Arial`; x.fillText(d.mph+' mph',W*.03,top*.54);
  x.textAlign='right'; x.fillText(d.compass,W*.97,top*.54);
  sc.T.t.needsUpdate=true; }

/* ---------- snowmobile (owner 2026-11-29: "a realistic cockpit view"): no cab — the red hood sweeping down to the nose with
   its vents and white flashes, a short smoked windshield, the gauge pod at its foot, the handlebar on its riser (it turns
   with the skis) with hand guards, switch housings, brake lever and thumb throttle, your gloved hands on the grips, your
   knees either side of the tank and your boots on the running boards; both skis out front on their spindles and shocks,
   steering, and the front bumper loop. The sled leans into turns around you (update). ---------- */
function sledCab(G,P,parts){
  const T=textures(), paint=M({color:CARSPEC.paint||0x6fc10f,roughness:.28,metalness:.1,clearcoat:.9,clearcoatRoughness:.08,out:true,env:.55}),
    blk=M({color:0x141516,roughness:.55,normalMap:rep(T.grain,6,6)}), gloss=M({color:0x0b0b0c,roughness:.22,out:true,env:.5}),
    white=M({color:0xeceeee,roughness:.35,out:true,env:.4}), alu=M({color:0xb9bec4,metalness:.85,roughness:.32,out:true}),
    rubber=M({color:0x121212,roughness:.9}), skiM=M({color:0x1b1c1e,roughness:.45,out:true,env:.4}), yel=M({color:0xe8851a,roughness:.4,metalness:.45,out:true}),
    suit=M({color:0x22272e,roughness:.88,normalMap:rep(T.fabric,6,6)}), glove=M({color:0x17181a,roughness:.7,normalMap:rep(T.leather,6,6),normalScale:new THREE.Vector2(.5,.5)}),
    seat=M({color:P.col.seat,roughness:.7,normalMap:rep(T.leather,4,6),normalScale:new THREE.Vector2(.35,.35)});
  // hood: an elliptical section from the windshield's foot to the nose, narrowing and dropping forward
  const hoodP=(u,v)=>{ const th=(u*2-1)*1.7, z=lerp(-.47,-1.15,v), hw=lerp(.37,.2,Math.pow(v,1.2)), top=lerp(.95,.8,Math.pow(v,1.6))+.03*Math.sin(Math.PI*v), base=.42;
    return [Math.sin(th)*hw,base+(top-base)*Math.cos(th),z]; };
  mesh(grid(28,18,hoodP),paint,G);
  for(let i=0;i<4;i++){ const v0=.18+i*.075; mesh(grid(6,1,(a,b)=>{ const q=hoodP(lerp(.37,.63,a),lerp(v0,v0+.028,b)); return [q[0],q[1]+.004,q[2]]; }),gloss,G,false); }   /* vents */
  mesh(grid(3,14,(a,b)=>{ const q=hoodP(lerp(.455,.545,a),lerp(.06,.95,b)); return [q[0],q[1]+.003,q[2]]; }),gloss,G,false);   /* the black stripe down the middle of the hood */
  for(const [u0,u1] of [[.2,.25],[.75,.8]]) mesh(grid(2,12,(a,b)=>{ const q=hoodP(lerp(u0,u1,a)+(b-.5)*.05*(u0<.5?1:-1),lerp(.1,.7,b)); return [q[0]*1.01,q[1]+.002,q[2]]; }),M({color:0x3a3d42,roughness:.4,out:true}),G,false);   /* the grey slashes */
  for(const s of [-1,1]) mesh(rbox(.05,.34,.62,.015,.03),paint,G).position.set(s*.37,.56,-.18);   /* side panels under the hood's edge, down to the running boards */
  mesh(bar([[-.24,.40,-1.08],[-.12,.43,-1.2],[.12,.43,-1.2],[.24,.40,-1.08]],.028,.028,[0,1,0],16,8),alu,G);
  { const nose=mesh(grid(10,4,(u,v)=>{ const q=hoodP(u,1); return [q[0],lerp(q[1],.42,v),q[2]-.02*Math.sin(Math.PI*v)]; }),paint,G); }   /* the nose closing the hood's front */
  for(const s of [-1,1]){ const L=mesh(rbox(.11,.035,.02,.008,.01),M({color:0xe8eef5,emissive:0xfff8ea,emissiveIntensity:.4,roughness:.2}),G,false); L.position.set(s*.12,.74,-1.17); }   /* LED headlights (seen when you look down at the nose) */   /* front bumper loop */
  // the console behind the windshield and the gauge pod on it
  mesh(grid(6,4,(u,v)=>[(u*2-1)*lerp(.35,.17,v),lerp(.945,.92,v),lerp(-.48,-.3,v)]),blk,G);
  mesh(bar([[0,.93,-.4],[0,.99,-.42],[0,1.03,-.43]],.1,.05,[0,0,1],6,8),blk,G);   /* the pod's stalk */
  { const h=mesh(rbox(.27,.15,.07,.02,.03),gloss,G); h.position.set(...P.gauge.c); h.lookAt(new V3(...P.eye)); h.translateZ(-.044); }
  parts.sledG=screenMesh(G,P.gauge.c,P.gauge.w,P.gauge.h,0,512,P.eye);
  // windshield (owner 2026-12-03, photo of a trail sled's cockpit): tall and smoked, bowed forward in the middle, framed in black —
  // a thick band along its top and a thin one down each side and along the foot
  const wsP=(u,v)=>{ const s=u*2-1; return [s*lerp(.41,.35,v),lerp(.95,1.4,v),lerp(-.48,-.3,v)-.07*(1-s*s)]; };
  { const sheet=(c,o,f)=>{ const m=mesh(grid(16,6,f||wsP),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide}),G,false,false); m.renderOrder=5; return m; };
    sheet(0x2a3440,.2); sheet(0x0a0e12,.1);
    const g2=mesh(grid(16,6,(u,v)=>{ const q=wsP(u,v); return [q[0],q[1],q[2]+.002]; }),M({color:0,metalness:1,roughness:.04,transparent:true,opacity:.05,depthWrite:false,out:true}),G,false,false); g2.renderOrder=6;
    const frame=(u0,u1,v0,v1,o)=>sheet(0x07090b,o,(u,v)=>{ const q=wsP(lerp(u0,u1,u),lerp(v0,v1,v)); return [q[0],q[1],q[2]+.001]; });
    frame(0,1,.88,1,.92); frame(0,.03,0,1,.9); frame(.97,1,0,1,.9); frame(0,1,0,.045,.8);     // top band, sides, foot
    const top=[]; for(let i=0;i<=8;i++) top.push(wsP(i/8,1)); mesh(bar(top,.012,.012,[0,0,1],24,6),gloss,G,false);
    for(const sd of [0,1]){ const e=[]; for(let i=0;i<=5;i++) e.push(wsP(sd,i/5)); mesh(bar(e,.01,.01,[0,0,1],12,6),gloss,G,false); } }
  // riser and handlebar (turns with the skis), hand guards, switch housings, levers, gloved hands
  mesh(bar([[0,.86,-.3],[0,.96,-.26],[0,1.06,-.2]],.05,.05,[0,0,1],8,10),blk,G);   /* riser */
  const bars=new THREE.Group(); bars.position.set(0,1.06,-.2); G.add(bars); parts.bars=bars;
  mesh(bar([[-.42,.05,.035],[-.22,.03,0],[0,.024,-.01],[.22,.03,0],[.42,.05,.035]],.026,.026,[0,1,0],24,10),gloss,bars);
  mesh(rbox(.09,.04,.05,.012,.015),blk,bars).position.set(0,.03,-.01);   /* bar clamp */
  mesh(rbox(.1,.034,.04,.012,.015),paint,bars).position.set(0,.04,.012);   /* the green bar pad */
  { const pts=[], A=[.3,.06,-.02], B=[.15,-.06,-.1], n=70; for(let i=0;i<=n;i++){ const t=i/n, th=t*7*Math.PI*2;
      pts.push([lerp(A[0],B[0],t)+Math.cos(th)*.014,lerp(A[1],B[1],t)+Math.sin(th)*.014,lerp(A[2],B[2],t)]); }
    mesh(bar(pts,.007,.007,[0,1,0],n*2,6),M({color:0xc81818,roughness:.5}),bars,false); }   /* the red kill-switch lanyard, coiled */
  for(const s of [-1,1]){
    const gp=mesh(new THREE.CylinderGeometry(.019,.019,.13,14),rubber,bars); gp.rotation.z=Math.PI/2; gp.position.set(s*.355,.046,.025);
    const sw=mesh(rbox(.05,.045,.05,.01,.015),blk,bars); sw.position.set(s*.265,.045,.015);
    if(s>0){ const kill=mesh(new THREE.CylinderGeometry(.009,.009,.012,12),M({color:0xc81e1e,roughness:.4}),bars); kill.position.set(.265,.073,.01); }
    // hand guard: a curved shell from the bar out round the end of the grip
    mesh(grid(10,3,(u,v)=>{ const a=lerp(-.2,2.0,u), r=.1; return [s*(.33+Math.sin(a)*r*.55),.035+lerp(-.02,.085,v),-.03-Math.cos(a)*r+r*.2]; }),blk,bars);
    // glove wrapped round the grip: palm, fingers, the sleeve back toward your shoulder
    const gl=new THREE.Group(); gl.position.set(s*.36,.048,.025); bars.add(gl);
    mesh(rbox(.105,.075,.085,.025,.03),glove,gl).position.set(0,.012,.012);
    for(let i=0;i<4;i++){ const f=mesh(new THREE.CylinderGeometry(.012,.012,.03,8),glove,gl); f.position.set(s*(-.035+i*.023),-.006,-.032); f.rotation.x=.4; }
    mesh(bar([[0,.025,.05],[s*-.01,.06,.14],[s*-.04,.11,.32]],.085,.075,[0,1,0],10,10),suit,gl);
  }
  const thr=mesh(rbox(.018,.05,.03,.006,.01),blk,bars); thr.position.set(.255,.02,-.045); parts.throttle=thr;   /* thumb throttle under the right grip */
  mesh(bar([[-.28,.06,-.04],[-.36,.065,-.065],[-.42,.06,-.06]],.012,.008,[0,1,0],8,6),alu,bars);   /* brake lever */
  // what's below you: the tank between your knees, the front of the seat, running boards, legs and boots
  mesh(rbox(.34,.2,.32,.05,.08),paint,G).position.set(0,.76,-.04);
  mesh(new THREE.CylinderGeometry(.034,.034,.025,16),blk,G).position.set(0,.87,-.02);
  mesh(rbox(.42,.16,.7,.05,.08),seat,G).position.set(0,.74,.52);
  for(const s of [-1,1]){
    mesh(rbox(.16,.025,1.0,.008,.01),alu,G).position.set(s*.34,.335,.4);
    for(let i=0;i<5;i++) mesh(new THREE.BoxGeometry(.12,.012,.022),blk,G,false).position.set(s*.34,.352,.02+i*.18);
    mesh(bar([[s*.14,.86,.44],[s*.2,.84,.2],[s*.25,.8,.0]],.16,.14,[0,1,0],10,12),suit,G);       /* thigh */
    mesh(new THREE.SphereGeometry(.075,16,12),suit,G).position.set(s*.25,.8,-.01);                /* knee */
    mesh(bar([[s*.25,.79,.0],[s*.29,.6,.04],[s*.31,.45,.1]],.12,.12,[0,0,1],10,12),suit,G);       /* shin */
    const bt=mesh(rbox(.12,.12,.3,.03,.05),rubber,G); bt.position.set(s*.32,.41,.06); }
  // skis on their spindles (steer with the bars), shocks and A-arms
  parts.skis=[];
  const skiC=new THREE.CatmullRomCurve3([[.5,.04],[-.72,.04],[-.86,.06],[-.96,.13],[-1.0,.22],[-.98,.26]].map(p=>new V3(0,p[1],p[0])),false,'centripetal');
  for(const s of [-1,1]){ const pv=new THREE.Group(); pv.position.set(s*.53,0,-.62); G.add(pv); parts.skis.push(pv);
    mesh(grid(2,32,(u,v)=>{ const q=skiC.getPoint(v); return [(u-.5)*.14,q.y,q.z]; }),skiM,pv);
    mesh(grid(2,32,(u,v)=>{ const q=skiC.getPoint(v); return [(u-.5)*.14,q.y-.03,q.z+.01]; }),skiM,pv,false);
    mesh(rbox(.04,.05,1.15,.01,.015),skiM,pv).position.set(0,.045,-.12);   /* keel */
    mesh(bar([[0,.06,0],[0,.18,0],[0,.3,.02]],.05,.05,[0,0,1],6,8),blk,pv);   /* spindle */
    mesh(bar([[s*.5,.28,-.62],[s*.38,.45,-.59],[s*.27,.62,-.55]],.035,.035,[0,0,1],8,10),blk,G);   /* shock */
    { const pts=[], A=[s*.5,.3,-.62], B=[s*.41,.6,-.57], n=60; for(let i=0;i<=n;i++){ const t=i/n, th=t*6*Math.PI*2; pts.push([lerp(A[0],B[0],t)+Math.cos(th)*.04,lerp(A[1],B[1],t),lerp(A[2],B[2],t)+Math.sin(th)*.04]); }
      mesh(bar(pts,.016,.016,[0,1,0],n*2,6),yel,G); }   /* the orange coil spring */
    mesh(bar([[0,.25,-.9],[0,.41,-.98],[0,.53,-.87],[0,.49,-.7],[0,.32,-.62]],.025,.025,[1,0,0],18,8),paint,pv);   /* the green ski loop */
    for(const z of [-.72,-.5]) mesh(bar([[s*.52,.22,-.62],[s*.36,.3,lerp(-.62,z,.5)],[s*.22,.36,z]],.022,.022,[0,1,0],6,6),blk,G); }   /* A-arms */
  return {wsP};
}
// the gauge pod: a small dark LCD — speed, a rev bar across the top, fuel, engine temp, clock, trip, F / R
function drawSledG(cl,d){ const x=cl.T.x, W=cl.w, H=cl.h;
  x.fillStyle='#03070b'; x.fillRect(0,0,W,H);
  const n=30; for(let i=0;i<n;i++){ const r=(i+1)/n*d.tach, on=d.rpm/1000>=r-.15, red=r>d.red-.2; x.fillStyle=on?(red?'#ff3b3b':'#7fd2ff'):'#0f1c26';
    const bx=W*.05+i*(W*.9/n), bh=H*(.06+.12*i/n); x.fillRect(bx,H*.22-bh,W*.9/n-3,bh); }
  x.textAlign='right'; x.textBaseline='alphabetic'; x.fillStyle='#e8f6ff'; x.font=`600 ${Math.round(H*.52)}px "Helvetica Neue",system-ui,Arial`; x.fillText(String(d.mph),W*.6,H*.8);
  x.textAlign='left'; x.fillStyle='#7fa9c4'; x.font=`500 ${Math.round(H*.12)}px system-ui,Arial`; x.fillText('MPH',W*.62,H*.8);
  x.fillStyle='#ffffff'; x.font=`700 ${Math.round(H*.2)}px system-ui,Arial`; x.fillText(d.gearL==='R'?'R':'F',W*.62,H*.5);
  x.fillStyle='#9fc4dc'; x.font=`500 ${Math.round(H*.11)}px system-ui,Arial`;
  x.fillText((d.rpm/1000).toFixed(1)+'k',W*.05,H*.38); x.fillText(d.time,W*.05,H*.94); x.textAlign='right'; x.fillText(d.temp,W*.95,H*.38); x.fillText(d.trip+' mi',W*.95,H*.94);
  for(let i=0;i<6;i++){ x.fillStyle=i<5?'#7fd2ff':'#0f1c26'; x.fillRect(W*.06+i*W*.035,H*.5,W*.028,H*.14); }   /* fuel */
  sigArrows(x,d,W*.82,H*.6,W*.06,H*.16);
  cl.T.t.needsUpdate=true; }

/* ---------- steering wheels ---------- */
// the overhead console: a black rounded-square pod on the headliner just behind the mirror. The half toward the windshield is
// the sunglasses-bin lid (a soft line across it); the half toward you has a strip with the two clear map-light lenses, the
// light / sunroof / VENT keys between them, then the PASSENGER AIRBAG OFF / ON lamp with a speaker grille each side.
// Explorer sunroof (owner 2026-11-21: "add a sunroof, and those buttons in the middle work to open the vent and close the
// cover"): an opening in the headliner over the front seats with a dark well, the tinted glass panel up at roof level
// (VENT tilts its back edge up ~4 cm, hinged at the front) and the fabric cover under it that slides back into the roof.
function sunroof(G,P,R,rf,trimM,parts){
  const S=P.sunroof, y0=R.y-.005, yg=R.y+.045, len=S.z1-S.z0, cz=(S.z0+S.z1)/2;
  const well=M({color:0x0c0c0d,roughness:.85});
  for(const s of [-1,1]){ mesh(grid(1,1,(u,v)=>[s*S.hw,lerp(y0-.01,yg,u),lerp(S.z0,S.z1,v)]),well,G,false);
    mesh(grid(1,1,(u,v)=>[lerp(-S.hw,S.hw,v),lerp(y0-.01,yg,u),s<0?S.z0:S.z1]),well,G,false); }
  // trim ring round the opening
  const ring=new THREE.Shape(); ring.moveTo(-S.hw-.03,S.z0-.03); ring.lineTo(S.hw+.03,S.z0-.03); ring.lineTo(S.hw+.03,S.z1+.03); ring.lineTo(-S.hw-.03,S.z1+.03); ring.closePath();
  const hole=new THREE.Path(); hole.moveTo(-S.hw,S.z0); hole.lineTo(-S.hw,S.z1); hole.lineTo(S.hw,S.z1); hole.lineTo(S.hw,S.z0); hole.closePath(); ring.holes.push(hole);
  const rg=mesh(new THREE.ShapeGeometry(ring),M({color:0x2a2a2d,roughness:.7,normalMap:rep(textures().fabric,8,8),normalScale:new THREE.Vector2(.4,.4)}),G,false);
  rg.rotation.x=Math.PI/2; rg.position.y=y0-.012;
  // glass: hinged at its front edge
  const hinge=new THREE.Group(); hinge.position.set(0,yg,S.z0-.02); G.add(hinge);
  const T=canvasTex(256,256), x=T.x; x.fillStyle='rgba(10,18,28,.55)'; x.fillRect(0,0,256,256); x.fillStyle='rgba(6,6,7,.97)'; x.fillRect(0,0,256,14); x.fillRect(0,242,256,14); x.fillRect(0,0,14,256); x.fillRect(242,0,14,256);
  const gl=mesh(new THREE.PlaneGeometry(S.hw*2+.06,len+.06),new THREE.MeshBasicMaterial({map:T.t,transparent:true,depthWrite:false,side:THREE.DoubleSide}),hinge,false,false);
  gl.rotation.x=Math.PI/2; gl.position.z=(len+.06)/2; gl.renderOrder=5;
  // the cover: fabric panel just above the headliner, slides back into the roof
  const cov=new THREE.Group(); G.add(cov);
  const cm=mesh(new THREE.BoxGeometry(S.hw*2+.02,.006,len+.02),M({color:P.col.head,roughness:.95,normalMap:rep(textures().fabric,10,10),normalScale:new THREE.Vector2(.6,.6)}),cov);
  cm.position.set(0,y0+.008,cz); const pull=mesh(rbox(.10,.012,.02,.004,.006),M({color:0x2a2b2e,roughness:.5}),cov); pull.position.set(0,y0+.002,S.z0+.03);   // the handle at its front edge
  parts.sunroof={hinge,cov,len,vent:0,cover:0,slide:0,z0:hinge.position.z};
}
function overheadEx(G,P,ws){
  // built into the roof (owner 2026-11-21: "make the overhead console built in the roof"): the pod is set up into the
  // headliner so its face sits ~1 cm below it, inside a soft trim ring, level with the roof (no longer hanging down)
  const W=.25, D=.25, zf=ws.zT+.075, cz=zf+D/2, th=.03;
  const g=new THREE.Group(); g.position.set(0,P.roof.y-.009,cz); G.add(g);
  g.rotation.x=-(P.consoleTilt||0);   /* a sloping headliner (the XLT's own cabin): the console lies along it */
  const tint=P.consoleRoof?new THREE.Color(P.col.head):null,   /* consoleRoof: the console in the roof lining's own colour (owner 2026-11-22, the Expedition) */
    white=!!P.consoleWhite||!!tint,   /* the Expedition's is black again (owner 2026-11-22); set consoleWhite on a car for the white one */ blk=M({color:tint?tint:white?0xf6f6f3:0x151517,emissive:tint?0:white?0x2a2a28:0,roughness:.62,normalMap:rep(textures().grain,3,3),normalScale:new THREE.Vector2(.35,.35)});
  const pod=mesh(rbox(W,D,th,.03,.06),blk,g); pod.rotation.x=-Math.PI/2; pod.position.y=th/2;
  const ring=mesh(rbox(W+.026,D+.026,.006,.04,.008),M({color:new THREE.Color(P.col.head).multiplyScalar(tint?1:.75),roughness:.9,normalMap:rep(textures().fabric,6,6),normalScale:new THREE.Vector2(.4,.4)}),g);
  ring.rotation.x=-Math.PI/2; ring.position.y=.006;                                        // the headliner's edge rolled in round it
  // the face, drawn: 1024 px across the 25 cm pod (y down the picture = toward the driver)
  const T=canvasTex(1024,1024), x=T.x, R=(X,Y,w,h,r)=>{ x.beginPath(); x.moveTo(X+r,Y); x.arcTo(X+w,Y,X+w,Y+h,r); x.arcTo(X+w,Y+h,X,Y+h,r); x.arcTo(X,Y+h,X,Y,r); x.arcTo(X,Y,X+w,Y,r); x.closePath(); };
  x.fillStyle='#17181a'; x.fillRect(0,0,1024,1024);
  x.strokeStyle='#060606'; x.lineWidth=7; R(70,70,884,420,28); x.stroke();                       // lid seam
  x.fillStyle='#1c1d20'; R(74,74,876,412,26); x.fill(); x.strokeStyle='#0b0b0c'; x.lineWidth=5; x.beginPath(); x.moveTo(330,150); x.lineTo(700,150); x.stroke();   // the soft line on the lid
  x.strokeStyle='#0a0a0b'; x.lineWidth=4; x.beginPath(); x.moveTo(70,490); x.lineTo(954,490); x.stroke();
  x.fillStyle='#0e0e10'; R(120,580,784,220,22); x.fill(); x.strokeStyle='#26272a'; x.lineWidth=4; R(120,580,784,220,22); x.stroke();   // the key strip
  for(const X of [150,742]){ x.fillStyle='#050505'; R(X,615,132,150,10); x.fill(); const gr=x.createLinearGradient(X+30,0,X+102,0); gr.addColorStop(0,'#8d9196'); gr.addColorStop(.5,'#f2f4f6'); gr.addColorStop(1,'#8d9196');
    x.fillStyle=gr; R(X+34,650,64,80,10); x.fill(); x.strokeStyle='#5b5f64'; x.lineWidth=5; R(X+22,636,88,108,8); x.stroke(); }          // clear map-light lenses
  const key=(X,Y,w,h,t)=>{ x.fillStyle='#1b1c1f'; R(X,Y,w,h,8); x.fill(); x.strokeStyle='#050505'; x.lineWidth=3; R(X,Y,w,h,8); x.stroke(); if(t){ x.fillStyle='#c7cbd0'; x.font='600 '+(t.length>2?22:30)+'px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; t.split('\n').forEach((l,i,a)=>x.fillText(l,X+w/2,Y+h/2+(i-(a.length-1)/2)*24)); } };
  key(330,612,68,64,'☼'); key(330,676,68,56,''); key(330,732,68,64,'☼');
  key(420,612,88,84,'△'); key(420,700,88,96,'VENT\n▽'); key(516,612,88,84,''); key(516,700,88,96,'');
  { const cov=(cx,cy,dir)=>{ x.strokeStyle='#c7cbd0'; x.fillStyle='#c7cbd0'; x.lineWidth=3; x.strokeRect(cx-20,cy-14,40,28); x.fillRect(cx-20,cy-14,40,7);   // the cover in its frame
      x.beginPath(); const ty=cy+dir*30; x.moveTo(cx,ty); x.lineTo(cx-9,ty-dir*11); x.lineTo(cx+9,ty-dir*11); x.closePath(); x.fill(); };
    cov(560,662,-1); cov(560,742,1); }   // top key: cover slides back (open); bottom: forward (closed)
  key(626,612,68,64,'☼'); key(626,676,68,56,''); key(626,732,68,64,'☼');
  // airbag lamp strip and the two speaker grilles
  x.fillStyle='#121315'; x.beginPath(); x.moveTo(250,830); x.lineTo(774,830); x.lineTo(740,880); x.lineTo(284,880); x.closePath(); x.fill();
  x.fillStyle='#3d4045'; x.font='500 22px system-ui,Arial'; x.textAlign='left'; x.textBaseline='middle'; x.fillText('PASSENGER AIRBAG',300,856); x.fillText('OFF',520,856); x.fillText('ON',640,856);
  x.strokeStyle='#3d4045'; x.lineWidth=2; x.strokeRect(632,842,38,28);
  x.fillStyle='#050506'; for(const [a,b] of [[70,240],[784,954]]) for(let k=0;k<9;k++) for(let j=0;j<4;j++){ x.save(); x.translate(a+12+k*18,836+j*11); x.rotate(-.55); x.fillRect(0,0,12,3); x.restore(); }
  x.fillStyle='#09090a'; R(470,960,84,24,6); x.fill();                                           // the little sensor slot at the front edge
  if(white){ // the Expedition's console in white (owner 2026-11-22): flip the face light-for-dark (dark icons on white keys), then put the clear lenses back
    const im=x.getImageData(0,0,1024,1024), d=im.data; for(let i=0;i<d.length;i+=4){ const l=255-(d[i]+d[i+1]+d[i+2])/3; d[i]=d[i+1]=d[i+2]=Math.round(Math.min(255,l*1.0+6)); } x.putImageData(im,0,0);
    for(const X of [150,742]){ x.fillStyle='#b9bbbd'; R(X,615,132,150,10); x.fill(); const gr=x.createLinearGradient(X+30,0,X+102,0); gr.addColorStop(0,'#8d9196'); gr.addColorStop(.5,'#f2f4f6'); gr.addColorStop(1,'#8d9196');
      x.fillStyle=gr; R(X+34,650,64,80,10); x.fill(); x.strokeStyle='#9a9ea3'; x.lineWidth=5; R(X+22,636,88,108,8); x.stroke(); } }
  T.t.anisotropy=8; T.t.needsUpdate=true;
  const face=mesh(new THREE.PlaneGeometry(W-.004,D-.004),M({map:T.t,color:tint||0xffffff,roughness:tint?.85:.6,emissive:white&&!tint?0xffffff:0,emissiveMap:white&&!tint?T.t:null,emissiveIntensity:white&&!tint?.22:0,normalMap:rep(textures().grain,3,3),normalScale:new THREE.Vector2(.25,.25)}),g,false,false);
  face.rotation.x=Math.PI/2; face.position.y=-.0006;                                             // faces down into the cabin
  // a little relief: the lid stands proud, the key strip and lenses sit in
  const lid=mesh(rbox(W*.86,D*.40,.004,.008,.012),M({color:0x1c1d20,roughness:.6,transparent:true,opacity:0}),g,false,false); lid.visible=false;
  // the four sunroof keys: invisible targets you can tap (canvas px -> pod: x right, z toward the driver)
  const Wf=W-.004, kp=(px,py)=>[(px/1024-.5)*Wf,(.5-py/1024)*Wf], hm=new THREE.MeshBasicMaterial({visible:false}); CK.roofKeys=[]; CK.roofSpots=[];
  // the light keys (owner 2026-11-22): top ☼ left / right = driver's / passenger's map light (or tap the lens itself),
  // bottom ☼ = the dome light
  for(const [k,px,py,w,h] of [['close',464,654,88,84],['vent',464,748,88,96],['open',560,654,88,84],['shut',560,748,88,96],
      ['mapL',364,644,68,64],['mapR',660,644,68,64],['dome',364,764,68,64],['dome',660,764,68,64],['mapL',216,690,132,150],['mapR',808,690,132,150]]){ const q=kp(px,py);
    const f=mesh(new THREE.PlaneGeometry(w/1024*Wf,h/1024*Wf),new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}),g,false,false);
    f.rotation.x=Math.PI/2; f.position.set(q[0],-.0012,q[1]); CK.roofSpots.push({k,x:q[0],z:q[1],flash:f}); }
  { const a=kp(110,570), b=kp(914,840), t=mesh(new THREE.BoxGeometry(b[0]-a[0],.014,a[1]-b[1]),hm,g,false,false); t.position.set((a[0]+b[0])/2,-.006,(a[1]+b[1])/2); CK.roofKeys.push(t); }   // generous: a fat finger still gets the nearest key
  // the lamps: a warm spot out of each map-light lens aimed at that seat's lap, and the dome light — a soft point light
  // just under the console that fills the cabin. Built dark; lampStep fades them (they show most after dark)
  const glowM=()=>new THREE.MeshBasicMaterial({color:0xfff1d6,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const L={spots:{},glows:{mapL:[],mapR:[]},dome:null,cur:{mapL:0,mapR:0,dome:0}};
  for(const [k,px,sx] of [['mapL',216,P.eye[0]],['mapR',808,-P.eye[0]]]){ const q=kp(px,690);
    for(const [sz,op] of [[1,1],[1.9,.35]]){ const m=glowM(); m.userData.op=op; const l=mesh(new THREE.PlaneGeometry(64/1024*Wf*sz,80/1024*Wf*sz,1,1),m,g,false,false); l.rotation.x=Math.PI/2; l.position.set(q[0],-.0016-sz*.0002,q[1]); l.renderOrder=9; L.glows[k].push(m); }
    const sp=new THREE.SpotLight(0xffe6c2,0,2.2,.6,.7,2); sp.castShadow=false; sp.position.set(q[0],-.006,q[1]); g.add(sp);
    sp.target.position.set(sx,P.belt-.38,P.eye[2]-.05); G.add(sp.target); L.spots[k]=sp; }
  { const d=new THREE.PointLight(0xffe6c4,0,2.7,2); d.castShadow=false; d.position.set(0,-.06,.02); g.add(d); L.dome=d; }
  CK.cabLamps=L;
}
/* Model Y overhead console (owner 2026-12-15, two photos of his own car, lamps off and on): a long grey pill let into the headliner just
   behind the mirror: a round map lamp at each end (tap one to switch it on, tap again to switch it off), a diamond-mesh speaker grille
   each side of a square hazard button with a red triangle (tap = hazards). The face is drawn on a canvas, 1536 px across the 31 cm
   plate, picture top = toward the rear, picture left = the driver's side. The lamps are the shared cabin lights (CABL mapL / mapR). */
function overheadEV(G,P,ws){
  const W=.31, D=.088, th=.010, CW=1536, CH=420, cz=ws.zT+.15, y0=P.roof.y-.045, yF=-.0063;
  const g=new THREE.Group(); g.position.set(0,y0,cz); G.add(g);
  const plateM=M({color:0xc9c7c0,roughness:.8,normalMap:rep(textures().grain,2,1),normalScale:new THREE.Vector2(.3,.3)});
  const body=mesh(rbox(W,D,th,.004,.03),plateM,g,false,true); body.rotation.x=Math.PI/2; body.position.y=-.001;
  const T=canvasTex(CW,CH), x=T.x;
  const RR=(X,Y,w,h,rl,rr)=>{ x.beginPath(); x.moveTo(X+rl,Y); x.lineTo(X+w-rr,Y); x.arcTo(X+w,Y,X+w,Y+rr,rr); x.lineTo(X+w,Y+h-rr); x.arcTo(X+w,Y+h,X+w-rr,Y+h,rr); x.lineTo(X+rl,Y+h); x.arcTo(X,Y+h,X,Y+h-rl,rl); x.lineTo(X,Y+rl); x.arcTo(X,Y,X+rl,Y,rl); x.closePath(); };
  x.clearRect(0,0,CW,CH);
  { const gr=x.createLinearGradient(0,0,0,CH); gr.addColorStop(0,'#d3d1ca'); gr.addColorStop(1,'#c4c2bb'); x.fillStyle=gr; RR(4,4,CW-8,CH-8,150,150); x.fill(); x.strokeStyle='#a9a7a0'; x.lineWidth=4; x.stroke(); }
  const panel=(X,Y,w,h,rl,rr)=>{ x.save(); RR(X,Y,w,h,rl,rr); x.fillStyle='#bab8b1'; x.fill(); x.clip();
    x.strokeStyle='#8e8c86'; x.lineWidth=2.6; for(let k=-h*1.4;k<w;k+=22){ x.beginPath(); x.moveTo(X+k,Y); x.lineTo(X+k+h*1.4,Y+h); x.stroke(); x.beginPath(); x.moveTo(X+k,Y+h); x.lineTo(X+k+h*1.4,Y); x.stroke(); }
    x.restore(); x.strokeStyle='#9d9b95'; x.lineWidth=4; RR(X,Y,w,h,rl,rr); x.stroke(); };
  panel(296,70,350,280,125,12); panel(890,70,350,280,12,125);
  x.fillStyle='#262628'; for(const [X,Y] of [[392,116],[418,132],[366,134],[468,168],[494,184],[442,186],[388,262],[414,278],[362,280],[470,284],[496,300],[444,302]]){ x.beginPath(); x.moveTo(X,Y-9); x.lineTo(X+9,Y); x.lineTo(X,Y+9); x.lineTo(X-9,Y); x.closePath(); x.fill(); }   /* microphone holes in the driver's grille */
  x.fillStyle='#c4c2bb'; RR(625,58,286,304,12,12); x.fill(); x.strokeStyle='#7b7973'; x.lineWidth=5; x.stroke();
  { const cx0=768, cy0=214, tri=(s,w,c,gl)=>{ x.strokeStyle=c; x.lineWidth=w; x.shadowColor='#ff2030'; x.shadowBlur=gl; x.beginPath(); x.moveTo(cx0,cy0-38*s); x.lineTo(cx0+44*s,cy0+34*s); x.lineTo(cx0-44*s,cy0+34*s); x.closePath(); x.stroke(); };
    tri(1,6,'#ff2a3a',14); tri(.6,3.2,'#ff5a66',8); x.shadowBlur=0; }
  T.t.anisotropy=8; T.t.needsUpdate=true;
  const face=mesh(new THREE.PlaneGeometry(W,D),M({map:T.t,color:0xffffff,roughness:.8,transparent:false,alphaTest:.5,normalMap:rep(textures().grain,3,1),normalScale:new THREE.Vector2(.25,.25)}),g,false,false);
  face.rotation.x=Math.PI/2; face.position.y=yF;
  const px=u=>(u/CW-.5)*W;
  /* lamps: dark housing, bezel ring, ribbed lens; lit by additive glow discs and a warm spot on the seat below */
  const LT=canvasTex(128,128), lx=LT.x; lx.fillStyle='#3d3e42'; lx.fillRect(0,0,128,128);
  for(let i=0;i<128;i+=8){ lx.fillStyle=(i/8)%2?'#8c8e94':'#64666c'; lx.fillRect(i,0,5,128); }
  { const rg=lx.createRadialGradient(64,64,28,64,64,66); rg.addColorStop(0,'rgba(0,0,0,0)'); rg.addColorStop(1,'rgba(0,0,0,.6)'); lx.fillStyle=rg; lx.fillRect(0,0,128,128); }
  const lensM=new THREE.MeshBasicMaterial({map:LT.t,color:0xffffff,toneMapped:false});
  const ringM=M({color:0x6b6c71,roughness:.4,metalness:.5,env:.4}), houseM=new THREE.MeshBasicMaterial({color:0x1b1b1d});
  const gtex=(a,b)=>{ const t=canvasTex(128,128), c=t.x, r=c.createRadialGradient(64,64,0,64,64,64); r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(a,'rgba(255,255,255,.9)'); r.addColorStop(b,'rgba(255,255,255,0)'); c.fillStyle=r; c.fillRect(0,0,128,128); return t.t; };
  const discT=gtex(.78,1), haloT=gtex(.05,1);
  const glowM=(t)=>new THREE.MeshBasicMaterial({map:t,color:0xfff0d4,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  CK.roofKeys=[]; CK.roofSpots=[]; const hm=new THREE.MeshBasicMaterial({visible:false});
  const L={spots:{},glows:{mapL:[],mapR:[]},dome:null,cur:{mapL:0,mapR:0,dome:0},fill:.5};
  for(const [k,u,sx] of [['mapL',156,P.eye[0]],['mapR',1380,-P.eye[0]]]){ const X=px(u);
    const ho=mesh(new THREE.CircleGeometry(.0185,32),houseM,g,false,false); ho.rotation.x=Math.PI/2; ho.position.set(X,-.0066,0);
    const rn=mesh(new THREE.TorusGeometry(.0172,.002,8,40),ringM,g,false,false); rn.rotation.x=Math.PI/2; rn.position.set(X,-.0072,0);
    const ln=mesh(new THREE.CircleGeometry(.0152,32),lensM,g,false,false); ln.rotation.x=Math.PI/2; ln.position.set(X,-.0070,0);
    for(const [t,sz,op,yy] of [[discT,.031,1,-.0078],[haloT,.11,.42,-.0082]]){ const m=glowM(t); m.userData.op=op; const q=mesh(new THREE.PlaneGeometry(sz,sz),m,g,false,false); q.rotation.x=Math.PI/2; q.position.set(X,yy,0); q.renderOrder=9; L.glows[k].push(m); }
    const fl=mesh(new THREE.CircleGeometry(.024,32),new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}),g,false,false); fl.rotation.x=Math.PI/2; fl.position.set(X,-.0086,0);
    CK.roofSpots.push({k,x:X,z:0,flash:fl});
    const tg=mesh(new THREE.BoxGeometry(.07,.014,.07),hm,g,false,false); tg.position.set(X,-.006,0); CK.roofKeys.push(tg);   /* a fat finger still finds the lamp */
    const sp=new THREE.SpotLight(0xffe6c2,0,2.2,.6,.7,2); sp.castShadow=false; sp.position.set(X,-.008,0); g.add(sp);
    sp.target.position.set(sx,P.belt-.38,P.eye[2]-.05); G.add(sp.target); L.spots[k]=sp; }
  { const d=new THREE.PointLight(0xffe6c4,0,2.7,2); d.castShadow=false; d.position.set(0,-.06,.02); g.add(d); L.dome=d; }
  CK.cabLamps=L;
  /* the hazard button: a tap target over it (hazKey, as on the other dashes); the red triangle glows brighter while the hazards flash */
  { const hg=new THREE.Group(); hg.rotation.x=Math.PI/2; hg.position.set(0,-.0066,0); g.add(hg);
    hazKey(hg,0,(.5-212/CH)*D,.001,.0178,.0149); const t=CK.hazKeys[CK.hazKeys.length-1]; t.scale.set(3.2,3.2,1); }
}
function steeringWheel(G,P){
  const W=P.wheel, grp=new THREE.Group(); grp.position.set(...W.c); grp.rotation.x=-W.tilt*DEG; G.add(grp);
  const spin=new THREE.Group(); grp.add(spin);
  const classic=P.style==='classic'||P.style==='tractor';           // the tractor gets a plain three-spoke wheel too
  const rimM=classic?M({color:0x161616,roughness:.35,normalMap:rep(textures().vinyl,8,1),normalScale:new THREE.Vector2(.4,.4)})
                    :M({color:P.style==='lux'?0x2a2420:0x141416,roughness:.5,normalMap:rep(textures().leather,24,1),normalScale:new THREE.Vector2(.8,.8)});
  // rim: round or flat-bottomed, slightly oval section
  const pts=[]; for(let i=0;i<64;i++){ const a=i/64*Math.PI*2; let x=Math.cos(a)*W.r, y=Math.sin(a)*W.r;
    if(W.flat&&y<-W.r*.80){ y=-W.r*.80-.006*(1-Math.abs(x)/W.r); } pts.push(new V3(x,y,0)); }
  const curve=new THREE.CatmullRomCurve3(pts,true,'centripetal');
  if(P.xp) xpRim(spin,W); else if(P.style==='ev') evRim(spin,W); else { const rim=mesh(new THREE.TubeGeometry(curve,160,W.rim,14,true),P.ex?perfLeather():rimM,spin); rim.scale.z=1.25; }
  if(P.style==='classic'){ for(let i=0;i<24;i++){ const a=i/24*Math.PI*2+.13, b=mesh(new THREE.SphereGeometry(W.rim*.6,8,6),rimM,spin); b.position.set(Math.cos(a)*(W.r-W.rim*.85),Math.sin(a)*(W.r-W.rim*.85),0); } }   // finger grips
  if(P.col.stitch&&P.style==='sport'){ const st=M({color:0x5a0a14,roughness:.8}); for(const s of [-1,1]){ const sp=[]; for(let i=0;i<=40;i++){ const a=(s>0?-.55:Math.PI-.55)+i/40*1.1; sp.push(new V3(Math.cos(a)*(W.r),Math.sin(a)*(W.r),W.rim*1.21)); }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp),60,.0016,5,false),st,spin,false); } }
  if(classic){
    const al=P.style==='tractor'?M({color:0x161718,roughness:.5}):M({map:rep(textures().alu,1,1),color:0xffffff,metalness:.85,roughness:.32}), cap=M({color:0x0e0e0e,roughness:.4});
    for(const a of [-8,188,270]){ const r=a*DEG, sp=mesh(new THREE.BoxGeometry(W.r-.03,.032,.006),al,spin); sp.position.set(Math.cos(r)*(W.r-.03)/2,Math.sin(r)*(W.r-.03)/2,-.012); sp.rotation.z=r;
      for(let k=0;k<3;k++){ const h=mesh(new THREE.CircleGeometry(.007,12),M({color:0x050505}),spin,false); h.position.set(Math.cos(r)*(.06+k*.03),Math.sin(r)*(.06+k*.03),-.0085); } }
    const hub=mesh(new THREE.CylinderGeometry(.045,.05,.03,32),cap,spin); hub.rotation.x=Math.PI/2; hub.position.z=-.005;
    const ring=mesh(new THREE.TorusGeometry(.046,.004,8,32),M({color:0xd9dde2,metalness:1,roughness:.1,out:true}),spin); ring.position.z=.011;
  } else if(P.style==='ev'){ evWheel(spin,W);
  } else if(P.ex){ stWheel(spin,W);
  } else if(P.xp){ xpWheel(spin,W);
  } else {
    const hubM=M({color:P.style==='lux'?0x2a2420:0x161618,roughness:.55,normalMap:rep(textures().leather,P.ex?8:3,P.ex?8:3),normalScale:new THREE.Vector2(P.ex?.15:.5,P.ex?.15:.5)});
    if(P.ex||P.xp){ const bT=canvasTex(256,128), x=bT.x, g=x.createLinearGradient(0,0,0,128); g.addColorStop(0,'#3d6fc4'); g.addColorStop(.5,'#123a8a'); g.addColorStop(1,'#0a2560'); // plain blue oval badge (no lettering)
      x.fillStyle='#0000'; x.clearRect(0,0,256,128); x.fillStyle='#d9dde2'; x.beginPath(); x.ellipse(128,64,124,60,0,0,7); x.fill(); x.fillStyle=g; x.beginPath(); x.ellipse(128,64,112,50,0,0,7); x.fill();
      x.fillStyle='rgba(255,255,255,.18)'; x.beginPath(); x.ellipse(128,44,96,22,0,0,7); x.fill();
      const b=mesh(new THREE.PlaneGeometry(.056,.028),new THREE.MeshBasicMaterial({map:bT.t,transparent:true}),spin,false,false); b.position.set(0,.004,.0165); }
    const trimM=P.style==='lux'?M({color:0xc8c2b6,metalness:.9,roughness:.25}):M({map:rep(textures().alu,1,1),metalness:.85,roughness:.3});
    const pad=mesh(rbox(.13,.10,.055,.02,.035),hubM,spin); pad.position.set(0,-.006,-.012);
    for(const s of [-1,1]){ const sp=mesh(rbox(.085,.05,.022,.008,.02),hubM,spin); sp.position.set(s*(W.r*.62),-.008,-.02); sp.rotation.z=s*-.08;
      const sw=mesh(rbox(.05,.036,.008,.002,.008),M({color:0x0b0b0c,roughness:.25,metalness:.1}),spin); sw.position.set(s*W.r*.6,-.006,-.007);
      for(let k=0;k<4;k++){ const b=mesh(new THREE.CircleGeometry(.0042,10),M({color:0x1c1e21,roughness:.6,env:.15}),spin,false); b.position.set(s*W.r*.6+(k%2?.01:-.01),-.006+(k<2?.008:-.008),-.0028); b.userData.btn=1; }
      const tr=mesh(new THREE.BoxGeometry(.06,.004,.004),trimM,spin); tr.position.set(s*(W.r*.62),-.035,-.008); }
    if(P.style==='sport'){ const sat=P.xp?M({color:0xa7a9a8,roughness:.6,normalMap:rep(textures().leather,4,4),normalScale:new THREE.Vector2(.4,.4)}):M({color:0xc9ced4,metalness:.9,roughness:.3,env:1.4}), y0=-.045, yb=-W.r*(P.xp?.80:.86);
      mesh(bar([[-.03,y0,-.016],[-.045,(y0+yb)/2,-.014],[-.035,yb+.02,-.01],[0,yb,-.008],[.035,yb+.02,-.01],[.045,(y0+yb)/2,-.014],[.03,y0,-.016]],.016,.01,[0,0,1],40,8),sat,spin);
      mesh(bar([[-.03,y0,-.02],[0,y0-.012,-.02],[.03,y0,-.02]],.03,.012,[0,0,1],8,8),hubM,spin); }   // satin U-spoke under the hub
    else { const low=mesh(rbox(.03,.08,.02,.006,.012),hubM,spin); low.position.set(0,-W.r*.58,-.018); }
    if(W.flat){ const t=mesh(new THREE.BoxGeometry(.05,.008,.006),trimM,spin); t.position.set(0,-W.r*.80+.002,.012); }
  }
  // column shroud and stalks (stay put while the wheel turns)
  const colM=M({color:0x0f0f10,roughness:.7,normalMap:rep(textures().grain,3,3)});
  const ev=P.style==='ev';
  const sh=mesh(rbox(ev?.078:.11, ev?.064:.10, ev?.20:.26, ev?.016:.03, ev?.028:.04),colM,grp);
  sh.position.set(0, ev?-.032:-.01, ev?-.19:-.17);
  sigStalk=null; gearStalk=null;
  if(P.ex) stalksEx(grp,colM);
  else if(P.xp) stalkXp(grp,colM,P);
  else if(ev) stalksEV(grp,colM);
  else for(const s of [-1,1]){ const st=mesh(bar([[s*.04,0,-.09],[s*.12,-.005,-.07],[s*.16,-.012,-.06]],.012,.012,[0,1,0],6,8),colM,grp); }
  /* a soft fill from the driver's eyes, Model Y cabin only, so the black wheel reads without blowing out the dash */
  if(ev){ const fill=new THREE.PointLight(0xfff4e6,.42,2.4,2); fill.position.set(P.eye[0]+.04,P.eye[1]-.04,P.eye[2]-.06); G.add(fill); }
  return spin;
}

/* Model Y wheel and stalks traced from the owner's photo (IMG_4472, 2026-12-15: "make the steering wheel in the Tesla look the same exact with
   the same exact stalks"), measured in the wheel's own plane (rim centre line = W.r): thick round rim, perforated on the sides and smooth over
   the top and bottom with a seam at six o'clock; a shield-shaped airbag cover, wide and flat across the top, narrowing to a rounded point and
   standing well proud of the spokes (no badge, §2); two deep horizontal spokes with a knurled scroll wheel each between < and > marks; a satin
   strip under each spoke that bends down the sides of the lower spoke to the bottom of the rim. r128's torus already lies in XY (the wheel face,
   normal +z toward the driver): do not add another 90° (that laid the rim flat). */
const EVW=0.165;   /* the shapes below are in metres for a rim centre line of 16.5 cm and scaled to W.r */
function evShape(pts,rad){ const sh=new THREE.Shape(), N=pts.length;
  for(let i=0;i<N;i++){ const [x,y]=pts[i], A=pts[(i+N-1)%N], B=pts[(i+1)%N], da=Math.hypot(A[0]-x,A[1]-y)||1, db=Math.hypot(B[0]-x,B[1]-y)||1, r=Array.isArray(rad)?rad[i]:rad;
    const ra=Math.min(r,da*.45)/da, rb=Math.min(r,db*.45)/db, p0=[x+(A[0]-x)*ra,y+(A[1]-y)*ra], p1=[x+(B[0]-x)*rb,y+(B[1]-y)*rb];
    i?sh.lineTo(p0[0],p0[1]):sh.moveTo(p0[0],p0[1]); sh.quadraticCurveTo(x,y,p1[0],p1[1]); }
  sh.closePath(); return sh; }
function evRim(spin,W){
  const smooth=M({color:0x1b1c1f,roughness:.58,metalness:0,env:.35,normalMap:rep(textures().leather,12,1),normalScale:new THREE.Vector2(.28,.28)});
  const perf=perfLeather(); perf.color.setHex(0x1b1c1f); perf.bumpScale=.0035;
  const rs=Q3(8,10,14), ts=Q3(14,18,24);
  /* perforated grips at the sides (about 9 and 3 o'clock, ±48°), smooth leather over the top and bottom */
  for(const [a0,len,m] of [[-48,96,perf],[132,96,perf],[48,84,smooth],[228,84,smooth]]){
    const t=mesh(new THREE.TorusGeometry(W.r,W.rim,rs,ts,len*DEG),m,spin); t.rotation.z=a0*DEG; }
  /* the seam at six o'clock */
  const seam=mesh(new THREE.TorusGeometry(W.rim*1.005,.0008,4,Q3(12,16,20)),M({color:0x0c0c0d,roughness:.7}),spin); seam.rotation.y=Math.PI/2; seam.position.set(0,-W.r,0);
}
function evWheel(spin,W){
  const k=W.r/EVW, P2=pts=>pts.map(([x,y])=>[x*k,y*k]);
  const leather=M({color:0x303338,roughness:.6,metalness:0,env:.45,normalMap:rep(textures().leather,8,4),normalScale:new THREE.Vector2(.2,.2)});
  const padM=M({color:0x34373c,roughness:.62,metalness:0,env:.32,normalMap:rep(textures().leather,4,4),normalScale:new THREE.Vector2(.035,.035)});   /* smooth matte, as in the photo */
  const sat=M({color:0xb9bec5,metalness:.78,roughness:.34,env:1.2});
  /* spokes and lower spoke: one black piece. Horizontal arms from rim to rim (~6 cm deep, a little deeper by the hub), a lower spoke that
     narrows from the hub to the bottom of the rim */
  { const R=W.r/k;
    const body=P2([[-R,.034],[-.09,.038],[-.06,.044],[.06,.044],[.09,.038],[R,.034],[R,-.036],[.09,-.040],[.066,-.044],[.052,-.070],[.042,-.118],[.032,-R],
                   [-.032,-R],[-.042,-.118],[-.052,-.070],[-.066,-.044],[-.09,-.040],[-R,-.036]]);
    const g=new THREE.ExtrudeGeometry(evShape(body,.006*k),{depth:.014,bevelEnabled:true,bevelThickness:.003,bevelSize:.0025,bevelSegments:2,curveSegments:4});
    g.translate(0,0,-.016); mesh(g,leather,spin); }
  /* the satin strip: under each horizontal arm, then down both sides of the lower spoke to the rim */
  for(const s of [-1,1]){
    const pts=P2([[s*(W.r/k-.004),-.038],[s*.10,-.041],[s*.072,-.046],[s*.058,-.060],[s*.048,-.100],[s*.040,-.142],[s*.035,-W.r/k+.004]]).map(([x,y])=>[x,y,.002]);
    mesh(bar(pts,[.008*k,.015*k],.004,[0,0,1],Q3(20,28,36),6),sat,spin); }   /* a narrow lip under the arm, a broad satin face down the lower spoke */
  /* airbag cover: a shield, wide and flat across the top, rounded top corners, sides drawn in to a rounded point at the bottom; domed face */
  { const hub=P2([[-.058,.058],[.058,.058],[.072,.022],[.070,-.006],[.058,-.032],[.036,-.060],[.013,-.077],[-.013,-.077],[-.036,-.060],[-.058,-.032],[-.070,-.006],[-.072,.022]]);   /* widths read off the photo row by row (+ the 1.3 cm bevel): flat wide top, widest a third of the way down, then a V to a rounded point */   /* + the .009 m bevel all round: ~17 x 16.6 cm: 42 % of the rim's width, as in the photo */
    const g=new THREE.ExtrudeGeometry(evShape(hub,[.022,.022,.020,.03,.03,.03,.014,.014,.03,.03,.03,.020].map(r=>r*k)),{depth:.026,bevelEnabled:true,bevelThickness:.015,bevelSize:.013,bevelSegments:Q3(3,4,5),curveSegments:Q3(6,8,10)});
    const p=g.attributes.position; let zM=-1e9; for(let i=0;i<p.count;i++) zM=Math.max(zM,p.getZ(i));
    for(let i=0;i<p.count;i++){ const z=p.getZ(i); if(z<zM-.004) continue; const e2=Math.pow(p.getX(i)/(.075*k),2)+Math.pow((p.getY(i)+.006*k)/(.07*k),2); p.setZ(i,z+.006*Math.max(0,1-e2)); }
    p.needsUpdate=true; g.computeVertexNormals(); g.translate(0,0,-.008); mesh(g,padM,spin); }
  /* scroll wheels: knurled, in a dark cup, with a small < and > either side */
  const knurl=canvasTex(128,32), kx=knurl.x; kx.fillStyle='#3a3d42'; kx.fillRect(0,0,128,32); kx.strokeStyle='#8a8f96'; kx.lineWidth=2;
  for(let i=-4;i<36;i++){ kx.beginPath(); kx.moveTo(i*4,0); kx.lineTo(i*4+12,32); kx.stroke(); kx.beginPath(); kx.moveTo(i*4+12,0); kx.lineTo(i*4,32); kx.stroke(); }
  const knM=M({map:knurl.t,metalness:.55,roughness:.4,env:.8}), cupM=M({color:0x0d0e10,roughness:.4}), markM=M({color:0x8d9198,roughness:.5});
  for(const s of [-1,1]){ const sx=s*.101*k, sy=-.002*k;
    const cup=mesh(new THREE.CylinderGeometry(.0145*k,.0145*k,.004,Q3(14,18,24)),cupM,spin); cup.rotation.x=Math.PI/2; cup.position.set(sx,sy,.0015);
    const wh=mesh(new THREE.CylinderGeometry(.0105*k,.0105*k,.012,Q3(14,18,24)),knM,spin); wh.rotation.z=Math.PI/2; wh.position.set(sx,sy,.006);
    for(const d of [-1,1]){ const cx=sx+d*.0215*k; mesh(bar([[cx-d*.0025*k,sy+.0035*k,.0015],[cx,sy,.0015],[cx-d*.0025*k,sy-.0035*k,.0015]],.0011,.0006,[0,0,1],6,4),markM,spin); } }
}
/* stalks (owner 2026-12-15, three photos of his own car): black, a slim round arm out of the column that rises in an S into a flat
   paddle (~2 cm tall x 2.8 cm deep); the paddle's top is a lighter matte grey whose edge sweeps down the side toward the end; the end is
   a black rim with a light grey button set into it (a rounded shape, flat top and bottom, its lower front corner reaching further forward,
   the end leaning so the bottom stands further out). Left: "> wiper", wash and the arrows on the driver's side; right: R N D and the
   cruise mark stepping down the side, "P <" by the end. The right button presses in and back out when the car goes into Park.
   Signal and gear tipping unchanged (sigStalk / gearStalk). */
function stalksEV(grp,colM){
  const bodyM=M({vertexColors:true,roughness:.55,metalness:.05,env:.6});
  const capM=M({color:0x131417,roughness:.3,metalness:.05,env:.9});
  const faceM=M({color:0x131417,roughness:.16,metalness:.1,env:1.2});   /* glossy black face panel on the driver's side (photos 1 and 2) */
  const btnM=M({color:0x9a9fa6,roughness:.5,metalness:.25,env:1.0});   /* frosted light grey button face (photo 3) */
  const nu=Q3(20,28,36), nv=Q3(24,32,40);
  const glyph=(w,h,draw)=>{ const T=canvasTex(w,h,true), x=T.x; x.clearRect(0,0,w,h); x.fillStyle='#e4e7eb'; x.strokeStyle='#e4e7eb'; x.lineJoin='round'; x.lineCap='round'; draw(x); return new THREE.MeshBasicMaterial({map:T.t,transparent:true,depthWrite:false,side:THREE.DoubleSide}); };
  const sec=(a,hy,hz,e)=>{ const c=Math.cos(a), sn=Math.sin(a); return [Math.sign(sn)*Math.pow(Math.abs(sn),e)*hy, Math.sign(c)*Math.pow(Math.abs(c),e)*hz]; };
  const BLK=[.10,.10,.11], GRY=[.36,.37,.41];   /* soft-touch black on the arm and underside, mid-grey matte over the top and round the face panel (photo 2: ~105,108,118) */
  function arm(s,kind){
    const mnt=new THREE.Group(); mnt.position.set(s*.050,.054,-.115); grp.add(mnt);
    mnt.rotation.order='YXZ'; mnt.rotation.y=s*-.28; mnt.rotation.z=s*-.06;
    const flip=new THREE.Group(); flip.scale.y=-1; mnt.add(flip);
    const piv=new THREE.Group(); flip.add(piv);   /* in piv: x out along the stalk, +y is DOWN (flip), +z toward the driver */
    const len=.140, capL=.0035, L0=len-capL-.003;
    /* photo 1: a round arm ~1.1 cm through the first third, then the top rises in an S into the paddle (the bottom barely moves) */
    /* photo 1, outline measured edge by edge (920 px = the stalk, .000152 m/px, y down): the TOP climbs 2.7 cm on a straight diagonal over t .05-.38, then runs flat;
       the BOTTOM climbs 1.2 cm more slowly (t .12-.62, the paddle's sloping underside) then stays level; arm 1.3 cm thick, paddle 2.8 cm */
    const ramp=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
    const topY=t=>-.0065-.0266*ramp(t,.05,.38)*(1-.03*sstep(.38,.5,t));
    const botY=t=>.0065-.0215*ramp(t,.05,.30)+.0090*sstep(.30,.62,t)-.002*sstep(.7,1,t);   /* the arm's underside climbs with its top, then the paddle's underside swoops back down */
    const size=t=>[(botY(t)-topY(t))/2, lerp(.0070,.0150,sstep(.2,.5,t))*(1-.1*sstep(.7,1,t)), lerp(1,.45,sstep(.25,.5,t))];   /* hy, hz, exponent: round arm, then a soft rounded box */
    const yc=t=>(topY(t)+botY(t))/2;
    const g=grid(nu,nv,(u,v)=>{ const [hy,hz,e]=size(v); const [y,z]=sec(u*Math.PI*2,hy,hz,e); return [s*L0*v,y+yc(v),z]; });
    /* two-tone: grey over the top, its edge sweeping down the sides toward the end (photos 1 and 2) */
    const col=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const v=j/nv, ny=-Math.sin(i/nu*Math.PI*2);   /* ny: +1 on top, -1 underneath */
      const th=lerp(1.1,-.5,sstep(.12,.55,v)), k=sstep(th-.15,th+.15,ny); col.push(...BLK.map((c,n)=>lerp(c,GRY[n],k))); }
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); mesh(g,bodyM,piv);
    /* glossy black face panel on the driver's side: from a diagonal edge at the root side (top t .34, bottom t .62) to the end, from near the top edge down to ~half way; it follows the body's surface 0.4 mm proud */
    { const FT=-.80, FB=.46, NY=Q3(8,10,12), NX=Q3(14,18,22);
      mesh(grid(NX,NY,(u,w)=>{ const fy=lerp(FT,FB,w), t0=.34+.28*(fy-FT)/(FB-FT), t=lerp(t0,.955,u), [hy,hz,e]=size(t);
          const zz=hz*Math.pow(Math.max(0,1-Math.pow(Math.abs(fy),2/e)),e/2)+.0004; return [s*L0*t,yc(t)+hy*fy,zz]; }),faceM,piv); }
    /* black end rim: rounds over to a flat face that leans (bottom further out, photo 1) */
    const [hy,hz,e]=size(1), lean=.0026, yo=yc(1), endX=(y,r)=>L0+r+lean*(y/hy);
    mesh(grid(nu,Q3(8,10,12),(u,v)=>{ let sc,r; if(v<.45){ const a=v/.45*Math.PI/2; sc=1-.05*(1-Math.cos(a)); r=capL*Math.sin(a); } else { sc=.95*(1-(v-.45)/.55); r=capL; }
        const [y,z]=sec(u*Math.PI*2,hy*sc,hz*sc,e); return [s*endX(y,r),y+yo,z]; }),capM,piv);
    /* the button (photo 3): flat top and bottom, the driver's side near-upright, the front side sloping so its lower corner reaches further
       forward; set into the rim, which is a little thicker across the top and the driver's side */
    const bg=new THREE.Group(); bg.position.set(s*(L0+capL-.0004),yo-.0010,-.0008); bg.scale.x=s; bg.rotation.z=-s*Math.atan(lean/hy); piv.add(bg);
    const press=new THREE.Group(); bg.add(press);
    const sh=evShape([[-.0102,.0088],[.0096,.0082],[.0098,-.0070],[-.0108,-.0078]],[.0060,.0040,.0040,.0060]);   /* (z toward the driver, y up) */
    const bgeo=new THREE.ExtrudeGeometry(sh,{depth:.0012,bevelEnabled:true,bevelThickness:.0009,bevelSize:.0008,bevelSegments:3,curveSegments:Q3(6,8,10)});
    bgeo.applyMatrix4(new THREE.Matrix4().set(0,0,1,0, 0,-1,0,0, 1,0,0,-.0012, 0,0,0,1)); bgeo.computeVertexNormals();
    mesh(bgeo,btnM,press);
    if(kind==='signal'){
      /* "> wiper", "k wash", "<> arrows" along the driver's side (photo 2), the arrows nearest the column */
      const m=mesh(new THREE.PlaneGeometry(L0,.0377),glyph(1000,282,x=>{ x.lineWidth=7;
        const chev=(cx,cy)=>{ x.beginPath(); x.moveTo(cx+8,cy-12); x.lineTo(cx-8,cy); x.lineTo(cx+8,cy+12); x.stroke(); };
        const wiper=(cx,cy)=>{ x.beginPath(); x.moveTo(cx-44,cy+34); x.lineTo(cx-36,cy-30); x.quadraticCurveTo(cx,cy-40,cx+36,cy-30); x.lineTo(cx+44,cy+34); x.closePath(); x.stroke();
          x.beginPath(); x.moveTo(cx-8,cy+34); x.lineTo(cx+20,cy-26); x.stroke(); };
        chev(925,141); wiper(850,141);                                     /* by the end: > and the wiper */
        x.font='700 40px Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('k',745,146);
        wiper(670,141); for(const [dx,dy] of [[-24,-50],[-6,-58],[12,-56],[28,-48],[-14,-40],[10,-42]]){ x.beginPath(); x.arc(670+dx,141+dy,4,0,7); x.fill(); }
        const arw=(cx,d)=>{ x.beginPath(); x.moveTo(cx+d*30,141); x.lineTo(cx,118); x.lineTo(cx,128); x.lineTo(cx-d*20,128); x.lineTo(cx-d*20,154); x.lineTo(cx,154); x.lineTo(cx,164); x.closePath(); x.stroke(); };
        arw(500,-1); arw(575,1); }),piv);
      m.position.set(s*L0/2,yc(.8),size(.55)[1]+.0012); m.scale.y=-1; if(s<0) m.scale.x=-1;
      piv.userData.ydStalk='sig'; sigStalk={piv,k:0,btn:press};
    } else {
      /* R N D and the cruise mark stepping down the side, P < by the end (photo 1) */
      const top=mesh(new THREE.PlaneGeometry(L0,.0377),glyph(1000,282,x=>{ x.font='500 52px Arial'; x.textAlign='center'; x.textBaseline='middle';
        x.fillText('R',550,118); x.fillText('N',600,143); x.fillText('D',640,168);
        x.lineWidth=5; x.beginPath(); x.arc(700,196,19,Math.PI*.75,Math.PI*2.25); x.stroke(); x.beginPath(); x.moveTo(700,196); x.lineTo(688,180); x.stroke();
        x.fillText('P',890,127); x.lineWidth=5; x.beginPath(); x.moveTo(936,111); x.lineTo(920,127); x.lineTo(936,143); x.stroke(); }),piv);
      top.position.set(s*L0/2,yc(.8),size(.55)[1]+.0012); top.scale.y=-1; if(s<0) top.scale.x=-1;
      piv.userData.ydStalk='gear'; gearStalk={piv,k:0,up:-.30,btn:press};
    }
  }
  arm(-1,'signal'); arm(1,'gear');
}

// Explorer stalks (owner 2026-11-21, two photos of the real ones): a slim arm out of the column that swells into a chunky
// black end with the symbols on the face toward you. Left: turn signals and lights (auto-high-beam, headlamp, ⇦ ⇨),
// and it tips up / down with the signal. Right: wipers, with the ridged roller round the stalk and the wiper symbols.
let sigStalk=null, gearStalk=null;
function stalksEx(grp,colM){
  const head=M({color:0x1e1f22,roughness:.38,metalness:.1,env:.9,normalMap:rep(textures().grain,4,2),normalScale:new THREE.Vector2(.2,.2)});   // a soft sheen, so they read against the dark dash as in the photos
  const armM=M({color:0x1a1b1e,roughness:.42,metalness:.1,env:.8});
  const face=(w,h,draw)=>{ const T=canvasTex(512,Math.round(512*h/w)), x=T.x; x.fillStyle='#121214'; x.fillRect(0,0,512,T.c.height);
    x.strokeStyle=x.fillStyle='#c9cdd2'; x.lineWidth=7; x.lineCap=x.lineJoin='round'; draw(x,512,T.c.height); return new THREE.MeshBasicMaterial({map:T.t}); };
  for(const s of [-1,1]){
    const piv=new THREE.Group(); piv.position.set(s*.05,.018,-.10); grp.add(piv);   // the pivot inside the column shroud (the lever swings on it)
    // owner 2026-11-21: "the arm comes up from the steering column at ~50 degree angle and seamlessly grows larger into the
    // button portion ... round the button area a little": one lofted piece — it leaves the column rising at about 50°, bends
    // out level and swells smoothly into a rounded head, closed off in a round tip
    const C=new THREE.CatmullRomCurve3([[0,0,0],[s*.022,.026,.004],[s*.05,.045,.012],[s*.09,.052,.02],[s*.15,.054,.024]].map(p=>new V3(...p)),false,'centripetal');
    const sq=(c,k)=>Math.sign(c)*Math.pow(Math.abs(c),k), Z=new V3(0,0,1);
    const sz=v=>{ const t=v<.38?0:v>.72?1:(()=>{ const u=(v-.38)/.34; return u*u*(3-2*u); })(), cap=v>.93?Math.sqrt(Math.max(0,1-Math.pow((v-.93)/.07,2))):1;
      return [lerp(.012,.036,t)*cap,lerp(.012,.027,t)*cap]; };
    mesh(grid(24,40,(u,v)=>{ const p=C.getPoint(v), T=C.getTangent(v), N=new V3().crossVectors(Z,T).normalize(), B=new V3().crossVectors(T,N).normalize(), [h,d]=sz(v), a=u*Math.PI*2;
      const q=p.clone().addScaledVector(N,sq(Math.sin(a),.6)*h/2).addScaledVector(B,sq(Math.cos(a),.6)*d/2); return [q.x,q.y,q.z]; }),head,piv);
    const hc=C.getPoint(.8), L=.058, hd=new THREE.Group(); hd.position.set(hc.x,hc.y,hc.z); piv.add(hd);    // the head's middle: the symbol face sits on it
    const HH=.036, D=.027;
    const FW=L*.86, FH=HH*.62, fz=D/2+.0006;   // the symbol face on the head's rounded front, a little in from its edges                                                            // the symbol face, just proud of the block (it used to sit inside it)
    if(s<0){ // turn signals / lights (photos): auto high beam and the headlamp on the left, the ⇦ ⇨ arrows on the right
      const m=face(FW,FH,(x,W,H)=>{ x.lineWidth=8;
        const lamp=(cx,cy,r,a)=>{ x.beginPath(); x.arc(cx,cy,r,-Math.PI/2,Math.PI/2); x.closePath(); x.stroke();
          for(const d of [-.6,0,.6]){ x.beginPath(); x.moveTo(cx-r*.35,cy+d*r); x.lineTo(cx-r*1.35,cy+d*r+(a?0:r*.25)); x.stroke(); }
          if(a){ x.font='800 '+Math.round(r*1.1)+'px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('A',cx+r*.42,cy+r*.05); } };
        lamp(120,H*.3,34,true); lamp(120,H*.72,34,false);                                              // auto high beam over the headlamp
        const ar=(cx,cy,dir)=>{ x.beginPath(); x.moveTo(cx+dir*38,cy); x.lineTo(cx,cy-30); x.lineTo(cx,cy-13); x.lineTo(cx-dir*32,cy-13); x.lineTo(cx-dir*32,cy+13); x.lineTo(cx,cy+13); x.lineTo(cx,cy+30); x.closePath(); x.stroke(); };
        ar(300,H/2,-1); ar(410,H/2,1); });
      const f=mesh(rrGeo(FW,FH,FH*.45),m,hd,false,false); f.position.z=fz;
      sigStalk={piv,k:0}; }
    else { // wipers (photo): the ridged thumbwheel set in the face by the column, the speed marks beside it, then the wiper / washer symbols in a 2 × 2 block
      const m=face(FW,FH,(x,W,H)=>{ x.lineWidth=7;
        x.fillStyle='#050506'; x.fillRect(22,12,92,H-24); x.fillStyle='#c9cdd2';                        // the slot the wheel sits in
        for(let i=0;i<3;i++){ const y=H*.22+i*H*.28; x.beginPath(); x.arc(140,y,6,0,7); x.fill(); x.fillRect(152,y-3,18-i*6,6); }   // speed marks
        const wip=(cx,cy,rear,spray)=>{ x.beginPath(); x.arc(cx,cy+24,30,Math.PI*1.12,Math.PI*1.88); x.stroke(); x.beginPath(); x.moveTo(cx,cy+24); x.lineTo(cx+16,cy-2); x.stroke();
          if(rear) x.strokeRect(cx-34,cy-20,68,50); if(spray) for(const d of [-12,0,12]){ x.beginPath(); x.moveTo(cx+d*.6,cy+28); x.lineTo(cx+d*1.4,cy+40); x.stroke(); } };
        wip(260,H*.26,false,false); wip(380,H*.26,false,true); wip(260,H*.68,true,false); wip(380,H*.68,true,true); });
      const f=mesh(rrGeo(FW,FH,FH*.45),m,hd,false,false); f.position.z=fz;
      const RT=canvasTex(128,32), r=RT.x; r.fillStyle='#0c0c0d'; r.fillRect(0,0,128,32); r.fillStyle='#4a4b50'; for(let i=0;i<128;i+=10) r.fillRect(i,0,4,32);   // ridges along the wheel's axis
      RT.t.wrapS=RT.t.wrapT=THREE.RepeatWrapping; RT.t.repeat.set(3,1);
      const roll=mesh(new THREE.CylinderGeometry(.009,.009,.019,28,1),M({map:RT.t,roughness:.45,metalness:.25}),hd);   // axis across the stalk: you roll it with your thumb, ridges run across it
      roll.rotation.z=Math.PI/2; roll.position.set(-s*(FW/2-.0105)*-1*-1,0,fz-.003); roll.position.x=-(FW/2)+.0105; } } }
// the compass beside the location panel in the cockpit (see css #compass): follows the panel's width as its text changes
(window.YD&&YD.onTick?YD.onTick:(ms,f)=>setInterval(f,ms))(250,function compassSpot(){ if(!CK.on) return; const h=document.getElementById('hud'), r=h&&h.offsetParent&&!document.body.classList.contains('noinfo')?h.getBoundingClientRect():null;
  const v=r&&r.width?Math.round(r.right+8)+'px':''; if(document.body.style.getPropertyValue('--cx')!==v){ if(v) document.body.style.setProperty('--cx',v); else document.body.style.removeProperty('--cx'); } });
function rrGeo(w,h,r){ const s=new THREE.Shape(), x=w/2, y=h/2; s.moveTo(-x+r,-y); s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r); s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y);
  s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r); s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y); const g=new THREE.ShapeGeometry(s,8); uvFit(g); return g; }
// Expedition (owner 2026-11-22, a product photo of the real part: "this is what the expedition turn signal stalk should look
// like ... with the appropriate angles coming from the column"): the multifunction stalk on the left of the column, its
// outline traced from the photo (ph(): photo pixels -> metres, k m/px; the end cap is about 3 cm across). It drops out of the
// column through a slim swan neck, rises over a crest as it swells into the barrel, and the barrel runs on straight, sloping
// down and out (~14°). On the barrel, from the column out: the printed wiper positions (wiper, 2 · 1 · 0, wiper) with the
// headlamp and ⇦ ⇨ beside them, the ribbed wiper ring, the thin intermittent ring (▲, drops, dashes, 0 and auto), and the
// end cap with its two raised flats and the washer symbol. The printing turns to face the driver's eye (TF). It tips with
// the turn signal.
function stalkXp(grp,colM,P){
  const blk=M({color:0x1d1e21,roughness:.5,metalness:.08,env:.8,normalMap:rep(textures().grain,3,1),normalScale:new THREE.Vector2(.1,.1)});
  const inkM=t=>M({map:t,transparent:true,roughness:.55,metalness:0,env:.5,polygonOffset:true,polygonOffsetFactor:-2});
  // mounted at the top left of the column and turned up so the barrel shows in the gap above the left spoke (owner's photo
  // from the driver's seat); piv inside it tips with the signal
  const mnt=new THREE.Group(); mnt.position.set(-.042,.034,-.100); mnt.rotation.set(0,.12,-.42);   /* on the column behind the wheel: the spokes pass in front of it */ grp.add(mnt);
  const piv=new THREE.Group(); mnt.add(piv);
  const k=.00021, ph=(X,Y)=>[-.029-(585-X)*k,-.013+(372-Y)*k], tr=t=>t*k/2*.97;
  // centre line [x,y] and radius: out of the column, then the photo's outline (X, centre Y, thickness, in photo px)
  const pts=[[[0,.006],.0090],[[-.008,.0035],.0084],[[-.0165,-.0025],.0078],[[-.0235,-.0105],.0074],
    ...[[585,372,70],[555,365,78],[525,347,91],[495,331,107],[465,325,120],[435,326,129],[405,331,135],[360,343,140],[330,351,144],[300,357,145]].map(([X,Y,t])=>[ph(X,Y),tr(t)])];
  const n=pts.length-1, CL=new THREE.CatmullRomCurve3(pts.map(p=>new V3(p[0][0],p[0][1],0)),false,'centripetal'),
    RC=new THREE.CatmullRomCurve3(pts.map(p=>new V3(p[1],0,0))), Z=new V3(0,0,1);
  // the barrel: from the end of the swept part straight on along its tangent (local -x = outward)
  const T1=CL.getTangent(1), bar0=new THREE.Group(); bar0.position.copy(CL.getPoint(1)); bar0.rotation.z=Math.atan2(-T1.y,-T1.x); piv.add(bar0);
  // TF: how far the printing turns up from facing straight back, so it faces the driver's eye
  let TF=.6; if(P&&P.eye){ grp.updateMatrix(); piv.updateMatrix(); bar0.updateMatrix();
    mnt.updateMatrix(); const e=new V3(...P.eye).applyMatrix4(grp.matrix.clone().invert()).applyMatrix4(mnt.matrix.clone().invert()).applyMatrix4(piv.matrix.clone().invert()).applyMatrix4(bar0.matrix.clone().invert()); TF=clamp(Math.atan2(e.y,e.z),0,1.3); }
  // a: angle round the stalk from facing back (+z) toward up
  const loft=(a0,a1,s0,s1,dr,nu,nv)=>grid(nu,nv,(u,v)=>{ const s=lerp(s0,s1,v), p=CL.getPoint(s), T=CL.getTangent(s), N=new V3().crossVectors(Z,T).normalize(), B=new V3().crossVectors(T,N).normalize(),
      a=lerp(a0,a1,u), r=RC.getPoint(s).x+dr; p.addScaledVector(B,Math.cos(a)*r).addScaledVector(N,-Math.sin(a)*r); return [p.x,p.y,p.z]; });
  mesh(loft(TF-Math.PI,TF+Math.PI,0,1,0,40,90),blk,piv);                                    // neck and body in one piece (seam at the back)
  const lathe=(prof,mat,nn=48)=>{ const g=new THREE.LatheGeometry(prof.map(([d,r])=>new THREE.Vector2(r,d)),nn); g.rotateZ(Math.PI/2); return mesh(g,mat,bar0); };   // d outward along the barrel
  // printing: draw(x,g) gets g(cx,cy,f) which runs f in photo-px units, upright as the driver sees it
  const ink=(W,H,S,draw)=>{ const T=canvasTex(W,H), x=T.x; x.clearRect(0,0,W,H); x.strokeStyle=x.fillStyle='#d6d9dd'; x.lineCap=x.lineJoin='round';
    draw(x,(cx,cy,f)=>{ x.save(); x.translate(cx,cy); x.rotate(Math.PI/2); x.scale(S,S); x.lineWidth=1.6; f(); x.restore(); }); return T.t; };
  const num=(x,t,sz)=>{ x.font='600 '+sz+'px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(t,0,0); };
  const screen=(x,arms,spray,w=26,h=15)=>{ x.beginPath(); x.moveTo(-w/2,h/2); x.lineTo(w/2,h/2); x.lineTo(w/2-2,-h/2+2); x.quadraticCurveTo(0,-h/2-2,-w/2+2,-h/2+2); x.closePath(); x.stroke();
    for(const o of arms){ x.beginPath(); x.moveTo(o,h/2); x.lineTo(o-9,-h/2+2.5); x.stroke(); }
    if(spray) for(const d of [-5,0,5]){ x.beginPath(); x.arc(d,-h/2-5,1.3,0,7); x.fill(); } };
  const drop=(x,cx,cy,s)=>{ x.beginPath(); x.moveTo(cx,cy-s); x.quadraticCurveTo(cx+s*.9,cy+s*.2,cx,cy+s*.7); x.quadraticCurveTo(cx-s*.9,cy+s*.2,cx,cy-s); x.fill(); };
  const dash=(x,l)=>x.fillRect(-l/2,-1.3,l,2.6);
  { // body: wiper, 2 1 0, wiper in a column by the ring, headlamp and ⇦ ⇨ beside them (photo X 405 -> 300)
    const s0=10/n, W=512, H=304, sp=X=>X>=360?10+(405-X)/45:X>=330?11+(360-X)/30:12+(330-X)/30, pos=(X,deg)=>[(deg*DEG+1.25)/2.5*W,(1-(sp(X)/n-s0)/(1-s0))*H];
    const t=ink(W,H,2.9,(x,g)=>{
      g(...pos(322,45),()=>screen(x,[3],false)); g(...pos(318,26),()=>num(x,'2',17)); g(...pos(318,7),()=>num(x,'1',17)); g(...pos(318,-11),()=>num(x,'0',17));
      g(...pos(322,-33),()=>screen(x,[3],true)); g(...pos(304,-24),()=>dash(x,8));
      g(...pos(363,38),()=>{ x.beginPath(); x.moveTo(2,-7); x.lineTo(2,7); x.quadraticCurveTo(13,7,13,0); x.quadraticCurveTo(13,-7,2,-7); x.stroke(); for(const y of [-6,-2,2,6]){ x.beginPath(); x.moveTo(-10,y); x.lineTo(-2,y); x.stroke(); } });
      g(...pos(363,18),()=>{ for(const s of [-1,1]){ const o=s*9; x.beginPath(); x.moveTo(o+s*7,0); x.lineTo(o,-6); x.lineTo(o,-2.5); x.lineTo(o-s*6,-2.5); x.lineTo(o-s*6,2.5); x.lineTo(o,2.5); x.lineTo(o,6); x.closePath(); x.stroke(); } }); });
    mesh(loft(TF-1.25,TF+1.25,s0,1,.0002,40,30),inkM(t),piv,false,false); }
  // a core under the rings (shows in the grooves between them)
  lathe([[-.001,0],[-.001,.0136],[.031,.0136],[.031,0]],blk,32);
  { // the wiper ring: broad lugs between narrow rounded grooves
    const sh=new THREE.Shape(), NL=12, pit=Math.PI*2/NL, R=.0161, gw=.06;
    for(let i=0;i<=240;i++){ const a=i/240*Math.PI*2, q=(((a-TF-pit/2)%pit)+pit)%pit, dd=Math.min(q,pit-q), r=R-(dd<gw?.0012*(.5+.5*Math.cos(Math.PI*dd/gw)):0);
      i?sh.lineTo(r*Math.cos(a),r*Math.sin(a)):sh.moveTo(r*Math.cos(a),r*Math.sin(a)); }
    const bt=.0005, g=new THREE.ExtrudeGeometry(sh,{depth:.0158-2*bt,bevelEnabled:true,bevelThickness:bt,bevelSize:.0004,bevelSegments:2,curveSegments:4});
    g.translate(0,0,bt); g.rotateY(-Math.PI/2); g.computeVertexNormals(); mesh(g,blk,bar0); }
  { // the intermittent ring (photo X 222 -> 162): ▲, three drops, dashes, one drop, 0 and the auto symbol
    const d0=.0164, d1=.0290, R=.0146; lathe([[d0,.0136],[d0,R-.0004],[d0+.0004,R],[d1-.0004,R],[d1,R-.0004],[d1,.0136]],blk);
    const W=1024, H=140, pos=(X,deg)=>[W/2+deg/360*W,(X-162)/60*H];
    const t=ink(W,H,2.33,(x,g)=>{
      g(...pos(172,76),()=>{ x.beginPath(); x.moveTo(0,-5); x.lineTo(5,4); x.lineTo(-5,4); x.closePath(); x.fill(); });
      g(...pos(178,49),()=>{ drop(x,-6,0,3.4); drop(x,0,-1,3.4); drop(x,6,0,3.4); });
      g(...pos(173,30),()=>dash(x,10)); g(...pos(173,13),()=>dash(x,5)); g(...pos(177,-6),()=>drop(x,0,0,3.6));
      g(...pos(186,-24),()=>num(x,'0',15));
      g(...pos(208,-27),()=>{ x.lineWidth=1.3; screen(x,[2],true,17,10); x.font='600 10px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('A',9,6); }); });
    const c=new THREE.CylinderGeometry(R+.00015,R+.00015,d1-d0-.0008,96,1,true,TF-Math.PI,Math.PI*2); c.rotateZ(Math.PI/2); c.translate(-(d0+d1)/2,0,0);
    mesh(c,inkM(t),bar0,false,false); }
  { // the end cap (photo X 159 -> 0): two raised flats on the face toward you, the washer symbol by the tip
    const d0=.0296, d1=.0630, dA=d1-.0028, Rr=d=>lerp(.0148,.0143,(d-d0)/(d1-d0));
    const pads=[[20,140,45,85,.0005],[13,152,-58,19,.0006]].map(([X0,X1,a0,a1,h])=>({c:[d1-(X0+X1)/2*k,(a0+a1)/2*DEG],hw:[(X1-X0)/2*k,(a1-a0)/2*DEG*.0146],h}));
    const bump=(d,a)=>{ let b=0; for(const p of pads){ let da=a-TF-p.c[1]; da=Math.atan2(Math.sin(da),Math.cos(da));
      const qx=Math.abs(d-p.c[0])-(p.hw[0]-.0025), qy=Math.abs(da*.0146)-(p.hw[1]-.0025), sd=Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-.0025;
      b=Math.max(b,p.h*(1-sstep(-.0005,.0001,sd))); } return b; };
    const W=1024, H=372, T=canvasTex(W,H), x=T.x; x.fillStyle='#1d1e21'; x.fillRect(0,0,W,H); x.strokeStyle=x.fillStyle='#d6d9dd'; x.lineCap=x.lineJoin='round';
    const g=(cx,cy,f)=>{ x.save(); x.translate(cx,cy); x.rotate(Math.PI/2); x.scale(2.34,2.34); x.lineWidth=1.6; f(); x.restore(); }, pos=(X,deg)=>[W/2+deg/360*W,X/159*H];
    g(...pos(28,24),()=>screen(x,[-3,8],true,24,14)); g(...pos(154,-6),()=>dash(x,9));
    const geo=grid(128,60,(u,v)=>{ const d=lerp(dA,d0,1-v), a=TF-Math.PI+u*Math.PI*2, r=Rr(d)+bump(d,a); return [-d,Math.sin(a)*r,Math.cos(a)*r]; });
    mesh(geo,M({map:T.t,roughness:.5,metalness:.08,env:.8,normalMap:rep(textures().grain,3,1),normalScale:new THREE.Vector2(.1,.1)}),bar0);
    lathe([[d0,.0136],[d0,Rr(d0)-.0003],[d0+.0003,Rr(d0)]],blk);
    const rA=Rr(dA); lathe([[dA,rA],[dA+.0011,rA-.0002],[dA+.0019,rA-.0007],[dA+.0025,rA-.0019],[dA+.0028,rA-.0042],[dA+.0030,rA-.008],[dA+.0031,0]],blk); }
  sigStalk={piv,k:0}; }
function stalkStep(dt){ const st=sigStalk; if(st){ const d=window.SIG?SIG.dir:0;
  st.k+=(d-st.k)*Math.min(1,dt*14); st.piv.rotation.z=-.2*st.k; }   /* right signal: the lever swings up; left: down */
  const gs=gearStalk; if(!gs) return; const L=gearLetter(), want=L==='R'?1:L==='D'?-1:0;
  if(L!==gs.L){ if(gs.L!==undefined&&want) gs.t=.45; gs.L=L; gs.d=want; } gs.t=Math.max(0,(gs.t||0)-dt);   /* the real selector springs back to the middle: it only moves while shifting */
  gs.k+=((gs.t>0?gs.d:0)-gs.k)*Math.min(1,dt*10); gs.piv.rotation.z=gs.up*gs.k;
  if(gs.btn){ if(L==='P'&&gs.LP!=='P'&&gs.LP!==undefined) gs.pt=0; gs.LP=L;   /* Park: the end button presses in and springs back out */
    if(gs.pt!=null){ gs.pt+=dt; const t=gs.pt, d=t<.09?t/.09:t<.22?1:t<.40?1-(t-.22)/.18:0; gs.btn.position.x=-.0024*d; if(t>.4) gs.pt=null; } } }
// Explorer ST wheel (owner 2026-11-21, a photo of the real one): thick round rim in perforated leather; a big airbag pad,
// wider at the top, with the blue oval; a button panel on each side spoke framed in silver; a silver lower spoke round an
// open trapezoid, with the red ST badge at the bottom
// Expedition wheel (owner 2026-11-22, a photo from the driver's seat). Measured, not guessed: the rim's outline was fitted
// by rendering it from the driver's eye and matching the photo's outline (within 1%), and every spoke
// outline below is the photo's, projected from the eye onto the wheel at that part's depth (metres, left side; the right
// mirrors it). Two-tone as in the photo: dark leather on the rim and pad; tan on a small wing off the hub's top corner,
// the wedge under each touch panel, and the whole face of the lower rim, so the tan runs unbroken from under one panel
// round the bottom to the other.
const XPC={dark:0x1d1e20,tan:0x4b4d51};   // charcoal and mid grey (owner's photo of the 2025 cabin; was brown and tan)
function xpRim(spin,W){
  // the traced outline, fitted from the driver's eye to within 1%: an oval, a little rounder over the top (superellipse
  // n 2.3, its sides curving rather than straight) and squarer across the bottom (n 3.0)
  const L=[]; for(let i=0;i<=24;i++){ const t=Math.PI/2+i/24*Math.PI, c=Math.cos(t), s=Math.sin(t), n=s>0?2.3:3.0, b=s>0?.97:1;
    L.push([Math.abs(c)<1e-9?0:Math.sign(c)*Math.pow(Math.abs(c),2/n),Math.sign(s)*Math.pow(Math.abs(s),2/n)*b]); }
  const loop=[...L,...L.slice(1,-1).reverse().map(([x,y])=>[-x,y])], hw=.19-W.rim, hh=.1785-W.rim;
  const curve=new THREE.CatmullRomCurve3(loop.map(([x,y])=>new V3(x*hw,y*hh,0)),true,'centripetal');
  const g=new THREE.TubeGeometry(curve,240,W.rim,18,true), p=g.attributes.position, n=g.attributes.normal, col=new Float32Array(p.count*3);
  const D=new THREE.Color(XPC.dark), T=new THREE.Color(XPC.tan);
  for(let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i), l=Math.hypot(x,y)||1, inw=-(n.getX(i)*x+n.getY(i)*y)/l;   // -1 facing out, +1 facing the middle
    const t=sstep(-.62,-.3,inw)*sstep(-.040,-.050,y), c=D.clone().lerp(T,t); col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b; }   // tan face from the chrome frames' bottom corners down, a thin dark outer edge
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  const rim=mesh(g,M({color:0xffffff,vertexColors:true,roughness:.55,normalMap:rep(textures().leather,28,4),normalScale:new THREE.Vector2(.5,.5)}),spin);   /* grain ~25 repeats a metre, both ways, like the spokes */
  rim.scale.z=1.9; return rim; }   // deep front to back: from the seat you see the top of the rim as well as its face (photo)
function xpWheel(spin,W){
  const leaf=c=>M({color:c,roughness:.55,normalMap:rep(textures().leather,25,25),normalScale:new THREE.Vector2(.5,.5)});   // uv in metres (see mUV): the same grain as the rim
  const dk=leaf(XPC.dark), tan=leaf(XPC.tan), gloss=M({color:0x060607,roughness:.1,metalness:.3,env:.9}), chrome=M({color:0xdfe3e7,metalness:.9,roughness:.18,env:1.8});
  const mUV=g=>{ const p=g.attributes.position, uv=g.attributes.uv; for(let i=0;i<p.count;i++) uv.setXY(i,p.getX(i),p.getY(i)); uv.needsUpdate=true; return g; };
  const ext=(sh,d,bv)=>new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:bv>0,bevelThickness:bv,bevelSize:bv,bevelSegments:3,curveSegments:10});
  // closed outline through [x,y] points (s mirrors x), each corner rounded by r (one number, or one per point)
  const poly=(Q,s,r)=>{ const P=Q.map(([x,y])=>[s*x,y]), N=P.length, sh=new THREE.Shape();
    for(let i=0;i<N;i++){ const [x,y]=P[i], A=P[(i+N-1)%N], B=P[(i+1)%N], R=Array.isArray(r)?r[i]:r;
      const da=Math.hypot(A[0]-x,A[1]-y), db=Math.hypot(B[0]-x,B[1]-y), ra=Math.min(R,da/2)/da, rb=Math.min(R,db/2)/db, p0=[x+(A[0]-x)*ra,y+(A[1]-y)*ra], p1=[x+(B[0]-x)*rb,y+(B[1]-y)*rb];
      i?sh.lineTo(...p0):sh.moveTo(...p0); sh.quadraticCurveTo(x,y,...p1); } sh.closePath(); return sh; };
  const part=(sh,z,d,bv,m)=>{ const g=ext(sh,d,bv); g.translate(0,0,z-d-bv); return mesh(g,m,spin); };   // front face at z
  // the same, but deep: dHub front to back by the hub, dRim out by the rim (the wheel is dished — the spokes run back to
  // the column — so from the seat you look down on their top faces, the brown band above the panels in the photo)
  // lift: the top edge at the back rises this much by the hub (the spoke's top face slopes up as it runs back into the hub)
  const deep=(sh,z,dHub,dRim,bv,m,lift=0)=>{ const g=ext(sh,.01,bv), p=g.attributes.position;
    for(let i=0;i<p.count;i++) if(p.getZ(i)<=1e-4){ const h=1-clamp((Math.abs(p.getX(i))-.08)/.11,0,1);
      p.setZ(i,p.getZ(i)-(lerp(dRim,dHub,h)-.01)); if(p.getY(i)>0) p.setY(i,p.getY(i)+lift*h); }
    g.computeVertexNormals(); g.translate(0,0,z-.01-bv); return mesh(g,m,spin); };
  // the hub behind the pad (dark), deep back toward the column; only its top shows, above the pad
  deep(poly([[-.0838,.0500],[.0829,.0500],[.0830,-.0560],[-.0840,-.0560]],1,.02),-.024,.06,.06,.003,dk);
  for(const s of [-1,1]){
    // the spoke itself (tan): short at the hub, deeper toward the rim; deep back to the column by the hub, shallow at the rim
    deep(poly([[-.0811,.0313],[-.1867,.0283],[-.1978,-.0626],[-.0836,-.0388]],s,.006),-.019,.06,.012,.002,tan,.012);
    // chrome frame round the black touch panel, its bottom edge slanting down toward the rim
    { const f=poly([[-.0878,.0248],[-.1883,.0248],[-.1939,-.0436],[-.1744,-.0531],[-.0899,-.0304]],s,[.008,.006,.008,.004,.012]);
      f.holes.push(poly([[-.0919,.0211],[-.1847,.0211],[-.1897,-.0417],[-.1723,-.0487],[-.0938,-.0262]],s,[.006,.004,.006,.003,.01]));
      part(f,-.0145,.002,.0012,chrome);
      part(poly([[-.0919,.0211],[-.1847,.0211],[-.1897,-.0417],[-.1723,-.0487],[-.0938,-.0262]],s,[.006,.004,.006,.003,.01]),-.0165,.002,0,gloss); }
    { const T=canvasTex(128,128), x=T.x; x.clearRect(0,0,128,128); x.strokeStyle=x.fillStyle='#53c4ec'; x.lineWidth=9; x.beginPath(); x.roundRect?x.roundRect(24,40,72,48,12):x.rect(24,40,72,48); x.stroke();
      const ic=mesh(new THREE.PlaneGeometry(.022,.022),new THREE.MeshBasicMaterial({map:T.t,transparent:true}),spin,false,false); ic.position.set(s*-0.1148,-0.0056,-.0162);
      const dot=mesh(new THREE.CircleGeometry(.0028,16),new THREE.MeshBasicMaterial({color:0x53c4ec}),spin,false,false); dot.position.set(s*-0.1022,0.0094,-.0162); }
    // tan under the panel, one piece with the rim: a fillet. Each cross-section starts on the rim's own surface (60° round
    // from its inner side toward you), leaves it along the rim's own slope, and curves back to the spoke's depth at the
    // chrome frame's bottom edge or the free edge (G: corner -> along the chrome -> round the hub corner, tucked just
    // behind the pad's edge so no kink shows -> down the free edge to the rim). Same slope where they meet = no crease: the rim and the spoke read as one piece of leather.
    { const hw=.19-W.rim, hh=.1785-W.rim, rr=W.rim, SZ=1.9, f0=60*DEG, zS=-.0185;
      const ctr=t=>new V3(-s*hw*Math.pow(Math.abs(Math.cos(t)),2/3),-hh*Math.pow(Math.abs(Math.sin(t)),2/3),0);   // rim centre line, lower quarter (n 3.0)
      const t0=Math.asin(Math.pow(.05/hh,1.5)), t1=Math.asin(Math.pow(.123/hh,1.5));
      const G=new THREE.CatmullRomCurve3([[-.165,-.0525],[-.1320,-.0432],[-.0960,-.0338],[-.0745,-.0372],[-.0745,-.0500],[-.0980,-.0590],[-.1330,-.0746],[-.1493,-.0970],[-.1560,-.1120]].map(([x,y])=>new V3(s*x,y,zS)));
      const sec=v=>{ const t=lerp(t0,t1,v), C=ctr(t), dC=ctr(t+.001).sub(ctr(t-.001)), inw=new V3(-dC.y,dC.x,0).normalize(); if(inw.dot(C)>0) inw.negate();
        const P0=C.clone().addScaledVector(inw,rr*Math.cos(f0)); P0.z=SZ*rr*Math.sin(f0);
        const T0=inw.clone().multiplyScalar(Math.sin(f0)).add(new V3(0,0,-SZ*Math.cos(f0))).normalize(), P1=G.getPoint(v), L=P0.distanceTo(P1);
        const T1=P1.clone().sub(P0).setZ(0).normalize();
        return u=>{ const u2=u*u, u3=u2*u; return P0.clone().multiplyScalar(2*u3-3*u2+1).addScaledVector(T0,(u3-2*u2+u)*L*.9).addScaledVector(P1,-2*u3+3*u2).addScaledVector(T1,(u3-u2)*L*.9); }; };
      const S=[]; for(let k=0;k<=56;k++) S.push(sec(k/56));
      mesh(mUV(grid(20,56,(u,v)=>{ const p=S[Math.round(v*56)](u); return [p.x,p.y,p.z]; })),tan,spin);
      const E=[]; for(let k=0;k<=40;k++){ const p=G.getPoint(lerp(4.6/8,1,k/40)); p.z-=.0025; E.push(p); }             // the rounded free edge
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(E),48,.0028,8,false),tan,spin); }
  }
  // pad: wide flat top, the sides drawing in a little to a rounded bottom; the oval low on it
  part(poly([[-.0701,.0479],[.0692,.0479],[.0685,-.0799],[-.0694,-.0799]],1,[.022,.022,.036,.036]),-.004,.024,.004,dk);   // a slim bevel: no thick border round it
  const bT=canvasTex(256,128), x=bT.x, gg=x.createLinearGradient(0,0,0,128); gg.addColorStop(0,'#3d6fc4'); gg.addColorStop(.5,'#123a8a'); gg.addColorStop(1,'#0a2560');
  x.clearRect(0,0,256,128); x.fillStyle='#d9dde2'; x.beginPath(); x.ellipse(128,64,124,60,0,0,7); x.fill(); x.fillStyle=gg; x.beginPath(); x.ellipse(128,64,112,50,0,0,7); x.fill();
  const b=mesh(new THREE.PlaneGeometry(.064,.026),new THREE.MeshBasicMaterial({map:bT.t,transparent:true}),spin,false,false); b.position.set(0,-0.0051,-.0028);
}
function perfLeather(){ const T=canvasTex(256,256), x=T.x; x.fillStyle='#808080'; x.fillRect(0,0,256,256);
  x.fillStyle='#3a3a3a'; for(let i=0;i<16;i++) for(let j=0;j<16;j++){ x.beginPath(); x.arc(8+i*16+(j%2)*8,8+j*16,3.2,0,7); x.fill(); }   // the little holes
  T.t.wrapS=T.t.wrapT=THREE.RepeatWrapping; T.t.repeat.set(60,3);
  return M({color:0x161618,roughness:.55,bumpMap:T.t,bumpScale:.0012,normalMap:rep(textures().leather,24,1),normalScale:new THREE.Vector2(.4,.4)}); }
function stWheel(spin,W){
  const pad=M({color:0x17181a,roughness:.6,normalMap:rep(textures().leather,10,10),normalScale:new THREE.Vector2(.12,.12)});
  const sat=M({color:0xc4c9cf,metalness:.9,roughness:.28,env:1.4}), gloss=M({color:0x0b0b0c,roughness:.22,metalness:.15});
  // the airbag pad: a rounded trapezoid, wider at the top, domed
  { const sh=new THREE.Shape(), tw=.078, bw=.062, ty=.05, by=-.068, r=.024;
    sh.moveTo(-tw+r,ty); sh.lineTo(tw-r,ty); sh.quadraticCurveTo(tw,ty,tw,ty-r); sh.lineTo(bw,by+r); sh.quadraticCurveTo(bw,by,bw-r,by);
    sh.lineTo(-bw+r,by); sh.quadraticCurveTo(-bw,by,-bw,by+r); sh.lineTo(-tw,ty-r); sh.quadraticCurveTo(-tw,ty,-tw+r,ty);
    const g=new THREE.ExtrudeGeometry(sh,{depth:.025,bevelEnabled:true,bevelThickness:.012,bevelSize:.01,bevelSegments:5,curveSegments:10}); g.translate(0,0,-.037);
    mesh(g,pad,spin);
    const bT=canvasTex(256,128), x=bT.x, gr=x.createLinearGradient(0,0,0,128); gr.addColorStop(0,'#3d6fc4'); gr.addColorStop(.5,'#123a8a'); gr.addColorStop(1,'#0a2560');   // plain blue oval (no lettering)
    x.clearRect(0,0,256,128); x.fillStyle='#d9dde2'; x.beginPath(); x.ellipse(128,64,124,60,0,0,7); x.fill(); x.fillStyle=gr; x.beginPath(); x.ellipse(128,64,112,50,0,0,7); x.fill();
    x.fillStyle='rgba(255,255,255,.18)'; x.beginPath(); x.ellipse(128,44,96,22,0,0,7); x.fill();
    const b=mesh(new THREE.PlaneGeometry(.06,.03),new THREE.MeshBasicMaterial({map:bT.t,transparent:true}),spin,false,false); b.position.set(0,-.008,.0012); }
  // side spokes with button panels
  for(const s of [-1,1]){
    const arm=mesh(rbox(.11,.06,.024,.01,.022),pad,spin); arm.position.set(s*.118,-.012,-.022); arm.rotation.z=s*-.10;
    const T=canvasTex(256,192), x=T.x; x.fillStyle='#0b0b0c'; x.fillRect(0,0,256,192);
    const key=(X,Y,w,h,t)=>{ x.fillStyle='#17181b'; x.beginPath(); x.roundRect?x.roundRect(X,Y,w,h,10):x.rect(X,Y,w,h); x.fill(); x.strokeStyle='#050505'; x.lineWidth=4; x.stroke();
      x.fillStyle='#c4c8cd'; x.font='600 30px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(t,X+w/2,Y+h/2+1); };
    if(s<0){ key(20,20,100,70,'◁'); key(136,20,100,70,'▷'); key(20,102,100,70,'⊝'); key(136,102,100,70,'⊕'); }   // cruise / lane keys
    else { key(20,20,70,70,'▲'); key(98,20,70,70,'OK'); key(176,20,60,70,'≡'); key(20,102,70,70,'▼'); key(98,102,70,70,'↩'); key(176,102,60,70,'✆'); }   // menu keys
    const pn=mesh(new THREE.PlaneGeometry(.064,.048),new THREE.MeshBasicMaterial({map:T.t}),spin,false,false); pn.position.set(s*.118,-.010,-.0095); pn.rotation.z=s*-.10;
    const pb=mesh(rbox(.07,.054,.004,.0015,.008),gloss,spin); pb.position.set(s*.118,-.010,-.0115); pb.rotation.z=s*-.10;
    // the silver frame along each panel's lower and outer edges
    mesh(bar([[s*.085,-.040,-.009],[s*.15,-.046,-.009],[s*.158,-.03,-.009],[s*.156,.012,-.009]],.004,.003,[0,0,1],24,6),sat,spin); }
  // lower spoke: silver sides round an open trapezoid, a dark bottom plate with the ST badge
  for(const s of [-1,1]) mesh(bar([[s*.045,-.066,-.018],[s*.05,-.11,-.016],[s*.048,-W.r+.02,-.012]],[.014,.012],.008,[0,0,1],12,6),sat,spin);
  const plate=mesh(rbox(.11,.026,.012,.004,.01),pad,spin); plate.position.set(0,-W.r+.012,-.012);
  const sv=mesh(new THREE.BoxGeometry(.1,.004,.006),sat,spin); sv.position.set(0,-W.r+.026,-.01);
  const T=canvasTex(128,64), x=T.x; x.clearRect(0,0,128,64); x.font='italic 900 44px Arial,system-ui'; x.textAlign='center'; x.textBaseline='middle';
  x.fillStyle='#c9ced4'; x.fillText('ST',66,35); x.fillStyle='#d0202e'; x.fillText('ST',64,33);
  const bd=mesh(new THREE.PlaneGeometry(.034,.017),new THREE.MeshBasicMaterial({map:T.t,transparent:true}),spin,false,false); bd.position.set(0,-W.r+.012,-.0055);
}

/* ---------- instruments ---------- */
// modern digital cluster / panoramic display / centre screen: canvases redrawn ~15 times a second
function screenMesh(G,c,w,h,tilt,px,eye){ const T=canvasTex(px,Math.round(px*h/w),true);
  const m=new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}); const s=mesh(new THREE.PlaneGeometry(w,h),m,null,false,false);
  const grp=new THREE.Group(); grp.position.set(c[0],c[1],c[2]); G.add(grp); grp.add(s);
  if(eye) grp.lookAt(new V3(...eye)); else grp.rotation.x=-(tilt||0)*DEG;
  const bez=mesh(rbox(w+.014,h+.014,.012,.003,.006),M({color:0x060607,roughness:.15,metalness:.2}),grp); bez.position.z=-.0068;
  const gl=mesh(new THREE.PlaneGeometry(w,h),M({color:0x000000,roughness:.06,metalness:1,transparent:true,opacity:.18,depthWrite:false,env:1.3}),grp,false,false); gl.position.z=.0012;
  return {T,m,grp,w:T.c.width,h:T.c.height}; }

function roundGauge(G,P,c,r,kind){ // classic: black face, white marks, orange needle, chrome bezel, deep pod
  const grp=new THREE.Group(); grp.position.set(...c); G.add(grp); grp.lookAt(new V3(...P.eye));
  const T=canvasTex(512,512), x=T.x; drawClassicFace(x,kind,P);
  const face=mesh(new THREE.CircleGeometry(r,48),new THREE.MeshStandardMaterial({map:T.t,emissiveMap:T.t,emissive:0xffffff,emissiveIntensity:.2,roughness:.7}),grp,false,false); face.position.z=-.014;
  { const pod=mesh(new THREE.CylinderGeometry(r*1.04,r*1.04,.026,40,1,true),M({color:0x050505,roughness:.9}),grp,false,false); pod.rotation.x=Math.PI/2; pod.position.z=-.001; }
  const bez=mesh(new THREE.TorusGeometry(r*1.06,.0045,10,48),M({color:0xc9cdd2,metalness:1,roughness:.16,out:true,env:.8}),grp); bez.position.z=.012;
  const nm=new THREE.MeshStandardMaterial({color:0xff6a1a,emissive:0xff4a0a,emissiveIntensity:.25,roughness:.4});
  const needle=new THREE.Group(); needle.position.z=-.011; grp.add(needle);
  const ng=new THREE.BufferGeometry(); ng.setAttribute('position',new THREE.Float32BufferAttribute([-.0022,-r*.18,0,.0022,-r*.18,0,.0007,r*.86,0, -.0022,-r*.18,0,.0007,r*.86,0,-.0007,r*.86,0],3)); ng.computeVertexNormals();
  mesh(ng,nm,needle,false,false); const cap=mesh(new THREE.CircleGeometry(r*.09,20),new THREE.MeshStandardMaterial({color:0x111111,roughness:.3,metalness:.5}),needle,false); cap.position.z=.001;
  if(kind==='combo'){ const n2=new THREE.Group(); n2.position.z=-.0105; grp.add(n2); const g2=mesh(new THREE.BoxGeometry(.0026,r*.62,.001),nm,n2,false); g2.position.y=r*.31; needle.userData.min=n2; }
  const lens=mesh(new THREE.CircleGeometry(r*1.02,40),M({color:0x000000,metalness:1,roughness:.05,transparent:true,opacity:.22,depthWrite:false,out:true}),grp,false,false); lens.position.z=.008;
  return {needle,face,nm,kind}; }
function drawClassicFace(x,kind,P){ const W=512,c=256; x.fillStyle='#0b0b0b'; x.fillRect(0,0,W,W);
  const g=x.createRadialGradient(c,c,40,c,c,256); g.addColorStop(0,'#151515'); g.addColorStop(1,'#050505'); x.fillStyle=g; x.beginPath(); x.arc(c,c,256,0,7); x.fill();
  x.strokeStyle='#e9e6dc'; x.fillStyle='#e9e6dc'; x.textAlign='center'; x.textBaseline='middle';
  const arc=(a0,a1,n,maj,lab,Rr)=>{ for(let i=0;i<=n;i++){ const a=(a0+(a1-a0)*i/n-90)*DEG, mj=i%maj===0, r1=Rr, r2=Rr-(mj?34:18);
      x.lineWidth=mj?6:3; x.beginPath(); x.moveTo(c+Math.cos(a)*r1,c+Math.sin(a)*r1); x.lineTo(c+Math.cos(a)*r2,c+Math.sin(a)*r2); x.stroke();
      if(mj&&lab){ const t=lab(i/maj); if(t!=null){ x.font='600 46px "Helvetica Neue",Arial,sans-serif'; x.fillText(t,c+Math.cos(a)*(Rr-74),c+Math.sin(a)*(Rr-74)); } } } };
  if(kind==='speed'){ arc(-135,135,28,2,i=>String(i*10),236); x.font='600 26px Arial'; x.fillText('MPH',c,c+92);
    x.fillStyle='#111'; x.fillRect(c-58,c+120,116,34); x.fillStyle='#ddd'; x.font='600 26px "Courier New",monospace'; x.fillText('0 4 7 1 2',c,c+138); }
  else if(kind==='tach'){ arc(-135,135,32,4,i=>String(i),236); x.strokeStyle='#d8341f'; x.lineWidth=14; x.beginPath(); x.arc(c,c,229,(-135+270*(P.red/8)-90)*DEG,(135-90)*DEG); x.stroke();
    x.fillStyle='#e9e6dc'; x.font='600 24px Arial'; x.fillText('RPM',c,c+80); x.font='500 20px Arial'; x.fillText('x1000',c,c+108); }
  else { // clock with fuel and temp sub-scales
    for(let i=0;i<60;i++){ const a=(i*6-90)*DEG, mj=i%5===0; x.lineWidth=mj?6:2; x.beginPath(); x.moveTo(c+Math.cos(a)*236,c+Math.sin(a)*236); x.lineTo(c+Math.cos(a)*(mj?204:222),c+Math.sin(a)*(mj?204:222)); x.stroke(); }
    x.font='600 22px Arial'; x.fillText('E',c-118,c+88); x.fillText('F',c-62,c+138); x.fillText('C',c+62,c+138); x.fillText('H',c+118,c+88);
    x.lineWidth=4; x.beginPath(); x.arc(c-60,c+60,70,.55*Math.PI,1.05*Math.PI); x.stroke(); x.beginPath(); x.arc(c+60,c+60,70,-.05*Math.PI,.45*Math.PI); x.stroke();
    x.font='600 20px Arial'; x.fillText('FUEL',c-96,c+40); x.fillText('TEMP',c+96,c+40); }
}

/* ---------- dashboards ---------- */
function loftDash(G,P,mat,x0,x1,prof,mod){ const sp=new THREE.SplineCurve(prof.map(p=>new THREE.Vector2(p[1],p[0])));
  return mesh(grid(60,40,(u,v)=>{ const x=lerp(x0,x1,u), q=sp.getPoint(v), o=mod?mod(x,v):[0,0]; return [x,q.y+o[1],q.x+o[0]]; }),mat,G); }
function dashModern(G,P,parts){
  const T=textures(), lux=P.style==='lux';
  const upM=M({color:P.col.top,roughness:.72,normalMap:rep(lux?T.leather:T.grain,lux?30:14,lux?9:4),normalScale:new THREE.Vector2(lux?.25:.55,lux?.25:.55)});
  const loM=M({color:P.col.lower,roughness:lux?.58:.75,normalMap:rep(lux?T.leather:T.grain,lux?26:10,lux?10:4),normalScale:new THREE.Vector2(lux?.22:.5,lux?.22:.5)});
  const xd=P.door+.005, end=x=>.10*sstep(.55,1,Math.abs(x)/xd);       // the ends sweep back into the doors
  const rec=x=>lux||!P.cluster?0:sstep(.24,.20,Math.abs(x-P.cluster.c[0]));     // the sport cluster sits in a recess under its brow
  loftDash(G,P,upM,-xd,xd,P.dash.slice(0,5),(x,v)=>[end(x)*sstep(.2,.6,v)-.095*rec(x)*sstep(.55,.9,v),0]);
  loftDash(G,P,loM,-xd,xd,P.dash.slice(4),(x,v)=>[end(x)-.095*rec(x)*(1-sstep(0,.4,v)),0]);
  // accent strip across the dash face (brushed metal / wood) with a chrome or red pinstripe
  const ac=P.col.accent==='wood'?M({map:rep(T.ash,2,1),roughness:.35,clearcoat:.8,clearcoatRoughness:.1}):M({map:rep(T.alu,3,1),metalness:.85,roughness:.34,color:0xb8bcc2});
  const sp=new THREE.SplineCurve(P.dash.map(p=>new THREE.Vector2(p[1],p[0]))), a=sp.getPoint(lux?.55:.62), b=sp.getPoint(lux?.67:.68);
  if(!P.ex&&!P.xp) mesh(grid(60,4,(u,v)=>{ const x=lerp(-xd+.04,xd-.04,u), q=a.clone().lerp(b,v), o=.10*sstep(.55,1,Math.abs(x)/xd); return [x,q.y,q.x+o+.004]; }),ac,G);
  if(false){ const st=M({color:new THREE.Color(P.col.stitch).multiplyScalar(.7),roughness:.6}), q=sp.getPoint(.45); mesh(bar([[P.screen.c[0]+.2,q.y+.002,q.x+.006],[.45,q.y+.002,q.x+.006],[xd-.12,q.y+.002,q.x+.03]],.0018,.0018,[0,1,0],40,5),st,G,false); }
  // defroster slots near the glass
  { const vm=M({color:0x070707,roughness:.9}); for(const s of [-1,1]) for(let k=0;k<5;k++){ const v=mesh(new THREE.BoxGeometry(.16,.003,.006),vm,G,false); v.position.set(s*.32,lerp(P.dash[0][0],P.dash[1][0],.5)+.004,P.dash[0][1]+.05+k*.016); } }
  // vents: two in the middle beside the screen, one at each end
  const vent=(cx,cy,cz,w,h,rot)=>{ const g=new THREE.Group(); g.position.set(cx,cy,cz); g.rotation.set(rot[0]||0,rot[1]||0,0); G.add(g);
    if(P.ex){ ventEx(g,w,h); return; }
    if(P.xp){ ventXp(g,w,h); return; }
    mesh(rbox(w+.016,h+.016,.02,.004,.008),M({color:lux?0xb9b2a5:0x0d0d0e,metalness:lux?.9:.2,roughness:lux?.25:.4}),g);
    if(!lux){ const ch=M({color:0xd5dade,metalness:1,roughness:.2,env:1.5});
      for(const yy of [-1,1]) mesh(new THREE.BoxGeometry(w+.01,.003,.004),ch,g,false).position.set(0,yy*(h/2+.006),.011);
      for(const xx of [-1,1]) mesh(new THREE.BoxGeometry(.003,h+.012,.004),ch,g,false).position.set(xx*(w/2+.006),0,.011);
      const lb=mesh(rbox(w*.9,.008,.008,.002,.003),ch,g); lb.position.set(0,0,.016); }
    const bk=mesh(new THREE.PlaneGeometry(w,h),M({color:0x020202,roughness:1}),g,false); bk.position.z=.006;
    for(let k=0;k<5;k++){ const s=mesh(new THREE.BoxGeometry(w-.006,.0035,.014),M({color:0x1a1a1b,roughness:.5,metalness:.3}),g); s.position.set(0,-h/2+(k+.5)*h/5,.008); s.rotation.x=-.25; } };
  const fz=(y)=>{ let best=P.dash[4][1]; for(let i=0;i<P.dash.length-1;i++){ const A=P.dash[i],B=P.dash[i+1]; if((A[0]-y)*(B[0]-y)<=0&&A[0]!==B[0]) best=lerp(A[1],B[1],(y-A[0])/(B[0]-A[0])); } return best; };
  const vy=P.ex?P.dash[4][0]-.025:P.dash[4][0]-.06, vw=P.ex?.125:lux?.12:.14, vh=P.ex?.066:lux?.055:.05;
  const ey=P.ex?0:P.xp?.38:.55, ew=P.xp?.075:vw, eh=P.xp?.15:vh, ey2=P.xp?P.screen.c[1]-.005:vy;
  vent(-xd+.13,ey2,fz(ey2)+.13,ew,eh,[0,ey]); vent(xd-.13,ey2,fz(ey2)+.13,ew,eh,[0,-ey]);   // Explorer: facing straight back (owner: "make the vents straight")
  if(P.ex){ for(const s of [-1,1]) vent(s*.215,vy,fz(vy)+.024,.17,vh,[0,0]); }     // the two big ones either side of the screen
  else if(P.xp){ const S=P.screen; for(const s of [-1,1]) vent(S.c[0]+s*(S.w/2+.074),S.c[1],S.c[2]-.012,.08,S.h-.004,[-S.tilt*DEG,0]); }   // owner 2026-11-22: the screen centred between them, all three flush in one plane (photo)
  else if(!lux){ for(const s of [-1,1]) vent(P.screen.c[0]+s*.23,vy-.035,fz(vy-.035)+.02,.15,.05,[0,0]); }
  else { for(const s of [-1,1]) vent(P.screen.c[0]+s*.24,vy-.02,fz(vy-.02)+.015,.11,.03,[0,0]); }
  // driver's cluster brow (sport) — Navigator's panoramic screen has its own hood
  if(!P.pano){ const C=P.cluster, bw=.21;
    const bh=(s)=>.042*(1-Math.pow(Math.abs(s),4)), ty=P.dash[1][0]+.002, zb=C.c[2]+.085;
    mesh(grid(30,10,(u,v)=>{ const s=u*2-1; return [C.c[0]+s*bw,ty+bh(s)*sstep(0,.8,v)*(1-.15*v*v),lerp(P.dash[1][1]+.05,zb,v)]; }),upM,G);
    mesh(grid(30,3,(u,v)=>{ const s=u*2-1; return [C.c[0]+s*bw,ty+bh(s)*.85-.016*v,zb+.004*v]; }),upM,G);
    const back=mesh(rbox(C.w+.05,C.h+.07,.02,.005,.01),M({color:0x050505,roughness:.8}),G); back.position.set(C.c[0],C.c[1]+.005,C.c[2]); back.lookAt(new V3(...P.eye)); back.translateZ(-.016);
    parts.cluster=screenMesh(G,C.c,C.w,C.h,0,1024,P.eye); }
  else if(P.xp) panoXp(G,P,parts);
  else { const Pn=P.pano, len=Pn.x1-Pn.x0, n=48;
    const T2=canvasTex(2560,Math.round(2560*Pn.h/len*1.0),true), pm=new THREE.MeshBasicMaterial({map:T2.t,toneMapped:false,side:THREE.DoubleSide});
    const curve=(u)=>{ const x=lerp(Pn.x0,Pn.x1,u), zc=Pn.z+.06*Math.pow((x-P.eye[0]*.3)/.9,2); return [x,zc]; };
    const pg=grid(n,1,(u,v)=>{ const q=curve(u), t=Pn.tilt*DEG; return [q[0],Pn.y-Pn.h/2+v*Pn.h*Math.cos(t),q[1]+(v-.5)*Pn.h*Math.sin(t)]; });
    mesh(pg,pm,G,false,false); parts.pano={T:T2,m:pm,w:T2.c.width,h:T2.c.height};
    const hoodM=upM; mesh(grid(n,4,(u,v)=>{ const q=curve(u), t=Pn.tilt*DEG; return [q[0],Pn.y+Pn.h/2*Math.cos(t)+.006+.012*Math.sin(Math.PI*v),q[1]+Pn.h/2*Math.sin(t)-.02+v*.05]; }),hoodM,G);
    mesh(grid(n,2,(u,v)=>{ const q=curve(u), t=Pn.tilt*DEG; return [q[0],Pn.y-Pn.h/2-.004,q[1]-Pn.h/2*Math.sin(t)-.004-v*.03]; }),M({color:0x080808,roughness:.3}),G);
    const gl=mesh(grid(n,1,(u,v)=>{ const q=curve(u), t=Pn.tilt*DEG; return [q[0],Pn.y-Pn.h/2+v*Pn.h*Math.cos(t),q[1]+(v-.5)*Pn.h*Math.sin(t)+.0015]; }),M({color:0,metalness:1,roughness:.05,transparent:true,opacity:.16,depthWrite:false,env:1.3}),G,false,false); }
  parts.screen=screenMesh(G,P.screen.c,P.screen.w,P.screen.h,P.screen.tilt,1024,null);
  if(P.ex) explorerStack(G,P,parts,fz,xd,upM,loM);
  if(P.xp) expeditionDash(G,P,parts,fz,xd);
  // climate / hazard buttons row under the screen
  if(!P.ex&&!P.xp){ const by=P.screen.c[1]-P.screen.h/2-.05, bz=fz(by)+.012, row=new THREE.Group(); row.position.set(P.screen.c[0],by,bz); row.rotation.x=-.5; G.add(row);
    const plate=mesh(rbox(.30,.05,.012,.003,.008),M({color:lux?0x1a1715:0x0a0a0b,roughness:.18,metalness:.25}),row);
    if(!lux) for(const sx of [-1,1]){ const kn=mesh(new THREE.CylinderGeometry(.017,.018,.018,32),M({color:0xc3c8ce,metalness:1,roughness:.22,out:true}),row); kn.rotation.x=Math.PI/2; kn.position.set(sx*.175,0,.012); kn.material.userData.out=false; kn.material.envMap=ENV.inn; kn.material.envMapIntensity=1.5;
      const kc=mesh(new THREE.CylinderGeometry(.013,.013,.004,24),M({color:0x101112,roughness:.4}),row); kc.rotation.x=Math.PI/2; kc.position.set(sx*.175,0,.022); }
    const T3=canvasTex(512,96), x=T3.x; x.fillStyle=lux?'#1a1715':'#0a0a0b'; x.fillRect(0,0,512,96); x.fillStyle='#c9ced4'; x.font='600 26px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle';
    ['❄','A/C','▲','◢◣','✱','AUTO','≋'].forEach((t,i)=>x.fillText(t,40+i*72,48)); if(!lux){ x.fillStyle='#d01c24'; x.beginPath(); x.moveTo(256,22); x.lineTo(278,70); x.lineTo(234,70); x.closePath(); x.lineWidth=5; x.strokeStyle='#d01c24'; x.stroke(); }
    const lab=mesh(new THREE.PlaneGeometry(.29,.045),new THREE.MeshBasicMaterial({map:T3.t}),row,false,false); lab.position.z=.0065; parts.btns=lab.material; }
  // centre console with the gear selector (rotary dial / piano-key buttons) and armrest
  if(P.xp) consoleXp(G,P,T,loM,parts.shelf); else
  { const cm=M({color:P.col.top,roughness:.45,normalMap:rep(T.grain,4,6),normalScale:new THREE.Vector2(.4,.4)}), cx=0;
    const zc0=P.dash[P.dash.length-1][1]-.03, zc1=P.eye[2]+.45;
    mesh(grid(10,10,(u,v)=>{ const s=u*2-1, z=lerp(zc0,zc1,v); return [cx+s*.15,.62+.03*(1-s*s)-.06*v+(v<.15?.12*(1-v/.15):0),z]; }),cm,G);
    for(const s of [-1,1]) mesh(grid(2,8,(u,v)=>[cx+s*.155,lerp(.34,.64-.06*v,u),lerp(zc0,zc1,v)]),loM,G);
    const ar=mesh(rbox(.2,.07,.32,.03,.05),M({color:P.col.lower,roughness:.6,normalMap:rep(T.leather,3,4)}),G); ar.position.set(cx,.66,zc1-.18);
    if(!lux){ const dial=mesh(new THREE.CylinderGeometry(.034,.036,.03,40),M({map:rep(T.alu,2,1),metalness:.9,roughness:.25}),G); dial.position.set(cx+(P.ex?-.05:0),.66,zc0+.17);
      const ring=mesh(new THREE.TorusGeometry(.04,.003,8,40),M({color:0x111,roughness:.3}),G); ring.position.set(cx+(P.ex?-.05:0),.651,zc0+.17); ring.rotation.x=Math.PI/2;
      const pr=canvasTex(256,64); pr.x.fillStyle='#0a0a0b'; pr.x.fillRect(0,0,256,64); pr.x.font='700 34px system-ui'; pr.x.textAlign='center'; pr.x.textBaseline='middle'; ['P','R','N','D','S'].forEach((t,i)=>{ pr.x.fillStyle=i===3?'#ffffff':'#70757c'; pr.x.fillText(t,28+i*50,32); });
      const pl=mesh(new THREE.PlaneGeometry(.12,.03),new THREE.MeshBasicMaterial({map:pr.t}),G,false,false); pl.position.set(cx+(P.ex?-.05:0),.6505,zc0+.105); if(P.ex) pl.scale.set(.75,.75,1); pl.rotation.x=-Math.PI/2; parts.prnd={T:pr,cur:'D',m:pl.material}; }
    else { const pr=canvasTex(512,64); pr.x.fillStyle='#16130f'; pr.x.fillRect(0,0,512,64); pr.x.font='600 30px system-ui'; pr.x.textAlign='center'; pr.x.textBaseline='middle'; ['P','R','N','D','S'].forEach((t,i)=>{ pr.x.fillStyle=i===3?'#fff':'#a09c94'; pr.x.fillText(t,52+i*102,32); });
      const keys=mesh(rbox(.24,.03,.012,.003,.006),M({color:0xc8c2b6,metalness:.9,roughness:.22}),G); keys.position.set(P.screen.c[0],P.screen.c[1]-P.screen.h/2-.105,fz(P.screen.c[1]-P.screen.h/2-.105)+.01); keys.rotation.x=-.55;
      const pl=mesh(new THREE.PlaneGeometry(.23,.026),new THREE.MeshBasicMaterial({map:pr.t}),keys,false,false); pl.position.z=.0065; parts.prnd={T:pr,cur:'D',lux:true,m:pl.material}; } }
  // glovebox seam and passenger knee panel
}
// 2020-on Explorer (owner 2026-11-21, a photo of the real dash: "make the inside of the explorer look like this"):
// a stand-up 8" touchscreen on top of the dash with big chrome-ringed vents either side, a band of grey-brown wood across
// the whole dash under them, a centre stack of a storage cubby, the volume / tune knobs with the hazard button between,
// then the climate panel; silver trim down the stack and console, the rotary gear dial beside the cup holders, and a
// plain glovebox with its handle on the inboard side.
// Explorer vent (owner 2026-11-21: "make the vents look exactly like the picture"): a rounded-rectangle bright chrome
// surround, a deep black throat with thin horizontal slats, one chrome blade across the middle with a small chrome tab.
// Explorer vent (owner 2026-11-21, from a close-up of the real one): flat and widest across the top, sides tapering in,
// rounder bottom corners and the bottom edge bowed down; satin silver frame in a chunky dark pod, grey slats, a small tab.
function ventEx(g,w,h){
  const K=.80, sh=(W,H,e)=>{ const s=new THREE.Shape(), t=H/2, bt=-H/2, tw=W/2, bw=W/2*K, rt=Math.min(.006+e*.5,H*.2), rb=Math.min(.018+e,H*.42), bow=H*.10;
    s.moveTo(-tw+rt,t); s.lineTo(tw-rt,t); s.quadraticCurveTo(tw,t,tw-rt*(1-K)*.6,t-rt);
    s.lineTo(bw+rb*.25,bt+rb); s.quadraticCurveTo(bw,bt-bow*.2,bw-rb,bt-bow*.6);
    s.quadraticCurveTo(0,bt-bow*1.3,-bw+rb,bt-bow*.6);
    s.quadraticCurveTo(-bw,bt-bow*.2,-bw-rb*.25,bt+rb); s.lineTo(-tw+rt*(1-K)*.6,t-rt); s.quadraticCurveTo(-tw,t,-tw+rt,t); return s; };
  const satin=M({color:0xb4b8bd,metalness:.8,roughness:.34,emissive:0x141516,env:1.4});
  const pod=mesh(new THREE.ExtrudeGeometry(sh(w+.034,h+.034,.012),{depth:.012,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:4,curveSegments:12}),M({color:0x1b1c1e,roughness:.55,normalMap:rep(textures().grain,2,1),normalScale:new THREE.Vector2(.3,.3)}),g); pod.position.z=-.010;
  const ring=sh(w+.010,h+.010,.004); ring.holes.push(sh(w,h,0));
  const bz=mesh(new THREE.ExtrudeGeometry(ring,{depth:.004,bevelEnabled:true,bevelThickness:.0015,bevelSize:.0012,bevelSegments:3,curveSegments:12}),satin,g); bz.position.z=.007;
  const throat=mesh(new THREE.ShapeGeometry(sh(w,h,0),12),M({color:0x020202,roughness:1}),g,false); throat.position.z=-.006;
  const slatM=M({color:0x3a3b3e,roughness:.4,metalness:.3});
  const n=6; for(let k=0;k<n;k++){ const f=(k+.5)/n, y=-h/2+f*h, ww=w*lerp(K,1,f)-(k===0?.02:.006);
    const sl=mesh(new THREE.BoxGeometry(ww,.0024,.014),slatM,g); sl.position.set(0,y,.002); sl.rotation.x=-.15; }
  const tab=mesh(rbox(.02,.009,.008,.003,.004),satin,g); tab.position.set(0,-h/n*.5,.011);
}
function ventXp(g,w,h){
  const ch=M({color:0xe6e9ec,metalness:.6,roughness:.2,env:1.8});
  const sh=(W,H,R)=>{ const s=new THREE.Shape(), x=-W/2, y=-H/2; s.moveTo(x+R,y); s.lineTo(x+W-R,y); s.quadraticCurveTo(x+W,y,x+W,y+R); s.lineTo(x+W,y+H-R); s.quadraticCurveTo(x+W,y+H,x+W-R,y+H); s.lineTo(x+R,y+H); s.quadraticCurveTo(x,y+H,x,y+H-R); s.lineTo(x,y+R); s.quadraticCurveTo(x,y,x+R,y); return s; };
  const ring=sh(w+.018,h+.018,.016); ring.holes.push(sh(w,h,.01));
  mesh(new THREE.ExtrudeGeometry(ring,{depth:.008,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:3,curveSegments:8}),ch,g).position.z=.004;   // chrome frame
  mesh(new THREE.ShapeGeometry(sh(w,h,.01),8),M({color:0x020202,roughness:1}),g,false).position.z=-.004;
  for(let k=0;k<7;k++){ const s=mesh(new THREE.BoxGeometry(.003,h-.008,.016),M({color:0x1c1d1f,roughness:.45,metalness:.3}),g); s.position.set(-w/2+(k+.5)*w/7,0,.002); s.rotation.y=.25; }   // vertical slats
  const tab=mesh(rbox(.008,.03,.008,.002,.003),ch,g); tab.position.set(0,0,.012); }
// the Expedition's dash furniture (owner's photos): the silver-framed centre screen, the satin band across the dash and down
// round the centre stack (with a dark recessed panel for the dial and keys), the glovebox line
function expeditionDash(G,P,parts,fz,xd){
  const sat=M({map:rep(textures().alu,4,1),color:0xe2e6ea,metalness:.55,roughness:.32,env:1.6}), S=P.screen;
  { const f=new THREE.Group(); f.position.set(S.c[0],S.c[1],S.c[2]); f.rotation.x=-S.tilt*DEG; G.add(f);
    const bz=mesh(rbox(S.w+.03,S.h+.03,.03,.008,.012),sat,f); bz.position.z=-.022;                       // silver frame round the screen
    const bk=mesh(rbox(S.w+.012,S.h+.012,.03,.004,.008),M({color:0x060607,roughness:.3}),f); bk.position.z=-.0175; }   // behind the screen (it sat 3 mm in front and hid it)
  // owner 2026-11-22 (photo): the controls sit on a shelf under the screen — a flat panel standing out from the dash with a
  // slight downward slope toward you, the gear dial standing up out of it — and the satin band runs across the dash just
  // under the screen and vents, then curves down and wraps round the shelf's front lip
  const yb=S.c[1]-S.h/2*Math.cos(S.tilt*DEG)-.022, ys=yb-.042, zs0=fz(ys), SD=.15, SW=S.w+.035, zsF=zs0+SD, sx=S.w/2+.11, P2=[];
  const bandZ=(x,y)=>fz(y)+.016+.10*sstep(.55,1,Math.abs(x)/xd);
  const cx=S.c[0];
  for(const x of [-xd+.05,-.55,cx-sx-.05,cx-sx]) P2.push([x,yb,bandZ(x,yb)]);
  P2.push([cx-sx+.035,yb-.022,bandZ(0,yb)+.035],[cx-SW/2-.012,ys-.026,zsF-.03],[cx-SW/2+.02,ys-.03,zsF+.004],[cx+SW/2-.02,ys-.03,zsF+.004],[cx+SW/2+.012,ys-.026,zsF-.03],[cx+sx-.035,yb-.022,bandZ(0,yb)+.035]);
  for(const x of [cx+sx,cx+sx+.05,.55,xd-.05]) P2.push([x,yb,bandZ(x,yb)]);
  mesh(bar(P2,.018,.008,[0,0,1],140,6),sat,G);
  // the engraved dark grey trim band right across the dash under the screen (photo)
  { const y0=yb+.008, y1=S.c[1]-S.h/2-.008, xa=-xd+.06, xb=xd-.05;
    mesh(grid(80,3,(u,v)=>{ const x=lerp(xa,xb,u), y=lerp(y0,y1,v); return [x,y,fz(y)+.010+.10*sstep(.55,1,Math.abs(x)/xd)]; }),xpTrimMat(xb-xa,y1-y0),G); }
  // the round engine start button between the wheel and the left vent (photo)
  { const y=S.c[1]+.058, b=new THREE.Group(); b.position.set(S.c[0]-S.w/2-.148,y,fz(y)+.018); G.add(b); b.lookAt(new V3(...P.eye));
    const T=canvasTex(128,128), x=T.x, gg=x.createRadialGradient(64,56,8,64,64,64); gg.addColorStop(0,'#2a2c30'); gg.addColorStop(1,'#0c0d0f'); x.fillStyle=gg; x.fillRect(0,0,128,128);
    x.fillStyle='#d6dadf'; x.textAlign='center'; x.textBaseline='middle'; x.font='700 17px system-ui,Arial'; x.fillText('ENGINE',64,52); x.fillText('START',64,72); x.font='600 13px system-ui,Arial'; x.fillText('STOP',64,90);
    mesh(new THREE.TorusGeometry(.0165,.0028,10,40),M({color:0xdfe3e7,metalness:.9,roughness:.18,env:1.8}),b);
    mesh(new THREE.CircleGeometry(.0155,40),M({map:T.t,roughness:.35,metalness:.2}),b).position.z=.001;
    const cup=mesh(new THREE.CylinderGeometry(.021,.021,.012,40,1,true),M({color:0x111214,roughness:.4}),b); cup.rotation.x=Math.PI/2; cup.position.z=-.004;
    const tk=mesh(new THREE.CylinderGeometry(.024,.024,.02,20),new THREE.MeshBasicMaterial({visible:false}),b,false,false); tk.rotation.x=Math.PI/2; CK.startKeys.push(tk); }   // tap it to start / stop the engine (owner 2026-11-22)
  // the hood over the column behind the wheel (photo): a dark arch from the dash face back toward the wheel, with the
  // driver-watch camera in a small gloss pod on its lip — what you see through the top of the wheel
  { const Wc=P.wheel.c, hx=Wc[0], yc=Wc[1]-.045, R=.165, Rh=.125, zb=fz(yc+.09)-.025, zf=Wc[2]-.165, hm=M({color:0x151618,roughness:.6,normalMap:rep(textures().grain,3,2),normalScale:new THREE.Vector2(.3,.3)});
    const arch=(u,v,k)=>{ const a=(u*2-1)*1.32, z=lerp(zb,zf,v), q=1-.10*v; return [hx+Math.sin(a)*R*k*q,yc+Math.cos(a)*Rh*k*q-.015*v,z]; };
    mesh(grid(32,6,(u,v)=>arch(u,v,1)),hm,G);
    mesh(grid(32,6,(u,v)=>arch(u,v,.86)),M({color:0x0a0a0b,roughness:.85}),G);
    mesh(grid(32,1,(u,v)=>arch(u,1,lerp(.86,1,v))),hm,G);
    const cam=mesh(rbox(.036,.02,.016,.004,.006),M({color:0x050506,roughness:.12,metalness:.3,env:.9}),G); cam.position.set(hx,yc+Rh*.9-.015-.012,zf+.006); cam.rotation.x=-.25; }
  // the shelf: top face sloping ~10° down toward you, rounded front lip, sides tucked into the dash
  const SL=10*DEG, g=new THREE.Group(); g.position.set(S.c[0],ys,(zs0+zsF)/2); g.rotation.x=-(Math.PI/2-SL); G.add(g);   // local z = up off the shelf, local y = forward
  { const sh=mesh(rbox(SW,SD+.02,.045,.012,.03),M({color:0x17181a,roughness:.45,normalMap:rep(textures().grain,3,2),normalScale:new THREE.Vector2(.25,.25)}),g); sh.position.set(0,.01,-.0235);
    const top=mesh(rbox(SW-.016,SD-.012,.004,.0015,.022),M({color:0x101113,roughness:.35,metalness:.2,env:.7,normalMap:rep(textures().grain,4,2),normalScale:new THREE.Vector2(.15,.15)}),g); top.position.set(0,.004,-.003); }   // dark satin top (photo)
  parts.shelf={ys,zsF};   // the console comes right up under the shelf (consoleXp)
  // the controls on the shelf (owner 2026-11-22, "put all of the buttons and knobs under the screen" as in the photo):
  { g.updateMatrix();
    // photo: two keys on the left, the big chrome rotary dial (the gear selector, P R N D lit above it), a small volume
    // knob, then a row of climate keys ending in the hazard button
    const W2=.30, H2=W2*96/1024, T=canvasTex(1024,96), x=T.x, X2=X=>(X/1024-.5)*W2;
    x.fillStyle='#0c0d0f'; x.fillRect(0,0,1024,96);
    const key=(X,w,t)=>{ x.fillStyle='#1b1c1f'; x.beginPath(); x.roundRect?x.roundRect(X,22,w,52,10):x.rect(X,22,w,52); x.fill(); x.strokeStyle='#050505'; x.lineWidth=3; x.stroke();
      x.fillStyle='#c9cdd2'; x.font='600 '+(t.length>2?17:26)+'px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(t,X+w/2,49); };
    [['⏻',28],['⇵',106]].forEach(([t,X])=>key(X,64,t));
    [['❄',470],['A/C',552],['⊟',634],['⊞',716],['AUTO',798],['',880]].forEach(([t,X])=>key(X,72,t));
    x.strokeStyle='#d01c24'; x.lineWidth=5; x.beginPath(); x.moveTo(916,30); x.lineTo(936,66); x.lineTo(896,66); x.closePath(); x.stroke();   // red hazard triangle
    const face=mesh(new THREE.PlaneGeometry(W2,H2),new THREE.MeshBasicMaterial({map:T.t}),g,false,false); face.position.z=.001; parts.btns=face.material;
    hazKey(g,X2(916),(.5-48/96)*H2,.004,48/1024*W2,H2*.42);
    { const pk=mesh(new THREE.BoxGeometry(64/1024*W2+.006,H2*.7,.012),new THREE.MeshBasicMaterial({visible:false}),g,false,false); pk.position.set(X2(60),0,.004); CK.powerKeys.push(pk); }   // ⏻: tap target
    const plate=mesh(rbox(W2+.012,H2+.036,.004,.0015,.004),M({color:0x0b0b0c,roughness:.2,metalness:.2}),g); plate.position.set(0,.012,-.0025);   // tall enough for the gear letters over the dial
    const chrome=M({map:rep(textures().alu,2,1),color:0xe0e4e8,metalness:.75,roughness:.22,env:1.6});
    const knob=(xk,r,h)=>{ const k=mesh(new THREE.CylinderGeometry(r,r*1.04,h,48),chrome,g); k.rotation.x=Math.PI/2; k.position.set(xk,0,h/2);
      for(let i=0;i<24;i++){ const a=i/24*Math.PI*2, rib=mesh(new THREE.BoxGeometry(.0012,.0012,h*.7),chrome,g); rib.position.set(xk+Math.cos(a)*r*1.01,Math.sin(a)*r*1.01,h*.5); }   // knurled edge
      const top=mesh(new THREE.CylinderGeometry(r*.82,r*.82,.003,40),M({color:0x111214,roughness:.3}),g); top.rotation.x=Math.PI/2; top.position.set(xk,0,h+.001);
      const rg=mesh(new THREE.TorusGeometry(r*1.15,.0022,8,40),chrome,g); rg.position.set(xk,0,.002); };
    knob(X2(258),.022,.028); knob(X2(398),.012,.022);
    const pr=canvasTex(256,64), pl=mesh(new THREE.PlaneGeometry(.08,.02),new THREE.MeshBasicMaterial({map:pr.t}),g,false,false); pl.position.set(X2(258),H2/2+.0115,.0005);
    parts.prnd={T:pr,cur:'',m:pl.material}; } 
  // a stitched seam along the upper dash (photo): a fine groove with light grey stitches beside it
  { const T=canvasTex(1024,16), x=T.x; x.clearRect(0,0,1024,16); x.fillStyle='rgba(12,12,13,.9)'; x.fillRect(0,0,1024,4);
    x.fillStyle='#62656a'; for(let i=0;i<64;i++) x.fillRect(i*16+4,9,8,3); T.t.wrapS=THREE.RepeatWrapping;
    const ys=S.c[1]+S.h/2-.012, xa=-xd+.09, xb=xd-.09; T.t.repeat.set((xb-xa)/.0055/64,1);
    mesh(grid(120,1,(u,v)=>{ const x=lerp(xa,xb,u), y=ys-.0035+v*.007; return [x,y,fz(y)+.006+.10*sstep(.55,1,Math.abs(x)/xd)]; }),M({map:T.t,transparent:true,alphaTest:.4,roughness:.6}),G,false,false); }
  // glovebox seam on the passenger side
  const gm=M({color:0x0a0a0b,roughness:.9});
  mesh(grid(20,1,(u,v)=>{ const x=lerp(S.c[0]+sx+.06,xd-.12,u), y=ys-.10+(v-.5)*.0025; return [x,y,fz(y)+.004+.10*sstep(.55,1,x/xd)]; }),gm,G,false);
}
// Expedition displays (owner 2026-11-22, a photo of the 2025 dash: "make sure nothing overlaps other values on the
// display"). Every item has its own zone, and text is shrunk to fit its zone (fitText), so nothing can run into anything.
function fitText(x,t,X,Y,maxW,size,weight,align,num){ t=String(t); let s=size; const mn=num?6:Math.max(8,Math.round(size*.62)), f=()=>{ x.font=`${weight} ${s}px system-ui,"Helvetica Neue",Arial`; }; f();
  while(s>mn&&x.measureText(t).width>maxW){ s-=1; f(); }
  if(x.measureText(t).width>maxW){ while(t.length>1&&x.measureText(t+'…').width>maxW) t=t.slice(0,-1); t=t.trimEnd()+'…'; }   // still too long at the smallest readable size: trim it
  x.textAlign=align||'left'; x.fillText(t,X,Y); return s; }
// the 24" panoramic display (photo): a status line along the top; on the left the speed in a rounded pill with the gear
// letters under it, the turn arrows either side and the limit sign beyond; a card in the middle (next turn, or the street);
// the moving map on the right
// the town and county you're in, from the location line (game.js: "Town, County, State")
function townCounty(){ const e=document.getElementById('place'), t=e?e.textContent.trim():''; if(!t||/Locating/.test(t)) return {town:'',county:''};
  const p=t.split(',').map(s=>s.trim()); return {town:p[0]||'',county:p.length>2?p[1]:(/county|parish|borough/i.test(p[1]||'')?p[1]:'')}; }
function drawPanoXp(pn,d){ const x=pn.T.x, W=pn.w, H=pn.h, u=H/100;
  x.fillStyle='#05070b'; x.fillRect(0,0,W,H);
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#0d121a'); g.addColorStop(1,'#06080c'); x.fillStyle=g; x.fillRect(0,0,W,H);
  x.textBaseline='middle';
  // status line (top 14%)
  x.fillStyle='#9aa3ad'; fitText(x,(d.temp+(d.wx?'  ·  '+d.wx:'')).trim(),W*.02,H*.085,W*.30,Math.round(11*u),'500','left');
  fitText(x,d.time,W*.985,H*.085,W*.12,Math.round(11*u),'500','right');
  fitText(x,d.compass,W*.81,H*.085,W*.14,Math.round(11*u),'500','center');
  if(d.town){ x.fillStyle='#d6dce3'; fitText(x,d.town+(d.county?'  ·  '+d.county:''),W*.49,H*.085,W*.40,Math.round(12*u),'600','center'); x.fillStyle='#9aa3ad'; }   // the town and county (owner 2026-11-23)
  // speed pill (zone .15–.29 W)
  const pc=W*.22, pw=W*.13, ph=H*.50, py=H*.20; x.fillStyle='#1a2029'; rr(x,pc-pw/2,py,pw,ph,ph*.32); x.fill();
  x.strokeStyle='#2a323d'; x.lineWidth=Math.max(2,u*.8); x.stroke();
  x.fillStyle='#f2f4f7'; fitText(x,String(d.mph),pc,py+ph*.47,pw*.86,Math.round(40*u),'300','center',1);
  x.fillStyle='#8f98a3'; fitText(x,'mph',pc,py+ph*.86,pw*.5,Math.round(9*u),'500','center');
  // gear letters under the pill, the current one bright
  const L=['P','R','N','D'], gy=H*.84, gs=pw/4.6; L.forEach((t,i)=>{ x.fillStyle=t===d.gearL?'#ffffff':'#4c5560'; fitText(x,t,pc+(i-1.5)*gs,gy,gs*.9,Math.round(12*u),t===d.gearL?'700':'500','center'); });
  // turn arrows beside the pill, the limit sign at the far left
  if(d.bl) sigArrow(x,pc-pw/2-W*.03,py+ph*.47,Math.round(18*u),-1);
  if(d.br) sigArrow(x,pc+pw/2+W*.03,py+ph*.47,Math.round(18*u),1);
  if(d.limit){ const lw=W*.042, lh=H*.50, lx=W*.06-lw/2, ly=H*.22; x.fillStyle='#f4f4f2'; rr(x,lx,ly,lw,lh,u*2.5); x.fill(); x.strokeStyle='#111'; x.lineWidth=u*.7; x.stroke();
    x.fillStyle='#111'; fitText(x,'SPEED',lx+lw/2,ly+lh*.15,lw*.86,Math.round(6*u),'700','center'); fitText(x,'LIMIT',lx+lw/2,ly+lh*.29,lw*.86,Math.round(6*u),'700','center');
    fitText(x,String(d.limit),lx+lw/2,ly+lh*.66,lw*.86,Math.round(22*u),'800','center',1); }
  // middle card (zone .36–.62 W)
  const cx0=W*.36, cw=W*.26, cy0=H*.20, ch=H*.70; x.fillStyle='#121821'; rr(x,cx0,cy0,cw,ch,u*6); x.fill();
  if(d.nav){ x.fillStyle='#ffffff'; fitText(x,d.navArrow||'↑',cx0+cw*.13,cy0+ch*.45,cw*.18,Math.round(34*u),'600','center');
    fitText(x,d.navDist,cx0+cw*.27,cy0+ch*.30,cw*.68,Math.round(18*u),'600','left');
    x.fillStyle='#b8c0ca'; fitText(x,d.navStreet,cx0+cw*.27,cy0+ch*.58,cw*.68,Math.round(12*u),'400','left');
    x.fillStyle='#8f98a3'; fitText(x,d.eta,cx0+cw*.27,cy0+ch*.82,cw*.68,Math.round(10*u),'400','left'); }
  else { x.fillStyle='#e9edf2'; fitText(x,d.street||'—',cx0+cw*.06,cy0+ch*.36,cw*.88,Math.round(16*u),'600','left');
    x.fillStyle='#8f98a3'; fitText(x,'Trip '+d.trip+' mi',cx0+cw*.06,cy0+ch*.72,cw*.88,Math.round(11*u),'400','left'); }
  // map (zone .64–.985 W)
  const mx=W*.64, mw=W*.345, my=H*.20, mh=H*.74; x.save(); rr(x,mx,my,mw,mh,u*6); x.clip();
  drawMap(x,{x:mx,y:my,w:mw,h:mh,cx:mx+mw*.5,cy:my+mh*.68,s:(mh*.6)/160},{land:'#152030',edge:'#1d2a3c',road:'#4f5f75',route:'#3d8bff',arrow:'#ffffff',arrowEdge:'#3d8bff'});
  x.restore();
  pn.T.t.needsUpdate=true; }
// the 13.2" centre screen (photo): status bar; the map on the left; on the right a "now playing" card and a card with the
// street and the limit; along the bottom the dock with the climate temperatures at each end
function drawScreenXp(sc,d){ const x=sc.T.x, W=sc.w, H=sc.h, DH=Math.round(H*.12), TH=Math.round(H*.08);
  x.fillStyle='#0b0e13'; x.fillRect(0,0,W,H); x.textBaseline='middle';
  // status bar
  x.fillStyle='#c9d0d8'; fitText(x,d.time,18,TH/2,W*.2,Math.round(TH*.5),'500','left'); fitText(x,d.temp,W-18,TH/2,W*.2,Math.round(TH*.5),'500','right');
  // map (left 60%)
  const mx=10, my=TH, mw=Math.round(W*.58), mh=H-TH-DH-8; x.save(); rr(x,mx,my,mw,mh,14); x.clip();
  drawMap(x,{x:mx,y:my,w:mw,h:mh,cx:mx+mw*.5,cy:my+mh*.66,s:(mh*.55)/220},{land:'#141c28',edge:'#1c2634',road:'#4a5568',route:'#3d8bff',arrow:'#ffffff',arrowEdge:'#3d8bff'});
  x.fillStyle='rgba(8,11,16,.78)'; x.fillRect(mx,my+mh-50,mw,50); x.fillStyle='#fff';
  if(d.nav) fitText(x,(d.navArrow||'↑')+'  '+d.navDist+'  ·  '+d.navStreet,mx+14,my+mh-25,mw-28,24,'600','left');
  else fitText(x,d.street||'—',mx+14,my+mh-25,mw-28,24,'600','left');
  x.restore();
  // cards (right)
  const cx0=mx+mw+12, cw=W-cx0-10, c1=TH, h1=Math.round((H-TH-DH-20)*.52), c2=c1+h1+10, h2=H-DH-8-c2;
  x.fillStyle='#161c25'; rr(x,cx0,c1,cw,h1,14); x.fill(); rr(x,cx0,c2,cw,h2,14); x.fill();
  { const a=Math.round(h1*.56), ax=cx0+16, ay=c1+(h1-a)/2-8, gg=x.createLinearGradient(ax,ay,ax+a,ay+a); gg.addColorStop(0,'#3a6ea8'); gg.addColorStop(1,'#a24f7c');
    const mi=window.MUSIC&&MUSIC.info&&MUSIC.info();   /* what's playing (music.js), else the idle card */
    const im=mi&&mi.art?cover(mi.art):null;            // the album cover (owner 2026-11-23), else the music note
    if(im){ x.save(); rr(x,ax,ay,a,a,8); x.clip(); const r=im.naturalWidth/Math.max(1,im.naturalHeight);
      if(Math.abs(r-1)<.04) x.drawImage(im,ax,ay,a,a);                 // an album cover fills the square
      else { x.fillStyle='#0b0e13'; x.fillRect(ax,ay,a,a); const w=r>1?a*.94:a*.94*r, h=r>1?a*.94/r:a*.94; x.drawImage(im,ax+(a-w)/2,ay+(a-h)/2,w,h); }   // a logo fits inside
      x.restore(); }
    else { x.fillStyle=gg; rr(x,ax,ay,a,a,8); x.fill(); x.fillStyle='rgba(255,255,255,.85)'; fitText(x,'♪',ax+a/2,ay+a/2,a*.8,Math.round(a*.5),'400','center'); }
    x.fillStyle='#e9edf2'; fitText(x,mi?mi.title:'Radio',ax+a+14,ay+a*.32,cw-a-44,26,'600','left');
    x.fillStyle='#8f98a3'; fitText(x,mi?(mi.artist||(mi.live?'LIVE':'')):'Tap the screen for music',ax+a+14,ay+a*.72,cw-a-44,20,'400','left');
    x.fillStyle='#c9d0d8'; ['⏮',mi&&mi.playing?'⏸':'▶','⏭'].forEach((t,i)=>fitText(x,t,cx0+cw*(.3+i*.2),c1+h1-22,cw*.15,22,'400','center')); }
  { x.fillStyle='#8f98a3'; fitText(x,d.compass,cx0+16,c2+h2*.28,cw-32-(d.limit?60:0),20,'500','left');
    x.fillStyle='#e9edf2'; fitText(x,d.wx?d.wx:'',cx0+16,c2+h2*.66,cw-32-(d.limit?60:0),20,'400','left');
    if(d.limit){ const lw=48, lh=60, lx=cx0+cw-lw-14, ly=c2+(h2-lh)/2; x.fillStyle='#f4f4f2'; rr(x,lx,ly,lw,lh,6); x.fill();
      x.fillStyle='#111'; fitText(x,'LIMIT',lx+lw/2,ly+13,lw-6,11,'700','center'); fitText(x,String(d.limit),lx+lw/2,ly+40,lw-6,28,'800','center',1); } }
  // dock
  x.fillStyle='#10141a'; x.fillRect(0,H-DH,W,DH); x.fillStyle='#c9d0d8';
  fitText(x,'68°',22,H-DH/2,70,Math.round(DH*.45),'500','left'); fitText(x,'72°',W-22,H-DH/2,70,Math.round(DH*.45),'500','right');
  ['⌂','♪','✆','≋','❄','AUTO','✱'].forEach((t,i)=>{ x.fillStyle=t==='AUTO'?'#7fb2ff':'#9aa3ad'; fitText(x,t,W*(.22+i*.095),H-DH/2,W*.08,Math.round(DH*.42),'500','center'); });
  sc.T.t.needsUpdate=true; }
// the Expedition's panoramic display (photo): a slim gloss-black slab standing on the dash top from about the wheel's
// centre to above the middle of the centre screen, leaning back toward your eye — no hood over it
function panoXp(G,P,parts){ const Pn=P.pano, len=Pn.x1-Pn.x0, g=new THREE.Group(); g.position.set((Pn.x0+Pn.x1)/2,Pn.y,Pn.z); g.rotation.x=-Pn.tilt*DEG; G.add(g);
  const T2=canvasTex(2560,Math.round(2560*Pn.h/len),true), pm=new THREE.MeshBasicMaterial({map:T2.t,toneMapped:false});
  const slab=mesh(rbox(len+.018,Pn.h+.018,.022,.007,.014),M({color:0x09090a,roughness:.22,metalness:.25,env:.8}),g); slab.position.z=-.012;
  mesh(new THREE.PlaneGeometry(len,Pn.h),pm,g,false,false).position.z=.0002;
  mesh(new THREE.PlaneGeometry(len,Pn.h),M({color:0,metalness:1,roughness:.05,transparent:true,opacity:.14,depthWrite:false,env:1.3}),g,false,false).position.z=.0014;   // the glass
  const st=mesh(rbox(len*.55,.05,.03,.006,.012),M({color:0x121315,roughness:.5}),g); st.position.set(0,-Pn.h/2-.016,-.024);    // the foot down into the dash
  parts.pano={T:T2,m:pm,w:T2.c.width,h:T2.c.height}; }
// the dark grey trim with a fine engraved diamond pattern, across the dash under the screen and inside the chrome U (photo)
function xpTrimMat(lenX,lenY){ const T=canvasTex(128,128), x=T.x; x.fillStyle='#1f2023'; x.fillRect(0,0,128,128);
  x.strokeStyle='rgba(150,154,160,.55)'; x.lineWidth=1.4; for(let i=-128;i<=256;i+=10){ x.beginPath(); x.moveTo(i,0); x.lineTo(i+128,128); x.stroke(); x.beginPath(); x.moveTo(i,128); x.lineTo(i+128,0); x.stroke(); }
  x.fillStyle='rgba(0,0,0,.18)'; for(let i=0;i<600;i++) x.fillRect(Math.random()*128,Math.random()*128,1,1);
  T.t.wrapS=T.t.wrapT=THREE.RepeatWrapping; T.t.repeat.set(lenX/.035,lenY/.035);
  return M({map:T.t,roughness:.62,metalness:.15,normalMap:rep(textures().grain,lenX/.12,lenY/.12),normalScale:new THREE.Vector2(.25,.25)}); }
// centre console (owner 2026-11-22, photo: "it should come right up under the panel with the gear selector ... it goes back
// and also integrates as the armrest for both"): a tall bridge between the seats starting right under the shelf's lip, its
// top sloping gently back with satin rails along both edges — the gloss-black tray and the cup holders in a satin frame —
// then rising into one wide padded armrest shared by the driver and passenger; an open pass-through in its front face
function consoleXp(G,P,T,loM,sh){
  const cm=M({color:0x232427,roughness:.5,normalMap:rep(T.grain,4,6),normalScale:new THREE.Vector2(.4,.4)});
  const sat=M({map:rep(T.alu,3,1),color:0xd9dde2,metalness:.8,roughness:.26,env:1.6});
  const hw=.155, zf=sh.zsF-.012, yF=sh.ys-.062, z0=zf+.035, z1=z0+.40, yB=yF-.035, za=z1+.03, zr=P.eye[2]+.62, yA=yF+.13, yFl=.34;
  const topY=z=>lerp(yF,yB,clamp((z-zf)/(z1-zf),0,1));
  // body: top with rolled edges, sides, front face
  mesh(grid(16,24,(u,v)=>{ const s=u*2-1, z=lerp(zf,zr,v), e=Math.pow(Math.abs(s),8); return [s*hw*(1-.03*e),topY(z)-.022*e,z]; }),cm,G);
  for(const s of [-1,1]) mesh(grid(2,16,(u,v)=>{ const z=lerp(zf,zr,v); return [s*hw*.97,lerp(yFl,topY(z)-.022,u),z]; }),loM,G);
  mesh(grid(12,6,(u,v)=>{ const s=u*2-1, e=Math.pow(Math.abs(s),8); return [s*hw*(1-.03*e),lerp(yFl,yF-.022*e,v),zf-.004*Math.sin(Math.PI*v)]; }),cm,G);
  { const pt=mesh(rbox(.24,.085,.01,.003,.02),M({color:0x050506,roughness:.95}),G); pt.position.set(0,yF-.115,zf-.002);   // the open pass-through under the bridge
    mesh(new THREE.BoxGeometry(.21,.003,.004),sat,G).position.set(0,yF-.068,zf-.004); }
  // satin rails along both top edges, from the front to the armrest
  for(const s of [-1,1]){ const pts=[]; for(let i=0;i<=6;i++){ const z=lerp(zf+.01,za+.02,i/6); pts.push([s*(hw-.012),topY(z)-.004,z]); }
    mesh(bar(pts,.014,.007,[0,1,0],24,8),sat,G); }
  // tray and cup holders in a satin frame on the sloping top
  const L=z1-z0, zm=(z0+z1)/2, g=new THREE.Group(); g.position.set(0,topY(zm)+.002,zm);
  g.rotation.x=-Math.PI/2+Math.atan((yF-yB)/(z1-zf)); G.add(g);                                     // local y = forward, local z = up
  const rs=(w,h,r)=>{ const s=new THREE.Shape(), X=w/2, Y=h/2; s.moveTo(-X+r,-Y); s.lineTo(X-r,-Y); s.quadraticCurveTo(X,-Y,X,-Y+r); s.lineTo(X,Y-r); s.quadraticCurveTo(X,Y,X-r,Y); s.lineTo(-X+r,Y); s.quadraticCurveTo(-X,Y,-X,Y-r); s.lineTo(-X,-Y+r); s.quadraticCurveTo(-X,-Y,-X+r,-Y); return s; };
  { const f=rs(.255,L,.035); f.holes.push(rs(.231,L-.024,.026)); mesh(new THREE.ExtrudeGeometry(f,{depth:.004,bevelEnabled:true,bevelThickness:.0015,bevelSize:.0015,bevelSegments:2,curveSegments:8}),sat,g); }
  mesh(new THREE.ShapeGeometry(rs(.231,L-.024,.026),8),M({color:0x1a1b1d,roughness:.4}),g).position.z=.001;
  const tray=mesh(rbox(.21,L*.44,.008,.003,.012),M({color:0x070708,roughness:.12,metalness:.3,env:.9}),g); tray.position.set(0,L*.23,.003);   // gloss lid at the front
  const trim=mesh(rbox(.06,.008,.004,.0015,.003),sat,g); trim.position.set(0,L*.23+L*.22-.012,.008);
  for(const s of [-1,1]){ const cx=s*.056, cy=-L*.24;                                                 // cup holders behind it
    const ring=mesh(new THREE.TorusGeometry(.039,.003,8,40),sat,g); ring.position.set(cx,cy,.004);
    const well=mesh(new THREE.CylinderGeometry(.037,.034,.07,32,1,true),M({color:0x0b0b0c,roughness:.8}),g); well.rotation.x=Math.PI/2; well.position.set(cx,cy,-.033);
    mesh(new THREE.CircleGeometry(.034,32),M({color:0x060606,roughness:1}),g).position.set(cx,cy,-.067); }
  // the armrest: one wide padded lid for both front seats, rising out of the console behind the cup holders
  const lm=M({color:0x3a3c40,roughness:.6,normalMap:rep(T.leather,4,6),normalScale:new THREE.Vector2(.3,.3)}), La=zr-za;
  const base=mesh(rbox(hw*2-.004,yA-yB,La,.02,.03),cm,G); base.position.set(0,(yA+yB)/2-.01,za+La/2);
  const pad=mesh(rbox(hw*2+.02,.05,La+.01,.022,.04),lm,G); pad.position.set(0,yA,za+La/2);
  mesh(bar([[-hw-.008,yA-.026,za+.01],[0,yA-.03,za-.004],[hw+.008,yA-.026,za+.01]],.006,.006,[0,0,1],16,6),M({color:0x141516,roughness:.8}),G);   // seam under the pad's front edge
}
function explorerStack(G,P,parts,fz,xd,upM,loM){
  const T=textures(), wood=M({map:rep(T.ash,3,1),color:0x76675b,roughness:.38,clearcoat:.6,clearcoatRoughness:.15});
  const chrome=M({color:0xd5dade,metalness:1,roughness:.18,env:1.5}), satin=M({map:rep(T.alu,2,1),color:0xc4c9cf,metalness:.9,roughness:.3,env:1.3});
  const gloss=M({color:0x09090a,roughness:.16,metalness:.3}), sw=.135;               // stack half-width
  const tiltAt=y=>{ const d=.02, a=fz(y+d), b=fz(y-d); return -Math.atan2(b-a,2*d); };   // the dash face's lean at height y
  const onFace=(x,y,dz,par)=>{ const g=new THREE.Group(); g.position.set(x,y,fz(y)+dz); g.rotation.x=tiltAt(y); (par||G).add(g); return g; };
  // wood band, both sides of the stack, sweeping back into the doors at the ends
  const wy0=.912, wy1=.948;
  for(const s of [-1,1]) mesh(grid(40,3,(u,v)=>{ const x=s*lerp(sw-.005,xd-.03,u), y=lerp(wy0,wy1,v), o=.10*sstep(.55,1,Math.abs(x)/xd); return [x,y,fz(y)+o+.006]; }),wood,G);
  for(const s of [-1,1]) for(const y of [wy0-.002,wy1+.002]) mesh(grid(40,1,(u,v)=>{ const x=s*lerp(sw-.005,xd-.03,u), o=.10*sstep(.55,1,Math.abs(x)/xd); return [x,y+(v-.5)*.003,fz(y)+o+.0075]; }),M({color:0x0b0b0c,roughness:.5}),G,false);
  // the screen stands proud of the dash: a thick bezel and a little foot behind it
  { const S=P.screen, f=new THREE.Group(); f.position.set(S.c[0],S.c[1],S.c[2]); f.rotation.x=-S.tilt*DEG; G.add(f);
    const bz=mesh(rbox(S.w+.022,S.h+.022,.022,.006,.01),M({color:0x0b0b0c,roughness:.35,metalness:.2}),f); bz.position.z=-.0125;
    const ft=mesh(rbox(.09,.05,.05,.008,.012),upM,f); ft.position.set(0,-S.h/2+.005,-.045);
    const lip=mesh(new THREE.BoxGeometry(S.w+.01,.0025,.004),satin,f,false); lip.position.set(0,-S.h/2-.0125,-.002); }
  // the stack: a slightly proud black panel from the wood band down to the console
  const sy1=P.screen.c[1]-P.screen.h/2-.012, sy0=.70;
  mesh(grid(6,24,(u,v)=>{ const x=(u*2-1)*sw, y=lerp(sy0,sy1,v); return [x,y,fz(y)+.012]; }),M({color:0x141416,roughness:.45,normalMap:rep(T.grain,3,5),normalScale:new THREE.Vector2(.3,.3)}),G);
  for(const s of [-1,1]) mesh(grid(1,24,(u,v)=>{ const y=lerp(sy0-.06,sy1-.01,v); return [s*(sw+.002)+(u-.5)*.008,y,fz(y)+.016]; }),satin,G);   // silver edges
  // storage cubby under the screen
  { const g=onFace(0,.936,.012), w=.19, h=.034;
    mesh(new THREE.PlaneGeometry(w,h),M({color:0x020202,roughness:1}),g,false).position.z=-.002;
    for(const yy of [-1,1]){ const e=mesh(new THREE.BoxGeometry(w,.003,.03),M({color:0x101011,roughness:.7}),g); e.position.set(0,yy*h/2,.012); } }
  // knob row: volume left, tune right, hazard button between on a silver bar
  { const g=onFace(0,.893,.016), T3=canvasTex(512,64), x=T3.x;
    const plate=mesh(rbox(.25,.034,.008,.003,.006),gloss,g); plate.position.z=.002;
    x.fillStyle='#09090a'; x.fillRect(0,0,512,64); x.font='600 22px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#b9bec5';
    [['⏻',122],['⏮',178],['⏭',334],['◉',390]].forEach(([t,X])=>x.fillText(t,X,32));
    x.lineWidth=5; x.strokeStyle='#d01c24'; x.beginPath(); x.moveTo(256,14); x.lineTo(278,50); x.lineTo(234,50); x.closePath(); x.stroke();
    const lab=mesh(new THREE.PlaneGeometry(.17,.0215),new THREE.MeshBasicMaterial({map:T3.t}),g,false,false); lab.position.z=.0065; parts.btns=lab.material;
    hazKey(g,0,(.5-32/64)*.0215,.0072,46/512*.17,.0215*.62);
    { const pk=mesh(new THREE.BoxGeometry(.024,.026,.014),new THREE.MeshBasicMaterial({visible:false}),g,false,false); pk.position.set((122/512-.5)*.17,0,.008); CK.powerKeys.push(pk); }   // ⏻: tap target
    const bar1=mesh(new THREE.BoxGeometry(.17,.002,.003),satin,g,false); bar1.position.set(0,.0125,.007);
    for(const sx of [-1,1]){ const kn=mesh(new THREE.CylinderGeometry(.0165,.0175,.02,40),chrome,g); kn.rotation.x=Math.PI/2; kn.position.set(sx*.105,0,.012);
      const kc=mesh(new THREE.CylinderGeometry(.012,.012,.004,32),M({color:0x0d0d0e,roughness:.35}),g); kc.rotation.x=Math.PI/2; kc.position.set(sx*.105,0,.0225); } }
  // climate panel: two rows of keys with a silver bar between, red / blue warm-cool marks at the ends
  { const g=onFace(0,.84,.016), T4=canvasTex(768,160), x=T4.x;
    mesh(rbox(.25,.062,.008,.004,.008),gloss,g).position.z=.002;
    x.fillStyle='#0a0a0b'; x.fillRect(0,0,768,160); x.font='600 24px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#c9ced4';
    ['▲','A/C','MAX','⤢','REAR','▼'].forEach((t,i)=>x.fillText(t,74+i*124,44)); ['▲','✱','AUTO','≋','◠','▼'].forEach((t,i)=>x.fillText(t,74+i*124,116));
    x.fillStyle='#e0332e'; x.fillRect(16,30,8,100); x.fillStyle='#3b7fe8'; x.fillRect(744,30,8,100);
    x.fillStyle='#ff9a2e'; for(const X of [198,446]) x.fillRect(X-10,66,20,4);                 // the little amber "on" lamps
    const lab=mesh(new THREE.PlaneGeometry(.24,.05),new THREE.MeshBasicMaterial({map:T4.t}),g,false,false); lab.position.z=.0065;
    const b2=mesh(new THREE.BoxGeometry(.235,.0025,.003),satin,g,false); b2.position.set(0,0,.0075); }
  // glovebox (owner 2026-11-21, a photo of the real one): one big door filling the passenger's lower dash, a soft seam
  // round it with a wide rounded corner at the top outboard end, and a recessed pull handle at the top inboard corner
  { const gy0=.635, gy1=.898, gx0=.19, gx1=xd-.12, sweep=x=>.10*sstep(.55,1,x/xd);
    const sp=new THREE.Shape(), rt=.07, ri=.016, rb=.025;
    sp.moveTo(gx0+ri,gy1); sp.lineTo(gx1-rt,gy1); sp.quadraticCurveTo(gx1,gy1,gx1,gy1-rt); sp.lineTo(gx1,gy0+rb); sp.quadraticCurveTo(gx1,gy0,gx1-rb,gy0);
    sp.lineTo(gx0+rb,gy0); sp.quadraticCurveTo(gx0,gy0,gx0,gy0+rb); sp.lineTo(gx0,gy1-ri); sp.quadraticCurveTo(gx0,gy1,gx0+ri,gy1);
    const pts=sp.getSpacedPoints(220);
    const ribbon=(off,wd,dz,mat)=>{ const pos=[],idx=[]; for(let i=0;i<pts.length;i++){ const a=pts[Math.max(0,i-1)], c=pts[Math.min(pts.length-1,i+1)], tx=c.x-a.x, ty=c.y-a.y, L=Math.hypot(tx,ty)||1, nx=ty/L, ny=-tx/L;
        for(const k of [-.5,.5]){ const x=pts[i].x+nx*(off+k*wd), y=pts[i].y+ny*(off+k*wd); pos.push(x,y,fz(y)+sweep(x)+dz); } if(i) idx.push(2*i-2,2*i-1,2*i, 2*i-1,2*i+1,2*i); }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return mesh(g,mat,G,false); };
    ribbon(0,.0028,.0034,M({color:0x050505,roughness:.9}));                    // the gap
    ribbon(-.003,.0025,.0036,M({color:0x2b2c2f,roughness:.5}));                // the door's rounded edge catching the light, just inside it
    const g=onFace(gx0+.115,gy1-.048,.0035), shp=(W,H,R)=>rbox(W,H,.004,R,R*1.6);
    const pocket=mesh(shp(.10,.028,.009),M({color:0x060606,roughness:.85}),g); pocket.position.z=-.001;   // the recess
    const lip=mesh(new THREE.TorusGeometry(1,.06,6,40),M({color:0x232427,roughness:.45}),g); lip.scale.set(.051,.015,.02); lip.position.z=.002;
    const lev=new THREE.Group(); lev.position.set(.004,-.002,.003); lev.rotation.z=-.10; g.add(lev);       // the pull, angled down toward the outboard end
    mesh(rbox(.074,.011,.008,.004,.006),M({color:0x3a3b3f,roughness:.35,metalness:.35,env:1.1}),lev);
    const end=mesh(new THREE.CylinderGeometry(.0065,.0065,.008,18),M({color:0x3a3b3f,roughness:.35,metalness:.35,env:1.1}),lev); end.rotation.x=Math.PI/2; end.position.x=-.036; }
  // console: silver flanks, a lidded bin in front of the dial, cup holders beside it
  { const zc0=P.dash[P.dash.length-1][1]-.03;
    for(const s of [-1,1]) mesh(bar([[s*.152,.62,zc0+.01],[s*.155,.64,zc0+.22],[s*.155,.62,zc0+.45]],.006,.012,[1,0,0],20,6),satin,G);
    const cup=M({color:0x050506,roughness:.6}), rim=M({color:0x1b1b1d,roughness:.35,metalness:.3});
    for(const dz of [.205,.29]){ const r=mesh(new THREE.TorusGeometry(.036,.004,8,32),rim,G); r.rotation.x=Math.PI/2; r.position.set(.055,.655,zc0+dz);
      const h=mesh(new THREE.CircleGeometry(.034,32),cup,G,false); h.rotation.x=-Math.PI/2; h.position.set(.055,.652,zc0+dz); }
    const pad=mesh(rbox(.06,.012,.05,.004,.008),gloss,G); pad.position.set(-.05,.646,zc0+.25);       // buttons behind the dial
  }
}
/* Model Y cabin only (other cars never call this).
   A closed tub (floor, rockers, footwell, rear bulkhead) so the ground and sky can't show through the floor,
   sills or the gaps around the seats. Sport front seats and a 60/40 rear bench, lofted so the bolsters and
   headrests are smooth. The driver's headrest is two wings: the eye orbits 10 cm rearward when you look
   around, and a full headrest there would fill the screen and clip the camera. Segment counts follow QL.
   The satin trim band is the same closed strip on the dash and the doors (top on the shelf lip, face pitched up). */
function cabinEV(G,P,doorM,sillM){
  const T=textures(), q=(a,b,c)=>Q3(a,b,c);
  const white=CK.seats!=='black';
  const seatM=M({color:SEATS[CK.seats],emissive:white?0x2c2a26:0x000000,emissiveIntensity:white?.5:0,roughness:white?.64:.86,metalness:0,env:white?.1:.14,normalMap:T.seatN,normalScale:new THREE.Vector2(white?.5:.32,white?.5:.32)});
  /* owner 2026-12-15, photos of his own seats: leather skins with the real seams, creases and perforation (seatSkin) */
  const skin=(k,ns)=>{ const sk=seatSkin(k,white); return M({color:SEATS[CK.seats],emissive:white?0x2c2a26:0x000000,emissiveIntensity:white?.5:0,roughness:white?.62:.84,metalness:0,env:white?.1:.14,map:sk.map,normalMap:sk.normal,normalScale:new THREE.Vector2(ns,ns)}); };
  const smoothM=M({color:SEATS[CK.seats],emissive:white?0x2c2a26:0x000000,emissiveIntensity:white?.5:0,roughness:white?.64:.86,metalness:0,env:white?.1:.14});   /* plain leather for the rounded slabs (their extruded UVs would smear a normal map) */
  const fBackM=skin('fback',.8), fCushM=skin('fcush',.8), rBackM=skin('rback',.55), rCushM=skin('rcush',.55);
  const headM=M({color:SEATS[CK.seats],emissive:white?0x24221e:0x000000,emissiveIntensity:white?.4:0,roughness:white?.7:.88,metalness:0,env:.1,normalMap:rep(T.leather,1.4,1),normalScale:new THREE.Vector2(.22,.22)});
  const baseM=M({color:0x141416,roughness:.72,metalness:.08,normalMap:rep(T.grain,2,2),normalScale:new THREE.Vector2(.25,.25)});
  const carpetM=M({color:P.col.carpet,roughness:1,metalness:0,env:.05,normalMap:rep(T.carpet,10,10)});
  const gloss=M({color:0x2c2e32,roughness:.4,metalness:.12,env:.45});
  const handleM=M({color:0xc5c9ce,roughness:.32,metalness:.75,env:.8});
  const doorFace=M({color:0x32343a,roughness:.58,normalMap:rep(T.leather,8,6),normalScale:new THREE.Vector2(.4,.4)});
  const pocketM=M({color:0x0e0f12,roughness:.85});
  const spkM=M({map:rep(T.perf,3,3),roughness:.45,metalness:.55,color:0x8d8880});
  const trimM=M({map:rep(T.alu,1,1),color:0xffffff,metalness:.55,roughness:.34,env:1.15,emissive:0x9aa3ac,emissiveIntensity:.72});
  const doorArm=M({color:0x2c2e32,roughness:.62,normalMap:rep(T.leather,3,2),normalScale:new THREE.Vector2(.3,.3)});
  const bulkM=M({color:0x101113,roughness:.86,normalMap:rep(T.grain,4,3),normalScale:new THREE.Vector2(.3,.3)});
  function mergeGeos(list){
    let nv=0, ni=0;
    for(const g of list){ nv+=g.attributes.position.count; ni+=g.index?g.index.count:g.attributes.position.count; }
    const pos=new Float32Array(nv*3), uv=new Float32Array(nv*2), idx=new Uint32Array(ni);
    let b=0, ip=0;
    for(const g of list){
      const p=g.attributes.position, u=g.attributes.uv, id=g.index;
      for(let i=0;i<p.count;i++){ pos[(b+i)*3]=p.getX(i); pos[(b+i)*3+1]=p.getY(i); pos[(b+i)*3+2]=p.getZ(i); if(u){ uv[(b+i)*2]=u.getX(i); uv[(b+i)*2+1]=u.getY(i); } }
      if(id){ for(let i=0;i<id.count;i++) idx[ip++]=id.getX(i)+b; } else { for(let i=0;i<p.count;i++) idx[ip++]=b+i; }
      b+=p.count; g.dispose();
    }
    const o=new THREE.BufferGeometry();
    o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    o.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    o.setIndex(new THREE.BufferAttribute(idx,1));
    o.computeVertexNormals();
    return o;
  }
  /* rounded-rectangle pad (rear headrests): puffed front, edges falling back */
  function padGeo(w,h,d,seg){
    return grid(seg,seg,(u,v)=>{
      const x=u*2-1, y=v*2-1, ax=Math.abs(x), ay=Math.abs(y);
      const e=Math.pow(Math.pow(ax,2.4)+Math.pow(ay,2.4),1/2.4);
      const roll=sstep(.72,1.05,e);
      return [Math.sign(x)*Math.pow(ax,.72)*w*.5, Math.sign(y)*Math.pow(ay,.75)*h*.5, d*(.5-roll*.85)];
    });
  }
  /* ---------- closed tub ---------- */
  const tub=[];
  tub.push(grid(q(8,14,24),q(8,12,20),(u,v)=>{
    const x=lerp(-.86,.86,u), z=lerp(-1.06,1.78,v), ax=Math.abs(x);
    let y=.302;
    const k=(1-sstep(.15,.28,ax))*sstep(-.58,-.40,z)*(1-sstep(.62,.82,z));
    y=lerp(y,.372,k);
    return [x,y,z];
  }));
  for(const s of [-1,1]){
    tub.push(grid(q(6,10,16),q(2,3,4),(u,v)=>[s*.845, lerp(.28,.52,v), lerp(-1.06,1.76,u)]));
    tub.push(grid(q(3,4,6),q(3,4,6),(u,v)=>[s*lerp(.55,.845,v), lerp(.30,.62,u), -.55]));
    tub.push(grid(q(2,3,4),q(3,5,8),(u,v)=>[s*.80, lerp(.28,P.belt,v), lerp(.22,.42,u)]));
  }
  mesh(mergeGeos(tub),carpetM,G,false,true);
  /* rear wall, with a dark glass in the tailgate opening (the real rear window is the follow-up) */
  { const top=x=>1.60-.045*(x/.72)*(x/.72);
    mesh(gridHole(q(6,10,16),q(6,10,14),(u,v)=>{ const x=lerp(-.78,.78,u); return [x, lerp(.28,top(x),v), 1.705]; },
      (u,v)=>{ const x=lerp(-.78,.78,u), y=lerp(.28,top(x),v); return Math.abs(x)<.50&&y>1.02&&y<1.46; }),bulkM,G,false);
    const gl=mesh(new THREE.PlaneGeometry(1.06,.50),new THREE.MeshBasicMaterial({color:0x10161c,transparent:true,opacity:.62,depthWrite:false,side:THREE.DoubleSide}),G,false,false);
    gl.position.set(0,1.24,1.72); gl.renderOrder=4;
    mesh(grid(q(4,8,12),2,(u,v)=>{ const x=lerp(-.72,.72,u); return [x, lerp(top(x)-.02,top(x)+.04,v), 1.69]; }),bulkM,G,false);
  }
  /* light headliner and visors (the glass roof stays above them) */
  { const lin=M({color:0xe6e4de,roughness:.94,normalMap:rep(T.fabric,10,8),normalScale:new THREE.Vector2(.35,.35)});
    const R=P.roof, ws=P.ws;
    mesh(grid(q(8,12,16),q(6,10,12),(u,v)=>{
      const s=u*2-1, z=lerp(ws.zT+.04, R.zR-.2, v);
      return [s*(R.hw-.06), R.y-.045-.02*s*s, z];
    }),lin,G,false);
    for(const s of [-1,1]){
      const vis=mesh(rbox(.34,.15,.018,.006,.02),lin,G,false);
      vis.position.set(s<0?P.eye[0]:-P.eye[0], R.y-.055, ws.zT+.18);
      vis.rotation.x=-Math.PI/2+.12;
    }
    overheadEV(G,P,ws);
  }
  /* ---------- front sport seats ---------- */
  function frontSeat(side){
    const driver=side<0, cx=side*.42, zF=-.10, zH=.34;
    const nu=q(10,16,26), nv=q(8,14,18);
    const cush=(u,v)=>{
      const s=u*2-1, ax=Math.abs(s), z=lerp(zF,zH,v);
      let y=lerp(.48,.56,v);
      y+=Math.pow(sstep(.38,.78,ax),1.2)*.075;
      y-=Math.pow(sstep(.82,1,ax),1.35)*.055;
      y-=Math.exp(-Math.pow((ax-.64)/.045,2))*.009;
      y-=Math.exp(-Math.pow((v-.38)/.02,2))*.007;
      y-=Math.exp(-Math.pow((v-.62)/.02,2))*.007;
      y-=(1-ax*ax)*.014;
      if(v<.2) y-=Math.pow(1-v/.2,2)*.075;
      const narrow=1-.08*sstep(0,.16,v)-.06*sstep(.82,1,ax);
      return [cx+s*.23*narrow, y, z];
    };
    mesh(grid(nu,nv,cush),fCushM,G);
    mesh(grid(q(4,6,8),q(4,6,8),(u,v)=>{ const p=cush(u,v); p[1]=Math.min(p[1]-.06,.45); return p; }),seatM,G,false);
    const bNu=q(10,14,20), bNv=q(10,14,18);
    /* tall back with a squarish integrated headrest. The driver's upper section sits further back than the camera's rearward swing (~eye z + 0.28). */
    const back=(u,v)=>{
      const s=u*2-1, ax=Math.abs(s);
      let hw=lerp(.24,.155,sstep(.52,.78,v));
      if(v>.86) hw*=1-.28*Math.pow((v-.86)/.14,2);
      let y=lerp(.50,driver?1.26:1.32,Math.pow(v,.9));
      let z=lerp(zH-.02,.60,Math.pow(v,.82));
      if(driver) z+=sstep(.58,.82,v)*.07;
      z-=Math.sin(Math.min(v,.72)/.72*Math.PI)*.028*(1-ax*ax)*(1-sstep(.7,.9,v));
      const bolt=Math.pow(sstep(.34,.76,ax),1.15)*.055*Math.sin(Math.min(1,v*1.35)*Math.PI)*(1-sstep(.62,.88,v));
      z-=bolt;
      z-=Math.exp(-Math.pow((ax-.62)/.05,2))*.01*(v<.75?1:.3);
      /* waist between the backrest and the headrest, plus two horizontal seams */
      const waist=Math.exp(-Math.pow((v-.66)/.028,2));
      z+=waist*.055; y-=waist*.06;
      y-=Math.exp(-Math.pow((v-.32)/.016,2))*.006;
      y-=Math.exp(-Math.pow((v-.5)/.016,2))*.006;
      if(v>.84){ const top=(v-.84)/.16; z+=top*top*.045; y-=Math.pow(ax,2)*top*.03; }
      return [cx+s*hw, y, z];
    };
    mesh(grid(bNu,bNv,back),fBackM,G);
    mesh(grid(q(6,8,12),q(6,8,12),(u,v)=>{ const p=back(u,v); p[2]+=.028; return p; }),seatM,G,false);
    const ped=mesh(new THREE.BoxGeometry(.30,.13,.38),baseM,G,false); ped.position.set(cx,.375,.14);
    const rails=[];
    for(const dz of [-.11,.11]){ const r=new THREE.BoxGeometry(.26,.012,.018); r.translate(cx,.304,.14+dz); rails.push(r); }
    mesh(mergeGeos(rails),baseM,G,false);
  }
  frontSeat(-1); frontSeat(1);
  /* ---------- rear bench (owner 2026-12-15, a photo of his own car): plain smooth white leather. Two outer backs with an inset panel and a
     seam, a folded-up centre armrest with the cap above it and its padded roll below between two black hinge brackets, a headrest on
     each outer seat (none in the middle), the centre belt hanging over the back, red-lined buckle receptacles on the cushion ---------- */
  { const bz=y=>{ const v=clamp((y-.48)/.54,0,1); return lerp(1.30,1.54,Math.pow(v,.88))-Math.sin(v*Math.PI)*.018; };
    const tilt=Math.atan2(.24*.88,.54);   /* the back leans ~22 degrees */
    /* the cushion: one bench across, seams drawn in its skin */
    mesh(grid(q(10,16,24),q(6,8,12),(u,v)=>{
      const x=lerp(-.74,.74,u), ax=Math.abs(u*2-1), z=lerp(.90,1.36,v);
      let y=lerp(.45,.50,v);
      y+=Math.pow(sstep(.86,.99,ax),1.2)*.03;
      y-=Math.exp(-Math.pow((v-.30)/.018,2))*.006;
      if(v<.14) y-=Math.pow(1-v/.14,2)*.04;
      return [x,y,z];
    }),rCushM,G);
    /* the two outer backs (one skin each: inset panel, seam) */
    for(const [x0,x1] of [[-.74,-.17],[.21,.74]]){
      mesh(grid(q(8,12,16),q(8,12,16),(u,v)=>{
        const x=lerp(x0,x1,u), y=lerp(.48,1.02,v);
        let z=bz(y);
        const inU=sstep(.10,.16,u)*(1-sstep(.84,.90,u)), inV=sstep(.03,.07,v)*(1-sstep(.80,.88,v));
        z-=inU*inV*.008;
        if(v>.9){ const t=(v-.9)/.1; z+=t*t*.03; }
        return [x,y,z];
      }),rBackM,G);
    }
    const base=mesh(new THREE.BoxGeometry(1.50,.12,.50),baseM,G,false); base.position.set(0,.38,1.12);
    /* headrests: outer seats only */
    const seg=q(8,10,14);
    for(const x of [-.46,.46]){
      const post=mesh(new THREE.BoxGeometry(.028,.07,.02),baseM,G,false); post.position.set(x,1.11,1.44);
      const p=mesh(padGeo(.23,.18,.075,seg),headM,G); p.position.set(x,1.18,1.45);
    }
    /* centre: the armrest folded up (a rounded slab standing proud of the back), the cap above it, the roll below */
    const arm=mesh(rbox(.38,.40,.05,.016,.04),smoothM,G); arm.position.set(.02,.73,bz(.73)-.036); arm.rotation.x=tilt;
    const cap=mesh(rbox(.38,.12,.04,.014,.04),smoothM,G); cap.position.set(.02,.985,bz(.985)-.012); cap.rotation.x=tilt;
    const roll=mesh(rbox(.35,.12,.10,.04,.05),smoothM,G); roll.position.set(.02,.548,1.275);
    for(const x of [.235,-.205]){ const br=mesh(rbox(.07,.15,.13,.022,.04),baseM,G,false); br.position.set(x,.565,1.29); }
    /* the centre belt: a black strap over the back's top, a tongue plate and the receptacles on the cushion */
    const beltM=M({color:0x0e0e10,roughness:.85});
    mesh(grid(2,16,(u,v)=>{ const y=lerp(.60,1.075,v), zz=y<=1.02?bz(y)-.017:bz(1.02)-.017+(y-1.02)*1.1; return [-.275+(u-.5)*.048,y,zz]; }),beltM,G,false);
    { const tg=mesh(rbox(.062,.075,.012,.004,.012),M({color:0x17171a,roughness:.5,metalness:.3}),G,false); tg.position.set(-.275,.60,bz(.60)-.024); tg.rotation.x=tilt;
      const slot=mesh(new THREE.BoxGeometry(.03,.026,.004),M({color:0x9a9da2,roughness:.35,metalness:.7}),G,false); slot.position.set(-.275,.585,bz(.585)-.031); slot.rotation.x=tilt; }
    for(const x of [.275,-.195]){ const rc=mesh(rbox(.058,.022,.05,.006,.012),M({color:0x141416,roughness:.55}),G,false); rc.position.set(x,.485,1.03);
      const rd=mesh(new THREE.BoxGeometry(.034,.004,.02),M({color:0xc4141c,roughness:.5,emissive:0x400406,emissiveIntensity:.5}),G,false); rd.position.set(x,.497,1.015); }
  }
  /* ---------- door cards ---------- */
  function innOf(u,v){
    let inn=.016+0.01*sstep(.04,.14,v);
    const pk=Math.exp(-Math.pow((v-.28)/.11,2))*Math.exp(-Math.pow((u-.62)/.2,2));
    inn-=pk*.05;
    const mapP=Math.exp(-Math.pow((v-.44)/.06,2))*Math.exp(-Math.pow((u-.55)/.22,2));
    inn-=mapP*.03;
    const arm=Math.exp(-Math.pow((v-.60)/.075,2))*sstep(.1,.3,u)*(1-sstep(.86,.98,u));
    inn+=arm*.09;
    const shelf=Math.exp(-Math.pow((v-.655)/.028,2))*sstep(.14,.34,u)*(1-sstep(.84,.96,u));
    inn+=shelf*.016;
    const upper=sstep(.78,.84,v)*(1-sstep(.92,.98,v));
    inn=lerp(inn,.004,upper);
    inn+=sstep(.94,1,v)*.02;
    return inn;
  }
  const zFront=[-1.04,.30], zRear=[.36,1.68];
  for(const s of [-1,1]) for(const front of [1,0]){
    const z0=front?zFront[0]:zRear[0], z1=front?zFront[1]:zRear[1];
    const at=(u,v)=>{ const inn=innOf(u,v)*(front?sstep(0,.08,u):1); return [s*(P.door-inn), lerp(.28,P.belt,v), lerp(z0,z1,u)]; };
    const nu=q(8,12,18), nv=q(8,12,16);
    mesh(grid(nu,nv,(u,v)=>at(u,v)),doorFace,G);
    mesh(grid(q(8,12,16),q(3,4,5),(u,v)=>{
      const p=at(lerp(.14,.88,u), lerp(.575,.69,v));
      p[0]-=s*.004; p[1]+=.003;
      return p;
    }),doorArm,G);
    /* skirt: door bottom out to the rocker, so the sill has no slit onto the ground */
    mesh(grid(q(6,10,14),2,(u,v)=>{
      const z=lerp(z0,z1,u), x=s*lerp(P.door-.01,.86,v), y=lerp(.33,.288,v);
      return [x,y,z];
    }),carpetM,G,false);
    /* same closed strip as the dash. Front piece starts just behind the dash end; rear piece matches it across the B-pillar. */
    { const B=modelYBand(P), n=q(6,10,16);
      const zA=front?B.zDoor:(P.zBp+.08), zB=front?(P.zBp-.02):(z1-.12);
      const samp=[]; let d=0;
      for(let i=0;i<=n;i++){ const z=lerp(zA,zB,i/n), x=s*(B.xEnd+.016);
        if(i) d+=Math.abs(z-samp[i-1].z);
        samp.push({x,z,nx:-s,nz:0,d}); }
      mesh(satinMould(null,samp,B.y0,B.y1),modelYSatin(),G,false,false); }
    mesh(bar([[s*(P.door-.02),P.belt+.006,z0+.04],[s*(P.door-.028),P.belt+.012,(z0+z1)/2],[s*(P.door-.02),P.belt+.006,z1-.04]],.055,.022,[0,1,0],q(6,8,12),q(4,6,8)),sillM,G);
    /* a solid cap on the belt so the window sill has no slit onto the sky */
    mesh(grid(q(6,10,16),2,(u,v)=>[s*lerp(P.door-.07,P.door+.02,v), P.belt+.006, lerp(z0-.04,z1+.04,u)]),sillM,G,false);
    const hw=[], pk=[];
    const pull=at(.58,.54);
    { const h=new THREE.CylinderGeometry(.008,.008,.16,q(8,10,14)); h.rotateX(Math.PI/2); h.translate(pull[0]-s*.02, pull[1]+.01, pull[2]);
      mesh(h,handleM,G,false); }
    const sw=at(front?.30:.40,.655);
    const pod=new THREE.BoxGeometry(front&&s<0?.11:.075,.012,.055); pod.translate(sw[0]-s*.008, sw[1]+.012, sw[2]); hw.push(pod);
    const nSw=front?2:1;
    for(let i=0;i<nSw;i++){ const b=new THREE.BoxGeometry(.016,.01,.028); b.translate(sw[0]-s*.008+(i-(nSw-1)/2)*.026, sw[1]+.02, sw[2]+.004); hw.push(b); }
    if(front&&s<0){
      const joy=new THREE.CylinderGeometry(.012,.013,.01,q(8,10,14)); joy.translate(sw[0]-s*.008, sw[1]+.02, sw[2]-.028); hw.push(joy);
      const lock=new THREE.BoxGeometry(.016,.008,.016); lock.translate(sw[0]-s*.008+.04, sw[1]+.018, sw[2]-.02); hw.push(lock);
    }
    mesh(mergeGeos(hw),gloss,G,false);
    const sp=mesh(new THREE.CircleGeometry(.052,q(8,12,18)),spkM,G,false); const spp=at(.22,.40);
    sp.position.set(spp[0]-s*.006, spp[1], spp[2]); sp.rotation.y=s*Math.PI/2;
    const bottle=at(.64,.28), mapS=at(.55,.44);
    for(const [p,w,h] of [[bottle,.16,.12],[mapS,.20,.045]]){
      const g=new THREE.PlaneGeometry(w,h); g.rotateY(s*Math.PI/2); g.translate(p[0]-s*.008, p[1], p[2]); pk.push(g);
    }
    mesh(mergeGeos(pk),pocketM,G,false);
  }
}
function dashEV(G,P,parts){
  /* Deep black shelf from the windshield base to the satin lip (~0.56 m, a few centimetres of drop), then the lower face.
     The 15" screen sits on the lip (its mount is inside the dash). Linear sections: a spline bowed the shelf up. */
  const T=textures();
  const upM=M({color:P.col.top,roughness:.82,normalMap:rep(T.grain,16,4),normalScale:new THREE.Vector2(.5,.5)});
  const loM=M({color:P.col.lower,roughness:.75,normalMap:rep(T.grain,10,4),normalScale:new THREE.Vector2(.5,.5)});
  const B=modelYBand(P), sec=P.dash, xd=P.door+.005, n=sec.length-1, lip=4;
  const nu=Q3(24,40,56);
  const surf=(mat,i0,i1,nv)=>mesh(grid(nu,nv,(u,v)=>{
    const x=lerp(-xd,xd,u), f=lerp(i0,i1,v), i=Math.min(i1-1,Math.floor(f)), t=f-i;
    const y=lerp(sec[i][0],sec[i+1][0],t), z=lerp(sec[i][1],sec[i+1][1],t);
    return [x, y, z+B.end(x)*sstep(.06,.40,f/n)];
  }),mat,G);
  surf(upM,0,lip,Q3(8,14,18));
  surf(loM,lip,n,Q3(8,12,16));
  /* thin vent slot on the shelf, just ahead of the lip, full width inside the door sweep */
  { const vm=M({color:0x050506,roughness:.95});
    mesh(grid(Q3(16,28,40),2,(u,v)=>{ const x=lerp(-xd+.08,xd-.08,u), o=B.end(x)*sstep(.06,.40,3.2/n);
      const y=lerp(1.014,1.008,v), z=lerp(-.64,-.605,v)+o-(v>.4&&v<.7?.004:0);
      return [x,y,z]; }),vm,G,false); }
  /* closed satin strip on the shelf lip. Stops short of the door so the door band continues it across a small gap. */
  { const trimM=M({map:rep(T.alu,1,1),color:0xffffff,metalness:.55,roughness:.34,env:1.15,emissive:0x9aa3ac,emissiveIntensity:.72});
    const ns=Q3(20,36,48), samp=[];
    for(let i=0;i<=ns;i++){ const x=lerp(-B.xEnd,B.xEnd,i/ns); samp.push({x,z:B.zSpine(x),nx:0,nz:1,d:0}); }
    for(let i=0;i<=ns;i++){ const a=samp[Math.max(0,i-1)], b=samp[Math.min(ns,i+1)];
      const tx=b.x-a.x, tz=b.z-a.z, len=Math.hypot(tx,tz)||1;
      samp[i].nx=-tz/len; samp[i].nz=tx/len;
      samp[i].d=i?samp[i-1].d+Math.hypot(samp[i].x-samp[i-1].x,samp[i].z-samp[i-1].z):0; }
    mesh(satinMould(null,samp,B.y0,B.y1),modelYSatin(),G,false,false);
  }
  /* footwell front wall under the dash (otherwise the road shows through between the dash and the floor) */
  mesh(grid(12,2,(u,v)=>{ const x=lerp(-xd,xd,u); return [x,lerp(sec[n][0]+.01,.30,v),lerp(sec[n][1]+B.end(x),P.ws.zB+.2,v)]; }),M({color:P.col.carpet,roughness:1,normalMap:rep(T.carpet,8,4)}),G);
  // the screen. No stalk under it: the real tablet's mount is hidden in the dash, and a neck here hung below the bezel
  const C=P.screen; parts.screen=screenMesh(G,C.c,C.w,C.h,C.tilt,1024,null);
  // centre console, matched to the white-interior photos: grey tray, silver frame, figure-8 cups, black lid
  { const topM=M({color:0x9aa1a8,roughness:.72,metalness:.08,env:.35});
    const side=M({color:0x2a2c30,roughness:.7,normalMap:rep(T.grain,3,4),normalScale:new THREE.Vector2(.25,.25)});
    const well=M({color:0x1a1c1f,roughness:.88});
    const arm=M({color:0x2a2c30,roughness:.48,normalMap:rep(T.leather,2,2),normalScale:new THREE.Vector2(.35,.35)});
    const sil=M({map:rep(T.alu,3,1),color:0xffffff,metalness:.55,roughness:.32,env:1.1,emissive:0x8e98a2,emissiveIntensity:.6});
    const z0=-.42, zH=-.22, zC=.16, z1=.40, hw=.155, yT=.60;
    mesh(grid(Q3(8,12,14),Q3(4,6,8),(u,v)=>{
      const s=u*2-1, z=lerp(z0,zH-.01,v);
      return [s*hw*.96, yT-.004*Math.pow(Math.abs(s),4), z];
    }),topM,G);
    for(const s of [-1,1]){
      mesh(grid(2,Q3(8,12,14),(u,v)=>[s*hw, lerp(.36,yT,u), lerp(z0,z1,v)]),side,G);
      mesh(bar([[s*(hw-.004),yT+.004,z0],[s*(hw-.004),yT+.004,z1]],.008,.006,[0,1,0],Q3(6,10,14),6),sil,G,false);
    }
    mesh(bar([[-hw,yT+.004,z0],[hw,yT+.004,z0]],.008,.006,[0,0,1],8,6),sil,G,false);
    mesh(bar([[-hw*.7,yT+.008,zH],[hw*.7,yT+.008,zH]],.01,.006,[0,0,1],10,6),sil,G,false);
    const cs=Q3(10,14,18), cups=[-.046,.046], cupZ=-.10, zA=zH+.015, zB=-.015;
    { const sh=new THREE.Shape(), x0=-hw*.96, x1=hw*.96;
      sh.moveTo(x0,-zA); sh.lineTo(x1,-zA); sh.lineTo(x1,-zB); sh.lineTo(x0,-zB); sh.closePath();
      for(const cx of cups){ const h=new THREE.Path(); h.absarc(cx,-cupZ,.034,0,Math.PI*2,true); sh.holes.push(h); }
      const g=new THREE.ShapeGeometry(sh,Q3(8,12,16)); g.rotateX(-Math.PI/2); g.translate(0,yT,0);
      mesh(g,topM,G); }
    for(const x of cups){
      const cup=mesh(new THREE.CylinderGeometry(.034,.03,.06,cs,1,true),well,G,false); cup.position.set(x,yT-.045,cupZ);
      const bot=mesh(new THREE.CircleGeometry(.03,cs),well,G,false); bot.position.set(x,yT-.074,cupZ); bot.rotation.x=-Math.PI/2;
      const ring=mesh(new THREE.TorusGeometry(.026,.003,Q3(4,6,6),cs),sil,G,false); ring.rotation.x=Math.PI/2; ring.position.set(x,yT-.06,cupZ);
    }
    mesh(new THREE.BoxGeometry(.014,.016,.028),side,G,false).position.set(0,yT-.02,cupZ);
    mesh(grid(Q3(8,10,12),Q3(6,8,10),(u,v)=>{
      const s=u*2-1, e=Math.pow(Math.abs(s),4), z=lerp(-.01,z1-.02,v);
      const nose=v<.15?Math.pow(1-v/.15,2)*.02:0;
      return [s*(hw-.01)*(1-.05*e), yT+.06-.012*e-nose, z];
    }),arm,G);
    mesh(grid(6,3,(u,v)=>[lerp(-hw,hw,u), lerp(.42,yT,v), z1]),side,G);
  }
  /* owner 2026-12-14, from 2023 Model Y driver's-seat photos (arenaev.com review gallery): under the screen the console's
     front runs up the dash face as one dark panel with the two-phone charging pad (two fabric pads side by side) in a
     satin frame; below the wheel, drilled aluminium pedals. */
  {
    const panelM=M({color:0x16171a,roughness:.7,normalMap:rep(T.grain,2,3),normalScale:new THREE.Vector2(.25,.25)});
    const padM=M({color:0x0d0e10,roughness:.95,normalMap:rep(T.carpet,3,3),normalScale:new THREE.Vector2(.6,.6)});
    const sil=M({map:rep(T.alu,3,1),color:0xffffff,metalness:.55,roughness:.32,env:1.1,emissive:0x8e98a2,emissiveIntensity:.5});
    const yLo=.62, yHi=.86, hw=.15, at=(x,y,o)=>[x,y,lerp(-.425,-.50,(y-.60)/.26)+o];   /* the console's front rises from the tray's front edge to behind the screen's foot */
    mesh(grid(6,8,(u,v)=>at(lerp(-hw,hw,u),lerp(yLo,yHi,v),.012)),panelM,G);   /* the console's front panel, standing just proud of the dash face */
    for(const cx of [-.064,.064]) mesh(grid(4,8,(u,v)=>at(cx+lerp(-.055,.055,u),lerp(yLo+.035,yHi-.03,v),.016)),padM,G,false);   /* the two phone pads */
    const fr=[]; for(let i=0;i<=16;i++){ const y=lerp(yLo+.025,yHi-.02,i/16); fr.push(y); }
    for(const x of [-hw+.012,hw-.012]) mesh(bar(fr.map(y=>at(x,y,.02)),.006,.004,[0,0,1],12,6),sil,G,false);
    mesh(bar([at(-hw+.012,yHi-.02,.02),at(hw-.012,yHi-.02,.02)],.006,.004,[0,1,0],8,6),sil,G,false);
    mesh(bar([at(0,yLo+.03,.019),at(0,yHi-.035,.019)],.004,.003,[0,0,1],8,6),panelM,G,false);   /* divider between the pads */
    /* pedals: brushed aluminium with black rubber strips (brake wide, accelerator tall), on the driver's side */
    const pc=canvasTex(128,256), px=pc.x; px.fillStyle='#b9bec4'; px.fillRect(0,0,128,256); px.fillStyle='#16171a';
    for(let i=0;i<9;i++) px.fillRect(18,22+i*25,92,11);
    const alu=M({map:pc.t,metalness:.75,roughness:.35,env:1.1});
    const ex=P.eye[0];
    for(const [dx,w,h,y,zr] of [[-.06,.10,.08,.47,-.66],[.11,.065,.17,.44,-.72]]){
      const g=mesh(new THREE.BoxGeometry(w,h,.012),alu,G,false); g.position.set(ex+dx,y,zr); g.rotation.x=-.55; }
  }
}
function dashClassic(G,P,parts){
  const T=textures();
  const vin=M({color:P.col.top,roughness:.55,normalMap:rep(T.vinyl,14,4),normalScale:new THREE.Vector2(.7,.7)});
  const xd=P.door+.005;
  loftDash(G,P,vin,-xd,xd,P.dash,(x,v)=>[.06*sstep(.6,1,Math.abs(x)/xd)*sstep(.3,.7,v),0]);
  // the wrap-around driver's pod: a curved woodgrain face with three round gauges, topped by a padded brow
  const Pd=P.pod, cx=P.eye[0];
  const zf=x=>Pd.z+.11*Math.pow((x-cx)/((Pd.x1-Pd.x0)/2),2);
  const wood=M({map:rep(T.walnut,1.5,1),color:0x9a8a80,roughness:.32,clearcoat:1,clearcoatRoughness:.12});
  const podM=M({color:0x0c0c0c,roughness:.6,normalMap:rep(T.vinyl,8,3),normalScale:new THREE.Vector2(.5,.5)});
  mesh(grid(40,8,(u,v)=>{ const x=lerp(Pd.x0,Pd.x1,u), y=lerp(Pd.y0+.035,Pd.y1,v); return [x,y,zf(x)+.035*v]; }),podM,G);   // leans back toward the driver
  mesh(grid(40,2,(u,v)=>{ const x=lerp(Pd.x0,Pd.x1,u), y=lerp(Pd.y0,Pd.y0+.035,v); return [x,y,zf(x)+.001]; }),wood,G);
  mesh(grid(40,8,(u,v)=>{ const x=lerp(Pd.x0-.01,Pd.x1+.01,u), a=v*Math.PI; return [x,Pd.y1+.004+.03*Math.sin(a),zf(x)+.045-.09*(1-Math.cos(a))/2]; }),vin,G);   // padded brow over the gauges
  const chrome=M({color:0xd9dde2,metalness:1,roughness:.1,out:true});
  mesh(bar(Array.from({length:9},(_,i)=>{ const x=lerp(Pd.x0,Pd.x1,i/8); return [x,Pd.y0-.004,zf(x)+.004]; }),.006,.006,[0,0,1],40,6),chrome,G);
  const gy=(Pd.y0+Pd.y1)/2+.008, gz=x=>zf(x)+.03;
  parts.gauges=[ roundGauge(G,P,[cx-.135,gy,gz(cx-.135)],.058,'speed'), roundGauge(G,P,[cx+.02,gy,gz(cx+.02)],.058,'tach'), roundGauge(G,P,[cx+.165,gy-.006,gz(cx+.165)],.046,'combo') ];
  // small warning lamps between the gauges
  parts.lamps=[]; for(const [dx,col] of [[.095,0xff3020]]){ const l=mesh(new THREE.CircleGeometry(.006,12),new THREE.MeshBasicMaterial({color:0x111111}),G,false); l.position.set(cx+dx,Pd.y1-.02,zf(cx+dx)+.005); l.lookAt(new V3(...P.eye)); l.userData.on=col; parts.lamps.push(l); }
  // turn signal arrows on the pod, between the speedometer and the rev counter (lit by update())
  { const sh=new THREE.Shape(); sh.moveTo(.012,0); sh.lineTo(0,.009); sh.lineTo(0,.004); sh.lineTo(-.01,.004); sh.lineTo(-.01,-.004); sh.lineTo(0,-.004); sh.lineTo(0,-.009); sh.closePath();
    parts.sig=[]; for(const dir of [-1,1]){ const m=new THREE.MeshBasicMaterial({color:0x0c1a0e}), a=mesh(new THREE.ShapeGeometry(sh),m,G,false,false);
      a.position.set(cx-.058+dir*.016,Pd.y1-.022,zf(cx-.058)+.006); a.lookAt(new V3(...P.eye)); a.rotateZ(dir<0?Math.PI:0); parts.sig.push({m,dir}); } }
  // passenger side: woodgrain band, glovebox with chrome lock
  mesh(grid(30,4,(u,v)=>{ const x=lerp(Pd.x1+.02,xd-.05,u), q=new THREE.SplineCurve(P.dash.map(p=>new THREE.Vector2(p[1],p[0]))).getPoint(.62+.12*v); return [x,q.y,q.x+.003+.06*sstep(.6,1,Math.abs(x)/xd)]; }),wood,G);
  // radio with push buttons and dial window, heater slider panel
  { const rg=new THREE.Group(); rg.position.set(.07,.70,-.448); rg.rotation.x=-.12; G.add(rg);
    mesh(rbox(.19,.055,.03,.004,.006),chrome,rg);
    const T2=canvasTex(512,128), x=T2.x; x.fillStyle='#1b1408'; x.fillRect(0,0,512,128); x.fillStyle='#e8d9a8'; x.font='600 22px Arial'; x.textAlign='center';
    [54,60,70,80,100,120,140,160].forEach((f,i)=>x.fillText(f,40+i*62,52)); x.fillRect(20,72,472,3); x.fillStyle='#ff5a1a'; x.fillRect(300,30,4,70);
    const dw=mesh(new THREE.PlaneGeometry(.11,.026),new THREE.MeshStandardMaterial({map:T2.t,emissiveMap:T2.t,emissive:0xffffff,emissiveIntensity:0}),rg,false,false); dw.position.set(0,.008,.016); parts.radio=dw.material;
    for(let k=0;k<5;k++){ const b=mesh(rbox(.016,.012,.014,.002,.003),chrome,rg); b.position.set(-.045+k*.0225,-.014,.018); }
    for(const s of [-1,1]){ const kn=mesh(new THREE.CylinderGeometry(.01,.011,.018,24),chrome,rg); kn.rotation.x=Math.PI/2; kn.position.set(s*.08,0,.022); } }
  { const hp=mesh(rbox(.17,.04,.012,.003,.005),M({color:0x0b0b0b,roughness:.4}),G); hp.position.set(.07,.628,-.432); hp.rotation.x=-.4;
    for(let k=0;k<2;k++){ const s=mesh(rbox(.012,.012,.012,.003,.004),chrome,hp); s.position.set(-.03+k*.06,0,.008); } }
  // console + floor shifter (horseshoe handle on a chrome stalk)
  { const cm=M({color:0x101010,roughness:.5,normalMap:rep(T.vinyl,4,6)});
    mesh(grid(10,10,(u,v)=>{ const s=u*2-1, z=lerp(-.40,P.eye[2]+.4,v); return [.0+s*.13,.42+.03*(1-s*s)-(v<.12?-.1*(1-v/.12):0),z]; }),cm,G);
    const plate=mesh(rbox(.11,.012,.2,.004,.01),wood,G); plate.position.set(0,.455,-.08);
    const st=mesh(new THREE.CylinderGeometry(.007,.009,.18,16),chrome,G); st.position.set(0,.55,-.07); st.rotation.x=-.25;
    const hd=mesh(bar([[-.045,.64,-.05],[-.045,.67,-.08],[0,.685,-.095],[.045,.67,-.08],[.045,.64,-.05]],.024,.022,[0,0,1],24,10),M({color:0x111111,roughness:.3}),G);
    const pr=canvasTex(256,64); pr.x.fillStyle='#0c0c0c'; pr.x.fillRect(0,0,256,64); pr.x.font='700 30px Arial'; pr.x.textAlign='center'; pr.x.textBaseline='middle'; ['P','R','N','D','2','1'].forEach((t,i)=>{ pr.x.fillStyle=i===3?'#ffffff':'#9a9a9a'; pr.x.fillText(t,22+i*42,32); });
    const pl=mesh(new THREE.PlaneGeometry(.09,.022),new THREE.MeshBasicMaterial({map:pr.t}),G,false,false); pl.position.set(0,.4625,-.15); pl.rotation.x=-Math.PI/2; parts.prnd={T:pr,cur:'D',classic:true,m:pl.material}; }
  // two small rectangular vents at the dash ends
  for(const s of [-1,1]){ const g=new THREE.Group(); g.position.set(s*(xd-.1),.74,-.43); g.rotation.y=-s*.5; G.add(g);
    mesh(rbox(.10,.05,.02,.004,.006),chrome,g); const b=mesh(new THREE.PlaneGeometry(.085,.037),M({color:0x030303}),g,false); b.position.z=.0105;
    for(let k=0;k<4;k++){ const sl=mesh(new THREE.BoxGeometry(.003,.035,.012),M({color:0x222,roughness:.5}),g); sl.position.set(-.03+k*.02,0,.012); } }
}

/* ---------- windshield rain / snow and wipers ---------- */
function wipers(G,P,wsP,parts){
  const T=canvasTex(512,256,true), m=new THREE.MeshBasicMaterial({map:T.t,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const g=mesh(grid(24,12,(u,v)=>{ const p=wsP(u,v); return [p[0],p[1],p[2]+.004]; }),m,G,false,false); g.renderOrder=7;
  const arms=[], am=M({color:0x0a0a0b,roughness:.6,metalness:.3});
  const plowK=typeof CARKEY!=='undefined'&&CARKEY==='snowplow'?1.3:1;   // the snow plow's wipers are longer (owner 2026-11-23)
  (P.wipers||[.12,.55]).forEach((pu,i)=>{ const k=((P.wiperK&&P.wiperK[i])||1)*plowK;                    // k: this blade's length vs the usual
    if(P.ex){ arms.push({o:wiperEx(G,wsP,pu,k),pu,k,ex:true}); return; }
    const a=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),am); a.castShadow=true; G.add(a); arms.push({o:a,pu,k}); });
  parts.rain={T,arms,ang:0,dir:1,on:false,t:0,wsP};
}
// Explorer ST wiper (owner 2026-11-22, a photo of the real one; "get rid of the green line": all black). Built along +z
// from the pivot, +y = out from the glass: a capped pivot, a tapered arm standing off the glass, the S-bend down to the
// J-hook clip at the blade's middle, and a flat one-piece beam blade with end caps lying on the glass.
function wiperEx(G,wsP,pu,k){
  const a=wsVec(wsP,pu,.015), b=wsVec(wsP,pu+Math.cos(.04)*LU*k,.015+Math.sin(.04)*LV*k), L=a.distanceTo(b);
  const g=new THREE.Group(); G.add(g);
  const blk=M({color:0x0b0b0c,roughness:.45,metalness:.25,env:.6}), rub=M({color:0x050505,roughness:.9});
  const box=(w,h,l,y,z,m,rx)=>{ const o=mesh(new THREE.BoxGeometry(w,h,l),m||blk,g); o.position.set(0,y,z); if(rx) o.rotation.x=rx; return o; };
  // the arm, as in the photo: lofted along z with a rounded-top section — a big hinge cover over the pivot, a seam, the
  // wide main arm narrowing toward the blade, then a thin flat strip that bends down into the clip
  const loft=(z0,z1,w0,w1,h0,h1,y0,y1,K)=>{ const pr=[]; const N=10; pr.push([-.5,0]); for(let i=0;i<=N;i++){ const a=Math.PI*i/N; pr.push([-Math.cos(a)*.5,K+(1-K)*Math.sin(a)]); } pr.push([.5,0]);
    const pos=[], idx=[], R=8, m=pr.length;
    for(let r=0;r<=R;r++){ const t=r/R, w=lerp(w0,w1,t), h=lerp(h0,h1,t), y=lerp(y0,y1,t), z=lerp(z0,z1,t); for(const [px,py] of pr) pos.push(px*w,y+py*h,z); }
    for(let r=0;r<R;r++) for(let i=0;i<m;i++){ const j=(i+1)%m, A=r*m+i, B=r*m+j, C=A+m, D=B+m; idx.push(A,C,B,B,C,D); }
    for(const r of [0,R]){ const c=pos.length/3; pos.push(0,lerp(y0,y1,r/R)+lerp(h0,h1,r/R)*.5,r?z1:z0); for(let i=0;i<m;i++){ const j=(i+1)%m; r?idx.push(c,r*m+i,r*m+j):idx.push(c,j,i); } }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setIndex(idx); geo.computeVertexNormals(); return mesh(geo,blk,g); };
  loft(-.02,L*.15,.046,.042,.03,.026,0,.004,.55);                                     // hinge cover over the pivot
  box(.04,.001,.004,.017,L*.152,rub);                                                 // the seam where the arm hinges up
  loft(L*.153,L*.46,.038,.024,.021,.013,.006,.016,.35);                                // main arm, a rounded channel
  loft(L*.46,L*.51,.016,.013,.006,.005,.019,.021,.2);                                  // thin flat strip toward the bend
  const bz0=L*.51, bz1=L*.6, dz=bz1-bz0, dy=.023-.013; box(.013,.005,Math.hypot(dz,dy),(.023+.013)/2,(bz0+bz1)/2,blk,Math.atan2(dy,dz));   // the S-bend down
  box(.026,.016,.055,.012,L*.62);                                                                              // J-hook clip
  box(.02,.004,L*.86,.006,L*.57); box(.012,.003,L*.86,.002,L*.57,rub);                                       // flat beam blade, rubber under it
  for(const z of [L*.14,L]) box(.024,.008,.02,.006,z);                                                         // end caps
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  return g; }
const LU=.40, LV=.66, SWEEP=1.9;                                   // blade reach across / up the glass (uv), stroke (rad)
function wsVec(wsP,u,v){ const p=wsP(clamp(u,0,1),clamp(v,0,1)); return new V3(p[0],p[1],p[2]); }
// wiper switch (owner 2026-11-22: the G29's R2 button turns the wipers on and off). Starts automatic (on while it rains);
// a press switches them off if they're going, or on if they're parked; they finish the stroke before parking.
CK.wipe=null;
CK.wiper=function(){ if(!powered()) return; const R=CK.cab&&CK.cab.parts.rain, W=YD.AT&&YD.AT.wx||{}, going=CK.wipe===true||(CK.wipe!==false&&!!W.type)||(R&&R.ang>.01&&R.dir>0);
  CK.wipe=!going; toast(CK.wipe?'Wipers on':'Wipers off',1100); };
/* washer fluid (owner 2026-11-22, Controls: O key / R3 on the wheel / D-pad down on a controller): the jets put streaks of
   fluid on the glass ahead of the driver, then the wipers make three strokes and go back to what they were doing.
   Works with the engine running (like the wipers); in the chase view you just hear it. */
CK.washN=0;
CK.washer=function(){ if(!powered()){ toast('Turn the engine on first',1200); return; }
  if(window.SOUND&&SOUND.squirt) try{ SOUND.squirt(); }catch(e){}
  const R=CK.cab&&CK.cab.parts.rain; CK.washN=3; if(!R){ toast('💦 Washer',900); return; }
  const x=R.T.x, w=512, h=256;
  for(const jet of [.34,.66]) for(let i=0;i<70;i++){ const px=(jet+(Math.random()-.5)*.26)*w, py=h*(.25+Math.random()*.5), len=4+Math.random()*16, r=1+Math.random()*2.2;
    const g=x.createLinearGradient(px,py,px,py+len); g.addColorStop(0,'rgba(215,232,245,.55)'); g.addColorStop(1,'rgba(150,175,200,.18)');
    x.fillStyle=g; x.beginPath(); x.ellipse(px,py+len/2,r,len/2,0,0,7); x.fill(); }
  x.fillStyle='rgba(200,215,228,.10)'; for(let i=0;i<14;i++){ x.beginPath(); x.arc(w*(.2+Math.random()*.6),h*(.25+Math.random()*.5),20+Math.random()*30,0,7); x.fill(); }
  R.T.t.needsUpdate=true; R.cleared=false; };
function updateRain(R,dt,P){
  const W=YD.AT&&YD.AT.wx||{}, wet=W.type?(W.int||.5):0, x=R.T.x, w=512, h=256, v=Math.abs(S.v||0);
  R.t+=dt; let changed=false;
  if(wet>0&&R.t>.05){ const n=Math.round((W.type==='snow'?160:420)*wet*(.6+v/25)*R.t); R.t=0;
    for(let i=0;i<n;i++){ const px=Math.random()*w, py=Math.random()*h*.95, r=(W.type==='snow'?1.6:1.1)+Math.random()*(W.type==='snow'?3:2.6);
      if(W.type==='snow'){ x.fillStyle='rgba(245,248,252,.85)'; x.beginPath(); x.arc(px,py,r,0,7); x.fill(); }
      else { const g=x.createRadialGradient(px-r*.3,py-r*.3,0,px,py,r); g.addColorStop(0,'rgba(255,255,255,.55)'); g.addColorStop(.6,'rgba(160,175,190,.28)'); g.addColorStop(1,'rgba(40,50,60,.45)'); x.fillStyle=g; x.beginPath(); x.arc(px,py,r,0,7); x.fill(); } }
    if(v>12&&W.type!=='snow'){ x.globalCompositeOperation='destination-out'; x.fillStyle='rgba(0,0,0,.05)'; x.fillRect(0,0,w,h); x.globalCompositeOperation='source-over'; }   // the wind blows the drops up and off at speed
    changed=true; }
  // automatic wipers while it's wet; finish the stroke and park when it stops
  const on=powered()&&(CK.washN>0||CK.wipe===true||(CK.wipe!==false&&wet>0)), per=wet>.6?.9:1.5;   // CK.wipe: true = switched on, false = switched off, null = automatic
  if(on||R.ang>.01){ const prev=R.ang; R.ang+=R.dir*dt*(SWEEP*2/per);
    if(R.ang>=SWEEP){ R.ang=SWEEP; R.dir=-1; } if(R.ang<=0){ R.ang=0; if(prev>0&&CK.washN>0) CK.washN--; R.dir=on?1:0; if(!on) R.dir=1; }
    // erase the swept wedge on the glass
    x.globalCompositeOperation='destination-out'; x.fillStyle='rgba(0,0,0,1)';
    for(const a of R.arms){ const cx=a.pu*w, cy=h, tip=t=>[cx+Math.cos(t)*LU*a.k*w*1.06,cy-Math.sin(t)*LV*a.k*h*1.06], t0=Math.min(prev,R.ang)-.05, t1=Math.max(prev,R.ang)+.05;
      x.beginPath(); x.moveTo(cx,cy); for(let q=0;q<=6;q++){ const p=tip(lerp(t0,t1,q/6)); x.lineTo(p[0],p[1]); } x.closePath(); x.fill(); }
    x.globalCompositeOperation='source-over'; changed=true; }
  if(!on&&!R.ang&&R.cleared!==true){ x.clearRect(0,0,w,h); R.cleared=true; changed=true; } if(on) R.cleared=false;
  if(changed) R.T.t.needsUpdate=true;
  // blade positions on the glass
  for(const a of R.arms){ const base=wsVec(R.wsP,a.pu,.015), ang=R.ang+.04, tip=wsVec(R.wsP,a.pu+Math.cos(ang)*LU*a.k,.015+Math.sin(ang)*LV*a.k);
    if(a.ex){ const zA=tip.clone().sub(base).normalize(), du=wsVec(R.wsP,a.pu+.01,.1).sub(wsVec(R.wsP,a.pu-.01,.1)), dv=wsVec(R.wsP,a.pu,.11).sub(wsVec(R.wsP,a.pu,.09));
      const n=du.cross(dv).normalize(); if(n.z>0) n.negate();                                       // out from the glass, away from the driver
      const xA=n.clone().cross(zA).normalize(), yA=zA.clone().cross(xA).normalize();
      a.o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA,yA,zA)); a.o.position.copy(base).addScaledVector(yA,.002); continue; }
    const d=tip.clone().sub(base), len=d.length(); a.o.position.copy(base).add(tip).multiplyScalar(.5); a.o.position.z-=.012; a.o.scale.set(.012,.012,len);
    a.o.parent.updateMatrixWorld(); a.o.lookAt(a.o.parent.localToWorld(new V3(tip.x,tip.y,tip.z-.012))); }
}

/* ---------- build a cabin ---------- */
/* ---------- corner shadows (ambient occlusion), worked out once per cabin ----------
   Real interiors are darker where surfaces meet: under the dash lip, round the vents and screens, in the door pockets,
   down the console sides. This works it out once when the cabin is built and paints it into each part's vertex colours,
   so it costs nothing per frame. The cabin is sampled into a coarse 3D grid (2 cm cells); for each point the job looks
   out over its visible side in 16 directions and darkens it by how much is close by. It runs a few milliseconds a frame
   (CK.cab.ao), so opening the cockpit doesn't stutter; the parts darken as they finish. (owner 2026-11-22: "add texture
   to the cockpit view to make it look more real without affecting performance") */
/* ---------- surface detail: sheen and smudges (owner 2026-11-22: "more detail on the interior", no performance cost) ----------
   Two small shared textures put on the cabin's existing materials once it's built (no new parts, nothing per frame):
   gloss black (screen surrounds, the control strip, the tray, touch panels) gets faint fingerprints and wipe marks; the
   matte plastics and leather get a gentle, uneven sheen, so they don't read as one flat colour. */
const DT={};
function detailTex(){ if(DT.done) return DT; DT.done=true; const r=rnd(77), n1=vnoise(31,16), n2=vnoise(32,64);
  { const c=cnv(512,512), x=c.getContext('2d'); x.fillStyle='rgb(34,34,34)'; x.fillRect(0,0,512,512);        // gloss: low roughness...
    for(let i=0;i<26;i++){ const cx=r()*512, cy=r()*512, s=10+r()*18, a=r()*Math.PI;                         // ...fingerprints: rings of ridges
      x.save(); x.translate(cx,cy); x.rotate(a); x.strokeStyle=`rgba(150,150,150,${.10+r()*.12})`; x.lineWidth=1.1;
      for(let k=1;k<7;k++){ x.beginPath(); x.ellipse(0,0,s*k/7,s*k/7*.72,0,0,7); x.stroke(); } x.restore(); }
    for(let i=0;i<9;i++){ const g=x.createLinearGradient(0,0,512,0), y=r()*512, h=20+r()*50; g.addColorStop(0,'rgba(120,120,120,0)'); g.addColorStop(.5,`rgba(120,120,120,${.10+r()*.10})`); g.addColorStop(1,'rgba(120,120,120,0)');
      x.save(); x.translate(0,y); x.rotate((r()-.5)*.5); x.fillStyle=g; x.fillRect(0,-h/2,512,h); x.restore(); }               // wipe marks
    DT.gloss=new THREE.CanvasTexture(c); DT.gloss.wrapS=DT.gloss.wrapT=THREE.RepeatWrapping; }
  { const c=heightTex(256,(i,j)=>.80+.14*n1(i/16,j/16)+.06*n2(i/3,j/3)); DT.sheen=new THREE.CanvasTexture(c); DT.sheen.wrapS=DT.sheen.wrapT=THREE.RepeatWrapping; }
  return DT; }
function detailPass(c){ const T=detailTex(), seen=new Set(), lum=col=>.2126*col.r+.7152*col.g+.0722*col.b;
  c.G.traverse(o=>{ if(!o.isMesh||!o.geometry.attributes.uv) return; const m=o.material; if(Array.isArray(m)||seen.has(m)||!m.isMeshStandardMaterial||m.transparent||m.roughnessMap) return; seen.add(m);
    if(m.roughness<=.3&&m.metalness<.5&&lum(m.color)<.03&&!m.map){ m.roughnessMap=T.gloss; m.roughness=1; m.needsUpdate=true; }   // gloss black: roughness now .13, with the marks to ~.6
    else if(m.roughness>=.45&&m.metalness<.3){ m.roughnessMap=T.sheen; m.needsUpdate=true; } }); }                                 // matte: 80–100% of its own roughness, unevenly
function* aoJob(c){
  const G=c.G, P=c.P; G.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(G.matrixWorld).invert(), list=[];
  G.traverse(o=>{ if(!o.isMesh||!o.geometry||!o.geometry.attributes.position) return; const m=o.material;
    if(Array.isArray(m)||m.isMeshBasicMaterial||m.transparent) return; list.push(o); });
  // the grid: the cabin interior in car coordinates
  const V=.02, X0=-1.02, Y0=.28, Z0=-1.45, NX=104, NY=90, NZ=126, occ=new Uint8Array(NX*NY*NZ);
  const cell=(x,y,z)=>{ const i=Math.floor((x-X0)/V), j=Math.floor((y-Y0)/V), k=Math.floor((z-Z0)/V);
    return i<0||j<0||k<0||i>=NX||j>=NY||k>=NZ?-1:(k*NY+j)*NX+i; };
  const mats=list.map(o=>new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
  const a=new V3(), b=new V3(), d=new V3(), q=new V3();
  let t0=performance.now();
  // 1. mark the cells every surface passes through
  for(let mi=0;mi<list.length;mi++){ const g=list[mi].geometry, p=g.attributes.position, idx=g.index, M4=mats[mi], n=idx?idx.count:p.count;
    const pt=(i,v)=>v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(M4);
    for(let t=0;t<n;t+=3){ pt(t,a); pt(t+1,b); pt(t+2,d);
      const s=Math.max(1,Math.ceil(Math.max(a.distanceTo(b),a.distanceTo(d),b.distanceTo(d))/(V*.7)));
      for(let u=0;u<=s;u++) for(let w=0;w<=s-u;w++){ const fu=u/s, fw=w/s; q.set(a.x+(b.x-a.x)*fu+(d.x-a.x)*fw,a.y+(b.y-a.y)*fu+(d.y-a.y)*fw,a.z+(b.z-a.z)*fu+(d.z-a.z)*fw);
        const ci=cell(q.x,q.y,q.z); if(ci>=0) occ[ci]=1; } }
    if(performance.now()-t0>6){ yield; t0=performance.now(); } }
  // 2. directions over a hemisphere (around +z), cosine-weighted
  const DIR=[], N=24; for(let i=0;i<N;i++){ const z=Math.sqrt(1-(i+.5)/N), r=Math.sqrt(1-z*z), ph=i*2.39996; DIR.push([Math.cos(ph)*r,Math.sin(ph)*r,z]); }
  const STEPS=[.03,.05,.075,.105,.14], eye=new V3(...P.eye), nm=new THREE.Matrix3(), n0=new V3(), tA=new V3(), tB=new V3(), up=new V3(0,1,0), side=new V3(1,0,0);
  for(let mi=0;mi<list.length;mi++){ const o=list[mi], g=o.geometry, p=g.attributes.position;
    if(!g.attributes.normal) g.computeVertexNormals(); const nr=g.attributes.normal; nm.getNormalMatrix(mats[mi]);
    const col=new Float32Array(p.count*3);
    for(let v=0;v<p.count;v++){ if((v&511)===511&&performance.now()-t0>6){ yield; t0=performance.now(); }   /* big parts: a slice at a time too */
      a.fromBufferAttribute(p,v).applyMatrix4(mats[mi]); n0.fromBufferAttribute(nr,v).applyMatrix3(nm).normalize();
      if(n0.dot(q.copy(eye).sub(a))<0) n0.negate();                                    // the side you see from the seat
      tA.crossVectors(Math.abs(n0.y)<.9?up:side,n0).normalize(); tB.crossVectors(n0,tA);
      let hit=0, wsum=0; a.addScaledVector(n0,V*1.8);                                // start just off the surface, clear of its own cells
      for(const [dx,dy,dz] of DIR){ if(dz<.3) continue; const w=dz; wsum+=w;          // and skip directions that skim along it
        for(let s=0;s<STEPS.length;s++){ const L=STEPS[s], x=a.x+(tA.x*dx+tB.x*dy+n0.x*dz)*L, y=a.y+(tA.y*dx+tB.y*dy+n0.y*dz)*L, z=a.z+(tA.z*dx+tB.z*dy+n0.z*dz)*L, ci=cell(x,y,z);
          if(ci>=0&&occ[ci]){ hit+=w*Math.pow(1-s/STEPS.length,1.6); break; } } }
      const ao=clamp(1-1.15*hit/wsum,.4,1); col[v*3]=col[v*3+1]=col[v*3+2]=ao; }
    const had=g.attributes.color;                                                  // parts with their own shading (the wheel's two-tone rim): multiply in
    if(had&&had.count===p.count) for(let v=0;v<p.count;v++){ col[v*3]*=had.getX(v); col[v*3+1]*=had.getY(v); col[v*3+2]*=had.getZ(v); }
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    if(performance.now()-t0>6){ yield; t0=performance.now(); } }
  // 2b. (cabins with P.aoSoft) a thinned, stitched seat takes the shading as rough dark flecks: even each point out with
  //     its neighbours a few times, and shade the upholstery more lightly
  if(c.aoSoft) for(const o of list){ const g=o.geometry, p=g.attributes.position, col=g.attributes.color, idx=g.index, n=idx?idx.count:p.count;
    const ids=new Int32Array(p.count), seen=new Map(); for(let v=0;v<p.count;v++){ const k=Math.round(p.getX(v)*400)+','+Math.round(p.getY(v)*400)+','+Math.round(p.getZ(v)*400); let id=seen.get(k); if(id===undefined){ id=seen.size; seen.set(k,id); } ids[v]=id; }
    const N=seen.size; let val=new Float32Array(N); const cnt=new Float32Array(N);
    for(let v=0;v<p.count;v++){ val[ids[v]]+=col.getX(v); cnt[ids[v]]++; } for(let i=0;i<N;i++) val[i]/=cnt[i];
    if(performance.now()-t0>6){ yield; t0=performance.now(); }
    for(let it=0;it<5;it++){ const sum=Float32Array.from(val), m=new Float32Array(N).fill(1);
      for(let t=0;t<n;t+=3){ const i=ids[idx?idx.getX(t):t], j=ids[idx?idx.getX(t+1):t+1], k=ids[idx?idx.getX(t+2):t+2];
        sum[i]+=val[j]+val[k]; m[i]+=2; sum[j]+=val[i]+val[k]; m[j]+=2; sum[k]+=val[i]+val[j]; m[k]+=2; }
      for(let i=0;i<N;i++) val[i]=sum[i]/m[i];
      if(performance.now()-t0>6){ yield; t0=performance.now(); } }
    const soft=/Saddle|Leather/.test(o.userData.fin||'')?.5:1;
    for(let v=0;v<p.count;v++){ const a=1-(1-val[ids[v]])*soft; col.setXYZ(v,a,a,a); } }
  // 3. switch the colours on only now, every part at once (a material shared by several parts needs them all to have them)
  for(const o of list){ if(!o.material.vertexColors){ o.material.vertexColors=true; o.material.needsUpdate=true; } }
}
/* The job is stepped from a frame hook, not from update(): update() only runs on frames the game actually redraws, and parked
   with nothing moving it redraws a few times a second or not at all, so the job stalled and the colours never switched on
   (owner 2026-11-22: corner shadows not showing in the live game). Returning true when it finishes makes that frame redraw. */
if(typeof FRAME_HOOKS!=="undefined") FRAME_HOOKS.push(function cockpitAO(){ const c=CK.cab; if(!c||!c.ao||!CK.on) return false;
  let done=true; try{ done=c.ao.next().done; }catch(e){ console.warn('cockpit corner shadows',e); }
  if(done){ c.ao=null; return true; } return false; });
function build(key){
  if(CK.cab&&CK.built===key+'|'+(CARSPEC.paint||0)) return;
  CK.powerKeys=[]; CK.climKeys=[]; CK.hazKeys=[]; CK.hazLamps=[]; CK.startKeys=[]; CK.doorKeys=[]; CK.boatKeys=[]; CK.cabLamps=null; CK.garageKeys=[]; CK.hlLeds=[];
  if(CK.cab) dispose();
  const P=SPECS[specKey(key)]; textures(); updateEnv(true);
  const sc=new THREE.Scene(), root=new THREE.Group(), G=new THREE.Group(); sc.add(root); root.add(G);
  const cam=new THREE.PerspectiveCamera(CK.fov,1,.02,80); cam.rotation.order='YXZ'; sc.add(cam);
  // lights: sky through the glass, the sun (with shadows on Medium/High), a little bounce, gauge glow at night
  const hemi=new THREE.HemisphereLight(0xdfeeff,0x5a524a,.8); sc.add(hemi);
  const sunL=new THREE.DirectionalLight(0xfff2dd,1); sunL.position.set(0,10,0); sc.add(sunL); sc.add(sunL.target);
  sunL.shadow.mapSize.set(2048,2048); const sc2=sunL.shadow.camera; sc2.left=-2.4; sc2.right=2.4; sc2.top=2.4; sc2.bottom=-2.4; sc2.near=.1; sc2.far=30; sunL.shadow.bias=-.0004; sunL.shadow.normalBias=.012; sunL.shadow.radius=3;
  const amb=new THREE.AmbientLight(0xffffff,.06); sc.add(amb);
  const glow=new THREE.PointLight(P.style==='classic'?0xff8a3a:0x8ab4ff,0,1.2,2); glow.position.set(P.wheel.c[0],P.wheel.c[1]+.12,P.wheel.c[2]-.25); G.add(glow);
  const parts={};
  const sled=P.style==='sled', boatV=P.style==='boat', sh=boatV?boatCab(G,P,parts):P.glb?cabinX(G,P,parts):P.style==='tractor'?tractorCab(G,P,parts):sled?sledCab(G,P,parts):shell(G,P,parts);
  if(P.glb||boatV){} else if(P.style==='classic') dashClassic(G,P,parts); else if(P.style==='ev') dashEV(G,P,parts); else if(P.style!=='tractor'&&!sled) dashModern(G,P,parts);
  parts.wheel=sled||boatV||P.glb?parts.wheel||new THREE.Group():steeringWheel(G,P);           // the snowmobile steers with its handlebar (parts.bars)
  if(!sled&&!boatV) wipers(G,P,sh.wsP,parts);
  // head-up display (owner 2026-11-20: "I can't see the gauges in cockpit view"; not in the Navigator — its panoramic dash screen
  // already shows it, owner's request — nor the Model Y, whose centre screen shows the speed, as in the real car): a projected image floating ~2.3 m ahead, just
  // above the hood in the driver's line of sight — speed, limit, gear, revs, next turn. ⚙️ Head-up display / H key.
  if(P.style!=='lux'&&P.style!=='ev'&&!sled&&!boatV){ const T=canvasTex(768,320,true), mt=new THREE.MeshBasicMaterial({map:T.t,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    const hood=P.hood?Math.atan((P.eye[1]-P.hood.yf)/(P.eye[2]-P.hood.zf)):.33, ang=Math.max(.035,hood-.045);   // sits just above this car's hood line
    const g=new THREE.Group(); g.position.set(P.eye[0],P.eye[1]-Math.tan(ang)*2.3,P.eye[2]-2.3); G.add(g); g.lookAt(new V3(...P.eye));
    const m=mesh(new THREE.PlaneGeometry(.6,.25),mt,g,false,false); m.renderOrder=20; parts.hud={T,m:mt,g}; }
  G.position.set(-P.eye[0],-P.eye[1],-P.eye[2]);                   // built in car coordinates; the eye sits at the origin
  CK.cab={scene:sc,root,G,cam,hemi,sunL,amb,glow,P,parts,key,lastDraw:0,rpm:700,gear:0,trip:S.dist||0};
  CK.built=key+'|'+(CARSPEC.paint||0);
  if(P.xp){ detailPass(CK.cab); CK.cab.ao=aoJob(CK.cab); }                                // corner shadows, a few ms a frame (the Expedition here; the XLT once its file is in, in cabinX)
  applyShadows();
}
function dispose(){ const c=CK.cab; if(!c) return;
  c.scene.traverse(o=>{ if(o.geometry) o.geometry.dispose(); const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; for(const m of ms){ for(const k of ['map','emissiveMap']) if(m[k]&&!Object.values(TX).includes(m[k])&&!(MIR.rt&&m[k]===MIR.rt.texture)) m[k].dispose(); m.dispose(); } });
  MATS.length=0; MIR.mats.length=0; MIR.frames.length=0; CK.cab=null; CK.built=null; }
function applyShadows(){ const c=CK.cab; if(!c) return; const want=!!gfx('shd');
  if(want&&!renderer.shadowMap.enabled){ renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; for(const m of MATS) m.needsUpdate=true; }
  c.sunL.castShadow=want; c.sunL.shadow.mapSize.set(QL>=2?2048:1024,QL>=2?2048:1024); if(c.sunL.shadow.map){ c.sunL.shadow.map.dispose(); c.sunL.shadow.map=null; } }

/* ---------- instruments: data ---------- */
function engineState(c,dt){ const A=window.SOUND&&SOUND.state;
  if(window.IGN&&IGN.state==='off') return {rpm:0,gear:0};                   // engine switched off (js/enh/ignition.js)
  if(A&&A.ready&&A.key===c.P.eng&&mode==='car') return {rpm:A.rpm,gear:A.gear};
  const E=window.SOUND&&SOUND.ENG&&SOUND.ENG[c.P.eng]; const v=Math.abs(S.v||0)+(S.ws||0), gas=Math.max(0,S.gas||0);
  if(E&&E.cvt){ const t=gas>.05?Math.min(E.redline,E.engage+(E.clutch-E.engage)*Math.min(1,gas*1.25)+Math.min(1,v/E.top)**2*500):E.idle+Math.min(900,v*22); c.rpm+=(t-c.rpm)*Math.min(1,dt*5); return {rpm:c.rpm,gear:0}; }   /* snowmobile CVT (sound off) */
  if(!E||!E.gears) return {rpm:700+v*45,gear:0};
  const sh=v/E.tyre*60*E.axle, inG=g=>sh*E.gears[g], up=1500+4000*Math.pow(gas,2.5);
  if(c.gear<E.gears.length-1&&inG(c.gear)>up) c.gear++; else if(c.gear>0&&inG(c.gear)<Math.min(1100+1500*Math.pow(gas,2.5),up/1.7)) c.gear--;
  if(S.v<-.2) c.gear=0;
  const t=Math.min(E.redline||6000,Math.max(E.idle||700,inG(c.gear),(E.idle||700)+1500*gas*Math.max(0,1-inG(c.gear)/2200)));
  c.rpm+=(t-c.rpm)*Math.min(1,dt*5); return {rpm:c.rpm,gear:c.gear}; }
function gearLetter(){ if(S.sel) return S.sel;                    // the wheel's selector (shifter / paddles): D, R or N
  const g=S.gas||0; if(S.v<-.2||(g<-.05&&Math.abs(S.v)<.5)) return 'R'; if(Math.abs(S.v)<.05&&Math.abs(g)<.05&&(CK.cab&&CK.cab.still>3)) return 'P'; return 'D'; }
const txt=id=>{ const e=document.getElementById(id); return e?e.textContent.trim():''; };
const navOn=()=>!!(YD.NAV&&YD.NAV.dest&&txt('navDist'));
function hhmm(){ const d=new Date(); let h=d.getHours(); const m=d.getMinutes(); const ap=h>=12?'PM':'AM'; h=h%12||12; return h+':'+String(m).padStart(2,'0')+' '+ap; }
function tempF(){ const t=YD.AT&&YD.AT.temp; return t!=null?t+'°F':'--°F'; }
function limitTxt(){ const e=document.querySelector('#lim b'); const v=e?e.textContent.trim():''; return /\d/.test(v)?v:''; }
function street(){ const r=(typeof roadName==='string'&&roadName)||''; return r; }

/* ---------- instruments: drawing ---------- */
// a turn-signal arrow (dir -1 left, 1 right) centred at cx, cy, sz across, filled green with a soft glow
function sigArrow(x,cx,cy,sz,dir){ const h=sz*.5; x.save(); x.shadowColor='rgba(40,255,90,.9)'; x.shadowBlur=sz*.3; x.fillStyle='#2ee05a'; x.beginPath();
  x.moveTo(cx+dir*sz/2,cy); x.lineTo(cx,cy-h); x.lineTo(cx,cy-h*.45); x.lineTo(cx-dir*sz/2,cy-h*.45); x.lineTo(cx-dir*sz/2,cy+h*.45); x.lineTo(cx,cy+h*.45); x.lineTo(cx,cy+h); x.closePath(); x.fill(); x.restore(); }
function sigArrows(x,d,cx,cy,gap,sz){ if(d.bl) sigArrow(x,cx-gap,cy,sz,-1); if(d.br) sigArrow(x,cx+gap,cy,sz,1); }
function drawSport(cl,d){ const x=cl.T.x, W=cl.w, H=cl.h;
  // a digital cluster drawn as two round dials (rev counter left, speedometer right) with the trip computer between them
  x.fillStyle='#020306'; x.fillRect(0,0,W,H);
  const R=H*.43, cy=H*.5, L=H*.5+6, Rt=W-H*.5-6;
  const dial=(cx,val,max,step,minor,fmt,red,unitTop,unitBot)=>{
    const a0=135*DEG, a1=405*DEG, A=v=>a0+(a1-a0)*clamp(v/max,0,1);
    const bg=x.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.05); bg.addColorStop(0,'#0a0f18'); bg.addColorStop(1,'#04060a'); x.fillStyle=bg; x.beginPath(); x.arc(cx,cy,R*1.04,0,7); x.fill();
    x.strokeStyle='#2a3240'; x.lineWidth=3; x.beginPath(); x.arc(cx,cy,R*1.03,0,7); x.stroke();
    if(red){ x.strokeStyle='#c4232e'; x.lineWidth=9; x.beginPath(); x.arc(cx,cy,R*.93,A(red),a1); x.stroke(); }
    for(let v=0;v<=max+1e-6;v+=minor){ const a=A(v), mj=Math.abs(v/step-Math.round(v/step))<1e-6, r1=R*.98, r2=R*(mj?.84:.91);
      x.strokeStyle=red&&v>=red?'#e04050':'#dfe6f0'; x.lineWidth=mj?4:2; x.beginPath(); x.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1); x.lineTo(cx+Math.cos(a)*r2,cy+Math.sin(a)*r2); x.stroke();
      if(mj){ x.fillStyle='#e8eef7'; x.font=`500 ${Math.round(R*.15)}px "Helvetica Neue",system-ui,Arial`; x.textAlign='center'; x.textBaseline='middle'; x.fillText(fmt(v),cx+Math.cos(a)*R*.68,cy+Math.sin(a)*R*.68); } }
    // needle with a soft blue sweep behind it
    const a=A(val); const sw=x.createLinearGradient(cx,cy,cx+Math.cos(a)*R,cy+Math.sin(a)*R); sw.addColorStop(0,'rgba(60,140,255,0)'); sw.addColorStop(1,'rgba(60,140,255,.35)');
    x.fillStyle=sw; x.beginPath(); x.moveTo(cx,cy); x.arc(cx,cy,R*.9,Math.max(a0,a-.5),a); x.closePath(); x.fill();
    x.strokeStyle='#f4f8ff'; x.lineWidth=5; x.lineCap='round'; x.beginPath(); x.moveTo(cx+Math.cos(a)*R*.25,cy+Math.sin(a)*R*.25); x.lineTo(cx+Math.cos(a)*R*.95,cy+Math.sin(a)*R*.95); x.stroke();
    x.fillStyle='#0b0f16'; x.beginPath(); x.arc(cx,cy,R*.22,0,7); x.fill(); x.strokeStyle='#3a4352'; x.lineWidth=2; x.stroke();
    x.fillStyle='#9fb0c8'; x.font=`500 ${Math.round(R*.09)}px system-ui,Arial`; x.textAlign='center'; x.fillText(unitTop,cx,cy+R*.42); x.fillText(unitBot,cx,cy+R*.54); };
  dial(L,d.rpm/1000,d.tach,1,.5,v=>String(v),d.red,'RPM','x1000');
  dial(Rt,d.mph,d.vmax,20,10,v=>String(v),0,'MPH','');
  // middle: digital speed, gear selector, trip, street / next turn
  const mx=W/2; x.textAlign='center'; x.textBaseline='middle';
  const mid=x.createLinearGradient(0,0,0,H); mid.addColorStop(0,'#06101f'); mid.addColorStop(1,'#020306'); x.fillStyle=mid; x.fillRect(L+R*1.08,H*.08,Rt-L-R*2.16,H*.84);
  x.fillStyle='#7fb2ff'; x.fillRect(L+R*1.12,H*.12,Rt-L-R*2.24,2);
  sigArrows(x,d,mx,H*.2,(Rt-L-R*2.24)/2-H*.07,H*.11);
  x.fillStyle='#ffffff'; x.font=`600 ${Math.round(H*.2)}px "Helvetica Neue",system-ui,Arial`; x.fillText(String(d.mph),mx,H*.34);
  x.fillStyle='#9fb0c8'; x.font=`500 ${Math.round(H*.06)}px system-ui`; x.fillText('MPH',mx,H*.46);
  if(d.nav){ x.fillStyle='#5aa0ff'; x.font=`700 ${Math.round(H*.11)}px system-ui`; x.fillText(d.navArrow||'↑',mx-H*.16,H*.62); x.fillStyle='#e8eef8'; x.font=`600 ${Math.round(H*.07)}px system-ui`; x.textAlign='left'; x.fillText(d.navDist,mx-H*.06,H*.62); x.textAlign='center'; }
  else { x.fillStyle='#c9d3e3'; x.font=`500 ${Math.round(H*.06)}px system-ui`; x.fillText(d.street.slice(0,22),mx,H*.62); }
  if(d.limit){ const bx=mx+H*.3; x.fillStyle='#fff'; x.fillRect(bx-H*.06,H*.52,H*.12,H*.16); x.fillStyle='#000'; x.font=`800 ${Math.round(H*.07)}px Arial`; x.fillText(d.limit,bx,H*.62); }
  x.fillStyle='#7f8aa0'; x.font=`500 ${Math.round(H*.05)}px system-ui`; x.fillText('TRIP '+d.trip+' mi  ·  '+d.temp,mx,H*.76);
  const G=['P','R','N','D','L']; G.forEach((g,i)=>{ x.fillStyle=g===d.gearL?'#ff5a3c':'#6c7588'; x.font=`${g===d.gearL?700:500} ${Math.round(H*.075)}px system-ui`; x.fillText(g,mx+(i-2)*H*.09,H*.88); });
  cl.T.t.needsUpdate=true; }
function drawHud(h,d){ const x=h.T.x, W=h.T.c.width, H=h.T.c.height; x.clearRect(0,0,W,H);
  const col='#a8ffd8', dim='rgba(168,255,216,.55)'; x.textAlign='center'; x.textBaseline='middle'; x.shadowColor='rgba(120,255,200,.6)'; x.shadowBlur=8;
  // speed in the middle, MPH under it
  x.fillStyle=col; x.font='600 132px "Helvetica Neue",system-ui,Arial'; x.fillText(String(d.mph),W/2,H*.40);
  x.fillStyle=dim; x.font='600 30px system-ui,Arial'; x.fillText('MPH',W/2,H*.73);
  // rev bar along the bottom (red-line ticks in red)
  const bw=W*.52, bx=W/2-bw/2, by=H*.88, f=clamp(d.rpm/(d.tach*1000),0,1), rl=d.red/d.tach;
  x.fillStyle='rgba(168,255,216,.18)'; x.fillRect(bx,by,bw,8); x.fillStyle=f>rl?'#ff7a6a':col; x.fillRect(bx,by,bw*f,8);
  x.fillStyle='#ff7a6a'; x.fillRect(bx+bw*rl,by-6,3,20);
  // gear on the left, speed limit on the right (red ring if you're over it)
  x.fillStyle=col; x.font='700 64px system-ui,Arial'; x.fillText(d.gearL,W*.14,H*.42); x.fillStyle=dim; x.font='600 22px system-ui'; x.fillText('GEAR',W*.14,H*.66);
  if(d.limit){ const lx=W*.86, ly=H*.42, over=d.mph>+d.limit+4; x.lineWidth=7; x.strokeStyle=over?'#ff6a5a':col; x.beginPath(); x.arc(lx,ly,52,0,7); x.stroke();
    x.fillStyle=over?'#ff8a7a':col; x.font='700 48px system-ui,Arial'; x.fillText(d.limit,lx,ly+2); }
  sigArrows(x,d,W/2,H*.40,W*.25,58);
  // next turn across the top while a route is set
  if(d.nav){ x.fillStyle=col; x.font='700 46px system-ui'; x.textAlign='right'; x.fillText(d.navArrow||'↑',W/2-12,H*.08+18); x.textAlign='left'; x.font='600 34px system-ui'; x.fillText(d.navDist,W/2+4,H*.08+20); }
  x.shadowBlur=0; h.T.t.needsUpdate=true; }
function drawPano(pn,d){ const x=pn.T.x, W=pn.w, H=pn.h; x.fillStyle='#03050a'; x.fillRect(0,0,W,H);
  const g=x.createLinearGradient(0,0,W,0); g.addColorStop(0,'#0b1220'); g.addColorStop(.45,'#05070c'); g.addColorStop(1,'#0b1018'); x.fillStyle=g; x.fillRect(0,0,W,H);
  const k=H/100, s=v=>Math.round(v*k);
  x.textBaseline='middle'; x.textAlign='center';
  // speed + gear in front of the driver (the wheel's position along the strip)
  const cx=W*((CK.cab.P.wheel.c[0]-CK.cab.P.pano.x0)/(CK.cab.P.pano.x1-CK.cab.P.pano.x0));
  x.fillStyle='#f4efe6'; x.font=`300 ${s(64)}px "Helvetica Neue",system-ui,Arial`; x.fillText(String(d.mph),cx,H*.48);
  x.fillStyle='#a99f8f'; x.font=`500 ${s(14)}px system-ui`; x.fillText('MPH',cx,H*.86);
  sigArrows(x,d,cx,H*.2,W*.045,s(26));
  // rpm bar left of the speed, gear right
  const bw=W*.10; x.fillStyle='#1c222c'; x.fillRect(cx-bw-W*.05,H*.45,bw,s(5)); x.fillStyle='#e9dcc6'; x.fillRect(cx-bw-W*.05,H*.45,bw*clamp(d.rpm/(d.tach*1000),0,1),s(5));
  x.font=`500 ${s(13)}px system-ui`; x.fillStyle='#a99f8f'; x.fillText('RPM',cx-bw/2-W*.05,H*.70);
  x.fillStyle='#f4efe6'; x.font=`500 ${s(40)}px system-ui`; x.fillText(d.gearL,cx+W*.08,H*.48);
  if(d.limit){ const lx=cx+W*.13; x.fillStyle='#f4efe6'; x.fillRect(lx-s(17),H*.12,s(34),s(46)); x.fillStyle='#000'; x.font=`700 ${s(8)}px Arial`; x.fillText('LIMIT',lx,H*.12+s(8)); x.font=`800 ${s(22)}px Arial`; x.fillText(d.limit,lx,H*.12+s(30)); }
  // middle: navigation or the street, time, outside temp
  const mx=W*.52; x.fillStyle='#e9dcc6';
  if(d.nav){ x.font=`600 ${s(40)}px system-ui`; x.fillText(d.navArrow||'↑',mx-W*.06,H*.5); x.textAlign='left'; x.font=`500 ${s(26)}px system-ui`; x.fillText(d.navDist,mx-W*.03,H*.36); x.fillStyle='#a99f8f'; x.font=`400 ${s(18)}px system-ui`; x.fillText(d.navStreet.slice(0,30),mx-W*.03,H*.68); x.textAlign='center'; }
  else { x.font=`400 ${s(24)}px system-ui`; x.fillText(d.street.slice(0,34),mx,H*.5); }
  x.fillStyle='#a99f8f'; x.font=`400 ${s(22)}px system-ui`; x.fillText(d.time,W*.80,H*.40); x.font=`400 ${s(18)}px system-ui`; x.fillText(d.temp+'  ·  '+d.wx,W*.80,H*.70);
  x.fillStyle='#e9dcc6'; x.font=`300 ${s(18)}px system-ui`; x.fillText('Trip '+d.trip+' mi',W*.93,H*.55);
  pn.T.t.needsUpdate=true; }
// moving map: nearby roads around the car, heading up, with the route, in the box R; th = colours
function drawMap(x,R,th){
  const cx=R.cx, cy=R.cy, sc0=R.s, X1=R.x+R.w, Y1=R.y+R.h;
  x.save(); x.beginPath(); x.rect(R.x,R.y,R.w,R.h); x.clip();
  x.fillStyle=th.land; x.fillRect(R.x,R.y,R.w,R.h);
  const h=(S.hdg||0)*DEG, ch=Math.cos(h), sh=Math.sin(h);
  const tr=(ex,ny)=>{ const f=ex*sh+ny*ch, r=ex*ch-ny*sh; return [cx+r*sc0,cy-f*sc0]; };
  const rg=typeof roadGeo==='object'&&roadGeo.segs;
  if(rg){ const kx=111320*Math.cos(roadGeo.lat*DEG), ox=(S.lng-roadGeo.lng)*kx, oy=(S.lat-roadGeo.lat)*111320;
    x.lineCap='round'; for(const pass of [0,1]) for(const s of rg){ const a=tr(s[0]-ox,s[1]-oy), b=tr(s[2]-ox,s[3]-oy);
      if((a[0]<R.x-50&&b[0]<R.x-50)||(a[0]>X1+50&&b[0]>X1+50)||(a[1]<R.y&&b[1]<R.y)||(a[1]>Y1+50&&b[1]>Y1+50)) continue;
      x.strokeStyle=pass?th.road:th.edge; x.lineWidth=Math.max(2,s[4]*sc0*2)+(pass?0:5); x.beginPath(); x.moveTo(a[0],a[1]); x.lineTo(b[0],b[1]); x.stroke(); } }
  const N=YD.NAV; if(N&&N.coords&&N.dest){ x.strokeStyle=th.route; x.lineWidth=9; x.beginPath(); let first=true; const kx=111320*Math.cos(S.lat*DEG);
    for(let i=Math.max(0,(N.idx||0));i<N.coords.length&&i<(N.idx||0)+400;i++){ const c=N.coords[i], p=tr((c[0]-S.lng)*kx,(c[1]-S.lat)*111320); if(first){ x.moveTo(p[0],p[1]); first=false; } else x.lineTo(p[0],p[1]); } x.stroke(); }
  // the car arrow
  x.fillStyle=th.arrow; x.strokeStyle=th.arrowEdge; x.lineWidth=4; x.beginPath(); x.moveTo(cx,cy-20); x.lineTo(cx+14,cy+14); x.lineTo(cx,cy+6); x.lineTo(cx-14,cy+14); x.closePath(); x.fill(); x.stroke();
  x.restore(); }
// what's playing, along the bottom of the centre screen (music.js)
// album covers for the screen: loaded once each, with CORS (a picture without it would spoil the screen's texture, so
// those just don't load and the note shows instead)
const COVERS=new Map();
function cover(u){ let c=COVERS.get(u); if(!c){ if(COVERS.size>40) COVERS.clear(); const i=new Image(); i.crossOrigin='anonymous'; c={i,ok:false};
    i.onload=()=>{ c.ok=true; dirty=true; }; i.onerror=()=>{ c.ok=false; }; i.src=u; COVERS.set(u,c); } return c.ok?c.i:null; }
function musicBar(sc,lift){ const n=window.MUSIC&&MUSIC.info&&MUSIC.info(); if(!n) return; const x=sc.T.x, W=sc.w, H=sc.h, bh=Math.round(H*.13)-0, y=H-bh-(lift||0);
  x.fillStyle='rgba(8,10,14,.92)'; x.fillRect(0,y,W,bh); x.fillStyle='#2b3340'; x.fillRect(0,y,W,3);
  if(n.dur) { x.fillStyle='#4f8ef7'; x.fillRect(0,y,W*Math.min(1,n.pos/n.dur),3); }
  const f=Math.round(bh*.36); x.textBaseline='middle'; x.textAlign='left'; x.fillStyle='#e8edf4'; x.font=`600 ${f}px system-ui,Arial`;
  const t=(n.playing?(n.live?'📻  ':'♪  '):'⏸  ')+n.title, a=n.artist?'  —  '+n.artist:''; let line=t+a; while(x.measureText(line).width>W*.94&&line.length>4) line=line.slice(0,-2);
  x.fillText(line===t+a?line:line+'…',W*.03,y+bh/2+2); sc.T.t.needsUpdate=true; }
/* The Explorer's centre screen while you drive (jjcodesnow 2026-12-28, his photo): a blue status bar with the time and the outside temperature, Search / Home / Work along the top,
   a Menu key and zoom keys, the map in dark teal with white-edged roads and a green route, a red arrow, the place name and a compass box at the bottom, and the
   six-key bar (Home, Audio, Phone, Nav lit, Apps, Settings). Our own drawing: no maker's name. Drawn in 512 wide units. */
const SYNC_NB=68;
function syncIcon(x,k,cx,cy,r,col){ x.save(); x.strokeStyle=x.fillStyle=col; x.lineWidth=Math.max(1.6,r*.14); x.lineCap=x.lineJoin='round';
  if(k==='search'){ x.beginPath(); x.arc(cx-r*.12,cy-r*.12,r*.52,0,7); x.stroke(); x.beginPath(); x.moveTo(cx+r*.26,cy+r*.26); x.lineTo(cx+r*.72,cy+r*.72); x.stroke(); }
  else if(k==='home'){ x.beginPath(); x.moveTo(cx-r*.75,cy); x.lineTo(cx,cy-r*.7); x.lineTo(cx+r*.75,cy); x.lineTo(cx+r*.55,cy); x.lineTo(cx+r*.55,cy+r*.62); x.lineTo(cx+r*.16,cy+r*.62); x.lineTo(cx+r*.16,cy+r*.18); x.lineTo(cx-r*.16,cy+r*.18); x.lineTo(cx-r*.16,cy+r*.62); x.lineTo(cx-r*.55,cy+r*.62); x.lineTo(cx-r*.55,cy); x.closePath(); x.stroke(); }
  else if(k==='work'){ x.strokeRect(cx-r*.18,cy-r*.72,r*.62,r*1.4); x.strokeRect(cx-r*.7,cy-r*.12,r*.52,r*.8); for(const [a,b] of [[.02,-.5],[.02,-.18],[.02,.14],[.02,.46]]) x.fillRect(cx+r*a,cy+r*b,r*.14,r*.1); }
  else if(k==='menu'){ for(const dy of [-.5,0,.5]){ x.beginPath(); x.moveTo(cx-r*.6,cy+r*dy); x.lineTo(cx+r*.6,cy+r*dy); x.stroke(); } }
  else if(k==='audio'){ x.beginPath(); x.moveTo(cx+r*.5,cy-r*.7); x.lineTo(cx+r*.5,cy+r*.35); x.stroke(); x.beginPath(); x.ellipse(cx+r*.1,cy+r*.42,r*.42,r*.3,-.4,0,7); x.fill(); x.beginPath(); x.moveTo(cx+r*.5,cy-r*.7); x.quadraticCurveTo(cx+r*.2,cy-r*.45,cx+r*.62,cy-r*.15); x.stroke(); }
  else if(k==='phone'){ const ax=cx+r*.55, ay=cy-r*.55, R=r*1.05, a0=1.75, a1=3.0; x.lineWidth=r*.36; x.beginPath(); x.arc(ax,ay,R,a0,a1); x.stroke(); for(const a of [a0,a1]){ x.beginPath(); x.arc(ax+Math.cos(a)*R,ay+Math.sin(a)*R,r*.3,0,7); x.fill(); } }
  else if(k==='nav'){ x.beginPath(); x.moveTo(cx,cy-r*.78); x.lineTo(cx+r*.58,cy+r*.62); x.lineTo(cx,cy+r*.3); x.lineTo(cx-r*.58,cy+r*.62); x.closePath(); x.fill(); }
  else if(k==='apps'){ for(const i of [-1,0,1]) for(const j of [-1,0,1]) x.fillRect(cx+i*r*.5-r*.16,cy+j*r*.5-r*.16,r*.32,r*.32); }
  else if(k==='set'){ for(const [dy,kx] of [[-.5,-.2],[0,.35],[.5,-.05]]){ x.beginPath(); x.moveTo(cx-r*.7,cy+r*dy); x.lineTo(cx+r*.7,cy+r*dy); x.stroke(); x.beginPath(); x.arc(cx+r*kx,cy+r*dy,r*.2,0,7); x.fill(); } }
  x.restore(); }
function syncBar(x,W,y,H,sel){ const g=x.createLinearGradient(0,y,0,y+H); g.addColorStop(0,'#2149c4'); g.addColorStop(1,'#16339a'); x.fillStyle=g; x.fillRect(0,y,W,H);
  const T=[['home','Home'],['audio','Audio'],['phone','Phone'],['nav','Nav'],['apps','Apps'],['set','Settings']], w=W/6; x.textAlign='center'; x.textBaseline='middle';
  T.forEach(([k,t],i)=>{ const cx=w*(i+.5), on=k===sel, white=sel&&sel.white===k; if(white){ x.fillStyle='#f4f7fc'; x.fillRect(cx-w/2,y,w,H); }
    if(on){ x.fillStyle='#3a6df0'; x.beginPath(); x.arc(cx,y+H*.37,H*.37,0,7); x.fill(); x.strokeStyle='#cfe0ff'; x.lineWidth=2.2; x.stroke(); }
    syncIcon(x,k,cx,y+H*(on?.37:.38),H*.20,white?'#2149c4':'#ffffff'); x.fillStyle=white?'#2149c4':'#e8eeff'; x.font='600 11px system-ui,Arial'; x.fillText(t,cx,y+H*.88); }); }
function drawSync(sc,d){ const x=sc.T.x, S=sc.w/512, W=512, H=sc.h/S, TB=54, NB=SYNC_NB, TOP=TB+78;
  x.save(); x.scale(S,S); x.textBaseline='middle';
  x.fillStyle='#17434d'; x.fillRect(0,0,W,H);
  drawMap(x,{x:0,y:TB,w:W,h:H-TB-NB,cx:W*.5,cy:H*.60,s:(H*.55)/210},{land:'#1b4a55',edge:'#e3f1f3',road:'#1b4a55',route:'#35d081',arrow:'#e5332e',arrowEdge:'#7a1613'});
  /* the status bar */
  { const g=x.createLinearGradient(0,0,W,0); g.addColorStop(0,'#16288a'); g.addColorStop(.55,'#2a52cf'); g.addColorStop(1,'#1d3aa8'); x.fillStyle=g; x.fillRect(0,0,W,TB);
    x.fillStyle='#fff'; x.textAlign='left'; x.font='700 25px system-ui,Arial'; x.fillText('LO',22,TB*.56); x.textAlign='right'; x.fillText('LO',W-20,TB*.56);
    x.textAlign='center'; x.font='600 27px system-ui,Arial'; x.fillText((d.time||'').replace(/ ?[AP]M/,'')+'   '+(d.temp||'').replace('F',''),W*.5,TB*.56);
    for(let i=0;i<4;i++){ x.fillStyle=i<3?'#fff':'rgba(255,255,255,.4)'; x.fillRect(W-120+i*5,TB*.56+8-i*4-4,3,i*4+4); } x.strokeStyle='#fff'; x.lineWidth=2; for(const r of [5,9,13]){ x.beginPath(); x.arc(W-92,TB*.56+9,r,-2.2,-.94); x.stroke(); } }
  /* Search, Home, Work */
  { x.fillStyle='rgba(30,72,196,.93)'; x.fillRect(0,TB,W,72); x.fillStyle='rgba(255,255,255,.22)'; x.fillRect(W/3,TB+8,1.5,56); x.fillRect(W*2/3,TB+8,1.5,56);
    [['search','Search'],['home','Home'],['work','Work']].forEach(([k,t],i)=>{ const cx=W*(i+.5)/3; syncIcon(x,k,cx,TB+25,15,'#fff'); x.fillStyle='#fff'; x.textAlign='center'; x.font='600 19px system-ui,Arial'; x.fillText(t,cx,TB+55); });
    x.fillStyle='rgba(30,72,196,.93)'; rr(x,0,TOP,164,46,3); x.fill(); syncIcon(x,'menu',26,TOP+23,12,'#fff'); x.fillStyle='#fff'; x.textAlign='left'; x.font='600 19px system-ui,Arial'; x.fillText('Menu',60,TOP+24);
    [['+',0],['\u2013',1],['A',2]].forEach(([t,i])=>{ const y=TOP+i*54; x.fillStyle=i==2?'#fff':'rgba(30,72,196,.93)'; rr(x,W-56,y,56,48,2); x.fill(); x.fillStyle=i==2?'#2149c4':'#fff'; x.textAlign='center'; x.font='700 28px system-ui,Arial'; x.fillText(t,W-28,y+25); }); }
  /* the next turn, when you are being guided */
  if(d.nav){ x.fillStyle='rgba(10,28,70,.9)'; rr(x,0,TOP+56,330,52,6); x.fill(); x.fillStyle='#fff'; x.textAlign='left'; x.font='700 30px system-ui,Arial'; x.fillText(d.navArrow||'\u2191',14,TOP+83); x.font='600 21px system-ui,Arial'; x.fillText(d.navDist,52,TOP+72); x.fillStyle='#bcd0ff'; x.font='400 15px system-ui,Arial'; x.fillText((d.navStreet||'').slice(0,28),52,TOP+95); }
  /* the place, a compass box and the scale */
  { const y=H-NB-26, n=(d.town||d.street||'').slice(0,30); x.textAlign='center'; x.font='700 21px system-ui,Arial'; x.lineWidth=5; x.strokeStyle='rgba(8,30,40,.8)'; x.lineJoin='round'; x.strokeText(n,W*.52,y); x.fillStyle='#fff'; x.fillText(n,W*.52,y);
    x.fillStyle='rgba(20,48,130,.88)'; x.fillRect(0,H-NB-60,92,40); x.fillStyle='#fff'; x.textAlign='left'; x.font='700 24px system-ui,Arial'; x.fillText((d.compass||'N').split(' ')[0],12,H-NB-39); x.fillRect(66,H-NB-54,2,28);
    const m=48/((H*.55)/210), ft=m*3.281, nice=ft>=1000?Math.round(ft/500)*500:ft>=200?Math.round(ft/100)*100:Math.round(ft/50)*50||50, lab=nice>=1000?(nice/5280).toFixed(2)+' mi':nice+' ft'; const bw=nice/3.281*((H*.55)/210);
    x.strokeStyle='#e9f6f8'; x.lineWidth=2; x.beginPath(); x.moveTo(8,H-NB-70); x.lineTo(8+bw,H-NB-70); x.moveTo(8,H-NB-75); x.lineTo(8,H-NB-65); x.moveTo(8+bw,H-NB-75); x.lineTo(8+bw,H-NB-65); x.stroke(); x.fillStyle='#e9f6f8'; x.font='600 12px system-ui,Arial'; x.fillText(lab,12+bw,H-NB-70); }
  syncBar(x,W,H-NB,NB,'nav');
  x.restore(); sc.T.t.needsUpdate=true; }
/* The same screen in reverse (his second photo): the status bar in white, the camera in a window at the top left with the guide lines over it, a small view from above beside it,
   "check surroundings", the car from above with the rear sensor lit, and the key bar with Audio lit white. The camera itself is the picture under the clear window. */
function drawRearSync(p,gap){ const o=p.bc.OT, x=o.x, S=o.c.width/512, W=512, H=o.c.height/S, TB=54, NB=SYNC_NB, cw=W*SYNC_CAM.w, c0=H*SYNC_CAM.y, c1=H*(SYNC_CAM.y+SYNC_CAM.h), blue='#2a56c8', near=gap!=null&&gap<.5, mid=gap!=null&&gap<1.2, col=gap==null||gap>=1.8?'#3ccf6a':mid?(near?'#ef4444':'#ff9f1a'):'#facc15';
  x.setTransform(S,0,0,S,0,0); x.clearRect(0,0,W,H); x.textBaseline='middle'; x.textAlign='center';
  x.fillStyle='#f7f9fc'; x.fillRect(0,0,W,H);
  x.fillStyle='#1d2c52'; x.font='600 27px system-ui,Arial'; x.fillText(hhmm().replace(/ ?[AP]M/,'')+'   '+tempF().replace('F',''),W*.5,TB*.56);
  x.fillStyle='#0b0c0e'; x.fillRect(0,TB,W,c1-TB); x.clearRect(0,c0,cw,c1-c0);
  /* the view from above: the car, the stall lines, a bar at the back */
  { const X=cw, w=W-cw, cx=X+w/2, cy=(TB+c1)/2+8; x.fillStyle='#2b2e33'; x.fillRect(X,TB,w,c1-TB); x.strokeStyle='#d6d9de'; x.lineWidth=2; x.beginPath(); x.moveTo(cx-44,TB+4); x.lineTo(cx-44,c1-4); x.moveTo(cx+44,TB+4); x.lineTo(cx+44,c1-4); x.stroke();
    x.fillStyle='#14161a'; rr(x,cx-23,cy-58,46,116,12); x.fill(); x.fillStyle='#3a3e45'; rr(x,cx-17,cy-40,34,26,6); x.fill(); rr(x,cx-17,cy+8,34,22,6); x.fill(); x.fillStyle='#e0a830'; rr(x,cx+30,cy-52,5,70,2); x.fill(); x.fillStyle=col; rr(x,cx-22,c1-30,44,6,3); x.fill(); }
  /* back key, and the guide lines inside the window */
  x.fillStyle='#f7f9fc'; rr(x,8,TB+8,52,38,4); x.fill(); x.strokeStyle='#1d2c52'; x.lineWidth=3; x.lineCap='round'; x.beginPath(); x.moveTo(44,TB+27); x.lineTo(24,TB+27); x.moveTo(32,TB+19); x.lineTo(24,TB+27); x.lineTo(32,TB+35); x.stroke();
  { const wh=c1-c0, by=c1-6, ty=c0+wh*.30, bl=cw*.12, br=cw*.88, tl=cw*.36, tr=cw*.64, at=k=>[lerp(bl,tl,k),lerp(br,tr,k),lerp(by,ty,k)]; x.save(); x.beginPath(); x.rect(0,c0,cw,wh); x.clip(); x.lineWidth=5;
    for(const [k0,k1,cc] of [[0,.28,'#ef4444'],[.28,.58,'#facc15'],[.58,1,'#22c55e']]){ const a=at(k0), b=at(k1); x.strokeStyle=cc; x.beginPath(); x.moveTo(a[0],a[2]); x.lineTo(b[0],b[2]); x.moveTo(a[1],a[2]); x.lineTo(b[1],b[2]); x.stroke(); x.beginPath(); x.moveTo(b[0],b[2]); x.lineTo(b[0]+(b[1]-b[0])*.16,b[2]); x.moveTo(b[1],b[2]); x.lineTo(b[1]-(b[1]-b[0])*.16,b[2]); x.stroke(); }
    if(gap!=null&&gap<2.4){ x.fillStyle='rgba(0,0,0,.6)'; rr(x,cw/2-70,c0+10,140,near?66:40,10); x.fill(); x.fillStyle=near?'#ef4444':mid?'#facc15':'#22c55e'; x.font='800 '+(near?34:24)+'px system-ui,Arial'; x.fillText(near?'STOP':gap.toFixed(1)+' m',cw/2,c0+(near?30:30)); if(near){ x.font='600 14px system-ui,Arial'; x.fillText('Obstacle behind',cw/2,c0+56); } }
    x.restore(); }
  /* three small signs, the message, the car */
  { const y=c1+36; x.strokeStyle=blue; x.fillStyle=blue; x.lineWidth=2;
    for(const [i,xx] of [[0,170],[1,256],[2,342]]){ x.beginPath(); x.arc(xx,y,19,0,7); x.stroke();
      if(i===0){ x.strokeRect(xx-6,y-8,12,16); x.beginPath(); x.arc(xx,y,12,-.9,.9); x.stroke(); } else if(i===1){ x.beginPath(); x.arc(xx,y-7,3.5,0,7); x.fill(); x.beginPath(); x.moveTo(xx-6,y+9); x.lineTo(xx-5,y-1); x.lineTo(xx+5,y-1); x.lineTo(xx+6,y+9); x.stroke(); } else { for(const r of [5,9,13]){ x.beginPath(); x.arc(xx-8,y+8,r,-1.5,.1); x.stroke(); } } }
    x.font='600 19px system-ui,Arial'; x.fillText('Please check surroundings for safety',W*.5,y+50);
    const cy=(y+64+H-NB)/2+8; x.fillStyle='#c4cad3'; x.strokeStyle='#8a94a2'; x.lineWidth=2; rr(x,W/2-30,cy-62,60,124,16); x.fill(); x.stroke(); x.fillStyle='#4b525d'; rr(x,W/2-22,cy-42,44,30,8); x.fill(); rr(x,W/2-22,cy+10,44,26,8); x.fill();
    x.fillStyle='#e8a42e'; rr(x,W/2+36,cy-52,6,76,3); x.fill(); x.strokeStyle=col; x.lineWidth=7; x.beginPath(); x.arc(W/2,cy+58,36,.3,Math.PI-.3); x.stroke(); }
  syncBar(x,W,H-NB,NB,{white:'audio'}); }
function drawScreen(sc,d,lux){ const x=sc.T.x, W=sc.w, H=sc.h; const bg=lux?'#0e0d0b':'#0c0f14'; x.fillStyle=bg; x.fillRect(0,0,W,H);
  drawMap(x,{x:0,y:56,w:W,h:H-56,cx:W*.5,cy:H*.66,s:(H*.55)/220},                       // ~220 m from the car to the top
    {land:lux?'#171512':'#121820',edge:lux?'#2a2722':'#212a36',road:lux?'#5b554b':'#4a5566',route:'#3d8bff',arrow:'#ffffff',arrowEdge:lux?'#c9b79c':'#3d8bff'});
  // status bar
  x.fillStyle=lux?'#1a1814':'#141a22'; x.fillRect(0,0,W,56); x.fillStyle=lux?'#e9dcc6':'#e8eef8'; x.font='500 26px system-ui,Arial'; x.textBaseline='middle';
  x.textAlign='left'; x.fillText(d.time,22,29); x.textAlign='right'; x.fillText(d.temp,W-22,29); x.textAlign='center'; x.font='600 24px system-ui'; x.fillText(d.compass,W/2,29);
  // bottom banner: next turn or street
  x.fillStyle='rgba(0,0,0,.6)'; x.fillRect(0,H-64,W,64); x.fillStyle='#fff'; x.textAlign='left'; x.font='600 28px system-ui';
  if(d.nav){ x.fillText((d.navArrow||'↑')+'  '+d.navDist+'  ·  '+d.navStreet.slice(0,30),22,H-32); x.textAlign='right'; x.font='400 22px system-ui'; x.fillText(d.eta,W-22,H-32); }
  else x.fillText(d.street||'—',22,H-32);
  if(d.limit){ x.fillStyle='#fff'; x.fillRect(W-82,72,62,72); x.fillStyle='#000'; x.textAlign='center'; x.font='700 13px Arial'; x.fillText('SPEED',W-51,86); x.fillText('LIMIT',W-51,100); x.font='800 30px Arial'; x.fillText(d.limit,W-51,124); }
  sc.T.t.needsUpdate=true; }
// Model Y centre screen (no cluster behind the wheel): on the left, the "car" panel — gear, speed, speed limit, battery,
// turn signals and the driving picture (your lane, other cars near you, blue lane lines while AUTO drives); on the right
// the map with the next turn; along the bottom the dock (car, climate, apps, volume). Light by day, dark after dusk.
function rr(x,X,Y,w,h,r){ x.beginPath(); x.moveTo(X+r,Y); x.arcTo(X+w,Y,X+w,Y+h,r); x.arcTo(X+w,Y+h,X,Y+h,r); x.arcTo(X,Y+h,X,Y,r); x.arcTo(X,Y,X+w,Y,r); x.closePath(); }
function drawEV(sc,d){ const x=sc.T.x, W=sc.w, H=sc.h, k=YD.AT?(YD.AT.k||0):0, dark=k>.45;
  const C=dark?{bg:'#111214',fg:'#f2f3f5',dim:'#7c8088',lane:'#5d626b',car:'#c9ccd2',other:'#6c717a',dock:'#0a0a0b',land:'#1d2026',edge:'#14161a',road:'#3b414b'}
              :{bg:'#f3f4f6',fg:'#16181b',dim:'#8c9097',lane:'#b9bdc4',car:'#ffffff',other:'#9ea3ab',dock:'#e6e7ea',land:'#e9e7e1',edge:'#d2cfc6',road:'#ffffff'};
  const LW=Math.round(W*.37), DH=58, MH=H-DH;
  // map (right)
  drawMap(x,{x:LW,y:0,w:W-LW,h:MH,cx:LW+(W-LW)*.5,cy:MH*.68,s:(MH*.6)/240},{land:C.land,edge:C.edge,road:C.road,route:'#3e6ae1',arrow:'#3e6ae1',arrowEdge:'#ffffff'});
  x.textBaseline='middle';
  x.fillStyle=dark?'rgba(17,18,20,.82)':'rgba(255,255,255,.88)'; rr(x,W-262,14,248,40,20); x.fill();
  x.fillStyle=C.fg; x.font='500 22px system-ui,Arial'; x.textAlign='center'; x.fillText(d.time+'   '+d.temp,W-138,35);
  if(d.nav){ x.fillStyle=dark?'#1d1f23':'#ffffff'; rr(x,LW+14,14,W-LW-300,96,14); x.fill();
    x.fillStyle='#3e6ae1'; x.font='700 52px system-ui'; x.textAlign='center'; x.fillText(d.navArrow||'↑',LW+58,62);
    x.textAlign='left'; x.fillStyle=C.fg; x.font='600 30px system-ui'; x.fillText(d.navDist,LW+100,46);
    x.fillStyle=C.dim; x.font='400 22px system-ui'; x.fillText(d.navStreet.slice(0,26),LW+100,84);
    if(d.eta){ x.fillStyle=dark?'#1d1f23':'#ffffff'; rr(x,LW+14,MH-56,W-LW-28,42,12); x.fill(); x.fillStyle=C.fg; x.font='500 22px system-ui'; x.fillText(d.eta,LW+30,MH-35); } }
  // car panel (left)
  x.fillStyle=C.bg; x.fillRect(0,0,LW,MH); x.fillStyle=dark?'#000':'#d9dbdf'; x.fillRect(LW-1,0,1,MH);
  x.textAlign='left'; x.font='600 26px system-ui,Arial';
  ['P','R','N','D'].forEach((g,i)=>{ x.fillStyle=g===d.gearL?C.fg:C.dim; x.font=(g===d.gearL?'700':'500')+' 26px system-ui,Arial'; x.fillText(g,24+i*30,34); });
  const bat=Math.max(5,Math.round(80-(+d.trip)*.32));               // Long Range: ~310 miles to a full battery
  x.textAlign='right'; x.fillStyle=C.fg; x.font='500 22px system-ui'; x.fillText(bat+'%',LW-24,34);
  x.strokeStyle=C.fg; x.lineWidth=2; rr(x,LW-122,24,40,20,4); x.stroke(); x.fillStyle=bat<20?'#e0443e':C.fg; x.fillRect(LW-119,27,34*bat/100,14); x.fillRect(LW-81,30,3,8);
  const cx=LW*.5; x.textAlign='center'; x.fillStyle=C.fg; x.font='600 104px "Helvetica Neue",system-ui,Arial'; x.fillText(String(d.mph),cx,120);
  x.fillStyle=C.dim; x.font='500 22px system-ui'; x.fillText('MPH',cx,180);
  if(d.limit){ const lx=cx+128, ly=120; x.fillStyle='#fff'; rr(x,lx-28,ly-38,56,76,8); x.fill(); x.strokeStyle='#111'; x.lineWidth=3; rr(x,lx-24,ly-34,48,68,6); x.stroke();
    x.fillStyle='#111'; x.font='700 11px Arial'; x.fillText('SPEED',lx,ly-21); x.fillText('LIMIT',lx,ly-9); x.font='800 30px Arial'; x.fillText(d.limit,lx,ly+16); }
  sigArrows(x,d,cx,120,130,48);                                      // turn signals (js/enh/signals.js)
  // the driving picture: your lane in perspective, nearby traffic, your car
  const vy=232, by=MH-18, ap=window.AUTO&&AUTO.on, P0=(r,f)=>{ const t=8/(Math.max(0,f)+8); return [cx+r*t*58,vy+(by-vy)*t]; };
  x.lineWidth=4; for(const lx of [-1.8,1.8]){ x.strokeStyle=ap?'#3e6ae1':C.lane; x.beginPath(); let a=P0(lx,-4); x.moveTo(a[0],a[1]); for(let f=0;f<=80;f+=4){ a=P0(lx,f); x.lineTo(a[0],a[1]); } x.stroke(); }
  x.strokeStyle=C.lane; x.lineWidth=2; x.setLineDash([10,12]); for(const lx of [-5.4,5.4]){ x.beginPath(); let a=P0(lx,-4); x.moveTo(a[0],a[1]); for(let f=0;f<=80;f+=4){ a=P0(lx,f); x.lineTo(a[0],a[1]); } x.stroke(); } x.setLineDash([]);
  const T=window.TRAFFIC&&TRAFFIC.state, MX=typeof MLNG==='number'?MLNG:111320*Math.cos(S.lat*DEG), MY=typeof MLAT==='number'?MLAT:111320;
  if(T&&T.on&&T.agents){ const h=(S.hdg||0)*DEG, px=S.lng*MX, py=S.lat*MY, L=[];
    for(const a of T.agents){ if(!a.path||!(a.fade>.3)) continue; const dx=a.px-px, dy=a.py-py, f=dx*Math.sin(h)+dy*Math.cos(h), r=dx*Math.cos(h)-dy*Math.sin(h);
      if(f>-3&&f<70&&Math.abs(r)<9) L.push([f,r]); }
    L.sort((a,b)=>b[0]-a[0]); for(const [f,r] of L){ const p=P0(r,f), sz=8/(Math.max(0,f)+8); x.fillStyle=C.other; rr(x,p[0]-46*sz,p[1]-62*sz,92*sz,70*sz,16*sz); x.fill(); } }
  { const w=96, h=70, X=cx-w/2, Y=by-h-6; x.fillStyle=dark?'rgba(0,0,0,.5)':'rgba(0,0,0,.12)'; x.beginPath(); x.ellipse(cx,Y+h+4,w*.6,10,0,0,7); x.fill();
    x.fillStyle=C.car; x.strokeStyle=dark?'#9aa0a8':'#c4c8ce'; x.lineWidth=2; rr(x,X,Y+8,w,h-8,22); x.fill(); x.stroke();
    x.fillStyle=dark?'#2b2e33':'#3a3f46'; rr(x,X+12,Y,w-24,34,14); x.fill();                                         // glass roof
    x.fillStyle='#c8202a'; rr(x,X+4,Y+40,24,8,4); x.fill(); rr(x,X+w-28,Y+40,24,8,4); x.fill(); }                       // tail lights
  if(ap){ x.fillStyle='#3e6ae1'; x.font='600 18px system-ui'; x.fillText('Autosteer',cx,212); }
  // dock
  x.fillStyle=C.dock; x.fillRect(0,MH,W,DH); x.fillStyle=C.fg; x.textAlign='center'; x.font='500 24px system-ui,Arial';
  x.fillText('🚗',46,MH+DH/2); x.fillText('‹  68°  ›',210,MH+DH/2); x.fillText('📞    🎵    •••',W*.52,MH+DH/2); x.fillText('‹  68°  ›',W-230,MH+DH/2); x.fillText('🔊',W-48,MH+DH/2);
  sc.T.t.needsUpdate=true; }
// the Model X's tall screen: the Model Y's layout on top, more map under it, the dock along the bottom
let TALL=null;
function drawEVTall(sc,d){ const W=sc.w, H=sc.h, LH=Math.round(W*.61), DH=58;
  if(!TALL||TALL.w!==W){ const c=cnv(W,LH); TALL={T:{x:c.getContext('2d'),t:{}},w:W,h:LH,c}; }
  drawEV(TALL,d); const x=sc.T.x, dark=(YD.AT?(YD.AT.k||0):0)>.45;
  x.drawImage(TALL.c,0,0,W,LH-DH,0,0,W,LH-DH);
  drawMap(x,{x:0,y:LH-DH,w:W,h:H-LH,cx:W*.5,cy:LH-DH+(H-LH)*.68,s:((H-LH)*.6)/200},{land:dark?'#1d2026':'#e9e7e1',edge:dark?'#14161a':'#d2cfc6',road:dark?'#3b414b':'#ffffff',route:'#3e6ae1',arrow:'#3e6ae1',arrowEdge:'#ffffff'});
  x.drawImage(TALL.c,0,LH-DH,W,DH,0,H-DH,W,DH); sc.T.t.needsUpdate=true; }
/* Model X cabin: the owner's model, seen from the driver's seat (tools/make-model-x.py). Built at once: the screen and the
   column stalks; the cabin itself arrives when the file has loaded. The file faces +z, the cockpit looks down -z. */
const CABX={};                                                      // loaded files by address, kept for rebuilds
// the 2019 Navigator's controls, placed on the model's own dash: the digital cluster, the piano-key gear selector under the
// vents (the gear in use lit), the push-button start at its left, the hazard triangle, and the volume knob as screen power
function naviControls(G,P,parts){
  const C=P.cluster; parts.cluster=screenMesh(G,C.c,C.w,C.h,C.tilt,1024,null);
  const T=canvasTex(512,64), k=new THREE.Group(); k.position.set(-.082,1.137,-.664); G.add(k);
  mesh(new THREE.PlaneGeometry(.14,.0175),new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}),k,false,false);
  parts.prnd={T,lux:true,cur:null};
  const sb=mesh(new THREE.CircleGeometry(.0115,24),M({color:0xc3c8ce,metalness:1,roughness:.25}),G,false,false); sb.position.set(-.170,1.137,-.663);
  const sc=mesh(new THREE.CircleGeometry(.009,24),new THREE.MeshBasicMaterial({color:0x101114}),G,false,false); sc.position.set(-.170,1.137,-.6625);
  const sk=mesh(new THREE.BoxGeometry(.03,.028,.02),new THREE.MeshBasicMaterial({visible:false}),G,false,false); sk.position.set(-.170,1.137,-.662); CK.startKeys.push(sk);
  hazKey(G,.018,1.137,-.663,.02,.018);
  { const h=canvasTex(64,64), x=h.x; x.fillStyle='#15110f'; x.fillRect(0,0,64,64); x.strokeStyle='#e0303a'; x.lineWidth=5; x.beginPath(); x.moveTo(32,12); x.lineTo(54,50); x.lineTo(10,50); x.closePath(); x.stroke();
    const t=mesh(new THREE.PlaneGeometry(.02,.018),new THREE.MeshBasicMaterial({map:h.t}),G,false,false); t.position.set(.018,1.137,-.6635); }
  const pk=mesh(new THREE.BoxGeometry(.04,.04,.03),new THREE.MeshBasicMaterial({visible:false}),G,false,false); pk.position.set(0,1.068,-.585); CK.powerKeys.push(pk); }
/* ---------- 2023 Navigator ---------- */
// the climate face's settings (kept while the page is open): a display, like the real car's; they don't change the game
const CLIM={temp:70,fan:3,ac:true,auto:true,recirc:false,maxac:false,front:false,rear:false,heatL:0,heatR:0};
// its keys, in the canvas's own pixels [x, y, w, h] on 1024 x 528: taps are matched against the same list that draws them
const CKEYS=[['tempL-',52,300,70,54],['tempL+',130,300,70,54],['fan-',250,150,80,60],['fan+',694,150,80,60],['tempR-',824,300,70,54],['tempR+',902,300,70,54],
  ['front',216,372,142,62],['rear',366,372,142,62],['ac',516,372,142,62],['recirc',666,372,142,62],['heatL',60,446,142,62],['auto',216,446,142,62],['maxac',366,446,142,62],['off',516,446,142,62],['heatR',822,446,142,62]];
function drawClimate(cl){ const x=cl.T.x, W=1024, H=528; x.setTransform(cl.w/W,0,0,cl.h/H,0,0); x.fillStyle='#060607'; x.fillRect(0,0,W,H);
  x.textAlign='center'; x.textBaseline='middle'; const on=CLIM.fan>0;
  const lit={front:CLIM.front,rear:CLIM.rear,ac:on&&CLIM.ac,recirc:CLIM.recirc,auto:on&&CLIM.auto,maxac:CLIM.maxac,off:!on};
  const label={'tempL-':'−','tempL+':'+','tempR-':'−','tempR+':'+','fan-':'❄ −','fan+':'❄ +',front:'MAX ▽',rear:'REAR ▭',ac:'A/C',recirc:'⟲',auto:'AUTO',maxac:'MAX A/C',off:'OFF'};
  for(const [k,X,Y,w,h] of CKEYS){ x.fillStyle='#16171a'; rr(x,X,Y,w,h,8); x.fill(); x.strokeStyle='#54565c'; x.lineWidth=2; rr(x,X,Y,w,h,8); x.stroke();
    if(k==='heatL'||k==='heatR'){ const n=CLIM[k]; x.fillStyle=n?'#ff5a36':'#c9ccd2'; x.font='600 30px system-ui'; x.fillText('♨ SEAT',X+w/2,Y+24);
      for(let i=0;i<3;i++){ x.fillStyle=i<n?'#ff5a36':'#3a3c41'; x.fillRect(X+38+i*24,Y+46,18,6); } continue; }
    x.fillStyle='#d8dbe0'; x.font='600 30px system-ui'; x.fillText(label[k],X+w/2,Y+h/2+1);
    if(k in lit){ x.fillStyle=lit[k]?'#ffb22e':'#3a3c41'; x.fillRect(X+w*.3,Y+h-9,w*.4,5); } }
  x.fillStyle='#f2f3f5'; x.font='300 76px system-ui'; x.fillText(CLIM.temp+'°',126,250); x.fillText(CLIM.temp+'°',898,250);
  x.fillStyle='#8c9097'; x.font='500 22px system-ui'; x.fillText('VOL',74,44); x.fillText('TUNE',950,44); x.fillText('FAN',512,92);
  for(let i=0;i<7;i++){ x.fillStyle=i<CLIM.fan?'#5fb0ff':'#2b2e33'; x.fillRect(400+i*34,110,26,10); }
  cl.T.t.needsUpdate=true; }
function climKey(k){ const c=CLIM;
  if(k==='off'){ c.fan=c.fan?0:3; }
  else if(k==='fan-') c.fan=Math.max(0,c.fan-1); else if(k==='fan+') c.fan=Math.min(7,c.fan+1);
  else if(k.startsWith('temp')) c.temp=clamp(c.temp+(k.endsWith('+')?1:-1),60,85);
  else if(k==='heatL'||k==='heatR') c[k]=(c[k]+3)%4;
  else if(k==='maxac'){ c.maxac=!c.maxac; if(c.maxac){ c.fan=7; c.temp=60; c.ac=true; } }
  else c[k]=!c[k];
  const cl=CK.cab&&CK.cab.parts.clim; if(cl) cl.draw?cl.draw():drawClimate(cl); const st=CK.cab&&CK.cab.parts.strip; if(st) drawStrip(st); dirty=true; }
CK.climate=()=>({...CLIM});
// a tap on the climate face: the key under it, or the volume (screen power) / tune (music) knobs
CK.climTap=function(uv){ const X=uv.x*1024, Y=(1-uv.y)*528;
  if(Math.hypot(X-74,Y-126)<80){ CK.powerKey(); return 'power'; }
  if(Math.hypot(X-950,Y-126)<80){ if(window.MUSIC) MUSIC.open(); return 'music'; }
  for(const [k,x,y,w,h] of CKEYS) if(X>=x-6&&X<=x+w+6&&Y>=y-6&&Y<=y+h+6){ climKey(k); return k; }
  return null; };
CK.stripTap=function(uv){ const k=SKEYS[clamp(Math.floor(uv.x*SKEYS.length),0,SKEYS.length-1)]; if(k==='tempL'||k==='tempR') return null; climKey(k); return k; };
// the digital cluster: navy glass, a thin ring with the speed in it, rev arc, gear and trip
function drawN23Cluster(cl,d){ const x=cl.T.x, W=cl.w, H=cl.h, cx=W/2, cy=H*.53, R=H*.38;
  const g=x.createRadialGradient(cx,cy,20,cx,cy,W*.55); g.addColorStop(0,'#10213c'); g.addColorStop(1,'#02040a'); x.fillStyle=g; x.fillRect(0,0,W,H);
  x.textAlign='center'; x.textBaseline='middle'; x.lineCap='round';
  x.strokeStyle='#22304a'; x.lineWidth=8; x.beginPath(); x.arc(cx,cy,R,.75*Math.PI,2.25*Math.PI); x.stroke();
  x.strokeStyle='#8fd0ff'; x.beginPath(); x.arc(cx,cy,R,.75*Math.PI,(.75+1.5*clamp(d.mph/140,0,1))*Math.PI); x.stroke();
  x.fillStyle='#fff'; x.font=`300 ${H*.30}px system-ui,Arial`; x.fillText(String(d.mph),cx,cy-H*.02);
  x.fillStyle='#8c9bb4'; x.font=`500 ${H*.07}px system-ui`; x.fillText('MPH',cx,cy+H*.18);
  x.font=`600 ${H*.085}px system-ui`; x.fillStyle='#dfe6f2'; x.fillText(d.time,W*.36,H*.08); x.fillText(d.compass,cx,H*.08); x.fillText(d.temp,W*.64,H*.08);
  // left: revs; right: gear
  x.textAlign='left'; x.fillStyle='#8c9bb4'; x.font=`500 ${H*.07}px system-ui`; x.fillText('RPM x1000',W*.05,H*.33);
  x.fillStyle='#fff'; x.font=`300 ${H*.16}px system-ui`; x.fillText((d.rpm/1000).toFixed(1),W*.05,H*.49);
  x.fillStyle='#22304a'; x.fillRect(W*.05,H*.62,W*.2,8); x.fillStyle=d.rpm>6000?'#ff5a4a':'#8fd0ff'; x.fillRect(W*.05,H*.62,W*.2*clamp(d.rpm/8000,0,1),8);
  x.textAlign='right'; x.fillStyle='#fff'; x.font=`500 ${H*.24}px system-ui`; x.fillText(d.gearL,W*.93,H*.42);
  x.fillStyle='#8c9bb4'; x.font=`500 ${H*.07}px system-ui`; x.fillText('TRIP '+d.trip+' mi',W*.95,H*.62);
  if(d.limit){ x.fillStyle='#fff'; rr(x,W*.74,H*.28,H*.19,H*.27,8); x.fill(); x.fillStyle='#000'; x.textAlign='center'; x.font=`800 ${H*.11}px Arial`; x.fillText(d.limit,W*.74+H*.095,H*.415); }
  x.textAlign='center'; x.fillStyle='#dfe6f2'; x.font=`500 ${H*.085}px system-ui`;
  x.fillText(d.nav?(d.navArrow||'↑')+'  '+d.navDist+'  ·  '+d.navStreet.slice(0,26):(d.street||''),cx,H*.92);
  sigArrows(x,d,cx,H*.25,W*.3,H*.13);
  cl.T.t.needsUpdate=true; }
// the 13.2-inch centre screen: map, status bar, and the row of app keys along the bottom (tap Audio, Phone, Nav)
const N23APPS=[['audio','♪','Audio'],['phone','✆','Phone'],['nav','◎','Nav'],['apps','▦','Apps'],['settings','⚙','Settings']];
function drawN23Screen(sc,d){ const x=sc.T.x, W=sc.w, H=sc.h, DH=Math.round(H*.17), TH=52;
  x.fillStyle='#050a14'; x.fillRect(0,0,W,H);
  drawMap(x,{x:0,y:TH,w:W,h:H-TH-DH,cx:W*.5,cy:TH+(H-TH-DH)*.68,s:((H-TH-DH)*.6)/220},{land:'#0d1a2e',edge:'#132238',road:'#3c5274',route:'#4aa3ff',arrow:'#ffffff',arrowEdge:'#4aa3ff'});
  x.textBaseline='middle'; x.fillStyle='#0b1426'; x.fillRect(0,0,W,TH); x.fillStyle='#e8eef8'; x.font='500 26px system-ui,Arial';
  x.textAlign='left'; x.fillText(d.time,22,27); x.textAlign='right'; x.fillText(CLIM.temp+'° cabin   '+d.temp,W-22,27); x.textAlign='center'; x.fillText(d.compass,W/2,27);
  x.fillStyle='rgba(4,9,18,.78)'; x.fillRect(0,H-DH-52,W,52); x.fillStyle='#fff'; x.textAlign='left'; x.font='600 26px system-ui';
  x.fillText(d.nav?(d.navArrow||'↑')+'  '+d.navDist+'  ·  '+d.navStreet.slice(0,30):(d.street||'—'),22,H-DH-26);
  if(d.limit){ x.fillStyle='#fff'; x.fillRect(W-80,TH+14,62,72); x.fillStyle='#000'; x.textAlign='center'; x.font='700 13px Arial'; x.fillText('SPEED',W-49,TH+28); x.fillText('LIMIT',W-49,TH+42); x.font='800 30px Arial'; x.fillText(d.limit,W-49,TH+66); }
  x.fillStyle='#050a14'; x.fillRect(0,H-DH,W,DH); x.textAlign='center';
  N23APPS.forEach(([,icon,label],i)=>{ const X=W*(i+.5)/N23APPS.length; x.fillStyle='#e8eef8'; x.font='400 40px system-ui'; x.fillText(icon,X,H-DH*.62); x.fillStyle='#8c9bb4'; x.font='500 20px system-ui'; x.fillText(label,X,H-DH*.2); });
  sc.T.t.needsUpdate=true; }
CK.n23Tap=function(uv){ if(uv.y>.19) return null; const k=N23APPS[Math.min(4,Math.floor(uv.x*5))][0];
  if(k==='phone'&&window.PHONE){ PHONE.open(); return k; }
  if(k==='nav'||k==='settings'){ const b=document.getElementById(k==='nav'?'find':'gear'); if(b){ setTimeout(()=>b.click(),0); return k; } }
  return null; };                                                    // audio and apps: the screen's usual tap (Music)
function nav23Controls(G,P,parts){
  const C=P.cluster; parts.cluster=screenMesh(G,C.c,C.w,C.h,C.tilt,1024,null); parts.cluster.kind='n23';
  const K=P.climate; parts.clim=screenMesh(G,K.c,K.w,K.h,K.tilt,1024,null); drawClimate(parts.clim); CK.climKeys.push(parts.clim.grp.children[0]);
  // piano keys: P R N D S, the gear in use lit
  const T=canvasTex(512,64), k=new THREE.Group(); k.position.set(0,1.098,-.6915); G.add(k);
  const pl=mesh(new THREE.PlaneGeometry(.27,.034),new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}),k,false,false);
  parts.prnd={T,lux:true,cur:null,m:pl.material};
  // push-button start
  const sc=mesh(new THREE.CircleGeometry(.0185,28),new THREE.MeshBasicMaterial({color:0x0b0c0e}),G,false,false); sc.position.set(-.20,1.178,-.7065);
  { const h=canvasTex(128,128), x=h.x; x.clearRect(0,0,128,128); x.fillStyle='#e8eaee'; x.textAlign='center'; x.textBaseline='middle'; x.font='700 25px system-ui'; x.fillText('ENGINE',64,42); x.fillText('START',64,70); x.fillText('STOP',64,96);
    const t=mesh(new THREE.PlaneGeometry(.036,.036),new THREE.MeshBasicMaterial({map:h.t,transparent:true}),G,false,false); t.position.set(-.20,1.178,-.706); }
  const sk=mesh(new THREE.BoxGeometry(.05,.05,.02),new THREE.MeshBasicMaterial({visible:false}),G,false,false); sk.position.set(-.20,1.178,-.705); CK.startKeys.push(sk);
  hazKey(G,0,1.20,-.7045,.022,.02);
  { const h=canvasTex(64,64), x=h.x; x.fillStyle='#08080a'; x.fillRect(0,0,64,64); x.strokeStyle='#e0303a'; x.lineWidth=6; x.beginPath(); x.moveTo(32,10); x.lineTo(56,52); x.lineTo(8,52); x.closePath(); x.stroke();
    const t=mesh(new THREE.PlaneGeometry(.022,.02),new THREE.MeshBasicMaterial({map:h.t}),G,false,false); t.position.set(0,1.20,-.704); }
  // map lights in the overhead console: tap a lens on or off
  const g=new THREE.Group(); g.position.set(0,1.7565,-.29); G.add(g); const hm=new THREE.MeshBasicMaterial({visible:false}); CK.roofKeys=[]; CK.roofSpots=[];
  const L={spots:{},glows:{mapL:[],mapR:[]},dome:null,cur:{mapL:0,mapR:0,dome:0},fill:.5};
  for(const [q,X,sx] of [['mapL',-.045,P.eye[0]],['mapR',.045,-P.eye[0]]]){
    for(const [sz,op] of [[.03,1],[.09,.35]]){ const m=new THREE.MeshBasicMaterial({color:0xfff0d4,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}); m.userData.op=op;
      const l=mesh(new THREE.CircleGeometry(sz/2,24),m,g,false,false); l.rotation.x=Math.PI/2; l.position.set(X,-.004-sz*.01,0); l.renderOrder=9; L.glows[q].push(m); }
    const fl=mesh(new THREE.CircleGeometry(.02,24),new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0,depthWrite:false}),g,false,false); fl.rotation.x=Math.PI/2; fl.position.set(X,-.006,0);
    CK.roofSpots.push({k:q,x:X,z:0,flash:fl});
    const tg=mesh(new THREE.BoxGeometry(.07,.014,.07),hm,g,false,false); tg.position.set(X,-.004,0); CK.roofKeys.push(tg);
    const sp=new THREE.SpotLight(0xffe6c2,0,2.2,.6,.7,2); sp.position.set(X,-.01,0); g.add(sp); sp.target.position.set(sx,P.belt-.38,P.eye[2]-.05); G.add(sp.target); L.spots[q]=sp; }
  { const dm=new THREE.PointLight(0xffe6c4,0,2.7,2); dm.position.set(0,-.06,.02); g.add(dm); L.dome=dm; }
  CK.cabLamps=L; }
// plain box-mapped texture coordinates (the generated cabin has none) so leather grain and wood can be laid on it
/* on the console's flat wood the grain runs front to back, not across */
function grainAft(geo){ const p=geo.attributes.position, n=geo.attributes.normal, uv=geo.attributes.uv; geo.computeBoundingBox();
  for(let i=0;i<p.count;i++) if(Math.abs(n.getY(i))>Math.abs(n.getZ(i))&&Math.abs(n.getY(i))>Math.abs(n.getX(i))){ const u=uv.getX(i), v=uv.getY(i); uv.setXY(i,v,u); } uv.needsUpdate=true; }
/* one smooth skin for a piece the file shades in facets (owner 2026-12-19: a "sharp shade line that goes around the wheel"):
   corners in the same place share a normal wherever the file's own normals are within about 70 degrees. The wheel is
   modelled twice, one skin facing out and one in; the angle keeps the two apart (averaged together they cancel to black) */
function softShade(geo){ const p=geo.attributes.position, was=geo.attributes.normal; if(!was) return; const at=new Map(), n=p.count, f=new Float32Array(n*3), out=new Float32Array(n*3), a=new V3(), b=new V3();
  for(let i=0;i<n;i++){ a.fromBufferAttribute(was,i).normalize(); f[i*3]=a.x; f[i*3+1]=a.y; f[i*3+2]=a.z; const k=Math.round(p.getX(i)/40)+','+Math.round(p.getY(i)/40)+','+Math.round(p.getZ(i)/40); let l=at.get(k); if(!l) at.set(k,l=[]); l.push(i); }
  for(const l of at.values()) for(const i of l){ a.set(0,0,0); for(const j of l) if(f[i*3]*f[j*3]+f[i*3+1]*f[j*3+1]+f[i*3+2]*f[j*3+2]>.34) a.add(b.set(f[j*3],f[j*3+1],f[j*3+2])); a.normalize(); out[i*3]=a.x; out[i*3+1]=a.y; out[i*3+2]=a.z; }
  geo.setAttribute('normal',new THREE.BufferAttribute(out,3)); }
function boxUV(geo,k,mesh){ if(mesh){ mesh.updateWorldMatrix(true,false); k*=mesh.matrixWorld.getMaxScaleOnAxis(); }   /* the files' corners are whole numbers scaled by their node: without this every grain was thousands of tiles to the metre, a flat colour */
  const p=geo.attributes.position, n=geo.attributes.normal, uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){ const ax=Math.abs(n.getX(i)), ay=Math.abs(n.getY(i)), az=Math.abs(n.getZ(i));
    uv[i*2]=(ax>ay&&ax>az?p.getZ(i):p.getX(i))*k; uv[i*2+1]=(ay>ax&&ay>az?p.getZ(i):p.getY(i))*k; }
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); }
let N23WOOD=null;
function n23Wood(){ if(N23WOOD) return N23WOOD; const c=cnv(512,512), x=c.getContext('2d'), r=rnd(23); x.fillStyle='#4a2411'; x.fillRect(0,0,512,512);
  for(let i=0;i<260;i++){ const y=r()*512, a=.08+r()*.22; x.strokeStyle=r()<.5?`rgba(20,8,3,${a})`:`rgba(150,88,45,${a*.7})`; x.lineWidth=1+r()*4; x.beginPath(); x.moveTo(0,y);
    for(let X=0;X<=512;X+=32) x.lineTo(X,y+Math.sin(X/512*Math.PI*2+i)*5); x.stroke(); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return N23WOOD=t; }
// the Aviator's finishes: cognac leather with a grain, black wheel and dash, satin metal and wood
function aviMat(n){ const T=textures(), lea=(k)=>({normalMap:rep(T.leather,1,1),normalScale:new THREE.Vector2(k,k)});
  const L={leatherA:{color:0x242327,roughness:.5,...lea(.4)},leatherB:{color:0x7c4a2b,roughness:.52,...lea(.45)},interiorA:{color:0x3a3a3f,roughness:.65,...lea(.2)},
    interiorB:{color:0x1c1b1e,roughness:.8,...lea(.2)},wood:{color:0xffffff,map:rep(n23Wood(),1,1),roughness:.3,env:.6},plasticblack:{color:0x141416,roughness:.7},
    plasticGlossy:{color:0x08080a,roughness:.16,metalness:.25,env:1},plastic_int:{color:0x222226,roughness:.6},metal_def:{color:0x6d7075,roughness:.45,metalness:.7,env:.8},
    chrome:{color:0xbfc4ca,roughness:.22,metalness:.9,env:1}}[n];
  return L?M(L):null; }
// the Explorer XLT's finishes: black leather with saddle inserts, console and lower dash, a light headliner, satin metal
function xlMat(n,trim,v2){ const T=textures(), lea=(k)=>({normalMap:rep(T.leather,1,1),normalScale:new THREE.Vector2(k,k)}), cloth=(k)=>({normalMap:rep(T.fabric,1,1),normalScale:new THREE.Vector2(k,k)});
  const L={XlLeather:{color:0x70462a,roughness:.55,...lea(.45)},XlSaddle:{color:0x70462a,roughness:.55,...lea(.45)},XlSoft:{color:0x2b2b2f,roughness:.72,...lea(.2)},
    XlHead:{color:0x8e8b85,roughness:.95,...cloth(.5)},XlDoor:{color:0x1f1f23,roughness:.68,...lea(.2)},XlPiano:{color:0x08080a,roughness:.16,metalness:.25,env:1},
    XlMetal:{color:0xaeb3b9,roughness:.32,metalness:.85,env:1},XlCarpet:{color:0x141416,roughness:1,...cloth(.8)},XlWheel:{color:0x1b1b1e,roughness:.5,...lea(.35)},
    XlWood:{color:0xffffff,map:rep(n23Wood(),1,1),roughness:.3,env:.6},XlScreen:{color:0x050506,roughness:.12,metalness:.2}}[n];
  const ST={XlLeather:{color:0x1c1c20,roughness:.5,...lea(.4)},XlSaddle:{color:0x1c1c20,roughness:.5,...lea(.4)},   /* one black: the gray stitching marks the inserts */
    XlHead:{color:0x7d7b78,roughness:.95,...cloth(.5)},   /* the light gray lining and pillars of the owner's photo (2026-12-28) */
    XlWood:{color:0x1a1b1e,roughness:.3,metalness:.4,env:.8,...cloth(1)},XlMetal:{color:0x9ca1a8,roughness:.34,metalness:.85,env:1}};
  const V2={XlLeather:{color:0x6b4630,roughness:.48,map:rep(hide(),2,2),...lea(.28)},XlSaddle:{color:0x7a5236,roughness:.5,map:rep(hide(),2,2),...lea(.26)},
    XlSoft:{color:0x2c2d31,roughness:.68,...lea(.16)},XlHead:{color:0x9c9890,roughness:.94,...cloth(.4)},XlDoor:{color:0x26262a,roughness:.62,...lea(.16)},
    XlWheel:{color:0x1a1a1d,roughness:.46,...lea(.22)},XlCarpet:{color:0x161618,roughness:1,...cloth(.7)},XlMetal:{color:0xb7bcc2,roughness:.28,metalness:.88,env:1}};
  const look=v2&&V2[n]||trim==='st'&&ST[n]||L;
  return look?M(look):null; }
/* the 2021 Escalade's finishes: brandy leather on the seats, armrests and lower dash, black leather above, open-pore wood */
let HIDE=null;   /* a hide's pores and faint mottling, nearly white so it takes the leather's colour */
function hide(){ if(HIDE) return HIDE; const c=cnv(256,256), x=c.getContext('2d'), r=rnd(41); x.fillStyle='#f0f0f0'; x.fillRect(0,0,256,256);
  for(let i=0;i<1400;i++){ const v=r()<.6?190+r()*30:250, X=r()*256, Y=r()*256; x.fillStyle=`rgba(${v|0},${v|0},${v|0},.75)`; x.beginPath(); x.arc(X,Y,.6+r()*1.2,0,7); x.fill(); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return HIDE=t; }
let WALNUT=null;   /* open-pore walnut: flowing figure, dark veins and short pores, all running along u */
function walnut(){ if(WALNUT) return WALNUT; const c=cnv(1024,512), x=c.getContext('2d'), r=rnd(57); x.fillStyle='#45240f'; x.fillRect(0,0,1024,512);
  const vein=(n,w0,w1,cols,a0,a1,amp)=>{ for(let i=0;i<n;i++){ const y=r()*512, ph=r()*7, f=1+(r()*2|0), A=amp*(.4+r()); x.strokeStyle='rgba('+cols[r()*cols.length|0]+','+(a0+r()*(a1-a0))+')'; x.lineWidth=w0+r()*(w1-w0);
      for(const d of [-512,0,512]){ x.beginPath(); for(let X=0;X<=1024;X+=16){ const Y=y+d+Math.sin(X/1024*Math.PI*2*f+ph)*A+Math.sin(X/1024*Math.PI*6+i)*A*.3; X?x.lineTo(X,Y):x.moveTo(X,Y); } x.stroke(); } } };
  vein(26,12,44,['22,9,3','128,80,42','90,50,24'],.18,.42,22); vein(110,1,3,['14,6,2','18,8,3','162,108,62'],.16,.5,12);
  for(let i=0;i<5200;i++){ x.fillStyle='rgba(12,5,2,'+(.25+r()*.45)+')'; x.fillRect(r()*1024,r()*512,2+r()*9,1); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return WALNUT=t; }
function escMat(n){ const T=textures(), lea=(k)=>({normalMap:rep(T.leather,1,1),normalScale:new THREE.Vector2(k,k)}), cloth=(k)=>({normalMap:rep(T.fabric,1,1),normalScale:new THREE.Vector2(k,k)});
  const L={EsLeather:{color:0x5b2d1d,roughness:.5,env:.55,map:rep(hide(),2,2),...lea(.24)},EsDash:{color:0x1d1b1a,roughness:.55,...lea(.16)},EsDoor:{color:0x222020,roughness:.68,...lea(.1)},
    EsHead:{color:0x3a3733,roughness:.95,...cloth(.25)},EsCarpet:{color:0x171413,roughness:1,...cloth(.4)},EsWheel:{color:0x1c1a19,roughness:.5,...lea(.12)},
    EsPiano:{color:0x08080a,roughness:.16,metalness:.25,env:1},EsMetal:{color:0xb4b7bc,roughness:.3,metalness:.85,env:1},
    EsWood:{color:0xc9b6a4,map:rep(walnut(),1,1),roughness:.34,env:.6,clearcoat:.6,clearcoatRoughness:.1},EsScreen:{color:0x050507,roughness:.1,metalness:.25,env:.8}}[n];
  return L?M(L):null; }
/* what the game adds to the Escalade's own cabin: its pictures on the file's curved screens (the flat ones stay, unseen, for
   taps), start / hazard / garage keys, the climate strip and lit console */
function escFit(G,g,P,parts){ const lit=parts.lit=[], glow=o=>{ const m=new THREE.MeshBasicMaterial(Object.assign({toneMapped:false},o)); lit.push({m,c:m.color.clone()}); return m; };
  CK.cab.scene.updateMatrixWorld(true); g.updateMatrixWorld(true); const v=new V3();
  /* a picture laid on the file's glass as the driver sees it: left to right, bottom to top of that piece */
  const drape=(name,mat)=>{ const node=g.getObjectByName(name); if(!node) return null; const list=[]; node.traverse(o=>{ if(o.isMesh) list.push(o); });
    const b=new THREE.Box3(), pts=list.map(o=>{ const q=o.geometry.attributes.position, a=[]; for(let i=0;i<q.count;i++){ const p=G.worldToLocal(new V3().fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld)); b.expandByPoint(p); a.push(p); } return a; });
    list.forEach((o,k)=>{ const uv=new Float32Array(pts[k].length*2); pts[k].forEach((p,i)=>{ uv[i*2]=(p.x-b.min.x)/(b.max.x-b.min.x); uv[i*2+1]=(p.y-b.min.y)/(b.max.y-b.min.y); });
      o.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2)); o.material=mat; o.castShadow=false; });
    return b; };
  for(const [s,name] of [[parts.screen,'ScreenC'],[parts.cluster,'ScreenI']]) { const b=s&&drape(name,s.m); if(!b) continue; s.m.side=THREE.DoubleSide; for(const c of s.grp.children) c.visible=false;
    const meshes=[]; g.getObjectByName(name).traverse(o=>{ if(o.isMesh) meshes.push(o); });
    s.draped={meshes,mat:s.m,aspect:(b.max.x-b.min.x)/Math.hypot(b.max.y-b.min.y,b.max.z-b.min.z)}; }   /* for the backup camera */
  /* the climate strip under the vents: temperatures, fan, A/C and the rest, on the file's own strip */
  { const T=canvasTex(1024,96), m=glow({map:T.t,side:THREE.DoubleSide}); if(drape('ScreenH',m)){ parts.strip={T};
      const node=g.getObjectByName('ScreenH'); node.traverse(o=>{ if(o.isMesh){ o.userData.strip=1; CK.climKeys.push(o); } }); drawStrip(parts.strip); } }
  /* the screens in the front seat backs */
  { const T=canvasTex(512,176), x=T.x, gr=x.createLinearGradient(0,0,0,176); gr.addColorStop(0,'#122033'); gr.addColorStop(1,'#05080d'); x.fillStyle=gr; x.fillRect(0,0,512,176);
    x.fillStyle='#cfd9e8'; x.font='300 34px system-ui'; x.textAlign='center'; x.fillText('Rear Entertainment',256,66); x.font='600 22px system-ui';
    ['Maps','Music','Video','Climate'].forEach((t,i)=>{ x.fillStyle='#1c2a3f'; rr(x,22+i*120,96,108,56,10); x.fill(); x.fillStyle='#e6edf7'; x.fillText(t,76+i*120,132); });
    const node=g.getObjectByName('ScreenR'); if(node){ const m=glow({map:T.t,side:THREE.DoubleSide}); node.traverse(o=>{ if(!o.isMesh) return; const q=o.geometry.attributes.position, uv=new Float32Array(q.count*2), p=[...Array(q.count)].map((_,i)=>G.worldToLocal(new V3().fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld)));
        const left=p.filter(a=>a.x<0), right=p.filter(a=>a.x>=0), box=a=>new THREE.Box3().setFromPoints(a), bl=left.length&&box(left), br=right.length&&box(right);
        p.forEach((a,i)=>{ const b=a.x<0?bl:br; uv[i*2]=(a.x-b.min.x)/(b.max.x-b.min.x); uv[i*2+1]=(a.y-b.min.y)/(b.max.y-b.min.y); }); o.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2)); o.material=m; }); } }
  /* push-button start beside the column, the hazard key in the middle of the dash, the garage opener on the inside mirror */
  const ray=new THREE.Raycaster(), face=(x,y)=>{ const o=G.localToWorld(new V3(x,y,-.45)), d=G.localToWorld(new V3(x,y,-1.45)).sub(o).normalize(); ray.set(o,d); const h=ray.intersectObject(g,true)[0];
    const b=new THREE.Group(); G.add(b); b.position.set(x,y,(h?G.worldToLocal(h.point.clone()).z:-.80)+.012); return b; };
  { const b=face(-.245,1.228), T=canvasTex(128,128), x=T.x; x.fillStyle='#101114'; x.fillRect(0,0,128,128); x.fillStyle='#dfe2e6'; x.textAlign='center'; x.textBaseline='middle'; x.font='700 22px system-ui,Arial'; x.fillText('ENGINE',64,42); x.fillText('START',64,68); x.font='600 17px system-ui,Arial'; x.fillText('STOP',64,92);
    mesh(new THREE.TorusGeometry(.0175,.003,10,40),M({color:0xc9ced4,metalness:.9,roughness:.2,env:1.6}),b); mesh(new THREE.CircleGeometry(.0165,40),M({map:T.t,roughness:.35}),b,false,false).position.z=.001;
    CK.startKeys.push(mesh(new THREE.BoxGeometry(.05,.05,.02),new THREE.MeshBasicMaterial({visible:false}),b,false,false)); }
  { const b=face(.02,1.275); hazKey(b,0,0,0,.034,.024); const T=canvasTex(64,64), x=T.x; x.strokeStyle='#e0303a'; x.lineWidth=6; x.beginPath(); x.moveTo(32,10); x.lineTo(56,52); x.lineTo(8,52); x.closePath(); x.stroke();
    mesh(new THREE.PlaneGeometry(.026,.022),glow({map:T.t,transparent:true}),b,false,false).position.z=.008; }
  { const h=new THREE.Group(); h.position.set(P.rv[0],P.rv[1],P.rv[2]+.022); G.add(h); G.updateMatrixWorld(true); h.lookAt(G.localToWorld(new V3(...P.eye))); mirrorHL(h,.24,.075); }
  /* the console as in the real one (owner 2026-12-19: the cup holders "appear to be off"): gear letters and the round dial
     on the driver's strip behind the shifter, two cup holders front to back in the wide panel on the passenger's side.
     Each sits flat on the slope of whatever is under it */
  const top=(x,z)=>{ const o=G.localToWorld(new V3(x,1.45,z)), d=G.localToWorld(new V3(x,.45,z)).sub(o).normalize(); ray.set(o,d); const h=ray.intersectObject(g,true)[0]; return h?G.worldToLocal(h.point.clone()).y:1.1; };
  const lay=(x,z,r)=>{ const y=Math.max(top(x,z),top(x-r,z),top(x+r,z),top(x,z-r),top(x,z+r)), o=new THREE.Group(); o.position.set(x,y+.0025,z); o.rotation.x=-Math.PI/2; G.add(o); return o; };
  const sit=(x,z,r,rz)=>{ const o=lay(x,z,r), f=top(x,z-rz), b=top(x,z+rz); if(Math.abs(f-b)<.04){ o.position.y=Math.max((f+b)/2,top(x,z))+.003; o.rotation.x=-Math.PI/2+Math.atan2(b-f,2*rz)*-1; } return o; };
  { const T=canvasTex(512,64), o=sit(-.10,-.55,.012,.012), pl=mesh(new THREE.PlaneGeometry(.096,.017),new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}),o,false,false); pl.position.z=.0095; mesh(rbox(.108,.025,.009,.004,.008),M({color:0x08080a,roughness:.16,metalness:.25,env:1}),o,false,false).position.z=.0045; parts.prnd={T,lux:true,cur:null,m:pl.material}; }
  { const o=sit(-.10,-.462,.03,.03), sil=M({color:0xc9ced4,metalness:.92,roughness:.24,env:1.6}), cyl=(r0,r1,h,m,at)=>{ const c=mesh(new THREE.CylinderGeometry(r0,r1,h,64),m,o,false,false); c.rotation.x=Math.PI/2; c.position.z=at; };
    cyl(.031,.033,.004,M({color:0x0b0b0d,roughness:.18,metalness:.3,env:.8}),.002); cyl(.023,.0245,.016,sil,.012); cyl(.017,.017,.002,M({color:0x6d7177,metalness:.9,roughness:.4,env:1}),.0205);
    for(let i=0;i<48;i++){ const a=i/48*Math.PI*2, k=mesh(new THREE.BoxGeometry(.0012,.002,.013),sil,o,false,false); k.position.set(Math.cos(a)*.0238,Math.sin(a)*.0238,.012); k.rotation.z=a; } }
  /* a cup well: no hole can be cut in the file's panel, so its depth is painted, the far wall catching a little light */
  const W2=canvasTex(256,256); { const x=W2.x, g=x.createRadialGradient(128,168,10,128,128,128); g.addColorStop(0,'#000000'); g.addColorStop(.62,'#050404'); g.addColorStop(.86,'#1d1917'); g.addColorStop(1,'#0c0a09'); x.fillStyle=g; x.fillRect(0,0,256,256); x.strokeStyle='rgba(255,255,255,.07)'; x.lineWidth=3; x.beginPath(); x.arc(128,150,70,0,7); x.stroke(); W2.t.needsUpdate=true; }
  for(const [x,z] of [[.096,-.50],[.092,-.405]]){ const o=sit(x,z,.044,.044);   /* down the middle of the wood panel */ mesh(new THREE.CircleGeometry(.0405,48),M({map:W2.t,roughness:.85}),o,false,false);
    mesh(new THREE.TorusGeometry(.0425,.0036,12,64),M({color:0xc4c8ce,metalness:.92,roughness:.22,env:1.5}),o,false,false).position.z=.001; }
  dirty=true; }
/* the Escalade's climate strip, left to right as printed here; a tap uses the same climate as every car */
const SKEYS=['heatL','tempL-','tempL','tempL+','fan-','fan+','ac','auto','recirc','front','rear','tempR-','tempR','tempR+','heatR'];
function drawStrip(s){ s.T.x.setTransform(1,0,0,1,0,0); const x=s.T.x, W=s.T.c.width, H=s.T.c.height, w=W/SKEYS.length, on=CLIM.fan>0; x.fillStyle='#07080a'; x.fillRect(0,0,W,H); x.textAlign='center'; x.textBaseline='middle';
  x.translate(W*.035,0); x.scale(.93,1); const label={'tempL-':'▼','tempL+':'▲','tempR-':'▼','tempR+':'▲','fan-':'❄−','fan+':'❄+',ac:'A/C',auto:'AUTO',recirc:'⟲',front:'▽',rear:'▭',heatL:'♨',heatR:'♨'};
  SKEYS.forEach((k,i)=>{ const cx=(i+.5)*w, lit=k==='heatL'||k==='heatR'?CLIM[k]>0:k==='ac'||k==='auto'?on&&CLIM[k]:(k==='recirc'||k==='front'||k==='rear')&&CLIM[k];
    if(k==='tempL'||k==='tempR'){ x.fillStyle='#f2f3f5'; x.font='400 40px system-ui'; x.fillText(CLIM.temp+'°',cx,H/2); return; }
    x.fillStyle=lit?(k.startsWith('heat')?'#ff5a36':'#ffb22e'):'#c9ced8'; x.font='600 '+(k.length>3&&!k.includes('temp')?22:30)+'px system-ui'; x.fillText(label[k],cx,H/2); });
  s.T.t.needsUpdate=true; }
/* the XLT / ST stitching: tan thread on the XLT, gray plus the "ST" marks on the ST. Each line is a seam traced from a head-on render of the cabin file (seats and doors
   are the same shapes in every row), then dropped onto the surface point by point so it rides the contours */
const STS={back:[[.163,.650],[.162,.710],[.157,.790],[.152,.867],[.144,.928],[.134,.980],[.123,1.020],[.109,1.052],[.085,1.077],[.045,1.085],[-.010,1.087],[-.065,1.085],[-.100,1.075],[-.120,1.054],[-.135,1.022],[-.147,.960],[-.153,.870],[-.155,.780],[-.155,.700],[-.155,.660]],
  shoulderL:[[.243,1.116],[.190,1.080],[.123,1.028]], shoulderR:[[-.259,1.117],[-.200,1.075],[-.131,1.026]],
  cush:[[-.172,-.090],[-.171,-.150],[-.167,-.230],[-.157,-.310],[-.143,-.380],[-.127,-.418],[-.100,-.440],[-.035,-.444],[.045,-.439],[.110,-.428],[.145,-.406],[.159,-.360],[.163,-.270],[.158,-.170],[.147,-.090]],
  bolsterL:[[-.168,-.580],[-.140,-.510],[-.122,-.440]], bolsterR:[[.240,-.555],[.196,-.480],[.152,-.420]],
  doorF:[[[.045,1.004],[.117,1.007],[.189,1.009],[.261,1.011],[.333,1.014],[.370,1.020],[.404,1.030],[.438,1.042],[.473,1.053],[.506,1.062],[.542,1.066]],
         [[.118,.719],[.154,.709],[.226,.709],[.261,.709],[.296,.713],[.328,.725],[.359,.743],[.389,.762],[.450,.800],[.511,.839],[.526,.849]]],
  doorR:[[[-1.138,1.073],[-1.066,1.078],[-.994,1.081],[-.922,1.083],[-.850,1.083],[-.778,1.080],[-.742,1.087],[-.708,1.099],[-.675,1.110],[-.641,1.115],[-.569,1.118],[-.497,1.120],[-.425,1.121]],
         [[-.705,.786],[-.675,.807],[-.647,.829],[-.620,.853],[-.591,.876],[-.558,.893],[-.521,.901],[-.484,.900],[-.449,.893],[-.413,.886],[-.378,.877],[-.349,.856],[-.323,.831],[-.295,.805],[-.269,.776],[-.263,.740]]]};   /* doors: [-z, y], snapped onto the door's own creases */
/* what every cabin's stitching and dash keys are laid with: find a point on the file's own surface, run a thread through points */
function stitchKit(G,thread,o){ o=o||{}; const R=o.r||.001, RF=o.rf||.00048; CK.cab.scene.updateMatrixWorld(true); G.updateMatrixWorld(true);
  const parts=re=>{ const a=[]; G.traverse(o=>{ if(o.isMesh&&re.test(o.userData.fin||'')) a.push(o); });   /* G, not g: the wheel has moved onto its column */ return a; };
  /* thousands of points on a 500,000-triangle cabin: the triangles are filed by where they are, so a ray only tries the ones beside it */
  const CELL=.04, key=(x,y,z)=>(Math.floor(x/CELL)+64)*16384+(Math.floor(y/CELL)+64)*128+Math.floor(z/CELL)+64, toG=new THREE.Matrix4().copy(G.matrixWorld).invert();
  const index=list=>{ const cells=new Map(); for(const o of list){ const q=o.geometry.attributes.position, ix=o.geometry.index?o.geometry.index.array:null, m=new THREE.Matrix4().multiplyMatrices(toG,o.matrixWorld);
        const v=[]; for(let i=0;i<q.count;i++) v.push(new V3().fromBufferAttribute(q,i).applyMatrix4(m));
        for(let i=0,n=ix?ix.length:q.count;i<n;i+=3){ const t=ix?[v[ix[i]],v[ix[i+1]],v[ix[i+2]]]:[v[i],v[i+1],v[i+2]], lo=k=>Math.floor(Math.min(t[0][k],t[1][k],t[2][k])/CELL), hi=k=>Math.floor(Math.max(t[0][k],t[1][k],t[2][k])/CELL);
          for(let X=lo('x');X<=hi('x');X++) for(let Y=lo('y');Y<=hi('y');Y++) for(let Z=lo('z');Z<=hi('z');Z++){ const k=key((X+.5)*CELL,(Y+.5)*CELL,(Z+.5)*CELL); let c=cells.get(k); if(!c) cells.set(k,c=[]); c.push(t); } } }
    return cells; };
  const ray=new THREE.Ray(), tmp=new V3();
  const hit=(cells,from,dir,ok,lift)=>{ ray.origin.copy(from); ray.direction.copy(dir).normalize(); const seen=new Set(); let best=null, far=1.3;
    for(let d=0;d<far;d+=CELL/4){ tmp.copy(ray.direction).multiplyScalar(d).add(from); const k=key(tmp.x,tmp.y,tmp.z); if(seen.has(k)) continue; seen.add(k);
      for(const t of cells.get(k)||[]){ const p=ray.intersectTriangle(t[0],t[1],t[2],false,new V3()); if(!p||ok&&!ok(p)) continue; const at=p.distanceTo(from); if(!best||at<best.at){ best={p,at}; far=Math.min(far,at+CELL*2); } } }
    return best?best.p.addScaledVector(ray.direction,-(lift==null?o.lift||.0022:lift)):null; };
  const C=cnv(64,8), x=C.getContext('2d'); x.fillStyle=thread; x.fillRect(0,0,44,8); const dash=new THREE.CanvasTexture(C); dash.wrapS=THREE.RepeatWrapping;
  const stitch=(pts,into,fine)=>{ let run=[]; const lay=()=>{ if(run.length>2){ const c=new THREE.CatmullRomCurve3(run,false,'centripetal'), t=dash.clone(); t.needsUpdate=true; t.repeat.set(Math.max(1,Math.round(c.getLength()/(fine?.007:.01))),1);
          const m=mesh(new THREE.TubeGeometry(c,run.length*3,fine?RF:R,5),M({map:t,transparent:true,alphaTest:.5,roughness:.85}),G,false,false)   /* thread, not a lamp: thin, dark and lit like the leather */; if(into) into.attach(m); } run=[]; };
    for(const p of pts){ if(!p||run.length&&p.distanceTo(run[run.length-1])>.045){ lay(); if(!p) continue; } run.push(p); } lay(); };
  const every=line=>{ const out=[]; for(let i=1;i<line.length;i++){ const [a,b]=line[i-1], [c,d]=line[i], n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/.009)); for(let k=i>1?1:0;k<=n;k++) out.push([lerp(a,c,k/n),lerp(b,d,k/n)]); } return out; };
  /* lay a traced line in the model's own groove (the shaded contour): at each point feel the surface across the line, move to the deepest
     hollow within reach, then smooth, so the thread follows the crease and not the hand trace. Done a little at a time, after the cabin is up. */
  const jobs=[]; const run=()=>{ const t=performance.now(); while(jobs.length&&performance.now()-t<14) jobs.shift()(); dirty=true; if(jobs.length) setTimeout(run,16); };
  const seam=(cells,line,ray2,opt)=>{ opt=opt||{}; if(!jobs.length) setTimeout(run,0); jobs.push(()=>{ const pts=every(line), N=pts.length, W=opt.reach||.015, STEP=.003, n=Math.round(W/STEP);
    const at=(u,v,lift)=>{ const [from,dir]=ray2(u,v), p=hit(cells,from,dir,opt.ok,lift); return p&&{p,d:p.distanceTo(from)}; };
    const across=pts.map((p,i)=>{ const a=pts[Math.max(0,i-1)], b=pts[Math.min(N-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; return [-(b[1]-a[1])/l,(b[0]-a[0])/l]; });
    const found=pts.map(([u,v],i)=>{ const [nu,nv]=across[i], d=[]; for(let k=-n-2;k<=n+2;k++){ const h=at(u+nu*k*STEP,v+nv*k*STEP,0); d.push(h?h.d:null); }
      let best=null, score=.0005; for(let k=2;k<d.length-2;k++){ const c=d[k], a=d[k-2], b=d[k+2]; if(c==null||a==null||b==null||Math.abs(a-c)>.015||Math.abs(b-c)>.015) continue; const sc=c-(a+b)/2-Math.abs(k-n-2)*STEP*.03; if(sc>score){ score=sc; best=(k-n-2)*STEP; } } return best; });
    const med=found.map((_,i)=>{ const w=found.slice(Math.max(0,i-4),i+5).filter(x=>x!=null).sort((a,b)=>a-b); return w.length<3?0:w[w.length>>1]; });
    const off=med.map((_,i)=>{ const w=med.slice(Math.max(0,i-2),i+3); return w.reduce((a,b)=>a+b,0)/w.length; });
    stitch(pts.map(([u,v],i)=>{ const h=at(u+across[i][0]*off[i],v+across[i][1]*off[i],opt.lift); return h&&h.p; }),opt.into,opt.fine); }); };
  /* the wheel's thread, round the face of the rim you look at, riding over the grips' bumps (owner 2026-12-19: "follows the grip
     bump at 10 and 2 instead of going straight through it"): at each point the rim's own section is measured (its inner and outer
     edge, ra, rb giving only roughly where to look) and the thread sits the same way round that section, so where the grip swells
     into the ring the thread swells with it */
  const rim=(W,cells,ra,rb,arcs)=>{ const spin=G.getObjectByName('Spin'); if(!spin) return; const tl=W.tilt*DEG, ax=new V3(0,Math.sin(tl),Math.cos(tl)), up=new V3(0,Math.cos(tl),-Math.sin(tl)), c=new V3(...W.c);
    const on=a=>{ const r=new V3(Math.cos(a),0,0).addScaledVector(up,Math.sin(a)), mid=c.clone().add(new V3(Math.cos(a)*ra,0,0)).addScaledVector(up,Math.sin(a)*rb), R0=mid.distanceTo(c), rad=p=>p.clone().sub(c).dot(r);
      const edge=(out,h)=>{ const from=mid.clone().addScaledVector(r,out*.075).addScaledVector(ax,h), p=hit(cells,from,r.clone().multiplyScalar(-out),p=>Math.abs(rad(p)-R0)<.05,0); return p?rad(p):null; };
      let ri=null, ro=null; for(const h of [-.008,-.004,0,.004,.008]){ const i=edge(-1,h), o=edge(1,h); if(i!=null&&(ri==null||i<ri)) ri=i; if(o!=null&&(ro==null||o>ro)) ro=o; }
      if(ri==null||ro==null||ro-ri<.012||ro-ri>.075) return null;
      const at=c.clone().addScaledVector(r,ri+(ro-ri)*.5), dir=ax.clone().sub(r).normalize();   /* 45 degrees: between the inner edge and the face */
      return hit(cells,at.clone().addScaledVector(dir,.07),dir.clone().negate(),p=>p.distanceTo(at)<.05); };
    for(const [a0,a1] of arcs){ const n=Math.max(40,Math.round((a1-a0)/1.2)); stitch(Array.from({length:n},(_,i)=>on(lerp(a0,a1,i/(n-1))*DEG)),spin); } };
  return {parts,index,hit,stitch,every,rim,seam}; }
/* the ST's own seats and door panels (owner 2026-12-28, his photos), the same as you see through its open doors (js/enh/fordparts.js): the XLT's are taken out of the file's cabin */
function stSeats(g){ if(!window.FORDPARTS) return false; const box=[[.0,.80,.40,1.62,-2.02,-1.10],[.0,.80,.40,1.62,-1.06,-.14],[.13,.80,.40,1.62,-.32,.66]], v=new V3(), inv=new THREE.Matrix4(); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
  g.traverse(o=>{ const f=o.isMesh&&o.geometry.index&&o.userData.fin; if(!f||!/^Xl/.test(f)||/Wheel|Head|Carpet/.test(f)) return; const ST=!!window.STDASH; const q=o.geometry.attributes.position, ix=o.geometry.index.array, P=new Float32Array(q.count*3), keep=[]; for(let i=0;i<q.count;i++){ v.fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); P[i*3]=Math.abs(v.x); P[i*3+1]=v.y; P[i*3+2]=v.z; }
    for(let t=0;t<ix.length;t+=3){ const a=ix[t]*3, b=ix[t+1]*3, c=ix[t+2]*3, x=(P[a]+P[b]+P[c])/3, y=(P[a+1]+P[b+1]+P[c+1])/3, z=(P[a+2]+P[b+2]+P[c+2])/3;
      if(/Leather|Saddle|Metal|Soft|Door/.test(f)&&box.some(k=>x>k[0]&&x<(z>-1.1&&y<1.0?.775:k[1])&&y>k[2]&&y<k[3]&&z>k[4]&&z<k[5]&&(z<.18||y<.86))&&(/Leather|Saddle/.test(f)||y<.60||/Metal/.test(f)&&x<.70&&y>.98)) continue;
      if(x>.60&&x<.90&&y>.38&&y<1.172&&(z>-.055&&z<.93||z>-1.10&&z<-.15)) continue;
      if(ST&&(x<.86&&y>.34&&y<(x>.66&&z<1.12?1.20:1.30)&&z>.60&&z<1.50&&!(x>.70&&z<.93)||x<.24&&y>.45&&y<1.0&&z>-.36&&z<1.0)) continue;   /* the file's dash and console */ keep.push(ix[t],ix[t+1],ix[t+2]); }
    if(keep.length<ix.length) o.geometry.setIndex(keep); });
  const made={}, L=FORDPARTS.LOOK, fin={leather:'XlLeather',soft:'XlSoft',hard:'XlDoor',carpet:'XlCarpet',satin:'XlMetal',gloss:'XlPiano'}, mat=n=>{ if(made[n]) return made[n]; let m=fin[n]?xlMat(fin[n],'st'):M({color:n==='thread'?0x74767b:L[n].color,roughness:L[n].roughness,metalness:L[n].metalness||0,env:L[n].metalness?1:.4}); if(m.normalScale) m.normalScale.multiplyScalar(.35); if(n==='leather') m.color.set(0x29292c); if(n==='soft') m.color.set(0x1d1d20); if(n==='hard') m.color.set(0x18181a); m.side=THREE.DoubleSide; return made[n]=m; };
  made.satin=M({color:0x92969b,roughness:.42,metalness:.3,env:.7}); made.satin.side=THREE.DoubleSide; made.wood=M({map:rep(FORDPARTS.kit.tex().wood,.5,1),color:0xb9aea4,roughness:.42,env:.5}); made.wood.side=THREE.DoubleSide; made.glass=new THREE.MeshBasicMaterial({map:FORDPARTS.kit.tex().pane,transparent:true,depthWrite:false,side:THREE.DoubleSide}); CK.stMat=mat;
  const s=FORDPARTS.seats(mat,{driver:false}), wall=(x,y,z,w,h,d,n,door)=>{ for(const k of [-1,1]){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(n)); m.position.set(k*x,y,z); if(door) m.name='Part_'+(k>0?'fl':'fr'); s.add(m); } };
  wall(.872,.77,-.66,.02,.82,1.22,'hard'); wall(.872,.77,.485,.02,.82,1.07,'hard',true); wall(.80,.405,-.12,.14,.07,2.10,'hard');  wall(.838,1.176,.435,.10,.026,1.02,'soft',true); wall(.838,1.176,-.635,.10,.026,.98,'soft');   /* what stood behind the file's own panels, and a ledge under the windows */
  for(const front of [true,false]) for(const k of [1,-1]){ const p=FORDPARTS.panel(front,mat); p.scale.x=k; p.name='Panel_'+(front?'f':'r')+(k>0?'l':'r'); s.add(p); if(front) doorKey(p,k>0?'fl':'fr'); } /* a collar round the foot of each window post, where the file's lining ends in torn points: rings [y, x from, x to, z from, z to] from the bottom up, the last one inside the post */
  const collar=R=>{ for(const k of [-1,1]){ const n=40, sg=(c,e)=>Math.sign(c)*Math.pow(Math.abs(c),e), geo=grid(n,R.length-1,(u,w)=>{ const [y,x0,x1,z0,z1]=R[Math.round(w*(R.length-1))], a=u*Math.PI*2; return [k*((x0+x1)/2+sg(Math.cos(a),.45)*(x1-x0)/2),y,(z0+z1)/2+sg(Math.sin(a),.45)*(z1-z0)/2]; }), m=new THREE.Mesh(geo,mat('soft')); m.name='Collar'; s.add(m); } };
  collar([[1.170,.77,.83,.90,1.00],[1.170,.742,.866,.838,1.090],[1.180,.734,.872,.828,1.095],[1.205,.732,.862,.822,1.075],[1.236,.722,.842,.798,1.035],[1.243,.730,.834,.808,1.022],[1.243,.755,.80,.86,.96]]);
  collar([[1.13,.735,.884,-.297,.042],[1.215,.735,.880,-.297,.038],[1.272,.728,.862,-.290,.026],[1.280,.736,.854,-.282,.018],[1.280,.775,.815,-.20,-.06]]);
  g.add(s); g.updateMatrixWorld(true); return s; }
/* the ST's front doors open from the seat: tap the handle (owner 2026-12-28: "so I can open it"). js/enh/threerow.js opens and shuts them, the same doors as outside, and here they
   follow it. A door's share of the cabin (panel, window ledge, mirror) is parted from it the first time; until then the cabin is one piece */
function doorKey(p,k){ const inv=new THREE.MeshBasicMaterial({visible:false,transparent:true}), [z,y]=p.userData.grip, a=new THREE.Mesh(new THREE.BoxGeometry(.09,.14,.31),inv), b=new THREE.Mesh(new THREE.BoxGeometry(.06,.72,1.02),inv); a.position.set(.79,y,z); b.position.set(.82,.80,.44); a.userData.door=b.userData.door=k; b.userData.whole=true; p.add(a,b); CK.doorKeys.push(a,b); }
function stDoors(c){ if(c.doors) return c.doors; const s=c.scene.getObjectByName('FordSeats'), g=s&&s.parent; if(!g) return null; const D=c.doors={}, v=new V3(), inv=new THREE.Matrix4(); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
  for(const k of ['fl','fr']){ const h=D[k]=new THREE.Group(); h.position.set(k==='fl'?.90:-.90,0,1.04); g.add(h); }
  /* where door and body meet the file is torn when parted: those bits show only while shut, and a trimmed post and a mirror foot take their place while a door is open */
  c.rim=[]; c.post=[]; const post=(o,to,x,y,z)=>{ o.position.set(x,y,z); o.visible=false; to.add(o); c.post.push(o); }, dark=M({color:0x141416,roughness:.7});
  const F=FORDPARTS, mat=CK.stMat, slab=F.kit.slab; for(const k of [1,-1]){ const d=D[k>0?'fl':'fr'], B=(w,h,l,n)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,l),n?mat(n):dark), door=new THREE.Group(), body=new THREE.Group(); door.name='DoorTrim';
    /* the door: a thick slab behind the panel with rounded corners, a padded ledge under the glass, the window, the mirror's foot */
    const s0=new THREE.Mesh(slab([[-.085,.44],[.985,.44],[1.0,1.175],[-.085,1.175]],.03,.055,.012),mat('hard')); s0.rotation.y=-Math.PI/2; s0.position.x=k*.872+(k>0?.055:0); door.add(s0);
    const l=new THREE.Mesh(slab([[.780,1.160],[.905,1.160],[.905,1.196],[.800,1.202],[.780,1.190]],.012,1.06,.010),mat('soft')); l.position.set(0,0,-.075); const lg=new THREE.Group(); lg.scale.x=k; lg.add(l); door.add(lg);
    const w=F.windowOf(mat); w.scale.x=k; door.add(w); const f=new THREE.Mesh(slab([[.66,1.18],[.92,1.18],[.90,1.29],[.80,1.27]],.02,.022,.006),mat('gloss')); f.rotation.y=-Math.PI/2; f.position.x=k*.862+(k>0?.022:0); door.add(f);
    const arm=B(.13,.045,.075,'gloss'); arm.position.set(k*.935,1.232,.80); door.add(arm); door.position.set(-d.position.x,0,-d.position.z); post(door,d,-d.position.x,0,-d.position.z);
    /* the body where the door was: the post at the hinge, the sill, the center post, all plain and closed */
    const a=B(.17,.80,.05); a.position.set(k*.80,.80,1.045); const sl=new THREE.Mesh(slab([[-.12,.36],[1.06,.36],[1.06,.445],[-.12,.445]],.012,.155,.012),mat('hard')); sl.rotation.y=-Math.PI/2; sl.position.x=k*.83+.0775; const plate=B(.07,.004,.62,'satin'); plate.position.set(k*.83,.447,.42);
    const bp=new THREE.Mesh(slab([[-.21,.44],[-.09,.44],[-.10,1.20],[-.20,1.20]],.02,.10,.012),mat('hard')); bp.rotation.y=-Math.PI/2; bp.position.x=k*.80+.05; const fen=B(.16,.80,.03); fen.position.set(k*.930,.80,1.085); const cor=B(.060,.095,.13); cor.position.set(k*.882,1.198,.985); body.add(a,sl,plate,bp,fen,cor);
    /* the rubber seal round the opening, up the front post, along the roof and down the center post */
    const SL=[[1.005,1.17],[.93,1.235],[.80,1.335],[.60,1.475],[.42,1.590],[.30,1.650],[.10,1.672],[-.06,1.668],[-.098,1.63],[-.092,1.45],[-.088,1.25],[-.085,1.14]].map(([z,y])=>new V3(k*(.856-(y-1.15)*.36),y,z)); body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(SL,false,'centripetal'),110,.017,8),dark)); post(body,g,0,0,0); }
  g.updateMatrixWorld(true); const list=[]; g.traverse(o=>{ if(o.isMesh&&o.geometry.index&&/^(Xl(Door|Soft|Metal|Piano|Saddle|Leather)|Paint)$/.test(o.userData.fin||o.material.name||'')&&!/^(Spin|Seat|Door|Thread|Collar)/.test(o.name)) list.push(o); });
  for(const o of list){ const q=o.geometry.attributes.position, ix=o.geometry.index.array, P=new Float32Array(q.count*3), keep=[], out={fl:[],fr:[],rim:[]}; for(let i=0;i<q.count;i++){ v.fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); P[i*3]=v.x; P[i*3+1]=v.y; P[i*3+2]=v.z; }
    for(let t=0;t<ix.length;t+=3){ const a=ix[t]*3, b=ix[t+1]*3, d=ix[t+2]*3, X=(P[a]+P[b]+P[d])/3, x=Math.abs(X), y=(P[a+1]+P[b+1]+P[d+1])/3, z=(P[a+2]+P[b+2]+P[d+2])/3; (x>.915&&y>1.10&&y<1.50&&z>.45&&z<1.05?out[X>0?'fl':'fr']:x>.80&&y>.36&&y<1.20&&z>.98&&z<1.16||x>.68&&y>.36&&y<1.34&&z>-.13&&z<1.06&&!(y>1.19&&!/paint/i.test(o.material.name||'')&&z>.835-(y-1.20)*1.2&&x<.868-(y-1.20)*.48)&&!(y>1.19&&z<-.06)||x>.88&&y>1.05&&y<1.50&&z>.40&&z<1.08?out.rim:keep).push(ix[t],ix[t+1],ix[t+2]); }
    for(const k in out) if(out[k].length){ const m=new THREE.Mesh(o.geometry.clone(),o.material); m.geometry.setIndex(out[k]); m.userData.fin=o.userData.fin; o.parent.add(m); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.updateMatrixWorld(true); if(k==='rim') c.rim.push(m); else D[k].attach(m); } if(keep.length<ix.length) o.geometry.setIndex(keep); }
  for(const k in D){ const more=[g.getObjectByName('Panel_'+k),g.getObjectByName('Mirror'+(k==='fl'?'L':'R'))]; s.traverse(o=>{ if(o.name==='Part_'+k) more.push(o); }); for(const o of more) if(o) D[k].attach(o); }
  return D; }
if(typeof FRAME_HOOKS!=='undefined') FRAME_HOOKS.push(function stDoorSwing(){ const c=CK.cab; if(!c||!CK.on||!CK.doorKeys||!CK.doorKeys.length||!window.THREEROW) return false; let moved=false;
  for(const k of ['fl','fr']){ const t=THREEROW.at[k]||0; if(!t&&!c.doors) continue; const D=stDoors(c); if(!D) return false; const a=(k==='fl'?-1:1)*1.13*t*t*(3-2*t); if(D[k].rotation.y!==a){ D[k].rotation.y=a; moved=true; } } if(moved){ const shut=!c.doors.fl.rotation.y&&!c.doors.fr.rotation.y; for(const o of c.rim) o.visible=shut; for(const o of c.post) o.visible=!shut; dirty=true; } return moved; });
function stTrim(G,W,st,own){ const {parts,index,hit,stitch,every,rim}=stitchKit(G,st?'#77797e':'#a87a50');
  const mark=(w,at,normal,into)=>{ const c=cnv(256,160), y=c.getContext('2d'); y.font='italic 900 130px Arial'; y.textAlign='center'; y.textBaseline='middle'; y.fillStyle='#77797e'; y.fillText('ST',128,86);
    const m=mesh(new THREE.PlaneGeometry(w,w*.625),M({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,roughness:.85}),G,false,false);   /* the stitching's own gray and finish */
    m.position.copy(at).addScaledVector(normal,.006); m.lookAt(G.localToWorld(at.clone().add(normal))); m.renderOrder=6; if(into) into.attach(m); };
  const seats=index(parts(/^Xl(Saddle|Leather)$/)), doors=index(parts(/^Xl(Saddle|Leather|Door|Piano|Soft|Metal|Wood)$/)), dashl=index(parts(/^XlSaddle$/)), wheels=parts(/^XlWheel$/), wheel=index(wheels), N=n=>Array.from({length:n},(_,i)=>i/(n-1));
  const back=(line,cx,z)=>stitch(every(line).map(([dx,y])=>hit(seats,new V3(cx+dx,y,z),new V3(0,0,1)))), flat=(line,cx,dz,h)=>stitch(every(line).map(([dx,z])=>hit(seats,new V3(cx+dx,h,z+dz),new V3(0,-1,0))));
  /* rows: backrest rays start just ahead of that row, [x of each seat], cushion shift back, height the cushion rays start from */
  for(const [z,xs,dz,h] of [[-.66,[-.484,.482],0,.95],[.62,[-.484,.482],.806,.76],[1.52,[-.29,.29],1.762,.76]]) if(!own) for(const cx of xs){
    for(const l of [STS.back,STS.shoulderL,STS.shoulderR]) back(l,cx,z);
    for(const l of [STS.cush,STS.bolsterL,STS.bolsterR]) flat(l,cx+(cx<0?.019:-.019),dz,h); }
  if(own){ const rc=new THREE.Raycaster(); for(const cx of [-.515,.515]){ rc.set(G.localToWorld(new V3(cx,1.185,-.6)),new V3(0,0,1).transformDirection(G.matrixWorld)); const h=rc.intersectObject(own,true)[0]; if(h) mark(.085,G.worldToLocal(h.point.clone()),new V3(0,.24,-1).normalize()); } }
  else for(const cx of [-.484,.482]){ const top=hit(seats,new V3(cx,1.22,-.66),new V3(0,0,1)); if(st&&top){ top.z-=.016; mark(.11,top,new V3(0,0,-1)); } }
  if(!own) for(const side of [-1,1]) for(const l of [...STS.doorF,...STS.doorR]) stitch(every(l).map(([u,y])=>hit(doors,new V3(side*.45,y,-u),new V3(side,0,0),p=>Math.abs(p.x)>.70,.001)),null,true);
  stitch(N(60).map(t=>hit(dashl,new V3(lerp(-.08,.74,t),.955,-.42),new V3(0,0,-1))));                                                           /* passenger's side of the dash */
  const spin=G.getObjectByName('Spin'); if(spin&&wheels.length){ rim(W,wheel,.212,.195,[[22,158],[196,344]]);
    const tl=W.tilt*DEG, ax=new V3(0,Math.sin(tl),Math.cos(tl)), at=new V3(...W.c).addScaledVector(new V3(0,Math.cos(tl),-Math.sin(tl)),-.028).addScaledVector(ax,.2), h=hit(wheel,at,ax.clone().negate()); if(st&&h) mark(.062,h,ax,spin); }
  dirty=true; }
/* the Escalade's stitching: tan thread on the brandy leather, traced from head-on renders of each row's own seams
   (insert outline, the two cross seams, shoulders), the doors' creases, the wheel rim, the armrest lid and the dash */
function escTrim(G,W){ const K=stitchKit(G,'#8a5c3c',{r:.0006,rf:.0004,lift:.0012}), {hit,seam}=K, mine=re=>K.index(K.parts(re));
  const seats=mine(/^EsLeather$/), doors=mine(/^Es(Leather|Door|Metal|Piano|Wood)$/), trim=mine(/^Es(Leather|Dash)$/), wheel=mine(/^EsWheel$/);   /* leather only: no thread across the chrome */
  /* [seat centres, half width of the insert, ray start z, back bottom, back top, cross seams, cushion front z, back z, cushion cross seams] */
  for(const [xs,h,z0,y0,y1,ys,za,zb,zs] of [[[-.445,.475],.146,-.28,.99,1.49,[1.127,1.317],-.43,-.11,[-.42,-.284]],
      [[-.458,.488],.149,.74,.99,1.49,[1.178,1.379],.41,.78,[.48,.62]], [[-.396,.394],.133,1.55,1.01,1.50,[1.132,1.346],1.27,1.57,[1.337,1.449]], [[0],.161,1.55,1.01,1.50,[1.132,1.346],1.27,1.57,[1.337,1.449]]]){
    for(const cx of xs){ const back=l=>seam(seats,l,(dx,y)=>[new V3(cx+dx,y,z0),new V3(0,0,1)]), flat=l=>seam(seats,l,(dx,z)=>[new V3(cx+dx,1.12,z),new V3(0,-1,0)]);
      for(const s of [-1,1]){ back([[s*h,y0],[s*h,y1]]); flat([[s*h,za],[s*h,zb]]); }
      for(const y of ys) back([[-h,y],[h,y]]); for(const z of zs) flat([[-h,z],[h,z]]);
      if(xs.length>1&&h>.14) for(const s of [-1,1]) back([[s*.222,1.372],[s*.178,1.31],[s*.14,1.254]]); } }
  for(const side of [-1,1]) for(const l of [[[.095,1.250],[.397,1.237],[.690,1.208]],[[.100,1.084],[.333,1.043],[.680,.980]],[[-.945,1.233],[-.660,1.226],[-.380,1.211]],[[-.910,1.110],[-.703,1.081],[-.390,1.024]]])
    seam(doors,l,(u,y)=>[new V3(side*.45,y,-u),new V3(side,0,0)],{ok:p=>Math.abs(p.x)>.72,lift:.0008,fine:true,reach:.016});
  for(const x of [-.115,.115]) seam(trim,[[x,-.29],[x,-.02]],(u,z)=>[new V3(u,1.40,z),new V3(0,-1,0)],{fine:true});
  /* twin rows along the dash's leather band, and a satin pinstripe where the leather meets the wood */
  for(const y of [1.288,1.218]) for(const [a,b] of [[-.80,-.66],[.20,.66]]) seam(trim,[[a,y],[(a+b)/2,y],[b,y]],(x,y)=>[new V3(x,y,-.45),new V3(0,0,-1)],{fine:true,reach:.004});
  const satin=M({color:0xcfd3d8,metalness:.95,roughness:.22,env:1.6}), deck=mine(/^Es(Leather|Door|Wood)$/);
  setTimeout(()=>{ for(const [a,b] of [[-.82,-.62],[.12,.80]]){ let run=[]; const lay=()=>{ if(run.length>3) mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run,false,'centripetal'),run.length*3,.0022,8),satin,G,false,false); run=[]; };
      for(let x=a;x<=b+.001;x+=.012){ const q=hit(deck,new V3(x,1.305,-.45),new V3(0,0,-1),p=>p.z>-.95&&p.z<-.6,.0016); if(!q||run.length&&q.distanceTo(run[run.length-1])>.035) lay(); if(q) run.push(q); } lay(); } dirty=true; },90);
  K.rim(W,wheel,.171,.171,[[22,158],[205,244],[296,335]]);
  /* perforated inserts between the cross seams of every seat: a sheet of small holes draped on the leather itself */
  const holes=cnv(64,64), hx=holes.getContext('2d'); hx.fillStyle='rgba(14,6,3,.82)'; for(const [a,b] of [[16,16],[48,48]]){ hx.beginPath(); hx.arc(a,b,8.5,0,7); hx.fill(); }
  const holeT=new THREE.CanvasTexture(holes); holeT.wrapS=holeT.wrapT=THREE.RepeatWrapping;
  const drape=(u0,u1,v0,v1,ray)=>setTimeout(()=>{ const nu=Math.ceil((u1-u0)/.011), nv=Math.ceil((v1-v0)/.011), pos=[], uv=[], ix=[], ok=[];
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=lerp(u0,u1,i/nu), v=lerp(v0,v1,j/nv), [from,dir]=ray(u,v), p=hit(seats,from,dir,null,.0009); ok.push(p); if(p) pos.push(p.x,p.y,p.z); else pos.push(0,0,0); uv.push((u-u0)/.014,(v-v0)/.014); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, q=[a,a+1,a+nu+2,a+nu+1], P4=q.map(k=>ok[k]); if(P4.some(p=>!p)||P4[0].distanceTo(P4[2])>.035||P4[1].distanceTo(P4[3])>.035) continue; ix.push(q[0],q[1],q[2],q[0],q[2],q[3]); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals();
    mesh(g,M({map:holeT,transparent:true,depthWrite:false,roughness:.75,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}),G,false,false); dirty=true; },60);
  for(const [xs,h,z0,ys,zs] of [[[-.445,.475],.146,-.28,[1.127,1.317],[-.42,-.284]],[[-.458,.488],.149,.74,[1.178,1.379],[.48,.62]],[[-.396,.394],.133,1.55,[1.132,1.346],[1.337,1.449]],[[0],.161,1.55,[1.132,1.346],[1.337,1.449]]])
    for(const cx of xs){ drape(cx-h*.72,cx+h*.72,ys[0]+.014,ys[1]-.014,(x,y)=>[new V3(x,y,z0),new V3(0,0,1)]); drape(cx-h*.72,cx+h*.72,zs[0]+.012,zs[1]-.012,(x,z)=>[new V3(x,1.12,z),new V3(0,-1,0)]); }
  /* a plain leather pad over the hub, where the maker's crest was pressed in */
  const spin=G.getObjectByName('Spin'); if(spin){ const tl=W.tilt*DEG, ax=new V3(0,Math.sin(tl),Math.cos(tl)), at=new V3(...W.c).addScaledVector(ax,.2), h=hit(wheel,at,ax.clone().negate());
    if(h){ const m=mesh(new THREE.SphereGeometry(.05,32,12),M({color:0x1c1a19,roughness:.55}),G,false,false); m.position.copy(h).addScaledVector(ax,-.002); m.rotation.x=-tl; m.scale.set(1.05,.62,.1); spin.attach(m); } }
  dirty=true; }
/* lit markings laid on a file's dash or console; they dim with the engine off (parts.lit) */
function dashKit(G,parts){ const lit=parts.lit=[], glow=o=>{ const m=new THREE.MeshBasicMaterial(Object.assign({toneMapped:false},o)); lit.push({m,c:m.color.clone()}); return m; };
  const at=(x,y,z,t)=>{ const o=new THREE.Group(); o.position.set(x,y,z); o.rotation.x=-(t||0)*DEG; G.add(o); return o; };   /* t: leaning back; 90 lies flat */
  const label=(o,w,h,text,px,col)=>{ const T=canvasTex(256,Math.round(256*h/w)), c=T.x; c.textAlign='center'; c.textBaseline='middle'; c.font='600 '+px+'px system-ui,Arial'; c.fillStyle=col||'#dfe8f6'; c.fillText(text,128,T.c.height/2);
    mesh(new THREE.PlaneGeometry(w,h),glow({map:T.t,transparent:true}),o,false,false); };
  const ring=(o,r,col)=>mesh(new THREE.TorusGeometry(r,.0017,8,48),glow({color:col||0x5fb0ff}),o,false,false);
  return {glow,at,label,ring}; }
/* the 2019 Navigator: tan thread on its seats, doors and wheel, lit rings on the console's bare knobs */
const N9S={back:[[.127,.900],[.127,1.265],[.114,1.280],[.089,1.292],[-.091,1.292],[-.114,1.280],[-.125,1.260],[-.125,.900]],
  cross:[[[.120,1.137],[-.120,1.137]]], shoulders:[[[.184,1.350],[.117,1.288]],[[-.186,1.345],[-.113,1.285]]],
  bolsters:[[[.194,1.345],[.232,1.250],[.236,1.165],[.205,1.140],[.124,1.124]],[[-.191,1.340],[-.213,1.250],[-.210,1.165],[-.181,1.140],[-.121,1.124]]],
  cush:[[[-.175,-.415],[-.159,-.210],[-.129,.045]],[[.178,-.415],[.151,-.210],[.115,.045]],[[-.157,-.202],[.148,-.202]]],
  back2:[[.162,.820],[.162,1.255],[.146,1.272],[-.146,1.272],[-.162,1.255],[-.166,.820]], cross2:[[[.155,1.115],[-.160,1.115]]],
  door:[[[-.030,1.208],[.205,1.195],[.290,1.156],[.620,1.153]],[[.000,1.022],[.620,1.018]],
        [[-1.075,1.185],[-.810,1.180],[-.740,1.152],[-.400,1.152]],[[-1.100,1.040],[-.400,1.033]]]};   /* doors: [-z, y] */
function n9Trim(G,W,parts){ const K=stitchKit(G,'#665236',{r:.0006,rf:.0004,lift:.0012}), {hit,seam}=K;
  const seats=K.index(K.parts(/^InteriorMain$/)), doors=K.index(K.parts(/^Interior(Main|Dash|Wood|Metal)$|^BlackPlastic$|^Chrome$/));
  const spin=G.getObjectByName('Spin'), wm=[]; if(spin) spin.traverse(o=>{ if(o.isMesh) wm.push(o); });
  const back=(l,cx,z)=>seam(seats,l,(dx,y)=>[new V3(cx+dx,y,z),new V3(0,0,1)]), flat=(l,cx,y)=>seam(seats,l,(dx,z)=>[new V3(cx+dx,y,z),new V3(0,-1,0)]);
  for(const cx of [-.459,.459]){ for(const l of [N9S.back,...N9S.cross,...N9S.shoulders,...N9S.bolsters]) back(l,cx,-.30); for(const l of N9S.cush) flat(l,cx+(cx<0?.006:-.006),.95); }
  for(const cx of [-.472,.472]) for(const l of [N9S.back2,...N9S.cross2]) back(l,cx,.70);
  for(const l of [[[-.47,.985],[-.505,1.01],[-.505,1.25],[-.475,1.295],[.475,1.295],[.505,1.25],[.505,1.01],[.47,.985],[-.47,.985]]]) back(l,0,1.25);   /* third-row bench */
  for(const side of [-1,1]) for(const l of N9S.door) seam(doors,l,(u,y)=>[new V3(side*.45,y,-u),new V3(side,0,0)],{ok:p=>Math.abs(p.x)>.72,lift:.0008,fine:true,reach:.018});
  if(wm.length) K.rim(W,K.index(wm),.172,.172,[[22,158],[215,325]]);
  const D=dashKit(G,parts), all=K.index(K.parts(/./)), top=(x,z)=>{ const h=hit(all,new V3(x,1.18,z),new V3(0,-1,0),null,.0001); return (h?h.y:1.07)+.002; };
  const flatAt=(x,z,w,h)=>D.at(x,w?Math.max(...[-.5,0,.5].flatMap(i=>[top(x+i*w,z-h/2),top(x+i*w,z+h/2)])):top(x,z),z,90);
  /* these three knobs stand on a panel leaning about 30 degrees: each ring lies on the panel round its foot, not flat over its cap (owner 2026-12-19) */
  const foot=(x,z,r)=>D.ring(D.at(x,(top(x-r-.006,z)+top(x+r+.006,z))/2,z,60),r); for(const x of [-.085,.085]) foot(x,-.630,.0125); foot(-.002,-.587,.0215);
  D.ring(flatAt(-.052,-.285),.022,0xffa53a); D.label(flatAt(-.052,-.245,.09,.018),.09,.018,'DRIVE MODE',34); D.label(flatAt(-.115,-.285),.022,.022,'A',150,'#5fd08a');
  dirty=true; }
/* the 2023 Navigator (cabin built by tools/make-navigator-2023.py): tan thread along its own pads, bolsters and door creases, replacing
   the file's straight ridges. Seat numbers are that script's seat(x, zb, w): the script's z runs the other way from the cabin's. */
function n23Trim(G,W,parts){ G.traverse(o=>{ if(o.isMesh&&o.userData.fin==='NvStitch') o.visible=false; });
  const K=stitchKit(G,'#665236',{r:.0006,rf:.0004,lift:.0012}), {hit,seam}=K, seats=K.index(K.parts(/^NvLeather$/)), c14=Math.cos(14*DEG), s14=Math.sin(14*DEG);
  const both=pts=>pts.concat(pts.slice().reverse().map(([a,b])=>[-a,b]));   /* left half, then its mirror: one thread joining the two sides */
  for(const [x,zb,w,head,cap] of [[.47,-.28,.54,1,.52],[-.47,-.28,.54,1,.52],[.47,-1.18,.52,1,.52],[-.47,-1.18,.52,1,.52],[.40,-2.08,.40,1,.44],[0,-2.08,.40,1,.44],[-.40,-2.08,.40,1,.44]]){
    const into=new V3(0,-s14,c14), back=l=>seam(seats,l,(dx,h)=>[new V3(-(x+dx),.90+h*c14+.2*s14,-(zb-h*s14+.2*c14)),into],{reach:.012});
    const flat=l=>seam(seats,l,(dx,z)=>[new V3(-(x+dx),1.0,-(zb+z)),new V3(0,-1,0)],{reach:.012});
    back(both([[-.33*w,.04],[-.335*w,.30],[-.325*w,.48],[-.305*w,.555],[-.25*w,.585],[-.12*w,.575]]));
    for(let k=0;k<4;k++){ const b=.085+k*.103-.0525; back(both([[-.235*w,b+.042],[-.225*w,b+.026],[-.19*w,b+.019]])); }
    if(head) back(both([[-.072,.672],[-.077,.718],[-.068,.748],[-.03,.759]]));
    for(const m of [-1,1]) flat([[m*.375*w,.05],[m*.38*w,cap*.6],[m*.37*w,cap-.11]]);
    flat([[-.255*w,.07],[-.255*w,cap-.10]]); flat([[.255*w,.07],[.255*w,cap-.10]]);
    for(let k=0;k<3;k++) flat([[-.235*w,.162+k*.12],[.235*w,.162+k*.12]]); }
  const trim=K.index(K.parts(/^Nv(Wood|Cognac|Leather|Soft)$/));
  for(const side of [-1,1]) for(const [a,b] of [[-.70,.08],[.28,1.14]]) for(const y of [1.212,1.022])
    seam(trim,[[a,y],[b,y]],(z,h)=>[new V3(side*.55,h,z),new V3(side,0,0)],{ok:p=>Math.abs(p.x)>.74,lift:.0008,fine:true,reach:.018});
  seam(trim,Array.from({length:13},(_,i)=>[-.80+i*.1333,0]),(u,v)=>[new V3(u,1.45,-(.815-.05*(u/.86)**2)+v),new V3(0,-1,0)]);   /* across the dash top */
  const pads=K.index(K.parts(/^NvLeather$/)); for(const u of [-.035,.035]) seam(pads,[[u,.03],[u,.35]],(dx,z)=>[new V3(dx,1.1,z),new V3(0,-1,0)],{reach:.009});
  if(parts.prnd) parts.prnd.bright=true;   /* the piano keys' letters were too faint to read */
  { const D=dashKit(G,parts); for(const x of [-.064,.064]) D.ring(D.at(x,.916,-.105,90),.046,0x3f8fe0); }   /* light round the cup holders */
  const spin=G.getObjectByName('Spin'), wm=[]; if(spin) spin.traverse(o=>{ if(o.isMesh) wm.push(o); });
  if(wm.length) K.rim(W,K.index(wm),.180,.176,[[22,158],[215,244],[296,325]]);
  /* under the doors and beside the footwells the file has nothing: carpet, so the road and the paint do not show through */
  for(const side of [-1,1]) mesh(new THREE.BoxGeometry(.03,.34,2.0),M({color:0x101010,roughness:.97}),G,false,false).position.set(side*.885,.40,.23);
  for(const side of [-1,1]) mesh(new THREE.BoxGeometry(.02,.66,.56),M({color:0x101010,roughness:.97}),G,false,false).position.set(side*.872,.60,-1.02);
  dirty=true; }
/* the Raptor keeps the file's own stitching and button symbols; its knobs and cup holders get light */
/* the file stitches the Raptor in bright red; the real Raptor R's thread is Code Orange. Same stitches, that colour, dimmed so it sits in
   the leather (the solid bands in the same picture, on the shifter and wheel, take it too: one accent colour) */
function rapThread(t){ const i=t.image; if(!i||!i.width) return t; const c=cnv(i.width,i.height), x=c.getContext('2d'); x.drawImage(i,0,0);
  const d=x.getImageData(0,0,i.width,i.height), a=d.data; for(let k=0;k<a.length;k+=4){ const r=a[k], g=a[k+1]; if(r>50&&r>g*1.7){ const v=r/179; a[k]=Math.round(158*v); a[k+1]=Math.round(77*v); a[k+2]=Math.round(27*v); } }
  x.putImageData(d,0,0); const n=t.clone(); n.image=c; n.needsUpdate=true; return n; }
function rapKeys(G,parts){ const K=stitchKit(G,'#7a1a1f'), D=dashKit(G,parts), all=K.index(K.parts(/./));
  const front=(x,y)=>{ const h=K.hit(all,new V3(x,y,-.82),new V3(0,0,-1),null,.0001); return h?h.z:-.95; };
  const top=(x,z)=>{ const h=K.hit(all,new V3(x,1.36,z),new V3(0,-1,0),null,.0001); return h?h.y:1.1; };
  const knob=(x,y,r,col)=>D.ring(D.at(x,y,Math.max(front(x-r,y),front(x+r,y),front(x,y+r),front(x,y-r))+.004,12),r,col);
  knob(-.052,1.278,.019); knob(.050,1.278,.019); knob(.097,1.232,.024); knob(-.095,1.236,.022); knob(-.184,1.212,.022,0xffa53a);
  for(const [x,z] of [[.075,-.868],[.075,-.755],[-.078,-.208],[.072,-.208]]) D.ring(D.at(x,Math.max(top(x-.043,z),top(x+.043,z),top(x,z-.043),top(x,z+.043))+.003,z,90),.043,0x3f8fe0);
  const k=mesh(new THREE.BoxGeometry(.045,.045,.03),new THREE.MeshBasicMaterial({visible:false}),G,false,false); k.position.set(-.052,1.278,front(-.052,1.278)+.01); CK.powerKeys.push(k);   /* that knob: screen on and off */
  dirty=true; }
/* the Aviator: tan thread on its seams (traced from head-on renders of the file), and lit keys on its bare black console */
const AVS={back:[[.151,.750],[.152,1.000],[.152,1.160],[.142,1.188],[.120,1.203],[.093,1.207],[-.092,1.207],[-.119,1.203],[-.140,1.188],[-.152,1.160],[-.152,1.000],[-.152,.750]],
  cross:[[[.140,1.010],[-.140,1.010]],[[.140,.846],[-.140,.846]]], shoulders:[[[.211,1.300],[.138,1.192]],[[-.212,1.302],[-.139,1.192]]],
  cush:[[[-.201,-.610],[-.182,-.422],[-.164,-.269],[-.153,-.170]],[[.202,-.610],[.184,-.422],[.167,-.269],[.155,-.170]],[[-.180,-.422],[.182,-.422]],[[-.162,-.269],[.165,-.269]]],
  back2:[[.130,.720],[.130,1.000],[.130,1.160],[.118,1.190],[.095,1.206],[-.095,1.206],[-.118,1.190],[-.130,1.160],[-.130,1.000],[-.130,.720]],
  cross2:[[[.115,1.064],[-.115,1.064]]], shoulders2:[[[.185,1.222],[.113,1.178]],[[-.182,1.222],[-.113,1.178]]],
  cush2:[[[-.145,.470],[-.145,.815]],[[.145,.470],[.145,.815]],[[-.138,.572],[.138,.572]],[[-.138,.757],[.138,.757]]],
  door:[[[.015,1.165],[.150,1.165],[.260,1.160],[.310,1.150],[.370,1.120],[.430,1.088],[.490,1.062],[.550,1.050],[.640,1.048]],
        [[.210,.982],[.260,.962],[.305,.922],[.345,.882],[.395,.837],[.445,.792],[.495,.752],[.545,.730],[.595,.722],[.645,.722]],
        [[-1.150,1.170],[-.900,1.170],[-.800,1.160],[-.750,1.145],[-.700,1.112],[-.650,1.080],[-.600,1.062],[-.550,1.050],[-.360,1.048]],
        [[-1.050,.982],[-.875,.980],[-.835,.965],[-.790,.920],[-.740,.873],[-.690,.827],[-.640,.783],[-.590,.750],[-.530,.728],[-.430,.722]]]};   /* doors: [-z, y] */
function aviTrim(G,W,parts){ const K=stitchKit(G,'#80603f',{r:.0006,rf:.0004,lift:.0012}), mine=re=>K.index(K.parts(re)), {hit,stitch,every,seam}=K;
  const seats=mine(/^leather/), doors=mine(/^(leather|interior|plastic|wood|chrome|metal)/), wheel=mine(/^(leather|interior|plastic)/);
  const back=(l,cx,z)=>seam(seats,l,(dx,y)=>[new V3(cx+dx,y,z),new V3(0,0,1)]), flat=(l,cx,y)=>seam(seats,l,(dx,z)=>[new V3(cx+dx,y,z),new V3(0,-1,0)]);
  for(const cx of [-.423,.423]){ back(AVS.back,cx,-.55); for(const l of [...AVS.cross,...AVS.shoulders]) back(l,cx,-.55); for(const l of AVS.cush) flat(l,cx,.95); }
  for(const cx of [-.442,.442]){ back(AVS.back2,cx,.62); for(const l of [...AVS.cross2,...AVS.shoulders2]) back(l,cx,.62); for(const l of AVS.cush2) flat(l,cx,.8); }
  for(const cx of [-.308,.308]) for(const l of [[[.150,.775],[.150,1.120],[.138,1.150],[.115,1.166],[-.115,1.166],[-.138,1.150],[-.150,1.120],[-.150,.775]],[[.138,1.001],[-.138,1.001]],[[.245,1.217],[.152,1.148]],[[-.245,1.217],[-.152,1.148]]]) back(l,cx,1.3);   /* third row */
  for(const side of [-1,1]) for(const l of AVS.door) seam(doors,l,(u,y)=>[new V3(side*.45,y,-u),new V3(side,0,0)],{ok:p=>Math.abs(p.x)>.72,lift:.0008,fine:true,reach:.018});
  K.rim(W,wheel,.152,.146,[[22,158],[210,330]]);
  /* the console */
  const lit=parts.lit=[], glow=o=>{ const m=new THREE.MeshBasicMaterial(Object.assign({toneMapped:false},o)); lit.push({m,c:m.color.clone()}); return m; };
  const all=K.index(K.parts(/./)), front=(x,y)=>{ const h=hit(all,new V3(x,y,-.48),new V3(0,0,-1),null,.0001); return h?h.z:-.72; };
  const face=(x,y,z,t)=>{ const o=new THREE.Group(); o.position.set(x,y,z); o.rotation.x=-(t==null?40:t)*DEG; G.add(o); return o; };   /* the stack leans back */
  { const T=canvasTex(512,64), o=face(0,1.033,front(0,1.033)+.01), pl=mesh(new THREE.PlaneGeometry(.15,.019),new THREE.MeshBasicMaterial({map:T.t,transparent:true,toneMapped:false}),o,false,false); parts.prnd={T,lux:true,bright:true,cur:null,m:pl.material}; }
  const label=(x,y,w,h,z,text,px)=>{ const T=canvasTex(128,Math.round(128*h/w)), c=T.x; c.textAlign='center'; c.textBaseline='middle'; c.font='600 '+px+'px system-ui,Arial'; c.fillStyle='#dfe8f6'; c.fillText(text,64,T.c.height/2);
    mesh(new THREE.PlaneGeometry(w,h),glow({map:T.t,transparent:true}),face(x,y,z),false,false); };
  const kz=front(0,.995)+.012; mesh(new THREE.TorusGeometry(.026,.0018,8,48),glow({color:0x5fb0ff}),face(0,.995,kz),false,false); label(0,.968,.04,.012,kz,'VOL',38);
  for(const [x,t] of [[-.062,'\u25c2\u25c2'],[.062,'\u25b8\u25b8']]) label(x,.995,.032,.018,front(x,.995)+.005,t,52);
  for(const k of [mesh(new THREE.BoxGeometry(.05,.05,.03),new THREE.MeshBasicMaterial({visible:false}),face(0,.995,kz),false,false)]) CK.powerKeys.push(k);
  { const hz=front(0,1.135)+.005; hazKey(G,0,1.135,hz,.03,.024);
    const T=canvasTex(64,64), x=T.x; x.strokeStyle='#e0303a'; x.lineWidth=6; x.beginPath(); x.moveTo(32,10); x.lineTo(56,52); x.lineTo(8,52); x.closePath(); x.stroke();
    mesh(new THREE.PlaneGeometry(.026,.022),glow({map:T.t,transparent:true}),face(0,1.135,hz+.001),false,false); }
  const top=(x,z)=>{ const h=hit(all,new V3(x,.97,z),new V3(0,-1,0),null,.0001); return h?h.y:.7; };
  { const W2=.19, H2=W2*528/1024, z=-.475, y=Math.max(top(0,z),top(0,z-H2/2),top(0,z+H2/2),top(-W2/2,z),top(W2/2,z))+.006;   /* the climate face lies on the open tray ahead of the armrest */
    parts.clim=screenMesh(G,[0,y,z],W2,H2,80,1024,null); drawClimate(parts.clim); CK.climKeys.push(parts.clim.grp.children[0]); parts.dimClim=true; }
  dirty=true; }
/* the Aviator's own door mirrors came out of the thinning jagged, with the shell poking through the glass (owner 2026-12-19:
   "very blocky and not realistic at all"): the shell is cut away round each and a smooth one is built where its glass was */
function smoothMirrors(G,g,P){ G.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(G.matrixWorld).invert(), v=new V3(), at=[], gone=[];
  g.traverse(o=>{ if(!o.isMesh||!/^Mirror[LR]/.test(o.name)) return; const b=new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    at.push({c:b.getCenter(new V3()),w:b.max.x-b.min.x,h:b.max.y-b.min.y}); gone.push(o); });
  for(const o of gone){ const i=MIR.mats.indexOf(o.material); if(i>=0) MIR.mats.splice(i,1); o.parent.remove(o); }
  g.traverse(o=>{ if(!o.isMesh||!o.geometry.index||!/^(Paint|plasticblack|plasticGlossy|chrome|leatherA|plastic_int)$/.test(o.userData.fin||'')) return; const q=o.geometry.attributes.position, ix=o.geometry.index.array, m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld), keep=[];
    const p=[new V3(),new V3(),new V3()];
    for(let i=0;i<ix.length;i+=3){ for(let k=0;k<3;k++) p[k].fromBufferAttribute(q,ix[i+k]).applyMatrix4(m); v.copy(p[0]).add(p[1]).add(p[2]).divideScalar(3);
      if(!at.some(a=>Math.abs(v.x)>Math.abs(a.c.x)-a.w/2-.012&&Math.sign(v.x)===Math.sign(a.c.x)&&Math.abs(v.y-a.c.y)<a.h/2+.045&&Math.abs(v.z-a.c.z)<.16)) keep.push(ix[i],ix[i+1],ix[i+2]); }
    if(keep.length<ix.length) o.geometry.setIndex(keep); });
  const paint=M({color:CARSPEC.paint,metalness:.08,roughness:.35,clearcoat:1,clearcoatRoughness:.05,out:true,env:.55}), blk=M({color:0x0b0b0c,roughness:.45,out:true,env:.35});
  for(const a of at){ const s=Math.sign(a.c.x), o=-s, W=a.w*1.12, H=a.h*.86, h=new THREE.Group(); h.position.copy(a.c); G.add(h); G.updateMatrixWorld(true);
    const shp=(grow)=>mirShape(W+grow*2,H+grow*2,o), flat=grow=>new THREE.ShapeGeometry(shp(grow),48);
    const glass=flat(0); uvFit(glass); const gl=mesh(MIR.uv(glass,s<0?.64:0,s<0?1:.36),new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false}),h,false,false); gl.position.z=.004; MIR.mats.push(gl.material);
    mesh(flat(.007),blk,h,false,false).position.z=.002;
    const shell=(grow,depth,bev,z,mat,taper)=>{ const e=new THREE.ExtrudeGeometry(shp(grow),{depth,bevelEnabled:true,bevelThickness:bev,bevelSize:bev*.45,bevelSegments:8,curveSegments:40}); e.translate(0,0,z);
      const q=e.attributes.position, z0=z-bev, len=depth+bev*2; for(let k=0;k<q.count;k++){ const t=Math.max(0,Math.min(1,(z0+len-q.getZ(k))/len)); q.setX(k,q.getX(k)*(1-.3*t*t)+o*.012*t*t); q.setY(k,q.getY(k)*(1-.34*t*t)+.01*t*t); }
      e.computeVertexNormals(); mesh(e,mat,h); };
    shell(.01,.016,.012,-.028,blk,0); shell(.008,.022,.03,-.074,paint,1);
    h.lookAt(G.localToWorld(new V3(...P.eye).add(new V3(s>0?-.25:.2,0,.9)))); h.updateMatrixWorld(true);
    /* the stalk, from the foot of the shell down to the door at the window's front corner */
    const foot=G.worldToLocal(h.localToWorld(new V3(-o*(W*.36),-H*.3,-.04))), mid=new V3(s*(Math.abs(a.c.x)-a.w/2-.02),a.c.y-H/2-.005,a.c.z-.005), door=new V3(s*(Math.abs(a.c.x)-a.w/2-.075),a.c.y-H/2-.025,a.c.z);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([foot,mid,door]),24,.017,16),blk,G); } }
/* push-button start, hazard and the garage opener on a file's cabin (the XLT and ST), laid on its own dash and mirror */
function xltKeys(G,g,P){ CK.cab.scene.updateMatrixWorld(true); const ray=new THREE.Raycaster();
  const face=(x,y)=>{ const o=G.localToWorld(new V3(x,y,-.40)), d=G.localToWorld(new V3(x,y,-1.40)).sub(o).normalize(); ray.set(o,d); const h=ray.intersectObject(g,true)[0]; const b=new THREE.Group(); G.add(b);
    b.position.set(x,y,(h?G.worldToLocal(h.point.clone()).z:-.90)+.014); return b; };
  { const b=face(-.215,1.07), T=canvasTex(128,128), x=T.x; x.fillStyle='#101114'; x.fillRect(0,0,128,128); x.fillStyle='#dfe2e6'; x.textAlign='center'; x.textBaseline='middle'; x.font='700 22px system-ui,Arial'; x.fillText('ENGINE',64,42); x.fillText('START',64,68); x.font='600 17px system-ui,Arial'; x.fillText('STOP',64,92);
    mesh(new THREE.TorusGeometry(.0175,.003,10,40),M({color:0xc9ced4,metalness:.9,roughness:.2,env:1.6}),b); mesh(new THREE.CircleGeometry(.0165,40),M({map:T.t,roughness:.35}),b,false,false).position.z=.001;
    const k=mesh(new THREE.BoxGeometry(.05,.05,.02),new THREE.MeshBasicMaterial({visible:false}),b,false,false); CK.startKeys.push(k); }
  { const v=new THREE.Group(); v.position.set(P.rv[0],P.rv[1],P.rv[2]+.018); G.add(v); G.updateMatrixWorld(true); v.lookAt(G.localToWorld(new V3(...P.eye))); mirrorHL(v,.24,.08); }
  dirty=true; }
/* the lit console on the XLT / ST cabin: the file's console is one bare black slab, so the climate face (taps work; VOL =
   screen power, TUNE = music), hazard, gear dial with lit P R N D S, a row of keys and two ringed cup holders lie on it */
function xltConsole(G,parts){ const lit=parts.lit=[], glow=(o)=>{ const m=new THREE.MeshBasicMaterial(Object.assign({toneMapped:false},o)); lit.push({m,c:m.color.clone()}); return m; };
  const knob=(par,r,h)=>{ const k=new THREE.Group(); par.add(k); const b=mesh(new THREE.CylinderGeometry(r,r*1.06,h,36),M({color:0x141518,roughness:.35,metalness:.4}),k,false,false); b.rotation.x=Math.PI/2; b.position.z=h/2;
    mesh(new THREE.TorusGeometry(r*1.02,r*.09,10,40),M({color:0xc9ced4,metalness:.9,roughness:.2,env:1.4}),k,false,false).position.z=h*.8;
    mesh(new THREE.BoxGeometry(r*.12,r*.55,.001),glow({color:0xe8f2ff}),k,false,false).position.set(0,r*.5,h+.001); return k; };
  const W=.27,H=.139; parts.clim=screenMesh(G,[0,.919,-.814],W,H,37,1024,null); drawClimate(parts.clim); CK.climKeys.push(parts.clim.grp.children[0]); parts.dimClim=true;
  for(const u of [74,950]) knob(parts.clim.grp,.0135,.016).position.set((u/1024-.5)*W,(.5-126/528)*H,0);
  { const g=parts.clim.grp, y=(.5-245/528)*H; hazKey(g,0,y,.003,.03,.024);
    const T=canvasTex(64,64), x=T.x; x.strokeStyle='#e0303a'; x.lineWidth=6; x.beginPath(); x.moveTo(32,10); x.lineTo(56,52); x.lineTo(8,52); x.closePath(); x.stroke();
    mesh(new THREE.PlaneGeometry(.028,.024),glow({map:T.t,transparent:true}),g,false,false).position.set(0,y,.0025); }
  const lay=(x,z)=>{ const o=new THREE.Group(); o.position.set(x,.726-(z+.75)*.149+.002,z); o.rotation.x=-Math.PI/2+.148; G.add(o); return o; };   /* flat on the lower console: local z is up out of it */
  { const T=canvasTex(512,64), o=lay(0,-.69), pl=mesh(new THREE.PlaneGeometry(.17,.024),new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}),o,false,false); parts.prnd={T,lux:true,cur:null,m:pl.material}; }
  { const o=lay(0,-.625); knob(o,.031,.022); mesh(new THREE.TorusGeometry(.04,.0022,8,48),glow({color:0x5fb0ff}),o,false,false).position.z=.002; }
  { const o=lay(0,-.555), T=canvasTex(512,96), x=T.x; x.textAlign='center'; x.textBaseline='middle';
    ['(P)','AUTO HOLD','P\u25cbA','MODE'].forEach((t,i)=>{ x.fillStyle='#17181b'; rr(x,i*128+6,6,116,84,14); x.fill(); x.strokeStyle='#62656c'; x.lineWidth=3; rr(x,i*128+6,6,116,84,14); x.stroke(); x.fillStyle='#dfe4ec'; x.font=(t.length>5?'600 20px':'600 30px')+' system-ui,Arial'; x.fillText(t,i*128+64,50); });
    mesh(new THREE.PlaneGeometry(.2,.0375),glow({map:T.t,transparent:true}),o,false,false); }
  for(const z of [-.465,-.365]){ const o=lay(0,z); mesh(new THREE.CircleGeometry(.04,40),M({color:0x050506,roughness:.9}),o,false,false);
    mesh(new THREE.TorusGeometry(.041,.0042,10,48),M({color:0x3a3d42,metalness:.8,roughness:.3,env:1}),o,false,false); mesh(new THREE.TorusGeometry(.0355,.0016,8,48),glow({color:0x3f8fe0}),o,false,false).position.z=.0015; }
  dirty=true; }
/* the garbage truck's cab: the file's plain colours turned into moulded trim, vinyl and painted metal */
function gtMat(n){ const grain=k=>({normalMap:rep(textures().leather,1,1),normalScale:new THREE.Vector2(k,k)});
  const L={CabWhite:{color:0x6b6f74,roughness:.62,...grain(.18)},White:{color:0x3a3d41,roughness:.55,...grain(.22)},Black:{color:0x1a1b1d,roughness:.6,...grain(.2)},
    Chrome:{color:0xc4c9cf,roughness:.3,metalness:.85,env:1},Red:{color:0x8a1010,roughness:.45},Amber:{color:0xd9761a,roughness:.3},Exhaust:{color:0x6a5c48,roughness:.5,metalness:.5},Grey:{color:0x3a3a3c,roughness:.6}}[n];
  if(n==='Paint') return M({color:CARSPEC.paint,roughness:.45,metalness:.1});
  return L?M(L):null; }
/* what the download's cab lacks: START, hazard and screen-power keys on the engine cover, the screen's stalk, map and dome
   lights and the garage opener on the header, and a stitched rim on its wheel */
function gtTrim(G,W,P,parts){ CK.cab.scene.updateMatrixWorld(true);
  const S0=P.screen, dark=M({color:0x0c0d0f,roughness:.5,metalness:.2});
  mesh(rbox(.05,.14,.03,.008,.01),dark,G,false,false).position.set(S0.c[0],S0.c[1]-S0.h/2-.05,S0.c[2]-.03);
  const panel=new THREE.Group(); panel.position.set(S0.c[0],S0.c[1]-S0.h/2-.052,S0.c[2]+.012); panel.rotation.x=-12*DEG; G.add(panel);
  mesh(rbox(.27,.07,.022,.008,.012),dark,panel,false,false);
  const key=(x,label,sub,col,r)=>{ const T=canvasTex(128,128), c=T.x; c.fillStyle='#101114'; c.fillRect(0,0,128,128); c.fillStyle=col; c.textAlign='center'; c.textBaseline='middle';
    c.font='700 '+(label.length>3?28:46)+'px system-ui,Arial'; c.fillText(label,64,sub?48:66); if(sub){ c.font='600 22px system-ui,Arial'; c.fillText(sub,64,86); }
    mesh(new THREE.TorusGeometry(r*1.05,.0026,10,40),M({color:0xc9ced4,metalness:.9,roughness:.25,env:1.4}),panel,false,false).position.set(x,0,.012);
    mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({map:T.t,toneMapped:false}),panel,false,false).position.set(x,0,.0125);
    const k=mesh(new THREE.BoxGeometry(r*2.3,r*2.3,.02),new THREE.MeshBasicMaterial({visible:false}),panel,false,false); k.position.set(x,0,.012); return k; };
  CK.startKeys.push(key(-.088,'ENGINE','START','#e6e9ee',.027));
  hazKey(panel,0,0,.013,.05,.042);
  { const T=canvasTex(128,96), c=T.x; c.strokeStyle='#e0303a'; c.lineWidth=10; c.beginPath(); c.moveTo(64,12); c.lineTo(114,82); c.lineTo(14,82); c.closePath(); c.stroke();
    mesh(new THREE.PlaneGeometry(.046,.036),new THREE.MeshBasicMaterial({map:T.t,transparent:true,toneMapped:false}),panel,false,false).position.set(0,0,.0122); }
  CK.powerKeys.push(key(.088,'\u23fb',null,'#9fc3ff',.022));
  /* header strip: two map lights, the dome light (lampStep fades them) and the garage opener */
  /* the file leaves a slot of sky between the windshield frame and its roof: a lining closes it */
  mesh(grid(12,3,(u,v)=>[lerp(-1.05,1.05,u),lerp(2.285,2.335,v),lerp(-.87,-.62,v)]),M({color:0x55585c,roughness:.9,side:THREE.DoubleSide,normalMap:rep(textures().fabric,6,2),normalScale:new THREE.Vector2(.3,.3)}),G,false,false);
  const h=new THREE.Group(); h.position.set(-.42,2.272,-.75); h.rotation.x=.3; G.add(h);   /* its face (-y) turned down and back toward the driver */
  mesh(rbox(.34,.028,.09,.01,.012),M({color:0x2a2c30,roughness:.7}),h,false,false).position.y=.014;
  const hit=mesh(new THREE.BoxGeometry(.34,.014,.09),new THREE.MeshBasicMaterial({visible:false}),h,false,false); CK.roofKeys=[hit]; CK.roofSpots=[];
  const L={spots:{},glows:{mapL:[],mapR:[]},dome:null,cur:{mapL:0,mapR:0,dome:0}};
  for(const [k,x] of [['mapL',-.12],['dome',0],['mapR',.12]]){
    const lens=mesh(new THREE.CircleGeometry(.022,32),M({color:0xd8dade,roughness:.25,metalness:.3,env:1}),h,false,false); lens.rotation.x=Math.PI/2; lens.position.set(x,-.0008,0);
    const flash=mesh(new THREE.CircleGeometry(.026,32),new THREE.MeshBasicMaterial({color:0xffe2a8,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}),h,false,false); flash.rotation.x=Math.PI/2; flash.position.set(x,-.0014,0);
    CK.roofSpots.push({k,x,z:0,flash});
    if(k==='dome'){ const d=new THREE.PointLight(0xffe6c4,0,3.2,2); d.position.set(0,-.06,.02); h.add(d); L.dome=d; continue; }
    const g=new THREE.MeshBasicMaterial({color:0xfff1d6,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}); g.userData.op=1;
    const gl=mesh(new THREE.CircleGeometry(.02,32),g,h,false,false); gl.rotation.x=Math.PI/2; gl.position.set(x,-.002,0); gl.renderOrder=9; L.glows[k].push(g);
    const sp=new THREE.SpotLight(0xffe6c2,0,2.4,.6,.7,2); sp.position.set(x,-.006,0); h.add(sp); sp.target.position.set(k==='mapL'?P.eye[0]:-P.eye[0],1.3,-.1); G.add(sp.target); L.spots[k]=sp; }
  CK.cabLamps=L;
  { const v=new THREE.Group(); v.position.set(-.12,2.27,-.80); G.add(v); G.updateMatrixWorld(true); v.lookAt(G.localToWorld(new V3(...P.eye))); mirrorHL(v,.2,.02); }
  /* the rim: a tan thread round the face the driver sees (the wheel's own frame: its axis is z) */
  const thread=M({color:0xa9855a,roughness:.7}), n=96, st=new THREE.BoxGeometry(.0065,.0012,.0009);
  for(let i=0;i<n;i++){ const a=i/n*Math.PI*2; const s=mesh(st,thread,parts.wheel,false,false); s.position.set(Math.cos(a)*(W.r-W.rim*.7),Math.sin(a)*(W.r-W.rim*.7),W.rim*.82); s.rotation.z=a+Math.PI/2+(i%2?.35:-.35); }
  dirty=true; }
function n23Mat(n){ const lea=()=>({normalMap:rep(textures().leather,1,1),normalScale:new THREE.Vector2(.35,.35)});
  const L={NvLeather:{color:0x1b1918,roughness:.5,...lea()},NvCognac:{color:0x55290f,roughness:.55,...lea()},NvSoft:{color:0x141415,roughness:.75,...lea()},
    InteriorSteering:{color:0x151413,roughness:.45,...lea()},NvWood:{color:0xffffff,map:n23Wood(),roughness:.22,env:.6},NvPiano:{color:0x08080a,roughness:.08,metalness:.3,env:.9},
    NvSatin:{color:0xaeb2b8,roughness:.32,metalness:.85,env:1},Chrome:{color:0xd4d8de,roughness:.14,metalness:1,env:1},NvCarpet:{color:0x101010,roughness:.97},
    NvHeadliner:{color:0x34302c,roughness:.95},NvStitch:{color:0x8a7558,roughness:.7},Seam:{color:0x050505,roughness:.9},Lens:{color:0x9aa0a8,roughness:.2,metalness:.4},
    Matte:{color:0x060606,roughness:.9},BlackPlastic:{color:0x0c0c0d,roughness:.5}}[n];
  return L?M(L):null; }
function cabinX(G,P,parts){
  const ws=P.ws, W=P.wheel, wsP=(u,v)=>{ const s=u*2-1; return [s*lerp(ws.hwB,ws.hwT,v),lerp(ws.yB,ws.yT,v),lerp(ws.zB,ws.zT,v)-ws.bow*(1-s*s)*Math.sin(Math.PI*(.3+.7*v))]; };
  const n23=P.own==='navi23', own=P.own==='navi'||n23, dmc=P.own==='dmc', xlt=P.own==='xlt', esc=P.own==='esc', gt=P.own==='gt', avi=P.own==='avi'||P.own==='rap'||xlt||esc||gt;
  parts.screen=screenMesh(G,P.screen.c,P.screen.w,P.screen.h,P.screen.tilt,1024,null); parts.screen.grp.translateZ(n23?0:own?.008:.012); if(n23) parts.screen.kind='n23'; if(xlt) parts.screen.sync=true;
  sigStalk=null; gearStalk=null;
  if(n23) nav23Controls(G,P,parts);
  else if(dmc){}
  else if(avi) parts.cluster=screenMesh(G,P.cluster.c,P.cluster.w,P.cluster.h,P.cluster.tilt,1024,null);
  else if(own) naviControls(G,P,parts);
  else { const grp=new THREE.Group(); grp.position.set(...W.c); grp.rotation.x=-W.tilt*DEG; G.add(grp);
    const colM=M({color:0x0f0f10,roughness:.7,normalMap:rep(textures().grain,3,3)}); stalksEV(grp,colM); }
  const fill=new THREE.PointLight(0xfff4e6,dmc?1.5:.4,2.4,2); fill.position.set(P.eye[0]+.04,P.eye[1]-.04,P.eye[2]-.06); G.add(fill);
  // under the dash and along the floor: dark, so the road never shows through a gap in the file
  const dk=M({color:0x0c0c0d,roughness:.95});
  mesh(grid(4,4,(u,v)=>[lerp(-P.door,P.door,u),dmc?.2:.27,lerp(-1.3,own||avi?2.4:1.6,v)]),dk,G,false);
  mesh(grid(4,2,(u,v)=>[lerp(-P.door,P.door,u),lerp(.27,.75,v),-1.3]),dk,G,false);
  const put=root=>{ if(!G.parent||!CK.cab||CK.cab.G!==G) return;   // another car was picked while it loaded
    const mats={};
    const mat=src=>{ const n=src.name; if(mats[n]) return mats[n];
      if(dmc){ const m=src.clone(); if(m.color&&Math.max(m.color.r,m.color.g,m.color.b)>=.05) m.color.convertLinearToSRGB();     /* keeps its textures, as game.js loadModel does */
        for(const t of [m.map,m.emissiveMap]) if(t){ t.encoding=THREE.LinearEncoding; t.needsUpdate=true; }
        m.envMap=CK.cab.scene.environment||null; m.envMapIntensity=.4; if(m.emissiveMap) m.emissiveIntensity=/^Lamp/.test(n)?.3:1; return mats[n]=m; }
      if(n==='MirrorGlass') return mats[n]=null;
      if(xlt){ const m=xlMat(n,P.trim,P.v2); if(m) return mats[n]=m; }
      if(esc){ const m=escMat(n); if(m) return mats[n]=m; }
      if(P.own==='rap'&&src.map){ const m=src.clone(); m.color.convertLinearToSRGB(); for(const t of [m.map,m.normalMap]) if(t){ t.encoding=THREE.LinearEncoding; t.anisotropy=8; t.needsUpdate=true; }   /* the file's own button symbols, stitching and weave */
        if(n==='costuras'&&m.map) m.map=rapThread(m.map);
        if(m.normalMap) m.normalScale.set(.5,-.5); m.envMap=CK.cab.scene.environment||null; m.envMapIntensity=.4; return mats[n]=m; }
      if(P.own==='avi'){ const m=aviMat(n); if(m) return mats[n]=m; }
      if(gt){ const m=gtMat(n); if(m) return mats[n]=m; }
      if(avi){ const m=src.clone(); if(m.color&&Math.max(m.color.r,m.color.g,m.color.b)>=.05) m.color.convertLinearToSRGB();
        if(n==='Paint') m.color.set(CARSPEC.paint); else if(P.own==='rap'&&m.color&&!m.map&&Math.max(m.color.r,m.color.g,m.color.b)<.3) m.color.lerp(new THREE.Color(0x55575e),.45);   /* the Raptor's near-black cabin reads as one black shape from the seat */
        m.envMap=CK.cab.scene.environment||null; m.envMapIntensity=.4; return mats[n]=m; }
      if(n23){ const m=n23Mat(n); if(m) return mats[n]=m; }
      const c=src.color.clone(); if(Math.max(c.r,c.g,c.b)>=.05) c.convertLinearToSRGB();
      if(n==='Paint') return mats[n]=M({color:CARSPEC.paint,metalness:.08,roughness:.42,clearcoat:1,clearcoatRoughness:.05,out:true,env:.55});
      if(n==='InteriorSeat') return mats[n]=M({color:SEATS[CK.seats],emissive:SEATS[CK.seats],emissiveIntensity:CK.seats==='white'?.12:0,roughness:.6,normalMap:rep(textures().leather,3,3),normalScale:new THREE.Vector2(.2,.2)});
      if(own){ const L={InteriorSteering:[0x1c1a19,.45,0],InteriorDash:[0x2e2825,.7,0],InteriorMain:[0x3b342e,.65,0],InteriorWood:[0x4a2c17,.28,.1],InteriorMetal:[0xb9bdc2,.3,.8],InteriorScreen:[0x050506,.12,.2],BlackPlastic:[0x1b1a1a,.45,.1]}[n];
        const m=M({color:L?L[0]:c,roughness:L?L[1]:Math.max(.3,src.roughness),metalness:L?L[2]:Math.min(.7,src.metalness),env:L&&L[2]>.5?1:.4});
        if(/^Interior(Main|Dash|Steering)$/.test(n)){ m.normalMap=rep(textures().leather,1,1); m.normalScale.set(.4,.4); }
        if(n==='InteriorWood'){ m.color.set(0xffffff); m.map=rep(n23Wood(),1,1); }
        return mats[n]=m; }
      const look={InteriorSteering:[0x232326,.5],InteriorDash:[0x2a2a2e,.75],InteriorTrim:[0x333338,.65],InteriorFloor:[0x151516,.95],InteriorVent:[0x3a3a40,.4]}[n];   // the file's blacks vanish into each other from the seat
      return mats[n]=M({color:look?look[0]:c,roughness:look?look[1]:Math.max(.35,src.roughness),metalness:look?0:Math.min(.5,src.metalness),env:.4}); };
    const g=root.clone(true); g.rotation.y=Math.PI; G.add(g);
    if(dmc) window.dmcCab=g;                                           // js/enh/delorean.js swings its doors
    // the Navigator's file is the whole car: the road wheels, window glass and lamp covers are left out of the view from the seat
    if(own||dmc||avi) for(const o of [...g.children.length===1?g.children[0].children:g.children]) if(/^Wheel_/.test(o.name)) o.parent.remove(o);
    if(own||dmc||avi){ const gone=[]; g.traverse(o=>{ if(o.isMesh&&(/^(Glass|Privacy|LampCover|LensRed|Under|Tyre)$/.test(o.material.name||'')||(avi&&o.material.name==='black'))) gone.push(o); });   /* the Aviator's 'black' is the blacked-out band round its windows */ for(const o of gone) o.parent.remove(o); }
    g.traverse(o=>{ if(!o.isMesh) return; o.geometry=o.geometry.clone(); const left=/^MirrorL/.test(o.name), mid=/^MirrorC/.test(o.name), side=left||mid||/^MirrorR/.test(o.name);
      if(side){ const q=o.geometry.attributes.position, uv=new Float32Array(q.count*2); o.geometry.computeBoundingBox(); const b=o.geometry.boundingBox;
        for(let i=0;i<q.count;i++){ uv[i*2]=(b.max.x-q.getX(i))/(b.max.x-b.min.x); uv[i*2+1]=(q.getY(i)-b.min.y)/(b.max.y-b.min.y); }
        o.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
        o.material=new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false,side:THREE.DoubleSide}); MIR.uv(o.geometry,mid?.34:left?.64:0,mid?.66:left?1:.36); MIR.mats.push(o.material); }
      else { if(P.own==='navi'&&/^Interior(Main|Dash|Steering|Wood)$/.test(o.material.name||'')) boxUV(o.geometry,o.material.name==='InteriorWood'?1.6:5,o); if(P.own==='avi'&&/^(leather|interior|wood)/.test(o.material.name||'')) boxUV(o.geometry,o.material.name==='wood'?1.6:5,o); if(xlt&&/^Xl/.test(o.material.name||'')) boxUV(o.geometry,/Wood/.test(o.material.name)?1.6:/Head|Carpet/.test(o.material.name)?6:5,o); if(n23&&/^Nv(Leather|Cognac|Soft|Wood)|^InteriorSteering/.test(o.material.name||'')) boxUV(o.geometry,/Wood/.test(o.material.name)?1.6:5,o); if(esc&&/^Es/.test(o.material.name||'')) boxUV(o.geometry,/Wood/.test(o.material.name)?(esc?1.8:1.6):/Head|Carpet/.test(o.material.name)?6:5,o); if(esc&&o.material.name==='EsWood') grainAft(o.geometry); o.userData.fin=o.material.name; if(gt&&/^(CabWhite|White|Black)$/.test(o.material.name)) boxUV(o.geometry,5,o); if(esc&&o.material.name==='EsWheel'||P.own==='navi'&&o.material.name==='InteriorSteering'||P.v2&&o.material.name==='XlWheel') softShade(o.geometry); o.material=mat(o.material); }
      o.castShadow=true; o.receiveShadow=!xlt&&!esc; });   /* this thinned, layered cabin shadows itself in ragged patches */
    /* these cabins' grain was set while it could not be seen (boxUV); at full strength it pebbles like orange peel */
    if((xlt&&!P.v2)||n23||P.own==='navi'||P.own==='avi'){ const calm=new Set(); g.traverse(o=>{ const m=o.isMesh&&o.userData.fin&&o.material; if(m&&m.normalScale&&m.normalMap&&!calm.has(m)){ calm.add(m); m.normalScale.multiplyScalar(.35); } }); }
    // your own headrest wraps round your eye (you sit in it): your head moving back filled the screen with it, so it is left out
    if(!dmc&&!(P.trim==='st'&&window.STDASH&&window.FORDPARTS)){ /* the ST has seats of its own, without that headrest; this also bit a piece out of the post beside you */ const e=P.eye, v=new V3(); g.updateMatrixWorld(true);
      g.traverse(o=>{ if(!o.isMesh||/^(Mirror|Spin)/.test(o.name)||!o.geometry.index) return; const q=o.geometry.attributes.position, ix=o.geometry.index.array, near=new Uint8Array(q.count), keep=[];
        for(let i=0;i<q.count;i++){ v.fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld); G.worldToLocal(v); near[i]=Math.abs(v.x-e[0])<.24&&v.y>e[1]-.22&&v.y<e[1]+.22&&v.z>e[2]-.12&&v.z<e[2]+.45?1:0; }
        for(let i=0;i<ix.length;i+=3) if(!(near[ix[i]]||near[ix[i+1]]||near[ix[i+2]])) keep.push(ix[i],ix[i+1],ix[i+2]);
        if(keep.length<ix.length) o.geometry.setIndex(keep); }); }
    const spin=g.getObjectByName('Spin'); if(spin&&spin.parent.name==='SteeringWheel') parts.wheel=spin;   /* the Navigator files already tilt their wheel */
    else if(spin){                /* turns about its column, tilted like the file's wheel (not about the car's length, which also ran it backwards) */
      const h=new THREE.Group(), rotor=new THREE.Group(); G.add(h); h.add(rotor); G.updateMatrixWorld(true); h.position.copy(G.worldToLocal(spin.getWorldPosition(new V3()))); h.rotation.x=-W.tilt*DEG;
      h.updateMatrixWorld(true); rotor.attach(spin); parts.wheel=rotor; }
    const lever=own&&g.getObjectByName('StalkL');                  // the left stalk swings about its root on the column
    if(lever){ const piv=new THREE.Group(); if(n23) piv.position.set(-.57,1.232,-.575); else piv.position.set(-.548,1.287,-.668); G.add(piv); G.updateMatrixWorld(true); piv.attach(lever); sigStalk={piv,k:0}; }
    const own2=xlt&&P.trim==='st'&&!!window.STDASH&&!!window.FORDPARTS;
    if(own2){ const seats=stSeats(g), mat=CK.stMat, d=STDASH.shape(mat); G.add(d); STDASH.live(G,{M,mesh,canvasTex,CK,parts,hazKey,CLIM,climKey});
      /* its own wheel on the file's column, with the stalks from the owner's earlier photos */
      if(parts.wheel){ parts.wheel.traverse(o=>{ if(o.isMesh) o.visible=false; }); const w=STDASH.wheel(mat); parts.wheel.add(w); const T=canvasTex(256,160), y=T.x; y.font='italic 900 120px Arial'; y.textAlign='center'; y.textBaseline='middle'; y.fillStyle='#b9bec5'; y.fillText('ST',128,86); mesh(new THREE.PlaneGeometry(.050,.031),new THREE.MeshBasicMaterial({map:T.t,transparent:true,opacity:.8,depthWrite:false}),w,false,false).position.set(0,.004,.0215); }
      { const grp=new THREE.Group(); grp.position.set(...W.c); grp.rotation.x=-W.tilt*DEG; G.add(grp); const colM=M({color:0x0f0f10,roughness:.7}); const sh=mesh(rbox(.12,.09,.22,.02,.035),colM,grp,false,false); sh.position.set(0,-.012,-.155); stalksEx(grp,colM); }
      const S=P.screen; mesh(rbox(S.w+.020,S.h+.026,.026,.006,.010),M({color:0x0a0a0c,roughness:.3,metalness:.2}),G,false,false).position.set(S.c[0],S.c[1]-.002,S.c[2]-.020); G.children[G.children.length-1].rotation.x=-S.tilt*DEG; mesh(rbox(.10,.09,.05,.01,.012),mat('hard'),G,false,false).position.set(S.c[0],S.c[1]-.115,S.c[2]-.045);
      { const v=new THREE.Group(); v.position.set(P.rv[0],P.rv[1],P.rv[2]+.018); G.add(v); G.updateMatrixWorld(true); v.lookAt(G.localToWorld(new V3(...P.eye))); mirrorHL(v,.24,.08); } void seats; dirty=true; }
    else if(xlt){ xltKeys(G,g,P); xltConsole(G,parts);
      mesh(rbox(.15,.17,.03,.008,.012),M({color:0x0a0a0c,roughness:.45,metalness:.2}),G,false,false).position.set(P.screen.c[0],P.screen.c[1]-P.screen.h/2-.02,P.screen.c[2]-.028); }   /* the raised screen's mount: it stands on the dash, not in the air */
    if(xlt&&!own2) stTrim(G,W,P.trim==='st',P.trim==='st'&&stSeats(g));
    if(esc){ escFit(G,g,P,parts); escTrim(G,W); }
    if(P.own==='avi'){ aviTrim(G,W,parts); smoothMirrors(G,g,P); }
    if(P.own==='navi') n9Trim(G,W,parts);
    if(n23) n23Trim(G,W,parts);
    if(P.own==='rap') rapKeys(G,parts);
    if(gt) gtTrim(G,W,P,parts);
    // the inside mirror's glass (the file has only its body)
    const rv=mesh(MIR.uv(new THREE.PlaneGeometry(n23?.214:.19,n23?.068:.055),.34,.66),new THREE.MeshBasicMaterial({map:MIR.tex(),toneMapped:false}),G,false,false);
    if(gt||g.getObjectByName('MirrorC')) rv.visible=false;   /* a truck has no inside mirror: only the body is behind */ else MIR.mats.push(rv.material);   /* a file with its own inside-mirror glass shows the picture on that */
    if(n23){ const h=new THREE.Group(); h.position.set(...P.rv); h.rotation.y=-20*DEG; G.add(h);     /* housing and glass turn to the driver as one */
      mesh(rbox(.234,.088,.034,.006,.012),M({color:0x08080a,roughness:.25,metalness:.25}),h); h.add(rv); rv.position.z=.0185; }
    else { rv.position.set(...P.rv); rv.lookAt(new V3(0,0,0)); }
    if(P.own==='avi'||P.own==='navi'||P.own==='esc'||P.own==='xlt'&&(!P.trim||P.v2)){ detailPass(CK.cab); CK.cab.aoSoft=true; CK.cab.ao=aoJob(CK.cab); }   /* corner shading and wear */
    dirty=true; };
  if(xlt||esc){ sunroof(G,P,{y:P.sunroof.y},null,null,parts); parts.sunroof.roll=P.sunroof.z1; overheadEx(G,P,ws);
    if(xlt) mesh(grid(16,2,(u,v)=>[(u*2-1)*P.roof.hw,lerp(1.665,1.74,v),lerp(-.60,-.46,v)]),M({color:0x0a0a0b,roughness:.9}),G,false); }   /* header strip: no sliver of sky between the windshield frame and the lining */
  if(CABX[P.glb]) setTimeout(()=>put(CABX[P.glb]),0);
  else gltfReady().then(()=>loadGLB(P.glb,gl=>{ CABX[P.glb]=gl.scene; put(gl.scene); },e=>console.warn('model cabin could not load',e)),e=>console.warn(e));
  return {wsP}; }
const ARROWS={'↑':'↑','↗':'↗','→':'→','↘':'↘','↓':'↓','↙':'↙','←':'←','↖':'↖'};
function gather(c,dt){ const e=engineState(c,dt), sp=c.P, mph=Math.round(Math.abs(S.v||0)*2.237), hd=((S.hdg%360)+360)%360;
  return {mph, rpm:e.rpm, gear:e.gear, gearL:gearLetter(), tach:sp.tachMax, red:sp.red, vmax:sp.vmaxG, street:street(), ...townCounty(), limit:limitTxt(), time:hhmm(), temp:tempF(),
    wx:(YD.AT&&YD.AT.wx&&YD.AT.wx.text)||'', trip:(Math.max(0,(S.dist||0)-c.trip)/1609.34).toFixed(1),
    nav:navOn(), navArrow:txt('navArrow'), navDist:txt('navDist'), navStreet:txt('navStreet'), eta:txt('navEta'),
    compass:['N','NE','E','SE','S','SW','W','NW'][Math.round(hd/45)%8]+' · '+Math.round(hd)+'°',
    bl:!!(window.SIG&&SIG.left), br:!!(window.SIG&&SIG.right)}; }   // turn signal arrows lit now (js/enh/signals.js)

/* ---------- per frame ---------- */
let lastHash='';
// sunroof motors: glass tilts in ~2 s, the cover slides in ~3 s
// VENT and △ (the arrow pointing back, beside it) both open the sunroof all the way (owner 2026-11-21; the cover goes back
// with it, as in the real car) and pressed again close it; the cover keys open / close the cover.
const ROOF={vent:false,slide:false,cover:false};
CK.roofState=()=>({...ROOF});
// cabin lights (owner 2026-11-22): the map lights and the dome light, from the overhead keys or the voice assistant;
// they light the cabin in a realistic way — warm, local, and only really noticeable once it's dark out
const CABL={mapL:false,mapR:false,dome:false};
CK.cabinLights=()=>({...CABL});
CK.hasCabinLights=()=>{ const P=SPECS[specKey(typeof CARKEY==='string'?CARKEY:'')]; return !!(P&&(P.lamps||P.ex||P.xp||P.style==='ev'||P.own==='navi23')); };
CK.cabinLight=function(k,on,quiet){ const ks=k==='map'?['mapL','mapR']:k==='all'?['mapL','mapR','dome']:[k]; if(!ks.every(q=>q in CABL)) return;
  const v=on==null?!ks.some(q=>CABL[q]):!!on; for(const q of ks) CABL[q]=v;
  const name={mapL:'Driver\'s map light',mapR:'Passenger\'s map light',dome:'Dome light',map:'Map lights',all:'Interior lights'}[k];
  if(!quiet) toast(name+(v?' on':' off'),1200); dirty=true; return v; };
function lampStep(c,dt,k){ const L=CK.cabLamps; if(!L||!L.dome) return;
  const m=.18+.82*k;                                                     // the same bulbs; against daylight they hardly show
  for(const q of ['mapL','mapR','dome']) L.cur[q]+=clamp((CABL[q]?1:0)-L.cur[q],-dt/.35,dt/.25);   // a quick soft fade, like the real LEDs
  for(const q of ['mapL','mapR']){ L.spots[q].intensity=2.6*m*L.cur[q]; const g=Math.max(L.cur[q],.55*L.cur.dome); for(const gm of L.glows[q]) gm.opacity=g*gm.userData.op; }
  L.dome.intensity=(1.25*L.cur.dome+(L.fill||0)*(L.cur.mapL+L.cur.mapR))*m; }
CK.roof=function(k){ let t;
  if(k in CABL){ CK.cabinLight(k); return; }
  if(k==='vent'||k==='close'){ if(ROOF.slide||ROOF.vent){ ROOF.slide=ROOF.vent=false; t='Sunroof: closing'; } else { ROOF.slide=true; ROOF.cover=true; t='Sunroof: opening'; } }
  else if(k==='open'){ ROOF.cover=true; t='Sunroof cover: open'; }
  else if(k==='shut'){ ROOF.cover=false; t='Sunroof cover: closed'; }   // the cover keys only ever move the cover (owner 2026-11-21)
  toast(t,1300); };
// blind-spot lamps: amber in that mirror when a traffic car is in the next lane beside or just behind you
function blisStep(c,dt){ const B=c.parts.blis; if(!B) return; const T=window.TRAFFIC&&TRAFFIC.state, on={'-1':0,'1':0};
  if(T&&T.on&&T.agents){ const px=S.lng*MLNG, py=S.lat*MLAT, h=S.hdg*DEG, sh=Math.sin(h), ch=Math.cos(h);
    for(const a of T.agents){ if(!a.path||a.occ===undefined&&!a.mesh) continue; const dx=a.px-px, dy=a.py-py, f=dx*sh+dy*ch, r=dx*ch-dy*sh;
      if(f>-9&&f<1.5&&Math.abs(r)>1.6&&Math.abs(r)<5.5&&Math.cos(a.hd-h)>.5) on[r>0?'1':'-1']=1; } }
  for(const k of ['-1','1']){ const m=B[k]; if(!m) continue; const lit=on[k]; m.color.setHex(lit?0xffa21a:0x9a9ea4); m.opacity=lit?1:.55; } }
function roofStep(c,dt){ for(const s of CK.roofSpots||[]) if(s.flash.material.opacity>0) s.flash.material.opacity=Math.max(0,s.flash.material.opacity-dt*2.5);
  const r=c.parts.sunroof; if(!r) return; r.slide=r.slide||0;
  const wantV=ROOF.vent||(ROOF.slide&&r.slide<.98)?1:0;                    // to slide, the back edge first lifts a little, then the glass runs back over the roof
  const lift=ROOF.slide?.35:wantV;
  r.vent+=clamp(lift-r.vent,-dt/2,dt/2);
  const canSlide=!ROOF.slide||r.vent>.3; r.slide+=clamp((ROOF.slide&&canSlide?1:0)-r.slide,-dt/4,dt/4);
  if(!ROOF.slide&&r.slide>0) r.vent=Math.max(r.vent,.35*Math.min(1,r.slide*4));   // closing: stays lifted until it's back over the opening
  r.cover+=clamp((ROOF.cover?1:0)-r.cover,-dt/3,dt/3);
  const e=t=>t*t*(3-2*t); r.hinge.rotation.x=-.06*e(r.vent); r.hinge.position.z=r.z0+(r.len+.02)*e(r.slide); if(r.roll){ const c=1-.96*e(r.cover); r.cov.scale.z=c; r.cov.position.z=r.roll*(1-c); }   /* XLT: the glass roof is long, so the blind rolls up at its back edge */
  else r.cov.position.z=(r.len+.04)*e(r.cover); }
function update(dt){
  const c=CK.cab, P=c.P, p=c.parts;
  roofStep(c,dt); blisStep(c,dt); stalkStep(dt);
  c.still=Math.abs(S.v||0)<.05&&Math.abs(S.gas||0)<.05?(c.still||0)+dt:0;
  // steering wheel: the input, 900° lock-to-lock (a G29 turns the same as your hands); otherwise from the road wheels
  const st=S.stIn!=null?S.stIn:(S.steer||0)/Math.max(.1,steerLock(S.v||0));
  c.wAng=(c.wAng||0)+(st*450*DEG-(c.wAng||0))*Math.min(1,dt*30);
  p.wheel.rotation.z=-c.wAng;
  if(p.bars) p.bars.rotation.y=-(S.steer||0)*1.15;                     // snowmobile: the handlebar turns with the skis
  if(p.skis) for(const k of p.skis) k.rotation.y=-(S.steer||0);
  if(p.tyres) for(const t of p.tyres){ t.sp.rotation.x=-(S.dist||0)/t.r; t.pv.rotation.y=t.front?-(S.steer||0):0; }
  // lighting from the world: sky light, the real sun through the glass, gauges glowing after dark
  const k=YD.AT?(YD.AT.k||0):0, mainHemi=scene.children.find(o=>o&&o.isHemisphereLight), hi=mainHemi?mainHemi.intensity:.85;
  c.hemi.intensity=hi*1.05*(1-.7*k)*(P.glassRoof?1.22:1); c.hemi.color.copy(mainHemi?mainHemi.color:new THREE.Color(0xdfeeff)); c.amb.intensity=.035+.02*(1-k);
  const sp=YD.AT&&YD.AT.sun; if(sp){ const rb=(sp.az-S.hdg)*DEG, al=Math.max(sp.alt,-2)*DEG;
    c.sunL.position.set(Math.sin(rb)*Math.cos(al)*10,Math.sin(al)*10,-Math.cos(rb)*Math.cos(al)*10).add(new V3(...P.eye).negate().multiplyScalar(0));
    c.sunL.target.position.set(0,0,0); c.sunL.intensity=sp.alt>0?sun.intensity*(c.sunL.castShadow?1.35:.45):0; c.sunL.color.copy(sun.color); }
  else c.sunL.intensity=sun.intensity*.5;
  c.glow.intensity=k*.35;
  lampStep(c,dt,k);
  if(p.gauges) for(const g of p.gauges){ g.face.material.emissiveIntensity=.22+k*.7; g.nm.emissiveIntensity=.25+k*.9; }
  if(p.radio) p.radio.emissiveIntensity=k*.8;
  if(p.sig) for(const a of p.sig){ const lit=a.dir<0?(window.SIG&&SIG.left):(window.SIG&&SIG.right); a.m.color.setHex(lit?0x40ff66:0x0c1a0e); }
  // engine off (js/enh/ignition.js): every display goes dark, and lights up again as it starts (owner 2026-11-21: "all dash
  // and screen displays should turn off when the engine is off and turn on when the engine is on")
  const pwT=powered()?1:0; CK.pw=CK.pw==null?pwT:CK.pw+(pwT-CK.pw)*Math.min(1,dt*(pwT?5:9)); const pw=CK.pw;
  const dim=1-.25*k; for(const s of [p.cluster,p.pano,p.sledG,p.clim]) if(s) s.m.color.setScalar((.92*dim+.08)*pw);
  const spT=CK.screenOn()?1:0; CK.spw=CK.spw==null?spT:CK.spw+(spT-CK.spw)*Math.min(1,dt*(spT?5:9));   // the centre screen has its own ⏻
  if(p.screen) p.screen.m.color.setScalar((.92*dim+.08)*CK.spw);
  if(p.dimClim) p.clim.m.color.setScalar(pw); if(p.lit) for(const l of p.lit) l.m.color.copy(l.c).multiplyScalar(.04+.96*pw);
  if(p.prnd&&p.prnd.m) p.prnd.m.color.setScalar(pw); if(p.sig&&pw<.5) for(const a of p.sig) a.m.color.setHex(0x0c1a0e);
  if(p.btns) p.btns.color.setScalar(.75+.25*(1-k));
  for(const m of CK.hazLamps) m.opacity=window.SIG&&SIG.haz&&SIG.left?.95:0;   // the triangle flashes with the hazards
  for(const m of MIR.mats) m.color.setScalar(.85-.2*k); for(const m of MIR.frames) m.color.setScalar(Math.max(.25,hi/.85));
  // body roll/pitch and bumps move the cabin around your head (your eyes stay level with the horizon)
  // same signs as the car body in game.js (owner 2026-11-22: it leaned into turns): the body rolls OUT of a turn (turning
  // right, the left side lifts), squats under the gas and dives under the brakes; your eyes stay level with the horizon
  // the snowmobile leans INTO the turn with your weight instead (and rides the bumps more)
  if(P.style==='sled'||P.style==='boat') c.root.rotation.set(((S.pitch||0)+(S.bx||0))*.7,0,(-(S.roll||0)*.9+(S.bz||0)*.8));
  else c.root.rotation.set(((S.pitch||0)+(S.bx||0))*.55,0,((S.roll||0)*.7+(S.bz||0)*.55));
  c.root.position.y=-(S.by||0)*.5;
  // instruments: analog needles every frame, screens ~15 times a second
  const d=gather(c,dt);
  if(p.gauges){ const [sg,tg,cg]=p.gauges, sa=clamp(d.mph/140,0,1)*270-135, ta=clamp(d.rpm/8000,0,1)*270-135;
    sg.needle.rotation.z=-(sa*DEG); tg.needle.rotation.z=-(ta*DEG);
    const now=new Date(), hh=(now.getHours()%12)+now.getMinutes()/60; cg.needle.rotation.z=-(hh/12*360)*DEG; if(cg.needle.userData.min) cg.needle.userData.min.rotation.z=-(now.getMinutes()/60*360)*DEG;
  }
  const now=performance.now();
  if(p.hud){ p.hud.g.visible=CK.hud&&pw>.02&&!CK.seat; if(CK.hud) p.hud.m.opacity=(1-.45*k)*pw; }
  const ik=[d.mph,Math.round(d.rpm/60),d.gear,d.gearL,d.street,d.limit,d.time,d.temp,d.wx,d.trip,d.nav,d.navArrow,d.navDist,d.navStreet,d.eta,d.compass,CK.hud,d.bl,d.br].join('|');
  if(now-c.lastDraw>66){ c.lastDraw=now; if(ik!==c.ik){ c.ik=ik; if(p.hud&&CK.hud) drawHud(p.hud,d);   // only when a number on them changed (each redraw is a texture upload)
    if(p.cluster) (p.cluster.kind==='n23'?drawN23Cluster:drawSport)(p.cluster,d); if(p.sledG) drawSledG(p.sledG,d); if(p.pano) (P.xp?drawPanoXp:drawPano)(p.pano,d); } if(p.screen&&now-(c.lastMap||0)>130){ c.lastMap=now; if(P.glb&&P.style==='ev') drawEVTall(p.screen,d); else if(P.style==='ev') drawEV(p.screen,d); else if(p.screen.kind==='boat') drawBoat(p.screen,d); else if(p.screen.kind==='n23') drawN23Screen(p.screen,d); else if(p.screen.sync) drawSync(p.screen,d); else if(P.xp) drawScreenXp(p.screen,d); else drawScreen(p.screen,d,P.style==='lux'); if(!(window.PARK&&PARK.active&&PARK.draw(p.screen))) musicBar(p.screen,p.screen.sync?Math.round(SYNC_NB*p.screen.w/512):0); }
    if(p.prnd&&p.prnd.cur!==d.gearL){ const pr=p.prnd, x=pr.T.x, L=pr.classic?['P','R','N','D','2','1']:['P','R','N','D','S'], W=pr.T.c.width, step=pr.classic?42:pr.lux?102:50, o=pr.classic?22:pr.lux?52:28;
      x.fillStyle=pr.lux?'#16130f':pr.classic?'#0c0c0c':'#0a0a0b'; x.fillRect(0,0,W,64); x.font=pr.bright?'700 46px system-ui':pr.lux?'600 30px system-ui':pr.classic?'700 30px Arial':'700 34px system-ui'; x.textAlign='center'; x.textBaseline='middle';
      L.forEach((t,i)=>{ x.fillStyle=t===d.gearL?(pr.classic?'#ff7a2a':'#ffffff'):(pr.bright?'#e6e1d6':pr.lux?'#a09c94':'#70757c'); x.fillText(t,o+i*step,32); }); pr.T.t.needsUpdate=true; pr.cur=d.gearL; } }
  if(P.style==='boat') stepBoat(c,d,dt);
  if(p.rain) updateRain(p.rain,dt,P);
  if(p.refl){ const sunOn=c.sunL.intensity>0?Math.min(1,c.sunL.intensity):0; p.refl.veil.opacity=(.05+.12*sunOn)*(1-k); p.refl.glow.opacity=.32*k; }
  updateGlare(c);
  if(window.SOUND&&SOUND.state&&SOUND.state.bus&&CK.snd!==mode){ CK.snd=mode; SOUND.cabin(!openAir(),mode==='tractor'); }   // sound may start after you got in
  if(now-(c.envT||0)>3000){ c.envT=now; updateEnv(false); }
}

/* ---------- sun glare: looking toward a low sun through the glass dazzles (a warm bloom where the sun is and a veil over
   everything); the roof, pillars and visors block it (a ray from the eye toward the sun through the cabin) ---------- */
const glareEl=document.createElement('div'); glareEl.id='ckGlare';
glareEl.style.cssText='position:absolute;inset:0;z-index:6;pointer-events:none;opacity:0;transition:opacity .25s;mix-blend-mode:screen';
document.body.appendChild(glareEl);
const RC=new THREE.Raycaster();
function updateGlare(c){ const sp=YD.AT&&YD.AT.sun; let a=0;
  if(CK.on&&sp&&sp.alt>-1&&c.sunL.intensity>0){ const dir=c.sunL.position.clone().normalize();          // toward the sun, car frame
    const cam=c.cam, q=dir, fwd=new V3(0,0,-1).applyEuler(cam.rotation);
    const cos=q.dot(fwd);
    if(cos>.55){ const now=performance.now();
      if(!c.glT||now-c.glT>200){ c.glT=now; RC.set(cam.getWorldPosition(new V3()),dir); RC.far=4;
        const hits=RC.intersectObjects(c.G.children,true).filter(h=>h.object.material&&!h.object.material.transparent&&h.object.visible); c.glBlock=hits.length>0; }
      if(!c.glBlock){ const p=cam.getWorldPosition(new V3()).add(dir.clone().multiplyScalar(10)).project(cam);
        const low=1-Math.min(1,Math.max(0,(sp.alt-5)/40)), cl=1-.85*((YD.AT&&YD.AT.cloud)||0);
        a=Math.pow((cos-.55)/.45,1.6)*(.35+.65*low)*cl*(1-(YD.AT.k||0));
        const x=(p.x*.5+.5)*100, y=(-p.y*.5+.5)*100;
        const gk=x.toFixed(0)+','+y.toFixed(0); if(c.gk!==gk){ c.gk=gk; glareEl.style.background=`radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%,rgba(255,250,235,.95) 0,rgba(255,236,200,.55) 6%,rgba(255,220,170,.18) 22%,rgba(255,220,170,.06) 45%,rgba(0,0,0,0) 70%)`; } } } }
  const o=Math.min(.9,a).toFixed(2); if(glareEl.style.opacity!==o) glareEl.style.opacity=o; }

/* ---------- building footprints near the car (game.js asks when the car's nose is off screen) ---------- */
const BI={cells:new Map(),at:null,t:0,cell:25};
function buildIndex(){ BI.t=performance.now(); BI.at=[S.lng,S.lat]; BI.cells=new Map();
  let fs=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'building'}); }catch(e){ return; }
  try{ if(map.getSource('trj')) fs=fs.concat(map.querySourceFeatures('trj').map(f=>({geometry:f.geometry,id:null,properties:{render_height:f.properties.h}}))); }catch(e){}   // Traughber as drawn (js/enh/traughber.js)
  const kx=111320*Math.cos(S.lat*DEG), R=420, TS=window.TRJ&&TRJ.skip;
  for(const f of fs){ let g=f.geometry; if(!g) continue; let parts=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
    if(TS&&f.id!=null&&parts.some(pl=>TRJ.skip(pl[0]))){ parts=parts.filter(pl=>!TRJ.skip(pl[0])); if(!parts.length) continue; g={type:'MultiPolygon',coordinates:parts}; }   // the school's own (hidden) pieces
    let a=1e9,b=1e9,c=-1e9,d=-1e9; for(const pl of parts) for(const p of pl[0]||[]){ if(p[0]<a)a=p[0]; if(p[0]>c)c=p[0]; if(p[1]<b)b=p[1]; if(p[1]>d)d=p[1]; }
    if(a>c) continue; const x0=(a-S.lng)*kx, x1=(c-S.lng)*kx, y0=(b-S.lat)*111320, y1=(d-S.lat)*111320;
    if(x1<-R||x0>R||y1<-R||y0>R) continue;
    const ff={geometry:g,id:f.id,properties:f.properties};
    for(let i=Math.floor(x0/BI.cell);i<=Math.floor(x1/BI.cell);i++) for(let j=Math.floor(y0/BI.cell);j<=Math.floor(y1/BI.cell);j++){ const k=i+','+j; let L=BI.cells.get(k); if(!L) BI.cells.set(k,L=[]); L.push(ff); } }
  BI.kx=kx; BI.o=[S.lng,S.lat]; }
// where this car's headlights are, for the cockpit beams (atmos.js makeCkBeams): lamp centres off the centre line and the
// front of the car (m), and the colour of the light (LED white on the Fords, warm halogen on the Javelin and the tractor)
const LAMPS={garbage:{lamp:.78,front:4.31,col:[255,238,205]},explorerst:{lamp:.74,front:2.45,col:[236,244,255]},explorerxlt:{lamp:.74,front:2.45,col:[236,244,255]},explorerxltv2:{lamp:.74,front:2.45,col:[236,244,255]},timemachine:{lamp:.58,front:2.12,col:[255,232,190]},explorer:{lamp:.74,front:2.45,col:[236,244,255]},raptor:{lamp:.93,front:2.92,col:[240,246,255]},escalade:{lamp:.86,front:2.71,col:[240,246,255]},expedition:{lamp:.80,front:2.67,col:[236,244,255]},navigator:{lamp:.75,front:2.64,col:[236,244,255]},aviator:{lamp:.74,front:2.45,col:[240,246,255]},navi19:{lamp:.75,front:2.62,col:[240,246,255]},navi23:{lamp:.74,front:2.62,col:[240,246,255]},
  javelin:{lamp:.60,front:2.36,col:[255,238,205]},modely:{lamp:.66,front:2.30,col:[240,246,255]},modelx:{lamp:.72,front:2.40,col:[240,246,255]},tractor:{lamp:.34,front:1.86,col:[255,236,200]},boat:{lamp:.3,front:3,col:[0,0,0]},sled:{lamp:.17,front:1.05,col:[236,244,255]}};
CK.lamps=function(){ const k=mode==='tractor'?'tractor':mode==='boat'?'boat':specKey(CARKEY), L=LAMPS[k]||LAMPS.explorer; return {...L,key:k}; };
CK.blocksNear=function(lng,lat){                                   /* the footprints in this 25 m cell and its 8 neighbours (game.js bldGap) */
  const now=performance.now(), moved=BI.at?meters(BI.at[1],BI.at[0],S.lat,S.lng):1e9;
  if(moved>150||now-BI.t>(BI.cells.size?10000:800)) buildIndex();
  if(!BI.o) return [];
  const i=Math.floor((lng-BI.o[0])*BI.kx/BI.cell), j=Math.floor((lat-BI.o[1])*111320/BI.cell), out=[], seen=new Set();
  for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) for(const f of BI.cells.get((i+a)+','+(j+b))||[]) if(!seen.has(f)){ seen.add(f); out.push(f); }
  return out; };
CK.blocksAt=function(lng,lat){
  const now=performance.now(), moved=BI.at?meters(BI.at[1],BI.at[0],S.lat,S.lng):1e9;
  if(moved>150||now-BI.t>(BI.cells.size?10000:800)) buildIndex();
  if(!BI.o) return [];
  const i=Math.floor((lng-BI.o[0])*BI.kx/BI.cell), j=Math.floor((lat-BI.o[1])*111320/BI.cell);
  return BI.cells.get(i+','+j)||[]; };

/* ---------- view distance (owner 2026-11-20: "in cockpit view… processing too much data… pull significantly fewer map
   tiles while enriching the closer detail"). At 85° the map's view reaches the horizon, so MapLibre fetches, parses and
   draws tiles tens of km out that are a sliver of the screen. While in the cockpit, tiles farther than VIEW() metres from
   the eye are dropped from every source's tile list (map.transform.coveringTiles, wrapped once); from eye height
   the horizon would be within a pixel of where they stop anyway. Near the car: trees and windows get denser instead. ---------- */
const VIEW=()=>Q3(1500,2500,3500);
function wrapTiles(){ const t=map.transform; if(!t||t.__ckWrapped) return; t.__ckWrapped=true; const orig=t.coveringTiles;
  // MapLibre's far plane stops at 85% of the way to the horizon on screen. From 1.4 m up at 85° that is the ground only
  // ~100 m ahead (everything beyond was clipped: "the horizon always seems right in front of you"). In the cockpit the cut
  // sits where the ground is VIEW() metres away instead; the tile limit above keeps what that loads in check.
  const oh=t.getHorizon;
  t.getHorizon=function(){ if(!CK.on) return oh.call(this);
    const a=Math.PI/2-this._pitch, cut=Math.atan((CK.eyeH||1.4)/VIEW()); return Math.tan(Math.max(a*.5,a-cut))*this.cameraToCenterDistance; };
  // That alone wasn't enough (owner 2026-11-21: "other cars drive off into the horizon (into the sky)"): MapLibre's far-plane
  // maths clamps the ground angle at 0.01 rad (≈0.6°), i.e. ~140 m ahead from 1.4 m up, and the cockpit's bottom padding cuts
  // it to ~50 m. Its far plane scales with the camera-to-lowest-ground distance, so while in the cockpit the "lowest ground"
  // (the terrain hook _minEleveationForCurrentTile) is lowered for the length of _calcMatrices until the far plane lies just
  // beyond ground VIEW() metres down the road. Nothing else reads that value; it is restored straight after.
  const oc=t._calcMatrices;
  if(typeof oc==='function'&&'_minEleveationForCurrentTile' in t) t._calcMatrices=function(){
    if(!CK.on||!this._pixelPerMeter||!this.height) return oc.call(this);
    const keep=this._minEleveationForCurrentTile;
    try{ const p=this._pitch, a=Math.PI/2-p, ppm=this._pixelPerMeter, cp=Math.max(.02,Math.cos(p)), H=this.height,
        oy=-(this._edgeInsets?(this._edgeInsets.bottom-this._edgeInsets.top)/2:0), C=this.cameraToCenterDistance,
        L=C+(this._elevation||0)*ppm/cp, h=Math.max(1,this.getHorizon()), cl=x=>Math.min(Math.PI-.01,Math.max(.01,x)),
        ft=this._fov*(.5+oy/H), fh=2*Math.atan(h/C)*(.5+oy/(2*h)),
        top=Math.min(Math.sin(ft)/Math.sin(cl(a-ft)),Math.sin(fh)/Math.sin(cl(a-fh))),
        need=(VIEW()*Math.cos(a)+(CK.eyeH||1.4)*Math.sin(a))*ppm*1.03, Lw=need/((Math.cos(a)*top+1)*1.01);
      if(isFinite(Lw)&&Lw>L) this._minEleveationForCurrentTile=Math.min(keep||0,(L-Lw)*cp/ppm);
    }catch(e){}
    try{ return oc.call(this); } finally{ this._minEleveationForCurrentTile=keep; } };
  t.coveringTiles=function(o){ const r=orig.call(this,o); if(!CK.on||!r||!r.length) return r;
    const lat=S.lat*DEG, e=CK.eyeLL||[S.lng,S.lat], mx=(e[0]+180)/360, my=(1-Math.log(Math.tan(e[1]*DEG)+1/Math.cos(e[1]*DEG))/Math.PI)/2;
    const M=40075016.7*Math.cos(lat), lim=VIEW()/M, out=[];
    for(const id of r){ const c=id.canonical, n=Math.pow(2,c.z), x0=c.x/n, x1=(c.x+1)/n, y0=c.y/n, y1=(c.y+1)/n;
      const dx=Math.max(x0-mx,0,mx-x1), dy=Math.max(y0-my,0,my-y1); if(Math.hypot(dx,dy)<=lim) out.push(id); }
    CK.tiles=[r.length,out.length]; return out.length?out:r.slice(0,1); }; }
// No haze band: seen from ~1.4 m up, ground 2.5 km away is within a pixel of the horizon, so where the tiles stop doesn't
// show; a flat screen band would also have striped every nearby building at eye height.

/* ---------- camera ---------- */
function enter(){ if(CK.on) return; CK.on=true; CK.exag=EXAG; EXAG=1; LOOK.yaw=0; LOOK.pitch=0; CK.look=0; wrapTiles(); refreshNear(); labels(false);
  // 3D terrain off while inside (owner's ?fps=1 on Medium 2026-11-21: map 700 ms, game 1375 ms a frame — with terrain on, every
  // map lookup reads depth back from the GPU, and from the seat the view runs far down the road); back on leaving
  applyTerrain();                                                  // per ⚙️ 3D terrain (game.js terrWant)
  document.body.classList.add('cockpit'); build(ckKey()); dirty=true; if(CK.real) setSpeedScale(1); try{ SOUND.cabin(!openAir(),mode==='tractor'); }catch(e){} }
function openAir(){ return mode==='boat'||mode==='car'&&!!CARSPEC.sled; }           // on the snowmobile you hear it all, unmuffled by a cabin
function leave(){ if(!CK.on) return; CK.on=false; if(CK.drop){ CK.drop=0; map.getCanvas().style.transform=''; } EXAG=CK.exag; renderer.shadowMap.autoUpdate=true; labels(true);
  applyTerrain(); setSpeedScale(3); glareEl.style.opacity='0'; CK.snd=null; try{ SOUND.cabin(false); }catch(e){} refreshNear(); try{ map.triggerRepaint(); }catch(e){}
  document.body.classList.remove('cockpit');
  try{ map.transform.fov=36.87; }catch(e){}
  camera.fov=36.87; camera.near=10; camera.far=50000; camera.updateProjectionMatrix();
  if(typeof shadow==='object') shadow.visible=mode!=='boat'&&!flying();
  if(typeof tractorG==='object'){ const vis=mode==='walk'?(window.WALK&&WALK.parked())||'car':mode; tractorG.visible=vis==='tractor'; if(typeof boatG==='object') boatG.visible=vis==='boat'; }
  LOOK.yaw=0; LOOK.pitch=0; step.W=0; step.cam=null; step.pit=null; dirty=true; }
/* map labels in the cockpit (owner's ?fps=1 2026-11-20: game 15 ms, map ~80 ms a frame on Low, the US 34 shields repeated all
   down the road): from the driver's seat, looking far down the road, the map places and collision-sorts hundreds of
   labels every frame. The driver reads street signs instead, so every map symbol layer (names, shields, POIs, house
   numbers) is hidden while in the cockpit — our own stop-sign / signal icons (sg-*) stay — and restored on leaving. */
const LBL={hidden:[]};
function labels(show){ try{
  if(!show){ LBL.hidden=[]; for(const l of map.getStyle().layers){ if(l.type!=='symbol'||/^sg-/.test(l.id)) continue;
      if((map.getLayoutProperty(l.id,'visibility')||'visible')==='visible'){ map.setLayoutProperty(l.id,'visibility','none'); LBL.hidden.push(l.id); } } }
  else { for(const id of LBL.hidden) if(map.getLayer(id)) map.setLayoutProperty(id,'visibility','visible'); LBL.hidden=[]; }
}catch(e){ console.warn('cockpit labels',e); } }
/* test switch to find what else is heavy: add ?hide=buildings,roofs,trees,roadside,roads,water,landuse,signs,traffic to the
   address — those layer groups are hidden (in every view) so ?fps=1 can show what each one costs */
{ const q=(new URLSearchParams(location.search).get('hide')||'').split(',').filter(Boolean);
  const G={buildings:/^(building|rebuilt|roof-cap|rebuilt-roof|wall-)/,roofs:/^roof-3d$/,trees:/^tree-/,roadside:/^rs-/,roads:/^(road|bridge|tunnel)_|^tx-asph|^mk-|^rw-/,
    water:/^water|^waterway|^tx-water/,landuse:/^(landuse|landcover|park|lu-|lc-|tx-)/,signs:/^sg-/};
  if(q.length) onReadyHide(()=>{ for(const l of map.getStyle().layers) for(const g of q) if(G[g]&&G[g].test(l.id)) try{ map.setLayoutProperty(l.id,'visibility','none'); }catch(e){}
    if(q.includes('traffic')&&window.TRAFFIC&&TRAFFIC.state) TRAFFIC.state.on=false; /* this visit only, not saved */ toast('Hidden for testing: '+q.join(', '),4000); }); }
function onReadyHide(fn){ if(YD&&YD.onReady) YD.onReady(()=>setTimeout(fn,1500)); }
function refreshNear(){ try{ decorAt=null; }catch(e){} try{ if(window.ROOFS) ROOFS.state.pending=true; }catch(e){} }   // rebuild trees / windows at the new density
CK.active=function(){ const a=(CK.want||CK.indoor)&&(mode==='car'||mode==='tractor'||mode==='boat');   /* CK.indoor: inside a building or garage (js/enh/indoorcam.js) */ if(a&&!CK.on) enter(); else if(!a&&CK.on) leave(); return a; };
CK.view=function(dt){
  const c=CK.cab; if(!c||CK.built!==ckKey()+'|'+(CARSPEC.paint||0)) build(ckKey());
  const P=CK.cab.P, W=innerWidth, H=innerHeight;
  if(W!==CK.W||H!==CK.H){ CK.W=W; CK.H=H; renderer.setSize(W,H,false); }
  // glance left / right with Q / E (held), on top of a drag on the screen
  const KH=id=>!!(window.CTRL&&CTRL.held(id)), kl=(KH('lookL')?-1:0)+(KH('lookR')?1:0); CK.look+=(kl*80-CK.look)*Math.min(1,dt*7);
  const yaw=clamp(LOOK.yaw,-140,140)+CK.look+(CK.seat?0:P.yaw0||0), yr=yaw*DEG;   /* yaw0: a car's resting gaze, turned a little toward the windshield's middle */
  S.camB=((S.hdg+yaw)%360+360)%360;
  const want=P.pitch+LOOK.pitch*.6, pitch=clamp(want,50,85);
  /* Cockpit view only. The saved fov is the vertical field. On a wide phone that opens the
     horizontal view so far that, looking straight ahead, the far A-pillar and the passenger
     mirror come into frame. Hold the horizontal field at what 1440×900 sees with this same
     vertical setting. Chase view and the other cameras are not touched. */
  let fov=CK.fov;
  /* Cockpit only. Horizontal field matches a 1440×900 window, and is at least 74° so the centre
     screen can sit clear of the wheel. A wider window (a landscape phone) does not open any
     further, which was pulling the passenger mirror and the far pillar into a straight-ahead view.
     Chase view is unchanged. The ⚙️ view-angle slider still widens this when it asks for more than 74°. */
  /* Both ⚙️ controls scale that resting view: the view angle (45° = as built) and the camera zoom (also a pinch). Before, a car
     with its own wide view ignored the angle and every cockpit ignored the zoom (owner 2026-12-15). */
  { const k=Math.tan(CK.fov*DEG/2)/Math.tan(45*DEG/2)*clamp(Math.pow(2,-zoomOff*.5),.6,1.5);
    const asp=W/Math.max(1,H), base=Math.max(2*Math.atan(Math.tan(45*DEG/2)*(1440/900)),(P.hfov||74)*DEG), hCap=Math.min(130*DEG,2*Math.atan(Math.tan(base/2)*k));   /* P.hfov: a car's own wider resting view */
    fov=45;
    const hNow=2*Math.atan(Math.tan(fov*DEG/2)*asp);
    if(Math.abs(hNow-hCap)>.01) fov=2*Math.atan(Math.tan(hCap/2)/asp)/DEG;
    { const vm=P.vmax&&2*Math.atan(Math.tan(P.vmax*DEG/2)*k)/DEG; if(vm&&fov>vm) fov=vm; } fov=clamp(fov,20,100); }   /* a narrow window: don't open downward past vmax (owner: "so much below" the wheel) */
  // the map can't tilt past 85°, so looking higher than that (owner 2026-11-21: "move my screen so I can look higher")
  // slides the whole picture down instead, like raising your eyes: map, cars and cabin all shift together
  const lift=Math.round(.5*H/Math.tan(fov*DEG/2)*Math.tan(clamp(want-85,0,14)*DEG));
  // further still (up at the roof and the overhead console): the cabin and car cameras really tilt up, and the map
  // picture (its own canvas, under ours) slides down to match; past the windshield's top edge only the sky shows anyway
  const tilt=clamp(want-99,0,72), drop=Math.round(.5*H/Math.tan(fov*DEG/2)*Math.tan(tilt*DEG));
  if(drop!==(CK.drop||0)){ CK.drop=drop; map.getCanvas().style.transform=drop?'translateY('+drop+'px)':''; }   // only the picture moves: the map panel still covers the screen and gets your taps (moving the whole panel left the top of the screen dead, so the overhead keys never got a real tap)
  /* MapLibre caps its view angle at 60°; a tall or narrow window needs more (82° at 9:8), and with the cap the street stood ~30% bigger than
     the traffic, signs and haze drawn over it (found 2026-12-21). Set past the cap here, in the cockpit only. */
  try{ const t=map.transform; if(Math.abs(t.fov-fov)>.01){ if(fov<=60) t.fov=fov; else { t._unmodified=false; t._fov=fov*DEG; t._calcMatrices(); } } }catch(e){}
  // the eye turns about the neck (10 cm behind the eyes); bumps lift the head a little
  // your head moves with the car: sways out in corners, pitches forward braking / back accelerating (a damped spring)
  const v=S.v||0, lon=dt>0?(v-(CK.pv==null?v:CK.pv))/dt:0, lat=v*v*Math.tan(S.steer||0)/WB; CK.pv=v;
  const H0=CK.head||(CK.head={x:0,z:0,vx:0,vz:0});
  const calm=window.CALM?0:1, tx=clamp(-lat/9.8,-1,1)*.045*calm, tz=clamp(-lon/9.8,-1.2,1.2)*.05*calm;
  for(let i=0,n=Math.max(1,Math.ceil(dt/.05-1e-6)),d=dt/n;i<n;i++){ H0.vx+=((tx-H0.x)*60-H0.vx*11)*d; H0.vz+=((tz-H0.z)*60-H0.vz*11)*d; H0.x+=H0.vx*d; H0.z+=H0.vz*d; }   // (a slow frame in slices: the spring would fly apart)
  const ST=CK.seat||[0,0,0];                                        /* a passenger's seat (js/enh/ride.js), from the driver's eye */
  const ex=P.eye[0]+ST[0]+.1*Math.sin(yr)+H0.x, ez=P.eye[2]+ST[2]+.1*(1-Math.cos(yr))-H0.z, eh=P.eye[1]+ST[1]+(S.by||0)*.5-Math.abs(H0.z)*.15;
  /* the Scooper (jjcodesnow 2026-12-23: "look like a garbage truck inside, the size of a garbage truck"): it sits in the garbage cab, but its real driver's seat is 4.25 m ahead of the car's centre,
     so the world is seen from there while the cab is drawn as it always is (the cab's own camera below keeps using ex, eh, ez) */
  const WO=(typeof CARKEY!=='undefined'&&CARKEY==='garbagetruck')?SCOOPER_SEAT:[0,0,0], exW=ex+WO[0], ezW=ez+WO[2], ehW=eh+WO[1];
  const Dpx=.5*H/Math.tan(fov*DEG/2), pr=pitch*DEG, m=ehW/(Dpx*Math.cos(pr)), z=Math.min(24,Math.log2(78271.517*Math.cos(S.lat*DEG)/m));
  const mm=78271.517*Math.cos(S.lat*DEG)/Math.pow(2,z);              // the zoom may have been capped: use what the map will draw
  S.zoom=z;
  const h=S.hdg*DEG, b=S.camB*DEG;
  const eE=exW*Math.cos(h)+(-ezW)*Math.sin(h), eN=-exW*Math.sin(h)+(-ezW)*Math.cos(h);   // eye over the ground, from the car's centre (m)
  const camH=Dpx*mm*Math.cos(pr), F=Dpx*mm*Math.sin(pr);
  const cE=eE+F*Math.sin(b), cN=eN+F*Math.cos(b);
  const pad=Math.round(H*CK.pad), padT=2*lift, offY=(pad-padT)/2;
  map.jumpTo({center:[S.lng+cE/(111320*Math.cos(S.lat*DEG)),S.lat+cN/111320],bearing:S.camB,zoom:z,pitch,padding:{top:padT,bottom:pad,left:0,right:0}});
  CK.eyeH=ehW; CK.eyeWorld={x:S.lng*MLNG+eE,y:S.lat*MLAT+eN,h:camH}; CK.eyeLL=[S.lng+eE/(111320*Math.cos(S.lat*DEG)),S.lat+eN/111320];
  CK.eyeLocal={f:eE*Math.sin(b)+eN*Math.cos(b),r:eE*Math.cos(b)-eN*Math.sin(b),h:camH,mm};
  // the car layer's camera: same place and direction, in pixels at this zoom (car centre = origin)
  const f=eE*Math.sin(b)+eN*Math.cos(b), r=eE*Math.cos(b)-eN*Math.sin(b);
  camera.fov=fov; camera.aspect=W/H; camera.near=Math.max(1,.05/mm); camera.far=(VIEW()+60)/mm; camera.setViewOffset(W,H,0,offY,W,H);   // far: no cars past where the ground stops
  camera.position.set(r/mm,camH/mm,-f/mm); camera.up.set(0,1,0);
  camera.lookAt(r/mm,camH/mm-Math.cos(pr)*100,-f/mm-Math.sin(pr)*100); if(tilt) camera.rotateX(tilt*DEG); camera.updateProjectionMatrix();
  // cabin camera: in the car's own frame
  const cc=CK.cab.cam; cc.fov=fov; cc.aspect=W/H; cc.setViewOffset(W,H,0,offY,W,H);
  cc.position.set(ex-P.eye[0],eh-P.eye[1],ez-P.eye[2]); cc.rotation.set(-(90-pitch-tilt)*DEG,-yr,0); cc.updateProjectionMatrix();
  if(typeof shadow==='object') shadow.visible=false;
  if(typeof tractorG==='object') tractorG.visible=false;
  if(typeof boatG==='object') boatG.visible=false;
};
CK.render=function(dt){ const c=CK.cab; if(!c) return; update(dt||.016); try{ renderMirror(dt||.016); }catch(e){ console.warn('mirror',e); } try{ backupCam(dt||.016); }catch(e){ console.warn('backup camera',e); }
  const sm=renderer.shadowMap; if(sm.enabled){ sm.autoUpdate=false; const h=S.hdg||0, r=(S.roll||0)+(S.pitch||0)+(S.bz||0)+(S.bx||0);
    c.sf=(c.sf||0)+1; if(c.sf>=3||Math.abs(h-(c.sh||0))>.8||Math.abs(r-(c.sr||0))>.004){ c.sf=0; c.sh=h; c.sr=r; sm.needsUpdate=true; } }
  renderer.autoClear=false; renderer.clearDepth(); renderer.render(c.scene,c.cam); renderer.autoClear=true;
  for(const f of CK.afterRender) f();   // things laid over the cabin (the YouTube player) line up with this very frame
};
CK.toggle=function(v){ CK.want=v==null?!CK.want:!!v; LSs('ydView',CK.want?'cockpit':'chase'); showPick();
  if(!CK.want&&CK.on) leave();
  if(CK.want&&mode!=='car'&&mode!=='tractor'&&mode!=='boat') toast('🎥 Cockpit view comes on when you are driving the car, tractor or boat',2600);
  else toast(CK.want?'🎥 Cockpit view · drag to look around · Q / E glance · C for chase':'🎥 Chase view',2400); dirty=true; };

/* ---------- settings, keys, mode changes ---------- */
function showPick(){ const p=document.getElementById('viewPick'); if(p){ const foot=typeof mode!=='undefined'&&mode==='walk', fp=foot&&window.WALK&&WALK.firstPerson&&WALK.firstPerson(); for(const b of p.querySelectorAll('button')){ if(b.dataset.view==='cockpit') b.textContent=foot?'First person':'Cockpit'; b.classList.toggle('on',foot?(b.dataset.view==='cockpit')===!!fp:(b.dataset.view==='cockpit')===CK.want); } }
  const r=document.getElementById('fovRow'); if(r) r.style.display=CK.want?'':'none'; const hb=document.getElementById('hudBtn'); if(hb) hb.classList.toggle('on',CK.hud); const rr=document.getElementById('rsRow'); if(rr) rr.style.display=CK.want?'':'none'; const rb=document.getElementById('rsBtn'); if(rb) rb.classList.toggle('on',CK.real); const v=document.getElementById('fovVal'); if(v) v.textContent=Math.round(CK.fov)+'°'; }
CK.showPick=showPick;
// ⚙️ Seats (shown while the Model Y is picked): white (the owner's) or black
function showSeats(){ const r=document.getElementById('seatRow'); if(r) r.style.display=isTesla(CARKEY)?'':'none';
  const p=document.getElementById('seatPick'); if(p) for(const b of p.querySelectorAll('button')) b.classList.toggle('on',b.dataset.s===CK.seats); }
{ const p=document.getElementById('seatPick'); if(p) p.addEventListener('click',e=>{ const b=e.target.closest('button[data-s]'); if(!b) return; e.stopPropagation();
    CK.seats=b.dataset.s; LSs('ydSeatsY',CK.seats); showSeats(); if(CK.cab){ dispose(); if(CK.on) build(ckKey()); } dirty=true; }); }
showSeats();
const pick=document.getElementById('viewPick');
if(pick) pick.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; e.stopPropagation(); if(typeof mode!=='undefined'&&mode==='walk'&&window.WALK&&WALK.setView){ WALK.setView(b.dataset.view==='cockpit'?'fp':'chase'); showPick(); return; } CK.toggle(b.dataset.view==='cockpit'); });
for(const [id,d] of [['fovM',-5],['fovP',5]]){ const b=document.getElementById(id); if(b) b.addEventListener('click',e=>{ e.stopPropagation(); CK.fov=clamp(CK.fov+d,30,60); LSs('ydCkFov2',String(CK.fov)); showPick(); dirty=true; }); }
{ const rb=document.getElementById('rsBtn'); if(rb) rb.addEventListener('click',e=>{ e.stopPropagation(); CK.real=!CK.real; LSs('ydRealSpd',CK.real?'1':'0'); if(CK.on) setSpeedScale(CK.real?1:3); showPick(); }); }
function setHud(v){ CK.hud=v; LSs('ydHud',v?'1':'0'); showPick(); dirty=true; }
{ const hb=document.getElementById('hudBtn'); if(hb) hb.addEventListener('click',e=>{ e.stopPropagation(); setHud(!CK.hud); }); }
// tap the overhead console's sunroof keys: look.js asks on every tap (one that isn't a drag-to-look); a key tap is used up here
// and doesn't count toward its double-tap "look straight ahead" (tapping VENT twice used to throw your view forward)
{ const ray=new THREE.Raycaster(), v=new V3();
  // the centre screen's four corners in page pixels (top-left, top-right, bottom-left, bottom-right) and whether it's in
  // view, for the YouTube player laid over it (tube.js); null outside cockpit view
  CK.screenQuad=function(){ if(!CK.on||!CK.cab) return null; const c=CK.cab, sc=c.parts.screen; if(!sc) return null;
    const pl=sc.grp.children[0], g=pl.geometry.parameters, v=new V3(); c.scene.updateMatrixWorld(); c.cam.updateMatrixWorld();
    const out=[]; let vis=!(sc.bc&&sc.bc.on);   /* a video gives way to the backup camera */
   
    for(const [u,w] of [[-1,1],[1,1],[-1,-1],[1,-1]]){ v.set(u*g.width/2,w*g.height/2,0); pl.localToWorld(v); v.project(c.cam); if(v.z>1||v.z<-1) vis=false;
      out.push([(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]); }
    return {pts:out,vis,aspect:g.width/g.height}; };
  CK.tapKey=function(e){ if(!CK.on||!CK.cab) return null; const c=CK.cab;
    c.scene.updateMatrixWorld(); c.cam.updateMatrixWorld(); ray.setFromCamera({x:(e.clientX/innerWidth)*2-1,y:-(e.clientY/innerHeight)*2+1},c.cam);
    const bk=(CK.boatKeys||[]).filter(o=>c.scene.getObjectById(o.id)), bh=bk.length&&ray.intersectObjects(bk,false)[0]; if(bh){ bh.object.userData.run(); return 'boat'; }
    const sk=CK.startKeys.filter(o=>c.scene.getObjectById(o.id)); if(sk.length&&window.IGN&&ray.intersectObjects(sk,false).length){ IGN.button(); return 'start'; }
    const hz=CK.hazKeys.filter(o=>c.scene.getObjectById(o.id)); if(hz.length&&window.SIG&&ray.intersectObjects(hz,false).length){ SIG.hazard(); return 'hazard'; }
    const dk=(CK.doorKeys||[]).filter(o=>c.scene.getObjectById(o.id)&&(!o.userData.whole||window.THREEROW&&THREEROW.is(o.userData.door))), dh=dk.length&&window.THREEROW&&ray.intersectObjects(dk,false)[0];   /* open: anywhere on the door shuts it */
    if(dh&&!(window.RIDE&&RIDE.on)){ if(Math.abs(S.v||0)>.3) toast('Stop the car to open the door',1800); else THREEROW.flip(dh.object.userData.door); return 'door'; }
    const gk=(CK.garageKeys||[]).filter(o=>c.scene.getObjectById(o.id));
    if(gk.length&&window.GARAGE&&ray.intersectObjects(gk,false).length){ GARAGE.press('cockpit'); CK.hlFlash(); return 'garage'; }
    const live=CK.powerKeys.filter(o=>c.scene.getObjectById(o.id)); if(live.length&&ray.intersectObjects(live,false).length){ CK.powerKey(); return 'power'; }
    const cf=CK.climKeys.filter(o=>c.scene.getObjectById(o.id)), ch=cf.length&&powered()&&ray.intersectObjects(cf,false)[0]; if(ch){ const k=ch.object.userData.tap?ch.object.userData.tap(ch.uv):ch.object.userData.strip?CK.stripTap(ch.uv):CK.climTap(ch.uv); if(k) return k; }
    { const s=c.parts.screen; if(s&&s.kind==='n23'&&CK.screenOn()){ const h=ray.intersectObject(s.grp.children[0],false)[0], k=h&&CK.n23Tap(h.uv); if(k) return k; } }
    // a tap on the centre screen opens Music (owner 2026-11-22: "type a song on the lower screen and play it from the car")
    const scr=c.parts.screen&&c.parts.screen.grp; if(scr&&window.MUSIC&&ray.intersectObject(scr.children[0],false).length){ MUSIC.open(); return 'music'; }
    if(!CK.roofKeys||!CK.roofKeys.length) return null;
    const hit=ray.intersectObjects(CK.roofKeys.filter(o=>c.scene.getObjectById(o.id)),false)[0]; if(!hit) return null;
    const g=hit.object.parent, inv=new THREE.Matrix4().copy(g.matrixWorld).invert(), o=ray.ray.origin.clone().applyMatrix4(inv), d=ray.ray.direction.clone().transformDirection(inv);
    if(Math.abs(d.y)<1e-4) return null; const q=o.addScaledVector(d,(-.0012-o.y)/d.y);   // where the tap meets the console's face, not the target box's underside
    let best=null,bd=1e9; for(const s of CK.roofSpots){ const d=Math.hypot(q.x-s.x,q.z-s.z); if(d<bd){ bd=d; best=s; } }
    if(!best) return null; best.flash.material.opacity=.55; CK.roof(best.k); return best.k; }; }
// the opener's lamp blinks when it sends (the K key and the phone too, if you're in the car)
CK.hlFlash=function(){ const L=CK.hlLeds||[]; for(const m of L) m.color.setHex(0xffb22e); dirty=true;
  clearTimeout(CK.hlT); CK.hlT=setTimeout(()=>{ for(const m of L) m.color.setHex(0x2a1d0c); dirty=true; },650); };
/* C and H keys: js/enh/controls.js */
CK.hudToggle=function(){ if(!CK.on) return; setHud(!CK.hud); toast(CK.hud?'Head-up display on':'Head-up display off',1400); };
CK.recenter=function(){ CK.look=0; dirty=true; };
const prevMode=window.onModeChange;
window.onModeChange=(m,was)=>{ if(prevMode) prevMode(m,was); if(CK.on&&m!=='car'&&m!=='tractor'&&m!=='boat') leave(); else if(CK.on&&m!==was){ dispose(); } showPick(); };
const prevCar=window.onCarChange;
window.onCarChange=(k)=>{ if(prevCar) prevCar(k); showSeats(); if(CK.cab) { dispose(); if(CK.on) build(mode==='boat'?'boat':k); } };
const prevPow=window.onPowerChange;
window.onPowerChange=(...a)=>{ if(prevPow) prevPow(...a); applyShadows(); }; CK.shadows=applyShadows;
showPick();
})();
