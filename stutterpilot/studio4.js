"use strict";
(()=>{
const timing=[[[0.284,0.503],[0.731,0.924],[0.924,1.16],[1.16,1.364],[1.364,1.575],[1.575,1.857],[1.857,1.933],[1.933,2.043],[2.043,2.601]],[[0.3,0.413],[0.413,0.579],[0.681,0.915],[1.026,1.091],[1.091,1.358],[1.358,1.67]],[[0.259,0.355],[0.355,0.668],[0.668,0.799],[0.799,1.112],[1.112,1.358],[1.358,2.024]],[[0.297,0.401],[0.401,0.63],[0.753,0.908],[0.908,1.154],[1.154,1.349],[1.349,1.438],[1.438,1.9]],[[0.284,0.6],[0.719,0.791],[0.981,1.059],[1.059,1.48],[1.48,2.001]]],original=["I, I was on my way to the station.", "It was, um, a little early.", "The sky was still dark outside.", "We could, we could hear the train.", "And, uh, the doors opened."];

const theme=$('theme'),root=document.documentElement;
function paint(dark){
 root.dataset.theme=dark?'dark':'light';theme.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z"/>')+'</svg>';
 theme.setAttribute('aria-pressed',dark);theme.title=dark?'Use light mode':'Use dark mode'
}
let pref;
try{pref=localStorage.getItem('sp-theme')}catch{}
paint(pref?pref==='dark':matchMedia('(prefers-color-scheme:dark)').matches);
theme.onclick=()=>{paint(root.dataset.theme!=='dark');try{localStorage.setItem('sp-theme',root.dataset.theme)}catch{}};
let chosen=0,metric=null,playingWord=null;
window.reviews={};
window.clearReview=()=>{$('printReport').replaceChildren();window.reviews={};chosen=0;metric=null;$('review').open=false};
const clip=i=>{loop=false;$('loop').setAttribute('aria-pressed',false);seek(3*i,true);window.stopAt(3*i+3)};
$('jump').onchange=e=>clip(+e.target.value);
$('prevClip').onclick=()=>clip(selected-1);
$('nextClip').onclick=()=>clip(selected+1);
window.followWord=t=>{
 const n=timing[selected]?.findIndex(([a,b])=>t>=3*selected+a&&t<3*selected+b);
 const node=!custom&&n>=0?$('duet').querySelector('[data-word="'+n+'"]'):null;
 if(node!==playingWord){playingWord?.classList.remove('speaking');node?.classList.add('speaking');playingWord=node}
};
$('duet').onclick=e=>{
 const b=e.target.closest('[data-word]');if(!b)return;
 const [a,z]=timing[selected][+b.dataset.word],base=selected*3;
 loop=false;$('loop').setAttribute('aria-pressed',false);seek(base+a-.04,true);window.stopAt(base+z+.045);
};
function contrast(r){
 let timed=!custom&&!r.edited&&r.ref===original[selected];
 let ref=timed?r.ref.split(/\s+/).map((t,j)=>'<button data-word="'+j+'">'+safe(t)+'</button>').join(' '):safe(r.ref||'Add the words you heard, including repetitions and fillers.');
 let card=(label,draft)=>{
  let aligned=r.ref&&typeof draft==='string'?compareText({ref:r.ref,text:draft}):'';
  return '<div class="draft"><div class="kicker">'+label+'</div><div class="phrase">'+(typeof draft==='string'?safe(draft)||'Empty transcript':'Unavailable')+'</div>'+(aligned?'<div class="match">Reference alignment<br>'+aligned+'</div>':'')+'</div>'
 };
 $('duet').innerHTML='<div class="row between ref"><div><div class="kicker">'+(timed?'Sample script · Tap a word to listen':'Your reference')+'</div><div class="phrase">'+ref+'</div></div><div class="row"><button data-go="'+selected+'">'+icon('play')+' Replay</button><button data-edit="'+selected+'">'+(r.ref?'Edit':'Add reference')+'</button></div></div><div class="duo">'+card('StutterPilot ASR',r.pilot)+card('Standard · Whisper Base',r.text)+'</div>';
 const {paired,checks}=textAudit.count(rows);
 $('retained').innerHTML=busy?'Waiting for completed transcripts.':paired?'<strong>Across '+paired+' paired window'+(paired===1?'':'s')+'</strong>'+checks.map(([a,b,n],k)=>'<span>'+(k?'Um / uh':'Repetitions')+' kept · '+(n?'<b>StutterPilot '+a+'/'+n+'</b> · Standard '+b+'/'+n:'No examples')+'</span>').join(''):'Add a verbatim reference to compare both drafts.';
}
function mapView(){
 const width=Math.max(1,rows.length);
 $('heat').innerHTML='<div class="matrix" style="--n:'+width+'"><span>Start time</span>'+rows.map((r,i)=>'<b>'+clock(i*3)+'</b>').join('')+names.map((n,k)=>'<span>'+n+'<small>Threshold '+cuts[k].toFixed(2)+'</small></span>'+rows.map((r,i)=>{
   let v=r.p?.[k];if(v==null)return '<em>–</em>';
   let up=v>=cuts[k],tone=up?'hit':v>.48?'deep':'';
   return '<button class="'+tone+'" style="--amount:'+Math.round(v*100)+'%" data-score="'+k+'" data-index="'+i+'" aria-pressed="'+(i===selected&&metric===k)+'" aria-label="'+n+' '+range(i)+' score '+v.toFixed(3)+(up?' marked':' below threshold')+'">'+v.toFixed(2)+(up?' •':'')+'</button>'
 }).join('')).join('')+'</div>';
 let a=$('heat').querySelector('[aria-pressed=true]');
 if(a&&($('heat').clientWidth<$('heat').scrollWidth))$('heat').scrollLeft=Math.max(0,a.offsetLeft-$('heat').clientWidth*.55);
}
$('heat').onclick=e=>{let b=e.target.closest('[data-score]');if(b){chosen=+b.dataset.index;metric=+b.dataset.score;clip(chosen)}};
$('near').onclick=()=>{let m=textAudit.closest(rows,cuts);if(m){chosen=m.i;metric=m.k;clip(m.i)}};
function progress(){
 let done=0,same=0,known=0;
 rows.forEach((r,i)=>names.forEach((name,k)=>{
  let x=window.reviews[i]?.[name];if(!x)return;
  done++;
  if(r.p&&x!=='Unsure'){known++;if((x==='Present')===(r.p[k]>=cuts[k]))same++}
 }));
 $('progressNote').textContent=done+' / '+rows.length*5+' reviewed'+(known?' · '+same+' / '+known+' comparable decisions match the model':'')
}
$('opinions').onchange=e=>{
 const key=names[+e.target.dataset.label];if(!key)return;
 let row=window.reviews[selected]??={};row[key]=e.target.value;progress()
};
$('keep').onclick=()=>$('export').click();
window.refreshStudio=()=>{
 const active=document.activeElement;
 const focusKey=active?.matches('[data-score]')?'[data-index="'+active.dataset.index+'"][data-score="'+active.dataset.score+'"]':active?.matches('[data-word]')?'[data-word="'+active.dataset.word+'"]':active?.matches('[data-label]')?'[data-label="'+active.dataset.label+'"]':null;
 const r=rows[selected];$('contrast').hidden=!rows.length;$('scoreLab').hidden=!rows.length;
 $('zoom').disabled=!r||rows.length<2;
 if(!rows.length)return;
 $('jump').innerHTML=rows.map((_,i)=>'<option value="'+i+'">'+range(i)+'</option>').join('');
 $('jump').value=String(selected);$('prevClip').disabled=selected<=0;$('nextClip').disabled=selected>=rows.length-1;
 if(r)contrast(r);else{$('duet').textContent='Unscored end of the recording. Select a complete window.';$('retained').textContent=''}
 if(chosen!==selected||metric===null){chosen=selected;metric=textAudit.closest(rows,cuts,selected)?.k??null}
 mapView();$('near').disabled=!rows.some(r=>r.p);
 let v=r?.p?.[metric];
 $('margin').textContent=v==null?'No model score for this window.':range(selected)+'  ·  '+names[metric]+'  ·  '+v.toFixed(3)+'  ·  '+Math.abs(v-cuts[metric]).toFixed(3)+(v===cuts[metric]?' at':v<cuts[metric]?' below':' above')+' the '+cuts[metric].toFixed(2)+' threshold';
 $('review').hidden=!r;$('keep').disabled=busy;if(!r)return;
 $('reviewTime').textContent=range(selected)+' · Select a window above to change the recording segment.';
 $('opinions').innerHTML=names.map((n,k)=>'<label>'+n+'<select data-label="'+k+'">'+['','Present','Absent','Unsure'].map(x=>'<option value="'+x+'" '+(window.reviews[selected]?.[n]===x?'selected':'')+'>'+(x||'Unrated')+'</option>').join('')+'</select></label>').join('');
 progress();if(focusKey)document.querySelector(focusKey)?.focus({preventScroll:true})
};
$('csv').onclick=()=>{
 let csv=['start_s,end_s,event,score,threshold,flag,assisted_review'];
 rows.forEach((r,i)=>names.forEach((n,k)=>csv.push([3*i,3*i+3,n,r.p?.[k]??'',cuts[k],r.p?+(r.p[k]>=cuts[k]):'',window.reviews[i]?.[n]||''].join(','))));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv'}));a.download='StutterPilot-review.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);$('save').close()
};
function report(){
 $('printReport').innerHTML='<h1>StutterPilot · Speech review</h1><p>V3 detector · '+(custom?'Local recording':'Synthetic sample')+' · '+rows.length+' complete three-second windows · '+(samples.length%48000/16000).toFixed(2)+' s unscored tail. Marks cover whole windows.</p><p>Research prototype. Not a diagnosis, severity rating or measure of percent syllables stuttered.</p><p>Thresholds · '+names.map((n,k)=>n+' '+cuts[k]).join(' · ')+'</p>'+rows.map((r,i)=>'<article><h3>'+range(i)+' · '+(r.p?flags(r).join(', ')||'No marks':'Unscored')+'</h3><p>StutterPilot ASR · '+safe(r.pilot||'–')+'<br>Whisper Base · '+safe(r.text||'–')+'<br>Reference · '+safe(r.ref||'–')+'</p><p>'+names.map((n,k)=>n+' '+(r.p?.[k]?.toFixed(3)??'–')+' / '+(window.reviews[i]?.[n]||'unrated')).join(' · ')+'</p></article>').join('')+'<p>Scores / assisted human review · Research only · doi.org/10.5281/zenodo.25430483</p>'
}
$('pdf').onclick=()=>{$('save').close();report();window.print()};
window.addEventListener('afterprint',()=>$('printReport').replaceChildren());
window.addEventListener('beforeprint',()=>{if(!$('lab').hidden&&rows.length&&!busy)report()});
if(rows.length)window.refreshStudio();
const player=$('cueAudio'),box=$('ratingBox');
const edited=['I was on my way to the station.','It was a little early.',original[2],'We could hear the train.','And the doors opened.'];
const questions=['How easy was the message to follow?','How natural did the captions feel?','How closely did the text represent the voice?'];
let first,round,answers;
function reset(){first=Math.random()<.5?0:1;round=0;answers=[];displayRound()}
function displayRound(){
 player.pause();player.currentTime=0;player.hidden=round===2;
 $('subtitle').hidden=round===2;
 if(round===2){
  $('roundTitle').textContent='Your two impressions';
  box.innerHTML='<h2>Same audio, different captions</h2><div class="duo">'+[original,edited].map((v,i)=>'<div class="draft"><div class="kicker">'+(first===i?'First':'Second')+' · '+(i?'Edited':'Verbatim script')+'</div><p class="phrase">'+v.join(' ')+'</p></div>').join('')+'</div>'+table(['Rating (1–7)','Verbatim','Edited','Edited − verbatim'],questions.map((q,i)=>[q,answers[0][i],answers[1][i],answers[1][i]-answers[0][i]]))+'<p>The edited script removes both repetitions and the two fillers. Both caption sets were prepared by hand. The recognizer outputs are in the studio.</p><button id="repeatTest">Try again</button>';
  $('repeatTest').onclick=reset;return
 }
 $('roundTitle').textContent='Listen '+(round+1)+' of 2 · 15 seconds';
 let condition=(first+round)%2;
 $('subtitle').innerHTML=(condition?edited:original).map((t,i)=>'<button data-line="'+i+'">'+t+'</button>').join(' ');
 box.innerHTML='<form id="impressions"><p>Play the recording and choose a rating for each question. 1 = not at all, 7 = extremely.</p>'+questions.map((q,k)=>'<fieldset><legend>'+q+'</legend>'+Array.from({length:7},(_,i)=>'<label><input type="radio" name="q'+k+'" value="'+(i+1)+'" required><span>'+(i+1)+'</span></label>').join('')+'</fieldset>').join('')+'<button class="primary" disabled id="proceed">'+(round?'Compare my ratings':'Listen to the second version')+'</button></form>';
 $('impressions').onsubmit=e=>{
   e.preventDefault();let data=new FormData(e.currentTarget);answers[condition]=questions.map((_,k)=>+data.get('q'+k));round++;displayRound();$('captionPanel').scrollIntoView({block:'start'})
 }
}
player.onplaying=()=>{audio.pause();if($('proceed'))$('proceed').disabled=false};
player.ontimeupdate=()=>[...$('subtitle').children].forEach((b,i)=>b.classList.toggle('speaking',Math.floor(player.currentTime/3)===i));
$('subtitle').onclick=e=>{if(e.target.dataset.line!==undefined){player.currentTime=3*Number(e.target.dataset.line);player.play().catch(()=>{})}};
window.addEventListener('hashchange',()=>player.pause());reset()
})();

(function agreementExplorer(){
 const init=data=>{
 const host=$('agreementExplorer');if(!host||host.childElementCount)return;
 host.innerHTML='<div class="kicker">Explore the published results</div><h2>How much speech was available per guest?</h2><p>Change the minimum number of clips to see who is included and how agreement varies. The primary analysis uses calibrated scores and at least eight clips.</p><div class="row choices4"><label>Minimum clips per guest<select id="minClips"><option value="1">1 clip</option><option selected value="8">8 clips</option><option value="15">15 clips</option></select></label><label>Model estimate<select id="estimator"><option value="guest_calibrated">Mean calibrated score</option><option value="guest_thresholded">Share above threshold</option></select></label><button id="restorePrimary">Restore primary</button></div><div id="agreementPlot" aria-live="polite"></div><p class="meta">Bars show 95% bootstrap intervals. Differences between subsets can reflect changes in which guests qualify. These overlapping samples do not establish how many clips an individual needs. Bias is the model estimate minus the listener rate, in percentage points.</p>';
 const render=()=>{
 const clips=$('minClips').value,method=$('estimator').value,r=data[method][clips];
 function line(label,arr,unit='',mult=100){
   let fmt=x=>x.toFixed(unit==='%'?1:3)+unit;
   return '<div class="interval"><div>'+label+'</div><div class="rail"><span style="left:'+arr[1]*mult+'%;width:'+(arr[2]-arr[1])*mult+'%"></span><i style="left:'+arr[0]*mult+'%"></i></div><div><b>'+fmt(arr[0])+'</b>  ['+fmt(arr[1])+', '+fmt(arr[2])+']</div></div>'
 }
 $('agreementPlot').innerHTML='<div class="row between"><h3>'+((clips==='8'&&method==='guest_calibrated')?'Primary analysis':'Secondary analysis')+' · '+r.n+' inferred guests</h3><span>Mean bias '+r.bias[0].toFixed(1)+' pp</span></div>'+line('Agreement · ICC(A,1)',r.ICC_A1)+line('Listener mean',r.reference_mean,'%',1)+line('Model mean',r.model_mean,'%',1)+'<p class="meta">Displayed scales run from 0 to 1 for ICC and 0% to 100% for means.</p>'
 };
 $('minClips').onchange=$('estimator').onchange=render;
 $('restorePrimary').onclick=()=>{$('minClips').value='8';$('estimator').value='guest_calibrated';render()};render()
 };
 if(window.studySnapshot)init(window.studySnapshot);
 else window.addEventListener('studyLoaded',()=>init(window.studySnapshot),{once:true})
})();
