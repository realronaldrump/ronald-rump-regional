import * as THREE from 'three';
import {ridgeElevation} from './landTopography.js';
import {roadCut} from './landRoadBed.js';
import {eastRoadCut,skiAtlas,gradePiste} from './valley-routes.js';
import {sectionDetail} from './landSection.js';

export const clamp = THREE.MathUtils.clamp;
export const mix = THREE.MathUtils.lerp;
export function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
}
export function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function hash(x,z) {
  let a = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801);
  a = Math.imul(a^(a>>>16),2246822507);
  return ((a^(a>>>13))>>>0)/4294967296;
}
export function noise(x,z) {
  const i=Math.floor(x), j=Math.floor(z);
  const u=smooth(0,1,x-i), v=smooth(0,1,z-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
export function roadZ(x) {
  return -16.4-2.7*Math.sin(x*.059+1.6)-1.4*Math.sin(x*.119)-6*Math.pow(Math.abs(x)/103,3);
}
export function grade(x) {
  return .68+.32*Math.cos(x*.064)+.28*Math.sin(x*.099)+1.55*Math.pow(Math.abs(x)/103,3)+1.10*Math.exp(-Math.pow((x+54)/20,4));
}
export function creekZ(x){
  const crossing=Math.exp(-(((x+54)/15)**2));
  const bends=1.48*Math.sin(x*.11+.65)+.96*Math.sin(x*.21-1.8);
  return Math.min(-11.8,roadZ(x)-6.1+bends*(1-.9*crossing)+10.4*crossing-6.4*Math.exp(-(((x+94)/13)**2)));
}
export function creekWidth(x){
  return (.93+.31*Math.sin(.101*x+.5)+.24*Math.cos(.238*x))*smooth(-97,-86,x)+.21;
}
export function waterLevel(x){return -.70+(106-x)*.0032+3.00*Math.exp(-(((x+100)/15)**2));}
export function facilityGrade(x,z) {
  const west=Math.max(-62-x,x+42,8.5-z,z-32,0);
  const east=Math.max(43-x,x-72,8.5-z,z-30,0);
  const tower=Math.max(-70.4-x,x+63.6,20.35-z,z-27.05,0);
  return smooth(.12,4.0,Math.min(west,east,tower));
}
function alpine(x,z){
  const broad=noise(x*.083+4,z*.094-8)-.5, detail=noise(x*.187,z*.175)-.5;
  const wx=x+3.1*broad+.80*detail,wz=z+2.1*(noise(x*.093-3,z*.10+11)-.5);
  const crest=ridgeElevation(wx,wz);
  const foot=2.2+4.3*noise(x*.044,z*.048)+2.8*noise(x*.083+15,z*.089);
  const ore=noise(x*.15+.37*z*.10,z*.091+7);
  const spur=(1-Math.abs(Math.sin(x*.21+z*.092+2.4*ore)))*3.4;
  const wash=Math.pow(1-Math.abs(2*noise(x*.43+z*.11,z*.106)-1),3);
  const h=crest+foot+smooth(0,24,crest)*(spur-1.3+2.2*broad+1.55*detail-.85*wash);
  const bed=h*.56+.26*x-.19*z+2.2*noise(x*.085,z*.075);
  const stepped=bed-Math.floor(bed)-.5;
  const splinters=(noise(x*.55+z*.12,z*.497)-.5)*1.5+(noise(x*1.15,z*.86)-.5)*.45;
  const joint=noise(x*.30+z*.09+1.1*ore,z*.19+x*.065);
  const rib=1-Math.abs(2*joint-1);
  const notch=Math.min(.0,noise(x*.253-z*.083,z*.105)-.56);
  return h+(stepped*.61+splinters*1.16+1.35*(rib*rib-.37)+2.08*notch)*smooth(3,15,crest);
}
function lowlandHeight(x,z){
  const side=smooth(33.5,60,Math.abs(x)),groundNoise=noise(x*.063,z*.073);
  let y=smooth(8,34,z)*side*(2+5*groundNoise+2.2*noise(x*.036+22,z*.04));
  y+=smooth(43,54,z)*smooth(33,46,Math.abs(x))*(1.4+2.5*noise(x*.093,z*.094));
  y*=Math.max(smooth(44,52,Math.abs(x)),smooth(29,40,z));
  const wind=smooth(8.5,12,z)*smooth(44,55,Math.abs(x));
  y+=wind*(.24*Math.sin(.62*x+.26*z+3*noise(x*.064,z*.06))+.28*(noise(x*.36+2,z*.29)-.5));
  const stop=Math.max(Math.abs(x)-44,32-z,z-46,0);
  return y*facilityGrade(x,z)*smooth(0,5,stop);
}
function ungroomedHeight(x,z) {
  let y;
  if(z< -8){
    const factor=smooth(-9,-38-4.0*Math.sin(x*.065)-3.2*noise(x*.045,z*.052),z);
    y=alpine(x,z)*factor;
    const distance=Math.abs(z-roadZ(x));
    const channel=(1-smooth(1.9,7.2,distance))*(1-smooth(96,103,Math.abs(x)));
    y=mix(y,grade(x)-.065,channel);
    const edge=Math.abs(x)-96.7,offset=Math.abs(z-roadZ(x));
    if(edge>-.8&&offset<11){
      const roof=smooth(.5,1.78,edge+offset*.18)*(1-smooth(4.2,10.8,offset));
      const bank=grade(x)+2.95+1.3*noise(x*.23,z*.19)+.31*edge;
      y=mix(y,Math.max(y,bank),roof);
    }
  }else{
    y=eastRoadCut(x,z,roadCut(x,z,lowlandHeight(x,z),lowlandHeight));
  }
  if(z< -9 && x> -98 && Math.abs(z+25)<22){
    const distance=Math.abs(z-creekZ(x)),width=creekWidth(x);
    const fade=smooth(-98,-93,x),level=waterLevel(x);
    // A glacial runnel has a submerged gravel thalweg, steep snow lips,
    // and a wider flood bench. Only its channel cuts through the highway.
    const bench=smooth(width+.35,width+4.1,distance);
    const bank=level+.35+.34*noise(x*.42,z*.38);
    const channel=mix(level-.52,bank,smooth(width*.67,width+.54,distance));
    y=mix(y,mix(channel,y,bench),fade);
  }

  if(z>5&&z<37)y*=facilityGrade(x,z);
  return y;
}
export function height(x,z){
  const y=ungroomedHeight(x,z);
  return x>46&&x<96&&z> -56&&z< -22?gradePiste(x,z,y):y;
}
export function footprint(x,z) {
  const u=x/111,v=z/63;
  return [x*(1-.108*Math.pow(Math.abs(v),3.8))+
    (noise(x*.09+1,z*.071)-.5)*2.0*Math.pow(Math.abs(u),4)*smooth(36,57,Math.abs(x)),
  z*(1-.127*Math.pow(Math.abs(u),4)*smooth(33,58,Math.abs(x)))+
    (noise(x*.069,z*.081)-.5)*2.25*Math.pow(Math.abs(v),5)*smooth(33,48,Math.abs(x))];
}
export function insideLand(x,z,padding=1.5){
  const mx=111*(1-.108*Math.pow(Math.abs(z/63),3.8))-padding;
  const mz=63*(1-.127*Math.pow(Math.abs(x/111),4))-padding;
  return Math.abs(x)<mx&&Math.abs(z)<mz&&!(Math.abs(x)<33&&z>=26);
}
function patchAxis(keys,step) {
  const vals=[keys[0]];
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1],b=keys[i],n=Math.ceil((b-a)/step);
    for(let j=1;j<=n;j++)vals.push(mix(a,b,j/n));
  }
  return vals;
}
function detailMap() {
  const N=256, data=new Uint8Array(N*N*4);
  const rand=randomSource(54150);
  // Periodic value noise pre-baked once. The red channel carries fissures at multiple scales.
  const arrays=[4,8,16,32,64].map(size=>({size,values:Float32Array.from({length:size*size},rand)}));
  const tnoise=(layer,x,y)=>{
    const {size,values}=arrays[layer], xx=x*size/N, yy=y*size/N;
    const i=Math.floor(xx),j=Math.floor(yy),u=smooth(0,1,xx-i),v=smooth(0,1,yy-j);
    const get=(a,b)=>values[((a%size+size)%size)+((b%size+size)%size)*size];
    return mix(mix(get(i,j),get(i+1,j),u),mix(get(i,j+1),get(i+1,j+1),u),v);
  };
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const v=0.37*tnoise(0,i,j)+.27*tnoise(1,i,j)+.17*tnoise(2,i,j)+.12*tnoise(3,i,j)+.07*tnoise(4,i,j);
    const a=(j*N+i)*4;
    data[a]=255*v; data[a+1]=255*tnoise(2,i,j); data[a+2]=255*(.4*tnoise(4,i,j)+.6*rand());data[a+3]=255;
  }
  const tex=new THREE.DataTexture(data,N,N);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
// A fitted pattern of fractured rock plates, pre-baked as a repeating texture.
// Channels carry albedo, relief and rough scree so cliff faces retain scale from any angle.
function rockTexture(){
  const size=256,data=new Uint8Array(size*size*4),rand=randomSource(245885);
  function cellField(u,v,cols,rows,seed){
    const x=u*cols,y=v*rows,ix=Math.floor(x),iy=Math.floor(y);
    let nearest=99,second=99,tint=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const a=((ix+i)%cols+cols)%cols,b=((iy+j)%rows+rows)%rows;
      const px=ix+i+.14+.72*hash(a+seed,b-16),py=iy+j+.14+.72*hash(a+7,b+seed);
      const d=(x-px)**2+(y-py)**2;
      if(d<nearest){second=nearest;nearest=d;tint=hash(a+seed,b+seed+13);}
      else if(d<second)second=d;
    }
    return [Math.sqrt(second)-Math.sqrt(nearest),tint];
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    let u=i/size,v=j/size;
    const undulation=.015*Math.sin(u*Math.PI*4+.7*Math.sin(v*6.28))+.011*Math.sin(v*12.566+u*6.283)+.003*Math.sin(v*31.415+u*50.265);
    const [crack,block]=cellField(u,v+undulation,7,15,39);
    const [fine,flake]=cellField(u+undulation,v-undulation*.4,22,26,119);
    const seam=1-smooth(.005,.10,crack), lip=1-smooth(.018,.13,Math.abs(crack-.16));
    const dust=rand(),value=.31+.27*block+.12*flake+.19*dust-.25*seam+.063*lip-.06*(1-smooth(.01,.10,fine));
    const k=(j*size+i)*4;data[k]=255*clamp(value,0,1);data[k+1]=255*(.32+.35*block+.15*flake-.21*seam+.09*lip);data[k+2]=dust*255;data[k+3]=255;
  }
  const tex=new THREE.DataTexture(data,size,size);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;tex.anisotropy=4;
  return tex;
}
function surfaceMaterial(tile,slabs,light) {
  const skiMap=skiAtlas();
  const mat = new THREE.MeshStandardMaterial({roughness:.90,metalness:0});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lightPhase=light.phase;
    shader.uniforms.valleyTime=light.clock;
    shader.uniforms.overcast=light.cloud;
    shader.uniforms.sunDir=light.sunDir;
    shader.uniforms.landGrain={value:tile};shader.uniforms.cliffSlabs={value:slabs};shader.uniforms.skiMask={value:skiMap};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 landPos; varying vec3 landNorm;').replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlandPos=position; landNorm=normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    uniform float lightPhase,valleyTime,overcast;
    uniform vec3 sunDir;
    uniform sampler2D landGrain; uniform sampler2D cliffSlabs;uniform sampler2D skiMask;
    varying vec3 landPos; varying vec3 landNorm;
    vec3 cliffSample(vec3 p,vec3 w){
      mat2 rake=mat2(.87,.49,-.49,.87);
      return texture2D(cliffSlabs,rake*p.zy).rgb*w.x
        +texture2D(cliffSlabs,rake*p.xz).rgb*w.y
        +texture2D(cliffSlabs,rake*p.xy).rgb*w.z;
    }`).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 n=normalize(landNorm),w=pow(abs(n),vec3(3.));
      w/=max(.001,w.x+w.y+w.z);
      vec2 uv=landPos.xz;
      vec3 macro=texture2D(landGrain,uv*.022+vec2(.11,.29)).rgb;
      vec3 fold=cliffSample(landPos*.155+macro.r*.065,w);
      vec3 fine=cliffSample(landPos*.42,w);
      vec2 diagonal=vec2(landPos.x*.087+landPos.z*.042+landPos.y*.039,landPos.y*.038-landPos.z*.059);
      vec3 deposits=texture2D(landGrain,diagonal+macro.r*.12).rgb;
      float ridgeMask=n.y+.09*n.x-.085*n.z+(deposits.g-.42)*.17+(macro.g-.46)*.26;
      float windSide=.042*n.x-.035*n.z;
      float snow=smoothstep(.35,.536,ridgeMask+windSide+(fold.r-.49)*.39+(fine.r-.5)*.083);
      // Wind strips the prow of a rib while its lee chute fills with drift.
      snow*=1.-.31*smoothstep(.41,.72,deposits.g)*(1.-smoothstep(.20,.44,n.y));
      float strata=texture2D(landGrain,vec2(landPos.x*.026+landPos.z*.012,landPos.y*.08+.033*landPos.x-.024*landPos.z)+macro.r*.16).g;
      float shade=clamp(.32*strata+fold.r*.6+.15*fine.r,0.,1.);
      vec3 stone=mix(vec3(.047,.052,.082),vec3(.305,.258,.246),shade);
      float cleavage=abs(fract((landPos.y+landPos.x*.43-landPos.z*.29)*1.1+macro.r*2.5+.48*deposits.r)-.5);
      stone*=.77+.31*smoothstep(.015,.095,cleavage)+.17*strata;
      stone*=.79+.31*fold.r+.17*fine.r;
      vec3 wind=texture2D(landGrain,vec2(uv.x+uv.y*.88,uv.y*.43-uv.x*.12)*.092+macro.r*.12).rgb;
      vec3 powder=mix(vec3(.67,.755,.84),vec3(.98,.987,.994),.28+.48*macro.r+.18*wind.g);
      vec2 pisteUv=(uv-vec2(46.,-55.))/vec2(49.,33.);
      vec3 trail=texture2D(skiMask,pisteUv).rgb;
      float inside=step(0.,min(pisteUv.x,pisteUv.y))*step(max(pisteUv.x,pisteUv.y),1.);
      float grooming=inside*trail.r*smoothstep(.14,.38,n.y);
      vec2 tang=trail.gb*2.-1.,across=vec2(-tang.y,tang.x);
      float line=dot(across,uv)*45.,cord=cos(line)*exp(-1.4*fwidth(line));
      float groomerPass=sin(dot(across,uv)*1.61+wind.g*.45);
      snow=mix(snow,1.,grooming);
      vec3 groomed=vec3(.825,.885,.926)*(.98+.025*cord+.033*wind.r+.034*groomerPass);
      powder=mix(powder,groomed*1.26,grooming);
      powder*=vec3(.958,.985,1.02)+vec3(.051,.025,.008)*smoothstep(.20,.75,n.x-.3*n.z);
      float shadeFacet=clamp(.79-.135*n.x-.07*n.z+.14*n.y,.48,1.);
      // Broad moving cloud shadows, wind-combed crust, and blue sky reflected
      // by the snow below the retreating band of direct light.
      float cloudCover=texture2D(landGrain,uv*.008-valleyTime*vec2(.0017,.00052)).r;
      float sunset=1.-abs(lightPhase-1.);
      float snowLine=15.+3.9*sin(uv.x*.081)+macro.g*3.7+2.2*sin(valleyTime*.036);
      float high=smoothstep(snowLine-9.,snowLine+13.,landPos.y);
      float shine=max(0.,dot(n,sunDir));
      float cloudShadow=smoothstep(.41,.68,cloudCover);
      float lee=1.-smoothstep(.18,.64,shine);
      powder*=.89+.12*macro.r+.073*wind.g;
      powder*=mix(vec3(1.),vec3(.53,.69,1.02),.78*lee);
      powder*=mix(vec3(1.),vec3(1.22,.89,.67),high*sunset*shine);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.72,1.04),sunset*(1.-high)*.95);
      diffuseColor.rgb*=1.-cloudShadow*(.19+.17*overcast);
      diffuseColor.rgb*=mix(stone,powder,snow)*mix(shadeFacet,1.,.19+.49*pow(max(n.y,0.),4.));
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float relief=(.027*fold.g+.006*fine.g)*mix(1.,.08,snow)+.0025*wind.g*snow+.00031*cord*grooming;
      vec3 dP=dFdx(-vViewPosition),dQ=dFdy(-vViewPosition);
      vec3 ps=cross(dQ,normal),pt=cross(normal,dP);
      float det=dot(dP,ps);
      normal=normalize(abs(det)*normal-sign(det)*(dFdx(relief)*ps+dFdy(relief)*pt));`);
  };
  return mat;
}
function meshFrom(scene,pos,indices,material,colors) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(indices);
  if(colors)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,material);
  mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);
  return mesh;
}
export function createTerrain(scene) {
  const xs=patchAxis([-111,-33,33,111],.57),zs=patchAxis([-64,26,63],.56);
  const pos=[],idx=[],nx=xs.length,nz=zs.length;
  for(const z of zs)for(const x of xs) {
    let [px,pz]=footprint(x,z);
    // A straight foundation opening meets the cutaway building exactly.
    px=mix(x,px,smooth(33,52,Math.abs(x)));
    pos.push(px,height(px,pz),pz);
  }
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    if(xs[i]>=-33&&xs[i+1]<=33&&zs[j]>=26)continue;
    const a=j*nx+i,b=a+1,c=a+nx,d=c+1;
    if((i+j)%2)idx.push(a,c,b,b,c,d);else idx.push(a,c,d,a,d,b);
  }
  const tile=detailMap(),slabs=rockTexture();
  const surface=meshFrom(scene,pos,idx,surfaceMaterial(tile,slabs,scene.userData.light));
  surface.name='Snow, cirques and exposed arêtes';
  const boundary=[],trenchWall=(x,z)=>[x,-4.65,z];
  const v=(i,j)=>pos.slice((j*nx+i)*3,(j*nx+i)*3+3);
  for(let i=0;i<nx;i++)boundary.push(v(i,0));
  for(let j=1;j<nz;j++)boundary.push(v(nx-1,j));
  for(let i=nx-2;i>=0;i--) {
    const pt=v(i,nz-1);if(xs[i]===33)boundary.push(pt,trenchWall(33,pt[2]));
    else if(xs[i]===-33)boundary.push(trenchWall(-33,pt[2]),pt);
    else boundary.push(xs[i]>-33&&xs[i]<33?trenchWall(pt[0],pt[2]):pt);
  }
  for(let j=nz-2;j>0;j--)boundary.push(v(0,j));
  // Natural fracture planes and a thin wind-lipped band of snow at the surface.
  const sidePos=[],sideCol=[],sideIndices=[];
  const horizons=[0,.011,.038,.076,.13,.195,.27,.31,.43,.49,.59,.68,.79,.86,.95,1];
  const facies=['#edf2f5','#b9c3c9','#53564b','#7f7460','#80786b','#675a51','#918474','#655f5a','#81756a','#746761','#8b8277','#665f62','#8a7a72','#685e61','#716973','#534f59'].map(c=>new THREE.Color(c));
  for(let k=0;k<boundary.length;k++){
    const [x,y,z]=boundary[k], ux=x/111,uz=z/64;
    const depth=-12.7-4.4*noise(x*.042,z*.049)-1.5*noise(x*.12,z*.12);
    for(let j=0;j<horizons.length;j++){
      const f=horizons[j],weather=noise(x*.14+j*.12,z*.16+j*.2);
      const plane=noise(x*.35+z*.065+j*.48,z*.32+x*.06+j*.36);
      const rupture=.71*plane+.93*Math.pow(1-Math.abs(2*weather-1),5);
      const shrink=(.25*f+1.7*f*f+((weather-.5)*1.9+rupture-.58)*Math.sin(Math.PI*f));
      const slip=1.1*Math.tanh(3.1*Math.sin(x*.10+z*.125+f*.8));
      const waviness=(1.4*Math.sin(.044*x+.103*z+f*1.7)+1.9*(noise(x*.052+f*.6,z*.052-f*.65)-.5)+slip)*Math.sin(Math.PI*f);
      sidePos.push(x-ux*shrink,mix(y,depth,f)+waviness,z-uz*shrink);
      const c=facies[j].clone().multiplyScalar((.73+.48*weather+.25*plane)*(1-.64*f));
      if(y< -1&&j<2)c.copy(facies[3]);
      sideCol.push(c.r,c.g,c.b);
      if(j===horizons.length-1)continue;
      const a=k*horizons.length+j,b=((k+1)%boundary.length)*horizons.length+j;
      sideIndices.push(a,b+1,b,a,a+1,b+1);
    }
  }
  const sideMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,side:THREE.DoubleSide});
  sideMaterial.onBeforeCompile=s=>{
    s.uniforms.landGrain={value:tile};s.uniforms.cutStone={value:slabs};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 stonePos;').replace('#include <begin_vertex>','#include <begin_vertex>\nstonePos=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 stonePos; uniform sampler2D landGrain; uniform sampler2D cutStone;')
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=vec2(stonePos.x+stonePos.z*.84,stonePos.y);
      vec3 grain=texture2D(landGrain,q*vec2(.093,.235)).rgb;
      float bedding=sin(q.y*6.15+q.x*.39+grain.g*4.8);
      float rift=1.-smoothstep(.055,.18,abs(sin(q.x*.99+q.y*.275+grain.r*6.)));
      vec3 plates=texture2D(cutStone,vec2(q.x*.14,q.y*.19+q.x*.028)+grain.r*.05).rgb;
      float vein=(1.-smoothstep(.006,.039,abs(fract(q.x*.13-q.y*.115+grain.r*.22)-.5)))*smoothstep(.4,.7,plates.r);
      diffuseColor.rgb*=.74+grain.r*.37+grain.b*.09+.40*plates.r+.071*bedding-rift*.22;
      diffuseColor.rgb+=vec3(.07,.064,.057)*vein;
      diffuseColor.rgb*=mix(vec3(.46,.58,.86),vec3(1.),smoothstep(-12.,2.,stonePos.y));`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float r=.042*plates.g+.014*grain.g+.006*bedding-.009*rift;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);float det=dot(dx,a);
      normal=normalize(abs(det)*normal-sign(det)*(dFdx(r)*a+dFdy(r)*b));`);
  };
  sectionDetail(scene,boundary,sidePos,horizons.length,randomSource);
  const floorCenter=sidePos.length/3;sidePos.push(0,-16.9,0);sideCol.push(.09,.094,.10);
  for(let i=0;i<boundary.length;i++){
    const last=horizons.length-1;
    sideIndices.push(floorCenter,i*horizons.length+last,((i+1)%boundary.length)*horizons.length+last);
  }
  meshFrom(scene,sidePos,sideIndices,sideMaterial,sideCol).name='Exposed geological strata';
  const cutPos=[],cutIdx=[],cutCol=[];
  function quad(a,b,c,d,col){
    const off=cutPos.length/3;cutPos.push(...a,...b,...c,...d);
    for(let n=0;n<4;n++)cutCol.push(col.r,col.g,col.b);
    cutIdx.push(off,off+1,off+2,off,off+2,off+3);
  }
  const gravel=new THREE.Color('#515859');
  // The visible apron at the bottom of the terminal cross section.
  for(let x=-33;x<33;x+=1)for(let z=46;z<63;z+=1){
    const c=gravel.clone().multiplyScalar(.75+.4*noise(x*.2,z*.2));
    quad([x,-4.65,z],[x,-4.65,z+1],[x+1,-4.65,z+1],[x+1,-4.65,z],c);
  }
  for(const s of [-1,1]){
    for(let z=26;z<63;z+=1)quad([s*33,0,z],[s*33,0,z+1],[s*33,-4.65,z+1],[s*33,-4.65,z],gravel);
  }
  const backfill=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.97,side:THREE.DoubleSide});
  backfill.onBeforeCompile=s=>{
    s.uniforms.landGrain={value:tile};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lotPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nlotPos=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 lotPos; uniform sampler2D landGrain;').replace('#include <color_fragment>',`#include <color_fragment>
      vec3 soil=texture2D(landGrain,(lotPos.xz+vec2(.43,.61)*lotPos.y)*.29).rgb;
      diffuseColor.rgb*=.56+.44*soil.g+.46*soil.b;`);
  };
  meshFrom(scene,cutPos,cutIdx,backfill,cutCol).name='Excavated terminal foundations';
  return surface.material;
}
