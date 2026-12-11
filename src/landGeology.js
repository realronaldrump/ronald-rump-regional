import * as T from 'three';
import {skiReserved} from './valley-routes.js';
const hiddenRock={tri(){}};
import {height,noise,randomSource,insideLand,roadZ,creekZ,creekWidth} from './landTerrain.js';

function geologyBatch(sharedSurface){
  const pos=[],colors=[],shade=new T.Color();
  function tri(a,b,c,tint,light=1){
    shade.copy(tint).multiplyScalar(light);
    pos.push(...a,...c,...b);
    for(let k=0;k<3;k++)colors.push(shade.r,shade.g,shade.b);
  }
  return {tri,finish(scene,name){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
    surface.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 outcropPos;').replace('#include <begin_vertex>','#include <begin_vertex>\noutcropPos=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 outcropPos;').replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=outcropPos;
        float fold=sin(p.x*.99+p.z*.49+sin(p.y*1.48));
        float bedding=sin((p.y+.49*p.x-.26*p.z)*15.+fold*1.8+sin(p.z*9.)*.19);
        float joint=abs(sin(p.x*4.2-p.z*.93+p.y*1.34+.46*fold));
        float grain=fract(sin(dot(floor(p*37.),vec3(32.32,11.49,71.17)))*28741.391);
        float bare=1.-smoothstep(.44,.69,diffuseColor.g);
        diffuseColor.rgb*=1.+bare*(bedding*.072+.13*(grain-.5)-.23*(1.-smoothstep(.035,.15,joint)));
      `);
    };
    const mesh=new T.Mesh(geometry,sharedSurface||surface);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  }};
}
const granite=['#a29e9c','#8e9193','#9c9996','#a3a1a1','#8a9094','#aba59f'].map(c=>new T.Color(c));
const frost=new T.Color('#dce5e9'),schist=new T.Color('#625c58');
export function alpineRock(scene,terrainSurface){
  const rand=randomSource(967341),rock=geologyBatch(terrainSurface),talus=geologyBatch();
  function tooth(batch,x,z,dx,dz,width,length,exposure,palette,snow){
    if(skiReserved(x,z))batch=hiddenRock;
    const corners=[[-.46,-.57],[-.14,-.66],[.46,-.37],[.55,.19],[.27,.53],[-.28,.51],[-.52,.17]];
    const top=[],foot=[];
    const mid=height(x,z);
    for(const [u,v] of corners){
      const a=u*width*(.83+.26*rand()),b=v*length*(.86+.27*rand());
      const px=x+a*dz+b*dx,pz=z-a*dx+b*dz;
      const terrain=height(px,pz);
      const crown=.86*terrain+.14*mid+exposure*(.14+.53*rand())-.11*a;

      top.push([px,crown,pz]);foot.push([x+(px-x)*1.21+dx*exposure*.22,Math.min(terrain,crown)-exposure*.39-.25,z+(pz-z)*1.21+dz*exposure*.22]);
    }
    const crest=[x-dx*.06*length,mid+exposure*.87,z-dz*.06*length];
    for(let i=0;i<7;i++){
      const j=(i+1)%7,c=palette[i%palette.length],soil=.77+.23*rand();
      batch.tri(top[j],top[i],foot[i],c,.85+.13*rand());batch.tri(foot[i],foot[j],top[j],c,soil);
      const cap=snow&&i!==6?frost:c;
      batch.tri(top[i],top[j],crest,cap,.89+.10*rand());
    }
  }
  // Closely packed blades rise along rock ribs. Gaps between adjacent faces hold snow.
  for(let i=0;i<370;i++){
    const x=-101+rand()*202,z=-60+rand()*32,y=height(x,z);
    if(y<9||!insideLand(x,z,2.1)||Math.abs(z-roadZ(x))<4)continue;
    const sx=(height(x+.5,z)-height(x-.5,z)),sz=(height(x,z+.5)-height(x,z-.5)),slope=Math.hypot(sx,sz);
    if(slope<.67||slope>1.60||noise(x*.058,z*.065)<.34)continue;
    const dx=-sx/slope,dz=-sz/slope;
    const n=3+Math.floor(rand()*5),scale=.34+rand()*.63;
    for(let j=0;j<n;j++){
      const drift=(rand()-.5)*.95,px=x+dx*j*.78+dz*drift,pz=z+dz*j*.78-dx*drift;
      if(!insideLand(px,pz,2.3))continue;
      tooth(rock,px,pz,dx,dz,scale*(.67+rand()*1.12),scale*(1.15+rand()*1.43),scale*(.32+rand()*.47),granite,rand()>.24);
    }
  }
  // Alluvial debris accumulates in cones at the foot of the ridge. Individual
  // clasts get smaller and rounder downstream and stay out of the highway.
  for(let fan=0;fan<32;fan++){
    const x=-95+fan*6.0+(rand()-.5)*2,z=roadZ(x)-5.9-rand()*4.3;
    for(let i=0;i<27;i++){
      const a=rand()*2*Math.PI,r=Math.sqrt(rand()),px=x+Math.cos(a)*r*3.2,pz=z+Math.sin(a)*r*2.1;
      const clearance=Math.abs(pz-roadZ(px));
      if(clearance<2.2||Math.abs(pz-creekZ(px))<creekWidth(px)*.57||!insideLand(px,pz,1))continue;
      const k=.17+.56*(1-r)*rand();tooth(talus,px,pz,.8,.6,k,k*(1.14+.6*rand()),k*.40,[schist,granite[1]],rand()>.45);
    }
  }
  rock.finish(scene,'Jointed gneiss ribs and drift-filled rock ledges');
  talus.finish(scene,'Angular talus fans and outwash gravel');
}
