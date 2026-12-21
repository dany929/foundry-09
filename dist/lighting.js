import {registerShoeApron,SHOE_FIELD,SHOE_EVAL,APRON_FIELD,APRON_DIFFUSE,APRON_SPECULAR} from './heel-light.js';
import {BRIDGE_FRAME_GLSL} from './bridge-registration.js';
import {installReveals} from './dome-reveals.js';
import {makeSkyDome,DOME_PARS,DOME_LIGHT} from './sky-dome.js';
import {winterReturn,WINTER_RETURN_PARS,WINTER_RETURN_BODY,SKY_TRANSPORT} from './snow-return.js';
import {SUN_FILTER,createLowerSun} from './solar-disc.js';
import {makeResolve} from './dawn-resolve.js';
import {createSunsetWeather,SUNSET_CLOUD_GLSL,SUNSET_SKY_GLSL} from './sunset-clouds.js';
import {createCinematicAir,CINEMA_AIR_PARS,CINEMA_AIR_BLEND} from './cinema-light.js';

// APPROACH / WINTER
// All lengths in metres. Cached sunlight, projected sky exposure, and a compact
// cirrus field are generated here. No background photography or view-specific
// decals. Only the perspective, reflected radiance and extinction vary on motion.

const SKY_VERT = `
varying vec3 vRay;
void main() {
  vec3 ray=vec3((position.x+projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y+projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
  vRay = ray * mat3(viewMatrix);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;
const SKY_FRAG = `
uniform sampler2D uCloud;
uniform vec3 uSun;
uniform vec3 uHorizon;
varying vec3 vRay;
${SUNSET_SKY_GLSL}
void main() {
  vec3 d = normalize(vRay);
  if(s09SunMode>.5){
    gl_FragColor=vec4(s09PaintSky(cameraPosition,d,uHorizon),1.);
    #include <colorspace_fragment>
    return;
  }
  float altitude = max(.0,d.y);
  float viewSun = max(0., dot(d,uSun));
  // Two altitudes of wide streaks, nearly white in the direction of the light.
  vec2 p = d.xz / (.12 + altitude);
  float vapor = texture2D(uCloud, p*vec2(.128,.20)+.47).r;
  vapor += .32*texture2D(uCloud,p*vec2(.054,.22)+.74).r-.16;
  float cloud = smoothstep(.30,.76,vapor);
  vec3 clearAir = mix(uHorizon,vec3(.195,.302,.435),pow(altitude,.45));
  vec3 stratus = mix(uHorizon,vec3(.707,.767,.825),pow(altitude,.37));
  vec3 sky = mix(clearAir,stratus,cloud*.78);
  sky += vec3(.308,.246,.182)*pow(viewSun,9.)*(.72+.28*cloud);
  sky += vec3(.55,.51,.41)*pow(viewSun,195.);
  sky += vec3(1.)*smoothstep(.99987,.99996,viewSun);
  gl_FragColor=vec4(mix(uHorizon,sky,smoothstep(.0,.115,altitude)),1.);
  #include <colorspace_fragment>
}`;
function buildSky(T,scene,sun,horizon,weather) {
  // Deterministic periodic octave lattice, evaluated once instead of per fragment.
  let state=37208567;
  const N=256, data=new Uint8Array(N*N), f=new Float32Array(N*N);
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const mix=(a,b,t)=>a+(b-a)*t;
  const curve=t=>t*t*(3-2*t);
  for(let n=4, a=.45;n<=128;n*=2,a*=.59) {
    const grid=Float32Array.from({length:n*n},random), mask=n-1;
    for(let y=0,i=0;y<N;y++) {
      const ty=y*n/N, v=ty|0, wy=curve(ty-v);
      const row=v*n,next=((v+1)&mask)*n;
      for(let x=0;x<N;x++,i++) {
        const tx=x*n/N, u=tx|0, wx=curve(tx-u), u2=(u+1)&mask;
        f[i]+=a*(mix(mix(grid[row+u],grid[row+u2],wx),mix(grid[next+u],grid[next+u2],wx),wy)-.5);
      }
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.min(255,Math.max(0,128+345*f[i]));
  const clouds=new T.DataTexture(data,N,N,T.RedFormat,T.UnsignedByteType);
  clouds.generateMipmaps=true;clouds.wrapS=clouds.wrapT=T.RepeatWrapping;
  clouds.minFilter=T.LinearMipmapLinearFilter;clouds.magFilter=T.LinearFilter;clouds.needsUpdate=true;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const sky=new T.Mesh(g,new T.ShaderMaterial({
    vertexShader:SKY_VERT,fragmentShader:SKY_FRAG,
    uniforms:{uSun:{value:sun},uHorizon:{value:horizon},uCloud:{value:clouds},...weather.uniforms},
    fog:false,depthWrite:false,depthTest:true,toneMapped:false
  }));
  sky.name='SKY · Зимняя дымка'; sky.frustumCulled=false;sky.renderOrder=10000;
  sky.visible=false;sky.raycast=()=>{};scene.add(sky);return sky;
}

// A single, city-space top scan records the highest solid surface. Blurred
// elevation at three scales distinguishes open streets from underpasses. This
// is an approximation of sky visibility, not a full GI or per-pixel AO pass.
const TOP_VERT = `
#include <common>
#include <batching_pars_vertex>
void main(){
  #include <batching_vertex>
  #include <begin_vertex>
  #include <project_vertex>
}`;
const TOP_FRAG = `
void main() {
  float z = clamp(1. - gl_FragCoord.z,0.,1.) * 255.;
  gl_FragColor=vec4(floor(z)/255.,fract(z),.0,1.);
}`;
const CAVITY_GLSL = BRIDGE_FRAME_GLSL+`
uniform sampler2D uWinterHeight;
varying vec3 vWinterP;
float topWinter(vec2 p,float mip){
  vec2 uv=vec2(.5)+vec2(p.x,-p.y)/320.;
  vec2 h=textureLod(uWinterHeight,uv,mip).rg;
  return dot(h,vec2(120.,120./255.))-8.;
}
#ifdef APPROACH_DECK
// Is the reflected sky lobe actually visible? March the static, metre-scale
// top scan along the reflected azimuth. Widen the footprint with distance,
// so a narrow mast cannot black out a whole rough reflection. The gate's
// opening is represented by its roofline here, not the moving door leaf.
float s09ApproachOpen(vec3 p,vec3 reflectDir,float rough){
  vec2 d=reflectDir.xz*inversesqrt(max(.00001,dot(reflectDir.xz,reflectDir.xz)));
  float slope=0.;
  float t=3.2;
  for(int i=0;i<11;i++){
    vec2 testPos=p.xz+d*t;
    // Stay within the scanned district. Texture edge clamping outside
    // the survey can otherwise extend a roof to the far horizon.
    float boundary=max(abs(testPos.x),abs(testPos.y));
    if(boundary>=159.)break;
    float roof=topWinter(testPos,clamp(log2(.77*t),1.,5.55));
    float h=max(roof-p.y-.07,0.)*(1.-smoothstep(151.,159.,boundary));
    slope=max(slope,h/t);
    t=1.39*t+.20;
  }
  float horizon=slope*inversesqrt(1.+slope*slope);
  // Fraction of a GGX-like lobe above the skyline, relative to open sky.
  // The scale is the microfacet alpha; softened by the finite horizon map.
  float sigma=max(.072,rough*rough);
  float a=reflectDir.y,b=a-horizon;
  float openLobe=1.+a*inversesqrt(a*a+sigma*sigma);
  float seenLobe=1.+b*inversesqrt(b*b+sigma*sigma);
  return clamp(seenLobe/max(.002,openLobe),0.,1.);
}
#endif
float exposureWinter(vec3 p,vec3 n){
  vec2 push=n.xz;
  float closeH = topWinter(p.xz+push*.34,.25)-p.y;
  float middleH = topWinter(p.xz+push*1.06,2.35)-p.y;
  float farH = topWinter(p.xz+push*3.82,4.6)-p.y;
  float shade = .28*smoothstep(.18,1.6,closeH)
              + .26*smoothstep(.50,3.9,middleH)
              + .18*smoothstep(1.,8.,farH);
  float inside = 1.-smoothstep(139.,158.,max(abs(p.x),abs(p.z)));
  return 1.-inside*shade;
}`;
const CAVITY_LIGHT = `
  vec3 winterN = normalize(geometryNormal*mat3(viewMatrix));
  float skyExposure = exposureWinter(vWinterP,winterN);
  reflectedLight.indirectDiffuse *= skyExposure;
  if(s09SunMode>.5){
    // The overcast sky is not an isotropic grey dome. A low, broad lobe near
    // the bright solar quadrant grazes vertical cuts, fading on sheltered faces.
    // Tint applies to natural diffuse only; amber fixtures are added afterward.
    float facing=dot(winterN,normalize(s09SunDir+vec3(1.19,.15,-.44)));
    float diffuseSky=smoothstep(-.65,.94,facing)*skyExposure;
    vec3 skyTransfer=mix(vec3(.27,.316,.389), vec3(1.025,.986,.927),diffuseSky);
    float upFace=smoothstep(.43,.965,winterN.y);
    reflectedLight.indirectDiffuse*=mix(skyTransfer,vec3(.73,.794,.866),upFace);
    #ifdef S09_BENT_FIELD
      #ifdef AXIAL_SKY_GROUND
      float axWeight;
      vec3 axIrradiance=axMeasuredIrradiance(vWinterP,winterN,axWeight);
      // Replace the shaded proxy where both measured fields are valid, not add
      // a second hemisphere on top. Other GI, direct light, lamps and specular
      // are not modified and the runtime is independent of the camera angle.
      vec3 axOld=reflectedLight.indirectDiffuse*s09SkyRatio(vWinterP,winterN,skyExposure);
      reflectedLight.indirectDiffuse=mix(axOld,material.diffuseColor*axIrradiance,.85*axWeight);
      #else
      reflectedLight.indirectDiffuse*=s09SkyRatio(vWinterP,winterN,skyExposure);
      #endif
    #endif
  }
  ${SHOE_EVAL}
  ${APRON_DIFFUSE}
  #ifdef F09_DEPOSIT
    if(s09SunMode>.5){
      // A porous deposit returns low sunlight differently from the swept
      // slab. Both lobes are reciprocal and cosine-normalised; the factors
      // below rescale a Lambert response, not the emission or exposure.
      float snowCover=F09_DEPOSIT*smoothstep(.23,.73,winterN.y);
      vec3 sight=geometryViewDir*mat3(viewMatrix);
      float cV=clamp(dot(winterN,sight),0.,1.);
      float cL=clamp(dot(winterN,s09SunDir),0.,1.);
      float c=dot(sight,s09SunDir),m=min(cV,cL),M=max(cV,cL);
      // Rough diffuse (Oren-Nayar); an upper fit to its cosine integral.
      float az=max(.0,c-cV*cL)/max(.148,M);
      float rough=(.69+.39*az)/(.69+.39*sqrt(1.-m*m)*(.505-.339*m+.047*m*m));
      // The wide forward/backward peak of the grains. The exact cosine
      // integral of (L.V)^6/pi is (5+15u-5u^2+u^3)/64 where u=(N.L)^2.
      // Divide by the larger of the two integrals to preserve reciprocity.
      float u=M*M,aligned=c*c;
      float crystal=64.*aligned*aligned*aligned/(5.+u*(15.+u*(-5.+u)));
      float response=mix(rough,crystal,.34);
      vec3 bound=min(vec3(1.),.955/max(diffuseColor.rgb,vec3(.01)));
      reflectedLight.directDiffuse*=mix(vec3(1.),bound*response,snowCover);
    }
  #endif
  // Local strip-light irradiance. Clamp to the bounds of actual recessed
  // fixtures (distance to a line segment), so there is no illumination outside.
  vec3 folded = vec3(abs(vWinterP.x),vWinterP.y,vWinterP.z);
  float localLux=0.;
  if(folded.y<20.){
    if(folded.x<10. && abs(folded.z-17.)<8.){
      vec3 v=vec3(min(2.28,folded.x),15.67,18.76)-folded;
      float r2=dot(v,v);
      localLux+=(.18+.82*max(0.,dot(winterN*vec3(sign(vWinterP.x),1.,1.),v)*inversesqrt(.016+r2)))
        * (1.-smoothstep(20.,67.,r2))*3.75/(1.7+r2);
      vec3 w=vec3(4.974,clamp(folded.y,11.79,12.37),18.54)-folded;
      float rr=dot(w,w);
      localLux+=.62*(1.-smoothstep(1.,10.,rr))/(.47+rr);
    }
    if(abs(folded.x-41.8)<3.5 && abs(folded.z)<7.5){
      vec3 d=vec3(41.99,6.22,4.44)-vec3(folded.xy,abs(folded.z));
      float r=dot(d,d);
      localLux+=.45*(1.-smoothstep(1.,9.,r))/(.60+r);
    }
    if(folded.x<15. && abs(folded.y-10.36)<1.4 && folded.z>34.8&&folded.z<112.5){
      // One transverse installation datum controls geometry and irradiance.
      // Slot faces the bridge center; its concrete housing occludes spill.
      float lampZ=f09DeckLamp.z+clamp(floor((folded.z-f09DeckLamp.z)/f09DeckLamp.w+.5),0.,f09DeckLampLast)*f09DeckLamp.w;
      float side=sign(vWinterP.x-f09DeckCenter);
      float lampX=f09DeckCenter+side*f09DeckLamp.x;
      vec3 toLamp=vec3(lampX,f09DeckLamp.y,lampZ)-vWinterP;
      float r2=dot(toLamp,toLamp);
      float field=smoothstep(-.018,.14,side*toLamp.x);
      float facing=.34+.66*max(0.,dot(winterN,toLamp)*inversesqrt(.0064+r2));
      localLux+=.126*field*facing*(1.-smoothstep(.14,1.48,r2))/(.105+r2);
    }
  }
  reflectedLight.indirectDiffuse+=vec3(1.,.417,.122) * diffuseColor.rgb * localLux;

  #if defined(STANDARD) && !defined(USE_ENVMAP)
    // Broad winter gradient and Fresnel glints, no second city render.
    vec3 winterR = reflect(-geometryViewDir,geometryNormal) * mat3(viewMatrix);
    float winterGloss = 1.-material.roughness;
    float winterView = max(0., dot(geometryNormal,geometryViewDir));
    vec3 winterFresnel = material.specularColor +
      (1.-material.specularColor) * pow(clamp(1.-winterView,0.,1.),5.) * winterGloss;
    vec3 winterEnv=mix(vec3(.068,.066,.065),vec3(.32,.395,.47), smoothstep(-.21,.39,winterR.y));
#ifndef SW_APRON_FIELD
${DOME_LIGHT}
#endif
${APRON_SPECULAR}
    #ifdef F09_RELAY
      if(s09SunMode>.5 && d09Coat>.5){
        // The lower lobe of the satin coat sees the snow beyond the wall.
        // Integrate the rough horizon analytically, then attenuate the return
        // by occupied roofs along the reflected path. Keep direct sun separate.
        float width=max(.093,1.27*material.roughness*material.roughness);
        float mu=winterR.y;
        float ground=.5-.5*mu*inversesqrt(mu*mu+width*width);
        float reach=vWinterP.y/max(.37,sqrt(mu*mu+.53*width*width));
        vec2 delta=reach*winterR.xz;
        float gate=1.;
        for(int i=0;i<3;i++){
          float f=.16+float(i)*.34;
          vec2 pos=vWinterP.xz+f*delta;
          float boundary=max(abs(pos.x),abs(pos.y));
          if(boundary>=159.) break;
          float h=topWinter(pos,clamp(log2(.42*f*reach),2.,6.));
          float block=smoothstep(-3.,7.,h-vWinterP.y*(1.-f))*(1.-smoothstep(149.,159.,boundary));
          gate=min(gate,1.-.74*block);
        }
        vec2 xz=vWinterP.xz+delta;
        float cover=s09CloudTrans(vec3(xz.x,0.,xz.y));
        vec3 snow=vec3(.166,.192,.237)+vec3(.44,.32,.195)*cover;
        winterEnv+=ground*gate*snow;

        // A broad bank off the solar axis returns cool light on upward-
        // looking facets. Use the satin BRDF to keep the highlights broad;
        // the occluded interlocks don't see a second source in the slot.
        vec3 bank=normalize(vec3(-s09SunDir.z,.42,s09SunDir.x));
        float bankLobe=pow(max(0.,dot(winterR,bank)),4.);
        float above=smoothstep(-.09,.56,winterR.y);
        vec3 bankP=vWinterP+bank*((194.-vWinterP.y)/bank.y);
        float opening=s09CloudTrans(bankP);
        vec3 bounce=mix(vec3(.032,.046,.064),vec3(.058,.065,.074),opening);
        vec3 brdf=EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,
                                 material.specularF90,material.roughness);
        reflectedLight.indirectSpecular+=brdf*skyExposure*skyExposure*above*bankLobe*bounce;
      }
    #endif
    #ifdef APPROACH_DECK
      if(s09SunMode>.5 && vWinterP.z>35.5 && vWinterP.z<115.5 && winterN.y>.56){
        float open=s09ApproachOpen(vWinterP,winterR,material.roughness);
        // Faint radiance still returns from the obstructing concrete, even
        // when the sky itself is blocked. Never darken nearby strip emitters,
        // direct GGX sunlight, or the separate real planar brine reflection.
        float onDeck=smoothstep(35.5,36.75,vWinterP.z)*(1.-smoothstep(114.2,115.5,vWinterP.z));
        winterEnv*=mix(vec3(1.),vec3(.164,.187,.218),onDeck*(1.-open));
      }
    #endif
    reflectedLight.indirectSpecular += winterEnv*winterFresnel*skyExposure*
                                         (.35+1.30*winterGloss*winterGloss)*mix(1.,.41,s09SunMode);
  #endif
`;
function skyExposureBake(T,scene,renderer,compact,weather){
  const lowerSun=compact?null:createLowerSun(T,renderer,weather);
  const n=compact?1024:2048;
  const target=new T.WebGLRenderTarget(n,n,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,
    type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false
  });
  target.texture.name='Карта высот · 320 м';
  const scan=new T.OrthographicCamera(-160,160,160,-160,0,120);
  scan.position.set(0,112,0);scan.up.set(0,0,-1);scan.lookAt(0,0,0);
  const override=new T.ShaderMaterial({
    vertexShader:TOP_VERT,fragmentShader:TOP_FRAG,side:T.DoubleSide,
    fog:false,depthWrite:true,depthTest:true,toneMapped:false
  });
  const mapped=new WeakSet(), clear=new T.Color(0x000000);
  const groundBand=!!weather.dome&&renderer.capabilities.maxTextures>=16;
  const snow=compact?null:winterReturn(T,!!weather.dome,groundBand);
  // Expose the actual uploaded field to the built-in QA view. A missing
  // DecompressionStream must never disable the other lighting on startup.
  if(snow)weather.snowReturn=snow.uniforms.r09Active;
  function augment(material,surface){
    if (!material || mapped.has(material) || material.transparent || (!material.isMeshStandardMaterial && !material.isMeshLambertMaterial))return;
    const donor=snow && (surface==='Citadel / concrete'||surface==='Citadel / metal');
    const glazing=surface==='Световые ленты';
    // The elevated horizontal terrace sees the changing sky; do not use the
    // near-ground court transfer volume at roof height. Plant/coping stay independent.
    const roofTop=surface==='Распределение снега';
    const heelApron=!!weather.dome&&groundBand&&surface==='Inspection apron +2.30 m';
    const dome=weather.dome && (heelApron||glazing||roofTop||donor||surface==='West checkpoint / coated shell'||surface==='Factory district/ribbon'||surface==='Фибробетон'||surface==='Этажные пояса и инженерные сети');
    const daylight=dome&&snow&&(roofTop||donor||surface==='Фибробетон'||surface==='Этажные пояса и инженерные сети');
    const deposit=surface==='Снежная корка · мост'?'pack':
                  surface==='Inspection apron +2.30 m'?'apron':
                  surface==='Windblown snow / plough wakes'?'wake':
                  surface==='Snow cartography'?'field':'';
    const orig=material.onBeforeCompile, oldKey=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,r){
      orig.call(this,shader,r);
      if (!shader.vertexShader.includes('#include <project_vertex>') ||
          !shader.fragmentShader.includes('#include <aomap_fragment>'))return;
      shader.uniforms.uWinterHeight={value:target.texture};
      Object.assign(shader.uniforms,weather.uniforms);
      shader.vertexShader='varying vec3 vWinterP;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vWinterP = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;');
      // Filter footprint grows with grazing incidence. Offset comparison depth
      // along the light ray, not the potentially reversed normals of two-sided ribs.
      const slopeBias=T.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight );\n if(s09SunMode>.5)directLight.color*=s09CloudTrans(vWinterP);').replace(
        'directionalLightShadow.shadowBias,',
        'directionalLightShadow.shadowBias - .89/directionalLightShadow.shadowMapSize.x * min(5.,sqrt(max(.0,1.-pow2(dot(geometryNormal,directLight.direction)))) / max(.16,abs(dot(geometryNormal,directLight.direction)))),');
      const hasDisc=!compact&&shader.fragmentShader.includes('#include <shadowmap_pars_fragment>');
      if(hasDisc)shader.fragmentShader=shader.fragmentShader.replace(
        '#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+SUN_FILTER);
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
        hasDisc?slopeBias.replace('getShadow( directionalShadowMap','f09DiscShadow( directionalShadowMap'):slopeBias);
      if(deposit){
        const pack=shader.fragmentShader.includes('float packPaste=')?'1.-packPaste':'1.';
        const apron=shader.fragmentShader.includes('float frostCover=')?'frostCover':'0.';
        const residue=deposit==='pack'?pack:deposit==='apron'?apron:
          deposit==='field'?'smoothstep(.45,.75,diffuseColor.g)':'smoothstep(.36,.68,diffuseColor.b)';
        shader.fragmentShader='#define F09_DEPOSIT ('+residue+')\n'+shader.fragmentShader;
      }
      if(dome){
        Object.assign(shader.uniforms,weather.dome.uniforms);
        if(daylight)Object.assign(shader.uniforms,snow.sky);
        shader.fragmentShader=(daylight&&groundBand&&!roofTop?'#define AXIAL_SKY_GROUND 1\n':'')+'#define S09_DOME 1\n'+(glazing?'#define S09_GLAZE 1\n':'')+DOME_PARS+(daylight?SKY_TRANSPORT:'')+shader.fragmentShader;
      }
      if(heelApron && shader.uniforms.apronField){
        registerShoeApron(T,shader);
        shader.fragmentShader='#define SW_APRON_FIELD 1\n'+shader.fragmentShader.replace('uniform sampler2D apronField;', 'uniform sampler2D apronField;\n'+APRON_FIELD);
      }
      if(surface==='Citadel / concrete'&&donor&&daylight&&groundBand){
        shader.fragmentShader='#define CAST_CHART 1\n'+shader.fragmentShader;
        shader.vertexShader='attribute float castProfile; varying float vCastProfile;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vCastProfile=castProfile;');
      }
      if(donor&&daylight&&groundBand)shader.fragmentShader='#define SW_SHOE_FIELD 1\n'+shader.fragmentShader.replace('vec3 s09SkyRatio(',SHOE_FIELD+'\nvec3 s09SkyRatio(');
      if(donor)Object.assign(shader.uniforms,snow.uniforms);
      shader.fragmentShader=SUNSET_CLOUD_GLSL+CAVITY_GLSL+'\n'+(donor?WINTER_RETURN_PARS:'')+shader.fragmentShader.replace(
        '#include <aomap_fragment>', '#include <aomap_fragment>\n'+CAVITY_LIGHT+(donor?WINTER_RETURN_BODY:''));
    };
    material.customProgramCacheKey=()=>oldKey+'-winter-exposure-s09'+(compact?'':'-disc')+deposit+(donor?'|return09':'')+(dome?(glazing?'|skyGlass':'|skySatin'):'')+(daylight?'|upperSky':'');
    material.needsUpdate=true;mapped.add(material);
  }
  function bake(details){
    const hidden=[];
    scene.traverseVisible(o=>{
      if(o.isMesh){
        if(weather.dome&&o.name==='Световые ленты'&&!mapped.has(o.material))installReveals(T,o);
        if(Array.isArray(o.material))o.material.forEach(augment);else augment(o.material,o.name);
      }
      if(o.isLine || o.isPoints || o.isSprite || (o.isMesh && !o.castShadow))hidden.push(o);
    });
    const oldBg=scene.background,oldOverride=scene.overrideMaterial,rt=renderer.getRenderTarget();
    const oldEnabled=renderer.shadowMap.enabled;
    try{
      for(const o of hidden)o.visible=false;
      renderer.shadowMap.enabled=false;
      scene.background=clear;
      scene.overrideMaterial=override;
      if(details===undefined){
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene,scan);
      }
      lowerSun?.(scene,details);
    } finally {
      renderer.setRenderTarget(rt);
      scene.overrideMaterial=oldOverride;scene.background=oldBg;
      renderer.shadowMap.enabled=oldEnabled;
      for(const o of hidden)o.visible=true;
    }
  }
  return bake;
}

// The indirect-sky estimate is stable at any distance. A second, screen-space
// contact pass only fills in short-range detail (edges, sill supports, wheels).
// Extract world units from the actual projection; no ortho/perspective mismatch.
const POST_VERT=`
varying vec2 pUv;
void main(){pUv=.5+.5*position.xy;gl_Position=vec4(position.xy,0.,1.);}
`;
const POST_AO=`
varying vec2 pUv;
uniform sampler2D zBuffer;
uniform vec2 stepUV,projScale,nearFar;
uniform int nTap;
uniform bool planView;
uniform float roomBlend;
uniform mat4 cameraToWorld;
float zMetres(float z){
  if(planView)return mix(nearFar.x,nearFar.y,z);
  return nearFar.x*nearFar.y/(nearFar.y-z*(nearFar.y-nearFar.x));
}
vec3 positionAt(vec2 q){
  float d=zMetres(texture2D(zBuffer,q).r);
  return vec3((q*2.-1.)*projScale*(planView?1.:d),-d);
}
float lattice(vec2 p){return fract(52.982*.1*10.*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec3 c=positionAt(pUv);
  if(-c.z>=nearFar.y*.998){ gl_FragColor=vec4(1.,0.,0.,1.); return; }
  vec3 e=positionAt(pUv+vec2(stepUV.x,0.))-c;
  vec3 w=c-positionAt(pUv-vec2(stepUV.x,0.));
  vec3 n=positionAt(pUv+vec2(0.,stepUV.y))-c;
  vec3 s=c-positionAt(pUv-vec2(0.,stepUV.y));
  vec3 dx=abs(e.z)<abs(w.z)?e:w;
  vec3 dy=abs(n.z)<abs(s.z)?n:s;
  vec3 unitNormal=cross(dx,dy);
  unitNormal*=inversesqrt(max(1.e-15,dot(unitNormal,unitNormal)));
  float px=2.*stepUV.y*projScale.y*(planView?1.:-c.z);

  float rad=clamp(mix(2.85,1.27,roomBlend)/max(.0001,px),4.5,52.);
  float reach=min(mix(5.15,2.15,roomBlend),max(rad*px*1.8,.43));
  float jitter=lattice(gl_FragCoord.xy);
  if(!planView) {
    // No timer or screen-frozen pattern on a moving close-up. A mild,
    // continuous rotation in metre coordinates tracks the sampled surface.
    vec3 p=(cameraToWorld*vec4(c,1.)).xyz;
    jitter=.50+.204*sin(dot(p,vec3(2.47,.88,1.54))) +
                  .126*sin(dot(p,vec3(-1.64,2.61,3.58))+.791);
  }
  vec2 axis=vec2(cos(jitter*6.283185),sin(jitter*6.283185));
  mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
  float ao=0.;
  for(int i=0;i<24;i++){
    if(i>=nTap)break;
    float t=(float(i)+jitter)/float(nTap);
    vec2 disp=round(axis*(1.4+rad*t*t));
    vec3 delta=positionAt(pUv+disp*stepUV)-c;
    float d2=dot(delta,delta);
    float contribution=max(.0,dot(unitNormal,delta)*inversesqrt(max(d2,.0000001))-.095);
    float wgt=clamp(1.-d2/(reach*reach),0.,1.);
    ao+=contribution*wgt*wgt;
    axis=rot*axis;
  }
  float visibility=clamp(1.-ao*(mix(2.30,1.92,roomBlend)/float(nTap)),.33,1.);
  // Linear view depth, stored in a second pair of channels for the bilateral filter.
  float depth01=clamp(-c.z/2048.,0.,1.)*255.;
  gl_FragColor=vec4(visibility,floor(depth01)/255.,fract(depth01),1.);
}
`;
const POST_COMPOSITE=`
varying vec2 pUv;
uniform sampler2D beauty,winterAO;
uniform vec2 aoStep;
uniform bool planView;
uniform float roomBlend;
uniform bool cFilmHDR,cFilmAA,cTemporal;
uniform vec2 cFilmPixel;
${CINEMA_AIR_PARS}
float linearDist(vec3 v){return dot(v.gb,vec2(2048.,2048./255.));}
float grain(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yxz+33.33);
  return fract((q.x+q.y)*q.z);
}
float cFilmLuma(vec3 c){return sqrt(max(0.,dot(c,vec3(.2126,.7152,.0722))));}
vec3 cFilmAntiAlias(vec3 col,out float mask){
  mask=0.;
  if(!cFilmAA)return col;
  vec2 px=cFilmPixel*.81;
  float nw=cFilmLuma(texture2D(beauty,pUv+vec2(-px.x,px.y)).rgb);
  float ne=cFilmLuma(texture2D(beauty,pUv+px).rgb);
  float sw=cFilmLuma(texture2D(beauty,pUv-px).rgb);
  float se=cFilmLuma(texture2D(beauty,pUv+vec2(px.x,-px.y)).rgb);
  float l=cFilmLuma(col),lo=min(l,min(min(nw,ne),min(sw,se))),hi=max(l,max(max(nw,ne),max(sw,se)));
  float contrast=hi-lo;
  if(contrast<max(.046,.131*hi))return col;
  vec2 dir=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
  float reduce=max(.026*(nw+ne+sw+se),.009);
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-5.45),vec2(5.45))*px;
  vec3 two=.5*(texture2D(beauty,pUv+dir*.1667).rgb+texture2D(beauty,pUv-dir*.1667).rgb);
  vec3 four=.5*two+.25*(texture2D(beauty,pUv+dir*.5).rgb+texture2D(beauty,pUv-dir*.5).rgb);
  float q=cFilmLuma(four);
  mask=smoothstep(.043,.32,contrast);
  return mix(col,q<lo||q>hi?two:four,.71+.24*mask);
}
void main(){
  float edge;
  vec4 inputSignal=texture2D(beauty,pUv);
  vec3 col=cFilmAntiAlias(inputSignal.rgb,edge);
  vec3 centre=texture2D(winterAO,pUv).rgb;
  float a=centre.r*2.,b=2.;
  float z=linearDist(centre);
  float span=planView?1.38:clamp(.015*z,.36,2.45);
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      if(i==0&&j==0)continue;
      vec3 sampleA=texture2D(winterAO,pUv+vec2(float(i),float(j))*aoStep).rgb;
      float coeff=abs(i)+abs(j)==2?.76:1.;
      float w=coeff*clamp(1.-abs(linearDist(sampleA)-z)/span,0.,1.);
      a+=w*sampleA.r; b+=w;
    }
  }
  float shadow=a/b;
  vec2 q=aoStep*.87;
  vec3 blurred = .25*(texture2D(beauty,pUv+q).rgb+texture2D(beauty,pUv-q).rgb+
      texture2D(beauty,pUv+vec2(q.x,-q.y)).rgb+texture2D(beauty,pUv+vec2(-q.x,q.y)).rgb);
  float sharpen=mix(.31,.15,roomBlend);
  if(cFilmAA)sharpen*=.63-.57*edge;
  col+=sharpen*clamp(col-blurred, -col*.40,vec3(.16));
  col*=mix(vec3(.03,.028,.024),vec3(1.),shadow);
  ${CINEMA_AIR_BLEND}
  if(cFilmHDR){
    // Linear FP16 intermediate, SDR output. Preserve the original exposure
    // under the shoulder; all channels ride the same monotonic rolloff.
    float bright=max(max(col.r,col.g),col.b);
    const float start=.752, span=.248;
    float mapped=start+span*(1.-exp(-(bright-start)/span));
    if(bright>start)col*=mapped/bright;
  }
  gl_FragColor=vec4(col,1.);
  if(cTemporal)gl_FragColor=sRGBTransferOETF(gl_FragColor);
  else{
    #include <colorspace_fragment>
  }
  vec3 c=gl_FragColor.rgb;
  // Cold, readable darks. Keep warm industrial light and identify ice as white.
  float y=dot(c,vec3(.2126,.7152,.0722));
  c+=(y-.38)*.062+smoothstep(.58,.9,y)*.012;
  float mid=4.*y*(1.-y);
  c=mix(vec3(y),c,.87);
  c+=vec3(-.029,-.023,-.014)*mid;
  c+=vec3(.020,.021,.032)*max(1.-3.6*y,0.);
  vec2 r=pUv-.5;
  c*=1.-.038*dot(r,r);
  c+=(grain(gl_FragCoord.xy)-.5)*mix(.011,.004,roomBlend);
  gl_FragColor=vec4(c,cTemporal?inputSignal.a:1.);
}
`;
// Low-contrast outer works. The orthographic reference never shows open sky;
// the ground-level walk does. Two draws beyond the editable district provide
// parallax without a camera-facing photograph or a second set of shadow casters.
// Far belt outside the 320 m hero shadow frustum. Project each prism on
// y=-.10 from four solar disc quadrants. Scanlines intersect height slabs,
// so even an elevated gantry casts only its own outline, never the air below.
function outerFootprints(T,prisms,sun) {
  const n=768,scale=n/832,mid=n*.5-.5,mask=new Uint8Array(n*n*2);
  const start=x=>Math.max(0,Math.ceil(mid+scale*x));
  const end=x=>Math.min(n-1,Math.floor(mid+scale*x));
  const world=i=>(i-mid)/scale;
  for(const [x,y,z,w,h,d] of prisms){
    if(y>.5||w<3.||d<3.||h<.8)continue;
    const halfX=w*.5,halfZ=d*.5;
    const peak=255*Math.min(1.,h*.17)*Math.min(1.,.15*Math.min(w,d));
    const left=start(x-halfX-17),right=end(x+halfX+17),last=end(z+halfZ+17);
    for(let row=start(z-halfZ-17);row<=last;row++) {
      const dz=Math.max(0,Math.abs(world(row)-z)-halfZ);
      for(let col=left;col<=right;col++){
        const dx=Math.max(0,Math.abs(world(col)-x)-halfX);
        const r2=dx*dx+dz*dz,i=(row*n+col)*2;
        const ao=peak*Math.max(0,(1.-r2/289))/(1.+.28*Math.sqrt(r2)+.009*r2);
        if(ao>mask[i])mask[i]=ao;
      }
    }
  }
  if(sun.y>.03 && sun.x>.02 && sun.z>.02){
    const visibility=new Uint8Array(n*n);
    for(const sx of [-.00229,.00229])for(const sy of [-.00229,.00229]){
      const dx=(sun.x+sx*sun.z-sy*sun.y*sun.x)/(sun.y+sy);
      const dz=(sun.z-sx*sun.x-sy*sun.y*sun.z)/(sun.y+sy);
      const jx=(Math.sign(sx)*.25-Math.sign(sy)*.125)/scale;
      const jz=(Math.sign(sx)*.125+Math.sign(sy)*.25)/scale;
      visibility.fill(0);
      for(const [x,y,z,w,h,d] of prisms) {
        const lo=Math.max(0,y+.10),hi=y+h+.10;
        if(hi<=lo||Math.min(w,d)<.25)continue;
        const near=z-d*.5-jz,far=z+d*.5-jz,last=end(far-lo*dz);
        for(let row=start(near-hi*dz);row<=last;row++){
          const at=world(row);
          const first=Math.max(lo,(near-at)/dz),final=Math.min(hi,(far-at)/dz);
          const left=start(x-w*.5-final*dx-jx),right=end(x+w*.5-first*dx-jx);
          if(right>=left)visibility.fill(1,row*n+left,row*n+right+1);
        }
      }
      for(let i=0;i<n*n;i++)if(visibility[i])mask[2*i+1]+=63;
    }
    // One-texel reconstruction for the sampled disc; never blur the
    // separate footprint contact or the later, moving cloud field.
    for(let row=0;row<n;row++)for(let col=2;col<n-2;col++){
      const i=row*n+col,j=2*i+1;
      visibility[i]=(mask[j-4]+4*mask[j-2]+6*mask[j]+4*mask[j+2]+mask[j+4]+8)>>4;
    }
    for(let i=2*n;i<n*n-2*n;i++){
      mask[2*i+1]=(visibility[i-2*n]+4*visibility[i-n]+6*visibility[i]+4*visibility[i+n]+visibility[i+2*n]+8)>>4;
    }
  }
  const texture=new T.DataTexture(mask,n,n,T.RGFormat,T.UnsignedByteType);
  texture.name='Ground / outer footprint occlusion and direct visibility';
  texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}

function backfield(T,scene,sky,weather,sun) {
  const group=new T.Group();group.name='Тепловая станция · дальний план';scene.add(group);
  const p=[],rgb=[],idx=[],colour=new T.Color();
  let seed=1701;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const geom=new T.BufferGeometry();
  function face(a,b,c,d,col,k=1,bottom=.75) {
    const i=p.length/3;p.push(...a,...b,...c,...d);idx.push(i,i+1,i+2,i,i+2,i+3);
    colour.setHex(col).multiplyScalar(k);
    const {r,g,b:z}=colour;
    rgb.push(r*bottom,g*bottom,z*bottom,r*bottom,g*bottom,z*bottom,r,g,z,r,g,z);
  }
  const prisms=[];
  function box(x,y,z,w,h,d,col) {
    prisms.push([x,y,z,w,h,d]);
    const a=x-w*.5,b=x+w*.5,c=z-d*.5,l=z+d*.5,t=y+h;
    const q=[a,y,c],r=[b,y,c],s=[b,y,l],u=[a,y,l];
    const Q=[a,t,c],R=[b,t,c],S=[b,t,l],U=[a,t,l];
    face(q,r,R,Q,col,.57);face(r,s,S,R,col);face(s,u,U,S,col,.86);face(u,q,Q,U,col,.54);
    face(Q,R,S,U,0xc7cbd0,.92,.9);
  }
  const buildings=[0x8a8e95,0x85878d,0x717882,0x8e8d89,0x686e76,0x80858d];
  for(let side=0;side<4;side++){
    // Two irregular belts of boiler houses and civic slabs.
    for(let row=0;row<2;row++) {
      for(let i=-306;i<=313;) {
        const w=12+rnd()*34,d=15+rnd()*23,h=7+rnd()**2*37+row*10;
        const off=(side>=2?-1:1)*(270+row*62+rnd()*31);
        const x=side%2===0?i:off,z=side%2===0?off:i;
        const W=side%2===0?w:d,D=side%2===0?d:w;
        const colour=buildings[Math.floor(rnd()*buildings.length)];
        box(x,-.3,z,W,h,D,colour);
        box(x-.18*W,h-.33,z+.06*D,.36*W,2.1+rnd()*3,.46*D,0x7f8288);
        if(w>25 && h>21) {
          box(x+.30*W,0,z,.22*W,h*1.25,D+2.8,0x7c818b);
          box(x+.30*W,h*1.25,z,.47,5.7,.47,0x656b71);
        }
        if(!row){
          for(let j=-.38;j<.48;j+=.24){
            if(side%2===0)box(x+j*W,0,z-Math.sign(off)*(D*.5+.5),.82,h-.15,1.19,0x858b93);
            else box(x-Math.sign(off)*(W*.5+.5),0,z+j*D,1.19,h-.15,.82,0x858b93);
          }
          box(x,0,z,W+2,.96,D+2,0x414851);
        }
        const spacing=3.8+rnd()*2.8;
        for(let j=5.9;j<h-1.23;j+=spacing) {
          if(side%2===0)box(x,j,z-Math.sign(off)*(D*.5+.14),W*.91,1.26,.32,0x444957);
          else box(x-Math.sign(off)*(W*.5+.14),j,z,.32,1.4,D*.89,0x444957);
        }
        i+=w+5+rnd()*21;
      }
    }
  }
  const locations=[],aData=[],plane=[],smokeIndex=[];
  const emit=(x,z,h,scale)=>{
    // Twenty soft cards per plume; positions are evaluated in the vertex shader.
    for(let j=0;j<20;j++) {
      const index=locations.length/3;
      const data=[j/20,rnd(),rnd(),scale];
      for(const pt of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        locations.push(x,h-1.,z);aData.push(...data);plane.push(...pt);
      }
      smokeIndex.push(index,index+1,index+2,index,index+2,index+3);
    }
  };
  const outlets=[];
  function stack(x,z,h,r){
    outlets.push([x,h,z,r]);
    for(let k=0;k<3;k++){
      const width=2.*r*(1.68-(k+.5)*.68/3.);
      prisms.push([x,k*h/3.,z,width,h/3.,width]);
    }
    const count=14;
    const at=(i,y,delta)=>{const a=2*Math.PI*i/count,w=r*(1.68-y/h*.68)+delta;return [x+w*Math.cos(a),y,z+w*Math.sin(a)]};
    const band=(a,b,delta,colour)=>{
      for(let i=0;i<count;i++){
        const yaw=(i+.5)*2*Math.PI/count;
        const f=.42+.60*Math.max(0,Math.cos(yaw-.74));
        face(at(i,a,delta),at(i+1,a,delta),at(i+1,b,delta),at(i,b,delta),colour,f,.91);
      }
    };
    band(-.1,.79*h,0,0x8f8b84);
    for(let j=0;j<5;j++)band(h*(.79+.042*j),h*(.79+.042*(j+1)),0,j%2?0xaeaca6:0x7f544a);
    for(const t of [.43,.77,.985])band(t*h,t*h+.66,.56,0x444751);
    box(x+r*.7,0,z-r*.75,.31,h+1.37,.3,0x4f5359);
    emit(x,z,h,r*.54);
  }
  for(const [x,z,n,h] of [[-151,-218,2,88],[124,-248,2,73],[254,-121,3,81],[-248,108,2,94],[82,263,2,85],[-138,254,1,66]]) {
    const az=Math.abs(x)>Math.abs(z);
    box(x,-.3,z,az?29:64,21,az?64:29,0x717982);
    box(x+5,20.7,z-1,az?14:45,10,az?45:14,0x7f8185);
    // Intakes and vertical concrete ribs break up the blank sides at fly distance.
    for(let k=-3;k<=3;k++){
      const d=k*8.5;
      const base=Math.sign(az?x:z);
      const at=(side,y,long,w,h,l,c)=>box(x+(az?side*base:long),y,z+(az?long:side*base),az?w:l,h,az?l:w,c);
      at(-14.6,2,d,1.2,18.3,.83,0x92979c);
      for(const level of [8,16.6])at(-14.6,level,d,.5,2.15,7.4,0x434c57);
      if(k%2===0)at(-11.38,20.68,d,4.5,2.42,6.5,0x525b65);
      if(k!==0)at(12.8,0,d,7.83,11.4,7.,0x636771);
    }
    for(let j=0;j<n;j++){
      const delta=(j-(n-1)*.5)*16;
      stack(x+(az?0:delta),z+(az?delta:0),h*(.93+.07*rnd()),1.67+rnd()*.4);
    }
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geom.setIndex(idx);
  const blocks=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:true}));
  // The outer belt is outside the near air-march volume. Integrate a thin
  // ground inversion along this line of sight instead of collapsing every
  // four-hundred-metre structure to the solid horizon color. The geometry's
  // original vertex values retain aperture, face and under-soffit variation.
  blocks.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,weather.uniforms);
    shader.vertexShader='varying vec3 beltP;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n beltP=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=SUNSET_CLOUD_GLSL+'uniform float s09NearAir; varying vec3 beltP;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      #ifdef USE_FOG
      if(s09SunMode>.5) {
        vec3 V=beltP-cameraPosition;
        float travel=length(V);
        vec3 N=normalize(cross(dFdx(beltP),dFdy(beltP)));
        float direct=max(0.,dot(N,s09SunDir))*s09CloudTrans(beltP);
        vec3 surface=outgoingLight*(vec3(.77,.82,.91)+vec3(2.30,1.52,.98)*direct);
        // A forward extinction term for the broad aerosol veil and a
        // thinner metre-registered ice inversion. The local ray-marched air
        // already applies extinction from drift and steam, so do not give
        // the far industrial belt a second whole near-field inversion.
        vec3 ray=V/max(.001,travel);
        // Use exactly the density pass's finite domain. Midpoints smoothly
        // enter the seam instead of treating y=45m or x=167m as a hard plane.
        vec3 inv=mix(vec3(1.),vec3(-1.),lessThan(ray,vec3(0.)))/max(abs(ray),vec3(.00001));
        vec3 a=(vec3(-167.,.12,-167.)-cameraPosition)*inv;
        vec3 b=(vec3(167.,45.,167.)-cameraPosition)*inv;
        vec3 l=min(a,b),r=max(a,b);
        float enter=max(.0,max(max(l.x,l.y),l.z)),outOf=min(travel,min(min(r.x,r.y),r.z));
        float local=max(.0,outOf-enter);
        float eye=max(0.,cameraPosition.y)/54.,point=max(0.,beltP.y)/54.;
        float dh=point-eye;
        float path=abs(dh)<.002?exp(-.5*(eye+point)):(exp(-eye)-exp(-point))/dh;
        float occupied=0.;
        if(s09NearAir>.5&&local>.0001){
          for(int j=0;j<4;j++){
            vec3 p=cameraPosition+ray*(enter+local*(.125+.25*float(j)));
            occupied+=exp(-max(.0,p.y)/54.)*(1.-smoothstep(18.,45.,p.y))*
                      (1.-smoothstep(129.,166.,max(abs(p.x),abs(p.z))))*smoothstep(.12,.7,p.y);
          }
          occupied*=.25*local;
        }
        float tau=.00183*travel+.00341*max(.0,travel*path-.54*occupied);
        float tr=exp(-tau);
        float alignment=pow(max(.0,dot(V,s09SunDir)/max(.01,travel)),6.);
        vec3 air=fogColor+vec3(.025,.017,.010)*alignment*
                       (.27+.73*s09CloudTrans(cameraPosition+.64*V));
        outgoingLight=mix(air,surface,tr);
      }
      #endif
      #include <opaque_fragment>`).replace('#include <fog_fragment>',
      'if(s09SunMode<.5){\n#include <fog_fragment>\n}');
  };
  blocks.material.customProgramCacheKey=()=> 'winter-inversion-split-air-test';
  blocks.name='Промышленный пояс';blocks.raycast=()=>{};group.add(blocks);
  const vapor=new T.BufferGeometry();
  vapor.setAttribute('position',new T.Float32BufferAttribute(locations,3));
  vapor.setAttribute('uv',new T.Float32BufferAttribute(plane,2));
  vapor.setAttribute('aFlow',new T.Float32BufferAttribute(aData,4));vapor.setIndex(smokeIndex);
  const time={value:0};
  const steam=new T.Mesh(vapor,new T.ShaderMaterial({
    uniforms:{uCloud:sky.material.uniforms.uCloud,uTime:time,s09SunMode:weather.uniforms.s09SunMode},
    transparent:true,depthWrite:false,depthTest:true,side:T.FrontSide,
    vertexShader:`
      attribute vec4 aFlow;
      uniform float uTime;
      varying vec4 vFlow;
      varying vec2 vCoord;
      void main(){
        float age=fract(aFlow.x+.039*uTime);
        float size=2.42*aFlow.w+20.*pow(age,.79);
        vec3 pt=position+vec3(-71.*pow(age,1.36),36.*pow(age,.855),-11.*age);
        pt.y+=(aFlow.y-.5)*.57*size;
        pt.x+=(aFlow.z-.5)*.48*size;
        vec4 v=modelViewMatrix*vec4(pt,1.);
        float angle=aFlow.y*6.283-age*.88;
        vec2 dir=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*uv;
        v.xy+=dir*size;
        gl_Position=projectionMatrix*v;
        vFlow=vec4(age,aFlow.y,aFlow.z,-v.z);
        vCoord=uv;
      }`,
    fragmentShader:`
      varying vec4 vFlow;
      varying vec2 vCoord;
      uniform sampler2D uCloud;
      uniform float s09SunMode;
      void main(){
        vec2 uv=vCoord*.19+vFlow.yz+vec2(.0,-.10)*vFlow.x;
        float cloud=texture2D(uCloud,uv).r+.29*texture2D(uCloud,uv*2.6).r;
        float a=(1.-smoothstep(.04,1.,dot(vCoord,vCoord)))*smoothstep(.18,.86,cloud);
        a*=smoothstep(.0,.022,vFlow.x)*(1.-smoothstep(.04,1.,vFlow.x));
        a*=.52*(1.-smoothstep(165.,418.,vFlow.w));
        vec3 c=mix(vec3(.54,.60,.66),vec3(.94,.957,.972),smoothstep(.25,.86,cloud));
        gl_FragColor=vec4(c*mix(vec3(1.),vec3(.33,.37,.43),s09SunMode),a);
        #include <colorspace_fragment>
      }`
  }));
  steam.name='Пар котельной';steam.frustumCulled=false;steam.raycast=()=>{};group.add(steam);
  // These twelve district outlets sit *outside* the near, full-resolution
  // air integration box. One batch bounds swept 3D Gaussians on each jet.
  // The ray integral and its depth are evaluated inside the bounds, not on
  // their faces. No billboard, animated atlas or second camera is involved.
  const cube=[],mouth=[],age=[],faces=[];
  const intervals=22, ageAt=j=>2.7*Math.expm1(2.25*j/intervals);
  // The end of this batch accepts the first and second lips of six
  // construction lots. No draw-range extension in a district without boilers.
  const staticJets=outlets.length;
  for(const v of outlets.concat(Array(12).fill([0,0,0,-.63]))){
    for(let j=intervals-1;j>=0;j--){
      const a=ageAt(j),b=ageAt(j+1),base=cube.length/3;
      for(let i=0;i<8;i++){
        cube.push(i&1?1:-1,i&2?1:-1,i&4?1:-1);
        mouth.push(...v);age.push(.5*(a+b),b-a);
      }
      for(const [a,b,c,d] of [[0,4,6,2],[1,3,7,5],[0,1,5,4],
                              [2,6,7,3],[0,2,3,1],[4,5,7,6]]){
        faces.push(base+a,base+b,base+c,base+a,base+c,base+d);
      }
    }
  }
  const drift=new T.BufferGeometry();
  drift.setAttribute('position',new T.Float32BufferAttribute(cube,3));
  drift.setAttribute('outlet',new T.Float32BufferAttribute(mouth,4));
  drift.setAttribute('flight',new T.Float32BufferAttribute(age,2));
  drift.setIndex(faces);
  const idxPerJet=intervals*36,pointsPerJet=intervals*8,baseIdx=staticJets*idxPerJet;
  const caps=drift.getAttribute('outlet');
  const frustum=new T.Frustum(),pv=new T.Matrix4(),trail=new T.Sphere(new T.Vector3(),26.5);
  const heatU={uHeatDay:time,uHeatDuty:{value:0},uHeatShadow:{value:null},
    uHeatShadowW:{value:sun.shadow.matrix},uHeatMapped:{value:false}};
  // The daytime subrange has a real swept bound. This also keeps the
  // one-pixel shadow priming camera from drawing an empty transparent hull.
  const heatBounds=new T.Sphere();drift.boundingSphere=heatBounds;
  let activeCaps=[];
  weather.setHeatReturns=(mouths,duty)=>{
    heatBounds.makeEmpty();
    activeCaps=mouths;heatU.uHeatDuty.value=duty;
    const base=staticJets*pointsPerJet;
    for(let i=0;i<mouths.length;i++){
      const [x,y,z]=mouths[i];
      trail.center.set(x-9.,y+9.,z-3.5);
      heatBounds.union(trail);
      for(let j=0;j<pointsPerJet;j++)caps.setXYZW(base+i*pointsPerJet+j,x,y,z,-.637);
    }
    if(mouths.length){
      caps.clearUpdateRanges();caps.addUpdateRange(base*4,mouths.length*pointsPerJet*4);
      caps.needsUpdate=true;
    }
  };
  drift.setDrawRange(0,baseIdx);
  const stackVapour=new T.Mesh(drift,new T.ShaderMaterial({
    uniforms:{uCloud:sky.material.uniforms.uCloud,uHorizon:sky.material.uniforms.uHorizon,...weather.uniforms,...heatU},
    transparent:true,depthTest:true,depthWrite:false,toneMapped:false,side:T.BackSide,
    vertexShader:SUNSET_CLOUD_GLSL+`
      attribute vec4 outlet;
      attribute vec2 flight;
      uniform vec3 uHorizon;
      varying vec3 exitP;
      varying vec4 parcel,scatter,flightAge;
      varying float floorY;
      #include <packing>
      uniform sampler2D uHeatShadow;
      uniform mat4 uHeatShadowW;
      uniform float uHeatDay,uHeatDuty;
      uniform bool uHeatMapped;
      // Shorter, smaller source than the outer plant. Integrate each
      // swept Gaussian about the same rising age as the shader's eddies.
      void lotReturn(){
        bool evening=s09SunMode>.5;
        float stamp=evening?s09CloudClock:uHeatDay;
        float t=.5*flight.x;
        float gust=(stamp-t)*.64+dot(outlet.xz,vec2(.629,.527));
        float sigma=-.5*outlet.w+.294*t;
        float spread=sigma*smoothstep(.1,2.3,t);
        vec3 p=outlet.xyz;
        p.xz+=vec2(-1.83,-.72)*(t-2.2*(1.-exp(-t/2.2)));
        p.xz+=vec2(.362,-.932)*spread*(.69*sin(gust)+.35*cos(1.83*gust));
        p.y+=10.2*log(1.+t/2.2)+.31*spread*cos(1.13*gust);
        sigma*=.977+.092*sin(1.51*gust);
        float mass=.263*.5*flight.y/(sigma*sigma)*smoothstep(.014,.376,t)*
                   exp(-.059*t)*(1.-smoothstep(4.3,10.55,t))*uHeatDuty;
        parcel=vec4(p,1./sigma);
        floorY=-outlet.y;
        vec3 vj=vec3(-1.83,0.,-.72)*(1.-exp(-t/2.2));
        vj.y=10.2/(2.2+t);
        flightAge=vec4(vj/dot(vj,vj),t);
        vec3 v=p-cameraPosition;
        float travel=length(v);
        float vis=1.;
        if(uHeatMapped){
          vec4 tmp=uHeatShadowW*vec4(p,1.);
          vec3 shadow=tmp.xyz/tmp.w;
          if(all(greaterThan(shadow,vec3(.002)))&&all(lessThan(shadow,vec3(.998)))){
            float z=unpackRGBAToDepth(texture2D(uHeatShadow,shadow.xy));
            vis=smoothstep(-.0007,.0004,z-shadow.z);
          }
        }
        vec3 sun=evening?s09SunDir:normalize(vec3(.555,.656,.512));
        float phase=.68+.75*pow(max(0.,dot(v,sun)/max(.01,travel)),5.);
        vec3 high=evening?vec3(.487,.354,.246):vec3(.51,.475,.452);
        vec3 low=evening?vec3(.252,.318,.389):vec3(.515,.586,.666);
        vec3 lit=low+high*phase*vis*s09CloudTrans(p);
        float transmission=exp(-travel*(evening?.0048:.0066));
        scatter=vec4(mix(uHorizon,lit,transmission),mass*transmission);
        exitP=p+position*(2.74*sigma);
        gl_Position=projectionMatrix*viewMatrix*vec4(exitP,1.);
      }
      void main(){
        if(outlet.w<0.){lotReturn();return;}
        float t=flight.x;
        float gust=(s09CloudClock-t)*.49+dot(outlet.xz,vec2(.083,.237));
        float rise=14.*log(1.+t/2.2);
        float sigma=.50*outlet.w+.504*t;
        float rolling=sigma*smoothstep(.01,4.,t);
        vec3 p=outlet.xyz;
        p.xz+=vec2(-3.66,-1.44)*(t-2.2*(1.-exp(-t/2.2)));
        p.xz+=vec2(.362,-.932)*rolling*(.62*sin(gust)+.23*cos(1.8*gust));
        p.y+=rise+.40*rolling*cos(1.19*gust);
        sigma*=.97+.094*sin(1.76*gust);
        // Volume dilution and condensation. Logarithmic intervals are short
        // by the throat and lengthen as the flow spreads downwind.
        float mass=2.35*flight.y/(sigma*sigma)*smoothstep(.02,.98,t)*
                   exp(-.022*t)*(1.-smoothstep(13.5,22.7,t));
        parcel=vec4(p,1./sigma);
        floorY=outlet.y;
        vec3 vj=vec3(-3.66,0.,-1.44)*(1.-exp(-t/2.2));
        vj.y=14./(2.2+t);
        flightAge=vec4(vj/dot(vj,vj),t);
        vec3 v=p-cameraPosition;
        float travel=length(v);
        float eye=max(0.,cameraPosition.y)/54.,point=p.y/54.,dh=point-eye;
        float path=abs(dh)<.002?exp(-.5*(eye+point)):(exp(-eye)-exp(-point))/dh;
        float tr=exp(-travel*(.00268+.00508*path));
        float phase=.67+.9*pow(max(.0,dot(v,s09SunDir)/max(.01,travel)),5.);
        vec3 lit=vec3(.337,.388,.456)+vec3(.46,.320,.194)*phase*s09CloudTrans(p);
        scatter=vec4(mix(uHorizon,lit,tr),mass);
        exitP=p+position*(2.74*sigma);
        gl_Position=projectionMatrix*viewMatrix*vec4(exitP,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uCloud;
      uniform vec3 uHorizon,s09SunDir;
      uniform mat4 projectionMatrix;
      uniform float s09CloudClock;
      uniform float s09SunMode,uHeatDay;
      varying vec3 exitP;
      varying vec4 parcel,scatter,flightAge;
      varying float floorY;
      void main(){
        vec3 ray=normalize(exitP-cameraPosition);
        float range=dot(parcel.xyz-cameraPosition,ray);
        vec3 p=cameraPosition+ray*max(.15,range);
        vec3 d=(p-parcel.xyz)*parcel.w;
        float r2=dot(d,d);
        float footprint=max(.012,.66*length(fwidth(p)));
        bool local=floorY<0.;
        float lip=abs(floorY);
        if(r2>7.4 || p.y<lip)discard;
        // Local age along the curved trajectory, continuous across the jet.
        // The pattern rises at the rim before being carried onto the wind.
        float t=max(.0,flightAge.w+dot(p-parcel.xyz,flightAge.xyz));
        float shift=t-2.2*(1.-exp(-t/2.2));
        float climb=p.y-lip-(local?10.2:14.)*log(1.+t/2.2);
        float along=dot(p.xz,vec2(-.932,-.362))-(local?1.968:3.934)*shift;
        float across=dot(p.xz,vec2(.362,-.932));
        float slip=(t-(local&&s09SunMode<.5?uHeatDay:s09CloudClock))*3.96;
        vec2 flow=vec2(slip+.38*climb+.24*along,across+.59*climb-.33*along);
        // A 60-cm flue needs a finer eddy field than an outer
        // stack, filtered in world metres as the camera pulls away.
        float detail=local?1.-smoothstep(.08,.49,footprint):0.;
        if(local) flow*=2.52;
        float lod=log2(footprint*(local?17.2:7.8));
        float broad=textureLod(uCloud,flow/32.,max(.0,lod)).r;
        vec2 twist=vec2(slip-.48*across+.21*along,climb+.59*across)+
                   vec2(-1.62,1.88)*broad;
        if(local)twist*=2.23;
        float mid=textureLod(uCloud,twist/14.,max(.0,lod+1.17)).r;
        float fine=textureLod(uCloud,(flow+.56*twist)/6.,max(.0,lod+2.62)).r;
        float lump=mix(.06,2.13,smoothstep(.311,.675,.41*broad+.37*mid+.22*fine));
        if(local){
          float roll=.31*broad+.44*mid+.25*fine;
          float shift=dot(d.xz,vec2(.362,-.932))*(mid-.5)+(fine-.5)*d.y*.54;
          float shear=clamp(shift,-.67,.67)*smoothstep(.03,1.3,p.y-lip);
          lump=mix(.96,mix(.116,2.012,smoothstep(.30,.704,roll)),.49+.51*detail);
          lump*=exp(1.24*shear*detail);
        }
        float axis=dot(d,local&&s09SunMode<.5?normalize(vec3(.555,.656,.512)):s09SunDir);
        float optical=exp(-.5*max(.0,r2-axis*axis))*(.5-.5*axis*inversesqrt(1.+axis*axis));
        float bounce=.74+.38*smoothstep(-.89,1.21,d.y)-.32*optical;
        vec3 tint=mix(uHorizon,scatter.rgb,bounce);
        float front=.5+.5*range*inversesqrt(range*range+1.2/(parcel.w*parcel.w));
        float depth=front*scatter.w*lump*exp(-.5*r2)*(1.-smoothstep(5.25,7.4,r2))
                    *smoothstep(.02,local?.51:1.18,p.y-lip);
        vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_FragDepth=.5+.5*(clip.z/clip.w);
        gl_FragColor=vec4(tint,1.-exp(-depth));
        #include <colorspace_fragment>
      }`
  }));
  let regularStart=0,regularCount=baseIdx;
  stackVapour.onBeforeRender=(renderer,scene,cam,geometry,material)=>{
    // Prelight and depth-only passes deliberately replace the material:
    // the bounding hulls must never become opaque cubes in these passes.
    if(material!==stackVapour.material){
      drift.setDrawRange(0,weather.active?baseIdx:0);return;
    }
    drift.setDrawRange(regularStart,regularCount);
    const map=sun.shadow.map?.texture;
    heatU.uHeatShadow.value=map||null;
    heatU.uHeatMapped.value=!!map;
  };
  stackVapour.name='Конденсат · дальние трубы';
  stackVapour.frustumCulled=false; stackVapour.renderOrder=-3;
  stackVapour.raycast=()=>{};group.add(stackVapour);
  // No second mesh or shadow pass. Rasterize the *existing* outer prisms
  // once in ground metres. Direct visibility and diffuse sky obstruction
  // remain separate, so a passing cloud really does soften the shadow.
  let groundReceiver=null;
  const outfield={value:null};
  const bindGround=()=>{
    const material=scene.getObjectByName('Permafrost')?.material;
    if(!material||material===groundReceiver)return;
    groundReceiver=material;
    const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'|outfield';
    material.onBeforeCompile=function(shader,r){
      previous.call(this,shader,r);
      shader.uniforms.s09Outfield=outfield;
      shader.fragmentShader='uniform sampler2D s09Outfield;\n'+shader.fragmentShader.replace(
        '#include <aomap_fragment>',`
        #include <aomap_fragment>
        if(s09SunMode>.5 && !isOrthographic){
          vec2 p=vWinterP.xz;
          float radius=max(abs(p.x),abs(p.y));
          float edge=smoothstep(192.,214.,radius)*(1.-smoothstep(384.,414.,radius));
          vec2 occ=texture2D(s09Outfield,p/832.+.5).rg;
          reflectedLight.directDiffuse*=1.-.912*edge*occ.g;
          reflectedLight.indirectDiffuse*=1.-.67*edge*occ.r;
        }
        `);
    };
    material.needsUpdate=true;
  };
  group.visible=false;
  const horizon=(t,cam)=>{
    if(weather.active && cam.isPerspectiveCamera && !outfield.value)
      outfield.value=outerFootprints(T,prisms,weather.direction);
    group.visible=!!cam.isPerspectiveCamera;time.value=t||0;
    // Camera outside the plume frusta: revert to the original draw interval.
    let heated=false;
    if(cam.isPerspectiveCamera&&activeCaps.length){
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      for(const [x,y,z] of activeCaps){
        trail.center.set(x-9.,y+9.,z-3.5);
        if(frustum.intersectsSphere(trail)){heated=true;break}
      }
    }
    const end=heated?activeCaps.length*idxPerJet:0;
    regularStart=weather.active?0:baseIdx;
    regularCount=end+(weather.active?baseIdx:0);
    drift.setDrawRange(regularStart,regularCount);
    stackVapour.frustumCulled=!weather.active;
    stackVapour.visible=weather.active||heated;
    steam.visible=!weather.active;
    if(weather.active)blocks.material.color.setRGB(.31,.36,.43);
    else blocks.material.color.setRGB(1,1,1);
  };
  horizon.bindGround=bindGround;
  return horizon;
}

function buildRelief(T,scene,renderer,compact,sun,getShutterOpen,weather,ctx) {
  // sRGB8 preserves dark values; actual lighting and AO operate in linear space.
  const size=new T.Vector2();
  const view=new T.WebGLRenderTarget(2,2,{
    colorSpace:T.SRGBColorSpace,
    depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType),
    samples:compact?0:Math.min(4,renderer.capabilities.maxSamples||0)
  });
  const air=createCinematicAir(T,{renderer,sun,opaqueDepth:view.depthTexture,compact,getShutterOpen,weather});
  // Off mode keeps the original MSAA/sRGB target exactly. FP16 is lazy and
  // only selected when the adapter can actually render into HalfFloat.
  air.state.hdrSupported=renderer.extensions.has('EXT_color_buffer_float');
  air.state.hdr=true;
  const gl=renderer.getContext();
  let hdr=null;
  function hdrTarget(w,h){
    if(!hdr){
      let samples=0;
      if(!compact&&renderer.capabilities.maxSamples>0){
        const counts=gl.getInternalformatParameter?.(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
        const usable=counts&&typeof counts[Symbol.iterator]==='function' ? [...counts].filter(n=>n>0&&n<=4) : [];
        samples=Math.max(0,...usable);
      }
      hdr=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,colorSpace:T.LinearSRGBColorSpace,
        depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType),samples});
      hdr.texture.name='Foundry · cinematic linear scene';
    }
    hdr.setSize(w,h);
    return hdr;
  }
  const ao=new T.WebGLRenderTarget(2,2,{depthBuffer:false,stencilBuffer:false});
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const screen=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const config={vertexShader:POST_VERT,depthWrite:false,depthTest:false,toneMapped:false};
  const aoShader=new T.ShaderMaterial({...config,fragmentShader:POST_AO,uniforms:{
    zBuffer:{value:view.depthTexture},stepUV:{value:new T.Vector2()},nearFar:{value:new T.Vector2()},
    projScale:{value:new T.Vector2()},planView:{value:false},nTap:{value:16},
    roomBlend:{value:0},cameraToWorld:{value:new T.Matrix4()}
  }});
  const fx=new T.ShaderMaterial({...config,fragmentShader:POST_COMPOSITE,uniforms:{
    beauty:{value:view.texture},winterAO:{value:ao.texture},aoStep:{value:new T.Vector2()},planView:{value:false},roomBlend:{value:0},cFilmHDR:{value:false},cFilmAA:{value:false},cTemporal:{value:false},cFilmPixel:{value:new T.Vector2()},...air.composite
  }});
  const quad=new T.Mesh(geom,aoShader);quad.frustumCulled=false;screen.add(quad);
  const u=aoShader.uniforms,f=fx.uniforms;
  const resolve=ctx.taa=makeResolve(ctx,config);
  function render(cam,moving=false,roomBlend=0){
    renderer.getDrawingBufferSize(size);
    const w=size.x,h=size.y;
    if(!w||!h)return;
    const linear=air.state.active&&air.state.hdrSupported&&air.state.hdr;
    const activeView=linear ? hdrTarget(w,h) : view;
    if(!linear){view.setSize(w,h);if(hdr){hdr.dispose();hdr=null;}}else if(view.width!==2||view.height!==2)view.setSize(2,2);
    u.zBuffer.value=activeView.depthTexture;f.beauty.value=activeView.texture;f.cFilmHDR.value=linear;
    f.cFilmAA.value=linear&&activeView.samples===0;f.cFilmPixel.value.set(1/w,1/h);
    // More directions when still, with subpixel silhouettes retained by MSAA.
    const fraction=compact?.54:w*h>2450000?.69:.81;
    const aW=Math.max(1,Math.round(w*fraction)),aH=Math.max(1,Math.round(h*fraction));
    ao.setSize(aW,aH);
    // Keep the historical overview pixel profile. Eye views use the same
    // sample set in motion and when still, avoiding a change in contrast when
    // the mouse stops. The optional colour resolve does not feed this AO.
    u.nTap.value=cam.isOrthographicCamera?(compact?(moving?8:12):(moving?12:24)):(compact?10:16);
    u.cameraToWorld.value.copy(cam.matrixWorld);
    u.roomBlend.value=f.roomBlend.value=cam.isOrthographicCamera?0:roomBlend;
    u.planView.value=f.planView.value=!!cam.isOrthographicCamera;
    u.nearFar.value.set(cam.near,cam.far);
    u.projScale.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5]);
    u.stepUV.value.set(1/w,1/h);
    f.aoStep.value.set(1/aW,1/aH);
    const temporal=resolve.begin(cam,activeView,w,h,linear);
    const nearAir=weather.uniforms.s09NearAir;
    try{
      renderer.setRenderTarget(activeView);
      try{
        nearAir.value=air.state.active&&!!sun.shadow.map?.texture&&!cam.isOrthographicCamera?1:0;
        renderer.render(scene,cam);
      }finally{
        // Only the primary beauty draw is composited with this near volume.
        // Before the next frame, planar mirrors and shadow/probe draws must
        // see the full atmospheric path with this correction disabled.
        nearAir.value=0;
      }
      air.draw(cam,w,h,activeView.depthTexture);
    }finally{if(temporal)resolve.restore(cam);}
    quad.material=aoShader;renderer.setRenderTarget(ao);renderer.render(screen,ortho);
    f.cTemporal.value=temporal;
    quad.material=fx;renderer.setRenderTarget(temporal?resolve.display:null);renderer.render(screen,ortho);
    if(temporal)resolve.resolve(screen,ortho,quad);
  };
  return {render,air:air.state};
}

export function buildLighting(ctx) {
  const {THREE:T,scene,renderer,camera,getShutterOpen}=ctx;
  const horizon = new T.Color(0xcdd4de), weather=createSunsetWeather(T);
  ctx.sunsetWeather=weather;
  weather.uniforms.s09NearAir={value:0};
  scene.background = horizon;
  const fog = scene.fog = new T.Fog(horizon, 14, 336);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  const compact = (typeof window !== 'undefined' && window.matchMedia('(pointer:coarse)').matches) || (typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 4);
  const hardware = !!renderer.isWebGLRenderer && !renderer.isSoftwareRenderer;
  const side = Math.min(renderer.capabilities?.maxTextureSize || 2048, compact ? 2048 : 4096);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const sunDir = new T.Vector3(.555,.656,.512).normalize();
  const sun = new T.DirectionalLight(0xffeed9, 2.87);
  sun.name = 'Солнце · 41°';
  sun.target.position.set(0,25,0);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 295);
  sun.castShadow = true;
  sun.shadow.mapSize.set(side,side);
  Object.assign(sun.shadow.camera, { near: 52, far: 504, left:-165, right:165, top:139, bottom:-139 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.000085;
  sun.shadow.normalBias = .0;
  sun.shadow.radius = 1.7;
  const ambient = new T.HemisphereLight(0xdceaff,0x818186,1.96);
  ambient.name = 'Небо и снег';
  scene.add(sun.target,sun,ambient);
  const sky=hardware ? buildSky(T,scene,sunDir,horizon,weather) : null;
  if(sky && !compact && typeof location!=='undefined' && new URLSearchParams(location.search).get('max')==='1'){
    sky.material.defines.S09_SKY_FINE=1;
  }
  if(sky&&!compact)weather.dome=makeSkyDome(T,renderer,weather,horizon,!!sky.material.defines.S09_SKY_FINE);
  const horizonMotion=sky?backfield(T,scene,sky,weather,sun):null;
  const bakeExposure=hardware ? skyExposureBake(T,scene,renderer,compact,weather) : null;
  // The camera looks down from an arbitrary orthographic working distance.
  // Keep atmospheric depth tied to the city centre, not that arbitrary offset.
  const centre = new T.Vector3(0,29,0), along = new T.Vector3(), delta = new T.Vector3();
  function update(dt,elapsed,cam = camera) {
    weather.update(ctx.sunset?.time??elapsed);
    // Preserve static weather in bright daytime as well as in late light.
    const dayTime=ctx.reducedMotion?0:elapsed||0;
    if(fx)fx.air.time=weather.active?(weather.time??ctx.sunset?.time??elapsed??0):dayTime;
    if (!cam || !cam.position) cam = camera;
    if (!cam) return;
    if(sky)sky.visible=!!cam.isPerspectiveCamera;
    weather.dome?.update(cam);
    horizonMotion?.(dayTime,cam);
    if (cam.isOrthographicCamera) {
      cam.getWorldDirection(along);
      const d = delta.copy(centre).sub(cam.position).dot(along);
      fog.near = d - 27; fog.far = d + 417;
    } else { fog.near = weather.active?92:24; fog.far = weather.active?353:390; }
  }
  function bake() {
    // Cached full-scene map. Re-run only after changing the static infrastructure.
    horizonMotion?.bindGround();
    bakeExposure?.();
    renderer.shadowMap.needsUpdate = true;
  }
  renderer.shadowMap.needsUpdate = true;
  const fx=hardware?buildRelief(T,scene,renderer,compact,sun,getShutterOpen,weather,ctx):null;
  update(0,0,camera);
  let cinematic=false;
  function syncAir(){if(fx)fx.air.active=cinematic||weather.active;}
  function setCinematic(on,quality=1) {cinematic=!!on;if(fx){syncAir();fx.air.quality=quality;}}
  // Re-scan only the lower contact map. Keep the main sun, camera, door,
  // static exposure map and progressing cloud field untouched.
  function setDetail(fine){
    if(!hardware||compact||!sky)return false;
    bakeExposure?.(!!fine);
    if(fine)sky.material.defines.S09_SKY_FINE=1;
    else delete sky.material.defines.S09_SKY_FINE;
    sky.material.needsUpdate=true;
    weather.dome?.detail?.(!!fine);
    if(fx)fx.air.quality=fine?2:1;
    ctx.lightRevision=(ctx.lightRevision||0)+1;
    return true;
  }
  function setSunset(on,options){
    const was=weather.active;
    weather.set(on,{shadows:ctx.sunset?.shadows!==false,...options});
    syncAir();
    if(was===weather.active)return;
    sun.position.copy(sun.target.position).addScaledVector(on?weather.direction:sunDir,295);
    sun.color.setHex(on ? 0xffddba:0xffeed9);sun.intensity=on?3.39:2.87;
    ambient.color.setHex(on?0xd6e0e9:0xdceaff);
    ambient.groundColor.setHex(on?0xa2aab4:0x818186);
    // Legacy, non-surveyed receivers approximate the broader low winter sky.
    // Surveyed concrete/metal override this approximation with the live dome.
    ambient.intensity=on?2.54:1.96;
    horizon.setHex(on?0x9ba9b4:0xcdd4de);fog.color.copy(horizon);
    renderer.shadowMap.needsUpdate=true;
  }
  return {sun,ambient,update,bake,render:fx?.render??null,setCinematic,
    setDetail:hardware&&!compact?setDetail:undefined,setSunset:hardware?setSunset:undefined,sunsetState:weather,cinemaState:fx?.air??null};
}
export default buildLighting;
