import {thawMasks} from './interior-thaw-masks.js';

// Unlike an alpha rectangle or fake puddle light, this changes the actual concrete
// BRDF. Capillary darkening and salt are baked in a spatial mask. Roughness, relief,
// moving viewpoint and opening-dependent reflected light are evaluated by the same
// room material as all other floor surfaces.
export function installInteriorThaw(ctx) {
  const {THREE:T,scene,renderer}=ctx;
  if(ctx.disableThaw||!renderer?.isWebGLRenderer||renderer.isSoftwareRenderer||typeof Image==='undefined')return false;
  const floors=['vestibule','hall'].map(zone=>scene.getObjectByName('Section / '+zone+'/floor'))
    .filter(mesh=>mesh?.material?.isMeshStandardMaterial);
  if(floors.length===0)return false;
  const atlas=new T.TextureLoader().load(thawMasks);
  atlas.name='Foundry · saturation / deicer / contact';
  atlas.colorSpace=T.NoColorSpace;
  atlas.anisotropy=Math.min(renderer.capabilities?.getMaxAnisotropy?.()||1,ctx.compact?2:8);
  const pfx=`
    uniform sampler2D uF09Thaw;
    varying vec3 vF09Thaw;
    vec3 thawRelief(vec3 eye,vec3 n,float h) {
      vec3 a=dFdx(eye),b=dFdy(eye),u=cross(b,n),v=cross(n,a);
      float d=dot(a,u);
      return normalize(max(abs(d),.00006)*n-sign(d)*(dFdx(h)*u+dFdy(h)*v));
    }`;
  const used=new Set();
  for(const floor of floors){
    const material=floor.material;
    if(used.has(material))continue;
    const base=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,r){
      base.call(this,shader,r);
      shader.uniforms.uF09Thaw={value:atlas};
      shader.vertexShader='varying vec3 vF09Thaw;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvF09Thaw=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;');
      shader.fragmentShader=pfx+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
        vec2 thawUV=(vF09Thaw.xz-vec2(-4.04,7.20))/vec2(8.08,7.52);
        vec3 thawFields=texture2D(uF09Thaw,vec2(thawUV.x,1.-thawUV.y)).rgb;
        float thawTop=step(10.008,vF09Thaw.y)*step(vF09Thaw.y,10.034);
        vec3 thaw=thawFields*thawTop;
        float thawWater=thaw.r*(1.-.50*thaw.g);
        float thawFilm=smoothstep(.28,.85,thawWater);
        float thawDamp=smoothstep(.045,.55,thawWater);
        float thawSalt=thaw.g*(1.-.59*thawWater);
        float thawSoil=thaw.b*(1.-.58*thaw.g);
        diffuseColor.rgb *= (1.-.35*thawDamp-.24*thawSoil);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.58,.583,.569), min(.51,thawSalt*1.52));
        roughnessFactor = clamp(mix(roughnessFactor,0.285+0.10*thawSoil,thawFilm*.91)+.16*thawSalt-.11*thawDamp,.275,.975);
        #include <metalnessmap_fragment>
        metalnessFactor *= 1.-thawWater*.69;
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        vec3 thawUp=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
        normal = normalize(mix(normal,thawUp,thawFilm*.87));
        normal = thawRelief(-vViewPosition,normal,0.00086*thawSalt+.000052*thawWater);
        #include <emissivemap_fragment>
      `);
    };
    material.customProgramCacheKey=()=>key+'|damp-floor-1.1';
    material.needsUpdate=true;
    used.add(material);
  }
  return true;
}
