import {edgeFieldMeta,edgeSegments,edgeIDs,edgeRuns} from './corner-field.js';
// F09: projected two-face PBR edge decals, not an extra skin or screen-space outline.
// Each folded patch is welded to a verified convex arris. Distances in metres.
// A physical mask drives loss of cement paste, recessed fracture and sparse rubbed shoulders.
import {cornerCount,cornerFingerprint,cornerRows,cornerTable,cornerTags} from './corner-data.js';
const head=`
uniform highp sampler2D f09NormalTrace;
flat varying highp vec2 vF09Trace;
vec4 traceFetch19(int i){return texelFetch(f09NormalTrace,ivec2(i&511,i>>9),0);}
varying vec4 vF09Corner;
flat varying vec4 vF09CornerTag;
float cornerHash19(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1077,.0973));
  a+=dot(a,a.yzx+21.26);return fract((a.x+a.y)*a.z);
}
float cornerField19(vec2 p){
 vec2 b=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(cornerHash19(b),cornerHash19(b+vec2(1,0)),f.x),
    mix(cornerHash19(b+vec2(0,1)),cornerHash19(b+vec2(1)),f.x),f.y);
}
`;
const body=`
 vec3 edgeP=vec3(vMasonry.z,vMasonry.x,vMasonry.w);
 vec2 edgeQ=edgeP.xz+edgeP.y*vec2(.506,-.819);
 vec2 edgeS=vec2(dot(edgeP,vec3(.217,.675,.815)),dot(edgeP,vec3(-.873,.459,-.168)));
 float dArris=min(min(vF09Corner.x,vF09Corner.y),min(vF09Corner.z,vF09Corner.w));
 float edgePx=max(.00021,max(length(dFdx(edgeP)),length(dFdy(edgeP))));
 float arrisAA=min(.025,.60*max(.0006,fwidth(dArris)));
 float cutH=0.;
 if(dArris<.134&&edgePx<.17){
   float local=cornerField19(edgeQ*.982+vec2(7.83,13.72));
   float hammer=cornerField19(edgeQ*4.76+vec2(10.78,2.93));
   float fracture=cornerField19(edgeS*13.65+vec2(.35,17.9));
   float mixG=cornerField19(edgeQ*42.28+edgeS*11.46);
   float smallScale=1.-smoothstep(.004,.032,edgePx);
   float coarse= .35*local+.65*hammer+.166*(fracture-.5)+.049*(mixG-.5)*smallScale;
   // Some exposed segments simply have no damage. Raised recesses and high
   // edges see less impact; stair traffic favours the centre and hand side.
   float tread=smoothstep(8.3,9.5,abs(edgeP.x))*(1.-smoothstep(12.8,14.2,abs(edgeP.x)))*
               smoothstep(35.9,36.7,edgeP.z)*(1.-smoothstep(48.6,49.5,edgeP.z));
   float reach=1.-smoothstep(3.8,14.,edgeP.y);
   float pressure=clamp(.47+.21*reach+.32*tread,0.,1.);
   int slot19=dArris==vF09Corner.x?0:dArris==vF09Corner.y?1:dArris==vF09Corner.z?2:3;
   int tag19=int(vF09CornerTag[slot19]+.5);
   int ax=tag19>>13;
   float scale19=1.+float((tag19>>10)&7)/9.;
   float salt19=float(tag19 & 1023);
   vec2 seed19=vec2(mod(salt19,43.),floor(salt19/43.));
   float run=edgeP[ax]*scale19/.61+cornerHash19(seed19+13.78);
   float c19=floor(run),phase19=fract(run);vec2 cell19=seed19+vec2(c19,3.76);
   float choose=cornerHash19(cell19),size19=cornerHash19(cell19+vec2(3.19,1.03));
   float age=cornerHash19(cell19+vec2(17.85,6.91));
   float center19=.31+.39*cornerHash19(cell19-vec2(5.25,2.83));
   float x19=(phase19-center19)*.61; float glen=.043+.135*size19;
   float hlen=glen*(x19<0.?1.18:.49+.52*age);
   float span=abs(x19)/(hlen+.0001);
   // The rough fracture narrows to a skewed wedge. Distinct edge lengths and
   // point depths produce an occasional long flake; not a train of scallops.
   float ridge=max(0.,1.-span+.185*(fracture-.5));
   float splinter=pow(ridge,.78)*(.89+.11*ridge);
   float exposedEnd=smoothstep(.24+.22*(1.-pressure),.44+.22*(1.-pressure),choose);
   float radius=(.011+.044*size19+.032*max(0.,age-.53))*splinter*
      clamp(.83+.38*fracture+.11*(mixG-.5)*smallScale,.65,1.20);
   float aa=clamp(arrisAA,.00055,.021);
   float inBand=1.-smoothstep(max(.0,radius-aa-.0017),radius+aa+.0015,dArris);
   float open=splinter*exposedEnd;
   float mask=inBand*exposedEnd*smoothstep(.0008,.0062,radius)*(.66+.34*ridge);
   float fade=1.-smoothstep(.022,.119,edgePx); mask*=fade;
   // Horizontal powder/packed snow is opaque to the decal underneath.
   float exposed=1.-clamp(max(estSnow,.72*powder)*smoothstep(.42,.91,vMasonry.y),0.,1.);
   mask*=exposed;
   float agg=smoothstep(.47,.77,mixG)*smallScale;
   vec3 aggregate=vec3(.146,.137,.121)*(.59+.49*fracture+.98*agg);
   vec3 broken=diffuseColor.rgb*.42+aggregate*.58;
   // Local abrasion on surviving shoulder, not a bright line on every arris.
   float bruise=max(0.,1.-smoothstep(.004+radius,.019+radius,dArris))*
               smoothstep(.52,.78,local)*fade*exposed*(1.-mask)*smoothstep(.18,.67,hammer);
   diffuseColor.rgb=mix(diffuseColor.rgb,broken,mask*.28);
   diffuseColor.rgb*=1.+bruise*.018;
   roughnessFactor=mix(roughnessFactor,.925-.09*agg,mask*.83);
   roughnessFactor=mix(roughnessFactor,.636+.096*hammer,bruise*.47);
   // Recede toward both planes' common edge. The irregular break perturbs
   // the normal, not the silhouette or contact planes; no fixed shadow.
   cutH=-mask*(.0005+.0030*open)*(.67+.59*fracture)*(1.-.45*agg);
 }
 vec3 edgeDX=dFdx(-vViewPosition),edgeDY=dFdy(-vViewPosition);
 vec3 edgeU=cross(edgeDY,normal),edgeV=cross(normal,edgeDX);
 float edgeDet=dot(edgeDX,edgeU);
 vec3 edgeGrad=sign(edgeDet)*(dFdx(cutH)*edgeU+dFdy(cutH)*edgeV)/max(abs(edgeDet),1e-8);
 normal=normalize(normal-edgeGrad*min(1.,.30/max(.001,length(edgeGrad))));
 // Narrow-band world field: all incident planes read the identical bounded
 // 3D segment and endpoint cone. Never infer the miter from triangle planes.
 float width19=.038+.016*cornerField19(edgeP.xz*.76+edgeP.y*vec2(.741,-.572));
 float max19=0.;vec3 normalSum19=vec3(0.);
 int traceStart19=int(vF09Trace.x+.5),traceCount19=int(vF09Trace.y+.5);
 if(F09_BEVEL_ON&&traceCount19>0){
  for(int j19=0;j19<traceCount19;j19++){
   int ci19=traceStart19+j19;
   int packedID19=int(traceFetch19(F09_IDS_START+(ci19>>2))[ci19&3]+.5);
   // Only the adjacent receiving triangle at each physical gate foot reads
   // this existing trace as a conditional companion of the new pocket.
   if((packedID19&32768)!=0&&GATE_CAVITY_FOOT_OFF)continue;
   int base19=(packedID19&32767)<<2;
   vec4 qa19=traceFetch19(base19),qb19=traceFetch19(base19+1);
   // QA-only A/B. No deployed control and no eligibility expansion.
   if(GATE_CRADLE_OFF&&abs(abs(qa19.x)-15.658888)<.002&&abs(qa19.z-22.364107)<.002&&abs(qb19.y-qa19.y)>7.9)continue;
   if(GATE_CAVITY_OFF&&abs(abs(qa19.x)-4.045)<.002&&abs(qa19.z-14.)<.002&&abs(abs(qb19.y-qa19.y)-4.7)<.002)continue;
   vec3 seg19=qb19.xyz-qa19.xyz,ap19=edgeP-qa19.xyz;
   float ll19=max(dot(seg19,seg19),1e-7),t19=clamp(dot(ap19,seg19)/ll19,0.,1.);
   vec3 radial19=ap19-t19*seg19;float dd19=dot(radial19,radial19);
   if(dd19>=width19*width19)continue;
   float u19=1.-smoothstep(0.,width19,sqrt(dd19)),len19=sqrt(ll19);
   vec4 qc19=traceFetch19(base19+2);
   vec3 target19=qc19.xyz;
   // One shared fan normal at each vertex, over a physical-width cap; smooth
   // angle to the fold bisector over both faces and every receiver triangle.
   float m19=(min(t19,1.-t19)*len19)/(1.35*width19);
   if(m19<1.){
    vec3 vertex19=t19<=.5?vec3(qa19.a,qb19.a,qc19.a):traceFetch19(base19+3).xyz;
    target19=normalize(mix(vertex19,target19,smoothstep(0.,1.,m19)));
   }
   float w19=(u19*u19)/(dd19+0.002*0.002);
   normalSum19+=target19*w19;max19=max(max19,u19);
  }
  if(max19>0.00001&&dot(normalSum19,normalSum19)>1e-16){
    vec3 targetView19=normalize(mat3(viewMatrix)*normalSum19);
    normal=normalize(mix(normal,targetView19,max19));
  }
 }

`;
export function installCornerDecals(ctx){
 const {THREE:T,renderer,scene}=ctx;
 if(!renderer?.isWebGLRenderer||renderer?.isSoftwareRenderer||ctx.referenceAudit)return false;
 if(typeof location!=='undefined'){let p=new URLSearchParams(location.search);if(p.get('qa')==='1'&&p.get('edgedecals')==='0')return false;}
 const mesh=scene.getObjectByName('Citadel / concrete');if(!mesh||mesh.userData.cornerDecals19)return false;
 const g=mesh.geometry,pos=g.attributes.position,mat=mesh.material;
 if(pos.count!==cornerCount)return false;
 let crc=2166136261;for(const b of new Uint8Array(pos.array.buffer,pos.array.byteOffset,pos.array.byteLength))crc=Math.imul(crc^b,16777619)>>>0;
 if(crc!==cornerFingerprint)return false;
 const read19=(data,C)=>{const raw=atob(data),b=new Uint8Array(raw.length);for(let i=0;i<b.length;i++)b[i]=raw.charCodeAt(i);return new C(b.buffer)};
 const segments19=read19(edgeSegments,Float32Array),ids19=read19(edgeIDs,Uint16Array),runs19=read19(edgeRuns,Uint32Array);
 const idsAt19=segments19.length/4,h19=Math.ceil((segments19.length+ids19.length)/(512*4)),pixels19=new Float32Array(512*h19*4);pixels19.set(segments19);pixels19.set(ids19,segments19.length);
 const tex19=new T.DataTexture(pixels19,512,h19,T.RGBAFormat,T.FloatType);tex19.minFilter=T.NearestFilter;tex19.magFilter=T.NearestFilter;tex19.generateMipmaps=false;tex19.needsUpdate=true;tex19.name='F09 / welded normal traces';
 const attr19=new Float32Array(cornerCount*2);
 for(let r=0;r<runs19.length;r+=3){const base=runs19[r]*6;for(let i=0;i<3;i++){attr19[base+i*2]=runs19[r+1];attr19[base+i*2+1]=runs19[r+2]}}
 g.setAttribute('f09CornerTrace',new T.Float32BufferAttribute(attr19,2));
 const str=atob(cornerTable),v=new Uint16Array(str.length/2);for(let i=0;i<v.length;i++)v[i]=str.charCodeAt(i*2)|(str.charCodeAt(i*2+1)<<8);
 const st=atob(cornerTags),tags=new Uint16Array(st.length/2);for(let i=0;i<tags.length;i++)tags[i]=st.charCodeAt(i*2)|(st.charCodeAt(i*2+1)<<8);
 const tv=new Uint16Array(cornerCount*4);
 for(let row=0;row<cornerRows;row++){const sub=tags.subarray(row*4,row*4+4);for(let k=0;k<3;k++)tv.set(sub,v[row*13]*12+k*4)}
 g.setAttribute('f09CornerTag',new T.Uint16BufferAttribute(tv,4));
 const dist=new Uint16Array(cornerCount*4);dist.fill(0x6000); // half 512 m sentinel outside stamped faces
 for(let i=0;i<cornerRows;i++)dist.set(v.subarray(i*13+1,i*13+13),v[i*13]*12);
 // WEBGL2 half-float attribute; shader receives ordinary, perspective-correct floats.
 g.setAttribute('f09CornerMetric',new T.Float16BufferAttribute(dist,4));
 const q19=new URLSearchParams(globalThis.location?.search||'');const edgeNormalOn=q19.get('edgenormal')!=='0'; const craterOff=q19.get('qa')==='1'&&q19.get('cradlenormal')==='0',pocketOff=q19.get('qa')==='1'&&q19.get('pocketnormal')==='0';const debugN=q19.get('qa')==='1'?q19.get('edgepass')||'':'';
 const previous=mat.onBeforeCompile, key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'|shared-fan-normal19-h|'+Number(edgeNormalOn)+'|'+debugN+'|'+Number(craterOff)+'|'+Number(pocketOff);
 mat.onBeforeCompile=function(sh,r){
  previous.call(this,sh,r);
  const mark='#include <lights_physical_fragment>';
  if(!sh.fragmentShader.includes(mark)||!sh.fragmentShader.includes('varying vec4 vMasonry')||!sh.fragmentShader.includes('estSnow='))return;
  sh.uniforms.f09NormalTrace={value:tex19};
  sh.vertexShader='attribute vec2 f09CornerTrace;flat varying highp vec2 vF09Trace;attribute vec4 f09CornerMetric;attribute vec4 f09CornerTag;varying vec4 vF09Corner;flat varying vec4 vF09CornerTag;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vF09Trace=f09CornerTrace;vF09Corner=f09CornerMetric;vF09CornerTag=f09CornerTag;');
  sh.fragmentShader=head+sh.fragmentShader.replace(mark,body.replace('F09_BEVEL_ON',edgeNormalOn?'true':'false').replace('F09_IDS_START',String(idsAt19)).replace('GATE_CRADLE_OFF',String(craterOff)).replace('GATE_CAVITY_OFF',String(pocketOff)).replace('GATE_CAVITY_FOOT_OFF',String(pocketOff))+'\n'+mark);
  if(debugN==='normal'||debugN==='coverage'){
    const dp='#include <opaque_fragment>';
    sh.fragmentShader=sh.fragmentShader.replace(dp,'outgoingLight='+(debugN==='normal'?'(normal*.5+.5)':'vec3(max19)')+';\n'+dp);
  }
 };
 mat.needsUpdate=true;mesh.userData.cornerDecals19={rows:cornerRows,projectedEdges:edgeFieldMeta.count,continuousNormal:true};return true;
}
