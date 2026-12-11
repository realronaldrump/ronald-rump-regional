/* A repeating 432-second sequence, with one runway slot per 144 seconds. */
import { CatmullRomCurve3, Vector3, MathUtils } from 'three';
import {flightPhaseAt} from './winter-schedule.js';
export {flightPhaseAt,flightTimeAt,wallTimeAtTraffic} from './winter-schedule.js';

export const period = 432;
export const gates = [-25, 0, 25];
export const schedule = [
  {id:'SP 218', airline:'Silverpine Air', type:'Embraer E175', registration:'N218SP', color:'#1d5964', accent:'#dfae73', title:'SILVERPINE', scale:1},
  {id:'NC 407', airline:'Northcrest', type:'Embraer E190', registration:'N407NC', color:'#233d69', accent:'#efb951', title:'NORTHCREST', scale:1.035},
  {id:'AV 632', airline:'Alpenglow', type:'Embraer E175', registration:'N632AV', color:'#893a40', accent:'#ede2bc', title:'ALPENGLOW', scale:.995}
];
// Noise-abatement departure from 33 towards Woody Creek. Beyond the north
// threshold the climb bends down-valley, offset from the 15 final approach.
const circuit=new CatmullRomCurve3([
  [-211,24,56],[-245,30,83],[-306,46,110],[-385,62,95],[-415,76,31],
  [-370,83,-51],[-258,87,-122],[-127,83,-140],[-81,74,-100],[-124,62,-57],
  [-231,43,-41],[-307,29,-35],[-327,24,-16],[-313,21,-4],[-293,19.4,-3],[-274,18,-3]
].map(p=>new Vector3(...p)));
circuit.arcLengthDivisions=620;
const circuitLength=circuit.getLength();
const hermite=(a,b,m0,m1,u)=>a+(b-a)*u*u*(3-2*u)+m0*u*(1-u)*(1-u)+m1*u*u*(u-1);
export const phaseOffset=26.4;
const clamp = MathUtils.clamp;
export const ease = (v)=>{ v=clamp(v,0,1);return v*v*(3-2*v); };
const frac = (t,a,b)=>clamp((t-a)/(b-a),0,1);
export const taxiLaneZ = x=>4.55+2.45*ease((Math.abs(x)-32.45)/9.0);
export const gateRadius=7.45;
function arc(out,cx,cz,angle,radius=5) {
  out.set(cx+radius*Math.cos(angle),.088,cz+radius*Math.sin(angle));
}
export function samplePosition(t,gate,out) {
  t=MathUtils.euclideanModulo(t,period);
  const gx=gates[gate], ground=.088;
  if(t<36){
    const u=t/36,x=hermite(-274,-48,6.74*36,5.85*36,u);
    // A steady final glideslope flares smoothly over the touchdown zone.
    const rr=1-u,flare=.089;
    const height=rr<flare?18*rr*rr/(2*flare*(1-flare*.5)):18*(rr-flare*.5)/(1-flare*.5);
    return out.set(x,ground+height,-3);
  }
  // Midfield rapid exits feed the two central/southeast stands directly. A
  // landing jet crosses the parallel taxiway under its slot, then clears to
  // the stand; reciprocal departures never meet it nose-on on that taxiway.
  if(gate!==0&&t>=36&&t<114){
    const radius=7.55,start=gx-radius,exit=1.40,entry=5.85;
    if(t<59){
      const length=start+48,mean=length/23,k=(entry-exit)/(mean-exit)-1,u=(t-36)/23;
      const dx=23*(exit*u+(entry-exit)*(1-Math.pow(1-u,k+1))/(k+1));
      return out.set(-48+dx,ground,-3);
    }
    if(t<67.5){arc(out,start,4.55,-Math.PI*.5+Math.PI*.5*(t-59)/8.5,radius);return out;}
    if(t<81){const u=(t-67.5)/13.5;return out.set(gx,ground,4.55+13.45*(1-Math.pow(1-u,1.45)));}
    return out.set(gx,ground,18);
  }
  if(t<61){
    const u=(t-36)/25,entry=5.85,exit=Math.PI*5/11,exponent=(entry-exit)/(entry-115/25);
    return out.set(-48+25*(entry*u-(entry-exit)*Math.pow(u,exponent)/exponent),ground,-3);
  }
  if(t<72){arc(out,67,2,-Math.PI/2+Math.PI*(t-61)/11); return out;}
  if(t<98){
    const x=hermite(67,gx+gateRadius,-(Math.PI*5/11)*26,-(Math.PI*.5*gateRadius/6)*26,(t-72)/26);
    return out.set(x,ground,taxiLaneZ(x));
  }
  if(t<104){arc(out,gx+gateRadius,12,-Math.PI/2-Math.PI*.5*(t-98)/6,gateRadius);return out;}
  if(t<114){const u=(t-104)/10;return out.set(gx,ground,12+6*(1-Math.pow(1-u,3.25)));}
  if(t<238) return out.set(gx,ground,18);
  if(t<247){const u=(t-238)/9;return out.set(gx,ground,18-6*Math.pow(u,2.19));}
  if(t<255){const u=(t-247)/8;arc(out,gx-gateRadius,12,-Math.PI*.5*(u+u*u-u*u*u),gateRadius);return out;}
  if(t<258) return out.set(gx-gateRadius,ground,taxiLaneZ(gx-gateRadius));
  if(t<282){
    const u=(t-258)/24,r=.065;
    const s=u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)*(1-u)/(2*r*(1-r)):(u-r/2)/(1-r);
    const x=gx-gateRadius+(67-gx+gateRadius)*s;
    return out.set(x,ground,taxiLaneZ(x));
  }
  if(t<284) return out.set(67,ground,7);
  if(t<294){const u=(t-284)/10;arc(out,67,2,Math.PI*.5-Math.PI*(u*u*(2-u)),5);return out;}
  if(t<312){const u=(t-294)/18;return out.set(hermite(67,-47,-(Math.PI*.5)*18,-11.30*18,u),ground,-3);}
  if(t<331){
    const u=(t-312)/19;
    const bank=clamp((u-.13)/.87,0,1);
    return out.set(hermite(-47,-211,-11.30*19,-6.12*19,u),ground+hermite(0,24,0,1.31*19,u),-3+hermite(0,59,0,4.86*19*.87,bank));
  }
  circuit.getPointAt(hermite(0,1,7.79*101/circuitLength,6.77*101/circuitLength,(t-331)/101),out);
  out.y+=ground;
  return out;
}
export function phaseName(t){
  if(t<36) return 'Final approach';
  if(t<38.6) return 'Touchdown';
  if(t<61) return 'Landing roll';
  if(t<114) return 'Taxi to gate';
  if(t<129) return 'Arrived at gate';
  if(t<153) return 'Deplaning';
  if(t<185) return 'Turnaround';
  if(t<217) return 'Boarding';
  if(t<228) return 'Deicing';
  if(t<238) return 'Ready for departure';
  if(t<258) return 'Pushback';
  if(t<282) return 'Taxi to runway';
  if(t<284) return 'Holding short';
  if(t<294) return 'Line up';
  if(t<312) return 'Takeoff roll';
  if(t<335) return 'Climb out';
  return 'Valley circuit';
}
const previous=new Vector3(), next=new Vector3();
export function updateFlightRecord(f,seconds){
  const t=f.t=flightPhaseAt(seconds,f.gateIndex);
  const winterTime=MathUtils.euclideanModulo(seconds,456);
  f.snowHold=f.gateIndex===1&&winterTime>=111.6&&winterTime<135.6;
  f.phase=f.gateIndex!==0&&t>=81&&t<114?'On stand':phaseName(t);
  f.airborne=t<36||t>=312;
  f.boarding=t>=185&&t<=216?frac(t,185,216):-1;
  f.deplaning=t>=129&&t<=152?frac(t,129,152):-1;
  f.gateProgress=t>=114&&t<238?frac(t,114,238):-1;
  f.progress=t/period;
  samplePosition(t,f.gateIndex,f.position);
  samplePosition(t-.12,f.gateIndex,previous);
  samplePosition(t+.12,f.gateIndex,next);
  let yaw=-Math.atan2(next.z-previous.z,next.x-previous.x);
  if(t>=(f.gateIndex===0?114:81)&&t<238) yaw=-Math.PI*.5;
  if(t>=238&&t<255) yaw+=Math.PI;
  if((t>=255&&t<258)||(t>=282&&t<284)) yaw=0;
  f.heading=yaw;
  const gearDown=t<319||t>421;
  f.gear=gearDown?1:(t<324?1-ease((t-319)/5):(t>416?ease((t-416)/5):0));
  f.spoiler=ease((t-36.3)/1.2)*(1-ease((t-60)/5));
  const dx=next.x-previous.x,dz=next.z-previous.z,horizontal=Math.hypot(dx,dz);
  const climb=Math.atan2(next.y-previous.y,horizontal);
  const v0x=f.position.x-previous.x,v0z=f.position.z-previous.z,v1x=next.x-f.position.x,v1z=next.z-f.position.z;
  const turn=-Math.atan2(v0x*v1z-v0z*v1x,v0x*v1x+v0z*v1z);
  const speed=horizontal/.24;
  f.steer=f.airborne||speed<.04?0:clamp(Math.atan2(turn*5.40,.12*speed),-.76,.76);
  f.pitch=t<36?.016+.064*ease((t-32)/4):t<40?.080*(1-ease((t-36)/4)):t<307?0:t<316?.12*ease((t-307)/6):t<331?MathUtils.lerp(.12,climb+.027,ease((t-316)/8)):climb+.031;
  f.bank=f.airborne?clamp(-Math.atan2(speed*turn,.12*3.924),-.46,.46):0;
  const departureConfig=ease((t-237)/14)*(1-ease((t-321)/16));
  const landingConfig=t<66?1-ease((t-46)/20):ease((t-404)/18);
  f.flaps=.53*landingConfig+.24*departureConfig;
  f.rollCommand=f.airborne?Math.sin(t*.09+f.gateIndex)*.17+f.bank:0;
  return f;
}
