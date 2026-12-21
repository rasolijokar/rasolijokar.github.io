"use strict";
(()=>{
let mode=0,cache=[],cutoff=null,job,masked=[],demoMasks=[],running=-1;
window.stopAt=t=>{cutoff=t};
window.clipEnd=()=>{if(cutoff!==null&&audio.currentTime>=cutoff-.012){let end=cutoff;cutoff=null;if(!loop){if(audio.currentTime>=end&&end%3===0)audio.currentTime=end-.012;audio.pause()}}};
audio.addEventListener('pause',()=>cutoff=null);
function frameAt(x,k){
 const a=new Float32Array(512);let sum=0;
 for(let i=0;i<512;i++){a[i]=x[k+i-256]||0;sum+=a[i]}
 for(let i=0;i<512;i++)a[i]-=sum/512;
 return a
}
function spectrum(x){
 let re=new Float64Array(512),im=new Float64Array(512);
 for(let i=0,j=0;i<512;i++){
   re[j]=x[i]*(.5-.5*Math.cos(2*Math.PI*i/511));
   let k=256;while(j&k){j^=k;k>>=1}j|=k
 }
 for(let n=2;n<=512;n*=2){
   let m=n/2;
   for(let j=0;j<m;j++){
     let c=Math.cos(-2*Math.PI*j/n),s=Math.sin(-2*Math.PI*j/n);
     for(let i=j;i<512;i+=n){
       let b=i+m,r=re[b]*c-im[b]*s,t=im[b]*c+re[b]*s;
       re[b]=re[i]-r;im[b]=im[i]-t;re[i]+=r;im[i]+=t
     }
   }
 }
 return Array.from(re.slice(0,256),(r,j)=>20*Math.log10(1e-8+Math.hypot(r,im[j])/128))
}
function pitch(x){
 let power=0;for(let a of x)power+=a*a;
 let level=10*Math.log10(Math.max(1e-10,power/x.length)),best=0,f=null;
 if(level>-55){
  const score=[];
  for(let lag=35;lag<=229;lag++){
   let ab=0,aa=0,bb=0;
   for(let j=0;j<512-lag;j+=2){let a=x[j],b=x[j+lag];ab+=a*b;aa+=a*a;bb+=b*b}
   score[lag]=ab/(Math.sqrt(aa*bb)+1e-12);
   if(lag>=37&&score[lag-1]>score[lag]&&score[lag-1]>=score[lag-2]&&score[lag-1]>.65&&score[lag-1]>best+.045){best=score[lag-1];f=16000/(lag-1)}
  }
 }
 return {level,f}
}
function plot(x,kind){
 let c=document.createElement('canvas');c.width=Math.min(1400,Math.ceil(x.length/160));c.height=256;
 let g=c.getContext('2d'),w=c.width,h=c.height;
 if(kind===1){
   let px=g.createImageData(w,h),pal=[[18,24,48],[39,43,97],[95,80,191],[79,192,204],[208,246,232],[255,209,112]];
   for(let i=0;i<w;i++){
     let spec=spectrum(frameAt(x,Math.floor(i*x.length/w)));
     for(let j=0;j<256;j++){
       let index=4*((255-j)*w+i),v=Math.max(0,Math.min(4.999,(spec[j]+90)/15)),a=Math.floor(v),f=v-a;
       for(let t=0;t<3;t++)px.data[index+t]=pal[a][t]*(1-f)+pal[a+1][t]*f;
       px.data[index+3]=255
     }
   }
   g.putImageData(px,0,0)
 }else{
   g.fillStyle='#191f39';g.fillRect(0,0,w,h);
   let values=Array.from({length:w},(_,i)=>pitch(frameAt(x,Math.floor(i*x.length/w))));
   for(let y of [40,96,152,208]){g.fillStyle='#334160';g.fillRect(0,y,w,1)}
   g.fillStyle='#66dfd4';g.strokeStyle='#c8bfff';g.lineWidth=3;g.beginPath();
   values.forEach(({level,f},i)=>{
     let y=244-232*Math.max(0,Math.min(1,(level+75)/75));
     if(!i)g.moveTo(i,y);else g.lineTo(i,y);
     if(f)g.fillRect(i,242-(f-70)*230/380,Math.max(w/500,1),6)
   });g.stroke()
 }
 return c
}
window.plotFeatures=(g,w,h)=>{
 $('legend').textContent=['Coral = marked window','0–8 kHz · Brighter = more energy','Mint 70–450 Hz · Lavender −75 to 0 dBFS'][mode];
 if(!mode)return false;
 cache[mode]??=plot(samples,mode);
 const {start,dur}=viewport(), scale=cache[mode].width*16000/samples.length;
 g.drawImage(cache[mode],start*scale,0,dur*scale,cache[mode].height,0,0,w,h);let step=w*3/dur;
 g.strokeStyle='#ffffff60';for(let i=1;i*step<w;i++)g.strokeRect(i*step,0,.5,h);
 g.strokeStyle='#fff';g.lineWidth=1.5;g.strokeRect((selected-start/3)*step+1,1,Math.min(w-(selected-start/3)*step,step)-2,h-2);
 let n=focused?3:Math.min(6,Math.ceil(dur/3));
 $('ticks').innerHTML=Array.from({length:n+1},(_,i)=>'<span>'+clock(start+i*dur/n)+'</span>').join('');
 return true
};
switcher('views',i=>{mode=i;draw()});
window.resetLab=()=>{cache=[];masked=[];cutoff=null;cancel();$('senseState').textContent='';mode=0;[...$('views').children].forEach((b,i)=>b.setAttribute('aria-pressed',!i))};
function cancel(){job?.terminate();job=null;running=-1}
$('outcome').innerHTML=names.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('');
$('outcome').value='3';
$('inspect').onclick=()=>{let b=$('sensitivity');b.hidden=!b.hidden;$('inspect').setAttribute('aria-expanded',!b.hidden);updateInspector();if(!b.hidden)b.scrollIntoView({block:'nearest'})};
window.updateInspector=()=>{
 $('track').disabled=busy||!rows.some(x=>x.p);
 if($('sensitivity').hidden)return;
 const col=+$('outcome').value,vals=(custom?masked:demoMasks)[selected],r=rows[selected];
 $('senseNote').textContent=r?.p?range(selected)+' · '+names[col]+' score '+r.p[col].toFixed(3)+(custom?'':' · Synthetic sample'):'Select a scored three-second window.';
 $('blocks').innerHTML='';
 $('explain').hidden=!!vals||!r?.p||!custom;
 $('explain').textContent=job?'Cancel check':'Check this window · 378 MB if uncached';
 $('explain').disabled=busy;
 if(!vals)return;
 let mx=Math.max(.001,...vals.map(v=>Math.abs(v[col])));
 vals.forEach((v,k)=>{
   let b=document.createElement('button'),a=v[col],t=3*selected+.3*k;
   b.title='Listen at '+t.toFixed(1)+' s · change '+a.toFixed(4);
   b.innerHTML='<span>'+(a>0?'+':'')+a.toFixed(3)+'</span><i style="--size:'+Math.max(1,Math.abs(a)*46/mx)+'%;--top:'+(a>=0?50-Math.abs(a)*46/mx:50)+'%;--bar:'+(a>=0?'#6554df':'#008579')+'"></i><small>'+t.toFixed(1)+'s</small>';
   b.onclick=()=>{loop=false;$('loop').setAttribute('aria-pressed','false');seek(t+.0001,true);cutoff=t+.30};
   $('blocks').append(b)
 })
};
$('outcome').onchange=updateInspector;
fetch('demo-mask.json').then(r=>r.json()).then(x=>{demoMasks=x;updateInspector()}).catch(()=>{$('senseState').textContent='Sample sensitivity unavailable. Please reload.'});
$('explain').onclick=()=>{
 if(job){cancel();$('senseState').textContent='Stopped';updateInspector();return}
 let i=selected;running=i;
 const done=msg=>{cancel();$('senseState').textContent=msg;updateInspector()};
 try{
 job=new Worker('analyze.mjs',{type:'module'});job.onerror=()=>done('Try a desktop browser with more memory.');
 job.onmessage=e=>{if(e.data.diff){masked[i]=e.data.diff;done('Checked '+range(i))}else if(e.data.error)done(e.data.error);else $('senseState').textContent=range(i)+' · '+e.data.msg};
 job.postMessage({explain:true,pcm:samples.slice(i*48000,(i+1)*48000),weights:[$('weights0').files[0]]});updateInspector()
 }catch{done('Web workers are unavailable.')}
};
// Microphone capture. Store only PCM in this tab and close every audio track on exit.
let stream,ctx,node,src,meterNode,parts,framesIn=0,timer,wav,previewURL,ticket=0;
function cleanup(){
 ++ticket;clearInterval(timer);
 if(node)node.onaudioprocess=null;
 node?.disconnect();src?.disconnect();meterNode?.disconnect();stream?.getTracks().forEach(t=>t.stop());ctx?.close().catch(()=>{});
 ctx=node=src=stream=meterNode=null;$('level').value=0
}
function discard(){
 cleanup();$('preview').pause();$('preview').removeAttribute('src');$('preview').hidden=true;
 if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;parts=[];wav=null
}
function pcmFile(data,n,rate){
 const a=new ArrayBuffer(44+2*n),v=new DataView(a);
 const ascii=(i,s)=>[...s].forEach((c,j)=>v.setUint8(i+j,c.charCodeAt(0)));
 const short=(i,j)=>v.setUint16(i,j,true),long=(i,j)=>v.setUint32(i,j,true);
 ascii(0,'RIFF');long(4,36+n*2);ascii(8,'WAVEfmt ');long(16,16);short(20,1);short(22,1);long(24,rate);long(28,rate*2);short(32,2);short(34,16);ascii(36,'data');long(40,n*2);
 let p=0;for(let x of data)for(let y of x)if(p<n)v.setInt16(44+2*p++,Math.max(-1,Math.min(1,y))*32767,true);
 return new File([a],'Voice sample.wav',{type:'audio/wav'})
}
let fromDiary=false;
$('mic').onclick=()=>startCapture(false);
$('journalMic').onclick=()=>startCapture(true);
function startCapture(diary){
 fromDiary=diary;
 $('recSituation').parentElement.hidden=diary;
 $('recBox').classList.toggle('fromDiary',diary);
 $('recBox').querySelector('h2').textContent=diary?'Record your voice':'Record English speech';
 audio.pause();discard();$('recSituation').value='';$('recBox').showModal();$('recClock').textContent='00:00';$('begin').hidden=false;$('begin').disabled=false;$('begin').textContent='Start recording';$('useRec').hidden=$('finish').hidden=true;
 $('recState').textContent='Record for 3 to 60 seconds. Listen back before running the model.';if(diary)$('begin').click()
};
$('recBox').onclose=discard;
window.addEventListener('pagehide',discard);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('recBox').open)$('recBox').close()});
$('begin').onclick=async()=>{
 discard();const req=ticket;framesIn=0;$('begin').disabled=true;$('useRec').hidden=true;
 try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone access is unavailable here. Choose a file instead.');
   ctx=new AudioContext();await ctx.resume();if(ticket!==req)return;
   $('recState').textContent='Waiting for microphone permission…';
   let live=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
   if(ticket!==req||!$('recBox').open){live.getTracks().forEach(t=>t.stop());return}
   stream=live;let rate=ctx.sampleRate;
   src=ctx.createMediaStreamSource(stream);node=ctx.createScriptProcessor(4096,1,1);meterNode=ctx.createGain();meterNode.gain.value=0;
   node.onaudioprocess=e=>{
     let a=e.inputBuffer.getChannelData(0).slice();parts.push(a);framesIn+=a.length;
     $('level').value=Math.min(1,Math.sqrt(a.reduce((s,b)=>s+b*b,0)/a.length)*8);
     $('recClock').textContent=clock(framesIn/rate);
     if(framesIn>=rate*60)$('finish').click()
   };
   src.connect(node);node.connect(meterNode);meterNode.connect(ctx.destination);
   $('begin').hidden=true;$('finish').hidden=false;$('recState').textContent='Recording · Maximum 60 seconds. Closing discards the recording.';
   timer=setInterval(()=>{if(!stream.active){$('finish').click()}},500)
 }catch(e){if(req!==ticket)return;cleanup();$('begin').disabled=false;$('recState').textContent=e.name==='NotAllowedError'?'Microphone access was declined. You can choose an existing audio file.':'Microphone unavailable. Try Choose audio.'}
};
$('finish').onclick=()=>{
 if(!ctx)return;let rate=ctx.sampleRate;cleanup();$('begin').disabled=false;$('begin').hidden=false;$('begin').textContent='Record again';$('finish').hidden=true;
 if(framesIn<rate*3){$('recState').textContent='That sample was shorter than 3 seconds. Try again.';parts=[];return}
 wav=pcmFile(parts,Math.min(framesIn,60*rate),rate);parts=[];
 if(fromDiary){let take=wav;$('recBox').close();window.startCheckIn(take);return}
 previewURL=URL.createObjectURL(wav);$('preview').src=previewURL;$('preview').hidden=false;
 $('recState').textContent='Listen back. Use recording opens the analysis options.';$('useRec').hidden=false
};
$('useRec').onclick=()=>{let copy=wav;$('recBox').close();$('pick').click();$('fileSituation').value=$('recSituation').value;choose(copy)};
})();
