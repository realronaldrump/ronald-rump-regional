import * as T from 'three';
import {towerWorldPoint} from './miniature-tower-frame.js';
import {Kit} from './terminal-kit.js';
import {taxiLaneZ} from './flight-plan.js';

// FAA AIM 2-1/2-3: paired amber runway guard lamps, red mandatory signs,
// green taxi centreline and green/yellow runway-exit lead-off lamps.
export function makeFieldSignals(scene,glow,parallelEnd) {
  const field=new T.Group();field.name='Airfield guidance and obstruction lighting';scene.add(field);
  const k=new Kit(field),points=[],tints=[],powers=[],white=new T.Color('#fff0d7'),amber=new T.Color('#ffb333'),red=new T.Color('#f14334'),green=new T.Color('#4dda9a');
  function light(x,y,z,c,p,mode=0){points.push(x,y,z);tints.push(c.r,c.g,c.b);powers.push(p);return {i:powers.length-1,x,y,z,mode};}
  const guards=[];
  for(const [cx,sgn] of [[67,1],[-79,-1]]) {
    const xx=cx+5*sgn;
    for(const offset of [-2.22,2.22]){
      const x=xx+offset,z=3.85;
      k.box(x,.17,z,.66,.21,.37,'#767a71');
      k.cyl(x,.37,z,.06,.31,'#bba34e');
      k.box(x,.60,z,.73,.37,.23,'#c0a147');
      for(const s of [-1,1]){
        k.box(x+s*.17,.61,z+.14,.25,.25,.09,'#252c2c');
        guards.push(light(x+s*.17,.61,z+.199,amber,.9,s<0?0:1));
      }
    }
    for(let j=0;j<=9;j++){
      const a=(sgn>0?-Math.PI/2:Math.PI/2)+j*Math.PI/9;
      light(cx+5*Math.cos(a),.101,2+5*Math.sin(a),j%2?amber:green,.43);
    }
  }
  for(let x=-74;x<parallelEnd;x+=6.1)light(x,.105,taxiLaneZ(x),green,.46);
  const papi=[];
  for(let j=0;j<4;j++){
    const x=-60.5,z=-8.05-j*.59;
    k.box(x,.15,z,.55,.18,.41,'#71766b');k.box(x,.35,z,.44,.29,.33,'#aab0a0');
    k.box(x-.22,.37,z,.055,.16,.284,'#373b39');papi.push(light(x-.254,.36,z,white,1));
  }
  const {x:bx,y:by,z:bz}=towerWorldPoint(39.55,15.45,25.43);
  k.cyl(bx,14.97,bz,.15,.59,'#65716f');k.cyl(bx,15.29,bz,.22,.13,'#9ba5a0');
  k.cyl(bx,by+.19,bz,.23,.061,'#899694');
  const rotation=new T.Group();rotation.position.set(bx,by,bz);const optic=new Kit(rotation);
  optic.cyl(0,0,0,.184,.23,'#657874');
  for(const s of [-1,1]){optic.box(0,.005,s*.18,.22,.183,.032,s>0?'#e9e6c9':'#77ba9e',optic.lit);}
  optic.draw();field.add(rotation);
  const beacon=light(bx,by,bz,white,1.35);
  k.draw();
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const colors=new T.Float32BufferAttribute(tints,3),size=new T.Float32BufferAttribute(powers,1);g.setAttribute('color',colors);g.setAttribute('strength',size);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,uniforms:{halo:{value:glow},height:{value:800}},
    vertexShader:`attribute float strength;uniform float height;varying vec3 tint;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(strength*(3.0+height/max(3.,-p.z)),1.,45.);tint=color*min(2.5,strength*1.9);}`,
    fragmentShader:`uniform sampler2D halo;varying vec3 tint;void main(){gl_FragColor=vec4(tint*2.45,texture2D(halo,gl_PointCoord).a);}`});field.add(new T.Points(g,mat));
  const mixed=new T.Color();
  return (time,camera,h)=>{
    mat.uniforms.height.value=h;
    for(const p of guards)size.setX(p.i,(time*.84+p.mode*.5)%1<.5?1.08:.22);
    const elevation=Math.atan2(camera.position.y-.36,Math.max(1,Math.hypot(camera.position.x+60.5,camera.position.z+8.5)));
    const front=T.MathUtils.clamp((-60.5-camera.position.x)/12,0,1);
    for(const [j,p] of papi.entries()){
      const fraction=T.MathUtils.smoothstep(elevation,T.MathUtils.degToRad(3.5-j*.32-.038),T.MathUtils.degToRad(3.5-j*.32+.038));
      mixed.copy(red).lerp(white,fraction);colors.setXYZ(p.i,mixed.r,mixed.g,mixed.b);
      size.setX(p.i,.35+front*1.1);
    }
    const angle=time*(Math.PI*2/4.5),observer=Math.atan2(camera.position.x-bx,camera.position.z-bz);
    rotation.rotation.y=angle;
    const proj=Math.cos(angle-observer),opticCol=proj>0?white:green;
    colors.setXYZ(beacon.i,opticCol.r,opticCol.g,opticCol.b);
    size.setX(beacon.i,.41+Math.pow(Math.abs(proj),24)*2.0);
    colors.needsUpdate=true;size.needsUpdate=true;
  };
}
