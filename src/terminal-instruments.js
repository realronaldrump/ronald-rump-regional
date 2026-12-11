import * as THREE from 'three';
import {canvasTexture,TAU} from './terminal-kit.js';

function horizontal(root,map,w,d,x,y,z) {
  const obj=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  obj.rotation.x=-Math.PI/2;obj.position.set(x,y,z);root.add(obj);return obj;
}
export function consoleMarkings(desk,radio){
  const letters=canvasTexture(1040,330,(c,w,h)=>{
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e8e8d8';
    const keyrows=[['ESC','1','2','3','4','5','6','7','8','9','0','−','CLR'],['TAB','Q','W','E','R','T','Y','U','I','O','P','[',']'],['CTL','A','S','D','F','G','H','J','K','L',';','↵','ENT']];
    for(let r=0;r<3;r++)for(let j=0;j<13;j++){c.font='bold '+(keyrows[r][j].length>1?23:33)+'px monospace';c.fillText(keyrows[r][j],(j+.5)*w/13,(r+.5)*h/3);}
  });horizontal(desk,letters,.507,.133,-.031,.256,.222);
  const paper=canvasTexture(1024,330,(c,w,h)=>{
    for(let i=0;i<4;i++){
      const x=i*256;c.fillStyle=['#e6dcc2','#d9c7a7','#ede4ca','#bccfca'][i];c.fillRect(x+3,4,249,322);
      c.strokeStyle='#8c998c';c.lineWidth=2;for(const q of [58,119,179,238,282]){c.beginPath();c.moveTo(x+11,q);c.lineTo(x+241,q);c.stroke();}
      c.textBaseline='middle';c.fillStyle='#3e504c';c.font='bold 36px monospace';c.fillText(['LOCAL','RWY 15','RWY 33','GROUND'][i],x+13,34);
      c.font='25px monospace';for(const [k,line] of ['RWY 15 / 33','ASPEN TWR','121.90 GND','ASE   /   CO'].entries())c.fillText(line,x+14,88+k*51);
      c.strokeStyle='#65645c';c.beginPath();c.moveTo(x+140,284);c.bezierCurveTo(x+153,230,x+184,326,x+218,254);c.stroke();
    }
  });
  for(let i=0;i<4;i++){
    const texture=paper.clone();texture.repeat.set(.25,1);texture.offset.set(i*.25,0);texture.needsUpdate=true;
    horizontal(desk,texture,.080,.242,-.65+i*.086,.239+i*.006,.02);
  }
  // Legends are silk-screened on the cap faces, including the local/ground transmitter toggles.
  const buttons=canvasTexture(980,348,(c,w,h)=>{c.textAlign='center';c.textBaseline='middle';c.fillStyle='#d5ddd2';c.font='bold 22px monospace';
    const rows=[['TX','TWR','GND','APP','G/G','VHF','UHF'],['RX','MON','PRI','SEC','TEL','REC','ALL'],['1','2','3','4','5','6','PTT']];
    rows.forEach((row,r)=>row.forEach((word,i)=>c.fillText(word,(i+.5)*w/7,(r+.5)*h/3)));
  });horizontal(radio,buttons,.70,.36,.14,.103,-.02);
  const digits=canvasTexture(768,128,c=>{c.fillStyle='#1d3336';c.fillRect(0,0,768,128);c.font='26px monospace';c.fillStyle='#93b6b2';c.fillText('TWR',19,38);c.fillText('GND',395,38);c.font='bold 54px monospace';c.fillStyle='#b8d3bf';c.fillText('118.85',19,100);c.fillText('121.90',395,100);});
  horizontal(radio,digits,.82,.105,.19,.096,-.258);
}
export function cabSurfaces(){
  const carpet=canvasTexture(256,256,(c,w,h)=>{
    c.fillStyle='#6b7876';c.fillRect(0,0,w,h);
    for(let y=1;y<h;y+=3){c.fillStyle=y%2?'rgba(23,40,44,.10)':'rgba(208,211,198,.10)';c.fillRect(0,y,w,1);}
    for(let x=1;x<w;x+=4){c.fillStyle=x%3?'rgba(91,104,99,.14)':'rgba(193,194,182,.14)';c.fillRect(x,0,1,h);}
    c.strokeStyle='#485650';c.lineWidth=3;c.strokeRect(0,0,256,256);
    for(const [x,y] of [[9,9],[247,247]]){c.fillStyle='#69746e';c.beginPath();c.arc(x,y,2.8,0,TAU);c.fill();c.fillStyle='#44524d';c.fillRect(x-1.5,y,3,1);}
  });
  const soffit=canvasTexture(256,256,(c,w,h)=>{
    c.fillStyle='#b4ab93';c.fillRect(0,0,w,h);
    c.fillStyle='#827c6e';for(let y=3;y<h;y+=8)for(let x=(y%16?3:7);x<w;x+=8)c.fillRect(x,y,1.65,1.65);
    c.strokeStyle='#8b887b';c.lineWidth=3;c.strokeRect(0,0,w,h);
  });
  for(const t of [carpet,soffit]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(6,6);}
  return {
    carpet:new THREE.MeshStandardMaterial({map:carpet,roughness:.94,emissiveMap:carpet,emissive:'#c6c9b8',emissiveIntensity:.24}),
    soffit:new THREE.MeshStandardMaterial({map:soffit,roughness:.81,emissiveMap:soffit,emissive:'#e3c392',emissiveIntensity:.62})
  };
}
