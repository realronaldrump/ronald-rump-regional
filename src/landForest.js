import * as THREE from 'three';
import {clamp,mix,randomSource,noise,height,insideLand,roadZ,smooth,creekZ,creekWidth} from './landTerrain.js';

function firTexture(seed,winter,species) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d'),rand=randomSource(seed);
  ctx.lineCap='round';
  function stroke(x,y,u,v,col,w){
    ctx.lineWidth=w; ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  const greens=['#314840','#344f48','#36554f','#415c51','#476052','#526b62'];
  stroke(128,249,129,8,'#62594a',4);
  for(let j=0;j<28;j++){
    const t=j/28, baseY=244-221*t;
    for(const dir of [-1,1]){
      const arm=(1-t*.68)*Math.pow(Math.sin(Math.PI*(t*.74+.115)),.66)*(80+42*rand());
      const rise=24+(1-t)*40+rand()*13;
      const endX=128+dir*arm,endY=baseY-rise;
      stroke(128,baseY,endX,endY,greens[Math.floor(rand()*6)],5-t*2);
      for(let k=0;k<16;k++){
        const s=k/16;
        const px=mix(128,endX,s),py=mix(baseY,endY,s);
        const length=(.62+.44*rand())*(21-10*s)*(1-t*.4);
        for(const branch of [-1,1]){
          const dx=dir*(length*(branch<0?.36:1.0)),dy=-length*(branch<0?1.05:.19);
          const snow=rand()<winter*(.76+.15*Math.sin(j*.63)+.12*branch);
          const col=snow?['#bbc9c9','#e0e5e0','#92a8aa','#a9bbb8'][Math.floor(rand()*4)]:greens[Math.floor(rand()*6)];
          stroke(px,py,px+dx,py+dy,col,2.2+rand()*2.2);
          stroke(px+dx*.54,py+dy*.54,px+dx*.54+dir*length*.41,py+dy*.54-length*.52,col,1.45);
        }
      }
    }
  }
  ctx.fillStyle='white';ctx.fillRect(0,248,8,8);
  // Side-facing sprays fill in the shaded skirt between the more horizontal boughs.
  stroke(384,491,383,12,'#635e4f',5);
  for(let tier=0;tier<28;tier++){
    const t=(tier+.5)/28;
    const bare=species===1?.21:species===2?.065:.018;
    const y=451-t*435;
    if(t<bare)continue;
    const crown=(t-bare)/(1-bare),taper=species===1?.52:species===2?.95:.73;
    const span=112*Math.pow(1-crown,taper)*(.72+.38*rand())*(species===1?.74:1);
    const broken=species===1&&tier%7===1;
    if(broken)continue;
    for(const s of [-1,1]){
      const reach=span*(.76+.22*rand()),sag=17+reach*.19,tipY=y+sag;
      stroke(384,y,384+s*reach,tipY,greens[tier%6],3);
      for(let j=0;j<28;j++){
        const q=j/28,xx=384+s*q*reach,yy=y+sag*Math.sin(q*1.48);
        const scale=(.74+.42*rand())*(1-.43*q)*(.75+.25*(1-t));
        const sideDir=(j%5===0?-1:1)*s;
        const len=(17+13*rand())*scale;
        stroke(xx,yy,xx+sideDir*len*.48,yy+len,greens[Math.floor(6*rand())],4.2*scale);
        for(let k=0;k<6;k++){
          const x2=xx+sideDir*k*len*.069,y2=yy+k*len*.144;
          const col=rand()<winter*.69?['#b8c8c7','#a4b7b7','#d0d9d6'][Math.floor(rand()*3)]:greens[Math.floor(6*rand())];
          stroke(x2,y2,x2+sideDir*(3+rand()*5)*scale,y2+(4+rand()*5)*scale,col,2.3);
        }
      }
    }
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}
function firGeometry(seed,detail) {
  const rand=randomSource(seed),pos=[],uv=[],color=[],index=[];
  function point(x,y,z,u,v,c){
    pos.push(x,y,z);uv.push(u,v);color.push(c.r,c.g,c.b);
  }
  const trunk=new THREE.Color('#79796e');
  for(let i=0;i<=6;i++){
    const a=i/6*Math.PI*2;
    point(.019*Math.sin(a),0,.019*Math.cos(a),.007,.507,trunk);
    point(.004*Math.sin(a),.94,.004*Math.cos(a),.007,.507,trunk);
    if(i<6){const k=i*2;index.push(k,k+2,k+1,k+1,k+2,k+3);}
  }
  const lean=(rand()-.5)*.038;
  for(let tier=0;detail&&tier<8;tier++){
    const h=.14+tier*.106, count=7-Math.floor(tier*.32),phase=rand()*6.28;
    for(let i=0;i<count;i++){
      const a=phase+(i+rand()*.35)*Math.PI*2/count;
      const D=new THREE.Vector2(Math.cos(a),Math.sin(a)),N=new THREE.Vector2(-D.y,D.x);
      const length=(1-h*.92)*(.24+.055*rand())*(tier===0?.75:1);
      const radius=(.32+.11*rand())*length;
      const rise=length*(.53+.23*rand()), mixed=new THREE.Color().setRGB(.73+rand()*.26,.78+rand()*.22,.77+rand()*.22);
      const start=pos.length/3;
      for(const [k,width,drop] of [[0,.17,0],[.46,1,.62],[1,.47,1]]){
        for(const side of [-1,1]){
          const along=k*length, off=side*width*radius;
          point(D.x*along+N.x*off+h*lean,h-rise*drop+Math.abs(side)*(-.03*length)+k*k*length*.16,D.y*along+N.y*off,(side+1)/4,.5+k*.5,mixed);
        }
      }
      for(let j=0;j<2;j++){
        const off=start+j*2;index.push(off,off+2,off+1,off+1,off+2,off+3);
      }
    }
  }
  for(let k=0;!detail&&k<3;k++){
    const a=k*Math.PI/3+.21,dx=.232*Math.cos(a),dz=.232*Math.sin(a),off=pos.length/3;
    const tint=new THREE.Color().setRGB(.90,.93,.94);
    point(-dx,0,-dz,.5001,0,tint);point(dx,0,dz,1,0,tint);
    point(dx+lean,1,dz,1,1,tint);point(-dx+lean,1,-dz,.5001,1,tint);
    index.push(off,off+1,off+2,off,off+2,off+3);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geom.setIndex(index);geom.computeVertexNormals();return geom;
}
function instances(scene,geo,mat,items,name,shadows=true) {
  if(!items.length)return;
  const mesh=new THREE.InstancedMesh(geo,mat,items.length);
  const d=new THREE.Object3D();
  items.forEach((item,i)=>{
    d.position.set(item.x,item.y,item.z);d.rotation.set(item.rx||0,item.rot||0,item.rz||0);
    d.scale.set(item.w,item.h,item.d??item.w);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);
    if(item.color)mesh.setColorAt(i,item.color);
  });
  mesh.name=name;mesh.receiveShadow=shadows;mesh.castShadow=shadows;mesh.computeBoundingSphere();scene.add(mesh);return mesh;
}
export function createForest(scene,occupied) {
  const rand=randomSource(30957),trees=[[],[],[]],rocks=[[],[]];
  // The planted strip beside the Departures glazing has a mature evergreen
  // and low river rock. Leave the curb ramp and the paired doors clear.
  for(const [x,z,h,w,rot] of [[-34.37,34.8,4.35,5.15,.72],[-34.04,36.95,1.85,2.58,2.4]]){
    trees[0].push({x,z,y:height(x,z)-.08,h,w,rot,
      color:new THREE.Color().setRGB(.80,.91,.86)});
  }
  const bedRandom=randomSource(4045);
  for(let i=0;i<74;i++){
    const angle=bedRandom()*Math.PI*2,r=Math.sqrt(bedRandom());
    const x=-34.19+Math.cos(angle)*r*.92,z=35.49+Math.sin(angle)*r*2.76;
    const size=i<5?.23+bedRandom()*.14:.048+bedRandom()*.095;
    rocks[i%2].push({x,z,y:height(x,z)+size*.09,w:size,d:size*(.73+.67*bedRandom()),
      h:size*(.63+.37*bedRandom()),rot:bedRandom()*Math.PI*2});
  }
  for(let i=0;i<8200;i++){
    const x=rand()*218-109,z=i<6700?rand()*123-62:roadZ(x)-2.7-rand()*14,y=height(x,z);
    if(!insideLand(x,z,1)||occupied(x,z)||Math.abs(z-creekZ(x))<creekWidth(x)+.71||z>=-9&&z<=8.5||z>=8.5&&x>-45&&x<48||Math.abs(z-roadZ(x))<2.45)continue;
    const threshold=21+8*noise(x*.06,z*.06);
    const slope=Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5));
    if(slope>1.45)continue;
    const boreal=.36+.89*noise(x*.07+11,z*.069)-.37*noise(x*.027,z*.048);
    const probability=boreal*(1-smooth(threshold-5,threshold+4,y))*(1-.72*smooth(.65,1.6,slope));
    if(rand()>probability)continue;
    // Whorls vary by stand, with shorter wind-shaped trees at timberline.
    const h=(1.1+3.9*Math.pow(rand(),1.24))*(1-.52*smooth(threshold-9,threshold+3,y));
    if(z>8&&z<18&&Math.abs(x)<99&&h>2.7)continue;
    const kind=Math.floor(rand()*3);
    trees[kind].push({x,y:y-.12,z,h,w:h*(.89+rand()*.62),rot:rand()*6.28,
      color:new THREE.Color().setRGB(.71+rand()*.29,.79+rand()*.20,.81+rand()*.18)});
  }
  const closeBatches=[];
  trees.forEach((items,i)=>{
    const mat=new THREE.MeshStandardMaterial({map:firTexture(5419+i*209,.27+i*.17,i),roughness:.94,
      side:THREE.DoubleSide,alphaTest:.25,alphaToCoverage:true,vertexColors:true});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        if(uv.x>.5) objectNormal=normalize(vec3(position.x*.95,.52+.41*position.y,position.z*.95));`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        if(vMapUv.x>.5 && !gl_FrontFacing)normal=-normal;`);
    };
    // Bough normals indicate the upper needle surface even when viewed from beneath it.
    instances(scene,firGeometry(7149+i*139,false),mat,items,'Subalpine fir stands');
    const close=instances(scene,firGeometry(7149+i*139,true),mat,items,'Snow-laden individual boughs',false);
    const original=close.instanceMatrix.array.slice();
    close.instanceMatrix.setUsage(THREE.DynamicDrawUsage);close.count=0;close.frustumCulled=false;
    closeBatches.push({mesh:close,original,items,distance:58});

  });
  for(let i=0;i<2200;i++){
    const x=rand()*220-110,z=rand()*125-63,y=height(x,z);
    if(!insideLand(x,z,1.1)||occupied(x,z)||Math.abs(z-roadZ(x))<2.45)continue;
    if(z>-10&&z<12||z>=12&&x>-46&&x<48)continue;
    const s=height(x+.35,z)-height(x-.35,z),q=height(x,z+.35)-height(x,z-.35);
    if(Math.hypot(s,q)>.93||noise(x*.10,z*.11)<.44)continue;
    const size=(.11+rand()**2*.56)*(y>13?1.35:1);
    rocks[i%2].push({x,y:y-size*.52-.045,z,w:size,h:size*(.43+.8*rand()),d:size*(.55+.7*rand()),rot:rand()*6.28,rz:rand()*.19,rx:rand()*.12});
  }
  for(let i=0;i<2;i++){
    const geom=new THREE.IcosahedronGeometry(1,1), p=geom.attributes.position,colors=[];
    for(let j=0;j<p.count;j++){
      const a=p.getX(j),b=p.getY(j),c=p.getZ(j),w=.65+.35*noise(a*4+i,b*2+c*3);
      p.setXYZ(j,a*w,b*w,c*w);
      const snow=smooth(.19,.42,b+(noise(a*4,b+c)-.5)*.38);
      const tint=new THREE.Color('#676864').lerp(new THREE.Color('#e1e7e8'),snow).multiplyScalar(.92+noise(a*18,c*19)*.15);
      colors.push(tint.r,tint.g,tint.b);
    }
    geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geom.computeVertexNormals();
    instances(scene,geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98}),rocks[i],'Glacial erratics',false);
  }
  const twigGeometry=new THREE.BufferGeometry(),twigPos=[],twigColors=[];
  const stems=new THREE.Color('#83765e'),tips=new THREE.Color('#b5a88a');
  for(let stem=0;stem<11;stem++){
    const angle=rand()*Math.PI*2, radius=.22*rand(),xx=Math.cos(angle)*radius,zz=Math.sin(angle)*radius;
    const h=.19+rand()*.38,sway=.11+.23*rand(),dx=Math.cos(angle)*sway,dz=Math.sin(angle)*sway,width=.009+.013*rand();
    const a=[xx-width,0,zz],b=[xx+width,0,zz],c=[xx+dx*.39-width*.5,h*.6,zz+dz*.4],d=[xx+dx*.39+width*.5,h*.6,zz+dz*.4],end=[xx+dx,h,zz+dz];
    twigPos.push(...a,...c,...d,...a,...d,...b,...c,...end,...d);
    for(let j=0;j<9;j++){const c0=j<6?stems:tips;twigColors.push(c0.r,c0.g,c0.b);}
  }
  twigGeometry.setAttribute('position',new THREE.Float32BufferAttribute(twigPos,3));twigGeometry.setAttribute('color',new THREE.Float32BufferAttribute(twigColors,3));
  twigGeometry.computeVertexNormals();
  const stemsList=[];
  for(let k=0;k<570;k++){
    const x=rand()*214-107,z=rand()*119-58;
    if(!insideLand(x,z,1)||occupied(x,z)||Math.abs(z-roadZ(x))<2.3||z>-10&&z<14||z>0&&Math.abs(x)<48)continue;
    const y=height(x,z);if(y>15||noise(x*.10,z*.11)<.46)continue;
    const h=.7+rand()*.8;
    stemsList.push({x,y:y-.04,z,w:h,h,rot:rand()*6.28});
  }
  const tufts=instances(scene,twigGeometry,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}),stemsList,'Emergent winter sedges',false);
  const original=tufts.instanceMatrix.array.slice();tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);tufts.count=0;tufts.frustumCulled=false;
  closeBatches.push({mesh:tufts,original,items:stemsList,distance:35});
  const previous=new THREE.Vector3(Infinity,Infinity,Infinity);
  return camera=>{
    if(!camera||previous.distanceToSquared(camera.position)<1.5)return;
    previous.copy(camera.position);
    for(const group of closeBatches){
      const {mesh,original,items,distance}=group;
      let keep=0;
      for(let i=0;i<items.length;i++){
        const item=items[i],dx=item.x-previous.x,dy=item.y-previous.y,dz=item.z-previous.z;
        if(dx*dx+dy*dy+dz*dz>distance*distance)continue;
        mesh.instanceMatrix.array.set(original.subarray(i*16,i*16+16),keep*16);
        keep++;
      }
      mesh.count=keep;
      if(keep){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,keep*16);mesh.instanceMatrix.needsUpdate=true;}
    }
  };

}
