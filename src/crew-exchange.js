import * as T from 'three';
import {Kit,canvasTexture} from './terminal-kit.js';
import {Parts,ruggedMat} from './air-mesh.js';
import {flightTimeAt,phaseOffset,period} from './flight-plan.js';
import {chargingBays,exchangePose,shift,shiftDuty,progress} from './crew-incidents.js';

const mix=T.MathUtils.lerp;
const serials=['T-17','T-24'];
const palettes=['#be9b4e','#a45d45'];
const lowerChassis=.088;
const stageHeading=0;

function decal(text,lit,background,ink,w,h){
  const tex=canvasTexture(256,96,(c,W,H)=>{
    c.fillStyle=background;c.fillRect(0,0,W,H);
    c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(5,5,W-10,H-10);
    c.font='bold 57px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=ink;c.fillText(text,W/2,H*.53,W*.88);
  });
  const mat=lit?new T.MeshBasicMaterial({map:tex}):new T.MeshStandardMaterial({map:tex,roughness:.51,metalness:.14});
  return new T.Mesh(new T.PlaneGeometry(w,h),mat);
}
function identify(tractor,i){
  const side=decal(serials[i],false,'#28363c','#e2dfbf',.49,.17);
  side.position.set(.38,.486,.513);tractor.add(side);
  const port=side.clone();port.rotation.y=Math.PI;port.position.z=-.513;tractor.add(port);
  const trim=new Parts();
  for(const s of [-1,1]){
    trim.box(palettes[i],-.59,.445,s*.502,.47,.179,.010);
    trim.box('#cdbf93',-.632,.449,s*.509,.046,.16,.010,0,0,-.34);
    trim.box('#cdbf93',-.487,.449,s*.509,.046,.16,.010,0,0,-.34);
  }
  trim.box('#303c3c',.55,.587,0,.45,.044,.27);
  tractor.add(trim.finish(ruggedMat));
  const leds=[];
  for(let j=0;j<5;j++){
    const bar=new T.Mesh(new T.BoxGeometry(.047,.014,.14),new T.MeshBasicMaterial({color:'#8dc699'}));
    bar.position.set(.407+j*.068,.614,0);tractor.add(bar);leds.push(bar);
  }
  const warning=new T.Mesh(new T.CylinderGeometry(.058,.071,.086,12),new T.MeshBasicMaterial({color:'#dc8b48'}));
  warning.position.set(-.46,.857,-.31);tractor.add(warning);
  return (soc,low,t)=>{
    const n=Math.max(1,Math.ceil(soc*5));
    for(let j=0;j<5;j++)leds[j].material.color.set(j>=n?'#34454a':low?'#f1a64a':'#a3cea1');
    warning.material.color.set(low&&Math.cos(t*6.6)>.15?'#ff9c37':'#91694b');
  };
}
function chargingPoint(scene,index){
  const [bayX,bayZ]=chargingBays[index],side=index===0?1:-1;
  const group=new T.Group();group.position.set(bayX,0,bayZ);group.rotation.y=Math.PI/2;scene.add(group);scene=group;
  const x=0,z=0;
  const base=new Kit(scene),sx=x+side*.66,sz=z+.77;
  base.box(sx,.17,sz,.58,.17,.57,'#8e9285');base.box(sx,.69,sz,.39,.89,.40,'#6c7c73');
  base.box(sx,1.17,sz,.45,.085,.47,'#a2ab9b',base.metal);
  base.box(sx,.87,sz-.214,.32,.29,.019,'#2d4141');
  for(let j=0;j<6;j++)base.box(sx,.42+j*.048,sz-.211,.27,.022,.019,'#465958');
  base.box(sx-side*.199,.76,sz,.065,.28,.19,'#455250',base.metal);
  for(const r of [-1,1]){
    base.box(x+r*.74,.101,z-.16,.041,.015,2.49,'#c4b57b');
    base.box(x+r*.61,.101,z+.99,.28,.015,.046,'#c4b57b');
  }
  const benchX=x+side*.87,benchZ=z-.72;
  base.box(benchX,.315,benchZ,.38,.087,.43,'#a79b79');
  for(const s of [-1,1])base.box(benchX,.197,benchZ+s*.135,.30,.17,.04,'#65706c',base.metal);
  base.draw();
  const label=decal(serials[index],true,'#344541','#c3d5b2',.253,.104);
  label.position.set(sx,.94,sz-.227);label.rotation.y=Math.PI;scene.add(label);
  const light=new T.Mesh(new T.BoxGeometry(.19,.041,.022),new T.MeshBasicMaterial({color:'#7ba888'}));
  light.position.set(sx,.797,sz-.232);scene.add(light);
  const cable=new T.InstancedMesh(new T.CylinderGeometry(.022,.022,1,7),new T.MeshStandardMaterial({color:'#b18742',roughness:.71}),14);
  cable.name=serials[index]+' charging lead';cable.frustumCulled=false;scene.add(cable);
  const plug=new T.Mesh(new T.BoxGeometry(.095,.088,.123),new T.MeshStandardMaterial({color:'#4f5a55',roughness:.64}));scene.add(plug);
  const up=new T.Vector3(0,1,0),pose=new T.Object3D(),start=new T.Vector3(sx-side*.23,.67,sz),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
  let prev=-1,mode='';
  return (connected,state,time)=>{
    if(mode!==state||state==='charging'){mode=state;light.material.color.set(state==='full'?'#9bd4ac':state==='charging'?(Math.sin(time*2.1)>-.2?'#e2b662':'#a18659'):'#48615a');}
    if(Math.abs(prev-connected)<.001)return;
    prev=connected;
    const end=new T.Vector3(mix(sx-side*.24,x+side*.41,connected),mix(.77,.59,connected),mix(sz-.077,z+.45,connected));
    const loop=new T.CatmullRomCurve3([start,new T.Vector3(sx-side*.35,.35,sz+.01),new T.Vector3(sx-side*(.37+.087*connected),.19,sz-.085),new T.Vector3(mix(sx-side*.33,x+side*.56,connected),.355,end.z-.008),end]);
    for(let j=0;j<cable.count;j++){
      loop.getPoint(j/cable.count,a);loop.getPoint((j+1)/cable.count,b);dir.subVectors(b,a);
      pose.position.copy(a).addScaledVector(dir,.5);pose.scale.set(1,dir.length()+.013,1);pose.quaternion.setFromUnitVectors(up,dir.normalize());pose.updateMatrix();cable.setMatrixAt(j,pose.matrix);
    }
    cable.instanceMatrix.needsUpdate=true;plug.position.copy(end);plug.rotation.x=.21*(1-connected);
  };
}

// A cab occupant and the worker who plugs in the machine are the same rig.
// Hip and knee posture blend through the step as the individual gets off.
function operator(scene,index){
  const root=new T.Group(),trunk=new T.Group();root.add(trunk);
  const coat=index?'#c0a441':'#c38748',skin=index?'#9d735b':'#bf987b';
  const body=new Parts();
  body.ball(coat,0,.14,0,.101,.156,.122);body.ball(skin,.006,.343,0,.070,.091,.068);
  body.ball(index?'#657070':'#876a4c',-.003,.394,0,.078,.041,.075);
  body.box(index?'#657070':'#876a4c',.065,.388,0,.083,.013,.086);
  body.box('#cfceac',.082,.116,0,.016,.026,.16);
  body.box('#cfceac',-.078,.116,0,.016,.026,.16);
  trunk.add(body.finish(ruggedMat));
  const limbs=[];
  for(const side of [-1,1]){
    const hip=new T.Group(),knee=new T.Group(),shoulder=new T.Group(),elbow=new T.Group();
    hip.position.set(0,0,side*.056);knee.position.y=-.153;hip.add(knee);trunk.add(hip);
    shoulder.position.set(0,.239,side*.103);elbow.position.y=-.118;shoulder.add(elbow);trunk.add(shoulder);
    function bone(parent,top,length,r,shade){
      const p=new Parts();p.rod(shade,[0,top,0],[0,top-length,0],r,r*.82);parent.add(p.finish(ruggedMat));
    }
    bone(hip,0,.154,.044,'#475153');bone(knee,0,.142,.036,'#475153');bone(shoulder,0,.12,.034,coat);bone(elbow,0,.122,.026,'#626a64');
    const foot=new Parts();foot.ball('#354040',.019,-.144,0,.057,.031,.042);knee.add(foot.finish(ruggedMat));
    const hand=new Parts();hand.ball(skin,.009,-.122,0,.031,.030,.03);elbow.add(hand.finish(ruggedMat));limbs.push({side,hip,knee,shoulder,elbow});
  }
  root.name=serials[index]+' operator';scene.add(root);
  return (tractor,ride,ground,reach,gait,walk,time)=>{
    const seat=new T.Vector3(-.13,.565,.32).applyMatrix4(tractor.matrixWorld);
    root.position.set(mix(ground[0],seat.x,ride),mix(.104,seat.y-.154,ride),mix(ground[1],seat.z,ride));
    root.rotation.y=tractor.rotation.y*ride+ground[2]*(1-ride);
    trunk.position.y=mix(.317+Math.abs(Math.sin(gait))*.012*walk,.154,ride);
    trunk.rotation.z=-.053*ride-.17*reach;
    for(const {side,hip,knee,shoulder,elbow} of limbs){
      const swing=Math.sin(gait)*side*walk;
      hip.rotation.z=mix(swing*.40,1.25,ride);knee.rotation.z=mix(-.10-Math.max(0,swing)*.48,-1.43,ride);
      shoulder.rotation.z=mix(.08-swing*.42+reach*(1.05+.14*side),.91,ride);
      elbow.rotation.z=mix(.15+reach*.47,.68,ride);
    }
    return root.position;
  };
}
export function makeTugExchange(scene,primary,makeTractor){
  const reserve=makeTractor(),machines=[primary,reserve];
  reserve.userData.footprint=primary.userData.footprint;scene.add(reserve);
  machines.forEach((m,i)=>{m.name='A2 pushback '+serials[i];});
  const tags=machines.map(identify),plugs=machines.map((_,i)=>chargingPoint(scene,i)),people=machines.map((_,i)=>operator(scene,i));
  function dutyAt(time,t){const rotation=Math.floor((flightTimeAt(time,1)+phaseOffset+144)/period);return shiftDuty(rotation,t);}
  return {reserve,working(time,t){return machines[dutyAt(time,t).duty];},update(f,pop,time){
    const t=f.t,duty=dutyAt(time,t),rotation=Math.floor((flightTimeAt(time,1)+phaseOffset+144)/period);
    for(const [i,m] of machines.entries()){
      const out=i===duty.outgoing,service=i===duty.duty,[x,z]=chargingBays[i],side=i===0?1:-1;
      let ride=service?1:0,reach=0,connect=1-ride;
      let ground=[x+side*.87,z-.72,-Math.PI/2],walk=0;
      if(duty.swap){
        let u;
        if(out){
          u=progress(t,shift.pullOut,shift.park);
          ride=1-progress(t,shift.park,shift.park+2.2);
          connect=progress(t,shift.plugIn-2.8,shift.plugIn);
          const toCable=progress(t,shift.park+2.2,shift.plugIn-3.0),toBench=progress(t,shift.plugIn+1.2,shift.ready+2.5);
          ground=[x+side*mix(mix(.74,.55,toCable),.87,toBench),mix(mix(z-.15,z+.63,toCable),z-.72,toBench),mix(-Math.PI/2,Math.PI/2,toBench)];
          walk=(toCable>0&&toCable<1||toBench>0&&toBench<1)?1:0;
          reach=progress(t,shift.plugIn-3,shift.plugIn-2)*(1-progress(t,shift.plugIn,shift.plugIn+1));
        }else{
          u=1-progress(t,shift.pickup,shift.ready);
          const toCable=progress(t,shift.report+2,shift.unplug-2.4),toCab=progress(t,shift.unplug+1.3,shift.pickup-3.1);
          ride=progress(t,shift.pickup-3.0,shift.pickup-.4);
          connect=1-progress(t,shift.unplug-1.5,shift.unplug+.9);
          ground=[x+side*mix(mix(.87,.55,toCable),.74,toCab),mix(mix(z-.72,z+.63,toCable),z-.15,toCab),mix(-Math.PI/2,Math.PI/2,toCab)];
          walk=(toCable>0&&toCable<1||toCab>0&&toCab<1)?1:0;
          reach=progress(t,shift.unplug-2.4,shift.unplug-1.3)*(1-progress(t,shift.unplug+.6,shift.unplug+1.3));
        }
        if(!service||t>=shift.pullOut&&t<=shift.ready){const pose=exchangePose(i,u);m.position.set(pose[0],lowerChassis,pose[1]);m.rotation.y=pose[2];}
      }else if(!service){m.position.set(x,lowerChassis,z);m.rotation.y=stageHeading;}
      m.updateMatrixWorld(true);
      const age=((rotation*432+t-shift.ready)%(3*432)+3*432)%(3*432);
      const charging=connect>.99&&!service||duty.swap&&out&&t>=shift.plugIn;
      const chargedFor=duty.swap&&out&&t<shift.ready?t-shift.plugIn:age+shift.ready-shift.plugIn;
      const soc=charging?Math.min(.98,.095+.88*Math.max(0,chargedFor)/113):service?.97-.879*age/(3*432):.98;
      const low=duty.swap&&out&&t>=shift.report&&t<shift.plugIn;
      tags[i](low?.095:soc,low,time);
      plugs[i](connect,connect>.99?(soc<.97?'charging':'full'):'idle',time);
      ground=[x+ground[1]-z,z-(ground[0]-x),ground[2]+Math.PI/2];
      const position=people[i](m,ride,ground,reach,time*6.8+i,walk,time);
      if(walk&&ride<.02)pop.traceWalker?.(position.x,position.z,ground[2],time*6.8+i,walk,210+i);
    }
  }};
}
