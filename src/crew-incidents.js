import {phaseOffset,wallTimeAtTraffic} from './flight-plan.js';

// A tagged case catches the divert guide on one of the three flights. Optical
// zones brake individually, preserve a minimum spacing, then release in order.
export const jamGate=0;
export const jamCase=2;
export const jamX=-.64;
export const collectorZ=40.78;
export const collectorSpeed=.74;
export const queuePitch=.40;
export const scanInterval=1.03;
export const blockedFor=10.1;
const brake=.52, acceleration=.98, recovery=33;
export function smooth01(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
export const progress=(time,a,b)=>smooth01((time-a)/(b-a));

export function zoneClock(phase,slot,blockPhase) {
  if(slot<0||slot>6)return phase;
  const stop=blockPhase+slot*(scanInterval-queuePitch/collectorSpeed);
  const braking=stop-brake/2,halt=stop+brake/2,release=stop+blockedFor;
  if(phase<=braking)return phase;
  if(phase<halt){const u=(phase-braking)/brake;return braking+brake*(u-u*u/2);}
  if(phase<release)return stop;
  const running=release+acceleration;
  if(phase<running){const u=(phase-release)/acceleration;return stop+.5*acceleration*u*u;}
  const delay=blockedFor+acceleration/2;
  return phase-delay*(1-progress(phase,running,running+recovery));
}
export function incidentAt(phase,blockPhase){
  const t=phase-blockPhase,tip=progress(t,-.23,.41)*(1-progress(t,6.0,8.45));
  const alarm=t>=-.15&&t<blockedFor-.42;
  return {phase,t,blockPhase,tip,alarm,active:t>=-.8&&t<blockedFor+12,
    status:alarm?'JAM':t>=blockedFor-.42&&t<blockedFor+4?'RESTART':'AUTO'};
}
export function findObstruction(jobs) {
  const job=jobs.find(j=>j.gate===jamGate&&j.i===jamCase),leg=job.bag.actions.at(-1);
  // This first crossing is on the straight at z=40.78 before the outbound
  // transfer ramp. Derive the trigger from the actual case's reserved route.
  let left=0,right=1;
  for(let j=0;j<28;j++){const t=(left+right)*.5;if(leg.curve.getPoint(t).x<jamX)left=t;else right=t;}
  return job.beginBag+leg.begin+(left+right)*.5*leg.duration;
}

export const handoffGate=1;
export const serviceStand=[10.74,17.2];
export const chargingBays=[[15.48,17.65],[15.48,19.43]];
export const shift={report:168,pullOut:176,park:187,unplug:181,pickup:192,ready:204,plugIn:197};
const mod=(n,d)=>((n%d)+d)%d;

// Every third Northcrest rotation brings a shift relief. Both physical tractors
// remain on the airfield; next time it is the other serial number's turn.
export function shiftDuty(rotation,phase) {
  const outgoing=mod(Math.floor((rotation+2)/3),2),incoming=1-outgoing;
  const swap=mod(rotation,3)===0;
  return {outgoing,incoming,swap,duty:swap&&phase>=shift.ready?incoming:outgoing};
}
export function exchangePose(unit,u) {
  const [x0,z0]=serviceStand,[x1,z1]=chargingBays[unit],a=smooth01(u);
  const k=1-a,c1z=z0+1.79,c2x=x1-1.85;
  const x=k*k*k*x0+3*k*k*a*x0+3*k*a*a*c2x+a*a*a*x1;
  const z=k*k*k*z0+3*k*k*a*c1z+3*k*a*a*z1+a*a*a*z1;
  const dx=6*k*a*(c2x-x0)+3*a*a*(x1-c2x);
  const dz=3*k*k*(c1z-z0)+6*k*a*(z1-c1z);
  const yaw=-Math.atan2(dz,dx);
  return [x,z,yaw];
}

export const crewEventTimes=Object.freeze({
  sorter:wallTimeAtTraffic(123-phaseOffset,0),
  tug:wallTimeAtTraffic(182-phaseOffset-144,1)
});
