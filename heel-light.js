import {sideField} from './cast-side-transfer.js';
import {castField} from './cast-light-transfer.js';
// SW bearing / registered triangle visibility, diffuse transfer and wet directional return.
import {heelFields,chartMeta} from './heel-field-data.js';
const decoded={};
async function decode(k,expected){
 if(!decoded[k])decoded[k]=(async()=>{
  const b=Uint8Array.from(atob(k==="cast19"?castField:k==="side19"?sideField:heelFields[k]),c=>c.charCodeAt(0));
  const a=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(a.length!==expected)throw Error('Bad bearing survey '+k);return a;
 })();return decoded[k];
}
export async function packShoeField(red,d){
 const [nx,ny,nz]=d,W=25,H=18,D=25;
 if(nx<W||ny*5<6*H||nz<D)throw Error('Incompatible survey');
 const rgba=new Uint8Array(red.length*4);
 for(let i=0;i<red.length;i++)rgba[i*4]=red[i];
 const faces=chartMeta.tags.length*6,chart=await decode('surface',faces*2*16*33*3);
 for(let iy=0;iy<faces*2;iy++)for(let v=0;v<16;v++)for(let u=0;u<33;u++){
  const a=3*(u+33*(v+16*iy)),b=4*(25+v+nx*(iy+ny*5*u));
  rgba[b+1]=chart[a];rgba[b+2]=chart[a+1];rgba[b+3]=chart[a+2];
 }
 const cast=await decode('cast19',85536);
 for(let j=0;j<96;j++)for(let v=0;v<9;v++)for(let u=0;u<33;u++){
  const a=3*(u+33*(v+9*j)),b=4*(v+nx*(j+ny*5*u));
  rgba[b+1]=cast[a];rgba[b+2]=cast[a+1];rgba[b+3]=cast[a+2];
 }
 const side=await decode('side19',96*16*33*3);
 for(let j=0;j<96;j++)for(let v=0;v<16;v++)for(let u=0;u<33;u++){
  const a=3*(u+33*(v+16*j)),b=4*(9+v+nx*(j+ny*5*u));
  rgba[b+1]=side[a];rgba[b+2]=side[a+1];rgba[b+3]=side[a+2];
 }
 return rgba;
}
const stamps=new WeakMap();
export function registerShoeApron(T,shader){
 const binding=shader.uniforms.apronField;if(!binding?.value)return;const orig=binding.value;
 let entry=stamps.get(orig);
 if(!entry){
  entry={texture:orig,ready:{value:0},bind:[]};stamps.set(orig,entry);
  if(typeof DecompressionStream==='function'){
   const tag='foundry09://bearing-aperture';T.DefaultLoadingManager.itemStart(tag);
   decode('apron',19*19*113*2).then(b=>{
    const {width:w,height:h,data:src}=orig.image;
    if(src.length!==w*h*2||w!==384||h!==306)throw Error('Apron input changed');
    const p=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){p[i*4]=src[i*2];p[i*4+1]=src[i*2+1];}
    for(let j=0;j<113;j++)for(let y=0;y<19;y++)for(let x=0;x<19;x++){
      const i=2*(x+19*(y+19*j)),o=4*(x+19*(j%16)+w*(y+19*Math.floor(j/16)));p[o+2]=b[i];p[o+3]=b[i+1];
    }
    const t=new T.DataTexture(p,w,h,T.RGBAFormat,T.UnsignedByteType);
    t.name='Inspection apron / residue and SW sky visibility';t.minFilter=orig.minFilter;t.magFilter=orig.magFilter;t.generateMipmaps=orig.generateMipmaps;t.unpackAlignment=1;
    t.anisotropy=orig.anisotropy;t.needsUpdate=true;entry.texture=t;entry.ready.value=1;for(const u of entry.bind)u.value=t;
   }).catch(e=>console.warn('Apron survey unavailable',e?.message)).finally(()=>T.DefaultLoadingManager.itemEnd(tag));
  }
 }
 entry.bind.push(binding);binding.value=entry.texture;shader.uniforms.heelReady=entry.ready;
}
function showNum(n){const s=n.toFixed(7);return s;}
function chartStrings(){
 let sel='if(false){}';const w=chartMeta;
 for(let k=0;k<w.tags.length;k++){
  const rgb=w.tags[k].match(/../g).map(s=>parseInt(s,16)/255).map(q=>q<=.04045?q/12.92:((q+.055)/1.055)**2.4).map(showNum);
  sel+=' else if(distance(fabricationKey,vec3('+rgb.join(',')+'))<.00055'+(k===1?'&&local.x<26.4':k===2?'&&local.x>=26.4':'')+') { id='+showNum(k)+'; lo=vec3('+w.bounds[k][0].map(showNum).join(',')+');hi=vec3('+w.bounds[k][1].map(showNum).join(',')+'); }';
 }
 const invalid=w.valid.map((v,k)=>v?'':' || abs(chart-'+showNum(k)+')<.3').join('');
 return `
#ifdef CAST_CHART
 varying float vCastProfile;
 void castIrradiance(vec3 p,vec3 n,out vec3 sw,out float sunFlux){
  float cell=floor(.5*vCastProfile+.125)-1.;float uv=clamp(vCastProfile-2.*(cell+1.),0.,1.);
  float broad=step(24.,cell);cell-=broad*24.;
  float index=mod(cell,12.0);
  // Physical stations along a casting, in metres; this chart is not in camera space.
  const float stations[13]=float[13](-8.6,-3.,2.585,4.35,6.939,9.979,11.5,12.596,18.244,23.903,24.812,28.31,28.92);
  int j=int(index+.1);float along=dot(vec2(abs(p.x)-30.5,p.z-11.7),vec2(.627,.7790193));
  float t=clamp((along-stations[j])/(stations[j+1]-stations[j]),0.,1.);
  float row=cell+step(0.,p.x)*24.0;
  vec3 dims=vec3(textureSize(axSnowField,0));
  vec3 xyz=vec3(mix(.5+8.*uv,9.5+15.*uv,broad),row+.5,.5+32.*t);
  vec3 energy=textureLod(axSnowField,xyz/dims,0.).gba;
  vec3 sol=textureLod(axSnowField,(xyz+vec3(0.,48.0,0.))/dims,0.).gba;
  energy*=energy;
  float junk;vec3 amb=s09OpenIrradiance(p,n,vec4(1.,0.,0.,0.),junk),sky=s09OpenIrradiance(p,vec3(0.,1.,0.),vec4(1.,0.,0.,0.),junk);
  sw=amb*min(1.,energy.x/max(.025,.5+.5*n.y))+sky*(energy.y*vec3(.97,.984,1.)+energy.z);
  vec2 donor=vec2(-53.55,27.36)+240.*(sol.yz-.5);sunFlux=sol.x*sol.x*s09CloudTrans(vec3(donor.x,0.,donor.y));
 }
 #endif
 bool heelSurface(vec3 p,vec3 n,vec3 fabricationKey,out vec3 transport,out float solar){
 vec2 delta=vec2(-p.x-30.5,p.z-11.7);
 vec3 local=vec3(dot(delta,vec2(.627,.7790193)),dot(delta,vec2(.7790193,-.627)),p.y);
 if(local.x<23.8||local.x>29.3||local.y<5.8||local.y>10.5||p.y>13.1)return false;
 float id=-1.;vec3 lo=vec3(0.),hi=vec3(1.); ${sel}
 if(id<0.||any(lessThan(local,lo-.02))||any(greaterThan(local,hi+.02)))return false;
 vec3 ng=normalize(cross(dFdx(vWinterP),dFdy(vWinterP)));
 if(dot(ng,n)<0.)ng=-ng;
 vec3 a=vec3(dot(ng,vec3(-.627,0.,.7790193)),dot(ng,vec3(-.7790193,0.,-.627)),ng.y),b=abs(a);
 float side=b.x>b.y&&b.x>b.z?(a.x>0.?0.:1.):b.y>b.z?(a.y>0.?2.:3.):(a.z>0.?4.:5.);
 float score=max(max(b.x,b.y),b.z),chart=id*6.+side;
 if(score<(id>=7.?.71:.91) ${invalid})return false;
 vec3 st=clamp((local-lo)/max(hi-lo,vec3(.0001)),0.,1.);
 vec2 uv=side<2.?st.yz:side<4.?st.xz:st.xy;
 vec3 sz=vec3(textureSize(axSnowField,0));
 vec3 xy=vec3(25.5+uv.y*15.,chart+.5,.5+uv.x*32.);
 vec3 k=textureLod(axSnowField,xy/sz,0.).gba;k*=k;
 vec3 s=textureLod(axSnowField,(xy+vec3(0.,${showNum(w.tags.length*6)},0.))/sz,0.).gba;
 vec2 donor=vec2(-53.55,27.36)+240.*(s.yz-.5);
 solar=s.x*s.x*s09CloudTrans(vec3(donor.x,0.,donor.y));
 float unused;vec3 open=s09OpenIrradiance(p,ng,vec4(1.,0.,0.,0.),unused),ground=s09OpenIrradiance(p,vec3(0.,1.,0.),vec4(1.,0.,0.,0.),unused);
 transport=open*min(1.,k.x/max(.025,.5+.5*ng.y)) + ground*(k.y*vec3(.97,.984,1.)+k.z);
 return true;
}
`;
}

export const SHOE_FIELD=`
#ifdef SW_SHOE_FIELD
${chartStrings()}

#endif
`;
export const SHOE_EVAL=`
#ifdef SW_SHOE_FIELD
 float heelDirectSun=-1.;
 #ifdef CAST_CHART
 if(vCastProfile>1.5&&s09SunMode>.5&&s09UseDome>.5&&axSnowReady>.5){
   vec3 field;castIrradiance(vWinterP,winterN,field,heelDirectSun);
   reflectedLight.indirectDiffuse=material.diffuseColor*field;
 }else
 #endif
 if(s09SunMode>.5&&s09UseDome>.5&&axSnowReady>.5&&vWinterP.x< -46.&&vWinterP.x> -61.&&vWinterP.z>20.&&vWinterP.z<35.&&vWinterP.y<13.1){
  vec3 sw;float directHeel;
  if(heelSurface(vWinterP,winterN,vColor.rgb,sw,directHeel)){
   reflectedLight.indirectDiffuse=material.diffuseColor*sw;heelDirectSun=directHeel;
  }
 }
#endif
`;
export const APRON_FIELD=`
#ifdef SW_APRON_FIELD
uniform float heelReady;
float heelGroundMask(vec3 p){vec2 g=(p.xz-vec2(-61.,20.8))/.85;vec2 e=min(g,18.-g);
 return smoothstep(.0,1.65,min(e.x,e.y))*smoothstep(2.26,2.30,p.y)*(1.-smoothstep(2.50,2.64,p.y));}
vec2 heelTile(vec3 p,float az,float el){
 vec2 ij=vec2(mod(az+16.,16.),el);
 vec2 xy=clamp((p.xz-vec2(-61.,20.8))/.85,0.,18.);
 vec2 v=textureLod(apronField,(xy+19.*ij+.5)/vec2(384.,306.),0.).ba;return v*v;
}
vec2 heelAzEl(vec3 p,float a,float b){
 float j=floor(a),t=fract(a);b=clamp(b,.0,6.);float h=floor(b),v=fract(b),k=min(6.,h+1.);
 return mix(mix(heelTile(p,j,h),heelTile(p,j+1.,h),t),mix(heelTile(p,j,k),heelTile(p,j+1.,k),t),v);
}
vec3 heelSky(vec3 p,vec3 r,float rough){
 float mu=max(.055,r.y);vec3 w=normalize(p+r*((206.-p.y)/mu)-vec3(0.,38.,0.));
 vec2 uv=.5+w.xz/(2.25*(1.+w.y));float extent=float(textureSize(s09Dome,0).x)*(.70*4.87*rough*rough)/(2.25*(1.+w.y));
 float lod=clamp(log2(max(1.,extent)),.0,6.);vec4 a=textureLod(s09Dome,uv,lod);
 vec3 tr=textureLod(s09DomeScatter,uv,lod).rgb;float c=max(.0,dot(r,s09SunDir));
 return (a.rgb+s09Atmosphere(c,pow(rough,4.),tr))/max(.001,a.a);
}
#endif
`;
export const APRON_DIFFUSE=`
#ifdef SW_APRON_FIELD
 if(heelReady>.5&&s09SunMode>.5&&s09UseDome>.5&&winterN.y>.72&&vWinterP.x< -45.){
 float f=heelGroundMask(vWinterP);
 if(f>.0){
  vec2 field=heelTile(vWinterP,.0,7.);
  vec3 upper=heelSky(vWinterP,vec3(0.,1.,0.),.91);
  reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseColor*upper*(field.x+field.y),f);
 }}
#endif
`;
export const APRON_SPECULAR=`
#ifdef SW_APRON_FIELD
 if(heelReady>.5&&s09SunMode>.5&&s09UseDome>.5&&winterN.y>.72&&vWinterP.x< -45.){
  float domain=heelGroundMask(vWinterP)*(1.-smoothstep(.51,.81,material.roughness))*(1.-frostCover);
  if(domain>.0001&&winterR.y>.025){
   float a=atan(winterR.z,winterR.x)*(16./6.28318531)-.5;
   float e=clamp(winterR.y*7.-.5,.0,6.);
   float s=clamp(material.roughness*material.roughness*2.8,.13,1.92);
   vec2 vis=.46*heelAzEl(vWinterP,a,e)+.15*(heelAzEl(vWinterP,a-s,e)+heelAzEl(vWinterP,a+s,e))+.12*(heelAzEl(vWinterP,a,e-s)+heelAzEl(vWinterP,a,e+s));
   vec3 refl=heelSky(vWinterP,winterR,material.roughness)*vis.x+heelSky(vWinterP,vec3(0.,1.,0.),.91)*vis.y;
   vec3 dfg=EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,material.specularF90,material.roughness);
   vec3 previous=winterEnv*winterFresnel*skyExposure*((.35+1.30*winterGloss*winterGloss)*.41);
   reflectedLight.indirectSpecular+=domain*(dfg*refl-previous);
  }
 }
#endif
`;
