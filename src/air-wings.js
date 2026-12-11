import * as T from 'three';
import {wingPowder} from './deicing-history.js';
import {Parts,paintMat} from './air-mesh.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const wing=[[.46,1.06,-2.77,1.043,.25],[1.75,.62,-2.72,1.15,.202],[2.82,.01,-2.70,1.28,.151],[4.70,-1.05,-2.79,1.50,.084],[5.83,-1.76,-2.68,1.71,.056]];
function section(z){
  let k=1;while(k<wing.length-1&&z>wing[k][0])k++;
  const a=wing[k-1],b=wing[k],u=T.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1);
  return a.map((n,i)=>T.MathUtils.lerp(n,b[i],u));
}
function skin(z,chord,side,face=1,offset=0){
  const [,front,back,y,depth]=section(z);
  const h=5*(.2969*Math.sqrt(chord)-.126*chord-.3516*chord**2+.2843*chord**3-.1015*chord**4);
  return [T.MathUtils.lerp(front,back,chord),y+depth*(.155*Math.sin(Math.PI*chord)+h*(face===1?1.4:-.61))+offset,z*side];
}
function foilSegment(p,zA,zB,cA,cB,s,top,under,edge){
  const zs=[zA,...wing.map(r=>r[0]).filter(z=>z>zA&&z<zB),zB];
  const chords=[cA,...[.019,.05,.10,.16,.26,.38,.55,.72,.86].filter(q=>q>cA&&q<cB),cB];
  let get=(z,q,upper)=>skin(z,q,s,upper);
  for(let i=1;i<zs.length;i++)for(let j=1;j<chords.length;j++){
    for(const face of [1,-1]){
      let pts=[get(zs[i-1],chords[j-1],face),get(zs[i],chords[j-1],face),get(zs[i],chords[j],face),get(zs[i-1],chords[j],face)];
      p.poly(face>0?top:under,pts);
    }
  }
  for(let i=1;i<zs.length;i++)for(const q of [cA,cB]){
    p.poly(edge,[get(zs[i-1],q,1),get(zs[i],q,1),get(zs[i],q,-1),get(zs[i-1],q,-1)]);
  }
  for(const z of [zA,zB])for(let j=1;j<chords.length;j++){
    p.poly(edge,[get(z,chords[j-1],1),get(z,chords[j],1),get(z,chords[j],-1),get(z,chords[j-1],-1)]);
  }
}
function surfacePanel(parts,zA,zB,qA,qB,s,color){
  parts.poly(color,[skin(zA,qA,s,1,.006),skin(zB,qA,s,1,.006),skin(zB,qB,s,1,.006),skin(zA,qB,s,1,.006)]);
}
function mounted(hull,parts,origin){
  const m=parts.finish(paintMat);m.geometry.translate(-origin[0],-origin[1],-origin[2]);m.position.fromArray(origin);hull.add(m);return m;
}
export function articulatedWing(hull,p,s,livery) {
  foilSegment(p,.46,5.83,.113,.717,s,'#b9c3ca','#85949d','#74848c');
  const panels=[],nose=[],sp=[];
  const shift=(v,delta)=>v.map((n,i)=>n+delta[i]);
  for(const [zA,zB] of [[.46,1.84],[1.853,3.63],[3.644,5.83]]){
    const kit=new Parts(),hinge=skin(zA,.113,s);
    foilSegment(kit,zA,zB,0,.108,s,'#d1d9dc','#9ba8ae','#77848b');
    for(const z of [zA+.16,zB-.13]){
      const a=skin(z,.088,s,-1);
      kit.rod('#83939d',a,shift(a,[-.10,-.025,0]),.014);
    }
    const m=mounted(hull,kit,hinge);nose.push({m,hinge});
  }
  for(const [zA,zB,aileron] of [[.46,1.22,false],[1.236,2.73,false],[2.747,4.40,false],[4.424,5.81,true]]){
    const kit=new Parts(),hinge=skin((zA+zB)/2,.715,s,0);
    foilSegment(kit,zA,zB,.728,1,s,'#bac4c9','#909fa5','#76858d');
    for(const z of [zA+.09,zB-.08]){
      const q=skin(z,.85,s,-1);
      kit.rod('#89969a',q,shift(q,[.31,-.045,0]),.025);
    }
    const m=mounted(hull,kit,hinge);panels.push({m,hinge,aileron});
  }
  for(const [za,zb] of [[1.29,2.01],[2.04,2.78],[2.83,3.57],[3.60,4.33]]){
    const kit=new Parts(),mid=(za+zb)*.5,hinge=skin(mid,.41,s,1,.012);
    const vertices=[skin(za,.41,s,1,.011),skin(zb,.41,s,1,.011),skin(zb,.705,s,1,.011),skin(za,.705,s,1,.011)];
    kit.poly('#b0bbc2',vertices);
    for(const z of [za+.10,zb-.10])kit.rod('#929fa5',skin(z,.42,s,1,.013),skin(z,.70,s,1,.013),.005);
    const m=mounted(hull,kit,hinge);sp.push(m);
    p.poly('#47565b',[skin(za,.43,s,1,.003),skin(zb,.43,s,1,.003),skin(zb,.69,s,1,.003),skin(za,.69,s,1,.003)]);
  }
  for(const [z,y,x] of [[1.42,1.08,-2.41],[2.82,1.22,-2.51],[4.16,1.38,-2.58]]){
    p.ball('#9da9ae',x,y-.06,z*s,.64,.10,.096);
    p.rod('#73838d',[x+.15,y,z*s],[x-.36,y+.03,z*s],.030);
  }
  for(const z of [1.14,1.82,2.63,3.39,4.46,5.38]){
    p.rod('#7f8e98',skin(z,.13,s,1,.005),skin(z,.37,s,1,.006),.0044);
  }
  for(const z of [1.64,2.47,3.52]){
    // Underwing access caps, upper inspection covers, and a dark root walk strip.
    const a=skin(z,.30,s,1,.007);
    p.ball('#9caaaf',...a,.126,.008,.083);
    p.ball('#aeb7ba',a[0],a[1]+.006,a[2],.097,.006,.063);
  }
  surfacePanel(p,.71,1.01,.35,.695,s,'#87949a');
  for(let k=0;k<10;k++){
    const z=1.04+k*.163, v=skin(z,.33,s,1,.005);
    p.rod('#78878d',v,[v[0]-.036,v[1],v[2]],.0043);
  }
  const at=(x,y,z)=>[x,y,z*s];
  p.poly(livery.color,[at(-1.76,1.71,5.83),at(-2.68,1.71,5.83),at(-2.76,2.36,6.02),at(-2.56,2.37,6.02)]);
  p.poly(livery.accent,[at(-2.49,2.23,5.986),at(-2.75,2.26,5.991),at(-2.76,2.34,6.014),at(-2.56,2.34,6.014)]);
  // The fairing blends the wing box into the belly between the spars.
  p.ball('#aeb9c1',-.58,1.18,s*.565,1.88,.197,.25);
  function pose(f){
    for(const {m,hinge,aileron} of panels){
      const angle=aileron?(f.rollCommand||0)*s*.19: f.flaps;
      m.rotation.z=angle;
      const extend=aileron?0:Math.sin(angle)*.47;
      m.position.set(hinge[0]-extend,hinge[1]-extend*.22,hinge[2]);
    }
    for(const {m,hinge} of nose){
      const shift=Math.sin(f.flaps)*.225;m.rotation.z=-shift*.74;
      m.position.set(hinge[0]+shift,hinge[1]-.54*shift,hinge[2]);
    }
    for(const m of sp)m.rotation.z=-.92*f.spoiler;
  }
  // In the wide shot a wheel-sized flap panel is subpixel. Batch the same
  // control surfaces in four flight configurations to avoid a draw per hinge.
  const pieces=[...panels.map(v=>v.m),...nose.map(v=>v.m),...sp];
  const shapes=[[0,0],[.24,0],[.53,0],[.53,1]].map(([flaps,spoiler])=>{
    pose({flaps,spoiler,rollCommand:0});
    const chunks=pieces.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
    const shape=new T.Mesh(mergeGeometries(chunks),paintMat);
    chunks.forEach(g=>g.dispose());shape.castShadow=true;shape.receiveShadow=true;shape.visible=false;hull.add(shape);
    return shape;
  });
  const snow=wingPowder(hull,skin,s);
  let lastNear=null,lastConfig=-1;
  return (f,distance,time)=>{
    snow(f,time);
    const near=distance<105;
    if(near!==lastNear){for(const piece of pieces)piece.visible=near;lastNear=near;}
    const config=near?-1:f.spoiler>.52?3:f.flaps>.38?2:f.flaps>.095?1:0;
    if(config!==lastConfig){
      if(lastConfig>=0)shapes[lastConfig].visible=false;
      if(config>=0)shapes[config].visible=true;
      lastConfig=config;
    }
    if(near)pose(f);
  };
}
