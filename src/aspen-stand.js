import * as T from 'three';
import {Parts,ruggedMat,paintMat} from './air-mesh.js';
const lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp;
const smooth=(x)=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
function rampActor(root,coat,skin){
  const rig=new T.Group(),upper=new Parts();root.add(rig);
  upper.ball(coat,0,1.055,0,.228,.342,.146);upper.ball(skin,0,1.57,-.027,.155,.201,.152);
  upper.ball('#666d62',0,1.69,-.025,.164,.09,.161);upper.box('#666d62',0,1.665,-.132,.21,.033,.112);
  for(const s of [-1,1]){upper.box('#d2d7af',s*.135,1.115,-.092,.058,.36,.055);upper.box('#dadab7',0,.943,s*.123,.37,.042,.057);}
  const body=upper.finish(ruggedMat);rig.add(body);
  const parts=[];
  for(const s of [-1,1]){
    const leg=new Parts();leg.rod('#4d585d',[0,0,0],[0,-.324,0],.094,.079);leg.rod('#48555b',[0,-.31,0],[0,-.654,.022],.075,.056);leg.ball('#3b4143',0,-.682,-.031,.083,.059,.143);
    const l=leg.finish(ruggedMat);l.position.set(s*.115,.738,0);rig.add(l);
    const arm=new Parts();arm.rod(coat,[0,0,0],[s*.043,-.236,-.024],.083,.065);
    arm.rod('#535e61',[s*.043,-.232,-.024],[s*.029,-.455,-.070],.063,.049);
    arm.ball(skin,s*.030,-.475,-.077,.055,.065,.054);const a=arm.finish(ruggedMat);a.position.set(s*.190,1.265,0);rig.add(a);parts.push([s,l,a]);
  }
  return {rig,move(gait,walk,reach,signal){for(const [s,l,a] of parts){const swing=walk*s*Math.sin(gait);l.rotation.x=.54*swing;
    a.rotation.x=-.43*swing+reach*(.96+s*.12)+(signal&&s>0?1.4:0);a.rotation.z=signal&&s>0?-.41:0;}
    body.rotation.x=-.1*reach;body.position.y=Math.abs(Math.sin(gait))*.038*walk;}};
}
function flatCase(color){
  const p=new Parts();p.box(color,0,.256,0,.39,.47,.25);p.rod('#515756',[-.113,.524,0],[-.113,.58,0],.017);
  p.rod('#515756',[.113,.524,0],[.113,.58,0],.017);p.rod('#404545',[-.113,.58,0],[.113,.58,0],.019);
  for(const s of [-1,1])p.ball('#414748',s*.13,.042,.076,.052,.052,.039);
  p.box('#e0d4b1',.15,.404,-.132,.070,.141,.011);return p.finish(ruggedMat);
}
function standVehicle(root){
  const p=new Parts();p.box('#b1aa91',0,.64,0,1.48,.67,2.94);
  p.box('#d0b16f',0,1.02,.72,1.46,.17,1.31);p.box('#4e6370',0,1.32,-.69,1.25,.67,1.00);
  p.box('#d3d0be',0,1.70,-.69,1.44,.08,1.14);p.box('#39454b',0,.48,-1.48,1.43,.19,.10);
  for(const s of [-1,1]){
    p.rod('#a7aaa0',[s*.61,1.03,-1.20],[s*.58,1.67,-1.12],.035);
    for(const z of [-.94,.93])p.shape(new T.CylinderGeometry(.346,.346,.19,12),'#394245',s*.72,.346,z,1,1,1,0,0,Math.PI/2);
  }
  p.box('#8d9898',0,.55,3.72,1.65,.16,2.42);p.box('#bac0b7',0,1.97,3.72,1.67,.09,2.47);
  for(const s of [-1,1])for(const z of [2.78,4.62]){
    p.rod('#879294',[s*.76,.60,z],[s*.76,1.92,z],.041);
    p.shape(new T.CylinderGeometry(.24,.24,.14,12),'#404947',s*.75,.24,z,1,1,1,0,0,Math.PI/2);
  }
  p.rod('#a9ada3',[0,.42,1.40],[0,.42,2.58],.07);const mesh=p.finish(paintMat);root.add(mesh);return mesh;
}
function beltLoader(root,sill){
  const p=new Parts(),height=Math.max(.85,sill),lo=[3.35,.81,0],hi=[.02,height,0];
  p.box('#c2af7e',1.89,.50,0,2.24,.39,.93);p.box('#687270',2.48,.81,.47,.51,.33,.20);
  for(const sign of [-1,1]){
    for(const x of [1.04,2.62])p.tire('#444c4b',x,.26,sign*.46,.257,.144);
    p.rod('#b7beb9',[lo[0],lo[1],sign*.48],[hi[0],hi[1],sign*.48],.073);
    p.rod('#7b8b8c',[2.42,.67,sign*.37],[.65,height*.74,sign*.37],.047);
    p.rod('#aeb6b3',[.87,.66,sign*.33],[1.96,height*.65,sign*.33],.044);
  }
  p.poly('#495457',[[lo[0],lo[1],-.42],[hi[0],hi[1],-.42],[hi[0],hi[1],.42],[lo[0],lo[1],.42]]);
  for(let j=0;j<16;j++){const u=j/15;p.rod('#7c8885',[lerp(lo[0],hi[0],u),lerp(lo[1],hi[1],u)+.015,-.38],[lerp(lo[0],hi[0],u),lerp(lo[1],hi[1],u)+.015,.38],.017);}
  const mesh=p.finish(ruggedMat);root.add(mesh);return mesh;
}
function nearestFace(features,point){
  const terminals=features.filter(f=>f.kind==='terminal');let best=Infinity,out=point;
  for(const terminal of terminals)for(let j=1;j<terminal.points.length;j++){
    const a=terminal.points[j-1],b=terminal.points[j],dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz;
    if(d<.01)continue;
    const u=clamp(((point[0]-a[0])*dx+(point[1]-a[1])*dz)/d,0,1),x=a[0]+dx*u,z=a[1]+dz*u,span=Math.hypot(x-point[0],z-point[1]);
    if(span<best){best=span;out=[x+(point[0]-x)/Math.max(.1,span)*1.7,z+(point[1]-z)/Math.max(.1,span)*1.7];}
  }return out;
}
export function createAspenStand(root,geo,f,i){
  const ground=geo.groundHeight,spec=f.spec,L=spec.length,R=spec.radius;
  const base=new T.Group();base.name=f.callsign+' ramp team';root.add(base);
  const a=f.paths.standHeading*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[cx,cz]=f.paths.park;
  const local=(x,z)=>[cx+c*x-s*z,cz+s*x+c*z];
  const stationY=ground(cx,cz);
  base.position.set(cx,stationY,cz);base.rotation.y=-a;
  function place(mesh,x,z,h=0){const at=local(x,z);mesh.position.set(x,ground(...at)-stationY+h,z);}
  const tug=standVehicle(base),hatchZ=L*(['business','regionalRear','trijet'].includes(spec.kind)?.196:.212),sill=R*(spec.kind==='singleTurbo'?1.68:1.48);
  const loader=beltLoader(base,sill),ramper=rampActor(root,'#d4a343','#ae866d'),agent=rampActor(root,'#bba34f','#bea08b');
  const bags=['#466879','#bb8957','#99594e','#596d62','#706484','#bba46e'].map(c=>{const bag=flatCase(c);base.add(bag);return bag;});
  const nearDoor=local(-R-1.9,-L*.30),nose=local(-R-2.7,-L*.56),door=nearestFace(geo.features,nose);
  const totalWalk=Math.hypot(door[0]-nose[0],door[1]-nose[1])+Math.hypot(nose[0]-nearDoor[0],nose[1]-nearDoor[1]);
  const firstLeg=Math.hypot(door[0]-nose[0],door[1]-nose[1]),secondLeg=Math.max(.1,totalWalk-firstLeg);
  let actorPrevious=[null,null],distances=[0,0];
  function worker(index,rig,x,z,heading,reach,wave,time,walkers){
    const old=actorPrevious[index],step=old?Math.hypot(old[0]-x,old[1]-z):0,dt=old?time-old[2]:.016;
    const speed=dt>.00001&&dt<2?clamp(step/dt/1.0,0,1):0;distances[index]+=Math.min(step,1.6);
    const gait=distances[index]*4.46+i*.8;actorPrevious[index]=[x,z,time];
    rig.rig.position.set(x,ground(x,z),z);rig.rig.rotation.y=-heading*Math.PI/180;
    rig.move(gait,speed,reach,wave);
    walkers.push({id:'ASE-R'+i+'-'+index,x,y:rig.rig.position.y,z,heading,gait,walk:speed,source:'simulated'});
  }
  return (time,f,walkers,overlap)=>{
    base.visible=!overlap;ramper.rig.visible=agent.rig.visible=!overlap;if(overlap)return 0;
    const servicing=f.stage==='stand',duration=Math.max(1,f.elapsed+f.readyAt-time),u=servicing?clamp(f.elapsed/duration,0,1):0;
    const dock=smooth((u-.045)/.12)*(1-smooth((u-.78)/.16)),open=smooth((u-.105)/.06)*(1-smooth((u-.73)/.07));
    const bx=R+6.3+2.6*(1-dock),bz=hatchZ-3.72+4.60*(1-dock);
    place(tug,bx,bz);place(loader,R*1.01+4.73*(1-dock),hatchZ+3.95*(1-dock));
    let handling=0;
    for(let j=0;j<bags.length;j++){
      const inbound=j<3,idx=j%3;
      const start=(inbound?.183:.494)+idx*.063,v=clamp((u-start)/.087,0,1);
      const active=inbound?u>=start:u<start+.087;
      const bag=bags[j];bag.visible=active;
      if(!active)continue;
      const slotX=bx+(inbound?.345:-.345),slotZ=bz+3.72+(idx-1)*.69;
      let x=slotX,z=slotZ,y=.64;
      if(servicing&&u>=start&&u<=start+.087){
        const d=inbound?v:1-v;
        if(d<.075){x=R*(.82+.22*d/.075);z=hatchZ;y=sill;}
        else if(d<.67){const t=(d-.075)/.595;x=lerp(R*1.04,R+3.39,t);z=hatchZ;y=lerp(sill,.84,t);}
        else {const t=(d-.67)/.33;x=lerp(R+3.39,slotX,t);z=lerp(hatchZ,slotZ,t);y=lerp(.84,.64,t)+.19*Math.sin(Math.PI*t);handling=Math.max(handling,Math.sin(Math.PI*t));}
      }
      place(bag,x,z,y);
    }
    if(servicing&&u>.16&&u<.75)f.phase=u<.45?'Unloading baggage':u<.48?'Gate checks':'Loading baggage';
    const wx=R+4.16+(1-dock)*3.7+.43*handling,wz=hatchZ+.77+3.9*(1-dock);
    const at=local(wx,wz);worker(0,ramper,at[0],at[1],(f.paths.standHeading+256)%360,handling*.96,false,time,walkers);
    const visit=smooth((u-.07)/.30)*(1-smooth((u-.64)/.31)),along=totalWalk*visit;
    const t=along<=firstLeg?along/Math.max(.1,firstLeg):(along-firstLeg)/secondLeg;
    const p0=along<=firstLeg?door:nose,p1=along<=firstLeg?nose:nearDoor;
    const hx=lerp(p0[0],p1[0],t),hz=lerp(p0[1],p1[1],t),walkDir=u>.64?-1:1;
    const facing=T.MathUtils.euclideanModulo(Math.atan2((p1[0]-p0[0])*walkDir,-(p1[1]-p0[1])*walkDir)*180/Math.PI,360);
    worker(1,agent,hx,hz,visit>.99?(f.paths.standHeading+100)%360:facing,0,servicing&&u>.43&&u<.57,time,walkers);
    return open;
  };
}
