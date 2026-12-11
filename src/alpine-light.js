import {Color,MathUtils,Vector3} from 'three';

// The three art-directed stops can also be traversed using Aspen's solar day.
// Phase 0 = moonlight, 1 = alpenglow, 2 = daylight. Real time never depends
// on the playback speed, even in the middle of a snow-removal exercise.
export const lightModes=[
  {id:'sunset',label:'Alpenglow',icon:'twilight',phase:1},
  {id:'night',label:'Night',icon:'moon',phase:0},
  {id:'day',label:'Daylight',icon:'sun',phase:2},
  {id:'local',label:'Aspen time',icon:'clock'}
];
export function solarPhase(epoch){
  const date=new Date(epoch*1000);
  const day=(epoch-Date.UTC(date.getUTCFullYear(),0,1)/1000)/86400;
  const declination=.409*Math.sin(2*Math.PI*(day-80)/365.25);
  const angle=(epoch/86400%1-.5-106.8695/360)*Math.PI*2;
  const latitude=MathUtils.degToRad(39.2225);
  const elevation=Math.asin(Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(angle));
  return MathUtils.smoothstep(elevation,-.20,.03)+MathUtils.smoothstep(elevation,.03,.43);
}

export function createLighting(scene,renderer,preferred){
  let mode=lightModes.find(m=>m.id===preferred)??lightModes[0];
  const phase={value:mode.phase??solarPhase(Date.now()/1000)},clock={value:0},cloud={value:0};
  const sun=scene.getObjectByName('Last direct light'),sky=scene.getObjectByName('Open sky fill');
  const rim=scene.getObjectByName('Ridge skylight'),dome=scene.getObjectByName('Sky bounce');
  const gold=new Color('#ffad76'),moon=new Color('#9cbbff'),daylight=new Color('#fff0db');
  const dusk=new Color('#606e99'),blue=new Color('#1d3458'),day=new Color('#a2c5df');
  const storm=new Color('#8294b6'),source=new Vector3();
  const uniforms={phase,clock,cloud,sunDir:{value:new Vector3()}};
  scene.userData.light=uniforms;
  return {
    get mode(){return mode;},
    cycle(){mode=lightModes[(lightModes.indexOf(mode)+1)%lightModes.length];return mode;},
    update(dt,time,cover){
      const goal=mode.phase??solarPhase(Date.now()/1000);
      let value=phase.value+(goal-phase.value)*(1-Math.exp(-dt*4));
      if(Math.abs(goal-value)<.002)value=goal;
      phase.value=value;clock.value=time;cloud.value=cover;
      const night=Math.max(1-value,0),light=Math.max(value-1,0),warm=1-night-light;
      const blend=(a,b,c)=>night*a+warm*b+light*c;
      source.set(-102,blend(80,51,134),blend(-56,48,64)).normalize();
      uniforms.sunDir.value.copy(source);
      sun.position.copy(source).multiplyScalar(165);
      sun.color.copy(gold).lerp(moon,night).lerp(daylight,light);
      sun.intensity=blend(.78,3.35,2.56)*(1-.72*cover);
      sky.intensity=blend(.34,.73,1.04)*(1-.18*cover);
      rim.intensity=blend(.28,.59,.52);
      dome.intensity=blend(.19,.51,.78);
      scene.environmentIntensity=blend(.23,.42,.54)+cover*.052;
      scene.fog.color.copy(dusk).lerp(blue,night).lerp(day,light).lerp(storm,cover*.6);
      renderer.toneMappingExposure=blend(.78,.89,.96);
    }
  };
}
