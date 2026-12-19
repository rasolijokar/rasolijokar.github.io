// Exercise the actual on-device worker in Node 20+ with a synthetic script.
// node web/smoke.mjs /path/to/pytorch_model.bin /path/to/model.safetensors
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const load=k=>fs.readFileSync(k);
const take=k=>JSON.parse(load(k));
const ref=take('script.json'),raw=load('sample.wav');
const pcm=Float32Array.from(new Int16Array(raw.buffer,raw.byteOffset+44,240000),v=>v/32768);
globalThis.self=globalThis;
globalThis.fetch=async path=>{
  if(!['./runtime.gz','./vocab.json','./speech.onnx','./decode.onnx','./listen.onnx'].includes(path))throw Error('Unexpected request '+path);
  return new Response(load(path))
};
let done=false;
globalThis.postMessage=({msg,error,rows})=>{
 if(msg)console.log(msg);
 if(error)throw Error(error);
 if(rows){
   assert.equal(rows.length,ref.length);
   assert.ok(rows.every(r=>r.p?.length===5&&r.text&&r.pilot));
   const sample=rows.map(({p,text,pilot},i)=>({ref:ref[i],p,text,pilot}));
   console.log(sample.map(({text,pilot})=>({text,pilot})));
   if(process.argv.includes('--save'))fs.writeFileSync('sample.json',JSON.stringify(sample));
   else for(const [i,row] of take('sample.json').entries()){
    assert.equal(sample[i].text,row.text);
    assert.equal(sample[i].pilot,row.pilot);
    assert.ok(row.p.every((v,j)=>Math.abs(v-sample[i].p[j])<1e-4));
   }
   done=true;
 }
};
await import('./analyze.mjs');
await self.onmessage({data:{pcm,weights:process.argv.slice(2,4).map(path=>new Blob([load(path)]))}});
assert.ok(done);
