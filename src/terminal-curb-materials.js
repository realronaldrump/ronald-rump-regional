import * as T from 'three';
import {canvasTexture,random} from './terminal-kit.js';
import {height,insideLand,noise} from './landTerrain.js';

// The beveled, irregular grey/tan stone veneer is visible in the departures
// photograph. A mesh of skewed courses supplies the actual mortar joints;
// mineral veins and granular fracture variations are painted through each block.
export function curbStone() {
  const rand=random(1659),w=256,h=640;
  const palette=['#887a6e','#978475','#82746b','#a49685','#8b7c70','#947d6c','#786e65','#a08978'];
  const base=canvasTexture(w,h,c=>{
    c.fillStyle='#696761';c.fillRect(0,0,w,h);
    const rows=10,rise=h/rows;
    const boundary=(row,x)=>row*rise+8*Math.sin(.020*x+1.70*row)+5*Math.sin(.059*x-.81*row);
    for(let row=-1;row<rows+1;row++){
      let x=-65-rand()*60,leftShift=(rand()-.5)*15;
      while(x<w+15){
        const end=x+46+rand()*63,slope=(rand()-.5)*15,lower=boundary(row+1,x+leftShift),upper=boundary(row,x);
        const edge=[[x+5,upper+3],[x+11,upper+.4],[x+(end-x)*.51,boundary(row,(x+end)/2)+1.7],[end-5,boundary(row,end)+2.0],
          [end-1,upper+11],[end+slope-2,boundary(row+1,end+slope)-9],[end+slope-10,boundary(row+1,end+slope)-2],
          [x+leftShift+(end-x)*.43,boundary(row+1,x+leftShift+(end-x)*.43)-1.2],[x+leftShift+4,lower-3],[x+leftShift,lower-13]];
        c.fillStyle=palette[Math.floor(rand()*palette.length)];c.beginPath();edge.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.fill();
        c.save();c.clip();c.lineWidth=2.3;c.strokeStyle='rgba(222,212,189,.47)';c.translate(.6,1.6);c.stroke();c.restore();
        x=end;leftShift=slope;
      }
    }
    const pixels=c.getImageData(0,0,w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const q=(i+j*w)*4;
      const coarse=noise(i*.048+17,j*.046),ripple=noise(i*.135-.025*j,j*.074+3);
      const veins=Math.max(0,.18-Math.abs(coarse+.16*ripple-.54))*40;
      const detail=(coarse-.50)*24+(ripple-.50)*14+veins+(rand()-.5)*26;
      pixels.data[q]+=detail;pixels.data[q+1]+=detail*1.01;pixels.data[q+2]+=detail*.96;
    }c.putImageData(pixels,0,0);
  });
  return new T.MeshStandardMaterial({map:base,bumpMap:base,bumpScale:.014,roughness:.93});
}

// Each entrance's coloured reflection is generated from the miniature's own
// terrain, a grove of reflected firs, and the cold sky. The viewing ray samples
// the panorama in world space, so the reflection moves across the transoms.
function reflectedValley(x,z) {
  const rand=random(x<0?3772:9317),W=768,H=256,eye=1.45;
  return canvasTexture(W,H,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#42607a');grad.addColorStop(.29,'#839fb9');grad.addColorStop(.54,'#adbcc6');grad.addColorStop(1,'#73858e');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    const xCoord=a=>(a/(2*Math.PI)+.5)*W,yCoord=(v,d)=>(.5-Math.atan2(v-eye,d)/Math.PI)*H;
    const trees=[];
    for(let d=98;d>2.6;d-=1.6){
      c.beginPath();
      for(let px=0;px<=w;px+=2){
        const a=(px/w-.5)*Math.PI*2,xx=x+d*Math.cos(a),zz=z+d*Math.sin(a);
        const y=insideLand(xx,zz,.25)?height(xx,zz):-3.5,py=yCoord(y,d);
        if(px===0)c.moveTo(px,py);else c.lineTo(px,py);
        if(Math.abs(xx)>38&&zz>7&&zz<57&&insideLand(xx,zz)&&rand()<.0125&&d>4)trees.push({a,d,y});
      }
      const fade=d/100,s=Math.floor(85+fade*54+2*Math.sin(d*.75));
      c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fillStyle='rgb('+s+','+(s+10)+','+(s+18)+')';c.fill();
    }
    // The mature evergreens on the curb island are very close to the glass,
    // so their darker upper boughs are the most legible reflection at dusk.
    const dir=x<0?-1:1;
    for(const [dx,dz,ht] of [[11,-3.2,3.5],[13,-.8,3.1],[15.5,3.6,4.3],[19,5.8,3.7],[20,7.1,3.3]]){
      const d=Math.hypot(dx,dz),a=Math.atan2(dz,dx*dir);
      trees.push({a,d,y:height(x+dx*dir,z+dz),ht});
    }
    trees.sort((a,b)=>b.d-a.d);
    for(const t of trees){
      const xx=xCoord(t.a),yy=yCoord(t.y,t.d),ht=t.ht??(1.9+rand()*3.8),top=yCoord(t.y+ht,t.d),span=(yy-top)*(.16+rand()*.075);
      const v=Math.round(29+t.d*.52),col='rgb('+v+','+(v+11)+','+(v+12)+')';
      c.strokeStyle=col;c.fillStyle=col;c.lineWidth=.8;c.beginPath();c.moveTo(xx,yy);c.lineTo(xx,top);c.stroke();
      for(let tier=0;tier<8;tier++){
        const u=(tier+1)/9,at=top+(yy-top)*u,ww=span*u*(.65+.50*rand());
        c.beginPath();c.moveTo(xx,at-(yy-top)*.24);c.lineTo(xx-ww,at);c.lineTo(xx-ww*.25,at-(yy-top)*.05);c.lineTo(xx+ww,at+(yy-top)*.018);c.closePath();c.fill();
      }
    }
  });
}
export function curbGlass(side,z){
  const map=reflectedValley(side*33.1,z);
  map.wrapS=T.RepeatWrapping;
  const m=new T.MeshPhysicalMaterial({color:'#5c7378',metalness:.22,roughness:.15,clearcoat:.55,envMapIntensity:.45,
    transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.curbPanorama={value:map};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D curbPanorama;')
      .replace('#include <opaque_fragment>',`
        vec3 refRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 refUv=vec2(atan(refRay.z,refRay.x)*0.15915494+.5,asin(clamp(refRay.y,-1.,1.))*0.31830989+.5);
        vec3 reflected=texture2D(curbPanorama,refUv).rgb;
        float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight=mix(outgoingLight,reflected*.55,.90+.085*grazing);
        diffuseColor.a=.965+.030*grazing;
        #include <opaque_fragment>`);
  };
  return m;
}
