'use strict';
const speechPatterns=(()=>{
 const {situations,stats,ratings,rate,canCompare}=typeof module==='undefined'?speechJournal:require('./journal-data.js');
 // Keep ordered flags in this tab only. Exports retain aggregate counts.
 const timelines=new WeakMap();
 function remember(row,source){
  if(timelines.has(source))timelines.set(row,timelines.get(source))
 }
 function summarize(rows,cuts){
  let counts=[0,0,0,0,0,0],n=0;
  const windows=[];
  for(const {p} of rows){
   windows.push(null);
   if(!p||p.length!==5||!p.every(x=>Number.isFinite(x)&&x>=0&&x<=1))continue;
   n++;
   const f=p.map((v,i)=>v>=cuts[i]);
   windows[windows.length-1]=f;
   if(f.slice(0,4).some(Boolean))counts[0]++;
   f.forEach((v,k)=>{if(v)counts[k+1]++});
  }
  if(!n)return null;
  const info={n,counts};timelines.set(info,windows);return info
 }
 function week(date){
  const t=new Date(date.slice(0,10)+'T00:00:00Z');
  t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);
  return t.toISOString().slice(0,10)
 }
 function group(rows,by,key,type){
  const groups=new Map();
  for(const r of rows){
   const id=by==='situation'?situations[r.c]:by==='week'?week(r.date):r.date.slice(0,10);
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(r)
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([title,entries])=>{
   const {averageRating,avg,rated,scored}=stats(entries,type,key);
   return {title,total:entries.length,averageRating,avg,n:rated.length,m:scored.length}
  })
 }
 const avg=(x,s='')=>x==null?'–':x.toFixed(1)+s;
 function compareGroups(rows,key,type,label,show){
  const paired=rows.filter(r=>canCompare(r)&&r[key]!=null);
  const available=group(paired,'situation',key,type).filter(g=>g.m>=2);
  if(!show||available.length<2)return show?'Try recording each situation more than once and rating the same experience. A single pair can differ by chance.':'Your ratings describe how speaking felt. What helped you say what you wanted?';
  const recent=[...new Set([...paired].reverse().map(r=>situations[r.c]))].map(name=>available.find(g=>g.title===name)).filter(Boolean);
  const summary=recent.slice(0,2).map(g=>g.title+' ('+g.m+') averaged '+avg(g.averageRating,'/10')+' for '+ratings[key].toLowerCase()+' and '+avg(g.avg,'%')+' marked windows').join('. ');
  return summary+'. '+(type?label+' flags only. ':'Interjections alone are excluded. ')+'These are the two most recent situations with at least two recordings rated for this question. Only paired entries are used here. What else was different?'
 }
 function draw(records,by,key,type,label,show){
  const groups=group(records,by,key,type);
  const bar=(v,max,n,t)=>'<div class="meterCell"><span>'+t+'</span><strong>'+avg(v,max===10?' / 10':'%')+'</strong> <small>n = '+n+'</small><div class="miniRail"><i style="width:'+((v??0)*100/max)+'%"></i></div></div>';
  $('patternRows').innerHTML=groups.map(g=>'<div class="patternRow'+(show?' both':'')+'"><div><b>'+g.title+'</b><small>'+g.total+' '+(g.total===1?'entry':'entries')+'</small></div>'+bar(g.averageRating,10,g.n,ratings[key])+(show?bar(g.avg,100,g.m,label):'')+'</div>').join('');
  $('readPattern').textContent=(by==='week'?'Weeks start on the Monday shown. ':'')+'Averages use answered items only. A dash means no data.'+(show?' Rates give equal weight to recordings with at least five scored sections. Flags cover three-second windows. They do not count individual stutters or measure severity.':'');
  $('observation').textContent=compareGroups(records,key,type,label,show);
  const scored=records.filter(canCompare);
  $('eventProfile').innerHTML=show?'<h3>Across all five events</h3><p class="meta">Average share of marked windows across '+scored.length+' recording(s) in this view. One window can have several marks.</p><div class="profileGrid">'+names.map((name,i)=>bar(stats(scored,i+1,key).avg,100,scored.length,name)).join('')+'</div>':'';
 }
 function report(records,by,key,type,label,show,toy){
  const summary=stats(records,type,key);
  let html='<h1>My speech variability</h1><p>StutterPilot · '+(toy?'Fictional example':'Personal journal')+' · '+records.length+' entries · '+records[0].date.slice(0,10)+' to '+records.at(-1).date.slice(0,10)+'</p>';
  html+='<p>'+safe($('trackContext').selectedOptions[0].textContent)+' · '+ratings[key]+' rated from 0 to 10. A dash means no data. Means exclude missing responses.</p>';
  if(show)html+='<p>V3 · '+label+'. Rates give equal weight to recordings with at least five scored sections. Flags describe three-second windows. Nearby windows can be related and model errors can affect comparisons.</p>';
  const short=show?records.filter(r=>r.n&&!canCompare(r)):[];
  if(short.length)html+='<h2>Short recordings · counts only</h2><p>'+short.map(r=>r.date.replace('T',' ')+' · '+situations[r.c]+' · '+r.counts[type]+' of '+r.n+' flagged').join('<br>')+'</p>';
  html+='<p>For reflection only. These results cannot establish a change in severity or estimate percent syllables stuttered.</p>';
  html+='<h2>'+({situation:'By situation',day:'By day',week:'By week starting Monday'})[by]+'</h2>'+$('patternRows').innerHTML+'<p>'+safe($('observation').textContent)+'</p>';
  if(show)html+=$('eventProfile').innerHTML;
  if(records.length>1)html+='<article><h2>Two moments</h2><p>A · '+safe($('momentA').selectedOptions[0].textContent)+'<br>B · '+safe($('momentB').selectedOptions[0].textContent)+'</p>'+$('pairView').innerHTML+'</article>';
  const answers=records.filter(r=>r.avoid!=null);
  const tally=(x,y)=>y?x+' of '+y+' answered yes':'No responses';
  html+='<article><h2>Communication</h2><p>Said what I wanted · '+tally(summary.voiced.length,summary.reported.length)+' (yes, partly or no).</p><p>Avoided or changed words · '+tally(answers.filter(r=>r.avoid).length,answers.length)+'.</p><h3>What I want to discuss</h3><p>Which situations felt different? What did my listener do that helped?</p></article>';
  $('printReport').innerHTML=html
 }
 return {remember,timeline:row=>timelines.get(row),group,week,summarize,draw,report,compareGroups}
})();
if(typeof module!=='undefined')module.exports=speechPatterns;
else{
 const bench=()=>{
  const sys=window.studySnapshot.detection;
  $('benchBars').innerHTML=Object.entries(sys).map(([key,d])=>{
   const f=d.all.events.macro.F1[0];
   return '<div><span>'+safe(({WavLM:'StutterPilot',mfcc:'MFCC',wav2vec:'wav2vec 2.0'})[key]||key)+'</span><div class="miniRail"><i style="width:'+f*100+'%"></i></div><b>'+f.toFixed(3)+'</b></div>'
  }).join('')
 };
 if(window.studySnapshot)bench();else window.addEventListener('studyLoaded',bench);
}
