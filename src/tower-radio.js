// Only the tower owns an audio context. All ambience is synthesized at playback;
// the compact voice bank is produced by scripts/generate-radio.py.
import {MathUtils} from 'three';
import {winterCycle,winterState,flightTimeAt} from './winter-schedule.js';
import {weatherAt} from './weather-model.js';
const groundCalls=new Set(['stand','push','taxi','holdback']);
const winterCalls=[[18,'weather-west'],[48,'snow-closing'],[52,'snow-entry'],[109,'snow-hold'],[129,'snow-check'],[135,'snow-clear'],[136.7,'snow-open']];
const events=[
  [7,'final'],[15,'landback'],[52,'exit'],[117,'stand'],[229,'push'],
  [256.5,'taxi'],[264,'holdback'],[281,'lineup'],[293,'takeoff'],[301,'takeback'],[330,'departure']
];
export function createTowerAudio(caption){
  let ctx,master,radio,airbus,noise,wind,engines=[],voices=null,cues=null,loading=null;
  let runwayClosed=false,pending=[];
  let channel='TWR',on=false,inTower=false,playing=true,last=null,lastMix=0,transmission=null,lastIssue=-50,serial=0;
  function init(){
    if(ctx)return;
    const AudioEngine=window.AudioContext||window.webkitAudioContext;if(!AudioEngine)return;
    ctx=new AudioEngine();master=ctx.createGain();master.gain.value=0;
    const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=6;
    master.connect(limiter).connect(ctx.destination);
    radio=ctx.createGain();radio.gain.value=.71;radio.connect(master);
    airbus=ctx.createGain();airbus.gain.value=.52;airbus.connect(master);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);let brown=0,seed=3791;
    for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=2*seed/4294967296-1;brown=.957*brown+.043*x;data[i]=.37*x+2.5*brown;}
    function bed(freq,volume){
      const src=ctx.createBufferSource(),flt=ctx.createBiquadFilter(),gain=ctx.createGain();
      src.buffer=noise;src.loop=true;flt.type='lowpass';flt.frequency.value=freq;gain.gain.value=volume;
      src.connect(flt).connect(gain).connect(airbus);src.start();return gain;
    }
    wind=bed(650,.032);
    for(let i=0;i<3;i++){
      const common=ctx.createGain(),pan=ctx.createStereoPanner(),tone=ctx.createOscillator(),upper=ctx.createOscillator();
      const hiss=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),fanGain=ctx.createGain(),turbineGain=ctx.createGain();
      common.gain.value=.001;tone.type='triangle';upper.type='sine';hiss.buffer=noise;hiss.loop=true;filter.type='lowpass';filter.Q.value=.54;
      fanGain.gain.value=.17;turbineGain.gain.value=.055;hiss.connect(filter).connect(common);tone.connect(fanGain).connect(common);upper.connect(turbineGain).connect(common);
      common.connect(pan).connect(airbus);tone.start();upper.start();hiss.start(0,i*.417);engines.push({common,pan,tone,upper,filter,lastDistance:null});
    }
  }
  async function loadVoice(){
    if(voices&&cues)return true;
    if(!loading)loading=Promise.all([fetch('/radio/tower.m4a').then(r=>{if(!r.ok)throw new Error('Voice bank unavailable');return r.arrayBuffer();}),
      fetch('/radio/cues.json').then(r=>r.json())]).then(async([bytes,map])=>{voices=await ctx.decodeAudioData(bytes);cues=map;return true;})
      .catch(()=>{loading=null;return false;});
    return loading;
  }
  function powered(){return ctx&&inTower&&on&&playing&&!document.hidden;}
  function squelch(when,duration,gain){
    const src=ctx.createBufferSource(),band=ctx.createBiquadFilter(),env=ctx.createGain();src.buffer=noise;
    band.type='bandpass';band.frequency.value=1830;band.Q.value=.8;
    env.gain.setValueAtTime(gain,when);env.gain.exponentialRampToValueAtTime(.001,when+duration);
    src.connect(band).connect(env).connect(radio);src.start(when,.16);src.stop(when+duration+.01);
    src.onended=()=>{src.disconnect();band.disconnect();env.disconnect();};
  }
  function stopCall(){pending=[];serial++;if(transmission){const src=transmission;transmission=null;src.onended=null;try{src.stop();}catch{}src.disconnect();}caption('');}
  function speak(key){
    if(!powered()||!voices||!cues?.[key]||transmission)return false;
    const [offset,duration,text]=cues[key],t=ctx.currentTime;
    const src=ctx.createBufferSource();src.buffer=voices;src.connect(radio);transmission=src;lastIssue=t;
    squelch(t,.085,.32);src.start(t+.095,offset,duration);caption(text);
    src.onended=()=>{src.disconnect();if(transmission!==src)return;transmission=null;if(powered())squelch(ctx.currentTime,.19,.27);caption('');};
    return true;
  }
  function output(){if(!ctx)return;master.gain.setTargetAtTime(powered()?.76:0,ctx.currentTime,.045);if(!powered())stopCall();}
  function setPlaying(run){if(run!==playing){playing=run;output();last=null;}}
  function unlock(){
    init();if(!ctx)return;
    ctx.resume().catch(()=>{});const epoch=++serial;loadVoice().then(ok=>{if(ok&&epoch===serial&&powered())speak(runwayClosed?(channel==='TWR'?'closed-opening':'ground-closed'):(channel==='TWR'?'opening':'ground-opening'));});
  }
  document.addEventListener('visibilitychange',()=>{last=null;output();if(ctx){if(document.hidden)ctx.suspend().catch(()=>{});else if(inTower&&on)ctx.resume().catch(()=>{});}});
  return {
    setPlaying,
    enter(gesture=true){inTower=true;last=null;if(!ctx)on=gesture;if(on)unlock();output();return on;},
    leave(){inTower=false;last=null;output();if(ctx)ctx.suspend().catch(()=>{});},
    tune(){channel=channel==='TWR'?'GND':'TWR';stopCall();if(powered())unlock();return channel;},
    toggle(){on=!on;if(on)unlock();output();if(!on&&ctx)ctx.suspend().catch(()=>{});return on;},
    update(time,flights,camera,forward,run,override=null){
      const closing=override||winterState(time);runwayClosed=closing.closed;setPlaying(run);
      if(!powered())return;
      const now=ctx.currentTime;
      if(now>lastMix+.08){
        const step=Math.max(.001,now-lastMix);lastMix=now;
        flights.forEach((f,i)=>{
          const e=engines[i];if(!e)return;
          const dx=f.position.x-camera.position.x,dz=f.position.z-camera.position.z,dy=f.position.y-camera.position.y;
          const distance=Math.max(1,Math.hypot(dx,dz,dy)),horizontal=Math.max(.01,Math.hypot(dx,dz));
          const pan=MathUtils.clamp((-forward.z*dx+forward.x*dz)/horizontal,-1,1);
          const power=f.t>=293&&f.t<335?.96:f.airborne?.49:f.t>119&&f.t<234?.045:.26;
          const radial=e.lastDistance===null?0:MathUtils.clamp((distance-e.lastDistance)/step,-19,19);
          e.lastDistance=distance;const doppler=343/(343+2.5*radial);
          e.pan.pan.setTargetAtTime(pan*.86,now,.12);e.common.gain.setTargetAtTime((.095+.57*power)/(1+(distance/42)**1.45),now,.16);
          e.filter.frequency.setTargetAtTime((390+1950*power)/(1+distance*.0032),now,.14);
          e.tone.frequency.setTargetAtTime((44+75*power+i*2.7)*doppler,now,.14);e.upper.frequency.setTargetAtTime((287+790*power+i*11)*doppler,now,.18);
        });
        wind.gain.setTargetAtTime(.021+.0026*weatherAt(time,38,24).windMph,now,.3);
      }
      if(last!==null&&time>last&&time-last<6){
        const span=time-last;
        if(channel==='TWR'&&closing.stage!=='yielding')for(const [at,key] of winterCalls){
          if(MathUtils.euclideanModulo(closing.cycleTime-at,winterCycle)<span)
            pending.push({key,expiry:time+(key==='snow-open'?24:13)});
        }
        for(const f of flights){
          const phaseSpan=flightTimeAt(time,f.gateIndex)-flightTimeAt(last,f.gateIndex);
          for(const [at,key] of events){
            if(key==='lineup'&&runwayClosed)continue;
            if((channel==='GND')===groundCalls.has(key)&&phaseSpan>0&&MathUtils.euclideanModulo(f.t-at,432)<phaseSpan)
              pending.push({key:f.id.slice(0,2)+'-'+key,expiry:time+8});
          }
        }
      }else if(last!==null&&time!==last){pending=[];}
      pending=pending.filter(r=>r.expiry>=time);
      if(pending.length&&now-lastIssue>1.2&&speak(pending[0].key))pending.shift();
      last=time;
    },
    get state(){return {channel,enabled:on,active:!!powered(),voiceReady:!!voices,transmitting:!!transmission,context:ctx?.state};}
  };
}
