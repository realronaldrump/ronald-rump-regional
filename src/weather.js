import * as T from 'three';
import {height,randomSource} from './landTerrain.js';
import {plowBanks} from './weather-surface.js';
import {weatherAt,stormTime,FRONT_START,FRONT_SPEED} from './weather-model.js';
export {weatherAt,snowfallAt,stormDistance,stormTime,stormDeposit} from './weather-model.js';

function surfaceHeights(){
  const width=154,heightPx=94,bytes=new Uint8Array(width*heightPx);
  for(let j=0;j<heightPx;j++)for(let i=0;i<width;i++){
    const x=(i+.5)/width*224-112,z=(j+.5)/heightPx*134-67;
    let y=height(x,z);
    if(Math.abs(x)<33.2&&z>25.4&&z<46.6)y=Math.max(y,6.54);
    if(x>51.2&&x<69&&z>21.1&&z<29.35)y=Math.max(y,4.1);
    if(x>-61&&x< -47.6&&z>21.5&&z<31)y=Math.max(y,2.1+2.3*(1-((x+54.3)/6.45)**2));
    bytes[j*width+i]=Math.round(T.MathUtils.clamp(y/72,0,1)*255);
  }
  const texture=new T.DataTexture(bytes,width,heightPx,T.RedFormat);
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}

function snowParticles(scene){
  const seed=randomSource(99321),wide=7300,near=3500;
  const pos=new Float32Array((wide+near)*3),kind=new Float32Array(wide+near);
  for(let i=0;i<wide+near;i++){
    pos[i*3]=seed();pos[i*3+1]=seed();pos[i*3+2]=seed();
    kind[i]=i<wide?seed()*.49:.51+seed()*.49;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('kind',new T.BufferAttribute(kind,1));
  const uniforms={skyTime:{value:0},front:{value:0},viewport:{value:800},heightField:{value:surfaceHeights()}};
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,
    vertexShader:`
      attribute float kind;uniform float skyTime,front,viewport;uniform sampler2D heightField;
      varying float opacity;varying vec2 orientation;varying vec3 crystalColor;
      void main(){
        bool nearField=kind>.5;
        vec3 extent=nearField?vec3(33.,25.,33.):vec3(221.,64.,130.);
        vec3 origin=nearField?cameraPosition-extent*.5:vec3(-110.5,-.4,-65.);
        float s=fract(kind*17.913),f=fract(position.x*33.3+position.z*27.1);
        vec3 speed=vec3(2.4+3.2*s,-1.25-2.3*f,.81+1.15*s);
        vec3 drift=skyTime*speed;
        drift.x+=.31*sin(skyTime*1.5+position.y*47.)+.11*sin(skyTime*2.9+position.z*12.);
        drift.z+=.26*sin(skyTime*1.31+position.x*51.);
        // A world-anchored lattice follows a close camera. Particles keep the
        // very same world positions and fade before a lattice boundary wraps.
        vec3 at=origin+mod(position*extent+drift-origin,extent);
        vec2 maskPos=at.xz/vec2(111.,65.);vec2 sq=maskPos*maskPos;
        float bounds=1.-smoothstep(.72,1.,sq.x*sq.x+sq.y*sq.y);
        float d=front-at.x-.76*at.z+.16*at.y;
        float band=smoothstep(-48.,-8.,d)*(1.-smoothstep(11.,90.,d));
        float ground=72.*texture2D(heightField,(at.xz+vec2(112.,67.))/vec2(224.,134.)).r;
        if(length(at.xz-vec2(-67.,23.7))<2.68)ground=max(ground,14.76);
        float outdoor=smoothstep(ground,ground+.43,at.y);
        float upper=29.+25.*smoothstep(4.,46.,-at.z);
        if(nearField){vec3 q=abs(at-cameraPosition)/(.5*extent);
          bounds*=1.-smoothstep(.70,.98,max(q.x,max(q.y,q.z)));}
        vec4 mv=viewMatrix*vec4(at,1.);gl_Position=projectionMatrix*mv;
        float meters=max(1.,-mv.z);
        vec3 vm=mat3(viewMatrix)*speed;orientation=normalize(vec2(vm.x,-vm.y)+vec2(.001,.001));
        // Subpixel crystals merge into the integral extinction above; nearby
        // resolving crystals catch cool skylight or the amber high-mast spill.
        float diameter=(.019+.034*s+.014*f)*viewport*projectionMatrix[1][1]/meters;
        gl_PointSize=clamp(diameter,1.,8.);
        opacity=smoothstep(0.,6.,skyTime)*bounds*band*outdoor*(1.-smoothstep(upper,upper+9.,at.y))
          *smoothstep(.30,1.4,meters)*(.32+.47*f)*clamp(diameter,.12,1.);
        if(nearField)opacity*=.93;
        float lamps=0.;
        for(int j=0;j<4;j++){
          vec3 flood=vec3(-39.+float(j)*26.3,4.5,22.);
          lamps=max(lamps,1.-smoothstep(1.4,7.8,length(at-flood)));
        }
        crystalColor=mix(vec3(.68,.78,.91),vec3(1.26,.94,.59),lamps);
        if(opacity<.012)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`varying float opacity;varying vec2 orientation;varying vec3 crystalColor;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;float across=dot(q,vec2(-orientation.y,orientation.x))*1.55;
        float along=dot(q,orientation);
        float alpha=(1.-smoothstep(.27,1.,length(vec2(across,along))))*opacity;
        if(alpha<.008)discard;gl_FragColor=vec4(crystalColor,alpha);
      }`});
  const points=new T.Points(geo,m);points.name='Windborne snow crystals';points.frustumCulled=false;points.renderOrder=3;scene.add(points);
  return (phase,front,h)=>{
    points.visible=phase<100;
    if(!points.visible)return;
    uniforms.skyTime.value=phase;uniforms.front.value=front;uniforms.viewport.value=h;
  };
}

export function createWeather(scene,renderer){
  const particles=snowParticles(scene),deposits=plowBanks(scene);
  const state={phase:0,front:FRONT_START,tower:false,volumeActive:false};
  scene.userData.valleyWeather=state;
  return {state,update(time,camera,towerView=false,winter){
    const phase=stormTime(time),front=FRONT_START+phase*FRONT_SPEED,field=weatherAt(time,0,-8);
    state.phase=phase;state.front=front;state.tower=towerView;state.volumeActive=phase<100;
    particles(phase,front,renderer.domElement.height);deposits(time,winter);
    const shelter=field.snowfall*.76+.24*field.gust;
    state.cover=shelter;
    if(towerView){
      const local=weatherAt(time,camera.position.x,camera.position.z).snowfall;
      scene.fog.far*=1-.29*local;
    }
  }};
}
