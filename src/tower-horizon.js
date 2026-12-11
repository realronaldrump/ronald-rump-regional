import * as T from 'three';
import {noise} from './landTerrain.js';
import {cloudGrain} from './weather-volume.js';
import {unprojectPlan,reliefHeight} from './miniature-map.js';

// Extend the miniature's selective map projection to the surrounding USGS
// survey. The distant relief sits below the edge of the model and only appears
// when the eye is down in the valley or flying out over the mountains.
export function surveyRelief(ground){
  const points=[],triangles=[],nx=302,nz=230;
  const axis=(i,n,extent)=>{const u=i*2/n-1;return u*(extent+740*Math.abs(u)**10);};
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=axis(i,nx,510),z=axis(j,nz,410);
    const [east,south]=unprojectPlan(x,z);
    const radius=Math.max(Math.abs(x)/108,Math.abs(z)/59);
    const surveyed=reliefHeight(ground(east,south));
    // Past the survey boundary an exact clamped edge would extrude into
    // horizontal streaks. Fade to low-frequency ranges in the far haze.
    const outer=T.MathUtils.smoothstep(Math.max(Math.abs(east),Math.abs(south)),45500,60000);
    const ridge=(1-Math.abs(noise(x*.013,z*.011)*2-1))*16+(noise(x*.025,z*.026)-.5)*9;
    const relief=T.MathUtils.lerp(surveyed,9+noise(x*.004,z*.005)*35+ridge,outer);
    // Leave the entire excavation (including its front lip) below grade.
    const base=T.MathUtils.lerp(-18,-1.2,T.MathUtils.smoothstep(Math.abs(x),36,68));
    const y=T.MathUtils.lerp(base,relief,T.MathUtils.smoothstep(radius,1.12,1.41));
    points.push(x,y,z);
    const k=i+j*(nx+1);
    if(i<nx&&j<nz)triangles.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(triangles);geo.computeVertexNormals();
  return geo;
}

const shared=`
  uniform float phase,clock,cloud;
  uniform vec3 sunDir;
  uniform sampler2D gusts;
  vec3 palette(vec3 moon,vec3 gold,vec3 day){
    return mix(mix(moon,gold,min(1.,phase)),day,max(0.,phase-1.));
  }
  vec3 haze(){
    return mix(palette(vec3(.082,.167,.37),vec3(.46,.32,.41),vec3(.57,.77,1.)),vec3(.23,.31,.45),cloud*.57);
  }
`;
function mountains(ground,uniforms){
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:true,
    vertexShader:`varying vec3 rock,slope;
      void main(){
        rock=position;slope=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:shared+`
      varying vec3 rock,slope;
      uniform float immersion;
      void main(){
        float dist=distance(cameraPosition,rock);
        vec3 facet=normalize(cross(dFdx(rock),dFdy(rock)));
        vec3 n=normalize(mix(slope,facet,.38));
        vec3 grain=texture2D(gusts,(rock.xz+rock.y*vec2(.35,.9))*.018).rgb;
        vec3 detail=texture2D(gusts,rock.xz*.103).rgb;
        float treeLine=smoothstep(15.,40.,rock.y+grain.r*8.);
        float snow=smoothstep(.51,.84,n.y*.5+.42*grain.g+.3*treeLine+.23*(detail.g-.5));
        float lobe=max(.0,dot(n,sunDir));
        vec3 ambient=palette(vec3(.023,.054,.104),vec3(.14,.22,.38),vec3(.24,.38,.54));
        vec3 sun=palette(vec3(.045,.061,.09),vec3(1.05,.47,.245),vec3(.74,.69,.56));
        vec3 col=(ambient+sun*lobe*(1.-cloud*.66)*smoothstep(.04,.7,lobe+rock.y*.014))
          *mix(vec3(.22,.28,.35),vec3(.91,.95,1.),snow)*(.61+grain.r*.77);
        float air=1.-exp(-dist*(.00089+cloud*.0018));
        col*=.74+.41*detail.r;
        col*=mix(vec3(.55,.71,.96),vec3(1.),smoothstep(3.,42.,rock.y));
        col=mix(col,haze(),air*air*.75+air*.22);
        col=mix(col,haze(),smoothstep(725.,1190.,dist));
        gl_FragColor=vec4(col,immersion);
      }`});
  const mesh=new T.Mesh(surveyRelief(ground),mat);
  mesh.name='Roaring Fork Valley • USGS relief';mesh.renderOrder=-55;
  return mesh;
}

// A broken cloud deck gives distant flights parallax even when the ground is
// far below them. Its underside is invisible from ground and tower cameras.
function highClouds(uniforms){
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 at;
      void main(){
        at=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
    fragmentShader:shared+`
      varying vec3 at;
      void main(){
        vec2 uv=at.xz*vec2(.0017,.0031)-clock*vec2(.00084,.00014);
        vec3 n=texture2D(gusts,uv).rgb;
        vec3 m=texture2D(gusts,uv*3.75+n.r*.24).rgb;
        vec3 f=texture2D(gusts,uv*11.4+m.g*.084).rgb;
        float density=.53*n.r+.27*m.r+.14*f.r+.06*f.g;
        float coverage=smoothstep(.46,.67,density);
        float lit=smoothstep(.45,.68,density+.103*(f.b-.5));
        vec3 top=palette(vec3(.103,.19,.34),vec3(1.34,.83,.63),vec3(1.4,1.45,1.52));
        vec3 shade=palette(vec3(.03,.061,.12),vec3(.17,.195,.34),vec3(.28,.42,.59));
        float dist=length(at-cameraPosition);
        vec3 color=mix(mix(shade,top,lit),haze(),smoothstep(330.,1050.,dist));
        gl_FragColor=vec4(color,coverage*smoothstep(109.,151.,cameraPosition.y)*(1.-smoothstep(850.,1410.,dist))*.93);
      }`});
  const layer=new T.Mesh(new T.PlaneGeometry(3800,3800),mat);
  layer.name='High alpine cloud deck';layer.rotation.x=-Math.PI/2;
  layer.position.y=92;layer.renderOrder=-53;return layer;
}
export function towerHorizon(scene,ground){
  const uniforms={...scene.userData.light,immersion:{value:0},gusts:{value:cloudGrain()},size:{value:new T.Vector2()}};
  const distant=mountains(ground,uniforms),clouds=highClouds(uniforms);scene.add(distant,clouds);
  // One full-screen triangle. In a wide view the horizon becomes a softly
  // lit backdrop behind the cutaway. Close cameras see a world-oriented sky.
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const mat=new T.ShaderMaterial({uniforms,depthWrite:false,
    vertexShader:`varying vec3 ray;varying vec2 screen;
      void main(){
        gl_Position=vec4(position.xy,1.,1.);
        screen=.5+.5*position.xy;
        ray=vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);
      }`,
    fragmentShader:shared+`
      varying vec3 ray;varying vec2 screen;
      uniform vec2 size;
      uniform float immersion;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float stars(vec2 p){
        vec2 cell=floor(p);float id=hash(cell);
        vec2 pt=fract(p)-.18-.64*vec2(hash(cell+35.),hash(cell+11.));
        float r=dot(pt,pt);
        return step(.86,id)*pow(id,13.)*(.87+.13*cos(id*720.+clock*.61))
          *(.38*exp(-r*980.)+.022*exp(-r*62.));
      }
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=screen;uv.x=(uv.x-.5)*size.x/size.y+.5;
        float h=mix((uv.y-.59)*.92,d.y+.00076*max(0.,cameraPosition.y-32.),immersion);
        float sunset=max(0.,1.-abs(phase-1.));
        float toward=max(0.,dot(d,sunDir));
        float side=mix(exp(-pow(abs(uv.x-.16)*1.95,2.)),pow(toward,4.),immersion);
        vec3 top=palette(vec3(.008,.022,.067),vec3(.017,.073,.165),vec3(.06,.23,.50));
        vec3 horizon=haze()+vec3(1.39,.231,.027)*side*sunset;
        vec3 sky=mix(horizon,top,smoothstep(-.018,.31,h));
        vec2 wind=clock*vec2(.00062,.00020);
        vec2 coord=mix(uv*vec2(.55,2.7)+d.xz*.06,d.xz/(.45+max(.0,h))*.46,immersion);
        vec3 band=texture2D(gusts,coord-wind).rgb;
        float cirrus=texture2D(gusts,coord*vec2(2.93,6.14)-wind*1.73+band.r*.24).g;
        float cloudiness=smoothstep(.38,.76,band.r+.14*band.g+.18*(cirrus-.5));
        float thin=mix(.28,.61,immersion)*smoothstep(.0,.13,h)*(1.-smoothstep(.21,.59,h));
        sky=mix(sky,horizon*(.72+.45*band.g),cloudiness*thin);
        sky+=(1.-cloud)*immersion*pow(toward,85.)*vec3(1.,.53,.28)*phase;
        sky+=immersion*smoothstep(.99979,.99988,toward)*(1.-cloud)*vec3(7.,5.,3.)*phase;
        vec2 field=mix(uv,d.xy+vec2(d.z*.61,0.),immersion);
        sky+=stars(field*45.)*(1.-cloud)*smoothstep(.09,.26,h)*max(0.,1.-phase*.73);
        if(immersion<1.){
          // Receding ridges and a very soft shadow below the suspended model.
          float x=uv.x+.064*d.x;
          for(int i=0;i<3;i++){
            float f=float(i);
            vec3 n=texture2D(gusts,vec2(x*(.69+.23*f),.21+f*.23)).rgb;
            float rough=texture2D(gusts,vec2(x*5.5,.58+f*.121)).g;
            float crest=.64-.099*f+.23*(n.r-.48)+.089*(n.g-.5)+.019*n.b+.017*rough;
            float edge=1.-smoothstep(crest-.0025,crest+.0025,uv.y);
            vec3 ridge=mix(top,horizon,.39-.15*f)*vec3(.61,.89,1.2);
            sky=mix(sky,ridge,(1.-immersion)*edge*.82);
          }
          float pool=exp(-dot((uv-vec2(.5,.125))*vec2(2.36,11.),(uv-vec2(.5,.125))*vec2(2.36,11.)));
          vec3 base=vec3(.010,.022,.047)*(1.-.83*pool);
          vec3 studio=mix(base,sky*.45,smoothstep(.08,.58,uv.y));
          studio*=1.-.31*smoothstep(.24,1.28,abs(uv.x-.5));
          sky=mix(studio,sky,immersion);
        }
        gl_FragColor=vec4(sky,1.);
      }`});
  const sky=new T.Mesh(geo,mat);sky.renderOrder=100;sky.name='Colorado sky';sky.frustumCulled=false;sky.raycast=()=>{};
  scene.add(sky);
  let previous;
  return (camera,view,distance,dt)=>{
    const regional=view==='tower'||view==='flight'||view==='traffic';
    const goal=regional?1:1-T.MathUtils.smoothstep(distance,78,159);
    let amount=previous===undefined?goal:T.MathUtils.damp(previous,goal,7.5,dt);
    if(Math.abs(amount-goal)<.001)amount=goal;
    previous=amount;
    uniforms.immersion.value=amount;
    uniforms.size.value.set(camera.aspect,1);
    distant.visible=amount>.001;
    clouds.visible=camera.position.y>109&&regional;
  };
}
