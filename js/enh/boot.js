/* Starts every enhancement module once the map style is ready. Load this last. */
(()=>{
'use strict';
const {ENH,inits,ticks,safe}=YD;
function boot(){
  if(ENH.booted) return; ENH.booted=true;
  for(const f of inits) safe(f.name||'init',f);
  // background jobs: every job runs 2.5x less often on Low graphics (1.5x on Medium), and nothing runs while the page is hidden
  /* one cycle never spends more than a budget of ms on jobs (Low 8, Medium 16, High unlimited): when a job runs long, the jobs
     still due wait for the next cycle, and the cycle starts one job further along each time so none starves */
  let rot=0, due=0;
  const run=()=>{ const awake=!document.hidden&&!(window.PORTAL&&PORTAL.open);
    if(awake) YD.pump(Q3(5,7,10)*(performance.now()<45000?2:1));     // long jobs, a slice at a time (core.js job); larger slices while the game is still loading
    if(awake&&performance.now()>=due){ const now=performance.now(), f=Q3(2.5,1.5,1), budget=Q3(8,16,1e9), n=ticks.length; rot=(rot+1)%(n||1);
      for(let i=0;i<n;i++){ const t=ticks[(i+rot)%n];
        if(now-t.t>=t.ms*f){ t.t=now; safe(t.fn.name||'tick',t.fn); if(performance.now()-now>budget) break; } }
      due=performance.now()+(POWER?245:95); }
    setTimeout(run,awake&&YD.jobs.size?20:POWER?250:100); };
  run();
}
// start once js/game.js has set the map up (styleReady). Polled as well as on 'load': on a slow start the map's 'load' could
// fire before this file ran while map.loaded() was still false (tiles pending), and then nothing ever started (2026-11-23)
const go=()=>{ if(ENH.booted) return; if(typeof styleReady!=='undefined'&&styleReady) boot(); else setTimeout(go,250); };
map.once('load',()=>setTimeout(go,0)); go();
})();
