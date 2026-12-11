import * as T from 'three';
import {creekWidth,creekZ,waterLevel,randomSource,noise} from './landTerrain.js';

function makeSheet(scene,name,positions,colors,uv,indices,material){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  if(uv.length)geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(colors.length)geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.setIndex(indices);geom.computeVertexNormals();
  const mesh=new T.Mesh(geom,material);mesh.name=name;mesh.receiveShadow=true;scene.add(mesh);
  return mesh;
}
function widthAt(x,side){
  return creekWidth(x)*(.975+.08*Math.sin(x*.57+side)+.065*(noise(x*.45,side*22)-.5));
}
export function watershed(scene){
  const rand=randomSource(91726),water=[],uv=[],idx=[],ice=[],tints=[],indices=[];
  const steps=650,flow={value:0};
  let forward=0,previous=null;
  for(let i=0;i<=steps;i++){
    const x=-93.8+i*(202.25/steps),z=creekZ(x),level=waterLevel(x)+.017;
    if(previous)forward+=Math.hypot(x-previous.x,z-previous.z);
    previous={x,z};
    for(let row=0;row<=4;row++){
      const side=row/2-1;
      water.push(x,level,z+side*widthAt(x,side));uv.push(forward/2.1,side);
      if(i&&row){
        const a=i*5+row;idx.push(a-6,a-5,a,a-6,a,a-1);
      }
    }
    // Anchored edge ice follows slack water. The current holds open a darker lead.
    for(let j=0;j<2;j++){
      const side=j*2-1,width=widthAt(x,side);
      const tongue=.12+.47*noise(x*.16,10+j*20)+.43*Math.max(0,Math.sin(x*.117+j*3.1));
      const a=side*width*(1-Math.min(.83,tongue));
      for(let k=0;k<3;k++){
        const d=T.MathUtils.lerp(a,side*width*1.23,k/2),y=level+.017+.035*k+.027*noise(x*.8,d*2);
        ice.push(x,y,z+d);
        const c=new T.Color(k===0?'#859ea5':k===1?'#c6d1d0':'#dce3e1').multiplyScalar(.88+.14*noise(x*1.5,d*.9));
        tints.push(c.r,c.g,c.b);
        if(i&&k){const n=i*6+j*3+k;indices.push(n-7,n-6,n,n-7,n,n-1);}
      }
    }
  }
  const riverMat=new T.MeshStandardMaterial({color:'#31505a',roughness:.24,metalness:.34,side:T.DoubleSide});
  riverMat.onBeforeCompile=s=>{
    s.uniforms.creekTime=flow;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 riverUV;').replace('#include <begin_vertex>','#include <begin_vertex>\nriverUV=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float creekTime; varying vec2 riverUV;').replace('#include <color_fragment>',`#include <color_fragment>
      vec2 c=riverUV;
      float broad=sin(c.x*2.6+c.y*3.-creekTime*1.7);
      float ripple=sin(c.x*15.4-4.3*creekTime+c.y*8.+1.4*broad);
      float silt=sin(c.x*28.+c.y*21.+4.*broad);
      float shoal=smoothstep(.46,1.0,abs(c.y));
      diffuseColor.rgb=mix(vec3(.045,.097,.115),vec3(.093,.142,.146),shoal+.11*broad);
      diffuseColor.rgb+=vec3(.028,.036,.039)*pow(max(0.,ripple),8.)*(.60+.40*silt);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(normal+vec3(dFdx(broad*.027+ripple*.009),dFdy(broad*.027+ripple*.009),0.));
    `);
  };
  makeSheet(scene,'Open current of the mountain creek',water,[],uv,idx,riverMat);
  makeSheet(scene,'Fractured border ice and snow shelves',ice,tints,[],indices,new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.085,side:T.DoubleSide}));
  // Under-ice cracks, lodged cobbles and tiny areas of foam around their noses.
  const rockGeo=new T.DodecahedronGeometry(1,0),stone=new T.MeshStandardMaterial({color:'#727a77',roughness:.82});
  const cobbles=new T.InstancedMesh(rockGeo,stone,270),o=new T.Object3D(),col=new T.Color(),wrinkles=[],c=[];
  for(let i=0;i<270;i++){
    const x=-91+rand()*195,z=creekZ(x)+(rand()-.5)*creekWidth(x)*1.65;
    const sz=.035+.29*rand()**2;
    o.position.set(x,waterLevel(x)+.012,z);o.rotation.set(.3*rand(),6.28*rand(),.28*rand());o.scale.set(sz*1.5,sz*.66,sz);o.updateMatrix();
    cobbles.setMatrixAt(i,o.matrix);cobbles.setColorAt(i,col.setScalar(.66+rand()*.32));
    if(i%2===0)for(let j=0;j<3;j++){
      const t=j*.38,xx=x+sz*.42+t*.47,zz=z+sz*.84*(1+t);
      wrinkles.push(xx,waterLevel(xx)+.039,zz,xx+.16,waterLevel(xx+.16)+.039,zz+.041);
      c.push(.19,.26,.27,.13,.20,.21);
    }
    if(i<140){
      const s=rand()>.5?1:-1,w=widthAt(x,s),a=creekZ(x)+w*s*.82;
      wrinkles.push(x,waterLevel(x)+.12,a,x+.13,waterLevel(x)+.12,a-s*.11,x+.13,waterLevel(x)+.12,a-s*.11,x+.22,waterLevel(x)+.12,a-s*.15);
      for(let k=0;k<4;k++)c.push(.29,.36,.36);
    }
  }
  cobbles.name='Streambed cobbles';scene.add(cobbles);
  const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(wrinkles,3));lines.setAttribute('color',new T.Float32BufferAttribute(c,3));
  const frostLines=new T.LineSegments(lines,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.45}));frostLines.name='Ice fissures and small standing waves';scene.add(frostLines);
  return t=>{flow.value=t;};
}
