/* PlayStation 3, 4 and 5 controllers (owner 2026-12-31: "add support for PS3, PS4, PS5 controllers").
   They drive with the same layout as any other controller ('pad' in controls.js); this file
   1. knows them by their USB numbers or name: kind(id) → 'ps3' | 'ps4' | 'ps5' | null;
   2. puts one the browser hands over unsorted (mapping '': a PS3 pad in Chrome, a PS5 pad in Firefox before 153) into the standard
      order: std(g). Without that it looked like a steering wheel. Button orders: Chromium's gamepad_standard_mappings_win.cc and
      Firefox's GamepadRemapping.cpp;
   3. names the buttons: now() = the look the Controls screen and hints use. Tools such as DS4Windows and DsHidMini present the pad as
      an Xbox one, so the look can also be picked there (ydPadLook).
   window.PSPAD = {kind, std, now, look(k), names(k), KINDS} */
(()=>{
'use strict';
const KEY='ydPadLook', KINDS={xbox:'Xbox',ps3:'PS3',ps4:'PS4',ps5:'PS5'};
const ID={'0268':'ps3','05c4':'ps4','09cc':'ps4','0ba0':'ps4','0ce6':'ps5','0df2':'ps5'};
let look=null; try{ look=localStorage.getItem(KEY); }catch(e){} if(!KINDS[look]) look=null;
const memo={};
function find(id){ if(/wheel|racing|driving force|stick(?!er)/i.test(id)) return null;
  const m=/054c\W+(?:product:\s*)?([0-9a-f]{4})/i.exec(id); if(m&&ID[m[1].toLowerCase()]) return ID[m[1].toLowerCase()];
  return /dualsense/i.test(id)?'ps5':/dualshock\s*4/i.test(id)?'ps4':/playstation\W*r?\W*3|dualshock\s*3|sixaxis/i.test(id)?'ps3':null; }
const kind=id=>{ id=id||''; return id in memo?memo[id]:memo[id]=find(id); };
/* raw button number of each standard button */
const RAW={ps3:[14,13,15,12,10,11,8,9,0,3,1,2,4,6,7,5,16], ps4:[1,2,0,3,4,5,6,7,8,9,10,11,-1,-1,-1,-1,12,13]};
const seen={};                                                      /* an axis nobody has touched yet reads 0, which would be half a trigger or a pressed D-pad */
const B=v=>({pressed:v>.1,touched:v>0,value:v});
function std(g){ const k=g&&g.mapping!=='standard'&&kind(g.id); if(!k) return g;
  const map=RAW[k]||RAW.ps4, b=g.buttons||[], a=g.axes||[], on=i=>b[i]?(+b[i].value||(b[i].pressed?1:0)):0, out=map.map(i=>B(on(i)));
  if(k!=='ps3'){ const s=seen[g.id]=seen[g.id]||{};
    for(const [i,ax] of [[6,3],[7,4]]){ if(a[ax]) s[ax]=1; if(s[ax]&&a[ax]!=null) out[i]=B(Math.max(0,Math.min(1,(a[ax]+1)/2))); }
    const h=a[9]; if(Math.abs(h)>1.05) s.hat=1;
    if(s.hat&&h>=-1.05&&h<=1.05){ const q=(Math.round((h+1)*3.5)&7)*Math.PI/4, x=Math.round(Math.sin(q)), y=Math.round(Math.cos(q)); out[12]=B(y>0?1:0); out[13]=B(y<0?1:0); out[14]=B(x<0?1:0); out[15]=B(x>0?1:0); } }
  return {id:g.id,index:g.index,connected:g.connected,mapping:'standard',timestamp:g.timestamp,buttons:out,axes:[a[0]||0,a[1]||0,a[2]||0,a[5]||0]}; }
/* the pad plugged in; a real PlayStation one always shows as itself */
const here=()=>{ try{ for(const g of navigator.getGamepads?navigator.getGamepads():[]) if(g&&g.connected){ const k=kind(g.id); if(k) return k; } }catch(e){} return null; };
const names=k=>['✕','○','◻','△','L1','R1','L2','R2',{ps3:'Select',ps4:'Share'}[k]||'Create',k==='ps3'?'Start':'Options ≡','L3 (left stick click)','R3 (right stick click)','D-pad up','D-pad down','D-pad left','D-pad right','PS','Touchpad'];
const NAMES={ps3:names('ps3'),ps4:names('ps4'),ps5:names('ps5')};
window.PSPAD={KINDS,kind,std,here,now:()=>here()||look||'xbox',names:k=>NAMES[k]||null,
  look(k){ look=KINDS[k]?k:null; try{ if(look) localStorage.setItem(KEY,look); else localStorage.removeItem(KEY); }catch(e){} }};
})();
