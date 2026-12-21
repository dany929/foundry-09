// Staff on packed snow. Evaluate a two-link leg at the distance actually
// travelled. The stance portion has unit negative slope relative to the hip:
// the outsole does not slide just because the person moves more slowly.
// Dimensions in metres before the existing character-scale transform.
import {bridgeX} from './bridge-registration.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
const upper=.398,lower=.320,outsole=.167;
const TAU=2*Math.PI;
function foot(l,u,cycle,s){
 const stance=.566;
 let z,lift=0,pitch;
 if(u<stance){
   z=cycle*(stance*.5-u);
   pitch=-.091*(1-ease(u/.126))+.213*ease((u-stance+.12)/.12);
 }else{
   const t=(u-stance)/(1-stance),arch=Math.sin(Math.PI*t)**2;
   // Swing begins and ends at zero world velocity.
   z=cycle*(-stance*.5-(1-stance)*t+ease((t-.045)/.91));
   pitch=.213*(1-ease((t-.17)/.64))+.088*arch-.091*ease((t-.63)/.37);
   lift=.083*Math.pow(arch,.65);
 }
 z*=s;pitch*=s;lift*=s;
 // Roll about whichever end of the tread touches the paving. An airborne
 // boot has the same rigid shape as a planted one, not a stretched tube.
 const pivot=pitch<0?-.119:.194,c=Math.cos(pitch),f=Math.sin(pitch);
 l.y=outsole*c+pivot*f+lift;
 l.z=z+pivot*(1-c)+outsole*f;
 l.lift=lift;l.pitch=pitch;l.anchor=z;l.phase=u;
 return l.y+Math.sqrt(Math.max(.05,(upper+lower-.001)**2-l.z*l.z));
}
function solve(l,h){
 const dy=h-l.y;
 const r=Math.hypot(dy,l.z),a=Math.atan2(-l.z,dy);
 const c0=(r*r+upper*upper-lower*lower)/(2*r*upper);
 const c1=(r*r+lower*lower-upper*upper)/(2*r*lower);
 const thigh=a-Math.acos(clamp(c0,-1,1)),calf=a+Math.acos(clamp(c1,-1,1));
 l.upper=thigh;l.knee=calf-thigh;l.ankle=l.pitch-calf;
}
export function solveStride(legs,distance,seed,rate,scale){
 const cycle=1.236+.013*(seed%5);
 const phase=distance/(cycle*scale)+seed*.28137;
 const u=phase-Math.floor(phase);
 const left=foot(legs[0],u,cycle,rate);
 const right=foot(legs[1],(u+.5)%1,cycle,rate);
 const bob=rate*(.010-.013*Math.cos(2*TAU*(u-.033)));
 const h=Math.min(.857+bob,left,right);
 solve(legs[0],h);solve(legs[1],h);
 legs.bob=bob;legs.hip=h;
 legs.swing=clamp((legs[0].anchor-legs[1].anchor)/.53,-1,1);
 return legs;
}
function survey(x,z,y){
 if(y!==10||z<=36)return x;
 return x+(bridgeX(x,z)-x)*ease((z-36)/4);
}
export function preparePath(row,i){
 const [y,ax,az,bx,bz,phase,v,tint]=row;
 const len=Math.hypot(bx-ax,bz-az),n=Math.ceil(len*10);
 const arc=new Float64Array(n+1),points=new Float64Array(n+1),dz=(bz-az)/n;
 for(let k=0;k<=n;k++){
   points[k]=survey(ax+(bx-ax)*(k/n),az+k*dz,y);
   if(k>0)arc[k]=arc[k-1]+Math.hypot(dz,points[k]-points[k-1]);
 }
 const scale=.94+(i*7%11)*.011;
 return {y,ax,az,bx,bz,phase,v,tint,arc,points,n,dz,len,scale,side:0,legs:[{},{}]};
}
export function stepPath(p,i,time){
 const {arc,points,n,dz,az,phase,v,len,scale}=p;
 const stride=len/v,pause=1.45,span=stride+pause;
 const cycle=(time+phase*span*2)%(2*span),reverse=cycle>=span;
 const t=cycle%span,window=Math.min(.42,stride*.14),t1=Math.min(t,stride);
 const a=t1<window?.5*t1*t1/window:t1>stride-window?stride-window-.5*(stride-t1)**2/window:t1-.5*window;
 const s=clamp(a/(stride-window)),progress=reverse?1-s:s;
 const k=Math.min(n-1,Math.floor(progress*n)),r=progress*n-k;
 const x=points[k]+(points[k+1]-points[k])*r,z=az+dz*n*progress;
 const station=arc[k]+(arc[k+1]-arc[k])*r;
 const angle=Math.atan2(points[k+1]-points[k],dz);
 const yaw=angle+(reverse?Math.PI:0)+Math.PI*ease((t-stride)/pause);
 const rate=clamp(Math.min(t,stride-t)/window);
 solveStride(p.legs,reverse?arc[n]-station:station,i,rate,scale);
 p.x=x;p.z=z;p.yaw=yaw;p.rate=rate;p.pathYaw=angle;
 return p;
}
// Sides are defined once in the lane basis, rather than flipping during
// a turn. Yield to an on-foot visitor without pushing the camera or assigning
// a camera-dependent clock. Adjacent staff make space for a moving pair.
export function stepShift(walkers,dt,time,cam){
  for(let i=0;i<walkers.length;i++){
    const p=stepPath(walkers[i],i,time);
    let dx=0;
    const deck=p.y===10,rx=deck?1:Math.cos(p.pathYaw),rz=deck?0:-Math.sin(p.pathYaw);
    if(cam&&Math.abs(cam.y-p.y-1.71)<1.35){
      const x=cam.x-p.x,z=cam.z-p.z;
      const lateral=x*rx+z*rz,longitudinal=x*rz-z*rx;
      // Use the side of the predicted encounter, not the sign of a nearly
      // zero instantaneous offset (it can change at the forecourt transition).
      const same=dt>0&&dt<.12&&Number.isFinite(p.lastLong);
      const speed=same?clamp((longitudinal-p.lastLong)/dt,-12,12):0;
      const cross=same?clamp((lateral-p.lastLat)/dt,-4,4):0;
      const eta=Math.abs(speed)>.35?clamp(-longitudinal/speed,0,.46):0;
      const expected=lateral+cross*eta;
      const depth=Math.abs(longitudinal);
      p.lastLong=longitudinal;p.lastLat=lateral;
      if(depth<5.4&&Math.abs(lateral)<1.45){
        const aligned=deck&&Math.abs(cam.x-survey(p.ax,cam.z,p.y))<.035;
        const preferred=aligned||Math.abs(expected)<.095
          ?(p.yieldSign||1):expected>=0?-1:1;
        if(!p.yieldSign||depth>1.51||p.yieldSign*lateral>1.12)p.yieldSign=preferred;
        const sign=p.yieldSign,extent=deck?.758:.64;
        dx=sign*extent*ease((5.4-depth)/2.1)*ease((1.35+sign*(aligned?0:expected))/.90);
      }else p.yieldSign=0;
    }else {p.yieldSign=0;p.lastLong=undefined;}
    const limit=dt*(deck?2.14:1.64);
    p.side+=clamp((dx-p.side)*(1-Math.exp(-dt*9)),-limit,limit);
    p.x+=rx*p.side;p.z+=rz*p.side;
  }
  if(!cam||Math.abs(cam.y-11.71)>1.35)return;
  // Keep .91 m across the shoulders. Adjacent lanes stay at least 1.27 m
  // apart before yielding; no solver or separate collision volume needed.
  for(let i=0;i<walkers.length;i++){
    const a=walkers[i];if(a.y!==10)continue;
    for(let j=0;j<i;j++){
      const b=walkers[j];if(b.y!==10||Math.abs(a.z-b.z)>1.60)continue;
      const sign=Math.sign(a.ax-b.ax),lack=.91-sign*(a.x-b.x);
      if(lack<=0)continue;
      const p=Math.abs(a.x-cam.x)>Math.abs(b.x-cam.x)?a:b;
      const d=(p===a?sign:-sign)*lack;
      p.x+=d;p.side+=d;
    }
  }
}
// No extra batches or CPU skinning: two rotations are shared per instanced
// boot. Feather near the knee and cuff; the actual sole remains fully rigid.
export function outfitLegs(T,far,near,standard){
 const material=standard.clone(),callback=standard.onBeforeCompile;
 material.onBeforeCompile=function(s,r){
   callback.call(this,s,r);
   s.vertexShader=`
      attribute vec4 f09Joint;
      vec2 f09Turn(vec2 v,vec2 rot){
        return vec2(rot.x*v.x-rot.y*v.y,rot.y*v.x+rot.x*v.y);
      }
      vec2 f09Walk(vec2 v,float point){
        vec2 ankle=vec2(-.718*point,0.), knee=vec2(-.398*point,0.);
        float w=1.-smoothstep(-.736,-.630,position.y);
        v=mix(v,f09Turn(v-ankle,f09Joint.zw)+ankle,w);
        w=1.-smoothstep(-.475,-.322,position.y);
        return mix(v,f09Turn(v-knee,f09Joint.xy)+knee,w);
      }
   `+s.vertexShader.replace('#include <beginnormal_vertex>',`
       #include <beginnormal_vertex>
       objectNormal.yz=f09Walk(objectNormal.yz,0.);
   `).replace('#include <begin_vertex>',`
       #include <begin_vertex>
       transformed.yz=f09Walk(transformed.yz,1.);
   `);
 };
 material.customProgramCacheKey=()=>standard.customProgramCacheKey()+'-stride1';
 for(const batch of [far,near]){
   batch.material=material;
   const args=new T.InstancedBufferAttribute(new Float32Array(batch.instanceMatrix.count*4),4);
   args.setUsage(T.DynamicDrawUsage);
   batch.geometry.setAttribute('f09Joint',args);
 }
}
export function bend(batch,k,l){
 batch.geometry.attributes.f09Joint.setXYZW(k,Math.cos(l.knee),Math.sin(l.knee),Math.cos(l.ankle),Math.sin(l.ankle));
}
