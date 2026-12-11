import * as THREE from 'three';

export const Y = new THREE.Vector3(0,1,0);
export const TAU = Math.PI * 2;
export function random(seed=255690) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function canvasTexture(width,height,draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx=canvas.getContext('2d');
  draw(ctx,width,height);
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
export function finish(map,options={}) {
  return new THREE.MeshStandardMaterial({map,color:0xffffff,roughness:0.72,...options});
}
export function textureMat(kind) {
  const rand=random();
  const tex=canvasTexture(512,256,(c,w,h) => {
    const base = {stone:'#656460', wood:'#a37c52', concrete:'#828583', metal:'#6c787a', snow:'#d9e8ee'}[kind];
    c.fillStyle=base;c.fillRect(0,0,w,h);
    for(let i=0;i<15000;i++) {
      const a=rand()*(kind==='snow'?.065:.14);
      c.fillStyle=rand()<.53?'rgba(16,20,25,'+a+')':'rgba(245,240,220,'+a+')';
      c.fillRect(rand()*w,rand()*h,kind==='wood'?rand()*35+1:rand()*2+.7,rand()*1.9+.4);
    }
    if(kind==='stone') {
      let y=0;
      while(y<h) {
        const ht=18+rand()*13; let x=-rand()*60;
        while(x<w) {
          const bw=25+rand()*62;
          c.fillStyle='rgba('+(rand()<.5?'40,44,48,':'216,204,185,')+rand()*.24+')';
          c.fillRect(x+1,y+1,bw-2,ht-2);
          c.strokeStyle='rgba(35,41,44,.45)'; c.lineWidth=1.6;
          c.strokeRect(x+.5,y+.5,bw-1,ht-1);x+=bw;
        }
        y+=ht;
      }
    }
    if(kind==='concrete') {
      for(let y=0;y<h;y+=32) {
        c.fillStyle='rgba(49,51,49,.19)';c.fillRect(0,y,w,1);
        for(let x=28+(y%64===0?0:34);x<w;x+=80) {
          c.fillStyle='rgba(42,40,42,.45)';c.beginPath();c.arc(x,y+16,1.6,0,TAU);c.fill();
        }
      }
    }
  });
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  return finish(tex,{roughness:kind==='metal'?.46:kind==='snow'?.79:.83,metalness:kind==='metal'?.54:0});
}
const colors=new Map();
export function color(value) {
  if(!colors.has(value)) colors.set(value,new THREE.Color(value));
  return colors.get(value);
}
export class Kit {
  constructor(parent) {
    this.parent=parent;this.bins=new Map();
    this.cube=new THREE.BoxGeometry(1,1,1);
    this.tube=new THREE.CylinderGeometry(.5,.5,1,12);
    this.dot=new THREE.SphereGeometry(.5,8,5);
    this.temp=new THREE.Object3D();
    this.delta=new THREE.Vector3();
    this.q=new THREE.Quaternion();
    this.metal=new THREE.MeshStandardMaterial({color:'white',roughness:.47,metalness:.42});
    this.matte=new THREE.MeshStandardMaterial({color:'white',roughness:.84});
    this.lit=new THREE.MeshBasicMaterial({color:'white',toneMapped:false});
  }
  emit(geo,mat,x,y,z,w,h,d,hue='white',rot=null) {
    let b=this.bins.get(geo.uuid+mat.uuid);
    if(!b){b={geo,mat,m:[],c:[]};this.bins.set(geo.uuid+mat.uuid,b);}
    const o=this.temp;o.position.set(x,y,z);o.scale.set(w,h,d);
    if(rot?.isQuaternion)o.quaternion.copy(rot);
    else o.rotation.set(rot?.[0]||0,rot?.[1]||0,rot?.[2]||0);
    o.updateMatrix();b.m.push(o.matrix.clone());b.c.push(color(hue));
  }
  box(x,y,z,w,h,d,shade,mat=this.matte,rot=null){this.emit(this.cube,mat,x,y,z,w,h,d,shade,rot);}
  cyl(x,y,z,r,h,shade,mat=this.metal){this.emit(this.tube,mat,x,y,z,r*2,h,r*2,shade);}
  ball(x,y,z,w,h,d,shade,mat=this.matte){this.emit(this.dot,mat,x,y,z,w,h,d,shade);}
  beam(a,b,w,d,shade,mat=this.metal,round=false) {
    this.delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=this.delta.length();
    this.q.setFromUnitVectors(Y,this.delta.normalize());
    this.emit(round?this.tube:this.cube,mat,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,d,shade,this.q);
  }
  draw() {
    for(const {geo,mat,m,c} of this.bins.values()){
      const inst=new THREE.InstancedMesh(geo,mat,m.length);
      for(let i=0;i<m.length;i++){inst.setMatrixAt(i,m[i]);inst.setColorAt(i,c[i]);}
      inst.castShadow=mat!==this.lit;inst.receiveShadow=mat!==this.lit;
      this.parent.add(inst);
    }
    this.bins.clear();
  }
}

// Prebaked room lighting, aggregate speckles and terrazzo expansion joints remain visible through the section.
export function floorMaterial(w,d,basement=false) {
  const rand=random(basement?340:123);
  const tex=canvasTexture(1536,512,(c,cw,ch)=>{
    c.fillStyle=basement?'#605958':'#806e5a';c.fillRect(0,0,cw,ch);
    for(let x=-4;x<cw;x+=cw/w*1.3)for(let y=-2;y<ch;y+=ch/d*1.3) {
      c.fillStyle='rgba('+(rand()<.5?'205,193,179,':'32,37,45,')+rand()*.065+')';c.fillRect(x,y,cw/w*1.3-.8,ch/d*1.3-.8);
    }
    for(let i=0;i<85000;i++) {
      c.fillStyle=rand()<.6?'rgba(34,30,36,.055)':'rgba(222,213,189,.07)';c.fillRect(rand()*cw,rand()*ch,1.6,1.3);
    }
    // Continuous brass inlays at the public aisle, with the service zones
    // picked out in ochre at the two edges of the belt maintenance walk.
    if(basement){
      for(const row of [.58,.89]){
        c.fillStyle='#b99959';c.fillRect(8,ch*row,cw-16,3);
        for(let x=14;x<cw;x+=30)c.fillRect(x,ch*row+6,14,2);
      }
    }else{
      c.fillStyle='#6c5c4c';c.fillRect(0,ch*.881,cw,38);
      for(const row of [.881,.947]){
        c.fillStyle='#c49c64';c.fillRect(0,ch*row,cw,2);
      }
      c.strokeStyle='#aa8359';c.lineWidth=2;
      for(let x=0;x<cw;x+=30){
        c.beginPath();c.moveTo(x,ch*.917);c.lineTo(x+15,ch*.893);
        c.lineTo(x+30,ch*.917);c.lineTo(x+15,ch*.939);c.closePath();c.stroke();
      }
    }
    for(let i=0;i<13;i++){
      const x=i*cw/12+rand()*30,y=ch*(.15+rand()*.7),r=80+rand()*65;
      c.save();c.translate(x,y);c.scale(1,1.7);
      const g=c.createRadialGradient(0,0,1,0,0,r);
      g.addColorStop(0,basement?'rgba(255,198,120,.52)':'rgba(255,188,99,.64)');g.addColorStop(1,'rgba(240,163,97,0)');
      c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
    }
  });
  return finish(tex,{roughness:.56,metalness:.1,emissiveMap:tex,emissive:'#fff2db',emissiveIntensity:basement?.55:.67});
}

export function signFactory(kit){
  const labels=[];
  return {
    add(text,x,y,z,w,h,{bg='#233033',fg='#ffdda5',reverse=false}={}) {
      labels.push({text,x,y,z,w,h,bg,fg,reverse});
    },
    draw() {
      if(!labels.length)return;
      const rows=Math.ceil(labels.length/2),cellW=640,cellH=96;
      const tex=canvasTexture(cellW*2,cellH*rows,c=>{
        labels.forEach(({text,w,h,bg,fg},i)=>{
          const cx=(i%2)*cellW,cy=Math.floor(i/2)*cellH;
          c.fillStyle=bg;c.fillRect(cx,cy,cellW,cellH);
          const aspect=w/h,fontPx=Math.min(66,Math.max(27,Math.floor(104*aspect/Math.max(2,text.length))));
          c.save();c.translate(cx+cellW*.5,cy+cellH*.52);
          c.scale(cellW/(cellH*aspect),1);
          c.fillStyle=fg;c.font='600 '+fontPx+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,0,0,cellH*aspect*.92);c.restore();
        });
      });
      const pos=[],uv=[],index=[];
      labels.forEach(({x,y,z,w,h,reverse},i)=>{
        const o=pos.length/3,c=i%2,r=Math.floor(i/2),u0=c/2+.001,u1=(c+1)/2-.001,v0=1-(r+1)/rows+.0008,v1=1-r/rows-.0008;
        const d=reverse?-1:1;
        pos.push(x-d*w/2,y-h/2,z,x+d*w/2,y-h/2,z,x+d*w/2,y+h/2,z,x-d*w/2,y+h/2,z);
        uv.push(u0,v0,u1,v0,u1,v1,u0,v1);index.push(o,o+1,o+2,o,o+2,o+3);
      });
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);
      kit.parent.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex})));
    }
  };
}
