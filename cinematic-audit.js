// Geometry-only registration outputs; debug, not the scene's beauty shaders.
import {ShaderMaterial,DoubleSide,NoBlending,Color} from './vendor/three.module.min.js';
export function createAuditPass(renderer,scene,kind,depthNear=294,depthFar=604) {
 if(!renderer.isWebGLRenderer||!['normals','depth'].includes(kind))return null;
 const material=new ShaderMaterial({
  name:'Foundry09 / audit '+kind,side:DoubleSide,blending:NoBlending,
  depthTest:true,depthWrite:true,toneMapped:false,fog:false,
  uniforms:{dNear:{value:depthNear},dFar:{value:depthFar},mode:{value:kind==='normals'?0:1}},
  vertexShader:`
    #include <common>
    #include <batching_pars_vertex>
    varying vec3 auditN;
    varying float dView;
    void main(){
      #include <batching_vertex>
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      auditN=transformedNormal;
      #include <begin_vertex>
      #include <project_vertex>
      dView=-mvPosition.z;
    }`,
  fragmentShader:`
    uniform float dNear,dFar;
    uniform int mode;
    varying vec3 auditN;
    varying float dView;
    void main(){
      vec3 n=normalize(auditN)*(gl_FrontFacing?1.:-1.);
      float v=1.-clamp((dView-dNear)/(dFar-dNear),0.,1.);
      gl_FragColor=vec4(mode==0?n*.5+.5:vec3(v),1.);
    }`
 });
 const black=new Color(0);
 return camera=>{
  const was=scene.overrideMaterial, background=scene.background,enabled=renderer.shadowMap.enabled;
  scene.overrideMaterial=material;scene.background=black;renderer.shadowMap.enabled=false;
  try{renderer.render(scene,camera)}
  finally{scene.overrideMaterial=was;scene.background=background;renderer.shadowMap.enabled=enabled;}
 };
}
