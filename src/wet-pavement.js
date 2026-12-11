// A low-resolution planar reflection preserves the moving silhouettes in meltwater.
// Reflection samples are spread along the runway to model its brushed, broken surface.
import * as T from 'three';
import { randomSource } from './landTerrain.js';
import {pavementWeather} from './weather-surface.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
export function addPavementReflection(pavement) {
  const mirror=new Reflector(pavement.geometry,{textureWidth:440,textureHeight:280,multisample:0,clipBias:.0004});
  const matrix=mirror.material.uniforms.textureMatrix;
  const surface=pavement.material;
  const dim=256,channels=new Uint8Array(dim*dim*4),rnd=randomSource(782);
  for(let j=0;j<dim;j++)for(let i=0;i<dim;i++){
    const p=(j*dim+i)*4,a=2*Math.PI*i/dim,b=2*Math.PI*j/dim;
    // Seamless meltwater islands, aggregate and transverse grooves occupy separate channels.
    channels[p]=Math.round(255*(.5+.16*Math.sin(2*a+1.8*Math.cos(b))+.15*Math.sin(4*b+Math.cos(3*a))+.12*Math.cos(a+3*b)+.06*Math.sin(7*a-7*b)));
    channels[p+1]=Math.round(255*rnd());channels[p+2]=Math.round(255*(.5+.27*Math.sin(11*a+1.4*Math.sin(b))+.17*Math.cos(9*b)));channels[p+3]=255;
  }
  const grain=new T.DataTexture(channels,dim,dim);grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
  const weather=pavementWeather();
  surface.onBeforeCompile=shader=>{
    shader.uniforms.surfaceGrain={value:grain};
    shader.uniforms.wetProjection=matrix;
    shader.uniforms.reflectionImage=mirror.material.uniforms.tDiffuse;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 wetProjection; varying vec4 reflectionUV;').replace('#include <project_vertex>','#include <project_vertex>\nreflectionUV=wetProjection*vec4(position,1.);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D reflectionImage,surfaceGrain; varying vec4 reflectionUV;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      vec2 pavementLocation=vMapUv*vec2(200.,44.);
      vec3 bank=texture2D(surfaceGrain,pavementLocation*vec2(.041,.091)).rgb;
      vec3 detail=texture2D(surfaceGrain,pavementLocation*.79).rgb;
      float pool=clamp(bank.r*.78+detail.r*.22,0.,1.);
      roughnessFactor=clamp(mix(.79,.29,smoothstep(.38,.72,pool))+.11*(detail.g-.5),.22,.92);
    `).replace('#include <opaque_fragment>',`
      vec2 coords=reflectionUV.xy/reflectionUV.w;
      coords+=vec2(.0012*(detail.b-.5),.0017*(detail.r-.5));
      vec4 reflection=(texture2D(reflectionImage,coords)*2.+texture2D(reflectionImage,coords+vec2(.0017,.0035))+texture2D(reflectionImage,coords-vec2(.0017,.0035)))*.25;
      float grazing=1.-abs(dot(normalize(vViewPosition),normal));
      float wet=smoothstep(.30,.72,pool)*(.062+.26*grazing*grazing);
      outgoingLight=mix(outgoingLight,reflection.rgb,wet*reflection.a);
      #include <opaque_fragment>`);
    weather.apply(shader);
  };
  let last=-1e4;
  pavement.onBeforeRender=(renderer,scene,camera)=>{
    const now=performance.now(),d=camera.position.length();
    if(now-last<(d>120?550:155))return;
    last=now;
    mirror.matrixWorld.copy(pavement.matrixWorld);
    pavement.visible=false;
    mirror.onBeforeRender(renderer,scene,camera);
    pavement.visible=true;
  };
  return weather;
}
