'use strict';
(()=>{
  const listen=$('clipPlay'), wave=$('homeWave'), error=$('clipError');
  const choices=[...$('clipTabs').querySelectorAll('button')];
  const examples=[
    {index:0, label:3, match:'i i', found:'The detector flagged the repeated “I”.', missed:'The detector missed the repeated “I”.'},
    {index:1, label:4, match:'um', found:'The detector flagged a filler.', missed:'The transcript kept “um”. The detector missed it.'}
  ];
  let player, url, animation;
  const stop=()=>{
    if(player)player.pause();
    cancelAnimationFrame(animation);
    listen.innerHTML=icon('play');
    listen.setAttribute('aria-label','Play example');

  };
  const reset=()=>{stop();wave.style.setProperty('--elapsed','0%');if(player)player.currentTime=0};
  window.addEventListener('hashchange',reset);
  window.addEventListener('pagehide',reset);
  $('homeWatch').onclick=()=>{reset();$('watch').click()};
  function update(){
    if(!player||player.paused)return;
    wave.style.setProperty('--elapsed',(100*player.currentTime/3)+'%');
    animation=requestAnimationFrame(update);
  }
  listen.onclick=()=>{
    if(!player)return;
    if(!player.paused){stop();return}
    error.textContent='';
    const current=player;
    current.play().then(()=>{
      if(current!==player||current.paused)return;
      listen.innerHTML=icon('pause');
      listen.setAttribute('aria-label','Pause example');
      update();
    }).catch(e=>{
      if(current!==player||e.name==='AbortError')return;
      stop();error.textContent='Playback unavailable. Open Speech Studio to read the full transcript.';
    });
  };
  function peaks(buffer){
    const pcm=new Int16Array(buffer), width=105, step=Math.floor(pcm.length/width);
    const values=Array.from({length:width},(_,i)=>{
      let peak=0;
      for(let j=i*step;j<(i+1)*step;j++)peak=Math.max(peak,Math.abs(pcm[j]));
      return peak;
    });
    const max=Math.max(...values,1);
    const bars=values.map((v,i)=>{
      const r=Math.max(.45,Math.pow(v/max,.68)*34);
      return '<path d="M'+(i*4+2)+' '+(36-r)+'v'+2*r+'"/>';
    }).join('');
    const svg='<svg viewBox="0 0 420 72" preserveAspectRatio="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round">'+bars+'</svg>';
    wave.innerHTML=svg+svg;
  }
  demoSource.then(([data,buf])=>{
    if(buf.byteLength!==480044)throw Error('Unexpected recording length');
    const head=buf.slice(0,44), view=new DataView(head);
    view.setUint32(4,96036,true);view.setUint32(40,96000,true);
    function choose(n){
      reset();
      if(url)URL.revokeObjectURL(url);
      const example=examples[n], row=data[example.index];
      const pcm=buf.slice(44+example.index*96000,44+(example.index+1)*96000);
      url=URL.createObjectURL(new Blob([head,pcm],{type:'audio/wav'}));
      player=new Audio(url);
      player.onended=reset;
      peaks(pcm);
      choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
      $('homePlain').textContent=row.text;
      const draft=$('homePilot'), pos=row.pilot.indexOf(example.match);
      draft.textContent=row.pilot;
      if(pos>=0){
        const mark=document.createElement('mark');
        mark.textContent=example.match;
        draft.replaceChildren(row.pilot.slice(0,pos),mark,row.pilot.slice(pos+example.match.length));
      }
      $('homeFinding').textContent=row.p[example.label]>=cuts[example.label]?example.found:example.missed;
      listen.disabled=false;error.textContent='';
    }
    choices.forEach((b,i)=>b.onclick=()=>choose(i));
    choose(0);
  }).catch(()=>{
    error.textContent='Example unavailable. Reload to try again.';
    choices.forEach(b=>b.disabled=true);
  });
})();
