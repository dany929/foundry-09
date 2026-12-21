import {packShoeField} from './heel-light.js';
import {snowSurvey as SO,snowDiffusePacked} from './axial-snow-sky.js';
// Optical transport from snow to the static exterior. Each probe holds
// cosine-integrated directional irradiance and the centroid/spread of the
// donor footprint in the solar datum, not a color sampled from a camera.
import {winterMeta as M,winterPacked} from './snow-return-data.js';
const tag='foundry09://albedo-return';
export function winterReturn(T,withSky=false,withGround=false){
 const [nx,ny,nz]=M.dims;
 const map={value:new T.Data3DTexture(new Uint8Array(4),1,1,1)};
 map.value.needsUpdate=true;
 const ready={value:0},uniforms={
  r09Sheet:map,r09Active:ready,r09Grid:{value:new T.Vector4(nx,ny,nz,M.pitch)}
 };
 const blank=new T.Data3DTexture(new Uint8Array(4),1,1,1);
 blank.needsUpdate=true;
 const snowBlank=new T.Data3DTexture(new Uint8Array(1),1,1,1);
 snowBlank.format=T.RedFormat;snowBlank.needsUpdate=true;
 const sky={s09Aperture:{value:blank},s09ApertureActive:{value:0},axSnowField:{value:snowBlank},axSnowReady:{value:0}};

 async function prepare(){
  if(typeof DecompressionStream!=='function'||typeof Blob!=='function'||typeof atob!=='function')return;
  T.DefaultLoadingManager.itemStart(tag);
  try{
   const a=Uint8Array.from(atob(winterPacked),c=>c.charCodeAt(0));
   const data=new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
   const count=nx*ny*nz,plane=count*5;
   const [sx,sy,sz]=M.sky||[0,0,0],cells=sx*sy*sz;
   if(data.length!==4*(plane+cells))throw Error('Invalid snow return volume size');
   // Repremultiply the optical centroid by amplitude before trilinear
   // interpolation; a black neighbour must never shift the cloud phase.
   const raw=new Uint8Array(plane*4);
   for(let z=0;z<nz;z++)for(let l=0;l<5;l++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
     const k=x+nx*(y+ny*(z+nz*l)),j=4*(x+nx*(y+ny*(l+5*z)));
     const e=data[k]*255/127;
     raw[j]=Math.round(e);
     raw[j+1]=Math.round(e*data[k+plane]/63);
     raw[j+2]=Math.round(e*data[k+2*plane]/63);
     raw[j+3]=Math.round(e*data[k+3*plane]/31);
   }
   const volume=new T.Data3DTexture(raw,nx,ny*5,nz);
   volume.name='F09 / exterior reflected daylight';
   volume.format=T.RGBAFormat;volume.type=T.UnsignedByteType;
   volume.minFilter=volume.magFilter=T.LinearFilter;
   volume.unpackAlignment=1;volume.needsUpdate=true;
   map.value.dispose();map.value=volume;ready.value=M.gain;
   if(cells&&withSky){
     const bytes=new Uint8Array(cells*4);
     for(let j=0;j<4;j++)for(let i=0;i<cells;i++)
       bytes[4*i+j]=data[4*plane+j*cells+i];
     const field=new T.Data3DTexture(bytes,sx,sy,sz);
     field.name='F09 / upper sky aperture';
     field.format=T.RGBAFormat;field.type=T.UnsignedByteType;
     field.minFilter=field.magFilter=T.LinearFilter;
     field.unpackAlignment=1;field.needsUpdate=true;
     blank.dispose();sky.s09Aperture.value=field;sky.s09ApertureActive.value=1;
     if(withGround){
     const dims=SO.dims;
     const input=Uint8Array.from(atob(snowDiffusePacked),c=>c.charCodeAt(0));
     const unpack=new Uint8Array(await new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
     if(unpack.length!==5*dims[0]*dims[1]*dims[2])throw Error('Invalid exterior sky-snow field');
     const more=await packShoeField(unpack,dims);
     const ground=new T.Data3DTexture(more,dims[0],dims[1]*5,dims[2]);
     ground.name='Foundry / terrain-reflected skylight (baked visibility)';
     ground.format=T.RGBAFormat;ground.type=T.UnsignedByteType;ground.unpackAlignment=1;
     ground.minFilter=ground.magFilter=T.LinearFilter;ground.needsUpdate=true;
     snowBlank.dispose();sky.axSnowField.value=ground;sky.axSnowReady.value=1;
     }

   }
  }catch(error){console.warn('Fallback: indirect snow transfer unavailable',error?.message);}
  finally{T.DefaultLoadingManager.itemEnd(tag);}
 }
 const pending=prepare();
 return {uniforms,pending,sky};
}
export const WINTER_RETURN_PARS=`
uniform highp sampler3D r09Sheet;
uniform vec4 r09Grid;
uniform float r09Active;
vec4 r09Sample(vec3 uv,float lobe) {
 vec3 a=vec3(uv.x,(uv.y+lobe)*.2,uv.z);
 vec4 m=texture(r09Sheet,a);return m*m.r;
}
float r09Flux(vec3 p,vec3 n){
 vec3 spans=r09Grid.xyz;
 vec3 loc=p+n*(.72*r09Grid.w);
 vec3 cell=(loc-vec3(-60.,2.48,-44.))/r09Grid.w;
 vec3 edge=min(cell,spans-1.-cell);
 float useField=smoothstep(-.6,2.,min(edge.x,edge.z))*
                 smoothstep(-1.8,.0,edge.y)*smoothstep(-.7,3.1,spans.y-1.-cell.y);
 // Interior transfer owns the shutter and its recess; do not add
 // exterior daylight behind a dynamic leaf absent from the static bake.
 float door=max(abs(p.x)-9.9,abs(p.z)-14.8);
 useField*=1.-(1.-smoothstep(0.,2.,door))*smoothstep(7.5,9.9,p.y);
 if(useField<=0.||n.y>.992)return 0.;
 vec3 uv=(clamp(cell,vec3(0.),spans-1.)+.5)/spans;
 vec2 h=abs(n.xz)*(1.-abs(n.y))/max(.0001,abs(n.x)+abs(n.z));
 vec4 m=h.x*r09Sample(uv,step(0.,n.x))+h.y*r09Sample(uv,2.+step(0.,n.z));
 if(n.y<0.)m-=n.y*r09Sample(uv,4.);
 if(m.r<.000002)return 0.;
 vec2 donor=p.xz+240.*(m.gb/m.r-.5);
 float sigma=100.*m.a/m.r;
 float trans=1.;
 if(s09CloudEnabled>.5){
   vec2 sunPlane=s09SunDir.xz/s09SunDir.y;
   vec2 drift=vec2(-3.66,-1.44)*s09CloudClock;
   vec2 lo=donor+194.*sunPlane-drift+s09CloudShift;
   vec2 hi=donor+439.*sunPlane-drift*.66+s09CloudShift*.81;
   // Each donor returns a patch of the moving field, not a single sun ray.
   // Match the central area of a projected footprint rather than the
   // long grazing tail. Each mip integrates many actual weather cells.
   float low=textureLod(s09Clouds,lo/1440.,log2(max(1.,.245*sigma))).g;
   float high=textureLod(s09Clouds,hi/2530.+vec2(.21,.63),log2(max(1.,.1396*sigma))).a;
   trans=.012+.988*low*high;
 }
 return useField*.305*m.r*trans;
}
`;
export const WINTER_RETURN_BODY=`
  if(r09Active>.0&&s09SunMode>.5){
    float reflectedSun=r09Flux(vWinterP,winterN);
    #ifdef SW_SHOE_FIELD
    if(heelDirectSun>=0.)reflectedSun=heelDirectSun;
    #endif
    // 3.39 / pi from a Lambert receiver, with the neutral cool tint of snow.
    // The baked coefficients contain donor BRDF, sun angle, path and occlusion.
    reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(1.03,.781,.549)*
                                   reflectedSun*r09Active;
  }
`;

export const SKY_TRANSPORT=`
#define S09_BENT_FIELD 1
uniform highp sampler3D s09Aperture;
uniform float s09ApertureActive;

vec2 s09CloudUV(vec3 p,vec3 w){
  // Same centre of the lower bank as the live reflected-sky reprojection.
  vec3 v=w*(206.-p.y)+(p-vec3(.0,38.,.0))*w.y;
  return .5+v.xz/(2.25*(length(v)+v.y));
}

vec3 s09OpenIrradiance(vec3 p,vec3 n,vec4 open,out float visible){
  // Project max(dot(n,w),0) onto {1,√3 x,√3 z,√3 (2y−1)} for y>0.
  // The integral is over the intersection of two hemispheres. A wall
  // therefore sees only half of an unobstructed sky, not a full dome.
  float t=acos(clamp(-n.y,-1.,1.));
  float h=sqrt(max(.0,1.-n.y*n.y));
  float upper=.5+.5*n.y;
  vec4 L=vec4(upper,.367552597*t*n.xz,
               .735105194*(h+t*n.y)-1.732050808*upper);
  float cover=clamp(dot(L,open),.0,upper);
  visible=cover;

  // One cosine-footprint lookup in the solid-angle mips. Bend towards
  // visible sky between the surveyed walls, not towards the view vector.
  vec3 bent=t*n+vec3(.0,h,.0)+open.gab*vec3(2.,1.,2.);
  bent.y=max(bent.y,.12);
  vec4 ambient=textureLod(s09Dome,s09CloudUV(p,bent),5.55);
  vec3 sky=ambient.rgb*(cover/max(.001,ambient.a));

  // The atmosphere's wide solar lobe travels separately. Integrals of
  // s09Atmosphere over an open upper hemisphere, excluding the sun disc.
  vec4 F=textureLod(s09DomeScatter,s09CloudUV(p,s09SunDir),4.);
  vec3 aureole=(vec3(.03396,.02539,.01806)*F.x
               +vec3(.02454,.01828,.01227)*F.y
               +vec3(.01747,.01327,.00876)*F.z)/max(.001,F.a);
  float mu=dot(n,s09SunDir)+.07*n.y;
  float key=.5*(mu+sqrt(mu*mu+.029));
  float pass=clamp(open.x+1.7320508*dot(open.yzw,
                   vec3(s09SunDir.xz,2.*s09SunDir.y-1.)),.0,1.);
  return sky+aureole*key*mix(cover/max(.01,upper),pass,.73);
}
#ifdef AXIAL_SKY_GROUND
uniform highp sampler3D axSnowField;
uniform float axSnowReady;
float axLobe(vec3 uv,float lob){
 float a=textureLod(axSnowField,vec3(uv.x,(uv.y+lob)*.2,uv.z),0.).r;
 return a*a;
}
vec3 axMeasuredIrradiance(vec3 p,vec3 n,out float coverage){
 coverage=0.;
 if(s09UseDome<.5||s09ApertureActive<.5||axSnowReady<.5) return vec3(0.);
 vec3 dims=vec3(textureSize(s09Aperture,0));
 vec3 cell=(p+n*1.36-vec3(-48.,.27,-33.))*.5;
 vec3 edge=min(cell,dims-1.-cell);
 float w=smoothstep(.17,2.,min(edge.x,min(edge.z,edge.y)));
 float door=max(abs(p.x)-10.,abs(p.z)-15.);
 w*=1.-(1.-smoothstep(0.,2.,door))*smoothstep(7.5,10.,p.y);
 if(w<.001)return vec3(0.);
 vec4 op=textureLod(s09Aperture,(cell+.5)/dims,.0);
 op.yzw=(op.yzw*255.-128.)/256.;
 float vis;
 vec3 upper=s09OpenIrradiance(p,n,op,vis);
 float up=.5+.5*n.y;
 // Rough diffuse return from opaque unseen sky directions; no uniform ambient
 // assigned to known open geometry. Direct-sun transport is added separately.
 upper+=max(0.,up-vis)*vec3(.018,.020,.023);
 vec3 ext=vec3(41.,25.,33.);
 vec3 g=clamp((p+n*1.30-vec3(-60.,2.48,-44.))/3.,vec3(0.),ext-1.);
 vec3 uv=(g+.5)/ext;
 vec2 f=abs(n.xz)*(1.-abs(n.y))/max(.0001,abs(n.x)+abs(n.z));
 float lower=f.x*axLobe(uv,step(0.,n.x))+f.y*axLobe(uv,2.+step(0.,n.z));
 if(n.y<0.)lower-=n.y*axLobe(uv,4.);
 // Upper directional irradiance is taken from the actual changing HDR sky;
 // the lower hemisphere changes with the sky through measured road visibility,
 // not when a cloud simply shadows the facade or the camera moves.
 float visUp;
 vec3 groundSky=s09OpenIrradiance(p,vec3(0.,1.,0.),vec4(1.,0.,0.,0.),visUp);
 coverage=w;return upper+lower*groundSky;
}
#endif
vec3 s09SkyRatio(vec3 p,vec3 n,float exposure){
  if(s09UseDome<.5||s09ApertureActive<.5||n.y<-.48)return vec3(1.);
  vec3 dims=vec3(textureSize(s09Aperture,0));
  vec3 cell=(p+n*1.36-vec3(-48.,.27,-33.))*.5;
  vec3 edge=min(cell,dims-1.-cell);
  float inside=smoothstep(.2,2.,min(edge.x,edge.z))*smoothstep(.1,1.5,edge.y);
  // The moving shutter belongs to the indoor transport path.
  float door=max(abs(p.x)-10.,abs(p.z)-15.);
  inside*=1.-(1.-smoothstep(0.,2.,door))*smoothstep(7.5,10.,p.y);
  inside*=smoothstep(-.48,-.12,n.y);
  if(inside<=.0)return vec3(1.);
  vec4 v=textureLod(s09Aperture,(cell+.5)/dims,.0);
  v.yzw=(v.yzw*255.-128.)/256.;
  float visible;
  vec3 sky=s09OpenIrradiance(p,n,v,visible);
  // Keep the approved average daylight and only exchange its open-sky part.
  // Ground irradiance, interreflection, direct sun and lamps are separate.
  float upper=.5+.5*n.y;
  vec3 share=upper/(upper+vec3(.403,.353,.328)*(1.-upper));
  // An occluded solid angle sees matte construction, not a black void.
  // A low-order fill term (weathered zinc, painted steel and concrete)
  // leaves the ground and the separately traced solar snow bounce intact.
  vec3 returnLight=vec3(.023,.027,.031)*(upper-visible);
  vec3 ratio=(sky+returnLight)/(vec3(.123,.158,.200)*max(.035,upper*exposure));
  return mix(vec3(1.),clamp(ratio,vec3(.31),vec3(1.80)),.78*inside*share);
}
`;
