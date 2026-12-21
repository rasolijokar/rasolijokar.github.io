'use strict';
(()=>{
// Each excerpt is a 3-second PCM slice from the bundled 16 kHz mono demo.
let player=null,index=0,answers=[],items=[];
function stop(){
 if(player){player.pause();player.onended=null;URL.revokeObjectURL(player.src);player=null}
 document.querySelectorAll('#challenge [data-playing]').forEach(b=>{b.textContent=b.dataset.playing;delete b.dataset.playing})
}
window.addEventListener('hashchange',()=>{stop();if($('recBox').open)$('recBox').close()});
function play(i,b){
 const repeat=b.hasAttribute('data-playing');stop();if(repeat)return;
 b.dataset.playing=b.textContent;b.textContent='Stop';
 const a=new Audio(URL.createObjectURL(items[i].audio));player=a;
 a.onended=stop;
 a.play().catch(()=>{if(player===a){stop();b.textContent='Retry playback'}})
}
function start(){stop();index=0;answers=[];$('reveal').replaceChildren();question()}
function question(){
 let votes=[null,null];
 $('round').innerHTML='<div class="kicker">Excerpt '+(index+1)+' of '+items.length+' · '+range(index)+'</div><div class="row between qhead"><h2>What do you hear?</h2><button class="primary" id="hear">Play excerpt</button></div><p>Choose one response per row. Compare with the script and the detector at the end.</p><div id="choices"></div><div class="row between"><button id="skip">Skip excerpt</button><button id="advance" class="primary" disabled>'+(index===items.length-1?'Compare with script':'Next excerpt →')+'</button></div>';
 $('hear').onclick=()=>play(index,$('hear'));
 $('choices').innerHTML=[3,4].map(k=>'<div class="question"><div><b>'+names[k]+'</b><p class="meta">'+notes[k]+'</p></div><div class="tabs" role="group" aria-label="'+names[k]+'">'+['Yes','No','Unsure'].map(v=>'<button aria-pressed="false">'+v+'</button>').join('')+'</div></div>').join('');
 document.querySelectorAll('#choices .tabs').forEach((group,k)=>[...group.children].forEach(b=>b.onclick=()=>{
   votes[k]=b.textContent;[...group.children].forEach(x=>x.setAttribute('aria-pressed',x===b));$('advance').disabled=votes.includes(null)
 }));
 function next(v){stop();answers.push(v);if(++index===items.length)report();else{question();$('hear').focus()}}
 $('advance').onclick=()=>next(votes);$('skip').onclick=()=>next(['Skipped','Skipped'])
}
function report(){
 $('round').innerHTML='<h2>How did your observations compare?</h2><p>Compare what you heard with the script and the detector. The script describes the intended words. It is not a human rating of the audio.</p><button id="again">Listen again</button>';
 $('reveal').innerHTML=items.map((r,i)=>panel('Excerpt '+(i+1)+' · '+range(i),'<p>'+safe(r.ref)+'</p><button data-replay="'+i+'">Replay excerpt '+(i+1)+'</button>'+table(['Event','Your observation','In script','Model mark'],[3,4].map((k,j)=>[names[k],answers[i][j],r.intended[j]?'Yes':'No',r.p[k]>=cuts[k]?'Yes':'No'])))).join('');
 document.querySelectorAll('[data-replay]').forEach(b=>b.onclick=()=>play(+b.dataset.replay,b));
 $('again').onclick=()=>{start();$('hear').focus()};$('again').focus()
}
Promise.all([fetch('sample.json').then(r=>r.json()),fetch('sample.wav').then(r=>r.arrayBuffer())]).then(([rows,wav])=>{
 if(rows.length!==5||wav.byteLength!==44+5*96000)throw Error();
 const header=wav.slice(0,44),view=new DataView(header);
 view.setUint32(4,96036,true);view.setUint32(40,96000,true);
 items=rows.map((r,i)=>({...r,intended:[i===0||i===3,i===1||i===4],audio:new Blob([header,wav.slice(44+i*96000,44+(i+1)*96000)],{type:'audio/wav'})}));
 start()
}).catch(()=>$('round').textContent='Could not load the synthetic example. Reload to try again.');

fetch('episode-check.json').then(r=>r.json()).then(d=>{
 const labels=['V3 · lab model','V4 · primary','V4 · sensitive','WavLM probe','HuBERT probe','wav2vec probe','All positive'];
 $('replication').innerHTML=panel('What happened on 100 other episodes?', '<p>Three clips per episode, outside the original detector partitions. V4 caught more blocks and raised more false alarms. These episodes come from the same podcast collection. Some voices may recur.</p>'+table(['Model','Macro-F1 · 95% CI','Blocks found / 29','False block marks'],['V3','V4','V4_screen','wavlm','hubert','base','positive'].map((k,i)=>{let r=d.methods[k];return [labels[i],scoreCI(r.f1.macro),r.block.tp,r.block.fp]}))+'<p>V4 minus V3 on these 300 clips was +0.035 [−0.015, 0.081]. This interval includes zero. V4 used extra training clips and different thresholds. The lab continues to use V3.</p>')+panel('Independent clinical study · Awaiting data','<p>We plan to evaluate a syllable-based measure with two independent clinicians and an external set of speakers.</p><p>No external clinical result is available. Never enter patient audio on this site.</p><p><a href="#about">Clinical validation plan</a> · <a href="episode-check.json" download>Download the 300-clip results</a></p>')
});
})();
