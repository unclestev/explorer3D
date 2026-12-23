/* Error overlay: shows script and promise errors on screen (phones have no console). */
(function(){
  function show(m){var d=document.getElementById('dbg');if(!d){d=document.createElement('pre');d.id='dbg';
    d.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;max-height:40%;overflow:auto;z-index:9999;margin:0;padding:10px;background:#7f1d1d;color:#fff;font:12px monospace;white-space:pre-wrap;border-radius:8px';
    document.body.appendChild(d);} d.textContent+=m+"\n";}
  var seenE={}, nE=0, gfx=0;
  /* the browser refused to start WebGL (a crashed graphics driver or a context-loss block): one plain message instead of a wall of red errors that all follow from it */
  function gfxBlocked(m){ if(gfx) return true; if(!/Failed to initialize WebGL|webglcontextcreationerror|Web page caused context loss|Could not compile (fragment|vertex) shader|Could not link program/.test(String(m))) return false; gfx=1;
    var d=document.getElementById('dbg'); if(d) d.remove();
    var b=document.createElement('div'); b.style.cssText='position:fixed;left:0;right:0;top:0;bottom:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#0b1d4a;color:#fff;font:16px system-ui,sans-serif;padding:20px;text-align:center';
    b.innerHTML='<div style="max-width:460px"><div style="font-size:22px;font-weight:700;margin-bottom:10px">Your browser blocked the graphics</div><div style="margin-bottom:14px;line-height:1.4">The game could not start 3D graphics. This is the browser or graphics driver, not the game. Close every window of this app and your browser, then open it again. If it still fails, restart the computer.</div><button style="font:inherit;padding:10px 18px;border-radius:8px;border:0;background:#fff;color:#0b1d4a;font-weight:700" onclick="location.reload()">Try again</button></div>';
    document.body.appendChild(b); return true; }
  function once(m){ if(window.YD_HALT) return; if(gfxBlocked(m)) return; /* the page is reloading because js/game.js didn't load (index.html) */ var k=String(m).slice(0,80); if(seenE[k]||nE>=8) return; seenE[k]=1; nE++; show(m); }
  window.addEventListener('error',function(e){
    // bare cross-origin "Script error." carries no file/line/stack: log it, don't show a useless box
    if(e.message==='Script error.' && !e.filename && !e.lineno && !e.error){ console.warn('Opaque cross-origin "Script error." (no details available)',e); return; }
    once('ERROR: '+e.message+(e.filename?' @ '+e.filename.split('/').slice(-3).join('/')+':'+e.lineno+':'+e.colno:'')+(e.message==='Script error.'?' (hidden by the browser: it came from a library on another domain; check the console for details)':'')+(e.lineno?' (line '+e.lineno+')':'')+(e.error&&e.error.stack?'\n'+e.error.stack.split('\n').slice(0,5).join('\n'):''));});
  window.addEventListener('unhandledrejection',function(e){once('PROMISE: '+(e.reason&&e.reason.message||e.reason));});
  window.addEventListener('load',function(){
    if(typeof maplibregl==='undefined')show('MapLibre failed to load from jsdelivr and unpkg. Check your network or ad blocker.');
    if(typeof THREE==='undefined')show('Three.js failed to load from cdnjs.cloudflare.com');
  });
})();
