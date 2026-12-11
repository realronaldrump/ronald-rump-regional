// A scaled terminal radar with a rotating antenna. Plots are measured on beam
// crossings and held between scans; their coordinates are shared by both scopes.
import {Vector3,MathUtils} from 'three';
import {samplePosition,flightPhaseAt} from './flight-plan.js';
export const RADAR_SITE={x:70.1,z:18.9};
export const SCAN_TIME=4;
export const FEET_PER_UNIT=2.5/.3048;
export const FIELD_ELEVATION=7838;
const TAU=Math.PI*2;
export const sweepAngle=time=>MathUtils.euclideanModulo(time,SCAN_TIME)/SCAN_TIME*TAU;
function azimuth(p){return MathUtils.euclideanModulo(Math.atan2(p.x-RADAR_SITE.x,RADAR_SITE.z-p.z),TAU);}
const at=new Vector3(),before=new Vector3(),after=new Vector3();
function makePlot(f,time){
  const phase=flightPhaseAt(time,f.gateIndex);
  samplePosition(phase,f.gateIndex,at);
  samplePosition(flightPhaseAt(time-.1,f.gateIndex),f.gateIndex,before);samplePosition(flightPhaseAt(time+.1,f.gateIndex),f.gateIndex,after);
  const vx=(after.x-before.x)*5,vz=(after.z-before.z)*5;
  return {x:at.x,z:at.z,altitude:Math.round(FIELD_ELEVATION+Math.max(0,at.y-.088)*FEET_PER_UNIT),
    speed:Math.round(Math.hypot(vx,vz)*2.5/.514444),course:MathUtils.euclideanModulo(Math.atan2(vx,-vz),TAU),
    grounded:at.y<.2,time,id:f.id};
}
export function createSurveillance(){
  const tracks=new Map();let lastTime=null;
  function integrate(t0,t1,now,flights){
    for(const f of flights){
      const phase0=flightPhaseAt(t0,f.gateIndex),phase1=flightPhaseAt(t1,f.gateIndex);
      samplePosition(phase0,f.gateIndex,before);const a0=azimuth(before);
      samplePosition(phase1,f.gateIndex,after);const a1=azimuth(after);
      const angleDelta=Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0));
      const gap=MathUtils.euclideanModulo(a0-sweepAngle(t0),TAU);
      const relativeSweep=(t1-t0)*TAU/SCAN_TIME-angleDelta;
      if(relativeSweep<=0||gap>relativeSweep)continue;
      const hit=t0+(t1-t0)*gap/relativeSweep;
      let history=tracks.get(f.id);if(!history){history=[];tracks.set(f.id,history);}
      if(history.length&&hit-history[0].time<.1)continue;
      history.unshift(makePlot(f,hit));if(history.length>6)history.pop();
    }
  }
  return {tracks,update(time,flights){
    if(time===lastTime)return;
    let from=lastTime;
    if(from===null||time<from||time-from>SCAN_TIME*6){tracks.clear();from=time-5*SCAN_TIME;}
    const n=Math.ceil((time-from)/.24);
    for(let i=0;i<n;i++)integrate(from+(time-from)*i/n,from+(time-from)*(i+1)/n,time,flights);
    lastTime=time;
  }};
}
