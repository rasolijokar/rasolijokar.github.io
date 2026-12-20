"use strict";
const textAudit=(()=>{
 const tokens=s=>s.toLowerCase().replace(/[’']/g,'').match(/[a-z0-9]+/g)||[];
 const repeats=a=>{
   let result=new Set();
   for(let n=1;n<=4;n++)for(let i=0;i+2*n<=a.length;i++){
     let seq=a.slice(i,i+n).join(' ');
     if(seq===a.slice(i+n,i+2*n).join(' '))result.add(seq);
   }
   return result
 };
 const find=s=>{let a=tokens(s);return [repeats(a),new Set(a.filter(t=>t==='um'||t==='uh'))]};
 function count(rows){
   let checks=[[0,0,0],[0,0,0]],paired=0;
   for(let r of rows){
     if(!r.ref?.trim()||typeof r.pilot!=='string'||typeof r.text!=='string')continue;
     paired++;
     let refs=find(r.ref), drafts=[find(r.pilot),find(r.text)];
     refs.forEach((set,k)=>{
       if(set.size){
         checks[k][2]++;
         drafts.forEach((d,j)=>{if([...set].some(p=>d[k].has(p)))checks[k][j]++})
       }
     })
   }
   return {paired,checks}
 }
 function closest(rows,cuts,only=null){
   let best=null;
   rows.forEach((r,i)=>{if(only===null||only===i)r.p?.forEach((v,k)=>{
     let gap=v-cuts[k];
     if(!best||Math.abs(gap)<Math.abs(best.gap))best={i,k,v,gap}
   })});
   return best
 }
 return {count,closest,tokens}
})();
if(typeof module!=='undefined')module.exports=textAudit;
