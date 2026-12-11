import * as T from 'three';
import {checkedBag} from './air-manifest.js';
import {ease} from './flight-plan.js';
import {rampContacts} from './air-ramp.js';
import {Parts,ruggedMat} from './air-mesh.js';

const depot=[36.1,9.55], dock=[26.79,25.14], gates=[-25,0,25];
const vec=([x,z])=>new T.Vector3(x,0,z);
const clamp=T.MathUtils.clamp;
function driving(t,a,b){
  const u=clamp((t-a)/(b-a),0,1),r=.12;
  if(u<r)return u*u/(2*r*(1-r));
  if(u>1-r)return 1-(1-u)*(1-u)/(2*r*(1-r));
  return (u-r*.5)/(1-r);
}
function roundPath(points) {
  const path=new T.CurvePath(),p=points.map(vec);
  let last=p[0];
  for(let i=1;i<p.length-1;i++){
    const at=p[i],r=Math.min(3.1,.48*last.distanceTo(at),.48*p[i+1].distanceTo(at));
    const a=at.clone().addScaledVector(last.clone().sub(at).normalize(),r);
    const b=at.clone().addScaledVector(p[i+1].clone().sub(at).normalize(),r);
    path.add(new T.LineCurve3(last,a));path.add(new T.QuadraticBezierCurve3(a,at,b));last=b;
  }
  path.add(new T.LineCurve3(last,p.at(-1)));return path;
}
function makeTour(gx) {
  const shaft=gx-5.32,z=17.48;
  const approach=[[shaft,9.55],[shaft,z]];
  // Keep the train on the tail side of each parked jet. A wide turning pocket
  // beyond the stands lets the trailers follow without backing through the gate.
  const exit=[[shaft,z],[shaft,21.20],[gx-11.82,21.45],[gx-11.82,9.55]];
  const fromDock=[dock,[36.75,25.14],[36.75,9.55]];
  const westBay=12.9;
  const returnToDock=gx>20?[...exit.slice(0,-1),[westBay-2.5,21.45],[westBay-2.5,25.14],dock]:[...exit,[westBay,9.55],[westBay,25.14],dock];
  const paths=[
    roundPath([depot,...approach]),
    roundPath(returnToDock),
    roundPath([...fromDock,...approach]),
    roundPath([...exit,[40.52,9.55],[41.5,14.36],[37.0,14.5],[38.45,9.55],depot])
  ];
  const lengths=paths.map(p=>p.getLength()), starts=[0];
  lengths.forEach(l=>starts.push(starts.at(-1)+l));
  const phases=[[gx<0?107:gx===0?114:100,132],[152,168],[191.25,208],[222.9,239.9]];
  const total=starts.at(-1);
  return {
    len(t){let d=0;for(let i=0;i<4;i++)d+=lengths[i]*driving(t,...phases[i]);return d;},
    sample(d,out){
      d=T.MathUtils.euclideanModulo(d,total);
      let i=0;while(i<3&&d>=starts[i+1])i++;
      return paths[i].getPoint((d-starts[i])/lengths[i],out);
    }
  };
}
function loadPath(points,u,out){
  const total=[];let length=0;
  for(let i=1;i<points.length;i++){
    length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1],points[i][2]-points[i-1][2]);total.push(length);
  }
  const d=clamp(u,0,1)*length;let i=0;while(i<total.length-1&&d>total[i])i++;
  const before=i?total[i-1]:0,frac=(d-before)/(total[i]-before||1);
  return out.set(...points[i].map((v,k)=>T.MathUtils.lerp(v,points[i+1][k],frac)));
}

export function baggageLogistics(scene,tug,trailer){
  const tractor=tug(),trailers=[trailer(),trailer()],cars=[tractor,...trailers];
  const draws=[];
  cars.forEach((m,i)=>{scene.add(m);m.name=i?'Baggage dolly '+i:'Baggage tug';m.userData.footprint=i?[1.43,.81]:[1.85,.90];});
  for(let i=0;i<2;i++){
    const p=new Parts();p.rod('#a7a58d',[-.5,0,0],[.5,0,0],.031);
    const bar=p.finish(ruggedMat);scene.add(bar);draws.push(bar);
  }
  const contact=rampContacts(scene,[[tractor,2.58,1.33],...trailers.map(m=>[m,2.12,1.19])]);
  const tours=gates.map(makeTour);
  const point=new T.Vector3(),before=new T.Vector3(),after=new T.Vector3(),slot=new T.Vector3();
  const tailPositions=[0,2.3,4.47],anchor=new T.Vector3(),back=new T.Vector3();

  return function update(flights,pop,time){
    const active=flights.find(f=>f.t>=100&&f.t<244);
    const f=active||flights[0],tour=tours[f.gateIndex],t=active?f.t:99;
    const progress=tour.len(t);
    for(let i=0;i<3;i++){
      const m=cars[i],axle=progress-tailPositions[i],half=i?.64:.28;
      tour.sample(axle,point);tour.sample(axle-half,before);tour.sample(axle+half,after);
      m.position.set(point.x,.088,point.z);m.rotation.y=-Math.atan2(after.z-before.z,after.x-before.x);
      m.updateMatrixWorld(true);
      if(i){
        anchor.set(.70,.23,0).applyMatrix4(m.matrixWorld);
        back.set(i===1?-.84:-.70,.23,0).applyMatrix4(cars[i-1].matrixWorld);
        const delta=back.sub(anchor);
        draws[i-1].position.copy(anchor).addScaledVector(delta,.5);draws[i-1].scale.x=delta.length();
        draws[i-1].rotation.y=-Math.atan2(delta.z,delta.x);
      }
    }
    contact();
    if(!active)return;
    const gx=f.gateX,bodyX=f.model.hull.scale.x;
    const doorZ=18-3.98*bodyX;
    for(let i=0;i<9;i++){
      const bag=checkedBag(f.gateIndex,i),loadStart=208.1+i*1.29,unloadStart=133+i*1.60;
      const cart=Math.floor(i/5),slotI=i%5;
      slot.set(-.46+Math.floor(slotI/2)*.43,.402,(slotI%2-.5)*.29).applyMatrix4(trailers[cart].matrixWorld);
      let yaw=trailers[cart].rotation.y;
      const coords=[slot.x,slot.y,slot.z],slotPos=()=>point.copy(slot);
      if(t<unloadStart||t>=loadStart+4.4)continue;
      const throat=[gx-.48,1.43,doorZ],high=[gx-.80,1.42,doorZ-.01],low=[gx-3.99,.55,doorZ-.48];
      const bend=[gx-4.38,.65,doorZ-.62];
      if(t<unloadStart+4.4){loadPath([throat,high,low,bend,coords],(t-unloadStart)/4.4,point);yaw=-.16;}
      else if(t<bag.inboundHandoff-1.3)slotPos();
      else if(t<bag.inboundHandoff){
        loadPath([coords,[slot.x,.72,25.47],[24.5,.67,25.82]],(t-bag.inboundHandoff+1.3)/1.3,point);
      }
      else if(t<bag.outboundHandoff)continue;
      else if(t<bag.outboundHandoff+1.0){
        loadPath([[22.2,.67,25.82],[slot.x,.71,25.47],coords],(t-bag.outboundHandoff),point);
      }
      else if(t<loadStart)slotPos();
      else{loadPath([coords,bend,low,high,throat],(t-loadStart)/4.4,point);yaw=-.16;}
      pop.bag(point.x,point.y,point.z,yaw,bag.color,1.05);
    }
    if(t>=168&&t<=192){
      const swap=ease((t-178.5)/3.4),x=24.78-2.74*swap;
      pop.person(x,.088,25.52,-Math.PI*.5+(swap>.02&&swap<.99?-1.25:0),time*7.2,
        swap>.02&&swap<.99?1:0,72,true,.57+.30*Math.sin(time*3.1));
    }
    // Ramp handlers physically occupy the working side of the train and exchange
    // cases through each hatch and at the tail of the belt.
    if(t>=132&&t<152||t>=208&&t<223){
      const a=t<152?t-132:t-208;
      pop.person(gx-4.56,.11,doorZ-.93,-.9,time*7,0,63,true,.68+.38*Math.sin(a*3.30));
    }
  };
}
