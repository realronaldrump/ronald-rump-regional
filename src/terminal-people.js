import * as THREE from 'three';
import { random, TAU, Y, color } from './terminal-kit.js';
import { shuttleBoardingPoint } from './landTransit.js';
import {phaseOffset,flightTimeAt,wallTimeAtTraffic} from './flight-plan.js';
import {jamGate,jamCase,jamX,collectorZ,findObstruction,incidentAt,zoneClock,progress} from './crew-incidents.js';
import { checkedBag } from './air-manifest.js';
import { checkLanes,feeder,collector,reclaimFeed,bagBase,bufferNode,slotX } from './terminal-sortation.js';

const CYCLE=432;
const COATS=['#516372','#914f42','#bc944e','#586e63','#737485','#4c5762','#8b7262','#c9bd9e','#82545b','#6f8a9d'];
const SKINS=['#bc8869','#bd9378','#a4775b','#cb9b7b','#966b54','#c79b84','#8d6550'];
const CASES=['#394b60','#875144','#b49765','#5a6660','#37464d','#66586d','#798994'];
const HAIR=['#493a32','#4a372e','#584337','#71675c','#94785b','#463c38'];
const wrap=(v,n)=>((v%n)+n)%n;
const p=(x,z,y=.177)=>new THREE.Vector3(x,y,z);

function route(points,speed){
  const curve=new THREE.CurvePath();
  let a=points[0];
  for(let i=1;i<points.length-1;i++){
    const corner=points[i],after=points[i+1],inD=a.distanceTo(corner),outD=corner.distanceTo(after);
    if(inD<.0001||outD<.0001)continue;
    const radius=Math.min(.58,inD*.34,outD*.34);
    const pre=corner.clone().lerp(a,radius/inD),post=corner.clone().lerp(after,radius/outD);
    curve.add(new THREE.LineCurve3(a,pre));curve.add(new THREE.QuadraticBezierCurve3(pre,corner,post));a=post;
  }
  curve.add(new THREE.LineCurve3(a,points.at(-1)));
  const lengths=curve.getCurveLengths();
  return {curve,start:points[0],end:points.at(-1),duration:lengths.at(-1)/speed,speed};
}
function still(point,seconds,heading=0,task='waiting'){return {start:point,end:point,duration:seconds,heading,task};}
function timeline(actions){
  let time=0;
  for(const a of actions){a.begin=time;time+=a.duration;}
  return {actions,duration:time};
}
function stateAt(schedule,elapsed){
  if(elapsed<0||elapsed>=schedule.duration)return null;
  for(const a of schedule.actions) {
    if(elapsed>=a.begin+a.duration)continue;
    const t=(elapsed-a.begin)/a.duration;
    if(a.curve) {
      const pos=a.curve.getPoint(t),look=a.curve.getPoint(Math.min(1,t+.002));
      const angle=Math.atan2(look.x-pos.x,look.z-pos.z);
      return {pos,heading:angle,speed:a.speed,case:a.case,task:a.task};
    }
    return {pos:a.start,heading:a.heading,speed:0,case:a.case,task:a.task};
  }
  return null;
}

// All people share rigid instanced joints, shoes, hands and luggage. Each garment uses a tapered silhouette.
class Actors {
  constructor(root) {
    const mat=new THREE.MeshStandardMaterial({color:'white',roughness:.79});
    this.bins={};this.obj=new THREE.Object3D();this.dir=new THREE.Vector3();this.qa=new THREE.Quaternion();
    const garment=new THREE.LatheGeometry([[.077,0],[.093,.014],[.099,.11],[.117,.18],[.101,.21],[.056,.227]].map(([x,y])=>new THREE.Vector2(x,y)),10);
    const bagShape=new THREE.Shape();bagShape.moveTo(-.089,-.125);bagShape.quadraticCurveTo(-.112,-.125,-.112,-.102);bagShape.lineTo(-.112,.102);
    bagShape.quadraticCurveTo(-.112,.125,-.089,.125);bagShape.lineTo(.089,.125);bagShape.quadraticCurveTo(.112,.125,.112,.102);
    bagShape.lineTo(.112,-.102);bagShape.quadraticCurveTo(.112,-.125,.089,-.125);bagShape.lineTo(-.089,-.125);
    const caseGeo=new THREE.ExtrudeGeometry(bagShape,{depth:.103,bevelEnabled:true,bevelThickness:.011,bevelSize:.012,bevelSegments:1,curveSegments:3});
    caseGeo.translate(0,0,-.052);
    for(const [key,g,cap] of [['coat',garment,180],['ell',new THREE.SphereGeometry(.5,8,6),2400],['bar',new THREE.CylinderGeometry(.46,.5,1,7),1800],['box',new THREE.BoxGeometry(),1800],['bag',caseGeo,120]]){
      const inst=new THREE.InstancedMesh(g,mat,cap);inst.count=0;inst.frustumCulled=false;inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);inst.castShadow=false;inst.receiveShadow=true;
      this.bins[key]={inst,n:0};root.add(inst);
    }
    this.h0=new THREE.Vector3();this.h1=new THREE.Vector3();
    this.tipping=false;this.bagRoll=new THREE.Quaternion();this.bagWorld=new THREE.Quaternion();this.rollEuler=new THREE.Euler();this.rollPoint=new THREE.Vector3();
  }
  begin(){for(const b of Object.values(this.bins))b.n=0;}
  frame(){for(const b of Object.values(this.bins)){b.inst.count=b.n;b.inst.instanceMatrix.needsUpdate=true;if(b.inst.instanceColor)b.inst.instanceColor.needsUpdate=true;}}
  emit(key,x,y,z,w,h,d,hue,q){const b=this.bins[key],i=b.n++,o=this.obj;
    o.position.set(x,y,z);o.scale.set(w,h,d);
    if(q?.isQuaternion)o.quaternion.copy(q);else o.rotation.set(0,q||0,0);
    o.updateMatrix();b.inst.setMatrixAt(i,o.matrix);b.inst.setColorAt(i,color(hue));
  }
  part(type,lx,ly,lz,w,h,d,c) {
    const sc=this.sc;
    if(this.tipping){
      this.rollPoint.set(lx,ly-.025,lz).applyQuaternion(this.bagRoll);
      lx=this.rollPoint.x;ly=this.rollPoint.y+.025;lz=this.rollPoint.z;
      this.emit(type,this.x+sc*(lx*this.cos+lz*this.sin),this.y+sc*ly,this.z+sc*(lz*this.cos-lx*this.sin),w*sc,h*sc,d*sc,c,this.bagWorld);
      return;
    }
    this.emit(type,this.x+sc*(lx*this.cos+lz*this.sin),this.y+sc*ly,this.z+sc*(lz*this.cos-lx*this.sin),w*sc,h*sc,d*sc,c,this.rot);
  }
  point(target,x,y,z) {const s=this.sc;return target.set(this.x+s*(x*this.cos+z*this.sin),this.y+s*y,this.z+s*(z*this.cos-x*this.sin));}
  limb(x1,y1,z1,x2,y2,z2,d,c) {
    const a=this.point(this.h0,x1,y1,z1),b=this.point(this.h1,x2,y2,z2);
    this.dir.subVectors(b,a);const l=this.dir.length();if(l<.001)return;
    this.qa.setFromUnitVectors(Y,this.dir.multiplyScalar(1/l));this.emit('bar',(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,d*this.sc,l,d*this.sc,c,this.qa);
  }
  base(x,y,z,rot,sc=1){this.x=x;this.y=y;this.z=z;this.rot=rot;this.sin=Math.sin(rot);this.cos=Math.cos(rot);this.sc=sc;}
  luggage(suit,handle=.30,tilt=0) {
    if(tilt>0){
      this.tipping=true;
      this.bagRoll.setFromEuler(this.rollEuler.set(tilt*.78,0,tilt*.65,'ZXY'));
      this.bagWorld.setFromAxisAngle(Y,this.rot).multiply(this.bagRoll);
    }
    this.part('bag',0,.165,0,1,1,1,suit);
    for(const s of [-1,1]) {
      this.part('ell',.078*s,.025,.018,.043,.051,.052,'#353939');
      this.part('bar',s*.050,.16+handle*.5,-.015,.012,handle,.012,'#b4b5b1');
    }
    this.part('box',0,.165+handle,-.015,.125,.023,.035,'#3b4243');
    for(let i=-1;i<=1;i++)this.part('box',i*.054,.165,.064,.008,.19,.007,'#656b67');
    if(this.distance<46){
      this.part('box',-.099,.17,.047,.009,.22,.012,'#bbb7a9');
      this.part('box',-.099,.19,.055,.014,.057,.010,'#a7aeaa');
      this.part('box',.061,.275,.066,.041,.076,.009,'#e3d4b3');
      for(let i=0;i<3;i++)this.part('box',.050+i*.009,.275,.072,.004,.048,.006,'#484b44');
      this.part('box',0,.305,.025,.058,.014,.037,'#434946');
    }
    this.tipping=false;
  }
  person(profile,x,y,z,rot,speed,t,hasCase,seated=false,task='waiting',reach=0) {
    const phase=t*Math.min(8,Math.max(4,speed*8.7))+profile.phase, s=Math.sin(phase),a=speed?1:0;
    const gesture=.5+.5*Math.sin(t*1.84+profile.phase),bend=['scan','checking','handling'].includes(task);
    const bob=a*Math.abs(Math.sin(phase))*.013+Math.sin(.97*t+profile.phase)*.003-(bend?.021*gesture:0);
    this.base(x,y+bob,z,rot,profile.scale);
    const hip=seated?.245:.335,torso=seated?.207:hip-.005;
    const headTilt=!a?.019*Math.sin(t*.79+profile.phase):.003*Math.sin(phase);
    const handed=task==='document'||task==='phone'||task==='checking'||task==='handling'||task==='scan';
    this.part('coat',0,torso,0,1,1,.77,profile.coat);
    this.part('bar',0,torso+.235,.005,.072,.055,.070,profile.skin);
    this.part('ell',headTilt,torso+.304,.010+(bend?.016*gesture:0),.135,.162,.132,profile.skin);
    if(this.distance>104){
      this.part('bar',0,hip*.5,.009,.114,hip,.089,profile.pants);return;
    }
    this.part('ell',headTilt,torso+.348,-.006+(bend?.016*gesture:0),.139,.088,.136,profile.hair);
    if(profile.hat){this.part('ell',headTilt,torso+.365,-.006,.156,.098,.144,profile.hat);this.part('bar',headTilt,torso+.339,.003,.153,.028,.143,profile.hat);}
    if(this.distance<33){
      this.part('ell',headTilt,torso+.30,.071,.030,.033,.033,profile.skin);
      for(const side of [-1,1]){
        this.part('ell',side*.034+headTilt,torso+.326,.062,.014,.009,.011,'#514a41');
        this.part('ell',side*.065+headTilt,torso+.303,-.002,.026,.046,.032,profile.skin);
      }
      this.part('box',0,torso+.103,.072,.009,.154,.008,'#62615c');
      this.part('box',-.056,torso+.079,.056,.041,.006,.01,'#65665d');
      if(profile.pack)for(const side of [-1,1])this.limb(side*.089,torso+.177,.043,side*.046,torso+.045,.072,.019,profile.pack);
    }
    if(profile.collar)this.part('bar',0,torso+.220,.002,.135,.031,.126,profile.collar);
    if(profile.pack)this.part('ell',0,torso+.108,-.080,.147,.171,.088,profile.pack);
    for(const side of [-1,1]){
      const x=.058*side,step=s*side*a;
      const kneeY=seated?.168:hip-.143+Math.max(0,step)*.022,kneeZ=seated?.138:.011+step*.070;
      const footZ=seated?.14:step*.128,footY=seated?.019:.023+Math.max(0,-step)*.044;
      this.limb(x*.79,hip,.004,x,kneeY,kneeZ,.077,profile.pants);
      this.limb(x,kneeY,kneeZ,x,footY+.024,footZ,.062,profile.pants);
      this.part('ell',x,footY,footZ+.028,.075,.051,.122,'#383a36');
      const dragging=side===1&&hasCase,using=handed&&side<0;
      const elbowZ=reach?.178*reach:using?.074:seated?.073:dragging?-.041:.02-step*.045;
      const handZ=reach?.35*reach:using?.135+.041*gesture:seated?.126:dragging?-.10:.040-step*.084;
      const handY=reach?torso+.095+.18*reach:using?torso+.094+.046*gesture:torso+.012;
      this.limb(side*.097,torso+.185,0,side*.128,torso+.087,elbowZ,.054,profile.coat);
      this.limb(side*.128,torso+.087,elbowZ,side*.123,handY,handZ,.046,profile.coat);
      this.part('ell',side*.123,handY-.009,handZ,.049,.055,.05,profile.skin);
    }
    if(task==='document'||task==='phone'){
      this.part('box',-.115,torso+.12+.046*gesture,.178,.070,.015,.101,task==='document'?'#d4c6a4':'#303d45');
      if(task==='phone')this.part('box',-.115,torso+.13+.046*gesture,.178,.055,.007,.078,'#a5c1c0');
    }
    if(hasCase){
      const o=this.point(this.h0,.146,.0,-.189);this.base(o.x,y,o.z,rot,profile.scale*.81);this.luggage(profile.suit,.254);
    }
  }
}
function fitDuration(path,seconds){
  const d=Math.max(1,seconds);path.speed*=path.duration/d;path.duration=d;return path;
}
function withCase(action,carries){action.case=carries;return action;}
function createJourney(gate,i,prof,rng,shuttles) {
  const manifest=checkedBag(gate,i),carry=i%3!==1,gx=[-21,4,29][gate],lane=checkLanes[(i+gate)%3];
  const speed=.63+rng()*.12,offset=((i%3)-1)*.075;
  const bagShade=manifest?.color||CASES[i%CASES.length];prof.suit=bagShade;
  prof.coat=['#87624f','#3d5a66','#813f3f','#aba99e'][(i+gate)%4];prof.scale=.96+((i+gate)%5)*.025;
  const entrance=p(-33.0,40.25),westCurb=p(-36.2,40.25),eastCurb=p(36.2,41.95);
  const gap=lane< -18?-22.39:-14.62;
  const queueSpot=p(gap-.82,40.10+offset),counter=p(lane-.28,39.05),screenZ=i%2?37.95:40.25;
  const trayDrop=p(-5.56,screenZ+.54),screenExit=p(-1.13,screenZ+.53);
  const lounge=p(-8.3+(i%5)*1.27+gate*6.4,35.03+(i%3)*.52,2.767);
  const door=p(gx,26.32,.12);
  const westWait=p(-35.72-(i%3)*.17,41.42+(i%7)*.30),eastWait=p(35.72+(i%3)*.17,43.12+(i%7)*.30);
  const fromShuttle=route([shuttles[0],westCurb,westWait],speed*.86),toShuttle=route([eastWait,eastCurb,shuttles[1]],speed*.85);
  const enter=route([westWait,entrance,p(-30.0,40.06+offset),queueSpot],speed);
  const queue=still(queueSpot,2.3+i%3*.83,Math.PI/2,'phone');
  const toCounter=route([queueSpot,p(gap,40.09),p(gap,39.13),counter],speed*.93);
  const check=still(counter,5.3+.5*(i%4),Math.PI,'document');
  for(const a of [enter,queue,toCounter,check])withCase(a,carry||!!manifest);
  const toSecurity=withCase(route([counter,p(lane+.55,39.04+offset),p(-8.35,39.02+offset),p(-6.00,screenZ+.54),trayDrop],speed),carry);
  const release=withCase(still(trayDrop,2.1+i%3*.42,Math.PI,'checking'),carry);
  const scan=route([trayDrop,p(-3.64,screenZ+.52),p(-2.49,screenZ+.51),screenExit],speed*.78);
  const recover=still(screenExit,2.35,Math.PI,'scan');
  const upstairs=withCase(route([screenExit,p(2.15,screenZ+.53),p(6.90,38.22),p(8.42,38.28+offset*.18),p(12.87,38.28+offset*.18,2.767),p(13.34,38.10,2.767),p(13.34,36.35,2.767),lounge],speed),carry);
  const wait=withCase(still(lounge,9.6+i*.41,Math.PI*(.87+(i%4)*.08),i%2?'document':'phone'),carry);
  const board=withCase(route([lounge,p(13.34,36.35,2.767),p(13.34,38.1,2.767),p(12.87,37.91+offset*.18,2.767),p(8.42,37.91+offset*.18),p(7.65,37.91),p(7.55+offset,32.25),p(gx,31.62+offset),door],speed),carry);
  const dep=timeline([enter,queue,toCounter,check,toSecurity,release,scan,recover,upstairs,wait,board]);
  const start=185+i*1.53-dep.duration;
  const beginBag=start+check.begin+check.duration;
  let bag=null;
  if(manifest){
    const sx=slotX(lane,gate,i),berth=bagBase(bufferNode(sx));
    const entry=route([p(counter.x+.126,39.23),...feeder(lane).map(bagBase),bagBase([sx,-1.85,42.56]),berth],.71);
    const merge=route([berth,bagBase([sx,-2.54,40.78]),...collector.map(bagBase)],.74);
    const hold=manifest.outboundHandoff-beginBag-entry.duration-merge.duration;
    bag=timeline([entry,still(berth,hold,Math.PI,'stored'),merge]);
  }
  const tray=carry?fitDuration(route([p(trayDrop.x+.12,trayDrop.z+.15),p(-5.56,screenZ-.52,.57),p(-4.08,screenZ-.53,.57),p(-2.73,screenZ-.53,.57),p(-1.58,screenZ-.53,.57),p(screenExit.x-.02,screenExit.z+.13)],1),scan.duration+recover.duration):null;
  const pickup=p(23.53+(i%9)*.49,41.89+offset+Math.floor(i/9)*.33),arrivalStart=129+i+8.5;
  const arrive=withCase(route([door,p(gx,30.36+offset),p(15.46+offset,31.34),p(15.12,39.33+offset),p(21.51,39.56+offset),p(21.62,41.86+offset),pickup],speed),carry);
  // The inbound case proceeds by belt from the ramp, then travels around the racetrack to its owner.
  let claim=null,waitForCase=1.1;
  if(manifest){
    const path=reclaimFeed.map(bagBase);
    path.push(p(25.82,39.845,.61),p(23.38,39.845,.61),p(22.90,40.06,.61),p(22.68,40.54,.61),p(22.89,41.03,.61),p(23.38,41.245,.61),p(pickup.x,41.245,.61),p(pickup.x+.12,pickup.z-.16,.18));
    const journey=route(path,.85);
    const collection=Math.max(arrivalStart+arrive.duration+2.4,manifest.inboundHandoff+journey.duration);
    fitDuration(journey,collection-manifest.inboundHandoff);claim=timeline([journey]);
    waitForCase=collection-(arrivalStart+arrive.duration);
  }
  const watch=withCase(still(pickup,waitForCase,Math.PI,'waiting'),carry);
  const leave=withCase(route([pickup,p(29.45,41.95+offset),p(33,41.95),eastWait],speed),carry||!!manifest);
  return {i,gate,prof,manifest,carry,dep,start,beginBag,bag,claim,loungeWait:wait,westWait,eastWait,fromBus:timeline([fromShuttle]),toBus:timeline([toShuttle]),tray:tray?timeline([tray]):null,trayStart:start+scan.begin,arr:timeline([arrive,watch,leave]),arrivalStart};
}
// Assign a service slot to each party. A longer lounge stay lets earlier check-in and security
// service finish without putting two travelers at the same physical counter or recovery bench.
function reserveCounters(jobs){
  const used=[];
  function intersects(a,b){
    if(a.point.distanceToSquared(b.point)>.27*.27)return false;
    const diff=Math.abs(wrap(a.mid-b.mid+CYCLE/2,CYCLE)-CYCLE/2);
    return diff<(a.span+b.span)/2+.32;
  }
  for(const job of jobs){
    const stops=job.dep.actions.filter(a=>!a.curve&&a!==job.loungeWait);
    const requests=stops.map(a=>({point:a.start,span:a.duration,base:job.start+a.begin+a.duration/2-phaseOffset-job.gate*144,mid:0}));
    let extra=0;
    for(;extra<150;extra+=.50){
      requests.forEach(r=>{r.mid=r.base-extra;});
      if(requests.every(r=>used.every(other=>!intersects(r,other))))break;
    }
    used.push(...requests);
    if(!extra)continue;
    job.loungeWait.duration+=extra;job.start-=extra;job.beginBag-=extra;job.trayStart-=extra;
    job.dep=timeline(job.dep.actions);
    if(job.bag){job.bag.actions[1].duration+=extra;job.bag=timeline(job.bag.actions);}
  }
}
export function createTravelers(root,seats){
  const actors=new Actors(root),rng=random(792321);
  function profile(i,staff=false){
    return {coat:staff?'#415662':COATS[i%COATS.length],skin:SKINS[Math.floor(rng()*SKINS.length)],hair:HAIR[Math.floor(rng()*HAIR.length)],pants:rng()<.45?'#384554':'#4e4947',suit:CASES[i%CASES.length],
      scale:.90+rng()*.19,phase:rng()*TAU,pack:!staff&&rng()<.27?'#615444':null,collar:rng()<.30?'#bca385':null,hat:!staff&&i%5===0?'#766758':null};
  }
  const jobs=[],shuttles=[shuttleBoardingPoint(-1),shuttleBoardingPoint(1)];
  for(let gate=0;gate<3;gate++)for(let i=0;i<15;i++)jobs.push(createJourney(gate,i,profile(i+gate*8),rng,shuttles));
  reserveCounters(jobs);
  const blockPhase=findObstruction(jobs);
  const stationary=seats.map((s,i)=>({s,prof:profile(i+63),task:i%3?'waiting':'phone'}));
  const agents=[];
  for(let i=0;i<8;i++)agents.push({x:-28.8+i*2.42,z:37.60,y:.214,r:0,prof:profile(i,true),task:'checking'});
  for(const [x,z,r,task,y] of [[-4.55,37.20,.6,'scan'],[-4.2,39.42,1.2,'scan'],[1,38.4,4.2,'waiting'],[24.9,34.5,2.8,'handling'],[-21,27.55,1.6,'document'],[4,27.62,-1.5,'document'],[29,27.7,1.5,'document'],[7.2,32.67,0,'handling',2.767],[7.91,33.09,Math.PI,'document',2.767]]){
    agents.push({x,z,y:y??.177,r,prof:profile(agents.length,true),task});
  }
  for(const [x,z] of [[-15.14,42.04],[13.63,38.1],[27.4,42.84],[-24.2,39.41]]){
    const prof=profile(agents.length,true);prof.coat='#b5af5e';agents.push({x,z,y:-3.273,r:rng()*TAU,prof,task:'handling'});
  }
  const patrols=[[-21.5,-14.1,41.91],[-5.9,1.14,41.95],[18.1,24.5,44.51]].map(([x,xx,z],i)=>{
    const a=p(x,z,-3.273),b=p(xx,z+.21,-3.273),service=p(xx,z+.52,-3.273);
    const leg1=route([a,p(x+.75,z+.30,-3.273),b,service],.42+i*.03),leg2=route([service,b,p(x+.52,z+.30,-3.273),a],.48);
    const path=timeline([still(a,3.2,Math.PI,'handling'),leg1,still(service,5.8,Math.PI,'scan'),leg2,still(a,2.4,Math.PI,'document')]);
    const prof=profile(97+i,true);prof.coat=i===2?'#69837e':'#a6a258';return {path,prof};
  });
  const mechanic=profile(117,true);mechanic.coat='#d7964b';mechanic.hat='#c5b18a';mechanic.collar='#aeba92';
  const curbDoors=[0,0];
  function senseCurbDoor(state,index,x,z){
    if(!state)return;
    const p=state.pos;
    const d=Math.hypot(p.x-x,p.z-z);
    curbDoors[index]=Math.max(curbDoors[index],1-THREE.MathUtils.smoothstep(d,.49,1.55));
  }
  let previous=NaN,previousMode=false,reader=false,incident=incidentAt(0,blockPhase);
  return {jobs,update(time,flights,distance=30,observedOnly=false){
    if(previousMode===observedOnly&&Math.abs(time-previous)<1/(distance>100?9:25)&&Math.abs((actors.distance??0)-distance)<3)return {reader,incident,curbDoors};
    actors.distance=distance;previous=time;previousMode=observedOnly;actors.begin();reader=false;curbDoors.fill(0);
    incident=incidentAt(observedOnly?0:flights?.find(f=>f.gateIndex===jamGate)?.t??wrap(time+phaseOffset+jamGate*144,CYCLE),blockPhase);
    if(!observedOnly)for(const job of jobs){
      const f=flights?.find(f=>f.gateIndex===job.gate),phase=Number.isFinite(f?.t)?f.t:wrap(time+phaseOffset+144*job.gate,CYCLE);
      const dep=stateAt(job.dep,wrap(phase-job.start,CYCLE)),arr=stateAt(job.arr,wrap(phase-job.arrivalStart,CYCLE));
      senseCurbDoor(dep,0,-33.01,40.25);senseCurbDoor(arr,1,32.92,41.95);
      if(dep)actors.person(job.prof,dep.pos.x,dep.pos.y,dep.pos.z,dep.heading,dep.speed,time,dep.case,false,dep.task);
      if(arr)actors.person(job.prof,arr.pos.x,arr.pos.y,arr.pos.z,arr.heading,arr.speed,time+12,arr.case,false,arr.task);
      // Shore up the last physical handoff. Travelers wait on the sidewalk until a door opens.
      // The east shuttle runs 31 seconds ahead of the west, both on a 76-second circulation.
      const dispatch=flightTimeAt(time,job.gate);
      const nextStart=wallTimeAtTraffic(dispatch+wrap(job.start-phase,CYCLE),job.gate),dropSlot=12+(job.i%7)*1.68;
      const offBus=nextStart-job.fromBus.duration-wrap(nextStart-job.fromBus.duration-dropSlot,76);
      if(time>=offBus&&time<nextStart){
        const approach=stateAt(job.fromBus,time-offBus);
        const pos=approach?.pos||job.westWait;
        actors.person(job.prof,pos.x,pos.y,pos.z,approach?.heading??Math.PI*.5,approach?.speed??0,time,job.carry||!!job.manifest,false,approach?'walking':'phone');
      }
      const arrEnd=job.arrivalStart+job.arr.duration,sinceEnd=wrap(phase-arrEnd,CYCLE),end=wallTimeAtTraffic(dispatch-sinceEnd,job.gate);
      const boardSlot=12+(job.i%8)*1.64-31;
      const boarded=end+job.toBus.duration+wrap(boardSlot-end-job.toBus.duration,76);
      if(time>=end&&time<boarded){
        const intoBus=stateAt(job.toBus,time-(boarded-job.toBus.duration));
        const pos=intoBus?.pos||job.eastWait;
        actors.person(job.prof,pos.x,pos.y,pos.z,intoBus?.heading??Math.PI*.58,intoBus?.speed??0,time,job.carry||!!job.manifest,false,intoBus?'walking':'waiting');
      }
      const beltPhase=job.gate===jamGate?zoneClock(phase,job.i-jamCase,blockPhase):phase;
      const out=job.bag&&stateAt(job.bag,wrap(beltPhase-job.beginBag,CYCLE)),inbound=job.claim&&stateAt(job.claim,wrap(phase-job.manifest.inboundHandoff,CYCLE));
      for(const b of [out,inbound]){
        if(!b)continue;
        const tip=b===out&&job.gate===jamGate&&job.i===jamCase?incident.tip:0;
        actors.base(b.pos.x,b.pos.y+.086*Math.sin(tip),b.pos.z+.064*tip,b.heading,.94);actors.luggage(job.manifest.color,.12,1.32*tip);
        if(Math.abs(b.pos.x+1.22)<.52&&Math.abs(b.pos.z-40.78)<.7)reader=true;
      }
      const handBag=job.tray&&stateAt(job.tray,wrap(phase-job.trayStart,CYCLE));
      if(handBag&&distance<92){
        const a=handBag.pos;actors.base(a.x,a.y,a.z,Math.PI/2,.68);
        actors.part('box',0,.015,0,.32,.031,.28,'#819494');actors.luggage(job.prof.suit,.09);
      }
    }
    for(const {s,prof,task} of stationary)actors.person(prof,s.x,s.y-.21,s.z,s.r+Math.sin(time*.11+prof.phase)*.048,0,time,false,true,task);
    for(const a of agents)actors.person(a.prof,a.x,a.y,a.z,a.r+Math.sin(time*.30+a.prof.phase)*.14,0,time,false,false,a.task);
    for(const [i,p] of patrols.entries()){
      const state=stateAt(p.path,wrap(time+i*12.8,p.path.duration));
      actors.person(p.prof,state.pos.x,state.pos.y,state.pos.z,state.heading,state.speed,time,false,false,state.task);
    }
    // The sorter operator steps from the reset panel onto the guarded side of
    // the deck, rights the snagged case with both hands, checks clearance, then resets it.
    const jt=incident.t,reach=progress(jt,5.35,6.12)*(1-progress(jt,8.02,8.64));
    const toPanel=progress(jt,.28,2.57)*(1-progress(jt,11.08,14.82));
    const toGuide=progress(jt,3.35,5.37)*(1-progress(jt,8.65,9.94));
    const ax=THREE.MathUtils.lerp(1.22,.11,toPanel),az=THREE.MathUtils.lerp(41.45,41.38,toPanel);
    const mx=THREE.MathUtils.lerp(ax,jamX+.025,toGuide),mz=THREE.MathUtils.lerp(az,collectorZ+.43,toGuide);
    const walking=jt>.28&&jt<2.57||jt>3.35&&jt<5.37||jt>8.65&&jt<9.94||jt>11.08&&jt<14.82;
    const facing=walking?(jt<5.37?-1.86:1.62):Math.PI;
    actors.person(mechanic,mx,-2.993,mz,facing,walking?.45:0,time,false,false,reach?'handling':toPanel?'checking':'waiting',reach);
    actors.frame();return {reader,incident,curbDoors};
  }};
}
