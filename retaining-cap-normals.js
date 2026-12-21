// Only the 84 individually authored upper retaining caps. No diffuse stripe,
// sampler, mesh thickening, snow displacement, global instancing heuristic, or noise mask.
export function retainingCapShader(mat){
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 const q=new URLSearchParams(globalThis.location?.search||'');
 const enable=!(q.get('qa')==='1'&&q.get('rimcaps')==='0');
 if(!enable)return mat;
 mat.customProgramCacheKey=()=>key+'|actual-retaining-cap-arrises-19a';
 mat.onBeforeCompile=function(s,r){
  prev.call(this,s,r);
  s.vertexShader='varying vec3 vCapP19;flat varying vec3 vCapDim19;flat varying vec2 vCapAxis19;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vCapP19=position;vCapDim19=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vCapAxis19=normalize(instanceMatrix[0].xz);`);
  s.fragmentShader='varying vec3 vCapP19;flat varying vec3 vCapDim19;flat varying vec2 vCapAxis19;\n'+s.fragmentShader.replace('#include <lights_lambert_fragment>',`
  vec3 capD19=vec3((.5-abs(vCapP19.x))*vCapDim19.x,(.5-vCapP19.y)*vCapDim19.y,(vCapP19.z+.5)*vCapDim19.z);
  // Physical width is bounded by the actual 106/120mm section; underside,
  // embedded back edge, mid-slab and snow all keep their existing material.
  float r19=.135*vCapDim19.z;
  float end19=max(capD19.y,capD19.z);
  if(end19<1.45*r19){
    vec3 w19=1.-smoothstep(vec3(0.),vec3(r19),max(capD19,vec3(0.)));
    vec3 bx19=vec3(vCapAxis19.x,0.,vCapAxis19.y),bz19=vec3(-vCapAxis19.y,0.,vCapAxis19.x);
    vec3 nw19=w19.x*sign(vCapP19.x)*bx19+vec3(0.,w19.y,0.)-bz19*w19.z;
    if(dot(nw19,nw19)>.000001)normal=normalize(mix(normal,normalize(mat3(viewMatrix)*nw19),1.-smoothstep(r19,r19*1.45,end19)));
  }
  #include <lights_lambert_fragment>`);
 };
 return mat;
}
