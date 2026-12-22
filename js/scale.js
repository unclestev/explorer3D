/* Metres and degrees. The game works in metres as x = longitude * MLNG, y = latitude * MLAT. A degree of longitude shrinks away from the
   equator, so MLNG has to suit where you are: it was fixed at Yorkville's latitude, which made east-west distances 17% short in Miami, 20%
   long in London and 49% long in Oslo (code review 2026-12-21).
   MLNG follows your latitude in half-degree bands (about 35 miles north to south), so inside a band it is constant and stored positions stay
   put; the error at a band's edge is under 0.5% up to 48 degrees and 1% at 66. Yorkville sits in the middle of its band with exactly its old value.
   SCALE.fit(lat) is called at the start of every frame (js/game.js step). When the band changes it changes MLNG and tells everyone who keeps
   positions in metres: SCALE.on(r => ...) multiplies its stored x by r (new MLNG / old MLNG). Anything that keeps x = lng * MLNG between
   frames MUST register, or it ends up far away (x is about -9 million at Yorkville, so 0.5% is 40 km). Positions kept as lng/lat need nothing. */
const MLAT=111320;
const SCALE=(()=>{
  const HOME=41.64, BAND=.5, fns=[];
  const band=lat=>Math.max(-85,Math.min(85,HOME+BAND*Math.round((lat-HOME)/BAND)));
  const lng=lat=>MLAT*Math.cos(band(lat)*Math.PI/180);             // metres per degree of longitude in the band this latitude is in
  return {HOME,BAND,band,lng,lat:HOME,on(f){ fns.push(f); },
    fit(lat,busy){ if(!isFinite(lat)||Math.abs(lat-this.lat)<=BAND/2+(busy?.15:.02)) return false;   // busy: a background job is half done in the old metres, so wait for a quiet moment (about 14 km at most)
      // a little past the edge, so driving along one doesn't flip back and forth
      const to=band(lat); if(to===this.lat) return false;
      const was=MLNG; this.lat=to; MLNG=lng(lat); const r=MLNG/was;
      for(const f of fns){ try{ f(r); }catch(e){ console.warn('[scale]',e); } }
      return true; }};
})();
let MLNG=SCALE.lng(SCALE.HOME);
