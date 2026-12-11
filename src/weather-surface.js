import * as T from 'three';
import {winterState} from './winter-schedule.js';
import {FRONT_START,FRONT_SPEED,stormTime} from './weather-model.js';
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));

export function pavementWeather(){
  const lines=Array.from({length:4},()=>new T.Vector4());
  const stamps=Array.from({length:4},()=>new T.Vector2());
  const uniforms={wxPass:{value:lines},wxStamp:{value:stamps},wxTime:{value:0},wxFront:{value:FRONT_START}};
  return {
    apply(shader){
      Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        uniform float wxTime,wxFront;
        uniform vec4 wxPass[4];uniform vec2 wxStamp[4];
        float wxIntegral(float t){t=clamp(t,0.,1.);return t*t*t*(1.-.5*t);}
        float wxDeposit(float d){
          float u=clamp((d-11.)/79.,0.,1.);
          return (40.*wxIntegral((d+48.)/40.)+clamp(d+8.,0.,19.)+79.*(u-wxIntegral(u)))/78.5;
        }`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 surfaceXZ=vec2(vMapUv.x*200.-100.,33.-vMapUv.y*44.);
          float axis=surfaceXZ.x+.76*surfaceXZ.y;
          float deposition=wxDeposit(wxFront-axis);
          float retention=1.-smoothstep(164.,427.,wxTime);
          vec3 drift=texture2D(surfaceGrain,vec2(surfaceXZ.x*.011+surfaceXZ.y*.046,surfaceXZ.y*.061-surfaceXZ.x*.003)).rgb;
          vec3 grit=texture2D(surfaceGrain,surfaceXZ*.37).rgb;
          float commonPowder=deposition*retention;
          float snowLoad=commonPowder;
          float cleared=0.;
          for(int i=0;i<4;i++){
            vec4 passMark=wxPass[i];vec2 times=wxStamp[i];
            float along=smoothstep(min(passMark.x,passMark.y)-.15,min(passMark.x,passMark.y)+.14,surfaceXZ.x)
              *(1.-smoothstep(max(passMark.x,passMark.y)-.14,max(passMark.x,passMark.y)+.15,surfaceXZ.x));
            float sideDistance=abs(surfaceXZ.y-passMark.z)+.065*(grit.r-.5);
            float swath=along*(1.-smoothstep(passMark.w-.055,passMark.w+.055,sideDistance))*step(.001,passMark.w);
            float u=clamp((surfaceXZ.x-passMark.x)*sign(passMark.y-passMark.x)/max(.01,abs(passMark.y-passMark.x)),0.,1.);
            float sweepTime=mix(times.x,times.y,u);
            float prior=wxDeposit(-178.+4.9*sweepTime-axis);
            float efficiency=i<2?.86:.992;
            // The blade can only remove snow already down when it crossed
            // this precise point. New snow fills the brushed strip again.
            snowLoad=min(snowLoad,max(0.,deposition-prior*efficiency*swath)*retention);
            cleared=max(cleared,swath*efficiency);
          }
          float runway=1.-smoothstep(3.6,3.9,abs(surfaceXZ.y+3.));
          float apron=smoothstep(7.4,11.,surfaceXZ.y)*(1.-smoothstep(39.,44.,abs(surfaceXZ.x)));
          // Wind scours the paving crown. Loose ribbons collect against the
          // edges and in lee-side service bays, with fine exposed aggregate.
          float edge=smoothstep(2.55,3.55,abs(surfaceXZ.y+3.))*runway;
          float shade=mix(1.,.63+.30*drift.r,apron);
          float accessBand=exp(-pow(abs(surfaceXZ.y-24.9)/1.08,2.));
          float grainThreshold=(-.49+drift.r)*.43+(grit.g-.5)*.10;
          float localSnowCover=clamp(smoothstep(.012,.78,snowLoad*shade*(1.-.46*accessBand)+grainThreshold*min(1.,snowLoad*6.))*(.84+.14*grit.r),0.,.975);
          localSnowCover=clamp(localSnowCover+(.03+.15*deposition)*edge*drift.r*retention,0.,.98);
          vec3 dustColor=mix(vec3(.49,.575,.66),vec3(.78,.83,.87),clamp(.38*drift.r+.56*grit.r+.24*edge,0.,1.));
          diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.12*cleared*retention),dustColor,localSnowCover);
        `)
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-localSnowCover; roughnessFactor=mix(roughnessFactor,.92,localSnowCover);')
        .replace('wet*reflection.a','wet*reflection.a*(1.-localSnowCover)');
    },
    update(t,winter){
      const phase=stormTime(t),s=winter||winterState(t);
      uniforms.wxTime.value=phase;uniforms.wxFront.value=FRONT_START+phase*FRONT_SPEED;
      for(let i=0;i<4;i++){
        const pass=(i<2?s.plowPasses:s.broomPasses)[i%2];
        if(pass){lines[i].set(pass.fromX,pass.toX,pass.z,pass.halfWidth);stamps[i].set(pass.fromTime,pass.toTime);}
        else{lines[i].set(0,0,0,0);stamps[i].set(0,0);}
      }
    }
  };
}

// A second layer rests on the permanent shoulder berms. Its crest advances
// behind each pass, casting real relief at the camera's grazing tower angle.
export function plowBanks(scene){
  const group=new T.Group();group.name='Freshly cast plow windrows';scene.add(group);
  const rng=(()=>{let seed=8462;return()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);})();
  const pos=[],idx=[],cols=[],data=[];const white=new T.Color('#e3e5e2'),grey=new T.Color('#969b9c'),c=new T.Color();
  const divisions=420,layers=6;
  for(const [edge,side] of [[-6.77,-1],[.78,1]]){
    const start=pos.length/3;
    for(let i=0;i<=divisions;i++){
      const x=-92+184*i/divisions,roll=.5+.5*Math.sin(x*.23+.64*Math.cos(x*.12));
      const gap=side<0?1:clamp((Math.abs(x+80)-7.5)/1.1,0,1)*clamp((Math.abs(x-69)-7.7)/1,0,1);
      const taper=Math.min(1,i/5,(divisions-i)/5)*gap;
      for(let j=0;j<layers;j++){
        const u=j/(layers-1),zz=edge+side*((u+.04)*(.48+.34*roll)+.084*Math.sin(x*1.54+edge));
        const h=Math.sin(Math.PI*u)**.73*(.23+.25*roll+.16*rng())*taper;
        // The shoulders already have plowed piles. Layer this deposition up
        // through their crowns, then let it settle during the quiet period.
        pos.push(x,.034,zz);data.push(h,side);
        c.copy(grey).lerp(white,clamp(.38+u*.45+roll*.12+rng()*.19,0,1));cols.push(c.r,c.g,c.b);
        const a=start+i*layers+j;if(i<divisions&&j<layers-1)idx.push(a,a+1,a+layers,a+1,a+layers+1,a+layers);
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setAttribute('bank',new T.Float32BufferAttribute(data,2));g.setIndex(idx);
  // Supply the normal of the grown berm, rather than a flat plane normal.
  const pp=g.getAttribute('position');for(let i=0;i<pp.count;i++)pp.setY(i,.034+data[i*2]);
  g.computeVertexNormals();for(let i=0;i<pp.count;i++)pp.setY(i,.034);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,side:T.DoubleSide});
  const bands=[new T.Vector2(),new T.Vector2()],uniforms={sections:{value:bands},settling:{value:0}};
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 bank; uniform vec2 sections[2]; uniform float settling;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 b=bank.y<0.?sections[0]:sections[1];
        float pushed=smoothstep(min(b.x,b.y)-.21,min(b.x,b.y)+.21,position.x)*(1.-smoothstep(max(b.x,b.y)-.21,max(b.x,b.y)+.21,position.x));
        transformed.y+=bank.x*pushed*settling;`);
  };
  const obj=new T.Mesh(g,mat);obj.receiveShadow=true;obj.frustumCulled=false;group.add(obj);
  return (time,state)=>{
    const s=state||winterState(time),phase=stormTime(time);
    const collapse=1-T.MathUtils.smoothstep(phase,165,420);
    uniforms.settling.value=collapse;
    group.visible=s.plowPasses.length>0&&collapse>.0001;
    s.plowPasses.forEach((p,i)=>{if(i<2)bands[i].set(p.fromX,p.toX);});
    for(let i=s.plowPasses.length;i<2;i++)bands[i].set(200,200);
  };
}
