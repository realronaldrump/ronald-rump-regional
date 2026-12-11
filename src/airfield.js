import * as T from 'three';
import {createPavementLayout,asphaltMask} from './pavement-layout.js';
import {weatherAt} from './weather-model.js';
import {makeFieldSignals} from './field-signals.js';
import {taxiLaneZ,gateRadius} from './flight-plan.js';
import {addPavementReflection} from './wet-pavement.js';

function randomSource(seed) {
  return () => {seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296;};
}
const rnd = randomSource(4601);
const W = 4096, scale = W / 200, H = Math.round(44 * scale);
function paveTexture(layout) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const surface = c.createImageData(W, H);
  for(let j=0;j<H;j++) {
    const z=j/scale-11;
    for(let i=0;i<W;i++) {
      const k=(j*W+i)*4, x=i/scale-100;
      const apron=z>8 && Math.abs(x)<45;
      const grain=(rnd()-.5)*14 + 1.5*Math.sin(x*1.3+Math.sin(z*.8));
      const slush = Math.max(0,Math.sin(z*1.6+.45*Math.sin(x*.16))-.68)*8;
      const v = (apron?81:56) + grain + slush + 2.1*Math.sin(x*.39+Math.cos(z*1.4));
      surface.data[k]=v; surface.data[k+1]=v+4; surface.data[k+2]=v+(apron?7:11); surface.data[k+3]=255;
    }
  }
  c.putImageData(surface,0,0);
  c.setTransform(scale,0,0,scale,100*scale,11*scale);
  function stroke(points, color, width, dash=[]) {
    c.beginPath(); points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));
    c.lineWidth=width; c.strokeStyle=color; c.setLineDash(dash); c.stroke(); c.setLineDash([]);
  }
  const mask=asphaltMask(W,H,scale,layout);
  // Concrete joints, drainage, and tire wear are cropped to the unified surface below.
  for(let x=-44;x<45;x+=3.1) stroke([[x,9],[x,30]],'#484c50',.039);
  for(let z=11;z<30;z+=3.5) stroke([[-44,z],[44,z]],'#42474d',.044);
  for(let n=0;n<1400;n++){
    const x=rnd()*196-98,z=rnd()*41-9,extent=.2+rnd()*7;
    stroke([[x,z],[x+extent,z+(rnd()-.5)*.085]],rnd()>.5?'rgba(181,198,208,.13)':'rgba(9,19,28,.14)',.027+rnd()*.09);
  }
  for(let n=0;n<505;n++){
    const side=rnd()>.5?1:-1, s=rnd(), track=side*(.4+rnd()*.63)-3;
    const x=s>.48?-69+rnd()*33:35+rnd()*29;
    stroke([[x,track],[x+1+rnd()*8,track+(rnd()-.5)*.12]],'rgba(9,13,17,.12)',.044+rnd()*.15);
  }
  const white='#d4d4c5', yellow='#cda852';
  for(const gate of [0,25]){c.beginPath();c.arc(gate-7.55,4.55,7.55,-Math.PI/2,0);c.lineTo(gate,18);c.strokeStyle=yellow;c.lineWidth=.095;c.stroke();}
  for(const connector of layout.mapped)stroke(connector.path,yellow,.075);
  stroke(layout.parallel,yellow,.10);
  for (const [x,start,end] of [[67,-Math.PI/2,Math.PI/2],[-79,Math.PI/2,3*Math.PI/2]]) {
    c.beginPath();c.arc(x,2,5,start,end);c.strokeStyle=yellow;c.lineWidth=.115;c.stroke();
    const hold=x+(x>0?4.9:-4.9);
    for(let j=0;j<4;j++){
      const z=2.8+j*.155;
      stroke([[hold-1.62,z],[hold+1.62,z]],yellow,.087,j<2?[.29,.24]:[]);
    }
  }
  [-25,0,25].forEach((x,i)=>{
    c.beginPath();c.moveTo(x+gateRadius,12-gateRadius);c.arc(x+gateRadius,12,gateRadius,-Math.PI/2,-Math.PI,true);
    c.lineTo(x,22);c.strokeStyle=yellow;c.lineWidth=.10;c.stroke();
    c.beginPath();c.arc(x-gateRadius,12,gateRadius,-Math.PI/2,0);c.strokeStyle=yellow;c.lineWidth=.10;c.stroke();
    stroke([[x-.75,21.5],[x+.75,21.5]],yellow,.14);
    stroke([[x-6.2,12.4],[x-6.2,23.9],[x+6.2,23.9],[x+6.2,12.4]],'#bb7463',.10);
    c.fillStyle=yellow;c.fillRect(x-1.3,11.15,2.6,1.28);c.fillStyle='#45423b';
    c.font='bold .91px Arial';c.textAlign='center';c.fillText('A'+(i+1),x,12.08);
    for(let k=0;k<15;k++){
      c.beginPath();c.moveTo(x+(rnd()-.5)*1.25,21);
      c.bezierCurveTo(x+1,18,x+2,13,x+5+rnd()*3,11.8);
      c.strokeStyle='rgba(29,32,35,.15)';c.lineWidth=.07;c.stroke();
    }
  });
  for(const z of [24.55,26.65]) stroke([[-43,z],[43,z]],white,.08);
  stroke([[-43,25.6],[43,25.6]],white,.065,[.8,.7]);
  c.fillStyle='#d9d5bc'; for(let x=-36;x<-33;x+=.43)c.fillRect(x,24.55,.22,2.1);
  // Low amber apron luminaires reflect in the refrozen service road.
  for(const x of [-39,-12,13,40]){
    c.save();c.translate(x,24.2);c.scale(5.0,3.8);
    const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(238,180,94,.36)');g.addColorStop(1,'rgba(240,162,77,0)');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // Give runway markings priority at every lead-on/lead-off intersection.
  [-6.26,.26].forEach(z=>stroke([[-91,z],[91,z]],white,.095));
  stroke([[-77,-3],[77,-3]],white,.135,[2.9,2.8]);
  for(const dir of [-1,1]){
    const x=dir*89.5;
    for(let j=0;j<10;j++){ if(j===4 || j===5) continue;
      c.fillStyle=white; c.fillRect(x-(dir>0?3.1:0),-5.79+j*.58,3.1,.30);
    }
    c.save();c.translate(dir*83.1,-3);c.rotate(dir<0?Math.PI*.5:-Math.PI*.5);c.scale(.9,1.35);
    c.fillStyle=white;c.textAlign='center';c.textBaseline='middle';c.font='bold 2.4px Arial';c.fillText(dir<0?'15':'33',0,0);c.restore();
    for(const side of [-1,1]){
      c.fillRect(dir*65-1.5,-3+side*1.62-.34,3.7,.68);
      for(let k=0;k<3;k++){
        c.fillRect(dir*52-1.1,-3+side*(1.38+k*.37),2.2,.16);
      }
    }
  }
  c.setTransform(1,0,0,1,0,0);
  c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
function haloMap() {
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),a=g.createRadialGradient(32,32,0,32,32,32);
  a.addColorStop(0,'rgba(255,255,255,1)');a.addColorStop(.18,'rgba(255,255,255,.98)');
  a.addColorStop(.36,'rgba(255,255,255,.28)');a.addColorStop(.65,'rgba(255,255,255,.035)');
  a.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=a;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
export function createAirfield(scene,connectors=[],lights) {
  const layout=createPavementLayout(connectors);
  const gp=new T.Group();gp.name='Pavement, approach and field lighting';scene.add(gp);
  const mat=new T.MeshPhysicalMaterial({map:paveTexture(layout),alphaTest:.35,roughness:.54,metalness:.11,clearcoat:.28,clearcoatRoughness:.38});
  const runway=new T.Mesh(new T.PlaneGeometry(200,H/scale),mat);
  runway.rotation.x=-Math.PI/2;runway.position.set(0,.081,11);runway.receiveShadow=true;gp.add(runway);const surfaceWeather=addPavementReflection(runway);
  const all=[], glow=haloMap(), white=new T.Color('#ffefd5'),blue=new T.Color('#3487ff'),green=new T.Color('#64edac'),red=new T.Color('#ff5946');
  const lamp=(x,y,z,color,size=1,seq=-1)=>all.push({x,y,z,color,size,seq});
  for(let x=-90;x<=90;x+=4){
    for(const z of [-6.73,.73])if(!layout.opening(x,z,.14))lamp(x,.2,z,x>56?new T.Color('#ffd280'):white,1.04);
  }
  for(let x=-77;x<79;x+=5.1)lamp(x,.13,-3,x>54?red:white,.56);
  for(let x=-82;x<=layout.parallelEnd;x+=5.3){
    const z=taxiLaneZ(x);
    if(!layout.opening(x,z-1.96,.14))lamp(x,.19,z-1.96,blue,.85);
    if(Math.abs(x)>44&&!layout.opening(x,z+1.98,.14))lamp(x,.19,z+1.98,blue,.85);
  }
  for(const x of [-91.2,91.2]) for(let j=-4;j<5;j++)lamp(x,.15,-3+j*.68,x<0?green:red,.84);
  for(let i=0;i<6;i++) {
    const x=-97.1-i*1.9;
    for(let j=-1;j<=1;j++)lamp(x,.32,-3+j*.45,white,.78,i);
    if(i===4) for(const j of [-4,-3,-2,2,3,4])lamp(x,.32,-3+j*.45,white,.8);
  }
  const signals=makeFieldSignals(scene,glow,layout.parallelEnd);
  const geo=new T.BufferGeometry();const positions=[],colors=[],sizes=[],sequence=[];
  for(const p of all){positions.push(p.x,p.y,p.z);colors.push(p.color.r,p.color.g,p.color.b);sizes.push(p.size);sequence.push(p.seq);}
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('aSize',new T.Float32BufferAttribute(sizes,1));geo.setAttribute('aSeq',new T.Float32BufferAttribute(sequence,1));
  const lightMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,uniforms:{uTime:{value:0},uHeight:{value:850},uShortFinal:{value:0},map:{value:glow}},
    vertexShader:`attribute float aSize; attribute float aSeq; uniform float uHeight,uTime,uShortFinal; varying vec3 tint; void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float seq=aSeq<0.?1.:.45+uShortFinal*(1.-smoothstep(.02,.14,abs(fract(uTime*1.82+aSeq/6.)-.53)))*2.6;tint=color*seq;gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*1.05*uHeight/max(4.,-mv.z)+2.9*aSize,2.7,41.);}`,
    fragmentShader:`uniform sampler2D map;varying vec3 tint;void main(){float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(tint*2.1,a);}`});
  const lamps=new T.Points(geo,lightMat);gp.add(lamps);
  const steel=new T.MeshStandardMaterial({color:0x57616b,metalness:.62,roughness:.39}),lampBack=new T.MeshStandardMaterial({color:0x343d46,metalness:.7,roughness:.33});
  function add(geo,m,x,y,z){const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);gp.add(obj);return obj;}
  function fieldSign(x,z,txt,mandatory=false){
    const c=document.createElement('canvas');c.width=256;c.height=92;const g=c.getContext('2d');g.fillStyle=mandatory?'#a6312c':'#25272b';g.fillRect(0,0,256,92);g.strokeStyle=mandatory?'#ddd5b3':'#e6c367';g.lineWidth=5;g.strokeRect(6,6,244,80);g.fillStyle=mandatory?'#ffefd2':'#ffdc66';g.font='bold 59px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,128,47);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    add(new T.BoxGeometry(1.85,.68,.22),lampBack,x,.5,z);add(new T.PlaneGeometry(1.78,.60),new T.MeshBasicMaterial({map:tex}),x,.5,z+.115);
  }
  for(const turn of layout.turns.slice(0,2)){
    const site=layout.signSite(turn.path);if(site)fieldSign(...site,'15–33',true);
  }
  fieldSign(-30,9.45,'A1 ↗');fieldSign(30,9.45,'A3 ↖');
  for(const connector of layout.mapped){
    const site=layout.signSite(connector.path);
    if(site)fieldSign(...site,connector.name);
  }
  const emit=new T.MeshBasicMaterial({color:new T.Color(3.3,2.1,.92)});

  for(const x of [-39,-12,13,40]){
    const z=24.3;
    add(new T.CylinderGeometry(.065,.13,5.5,9),steel,x,2.78,z);
    add(new T.BoxGeometry(1.46,.13,.19),steel,x,5.55,z);
    for(const dx of [-.52,.52]){
      const hood=add(new T.BoxGeometry(.53,.22,.43),lampBack,x+dx,5.53,z-.15);hood.rotation.x=-.18;
      const lens=add(new T.BoxGeometry(.43,.05,.35),emit,x+dx,5.43,z-.20);lens.rotation.x=-.25;
    }
    lights?.lens(x,5.42,z-.40,'#ffd394',2.75,2.65);
    lights?.spill(x,.101,z-4.8,15.4,15.7,'#ffad5b',.35);
  }
  const pole=add(new T.CylinderGeometry(.046,.08,3.5,10),steel,54,1.78,-9.3);
  const sock=new T.Group();sock.position.set(pole.position.x,3.43,pole.position.z);gp.add(sock);
  const hoops=11,rings=18,sleevePositions=new Float32Array(hoops*(rings+1)*3),indices=[],uv=[];
  for(let h=0;h<hoops;h++)for(let j=0;j<=rings;j++){
    uv.push(h/(hoops-1),j/rings);
    if(h<hoops-1&&j<rings){const a=h*(rings+1)+j;indices.push(a,a+1,a+rings+1,a+1,a+rings+2,a+rings+1);}
  }
  const stripeCanvas=document.createElement('canvas');stripeCanvas.width=250;stripeCanvas.height=64;
  const brush=stripeCanvas.getContext('2d');
  for(let i=0;i<5;i++){brush.fillStyle=i%2?'#e8e3d3':'#e17243';brush.fillRect(i*50,0,50,64);
    brush.fillStyle=i%2?'#cbc7b9':'#c66841';brush.fillRect(i*50+1,0,1.5,64);}
  brush.fillStyle='#ab916d';brush.fillRect(0,1,250,1);
  const stripes=new T.CanvasTexture(stripeCanvas);stripes.colorSpace=T.SRGBColorSpace;
  const fabric=new T.BufferGeometry(),po=new T.BufferAttribute(sleevePositions,3);po.setUsage(T.DynamicDrawUsage);
  fabric.setAttribute('position',po);fabric.setAttribute('uv',new T.Float32BufferAttribute(uv,2));fabric.setIndex(indices);
  fabric.boundingSphere=new T.Sphere(new T.Vector3(.78,0,0),1.32);
  const sleeve=new T.Mesh(fabric,new T.MeshStandardMaterial({map:stripes,side:T.DoubleSide,roughness:.87}));sock.add(sleeve);
  let lastPose=-Infinity;
  return {layout,pavementMaterial:mat,update(t,flights,height,camera,winter,live){
    const clock=Number.isFinite(live?.time)?live.time:t;
    signals(clock,camera,height);surfaceWeather.update(t,winter);
    if(Math.abs(clock-lastPose)>.065){
      const observed=live?.observation;
      const mph=live?(Number.isFinite(observed?.windKt)?observed.windKt*1.150779:0):weatherAt(t,54,-9.3).windMph;
      let yaw;
      if(live){
        if(Number.isFinite(observed?.windDirDeg)){
          const a=observed.windDirDeg*Math.PI/180,east=-Math.sin(a),south=Math.cos(a);
          // The authored runway points along surveyed 15, so real wind
          // components are first expressed along and left of this actual axis.
          yaw=Math.atan2(-(.938*east-.346*south),.346*east+.938*south);
        }else if(observed?.windVariable)yaw=.57*Math.sin(clock*.10)+.29*Math.cos(clock*.17);
      }else{
        const a=weatherAt(t,54,-9.3).windFromDegrees*Math.PI/180;
        yaw=Math.atan2(-Math.cos(a),-Math.sin(a));
      }
      if(Number.isFinite(yaw))sock.rotation.y=yaw;
      const tension=T.MathUtils.clamp(mph/17,.04,1);
      for(let h=0;h<hoops;h++){
        const u=h/(hoops-1),wave=Math.sin(clock*(3.4+tension)+u*9.4);
        const x=u*(1.07+.58*tension),y=-u*u*(1.-tension)*.72+.057*wave*u*u;
        const z=u*u*.077*Math.sin(clock*2.56-u*7.9);
        const r=.235-.146*u;
        for(let j=0;j<=rings;j++){
          const a=j*2*Math.PI/rings;po.setXYZ(h*(rings+1)+j,x,y+r*Math.cos(a),z+r*Math.sin(a));
        }
      }
      po.needsUpdate=true;fabric.computeVertexNormals();lastPose=clock;
    }
    lightMat.uniforms.uTime.value=clock;lightMat.uniforms.uHeight.value=height;
    lightMat.uniforms.uShortFinal.value=flights.some(f=>/approach|final|landing/i.test(f.phase))?1:.2;
  }};
}
