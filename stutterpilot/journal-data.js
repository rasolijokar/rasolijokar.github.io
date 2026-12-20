'use strict';
const speechJournal=(()=>{
 const situations=['Conversation','Phone call','Reading','Presentation','Monologue','Other','Video call','Ordering something','Class or meeting','Talking with a friend'];
 const ratings={satisfaction:'Satisfaction',effort:'Effort',discomfort:'Discomfort',perception:'Perceived stuttering'};
 const outcomes=['Yes','Partly','No','I chose not to speak'];
 const supports=[
   ['Time to finish','Please give me time to finish, even if I pause. I’ll let you know when I’m done.'],
   ['No one filled in words','Please let me finish my own words, even if you know what I’m going to say.'],
   ['Someone listened closely','Please focus on what I’m saying. You can ask if something is unclear.'],
   ['A quieter space','Could we move somewhere quieter so I can share what I have in mind?'],
   ['A clear turn to speak','I’d like a turn to share my thoughts. Could you leave a little space for me to join in?'],
   ['A patient phone listener','I’m still here if you hear a pause. Please stay on the line and give me time to answer.'],
   ['A choice of how to respond','I’d like the option to type part of my answer or follow up in writing.'],
   ['Something else',null],['Nothing in particular',null],['Not sure',null]
 ];
 const index=(x,list)=>Number.isInteger(x)&&x>=0&&x<list.length;
 function clean(r,legacy=false){
   if(!r||!index(r.c,situations)||typeof r.date!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.date))throw Error();
   const time=Date.parse(r.date+'Z');
   if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,16)!==r.date)throw Error();
   const row={date:r.date,c:r.c,n:r.n,counts:r.counts};
   if(!legacy&&r.n===null&&r.counts===null){/* Self-report without audio. */}
   else if(!Number.isInteger(r.n)||r.n<1||r.n>20||!Array.isArray(r.counts)||r.counts.length!==6||
    !r.counts.every(k=>Number.isInteger(k)&&k>=0&&k<=r.n)||
    r.counts[0]<Math.max(...r.counts.slice(1,5))||r.counts[0]>r.counts.slice(1,5).reduce((x,y)=>x+y,0))throw Error();
   for(const k of Object.keys(ratings)){
     if(r[k]!=null&&(!Number.isInteger(r[k])||r[k]<0||r[k]>10))throw Error();
     row[k]=r[k]??null;
   }
   for(const [k,list] of [['message',outcomes],['support',supports]]){
     if(!legacy&&r[k]!=null&&!index(r[k],list))throw Error();
     row[k]=legacy?null:r[k]??null;
   }
   if(!legacy&&r.next!=null&&(!index(r.next,supports)||!supports[r.next][1]))throw Error();
   row.next=legacy?null:r.next??null;
   if(!row.n&&row.next==null&&row.message==null&&row.support==null&&Object.keys(ratings).every(k=>row[k]==null))throw Error();
   return row
 }
 function merge(log,file){
   if(!file||!['SP-log-v1','SP-log-v2'].includes(file.format)||file.model!=='v3'||!Array.isArray(file.sessions)||!file.sessions.length||file.sessions.length>500)throw Error();
   let m=new Map(log.map(r=>[JSON.stringify(r),r]));
   for(const raw of file.sessions){
     let row=clean(raw,file.format==='SP-log-v1'),key=JSON.stringify(row);if(!m.has(key))m.set(key,row)
   }
   if(m.size>500)throw Error();
   return [...m.values()]
 }
 const rate=(row,type)=>row.n?100*row.counts[type]/row.n:null;
 const mean=vs=>vs.length?vs.reduce((a,b)=>a+b,0)/vs.length:null;
 function stats(records,type,key){
   const scored=records.filter(r=>r.n),values=scored.map(r=>rate(r,type)),avg=mean(values);
   const sd=values.length>1?Math.sqrt(values.reduce((s,v)=>s+(v-avg)**2,0)/(values.length-1)):null;
   const reported=records.filter(r=>r.message!=null&&r.message!==3);
   const voiced=reported.filter(r=>r.message===0);
   const moments=supports.map(([label,note],i)=>({label,note,i,n:voiced.filter(r=>r.support===i).length})).filter(s=>s.note&&s.n).sort((a,b)=>b.n-a.n);
   const rated=records.filter(r=>r[key]!=null);
   return {scored,avg,sd,reported,voiced,moments,rated,averageRating:mean(rated.map(r=>r[key]))}
 }
 return {clean,merge,stats,rate,situations,ratings,outcomes,supports}
})();
if(typeof module!=='undefined')module.exports=speechJournal;
