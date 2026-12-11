import * as T from 'three';
import {walkaround} from './crew-walk.js';
import {Parts,ruggedMat,radialTexture,wheel} from './air-mesh.js';
import {ease} from './flight-plan.js';

const work=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const lightMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
let beaconMap;
function cable(points,r,color){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal');
  const segments=54,geometry=new T.TubeGeometry(curve,segments,r,7,false);
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.84}));
  mesh.frustumCulled=true;mesh.receiveShadow=true;
  return {mesh,unroll(u){
    mesh.visible=u>.006;
    geometry.setDrawRange(0,Math.floor(segments*7*T.MathUtils.clamp(u,0,1))*6);
  }};
}
function shorePower(){
  const p=new Parts(),light=new Parts();
  for(const side of [-1,1])for(const x of [-.53,.54])wheel(p,x,.194,.46*side,.19,.115);
  p.box('#394447',0,.36,0,1.67,.22,.86);
  p.box('#aaa98e',-.025,.64,0,1.46,.53,.79);
  p.box('#a7a992',-.025,.92,0,1.51,.066,.85);
  p.box('#566568',-.42,.81,0,.09,.32,.12);
  p.rod('#666d6d',[-.42,.91,0],[-.42,1.09,.12],.051);
  p.rod('#aab2ad',[-.62,.96,.27],[.59,.96,.27],.016);
  p.rod('#aab2ad',[-.62,.96,-.27],[.59,.96,-.27],.016);
  for(const s of [-1,1]){
    p.box('#525e61',-.33,.65,.405*s,.53,.33,.025);
    for(let i=0;i<13;i++)p.box('#84908c',-.558+i*.039,.65,.424*s,.016,.27,.010,0,0,.14);
    p.box('#37474a',.36,.66,.411*s,.49,.26,.033);
    light.box('#91c2a7',.27,.70,.431*s,.153,.059,.012);
    for(let i=0;i<3;i++)p.tire(i===1?'#bc9346':'#8d9b90',.334+i*.074,.64,.44*s,.024,.015);
  }
  p.box('#8a9390',.816,.46,0,.23,.16,.18);
  const truck=p.finish(ruggedMat);const lenses=light.finish(lightMaterial);lenses.castShadow=false;truck.add(lenses);return truck;
}
function chockPair(){
  const p=new Parts();
  for(const s of [-1,1]){
    const z=s*.237;
    for(const x of [-.115,.115]){
      const pt=(dx,dy,dz)=>[x+dx,dy,z+dz*s];
      p.poly('#cb9951',[pt(-.094,0,0),pt(-.094,0,.17),pt(-.094,.106,.105)]);
      p.poly('#bc8c42',[pt(.094,0,.17),pt(.094,0,0),pt(.094,.106,.105)]);
      p.poly('#dec080',[pt(-.094,0,0),pt(.094,0,0),pt(.094,.106,.105),pt(-.094,.106,.105)]);
      p.poly('#a4763b',[pt(-.094,.106,.105),pt(.094,.106,.105),pt(.094,0,.17),pt(-.094,0,.17)]);
    }
    p.rod('#786557',[-.19,.020,z+s*.095],[.19,.020,z+s*.095],.014);
  }
  return p.finish(ruggedMat);
}
export function rampWork(scene,gx,idx){
  const gpu=shorePower();scene.add(gpu);gpu.name='A'+(idx+1)+' power unit';gpu.userData.footprint=[1.67,.88];
  const chocks=[chockPair(),chockPair()];chocks.forEach(mesh=>scene.add(mesh));
  const cord=cable([[-3.04,.54,20.70],[-2.86,.19,20.65],[-2.55,.103,20.61],[-2.20,.097,20.53],[-1.97,.094,20.75],[-2.02,.094,20.99],[-2.28,.094,21.06],[-2.42,.094,20.88],[-2.16,.098,20.74],[-1.74,.10,20.89],[-1.28,.14,21.08],[-.81,.67,21.25],[-.65,1.27,21.31]],.029,'#3c4d4e');
  cord.mesh.position.x=gx;cord.mesh.name='Ground power lead';scene.add(cord.mesh);
  const plug=new Parts();plug.rod('#c39654',[-.78,1.22,21.29],[-.652,1.27,21.31],.051);
  const plugMesh=plug.finish(ruggedMat);plugMesh.position.x=gx;scene.add(plugMesh);
  const headsetCable=cable([[-1.3,.545,22.05],[-1.23,.10,21.83],[-1.36,.09,21.51],[-1.12,.095,21.31],[-.72,.35,21.45],[-.65,1.30,21.52]],.009,'#394548');
  headsetCable.mesh.position.x=gx;scene.add(headsetCable.mesh);
  return (f,pop,time)=>{
    const t=f.t,drive=work(t,116,125,208,217),power=work(t,124.5,130,206,211),placement=work(t,115,120,229,234),headset=work(t,222,227,236,238);
    gpu.position.set(gx-7.20+drive*3.44,.105,23.27-drive*2.53);gpu.rotation.y=.06+.14*drive;
    cord.unroll(power);plugMesh.visible=power>.993;headsetCable.unroll(headset);
    for(let i=0;i<2;i++){
      const s=i?1:-1,mesh=chocks[i];mesh.visible=placement>.007;
      mesh.position.set(gx+s*.93*f.model.hull.scale.z+s*(1-placement)*.60,.098,18-1.22*f.model.hull.scale.x);
      mesh.scale.y=.6+.4*placement;
    }
    // The guide beckons during the final turn, then crosses the wands to stop.
    // During pushback the headset operator walks clear and releases the aircraft.
    let x=gx-1.10,z=24.66,signal=0,wands=false,walking=0;
    if(t>=95&&t<120){
      const at=work(t,95,101,115,120);x-=1.32*(1-at);z-=.37*(1-at);
      signal=(1.29+.48*Math.cos((t-101)*1.4))*at+1.46*ease((t-110)/3);
      wands=true;walking=t<101||t>115?.7:0;
    }else if(t>=218&&t<245){
      const at=work(t,218,225,236,245);
      x=gx-2.43+1.13*at;z=24.29-2.24*at;
      signal=.27*at;walking=t<225||t>236?.8:0;
    }else{
      // Waiting clear of the service lane in the marked equipment bay.
      x=gx-2.43;z=24.29;
    }
    pop.person(x,.11,z,Math.PI*.5,time*6.82,walking,41+idx,true,signal,wands);
    // Walk from the open terminal gate to inspect the nose, wait, and retrace
    // the protected apron path before that gate closes.
    const inspector=walkaround(t,gx);
    if(inspector)pop.person(inspector.x,.116,inspector.z,inspector.yaw,time*7.8,inspector.walk,100+idx,true,.22);
  };
}
export function fleetBeacons(vehicles){
  beaconMap??=radialTexture();
  const glows=vehicles.map(([mesh,x,y,z],i)=>{
    const mat=new T.SpriteMaterial({map:beaconMap,color:'#ffb33e',transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const sp=new T.Sprite(mat);sp.position.set(x,y,z);sp.scale.setScalar(.45);mesh.add(sp);
    return sp;
  });
  return (t,active)=>{
    for(let i=0;i<glows.length;i++){
      const a=active[i],sp=glows[i];
      const strength=a? .12+.82*Math.pow(Math.max(0,Math.cos(t*(6.6+i*.37)+i*2.1)),18):0;
      sp.visible=strength>.02;sp.material.opacity=strength;
    }
  };
}

// Tire and underbody occlusion spans a few inches above the wet concrete. Its
// low-frequency penumbra remains visible when a truck is far from a shadow map texel.
export function rampContacts(scene,vehicles){
  const geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
  const mat=new T.MeshBasicMaterial({color:0x17202a,map:beaconMap??=radialTexture(),transparent:true,opacity:.37,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const shadows=new T.InstancedMesh(geo,mat,vehicles.length);
  shadows.frustumCulled=false;shadows.renderOrder=1;scene.add(shadows);
  const pose=new T.Object3D();
  return ()=>{
    for(let i=0;i<vehicles.length;i++){
      const [mesh,w,d]=vehicles[i];
      pose.position.set(mesh.position.x,.096,mesh.position.z);pose.rotation.y=mesh.rotation.y;pose.scale.set(w,1,d);pose.updateMatrix();shadows.setMatrixAt(i,pose.matrix);
    }
    shadows.instanceMatrix.needsUpdate=true;
  };
}
