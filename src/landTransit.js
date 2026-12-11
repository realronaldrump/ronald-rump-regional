import * as T from 'three';
import {height,clamp,smooth} from './landTerrain.js';
import {lanes,curbLoops,doorZ} from './landRoadBed.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const localTime=(side,t)=>T.MathUtils.euclideanModulo(t+(side>0?31:0),76);
export function shuttleDoors(side,t){
  const local=localTime(side,t);
  return smooth(8.7,9.8,local)*(1-smooth(31.7,33.1,local));
}
function makeCoach(kit,side){
  const group=new T.Group(),k=kit(),glass='#566e79',body=side<0?'#a89672':'#918879';
  k.box(0,.59,0,.89,.68,2.87,body);k.box(0,.40,0,.92,.22,2.92,'#465861');
  k.box(0,1.01,-.015,.85,.36,2.78,glass);
  k.box(0,1.215,-.04,.93,.092,2.88,'#d4dbd9');
  k.box(0,1.28,-.31,.50,.107,.87,'#7d898a');
  for(let i=0;i<8;i++)k.box(0,1.34,-.65+i*.091,.38,.008,.026,'#485456');
  for(const sign of [-1,1]){
    for(let j=0;j<7;j++)k.box(sign*.432,1.01,-1.32+j*.423,.022,.39,.035,'#3a494f');
    for(const z of [-.93,.92]){
      k.rod(v(sign*.35,.264,z),v(sign*.484,.264,z),.235,'#252a2d');k.rod(v(sign*.485,.264,z),v(sign*.496,.264,z),.119,'#a3a8a6');
    }
    k.box(sign*.31,.60,1.447,.16,.067,.030,'#ffdfa2',0,0,0,2.5);
    k.box(sign*.32,.63,-1.452,.09,.13,.028,'#cb543f',0,0,0,1.7);
    k.box(sign*.51,.99,1.15,.11,.13,.056,'#38454c');
    k.box(sign*.44,.77,-.36,.025,.066,1.9,'#c8bb94');
  }
  k.box(0,.81,1.445,.58,.22,.027,'#53636a');
  for(let i=0;i<5;i++)k.box(-.20+i*.10,.81,1.468,.036,.105,.012,'#30383b');
  k.box(0,1.13,1.391,.54,.106,.019,'#1f302f');k.box(0,1.13,1.408,.37,.038,.011,'#f9bf63',0,0,0,1.4);
  k.box(.449,.72,.69,.036,.85,.63,'#232e31');k.box(.457,.32,.69,.09,.07,.63,'#d1b378');
  k.finish(group,'All-wheel-drive valley shuttle',false);
  const doors=[];
  for(const sign of [-1,1]){
    const leaf=kit(),obj=new T.Group();leaf.box(0,0,0,.038,.77,.303,body);leaf.box(.023,.17,0,.013,.34,.245,glass);
    leaf.box(.024,-.10,0,.019,.046,.249,'#4f5e64');leaf.finish(obj,'Sliding passenger door',false);group.add(obj);doors.push({obj,sign});
  }
  return {group,door(a){doors.forEach(({obj,sign})=>obj.position.set(.481+a*.036,.73,.69+sign*(.151+a*.285)));}};
}
function coachPath(idx){
  const side=idx*2-1,loop=curbLoops[idx].getSpacedPoints(140),lane=lanes[idx],stop=v(37.42*side,0,doorZ(side));
  loop.pop();
  let nearest=0;loop.forEach((p,i)=>{if(p.distanceToSquared(stop)<loop[nearest].distanceToSquared(stop))nearest=i;});
  const line=[],push=p=>{if(line.length&&line.at(-1).distanceToSquared(p)<.0001)return;line.push(p.clone());};
  const at=(i)=>loop[T.MathUtils.euclideanModulo(i,loop.length)],direction=side<0?1:-1;
  let j=nearest;push(stop);
  while(j!==0){j=T.MathUtils.euclideanModulo(j+direction,loop.length);if(at(j).distanceToSquared(stop)>.55**2)push(at(j));}
  const road=(u,offset)=>{
    const p=lane.getPointAt(u),f=lane.getTangentAt(u);p.x-=f.z*offset;p.z+=f.x*offset;return p;
  };
  for(let n=0;n<=85;n++)push(road(1-n*.82/85,-.30));
  const c=road(.18,0),f=lane.getTangentAt(.18),perp=v(-f.z,0,f.x);
  for(let i=1;i<=17;i++){
    const a=Math.PI*i/17,p=c.clone().addScaledVector(perp,-.30*Math.cos(a)).addScaledVector(f,-2.4*Math.sin(a));
    push(p);
  }
  for(let n=0;n<=85;n++)push(road(.18+n*.82/85,.30));
  j=0;
  while(j!==nearest){j=T.MathUtils.euclideanModulo(j+direction,loop.length);if(at(j).distanceToSquared(stop)>.55**2)push(at(j));}
  push(stop);
  // The near and far lanes form a continuous circuit with a terminal stop.
  return new T.CatmullRomCurve3(line,false,'centripetal');
}
const stoppedPose=new Map();
export function shuttleBoardingPoint(side){
  if(!stoppedPose.has(side)){
    const route=coachPath(side<0?0:1);
    route.arcLengthDivisions=1500;
    const p=route.getPointAt(.999999),d=route.getTangentAt(.999999);
    // The threshold sits just inside the right-hand sliding doors.
    const rightX=d.z,rightZ=-d.x;
    stoppedPose.set(side,v(p.x+d.x*.69+rightX*.36,height(p.x,p.z)+.115+.30,p.z+d.z*.69+rightZ*.36));
  }
  return stoppedPose.get(side).clone();
}
export function createTransit(scene,{staticKit,stripSurface,lights}){
  const paving=staticKit(),coaches=[],reservations=[];
  for(let idx=0;idx<2;idx++){
    const side=idx*2-1,dz=doorZ(side);
    const loop=curbLoops[idx].getSpacedPoints(110);
    const frames=loop.map((p,i)=>{
      const dir=loop[Math.min(i+1,loop.length-1)].clone().sub(loop[Math.max(0,i-1)]).normalize();
      return o=>{const x=p.x-dir.z*o,z=p.z+dir.x*o;return v(x,height(x,z),z);};
    });
    stripSurface(paving,frames,-.98,.98,.052,'#b0b9b7');
    stripSurface(paving,frames,-.78,.78,.069,'#505c60');
    stripSurface(paving,frames,-.48,-.38,.074,'#434f55');
    stripSurface(paving,frames,.38,.48,.076,'#424e52');
    for(const p of loop)reservations.push(p);
    // An accessible curb ramp meets the actual entrance and exit thresholds.
    paving.box(side*34.86,.073,dz,3.62,.14,1.27,'#8a9190');
    paving.box(side*36.47,.080,dz,.44,.148,2.8,'#b3aba0');
    for(let i=0;i<10;i++)paving.box(side*36.0,.149,dz-.55+i*.118,.40,.012,.046,'#c6ad72');
    const shelter=v(side*35.64,.16,dz+2.12);
    paving.box(shelter.x,.10,shelter.z,1.53,.17,2.45,'#899494');
    for(const dx of [-.54,.54])for(const off of [-.93,.93])paving.box(shelter.x+dx,.71,shelter.z+off,.052,1.19,.05,'#47575e');
    paving.box(shelter.x,1.34,shelter.z,1.37,.105,2.17,'#627078');
    paving.box(shelter.x,1.407,shelter.z,1.40,.078,2.22,'#cfd8d9');
    paving.box(shelter.x-side*.34,.43,shelter.z,.23,.052,1.34,'#927758');
    for(const off of [-.48,.48])paving.box(shelter.x-side*.34,.28,shelter.z+off,.056,.27,.06,'#515f63');
    paving.box(shelter.x,1.26,shelter.z,.17,.031,1.35,'#ffd197',0,0,0,1.3);
    paving.box(side*36.46,.91,dz-1.44,.05,1.63,.05,'#687378');
    paving.box(side*36.46,1.60,dz-1.44,.36,.34,.044,'#426c71');
    paving.box(side*36.46,1.60,dz-1.47,.20,.11,.014,'#e4dfc2');
    const coach=makeCoach(staticKit,side),route=coachPath(idx);
    lights.vehicle(coach.group,true);
    lights.lens(shelter.x,1.24,shelter.z,'#ffc778',1.6,1.22);
    lights.spill(shelter.x,.205,shelter.z,3.8,5,'#ffb767',.36);
    route.arcLengthDivisions=1500;scene.add(coach.group);coaches.push({...coach,side,route});
  }
  paving.finish(scene,'Terminal shuttle loops, shelters and accessible curbs');
  return {occupied:(x,z)=>Math.abs(x)<45.5&&z>31&&z<46.1||reservations.some(p=>(x-p.x)**2+(z-p.z)**2<2.1),update(t){
    for(const c of coaches){
      const elapsed=T.MathUtils.euclideanModulo(localTime(c.side,t)-34,76);
      const run=Math.min(50,elapsed),ramp=3.4;
      const steady=1/(50-ramp);
      const dist=run<ramp?.5*run*run/ramp*steady:run>50-ramp?1-.5*(50-run)**2/ramp*steady:(run-.5*ramp)*steady;
      const u=Math.min(.999999,dist),p=c.route.getPointAt(u),d=c.route.getTangentAt(u);
      const y=height(p.x,p.z)+.115,front=height(p.x+d.x*.65,p.z+d.z*.65),rear=height(p.x-d.x*.65,p.z-d.z*.65);
      c.group.position.set(p.x,y,p.z);c.group.rotation.set(0,Math.atan2(d.x,d.z),0,'YXZ');c.group.rotation.x=-Math.atan2(front-rear,1.3);
      c.door(shuttleDoors(c.side,t));
    }
  }};
}
