// One pair of advected optical-depth layers. Sky appearance, direct light on
// surfaces, and sun scatter in the air sample this exact field in world space.
export const SUNSET_DIRECTION = Object.freeze([.427,.246,.870]);
export const SUNSET_WIND = Object.freeze([-3.66,-1.44]);
// Existing condensation floor, meters above grade; only the vertical shape
// is varied. Anchor the shadow-mapped solar coordinate at 194m as before.
const LOWER_BANK_SPAN=52;
export const SUNSET_CLOUD_GLSL = `
#ifndef S09_CLOUD_DEFINED
#define S09_CLOUD_DEFINED
uniform sampler2D s09Clouds;
uniform vec2 s09CloudShift;
uniform vec3 s09SunDir;
uniform float s09CloudClock,s09CloudEnabled,s09SunMode;
float s09CloudTrans(vec3 world){
  if(s09SunMode<.5||s09CloudEnabled<.5)return 1.;
  // G and A store irradiance convolved in the projected solar disc, not
  // blurred density. Integrate in flux space, before multiplying the layers.
  vec2 d=s09SunDir.xz/s09SunDir.y;
  vec2 travel=vec2(-3.66,-1.44)*s09CloudClock;
  vec2 lo=world.xz+d*max(0.,194.-world.y)-travel+s09CloudShift;
  vec2 hi=world.xz+d*max(0.,439.-world.y)-travel*.66+s09CloudShift*.81;
  float low=textureLod(s09Clouds,lo/1440.,0.).g;
  float high=textureLod(s09Clouds,hi/2530.+vec2(.21,.63),0.).a;
  return .012+.988*low*high;
}
#endif
`;
export const SUNSET_SKY_GLSL = SUNSET_CLOUD_GLSL + `
uniform highp sampler3D s09Cumulus;
// Henyey–Greenstein angular profile normalised to its forward peak.
// k = 2g/(1-g)^2. Use one wide ice-haze lobe and a small-droplet core.
float s09Forward(float delta,float k){
  float r=inversesqrt(1.+k*delta);
  return r*r*r;
}
vec3 s09PaintSky(vec3 cameraAt,vec3 ray,vec3 haze){
  float up=max(.063,ray.y);
  float side=clamp(dot(ray,s09SunDir),0.,1.);
  #ifdef S09_INDIRECT
    // Store angle-independent transport in the reflection probe. Cloud
    // parallax must not move the aureole away from the angular sun.
    side=0.;
    s09Flux=vec3(0.,0.,exp(-4.1*abs(ray.y-.032))*smoothstep(0.,.095,ray.y)*
                      (1.-smoothstep(.112,.295,ray.y)));
  #endif
  float polar=1.-side;
  float wide=s09Forward(polar,58.)*smoothstep(.04,.48,side);
  float peak=s09Forward(polar,930.)*smoothstep(.52,.82,side);
  vec2 velocity=vec2(-3.66,-1.44)*s09CloudClock;
  vec2 slope=ray.xz/up;
  vec2 deckOrigin=cameraAt.xz+(194.-cameraAt.y)*slope-velocity+s09CloudShift;
  vec2 sunPlane=s09SunDir.xz/s09SunDir.y;

  // Evaluate derivatives outside the early exit: overhead and horizon
  // pixels can share a hardware quad. Below the deck we only see air.
  float pitch=max(.00018,max(length(dFdx(ray)),length(dFdy(ray))));
  // The 5x rotation/scale below maps metres to 5 * 256 / 840 texels.
  float curlLod=clamp(log2(max(.78,max(length(dFdx(deckOrigin)),length(dFdy(deckOrigin)))*1.524)),0.,5.);
  // Long grazing rays collect forward-scattered daylight in the ice
  // above the far boiler stacks. Geometry in front still uses its own air
  // integral: a stack is not painted into the same flat color as infinity.
  vec3 horizon=haze+(vec3(.033,.032,.029)*(.86+.72*pow(side,5.))
                     +vec3(.080,.054,.028)*pow(side,8.))
                *exp(-4.1*abs(ray.y-.032))*smoothstep(0.,.095,ray.y);
  if(ray.y<=.112)return horizon;
  // Sky behind the lower self-shadowing volume, then the higher and slower
  // stratus: use its advected density for both color and solar attenuation.
  vec2 upper=cameraAt.xz+(439.-cameraAt.y)*slope-velocity*.66+s09CloudShift*.81;
  float lod=mix(2.92,.08,smoothstep(.057,.30,up));
  vec2 stratum=textureLod(s09Clouds,upper/2530.+vec2(.21,.63),lod).ba;
  vec3 clear=mix(vec3(.352,.419,.477),vec3(.244,.368,.500),smoothstep(.015,.68,up));
  // The upper layer uses the same formation curve and solar optical
  // depth as its disc filter. A grazing view crosses more crystals.
  float highTau=1.34*(.76+.294/(.37+s09SunDir.y))*smoothstep(.496,.746,stratum.x);
  vec3 cirrus=vec3(.391,.442,.481)+vec3(.049,.038,.024)*sqrt(stratum.y);
  vec3 backdrop=mix(cirrus,clear,exp(-highTau*s09SunDir.y/up));
  float glow=pow(side,13.);
  // Keep total radiance stable as the solar disk crosses sample centres.
  // A radial smoothstep expands disk area by pi*width²/5. Below one
  // pixel radius use a moment-matched point spread rather than blinking.
  float aperture=0.;
  #ifndef S09_INDIRECT
  if(side>.998) {
    float radius=.00465/pitch;
    float dist=length(cross(ray,s09SunDir))/pitch;
    const float w=.78;
    float r2=radius*radius;
    aperture=(1.-smoothstep(radius-w,radius+w,dist))*r2/(r2+.2*w*w);
    if(radius<1.14){
      float variance=.25*r2+.24;
      float psf=.5*r2/variance*exp(-.5*dist*dist/variance);
      aperture=mix(psf,aperture,smoothstep(.82,1.14,radius));
    }
  }
  #endif
  // Compress only the unresolved solar core for the display, not the sun
  // used by the scene's BRDF. Preserve warm color under the SDR shoulder.
  vec3 lightThrough=vec3(1.,.745,.50)*(.103*glow+.271*wide+.281*peak);
  backdrop+=lightThrough*(.12+.88*stratum.y);
  backdrop+=vec3(1.45,1.295,1.018)*aperture*stratum.y;

  // Parallel layers in solar coordinates: walking parallax changes the
  // view ray, never the interception of the sun at the surface below.
  vec3 scatter=vec3(0.);
  float remaining=1.;
  // The forward lobe is integrated inside the optical field, so it
  // lights the edge of a transmitting cloud but vanishes in its shadow.
  vec3 key=vec3(.137,.109,.097)*(.95+.47*glow)
          +vec3(1.,.735,.485)*(.528*wide+.927*peak);
  vec2 highCoord=(deckOrigin+245.*sunPlane+velocity*.34-s09CloudShift*.19)/2530.+vec2(.21,.63);
  float highA=textureLod(s09Clouds,highCoord-4.*(slope-sunPlane)/2530.,lod).a;
  float highB=textureLod(s09Clouds,highCoord+${LOWER_BANK_SPAN-4}.*(slope-sunPlane)/2530.,lod).a;
  // 14 layers plus two guard slices either side. The optional desktop
  // pass samples both half-slabs instead of changing the weather field.
  // A bounded roll (<=1.68) keeps the guards valid in either mode.
  #ifdef S09_SKY_FINE
    const int cloudSteps=36;
    const float slab=.5;
  #else
    const int cloudSteps=18;
    const float slab=1.;
  #endif
  for(int i=0;i<cloudSteps;i++){
    float cell=(float(i)+.5)*slab;
    float unit=(cell-2.)/14.;
    float altitude=190.+unit*${LOWER_BANK_SPAN}.;
    vec2 at=deckOrigin+(altitude-194.)*(slope-sunPlane);
    // Wind shear slowly deforms the upper curl. It translates an entire
    // solar column, so on-axis extinction still sums telescopically.
    vec2 ripple=textureLod(s09Clouds,mat2(3.,-4.,4.,3.)*(at+velocity*.115)/840.,curlLod).rb;
    float roll=dot(ripple-vec2(.444,.463),vec2(4.389,3.135));
    float shift=1.68*roll*inversesqrt(1.+roll*roll);
    vec4 field=textureLod(s09Cumulus,vec3(at/1440.,(cell+shift)/18.),0.);
    float t=exp(-5.20*slab*(field.r-field.g)*s09SunDir.y/up);
    float sunT=exp(-1.30*(field.r+field.g));
    float highSun=mix(highA,highB,clamp(unit,0.,1.));
    float incidence=sunT*sunT*highSun;
    // Open edges see more of the winter sky. A second scatter carries
    // muted warmth into the lee even where the solar core is hidden.
    vec3 ambient=mix(vec3(.117,.152,.198),vec3(.421,.459,.491),field.b);
    vec3 indirect=vec3(.178,.151,.117)*field.a*mix(.43,1.,highSun);
    // First-bounce sunlight from the snowy district illuminating the underside
    // of the cloud deck. Broadband downscatter persists as the view turns;
    // the existing extinction and transmission still decide where it is visible.
    // E_ground/pi = I_sun * cos(zenith) / pi; snowy district is 0.60 diffuse,
    // a typical opening is ~0.52. Include modest late-sky contribution as well.
    vec3 snowGlow=(vec3(1.,.841,.680)*.083+vec3(.029,.034,.041))*
                  mix(.48,1.0,field.b)*mix(.63,1.,highSun);
    vec3 source=snowGlow+ambient+key*incidence+indirect+vec3(.047,.046,.042)*sunT*mix(.58,1.,highSun);
    #ifdef S09_INDIRECT
      s09Flux.x+=incidence*remaining*(1.-t);
    #endif
    scatter+=source*remaining*(1.-t);
    remaining*=t;
  }
  #ifdef S09_INDIRECT
    s09Flux.y=remaining*(.12+.88*stratum.y);
    s09Flux.xy*=smoothstep(.112,.295,ray.y);
  #endif
  vec3 sky=backdrop*remaining+scatter;
  return mix(horizon,sky,smoothstep(.112,.295,ray.y));
}
`;

const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const sm=(a,b,z)=>{const t=clamp((z-a)/(b-a));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const N=256;
function noiseField() {
  const A=[new Float32Array(N*N),new Float32Array(N*N),new Float32Array(N*N),new Float32Array(N*N)];
  let seed = 37984641;
  const rnd = ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let f=0;f<4;f++){
    let amp=f%2===0?.63:.50;
    for(let z=2;z<=128;z*=2,amp*=.64){
      const s=Float32Array.from({length:z*z},rnd), mask=z-1;
      for(let j=0,i=0;j<N;j++){
        const y=j*z/N, iy=y|0, dy=sm(0,1,y-iy), r=(iy&mask)*z, t=((iy+1)&mask)*z;
        for(let k=0;k<N;k++,i++){
          const x=k*z/N, ix=x|0, plus=(ix+1)&mask, dx=sm(0,1,x-ix);
          const f0=lerp(s[r+ix],s[r+plus],dx),f1=lerp(s[t+ix],s[t+plus],dx);
          A[f][i]+=amp*(lerp(f0,f1,dy)-.5);
        }
      }
    }
  }
  const data=new Uint8Array(N*N*4);
  for(let j=0;j<N*N;j++)for(let n=0;n<4;n++)data[j*4+n]=Math.round(255*clamp(.51+A[n][j]*1.74));
  return data;
}
// Collapse the two optical densities and project the sun's 0.53° disc into
// their planes, around the median 16 m receiving height. The along-ray and
// cross-ray radii differ by 1/sin(elevation). This is a once-only prefilter;
// all pixels, suspended steam, snow and the CPU room sampler share its values.
// Shape one advected roll in the lower stratum. Condensate moves from
// its thin lip to the dense bank behind it, in proportion to remaining
// capacity. This is a weather-space initial condition, not a receiver mask:
// the optical field, sun-disc filter, sky volume, room and steam share it.
function rollLowerBank(columns,lo,hi,span){
  const donors=[],receivers=[];
  let debit=0.,capacity=0.;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=(i+.5)*span/N-337.;
    const z=(j+.5)*span/N-1197.;
    if(Math.abs(x)>84.||Math.abs(z)>99.)continue;
    const sec=z+.125*x+2.4*Math.sin(x*.099)+1.8*Math.sin(x*.184+.62);
    const index=(j*N+i)*4,tau=sm(lo,hi,columns[index]/255);
    if(sec<0.){
      const axial=(sec+17.)/52.;
      const weight=(1.-sm(.33,1.,(x/71.)**2+axial*axial))*sm(0.,8.,-sec);
      if(weight>0.){donors.push([index,tau,weight]);debit+=tau*weight;}
    }else{
      const axial=(sec-19.)/36.;
      const weight=(1.-sm(.25,1.,(x/38.)**2+axial*axial))*sm(0.,8.,sec);
      if(weight>0.){receivers.push([index,tau,weight]);capacity+=(1.-tau)*weight;}
    }
  }
  const exchange=.92*Math.min(debit,capacity);
  if(exchange<=0.)return;
  for(const [list,inflow] of [[donors,false],[receivers,true]])for(const [k,tau,w] of list){
    const f=w*exchange/(inflow?capacity:debit);
    const shifted=lerp(tau,inflow?1.:0.,f);
    // Inverse of the formation curve; never inflate a zero-sum transfer.
    if(Math.abs(shifted-tau)<.0001)continue;
    const q=.5-Math.sin(Math.asin(1.-2.*shifted)/3.);
    columns[k]=Math.round(255*lerp(lo,hi,q));
  }
}
function opticalDisc(data,dir){
  const len=Math.hypot(dir.x,dir.z),sx=dir.x/len,sz=dir.z/len;
  const result=new Uint8Array(data.length);
  const extinction=.76+.294/(.37+dir.y);
  for(const [channel,weight,lo,hi,amount,height,width] of [
      [0,.82,.371,.670,4.13,194,1440],[2,.73,.496,.746,1.34,439,2530]]){
    const radius=(height-16)*.00465*N/(width*dir.y);
    const dots=[];
    for(let i=0;i<16;i++){
      const t=i*2.39996323,r=radius*Math.sqrt((i+.5)/16);
      const u=Math.cos(t)*r/dir.y,v=Math.sin(t)*r;
      const x=u*sx-v*sz,z=u*sz+v*sx;
      const a=Math.floor(x),b=Math.floor(z);
      dots.push([a,b,x-a,z-b]);
    }
    const field=new Float32Array(N*N);
    for(let k=0;k<N*N;k++){
      const i=4*k+channel;
      const density=Math.round(weight*data[i]+(1.-weight)*data[i+1]);
      result[i]=density;
    }
    if(channel===0)rollLowerBank(result,lo,hi,width);
    for(let k=0;k<N*N;k++){
      field[k]=Math.exp(-amount*extinction*sm(lo,hi,result[4*k+channel]/255));
    }
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      let irradiance=0;
      for(let n=0;n<dots.length;n++){
        const d=dots[n],x=i+d[0],z=j+d[1],a=x&255,b=(x+1)&255,m=(z&255)*N,l=((z+1)&255)*N;
        irradiance+=lerp(lerp(field[m+a],field[m+b],d[2]),lerp(field[l+a],field[l+b],d[2]),d[3]);
      }
      result[4*(j*N+i)+channel+1]=Math.round(255*irradiance/dots.length);
    }
  }
  return result;
}
function fetch(data,x,y,c){
  const u=x*N-.5,v=y*N-.5,j=Math.floor(u),k=Math.floor(v),dx=u-j,dy=v-k;
  const a=((k&255)*N+(j&255))*4+c,b=((k&255)*N+((j+1)&255))*4+c;
  const d=(((k+1)&255)*N+(j&255))*4+c,e=(((k+1)&255)*N+((j+1)&255))*4+c;
  return lerp(lerp(data[a],data[b],dx),lerp(data[d],data[e],dx),dy)/255;
}

// One-time diffuse transport through the actual tilted solar columns. Each
// sweep carries sky visibility and once-scattered sunlight down a different
// oblique world direction. Each ring is azimuthally balanced.
// The first two channels are the unmodified cumulative-extinction boundaries.
function cloudLateral(texels,dir,layers){
  const area=N*N,n=area*(layers+4),out=new Uint8Array(n*4);
  for(let i=0;i<n;i++){out[i*4]=texels[i*2];out[i*4+1]=texels[i*2+1];}
  let sky=new Float32Array(area),oldSky=new Float32Array(area);
  let diffuse=new Float32Array(area),oldDiffuse=new Float32Array(area);
  const key=Float32Array.from({length:511},(_,i)=>Math.exp(-.5*5.20*i/255));
  // Cosine-weighted hemisphere: two Gauss nodes for 2 mu d(mu).
  // Three equally spaced azimuths per ring, offset by 60 degrees.
  // Quantize the weights once: three times (31 + 54) is exactly 255.
  for(let a=0;a<6;a++){
    oldSky.fill(1);oldDiffuse.fill(0);
    const mu=(a&1) ? .844949 : .355051, weight=(a&1) ? 54 : 31;
    const phi=a*Math.PI/3,s=Math.sqrt(1-mu*mu)/mu;
    const cell=LOWER_BANK_SPAN*N/(layers*1440);
    const u=cell*(s*Math.cos(phi)-dir.x/dir.y),v=cell*(s*Math.sin(phi)-dir.z/dir.y);
    const dx=Math.floor(u),dz=Math.floor(v),lx=u-dx,lz=v-dz;
    const p=(1-lx)*(1-lz),q=lx*(1-lz),r=(1-lx)*lz,t=lx*lz;
    const half=Float32Array.from({length:256},(_,i)=>Math.exp(-.5*5.20*dir.y*i/(255*mu)));
    for(let layer=layers+1;layer>=2;layer--){
      for(let j=0,o=0;j<N;j++){
        const row=((j+dz)&255)*N,next=((j+dz+1)&255)*N;
        for(let i=0;i<N;i++,o++){
          const at=4*(layer*area+o);
          const h=(i+dx)&255,g=(h+1)&255;
          const sa=oldSky[row+h]*p+oldSky[row+g]*q+oldSky[next+h]*r+oldSky[next+g]*t;
          const da=oldDiffuse[row+h]*p+oldDiffuse[row+g]*q+oldDiffuse[next+h]*r+oldDiffuse[next+g]*t;
          const e=half[out[at]-out[at+1]], single=key[out[at]+out[at+1]]*(1-e);
          const smid=sa*e,dmid=da*e+single;
          sky[o]=smid*e;diffuse[o]=dmid*e+single;
          out[at+2]+=((weight*smid+.5)|0);
          out[at+3]+=((weight*dmid+.5)|0);
        }
      }
      const ss=sky,ds=diffuse;sky=oldSky;diffuse=oldDiffuse;oldSky=ss;oldDiffuse=ds;
    }
  }
  for(let i=0;i<2*area;i++){
    const a=4*i,b=4*(2*area+(i%area));
    out[a+2]=out[b+2];out[a+3]=out[b+3];
    out[a+4*area*(layers+2)+2]=255;
  }
  return out;
}

// The projected irradiance and visible lower cumulus use a common column.
// Density is redistributed up the slanted sun ray; a normalized integral
// explicitly retains the calibrated optical depth through that column.
function cloudVolume(T,data,dir){
  const area=N*N, layers=14, field=new Float32Array(area*layers);
  const sum=new Float32Array(area), texels=new Uint8Array(2*area*(layers+4));
  const sx=dir.x/dir.y*N/1440, sz=dir.z/dir.y*N/1440;
  const coarse=new Float32Array(area), fine=new Float32Array(area);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const k=j*N+i;
    coarse[k]=data[k*4]/255;
    const p0=fetch(data,(i*4+j*3)/N,(j*4-i*3)/N,2);
    const p1=fetch(data,(i*11+j*6)/N,(j*11-i*6)/N,0);
    const p2=fetch(data,(i*13-j*11)/N,(j*13+i*11)/N,2);
    fine[k]=p0*.58+p1*.27+p2*.15;
  }
  const look=(src,x,z,lx,ly)=>{
    const a=x&255,b=(x+1)&255,r=N*(z&255),t=N*((z+1)&255);
    return lerp(lerp(src[r+a],src[r+b],lx),lerp(src[t+a],src[t+b],lx),ly);
  };
  // Linked, broad condensate cells carry the relief: dark connected banks
  // have greater physical depth and can sag below the rising inversion.
  // The start height stays 190m. The existing column integrated opacity,
  // sun position, horizontal field and wind keep their exact behavior.
  const front=new Float32Array(N);
  for(let i=0;i<N;i++)front[i]=3.2*Math.sin((i+.5)*Math.PI*2/N);
  for(let layer=0;layer<layers;layer++){
    const h=(layer+.5)/layers, alt=LOWER_BANK_SPAN*h-4;
    const u=alt*sx,v=alt*sz,dx=Math.floor(u),dz=Math.floor(v);
    const lx=u-dx,lz=v-dz;
    const edge=Math.sin(h*Math.PI);
    for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){
      const a=look(coarse,i+dx,j+dz,lx,lz);
      const b=look(fine,i+dx,j+dz,lx,lz);
      const c=look(fine,i-dz+141,j+dx+83,lz,lx);
      const opacity=sm(.371,.670,coarse[k]);
      const bank=.67*a+.22*b+.11*c;
      const center=23.7+front[i]+13.8*(bank-.48)-5.35*opacity;
      const radius=7.36+5.59*opacity+3.49*b;
      const offset=(LOWER_BANK_SPAN*h-center)/radius;
      const fullness=Math.max(0.,1.-offset*offset);
      const w=.0005*edge+fullness*fullness*(.61+.46*sm(.28,.73,bank));
      sum[k]+=w;field[k+layer*area]=w;
    }
  }
  const extinction=4.13*(.76+.294/(.37+dir.y));
  // RG stores optical depth above BOTH boundaries of each layer. Adjacent
  // channels are intentionally the same byte so trilinear interpolation
  // preserves the total along a solar column, including on a wrapping seam.
  const atten=new Float32Array(area);
  for(let k=0;k<area;k++)
    sum[k]=extinction*sm(.371,.670,coarse[k])/sum[k];
  for(let layer=layers-1;layer>=0;layer--){
    for(let k=0;k<area;k++){
      const n=k+layer*area,tau=field[n]*sum[k];
      const idx=(n+area*2)*2;
      texels[idx+1]=Math.round(255*atten[k]/5.20);
      atten[k]+=tau;
      texels[idx]=Math.round(255*atten[k]/5.20);
    }
  }
  for(let k=0;k<area;k++){
    const bottom=Math.round(255*atten[k]/5.20);
    texels[2*k]=texels[2*k+1]=texels[2*(k+area)]=texels[2*(k+area)+1]=bottom;
  }
  const tex=new T.Data3DTexture(cloudLateral(texels,dir,layers),N,N,layers+4);
  tex.name='Weather · optical depth and lateral sky';
  tex.format=T.RGBAFormat;tex.type=T.UnsignedByteType;tex.unpackAlignment=1;
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.needsUpdate=true;
  return tex;
}

export function createSunsetWeather(T) {
  const direction=new T.Vector3(...SUNSET_DIRECTION).normalize();
  const uniforms={s09Cumulus:{value:null},s09Clouds:{value:null},s09CloudShift:{value:new T.Vector2()},
    s09SunDir:{value:direction},s09SunMode:{value:0},s09CloudClock:{value:0},s09CloudEnabled:{value:1}};
  const state={uniforms,wind:SUNSET_WIND,direction,elapsed:0,time:null,active:false,shadows:true};
  let data;
  function sample(x,y,z,time=uniforms.s09CloudClock.value,ox=uniforms.s09CloudShift.value.x,oz=uniforms.s09CloudShift.value.y){
    if(!data)return 1;
    const a=Math.max(.019,direction.y), p=Math.max(0,(194-y)/a), q=Math.max(0,(439-y)/a);
    const dx=SUNSET_WIND[0]*time,dz=SUNSET_WIND[1]*time;
    const s0=(x+direction.x*p-dx+ox)/1440, t0=(z+direction.z*p-dz+oz)/1440;
    const s1=(x+direction.x*q-dx*.66+ox*.81)/2530+.21, t1=(z+direction.z*q-dz*.66+oz*.81)/2530+.63;
    return .012+.988*fetch(data,s0,t0,1)*fetch(data,s1,t1,3);
  }
  function init() {
    if(data)return;
    data=opticalDisc(noiseField(),direction);
    const tex=new T.DataTexture(data,N,N,T.RGBAFormat,T.UnsignedByteType);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    tex.name='Weather · two optical-depth strata';tex.needsUpdate=true;
    uniforms.s09Clouds.value=tex;
    uniforms.s09Cumulus.value=cloudVolume(T,data,direction);
    // One pre-staged world offset, chosen offline against real lit faces and
    // real paving before moving. Camera position never changes the phase.
    uniforms.s09CloudShift.value.set(25.75,465.25);
  }
  state.sample=sample;
  state.update=(elapsed)=>{
    state.elapsed=Number.isFinite(elapsed)?elapsed:0;
    uniforms.s09CloudClock.value=state.time??state.elapsed;
  };
  state.set=(active,options={})=>{
    if(active)init();
    state.active=!!active;
    state.time=Number.isFinite(options.time)?options.time:null;
    state.shadows=options.shadows!==false;
    uniforms.s09SunMode.value=state.active?1:0;
    uniforms.s09CloudEnabled.value=state.shadows?1:0;
    state.update(state.elapsed);
  };
  return state;
}
