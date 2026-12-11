import * as T from 'three';
import {walkaround} from './crew-walk.js';
import {flightPhaseAt,samplePosition} from './flight-plan.js';
import {weatherAt} from './weather-model.js';

const W=1200,H=264,scale=W/200,step=.42;
const lifetime=[1350,64,86];
const pose=new T.Vector3(),ahead=new T.Vector3();
const clamp=T.MathUtils.clamp;

// Each channel has its own lifetime. A swath in engine wash becomes matte and
// dries quickly; the rubber left by a braking wheel stays for subsequent flights.
export class PavementJournal{
  constructor(){
    this.data=new Uint8Array(W*H*4);
    this.fields=[0,1,2].map(()=>new Float32Array(W*H));
    this.clocks=[0,1,2].map(()=>new Float32Array(W*H));
    this.touched=new Set();this.wheels=new Map();this.last=null;
  }
  clear(){for(const i of this.touched){for(const f of this.fields)f[i]=0;this.data.fill(0,4*i,4*i+4);}this.touched.clear();this.wheels.clear();this.last=null;}
  add(i,channel,amount,time){
    const f=this.fields[channel],clock=this.clocks[channel],life=lifetime[channel];
    const prior=f[i]*Math.exp(-Math.max(0,time-clock[i])/life);
    f[i]=1-(1-prior)*(1-Math.min(.94,amount));clock[i]=time;this.touched.add(i);
  }
  segment(x0,z0,x1,z1,radius,opacity,t){
    const dx=x1-x0,dz=z1-z0,d2=dx*dx+dz*dz;if(d2<.00005||d2>36)return;
    const ix=v=>Math.floor((100+v)*scale),iz=v=>Math.floor((11+v)*scale);
    for(let j=Math.max(0,iz(Math.min(z0,z1)-radius));j<=Math.min(H-1,iz(Math.max(z0,z1)+radius));j++)
      for(let i=Math.max(0,ix(Math.min(x0,x1)-radius));i<=Math.min(W-1,ix(Math.max(x0,x1)+radius));i++){
        const x=(i+.5)/scale-100-x0,z=(j+.5)/scale-11-z0,k=clamp((x*dx+z*dz)/d2,0,1);
        const falloff=1-((x-k*dx)**2+(z-k*dz)**2)/radius**2;
        if(falloff>0){this.add(j*W+i,0,falloff*opacity,t);this.add(j*W+i,2,falloff*.72,t);}
      }
  }
  drying(x,z,sin,cos,power,t){
    const reach=4.5;
    for(let j=Math.max(0,Math.floor((z+11-reach)*scale));j<=Math.min(H-1,Math.ceil((z+11+reach)*scale));j++)
      for(let i=Math.max(0,Math.floor((x+100-reach)*scale));i<=Math.min(W-1,Math.ceil((x+100+reach)*scale));i++){
        const dx=(i+.5)/scale-100-x,dz=(j+.5)/scale-11-z;
        const along=-dx*cos+dz*sin,across=dx*sin+dz*cos;
        if(along<=0||along>=reach)continue;
        const width=.31+.24*along,side=across/width;
        if(Math.abs(side)<1.7)this.add(j*W+i,1,power*Math.exp(-2.4*side*side)*(1-along/reach),t);
      }
  }
  sample(t){
    for(let gate=0;gate<3;gate++){
      const phase=flightPhaseAt(t,gate),rolling=phase>=36&&phase<=79;
      const power=phase>100&&phase<124?clamp((124-phase)/8,0,1):phase>228&&phase<250?clamp((phase-228)/6,0,1):0;
      if(!rolling&&!power){this.wheels.delete(gate);continue;}
      samplePosition(phase,gate,pose);samplePosition(phase+.12,gate,ahead);
      let yaw=-Math.atan2(ahead.z-pose.z,ahead.x-pose.x);if(phase>=114&&phase<238)yaw=-Math.PI/2;
      else if(phase>=238&&phase<255)yaw+=Math.PI;
      const c=Math.cos(yaw),s=Math.sin(yaw),stretch=gate===1?1.159:gate===2?.995:1;
      if(rolling){
        const next=[];
        for(const side of [-1,1])for(const pair of [-1,1]){
          const z=(side*.93+pair*.117)*(gate===1?1.035:1);
          next.push([pose.x-1.22*stretch*c+z*s,pose.z+1.22*stretch*s+z*c]);
        }
        const prev=this.wheels.get(gate);
        if(prev)for(let j=0;j<4;j++)this.segment(...prev[j],...next[j],.14,phase<40?.75:phase<60?.26:.37,t);
        this.wheels.set(gate,next);
      }else this.wheels.delete(gate);
      if(power)for(const side of [-1,1])this.drying(pose.x-.88*c+side*2.16*s,pose.z+.88*s+side*2.16*c,s,c,.115*power,t);
    }
  }
  advance(time){
    if(this.last===null||time<this.last||time-this.last>912){this.clear();this.last=Math.max(-120,time-912)-step;}
    for(;this.last+step<=time+.00001;){this.last+=step;this.sample(this.last);}
  }
  pack(t){
    for(const i of this.touched){
      for(let ch=0;ch<3;ch++)this.data[4*i+ch]=Math.round(255*this.fields[ch][i]*Math.exp(-Math.max(0,t-this.clocks[ch][i])/lifetime[ch]));
      this.data[4*i+3]=255;
    }
  }
}

function shoeMap(){
  const cv=document.createElement('canvas');cv.width=64;cv.height=132;const g=cv.getContext('2d');
  const oval=(x,y,rx,ry)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fill();};
  g.fillStyle='rgba(220,230,234,.41)';oval(31,44,26,38);oval(32,102,22,23);
  g.fillStyle='#445462';oval(31,44,22,34);oval(32,102,18,19);
  g.strokeStyle='#96a2a4';g.lineWidth=3.5;
  for(let i=0;i<7;i++){const y=20+i*8;g.beginPath();g.moveTo(15,y);g.lineTo(31,y+6);g.lineTo(45,y-1);g.stroke();}
  for(let i=0;i<3;i++)g.fillRect(20,92+i*7,24,2);
  return new T.CanvasTexture(cv);
}

export function createEveningTraces(scene,pavementMaterial){
  const journal=new PavementJournal();
  const map=new T.DataTexture(journal.data,W,H,T.RGBAFormat);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const previous=pavementMaterial.onBeforeCompile,enabled={value:1};
  pavementMaterial.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);shader.uniforms.eveningHistory={value:map};shader.uniforms.traceMix=enabled;
    const snow=shader.fragmentShader.includes('float localSnowCover')?'localSnowCover':'0.';
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D eveningHistory; uniform float traceMix;')
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      vec3 evening=texture2D(eveningHistory,vec2(vMapUv.x,1.-vMapUv.y)).rgb*traceMix;
      float tire=evening.r*(1.-${snow}*.91)+evening.b*${snow}*.83;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.28,.30,.31),clamp(tire,0.,.91));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.129,.139,.144),evening.g*.81);
      roughnessFactor=mix(roughnessFactor,.91,evening.g);
      `).replace('wet*reflection.a','wet*reflection.a*(1.-evening.g)');
  };
  const n=1500,boot=new T.PlaneGeometry(1,1);boot.rotateX(-Math.PI/2);
  const birth=new T.InstancedBufferAttribute(new Float32Array(n),1),exposure=new T.InstancedBufferAttribute(new Float32Array(n),1);
  boot.setAttribute('birth',birth);boot.setAttribute('exposure',exposure);
  const uniforms={clock:{value:0},snowTotal:{value:0},sole:{value:shoeMap()}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`attribute float birth,exposure;varying vec2 footprint;varying float strength;uniform float clock,snowTotal;
      void main(){footprint=uv;float age=max(0.,clock-birth);strength=.70*exp(-age/175.-max(0.,snowTotal-exposure)*.12);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D sole;varying vec2 footprint;varying float strength;void main(){vec4 c=texture2D(sole,footprint);if(c.a*strength<.015)discard;gl_FragColor=vec4(c.rgb*.36,c.a*strength);}`});
  const prints=new T.InstancedMesh(boot,mat,n);prints.frustumCulled=false;prints.count=0;prints.name='Boot impressions left by the ramp crew';scene.add(prints);
  const walker=new Map(),dummy=new T.Object3D();let t=NaN,slot=0,total=0,lastUpload=-99,changed=false;
  function begin(time){
    if(!Number.isFinite(t)||time<t||time-t>3){
      walker.clear();prints.count=slot=total=0;lastUpload=-99;
      for(t=time-210;t<time;t+=.32){
        total+=.32*weatherAt(t,0,22).snowfall;
        for(let gate=0;gate<3;gate++){
          const person=walkaround(flightPhaseAt(t,gate),25*(gate-1));
          if(person)traceWalker(person.x,person.z,person.yaw,0,person.walk,100+gate);
        }
      }
      t=time;
    }
    const dt=Math.max(0,Math.min(2,time-t));total+=weatherAt(time,0,22).snowfall*dt;t=time;
    uniforms.clock.value=t;uniforms.snowTotal.value=total;
  }
  function traceWalker(x,z,yaw,gait,walk,id){
    let p=walker.get(id);if(!p){p={x,z,at:t,extra:0,side:1};walker.set(id,p);return;}
    const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
    if(t-p.at<1.6&&d<1.25&&walk>.01&&d>.001){
      let walked=.24-p.extra;
      while(walked<=d){
        const u=walked/d;p.side*=-1;
        dummy.position.set(p.x+u*dx+p.side*.038*dz/d,.098,p.z+u*dz-p.side*.038*dx/d);
        dummy.rotation.set(0,Math.atan2(dx,dz)+.09*p.side,0);dummy.scale.set(.072,1,.142);dummy.updateMatrix();
        const i=slot++%n;prints.setMatrixAt(i,dummy.matrix);birth.setX(i,t);exposure.setX(i,total);
        prints.count=Math.min(slot,n);changed=true;walked+=.24;
      }
      p.extra=d-(walked-.24);
    }else if(d>=1.25||t-p.at>=1.6)p.extra=0;
    p.x=x;p.z=z;p.at=t;
  }
  return {begin,traceWalker,journal,setVisible(on){prints.visible=on;enabled.value=on?1:0;},update(time,camera){
    journal.advance(time);
    if(time-lastUpload>=1.1){journal.pack(time);map.needsUpdate=true;lastUpload=time;}
    prints.visible=camera.position.y<87;
    if(changed){prints.instanceMatrix.needsUpdate=true;birth.needsUpdate=true;exposure.needsUpdate=true;changed=false;}
  }};
}
