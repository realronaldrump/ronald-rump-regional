import * as T from 'three';
import {ease} from './flight-plan.js';
import {sheet} from './air-mesh.js';
const V=T.Vector3;
const clamps=T.MathUtils.clamp;
function noiseCanvas(){
  const cvs=document.createElement('canvas');cvs.width=cvs.height=128;
  const ctx=cvs.getContext('2d'),im=ctx.createImageData(128,128);
  const noise=(x,y)=>{let n=Math.sin(x*31.93+y*47.21)*1351.93;return n-Math.floor(n);};
  const cloud=(x,y,k)=>{x/=k;y/=k;const a=Math.floor(x),b=Math.floor(y),u=ease(x-a),v=ease(y-b);
    return T.MathUtils.lerp(T.MathUtils.lerp(noise(a,b),noise(a+1,b),u),T.MathUtils.lerp(noise(a,b+1),noise(a+1,b+1),u),v);};
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const i=(y*128+x)*4,r=Math.hypot((x-64)/62,(y-64)/62),g=cloud(x,y,26)*.55+cloud(x,y,10)*.31+cloud(x,y,3)*.14;
    im.data[i]=im.data[i+1]=im.data[i+2]=215+g*40;im.data[i+3]=240*clamps((1-r)*2,0,1)*ease((g-.2)*1.8);
  }ctx.putImageData(im,0,0);return sheet(cvs);
}
export function smokeEffect(scene){
  const map=noiseCanvas(),smoke=[];
  for(let i=0;i<16;i++){
    const mat=new T.SpriteMaterial({map,color:0xe8eaf0,transparent:true,opacity:0,depthWrite:false});
    const s=new T.Sprite(mat);scene.add(s);s.visible=false;smoke.push(s);
  }
  const stream=new T.Mesh(new T.CylinderGeometry(.115,.009,1,12,1,true),
    new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{clock:{value:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform float clock;void main(){
        float k=clamp(v.y,0.,1.);
        float bands=.65+.35*sin(52.*k-clock*16.+v.x*17.);
        gl_FragColor=vec4(.73,.84,.90,(1.-k)*bands*.19);
      }`}));
  const sprayVector=new V(),up=new V(0,1,0);stream.visible=false;scene.add(stream);
  return function update(flights){
    const f=flights.find(f=>f.t>=36&&f.t<39.7);
    const icing=flights.find(f=>f.t>=217.5&&f.t<225);
    stream.visible=Boolean(icing);
    if(icing){
      sprayVector.subVectors(icing.deiceTarget,icing.deiceNozzle);
      stream.position.copy(icing.deiceNozzle).addScaledVector(sprayVector,.5);
      stream.scale.y=sprayVector.length();stream.quaternion.setFromUnitVectors(up,sprayVector.normalize());
      stream.material.uniforms.clock.value=icing.t;
    }
    smoke.forEach((s,i)=>{
      const deice=i>=10,local=deice?(icing?(icing.t-217.5):0):(f?f.t-36:0);
      if((deice&&!icing)||(!deice&&!f)){s.visible=false;return;}
      let age=local-.065*(i%5);
      if(deice){
        age=(local*.83+(i-10)*.17)%1;
        s.position.lerpVectors(icing.deiceNozzle,icing.deiceTarget,age);
        s.position.y+=.19*Math.sin(age*Math.PI);s.position.z+=.06*Math.sin(i*1.7+age*3);
        s.material.opacity=.11*Math.sin(Math.PI*age)*ease(local/.5)*(1-ease((local-6.7)/.8));
        s.scale.setScalar(.25+.92*age);
      }else{
        if(age<0||age>2.95){s.visible=false;return;}
        const side=i<5?-1:1;
        s.position.set(-49.24+(i%5)*.29+age*.72,.3+age*(.28+.05*Math.sin(i)), -3+side*.94+age*(-.35+Math.sin(i*6.1)*.11));
        s.scale.set(1.0+age*(1.42+.06*i),.52+age*.92,1);
        s.material.opacity=.31*(1-ease(age/2.95))*ease(age/.11);
      }
      s.visible=s.material.opacity>.003;s.material.rotation=i*1.83+age*.14;
    });
  };
}
function pavementPool(){
  const geometry=new T.PlaneGeometry(1,1);geometry.rotateX(-Math.PI/2);
  const mat=new T.ShaderMaterial({
    uniforms:{intensity:{value:0}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform float intensity;
      void main(){float t=clamp(vUv.x,0.,1.);float lateral=abs((clamp(vUv.y,0.,1.)-.5)*2.);
      float width=.08+.89*t;float mask=exp(-4.*pow(lateral/max(.035,width),2.))*smoothstep(0.,.12,t)*pow(max(0.,1.-t),1.6);
      gl_FragColor=vec4(vec3(.98,.83,.55),mask*intensity);}`,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide
  });
  return new T.Mesh(geometry,mat);
}
export function groundLight(scene,glow){
  const group=new T.Group();scene.add(group);
  const pools=[pavementPool(),pavementPool()];pools.forEach(m=>group.add(m));
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,color:0x080e18,opacity:.35,polygonOffset:true,polygonOffsetFactor:-1}));
  shadow.rotation.x=-Math.PI/2;group.add(shadow);
  return function update(f){
    const p=f.position,h=p.y-.088;
    group.position.set(p.x,.117,p.z);group.rotation.y=f.heading;
    group.visible=Math.abs(p.x)<90&&p.z>-6&&p.z<25&&h<11;
    if(!group.visible)return;
    const enabled=f.t<113||f.t>248&&f.t<340,pwr=enabled?1-ease(h/11):0;
    for(let i=0;i<2;i++){
      const m=pools[i],len=(h>0?14.1:10.1)+h*.5;
      m.visible=pwr>.005;
      m.position.set(.7+len*.50+h*.56,.007,i===0?-1.46:1.46);
      m.rotation.y=(i===0?.022:-.022);m.scale.set(len,1,4.0+.14*h);
      m.material.uniforms.intensity.value=pwr*.63;
    }
    shadow.scale.set(14.5+h*.6,7.1+h*.55,1);shadow.material.opacity=.4*(1-ease(h/11));
  };
}
// Close-up jet wash refracts a bounded screen sample behind each running engine.
// The same copy covers both plumes, and never copies the full scene.
export function heatEffects(model){
  const radius=112,tex=new T.FramebufferTexture(radius*2,radius*2);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  const uniforms={behind:{value:tex},offset:{value:new T.Vector2()},running:{value:0},clock:{value:0},captureSize:{value:radius*2},fullSize:{value:new T.Vector2(1,1)},history:{value:0}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D behind;uniform vec2 offset;uniform float running,clock,captureSize,history;uniform vec2 fullSize;varying vec2 vUV;
    void main(){if(running<.01)discard;vec2 s=history>.5?gl_FragCoord.xy/fullSize:(gl_FragCoord.xy-offset)/captureSize;
    if(min(s.x,s.y)<.012||max(s.x,s.y)>.988)discard;
    float envelope=sin(3.14159*vUV.y)*pow(clamp(1.-vUV.x,0.,1.),1.5)*smoothstep(0.,.08,vUV.x);
    vec2 ripple=vec2(sin(vUV.x*36.-clock*11.+vUV.y*12.),cos(vUV.x*29.+vUV.y*17.-clock*8.));
    vec3 air=texture2D(behind,s+ripple*envelope*1.18/(history>.5?fullSize:vec2(captureSize))).rgb;
    gl_FragColor=vec4(air,envelope*running*.63);}`
  });
  const pos=[],uv=[],ix=[];
  for(const side of [-1,1]){
    for(let i=0;i<=10;i++){
      const u=i/10,r=.235+.53*u,base=pos.length/3;
      for(let j=0;j<=12;j++){
        const a=j/12*Math.PI*2;pos.push(-.84-u*3.45,.84+Math.sin(a)*r,2.16*side+Math.cos(a)*r);uv.push(u,j/12);
        if(i<10&&j<12){const b=base+j;ix.push(b,b+13,b+1,b+1,b+13,b+14);}
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const obj=new T.Mesh(g,mat),centre=new V(),screen=new T.Vector2();
  obj.renderOrder=2;model.hull.add(obj);
  obj.onBeforeRender=(renderer,scene,camera)=>{
    const target=renderer.getRenderTarget();
    if(target && (!target.texture.userData.airportMain || !target.texture.userData.historyReady)){
      uniforms.running.value=0;return;
    }
    centre.set(-1.8,.83,0).applyMatrix4(model.hull.matrixWorld);
    if(camera.position.distanceToSquared(centre)>80*80){uniforms.running.value=0;return;}
    if(target){
      // Refract the last resolved linear scene. Sampling a previous render target
      // avoids feedback and an extra per-aircraft HDR framebuffer copy.
      uniforms.history.value=1;uniforms.fullSize.value.set(target.width,target.height);
      uniforms.behind.value=target.texture.userData.previousColor;
      uniforms.running.value=uniforms.behind.value?obj.userData.strength:0;return;
    }
    uniforms.history.value=0;uniforms.behind.value=tex;
    renderer.getDrawingBufferSize(screen);
    if(Math.min(screen.x,screen.y)<radius*2){uniforms.running.value=0;return;}
    centre.project(camera);
    const x=clamps(Math.floor(screen.x*(centre.x*.5+.5))-radius,0,screen.x-2*radius);
    const y=clamps(Math.floor(screen.y*(centre.y*.5+.5))-radius,0,screen.y-2*radius);
    uniforms.offset.value.set(x,y);renderer.copyFramebufferToTexture(tex,uniforms.offset.value);
    uniforms.running.value=obj.userData.strength;
  };
  return function update(f,seconds){
    obj.userData.strength=(f.t>120&&f.t<245)?0:(f.t>=294&&f.t<340?1:.67);
    obj.visible=obj.userData.strength>.01;
    uniforms.clock.value=seconds;
  };
}
