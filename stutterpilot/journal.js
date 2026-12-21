'use strict';
(()=>{
const {canCompare,order,wilson,pairRule,personal,sampling,situations,ratings,outcomes,supports,rate,clean,merge,stats}=speechJournal;
const types=['Any of four · excludes interjection',...names];
const options=labels=>labels.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('');
const optional='<option value="">Skip this question</option>';
const ordered=order.map(i=>'<option value="'+i+'">'+situations[i]+'</option>').join('');
$('situation').innerHTML='<option value="">Choose a situation</option>'+ordered;
for(const id of ['recSituation','fileSituation'])$(id).innerHTML='<option value="">Choose now or when saving</option>'+ordered;
let period='situation';
$('byPeriod').onclick=e=>{
 const target=e.target.closest('button[data-group]');if(!target)return;
 period=target.dataset.group;
 for(const b of $('byPeriod').children)b.setAttribute('aria-pressed',b===target);
 render()
};
$('drillTrends')?.addEventListener('toggle',()=>{if($('momentRail'))$('momentRail').scrollLeft=$('momentRail').scrollWidth});

$('trackContext').innerHTML='<option value="">All situations</option>'+ordered;
$('trackType').innerHTML=options(types);
$('measure').innerHTML=Object.entries(ratings).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
for(let key of Object.keys(ratings))$(key).innerHTML=optional+options(Array.from({length:11},(_,i)=>i));
$('helped').innerHTML=optional+options(supports.map(([s])=>s));
$('messageChoice').insertAdjacentHTML('beforeend',outcomes.map((s,i)=>'<label><input type="radio" name="message" value="'+i+'"><span>'+s+'</span></label>').join('')+'<label><input type="radio" name="message" value="" checked><span>Skip</span></label>');
const templates=supports.map(([label,text],i)=>text?'<option value="'+i+'">'+label+'</option>':'').join('');
$('wish').innerHTML=templates+'<option value="write">Write my own</option>';
$('nextWish').innerHTML=optional+templates;
const editor=$('customWords'),detector=$('showCounts');
function restoreCounts(){try{detector.checked=sessionStorage.getItem('sp.showCounts')!=='no'}catch{detector.checked=true}}
restoreCounts();
detector.onchange=()=>{
 if(!toy)try{sessionStorage.setItem('sp.showCounts',detector.checked?'yes':'no')}catch{}
 render()
};
function updateWords(){
 const own=$('wish').value==='write';
 $('ownMessage').hidden=!own;
 const text=own?editor.value.trim():supports[+$('wish').value][1];
 $('words').textContent=text;$('copied').textContent='';
 $('charCount').textContent=editor.value.length+' / 200';
 $('showWords').disabled=$('copyWords').disabled=!text;
}
editor.oninput=()=>{updateWords();changed();$('saveLog').hidden=toy||(!log.length&&!editor.value.trim());$('saveLog').disabled=toy||(!log.length&&!editor.value.trim())};
$('wish').onchange=updateWords;updateWords();
$('showWords').onclick=()=>{$('publicWords').textContent=$('words').textContent;$('showCard').showModal()};
$('copyWords').onclick=async()=>{
 try{await navigator.clipboard.writeText($('words').textContent);$('copied').textContent='Copied'}
 catch{$('copied').textContent='Select the message and copy it manually.'}
};
const demo=[
 [1,0,12,[4,1,2,1,1,3],4,5,2,8,0,0],[2,1,10,[6,2,3,0,3,2],8,7,6,5,1,9],
 [3,2,14,[2,0,1,0,1,1],3,2,2,7,0,3],[5,0,15,[5,2,1,2,2,3],6,4,3,6,1,2],
 [7,1,18,[7,3,2,2,2,4],5,4,3,9,0,5],[9,0,16,[3,1,0,1,1,6],7,3,5,5,1,9],
 [11,10,12,[6,2,1,2,2,1],4,7,2,9,0,0]
].map(([d,c,n,counts,effort,perception,comfort,satisfaction,message,support])=>clean({date:'2026-12-'+String(d).padStart(2,'0')+'T10:00',c,n,counts,effort,perception,comfort,satisfaction,message,support,next:d===11?0:null}));
window.refreshCounts=()=>{
 const info=speechPatterns.summarize(rows,cuts),c=$('track').dataset.situation;
 const personalUpload=custom&&$('track').dataset.demo!=='true';
 const context=personalUpload&&c?situations[+c]:'';
 $('recHeading').textContent=personalUpload?(context||'Your recording'):'Synthetic example';
 $('track').textContent=personalUpload?'Add to my journal':'Explore example journal';
 $('track').disabled=busy||!info;
 $('recRates').textContent=info?info.counts[0]+' of '+info.n+' scored sections flagged · '+names.map((label,i)=>label+' '+info.counts[i+1]).join(' · '):busy?'Analyzing your recording…':'No scored sections available.';
 if(info)$('recRates').textContent+='. Each section lasts three seconds. Interjections alone do not count toward the total.';
};
window.refreshCounts();
let log=[],toy=false,pending=null,used=null,editing=null;
function snapshot(){return JSON.stringify([log,editor.value])}
let saved=snapshot();
function warn(e){e.preventDefault();e.returnValue=''}
function changed(){
 const dirty=saved!==snapshot();
 window.removeEventListener('beforeunload',warn);
 if(dirty)window.addEventListener('beforeunload',warn);
 $('dirtyNote').hidden=!dirty||toy
}
function savedNow(){saved=snapshot();changed()}
function interval(r,type,short=false){
 if(!r.n)return '–';
 if(!canCompare(r))return r.counts[type]+' of '+r.n+' flagged';
 const k=r.counts[type],limits=wilson(k,r.n).map(v=>v.toFixed(short?0:1));
 return pct(rate(r,type))+' ('+k+'/'+r.n+', '+limits.join(' to ')+'%)'
}
const val=(x,suffix='')=>x==null?'–':x+suffix;
const pct=x=>x==null?'–':x.toFixed(1)+'%';
const stamp=r=>r.date.replace('T',' ');
const sessionName=r=>stamp(r)+' · '+situations[r.c];
const action=(i,label)=>'<button type="button" data-request="'+i+'">'+label+' ↑</button>';
function insight(records,summary){
 const plan=records.slice().reverse().find(r=>r.next!=null);
 $('nextPlan').hidden=!plan;
 $('nextPlan').innerHTML=plan?'<div><div class="kicker">'+(toy?'Example · ':'')+'For next time · '+situations[plan.c]+' · <span style="white-space:nowrap">'+plan.date.slice(0,10)+'</span></div><h3>'+supports[plan.next][0]+'</h3></div>'+action(plan.next,'Open my message'):'';

 const {reported,voiced,moments}=summary;
 const chosen=records.filter(r=>r.message===3).length;
 let title=reported.length?'Did you get to say what you wanted?':'Your experience matters here.';
 let detail=reported.length?['Yes','Partly','No'].map((label,i)=>label+' · '+reported.filter(r=>r.message===i).length).join('　'):'Answer the message question when it feels relevant. You can skip it.';
 let help=moments.length?'<h3>What helped when you answered “Yes”?</h3>'+moments.map(s=>'<div class="supportRow"><span>'+s.label+' · '+s.n+'×</span>'+action(s.i,'View request')+'</div>').join(''):'<h3>Something to think about</h3><p>Is there anything you’d like your listener to do next time? You can choose a request above or leave things as they are.</p>';
 $('insight').innerHTML='<div class="outcome"><div><div class="kicker">Getting your message across</div><h3>'+title+'</h3><p>'+detail+'</p><p class="meta">'+chosen+' chose not to speak · '+(records.length-reported.length-chosen)+' skipped. Both are counted separately.</p></div><div>'+help+'</div></div>'
}
function graph(records,type,key,summary){
 const label=ratings[key],{scored,avg,sd,averageRating,rated}=summary;
 const hasScores=detector.checked&&scored.length>0;
 const metrics=[['Check-ins',records.length],['Mean '+label.toLowerCase(),rated.length?averageRating.toFixed(1)+' / 10':'–'],...(detector.checked?[['Recordings with rates',scored.length]]:[])];
 let chart='<div class="meters">'+metrics.map(([a,b])=>'<div>'+a+'<strong>'+b+'</strong></div>').join('')+'</div>';
 if(rated.length||hasScores){
  chart+='<div class="row key"><b>● '+label+' (0–10) · '+rated.length+' rated</b>'+(hasScores?'<b>◆ Marked windows (%) · '+scored.length+(scored.length===1?' recording':' recordings')+'</b>':'')+'</div>';
  chart+='<div id="momentRail" class="scroll" tabindex="0" aria-label="Check-ins in time order"><div class="momentGrid" style="--sessions:'+records.length+'">'+records.map((r,i)=>{
   let v=r[key],percent=hasScores?rate(r,type):null;
   return '<button type="button" data-moment="'+i+'" aria-label="Compare '+sessionName(r)+', '+label+' '+val(v)+(percent!=null?', marked '+interval(r,type):'')+'"><span class="value">'+val(v)+'</span><span class="sticks">'+(v!=null?'<i style="height:'+v*10+'%"></i>':'')+(percent!=null?'<em style="bottom:'+percent+'%"></em>':'')+'</span><span>'+r.date.slice(5,10)+'</span>'+(hasScores?'<small>'+interval(r,type,true)+'</small>':'')+'</button>'
  }).join('')+'</div></div><p class="meta">Each column is one check-in, in time order. A dash means no data. '+(hasScores?'Ratings and marks use different scales. Parentheses show counts and 95% Wilson intervals. These assume independent windows and exclude model error. Nearby windows may be related. ':'')+(records.length>1?'Select a column to compare it with another moment.':'')+'</p>';
  if(hasScores)chart+='<p class="meta">Mean marked rate '+(scored.length===1?interval(scored[0],type):pct(avg))+' · Spread across recordings (detector) '+(sd===null?'unavailable for one recording':sd.toFixed(1)+' percentage points')+'. This spread is the sample standard deviation across audio entries. With few windows per recording, much of this spread can come from chance and model error rather than real change.</p>'
 }
 $('trends').innerHTML=chart;
 if($('momentRail'))$('momentRail').scrollLeft=$('momentRail').scrollWidth
}
let chosenPair=null;
function compare(records,type,key){
 const box=$('reflection');box.innerHTML='';
 if(records.length<2){box.innerHTML='<p>When you have two check-ins, you can compare how they felt and what helped in each one.</p>';return}
 const opts=options(records.map(sessionName));
 box.innerHTML='<h3>Compare two moments</h3><p>Pick any two check-ins. What was different about the conversation or the listener?</p><div class="fields"><label>Moment A<select id="momentA">'+opts+'</select></label><label>Moment B<select id="momentB">'+opts+'</select></label></div><div id="pairView" aria-live="polite"></div>';
 const a=$('momentA'),b=$('momentB');
 const latest=records.length-1,prior=records.slice(0,latest).map(r=>r.c!==records[latest].c&&!!r.n===!!records[latest].n).lastIndexOf(true);
 if(chosenPair&&chosenPair.last===records[latest]&&records.includes(chosenPair.x)&&records.includes(chosenPair.y)){
   a.value=records.indexOf(chosenPair.x);b.value=records.indexOf(chosenPair.y)
 }else{a.value=prior<0?latest-1:prior;b.value=latest}
 function renderPair(){
   let pair=[records[+a.value],records[+b.value]];
   const [x,y]=pair;chosenPair={x,y,last:records[latest]};
   const fields=[['Avoided or changed words',r=>['No','Yes'][r.avoid]??'–'],['Said what I wanted',r=>outcomes[r.message]??'–'],['What helped',r=>supports[r.support]?.[0]??'–'],['For next time',r=>supports[r.next]?.[0]??'–'],...Object.keys(ratings).filter(k=>pair.some(r=>r[k]!=null)).map(k=>[ratings[k],r=>val(r[k],'/10')])];
   if(detector.checked&&(x.n||y.n)){
    fields.push([types[type]+(pair.some(canCompare)?' · 95% Wilson interval':' · flagged'),r=>interval(r,type)]);
    names.forEach((label,i)=>fields.push([label+' · windows',r=>r.n?r.counts[i+1]+' / '+r.n:'–']));
   }
   let prompt='What would you want to keep or change next time?';
   const rule=detector.checked?pairRule(x,y,type):'';
   if(rule==='overlap')prompt='The detector marked a different share of windows in these two recordings, but with this few windows the difference could be chance.';
   else if(rule==='concordant')prompt='You reported greater satisfaction in the recording with a higher share of flagged windows. What worked for you in that moment?';
   else if(x.effort!=null&&y.effort!=null&&x.effort!==y.effort)prompt='One moment took more effort. Was there anything about the setting or the listener that you want to remember?';
   else if(x.support!=null&&y.support!=null&&x.support<7&&y.support<7&&x.support!==y.support)prompt='You marked different kinds of support. Is there one you would like to ask for again?';
   const diff=detector.checked&&canCompare(x)&&canCompare(y)?rate(y,type)-rate(x,type):null;
   let delta=diff==null?'':'<p class="pairDiff">'+types[type]+' · B minus A · '+(diff>0?'+':'')+diff.toFixed(1)+' percentage points. This compares samples only.</p>';
   $('pairView').innerHTML=delta+table(['Experience','A','B'],fields.map(([name,fn])=>[name,...pair.map(fn)]))+'<p class="pairPrompt">'+prompt+'</p>';
   $('trends').querySelectorAll('[data-moment]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.moment===b.value));
   for(const [target,other] of [[a,b],[b,a]])for(const option of target.options)option.disabled=option.value===other.value
 }
 a.onchange=b.onchange=renderPair;renderPair();
 $('trends').querySelectorAll('[data-moment]').forEach(el=>el.onclick=()=>{
   if(el.dataset.moment===a.value)a.value=b.value;
   b.value=el.dataset.moment;renderPair();b.focus({preventScroll:true});box.scrollIntoView({block:'nearest'})
 })
}
$('nextPlan').onclick=$('insight').onclick=e=>{let btn=e.target.closest('[data-request]');if(!btn)return;
 $('supportCard').open=true;$('wish').value=btn.dataset.request;updateWords();$('wish').focus();$('wish').closest('.listener').scrollIntoView({block:'center'})};
function render(){
 let key=$('measure').value;const type=+$('trackType').value,context=$('trackContext').value;
 const records=(toy?demo:log).filter(r=>context===''||r.c===+context).slice().sort((a,b)=>a.date.localeCompare(b.date));
 if(records.length&&!records.some(r=>r[key]!=null)){
  const first=Object.keys(ratings).find(k=>records.some(r=>r[k]!=null));
  if(first)$('measure').value=key=first
 }
 for(const opt of $('measure').options)opt.disabled=!records.some(r=>r[opt.value]!=null);
 const summary=stats(records,type,key);
 $('historyBox').hidden=!records.length;
 const available=toy?demo:log;checkIn.draw(available,toy,detector.checked);
 $('measure').querySelector('[value="discomfort"]').hidden=!available.some(r=>r.discomfort!=null);
 if(key==='discomfort'&&!available.some(r=>r.discomfort!=null)){$('measure').value='satisfaction';return render()}
 $('showCounts').parentElement.hidden=!available.some(r=>r.n);
 $('measure').parentElement.hidden=!records.some(r=>Object.keys(ratings).some(k=>r[k]!=null));
 
 $('toy').textContent=toy?'Return to my log':'View example';
 $('logTitle').textContent=toy?'Example · Fictional check-ins':'Your speaking journal';
 changed();editor.disabled=toy;$('privacyNote').hidden=toy;$('quick').hidden=toy;$('saveLog').disabled=toy||(!log.length&&!editor.value.trim());$('importLog').disabled=toy;
 $('summaryPrint').disabled=!records.length;
 const showCounts=detector.checked&&records.some(r=>r.n);
 const include=detector.checked&&summary.scored.length>0;
 $('eventFilter').hidden=!include;$('trends').classList.toggle('withCounts',!!include);
 $('journal').replaceChildren();$('journalBody').hidden=!records.length;
 $('emptyJournal').hidden=!!records.length;
 $('logTools').querySelector('.filters').hidden=!(toy||log.length);
 if(!records.length){
   $('emptyJournal').innerHTML=context!==''?'<h3>No entries in this situation</h3><p>Choose another situation or show all.</p>':'<h3>Start with one moment</h3><p>A phone call, a question in class or a quick chat all count. Use Quick check-in or try a fictional journal first.</p>';
   return
 }
 speechPatterns.draw(records,period,key,type,types[type],include);
 insight(records,summary);graph(records,type,key,summary);compare(records,type,key);
 const groups=order.flatMap(i=>{const name=situations[i];
   let g=records.filter(r=>r.c===i);if(!g.length)return [];
   let s=stats(g,type,key);
   return [[name,g.length,s.reported.length?s.voiced.length+' / '+s.reported.length:'–',s.rated.length?s.averageRating.toFixed(1)+' ('+s.rated.length+')':'–',...(include?[s.scored.length===1?interval(s.scored[0],type):pct(s.avg),...names.map((_,k)=>s.scored.length?s.scored.reduce((sum,r)=>sum+r.counts[k+1],0):'–')]:[])]]
 });
 $('journal').innerHTML=panel('Across situations',table(['Situation','Entries','Yes / answered',ratings[key]+' (n)',...(include?['Mean rate',...names]:[])],groups)+'<p class="meta">Each rating mean uses only answered entries. '+(include?'Rates and event columns use recordings with five or more scored sections. Event columns count marked windows. A window can have multiple marks. Single recordings include a 95% Wilson interval.':'')+'</p>')+
 panel('Check-in history',table(['Local time','Situation','Message','What helped','For next time',ratings[key],...(showCounts?['Flagged sections']:[]),''],records.map((r,i)=>[stamp(r),situations[r.c],outcomes[r.message]??'–',supports[r.support]?.[0]??'–',supports[r.next]?.[0]??'–',val(r[key]),...(showCounts?[interval(r,type)]:[]),toy?'Example':'<div class="row"><button data-edit-log="'+i+'">Edit</button><button data-remove="'+i+'">Remove</button></div>'])));
 $('journal').querySelectorAll('[data-edit-log]').forEach(btn=>btn.onclick=()=>openForm(null,records[+btn.dataset.editLog]));
 $('journal').querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>{
  const r=records[+btn.dataset.remove];log.splice(log.indexOf(r),1);render();
  $('importStatus').textContent='Removed one entry. ';let undo=document.createElement('button');undo.textContent='Undo';undo.onclick=()=>{log.push(r);$('importStatus').replaceChildren();render()};$('importStatus').append(undo)
 })
}
window.startCheckIn=take=>{
 if(take.size>25000000||!take.size){$('captureError').textContent='Please choose a nonempty audio file under 25 MB.';return}
 audio.pause();openForm(null,null,take)
};
function openForm(audioCounts=null,row=null,take=null){
 checkIn.reset();
 pending=audioCounts;editing=row;
 const now=new Date(),n=row?.n||pending?.n;
 $('entry').reset();$('entryError').textContent='';$('moreRatings').open=!!row;$('legacyDiscomfort').hidden=row?.discomfort==null;$('avoid').value=row?.avoid??'';
 $('formHeading').textContent=row?'Edit check-in':n?'Add this recording':'Quick check-in';
 $('recordSummary').textContent=n?n+' scored windows. Only summary counts from the recording are exported.':'No audio needed. Choose at least one answer that matters to you.';
 $('submitEntry').textContent=row?'Save changes':'Add to journal';
 $('when').value=row?.date??new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
 $('situation').value=row?.c??((pending&&$('track').dataset.situation)||$('trackContext').value||0);
 for(const k of Object.keys(ratings))$(k).value=row?.[k]??'';
 $('entry').elements.namedItem('message').value=String(row?.message??'');$('helped').value=row?.support??'';$('nextWish').value=row?.next??'';
 if(take)checkIn.attach(take);$('logBox').showModal();$('logBox').scrollTop=0
}
$('quick').onclick=()=>openForm();
$('track').onclick=()=>{
 audio.pause();if(!custom||$('track').dataset.demo==='true'){detector.checked=true;toy=true;$('trackContext').value='';$('importStatus').textContent='';render();location.hash='tracker';return}
 if(used?.audio===audio.src&&log.includes(used.row)){toy=false;$('trackContext').value='';render();location.hash='tracker';return}
 const info=speechPatterns.summarize(rows,cuts);
 if(!info||busy)return;
 openForm(info)
};
const numberOrNull=v=>v===''?null:+v;
$('entry').onsubmit=e=>{
 e.preventDefault();
 if(!checkIn.hasFile())return commitEntry();
 if(log.length>=500){$('entryError').textContent='This journal has reached 500 entries. Export it before starting another.';return}
 $('entryError').textContent='';
 checkIn.score(info=>commitEntry(info))
};
$('onlyAnswers').onclick=()=>{if($('entry').reportValidity())commitEntry()};
function commitEntry(scored=null){
 if(!editing&&log.length>=500){$('entryError').textContent='This journal has reached 500 entries. Export it before starting another.';return}
 let data={avoid:numberOrNull($('avoid').value),date:$('when').value,c:+$('situation').value,n:scored?.n??editing?.n??pending?.n??null,counts:scored?.counts??editing?.counts??pending?.counts??null,message:numberOrNull($('entry').elements.namedItem('message').value),support:numberOrNull($('helped').value),next:numberOrNull($('nextWish').value)};
 for(const k of Object.keys(ratings))data[k]=numberOrNull($(k).value);
 let row;
 try{row=clean(data)}catch{$('entryError').textContent='Choose at least one response or rating and check the date.';return}
 if(log.some(r=>r!==editing&&JSON.stringify(r)===JSON.stringify(row))){$('entryError').textContent='This entry already exists. Check the time.';return}
 speechPatterns.remember(row,scored||editing||pending);
 if(editing){log[log.indexOf(editing)]=row;if(used?.row===editing)used.row=row}
 else {log.push(row);if(pending){used={audio:audio.src,row};restoreCounts()}}
 if(toy)restoreCounts();
 checkIn.focus(row);checkIn.reset();$('logBox').close();toy=false;$('trackContext').value='';
 $('importStatus').textContent=editing?'Updated.':'';$('advancedLog').open=false;render();location.hash='tracker';
 requestAnimationFrame(()=>{if(location.hash==='#tracker'){$('checkResult').focus({preventScroll:true});$('checkResult').scrollIntoView({block:'start'})}})
};
$('toy').onclick=()=>{toy=!toy;if(toy)detector.checked=true;else restoreCounts();$('trackContext').value='';$('importStatus').replaceChildren();render();$('advancedLog').open=false;window.scrollTo(0,0)};
$('measure').onchange=$('trackContext').onchange=$('trackType').onchange=render;
$('summaryPrint').onclick=()=>window.print();
window.addEventListener('beforeprint',()=>{
 if($('tracker').hidden)return;
 const c=$('trackContext').value,key=$('measure').value,type=+$('trackType').value;
 const rs=(toy?demo:log).filter(r=>!c||r.c===+c).sort((a,b)=>a.date.localeCompare(b.date));
 if(rs.length){
   speechPatterns.report(rs,period,key,type,types[type],detector.checked&&rs.some(r=>r.n),toy);
   const chart=$('checkResult').querySelector('.changePlot');
   if(chart&&!c){
     const copy=chart.cloneNode(true),caption=document.createElement('strong');
     caption.textContent=$('plotMeasure').selectedOptions[0].textContent;
     copy.querySelector('select').replaceWith(caption);
     copy.querySelector('linearGradient').id='spWashPrint';
     copy.querySelector('polygon').setAttribute('fill','url(#spWashPrint)');
     $('printReport').querySelector('h2').before(copy)
   }
 }
});
$('saveLog').onclick=()=>{
 let b=new Blob([JSON.stringify({format:'SP-log-v3',model:'v3',contexts:situations,types,listenerMessage:editor.value,sessions:log},null,2)],{type:'application/json'});
 let a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='StutterPilot_Log.json';a.click();savedNow();$('importStatus').textContent='Check that StutterPilot_Log.json downloaded. Keep the file private.';setTimeout(()=>URL.revokeObjectURL(a.href),1500)
};
$('importLog').onclick=()=>{$('readLog').value='';$('readLog').click()};
$('readLog').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
   if(f.size>450000)throw Error();
   const file=JSON.parse(await f.text());
   const message=personal(file),merged=merge(log,file);
   if(editor.value&&message&&editor.value!==message){
     $('importStatus').textContent='Your listener message differs. Export it first, then clear the message before importing.';return
   }
   const cleanImport=!log.length&&!editor.value;
   log=merged;
   if(message){editor.value=message;$('wish').value='write';updateWords()}
   if(cleanImport)savedNow();checkIn.focus(null);
   toy=false;$('trackContext').value='';$('importStatus').textContent='Log merged. Identical rows are shown once.';render()
 }catch{$('importStatus').textContent='Choose a valid StutterPilot log for this model. The combined limit is 500 entries.'}
};
function illustrate(){
 const p=+$('assume').value/100,n=+$('windows').value,m=+$('recordings').value;
 const d=sampling(p,n,m);
 const text=(limits,k)=>limits.map(v=>(100*v/k).toFixed(1)+'%').join(' to ');
 for(const id of ['assume','windows','recordings'])$(id+'Value').textContent=$(id).value+(id==='assume'?'%':'');
 $('oneRange').textContent=text(d.one,n);
 $('poolRange').textContent=text(d.pooled,n*m);
 $('poolLabel').textContent=m+' × '+n+' windows pooled';
 $('gap').textContent=d.gap+' / '+n+' windows ('+(100*d.gap/n).toFixed(1)+' percentage points)';
 for(const [id,limits,k] of [['oneBar',d.one,n],['poolBar',d.pooled,n*m]]){
  $(id).style.left=(100*limits[0]/k)+'%';$(id).style.width=100*(limits[1]-limits[0])/k+'%';
 }
}
for(const id of ['assume','windows','recordings'])$(id).oninput=illustrate;
illustrate();
if(location.hash==='#tracker')window.addEventListener('load',()=>{if(location.hash==='#tracker'&&window.scrollY<160)window.scrollTo(0,0)},{once:true});
render()
})();
