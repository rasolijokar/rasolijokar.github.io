'use strict';
const checkIn=(()=>{
 const {situations,rate,ratings,outcomes}=speechJournal;
 const points=[6,10,18,28,12,32,56,78,42,24,48,68,100,76,32,54,80,58,34,18,26,44,24,10,4];
 $('voiceArt').innerHTML=points.map((h,i)=>'<path d="M'+(12+9*i)+' '+(57-h/2)+'v'+h+'"/>').join('');
 let file=null,src=null,job=null,metric='marks',focusRow=null;
 const status=t=>$('runNote').textContent=t;
 const progress=active=>{
   $('questions').disabled=$('diaryWeights').disabled=active;
   $('submitEntry').hidden=active;$('abortScoring').hidden=!active;
   $('onlyAnswers').hidden=true;
 };
 function stop(){
   job?.worker?.terminate();job=null;progress(false);status('')
 }
 function reset(){
   stop();file=null;$('takePlayback').pause();$('takePlayback').removeAttribute('src');$('takePlayback').hidden=true;
   if(src)URL.revokeObjectURL(src);src=null;
   $('modelNote').hidden=true;$('offlineWeights').open=false
 }
 $('abortScoring').onclick=()=>{stop();status('Analysis stopped. You can retry or close this window.');$('onlyAnswers').hidden=false};
 $('logBox').addEventListener('close',()=>{if(!$('logBox').open)reset()});
 window.addEventListener('pagehide',()=>{if($('logBox').open)$('logBox').close();reset()});
 $('journalPick').onclick=()=>{$('captureError').textContent='';$('journalFile').value='';$('journalFile').click()};
 $('journalFile').onchange=e=>{const f=e.target.files[0];if(f)window.startCheckIn(f);e.target.value=''};
 function attach(take){
   file=take;
   $('takePlayback').src=src=URL.createObjectURL(take);$('takePlayback').hidden=false;
   $('modelNote').hidden=false;$('formHeading').textContent='How did it feel?';
   $('recordSummary').textContent='Choose the situation. Skip any question you like.';
   $('submitEntry').textContent='Save & see results';$('situation').value=''
 }
 function fail(task,message){
   if(job!==task)return;
   stop();$('entryError').textContent=message;$('onlyAnswers').hidden=false;
   $('submitEntry').textContent='Retry analysis';
 }
 async function score(done){
   if(job||!file)return;
   const task=job={};progress(true);status('Preparing your recording…');$('takePlayback').pause();
   try{
     if(busy)throw Error('Wait for Analyze speech to finish, then try again.');
     const ctx=new OfflineAudioContext(1,16000,16000);
     const input=await ctx.decodeAudioData(await file.arrayBuffer());
     if(job!==task||!$('logBox').open)return;
     if(input.duration<3||input.duration>60.01)throw Error('Choose 3–60 seconds of English speech.');
     const pcm=new Float32Array(input.length);
     for(let c=0;c<input.numberOfChannels;c++){
       const channel=input.getChannelData(c);
       for(let i=0;i<pcm.length;i++)pcm[i]+=channel[i]/input.numberOfChannels;
     }
     const worker=task.worker=new Worker('analyze.mjs?v=64',{type:'module'});
     worker.onerror=()=>fail(task,'Could not start the model. Try a recent desktop browser.');
     worker.onmessage=({data})=>{
       if(job!==task||!$('logBox').open)return;
       if(data.msg)status(data.msg);
       if(data.error)return fail(task,/fetch|network|load failed/i.test(data.error)?'Download failed. Check your connection or choose a local model file above.':data.error);
       if(data.scores){
         const info=speechPatterns.summarize(data.scores,cuts);
         if(!info)return fail(task,'No speech could be scored. Try recording again in a quiet place.');
         stop();done(info)
       }
     };
     worker.postMessage({pcm,weights:[$('diaryWeights').files[0]||$('weights0').files[0]],detectionOnly:true},[pcm.buffer])
   }catch(err){fail(task,err.name==='EncodingError'?'Could not read this audio. Try a WAV file.':err.message||'Could not analyze this recording.')}
 }
 const fmt=v=>v.toFixed(1).replace(/\.0$/,'');
 const stamp=r=>r.date.replace('T',' · ');
 const pct=r=>r.n?fmt(rate(r,0))+'%':'–';
 function draw(all,toy,show){
   const records=all.slice().sort((a,b)=>a.date.localeCompare(b.date));
   const recent=records.at(-1),box=$('checkResult');
   $('captureError').textContent='';
   for(const id of ['recordPanel','captureNote','steps','importLog'])$(id).hidden=toy;
   $('steps').hidden=!!recent;$('recordPanel').classList.toggle('compact',!!recent);
   $('advancedLog').hidden=!recent;
   $('saveLog').hidden=toy||!recent&&!$('customWords').value.trim();
   $('summaryPrint').hidden=!recent;
   $('recordAction').textContent=recent?'Record another situation':'Record my voice';
   $('captureTitle').textContent=recent?'Add another recording':'Record a moment of speech';
   $('captureIntro').textContent=recent?'Try a different situation or revisit one you’ve recorded before.':'Speak for 3–60 seconds in English. Then choose the situation and describe how speaking felt.';
   box.hidden=!recent;box.replaceChildren();
   if(!recent){focusRow=null;metric='marks';return}
   const r=records.includes(focusRow)&&!toy?focusRow:recent;
   const values=Object.entries(ratings).filter(([k])=>r[k]!=null).map(([k,v])=>[v,r[k]+'/10']);
   if(r.message!=null)values.push(['Said what I wanted',outcomes[r.message]]);
   if(r.avoid!=null)values.push(['Changed or avoided words',r.avoid?'Yes':'No']);
   const summary=values.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('');
   const title=toy?'Example · fictional entries':r===recent?'Latest check-in':'Selected check-in';
   let html='<div class="nowRow"><div><div class="kicker">'+title+'</div><h2>'+situations[r.c]+'</h2><small>'+stamp(r)+'</small></div>';
   if(show&&r.n)html+='<div class="nowRate"><b>'+pct(r)+'</b><span>'+r.counts[0]+' of '+r.n+' three-second sections flagged</span></div>';
   html+='</div>';
   if(values.length)html+='<div class="answers">'+summary+'</div>';
   if(show&&r.n)html+='<details class="countsBreak"><summary>Which events did the model flag?</summary>'+names.map((n,i)=>'<div><span>'+n+'</span><b>'+r.counts[i+1]+' / '+r.n+'</b></div>').join('')+'<p>Each scored section lasts three seconds. Multiple flags can overlap. Interjections alone are excluded from the total.</p></details>';
   const choices=[...(show?[['marks','Flagged sections']]:[]),...Object.entries(ratings)].filter(([k])=>records.filter(a=>k==='marks'?a.n:a[k]!=null).length>1);
   if(choices.length){
     if(!choices.some(([k])=>k===metric))metric=choices[0][0];
     const marks=metric==='marks',unit=marks?'%':'/10';
     const usable=records.filter(a=>marks?a.n:a[metric]!=null),list=usable.slice(-6);
     const value=a=>marks?rate(a,0):a[metric];
     const [before,after]=list.slice(-2),diff=value(after)-value(before);
     const delta=diff===0?'No difference':(diff>0?'+':'−')+fmt(Math.abs(diff))+(marks?' percentage points':' points');
     html+='<div class="changePlot"><div class="row between"><h3>How it changed</h3><select aria-label="Chart measure" id="plotMeasure">'+choices.map(([k,v])=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+v+'</option>').join('')+'</select></div>';
     html+='<p class="changeTxt"><b>'+delta+'</b> · '+situations[before.c]+' → '+situations[after.c]+' (last two)</p>';
     html+='<div class="plotRows">'+list.map((a,i)=>'<div class="plotItem"><div><strong>'+situations[a.c]+'</strong><small>'+stamp(a)+'</small></div><div class="meterBar"><i style="width:'+Math.min(100,value(a)*(marks?1:10))+'%"></i></div><b>'+fmt(value(a))+unit+'</b></div>').join('')+'</div>';
     html+='<small>Oldest to newest · '+list.length+' of '+usable.length+' entries with this measure. '+(marks?'Each bar shows the share of scored three-second sections flagged.':'Each bar shows your rating from 0 to 10.')+'</small></div>'
   }else html+='<p class="secondHint">Add another recording or repeat a rating to see a chart here.</p>';
   if(show&&records.some(a=>a.n))html+='<p class="rateNote">Flags can be wrong, especially in short recordings. They describe sections of speech. They cannot tell you the number of stutters or your clinical severity.</p>';
   box.innerHTML=html;
   if($('plotMeasure'))$('plotMeasure').onchange=e=>{metric=e.target.value;draw(all,toy,show);$('plotMeasure').focus({preventScroll:true})}
 }
 return {draw,attach,score,reset,hasFile:()=>!!file,focus:r=>{focusRow=r;metric='marks'}}
})();
