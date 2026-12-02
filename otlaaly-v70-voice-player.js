/* Otlaaly v70: compact accessible voice-note player. */
(()=>{
  'use strict';
  let activeAudio=null;
  const format=(seconds)=>{
    if(!Number.isFinite(seconds)||seconds<0)return '0:00';
    const whole=Math.floor(seconds);
    return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
  };
  const bars=[8,13,19,11,24,16,9,21,14,26,12,18,8,23,15,10,20,27,13,18,9,22,14,25,11,17,8,20,13,23,10,16];
  window.rimCreateVoicePlayerV70=(url,knownDuration)=>{
    const root=document.createElement('div');
    root.className='rim-voice-player-v70';
    root.setAttribute('role','group');
    root.setAttribute('aria-label','مشغل الرسالة الصوتية');
    const audio=document.createElement('audio');
    audio.preload='metadata';
    audio.src=url;
    audio.hidden=true;
    const play=document.createElement('button');
    play.type='button';
    play.className='rim-voice-play-v70';
    play.textContent='▶';
    play.setAttribute('aria-label','تشغيل الرسالة الصوتية');
    const body=document.createElement('div');
    body.className='rim-voice-body-v70';
    const waveform=document.createElement('div');
    waveform.className='rim-voice-wave-v70';
    waveform.setAttribute('aria-hidden','true');
    const waveBars=[];
    bars.forEach((height)=>{
      const bar=document.createElement('i');
      bar.style.height=height+'px';
      waveBars.push(bar);
      waveform.append(bar);
    });
    const timeline=document.createElement('div');
    timeline.className='rim-voice-timeline-v70';
    const current=document.createElement('span');
    current.className='rim-voice-current-v70';
    current.textContent='0:00';
    const seek=document.createElement('input');
    seek.type='range';
    seek.min='0';
    seek.max='1000';
    seek.value='0';
    seek.step='1';
    seek.className='rim-voice-seek-v70';
    seek.setAttribute('aria-label','موضع تشغيل الرسالة الصوتية');
    const total=document.createElement('span');
    total.className='rim-voice-total-v70';
    total.textContent=knownDuration?format(Number(knownDuration)):'0:00';
    timeline.append(current,seek,total);
    body.append(waveform,timeline);
    const speed=document.createElement('button');
    speed.type='button';
    speed.className='rim-voice-speed-v70';
    speed.textContent='1×';
    speed.setAttribute('aria-label','سرعة التشغيل: مرة واحدة');
    const speeds=[1,1.5,2];
    let speedIndex=0;
    const paint=(value)=>{
      const pct=Math.max(0,Math.min(100,Number(value)||0));
      seek.style.setProperty('--rim-progress',pct+'%');
      seek.value=String(Math.round(pct*10));
      const played=Math.floor((pct/100)*waveBars.length);
      waveBars.forEach((bar,index)=>bar.classList.toggle('is-played',index<played));
    };
    const duration=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:Number(knownDuration)||0;
    const refresh=()=>{
      current.textContent=format(audio.currentTime||0);
      total.textContent=format(duration());
      paint(duration()?((audio.currentTime||0)/duration())*100:0);
    };
    play.addEventListener('click',async()=>{
      if(activeAudio&&activeAudio!==audio){
        activeAudio.pause();
        activeAudio.currentTime=0;
      }
      if(audio.paused){
        try{
          activeAudio=audio;
          await audio.play();
        }catch(error){
          play.textContent='▶';
          play.setAttribute('aria-label','تعذر التشغيل؛ اضغط للمحاولة مجدداً');
          current.textContent='تعذر التشغيل';
        }
      }else{
        audio.pause();
      }
    });
    audio.addEventListener('play',()=>{
      activeAudio=audio;
      play.textContent='Ⅱ';
      play.setAttribute('aria-label','إيقاف مؤقت');
    });
    audio.addEventListener('pause',()=>{
      play.textContent='▶';
      play.setAttribute('aria-label','متابعة التشغيل');
    });
    audio.addEventListener('loadedmetadata',refresh);
    audio.addEventListener('durationchange',refresh);
    audio.addEventListener('timeupdate',refresh);
    audio.addEventListener('ended',()=>{
      audio.currentTime=0;
      refresh();
      play.textContent='▶';
      play.setAttribute('aria-label','إعادة تشغيل الرسالة الصوتية');
      if(activeAudio===audio)activeAudio=null;
    });
    audio.addEventListener('error',()=>{
      current.textContent='تعذر تحميل الصوت';
      play.disabled=true;
      play.setAttribute('aria-label','تعذر تحميل الرسالة الصوتية');
    });
    seek.addEventListener('input',()=>{
      const totalSeconds=duration();
      if(totalSeconds>0)audio.currentTime=(Number(seek.value)/1000)*totalSeconds;
      refresh();
    });
    speed.addEventListener('click',()=>{
      speedIndex=(speedIndex+1)%speeds.length;
      audio.playbackRate=speeds[speedIndex];
      speed.textContent=speeds[speedIndex]+'×';
      speed.setAttribute('aria-label','سرعة التشغيل: '+speeds[speedIndex]+' مرة');
    });
    root.append(play,body,speed,audio);
    refresh();
    return root;
  };
})();