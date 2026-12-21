import {BORE_PLATE} from './interior-joints.js';
import {createWalkFinish,WALK_PARS,WALK_BODY} from './walk-finish.js';
import {createRoomTransfer,ROOM_PARS,ROOM_LIGHT} from './room-transfer.js';
import {createSunsetWeather, SUNSET_CLOUD_GLSL} from './sunset-clouds.js';
import {createCineProbe,PROBE_PARS,PROBE_BODY} from './cine-probe.js';
import {createCineGI,GI_PARS,GI_BODY} from './cine-gi.js';
// FOUNDRY / Practical lighting. All positions are building-local world metres.
// No PointLights or environment changes. Cache light transport only for internal
// surfaces; the exterior render, sun, sky and colour grade remain unchanged.
const ROOM = {
  min: [-9.90, 9.54, -13.52],
  max: [9.90, 28.98, 14.75],
  near: 8, portal: 14.11,
  sill: 10.00, lintel: 14.345,
  layers: [30,29,44]
};
const fnClamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{ const t=fnClamp((v-a)/(b-a));return t*t*(3-2*t); };

// Use the same inclined backing rectangle for aperture illumination,
// station lamps and glossy views. The enamel face is an overlay 0.9 mm
// above it; its physical backing is included in the triangle transfer.
const tag=BORE_PLATE,st=Math.sin(tag.tilt),ct=Math.cos(tag.tilt);
const tagMid=(tag.depth+.0009)*.5;
const cy=tag.y+st*tagMid,cz=tag.z-ct*tagMid;
const hx=(tag.w+.036)*.5,hy=(tag.h+.036)*.5,hz=(tag.depth-.0009)*.5;
const dyTag=hy*ct+hz*st,dzTag=hy*st+hz*ct;
export function throughPlate(x,y,z,qx,qy,qz){
  if((z>cz+dzTag&&qz>cz+dzTag)||(z<cz-dzTag&&qz<cz-dzTag))return false;
  if((y>cy+dyTag&&qy>cy+dyTag)||(y<cy-dyTag&&qy<cy-dyTag))return false;
  if((x>hx&&qx>hx)||(x< -hx&&qx< -hx))return false;
  // Finite segment / oriented box separating axes. No per-sample allocations.
  const a=(y-cy)*ct+(z-cz)*st,b=(z-cz)*ct-(y-cy)*st;
  const dx=qx-x,du=(qy-y)*ct+(qz-z)*st,dv=(qz-z)*ct-(qy-y)*st;
  const ax=Math.abs(dx),au=Math.abs(du),av=Math.abs(dv);
  if(Math.abs(2*a+du)>2*hy+au||Math.abs(2*b+dv)>2*hz+av)return false;
  return Math.abs(a*dv-b*du)<=hy*av+hz*au &&
      Math.abs(b*dx-x*dv)<=hz*ax+hx*av &&
      Math.abs(x*du-a*dx)<=hx*au+hy*ax;
}
function passesThreshold(x,y,z,qx,qy,qz){
  if(throughPlate(x,y,z,qx,qy,qz))return false;
  if((z<7.385&&qz<7.385)||(z>8.65&&qz>8.65))return true;
  const dz=qz-z;
  for(const b of [7.385,8.65]){
    if((z-b)*(qz-b)>=0||Math.abs(dz)<.0001)continue;
    const u=(b-z)/dz,tx=x+u*(qx-x),ty=y+u*(qy-y);
    if(Math.abs(tx)>2.67||ty<ROOM.sill-.10||ty>ROOM.lintel)return false;
  }
  return true;
}
function reachesWindow(x,y,z,qx,qy,qz){
  // Continuous jamb and ceiling test. Three steps through the thick aperture
  // prevent smeared light emerging on the other side of the concrete.
  if(z>ROOM.portal+.14)return false;
  if(z>=ROOM.near&&Math.abs(x)>3.99)return false;
  if(z>=ROOM.near&&y>14.75)return false;
  if(!passesThreshold(x,y,z,qx,qy,qz))return false;
  if(z<8.41 && qz>8.41){
    const s=(8.41-z)/(qz-z), a=x+s*(qx-x), b=y+s*(qy-y);
    if(Math.abs(a)>3.78||b<10||b>14.7)return false;
  }
  return true;
}
function isOccluded(blocks,x,y,z,dx,dy,dz) {
  let s,t;
  const u=dx===0?1.e8:1/dx,v=dy===0?1.e8:1/dy,w=dz===0?1.e8:1/dz;
  for(let i=0;i<blocks.length;i++){
    const b=blocks[i];
    // AABB exit range, open endpoints to avoid self hits on probe surfaces.
    let A=(b[0]-x)*u,B=(b[3]-x)*u;
    s=Math.min(A,B);t=Math.max(A,B); if(t<=.025||s>=.985)continue;
    A=(b[1]-y)*v;B=(b[4]-y)*v;
    s=Math.max(s,Math.min(A,B));t=Math.min(t,Math.max(A,B));if(s>=t||t<=.025||s>=.985)continue;
    A=(b[2]-z)*w;B=(b[5]-z)*w;
    s=Math.max(s,Math.min(A,B));t=Math.min(t,Math.max(A,B));if(s<t&&t>.025&&s<.985)return true;
  }
  return false;
}
// Cumulative directional transport: 4 RGB coefficient maps for stationary
// lamps, 8 aperture heights in a horizontal 3D atlas for incoming daylight.
// 8*30=240 stays below the guaranteed WebGL2 3D width limit of 256.
function newProbeField(T,compact) {
  const dims=compact?[22,22,33]:ROOM.layers;
  const layers=compact?6:8, n=dims[0]*dims[1]*dims[2]*4;
  const data=Array.from({length:5},(_,j)=>new Uint16Array(n*(j===4?layers:1)));
  return {dims,layers,data,maps:data.map((a,j)=>{
    const map=new T.Data3DTexture(a,dims[0]*(j===4?layers:1),dims[1],dims[2]);
    map.type=T.HalfFloatType;map.format=T.RGBAFormat;
    map.magFilter=map.minFilter=T.LinearFilter;map.unpackAlignment=1;
    map.name='Irradiance '+['L0','L1 X','L1 Y','L1 Z','Shutter transfer'][j];
    return map;
  })};
}
function populateField(T,field,lights,blocks) {
  const half=T.DataUtils.toHalfFloat, {dims,data,maps,layers}=field,
        [NX,NY,NZ]=dims, stride=NX*NY*4;
  const nRow=2*(layers-1), skylight=[];
  for(let j=0;j<nRow;j++)for(let i=0;i<5;i++){
    const u=(j+.5)/nRow;
    // Upper aperture sees sky, lower aperture receives bright snow bounce.
    skylight.push([(i+.5-2.5)*1.50,10.0+u*4.70,ROOM.portal,5.78/nRow*(.83+.27*u)]);
  }
  const lamps=lights.map(l=>{
    const rays=[];
    // The two individual frosted lenses are each 43.9% of strip width.
    // Integrate their actual width; stable deterministic quadrature.
    const points=l.rect?[-.447,-.300,-.153,.153,.300,.447]:(l.w>.45?[-.28,0,.28]:[0]);
    for(const t of points){
      const q=t*l.w;
      const x=l.x+(l.axis==='x'?q:0), z=l.z+(l.axis==='z'?q:0);
      rays.push([x,l.y,z]);
    }
    return {...l,rays,energy:l.strength/points.length};
  });
  const accum=new Float64Array(12), delta=ROOM.max.map((n,i)=>(n-ROOM.min[i])/(dims[i]-1));
  const bounce = new Float32Array(NX*NZ*3);
  const lightSrc=new Float32Array(NX*NZ*3);
  for(let k=0,id=0;k<NZ;k++){
    const z=ROOM.min[2]+k*delta[2];
    for(let j=0;j<NY;j++){
      const y=ROOM.min[1]+j*delta[1], top=smooth(16,26,y);
      for(let i=0;i<NX;i++,id+=4){
        const x=ROOM.min[0]+i*delta[0],vest=z>=8,lower=smooth(8.7,10.41,y)*(1-smooth(13.9,17.9,y));
        const bz=vest?.067:.091, base=bz*(1-.62*top)+.022;
        accum[0]=base*.93;accum[1]=base*.98;accum[2]=base*1.05;
        accum[3]=0;accum[4]=0;accum[5]=0;
        accum[6]=.018*lower;accum[7]=.019*lower;accum[8]=.020*lower;
        accum[9]=0;accum[10]=0;accum[11]=0;
        for(const l of lamps){
          if(l.zone==='vestibule' && z<6.03 || (l.zone==='hall'||l.zone==='overlook')&&z>10.7)continue;
          const r2=(x-l.x)**2+(y-l.y)**2+(z-l.z)**2;
          if(r2>(l.radius+l.w*.51)**2)continue;
          for(const [qx,qy,qz] of l.rays){
            const dx=qx-x,dy=qy-y,dz=qz-z,ds=dx*dx+dy*dy+dz*dz;
            if(ds>=l.r2||!passesThreshold(x,y,z,qx,qy,qz))continue;
            const d=Math.sqrt(Math.max(.004,ds)), inv=1/d;
            const cone=Math.max(0,-(dx*l.dir[0]+dy*l.dir[1]+dz*l.dir[2])*inv);
            const visible=isOccluded(blocks,x,y,z,dx,dy,dz) ? .025 : 1;
            const t=(1-smooth(l.r2*.54,l.r2,ds))*l.energy/(ds+l.soft);
            // Power distributed over the lens, cosine falloff from reflector
            // housing, plus a very weak indirect remainder in screened cells.
            const E=t*(.035+cone*(.58+.43*cone));
            const u=E*visible*.71*inv, a=E*(.070+.267*visible);
            for(let c=0;c<3;c++){
              const color=l.color[c];
              accum[c]+=color*a;
              accum[c+3]+=color*u*dx;accum[c+6]+=color*u*dy;accum[c+9]+=color*u*dz;
            }
          }
        }
        if(j===1) {
          const idx=(k*NX+i)*3;
          for(let c=0;c<3;c++)lightSrc[idx+c]=Math.max(0,accum[c]+accum[6+c]-base*.7);
        }
        for(let v=0;v<4;v++){
          const a=data[v];a[id]=half(accum[v*3]);a[id+1]=half(accum[v*3+1]);a[id+2]=half(accum[v*3+2]);a[id+3]=0;
        }
        let L0=0,X=0,Y=0,Z=0;
        const A=data[4], atlas=(k*NY+j)*NX*layers*4+i*4;
        const possible=(z<ROOM.portal+.13)&&!(z>=ROOM.near&&(Math.abs(x)>3.99||y>14.75))&&y<24.8;
        // A higher leaf exposes a new physical strip of the aperture. Its rays
        // differ from the ones already visible; not a multiplier on the old map.
        for(let band=1;band<layers;band++){
          if(possible)for(let sample=(band-1)*10;sample<band*10;sample++){
            const [qx,qy,qz,power]=skylight[sample];
            if(!reachesWindow(x,y,z,qx,qy,qz))continue;
            const dx=qx-x,dy=qy-y,dz=qz-z,ds=dx*dx+dy*dy+dz*dz,inv=1/Math.sqrt(Math.max(.006,ds));
            const visible=isOccluded(blocks,x,y,z,dx,dy,dz) ? .036 : 1;
            const e=power*Math.max(0,dz*inv)*visible/(ds+5.8);
            L0+=e*.33;X+=e*dx*inv*.71;Y+=e*dy*inv*.71;Z+=e*dz*inv*.71;
          }
          const o=atlas+band*NX*4;
          A[o]=half(L0+Math.max(0,Z)*.115*(1-smooth(12,20,y)));A[o+1]=half(X);A[o+2]=half(Y);A[o+3]=half(Z);
        }
      }
    }
  }

  // A low-energy second bounce from the actual illuminated concrete. The
  // upward-facing samples are blurred over nearby slabs, then distributed in
  // height; the unlit contact zone doesn't acquire the illumination of its aisle.
  for(let k=0;k<NZ;k++) for(let i=0;i<NX;i++){
    const x=ROOM.min[0]+i*delta[0], z=ROOM.min[2]+k*delta[2], idx=(k*NX+i)*3;
    const reflect=[.305,.273,.23]; // Neutral-cool light picking up warm concrete.
    let weights=0;
    for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){
      const ix=i+a, kz=k+b, xx=x+a*delta[0], zz=z+b*delta[2];
      if(ix<0||ix>=NX||kz<0||kz>=NZ)continue;
      if((z>8||zz>8)&&(Math.abs(x)>3.82||Math.abs(xx)>3.82))continue;
      if(!passesThreshold(x,10.21,z,xx,10.22,zz))continue;
      const w=1/(1.+.79*(a*a+b*b));
      const sample=(kz*NX+ix)*3;
      for(let c=0;c<3;c++)bounce[idx+c]+=reflect[c]*lightSrc[sample+c]*w;
      weights+=w;
    }
    if(weights>0)for(let c=0;c<3;c++)bounce[idx+c]/=weights;
  }
  for(let k=0;k<NZ;k++)for(let j=1;j<NY;j++){
    const y=ROOM.min[1]+j*delta[1], rise=y-10.0;
    const strength=.58/(1+rise*rise*.115);
    if(strength<.017)continue;
    const toF=T.DataUtils.fromHalfFloat;
    for(let i=0;i<NX;i++){
      const id=k*stride+j*NX*4+i*4, idx=(k*NX+i)*3;
      for(let c=0;c<3;c++){
        const bounced=bounce[idx+c]*strength;
        data[c][id+3]=half(bounced); // keep legacy approximation separable in Cinematic
        data[0][id+c]=half(toF(data[0][id+c])+bounced*.63);
        data[2][id+c]=half(toF(data[2][id+c])-bounced*.45);
      }
    }
  }
  maps.forEach(m=>m.needsUpdate=true);
}
function contactField(T,contacts,compact) {
  const n=compact?128:256,m=compact?144:288, data=new Uint8Array(n*m*2);
  for(let k=0,id=0;k<m;k++)for(let i=0;i<n;i++,id+=2){
    const x=ROOM.min[0]+(ROOM.max[0]-ROOM.min[0])*(i+.5)/n;
    const z=ROOM.min[2]+(ROOM.max[2]-ROOM.min[2])*(k+.5)/m;
    let floor=0,gallery=0;
    for(const [x0,z0,x1,z1,top] of contacts){
      const dx=Math.max(0,x0-x,x-x1),dz=Math.max(0,z0-z,z-z1);
      if(dx>.87||dz>.87)continue;
      const d=Math.hypot(dx,dz);
      const a=(1-smooth(.008,.84,d))*.23 + (1-smooth(.0,.19,d))*.18;
      if(top>=14.0)gallery=Math.max(a,gallery);else floor=Math.max(a,floor);
    }
    data[id]=Math.round(255*floor);
    data[id+1]=Math.round(255*gallery);
  }
  const t=new T.DataTexture(data,n,m,T.RGFormat);
  t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
  t.name='Foundry footing contact';return t;
}
const LIGHT_PARS=`
precision highp sampler3D;
varying vec3 vInsideP;
uniform sampler3D uInL0,uInLX,uInLY,uInLZ,uInDay;
uniform sampler2D uF09Contact;
uniform vec3 uInStart,uInRange,uInDims;
uniform float uF09LeafY,uF09GateLayers,uF09Metal;
uniform vec3 uF09SunDir,uF09SunRadiance,uF09SkyMod;
uniform vec4 uF09EmitPos[14],uF09EmitColour[14],uF09EmitAim[14];
uniform int uF09EmitCount;
uniform float uF09Practical;
uniform vec3 uF09Optics[14];
// The strip cards are long and narrow, not point lights. Evaluate a GGX lobe
// against the finite luminous segment, broadening the distribution by its
// angular size. Strength follows the same reflector, range and softening as
// the baked irradiance. Hardware in the hall cannot see the vestibule strips.
#ifdef F09_TURNED_LIGHT
// The tool lay follows the circumference. Keep an equal-area anisotropic
// GGX distribution: the angular footprint stretches across the tool marks,
// without introducing an arbitrary gain along the narrow axis.
vec3 f09JournalArea(vec3 p,vec3 n,vec3 v,float rough,vec3 f0){
  vec3 t=vec3(13.47-p.y,p.x,0.);
  float radius=length(t);
  t-=n*dot(n,t);t*=inversesqrt(max(1e-10,dot(t,t)));
  vec3 b=cross(n,t);
  float ratio=1.+.56*smoothstep(.015,.095,radius);
  float alpha=max(.035,rough*rough);
  vec2 ab=vec2(alpha/ratio,alpha*ratio);
  vec2 ab2=ab*ab;
  float vn=dot(n,v),vt=dot(t,v),vb=dot(b,v),nv=max(.055,vn);
  // Four-point Gauss-Legendre quadrature per opal. The central dark
  // 12.1% is intentionally not a sample. Each panel carries half the flux.
  const vec4 nodes=vec4(-.86113631,-.33998104,.33998104,.86113631);
  const vec4 weights=vec4(.086963711,.163036289,.163036289,.086963711);
  vec3 energy=vec3(0.);
  for(int i=0;i<14;i++){
    if(i>=uF09EmitCount)break;
    vec4 place=uF09EmitPos[i],aim=uF09EmitAim[i];
    vec3 opts=uF09Optics[i];
    if(place.z>8.)continue;
    vec3 axis=aim.w>0.?vec3(0.,0.,1.):vec3(1.,0.,0.);
    // The bottom of the glowing insert is 3 mm below the transport sample.
    vec3 w=place.xyz-p-vec3(0.,.003,0.);
    float s=dot(w,axis),q=dot(w,w),h=.4995*place.w;
    float nearS=max(abs(s)-h,0.);
    if(q-s*s+nearS*nearS>=opts.y||dot(n,w)+h*abs(dot(n,axis))<=0.)continue;
    vec2 response=vec2(0.);
    for(int pane=0;pane<2;pane++){
      vec4 u=place.w*(.2195*nodes+(pane==0?-.28:.28));
      vec4 d2=max(vec4(.0001),q+u*(2.*s+u));
      vec4 inv=inversesqrt(d2);
      vec4 nl=(dot(n,w)+dot(n,axis)*u)*inv;
      vec4 tl=(dot(t,w)+dot(t,axis)*u)*inv;
      vec4 bl=(dot(b,w)+dot(b,axis)*u)*inv;
      vec4 vl=(dot(v,w)+dot(v,axis)*u)*inv;
      vec4 facing=-(dot(aim.xyz,w)+dot(aim.xyz,axis)*u)*inv;
      vec4 halfInv=inversesqrt(max(vec4(.00001),2.+2.*vl));
      vec4 th=(tl+vt)*halfInv,bh=(bl+vb)*halfInv,nh=max(vec4(0.),(nl+vn)*halfInv);
      // Residual transverse variance of the 137 mm aperture in half-angle space.
      vec4 width=.00045/d2;
      vec4 au=ab2.x+width,av=ab2.y+width;
      vec4 den=nh*nh+th*th/au+bh*bh/av;
      vec4 D=inversesqrt(au*av)/max(vec4(.000001),den*den);
      vec4 G=.5/max(vec4(.005),nl*sqrt(nv*nv+au*(vt*vt)+av*(vb*vb))
                         +nv*sqrt(nl*nl+au*tl*tl+av*bl*bl));
      vec4 hdot=clamp((1.+vl)*halfInv,0.,1.),fr=1.-hdot;
      vec4 F=fr*fr;F=F*F*fr;
      vec4 cone=(.035+facing*(.58+.43*facing))*step(.02,facing);
      vec4 flux=opts.x*cone*(1.-smoothstep(opts.y*.54,opts.y,d2))/(d2+opts.z);
      vec4 g=weights*flux*max(vec4(0.),nl)*G*D;
      response+=vec2(dot(g,vec4(1.)),dot(g,F));
    }
    energy+=uF09EmitColour[i].rgb*(f0*response.x+(1.-f0)*response.y);
  }
  return energy;
}
#endif
vec3 f09AreaResponse(vec3 p,vec3 n,vec3 v,vec3 r,float rough,vec3 f0){
  #ifdef F09_TURNED_LIGHT
  if(p.z>1.15 && p.z<2.33 && length(p.xy-vec2(0.,13.47))<2.55)
    return f09JournalArea(p,n,v,rough,f0);
  #endif
  vec3 energy=vec3(0.);
  float nv=max(.055,dot(n,v));
  float alpha=max(.035,rough*rough);
  for(int i=0;i<14;i++){
    if(i>=uF09EmitCount)break;
    vec4 place=uF09EmitPos[i], aim=uF09EmitAim[i];
    vec3 opts=uF09Optics[i];
    vec3 w=place.xyz-p;
    float d2=dot(w,w);
    if(d2>opts.y || (place.z>8.)!=(p.z>8.))continue;
    vec3 axis=aim.w>0.?vec3(0.,0.,1.):vec3(1.,0.,0.);
    float ar=dot(axis,r);
    // Closest point of the finite tube to the reflection ray.
    float shift=clamp((dot(r,w)*ar-dot(axis,w))/max(.06,1.-ar*ar),-.48*place.w,.48*place.w);
    vec3 l=normalize(w+axis*shift);
    float nl=dot(n,l), facing=-dot(l,aim.xyz);
    if(nl<=.001||facing<=.02)continue;
    vec3 h=normalize(l+v);
    float nh=max(.0,dot(n,h));
    float a2=alpha*alpha+(.012*place.w*place.w+.0009)/(d2+.12);
    float d=nh*nh*(a2-1.)+1.;
    float D=a2/max(.000001,d*d);
    float G=.50/max(.005,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    vec3 F=f0+(1.-f0)*pow(clamp(1.-dot(v,h),0.,1.),5.);
    float cone=.035+facing*(.58+.43*facing);
    float flux=opts.x*cone*(1.-smoothstep(opts.y*.54,opts.y,d2))/(d2+opts.z);
    // Keep integrated energy of the segment finite at grazing incidences.
    float coverage=alpha*inversesqrt(a2);
    energy+=F*uF09EmitColour[i].rgb*(flux*nl*G*D*coverage);
  }
  return energy;
}

float f09Frame(vec2 p,float halfW,float sill,float top,float softness){
  return smoothstep(-softness,softness,halfW-abs(p.x))*
         smoothstep(-softness,softness,p.y-sill)*smoothstep(-softness,softness,top-p.y);
}
float f09Slot(vec3 p,vec3 d,float angular){
  if(d.z<=.016||p.z>14.28||uF09LeafY<=10.0001)return 0.;
  float nearT=max(0.,(13.89-p.z)/d.z),farT=max(0.,(14.23-p.z)/d.z);
  float wiggle=.025+farT*angular;
  vec2 nearP=p.xy+nearT*d.xy,farP=p.xy+farT*d.xy;
  float light=min(f09Frame(nearP,3.82,9.994,uF09LeafY,wiggle),
                  f09Frame(farP,3.82,9.994,uF09LeafY,wiggle));
  if(p.z<8.65){
    float a=max(0.,(7.385-p.z)/d.z), b=(8.65-p.z)/d.z;
    vec2 A=p.xy+a*d.xy,B=p.xy+b*d.xy;
    float w=.030+max(a,b)*angular;
    light*=min(f09Frame(A,2.67,9.97,14.345,w),f09Frame(B,2.67,9.97,14.345,w));
  }
  // The sign lies inside the vestibule, *not* in the jamb plane.
  // Distance to its projected convex silhouette, in metres. Only rays
  // approaching it from inside can still intersect the outside aperture.
  if(p.z<${(cz-dzTag-.001).toFixed(6)}&&light>.0001){
    const float st=${st.toFixed(8)},ct=${ct.toFixed(8)};
    const vec3 h=vec3(${hx.toFixed(6)},${hy.toFixed(6)},${hz.toFixed(6)});
    vec3 r=p-vec3(0.,${cy.toFixed(8)},${cz.toFixed(8)});
    vec3 q=vec3(r.x,ct*r.y+st*r.z,ct*r.z-st*r.y);
    vec3 k=vec3(d.x,ct*d.y+st*d.z,ct*d.z-st*d.y);
    vec3 support=abs(k.yzx)*h.zxy+abs(k.zxy)*h.yzx;
    vec3 axis=vec3(1.)-k*k;
    vec3 edge=(abs(cross(q,k))-support)*inversesqrt(max(vec3(.000001),axis));
    edge=mix(vec3(-100.),edge,step(vec3(.000001),axis));
    float delta=max(edge.x,max(edge.y,edge.z));
    float width=.011+angular*max(0.,-dot(q,k));
    float coverage=min(1.,h.x/width)*min(1.,h.y/width);
    light*=1.-coverage*(1.-smoothstep(-width,width,delta));
  }
  return light*smoothstep(10.,10.11,uF09LeafY);
}
vec4 f09DoorVolume(vec3 q){
  float open=(uF09LeafY-10.)/4.70;
  float s=clamp(open,0.,1.)*(uF09GateLayers-1.);
  float lo=floor(s),hi=min(lo+1.,uF09GateLayers-1.);
  vec3 uvA=vec3((q.x+lo)/uF09GateLayers,q.yz);
  vec3 uvB=vec3((q.x+hi)/uF09GateLayers,q.yz);
  return mix(texture(uInDay,uvA),texture(uInDay,uvB),fract(s));
}
vec3 f09Fixtures(vec3 p,vec3 r,vec3 n,float rough){
  if(r.y<=.023)return vec3(0.);
  vec3 light=vec3(0.);
  for(int i=0;i<14;i++){
    if(i>=uF09EmitCount)break;
    vec4 place=uF09EmitPos[i], spectral=uF09EmitColour[i], aim=uF09EmitAim[i];
    float dz=place.y-p.y,t=dz/r.y;
    if(t<=0.||t>64.)continue;
    vec3 direction=place.xyz-p;
    float q=dot(direction,direction),inv=inversesqrt(max(q,.01));
    float cone=max(.0,-dot(direction,aim.xyz)*inv);
    float tilt=max(.0,dot(n,direction)*inv);
    // Each tube rack contains two finite lenses. Project onto its true plane;
    // widen the aperture by the physical GGX roughness cone in world metres.
    vec2 offset=p.xz+r.xz*t-place.xz;
    vec2 delta=aim.w>0.?offset.yx:offset;
    delta.x=abs(delta.x)-place.w*.28;
    vec2 a=max(vec2(0.),abs(delta)-vec2(place.w*.2195,spectral.a*.5));
    float sigma=.033+t*(.013+.244*rough*rough);
    float lobe=exp2(-.90*dot(a,a)/(sigma*sigma));
    float cover=clamp(spectral.a/(spectral.a+sigma*1.09),.07,1.)*
                clamp(place.w*.439/(place.w*.439+sigma*.77),.14,1.);
    light+=spectral.rgb*lobe*cover*(.21+.79*cone)*smoothstep(-.08,.28,tilt)*
           (1.-smoothstep(14.,59.,t));
  }
  return light;
}
`;
// A downward-facing powder-coated tray sits flush at the top of two opal
// lenses. The main room transfer resolves the downward throw, not the 18 mm
// luminous side wall seen across the tray. Integrate that perpendicular
// rectangle locally without a texture, more geometry or an extra light.
const TRAY_PARS=`
#define F09_OPAL_BACK
varying vec4 vF09Tray;varying vec3 vF09Opal;
float f09SideForm(float d,float s,float h){
  if(d<=0.)return 0.;
  // Integral of d*y/(d*d+s*s+y*y)^2 / PI over 0<y<.018 and both ends.
  d=max(.00001,d);
  float r=sqrt(d*d+.018*.018);
  vec2 end=vec2(h-s,h+s);
  vec4 angles=atan(vec4(end/d,end/r));
  return max(0.,(angles.x+angles.y-(angles.z+angles.w)*(d/r))*.15915494);
}
float f09TrayForm(vec3 tray){
  // The paired face across the centre break contributes under 0.4% of
  // the tray integral even on the short mezzanine fitting. Use the nearer.
  float x=abs(tray.x),s=abs(abs(tray.y)-.28*tray.z);
  float l=.2195*tray.z;
  return f09SideForm(x-.0685,s,l)+f09SideForm(s-l,x,.0685);
}
`;
const LIGHT_BODY=`
  vec3 f09N = normalize(normal*mat3(viewMatrix));
  vec3 f09Q=clamp((vInsideP+f09N*.17-uInStart)*uInRange,0.,1.);
  f09Q=(f09Q*(uInDims-1.)+.5)/uInDims;
  vec4 f09C0=texture(uInL0,f09Q), f09CX=texture(uInLX,f09Q), f09CY=texture(uInLY,f09Q);
  vec3 f09L0=f09C0.rgb;
  vec3 f09X=f09CX.rgb;
  vec3 f09Y=f09CY.rgb;
  vec3 f09Z=texture(uInLZ,f09Q).rgb;
  vec4 f09Day=f09DoorVolume(f09Q);
  float f09DayView=max(f09Day.x*.19,f09Day.x+dot(f09Day.yzw,f09N));
  float f09LowSky=1.-smoothstep(12.8,16.9,vInsideP.y);
  vec3 f09Sky=mix(vec3(.79,.885,1.),vec3(.72,.857,1.),f09LowSky)*uF09SkyMod;
  vec3 f09Ambient=max(f09L0*.24,f09L0+f09X*f09N.x+f09Y*f09N.y+f09Z*f09N.z);

${GI_BODY}
${ROOM_LIGHT}
  vec2 f09OcclUV=clamp((vInsideP.xz-uInStart.xz)*uInRange.xz,vec2(0.),vec2(1.));
  #ifdef F09_WALK_FINISH
   vec2 f09Foot=texture2D(uF09Contact,vec2(f09OcclUV.x,mix(f09OcclUV.y,clamp(f09OcclUV.y,.001737,.998263)*(2./3.),f09FloorEnabled))).rg;
  #else
   vec2 f09Foot=texture2D(uF09Contact,f09OcclUV).rg;
  #endif
  float f09Contact=max(f09Foot.x*(1.-smoothstep(10.015,11.07,vInsideP.y)),
                       f09Foot.y*(1.-smoothstep(.02,.85,abs(vInsideP.y-14.20))));
  float f09Reach=1.-f09Contact*(.78+.22*max(0.,f09N.y));

  // Use the original directional map for fixed steel jambs, canopy and piers.
  // The only extra blocker is the moving steel leaf, evaluated at both faces.
  vec3 f09Sun=vec3(0.);
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
  if(uF09LeafY>10.0001&&vInsideP.z>1.5&&dot(f09N,uF09SunDir)>.001){
    float apertureSun=f09Slot(vInsideP,uF09SunDir,.0052);
    if(apertureSun>.0001){
      DirectionalLightShadow shadowRef=directionalLightShadows[0];
      float fixedShadow=getShadow(directionalShadowMap[0],shadowRef.shadowMapSize,shadowRef.shadowIntensity,
        shadowRef.shadowBias-.00034,shadowRef.shadowRadius,vDirectionalShadowCoord[0]);
      f09Sun=apertureSun*fixedShadow*max(0.,dot(f09N,uF09SunDir))*uF09SunRadiance*s09CloudTrans(vInsideP);
    }
  }
#endif
  #ifdef F09_OPAL_BACK
    if(uF09Practical>.5&&vF09Tray.w>.5){
      // The lit side face has the same edge and cap losses as the diffuser.
      // Same 4.5 linear source reference as the probe prefilter.
      float leak=(4.5*.275)*f09TrayForm(vF09Tray.xyz);
      reflectedLight.directDiffuse+=material.diffuseColor*vF09Opal*leak;
    }
  #endif
  reflectedLight.indirectDiffuse=material.diffuseColor*((f09Ambient+f09DayView*f09Sky+f09BakedDiffuse)*f09Reach+f09Sun);

#ifdef STANDARD
  vec3 f09V=(isOrthographic)?vec3(0.,0.,1.):normalize(vViewPosition);
  vec3 f09R=reflect(-f09V,normal)*mat3(viewMatrix);
  vec3 f09Reflection=max(vec3(0.),f09L0*.28+f09X*f09R.x+f09Y*f09R.y+f09Z*f09R.z);
  float f09Rough=material.roughness;
  float f09Polish=(1.-f09Rough)*(1.-f09Rough);
  float f09Grazing=pow(clamp(1.-abs(dot(f09V,normal)),0.,1.),4.7);
  vec3 f09F=material.specularColor+(1.-material.specularColor)*f09Grazing*f09Polish;
  float f09DayBroad=max(0.,f09Day.x*.19+dot(f09Day.yzw,f09R));
  vec3 f09Rad=(f09Reflection+f09DayBroad*.72*f09Sky)*(.26+.43*f09Polish);

  // Sky and snow reflected from the actual opening, naturally lost on matte
  // areas and visible along grazing wet tracks. Like the diffuse cache, the
  // reflection does not show behind the opaque shutter.
  if(f09Rough<.73&&vInsideP.z>-.1&&vInsideP.z<14.23&&abs(f09N.y)>.52) {
    float opening=f09Slot(vInsideP,f09R,.021+.089*f09Rough*f09Rough);
    float sheen=(1.-smoothstep(.17,.73,f09Rough));
    f09Rad+=opening*f09Sky*(.24+.25*smoothstep(.06,.48,f09R.y))*sheen*
            smoothstep(.030,.117,f09Day.x+.4*length(f09Day.yzw));
  }

  if(uF09Metal>.5&&f09Rough<.93) {
    float f09Visibility=smoothstep(.042,.172,max(max(f09Ambient.r,f09Ambient.g),f09Ambient.b));
    f09Rad+=f09Fixtures(vInsideP,f09R,f09N,f09Rough)*f09Visibility*(1.-.47*f09Rough)*(1.-.74*uF09Practical);
  }
  if(uF09Practical>.5 && f09Rough<.82 && (uF09Metal>.5||metalnessFactor>.15)){
    vec3 vF09World=f09V*mat3(viewMatrix);
    vec3 f09Local=f09AreaResponse(vInsideP,f09N,vF09World,f09R,f09Rough,material.specularColor);
    float f09Confidence=smoothstep(.026,.216,max(f09Ambient.r,max(f09Ambient.g,f09Ambient.b)));
    float f09Coat=1.-smoothstep(.59,.82,f09Rough);
    reflectedLight.directSpecular+=f09Local*(.59*f09Confidence*f09Coat*f09Reach*f09TightSpec);
    // The broad snow/sky reflection hits the enamel on the face that is
    // visible through the baffles, not the rear of the machine.
    if(vInsideP.z>1.45&&vInsideP.z<3.4&&f09R.z>.01){
      float visible=f09Slot(vInsideP,f09R,.038+.29*f09Rough*f09Rough);
      float mask=smoothstep(1.45,1.73,vInsideP.z)*(1.-smoothstep(2.42,3.4,vInsideP.z));
      reflectedLight.directSpecular+=f09F*f09Sky*mask*visible*f09Coat*(.11+.22*f09Polish);
    }
  }
  ${WALK_BODY}
  ${PROBE_BODY}
  reflectedLight.indirectSpecular=f09F*f09Rad*(.81+.19*f09Reach)*(.49+.51*f09TightSpec);
#endif
`;

export default function buildInteriorLighting(ctx) {
  const {THREE:T,scene,renderer}=ctx, f=[], block=[], contacts=[], lamps=new T.Group();
  const hardware=!!renderer.isWebGLRenderer&&!renderer.isSoftwareRenderer;
  const field=hardware?newProbeField(T,!!ctx.compact):null;
  const walkOptics=hardware&&!ctx.compact&&!ctx.referenceAudit&&ctx.allowBakedGI!==false&&
    typeof DecompressionStream==='function'&&typeof Blob==='function'&&typeof atob==='function';
  const leafY={value:10};
  const gi=field?createCineGI(ctx):null;
  const transfer=field?createRoomTransfer(ctx):null;
  if(transfer)ctx.roomTransfer=transfer;
  const probes=field?createCineProbe(ctx):null;
  if(probes)ctx.cineProbe=probes;
  if(gi)ctx.bakedGI=gi;
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const fallbackDir=new T.Vector3(.555,.656,.512).normalize();
  const skyMod=new T.Vector3(1,1,1), slateSky=new T.Vector3();
  const nominalSun=(sun?.color.clone()??new T.Color(0xffeed9)).multiplyScalar((sun?.intensity??2.87)/Math.PI);
  const nominalDir=sun?sun.position.clone().sub(sun.target.position).normalize():fallbackDir;
  let outdoor=1;
  const emitPos=Array.from({length:14},()=>new T.Vector4());
  const emitColour=Array.from({length:14},()=>new T.Vector4());
  const emitOptics=Array.from({length:14},()=>new T.Vector3());
  const emitAim=Array.from({length:14},()=>new T.Vector4());
  const cache=new WeakMap(), done=new WeakSet();
  lamps.name='Foundry / lights';lamps.userData.interior='hall';scene.add(lamps);
  const data=field&&{
    ...transfer.uniforms,...gi.uniforms,...probes.uniforms,...(ctx.sunsetWeather?.uniforms||createSunsetWeather(T).uniforms),
    uInL0:{value:field.maps[0]},uInLX:{value:field.maps[1]},uInLY:{value:field.maps[2]},uInLZ:{value:field.maps[3]},uInDay:{value:field.maps[4]},
    uInStart:{value:new T.Vector3(...ROOM.min)},
    uInRange:{value:new T.Vector3(...ROOM.max.map((hi,i)=>1/(hi-ROOM.min[i])))},
    uInDims:{value:new T.Vector3(...field.dims)},
    uF09LeafY:leafY,uF09GateLayers:{value:field.layers},uF09Contact:{value:null},
    uF09SunDir:{value:nominalDir.clone()},
    uF09SunRadiance:{value:nominalSun.clone()},uF09SkyMod:{value:skyMod},
    uF09EmitPos:{value:emitPos},uF09EmitColour:{value:emitColour},
    uF09Practical:ctx.cinemaState?.strength??{value:0},uF09Optics:{value:emitOptics},
    uF09EmitAim:{value:emitAim},uF09EmitCount:{value:0},
  };
  const add=(arg)=>{
    const {zone='hall',x,y,z,w=0.2,axis='x',strength=2,radius=6,color=0xe4ebf5,dir=[0,-1,0],soft=Math.max(.28,w*.76),rect=false}=arg;
    if(![x,y,z,w,strength,radius,soft].every(Number.isFinite)||strength<=0||radius<=0)return;
    const tint=new T.Color(color);
    const d=Math.max(.001,Math.hypot(...dir));
    const entry={zone,x,y,z,w,axis,strength,radius,r2:radius**2,soft,rect,color:[tint.r,tint.g,tint.b],dir:dir.map(q=>q/d)};
    f.push(entry);
    ctx.captureBakeLamp?.(entry);
  };
  const box=(x1,y1,z1,x2,y2,z2)=>{
    if(![x1,y1,z1,x2,y2,z2].every(Number.isFinite))return;
    block.push([Math.min(x1,x2),Math.min(y1,y2),Math.min(z1,z2),Math.max(x1,x2),Math.max(y1,y2),Math.max(z1,z2)]);
  };
  ctx.addInteriorFixture=add;
  ctx.addInteriorOccluder=box;
  const seat=(x1,z1,x2,z2,topY=10.5)=>{
    if(![x1,z1,x2,z2,topY].every(Number.isFinite))return;
    contacts.push([Math.min(x1,x2),Math.min(z1,z2),Math.max(x1,x2),Math.max(z1,z2),topY]);
  };
  ctx.addInteriorContact=seat;
  seat(-3.27,-9.74,3.27,2.42,10.375);
  // Fold wall and jamb creases into the same metric contact map.
  seat(-9.67,-13.4,-9.30,8.13);seat(9.30,-13.4,9.67,8.13);
  seat(-9.44,-13.44,9.44,-12.94);
  seat(-4.,8.28,-3.73,14.24);seat(3.73,8.28,4.,14.24);
  seat(-4.02,7.39,-2.68,8.63);seat(2.68,7.39,4.02,8.63);
  seat(-9.58,-10.68,-9.33,-6.75,14.3);
  // Main turbine and underside of the service gallery are static blockers in
  // the room bake. Broad hull approximation, not object or any UV dependency.
  box(-1.60,10.15,-8.62,1.60,14.91,2.28);
  box(-2.83,10.10,-4.90,2.83,12.26,2.56);
  box(-9.38,13.932,-10.73,-5.82,14.20,-6.75);

  const geomCache=new Map(), memberBatches=new Map(), basic=new Map();
  const metal=new T.MeshStandardMaterial({color:0x434546,metalness:.53,roughness:.63});
  const clean=new T.MeshStandardMaterial({color:0x9f9b91,metalness:.25,roughness:.67});
  const trayOptics=hardware&&!ctx.compact&&!ctx.referenceAudit;
  function member(x,y,z,w,h,d,mat,rotZ=0,opal=null) {
    const k=[w,h,d,rotZ].join();let geom=geomCache.get(k);
    if(!geom){geom=new T.BoxGeometry(w,h,d);if(rotZ)geom.rotateZ(rotZ);geomCache.set(k,geom);}
    if(!memberBatches.has(mat)) memberBatches.set(mat,[]);
    memberBatches.get(mat).push([x,y,z,geom,opal]);
  }
  function luminous(c) {
    if(!basic.has(c)){
      const emitter=new T.MeshBasicMaterial({color:c});
      if(hardware&&!ctx.compact&&!ctx.referenceAudit){
        // Lens distance is in local metres, not a repeating world-space decal.
        // Mip-safe grooves soften to the mean when the camera backs away.
        emitter.customProgramCacheKey=()=>'f09-industrial-cover-v1';
        emitter.onBeforeCompile=shader=>{
          shader.uniforms.uShadeGlass=ctx.cinemaState?.strength||{value:0};
          const shared='varying vec3 f09GlassCoord;varying vec3 f09GlassPos;\n';
          shader.vertexShader='attribute vec3 f09Shade;\n'+shared+shader.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\nf09GlassCoord=f09Shade;f09GlassPos=position;');
          shader.fragmentShader=shared+'uniform float uShadeGlass;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 at=abs(f09GlassCoord.xy);
            float u=at.x/.0685;
            float edge=max(smoothstep(.77,1.,u),smoothstep(.903,1.,at.y));
            float core=exp(-4.8*u*u);
            float grazing=clamp(-normalize(cameraPosition-f09GlassPos).y,0.,1.);
            float groove=cos(f09GlassCoord.x*579.)*(1.-smoothstep(.0027,.009,fwidth(f09GlassCoord.x)));
            float response=(.938+.24*core+.042*groove-.247*edge)*(.831+.169*grazing);
            response*=.42+.58*clamp(f09GlassCoord.z,.0,1.);
            diffuseColor.rgb*=mix(1.,response,uShadeGlass);
          `);
        };
      }
      basic.set(c,emitter);
    }
    return basic.get(c);
  }
  function strip({zone,x,y,z,w,strength,radius,dir,color,axis='x',suspended=false}) {
    const vertical=axis==='z', A=vertical?.272:w+.18,B=vertical?w+.18:.272;
    // The mezzanine soffit and vestibule cassettes take shallower housings.
    // Keep the underside, the sampled lens centre and the throw coincident.
    const top=zone==='overlook'?13.958:zone==='vestibule'?14.50:y+.241;
    const face=y+.042;
    member(x,(top+face)*.5,z,A,top-face,B,metal);
    member(x,y+.0345,z,A-.052,.015,B-.052,clean,0,
      trayOptics?{vertical,w,tint:new T.Color(color)}:null);
    for(let side of [-1,1]){
      // Returned lips form a continuous reveal around the luminous inserts.
      member(x+side*(A*.5-.013),y+.0345,z,.026,.015,B,metal);
      member(x,y+.0345,z+side*(B*.5-.013),A-.052,.015,.026,metal);
      const tx=x+(vertical?0:side*w*.28),tz=z+(vertical?side*w*.28:0);
      member(tx,y+.018,tz,vertical?.137:w*.439,.018,vertical?w*.439:.137,luminous(color));
      if(suspended){
        // The forward haunch occupies z=4.04..5.36. Place both pickups
        // outside that brace instead of passing a rod through concrete.
        const mountZ=z+side*(z>4?1.31:w*.28);
        const lo=top+.044,hi=28.37-.040;
        member(x,top+.022,mountZ,.129,.044,.157,metal);
        member(x,(hi+lo)*.5,mountZ,.031,hi-lo,.031,metal);
        member(x,hi+.020,mountZ,.164,.040,.168,metal);
      }else if(zone==='hall'&&vertical){
        const s=Math.sign(x);
        // Wall plate on the inner face x=±9.309. Two steel standoffs
        // connect its outer face to the real side of the enclosure.
        member(s*9.293,y+.137,tz,.032,.198,.174,metal);
        member(s*9.1965,y+.137,tz,.161,.078,.074,metal);
      }
    }
    add({zone,x,y:y+.012,z,w,strength,radius,color,dir,axis,rect:true});
  }
  for(let s of [-1,1])for(const z of [-8.50,-.55,5.08])strip({
    zone:'hall',x:s*7.52,y:24.385,z,w:3.4,axis:'z',suspended:true,
    color:0xe3ebf8,strength:22.0,radius:17.5,dir:[-.41*s,-.91,0]
  });
  // Twin low-key wall wash strips by the walk onto the machine stairs.
  for(let s of [-1,1])for(const z of [-6.05,3.45])strip({
    zone:'hall',x:s*8.98,y:s===-1?16.22:15.82,z,w:1.81,axis:'z',
    color:z<0?0xe9e6d7:0xcfd9ed,strength:6.35,radius:8.3,dir:[-.67*s,-.74,0]
  });
  // An oblique inspection light on the front apron; this catches the cast
  // ribs and journal edge without requiring the overhead volume to lift.
  // Offset yoke on the actual flat of the chamfered west column.
  // Its two pick-ups meet the housing at 18.031, not through its top cap.
  for(const y of [18.194,20.815]){
    member(-8.5975,y,6.683,.045,.365,.296,metal);
    member(-8.5185,y,6.528,.113,.154,.40,metal);
  }
  member(-5.901,18.194,6.42,5.122,.084,.134,metal);
  for(const s of [-1,1])member(-4.6+s*2.88*.28,18.0915,6.42,.088,.121,.116,metal);
  // A single tension stay transfers the cantilever load back into the column.
  {
    const x0=-8.477,x1=-3.7936,y0=20.815,y1=18.236;
    member((x0+x1)*.5,(y0+y1)*.5,6.42,Math.hypot(x1-x0,y1-y0),.037,.037,metal,Math.atan2(y1-y0,x1-x0));
  }
  strip({zone:'hall',x:-4.60,y:17.79,z:6.42,w:2.88,axis:'x',
    color:0xe1e9f3,strength:31.5,radius:13.15,dir:[.48,-.38,-.79]});
  // Under the mezzanine and in the guard vestibule use lower-temperature
  // light by the threshold. No warm flood inside the tall volume.
  strip({zone:'overlook',x:-8.25,y:13.88,z:-8.82,w:1.68,axis:'z',
    color:0xffd5a0,strength:2.16,radius:4.4,dir:[.25,-.96,0]});
  for(const z of [9.82,12.68]) strip({
    zone:'vestibule',x:0,y:14.365,z,w:3.11,axis:'x',color:z<11?0xe7dfc8:0xffd7a4,
    strength:z<11?6.42:6.78,radius:7.7,dir:[0,-1,.07]
  });
  // Merge fixed housings and emitters by material, not dozens of meshes per
  // flight of ceiling rails; neither CPU nor GPU animates these assemblies.
  for(const [material, members] of memberBatches){
    const positions=[],normals=[],indices=[],lensUV=[],trayUV=[],trayTint=[];
    for(const [x,y,z,geo,opal] of members){
      const indexBase=positions.length/3,{position,normal}=geo.attributes;
      for(let i=0;i<position.count;i++){
        positions.push(position.getX(i)+x,position.getY(i)+y,position.getZ(i)+z);
        normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
        if(opal){
          const px=position.getX(i),pz=position.getZ(i),{vertical,w,tint}=opal;
          trayUV.push(vertical?px:pz,vertical?pz:px,w,-normal.getY(i));
          trayTint.push(tint.r,tint.g,tint.b);
        }
        if(material.isMeshBasicMaterial&&hardware&&!ctx.compact&&!ctx.referenceAudit){
          const {width,depth}=geo.parameters;
          const longZ=depth>width;
          lensUV.push(longZ?position.getX(i):position.getZ(i),
            longZ?2*position.getZ(i)/depth:2*position.getX(i)/width,-normal.getY(i));
        }
      }
      for(let i=0;i<geo.index.count;i++)indices.push(indexBase+geo.index.getX(i));
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    if(trayUV.length){
      g.setAttribute('f09Tray',new T.Float32BufferAttribute(trayUV,4));
      g.setAttribute('f09Opal',new T.Float32BufferAttribute(trayTint,3));
    }
    if(lensUV.length)g.setAttribute('f09Shade',new T.Float32BufferAttribute(lensUV,3));
    g.setIndex(indices);
    const mesh=new T.Mesh(g,material);mesh.castShadow=false;mesh.receiveShadow=false;
    lamps.add(mesh);
  }
  geomCache.forEach(g=>g.dispose());geomCache.clear();memberBatches.clear();
  function update(_dt,_elapsed,_cam) {
    const a=fnClamp(ctx.getShutterOpen?.()??1);
    leafY.value=ROOM.sill+Math.min(4.70,a*5.34);
    if(data&&ctx.sunset?.enabled&&sun){
      // The external shadow map now follows the lower sun. The 4.7m shutter
      // remains a real geometric aperture; practical lights are never dimmed
      // from the sky. Probe the forecourt with a wide filter for reflected sky.
      const time=ctx.sunset.time, sample=ctx.sunsetWeather?.sample;
      const q=(x,z)=>{const v=sample?.(x,10.15,z,time);return Number.isFinite(v)&&ctx.sunsetWeather?.shadows!==false?fnClamp(v):1;};
      const centre=q(0,17.5), median=.58*centre+.21*(q(-7,24)+q(7,24));
      outdoor=ctx.sunset.fixed||ctx.reducedMotion?median:T.MathUtils.damp(outdoor,median,2.6,_dt||0);
      slateSky.set(.63+.25*outdoor,.68+.19*outdoor,.77+.13*outdoor);
      skyMod.copy(slateSky);
      data.uF09SunDir.value.copy(sun.position).sub(sun.target.position).normalize();
      data.uF09SunRadiance.value.copy(sun.color).multiplyScalar(sun.intensity/Math.PI);
    }else if(data){
      outdoor=1;skyMod.set(1,1,1);
      data.uF09SunDir.value.copy(nominalDir);data.uF09SunRadiance.value.copy(nominalSun);
    }
    transfer?.update(_dt);gi?.update(_dt);probes?.update(_dt);
  }
  function equip(material,zone) {
    if(!material || material.userData.fixtureTransport || (!material.isMeshStandardMaterial&&!material.isMeshLambertMaterial))return material;
    let copies=cache.get(material);if(copies?.has(zone))return copies.get(zone);
    if(!copies){copies=new Map();cache.set(material,copies);}
    const m=material.clone(), orig=material.onBeforeCompile, key=material.customProgramCacheKey();
    m.userData.fixtureTransport=true;m.fog=material.transparent?material.fog:false;
    if(field) {
      const turned=zone==='machine'&&m.name==='Foundry / machined';
      const plate=trayOptics&&material===clean;
      const slab=walkOptics&&m.name==='Foundry / floor'&&(zone==='hall'||zone==='vestibule');
      m.onBeforeCompile=function(shader,r) {
        orig.call(this,shader,r);
        if(!shader.vertexShader.includes('#include <project_vertex>') ||
           !shader.fragmentShader.includes('#include <lights_fragment_begin>'))return;
        Object.assign(shader.uniforms,data);shader.uniforms.uF09Metal={value:zone==='machine'?1:0};
        shader.vertexShader='attribute vec2 f09LocalUV;varying vec2 f09Tile;varying vec3 vInsideP;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n f09Tile=f09LocalUV;vInsideP=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;');
        if(plate){
          shader.vertexShader='attribute vec4 f09Tray;attribute vec3 f09Opal;varying vec4 vF09Tray;varying vec3 vF09Opal;\n'+
            shader.vertexShader.replace('#include <project_vertex>',
              '#include <project_vertex>\n vF09Tray=f09Tray;vF09Opal=f09Opal;');
        }
        const finish=slab&&ctx.walkFinish;
        if(finish){
          shader.uniforms.uF09Contact=finish.contact;
          shader.uniforms.f09FloorEnabled=finish.enable;
        }
        shader.fragmentShader=(turned?'#define F09_TURNED_LIGHT\n':'')+(plate?TRAY_PARS:'')+(finish?WALK_PARS:'')+ROOM_PARS+LIGHT_PARS+GI_PARS+PROBE_PARS+SUNSET_CLOUD_GLSL+shader.fragmentShader
          .replace('#include <lights_fragment_begin>','{ '+LIGHT_BODY+' }')
          .replace('#include <lights_fragment_maps>','')
          .replace('#include <lights_fragment_end>','')
          .replace('#include <aomap_fragment>',T.ShaderChunk.aomap_fragment);
      };
      m.customProgramCacheKey=()=>key+'-interior-transfer-r7-charts'+(slab?'-walk3':plate?'-tray1':turned?'-turned1':'');
    } else {
      // CPU fallback retains geometry and material IDs; reduce outdoor sky
      // instead of illuminating the basement as if it were on the street.
      m.color.multiplyScalar(zone==='vestibule'?.82:.72);
    }
    copies.set(zone,m);m.needsUpdate=true;
    return m;
  }
  // A single dynamic leaf has two different hemispheres. Its outer skin keeps
  // the facade shader; the inner 11 cm of steel and the three braces are in
  // the room. The global shadow map cannot include the moving gate, otherwise
  // the exterior loses frame coherence. Don't let light hit the top of an
  // inside rib through its own plate. Use the warm, stationary vestibule field.
  function shadeLeaf(mesh){
    if(!field||ctx.referenceAudit||!mesh.material?.isMeshStandardMaterial)return;
    const mat=mesh.material,was=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=function(shader,renderer) {
      was.call(this,shader,renderer);
      if(!shader.fragmentShader.includes('#include <aomap_fragment>'))return;
      Object.assign(shader.uniforms,{
        f09GateL0:data.uInL0,f09GateLX:data.uInLX,f09GateLY:data.uInLY,f09GateLZ:data.uInLZ,
        f09GateMin:data.uInStart,f09GateRange:data.uInRange,f09GateDims:data.uInDims,
        f09GateSky:data.uF09SkyMod,f09GateActive:data.uF09Practical
      });
      shader.vertexShader='varying vec3 f09GateP;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n f09GateP=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;');
      shader.fragmentShader=`
      varying vec3 f09GateP;
      uniform highp sampler3D f09GateL0,f09GateLX,f09GateLY,f09GateLZ;
      uniform vec3 f09GateMin,f09GateRange,f09GateDims;
      uniform float f09GateActive; uniform vec3 f09GateSky;
      `+shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
        // Unlike the terrace, the outer leaf is under a roof. The vertical
        // sky test alone therefore reports zero, even though this surface
        // faces an open 7.1 x 4.9 m yard aperture. Four projected-area
        // elements stand in for the broad diffuse sky and the apron return.
        // Clip this to the outer steel, never through to the inner plate.
        if(f09GateP.z>14.184&&f09GateP.y<14.86){
          vec3 N=normalize(normal*mat3(viewMatrix));
          vec3 R=reflect(-geometryViewDir,normal)*mat3(viewMatrix);
          vec3 yard=vec3(0.);
          for(int i=0;i<4;i++){
            float x=(i==0||i==2)?-1.78:1.78;
            vec3 L=vec3(x,i<2?11.225:13.675,18.815)-f09GateP;
            float d2=dot(L,L);
            float area=2.763*max(0.,dot(N,L))*L.z/((d2+.93)*d2);
            yard+=area*(i<2?vec3(.465,.429,.39):vec3(.48,.572,.68));
          }
          // Both real inward-facing pilot lights remain fixed on the
          // jamb as the steel rises. The lens cannot shine through the wall.
          float warm=0.;
          for(int j=0;j<2;j++){
            float side=j==0?-1.:1.;
            vec3 A=vec3(side*3.563,11.41,16.94)-f09GateP;
            float d=dot(A,A);
            warm+=.58*max(0.,dot(N,A))*max(0.,A.x*side)/((d+.64)*d);
          }
          vec3 flux=yard*f09GateSky+warm*vec3(1.,.526,.211);
          vec2 Q=f09GateP.xy+R.xy*((18.815-f09GateP.z)/max(.03,R.z));
          float gloss=1.-smoothstep(.26,1.03,material.roughness);
          vec2 blur=vec2(.25+3.9*material.roughness);
          vec2 envelope=1.-smoothstep(vec2(3.55,2.45)-blur,vec2(3.55,2.45)+blur,abs(Q-vec2(0.,12.45)));
          float spec=envelope.x*envelope.y*smoothstep(.02,.37,R.z);
          vec3 reflected=mix(vec3(.38,.344,.327),vec3(.485,.57,.65),smoothstep(10.0,14.86,Q.y));
          float cut=smoothstep(14.164,14.32,f09GateP.z)*(1.-smoothstep(14.59,14.86,f09GateP.y));
          reflectedLight.indirectDiffuse+=cut*material.diffuseColor*flux;
          reflectedLight.indirectSpecular+=cut*spec*reflected*material.specularColor*(.16+.43*gloss)*f09GateSky;
        }

        if(f09GateActive>.5&&f09GateP.z<14.003){
          vec3 insideN=normalize(normal*mat3(viewMatrix));
          vec3 q0=clamp((f09GateP+.105*insideN-f09GateMin)*f09GateRange,0.,1.);
          q0=(q0*(f09GateDims-1.)+.5)/f09GateDims;
          vec3 B=texture(f09GateL0,q0).rgb,X=texture(f09GateLX,q0).rgb;
          vec3 Y=texture(f09GateLY,q0).rgb,Z=texture(f09GateLZ,q0).rgb;
          vec3 R=reflect(-geometryViewDir,normal)*mat3(viewMatrix);
          vec3 I=max(B*.24,B+X*insideN.x+Y*insideN.y+Z*insideN.z);
          float edge=pow(1.-clamp(dot(geometryViewDir,normal),0.,1.),4.);
          vec3 F=mix(material.specularColor,vec3(1.),edge*.23);
          vec3 J=max(B*.21,B*.33+X*R.x+Y*R.y+Z*R.z);
          reflectedLight.directDiffuse=vec3(0.);
          reflectedLight.directSpecular=vec3(0.);
          reflectedLight.indirectDiffuse=I*material.diffuseColor;
          reflectedLight.indirectSpecular=J*F*(.21+.39*(1.-material.roughness));
        }`);
    };
    mat.customProgramCacheKey=()=>key+'-two-sided-gate-v2';mat.needsUpdate=true;
  }
  let baked=false;
  function bake() {
    scene.traverse(o=>{
      if(!o.isMesh||done.has(o))return;
      if(o.userData.doorLeaf){shadeLeaf(o);done.add(o);return;}
      let ref=o,zone;
      while(ref&&!zone){
        zone=ref.name==='C-04 / Turbine-condensing train'?'machine':ref.userData.interior;
        ref=ref.parent;
      }
      if(!zone)return;
      transfer?.add(o);
      const z=zone===true?'hall':zone;
      if(o.material instanceof Array)o.material=o.material.map(m=>equip(m,z));
      else o.material=equip(o.material,z);
      done.add(o);
    });
    if(field&&!baked){
      populateField(T,field,f,block);
      data.uF09Contact.value=contactField(T,contacts,!!ctx.compact);
      if(walkOptics)ctx.walkFinish=createWalkFinish(T,data.uF09Contact.value);
      let n=0;
      for(const l of f){
        if(!l.rect||n>=14)continue;
        emitPos[n].set(l.x,l.y,l.z,l.w);
        const lum=6.48+.079*l.strength;
        emitColour[n].set(l.color[0]*lum,l.color[1]*lum,l.color[2]*lum,.137);
        emitOptics[n].set(l.strength/lum,l.r2,l.soft);
        emitAim[n].set(...l.dir,l.axis==='z'?1:-1);
        n++;
      }
      data.uF09EmitCount.value=n;
      baked=true;
    }
    update();
  }
  return {update,bake,lamps,setCinematic:(on)=>{transfer?.setEnabled(on);gi?.setEnabled(on);probes?.enable(on);if(on)ctx.walkFinish?.activate()}};
}
