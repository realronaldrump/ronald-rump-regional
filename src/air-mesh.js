import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const matrix=new T.Matrix4(), quaternion=new T.Quaternion(), normalScale=new T.Vector3(1,1,1);
const position=new T.Vector3(), rotation=new T.Euler();
const boxUnit=new T.BoxGeometry(1,1,1);
const ballUnit=new T.SphereGeometry(1,12,8);
const wheelUnit=new T.CylinderGeometry(1,1,1,20);
const mkMat=(roughness,metalness)=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide});
export const paintMat=mkMat(.4,.36);
export const ruggedMat=mkMat(.62,.16);
export const cabinMat=mkMat(.38,.18);
export const personMat=mkMat(.84,.02);
export class Parts{
  constructor(){this.geometries=[];}
  add(geom,color,mat){
    let g=geom.index?geom.toNonIndexed():geom.clone();
    g.deleteAttribute('uv');
    g.clearGroups();
    if(mat)g.applyMatrix4(mat);
    if(!g.getAttribute('normal'))g.computeVertexNormals();
    const n=g.getAttribute('position').count;
    const rgb=new Float32Array(n*3), c=new T.Color(color);
    for(let i=0;i<n;i++)c.toArray(rgb,i*3);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    this.geometries.push(g);
    return this;
  }
  shape(geom,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    matrix.compose(position.set(x,y,z),quaternion.setFromEuler(rotation.set(rx,ry,rz)),normalScale.set(sx,sy,sz));
    return this.add(geom,color,matrix);
  }
  box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){return this.shape(boxUnit,c,x,y,z,w,h,d,rx,ry,rz);}
  ball(c,x,y,z,w,h,d){return this.shape(ballUnit,c,x,y,z,w,h,d);}
  tire(c,x,y,z,r,w){return this.shape(wheelUnit,c,x,y,z,r,w,r,Math.PI/2);}
  rod(c,a,b,r,r2=r){
    const va=new T.Vector3(...a), vb=new T.Vector3(...b);
    const d=vb.clone().sub(va),l=d.length();
    matrix.compose(va.addScaledVector(d,.5),quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),normalScale.set(1,1,1));
    return this.add(new T.CylinderGeometry(r2,r,l,8),c,matrix);
  }
  poly(c,points){
    const v=[];
    for(let i=1;i<points.length-1;i++)v.push(...points[0],...points[i],...points[i+1]);
    const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3));
    return this.add(g,c);
  }
  finish(material=paintMat){
    const mesh=new T.Mesh(mergeGeometries(this.geometries),material);
    this.geometries.forEach(g=>g.dispose());
    this.geometries=[];
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    return mesh;
  }
}
export function sheet(cvs){
  const tex=new T.CanvasTexture(cvs);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
export function radialTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.24,'rgba(255,255,255,.65)');
  grad.addColorStop(.57,'rgba(255,255,255,.18)');grad.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=grad;g.fillRect(0,0,128,128);return sheet(c);
}
const tireRubber=new T.LatheGeometry([[.02,-.50],[.68,-.5],[.83,-.48],[.945,-.39],[.986,-.28],[1,-.14],[1,.14],[.986,.28],[.945,.39],[.83,.48],[.68,.5],[.02,.5]].map(p=>new T.Vector2(...p)),40);
export function wheel(parts,x,y,z,r,w){
  parts.shape(tireRubber,'#192129',x,y,z,r,w,r,Math.PI/2);
  parts.tire('#788288',x,y,z,r*.54,w*1.08);
  parts.tire('#3b4952',x,y,z,r*.23,w*1.15);
}
