/* Otla3li v131 — generated, non-copyrighted call ring and ringback tones. */
(function(){
  'use strict';
  let context=null, gain=null, oscillators=[], timer=0, mode='';
  function getContext(){
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C)return null;
    if(!context){
      context=new C();
      gain=context.createGain();
      gain.gain.value=0;
      gain.connect(context.destination);
      [425,480].forEach((frequency)=>{
        const oscillator=context.createOscillator();
        oscillator.type='sine';
        oscillator.frequency.value=frequency;
        oscillator.connect(gain);
        oscillator.start();
        oscillators.push(oscillator);
      });
    }
    return context;
  }
  function stop(){
    mode='';
    if(timer){clearTimeout(timer);timer=0;}
    try{
      if(context&&gain){
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(0,context.currentTime,0.018);
      }
    }catch(_){}
    try{if(navigator.vibrate)navigator.vibrate(0);}catch(_){}
  }
  function unlock(){
    try{
      const ctx=getContext();
      if(ctx&&ctx.state==='suspended')return ctx.resume().catch(()=>{});
    }catch(_){}
    return Promise.resolve();
  }
  async function start(kind){
    stop();
    const ctx=getContext();
    if(!ctx)return;
    mode=kind==='incoming'?'incoming':'outgoing';
    try{if(ctx.state==='suspended')await ctx.resume();}catch(_){}
    if(!mode)return;
    const pattern=mode==='incoming'
      ?[[true,650],[false,220],[true,650],[false,1550]]
      :[[true,1800],[false,4200]];
    let index=0;
    const step=()=>{
      if(!mode||!context||!gain)return;
      const item=pattern[index];
      try{
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(item[0]?0.058:0,context.currentTime,0.022);
      }catch(_){}
      if(mode==='incoming'&&item[0]){
        try{if(navigator.vibrate)navigator.vibrate([420,140,420]);}catch(_){}
      }
      timer=setTimeout(()=>{
        index=(index+1)%pattern.length;
        step();
      },item[1]);
    };
    step();
  }
  let gestureBound=false;
  function bindGestureUnlock(){
    if(gestureBound||typeof document==='undefined')return;
    gestureBound=true;
    const onGesture=()=>{void unlock();};
    document.addEventListener('pointerdown',onGesture,{once:true,capture:true,passive:true});
    document.addEventListener('keydown',onGesture,{once:true,capture:true});
  }
  bindGestureUnlock();
  window.rimCallToneV131={start,stop,unlock};
})();