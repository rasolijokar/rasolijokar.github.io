'use strict';
const speechJournal=(()=>{
 const situations=['Conversation','Phone call','Reading','Presentation','Monologue','Other','Video call','Ordering something','Class or meeting','Talking with a friend','At home','At work','Talking to a stranger','Classroom','Public speaking'];
 const ratings={satisfaction:'Satisfaction',effort:'Effort',comfort:'Comfort',discomfort:'Discomfort (legacy)',perception:'Perceived stuttering'};
 const outcomes=['Yes','Partly','No','I chose not to speak'];
 const supports=[
   ['Time to finish','Please give me time to finish, even if I pause. I’ll let you know when I’m done.'],
   ['No one filled in words','Please let me finish my own words, even if you know what I’m going to say.'],
   ['Someone listened closely','Please focus on what I’m saying. You can ask if something is unclear.'],
   ['A quieter space','Could we move somewhere quieter so I can share what I have in mind?'],
   ['A clear turn to speak','I’d like a turn to share my thoughts. Could you leave a little space for me to join in?'],
   ['A patient phone listener','I’m still here if you hear a pause. Please stay on the line and give me time to answer.'],
   ['A choice of how to respond','I’d like the option to type part of my answer or follow up in writing.'],
   ['Something else',null],['Nothing in particular',null],['Not sure',null],['Disclose stuttering (optional)','I stutter. Please give me time to finish.']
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
   if(r.avoid!=null&&r.avoid!==0&&r.avoid!==1)throw Error();
   row.avoid=r.avoid??null;
   if(!row.n&&row.avoid==null&&row.next==null&&row.message==null&&row.support==null&&Object.keys(ratings).every(k=>row[k]==null))throw Error();
   return row
 }
 function merge(log,file){
   if(!file||!['SP-log-v1','SP-log-v2','SP-log-v3'].includes(file.format)||file.model!=='v3'||!Array.isArray(file.sessions)||(!file.sessions.length&&!personal(file))||file.sessions.length>500)throw Error();
   let m=new Map(log.map(r=>[JSON.stringify(r),r]));
   for(const raw of file.sessions){
     let row=clean(raw,file.format==='SP-log-v1'),key=JSON.stringify(row);if(!m.has(key))m.set(key,row)
   }
   if(m.size>500)throw Error();
   return [...m.values()]
 }
 // Display convention only. Short clips keep counts and all self-reports.
 const canCompare=row=>row.n>=5;
 const rate=(row,type)=>canCompare(row)?100*row.counts[type]/row.n:null;
 const mean=vs=>vs.length?vs.reduce((a,b)=>a+b,0)/vs.length:null;
 function stats(records,type,key){
   const scored=records.filter(canCompare),values=scored.map(r=>rate(r,type)),avg=mean(values);
   const sd=values.length>1?Math.sqrt(values.reduce((s,v)=>s+(v-avg)**2,0)/(values.length-1)):null;
   const reported=records.filter(r=>r.message!=null&&r.message!==3);
   const voiced=reported.filter(r=>r.message===0);
   const moments=supports.map(([label,note],i)=>({label,note,i,n:voiced.filter(r=>r.support===i).length})).filter(s=>s.note&&s.n).sort((a,b)=>b.n-a.n);
   const rated=records.filter(r=>r[key]!=null);
   return {scored,avg,sd,reported,voiced,moments,rated,averageRating:mean(rated.map(r=>r[key]))}
 }

 const order=[0,10,11,9,1,6,13,8,3,14,7,12,2,4,5];
 function personal(file){
   const value=file.listenerMessage??'';
   if(typeof value!=='string'||value.length>200)throw Error('Invalid message');
   return value
 }
 function wilson(k,n){
   if(!Number.isInteger(n)||n<1||!Number.isInteger(k)||k<0||k>n)throw RangeError('Invalid counts');
   const z=1.959963984540054,p=k/n,d=1+z*z/n;
   const center=(p+z*z/(2*n))/d,half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
   return [k===0?0:100*(center-half),k===n?100:100*(center+half)]
 }
 function pairRule(x,y,type){
   if(!canCompare(x)||!canCompare(y)||rate(x,type)===rate(y,type))return '';
   const a=wilson(x.counts[type],x.n),b=wilson(y.counts[type],y.n);
   if(a[0]<=b[1]&&b[0]<=a[1])return 'overlap';
   return x.satisfaction!=null&&y.satisfaction!=null&&
     (rate(x,type)-rate(y,type))*(x.satisfaction-y.satisfaction)>0?'concordant':''
 }
 // Exact binomial quantiles and absolute differences under independent sampling.
 function sampling(p,n,m){
   if(!(p>=.05&&p<=.6)||!Number.isInteger(n)||n<5||n>20||!Number.isInteger(m)||m<1||m>30)throw RangeError();
   function pmf(k){
     const a=[(1-p)**k];
     for(let i=1;i<=k;i++)a[i]=a[i-1]*(k-i+1)/i*p/(1-p);
     return a
   }
   function quantile(a,q){let s=0;return a.findIndex(v=>(s+=v)>=q-1e-12)}
   const limits=a=>[quantile(a,.025),quantile(a,.975)];
   const one=pmf(n),diff=Array(n+1).fill(0);
   one.forEach((a,i)=>one.forEach((b,j)=>diff[Math.abs(i-j)]+=a*b));
   return {one:limits(one),pooled:limits(pmf(n*m)),gap:1+quantile(diff,.95)}
 }
 return {canCompare,order,wilson,pairRule,personal,sampling,clean,merge,stats,rate,situations,ratings,outcomes,supports}
})();
if(typeof module!=='undefined')module.exports=speechJournal;
