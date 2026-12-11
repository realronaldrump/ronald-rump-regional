import * as T from 'three';
import {taxiLaneZ} from './flight-plan.js';

// Airfield hardware is split into bays. An overhead view needs only the luminous
// points; a low camera resolves their housings, bolted bases and cable pits.
export function createRampDetails(scene,layout) {
  const box=new T.BoxGeometry(), tube=new T.CylinderGeometry(.5,.5,1,12), dome=new T.SphereGeometry(.5,12,6,0,Math.PI*2,0,Math.PI/2);
  const steel=new T.MeshStandardMaterial({color:0xffffff,roughness:.54,metalness:.42});
  const glass=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const temp=new T.Object3D(), bays=[];
  for(let start=-108;start<96;start+=17){
    const end=start+17,gp=new T.Group(),records=new Map();
    const put=(geo,mat,x,y,z,w,h,d,tint,rot=0)=>{
      if(x<start||x>=end)return;
      const key=geo.uuid+mat.uuid;
      if(!records.has(key))records.set(key,{geo,mat,parts:[]});
      temp.position.set(x,y,z);temp.rotation.set(0,rot,0);temp.scale.set(w,h,d);temp.updateMatrix();
      records.get(key).parts.push([temp.matrix.clone(),new T.Color(tint)]);
    };
    function lamp(x,z,col,flush=false) {
      const y=flush?.10:.06;
      put(tube,steel,x,y,z,.27,.06,.27,0x484b4c);
      put(tube,steel,x,y+.033,z,.20,.026,.20,0xd9c599);
      if(!flush)put(tube,steel,x,.156,z,.071,.145,.071,0xc2a854);
      put(dome,glass,x,flush?.126:.216,z,.126,flush?.04:.20,.126,col);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+.65;
        put(tube,steel,x+.101*Math.cos(a),y+.044,z+.101*Math.sin(a),.022,.014,.022,0x4d4d4d);
      }
    }
    for(let x=-90;x<=90;x+=4)for(const z of [-6.73,.73])if(!layout.opening(x,z,.14))lamp(x,z,x>55?0xf9c992:0xffe5be);
    for(let x=-77;x<79;x+=5.1)lamp(x,-3,x>54?0xe65140:0xf4d9aa,true);
    for(let x=-82;x<=layout.parallelEnd;x+=5.3){
      if(!layout.opening(x,taxiLaneZ(x)-1.96,.14))lamp(x,taxiLaneZ(x)-1.96,0x59a3ff);
      if(Math.abs(x)>44&&!layout.opening(x,taxiLaneZ(x)+1.98,.14))lamp(x,taxiLaneZ(x)+1.98,0x59a3ff);
    }
    // Serrated storm-water grates, paired access covers and fasteners sit flush with the concrete.
    for(let x=-42;x<=42;x+=4.1){
      const z=23.93;
      put(box,steel,x,.094,z,.65,.031,.40,0x2b3034);
      for(let j=-4;j<=4;j++)put(box,steel,x+j*.063,.115,z,.031,.015,.36,0x8a8b83);
      for(const side of [-1,1])put(box,steel,x,.117,z+side*.17,.62,.014,.026,0x989a95);
    }
    for(const x of [-46,-31,-15,6,19,35,54,71]){
      const z=x<-43||x>43?-7.43:23;
      put(tube,steel,x,.107,z,.68,.04,.68,0x626361);
      put(tube,steel,x,.127,z,.53,.009,.53,0x454b4d);
      for(const side of [-1,1])for(let j=0;j<6;j++)put(box,steel,x+side*.11,.136,z+(j-2.5)*.064,.116,.008,.012,0x8d8d82,.40);
    }
    for(const x of [-39,-12,13,40]){
      for(const dx of [-.17,.17])for(const dz of [-.17,.17])put(tube,steel,x+dx,.20,24.3+dz,.048,.06,.048,0xa5afb2);
      put(box,steel,x,.14,24.3,.50,.12,.5,0x767c79);
      put(box,steel,x+.16,.66,24.3,.23,.52,.27,0x9a9e97);
      put(box,steel,x+.28,.71,24.3,.034,.026,.16,0x43494c);
      for(let j=0;j<4;j++)put(box,steel,x+.279,.52+j*.032,24.3,.022,.008,.16,0x484c49);
    }
    // Clear airside service lanes; reserve the small parking bays for fixed equipment.
    for(const gx of [-25,0,25]){
      const x=gx+8.8,z=23.1;
      put(box,steel,x,.55,z,.68,.90,.39,0x8d9b94);
      put(box,steel,x,1.023,z,.73,.064,.45,0x5d6768);
      put(box,steel,x,.66,z+.2,.51,.45,.024,0x56666a);
      put(box,steel,x,.68,z+.22,.33,.12,.025,0xc8bb87);
      put(box,steel,x+.18,.48,z+.23,.026,.085,.036,0xbac0bc);
      for(const off of [-.65,.65]){
        put(tube,steel,x+off,.29,z,.105,.39,.105,0xd4ac55);
        put(tube,steel,x+off,.39,z,.11,.068,.11,0x333b41);
      }
      for(let i=0;i<3;i++){
        const px=gx-8.4+i*.52,pz=23.52;
        put(box,steel,px,.124,pz,.25,.049,.23,0x32383c);
        const cone=coneGeo;
        put(cone,steel,px,.267,pz,.185,.27,.185,0xdf783b);
        put(tube,steel,px,.27,pz,.103,.052,.103,0xe1d5b7);
      }
    }
    for(const {geo,mat,parts} of records.values()){
      const m=new T.InstancedMesh(geo,mat,parts.length);
      parts.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color);});
      m.computeBoundingSphere();m.receiveShadow=true;gp.add(m);
    }
    gp.name='Runway hardware and apron equipment';gp.visible=false;scene.add(gp);bays.push({x:(start+end)/2,gp});
  }
  return camera=>{for(const b of bays){
    const dx=b.x-camera.position.x,dy=camera.position.y,dz=Math.max(-7-camera.position.z,0,camera.position.z-25);
    b.gp.visible=dx*dx+dy*dy+dz*dz<55*55;
  }};
}
const coneGeo=new T.ConeGeometry(.5,1,12);

export function addApronBeams(scene){
  const height=5.35,width=2.8;
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 vLocal;varying vec3 vNormal;varying vec3 vView;void main(){vLocal=position;vNormal=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 vLocal;varying vec3 vNormal;varying vec3 vView;void main(){float height=clamp((vLocal.y+2.675)/5.35,0.,1.);float facing=abs(dot(normalize(vNormal),normalize(vView)));float scatter=.014*pow(height,1.18)*smoothstep(0.,.55,facing);gl_FragColor=vec4(.98,.66,.31,scatter);}`});
  const beam=new T.CylinderGeometry(.08,width,height,32,1,true);
  for(const x of [-39,-12,13,40]){
    const shaft=new T.Mesh(beam,mat);shaft.rotation.x=.33;
    shaft.position.set(x,2.95,23.3);scene.add(shaft);
  }
}
