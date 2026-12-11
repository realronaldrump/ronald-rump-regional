import * as T from 'three';
import {height} from './landTerrain.js';

// A porch bulb casts a broad soft pool. Two adjacent panes also cast narrow
// trapezoids through real window mullions, draped over the snow at the doorstep.
export function villageWindowSpill(scene,houses){
  const p=[],uv=[],strength=[],indices=[];
  for(const h of houses){
    const ca=Math.cos(h.yaw),sa=Math.sin(h.yaw);
    for(const [n,side] of [-1,1].entries()){
      const width=.20*h.w,long=(.96+.26*((h.i+n)%3))*h.h+.58,offset=side*.255*h.w;
      const start=p.length/3;
      for(let row=0;row<=8;row++)for(let col=0;col<=6;col++){
        const v=row/8,u=col/6,sideLocal=offset+(u-.5)*width*(1+1.05*v);
        const outward=h.d*.49+v*long,xx=h.x+sideLocal*ca+outward*sa,zz=h.z-sideLocal*sa+outward*ca;
        p.push(xx,height(xx,zz)+.046,zz);uv.push(u,v);strength.push(.62+.16*((h.i+n)%3));
        const a=start+row*7+col;if(row<8&&col<6)indices.push(a,a+1,a+7,a+1,a+8,a+7);
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('spill',new T.Float32BufferAttribute(strength,1));g.setIndex(indices);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:'attribute float spill;varying vec2 pane;varying float power;void main(){pane=uv;power=spill;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 pane;varying float power;void main(){
      float w=smoothstep(0.,.18,pane.x)*(1.-smoothstep(.82,1.,pane.x));
      float feather=smoothstep(0.,.18,pane.y)*(1.-smoothstep(.36,1.,pane.y));
      float grid=.71+.29*smoothstep(.017,.08,abs(pane.x-.50));
      gl_FragColor=vec4(.84,.39,.115,w*feather*grid*power*.55);
    }`
  });const mesh=new T.Mesh(g,m);mesh.name='Warm window light pooled on the snow';scene.add(mesh);
}
