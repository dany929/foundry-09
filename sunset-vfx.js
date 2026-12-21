import { plantLights } from './roof-plant.js';
import {bridgeFit,bridgeX} from './bridge-registration.js';
import {SUNSET_CLOUD_GLSL} from './sunset-clouds.js';

// Small bounded participating powder on an exposed surface, not snow stuck
// to the camera. The separate plume shader uses actual resolved opaque depth.
// This material writes neither silhouettes, contact shadows nor collisions.
const windX=-.932,windZ=-.362;
const sites=[
 // x, y, z (m), travel, spread, rise, weight, count
 [ 7.10,10,113.2,10.3,1.74,.18,.78,5],
 [ 7.10,10,104.5,14.6,1.82,.23,.99,7],
 [ 7.05,10, 81.2,15.2,2.08,.24,.85,6],
 [ 6.73,10, 61.1,12.8,1.65,.19,.78,5],
 [ 7.07,10, 42.0, 9.7,1.68,.16,.62,4],
 [ 47.4, 0, 65.1,13.8,2.34,.28,.54,6],
 [-40.2, 0, 63.2,12.8,2.86,.27,.62,6],
 [-54.2, 2.30,26.0,9.6,1.22,.17,.54,4],
 [ 77.1, 0, 33.6,10.9,2.68,.26,.63,6],
 [ 80.9, 0,-23.4,15.0,2.86,.26,.62,5],
];
const marks=[
  [-1.72,89.046,20.61,.106,.144,0],
  [ 1.72,89.046,20.61,.106,.144,.26],
  ...plantLights
];
const randomField=T=>{
 // Tile, not frame noise. Combining two periodical octaves avoids the
 // repeating triangular pattern from camera-facing cards.
 const N=24,d=new Uint8Array(N**3),w=new Float32Array(d.length);
 let s=0x11acbce;
 const r=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)*2.3283064365386963e-10);
 const l=(a,b,t)=>a+(b-a)*t, e=t=>t*t*(3-2*t);
 for(const [k,amp] of [[3,.58],[6,.33],[12,.16],[24,.08]]){
  const g=Float32Array.from({length:k**3},r);
  const a=(x,y,z)=>g[(x%k)+k*(y%k)+k*k*(z%k)];
  for(let z=0,A=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const X=k*x/N,Y=k*y/N,Z=k*z/N,i=X|0,j=Y|0,lz=Z|0;
   const u=e(X-i),v=e(Y-j),p=e(Z-lz);
   w[A++]+=amp*(l(l(l(a(i,j,lz),a(i+1,j,lz),u),l(a(i,j+1,lz),a(i+1,j+1,lz),u),v),
                 l(l(a(i,j,lz+1),a(i+1,j,lz+1),u),l(a(i,j+1,lz+1),a(i+1,j+1,lz+1),u),v),p)-.5);
  }
 }
 for(let i=0;i<d.length;i++)d[i]=Math.round(255*Math.min(1,Math.max(0,.5+1.37*w[i])));
 const map=new T.Data3DTexture(d,N,N,N);
 map.name='Evening / prefiltered snow powder';
 map.format=T.RedFormat;map.type=T.UnsignedByteType;map.unpackAlignment=1;
 map.minFilter=map.magFilter=T.LinearFilter;map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping;map.needsUpdate=true;
 return map;
};

const vert=`
attribute vec4 ventPosition,ventFlow,ventShape;
uniform float eTime,eIsOrtho;
uniform vec4 eBridge;
varying vec3 eEntry,eView,eDraw,eExtent,eCenter;
varying vec4 eSwirl;
const vec2 eAxis=vec2(${windX},${windZ}),eCross=vec2(${-windZ},${windX});
float load(vec2 xz){
 if(abs(ventPosition.y-2.30)<.06){
  float shoulder=abs(xz.x)+max(max(xz.y-36.,-31.-xz.y),0.);
  return 1.-smoothstep(61.9,62.9,shoulder);
 }
 if(abs(ventPosition.y-10.)>.06)return 1.;
 vec2 banks=mix(eBridge.xy,eBridge.zw,clamp((xz.y-36.)/79.,0.,1.));
 return smoothstep(banks.x+.25,banks.x+1.7,xz.x)
       *(1.-smoothstep(banks.y-.95,banks.y-.18,xz.x))
       *smoothstep(34.79,37.81,xz.y);
}
void main(){
 float life=fract(ventFlow.x+eTime*ventFlow.y);
 float dwell=smoothstep(.04,.22,life)*(1.-smoothstep(.62,.98,life));
 float phase=eTime*.66+ventFlow.z;
 float gust=.272+.728*pow(.5+.5*sin(phase+sin(.36*phase)),2.4);
 vec2 loc=ventPosition.xz+eAxis*(ventPosition.w*life)+eCross*
   (.48*sin(4.8*life+ventFlow.z)*life+.071*sin(26.*life+ventFlow.z)*dwell);
 vec3 extent=vec3(ventShape.x*(.63+.68*life),ventShape.y*(.60+.45*life),ventShape.z*(.67+.38*life));
 vec3 center=vec3(loc.x,ventPosition.y+.04+extent.y*.62,loc.y);
 vec3 p=position*extent;
 vec2 xz=eAxis*p.x+eCross*p.z;
 vec3 w=center+vec3(xz.x,p.y,xz.y);
 vec3 dir=-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
 vec3 eye=cameraPosition-center;
 eEntry=position;eExtent=extent;eCenter=center;
 eView=vec3(dot(eye.xz,eAxis),eye.y,dot(eye.xz,eCross))/extent;
 eDraw=vec3(dot(dir.xz,eAxis),dir.y,dot(dir.xz,eCross))/extent;
 float dist=length((viewMatrix*vec4(center,1.)).xyz);
 float visibility=mix(smoothstep(.45,1.35,dist)*(1.-smoothstep(53.,117.,dist)),.42,eIsOrtho);
 eSwirl=vec4(load(loc)*dwell*gust*ventShape.w*visibility,life,ventFlow.z,ventFlow.w);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}
`;

function frag(cloudy,count){
 return `${cloudy?SUNSET_CLOUD_GLSL:'float s09CloudTrans(vec3 x){return .58;}'}
   uniform highp sampler3D eNoise;
   uniform float eTime,ePower,eIsOrtho;
   varying vec3 eEntry,eView,eDraw,eExtent,eCenter;
   varying vec4 eSwirl;
   void main(){
     if(eSwirl.x*ePower<.006)discard;
     vec3 line=normalize(mix(eEntry-eView,eDraw,eIsOrtho));
     vec3 dir=sign(line+.000006)*max(abs(line),.000006);
     vec3 a=(-vec3(1.)-eEntry)/dir,b=(vec3(1.)-eEntry)/dir;
     vec3 ends=max(a,b);
     float span=max(0.,min(min(ends.x,ends.y),ends.z));
     float depth=span*length(dir*eExtent),total=0.;
     const int steps=${count};
     for(int k=0;k<steps;k++){
       vec3 p=eEntry+(float(k)+.5)*span*dir/float(steps);
       p.z+=.29*sin(4.2*p.x+eSwirl.z-eTime*.78)+.086*sin(10.7*p.x+eTime*.595+eSwirl.z);
       p.y=(p.y+.224+.115*sin(3.6*p.x+eSwirl.z+eTime*.46))*1.27;
       float env=1.-smoothstep(.08,.96,dot(p,p));
       vec3 uv=vec3(p.x*.558-eSwirl.y*.75,p.y*.47+eSwirl.w,p.z*.571+eSwirl.z*.19);
       float swirl=texture(eNoise,uv+vec3(eTime*.033,0.,0.)).r;
       float grain=texture(eNoise,uv*2.13+vec3(-eTime*.069,.58,.39)).r;
       total+=env*smoothstep(.34,.696,.69*swirl+.31*grain);
     }
     float x=total*depth*1.37/float(steps);
     float alpha=eSwirl.x*ePower*(1.-exp(-x));
     if(alpha<.0022)discard;
     float k=.49*s09CloudTrans(eCenter);
     vec3 base=vec3(.382,.466,.566)+k*vec3(.649,.528,.396);
     gl_FragColor=vec4(base,min(.215,alpha));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }
 `;
}

function createPowder(T,ctx,root){
 const cube=new T.BoxGeometry(2,2,2);
 const g=new T.InstancedBufferGeometry(),p=[],f=[],s=[];
 g.setAttribute('position',cube.getAttribute('position').clone());g.setIndex(cube.index.clone());
 cube.dispose();
 let seed=0x6002113;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*2.3283064365386963e-10);
 for(const [x,y,z,L,W,H,strength,max] of sites){
   const start=y===10?bridgeX(x,z):x, phi=6.28*rnd();
   const count=ctx.compact?Math.ceil(max*.50):max;
   for(let j=0;j<count;j++){
    const drift=(rnd()-.5)*W, speed=2.42+1.90*rnd();
    p.push(start-windZ*drift,y,z+windX*drift,L*(.77+.38*rnd()));
    f.push((j+.72*rnd())/count,speed/L,phi+1.85*rnd(),rnd());
    s.push(1.37+1.31*rnd(),H*(.41+.33*rnd()),.40+.59*rnd(),
           strength*(.32+.27*rnd()));
   }
 }
 g.setAttribute('ventPosition',new T.InstancedBufferAttribute(Float32Array.from(p),4));
 g.setAttribute('ventFlow',new T.InstancedBufferAttribute(Float32Array.from(f),4));
 g.setAttribute('ventShape',new T.InstancedBufferAttribute(Float32Array.from(s),4));
 g.instanceCount=p.length/4;
 const cloudy=ctx.sunsetWeather?.uniforms;
 const u={...(cloudy||{}),eTime:{value:0},ePower:{value:0},eIsOrtho:{value:0},
  eBridge:{value:new T.Vector4(...bridgeFit(36),...bridgeFit(115))},eNoise:{value:randomField(T)}};
 const m=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag(!!cloudy,ctx.compact?4:7),uniforms:u,
  name:'Evening / snow saltation',
  fog:false,depthWrite:false,depthTest:true,toneMapped:true,transparent:true,side:T.FrontSide});
 const fx=new T.Mesh(g,m);
 fx.name='Evening / snow saltation';fx.raycast=()=>{};fx.frustumCulled=false;
 fx.renderOrder=3;root.add(fx);
 return {fx,u,calls:1,triangles:g.index.count*g.instanceCount/3,puffs:g.instanceCount};
}

export default function buildSunsetVfx(ctx){
 const {THREE:T,scene,renderer}=ctx;
 if(!renderer?.isWebGLRenderer||renderer.isSoftwareRenderer||ctx.referenceAudit)return null;
 const group=new T.Group();
 group.name='Evening / aircraft beacons and street spindrift';
 scene.add(group);
 const powder=createPowder(T,ctx,group);

 // Compact solid lenses clamped to the actual masts. No halo sprites,
 // silhouette outline or light for unilluminated concrete beneath the cap.
 const lensGeo=new T.CylinderGeometry(.45,.52,1,8);
 const lens=new T.InstancedMesh(lensGeo,new T.MeshBasicMaterial({color:0xffffff}),marks.length);
 const stemGeo=new T.CylinderGeometry(.5,.5,1,8);
 const stem=new T.InstancedMesh(stemGeo,new T.MeshLambertMaterial({color:0x4e5155}),marks.length);
 const g=new T.Object3D(),c=new T.Color();
 lens.name='Evening / real navigation lenses';stem.name='Evening / beacon collars';
 lens.raycast=stem.raycast=()=>{};
 for(let i=0;i<marks.length;i++){
   const [x,y,z,r,h]=marks[i];
   g.position.set(x,y,z);g.scale.set(r*2,h,r*2);g.updateMatrix();lens.setMatrixAt(i,g.matrix);
   g.position.y-=.75*h;g.scale.set(r*1.7,h*.79,r*1.7);g.updateMatrix();stem.setMatrixAt(i,g.matrix);
   lens.setColorAt(i,c.setHex(i<2?0x9f4235:0x9d783b));
 }
 lens.instanceColor.setUsage(T.DynamicDrawUsage);
 group.add(stem,lens);
 const reduced=!!ctx.reducedMotion||
  (typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 let target=ctx.sunset?.enabled?1:0,amount=target;
 const update=(dt,t,cam)=>{
   const time=reduced?0:Math.max(0,t||0);
   amount=T.MathUtils.damp(amount,target,target?4.6:6.3,Math.min(.12,Math.max(0,dt||0)));
   group.visible=amount>.002;
   powder.u.ePower.value=amount;
   powder.u.eTime.value=time;
   powder.u.eIsOrtho.value=cam?.isOrthographicCamera?1:0;
   if(!group.visible)return;
   for(let i=0;i<marks.length;i++){
     if(marks[i][6]==='service'){
       // Constant opal light; only red obstacle tips pulse.
       c.setRGB(4.2,1.68,.29);lens.setColorAt(i,c);continue;
     }
     const r=(time*.198+marks[i][5])%1;
     const pulse=T.MathUtils.smoothstep(r,.063,.19)*(1.-T.MathUtils.smoothstep(r,.39,.69));
     const luminance=(i===2?.68:.72)+.44*pulse;
     c.setHex(i===2?0xc79854:0xcf574b).multiplyScalar(luminance);lens.setColorAt(i,c);
   }
   lens.instanceColor.needsUpdate=true;
 };
 const setEnabled=(on,immediate=false)=>{
   target=on?1:0;
   if(immediate)amount=target;
   update(0,powder.u.eTime.value,ctx.camera);
 };
 update(0,0,ctx.camera);
 return {group,setEnabled,update,powder,
   budget:{draws:3,triangles:powder.triangles+marks.length*(lensGeo.index.count+stemGeo.index.count)/3,puffs:powder.puffs}};
}
