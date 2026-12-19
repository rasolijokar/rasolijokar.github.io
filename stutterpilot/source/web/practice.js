"use strict";
(()=>{
let db,playing=null,index=0,answers=[],done=false,listened=false,epoch=0;
const url=id=>db.prefix+encodeURIComponent(id)+'.wav';
const stop=()=>{epoch++;if(playing){playing.pause();playing.onended?.();playing=null}};
window.addEventListener('hashchange',()=>{stop();if($('recBox').open)$('recBox').close()});
async function listen(id,button,after){
 const repeat=button.dataset.loading==='yes';
 stop();if(repeat)return;
 const token=epoch,old=button.innerHTML;
 button.dataset.loading='yes';button.innerHTML='Loading…';
 const reset=()=>{button.innerHTML=old;button.dataset.loading='no'};
 let src;
 try{
   const res=await fetch(url(id),{credentials:'omit',referrerPolicy:'no-referrer'});
   if(!res.ok)throw Error();
   const buf=await res.arrayBuffer();
   let digest=await crypto.subtle.digest('SHA-256',buf);
   if([...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('')!==db.hashes[id])throw Error();
   if(epoch!==token){reset();return}
   src=URL.createObjectURL(new Blob([buf],{type:'audio/wav'}));
   const player=new Audio(src);playing=player;
   player.onended=()=>{URL.revokeObjectURL(src);reset();if(epoch===token){playing=null;after?.()}};
   button.innerHTML='Stop';await player.play()
 }catch(e){
   if(src)URL.revokeObjectURL(src);reset();
   if(epoch===token){
     playing=null;button.innerHTML='Retry audio';
     let msg=button.parentElement.querySelector('.retry');
     if(!msg){msg=document.createElement('span');msg.className='retry meta';button.after(msg)}
     msg.textContent='Source unavailable or playback blocked. ';
     let a=document.createElement('a');a.href=url(id);a.target='_blank';a.rel='noreferrer';a.textContent='Open original ↗';msg.append(a)
   }
 }
}
function start(){
 if(!db)return;stop();index=0;answers=[];done=false;$('reveal').replaceChildren();question()
}
function question(){
 listened=false;let item=db.clips[index],votes=Array(5).fill(null);
 $('round').innerHTML='<div class="row between"><span class="eyebrow">CLIP '+(index+1)+' OF 10</span><span class="meta">English · 3 seconds</span></div><div class="steps">'+db.clips.map((x,i)=>'<i class="'+(i<index?'past':i===index?'now':'')+'"></i>').join('')+'</div><div class="row between qhead"><h2>What do you hear?</h2><button class="primary" id="hear">'+icon('play')+' Play clip</button></div><p>Choose one answer per row. Several events can occur together. Use “Unsure” when the audio is ambiguous.</p><div id="choices"></div><div class="row between"><span class="meta" id="answerState" role="status">Listen to the whole clip first.</span><button id="advance" class="primary" disabled>'+(index===9?'Reveal results':'Next clip →')+'</button></div><button id="skip">Audio unavailable? Skip this clip</button>';
 const update=()=>{
   let n=votes.filter(v=>v!==null).length;
   $('advance').disabled=!listened||n!==5;
   if(listened)$('answerState').textContent=n+' of 5 choices · Answers lock when you continue.'
 };
 $('hear').onclick=()=>listen(item.id,$('hear'),()=>{listened=true;update();$('hear').innerHTML=icon('play')+' Replay clip'});
 $('choices').innerHTML=names.map((n,k)=>'<div class="question"><div><b>'+n+'</b><p class="meta">'+notes[k]+'</p></div><div class="tabs" role="group" aria-label="'+n+'">'+['Yes','No','Unsure'].map(s=>'<button aria-pressed="false">'+s+'</button>').join('')+'</div></div>').join('');
 document.querySelectorAll('#choices .tabs').forEach((el,k)=>[...el.children].forEach((b,j)=>b.onclick=()=>{
    votes[k]=[1,0,-1][j];[...el.children].forEach(x=>x.setAttribute('aria-pressed',x===b));update()
 }));
 const go=val=>{stop();answers.push(val);if(++index===10){done=true;report()}else question();$('round').scrollIntoView({block:'start'})};
 $('advance').onclick=()=>{if(listened&&!votes.includes(null))go(votes)};
 $('skip').onclick=()=>go([-1,-1,-1,-1,-1])
}
function report(){
 let both=0,person=0,ai=0,n=0,pos=0,mp=0,yp=0;
 let details=db.clips.map((r,i)=>{
  let lines=names.map((label,j)=>{
   let v=answers[i][j],m=+(r.p[j]>=cuts[j]),h=+(r.v[j]>=2);
   if(v>=0){n++;both+=+(m===v);person+=+(h===v);ai+=+(m===h);if(h){pos++;yp+=v;mp+=m}}
   let show=t=>t===-1?'—':t?'Yes':'No';
   return [label,show(v),show(m)+' · '+r.p[j].toFixed(2),show(h)+' · '+r.v[j]+'/3']
  });
  return '<details class="panel explain"><summary>Clip '+(i+1)+' · '+answers[i].filter(q=>q>=0).length+' scored</summary><div class="row"><button data-replay="'+i+'">'+icon('play')+' Replay</button></div>'+table(['Event','You','Model · score','Listeners · votes'],lines)+'</details>'
 }).join('');
 const rate=k=>n?(100*k/n).toFixed(0)+'%':'—';
 $('round').innerHTML='<h2>Your listening round</h2><div class="meters">'+[['You vs. listeners',person],['AI vs. listeners',ai],['You vs. AI',both]].map(([s,k])=>'<div>'+s+'<strong>'+rate(k)+'</strong><small>'+k+' / '+n+' agreements</small></div>').join('')+'</div><p>Of 50 decisions, '+(50-n)+' were skipped or uncertain. All three comparisons use the same remaining decisions, including shared absences.</p><p>'+(pos?'Out of '+pos+' majority-positive events, you marked '+yp+' and the model marked '+mp+'.':'No majority-positive decisions were scorable.')+' This is a listening exercise, not a measure of clinical skill.</p><div class="row"><button id="again">Try again</button><a href="#results">See the full benchmark ↗</a></div>';
 $('reveal').innerHTML=details;$('again').onclick=start;
 document.querySelectorAll('[data-replay]').forEach(b=>b.onclick=()=>listen(db.clips[+b.dataset.replay].id,b))
}
function examples(){
 if(!db||!$('examples'))return;
 [...$('examples').children].forEach((e,i)=>{
   if(e.querySelector('button'))return;
   let b=document.createElement('button');b.innerHTML=icon('play')+' Hear original';b.onclick=()=>listen(db.examples[i],b);
   let row=document.createElement('div');row.className='row';row.append(b);e.prepend(row)
 })
}
window.addEventListener('auditReady',examples);
fetch('listen.json').then(r=>r.json()).then(d=>{db=d;start();examples()}).catch(()=>$('round').textContent='Could not load the exercise. Reload to try again.');
fetch('episode-check.json').then(r=>r.json()).then(d=>{
 const labels=['V3 · lab model','V4 · primary','V4 · sensitive','WavLM probe','HuBERT probe','wav2vec probe','All positive'];
 $('replication').innerHTML=panel('What happened on 100 other episodes?', '<p>Three clips per episode, outside the original detector partitions. V4 caught more blocks and raised more false alarms. These episodes come from the same podcast collection. Some voices may recur.</p>'+table(['Model','Macro-F1 · 95% CI','Blocks found / 29','False block flags'],['V3','V4','V4_screen','wavlm','hubert','base','positive'].map((k,i)=>{let r=d.methods[k];return [labels[i],scoreCI(r.f1.macro),r.block.tp,r.block.fp]}))+'<p>V4 minus V3 on these 300 clips was +0.035 [−0.015, 0.081]. This interval includes zero. V4 used extra training clips and different thresholds. The lab continues to use V3.</p>')+panel('Independent clinical study · Awaiting data','<p>Two listeners previously reviewed event presence in 64 clips. This provides no paired syllable counts. We plan to evaluate a syllable-based measure with two independent clinicians and an external set of speakers.</p><p>No external clinical result is available. Never enter patient audio on this site.</p><p><a href="#about">Clinical validation plan</a> · <a href="episode-check.json" download>Download the 300-clip results</a></p>')
});
})();
