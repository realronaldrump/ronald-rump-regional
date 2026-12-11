// A sound reconstruction driven by the range, bearing, speed and aircraft type
// of the rendered tracks. It does not retransmit a real-world radio receiver.
export function createAspenAmbience(){
  let ctx,bus,noise,cab,sources=[],muted=false,active=false,previous=-1;
  function init(){
    const AC=window.AudioContext||window.webkitAudioContext;if(ctx||!AC)return;
    ctx=new AC();bus=ctx.createGain();bus.gain.value=0;
    const limiter=ctx.createDynamicsCompressor();bus.connect(limiter).connect(ctx.destination);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);let seed=701,brown=0;
    const samples=noise.getChannelData(0);for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=seed/2147483648-1;brown=.96*brown+.04*v;samples[i]=v*.22+brown*3.9;}
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.loop=true;source.buffer=noise;filter.type='lowpass';filter.frequency.value=510;
    cab=ctx.createGain();cab.gain.value=.04;source.connect(filter).connect(cab).connect(bus);source.start();
    for(let i=0;i<5;i++){
      const tone=ctx.createOscillator(),fan=ctx.createOscillator(),a=ctx.createGain(),b=ctx.createGain(),h=ctx.createBufferSource(),lp=ctx.createBiquadFilter(),volume=ctx.createGain(),pan=ctx.createStereoPanner();
      tone.type='triangle';fan.type='sine';a.gain.value=.21;b.gain.value=.052;h.buffer=noise;h.loop=true;lp.type='lowpass';volume.gain.value=0;
      tone.connect(a).connect(volume);fan.connect(b).connect(volume);h.connect(lp).connect(volume);volume.connect(pan).connect(bus);
      tone.start();fan.start();h.start(0,.33*i);sources.push({tone,fan,volume,pan,lp});
    }
  }
  function switchOutput(){if(!ctx)return;const audible=active&&!muted&&!document.hidden;bus.gain.setTargetAtTime(audible?.67:0,ctx.currentTime,.04);
    if(audible)ctx.resume().catch(()=>{});else ctx.suspend().catch(()=>{});}
  document.addEventListener('visibilitychange',switchOutput);
  return {enter(gesture){active=true;if(gesture&&!ctx){muted=false;init();}if(!gesture&&!ctx)muted=true;switchOutput();return !muted;},
    leave(){active=false;switchOutput();},toggle(){muted=!muted;if(!muted)init();switchOutput();return !muted;},
    update(data,camera,dir,wind){if(!ctx||!active||muted||ctx.currentTime-previous<.12)return;
      const now=ctx.currentTime;previous=now;const nearby=data.map(a=>({a,d:a.physicalRange??(a.position.distanceTo(camera.position)*2.5)})).filter(p=>p.d<7500).sort((a,b)=>a.d-b.d);
      cab.gain.setTargetAtTime(.018+Math.min(35,wind||3)*.0015,now,.35);
      sources.forEach((s,i)=>{const p=nearby[i];if(!p){s.volume.gain.setTargetAtTime(0,now,.25);return;}
        const speed=p.a.speed||0,power=p.a.ground?Math.min(.64,.10+speed/160):.65,prop=/C17|C18|C20|PC12|BE[29]|H60|B06|H12|EC|DH8|AT7/.test(p.a.type);
        const dx=p.a.position.x-camera.position.x,dz=p.a.position.z-camera.position.z;
        s.pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,(-dir.z*dx+dir.x*dz)/Math.max(1,Math.hypot(dx,dz)))),now,.15);
        s.volume.gain.setTargetAtTime((.12+power*.44)/(1+(p.d/210)**1.38),now,.20);
        s.lp.frequency.setTargetAtTime((470+power*2100)/(1+p.d/3400),now,.16);
        s.tone.frequency.setTargetAtTime((prop?34:49)+power*(prop?64:109),now,.18);s.fan.frequency.setTargetAtTime((prop?112:394)+power*(prop?156:821),now,.15);
      });
    }};
}
