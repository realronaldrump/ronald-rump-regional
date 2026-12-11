// The two airside facilities share the terminal's batched construction kit.
// All dimensions use the same miniature scale as the gates and ground equipment.
import * as T from 'three';
import {Kit,canvasTexture,signFactory,random} from './terminal-kit.js';
import {createSkywagon,createSnowplow} from './field-vehicles.js';

function yardSurface(scene,x,z,w,d,seed) {
  const rnd=random(seed);
  const map=canvasTexture(1024,1024,(g,W,H)=>{
    g.fillStyle='#555a5f';g.fillRect(0,0,W,H);
    const im=g.getImageData(0,0,W,H);
    for(let i=0;i<im.data.length;i+=4) {
      const v=(rnd()-.5)*22,patch=3*Math.sin((i/4%W)/66+.34*Math.cos(Math.floor(i/4/W)/61));
      for(let k=0;k<3;k++)im.data[i+k]+=v+patch;
    }
    g.putImageData(im,0,0);
    for(let i=0;i<23;i++){
      const px=rnd()*W,py=rnd()*H,r=30+90*rnd(),shade=g.createRadialGradient(px,py,1,px,py,r);
      shade.addColorStop(0,'rgba(19,29,37,.24)');shade.addColorStop(1,'rgba(30,40,50,0)');
      g.fillStyle=shade;g.fillRect(px-r,py-r,2*r,2*r);
    }
    g.strokeStyle='rgba(34,36,37,.47)';g.lineWidth=2;
    for(let i=1;i<6;i++){g.beginPath();g.moveTo(W*i/6,0);g.lineTo(W*i/6+2,H);g.stroke();}
    for(let i=1;i<6;i++){g.beginPath();g.moveTo(0,H*i/6);g.lineTo(W,H*i/6);g.stroke();}
    for(let n=0;n<65;n++){
      const px=rnd()*W,py=rnd()*H;
      g.beginPath();g.moveTo(px,py);
      for(let j=0;j<5;j++)g.lineTo(px+j*6+rnd()*7,py+j*4+rnd()*11);
      g.lineWidth=.65+rnd()*1.0;g.strokeStyle='rgba(22,24,26,.35)';g.stroke();
    }
    for(let t=0;t<30;t++){
      g.save();g.translate(W*.48+rnd()*W*.24,H*.66);g.scale(.52+rnd()*.23,1);
      g.beginPath();g.arc(0,0,H*.36+rnd()*10,-3.2,-1.15);g.lineWidth=2+rnd()*3;g.strokeStyle='rgba(25,29,33,.16)';g.stroke();g.restore();
    }
    g.strokeStyle='#b6a26c';g.lineWidth=3;g.beginPath();g.moveTo(W*.2,0);g.bezierCurveTo(W*.2,H*.19,W*.5,H*.17,W*.5,H*.52);g.stroke();
    for(let i=0;i<26000;i++){
      const edge=Math.pow(rnd(),3)*14,along=rnd(),side=Math.floor(rnd()*4);
      const px=side<2?along*W:side===2?edge:W-edge,py=side>1?along*H:side===0?edge:H-edge;
      g.fillStyle='rgba(194,207,217,'+(.25+.48*rnd())+')';g.fillRect(px,py,rnd()*5+1,rnd()*2+1);
    }
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map,roughness:.68,metalness:.13}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.073,z);mesh.receiveShadow=true;scene.add(mesh);
}
function roofMaterial(){
  const rnd=random(647);
  const map=canvasTexture(1024,768,(g,w,h)=>{
    g.fillStyle='#8f9d9f';g.fillRect(0,0,w,h);
    const im=g.getImageData(0,0,w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h,k=(y*w+x)*4;
      const seam=(x%49<3?-.08:0)+(y%131<2?-.08:0);
      const ridge=Math.min(1,Math.max(0,(Math.sin(u*Math.PI)-.09)*1.8+.17*Math.sin(17*v+11*u)+.07*Math.sin(v*57+u*14)));
      const v0=(rnd()-.5)*13+seam*205*(1-ridge*.65)+Math.sin(x*.50)*3*(1-ridge);
      im.data[k]=103+ridge*111+v0;im.data[k+1]=121+ridge*101+v0;im.data[k+2]=127+ridge*102+v0;
    }g.putImageData(im,0,0);
  });return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.72,metalness:.13});
}
function workshopFloor(scene,x,z,w,d){
  const rand=random(34912);
  const texture=canvasTexture(768,512,(c,W,H)=>{
    c.fillStyle='#827e72';c.fillRect(0,0,W,H);
    const pixels=c.getImageData(0,0,W,H);
    for(let i=0;i<pixels.data.length;i+=4){
      const grit=(rand()-.5)*12;
      for(let k=0;k<3;k++)pixels.data[i+k]+=grit;
    }
    c.putImageData(pixels,0,0);
    for(let j=1;j<5;j++){c.fillStyle='rgba(58,60,58,.55)';c.fillRect(j*W/5,0,1.5,H);}
    for(let j=1;j<4;j++)c.fillRect(0,H*j/4,W,1.4);
    for(let i=0;i<175;i++){
      const px=W*(.34+.50*rand()),py=H*(.28+.52*rand()),r=1+rand()**3*13;
      c.fillStyle='rgba(52,48,39,'+(.08+.14*rand())+')';c.beginPath();c.ellipse(px,py,r,r*(.48+.48*rand()),rand()*3.14,0,Math.PI*2);c.fill();
    }
    for(const px of [.22,.75]){
      const g=c.createRadialGradient(W*px,H*.48,1,W*px,H*.48,W*.29);
      g.addColorStop(0,'rgba(246,188,111,.59)');g.addColorStop(1,'rgba(247,191,126,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
    }
    c.strokeStyle='rgba(211,171,83,.66)';c.lineWidth=2.5;
    c.strokeRect(41,H*.77,W*.88,H*.17);
    for(let n=0;n<48;n++){
      c.beginPath();c.arc(W*.40+rand()*16,H*.1+rand()*31,H*.50+rand()*7,.29,1.87);
      c.lineWidth=1+rand()*2.3;c.strokeStyle='rgba(48,47,43,.075)';c.stroke();
    }
  });
  const floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:texture,roughness:.58,metalness:.09,emissive:'#d6ad7d',emissiveMap:texture,emissiveIntensity:.30}));
  floor.rotation.x=-Math.PI/2;floor.position.set(x,.1245,z);floor.receiveShadow=true;scene.add(floor);
}
function archHangar(scene,k,signs){
  const X=-54.3,Z=26.35,half=6.45,deep=4.55,eave=2.04,crown=2.34;
  const arch=(u,y=0)=>eave+crown*(1-u*u)+y;
  const pos=[],uv=[],ix=[];
  for(let i=0;i<=48;i++)for(let j=0;j<2;j++){
    const u=i/24-1;pos.push(X+u*half,arch(u),Z+(j?deep:-deep));uv.push(i/48,j);
    if(i<48&&j===0){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const roof=new T.BufferGeometry();roof.setAttribute('position',new T.Float32BufferAttribute(pos,3));roof.setAttribute('uv',new T.Float32BufferAttribute(uv,2));roof.setIndex(ix);roof.computeVertexNormals();
  const shell=new T.Mesh(roof,roofMaterial());shell.name='Bowstring maintenance hangar';shell.castShadow=true;shell.receiveShadow=true;scene.add(shell);
  const dark='#465456',beam='#a39a83',siding='#657b78',masonry='#777977';
  for(let j=0;j<=4;j++){
    const z=Z-deep+j*deep*.5;
    for(let i=0;i<12;i++){
      const u=i/6-1,v=(i+1)/6-1,xx=X+u*half,nx=X+v*half;
      k.beam([xx,arch(u)-.053,z],[nx,arch(v)-.053,z],.095,.115,dark);
      k.beam([xx,arch(u)-.48,z],[nx,arch(v)-.48,z],.075,.075,beam);
      k.beam([xx,arch(u)-(i%2?.48:.07),z],[nx,arch(v)-(i%2?.07:.48),z],.053,.053,beam);
    }
    for(const side of [-1,1]){k.box(X+side*half,eave/2,z,.15,eave,.15,dark);k.box(X+side*half,.21,z,.27,.35,.27,masonry);}
  }
  k.box(X+half,1.0,Z,.16,2.,deep*2,siding);
  k.box(X,1.06,Z+deep,half*2,2.08,.13,siding);
  for(let i=-5;i<=5;i++){const x=X+i*1.09;const h=arch(i*1.09/half)-2.14;
    k.box(x,2.09+h*.48,Z+deep,.99,Math.max(.1,h*.93),.11,'#9aa298');
    if(h>.45){
      k.box(x,2.18+h*.4,Z+deep+.066,.87,h*.56,.015,'#dbb27a',k.lit);
      k.box(x,2.18+h*.4,Z+deep+.080,.031,h*.56,.022,dark);k.box(x,2.18+h*.4,Z+deep+.080,.87,.027,.02,dark);
    }
  }
  for(let z=Z-deep+.70;z<Z+deep;z+=2.34){
    for(const side of [-1,1]){
      const x=X+side*3.63,y=arch(3.63/half)-.63;
      for(const dx of [-.39,.39])k.beam([x+dx,y+.04,z],[x+dx,arch((x+dx-X)/half)-.07,z],.018,.018,'#777f79');
      k.box(x,y,z,1.08,.092,.20,'#707b79',k.metal);
      k.box(x,y-.055,z,.96,.019,.132,'#ffe0a8',k.lit);
    }
  }
  k.box(X,.098,Z,half*2,.049,deep*2,'#908b7f');
  workshopFloor(scene,X,Z,half*2-.02,deep*2-.02);
  // A partially folded bifold door leaves the front truss and workshop visible.
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=X+side*(half-.25-.18*i),z=Z-deep+.3*(i%2);
      k.box(x,1.02,z,.33,1.92,.67,siding,k.metal,[0,side*(i%2?.48:-.48),0]);
      k.box(x,1.38,z-.34,.22,.40,.03,'#9dacaa',k.metal);
    }
  }
  for(let x=X-5.1;x<X+4.4;x+=2.36){
    k.box(x,.43,Z+deep-.59,2.02,.78,.61,'#79574a');k.box(x,.87,Z+deep-.59,2.14,.085,.72,'#a7a99e',k.metal);
    for(let j=0;j<4;j++){k.box(x,.17+j*.17,Z+deep-.916,1.87,.122,.03,'#8b5041');k.box(x,.18+j*.17,Z+deep-.94,.64,.023,.034,'#bebeb0',k.metal);}
    k.box(x,1.45,Z+deep-.16,1.89,.83,.057,'#705f4a');
    for(let j=0;j<7;j++){
      const xx=x-.73+j*.235,y=1.43+.2*Math.sin(j*2.4);
      const size=.79+.055*j;
      const nz=Z+deep-.23;
      k.beam([xx,y-.14*size,nz],[xx+.04*size,y+.08*size,nz],.026,.027,'#b7bbb7');
      k.beam([xx+.04*size,y+.07*size,nz],[xx+.005,y+.13*size,nz],.023,.022,'#bcc1bb');
      k.beam([xx+.04*size,y+.07*size,nz],[xx+.077*size,y+.12*size,nz],.023,.022,'#bcc1bb');
    }
  }
  // Hoist, suspended chain and a four-cylinder engine on a wheeled stand.
  const hx=X+3.5,hz=Z+.68;
  for(const side of [-1,1]){
    k.beam([hx+side*.82,.15,hz-.56],[hx+side*.82,2.34,hz],.09,.09,'#bd9650');
    k.beam([hx+side*.82,.15,hz+.56],[hx+side*.82,2.34,hz],.09,.09,'#bd9650');
    for(const zz of [-.52,.52])k.ball(hx+side*.82,.16,hz+zz,.15,.17,.12,'#353a3c');
  }
  k.box(hx,2.37,hz,1.9,.14,.17,'#d3aa55');
  k.box(hx+.11,2.22,hz,.24,.19,.23,'#986743');
  k.beam([hx+.11,2.15,hz],[hx+.11,1.26,hz],.025,.025,'#5b5d59');
  k.box(hx,.96,hz,.43,.33,.65,'#656d6c');
  for(const dx of [-.28,.28])for(let n=0;n<2;n++){
    const zz=hz-.19+n*.34;
    k.box(hx+dx,1.0,zz,.29,.24,.24,'#979992');
    for(let j=0;j<4;j++)k.box(hx+dx,.91+j*.057,zz,.33,.018,.28,'#4b5556');
  }
  // A wheeled engine cradle supports the cylinders while the hoist takes the load.
  for(const dx of [-.31,.31]){
    for(const dz of [-.23,.23])k.ball(hx+dx,.185,hz+dz,.118,.126,.074,'#363e3e');
    k.box(hx+dx,.29,hz,.075,.078,.64,'#767b70');
    k.beam([hx+dx,.32,hz-.21],[hx+dx*.60,.77,hz+.12],.066,.066,'#8b7763');
    k.beam([hx+dx,.32,hz+.21],[hx+dx*.60,.77,hz-.12],.066,.066,'#8b7763');
    k.beam([hx+.11,1.27,hz],[hx+dx*.81,1.095,hz+.085],.020,.020,'#b3a482');
  }
  k.box(hx,.79,hz,.55,.09,.50,'#606961');
  // An air compressor, coiled hose and mechanic's tool trolley occupy the side wall.
  const cx=X+5.33,cz=Z-1.11;
  k.ball(cx,.49,cz,.64,.55,1.27,'#697f7f');
  k.box(cx,.83,cz,.35,.14,.51,'#525d61');
  k.box(cx,.97,cz+.10,.25,.19,.27,'#818786');
  for(let n=0;n<5;n++)k.box(cx,.88+n*.035,cz+.10,.28,.013,.30,'#646d71');
  for(const off of [-.24,.24]){
    k.ball(cx+off,.208,cz+.39,.12,.17,.16,'#414749');
    k.box(cx+off,.196,cz-.38,.06,.14,.07,'#5a6261');
  }
  for(let i=0;i<3;i++){
    let previous;
    for(let j=0;j<=20;j++){
      const a=j*Math.PI/10;
      const p=[cx-.58+.44*Math.cos(a)+i*.028,.151+i*.021,cz-.33+.31*Math.sin(a)];
      if(previous)k.beam(previous,p,.021,.021,'#8e643f',k.matte,true);
      previous=p;
    }
  }
  const cartX=X-3.98,cartZ=Z+1.48;
  k.box(cartX,.51,cartZ,.73,.54,.43,'#92533f');
  k.box(cartX,.805,cartZ,.80,.048,.48,'#a9aba2',k.metal);
  for(let i=0;i<4;i++)k.box(cartX,.32+i*.127,cartZ-.22,.59,.022,.035,'#afb1a7');
  for(const dx of [-.27,.27])for(const dz of [-.15,.15])k.ball(cartX+dx,.185,cartZ+dz,.088,.12,.073,'#373d3f');
  signs.add('ATLANTIC AVIATION',X,1.55,Z+deep+.09,6.65,.55,{bg:'#26485c',fg:'#ede9d8'});
  signs.add('ATLANTIC',X,3.64,Z-deep-.10,3.93,.42,{bg:'#284c63',fg:'#e4e4d5',reverse:true});
  // Timber-and-stone welcome canopy at the apron office end of the FBO.
  for(const dx of [-1.18,1.18]){
    k.box(X+4.56+dx,.32,Z+deep+.91,.35,.53,.35,'#a29782');
    k.box(X+4.56+dx,1.17,Z+deep+.91,.19,1.23,.20,'#927452');
    k.beam([X+4.56+dx,1.78,Z+deep+.91],[X+4.56,2.21,Z+deep+.91],.095,.095,'#8b704e');
    k.box(X+4.56+dx*.5,2.01,Z+deep+.49,1.43,.12,1.14,'#988d76',k.metal,[0,0,-Math.sign(dx)*.31]);
  }
  k.box(X+4.56,1.62,Z+deep+.93,2.63,.11,.14,'#8d7559');
  k.box(X+4.56,.92,Z+deep+.085,1.54,1.54,.067,'#748987',k.metal);
  for(let q=-1;q<=1;q++)k.box(X+4.56+.51*q,.95,Z+deep+.14,.037,1.52,.038,'#665c4c');
  k.box(X+4.56,1.61,Z+deep+.89,.67,.049,.13,'#ffe0a5',k.lit);
  k.box(X+7.41,.61,Z-.10,.30,1.06,.75,'#88785e');k.box(X+7.41,1.16,Z-.10,1.85,.65,.22,'#5c5c4e');
  signs.add('ATLANTIC  FBO',X+7.41,1.16,Z+.015,1.78,.36,{bg:'#335a6a',fg:'#f4e2b9'});
  return {X,Z};
}
function vehicleGarage(k,s){
  const X=60.1,Z=25.25,W=17.4,D=7.8,front=Z-D/2,back=Z+D/2,floorY=.139;
  k.box(X,.0845,Z,W,.109,D,'#767d7d');k.box(X,1.81,back,W,3.52,.18,'#7a7d72');
  for(const edge of [-1,1])k.box(X+edge*W/2,1.73,Z,.16,3.33,D,'#748185');
  const bays=[54.5,60.1,65.7];
  for(const x of bays){
    const slope=Math.atan2(floorY-.073,.75);
    k.box(x,(floorY+.073)*.5-.015,front-.375,4.79,.030,Math.hypot(.75,floorY-.073),'#92938b',k.matte,[-slope,0,0]);
    const angle=-.145;
    k.box(x,3.5,Z,5.65,.21,D+.57,'#9b6051',k.metal,[angle,0,0]);
    k.box(x,3.64,Z,5.74,.12,D+.58,'#c6d0d4',k.matte,[angle,0,0]);
    for(let i=0;i<10;i++)k.box(x-2.62+i*.58,3.70,Z,.041,.038,D+.23,'#adbcc3',k.metal,[angle,0,0]);
    for(let i=0;i<4;i++)k.box(x,2.49+i*.20,front,5.22,.075,.15,'#787c76',k.metal);
    k.box(x,2.72,front-.091,4.55,.30,.03,'#dfbd8b',k.lit);
    for(let j=-2;j<=2;j++)k.box(x+j*.85,2.72,front-.118,.045,.32,.05,'#495454');
    k.box(x,1.12,back-.18,4.75,1.97,.05,'#b3a08b');
    k.box(x,2.78,Z+.45,2.75,.06,.14,'#ffd093',k.lit);
    for(const offset of [-2.5,2.5]){
      k.box(x+offset,1.46,front,.20,2.8,.23,'#6d6659');
      k.cyl(x+offset,.52,front-.45,.10,.86,'#e5b542');
      k.cyl(x+offset,.64,front-.45,.102,.15,'#3a3c39');
    }
    if(x===bays[2])for(let i=0;i<12;i++){
      let y=.26+i*.19;
      k.box(x,y,front-.02,4.78,.179,.14,i===8?'#727f83':'#8c6151');
      if(i===8)for(let j=0;j<5;j++)k.box(x-1.79+j*.9,y,front-.095,.71,.105,.013,'#5b7480');
    }
    k.box(x,2.78,back+.15,4.37,.59,.045,'#6e736c');
    for(let j=-2;j<=2;j++)k.box(x+j*.81,2.78,back+.185,.73,.46,.016,'#c8aa7e',k.lit);
  }
  for(let n=0;n<33;n++){const x=X-W/2+n*.54;k.box(x,1.33,back+.1,.036,2.48,.03,'#686e69');}
  // Wall vents, fire hose cabinets, rooftop chimney and snow stops.
  k.box(66,1.17,back+.13,1.06,1.79,.18,'#4c5a5d');
  k.box(66.32,1.07,back+.25,.075,.075,.045,'#b0b3a9',k.metal);
  k.box(62.7,1.26,back+.15,1.59,1.05,.30,'#5b666a');
  for(let n=0;n<11;n++)k.box(62.7,.84+n*.082,back+.32,1.46,.032,.034,'#9a9e97');
  for(const x of [52.4,67.3]){k.cyl(x,4.08,Z+.8,.15,.9,'#778181');k.cyl(x,4.58,Z+.8,.23,.1,'#889596');}
  s.add('FIELD MAINTENANCE',59.7,1.8,back+.15,5.68,.50);
  // Brine mixer, ribbed translucent tanks and recirculation manifold.
  for(let j=0;j<2;j++){
    const xx=70.2,zz=25.1+j*2.54;
    k.cyl(xx,.20,zz,.89,.25,'#747672');k.cyl(xx,1.20,zz,.82,1.86,'#a6aa98');
    for(let ring=0;ring<7;ring++)k.cyl(xx,.39+ring*.25,zz,.85,.051,'#959c92');
    k.ball(xx,2.13,zz,1.62,.38,1.62,'#c2c7bd');
    k.cyl(xx,2.36,zz,.18,.09,'#5c6563');
    for(let side of [-.63,.63])k.beam([xx+side,.42,zz],[xx+side,2.05,zz],.027,.027,'#626963');
    k.beam([xx,.46,zz],[xx-.98,.46,zz],.085,.085,'#4b6269',k.metal,true);
  }
  k.beam([69.22,.46,25.1],[69.22,.46,27.64],.12,.12,'#4b6269',k.metal,true);
  // Mobile tool benches in the second bay and red emergency equipment.
  for(let j=0;j<3;j++){
    const x=63.75+j*1.30;
    k.box(x,.54,Z,1.09,.78,.67,'#915143');k.box(x,.98,Z,1.20,.08,.72,'#a9aaa0');
    for(let n=0;n<4;n++)k.box(x,.28+n*.15,Z-.35,.86,.025,.03,'#b4b4a9');
  }
  return {bayX:bays[0],front,floorY};
}
function fieldLights(scene){
  // Real photometric pools catch the nacelles, the service crews and the wet
  // concrete; diffuse spill is separate from the visible lenses.
  for(const [x,z,tx,tz,intensity] of [[-39,24.3,-26,17,155],[-12,24.3,-3,16,115],[13,24.3,22,16,115],[40,24.3,31,17,155]]){
    const spot=new T.SpotLight(0xffcf94,intensity,24,.82,.72,2);
    spot.position.set(x,5.49,z);spot.target.position.set(tx,.24,tz);scene.add(spot,spot.target);
  }
}
function rescueStation(k,signs){
  const X=8.1,Z=-14.05,y=.53;
  k.box(X,y-.04,Z,8.85,.43,3.53,'#9c998c');
  k.box(X,y+.82,Z,8.53,1.63,3.26,'#976e58');
  k.box(X,y+1.71,Z-.15,8.89,.19,3.65,'#767c6b');
  k.box(X,y+1.84,Z-.15,8.89,.10,3.65,'#bcc9c9');
  for(const dx of [-2.84,-.56,1.72]){
    k.box(X+dx,y+.77,Z+1.649,1.98,1.41,.08,'#6c776f');
    for(let i=0;i<7;i++)k.box(X+dx,y+.22+i*.19,Z+1.703,1.89,i===5?.114:.018,.026,i===5?'#b6b9a0':'#485854');
    for(const s of [-1,1])k.cyl(X+dx+s*.99,y+.26,Z+1.92,.039,.46,'#d5af59');
    k.box(X+dx,y+1.52,Z+1.71,.44,.052,.12,'#eaca93',k.lit);
  }
  k.box(X+3.24,y+.68,Z+1.647,.58,1.23,.091,'#6c7467');k.box(X+3.24,y+.91,Z+1.71,.32,.27,.038,'#a2ab99');
  signs.add('AIRPORT OPERATIONS  /  ARFF',X,y+1.77,Z+1.71,4.92,.29,{bg:'#50594c',fg:'#e5e2cd'});
}
export function createWorkshops(scene,{activityLayer}={}) {
  const root=new T.Group();root.name='Flight service and winter operations';scene.add(root);
  const k=new Kit(root),signs=signFactory(k);
  yardSurface(root,-52.15,20.05,19.70,23.72,1133);
  yardSurface(root,57.35,19.08,29.10,21.72,2241);
  archHangar(root,k,signs);const garage=vehicleGarage(k,signs);
  rescueStation(k,signs);
  const activity=new T.Group();activity.name='Illustrated workshop operations';(activityLayer||root).add(activity);
  const activityKit=new Kit(activity),plane=createSkywagon(activity,activityKit),plow=createSnowplow(root,k,garage,activity);activityKit.draw();
  signs.draw();k.draw();fieldLights(scene);
  return (time,camera)=>{const enabled=!activityLayer||activityLayer.visible;if(enabled)plane(time,camera);plow(time,camera,enabled);};
}
