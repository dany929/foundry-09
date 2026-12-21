import {yardField} from './yard-field.js';

// Raw linear texture. R is exactly the original macro-grain atlas;
// G = height relief, B = aggregate/paste pigment, A = capillary openness.
// Replacement uses the EXISTING winterSilt binding only on the inspection apron.
const byBase=new WeakMap();
let source;
function loadField(){
 return source??=(async()=>{
  const b=Uint8Array.from(atob(yardField),c=>c.charCodeAt(0));
  const d=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(d.length!==512*512*4)throw Error('Invalid metric paving tile');
  const rgba=new Uint8Array(d.length),N=512,N2=N*N;
  for(let c=0;c<4;c++){
   const off=c*N2;
   let seed=0;
   for(let j=0;j<N;j++){
    const row=off+j*N;seed=(seed+d[row])&255;let aa=seed;
    rgba[4*(j*N)+c]=aa;
    for(let i=1;i<N;i++){aa=(aa+d[row+i])&255;rgba[4*(i+j*N)+c]=aa;}
   }
  }
  return rgba;
 })();
}
export function patchYardSurface(T,shader){
 if(!shader.uniforms.winterSilt||!shader.fragmentShader.includes('#include <lights_physical_fragment>')||typeof DecompressionStream!=='function')return;
 const param=new URLSearchParams(globalThis.location?.search||'');
 if(param.get('yarddetail')==='0')return;
 const a=shader.uniforms.winterSilt,base=a.value;
 let state=byBase.get(base);
 if(!state){
  state={loaded:{value:0},texture:base,use:new Set()};
  byBase.set(base,state);
  const tag='foundry09://apron-metric-pbr';
  T.DefaultLoadingManager.itemStart(tag);
  loadField().then(bytes=>{
   const packed=new T.DataTexture(bytes,512,512,T.RGBAFormat,T.UnsignedByteType);
   packed.name='SW apron / R2 grain + independent metric material';
   packed.colorSpace=T.NoColorSpace;packed.flipY=true;
   packed.wrapS=packed.wrapT=T.RepeatWrapping;
   packed.minFilter=T.LinearMipmapLinearFilter;packed.magFilter=T.LinearFilter;
   packed.generateMipmaps=true;packed.anisotropy=base.anisotropy||4;packed.needsUpdate=true;
   state.texture=packed;state.loaded.value=1;
   for(const u of state.use)u.value=packed;
   state.use.clear();
  }).catch(e=>console.warn('SW apron detail fallback',e?.message)).finally(()=>T.DefaultLoadingManager.itemEnd(tag));
 }
 if(!state.loaded.value)state.use.add(a);
 a.value=state.texture;
 shader.uniforms.yardReady=state.loaded;
 shader.uniforms.yardAlbedo={value:param.get('yardalbedo')==='0'?0:1};
 shader.uniforms.yardSurface={value:param.get('yardsurface')==='0'?0:1};
 shader.fragmentShader=yardFunctions+shader.fragmentShader.replace('#include <lights_physical_fragment>',yardTreatment+'\n#include <lights_physical_fragment>');
}
const yardFunctions=`
uniform float yardReady,yardAlbedo,yardSurface;
float f09YardHash(vec2 ij){
 vec3 p=fract(ij.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float f09YardVariation(vec2 p){
 vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
 return mix(mix(f09YardHash(i),f09YardHash(i+vec2(1.,0.)),u.x),
            mix(f09YardHash(i+vec2(0.,1.)),f09YardHash(i+vec2(1.)),u.x),u.y);
}
vec3 f09YardBump(vec3 p, float h, vec3 n, float maxSlope){
 vec3 X=dFdx(p),Y=dFdy(p);
 vec3 R=cross(Y,n), Q=cross(n,X);
 float det=dot(X,R);
 vec3 grad=sign(det)*(dFdx(h)*R+dFdy(h)*Q)/max(1.e-7,abs(det));
 return normalize(n-grad*min(1.,maxSlope/max(.0001,length(grad))));
}
`;
const yardTreatment=`
 // All coordinates are world metres. Fence, stem, steel shoe, snow heights
 // and the R2 field light are not modified. No camera-look thresholds.
 vec3 apronFace=normalize(nonPerturbedNormal*mat3(viewMatrix));
 vec2 yardXZ=ps.xz;
 vec2 ff=max(abs(dFdx(yardXZ)),abs(dFdy(yardXZ)));
 float pxM=max(ff.x,ff.y);
 float roi=smoothstep(-63.,-60.5,ps.x)*(1.-smoothstep(-46.,-42.4,ps.x))
    *smoothstep(17.,20.15,ps.z)*(1.-smoothstep(36.2,39.3,ps.z))
    *smoothstep(.68,.92,apronFace.y)*smoothstep(2.27,2.30,ps.y)
    *(1.-smoothstep(2.51,2.60,ps.y))*yardReady;
 if(roi>.00001){
   vec2 A=mat2(.83867,-.54464,.54464,.83867)*yardXZ/1.38;
   vec2 B=mat2(.45399,.89101,-.89101,.45399)*yardXZ/1.71+vec2(.331,.773);
   vec3 a=textureGrad(winterSilt,A,dFdx(A),dFdy(A)).gba;
   vec3 b=textureGrad(winterSilt,B,dFdx(B),dFdy(B)).gba;
   // Footprint fade keeps the fine band stable on grazing surfaces and
   // prevents coloured grit pulsing between 30 m and the plan camera.
   float fine=1.-smoothstep(.027,.115,pxM);
   float medium=1.-smoothstep(.12,.64,pxM);
   float block=f09YardVariation(yardXZ*.74+vec2(21.6,9.7));
   float paste=f09YardVariation(yardXZ*2.22+vec2(gravel,.63));
   float coarse=f09YardVariation(yardXZ*.335-vec2(4.7,28.));
   vec3 local=mix(a,b,smoothstep(.26,.70,.65*paste+.35*coarse));
   float pigment=(local.y-.5)*2.57;
   float openCap=clamp(.50+(.55*local.z+.45*b.z-.44)*2.05,.17,.92);
   float snowEdge=smoothstep(.023,.164,residue.r)*(1.-smoothstep(.31,.71,residue.r));
   float snowFree=1.-smoothstep(.17,.75,frostCover);
   float moistSource=clamp(.82*residue.g+.51*snowEdge+.11*slabWear*max(.0,coarse-.40),0.,1.);
   // A narrower closed film shares the stamped real wheelbed/melt source.
   // Its contour is perturbed by centimetre-scale mineral highs and
   // shallow depressions instead of following the 33 cm atlas pixels.
   float relief=(local.x-.5)*.0051;
   float low=.55*block+.45*paste;
   float poreWater=smoothstep(.047,.47,moistSource*(.67+.61*openCap)+.10*(low-.55));
   float saturation=clamp(.79*poreWater,0.,.88)*snowFree;
   float film0=moistSource*(.62+.65*low)-.14*(local.x-.50);
   float filmAA=.078+min(.096,fwidth(film0));
   float film=smoothstep(.51-filmAA,.70+filmAA,film0)*snowFree;
   float drySalt=snowEdge*(1.-saturation)*(1.-frostCover)*smoothstep(.63,.78,.63*paste+.37*block);
   float mortar=.55+.45*(.58*block+.42*paste);
   vec3 dry=vec3(.938,.939,.951)+(block-.50)*vec3(.193,.181,.153)
           +(coarse-.5)*vec3(.224,.207,.178)+(paste-.5)*vec3(.21,.189,.166)*medium
           +pigment*fine*mix(vec3(.36,.40,.47),vec3(.50,.46,.40),mortar);
   // Water enters pores first (darker paste with original grain still
   // visible) and only body water smooths the normal/roughness.
   vec3 soak=vec3(1.)-vec3(.32,.266,.212)*saturation-vec3(.115,.101,.08)*film;
   vec3 meltSnow=vec3(.952,.965,.981)+(.12*(local.x-.5)+.05*(paste-.5))*fine;
   vec3 response=mix(dry*soak,meltSnow,frostCover);
   vec3 dust=vec3(.16,.14,.101)*drySalt*(.28+.72*smoothstep(.37,.72,local.z));
   diffuseColor.rgb=diffuseColor.rgb*mix(vec3(1.),response,roi*yardAlbedo)+dust*roi*yardAlbedo;
   float dryR=clamp(.72+.17*(openCap-.50)+.13*(block-.50)+.101*(1.-mortar),.55,.91);
   float dampR=mix(dryR,max(.35,dryR-.22),saturation*.93);
   float baseWet=min(dampR,roughnessFactor+.073*(1.-saturation));
   float wetR=mix(mix(dampR,baseWet,smoothstep(.15,.51,moistSource)),clamp(.19+.13*openCap+.072*paste,.23,.38),film*.94);
   float R=mix(wetR,clamp(.84+.10*local.z-.09*saturation,.81,.97),frostCover);
   roughnessFactor=mix(roughnessFactor,R,roi*yardSurface);
   metalnessFactor=mix(metalnessFactor,0.,roi*yardSurface);
   // The surface gradient is from the actual packed height in metres.
   // Re-using a luma map as two arbitrary signed slopes was the R2 look.
   float hp=relief*fine*(1.-.81*film)*(1.-.53*frostCover);
   float micro=.002*(paste-.5)*medium*(1.-.87*film);
   vec3 unblur=mix(normal,nonPerturbedNormal,clamp(.41+.37*film,0.,1.));
   vec3 finished=f09YardBump(-vViewPosition,hp+micro,normalize(unblur),mix(.222,.071,film));
   normal=normalize(mix(normal,finished,roi*yardSurface));
 }
`;
