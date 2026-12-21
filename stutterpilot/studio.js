"use strict";
const $=id=>document.getElementById(id),audio=$('audio'),paths={
code:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',upload:'M12 15V3m-5 5 5-5 5 5M3 14v5a2 2 0 002 2h14a2 2 0 002-2v-5',down:'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 002 2h14a2 2 0 002-2v-4',wave:'M2 10v4m4-9v14m4-17v20m4-15v10m4-12v14m4-9v4',prev:'M5 5v14M19 5 8 12l11 7Z',next:'M19 5v14M5 5l11 7-11 7Z',play:'M6.5 4 20 12 6.5 20Z',pause:'M6 5h3v14H6zm9 0h3v14h-3z',loop:'M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 01-3 3H3',edit:'M4 16L17 3l4 4L8 20l-5 1ZM14 6l4 4'};
function icon(i){return '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="'+(['play','pause','prev','next'].includes(i)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[i]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i));
const names=['Block','Prolongation','Sound repetition','Word repetition','Interjection'],cuts=[.78,.79,.83,.70,.77],notes=['Possible interruption of speech. Silence alone cannot establish a block.','A speech sound held unusually long.','A sound or syllable repeated within a word.','A word or group of words repeated.','A filler such as “um” or “uh”. Fillers also occur in ordinary speech.'];
$('guide').innerHTML=names.map((n,i)=>'<p><b>'+n+'</b> '+notes[i]+'</p>').join('');
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':'),range=i=>clock(i*3)+' – '+clock(i*3+3);
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let rows=[],samples=new Float32Array(),selected=0,reference=true,loop=false,userFile=null,worker=null,custom=false,busy=false,pending=null,editing=0,bl='',frames=0;
function navigate(){
 const target=location.hash.slice(1);
 const key=Array.from(document.querySelectorAll('main>section')).some(el=>el.id===target)?target:'home';
 document.querySelectorAll('main>section').forEach(el=>el.hidden=el.id!==key);
 for(const id of ['researchLinks','learnLinks']){
   const group=$(id);
   group.hidden=![...group.querySelectorAll('a')].some(a=>a.hash==='#'+key);
 }
 document.querySelectorAll('header nav a,.localLinks a').forEach(a=>{
   const exact=a.hash==='#'+key;
   const parent=a.closest('header')&&a.hash==='#results'&&!$('researchLinks').hidden;
   a.classList.toggle('active',!!(exact||parent));
   if(exact)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 });
 const title=$(key).querySelector('h1')?.textContent.trim().replace(/\.$/,'');
 document.title=key==='home'?'StutterPilot · Stuttering detection and speech variability':title+' · StutterPilot';
 if(key!=='lab')audio.pause();else requestAnimationFrame(draw);
 scrollTo(0,0)
}
window.addEventListener('hashchange',navigate);navigate();
function message(s){$('status').textContent=s;$('status').hidden=!s}
const flags=r=>r.p?names.filter((n,k)=>r.p[k]>=cuts[k]):[];
function flagChips(r){return flags(r).map(n=>'<span class="chip">'+n+'</span>').join(' ')}
let focused=false;
function viewport(){
 const end=samples.length/16000, start=focused&&rows[selected]?3*selected:0;
 return {start,dur:focused&&rows[selected]?3:end}
}
$('zoom').onclick=()=>{focused=!focused;$('zoom').setAttribute('aria-pressed',focused);draw();tick()};
function draw(){
 let box=$('wave'),c=$('signal'),w=box.clientWidth,h=box.clientHeight,dpr=window.devicePixelRatio||1;
 if(!w||!samples.length)return;
 c.width=w*dpr;c.height=h*dpr;let g=c.getContext('2d');g.scale(dpr,dpr);
 if(window.plotFeatures?.(g,w,h))return; const {dur,start}=viewport(), offset=start*16000,step=3*w/dur,mid=h/2;
 rows.forEach((r,i)=>{g.fillStyle=i===selected?'#144555':flags(r).length?'#253440':'#152635';g.fillRect((i-start/3)*step,0,step-1,h);
 g.fillStyle='#111522';g.fillRect((i+1-start/3)*step-1,0,2,h)});
 let bins=Math.max(1,Math.floor(w/3.3)),chunk=Math.ceil(dur*16000/bins);
 for(let j=0;j<bins;j++){
  let max=0;for(let k=offset+chunk*j;k<offset+Math.min(dur*16000,chunk*(j+1));k++)max=Math.max(max,Math.abs(samples[k]));
  let x=w*(j+.5)/bins,i=start/3+Math.floor(x/step),f=rows[i]&&flags(rows[i]).length;
  let a=Math.min(h*.43,Math.max(1,Math.pow(max,.57)*h*.57));
  g.strokeStyle=f?'#ff866c':i===selected?'#a0ece3':'#60cecf';g.beginPath();g.lineWidth=2.15;g.lineCap='round';g.moveTo(x,mid-a);g.lineTo(x,mid+a);g.stroke()
 }
 rows.forEach((r,i)=>{if(flags(r).length){g.fillStyle='#ff866c';g.fillRect((i-start/3)*step,h-4,step-1,4)}});
 let nt=focused?3:Math.min(6,Math.ceil(dur/3));$('ticks').innerHTML=Array.from({length:nt+1},(_,i)=>'<span>'+clock(start+i*dur/nt)+'</span>').join('');
}
function detail(){
 window.updateInspector?.();window.refreshStudio?.();
 let r=rows[selected];$('range').textContent=r?range(selected):'Unscored';
 $('scores').innerHTML=r&&r.p?r.p.map((s,j)=>'<div class="sc" title="Threshold '+cuts[j]+'"><span>'+names[j]+'</span><span class="track" style="--limit:'+cuts[j]*100+'%"><i style="width:'+100*s+'%;background:'+(s>=cuts[j]?'#ff5a3c':'#a7b5cd')+'"></i></span><b>'+s.toFixed(2)+'</b></div>').join(''):'<p class="meta">No score for this interval.</p>';
 document.querySelectorAll('[data-win]').forEach(e=>e.classList.toggle('on',+e.dataset.win===selected));draw()
}
function compareText(r){
 let words=s=>s.toLowerCase().replace(/[’']/g,'').match(/[a-z0-9]+/g)||[];
 let a=words(r.ref).slice(0,200),b=words(r.text).slice(0,200);
 let d=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)d[i][j]=a[i]===b[j]?1+d[i+1][j+1]:Math.max(d[i+1][j],d[i][j+1]);
 let i=0,j=0,s=[];
 while(i<a.length){
 if(a[i]===b[j]){s.push(a[i++]);j++}
 else if(j<b.length&&d[i][j+1]>d[i+1][j])j++;
 else s.push('<mark>'+a[i++]+'</mark>')
 }
 return s.join(' ')
}
function show(){
 $('sampleNote').hidden=custom&&$('track').dataset.demo!=='true';window.refreshCounts?.();
 const pairs=rows.map((r,i)=>['<button class="mono" data-go="'+i+'">'+range(i)+'</button>',safe(r.pilot||'')||'–',safe(r.text)||'–',r.ref?(r.edited?'Edited reference':'Sample script')+'<br>'+safe(r.ref):'Use the pencil to add a reference']);
 $('changes').innerHTML=rows.length?table(['Replay','StutterPilot ASR','Standard AI Transcript','Reference'],pairs):'<p>Drafts will appear here as the audio is processed.</p>';
 for(const [i,tr] of [...$('changes').querySelectorAll('tbody tr')].entries()){
    let r=rows[i];if(!r.ref)continue;
    for(const [col,draft] of [[1,r.pilot],[2,r.text]]){
       if(!draft)continue;
       let match=compareText({ref:r.ref,text:draft});
       if(match.includes('<mark>'))tr.cells[col].innerHTML+='<div class="comparison">Reference alignment<br>'+match+'</div>'
    }
 }
 $('marked').setAttribute('aria-pressed',reference);$('plain').setAttribute('aria-pressed',!reference);
 let count=0,events='';
 $('lines').innerHTML=rows.map((r,i)=>{
 let body=r.silent?'Near silence · review audio':(reference?r.pilot:r.text)||(busy?'Drafting…':'No draft text');
 let chips=flagChips(r);
 if(flags(r).length){count++;events+='<button class="evt" data-win="'+i+'" data-go="'+i+'"><span class="mono">'+range(i)+'</span><span class="tag">'+chips+'</span>'+icon('play')+'</button>'}
 return '<div class="line" data-win="'+i+'"><button data-go="'+i+'"><span class="time">'+clock(i*3)+'</span><span>'+safe(body)+(chips&&reference?'<br>'+chips:'')+'</span></button>'+(reference?'<button class="icon" data-edit="'+i+'" aria-label="Edit text at '+clock(3*i)+'">'+icon('edit')+'</button>':'')+'</div>'
 }).join('');
 $('events').innerHTML=events||'<div class="empty">'+(rows.length?'No event scores crossed their thresholds. Listen for anything the model missed.':'Waiting for audio analysis.')+'</div>';
 $('count').textContent=count+(count===1?' marked window':' marked windows');
 $('lineNote').innerHTML=reference?'Experimental StutterPilot ASR with independent V3 window marks. The pencil edits a separate reference. <a href="#audit">See model comparison</a>.':'Unadapted Whisper Base. Both systems may add or omit words. Compare with the audio and reference below.';
 $('export').disabled=!rows.length||busy;detail()
}
function select(i){selected=i;detail()}
function tick(){
 window.clipEnd?.();
 let s=audio.currentTime,d=samples.length/16000||15;
 if(loop&&rows[selected]&&s>=(selected+1)*3-.015){audio.currentTime=selected*3;s=selected*3}
 else if(!loop&&rows.length&&s<d-.01&&Math.floor(s/3)!==selected)select(Math.floor(s/3));
 window.followWord?.(s);$('clock').textContent=clock(s)+' / '+clock(d);$('needle').style.left=Math.min(99.8,100*Math.max(0,s-viewport().start)/viewport().dur)+'%';$('wave').setAttribute('aria-valuenow',Math.floor(s));$('wave').setAttribute('aria-valuemax',Math.ceil(d));
}
function frame(){tick();if(!audio.paused)frames=requestAnimationFrame(frame)}
function play(){audio.playbackRate=+$('speed').value;audio.play().catch(()=>message('Audio could not play. Try a WAV file.'))}
function seek(t,go=false){window.stopAt?.(null);if(!samples.length)return;audio.currentTime=Math.max(0,Math.min(samples.length/16000-.01,t));select(Math.floor(audio.currentTime/3));tick();if(go)play()}
audio.onplay=()=>{$('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pause');cancelAnimationFrame(frames);frame()};
audio.onpause=()=>{$('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Play');cancelAnimationFrame(frames);tick()};
audio.onended=()=>{if(loop){seek(selected*3,true)}else{audio.currentTime=0;select(0);tick()}};
$('play').onclick=()=>audio.paused?play():audio.pause();$('speed').onchange=()=>audio.playbackRate=+$('speed').value;
$('back').onclick=()=>seek(Math.max(0,selected-1)*3);$('next').onclick=()=>seek(Math.min(selected+1,Math.max(0,Math.ceil(samples.length/48000)-1))*3);
$('loop').onclick=()=>{loop=!loop;$('loop').setAttribute('aria-pressed',loop);if(loop&&selected>=rows.length&&rows.length)seek(0)};
$('wave').onclick=e=>seek(viewport().start+(e.clientX-$('wave').getBoundingClientRect().left)/$('wave').clientWidth*viewport().dur);
$('wave').onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();seek(audio.currentTime+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1))}};
for(let id of ['marked','plain'])$(id).onclick=()=>{reference=id==='marked';show()};
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;
 if(b.dataset.go!==undefined){loop=false;$('loop').setAttribute('aria-pressed',false);seek(+b.dataset.go*3,true);window.stopAt?.((+b.dataset.go+1)*3)}
 if(b.dataset.edit!==undefined){audio.pause();editing=+b.dataset.edit;let r=rows[editing];$('refText').value=r.ref||r.pilot||r.text;$('edit').showModal()}});
$('apply').onclick=()=>{rows[editing].ref=$('refText').value.trim();rows[editing].edited=true;$('edit').close();show()};
window.addEventListener('resize',draw);
const demoSource=Promise.all([fetch('sample.json').then(r=>r.json()),fetch('sample.wav').then(r=>r.arrayBuffer())]);
async function demo(){
 if(worker){worker.terminate();worker=null}window.resetLab?.();window.clearReview?.();focused=false;$('zoom').setAttribute('aria-pressed','false');
 busy=false;custom=false;reference=true;loop=false;$('loop').setAttribute('aria-pressed','false');$('sample').hidden=true;
 $('title').textContent='On the way to the station';$('detail').textContent='Synthetic sample · English · 15 seconds';
 audio.pause();if(bl)URL.revokeObjectURL(bl);audio.src='sample.wav';
 let [json,buf]=await demoSource;
 samples=Float32Array.from(new Int16Array(buf,44),x=>x/32768);rows=json.map(r=>({...r}));selected=0;message('');tick();show()
}
demo().catch(()=>message('Reload to fetch the sample, or choose an audio file.'));$('sample').onclick=demo;
$('pick').onclick=()=>{audio.pause();$('fileSituation').value='';$('file').value='';choose(null);$('upload').showModal()};
function choose(f){pending=f;$('problem').textContent=f&&f.size>25000000?'Please use a file under 25 MB.':'';$('filename').textContent=f?f.name:'Choose a file or drop it here';$('start').disabled=!f||f.size>25000000}
$('file').onchange=e=>choose(e.target.files[0]);$('drop').ondragover=e=>e.preventDefault();$('drop').ondrop=e=>{e.preventDefault();choose(e.dataTransfer.files[0])};$('cancel').onclick=()=>$('upload').close();
$('upload').addEventListener('close',()=>{if(!$('upload').open){pending=null;$('file').value=''}});
const fictionalUploads=new WeakSet();
$('useExample').onclick=async()=>{try{const example=new File([await (await fetch('sample.wav')).blob()],'Station.wav',{type:'audio/wav'});fictionalUploads.add(example);choose(example)}catch{$('problem').textContent='Reload to retrieve the sample.'}};
$('start').onclick=async()=>{
 $('start').disabled=true;
 try{
 const situation=$('fileSituation').value;const file=pending,ctx=new OfflineAudioContext(1,16000,16000),buffer=await ctx.decodeAudioData(await file.arrayBuffer());
 if(buffer.duration<3||buffer.duration>60.01)throw Error('Choose a recording between 3 and 60 seconds.');
 const data=new Float32Array(buffer.length);
 for(let j=0;j<buffer.numberOfChannels;j++){let ch=buffer.getChannelData(j);for(let i=0;i<data.length;i++)data[i]+=ch[i]/buffer.numberOfChannels}
 if(!$('upload').open)return;
 if(worker)worker.terminate();window.resetLab?.();window.clearReview?.();focused=false;$('zoom').setAttribute('aria-pressed','false');loop=false;$('loop').setAttribute('aria-pressed','false');audio.pause();if(bl)URL.revokeObjectURL(bl);
 $('track').dataset.demo=String(fictionalUploads.has(file));$('track').dataset.situation=situation;audio.src=bl=URL.createObjectURL(file);$('upload').close();custom=true;busy=true;reference=true;rows=[];samples=data;selected=0;
 $('sample').hidden=false;$('title').textContent=file.name;$('detail').textContent='This browser · '+buffer.duration.toFixed(2)+' seconds';show();tick();
 message('Preparing local analysis…');
 const end=(s)=>{worker?.terminate();worker=null;busy=false;message(s);show()};
 worker=new Worker('analyze.mjs',{type:'module'});
 worker.onerror=()=>end('Local analysis stopped. Try desktop Chrome with sufficient memory or load the sample.');
 worker.onmessage=e=>{let d=e.data;if(d.msg)message(d.msg);
 if(d.scores){rows=d.scores;show()}if(d.partial){rows[d.partial.index].text=d.partial.text;rows[d.partial.index].pilot=d.partial.pilot;show()}
 if(d.error)end((rows.length?'Detector completed. Transcript unavailable. ':'Model could not load. ')+d.error+' Check model access or load the sample.');
 if(d.rows){rows=d.rows.map((r,i)=>({...r,ref:rows[i]?.ref,edited:rows[i]?.edited}));end('Analysis complete. '+(samples.length%48000?'Final '+(samples.length%48000/16000).toFixed(2)+' s left unscored.':'Review the transcript against the audio.'))}};
 worker.postMessage({pcm:data,weights:[$('weights0').files[0],$('weights1').files[0]]})
 }catch(e){$('problem').textContent=e.message||'Try a WAV file.';$('start').disabled=false;if(!$('upload').open){message('Unable to run in this browser. Load the sample or try a recent desktop browser.');busy=false}}
};
$('export').onclick=()=>$('save').showModal();
function download(json){
 let out=rows.map((r,i)=>({start_s:i*3,end_s:i*3+3,draft:r.text,stutterpilot_asr:r.pilot||'',reference:r.ref||null,edited:!!r.edited,assisted_review:window.reviews?.[i]||{},flags:flags(r),scores:r.p?Object.fromEntries(names.map((n,k)=>[n,r.p[k]])):null}));
 let t=json?JSON.stringify({model:'StutterPilot V3 detector + StutterPilot ASR pilot',draft_model:'Unadapted Whisper Base',sample:!custom||$('track').dataset.demo==='true',thresholds:cuts,labels:names,unscored_tail_seconds:samples.length%48000/16000,windows:out},null,2):'StutterPilot | Suggested events within 3 s intervals. Research use only.\n'+out.map((r,i)=>range(i)+'   '+r.flags.map(n=>'['+n+']').join(' ')+' '+'StutterPilot ASR: '+r.stutterpilot_asr+'\nStandard AI (Whisper Base): '+r.draft+'\nReference: '+(r.reference||'–')).join('\n\n');
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:json?'application/json':'text/plain'}));a.download='StutterPilot.'+(json?'json':'txt');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);$('save').close()
}
$('asText').onclick=()=>download(false);$('asJson').onclick=()=>download(true);
const repo='https://github.com/rasolijokar/StutterPilot',number=x=>x.toFixed(3),scoreCI=x=>number(x[0])+' ['+number(x[1])+', '+number(x[2])+']';
function table(t,r){return '<div class="scroll" tabindex="0" role="region" aria-label="Scrollable results table"><table><thead><tr>'+t.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+r.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
function tabs(id,labels){return '<div class="tabs" id="'+id+'">'+labels.map((x,i)=>'<button aria-pressed="'+(i===0)+'">'+x+'</button>').join('')+'</div>'}
function switcher(id,fun){let bs=[...$(id).children];bs.forEach((b,i)=>b.onclick=()=>{bs.forEach(x=>x.setAttribute('aria-pressed',x===b));fun(i)});fun(0)}
function panel(title,body){return '<div class="panel pad"><h2>'+title+'</h2>'+body+'</div>'}
function img(id,alt){return '<a target="_blank" href="'+id+'.png"><img loading="lazy" src="'+id+'.png" alt="'+alt+'"></a>'}
function research(data){
 window.studySnapshot=data;window.dispatchEvent(new Event('studyLoaded'));
 $('auditContent').innerHTML=panel('Did the repetition or filler survive?', '<p>Each model transcribed the same 196 English podcast clips with greedy decoding. We examined 100 repetition targets and 100 filler targets. Four clips belonged to both categories.</p>'+img('Figure_2_Whisper','Whisper Base and Small deletion rates and missing pattern rates by type.'))+
 panel('Two ways of counting loss',tabs('metric',['Deletion required','Pattern missing'])+'<div id="auditTable"></div><p id="interpret"></p><p class="meta">Intervals use 10,000 episode bootstrap draws. Small minus Base was +3 percentage points for both deletion estimates. Both paired intervals included zero.</p>')+
 panel('Compare the words','<p>Literal AImpower references and actual Whisper outputs. These short examples illustrate different outcomes.</p><div id="examples" class="examples"></div><p class="meta">Source: <a href="https://github.com/aimpowered/stuttered-speech-benchmark">AImpower Stuttered Speech Benchmark</a>. A transcript alone cannot tell us whether a pause was a block.</p>');
 const examples=[['<mark>i i</mark> met them finally i remember','i met them finally i remember','I met them finally. I remember.'],['gotten <mark>um</mark> easier','gotten easier.','gotten easier.'],['and <mark>so so so</mark> thats how',"and so so so that's","And so that's that."],['you know <mark>that that</mark> is','You know that that is so','You know that that is']];
 $('examples').innerHTML=examples.map(a=>'<div>'+a.map((v,i)=>'<p><b>'+['Reference','Whisper Base','Whisper Small'][i]+'</b>'+v+'</p>').join('')+'</div>').join('');
 switcher('metric',i=>{
 let out=[];for(let k of ['repeat','filler']){
 let row=[k==='repeat'?'Word repetition':'Um / uh'];for(let name of ['base','small']){
 let d=data.asr[name].find(x=>x.kind===k&&x.endpoint===(i?'lost':'certain_deletion'));row.push(Number((100*d.count/d.n).toFixed(1))+'% ['+(100*d.lo).toFixed(1)+', '+(100*d.hi).toFixed(1)+']')}out.push(row)}
 $('auditTable').innerHTML=table(['Target','Base · 95% CI','Small · 95% CI'],out);
 $('interpret').textContent=i?'The target repeated sequence was absent, or the draft contained neither “um” nor “uh”. Rewording and substitutions can also cause a mismatch.':'A conservative count. The pattern was missing and every minimum-edit alignment required deleting the filler or a complete copy of the repeated unit.'});
 window.dispatchEvent(new Event('auditReady'));let sys=data.detection;
 $('mainFigure').innerHTML=panel('Primary analysis · Agreement by guest','<p>For each of 40 inferred guests with at least eight clips, we averaged the model’s calibrated score for a block, prolongation, sound repetition or word repetition. We compared it with the share of clips where a majority of listeners marked at least one of those events. Fillers alone did not count.</p>'+img('Figure_1_Primary','Primary scatter and Bland–Altman plot for 40 guests. ICC 0.65. The model averaged 4.0 percentage points below listeners.')+'<p>Prespecified ICC(A,1) was 0.653 (95% CI 0.469–0.796). Model estimates averaged 4.0 percentage points below listener rates. The limits of agreement ran from −26.9 to +18.8 points, so individual differences could be large.</p><p>In the <a href="Figure_1_Agreement.png">secondary analysis</a>, we counted clips above a fixed threshold. ICC(A,1) was 0.688 (95% CI 0.492–0.804).</p>');
 $('resultContent').innerHTML=panel('Which events were easiest to identify?',tabs('group',['Overall','Female','Male'])+'<p id="cohort"></p><div id="eventTable"></div><p class="meta">AP is average precision across thresholds. F1 balances precision and recall at the chosen cutoff. Brackets show 95% intervals from episode resampling. Groups use dataset metadata. Differences do not establish fairness or describe gender identity.</p>')+
 panel('Detector comparison',table(['Model','Macro-F1 · 95% CI','Macro-AP · 95% CI'],Object.entries(sys).map(([k,g])=>[({'WavLM':'WavLM Base+ · layer mix','mfcc':'MFCC · logistic','wav2vec':'wav2vec 2.0 · limited probe'})[k]||k,scoreCI(g.all.events.macro.F1),scoreCI(g.all.events.macro.AP)]))+'<p>The frozen WavLM encoder used a learned weighted layer mix. The head trained on 4,202 clips across three seeds. Threshold selection used 295 development clips. MFCC used the same splits. The frozen wav2vec 2.0 probe used only 400 training and 120 development clips, so it is a lower-budget comparison.</p><p class="meta">The original detector was sealed before its test. MFCC and wav2vec comparisons were added later. The model missed 52 of 69 majority-positive block clips.</p>')+
 panel('How often did listeners agree?',tabs('vote',['Positive agreement','Overall agreement'])+'<div id="voteTable"></div><p>SEP provides three votes per label. We reconstruct expected agreement between a random pair of votes and between the model and one vote. Positive agreement focuses on shared detections. Overall agreement also counts shared absences.</p>')+
 panel('Scope of the evidence','<p>343 of 385 podcast episodes were recovered. Training, development and test partitions separate episodes, inferred guest identifiers and speaker clusters. Repeated voices can still slip through attribution errors. The study measures agreement with podcast annotations. It has no clinician-counted percentage of syllables stuttered.</p><p><a href="#library">View the technical report and reproducibility materials</a></p>');
 switcher('group',i=>{let g=sys.WavLM[['all','f','m'][i]];$('cohort').textContent=g.n+' clips · '+g.episodes+' episodes · '+g.guests+' inferred guests';$('eventTable').innerHTML=table(['Event','F1 · 95% CI','AP · 95% CI'],Object.values(g.events).map((e,i)=>[names[i]||'Macro average',scoreCI(e.F1),scoreCI(e.AP)]))});
 switcher('vote',i=>{$('voteTable').innerHTML=table(['Event','Human vs human','Model vs human'],data.event_order.map((key,j)=>[names[j],...(i?['human_pair','model_human']:['human_positive','model_positive']).map(k=>{let r=data.vote_agreement.find(a=>a.event===key&&a.statistic===k);return scoreCI([r.estimate,r.lo,r.hi])})]))})
}
$('files').innerHTML=panel('Open the study',[
 ['StutterPilot in one minute','Hear the synthetic example and see the primary result and transcript comparison.','StutterPilot-60s.mp4','MP4'],
 ['Figure 1 · Primary agreement','Calibrated scores against listener rates with Bland–Altman limits.','Figure_1_Primary.png','PNG'],
 ['Archived lab guide','Earlier research interface. Listening and journal controls have since changed.','Lab_guide.pdf','PDF'],
 ['Episode challenge','Aggregate scores and paired uncertainty for 300 clips from 100 additional episodes.','episode-check.json','JSON'],
 ['StutterPilot ASR pilot','Paired word errors, repetition and filler results, extra patterns and 95% intervals.','comparison.json','JSON'],
 ['Transcription model','Learned decoder weights, training and evaluation scripts, and reproducibility instructions.','StutterPilot_ASR.zip','ZIP'],
 ['Technical report','Two pages covering the experimental design, results and limitations.','StutterPilot_Report.pdf','PDF'],
 ['Results snapshot','Per-event intervals, agreement, metadata groups and the paired Whisper audit.','StutterPilot_results.json','JSON'],
 ['Result checksum','SHA-256 for the exact results file.','SHA256SUMS','SHA-256'],
 ['Secondary guest agreement','Scatter and Bland–Altman plots for the thresholded clip rates.','Figure_1_Agreement.png','PNG'],
 ['Figure 2 · Whisper audit','Deletion and pattern absence with episode-level uncertainty.','Figure_2_Whisper.png','PNG'],
 ['GitHub repository','Analysis plan, methods, reproducible code and documentation.',repo,'GitHub'],
 ['Model card','Training, evaluation, known errors and intended use.',repo+'/blob/main'+'/MODEL_CARD.md','Read'],
 ['Run locally','Instructions for the complete research pipeline.',repo+'/blob/main'+'/README.md','README']
 ].map(([a,b,c,d])=>'<div class="asset"><div><h3>'+a+'</h3><p>'+b+'</p></div><a class="filelink" href="'+c+'" '+(d==='MP4'||d==='ZIP'||d==='SHA-256'?'download':'target="_blank" rel="noopener"')+'>'+d+(['GitHub','Read','README'].includes(d)?icon('code'):icon('down'))+'</a></div>').join(''))+
 panel('Sources and privacy','<p><a href="https://github.com/apple/ml-stuttering-events-dataset">SEP-28k</a> · <a href="https://github.com/th-nuernberg/ml-stuttering-events-dataset-extended">SEP-28k-E</a> · <a href="https://github.com/aimpowered/stuttered-speech-benchmark">AImpower</a> · <a href="https://huggingface.co/microsoft/wavlm-base-plus">WavLM Base+</a> · <a href="https://huggingface.co/openai/whisper-base">Whisper Base</a> · <a href="https://huggingface.co/openai/whisper-small">Whisper Small</a></p><p>The sample is generated with Flite (SLT) to demonstrate the controls. Research results come from English podcast clips. The lab uses the V3 detector and the StutterPilot ASR pilot, adapted from Whisper Base. The unmodified baseline is shown for comparison. Public model weights are requested from Hugging Face for your own audio. Your recording and transcript stay in this tab. Reloading clears your review. Downloaded exports remain on your device.</p><p class="meta">Web runtime: <a href="ONNX-LICENSE.txt">ONNX Runtime Web</a> · Typeface: <a href="FONT-LICENSE.txt">Plus Jakarta Sans</a></p>');
fetch('StutterPilot_results.json').then(r=>r.json()).then(research).catch(()=>{$('auditContent').textContent=$('resultContent').textContent='Results could not load. Reload the page or download the results file.'});

async function transcriptionStudy(){
 const host=$('pairedASR');
 try{
  const response=await fetch('./comparison.json');
  if(!response.ok)throw Error();
  const {metrics:m}=await response.json();
  host.innerHTML=panel('StutterPilot ASR vs. standard transcription',
    '<p>We trained a small decoder adapter on 555 literal English transcripts and selected the training epoch on 23 development clips. Both systems then transcribed the same 64 clips from 28 other episodes. Switch views to compare the two drafts across the study.</p>'+
    tabs('asrView',['Word errors','Patterns kept','Extra patterns','Deletions'])+
    '<div id="asrPlot" aria-live="polite"></div><p class="meta">Exploratory AImpower subset. We used this collection in an earlier audit. Brackets show paired 95% intervals for the difference in percentage points, resampling episodes 10,000 times. The small target groups limit generalization.</p>'+
    '<p><a href="#lab">Try both models</a> · <a href="comparison.json" target="_blank" rel="noopener">Full results</a> · <a href="'+repo+'/tree/main/verbatim" target="_blank" rel="noopener">Methods &amp; weights</a></p>');
  let pct=x=>(100*x).toFixed(1)+'%',pt=x=>(x>0?'+':'')+(100*x).toFixed(1).replace('-','−');
  let group=(key,title)=>{
   let a=m[key];
   return '<div class="measure"><h3>'+title+'</h3>'+['adapted','base'].map((k,i)=>
     '<div class="asrBar"><span>'+(i?'Whisper Base':'StutterPilot ASR')+'</span><div><i style="width:'+Math.min(100,a[k][0]*100)+'%"></i></div><strong>'+pct(a[k][0])+'</strong><small>'+a[k+'_count']+' / '+a.n+'</small></div>'
   ).join('')+'<div class="meta">StutterPilot minus baseline · '+pt(a.delta[0])+' points ['+pt(a.delta[1])+', '+pt(a.delta[2])+']</div></div>'
  };
  switcher('asrView',i=>{
    let suffix=['','_kept','_extra','_deletion'][i];
    let note=['Lower is better. We counted substitutions, insertions and deletions across 330 reference words. The interval includes zero, so the word error advantage is uncertain.',
      'Higher is better. We checked for um or uh anywhere in the draft and for the first repeated word or phrase occurring twice together. These are clip counts, not counts of every event.',
      'Lower is better. These clips lacked the target pattern in the literal reference. Zero observed cases cannot rule out future errors.',
      'Lower is better. A missing pattern counts only if every optimal word alignment requires deleting the filler or one complete repeated unit. A substitution alone does not qualify.'][i];
    $('asrPlot').innerHTML=(i?group('filler'+suffix,'Fillers · um / uh')+group('repeat'+suffix,'Word or phrase repetitions'):group('wer','Word error rate'))+'<p>'+note+'</p>'
  })
 }catch{host.innerHTML=panel('StutterPilot ASR','<p><a href="comparison.json">Open the paired model comparison</a></p>')}
}
transcriptionStudy();
$('watch').onclick=()=>{
 audio.pause(); $('movie').showModal(); $('demoVideo').play().catch(()=>{});
};
$('movie').onclose=()=>{$('demoVideo').pause()};
$('copyBib').onclick=async()=>{
 try {await navigator.clipboard.writeText($('bib').textContent);$('copyStatus').textContent='Copied'}
 catch {$('bibBox').open=true;$('copyStatus').textContent='Select the entry below to copy it.'}
};
