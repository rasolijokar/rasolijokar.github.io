'use strict';
const checkIn=(()=>{
 const {situations,rate,canCompare,ratings,outcomes}=speechJournal;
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
 function sections(r){
   const windows=speechPatterns.timeline(r);
   const detail=names.map((name,i)=>{
     const k=r.counts[i+1];
     return '<div><span>'+name+'</span><span class="typeDots" aria-hidden="true">'+Array.from({length:r.n},(_,j)=>'<i'+(j<k?' class="hit"':'')+'></i>').join('')+'</span><b>'+k+' / '+r.n+'</b></div>'
   }).join('');
   let strip='';
   if(windows){
     const match=windows.findIndex(f=>f?.slice(0,4).some(Boolean));
     const filler=windows.findIndex(f=>f?.[4]);
     const first=match>=0?match:filler>=0?filler:windows.findIndex(Boolean);
     const cells=windows.map((f,i)=>{
       const hit=f?.slice(0,4).some(Boolean);
       const range=i*3+'–'+(i+1)*3+' s';
       const info=!f?'Unscored':names.filter((_,j)=>f[j]).join(' · ')||'No flags';
       const label=range+' · '+info;
       return '<button type="button" class="'+(!f?'skip':hit?'hit':f[4]?'filler':'clear')+'" aria-pressed="'+(i===first)+'" aria-label="'+label+'" title="'+label+'"><span>'+(hit?'◆ ':!f?'– ':f[4]?'◇ ':'')+range+'</span></button>'
     });
     strip='<div class="sectionMap"><div class="mapHead"><b>Recording timeline</b><small>Select a 3-second section for details</small></div><div class="sectionTiles">'+cells.join('')+'</div><div class="tileInfo" aria-live="polite"></div></div>'
   }
   if(windows&&windows.length>1){
     const key=[r.counts[0]?'◆ Flagged':'',windows.some(f=>f?.[4]&&!f.slice(0,4).some(Boolean))?'◇ Interjection only':'',windows.includes(null)?'– Unscored':''].filter(Boolean);
     if(key.length)strip+='<small>'+key.join(' · ')+'</small>'
   }
   return strip+'<details class="countsBreak"'+(!windows&&!canCompare(r)?' open':'')+'><summary>Flagged sections by type</summary>'+detail+'<p>Counts can overlap. Interjections alone are excluded from the total.</p></details>'
 }
 function trend(list,marks,value,unit){
   const points=list.map((a,i)=>({
     x:600*(i+.5)/list.length,y:100-value(a)*(marks?1:10),
     label:fmt(value(a))+unit,
     detail:situations[a.c]+' · '+stamp(a)+' · '+(marks?a.counts[0]+' of '+a.n+' flagged · ':'')+fmt(value(a))+unit
   }));
   const line=points.map(p=>p.x+','+p.y).join(' ');
   const grid=[0,50,100].map(y=>'<span class="gridTick" style="top:'+y+'%"><span>'+(marks?(100-y)+'%':(100-y)/10)+'</span></span>').join('');
   const art='<svg aria-hidden="true" viewBox="0 0 600 100" preserveAspectRatio="none"><defs><linearGradient id="spWash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><polygon points="'+points[0].x+',100 '+line+' '+points.at(-1).x+',100" fill="url(#spWash)"/><polyline points="'+line+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
   const dots=points.map(({x,y,label,detail},i)=>{
     const a=list[i];
     return '<button type="button" class="plotItem" style="left:'+x/6+'%;width:'+100/list.length+'%;--pos:'+y+'%" aria-pressed="'+(i===list.length-1)+'" aria-label="'+detail+'"><b>'+label+'</b><i></i><span>'+a.date.slice(5,10).replace("-","/")+'<em>'+situations[a.c]+'</em></span></button>'
   }).join('');
   return '<div class="plotFrame"><div class="sparkPlot">'+grid+art+dots+'</div></div><div class="pointInfo" aria-live="polite">'+points.at(-1).detail+'</div>'
 }
 function connect(box,selector,output){
   const buttons=box.querySelectorAll(selector);
   for(const b of buttons){
     const select=()=>{
       buttons.forEach(el=>el.setAttribute('aria-pressed',el===b));
       box.querySelector(output).textContent=b.getAttribute('aria-label')
     };
     b.onclick=select;
     if(b.getAttribute('aria-pressed')==='true')select()
   }
 }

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
   $('captureIntro').textContent=recent?'Try a different situation or revisit one you’ve recorded before.':'Speak in English for 3–60 seconds. Aim for at least 15 seconds to compare recordings.';
   box.hidden=!recent;box.replaceChildren();
   if(!recent){focusRow=null;metric='marks';return}
   const r=records.includes(focusRow)&&!toy?focusRow:recent;
   const values=Object.entries(ratings).filter(([k])=>r[k]!=null).map(([k,v])=>[v,r[k]+'/10']);
   if(r.message!=null)values.push(['Said what I wanted',outcomes[r.message]]);
   if(r.avoid!=null)values.push(['Changed or avoided words',r.avoid?'Yes':'No']);
   const summary=values.map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('');
   const title=toy?'Example · fictional entries':r===recent?'Latest check-in':'Selected check-in';
   let html='<div class="nowRow"><div><div class="kicker">'+title+'</div><h2>'+situations[r.c]+'</h2><small>'+stamp(r)+'</small></div>';
   if(show&&r.n){
     const count='Sections flagged · '+r.counts[0]+' of '+r.n;
     if(canCompare(r))html+='<div class="nowRate"><b>'+fmt(rate(r,0))+'%</b><span>'+count+' · 3 seconds each</span></div>';
     else html+='<div class="shortResult"><b>'+(r.counts[0]?'Possible stuttering detected':r.counts[5]?'Only interjections flagged':'No sections flagged')+'</b><span>'+count+' · '+r.n*3+' s analyzed</span></div>';
   }
   html+='</div>';
   if(show&&r.n){
     if(!canCompare(r))html+='<p class="shortTip">Try recording for at least 15 seconds. We show a percentage once the model can score five sections.</p>';
     html+=sections(r)
   }
   if(values.length)html+='<div class="answers">'+summary+'</div>';
   const choices=[...(show?[['marks','Flagged sections']]:[]),...Object.entries(ratings)].filter(([k])=>records.filter(a=>k==='marks'?canCompare(a):a[k]!=null).length>1);
   if(choices.length){
     if(!choices.some(([k])=>k===metric))metric=choices[0][0];
     const marks=metric==='marks',unit=marks?'%':'/10';
     const usable=records.filter(a=>marks?canCompare(a):a[metric]!=null),list=usable.slice(-6);
     const value=a=>marks?rate(a,0):a[metric];
     const [before,after]=list.slice(-2),diff=value(after)-value(before);
     const delta=diff===0?'No difference':(diff>0?'+':'−')+fmt(Math.abs(diff))+(marks?' percentage points':' points');
     html+='<div class="changePlot"><div class="row between"><h3>How it changed</h3><select aria-label="Chart measure" id="plotMeasure">'+choices.map(([k,v])=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+v+'</option>').join('')+'</select></div>';
     html+='<p class="changeTxt"><b>'+delta+'</b> · '+situations[before.c]+' → '+situations[after.c]+' (last two)</p>';
     html+=trend(list,marks,value,unit);
     html+='<small><span class="tapHint">Tap a point for details. </span>Showing the latest '+list.length+' of '+usable.length+' entries with this measure, oldest first. '+(marks?'Rates use recordings with at least five scored sections each.':'Ratings run from 0 to 10.')+'</small></div>'
   }else html+='<p class="secondHint">'+(show&&records.some(a=>a.n)?'To chart changes, save two recordings with at least five scored sections each or answer the same rating twice.':'Repeat a rating to see how it changes.')+'</p>';
   if(show&&records.some(a=>a.n))html+='<p class="rateNote">The model can miss or misidentify patterns. Flags describe sections of speech and cannot measure severity or count individual stutters.</p>';
   box.innerHTML=html;
   connect(box,'.sectionTiles button','.tileInfo');
   connect(box,'.plotItem','.pointInfo');
   if($('plotMeasure'))$('plotMeasure').onchange=e=>{metric=e.target.value;draw(all,toy,show);$('plotMeasure').focus({preventScroll:true})}
 }
 return {draw,attach,score,reset,hasFile:()=>!!file,focus:r=>{focusRow=r;metric='marks'}}
})();
