// The studio machine is fictional; the analogy is a factory-ground
// guide contact, not a reverse-engineered bearing specification.
const pars=`
varying float g19Row;
varying vec3 g19RailN;
float g19Hash(vec2 p){p=fract(p*vec2(.25311,.32717));p+=dot(p,p.yx+21.38);return fract(p.x*p.y);}
float g19Field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(g19Hash(i),g19Hash(i+vec2(1.,0.)),f.x),mix(g19Hash(i+vec2(0.,1.)),g19Hash(i+1.),f.x),f.y);}
`;
const body=`
if(g19Row>.99){
 vec3 p=vec3(vMasonry.z,vMasonry.x,vMasonry.w),n=normalize(g19RailN);
 vec2 d=vec2(30.5-abs(p.x),p.z-11.7);
 float t=dot(d,vec2(-.627,.7790193)),v=dot(d,vec2(.7790193,.627)),a=abs(v);
 float wing=step(0.,p.x),centre=a<3.74?3.41:4.07,inward=centre-a;
 float normalAcross=sign(v)*dot(vec2(n.x*(-sign(p.x)),n.z),vec2(.7790193,.627));
 float top=smoothstep(.15,.69,n.y),inner=(1.-smoothstep(-.91,-.50,normalAcross))*(1.-top);
 // Preserve physical width even if fewer than one screen pixel covers a
 // track. Do not enlarge the polish into a permanent silver outline at LOD.
 float px=max(.003,.5*fwidth(inward)),l=.030-.017,r=.030+.017;
 float strip=clamp((min(inward+px,r)-max(inward-px,l))/(2.*px),0.,1.);
 float phase=(g19Row-1.)*2.,z=.112*phase,w=max(.002,.5*fwidth(z));
 float side=clamp((min(z+w,.093)-max(z-w,.066))/(2.*w),0.,1.);
 float lengthMask=smoothstep(8.3,9.12,t)*(1.-smoothstep(19.68,20.58,t));
 float lube=g19Field(vec2(t*1.25+wing*7.17,abs(v)*3.34)),milled=g19Field(vec2(t*.41+3.12*wing,inward*81.));
 float contact=clamp((strip*top+.49*inner*side)*lengthMask*(.77+.15*lube+.067*milled),0.,.97);
 if(contact>.0002){
  vec3 metal=vec3(.246,.257,.266)*(.92+.16*lube);
  diffuseColor.rgb=mix(diffuseColor.rgb,metal,.60*contact);
  roughnessFactor=mix(roughnessFactor,.278+.073*(lube-.5)+.021*(milled-.5),contact);
  metalnessFactor=mix(metalnessFactor,.78,contact);
  // Generic weather-pitting is inappropriate on the worn tool face.
  normal=normalize(mix(normal,normalize(mat3(viewMatrix)*n),.58*contact));
 }
}
`;
export function installGuideSkin(T,geom,material,g,hardware){
 const pos=geom.attributes.position,tags=new Float32Array(pos.count),limits=new Map();
 const key=i=>Math.round(pos.getX(i)*1e4)+':'+Math.round(pos.getZ(i)*1e4);
 for(const [a,b] of g.wearStrips)for(let i=3*a;i<3*b;i++){let k=key(i),y=pos.getY(i),v=limits.get(k);
   if(v){v[0]=Math.min(v[0],y);v[1]=Math.max(v[1],y);}else limits.set(k,[y,y]);}
 for(const [a,b] of g.wearStrips)for(let i=3*a;i<3*b;i++){let [lo,hi]=limits.get(key(i));
   tags[i]=1+.5*Math.max(0,Math.min(1,(pos.getY(i)-lo)/Math.max(.0001,hi-lo)));}
 // finishPairs() transfers this scalar to the paired fabrication without
 // changing its geometry, vertex normals, UVs, collision or physical axes.
 geom.setAttribute('g19Skin',new T.BufferAttribute(tags,1));
 if(!hardware||!material.isMeshStandardMaterial||new URLSearchParams(globalThis.location?.search||'').get('n19guide')==='0')return;
 const previous=material.onBeforeCompile,key0=material.customProgramCacheKey();material.customProgramCacheKey=()=>key0+'|cg-local-contact-3';
 material.onBeforeCompile=function(s,r){previous.call(this,s,r);
  if(!s.fragmentShader.includes('#include <lights_physical_fragment>')||!s.fragmentShader.includes('vMasonry'))return;
  s.vertexShader='attribute float g19Skin; varying float g19Row; varying vec3 g19RailN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n g19Row=g19Skin;g19RailN=normal;');
  s.fragmentShader=pars+s.fragmentShader.replace('#include <lights_physical_fragment>',body+'\n#include <lights_physical_fragment>');
 };
}
