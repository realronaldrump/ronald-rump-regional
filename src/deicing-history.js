import * as T from 'three';
import {weatherAt} from './weather-model.js';
import {flightTimeAt} from './winter-schedule.js';
import {phaseOffset,period} from './flight-plan.js';
const clamp=T.MathUtils.clamp;

// The same clock drives the wing treatment, the nozzle and the tank level.
// Trucks top up at their service point every fourth rotation.
export function tankReading(time,gate){
  const absolute=flightTimeAt(time,gate)+phaseOffset+144*gate,rotation=Math.floor(absolute/period);
  const phase=T.MathUtils.euclideanModulo(absolute,period);
  const count=T.MathUtils.euclideanModulo(rotation+gate,4),dose=153+gate*13;
  const sprayed=clamp((phase-217.5)/7.5,0,1)*dose;
  const fill=count===0?T.MathUtils.smoothstep(phase,48,85):0;
  return {gallons:Math.round(1140-(count===0?4*(1-fill):count)*dose-sprayed),
    filling:count===0&&phase>48&&phase<85,capacity:1200};
}

export function installTankGauge(truck){
  const groups=[],rim=new T.MeshStandardMaterial({color:0x263337,metalness:.46,roughness:.4}),amber=new T.MeshBasicMaterial({color:0xeea64f});
  for(const side of [-1,1]){
    const mount=new T.Group();mount.position.set(-.60,.73,.497*side);if(side<0)mount.rotation.y=Math.PI;truck.add(mount);
    const gauge=new T.Mesh(new T.BoxGeometry(.64,.51,.036),rim);mount.add(gauge);
    const glass=new T.Mesh(new T.BoxGeometry(.085,.36,.021),new T.MeshStandardMaterial({color:0x768686,metalness:.18,roughness:.2}));
    glass.position.set(-.226,0,.027);mount.add(glass);
    const liquid=new T.Mesh(new T.BoxGeometry(.065,.344,.015),amber);liquid.position.set(-.226,0,.046);mount.add(liquid);
    const c=document.createElement('canvas');c.width=256;c.height=160;const ctx=c.getContext('2d');
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(.435,.33),new T.MeshBasicMaterial({map}));face.position.set(.061,0,.036);mount.add(face);
    groups.push({liquid,ctx,map});
  }
  let prior=-1;
  return value=>{
    if(value===prior)return;prior=value;
    for(const {liquid,ctx,map} of groups){
      liquid.scale.y=value/1200;liquid.position.y=-.172+.172*liquid.scale.y;
      ctx.fillStyle='#212e30';ctx.fillRect(0,0,256,160);ctx.fillStyle='#d6cca1';ctx.font='bold 27px Arial';ctx.fillText('DEICE FLUID',8,35);
      ctx.font='bold 56px monospace';ctx.fillStyle='#d8d59b';ctx.fillText(String(value),8,101);ctx.font='23px Arial';ctx.fillText('US GAL',11,139);
      map.needsUpdate=true;
    }
  };
}

export function wingPowder(hull,skin,side){
  const positions=[],uv=[],index=[];
  const spans=[.51,.95,1.29,1.75,2.28,2.82,3.35,3.95,4.70,5.25,5.78],chords=[.12,.22,.32,.42,.52,.62,.71];
  for(let j=0;j<spans.length;j++)for(let i=0;i<chords.length;i++){
    const z=spans[j],q=chords[i];positions.push(...skin(z,q,side,1,.022));uv.push((z-.51)/5.27,(q-.12)/.59);
    if(i+1<chords.length&&j+1<spans.length){const a=j*chords.length+i;index.push(a,a+1,a+chords.length,a+1,a+chords.length+1,a+chords.length);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);geo.computeVertexNormals();
  const cover={value:0},clear={value:0};const mat=new T.MeshStandardMaterial({color:0xe0e9ed,roughness:.95,side:T.DoubleSide,transparent:true,depthWrite:false});
  mat.onBeforeCompile=s=>{
    s.uniforms.wingDeposit=cover;s.uniforms.sprayPass=clear;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 wingUv;').replace('#include <begin_vertex>','#include <begin_vertex>\nwingUv=uv;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 wingUv;uniform float wingDeposit,sprayPass;
      float wh(vec2 p){return fract(sin(dot(p,vec2(41.17,75.31)))*43758.5453);}
      float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+1.),f.x),f.y);}
    `).replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
      float crystal=wn(wingUv*vec2(10.,3.))*.46+wn(wingUv*vec2(28.,9.))*.28+wn(wingUv*58.)*.14+wn(wingUv*140.)*.12;
      float feather=smoothstep(0.,.07,wingUv.y)*smoothstep(0.,.09,1.-wingUv.x);
      float coverage=smoothstep(.75-wingDeposit*.60,.90-wingDeposit*.60,crystal+.13*feather);
      float treated=smoothstep(sprayPass*1.16-.15,sprayPass*1.16-.025,1.-wingUv.x+.07*(crystal-.5));
      diffuseColor.a*=wingDeposit*coverage*treated*feather; if(diffuseColor.a<.018)discard;
    `);
  };
  const mesh=new T.Mesh(geo,mat);mesh.name='Wind-deposited snow on wing';mesh.receiveShadow=true;mesh.visible=false;hull.add(mesh);
  let last=-1000,amount=0;
  return (f,time)=>{
    if(f.t<114||f.t>=225){mesh.visible=false;last=-1000;return;}
    if(time<last||time-last>.9){
      let mass=0;
      const parked=Math.max(0,f.t-114),stop=Math.max(0,f.t-217.5),duration=parked-stop,samples=Math.ceil(duration/2.5);
      for(let i=0;i<samples;i++){const age=stop+(i+.5)*duration/samples;mass+=weatherAt(time-age,f.gateX,18).snowfall*duration/samples;}
      amount=(1-Math.exp(-mass*.16))*(side<0?.97:.48);last=time;
    }
    mesh.visible=amount>.02;cover.value=amount;clear.value=clamp((f.t-217.5)/7.5,0,1);
  };
}
