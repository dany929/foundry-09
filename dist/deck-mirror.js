// A second bounded mirror, only in actual level bridge depressions. It never
// samples the screen; the viewer can see beyond the displayed image's edges.
// Cameras below the paved datum, in the hall or up in the orthographic view
// incur no additional draw. Distances are metres in the surveyed city frame.
import {bridgeX} from './bridge-registration.js';
const h=10.002;
const hull=[[-7.5,36.02],[7.5,36.02],[7.5,114.98],[-7.5,114.98]].map(([x,z])=>[bridgeX(x,z),h,z,1]);
export function createDeckMirror(ctx,mesh){
 const {THREE:T,renderer:r,scene}=ctx;
 if(!r?.isWebGLRenderer||!mesh||ctx.compact||ctx.referenceAudit||ctx.allowDeckMirror===false)return null;
 const rt=new T.WebGLRenderTarget(2,2,{depthBuffer:true,stencilBuffer:false,
   minFilter:T.LinearFilter,magFilter:T.LinearFilter,colorSpace:T.SRGBColorSpace});
 rt.texture.name='09 / via · brine radiance';
 const camera=new T.PerspectiveCamera(),dir=new T.Vector3(),up=new T.Vector3(),target=new T.Vector3();
 const VP=new T.Matrix4(),base=new T.Matrix4(),crop=new T.Matrix4(),oldPose=new T.Matrix4(),oldLens=new T.Matrix4();
 const maxed=new T.Vector2(),size=new T.Vector2(2,2),step=new T.Vector2(.5,.5);
 const clip=new T.Vector4(),far=new T.Vector4(),plane=new T.Plane(),normal=new T.Vector3(0,1,0),point=new T.Vector3(0,h+.017,0);
 const sample=hull.map(()=>new T.Vector4()),cross=new T.Vector4();
 const tile=new T.Vector4(0,0,1,1),guard=new T.Vector4();
 const uniforms={d09Reflection:{value:rt.texture},d09MirrorPV:{value:VP},d09MirrorPixel:{value:step},
    d09MirrorCrop:{value:tile},d09MirrorGain:{value:0}};
 let revision=-1,oldSunset=false,activePreviously=false,total=0,oldTime=-1e5,lastGate=-1,slotValid=false;
 let lastSizeX=-1,lastSizeY=-1,oldDisplayed=0,lastUpdate=-Infinity,skip='';
 const analyticClipping=ctx.allowReflectionCrop!==false;
 function bind(cam,w,hb){
   // Clip the sloping-in-screen-space quadrilateral to the observer's near
   // plane before measuring its footprint, including when a foot is above it.
   const near=Math.max(.024,cam.near*.84);
   let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
   for(let i=0;i<4;i++)sample[i].set(...hull[i]).applyMatrix4(base);
   function include(p){
    const x=p.x/p.w,y=p.y/p.w;
    u0=Math.min(u0,x);v0=Math.min(v0,y);u1=Math.max(u1,x);v1=Math.max(v1,y);
   }
   for(let i=0;i<4;i++){
    const a=sample[i],b=sample[(i+1)&3];
    if(a.w>=near)include(a);
    if((a.w>=near)!==(b.w>=near))include(cross.copy(a).lerp(b,(near-a.w)/(b.w-a.w)));
   }
   if(u1< -1||u0>1||v1< -1||v0>1){skip='behind';return false}
   const low=(v,n)=>Math.max(0,(v*.5+.5)*n-6),high=(v,n)=>Math.min(n,(v*.5+.5)*n+6);
   const x0=low(u0,w),y0=low(v0,hb),x1=high(u1,w),y1=high(v1,hb);
   if((x1-x0)*(y1-y0)<140){skip='subpixel';return false}
   const inside=slotValid&&maxed.x===w&&maxed.y===hb&&x0>=guard.x&&y0>=guard.y&&x1<=guard.z&&y1<=guard.w;
   // Snap to 32-pixel rows. Conservative bounds avoid target churn on a
   // stepping camera. A sub-frustum always samples the same global texels.
   if(!inside){
    if(!analyticClipping)guard.set(0,0,w,hb);
    else{
     const a=x=>Math.max(0,Math.floor((x-10)/32)*32),b=(x,n)=>Math.min(n,Math.ceil((x+10)/32)*32);
     guard.set(a(x0),a(y0),b(x1,w),b(y1,hb));
    }
    slotValid=true;maxed.set(w,hb);
   }
   tile.set(guard.x/w,guard.y/hb,(guard.z-guard.x)/w,(guard.w-guard.y)/hb);
   const a=1/tile.z,b=1/tile.w;
   crop.set(a,0,0,(1-2*tile.x)*a-1, 0,b,0,(1-2*tile.y)*b-1, 0,0,1,0, 0,0,0,1);
   VP.multiplyMatrices(crop,base);
   return true;
 }
 function update(cam,t){
  uniforms.d09MirrorGain.value=0;skip='';
  if(!ctx.cinematic||!cam.isPerspectiveCamera){activePreviously=false;skip='quality';return;}
  const {x,y,z}=cam.position,ss=T.MathUtils.smoothstep;
  const gain=ss(y,h+.03,h+.87)*(1-ss(y,21,33))*(1-ss(Math.abs(x),22,49))*ss(z,17.6,26.8)*(1-ss(z,152,173));
  if(gain<.002){activePreviously=false;skip='outside';return;}
  r.getDrawingBufferSize(size);
  const sunlight=ctx.sunset.enabled,phase=sunlight?ctx.sunset.time:0;
  const gate=ctx.gateState.progress;
  // A cloud or a passing pedestrian can change a reflected patch before a
  // stationary camera moves. During motion reproject every frame, never stalk
  // a previously generated screen image. Disable if shadow state is stale.
  if(r.shadowMap.needsUpdate){activePreviously=false;skip='dirty';return;}
  const same=revision===ctx.lightRevision&&activePreviously&&oldPose.equals(cam.matrixWorld)&&oldLens.equals(cam.projectionMatrix)&&
   oldSunset===sunlight&&phase>=oldTime&&phase-oldTime<.15&&Math.abs(lastGate-gate)<.001&&
   size.x===lastSizeX&&size.y===lastSizeY&&t-lastUpdate<.19;
  if(same){uniforms.d09MirrorGain.value=gain;skip='reused';return;}
  activePreviously=false;
  camera.position.set(x,2*h-y,z);
  cam.getWorldDirection(dir);dir.y*=-1;
  up.set(0,1,0).transformDirection(cam.matrixWorld);up.y*=-1;up.negate();
  camera.up.copy(up);camera.lookAt(target.copy(camera.position).add(dir));camera.updateMatrixWorld();
  camera.near=cam.near;camera.far=cam.far;camera.fov=cam.fov;camera.aspect=cam.aspect;
  camera.projectionMatrix.copy(cam.projectionMatrix);
  base.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const k=Math.min(.45,820/Math.max(size.x,size.y));
  const w=Math.max(16,Math.round(k*size.x)),hb=Math.max(16,Math.round(k*size.y));
  if(!bind(cam,w,hb))return;
  // Replace only the oblique near row before cropping. Reject solids below
  // the deck top so the result cannot see a vehicle or undercroft through it.
  plane.setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(camera.matrixWorldInverse);
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  const p=camera.projectionMatrix.elements;
  far.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
  const dot=clip.dot(far);
  if(dot<=.00001){skip='oblique';return}
  clip.multiplyScalar(2/dot);p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
  camera.projectionMatrix.premultiply(crop);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  const sw=guard.z-guard.x,sh=guard.w-guard.y;
  rt.setSize(sw,sh);step.set(1/sw,1/sh);
  const current=r.getRenderTarget(),auto=r.shadowMap.autoUpdate,needs=r.shadowMap.needsUpdate,visible=mesh.visible;
  r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;mesh.visible=false;
  try{
    ctx.mirrorBins?.begin(camera);r.setRenderTarget(rt);r.state.buffers.depth.setMask(true);r.clear();r.render(scene,camera);total++;
  }finally{ctx.mirrorBins?.end();mesh.visible=visible;r.setRenderTarget(current);r.shadowMap.autoUpdate=auto;r.shadowMap.needsUpdate=needs;}
  revision=ctx.lightRevision;oldPose.copy(cam.matrixWorld);oldLens.copy(cam.projectionMatrix);
  oldSunset=sunlight;oldTime=phase;lastUpdate=t;lastGate=gate;lastSizeX=size.x;lastSizeY=size.y;
  activePreviously=true;uniforms.d09MirrorGain.value=gain;
 }
 return {update,uniforms,target:rt,get draws(){return total},get note(){return skip},get ratio(){return tile.z*tile.w}};
}

export const WET_MIRROR_PARS=`
uniform sampler2D d09Reflection;
uniform mat4 d09MirrorPV;
uniform vec2 d09MirrorPixel;
uniform vec4 d09MirrorCrop;
uniform float d09MirrorGain;
`;
export const WET_MIRROR_BODY=`
if(d09MirrorGain>.001&&d09Pool>.012){
  vec4 hit=d09MirrorPV*vec4(ways.x,10.002,ways.y,1.);
  vec2 cropUV=hit.xy/(2.*max(.004,hit.w))+.5;
  vec2 screen=cropUV*d09MirrorCrop.zw+d09MirrorCrop.xy;
  vec2 border=min(screen,1.-screen);
  float useMirror=smoothstep(.003,.034,min(border.x,border.y))*step(.001,hit.w);
  float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float brineF=.021+.979*pow(grazing,5.);
  float reflectance=(.045+.79*brineF)*d09Pool*d09MirrorGain*useMirror;
  if(reflectance>.001){
    vec2 delta=d09MirrorPixel*vec2(concreteSpall+concreteFine*.71,concreteChip+concreteSpall*.87)*2.74;
    vec2 uv0=cropUV+delta;
    vec2 v=d09MirrorPixel*mix(2.50,.68,d09Pool);
    vec3 energy=texture2D(d09Reflection,uv0).rgb*.34;
    energy+=.165*(texture2D(d09Reflection,uv0+v*vec2(1.,.73)).rgb+
                  texture2D(d09Reflection,uv0-v*vec2(1.,.73)).rgb+
                  texture2D(d09Reflection,uv0+v*vec2(-1.,.73)).rgb+
                  texture2D(d09Reflection,uv0-v*vec2(-1.,.73)).rgb);
    outgoingLight=mix(outgoingLight,energy*vec3(.89,.92,.94),min(.75,reflectance));
  }
}
`;
