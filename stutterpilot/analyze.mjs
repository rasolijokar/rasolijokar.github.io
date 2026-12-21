import * as ort from './ort.wasm.min.mjs';
ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
const urls=[
 ['https://huggingface.co/microsoft/wavlm-base-plus/resolve/main/pytorch_model.bin','3bb273a6ace99408b50cfc81afdbb7ef2de02da2eab0234e18db608ce692fe51','WavLM',377617425],
 ['https://huggingface.co/openai/whisper-base/resolve/main/model.safetensors','07cadb9f25677c8d50df603e66a98fbd842cce45047139baeb16e6219a1e807b','Whisper',290403936]];
function status(msg){postMessage({msg})}
let local;async function weights(n){
 const [url,hash,name,size]=urls[n];status('Loading '+name+' weights…');
 let cache;try{cache=await caches.open('sp-open-models-v1')}catch{}
 let r=local[n]?new Response(local[n]):await cache?.match(url),hit=!!r;
 if(!r)r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error('Could not load '+name+' weights. Check access to Hugging Face.');
 let data=new Uint8Array(size),pos=0,t=0,stream=r.body.getReader();
 while(true){let {value,done}=await stream.read();if(done)break;data.set(value,pos);pos+=value.length;
 if(pos-t>4096000){status((hit?'Reading ':'Downloading ')+name+' · '+Math.round(pos/size*100)+'%');t=pos}}
 if(pos!==size||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join('')!==hash)throw Error('The '+name+' weights changed or did not download completely. No scores generated.');
 if(!hit&&cache)try{await cache.put(url,new Response(data))}catch{}
 return data
}
const session=async(n,path,data)=>ort.InferenceSession.create('./'+n+'.onnx',{executionProviders:['wasm'],externalData:[{path,data}]});
self.onmessage=async e=>{
 try{
 const runtime=await fetch('./runtime.gz');
 if(!runtime.ok)throw Error('Could not download the inference runtime. Reload and try again.');
 let bytes=new Uint8Array(await runtime.arrayBuffer());
 if(bytes[0]===31&&bytes[1]===139){
   if(!globalThis.DecompressionStream)throw Error('Use a recent desktop browser for local analysis.');
   bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 }
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(sha!=='06b3f98e5aa2fffec1e3ac57a48bf1073828c6624e14d210750bc596c2e35d65')throw Error('The inference runtime checksum did not match.');
 ort.env.wasm.wasmBinary=bytes;
 local=e.data.weights;let pcm=e.data.pcm,rows=[],count=Math.floor(pcm.length/48000);
 let feed=i=>({audio:new ort.Tensor('float32',pcm.slice(i*48000,(i+1)*48000),[1,48000])});
 let detector=await session('speech','weights.bin',await weights(0));
 if(e.data.explain){
    let raw=feed(0).audio.data, measure=async x=>Array.from((await detector.run({audio:new ort.Tensor('float32',x,[1,48000])})).events.data);
    let full=await measure(raw),diff=[];
    for(let k=0;k<10;k++){
      status('Checking slice '+(k+1)+' of 10');
      let x=raw.slice();x.fill(0,k*4800,(k+1)*4800);
      let masked=await measure(x);diff.push(full.map((v,j)=>v-masked[j]));
    }
    await detector.release();postMessage({diff});return
 }
 for(let i=0;i<count;i++){
   status('Checking window '+(i+1)+' of '+count);
   let f=feed(i),x=f.audio.data,mu=x.reduce((a,b)=>a+b,0)/x.length,silent=Math.sqrt(x.reduce((a,b)=>a+(b-mu)**2,0)/x.length)<1/32768;
   let p=silent?null:Array.from((await detector.run(f)).events.data);
   rows.push({p,text:'',silent});
 }
 await detector.release();detector=null;
 postMessage({scores:rows});
 if(e.data.detectionOnly)return;
 let b=await weights(1),encoder=await session('listen','whisper.bin',b),decoder=await session('decode','whisper.bin',b);b=null;
 let {lex,skip}=await (await fetch('./vocab.json')).json();
 for(let i=0;i<count;i++){
   if(rows[i].silent)continue;
   status('Drafting transcript · '+(i+1)+' of '+count);
   const {kv}=await encoder.run(feed(i));
   for(const setting of [1,0]){
   let adapt=new ort.Tensor('float32',Float32Array.of(setting),[1]);let ids=[50258,50259,50359,50363];
   for(let j=0;j<48;j++){
     const {scores}=await decoder.run({tokens:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[ids.length]),kv,adapt});
     let v=scores.data;for(let q of skip)v[q]=-Infinity;if(j===0)v[220]=v[50257]=-Infinity;
     let best=0;for(let k=1;k<v.length;k++)if(v[k]>v[best])best=k;
     scores.dispose();if(best>=50257)break;ids.push(best)
   }
   rows[i][setting?'pilot':'text']=ids.slice(4).map(k=>lex[k]).join('').trim();
   adapt.dispose();postMessage({partial:{index:i,text:rows[i].text,pilot:rows[i].pilot}})
   }
   kv.dispose()
 }
 await encoder.release();await decoder.release();postMessage({rows})
 }catch(err){postMessage({error:err.message||'Analysis could not finish.'})}
}
