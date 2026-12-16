/* Packs a .glb that may not be offered as a plain download (its licence): gzip, then AES-256-GCM, into a .bin that
   window.loadGLB (js/game.js) unlocks as the game loads it. The key is in the game's code, so this stops casual
   downloading, not a determined person.   node tools/pack-model.js models/model-x.glb models/model-x-cabin.glb
   Removes the .glb after writing the .bin. */
const fs=require('fs'), zlib=require('zlib'), crypto=require('crypto'), path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../js/game.js'),'utf8'), m=/const PACKKEY='([0-9a-f]{64})'/.exec(src);
if(!m) throw new Error('PACKKEY not found in js/game.js');
for(const f of process.argv.slice(2)){
  const iv=crypto.randomBytes(12), c=crypto.createCipheriv('aes-256-gcm',Buffer.from(m[1],'hex'),iv);
  const out=f.replace(/\.glb$/,'.bin'), body=Buffer.concat([iv,c.update(zlib.gzipSync(fs.readFileSync(f),{level:9})),c.final(),c.getAuthTag()]);
  fs.writeFileSync(out,body); fs.unlinkSync(f); console.log(out,(body.length/1e6).toFixed(2),'MB');
}
