// Shared deterministic dispatch. Coordinates are in the same world-space units
// as the runway. Time belongs to the simulation, including when it is accelerated.
import {CatmullRomCurve3,Vector3,MathUtils} from 'three';
export const winterCycle=456;
export const WINTER_PERIOD=winterCycle;
export const snowLanes=[{fromX:92,toX:-92,z:-4.76},{fromX:-92,toX:92,z:-1.24}];
const clamp01=v=>Math.max(0,Math.min(1,v));
const eased=t=>{const u=clamp01(t);return u*u*(3-2*u);};
const mod=(n,p)=>((n%p)+p)%p;
const trafficPeriod=432,offset=26.4;
// Local phase is the same operational clock consumed by the physical stand,
// carts and terminal. Each tail has its own reserved arrival/departure slots.
// Seconds below are relative to that rotation's start-of-final-approach.
const clockOrigins=[-26.4,-165,-297];
const timetable=[
  [[0,0],[36,36],[114,114],[228.4,237],[303.4,312],[322.4,331],[456,432]],
  [[0,0],[36,36],[114,114],[230.6,237],[276.6,283],[300.6,283],[301.6,284],[329.6,312],[348.6,331],[456,432]],
  [[0,0],[36,36],[61,61],[70,72],[87,98],[102,114],[106,118],[190,238],[209,258],[225,282],[237,294],[254,312],[273,331],[456,432]]
];
function prepareClock(rows){
  const slopes=rows.slice(1).map(([time,phase],i)=>(phase-rows[i][1])/(time-rows[i][0]));
  return rows.map(([time,phase],i)=>{
    const left=slopes[(i-1+slopes.length)%slopes.length],right=slopes[i%slopes.length];
    return {time,phase,rate:left*right>0?2*left*right/(left+right):0};
  });
}
const clocks=timetable.map(prepareClock);
function localPhase(stamp,gate){
  const points=clocks[gate];let i=1;
  while(i<points.length-1&&points[i].time<stamp)i++;
  const a=points[i-1],b=points[i],length=b.time-a.time,u=clamp01((stamp-a.time)/length),d=b.phase-a.phase;
  if(!d)return a.phase;
  return a.phase+d*u*u*(3-2*u)+length*u*(1-u)*(a.rate*(1-u)-b.rate*u);
}
export function flightTimeAt(seconds,gate){
  const local=seconds-clockOrigins[gate],cycle=Math.floor(local/winterCycle);
  return cycle*trafficPeriod+localPhase(local-cycle*winterCycle,gate)-offset-144*gate;
}
export function wallTimeAtTraffic(traffic,gate){
  const total=traffic+offset+144*gate,cycle=Math.floor(total/trafficPeriod),phase=total-cycle*trafficPeriod;
  let lo=0,hi=winterCycle;
  for(let n=0;n<37;n++){const m=(lo+hi)*.5;if(localPhase(m,gate)<phase-1e-11)lo=m;else hi=m;}
  return cycle*winterCycle+clockOrigins[gate]+(lo+hi)*.5;
}
export function flightPhaseAt(seconds,gate){return mod(flightTimeAt(seconds,gate)+offset+144*gate,trafficPeriod);}

const westToEast=1.76,firstStart=54.6,firstEnd=85.0,secondStart=90.3,secondEnd=122.8;
const crews=[
  {id:'plow',bx:54.5,bz:23.5,hold:92,lag:0,departure:12,radius:.285,cut:1.84},
  {id:'broom',bx:60.1,bz:23.5,hold:85.3,lag:4.4,departure:15,radius:.30,cut:1.63},
  {id:'inspection',bx:65.0,bz:18.7,hold:78.7,lag:8.1,departure:37,radius:.212,cut:0}
];
function curve(coords){
  const c=new CatmullRomCurve3(coords.map(([x,z])=>new Vector3(x,0,z)));
  c.arcLengthDivisions=320;return c;
}
function departurePath(c){
  const common=[[69,11.5],[73,8.1],[77.4,5.8],[83.2,4.35],[89,4.3]];
  return curve([[c.bx,c.bz],[c.bx,c.bz-2.0],[c.bx+.2,16.7],
    ...(c.id==='inspection'?[]:[[c.bx+2.3,14.9],[65.5,14.0]]),
    ...common.filter(([x])=>x<c.hold-1.0),[c.hold,4.3]]);
}
crews.forEach(c=>{
  c.out=departurePath(c);
  c.in=curve([[92,4.3],[89,4.3],[83.2,4.35],[77.4,5.8],[73,8.1],[69,11.5],
    [66.7,13.9],[c.bx+.76,15.2],[c.bx-1.4,16.6],[c.bx-2.0,18.7],[c.bx-.68,19.11],[c.bx,18.0],[c.bx,16.5]]);
  c.outLen=c.out.getLength();c.inLen=c.in.getLength();
});
export const serviceRoadCenterline=[[67.9,12.25],[69,11.5],[73,8.1],[77.4,5.8],[83.2,4.35],[89,4.3],[92,4.3]];
export const serviceRoadArcs=[
  {x:92,z:-.23,rx:4.53,rz:4.53,start:Math.PI/2,end:-Math.PI/2},
  {x:92,z:1.53,rx:2.77,rz:2.77,start:-Math.PI/2,end:Math.PI/2},
  {x:-92,z:-3,rx:westToEast,rz:westToEast,start:-Math.PI/2,end:-3*Math.PI/2},
];
const vec=new Vector3(),direction=new Vector3();
function along(path,u,reverse=false){
  path.getPointAt(clamp01(u),vec);path.getTangentAt(clamp01(u),direction);
  return {x:vec.x,z:vec.z,heading:-Math.atan2(direction.z,direction.x)+(reverse?Math.PI:0)};
}
function arcAt(spec,u){
  const a=MathUtils.lerp(spec.start,spec.end,clamp01(u)),cc=spec.end>spec.start?1:-1;
  return {x:spec.x+spec.rx*Math.cos(a),z:spec.z+spec.rz*Math.sin(a),heading:-Math.atan2(cc*spec.rz*Math.cos(a),-cc*spec.rx*Math.sin(a))};
}
function legFraction(u){
  const t=clamp01(u),r=.10;
  // Line speed rises from the low-speed turn to cruise in the first tenth
  // of each pass, then decelerates to make the opposite threshold turn.
  const ramp=.72,area=1-r*ramp;
  if(t<r)return ((1-ramp)*t+ramp*t*t/(2*r))/area;
  if(t>1-r)return 1-legFraction(1-t);
  return (t-r*ramp*.5)/area;
}
function pose(c,wall){
  const t=wall-c.lag,depart=c.departure,staged=c.id==='inspection'?47:40,release=48,enter=firstStart;
  const returnStart=secondEnd+4.8,returnEnd=169,reverseAt=171,parkAt=182;
  // After leaving the strip the vehicles queue in three distinct lay-bys at
  // the southeast perimeter. They pass the taxiway mouth only after the held
  // aircraft has completed its reciprocal line-up turn.
  const layByDistance=c.id==='plow'?8.30:c.id==='broom'?4.06:0;
  function egressDistance(){
    if(t<returnStart)return 0;
    if(t<returnStart+5.2){
      const u=clamp01((t-returnStart)/5.2);return layByDistance*u*(2-u);
    }
    return layByDistance+(c.inLen-layByDistance)*eased((t-146)/(returnEnd-146));
  }
  let point,leg=-1,workDistance=0,wheelTravel=0;
  const startX=92,westX=-92,nearZ=snowLanes[0].z,farZ=snowLanes[1].z,turnLength=Math.PI*westToEast;
  // For trailing members the staged access includes a short straight section
  // before the shared eastern curve, producing physical convoy spacing.
  const approachLength=startX-c.hold,arcLen=Math.PI*4.53;
  if(t<depart)point={x:c.bx,z:c.bz,heading:Math.PI/2};
  else if(t<staged){
    const u=eased((t-depart)/(staged-depart));point=along(c.out,u);wheelTravel=c.outLen*u;
  }else if(t<release){point={x:c.hold,z:4.3,heading:0};wheelTravel=c.outLen;}
  else if(t<enter){
    const v=clamp01((t-release)/(enter-release)),f=v*v*(2-v);
    const d=f*(approachLength+arcLen);
    point=d<approachLength?{x:c.hold+d,z:4.3,heading:0}:arcAt(serviceRoadArcs[0],(d-approachLength)/arcLen);
    wheelTravel=c.outLen+d;
  }else if(t<firstEnd){
    const u=legFraction((t-enter)/(firstEnd-enter));
    point={x:MathUtils.lerp(startX,westX,u),z:nearZ,heading:Math.PI};leg=0;workDistance=184*u;
  }else if(t<secondStart){
    const u=clamp01((t-firstEnd)/(secondStart-firstEnd));point=arcAt(serviceRoadArcs[2],u);workDistance=184;
  }else if(t<secondEnd){
    const u=legFraction((t-secondStart)/(secondEnd-secondStart));
    point={x:MathUtils.lerp(westX,startX,u),z:farZ,heading:0};leg=1;workDistance=184+184*u;
  }else if(t<returnStart){
    const u=(t-secondEnd)/(returnStart-secondEnd);point=arcAt(serviceRoadArcs[1],u);workDistance=368;
  }else if(t<returnEnd){
    const u=egressDistance()/c.inLen;point=along(c.in,u);workDistance=368;
  }else if(t<reverseAt){point={x:c.bx,z:16.5,heading:Math.PI/2};workDistance=368;}
  else {
    const u=eased((t-reverseAt)/(parkAt-reverseAt));point={x:c.bx,z:MathUtils.lerp(16.5,c.bz,u),heading:Math.PI/2};workDistance=368;
  }
  if(t>=enter)wheelTravel=c.outLen+approachLength+arcLen+workDistance
    +turnLength*clamp01((t-firstEnd)/(secondStart-firstEnd))
    +Math.PI*2.77*clamp01((t-secondEnd)/(returnStart-secondEnd))
    +egressDistance()
    -(c.bz-16.5)*eased((t-reverseAt)/(parkAt-reverseAt));
  return {...point,y:.081,leg,working:leg>=0&&c.cut>0,workDistance,wheelTravel,
    load:Math.min(eased((t-enter+.7)/.85),1-eased((t-firstEnd)/.7))+Math.min(eased((t-secondStart+.7)/.85),1-eased((t-secondEnd)/.7)),
    garageOpen:eased((t-depart+6)/4)*(1-eased((t-parkAt-1)/5)),beacon:t>=depart-4&&t<parkAt+2};
}
function passes(c,t){
  const records=[];
  for(let i=0;i<2;i++){
    const start=(i===0?firstStart:secondStart)+c.lag,end=(i===0?firstEnd:secondEnd)+c.lag;
    if(t<start)continue;
    const lane=snowLanes[i],u=legFraction((t-start)/(end-start));
    records.push({fromX:lane.fromX,toX:MathUtils.lerp(lane.fromX,lane.toX,u),z:lane.z,halfWidth:c.cut,
      fromTime:start,toTime:Math.min(t,end),endTime:end});
  }
  return records;
}
export function winterState(seconds){
  const t=mod(seconds,winterCycle);
  return {cycleTime:t,closed:t>=48&&t<136,
    stage:t<8||t>=139?'open':t<48?'mobilizing':t<127.3?'plowing':t<136?'inspecting':'reopening',
    plow:pose(crews[0],t),broom:pose(crews[1],t),inspection:pose(crews[2],t),
    plowPasses:passes(crews[0],t),broomPasses:passes(crews[1],t)};
}
