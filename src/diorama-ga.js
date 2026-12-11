// West FBO in the original cutaway. Engineering dimensions remain metres
// inside this group; the site's 2.5 m / model-unit scale is applied just once.
import * as T from 'three';
import {createAspenAircraft,airframeSpec} from './aspen-aircraft.js';
import {createAspenStand} from './aspen-stand.js';
import {Parts,ruggedMat} from './air-mesh.js';

const scale=.4,apronY=.087,period=456;
const specs=[
  {type:'PC12',id:'SIM-FBO12',callsign:'SIM Timber 12',x:-59.15,z:16.98,heading:90,duration:135,offset:27,service:'FBO west'},
  {type:'C56X',id:'SIM-FBO56',callsign:'SIM Castle 56',x:-46.53,z:16.45,heading:83,duration:128,offset:226,service:'FBO east'}
];
function moor(stand,model,spec){
  // Broad rubber tire chocks and a tagged ground-power socket mark a real parking position.
  const p=new Parts(),g=model.getObjectByName('undercarriage');
  if(g)g.updateWorldMatrix(true,false);
  const gauge=spec.radius*(spec.kind==='singleTurbo'?2.13:2.05),mainZ=spec.length*(spec.kind==='singleTurbo'?.042:.065);
  for(const dx of [-gauge,gauge])for(const sign of [-1,1]){
    const z=mainZ+sign*spec.radius*.26,w=.20,r=.12;
    p.poly('#b2a16e',[[dx-w,.02,z-sign*.09],[dx+w,.02,z-sign*.09],[dx+w,.145,z+sign*r],[dx-w,.145,z+sign*r]]);
    p.poly('#8a784f',[[dx-w,.145,z+sign*r],[dx+w,.145,z+sign*r],[dx+w,.017,z+sign*.18],[dx-w,.017,z+sign*.18]]);
  }stand.add(p.finish(ruggedMat));
}
export function createDioramaGA(scene){
  const group=new T.Group();group.name='Simulated west FBO stands';scene.add(group);
  group.scale.setScalar(scale);group.visible=false;
  const building={kind:'terminal',points:[[-60.3,21.80],[-48.4,21.80],[-48.4,29.98],[-60.3,29.98],[-60.3,21.80]].map(([x,z])=>[x/scale,z/scale])};
  const geo={features:[building],groundHeight:()=>apronY/scale};
  const stands=specs.map((d,i)=>{
    const spec=airframeSpec(d.type),model=createAspenAircraft(d.type),p=[d.x/scale,d.z/scale],heading=d.heading*Math.PI/180;
    model.position.set(p[0],apronY/scale,p[1]);model.rotation.y=-heading;group.add(model);
    const pad=new T.Group();pad.position.copy(model.position);pad.rotation.copy(model.rotation);group.add(pad);moor(pad,model,spec);
    const f={...d,source:'simulated',type:d.type,icaoType:d.type,modelName:spec.name,modelConfidence:'type-based',spec,model,group:model,airborne:false,ground:true,groundSpeed:0,speed:0,altFt:null,airline:'Flight Service',
      gate:d.service,position:new T.Vector3(d.x,apronY,d.z),worldYaw:-heading,phase:'At the FBO',
      paths:{park:p,standHeading:d.heading},readyAt:0,elapsed:0,stage:'stand'};
    return {cfg:d,f,model,pad,work:createAspenStand(group,geo,f,16+i)};
  });
  const walkers=[],aircraft=[],buffer=[];
  return {group,walkers,aircraft,update(time,observed=[],enabled=true){
    group.visible=!!enabled;walkers.length=0;aircraft.length=0;
    if(!enabled)return;
    for(const {cfg:d,f,model,pad,work} of stands){
      const local=T.MathUtils.euclideanModulo(time+d.offset,period),onStand=local<d.duration;
      const overlap=(Array.isArray(observed)?observed:observed?.aircraft||[]).some(o=>{
        if(!o.position||o.source==='simulated')return false;
        return Math.abs(o.position.y-apronY)<4.5&&Math.hypot(o.position.x-d.x,o.position.z-d.z)<5.9;
      });
      model.visible=pad.visible=!overlap;f.stage=onStand?'stand':'off duty';f.elapsed=local;f.readyAt=time+(d.duration-local);
      f.phase=onStand?'FBO turnaround':'Parked at FBO';
      buffer.length=0;const cargo=work(time,f,buffer,overlap);
      for(const w of buffer)walkers.push({...w,id:'FBO-'+w.id,x:w.x*scale,y:w.y*scale,z:w.z*scale});
      const runup=d.type==='PC12'?T.MathUtils.smoothstep(local,215,223)*(1-T.MathUtils.smoothstep(local,247,256)):0;
      if(runup>.02)f.phase='Chocked propeller check';
      model.userData.animate(time,{ground:true,speed:0,gear:1,power:runup*.62,cargoDoor:cargo});
      if(!overlap)aircraft.push(f);
    }
  },dispose(){group.removeFromParent();walkers.length=aircraft.length=0;}};
}
