import * as T from 'three';
import {Parts,paintMat,ruggedMat,wheel} from './air-mesh.js';
import {serviceRibbons} from './pavement-layout.js';

// Both the yard exit and threshold turning pad are built along the driven route.
// The ribbon sits below the main runway so markings and inset lights stay legible.
export function buildSnowServiceRoad(root) {
  const geoParts=[],idx=[],colors=[];
  const add=(x,z)=>{geoParts.push(x,.044,z);const n=Math.sin(x*15.7+z*4.3)*.005;
    colors.push(.072+n,.086+n,.093+n);};
  function ribbon(points,halfWidth){
    const offset=geoParts.length/3;
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
      add(x+halfWidth*nx,z+halfWidth*nz);add(x-halfWidth*nx,z-halfWidth*nz);
      if(i){const h=offset+i*2;idx.push(h-2,h,h-1,h-1,h,h+1);}
    }
  }
  for(const {path,halfWidth} of serviceRibbons)ribbon(path,halfWidth);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(geoParts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.81}));m.name='Runway maintenance access and threshold turn pads';m.receiveShadow=true;root.add(m);

}
function gearwheel(group,x,z,r,hub='#a4aaa8'){
  const parts=new Parts();wheel(parts,0,0,0,r,r*.55);
  for(let n=0;n<7;n++){const a=n*Math.PI*2/7;parts.tire(hub,r*.33*Math.cos(a),r*.33*Math.sin(a),Math.sign(z)*r*.29,r*.047,.02);}
  const mesh=parts.finish(ruggedMat);mesh.position.set(x,r,z);group.add(mesh);return mesh;
}
function lamp(x,y,group){const mesh=new T.Mesh(new T.CylinderGeometry(.065,.084,.11,14),new T.MeshBasicMaterial({color:'#ffad45'}));
  mesh.position.set(x,y,0);group.add(mesh);return mesh;}
export function makeBroom() {
  const group=new T.Group(),p=new Parts(),brush=new Parts(),orange='#c68936',grey='#445052';
  group.name='Runway rotary broom 12';
  p.box(grey,0,.40,0,2.68,.16,.71);
  p.box(orange,-.67,.78,0,1.30,.72,.97);p.box('#9b9c8a',-.67,1.157,0,1.30,.055,1.01);
  for(let j=0;j<13;j++){p.box('#4d5552',-.67-.47+j*.075,.87,.493,.038,.33,.023);p.box('#454e50',-1.331,.74,-.36+j*.06,.025,.26,.033);}
  p.box(orange,.49,.72,0,.77,.48,1.04);p.box('#506573',.50,1.22,0,.84,.51,.98);
  p.box('#d2d1b6',.50,1.51,0,.96,.085,1.09);
  for(const s of [-1,1]){
    p.rod(orange,[.91,.95,s*.48],[.83,1.48,s*.48],.029);p.rod(orange,[.10,.95,s*.48],[.10,1.48,s*.48],.028);
    p.box('#a4b1a9',.45,1.02,s*.506,.54,.033,.025);
    p.rod('#393f41',[.9,1.18,s*.42],[.93,1.39,s*.14],.01);
    p.box('#7d8b88',.62,1.22,s*.64,.061,.16,.09);p.rod(grey,[.63,1.22,s*.47],[.63,1.22,s*.64],.022);
    p.box('#ece5be',.904,.79,s*.39,.033,.12,.14);
    p.box('#985341',-1.34,.63,s*.38,.039,.087,.135);
    p.box('#b8b4a0',-.1,.50,s*.53,.66,.069,.173);
  }
  p.rod('#89979a',[-1.02,.96,-.33],[-1.02,1.62,-.33],.039);
  // Open gauge wheels, helical bristle banks, torque shaft and curved guard.
  const axleX=1.34,axleY=.265,width=3.24;
  brush.tire('#424749',0,0,0,.238,width);
  for(let n=0;n<49;n++){const z=-width/2+.033+n*width/49;
    brush.tire(n%4?'#827a67':'#b2a07d',0,0,z,.257,.047);
    const a=n*.66;brush.rod('#c7a67d',[.215*Math.cos(a),.215*Math.sin(a),z],[.251*Math.cos(a+.22),.251*Math.sin(a+.22),z+.045],.027);
  }
  const brushMesh=brush.finish(ruggedMat);brushMesh.position.set(axleX,axleY,0);group.add(brushMesh);
  const hood=new Parts();
  for(let i=0;i<9;i++){const v0=.12+i*.20,v1=v0+.20;
    const vertex=(a,s)=>[axleX+.299*Math.cos(a),axleY+.303*Math.sin(a),s*1.66];
    hood.poly('#bd913c',[vertex(v0,-1),vertex(v1,-1),vertex(v1,1),vertex(v0,1)]);
  }
  for(const s of [-1,1]){
    hood.rod(grey,[.86,.55,s*.33],[axleX,.32,s*1.38],.052);
    hood.rod('#9eaaa9',[.82,.64,s*.33],[1.29,.47,s*.98],.029);
  }
  const brushHood=hood.finish(paintMat);group.add(brushHood);
  group.add(p.finish(paintMat));
  const wheels=[];for(const x of [-.83,.67])for(const z of [-.48,.48])wheels.push(gearwheel(group,x,z,.30));
  return {group,wheels,roller:brushMesh,hood:brushHood,lamp:lamp(.50,1.62,group),r:.30};
}
export function makeInspector() {
  const group=new T.Group(),p=new Parts(),white='#d7d8c7',body='#c0a65b',blue='#58707a';
  group.name='Airfield condition inspection pickup';
  p.box('#475252',0,.29,0,2.05,.13,.59);p.box(white,.11,.51,0,1.99,.37,.82);
  p.box(body,0,.50,.414,1.73,.11,.02);p.box(body,0,.50,-.414,1.73,.11,.02);
  p.box(white,.71,.72,0,.71,.16,.81);p.box(blue,.055,.841,0,.73,.33,.78);p.box(white,.045,1.032,0,.82,.059,.84);
  for(const s of [-1,1]){
    p.rod(white,[.46,.71,s*.38],[.37,1.009,s*.38],.025);p.rod(white,[-.35,.72,s*.38],[-.34,1.005,s*.38],.024);
    p.box(white,-.70,.753,s*.366,.61,.17,.104);p.box('#5e6b6e',-.70,.66,0,.57,.045,.61);
    p.box('#f0e6bd',1.11,.603,s*.299,.039,.092,.145);p.box('#ad4e3d',-.909,.58,s*.333,.034,.114,.094);
    p.box('#596769',.28,.84,s*.454,.087,.079,.093);p.box('#81908e',.004,.652,s*.419,.105,.022,.025);
    for(let j=0;j<4;j++)p.box(j%2?'#c18544':'#c8c8a9',-.929,.54,-.29+j*.16,.018,.10,.126,0,0,.27);
  }
  p.box('#7e8985',1.12,.414,0,.083,.084,.90);p.box('#8d9690',-.94,.395,0,.063,.081,.85);
  p.rod('#586468',[-.14,1.04,-.25],[-.14,1.42,-.26],.008);
  group.add(p.finish(paintMat));const wheels=[];for(const x of [-.65,.67])for(const z of [-.39,.39])wheels.push(gearwheel(group,x,z,.212));
  return {group,wheels,lamp:lamp(.03,1.124,group),r:.212};
}
export function snowDischarge(group,x,width,isBrush){
  const positions=[],seeds=[];
  for(let i=0;i<72;i++){positions.push(0,0,0);seeds.push((i*.381966+0.17)%1,(i*.618033+.44)%1,(i*.754878+.25)%1);}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},scale:{value:1},load:{value:0},brush:{value:isBrush?1:0},width:{value:width},origin:{value:x}},
    vertexShader:`attribute vec3 seed;uniform float time,scale,load,width,origin,brush;varying float opacity;void main(){
      float life=fract(time*(1.15+seed.z*.70)+seed.x),v=life*(1.-life);
      vec3 p=vec3(origin-.12-2.15*life+seed.x*.31,.14+v*(1.4+seed.y*1.75),width*(.12+.75*seed.y)+life*(.65+.77*seed.z));
      p.x-=brush*.47*life;p.y+=brush*.3*v;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((.09+.47*life)*scale/max(1.,-mv.z),1.,36.);
      opacity=load*(1.-life)*(.21+.29*seed.z)*smoothstep(0.,.12,life);}`,
    fragmentShader:`varying float opacity;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.71,.78,.82,opacity*(1.-smoothstep(.18,1.,r)));}`});
  const snow=new T.Points(geometry,mat);snow.frustumCulled=false;snow.renderOrder=1;group.add(snow);snow.visible=false;
  return (time,load)=>{snow.visible=load>.005;mat.uniforms.time.value=time;mat.uniforms.scale.value=document.querySelector('#scene')?.height||800;mat.uniforms.load.value=load;};
}
