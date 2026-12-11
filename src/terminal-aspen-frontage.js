import * as T from 'three';
import {Kit,canvasTexture,random} from './terminal-kit.js';
import {doorZ} from './landRoadBed.js';
import {curbStone,curbGlass} from './terminal-curb-materials.js';

// The airport's surface-transportation study shows an open Arrivals porch.
// The Departures entrance is enclosed, including the glass under the gable.
// Local +Z faces each curb; the floor-level routes meet the existing end doors.
function signFace(text){
  return canvasTexture(864,164,(g,w,h)=>{
    const gradient=g.createLinearGradient(0,0,w,0);gradient.addColorStop(0,'#692932');gradient.addColorStop(.55,'#873341');gradient.addColorStop(1,'#68252e');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);g.fillStyle='#c4b995';g.fillRect(0,3,w,3);
    const cx=76,cy=h/2,rad=49;
    g.beginPath();g.arc(cx,cy,rad,0,Math.PI*2);g.fillStyle='#b5874c';g.fill();g.lineWidth=2;g.strokeStyle='#d6b983';g.stroke();
    g.save();g.translate(cx,cy);g.rotate(text==='Departures'?.57:2.42);g.beginPath();g.moveTo(0,-36);g.quadraticCurveTo(7,-34,6,-8);g.lineTo(32,10);g.lineTo(32,15);g.lineTo(5,7);g.lineTo(3,24);g.lineTo(12,31);g.lineTo(11,34);g.lineTo(0,31);g.lineTo(-11,34);g.lineTo(-12,31);g.lineTo(-3,24);g.lineTo(-5,7);g.lineTo(-32,15);g.lineTo(-32,10);g.lineTo(-6,-8);g.quadraticCurveTo(-7,-34,0,-36);g.fillStyle='#fff2d8';g.fill();g.restore();
    g.textAlign='center';g.textBaseline='middle';g.font='600 91px Optima, Trebuchet MS, sans-serif';g.fillStyle='#fff7e2';g.fillText(text,w*.56,h*.54,w*.77);
  });
}
function triangle(root,side,span,top,base,depth,mat){
  const points=new Float32Array([-span,base,depth,span,base,depth,0,top,depth]);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(points,3));geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));geo.setIndex(side>0?[0,1,2]:[2,1,0]);geo.computeVertexNormals();
  const m=new T.Mesh(geo,mat);root.add(m);return m;
}

function entrance(root,k,side,shared){
  const {stone,snow,glass,wood,cladding}=shared;
  const isDeparture=side<0,word=isDeparture?'Departures':'Arrivals';
  const half=isDeparture?1.82:1.91,front=isDeparture?.15:1.14,back=-2.36,depth=front-back;
  const eave=1.98,peak=isDeparture?3.24:3.27,pitch=(peak-eave)/half;
  const fascia='#535b59',inner='#875f42',join='#9b7955',frame='#343d3e',sill='#989990';
  const beam=(a,b,x,y,col,mat=k.metal)=>k.beam(a,b,x,y,col,mat);
  const postCenter=half-.25,lintel=1.69;
  k.box(0,.128,(front+back)*.5,2*half+.27,.084,depth+.34,'#b4aea2');
  // Schist-faced piers, bonded stone caps and the honey-coloured lintel are
  // distinct surfaces even in snow, with a continuous clear passenger lane.
  for(const s of [-1,1]){
    k.box(s*postCenter,.90,front-.13,.45,1.47,.46,'white',stone);
    k.box(s*postCenter,1.635,front-.13,.47,.145,.47,'#776c63');
    k.box(s*postCenter,lintel+.095,(front+back)*.5,.22,.20,depth,'#b28a62',wood);
    k.box(s*half,1.97,(front+back)*.5,.14,.45,depth+.13,'white',cladding);
    for(const dz of [back+.08,front+.045]){
      beam([s*half,eave,dz],[0,peak,dz],.205,.125,fascia);
      beam([s*(half-.21),eave-.065,dz-.042],[0,peak-.235,dz-.042],.118,.11,inner,wood);
    }
    const x=s*half*.5,angle=-s*Math.atan(pitch),slope=Math.hypot(half,peak-eave);
    k.box(x,(peak+eave)/2+.065,(back+front)*.5,slope+.12,.13,depth+.28,fascia,k.metal,[0,0,angle]);
    for(let j=0;j<8;j++){
      const xx=s*(j+.5)*half/8,yy=peak-Math.abs(xx)*pitch;
      k.box(xx,yy+.142,(back+front)*.5,.026,.038,depth+.27,'#869291',k.metal);
    }
    // Patches leave part of the folded metal roof visible under the snow.
    k.box(x,(peak+eave)/2+.157,(back+front)*.5-.13,slope*.92,.058,depth-.10,'#d4dedf',snow,[0,0,angle]);
    k.box(s*half,eave-.047,front-.011,.24,.25,.30,fascia,k.metal);
    k.box(s*postCenter,1.239,front+.117,.15,.21,.022,'#677274',k.metal);
  }
  k.box(0,lintel+.065,front-.10,half*2-.50,.155,.24,join,wood);
  if(isDeparture){
    // The photograph shows the triangulated transom glazed almost flush to the bargeboard.
    const paneZ=front-.135,top=peak-.238,base=lintel+.14,span=half-.243;
    const shoulder=eave-.047;
    triangle(root,1,span,top,shoulder,paneZ,glass);
    k.box(0,(base+shoulder)*.5,paneZ,span*2,shoulder-base,.040,'#c1c9c8',glass);
    for(const u of [-.68,0,.68]){
      const y=top-Math.abs(u)*(top-shoulder);
      k.box(u*span,(base+y)*.5,paneZ+.022,.025,y-base,.055,frame,k.metal);
    }
  }else{
    triangle(root,1,half-.15,peak-.20,eave-.02,back+.08,cladding);
    for(let n=0;n<9;n++){
      const h=eave+.09+n*.11,span=half*(peak-h)/(peak-eave)-.22;
      if(span>0)k.box(0,h,back+.098,2*span,.018,.034,'#7d6c5c');
    }
  }
  // Dark bronze sliding doors are flush with the enclosed entry and recessed
  // into the Arrivals portico. Guide decals face the sidewalk, not the apron.
  const leafDepth=isDeparture?front-.088:-.02,doorTop=1.26,outside=1.31,trackZ=leafDepth+.055;
  for(const s of [-1,1]){
    k.box(s*.993,.762,leafDepth,.634,1.13,.040,'#a7b4b5',glass);
    k.box(s*outside,.93,leafDepth,.045,1.51,.085,frame,k.metal);
    k.box(s*.682,.745,leafDepth,.040,1.10,.059,frame,k.metal);
  }
  k.box(0,1.48,leafDepth,2*outside,.326,.036,'#b3bfbd',glass);
  k.box(0,doorTop,leafDepth,2*outside+.069,.10,.101,frame,k.metal);
  k.box(0,1.314,leafDepth+.055,.184,.061,.047,'#252d2f',k.metal);
  k.box(0,.174,leafDepth,2*outside,.016,.095,sill,k.metal);
  k.box(0,.179,leafDepth+.20,1.44,.014,.44,'#575b57');
  const doors=[];
  for(const s of [-1,1]){
    const leaf=new T.Group();leaf.name=word+' automatic leaf';root.add(leaf);
    leaf.position.set(s*.330,0,trackZ);
    const g=new Kit(leaf);g.box(0,.719,0,.623,1.04,.032,'#b4c2bd',glass);
    for(const x of [-.312,.312])g.box(x,.722,0,.025,1.101,.049,frame,g.metal);
    for(const y of [.206,1.242])g.box(0,y,0,.641,.051,.054,frame,g.metal);
    g.box(0,.745,.024,.23,.025,.009,'#b04441');g.ball(0,.87,.024,.075,.075,.009,'#ddbb4d',g.matte);
    g.box(0,.616,.025,.129,.079,.006,'#d5d6c9');g.draw();doors.push(leaf);
  }
  for(const offset of [-.69,.69]){
    k.box(offset,1.697,front-.93,.12,.034,.34,'#5a5a51',k.metal);
    k.box(offset,1.674,front-.93,.10,.012,.29,'#ffe6b1',k.lit);
  }
  // Bronze horizontal rod, curled hangers and burgundy plaque match the
  // installed Aspen sign family, which uses a round amber aircraft pictogram.
  const sz=front+.128,sy=lintel+.09;
  beam([-1.19,2.015,sz],[1.19,2.015,sz],.023,.022,'#a7aaa0');
  for(const s of [-1,1]){
    beam([s*.44,2.015,sz],[s*.44,1.918,sz],.013,.013,'#bdb6a5');
    const curl=[[s*.55,1.89],[s*.31,1.904],[s*.16,1.958],[s*.05,1.965],[0,1.944]];
    for(let i=1;i<curl.length;i++)beam([...curl[i-1],sz],[...curl[i],sz],.012,.012,'#c9bda0');
  }
  k.box(0,sy,sz,1.39,.255,.066,'#665352',k.metal);
  const texture=signFace(word),sign=new T.Mesh(new T.PlaneGeometry(1.385,.251),new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe7c8',emissiveIntensity:.46,roughness:.55}));
  sign.position.set(0,sy,sz+.035);root.add(sign);
  // Side window bays and brown horizontal fascia connect each portal visually
  // to the long, low terminal wing. Their backs remain open to the section.
  const flank=side,start=half-.04,length=doorZ(side)-start-26.27,frontage=.028;
  // The long bronze glazed return is set just ahead of the perimeter sill.
  // The fascia continues into the end bay rather than ending as a separate hut.
  k.box(flank*(start+length*.5),.24,frontage-.125,length,.17,.29,'#84786c');
  k.box(flank*(start+length*.5),1.76,frontage,length,.16,.25,join,wood);
  k.box(flank*(start+length*.5),2.073,frontage-.015,length+.04,.51,.32,'white',cladding);
  k.box(flank*(start+length*.5),2.368,frontage-.037,length+.09,.076,.37,'#d1d9dd',snow);
  // The lower window wing has its own membrane roof. Its inside edge steps up
  // to the public floor plate above, bridging the return to the taller pod.
  k.box(flank*(start+length*.5),2.294,-1.39,length,.102,3.20,'#727b7a',k.metal);
  k.box(flank*(start+length*.5),2.362,-1.39,length,.066,3.14,'#d0dbde',snow);
  k.box(flank*(start+length*.5),2.49,-2.95,length,.40,.17,'white',cladding);

  const n=Math.round(length/.99),pod=length/n;
  for(let i=0;i<n;i++){
    const x=flank*(start+(i+.5)*pod),at=flank*(start+i*pod);
    k.box(x,.99,frontage-.055,pod-.031,1.37,.029,'#bdc9c7',glass);
    if(i>0&&i%4===0){
      k.box(at,.985,frontage-.03,.39,1.40,.34,'white',stone);
      k.box(at,1.647,frontage-.026,.405,.12,.35,'#75685d');
    }else{
      k.box(at,.985,frontage-.02,.031,1.40,.061,frame,k.metal);
    }
    k.box(x,.569,frontage-.022,pod,.029,.054,frame,k.metal);
  }
  if(isDeparture){
    // Green dual-compartment recycling/trash station photographed beside Departures.
    k.box(-2.17,.40,front+.06,.46,.49,.32,'#356760',k.metal);
    k.box(-2.17,.662,front+.056,.49,.08,.33,'#48766c',k.metal,[-.21,0,0]);
    k.box(-2.17,.718,front+.06,.436,.021,.115,'#263c38',k.metal);
    k.box(-2.17,.72,front+.064,.037,.025,.134,'#709084',k.metal);
  }else{
    // Portable two-sided visitor information board outside the arrivals doors.
    const sx=-2.60,sz=.67;
    for(const s of [-1,1]){
      k.cyl(sx+s*.30,.61,sz,.044,.91,'#9b8056',wood);
      for(const zz of [-.13,.13])k.ball(sx+s*.30,.215,sz+zz,.07,.081,.065,frame,k.metal);
      k.box(sx+s*.30,.258,sz,.09,.061,.37,frame,k.metal);
    }
    k.box(sx,.74,sz,.61,.74,.094,'#546957',k.metal);
    const map=canvasTexture(96,144,c=>{
      c.fillStyle='#92a8b0';c.fillRect(0,0,96,144);c.fillStyle='#637c70';c.beginPath();c.moveTo(0,65);c.lineTo(24,33);c.lineTo(40,51);c.lineTo(62,26);c.lineTo(96,62);c.lineTo(96,80);c.lineTo(0,80);c.fill();
      c.fillStyle='#90a975';c.fillRect(0,78,96,66);c.fillStyle='#f0eace';c.font='bold 8px sans-serif';c.textAlign='center';c.fillText('VISITOR INFORMATION',48,15);
      for(let i=0;i<5;i++)c.fillRect(15,89+i*9,65-i%3*6,2);
    });
    const display=new T.Mesh(new T.PlaneGeometry(.51,.64),new T.MeshBasicMaterial({map}));display.position.set(sx,.74,sz+.048);root.add(display);
  }
  return open=>{doors[0].position.x=-.33-.618*open;doors[1].position.x=.33+.618*open;};
}
export function aspenPorticos(k,{wood,snow}){
  const stone=curbStone();
  const claddingMap=canvasTexture(512,192,(c,w,h)=>{
    const r=random(2391);c.fillStyle='#74584f';c.fillRect(0,0,w,h);
    for(let j=0;j<5;j++){const y=j*h/5;c.fillStyle='rgba(28,25,22,.48)';c.fillRect(0,y,w,2.5);c.fillStyle='rgba(184,154,124,.27)';c.fillRect(0,y+3,w,1.3);}
    for(let j=0;j<2200;j++){c.fillStyle=r()>.5?'rgba(46,37,33,.14)':'rgba(171,139,103,.12)';c.fillRect(r()*w,r()*h,1+r()*21,1+r()*.9);}
  });
  const cladding=new T.MeshStandardMaterial({map:claddingMap,roughness:.83,side:T.DoubleSide});
  const doors=[];
  for(const side of [-1,1]){
    const root=new T.Group();root.name=side<0?'Departures · glazed gable':'Arrivals · open porch';
    root.position.set(side*32.94,0,doorZ(side));root.rotation.y=side*Math.PI/2;k.parent.add(root);
    const glass=curbGlass(side,doorZ(side)),local=new Kit(root);
    doors.push(entrance(root,local,side,{stone,snow,wood,glass,cladding}));local.draw();
  }
  return states=>{doors[0](states?.[0]??0);doors[1](states?.[1]??0);};
}
