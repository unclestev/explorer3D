/* Safe saving. The browser gives the game about 5 MB of storage. Saved map lookups (parking lots, golf courses, towers…) can
   fill it, and then every later save (progress, sports records, favourites, settings) used to fail without a word. This wraps
   localStorage.setItem once, for every module: when a save doesn't fit, the saved map lookups are thrown away (they are fetched
   again as needed) and the save is tried again. If it still doesn't fit you are told once, and the caller gets the same error
   as before. Loads before game.js. A module that saves a new kind of map lookup must add its key to CACHE. */
(()=>{
'use strict';
const CACHE=/^yd(Park\d*|Tw|Wp\d*|Cw\d+|Ds\d+|Fuel\d*|Apt\d*|Ent|RinkList|Drv|Bowl\d+|Fld\d+|Golf\d+|GolfL\d+|Range\d+|Hm\d+|Yhs\d+)(:|$)/;
let told=false;
function free(st){ let n=0; for(const k of Object.keys(st)) if(CACHE.test(k)){ st.removeItem(k); n++; } return n; }
try{
  const P=Storage.prototype, raw=P.setItem, LS=window.localStorage;
  P.setItem=function(k,v){
    try{ return raw.call(this,k,v); }
    catch(e){ if(this!==LS) throw e;
      if(free(LS)) try{ return raw.call(this,k,v); }catch(e2){ e=e2; }
      console.warn('storage full',k,e);
      if(!told&&!CACHE.test(k)&&typeof toast==='function'){ told=true; toast('⚠️ This browser\u2019s storage is full or switched off, so progress and settings may not be saved',5000); }
      throw e; } };
}catch(e){ console.warn('storage',e); }
window.STORE={isCache:k=>CACHE.test(k)};
})();
