"use strict";
(()=>{
const contexts=['Conversation','Phone call','Reading','Presentation','Monologue','Other'],types=['Any of four · excludes interjection',...names];
const options=a=>a.map((v,k)=>'<option value="'+k+'">'+v+'</option>').join('');
$('situation').innerHTML=options(contexts);
$('effort').innerHTML='<option value="">Leave blank</option>'+Array.from({length:11},(_,i)=>'<option>'+i+'</option>').join('');
const extra=['perception','discomfort','satisfaction'];
for(let key of extra)$(key).innerHTML=$('effort').innerHTML;
$('trackContext').innerHTML='<option value="">All situations</option>'+options(contexts);
$('trackType').innerHTML=options(types);
let log=[],toy=false,pendingEntry=null,used=null;
const sampleLog=[
 [1,0,12,[4,1,2,1,1,3],4],[2,1,10,[6,2,3,0,3,2],8],[3,2,14,[2,0,1,0,1,1],3],
 [5,0,15,[5,2,1,2,2,3],6],[7,1,18,[7,3,2,2,2,4],5],[9,0,16,[3,1,0,1,1,6],7]
].map(([d,c,n,counts,effort])=>({date:'2026-12-0'+d+'T10:00',c,n,counts,effort,perception:Math.max(0,effort-1),discomfort:Math.round(effort*.6),satisfaction:Math.min(10,12-effort)}));
function valid(r){
 return r&&extra.every(k=>r[k]==null||Number.isInteger(r[k])&&r[k]>=0&&r[k]<=10)&&typeof r.date==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.date)&&!isNaN(Date.parse(r.date))&&Number.isInteger(r.c)&&!!contexts[r.c]&&Number.isInteger(r.n)&&r.n>=1&&r.n<=20&&Array.isArray(r.counts)&&r.counts.length===6&&r.counts.every(k=>Number.isInteger(k)&&k>=0&&k<=r.n)&&r.counts[0]>=Math.max(...r.counts.slice(1,5))&&r.counts[0]<=r.counts.slice(1,5).reduce((x,y)=>x+y,0)&&(r.effort===null||Number.isInteger(r.effort)&&r.effort>=0&&r.effort<=10)
}
function render(){
 const label=$('measure').selectedOptions[0].textContent,value=r=>r[$('measure').value]??null;

 const type=+$('trackType').value,context=$('trackContext').value;
 const records=(toy?sampleLog:log).filter(r=>context===''||r.c===+context).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const rate=r=>100*r.counts[type]/r.n;
 $('toy').textContent=toy?'Return to my log':'View example';
 $('logTitle').textContent=toy?'Illustration · Fictional data':'Your session log';
 $('saveLog').disabled=toy||!log.length;$('journal').replaceChildren();
 $('trends').innerHTML='';
 if(!records.length){
   $('trends').innerHTML='<div class="blank"><h3>'+(context!==''?'No sessions in this situation':'Compare two recordings')+'</h3><p>Choose audio or record speech in the lab. After analysis, select Add to tracker. Use the example for a preview with fictional data.</p><a href="#lab">Open the speech lab ↗</a></div>';return
 }
 const mean=records.reduce((s,r)=>s+rate(r),0)/records.length;
 const sd=records.length>1?Math.sqrt(records.reduce((s,r)=>s+(rate(r)-mean)**2,0)/(records.length-1)):null;
 const width=Math.max(660,records.length*91+100);
 const x=i=>records.length===1?width/2:52+(width-104)*i/(records.length-1),y=v=>228-1.94*v;
 const title=(r,i)=>'Session '+(i+1)+' · '+contexts[r.c]+' · '+rate(r).toFixed(1)+'% · '+label+' '+(value(r)??'—');
 let chart='<svg viewBox="0 0 '+width+' 270" style="min-width:'+width+'px;width:100%" role="img" aria-label="Flagged window percentage and self-rating by session">';
 for(let v=0;v<=100;v+=25)chart+='<text x="3" y="'+(y(v)+4)+'">'+v+'%</text><path d="M45 '+y(v)+'H'+(width-39)+'" stroke="#dbe1ee"/><text x="'+(width-30)+'" y="'+(y(v)+4)+'">'+v/10+'</text>';
 records.forEach((r,i)=>{
   if(i)chart+='<path d="M'+x(i-1)+' '+y(rate(records[i-1]))+' L'+x(i)+' '+y(rate(r))+'" stroke="var(--accent)" stroke-width="3"/>';
   chart+='<circle cx="'+x(i)+'" cy="'+y(rate(r))+'" r="5.5" fill="var(--accent)"><title>'+title(r,i)+'</title></circle>';
   if(value(r)!==null)chart+='<rect x="'+(x(i)-5)+'" y="'+(y(10*value(r))-5)+'" width="10" height="10" fill="#ff5a3c" transform="rotate(45 '+x(i)+' '+y(10*value(r))+')"><title>'+title(r,i)+'</title></rect>';
   chart+='<text text-anchor="middle" x="'+x(i)+'" y="255">'+(i+1)+' · '+r.date.slice(5,10)+'</text>'
 });
 const metrics=[['Sessions',records.length],['Mean clip rate',mean.toFixed(1)+'%'],['Within-person SD',sd===null?'—':sd.toFixed(1)+' pp']];
 $('trends').innerHTML='<div class="meters">'+metrics.map(([a,b])=>'<div>'+a+'<strong>'+b+'</strong></div>').join('')+'</div><div class="row key"><b>● Flagged clips (%)</b><b>◆ '+label+' (0–10)</b></div><div class="scroll">'+chart+'</svg></div><p class="meta">Each session has equal weight. Spacing shows session order. SD is the sample standard deviation in percentage points. '+label+' is shown on a separate scale.</p>';
 const groups=contexts.flatMap((name,i)=>{
   let g=records.filter(r=>r.c===i);return g.length?[[name,g.length,(g.reduce((s,r)=>s+rate(r),0)/g.length).toFixed(1)+'%',...names.map((_,k)=>g.reduce((s,r)=>s+r.counts[k+1],0))]]:[]
 });
 $('journal').innerHTML=panel('Across situations',table(['Situation','Sessions','Mean rate',...names],groups)+'<p class="meta">Event columns count all flagged windows by type. A window can have more than one flag.</p>')+panel('Session history',table(['#','Local time','Situation','Flagged / scored',''+label+'',''],records.map((r,i)=>[i+1,r.date.replace('T',' '),contexts[r.c],r.counts[type]+' / '+r.n,value(r)??'—',toy?'Example':'<button data-remove="'+i+'">Remove</button>'])));
 $('journal').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
  let r=records[+b.dataset.remove];log.splice(log.indexOf(r),1);if(used?.row===r)used=null;render();
  $('importStatus').textContent='Removed one session. ';let undo=document.createElement('button');undo.textContent='Undo';undo.onclick=()=>{log.push(r);$('importStatus').replaceChildren();render()};$('importStatus').append(undo)
 })
}
$('track').onclick=()=>{
 audio.pause();if(!custom){toy=true;$('trackContext').value='';render();location.hash='tracker';return}
 if(used?.audio===audio.src&&log.includes(used.row)){toy=false;render();location.hash='tracker';return}
 const t=rows.filter(r=>r.p);if(!t.length||busy)return;
 let counts=[0,0,0,0,0,0];
 for(let r of t){let f=r.p.map((v,i)=>v>=cuts[i]);if(f.slice(0,4).some(Boolean))counts[0]++;f.forEach((v,k)=>{if(v)counts[k+1]++})}
 pendingEntry={n:t.length,counts};let now=new Date();
 $('when').value=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);$('effort').value='';extra.forEach(k=>$(k).value='');
 $('recordSummary').textContent=t.length+' scored windows. Near silence and partial windows are excluded. Use only recordings of the same person.';
 $('logBox').showModal()
};
$('entry').onsubmit=e=>{
 e.preventDefault();let row={...pendingEntry,date:$('when').value,c:+$('situation').value,effort:$('effort').value===''?null:+$('effort').value};
 for(let k of extra)row[k]=$(k).value===""?null:+$(k).value;
 if(!valid(row))return;
 if(log.length>=100){$('recordSummary').textContent='Export your log and begin a new one. The limit is 100 sessions.';return}
 log.push(row);used={audio:audio.src,row};$('logBox').close();toy=false;$('trackContext').value='';$('importStatus').textContent='Added one session. Export to keep it.';render();location.hash='tracker'
};
$('toy').onclick=()=>{toy=!toy;$('trackContext').value='';$('importStatus').replaceChildren();render()};
$('measure').onchange=$('trackContext').onchange=$('trackType').onchange=render;
$('saveLog').onclick=()=>{
 let b=new Blob([JSON.stringify({format:'SP-log-v1',model:'v3',contexts,types,sessions:log},null,2)],{type:'application/json'});
 let a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='StutterPilot_Log.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
};
$('importLog').onclick=()=>{$('readLog').value='';$('readLog').click()};
$('readLog').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(f.size>200000)throw Error();
  let v=JSON.parse(await f.text());
  if(v.format!=='SP-log-v1'||v.model!=='v3'||!Array.isArray(v.sessions)||v.sessions.length>100||!v.sessions.length||!v.sessions.every(valid))throw Error();
  let merged=new Map(log.map(r=>[JSON.stringify(r),r]));
  for(let record of v.sessions){let {n,counts,date,c,effort}=record;
    let r={n,counts,date,c,effort};for(let k of extra)r[k]=record[k]??null;if(!merged.has(JSON.stringify(r)))merged.set(JSON.stringify(r),r)
  }
  if(merged.size>100)throw Error();
  log=[...merged.values()];toy=false;$('trackContext').value='';$('importStatus').textContent='Log merged. Identical rows are shown once.';render()
 }catch{$('importStatus').textContent='Choose a StutterPilot log for this model. The combined limit is 100 sessions.'}
};
render()
})();
