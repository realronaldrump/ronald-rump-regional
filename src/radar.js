import * as T from 'three';
import {RADAR_SITE,sweepAngle} from './surveillance.js';
import {Kit} from './terminal-kit.js';

export function createRadarAntenna(scene){
  const {x,z}=RADAR_SITE,base=new Kit(scene),turn=new T.Group();scene.add(turn);
  base.box(x,.19,z,1.48,.26,1.48,'#8a8c83');
  const height=3.75,pts=[];
  for(const a of [0,Math.PI*2/3,Math.PI*4/3])pts.push([Math.cos(a),Math.sin(a)]);
  for(let j=0;j<3;j++){
    const [a,b]=pts[j],[c,d]=pts[(j+1)%3];
    base.beam([x+a*.67,.25,z+b*.67],[x+a*.29,height,z+b*.29],.085,.085,'#828b8c');
    for(let k=0;k<4;k++){
      const y=.3+k*.82,r=.65-k*.087;
      base.beam([x+a*r,y,z+b*r],[x+c*(r-.087),y+.82,z+d*(r-.087)],.049,.049,'#858e8e');
      base.beam([x+a*r,y,z+b*r],[x+c*r,y,z+d*r],.054,.054,'#8b9390');
    }
  }
  base.cyl(x,height,z,.31,.24,'#657379');base.draw();
  const top=new Kit(turn);turn.position.set(x,height+.14,z);
  top.box(0,.30,.01,1.52,.43,.21,'#b5c1bd');
  for(let i=-4;i<=4;i++)top.box(i*.15,.30,-.111,.029,.36,.024,'#d4d8c9');
  top.box(0,.30,.16,.55,.27,.14,'#626f74');
  for(const xx of [-.56,.56])top.beam([0,.03,0],[xx,.23,.05],.048,.045,'#78878b');
  top.draw();return time=>{turn.rotation.y=-sweepAngle(time);};
}
