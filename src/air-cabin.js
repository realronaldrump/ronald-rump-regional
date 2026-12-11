import * as T from 'three';
import {Parts,ruggedMat,paintMat} from './air-mesh.js';

const fabrics=['#3a4c56','#495e68','#58697b','#5e5051','#395152'];
const coats=['#924d3f','#aa8a5e','#687576','#51615f','#60536b','#3c5065'];
const skin=['#b3856c','#a87660','#c99a7e','#916b53','#d6ac90'];

// A second mesh carries glazing only over the apertures punched in the outer skin.
// The seats, sidewalls, cockpit and lighting are shared geometry below the glazing.
export function cabinInterior(shell,mask,livery,surface) {
  const interior=new T.Group();interior.name='Flight deck, galley and passenger cabin';shell.add(interior);
  const glaze=new T.MeshPhysicalMaterial({color:0x708ca7,transparent:true,opacity:.39,metalness:.32,roughness:.14,
    clearcoat:1,clearcoatRoughness:.10,side:T.FrontSide,depthWrite:false,envMapIntensity:1.12});
  glaze.onBeforeCompile=s=>{
    s.uniforms.windowMask={value:mask};
    s.uniforms.cabinLights={value:shell.material.emissiveMap};
    s.vertexShader='varying vec2 windshieldUv;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nwindshieldUv=uv;');
    s.fragmentShader='uniform sampler2D windowMask,cabinLights;varying vec2 windshieldUv;\n'+s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(texture2D(windowMask,windshieldUv).r>.55)discard;');
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=texture2D(cabinLights,windshieldUv).rgb*2.45;`);
  };
  const windows=new T.Mesh(shell.geometry,glaze);windows.renderOrder=1;interior.add(windows);
  const cabin=new Parts(),glints=new Parts(),dials=new Parts();
  const row0=-4.1, rowCount=livery.type.includes('190')?25:23;
  for(let j=0;j<rowCount;j++){
    const x=row0+j*(7.66/(rowCount-1));
    for(const side of [-1,1]){
      for(const index of [0,1]){
        const z=side*(.215+.27*index),shade=fabrics[(j+index)%fabrics.length];
        cabin.box('#38444a',x-.012,1.654,z,.22,.07,.215);
        cabin.box(shade,x-.094,1.851,z,.049,.34,.225,0,0,-.10);
        cabin.box('#a2a5a2',x-.105,2.006,z,.05,.064,.171);
        if(index===1&&(j*7+side+4)%6!==0){
          const n=(j*7+side+4)%5;
          cabin.ball(coats[(j+side+6)%6],x+.025,1.86,z,.092,.156,.089);
          cabin.ball(skin[n],x+.045,2.026,z,.069,.083,.064);
          cabin.ball(['#4e3c32','#65503c','#332f2c'][j%3],x+.034,2.075,z,.066,.038,.062);
        }
      }
    }
  }
  cabin.box('#887c68',-.21,1.53,0,8.22,.048,1.23);
  for(const s of [-1,1]){
    cabin.box('#c8b394',-.14,2.18,s*.392,8.04,.11,.21);
    glints.box('#ffe3aa',-.14,2.145,s*.484,8.0,.018,.012);
    cabin.box('#b6aa95',4.17,1.75,s*.36,.075,.55,.27);
  }
  cabin.box('#b6a997',4.51,1.88,0,.07,.55,.85);
  cabin.box('#303b42',5.03,1.82,0,.38,.21,.73,0,0,-.10);
  cabin.box('#535b5f',5.19,1.884,0,.30,.069,.71,0,0,-.19);
  cabin.box('#414a51',4.82,1.778,0,.50,.13,.17);
  for(let i=0;i<5;i++){
    const z=-.31+.155*i;
    cabin.box('#263a46',4.97,1.937,z,.027,.104,.125,0,0,-.12);
    dials.box(i%2?'#80afba':'#76b7b2',4.954,1.949,z,.006,.057,.090,0,0,-.12);
    for(let k=0;k<3;k++)dials.box('#d4b587',4.949,1.917,z+(k-1)*.026,.005,.012,.013);
  }
  for(const s of [-1,1]){
    const z=s*.29;
    cabin.box('#58616a',4.66,1.775,z,.29,.095,.24);
    cabin.box('#667482',4.52,1.96,z,.072,.30,.24,0,0,-.12);
    cabin.ball('#344758',4.69,1.919,z,.115,.145,.114);
    cabin.ball('#bd957f',4.737,2.074,z,.066,.079,.068);
    cabin.ball('#54473e',4.726,2.115,z,.064,.042,.068);
    for(const q of [-1,1]){
      cabin.ball('#38434a',4.724,2.079,z+q*.066,.037,.041,.014);
      cabin.rod('#d8ae90',[4.78,1.965,z+q*.077],[4.91,1.949,z+q*.065],.027);
    }
    cabin.rod('#39434b',[4.90,1.935,z-.075],[4.90,1.935,z+.075],.015);
    for(const a of [.20,.88,1.36]){
      const pos=surface(5.04,a*s,-.03);glints.ball('#948e7d',...pos,.008,.008,.008);
    }
  }
  const cabinFabric=ruggedMat.clone();cabinFabric.emissive.set('#74471f');cabinFabric.emissiveIntensity=.29;
  const c=cabin.finish(cabinFabric);c.castShadow=false;interior.add(c);
  const lightMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  for(const p of [glints,dials]){
    const m=p.finish(lightMaterial);m.castShadow=m.receiveShadow=false;interior.add(m);
  }
  const p=new Parts();
  // Crown seams, pressure relief ports and aerials below the centerline.
  for(const side of [-1,1]){
    for(const [x,a] of [[-5.14,1.83],[-5.05,1.81],[-4.92,1.83],[3.7,1.76],[3.80,1.76]]){
      const [xx,y,z]=surface(x,a*side,.003);p.ball('#73828a',xx,y,z,.018,.009,.007);
    }
    for(let j=0;j<16;j++) {
      const [xx,y,z]=surface(-5.17+j*.14,2.0*side,.004);
      p.rod('#82909a',[xx-.016,y,z],[xx+.016,y,z],.006);
    }
  }
  const outer=p.finish(paintMat);outer.castShadow=false;interior.add(outer);
  return (distance)=>{
    const close=distance<48;
    interior.visible=close;
    shell.userData.apertures.value=close?1:0;
  };
}
