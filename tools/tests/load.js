/* Runs the game's own files in a small pretend page, so tests use the real code. page(extra) -> a context; load(ctx,'js/x.js',…) */
const fs=require('fs'), vm=require('vm'), path=require('path'), ROOT=path.join(__dirname,'..','..');
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
/* localStorage with a size limit, like a browser's */
function storage(limit=5e6){ class Storage{
    getItem(k){ return Object.prototype.hasOwnProperty.call(this,k)?this[k]:null; }
    setItem(k,v){ v=String(v); let n=k.length+v.length; for(const q of Object.keys(this)) if(q!==k) n+=q.length+this[q].length; if(n>Storage.limit){ const e=new Error('full'); e.name='QuotaExceededError'; throw e; }
      Object.defineProperty(this,k,{value:v,enumerable:true,configurable:true,writable:true}); }
    removeItem(k){ delete this[k]; } }
  Storage.limit=limit; return {Storage,localStorage:new Storage()}; }
function page(extra){ const st=storage(), clock={t:0}, quiet=()=>{};
  const el=()=>({classList:{toggle:quiet,add:quiet,remove:quiet,contains:()=>false},style:{setProperty:quiet},children:[],addEventListener:quiet,setAttribute:quiet,getAttribute:()=>null,querySelectorAll:()=>[],textContent:''});
  const c=Object.assign({console,Storage:st.Storage,localStorage:st.localStorage,clock,performance:{now:()=>clock.t},
    setInterval:quiet,setTimeout:quiet,clearTimeout:quiet,addEventListener:quiet,toasts:[],
    document:{getElementById:()=>null,querySelectorAll:()=>[],createElement:el,addEventListener:quiet,body:el(),documentElement:el(),hidden:false},
    MutationObserver:class{observe(){}},matchMedia:()=>({matches:false,addEventListener:quiet}),innerHeight:800,innerWidth:1200,location:{search:''},navigator:{}},extra);
  c.toast=m=>c.toasts.push(m); c.window=c; vm.createContext(c); return c; }
const load=(c,...fs)=>{ for(const f of fs) vm.runInContext(read(f),c,{filename:f}); return c; };
/* the same, with some of the page's names handed over as plain variables: looking names up in the pretend page is ~10x slower */
const loadFast=(c,f,names)=>{ vm.runInContext('(function('+names+'){'+read(f)+'\n})',c,{filename:f})(...names.split(',').map(n=>c[n])); return c; };
const run=(c,code)=>vm.runInContext(code,c);
module.exports={page,load,loadFast,run,read,storage,ROOT};
