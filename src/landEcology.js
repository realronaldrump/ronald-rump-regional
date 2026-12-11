import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {height,noise,roadZ,creekZ,creekWidth,insideLand,randomSource} from './landTerrain.js';
const V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0);
function aspenModel(rand,dead,near=true){
  const pieces=[];
  function branch(a,b,r0,r1,color){
    const delta=b.clone().sub(a),geo=new T.CylinderGeometry(r1,r0,delta.length(),near?5:3,1,true);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()));const m=a.clone().lerp(b,.5);geo.translate(m.x,m.y,m.z);
    const cc=new T.Color(color),c=[];
    for(let i=0;i<geo.attributes.position.count;i++){
      const shade=.86+rand()*.23;c.push(cc.r*shade,cc.g*shade,cc.b*shade);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));pieces.push(geo);
  }
  const lean=rand()*.17-.09,mid=V(lean,.52,0),top=V(lean+rand()*.14-.07,1,rand()*.08-.04);
  branch(V(0,0,0),mid,.025,.018,dead?'#786c58':'#d1cfc1');
  branch(mid,top,.018,.005,dead?'#83785f':'#bfc2b9');
  for(let j=0;j<13;j+=near?1:2){
    const h=.23+j*.054+rand()*.04;
    if(dead&&rand()<.52)continue;
    const a=V(lean*Math.min(1,h/.52),h,0),dir=rand()*6.28,len=.17+.11*rand()-.07*h;
    const b=V(a.x+Math.cos(dir)*len*.76,a.y+len*.57,a.z+Math.sin(dir)*len*.76);
    const c=V(b.x+Math.cos(dir-.29)*len*.53,b.y+len*(dead?.31:.79),b.z+Math.sin(dir-.29)*len*.53);
    branch(a,b,.011,.006,dead?'#76705e':'#969990');branch(b,c,.006,.0018,'#8b877b');
    if(near&&!dead)for(let g=0;g<2;g++){
      const d=dir+(g-.5)*1.4,tip=V(b.x+Math.cos(d)*len*.59,b.y+len*(.45+.21*rand()),b.z+Math.sin(d)*len*.59);
      branch(b,tip,.0046,.0014,'#a2a69c');
    }
  }
  for(let k=0;near&&!dead&&k<7;k++){
    const h=.10+k*.063+rand()*.024;
    branch(V(lean*Math.min(1,h/.52)-.016,h,.019),V(lean*Math.min(1,h/.52)+.012,h+.003,.019),.003,.0014,'#545d56');
  }
  const common=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());return common;
}
function grove(scene,occupied){
  const rand=randomSource(817165),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.93}),dummy=new T.Object3D(),trees=[[],[],[]];
  // Root suckers place small families of aspen along the moisture boundary.
  for(let k=0;k<52;k++){
    const x=-92+184*rand(),z=roadZ(x)-3.6-rand()*7.8;
    for(let i=0;i<4+rand()*7;i++){
      const xx=x+(rand()-.5)*4,zz=z+(rand()-.5)*3.7,y=height(xx,zz);
      if(occupied(xx,zz)||Math.abs(zz-creekZ(xx))<creekWidth(xx)+.60||Math.abs(zz-roadZ(xx))<1.96||!insideLand(xx,zz,.85))continue;
      const h=(1.3+2.4*rand())*(.85+.23*noise(xx*.18,zz*.14));
      trees[k%11===0?2:k%2].push([xx,y-.10,zz,h,rand()*6.28]);
    }
  }
  // Distinct clonal stands on the eastern terrace and beside the ski trails.
  // Generations of suckers share the same white-barked parent, but vary in height.
  for(const [cx,cz] of [[-86,38],[-76,32],[-53,42],[-57,49.5],[64,35],[80,42],[88,49],[47,-33],[59,-36],[85,-32]]){
    for(let i=0;i<10;i++){
      const a=rand()*Math.PI*2,r=Math.sqrt(rand())*2.6,x=cx+r*Math.cos(a),z=cz+r*Math.sin(a)*.74;
      if(occupied(x,z)||!insideLand(x,z,1.1))continue;
      const scale=(3.1+.95*rand())*(.77+.23*(1-r/3));
      trees[i%2].push([x,height(x,z)-.10,z,scale,rand()*6.28]);
    }
  }
  const tiles=[];
  trees.forEach((records,k)=>{
    const high=aspenModel(randomSource(322110+k),k===2,true),low=aspenModel(randomSource(322110+k),k===2,false);
    for(let t=0;t<4;t++){
      const plants=records.filter(([x])=>Math.min(3,Math.floor((x+111)/55.5))===t);
      if(!plants.length)continue;
      const mesh=new T.InstancedMesh(low,mat,plants.length);
      plants.forEach(([x,y,z,h,az],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,az,(rand()-.5)*.13);dummy.scale.set(h,h,h);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
      mesh.name=k===2?'Standing snags at the creek bend':'Winter aspen coppice';mesh.receiveShadow=true;scene.add(mesh);
      tiles.push({mesh,high,low,x:(t+.5)*55.5-111});
    }
  });
  return camera=>{if(!camera)return;
    for(const t of tiles){const dx=t.x-camera.position.x,dz=camera.position.z+24;
      t.mesh.geometry=dx*dx+dz*dz+camera.position.y**2<53**2?t.high:t.low;
    }
  };
}
function windsweptPeaks(scene){
  const rand=randomSource(43308),points=[],seed=[];
  // Dry grains blow off exposed cornices and disappear as they mix into the lee.
  for(const [cx,cz] of [[-79,-58],[-51,-55],[-28,-57],[8,-54],[25,-49],[65,-56]]){
    for(let k=0;k<27;k++){
      const x=cx+(rand()-.5)*3.5,z=cz+(rand()-.5)*2.6;
      points.push(x,height(x,z)+.10,z);seed.push(rand(),rand(),rand());
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('seed',new T.Float32BufferAttribute(seed,3));
  const mat=new T.ShaderMaterial({depthWrite:false,transparent:true,uniforms:{clock:{value:0},pixels:{value:800}},
    vertexShader:`attribute vec3 seed;uniform float clock,pixels;varying float opacity;varying float twist;void main(){
      float u=fract(clock*(.085+.045*seed.x)+seed.y),gust=.65+.24*sin(clock*.27+position.x*.08)+.11*sin(clock*.76);
      vec3 p=position+vec3(gust*u*(4.+3.*seed.z),u*.68+sin(3.14159*u)*(.69+seed.x),u*(.80+seed.z));
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(pixels*projectionMatrix[1][1]*(.24+1.30*u)/max(1.,-mv.z),1.,110.);
      opacity=sin(3.14159*u)*(.09+.047*seed.y)*gust;twist=seed.z*9.+u*.8;
    }`,fragmentShader:`varying float opacity;varying float twist;void main(){vec2 p=(gl_PointCoord-.5)*2.;float r=dot(p,p);
      float grain=.66+.23*sin(p.x*5.7+twist)*cos(p.y*6.-twist)+.11*cos(p.x*15.-p.y*7.+twist);
      gl_FragColor=vec4(.77,.85,.92,pow(max(0.,1.-r),2.)*grain*opacity);
      #include <colorspace_fragment>
    }`});
  const dust=new T.Points(g,mat);dust.name='Spindrift lifting off the high ridge';scene.add(dust);
  return t=>{mat.uniforms.clock.value=t;mat.uniforms.pixels.value=window.innerHeight;};
}
function ravens(scene){
  const flock=[],bodyMat=new T.MeshStandardMaterial({color:'#333b42',roughness:.83,side:T.DoubleSide});
  for(let i=0;i<3;i++){
    const root=new T.Group(),body=new T.Mesh(new T.SphereGeometry(1,7,5),bodyMat);body.scale.set(.058,.062,.171);root.add(body);
    const wings=[];
    for(const side of [-1,1]){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,.05,side*.20,.044,.064,side*.49,.050,-.052,side*.41,.041,-.113,side*.27,.026,-.14,side*.12,.010,-.115,0,0,-.09],3));g.setIndex([0,1,5,1,2,3,1,3,4,1,4,5,0,5,6]);g.computeVertexNormals();const wing=new T.Mesh(g,bodyMat);root.add(wing);wings.push(wing);
    }
    root.name='Raven riding a thermal over the forest';scene.add(root);flock.push({root,wings});
  }
  return t=>flock.forEach(({root,wings},i)=>{
    const a=t*.072+i*.83,r=4.9+i*1.25,x=-42+r*Math.cos(a),z=-37+3.6*Math.sin(a+i*.14),y=26.5+i*.62+.72*Math.sin(a*2+i);
    root.position.set(x,y,z);root.rotation.set(.03*Math.cos(a),Math.atan2(-r*Math.sin(a),3.6*Math.cos(a+i*.14)),-.20+.09*Math.sin(a*2),'YXZ');
    const burst=Math.max(0,Math.sin(a*1.7+i)-.55)*2.22;
    wings.forEach((w,k)=>w.rotation.z=(k?1:-1)*(.035+burst*.58*Math.sin(t*10.3+i)));
  });
}
export function ecology(scene,occupied){
  const leaves=grove(scene,occupied);const wind=windsweptPeaks(scene),birds=ravens(scene);
  return (t,camera)=>{leaves(camera);wind(t);birds(t);};
}
