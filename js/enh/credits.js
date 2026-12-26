/* Map credits, kept out of the way.
   MapLibre's own credits bar sat at the bottom of the screen, opened wide on start and never folded away (the map
   isn't dragged, which is what normally collapses it). It's turned off in game.js; instead a small dim ⓘ sits at the
   end of the top-right buttons. Tapping it shows the credits of every map source in use (map style, terrain,
   satellite photos when on) in a small card that closes by itself after 8 s, or on any tap elsewhere. */
(()=>{
'use strict';
const {safe}=YD;
const bar=document.getElementById('zoom');
const btn=document.createElement('button'); btn.id='infoBtn'; btn.className='mini'; btn.textContent='i';
btn.title='Map credits'; btn.setAttribute('aria-label','Map credits');
const card=document.createElement('div'); card.id='credits'; card.setAttribute('role','note');
bar.appendChild(btn); document.body.appendChild(card);
let hideT=0;
/* Shown with the map credits. CC BY 4.0 wants the author, a link to the model, a link to the licence, and a note that it was changed. */
const MODEL=[
  '"Volvo WXLL Heil Front Load Refuse Truck" (<a href="https://sketchfab.com/3d-models/volvo-wxll-heil-front-load-refuse-truck-c999333c40c54b50ac2e33fefc3df62e">https://sketchfab.com/3d-models/volvo-wxll-heil-front-load-refuse-truck-c999333c40c54b50ac2e33fefc3df62e</a>) by Trashbulldogproductions is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; modified: logos, lettering, signs, plates and dumpsters removed, plain colours.',
  '"Garbage Truck" (<a href="https://sketchfab.com/3d-models/garbage-truck-abc7705b46bd4e9fa7a245ea15f9d89a">https://sketchfab.com/3d-models/garbage-truck-abc7705b46bd4e9fa7a245ea15f9d89a</a>) by iedalton is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; modified: lettering and drawn outlines removed.',
  '"John Deere R8" (<a href="https://sketchfab.com/3d-models/john-deere-r8-0a516a5a856d45219041d8c8a690e0fe">https://sketchfab.com/3d-models/john-deere-r8-0a516a5a856d45219041d8c8a690e0fe</a>) by socolouy is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; modified: scenery, lettering and logos removed, front wheels set straight',
  '"Bass Boat" (<a href="https://sketchfab.com/3d-models/bass-boat-147d601e20514b2a877cbf99005c4000">https://sketchfab.com/3d-models/bass-boat-147d601e20514b2a877cbf99005c4000</a>) by BoatUS Foundation is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; modified: registration removed, cut at the waterline, thinned',
  '"2020 Ford Explorer XLT" (<a href="https://sketchfab.com/3d-models/2020-ford-explorer-xlt-ba986f9f9c44426ca7d5e91831b2c98d">https://sketchfab.com/3d-models/2020-ford-explorer-xlt-ba986f9f9c44426ca7d5e91831b2c98d</a>) by blarg is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; changed (badges and plates removed, lighter, doors and trunk lid made to open).',
  '"2021 Cadillac Escalade" (<a href="https://sketchfab.com/3d-models/2021-cadillac-escalade-8330bdf5cbaf4e25a9031990ca8621de">https://sketchfab.com/3d-models/2021-cadillac-escalade-8330bdf5cbaf4e25a9031990ca8621de</a>) by David_Holiday is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; changed (crests and plates removed, repainted, lighter).',
  '"Ford Explorer ST" (<a href="https://sketchfab.com/3d-models/ford-explorer-st-a47d2d8c83b44d348329dba8f92d1adc">https://sketchfab.com/3d-models/ford-explorer-st-a47d2d8c83b44d348329dba8f92d1adc</a>) by David_Holiday is licensed under <a href="http://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; changed (badges and lettering removed, repainted).',
  '"2024 Ford F-150 Raptor R" (<a href="https://sketchfab.com/3d-models/2024-ford-f-150-raptor-r-9fbd01c5acfb45e7a7bbdf4c8e2c4aa8">https://sketchfab.com/3d-models/2024-ford-f-150-raptor-r-9fbd01c5acfb45e7a7bbdf4c8e2c4aa8</a>) by VTX is licensed under <a href="http://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>; changed (badges and lettering removed, repainted, lighter; the changed file is under the same licence).',
  '2021 Tesla Model Y by tonielpro520 (<a href="https://sketchfab.com/3d-models/2021-tesla-model-y-59e2ead369984b1a85c800ff6cf6789d">https://sketchfab.com/3d-models/2021-tesla-model-y-59e2ead369984b1a85c800ff6cf6789d</a>), licensed under CC BY 4.0 (<a href="https://creativecommons.org/licenses/by/4.0/">https://creativecommons.org/licenses/by/4.0/</a>), modified (badges removed, normals rebuilt)',
  '"2019 Lincoln Navigator" (<a href="https://skfb.ly/onW9v">https://skfb.ly/onW9v</a>) by David_Holiday is licensed under Creative Commons Attribution (<a href="http://creativecommons.org/licenses/by/4.0/">http://creativecommons.org/licenses/by/4.0/</a>). Modified: repainted silver, badges, lettering and number plates removed, parts reorganised.',
  '"Lincoln Navigator 2023" (<a href="https://sketchfab.com/3d-models/lincoln-navigator-2023-8f72b01824884c67bc9cfdf2d4dfe82b">https://sketchfab.com/3d-models/lincoln-navigator-2023-8f72b01824884c67bc9cfdf2d4dfe82b</a>) by mvp.blend is licensed under CC BY-SA 4.0 (<a href="https://creativecommons.org/licenses/by-sa/4.0/">https://creativecommons.org/licenses/by-sa/4.0/</a>). Modified: cabin replaced, badges and lettering removed, parts reorganised. The modified model (models/navigator-2023.glb) is shared under the same licence.',
  '"3D_Lincoln_Aviator_2020_model" (<a href="https://sketchfab.com/3d-models/3d-lincoln-aviator-2020-model-1e6ea063436946b69d2cb456fd35a2b9">https://sketchfab.com/3d-models/3d-lincoln-aviator-2020-model-1e6ea063436946b69d2cb456fd35a2b9</a>) by MattDoesBlender is licensed under CC BY-NC-SA 4.0 (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">https://creativecommons.org/licenses/by-nc-sa/4.0/</a>). Modified: badges and lettering removed, simplified, parts reorganised. The modified model (models/aviator.glb) is under the same licence.',
  '"1985 DeLorean DMC-12 Time Machine BTTF" (<a href="https://sketchfab.com/3d-models/1985-delorean-dmc-12-time-machine-bttf-c6d865257d344523be373f543323ae18">https://sketchfab.com/3d-models/1985-delorean-dmc-12-time-machine-bttf-c6d865257d344523be373f543323ae18</a>) by Ddiaz Design is licensed under CC BY-NC-SA 4.0 (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">https://creativecommons.org/licenses/by-nc-sa/4.0/</a>). Modified: badges and lettering removed, simplified, parts reorganised. The modified model (models/delorean.glb) is shared under the same licence, for non-commercial use.'
  ,'The cars in traffic and in showrooms are lighter copies of these models (interiors removed, repainted), under the same licences.'
  ,'The person is Microsoft Rocketbox Male_Adult_06, and the store greeter is Female_Adult_01 (<a href="https://github.com/microsoft/Microsoft-Rocketbox">https://github.com/microsoft/Microsoft-Rocketbox</a>), MIT License, Copyright (c) 2020 Microsoft. Changed: converted for the game, turned to face forward, and posed from their own joints. The licence text is in models/person/LICENSE.txt.'
];

function credits(){
  const out=[], seen=new Set();
  safe('credits',()=>{ for(const id of Object.keys(map.getStyle().sources||{})){
    const a=(map.getSource(id)||{}).attribution; if(!a) continue;
    for(const part of String(a).split(/\s*(?:\||<br\s*\/?>)\s*/)) if(part&&!seen.has(part)){ seen.add(part); out.push(part); } } });
  for(const part of window.CREDITS_EXTRA||[]) if(!seen.has(part)){ seen.add(part); out.push(part); }   // data that isn't a map source (js/enh/sky.js: stars, planets)
  for(const part of MODEL) if(!seen.has(part)){ seen.add(part); out.push(part); }   // the player models from Sketchfab (CC BY 4.0)
  return out.length?out:['© OpenStreetMap contributors'];
}
function open(){
  card.innerHTML=credits().map(c=>'<div>'+c+'</div>').join('');
  for(const a of card.querySelectorAll('a')){ a.target='_blank'; a.rel='noopener'; }
  const r=btn.getBoundingClientRect();
  card.style.top=Math.round(r.bottom+6)+'px'; card.style.right=Math.round(innerWidth-r.right)+'px';
  card.classList.add('on'); btn.classList.add('on');
  clearTimeout(hideT); hideT=setTimeout(close,8000);
}
function close(){ card.classList.remove('on'); btn.classList.remove('on'); clearTimeout(hideT); }
btn.addEventListener('click',e=>{ e.stopPropagation(); card.classList.contains('on')?close():open(); });
for(const t of ['pointerdown','click']) card.addEventListener(t,e=>e.stopPropagation());
document.addEventListener('pointerdown',e=>{ if(e.target!==btn&&card.classList.contains('on')) close(); });
})();
