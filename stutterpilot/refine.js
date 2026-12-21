'use strict';
(()=>{
 const tour=[
 ['Listen to one window','Start with the 15-second synthetic sample. Play it and use the arrows to move three seconds at a time. A coral mark covers a complete window.','play'],
 ['Check the words','Compare the two drafts with the reference. In the sample, listen for “um” in the second window. The two drafts handle it differently.','jump'],
 ['Read detector scores','Choose a cell to replay the sound. A dot marks a threshold crossing. A missing mark cannot rule out a disfluency.','near']
 ];
 let step=0;
 function show(){
  $('tourBody').innerHTML='<p class="kicker">Speech Studio · '+(step+1)+' / 3</p><h2 id="tourTitle">'+tour[step][0]+'</h2><p>'+tour[step][1]+'</p>';
  $('tourBack').disabled=step===0;$('tourNext').textContent=step===2?'Done':'Next'
 }
 $('tourStart').onclick=()=>{audio.pause();step=0;show();$('tour').showModal()};
 $('tourNext').onclick=()=>{if(step<2){step++;show()}else $('tour').close()};
 $('tourBack').onclick=()=>{if(step>0){step--;show()}};
 $('tourGo').onclick=()=>{$('tour').close();let el=$(tour[step][2]);if(el.closest('#advanced'))$('advanced').open=true;el.scrollIntoView({block:'center'});el.focus({preventScroll:true})};
 document.querySelectorAll('dialog').forEach(d=>{
  const h=d.querySelector('h2');
  if(h&&!d.hasAttribute('aria-labelledby')){h.id=h.id||d.id+'Name';d.setAttribute('aria-labelledby',h.id)}
 });
 window.addEventListener('hashchange',()=>{
  const h=document.querySelector('main>section:not([hidden]) h1');
  if(h){h.tabIndex=-1;h.focus({preventScroll:true});window.scrollTo(0,0)}
 });
 $('heat').addEventListener('keydown',e=>{
  const b=e.target.closest('[data-score]');if(!b||!e.key.startsWith('Arrow'))return;
  const i=+b.dataset.index+(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0);
  const k=+b.dataset.score+(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0);
  e.preventDefault();$('heat').querySelector('[data-index="'+i+'"][data-score="'+k+'"]')?.focus()
 });
 $('heat').addEventListener('focusin',e=>{
  if(!e.target.matches('[data-score]'))return;
  const left=$('heat').querySelector('.matrix span').getBoundingClientRect().right+5;
  const rect=e.target.getBoundingClientRect();
  if(rect.left<left)$('heat').scrollLeft+=rect.left-left;
 });
 $('trends').addEventListener('keydown',e=>{
  const b=e.target.closest('[data-moment]');if(!b)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();(e.key==='ArrowLeft'?b.previousElementSibling:b.nextElementSibling)?.focus()}
 })
})();
