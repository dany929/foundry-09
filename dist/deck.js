import {createDeckMirror,WET_MIRROR_PARS,WET_MIRROR_BODY} from './deck-mirror.js';
import {deckBrine} from './deck-brine-field.js';
import {BRIDGE,BRIDGE_FRAME_GLSL,bridgeDeckY,bridgeX,bridgeLocalX} from './bridge-registration.js';
import {bridge,court,grit} from './deck-maps.js';
import {gatewayCast,gatewayHydro} from './deck-gateway-sparse.js';
// World-space road atlas. Coarse grain and tire wear are fixed to the slabs;
// the sheen and the rough silhouette of the salt ridges respond to the eye.
export default function buildDeck(ctx) {
 const {THREE:T,scene,renderer,compact}=ctx;
 const mesh=scene.getObjectByName('Citadel / paving');
 if(!mesh) throw new Error('Paving registration missing');
 const realCast=new URLSearchParams(globalThis.location?.search||'').get('deckcast')!=='0';
 let ridgeBridge=null,ridgeCourt=null;
 if(renderer.isWebGLRenderer){
  const loader=new T.TextureLoader();
  const brine=loader.load(realCast?gatewayHydro:deckBrine);
  brine.colorSpace=T.NoColorSpace;brine.anisotropy=compact?2:8;
  brine.name='Via 09 / retained brine · damp mortar · unit value';
  const reflection=ctx.deckMirror=createDeckMirror(ctx,mesh);
  const viaduct=loader.load(realCast?gatewayCast:bridge),yard=loader.load(court),salt=loader.load(grit);
  ridgeBridge=viaduct;ridgeCourt=yard;
  for(const tex of [viaduct,yard]){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?4:8}
  salt.wrapS=salt.wrapT=T.RepeatWrapping;salt.anisotropy=compact?2:4;
  const pos=mesh.geometry.attributes.position,uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){uv[i*2]=(pos.getZ(i)>=BRIDGE.headZ?bridgeLocalX(pos.getX(i),pos.getZ(i)):pos.getX(i))*.292;uv[i*2+1]=pos.getZ(i)*.292}
  mesh.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  const mat=mesh.material;mat.bumpMap=salt;mat.bumpScale=.0024;
  mat.defines={...mat.defines,APPROACH_DECK:1};mat.roughness=.78;mat.metalness=.013;
  mat.customProgramCacheKey=()=> 'concrete-bridge-009-'+(reflection?'live':'static')+(realCast?'-pour-cast3':'');
  mat.onBeforeCompile=shader=>{
   shader.uniforms.viaduct={value:viaduct};shader.uniforms.yard={value:yard};
   shader.uniforms.d09Hydro={value:brine};
   shader.uniforms.d09Feature=ctx.cinemaState?.strength??{value:0};
   if(reflection)Object.assign(shader.uniforms,reflection.uniforms);
   shader.vertexShader='varying vec3 ways;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    ways=vec3(position.x,position.z,normal.y);
   `);
   shader.fragmentShader=(realCast?'#define F09_POUR_CAST 1\n':'')+(reflection?WET_MIRROR_PARS:'')+BRIDGE_FRAME_GLSL+'uniform float d09Feature;uniform sampler2D d09Hydro;varying vec3 ways;uniform sampler2D viaduct;uniform sampler2D yard;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 way=ways.xy;
    if(way.y>=f09DeckStations.x)way.x-=f09DeckCenter;
    float isDeck=smoothstep(.67,.82,ways.z);
    vec2 bridgeUV=(way-vec2(-8.5,148.5))/vec2(17.,-114.);
    vec2 courtUV=(way-vec2(-42.,37.5))/vec2(84.,-63.);
    vec3 cement=way.y>=36. ? texture2D(viaduct,bridgeUV).rgb : texture2D(yard,courtUV).rgb;
    vec3 d09Water=texture2D(d09Hydro,vec2((way.x+8.)/16.,(115.-way.y)/79.)).rgb;
    float roadLight=cement.g;
    float concreteFine=texture2D(bumpMap,way*.292).r-.5;
    float concreteChip=texture2D(bumpMap,way*.872+vec2(.48,.79)).r-.5;
    float concreteSpall=texture2D(bumpMap,way*.071).r-.5;
    float frost=smoothstep(.43,.66,roadLight);
    float deice=1.-smoothstep(.18,.33,roadLight+concreteSpall*.14+concreteChip*.085);
    cement*=1.+(concreteFine*.48+concreteChip*.23+concreteSpall*.17)*(1.-frost*.53);
    // Reference-matched concrete, not exposure. Paired horizontal normals
    // under the unchanged day key showed a 2.4–2.8x linear deck shortfall.
    // The courtyard uses a separate material target. Keep physically plausible
    // peak reflectance without crushing broad dry/wet albedo variation.
    float nearApproach=smoothstep(63.,89.,way.y);
    vec3 baseLift=way.y>=36.
      ? mix(vec3(3.19,3.35,3.57),vec3(2.83,3.01,3.19),nearApproach)
      : vec3(1.23,1.24,1.15);
    // Keep the cast concrete's diffuse reflectance independent of the sun.
    // Water retention below supplies localized absorption, roughness and
    // reflected radiance without turning all clear slabs into asphalt.
    vec3 lightBase=cement*baseLift;
    cement=lightBase/(1.+max(lightBase-.49,vec3(0.))*.43);
    // Bandlimit millimetre-high construction joints analytically. Raised
    // coplanar strips used to survive as single pulsing pixels at grazing views.
    float jointStep=79./19.;
    float jointSource=way.y-36.;
    float rawFoot=max(.002,fwidth(jointSource));
    float jointIndex=floor(jointSource/jointStep+.5);
    float jointDist=jointSource-jointIndex*jointStep;
    float jointWidth=mix(.036,.065,step(mod(jointIndex,4.),.2));
    float foot=min(rawFoot,jointStep);
    float cover=max(0.,min(jointDist+.5*foot,.5*jointWidth)-max(jointDist-.5*foot,-.5*jointWidth))/foot;
    float coverage=mix(cover,jointWidth/jointStep,smoothstep(.42*jointStep,jointStep,rawFoot))
      *step(36.0001,way.y)*step(way.y,114.9999);
    #ifdef F09_POUR_CAST
      // Broad registered pours. 74 is the retained mid-span bearing;
      // remaining stations are read approximately from the supplied source
      // reprojected onto the straight as-built plane, not an image diagonal.
      float pourLane=(1.-smoothstep(6.08,6.38,abs(way.x)))*step(36.1,way.y)*step(114.85,way.y);
      const float centers[5]=float[5](43.13,58.21,74.00,91.94,108.55);
      const float widths[5]=float[5](.053,.067,.083,.057,.058);
      float pourJoint=0.,pourWet=0.,pourLip=0.;
      for(int k=0;k<5;k++){
        float d=way.y-centers[k]+.010*concreteFine+.021*concreteChip;
        float hw=widths[k]*(.5+.148*concreteChip);
        float j=max(0.,min(d+.5*rawFoot,hw)-max(d-.5*rawFoot,-hw))/rawFoot;
        float lee=.119+.061*concreteSpall+.034*concreteFine;
        float shoulder=max(0.,min(d+.5*rawFoot,lee)-max(d-.5*rawFoot,-.129))/rawFoot;
        pourJoint=max(pourJoint,j*(1.-.18*smoothstep(.23,.82,concreteFine+.49)));
        pourWet=max(pourWet,shoulder*(.76+.28*concreteFine));
        // Signed lip normals give the old physical saw kerf two faces,
        // reacting to grazing direct sky rather than a pale painted grid.
        float v=.015+.20*max(.008,rawFoot);
        float toward=smoothstep(-hw-v,-hw+v,d)*(1.-smoothstep(-hw+.023-v,-hw+.023+v,d));
        float away=smoothstep(hw-.023-v,hw-.023+v,d)*(1.-smoothstep(hw-v,hw+v,d));
        pourLip+=(toward-away)*min(1.,.037/max(.017,rawFoot));
      }
      vec3 finished=(1.-vec3(.072,.079,.081)*pourWet)*(1.-vec3(.38,.40,.41)*pourJoint);
      cement*=mix(mix(vec3(1.),vec3(.66,.64,.61),coverage),finished,pourLane);
    #else
      cement*=mix(vec3(1.),vec3(.66,.64,.61),coverage);
    #endif

    // Residual flooded depth, damp porous margin, individual slab variation
    // are solved in the same local metres as the real paving. At a glancing
    // angle filter the sub-centimetre joints with pixel coverage, not decals.
    float d09Section=smoothstep(36.,36.26,way.y)*(1.-smoothstep(114.58,115.,way.y))*isDeck*d09Feature;
    d09Section*=mix(.29,1.,s09SunMode);
    float d09Scale=1.-smoothstep(6.42,7.53,abs(way.x));
    float d09Dark=(1.-smoothstep(.36,.69,roadLight))*d09Section*d09Scale;
    float d09Damp=clamp(d09Water.g*1.11+.59*deice,0.,1.)*d09Dark;
    float d09Pool=smoothstep(.058,.64,d09Water.r+.046*concreteSpall)*d09Dark;
    float d09Pore=clamp(d09Water.b-.495,-.5,.5);
    vec2 d09Slab=vec2(way.x*.75,jointSource/(.5*jointStep));
    vec2 d09Foot=clamp(fwidth(d09Slab),vec2(.0002),vec2(1.));
    vec2 d09Dist=abs(fract(d09Slab+.5)-.5);
    vec2 d09Size=vec2(.0067,.0037);
    vec2 d09Fill=clamp((.5*d09Foot+.5*d09Size-d09Dist)/d09Foot,vec2(0.),min(vec2(1.),d09Size/d09Foot));
    float d09Join=max(d09Fill.x,d09Fill.y*(1.-coverage));
    float d09Score=clamp(d09Join*d09Section,0.,1.);
    #ifdef F09_POUR_CAST
      // Legacy B channel and score strokes were encoding a regular tile
      // grid into the exposed cast. Keep actual R+G water/absorption and
      // Fresnel response, only substitute continuous original aggregate.
      d09Pore=mix(d09Pore, .39*concreteSpall+.28*concreteFine+.17*concreteChip,pourLane);
      d09Score=mix(d09Score,.073*pourJoint*d09Section,pourLane);
    #endif
    cement*=1.+.230*d09Pore*d09Section;
    cement*=1.-.55*d09Score;
    cement*=1.-vec3(.242,.207,.175)*d09Damp-vec3(.279,.239,.224)*d09Pool;
    d09Pool*=1.-d09Score*.96;


    diffuseColor.rgb=mix(diffuseColor.rgb,cement,isDeck*smoothstep(.0001,.006,roadLight));
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.77+.24*concreteFine+.17*concreteChip+.13*frost-.42*deice,.235,.96);
    roughnessFactor=mix(roughnessFactor,.36+.068*concreteSpall,d09Damp*.66);
    roughnessFactor=mix(roughnessFactor,.132+.056*concreteChip,d09Pool*.93);
    #ifdef F09_POUR_CAST
      roughnessFactor=mix(roughnessFactor,.55+.05*concreteFine,(.38*pourWet+.57*pourJoint)*pourLane*(1.-d09Pool));
    #endif
   `).replace('#include <normal_fragment_maps>',`
    vec3 d09Flat=normal;
    #include <normal_fragment_maps>
    normal=normalize(mix(normal,d09Flat,d09Pool*.78));
    #ifdef F09_POUR_CAST
      normal=normalize(normal+mat3(viewMatrix)*vec3(0.,0.,.124*pourLip*pourLane));
    #endif
   `);
   if(reflection)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',WET_MIRROR_BODY+'\n#include <opaque_fragment>');
  };
 }
 // Hard-packed, wind-cut shoulder. Real elevations, including the exact
 // slope break at z=115. Contact follows the curb and both chamfered shoes.
 // Keep the clear span open. Nothing painted in view space or time-varying.
 const xyz=[],rgb=[],uvs=[],saltEdge=[],idx=[],base=new T.Color(0xe4e5e6);
 const clip=x=>Math.min(1,Math.max(0,x)), sm=(a,b,x)=>{const t=clip((x-a)/(b-a));return t*t*(3-2*t)};
 const h=i=>{
   let x=Math.imul(i,0x5f3a0817);
   x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
   return ((x^(x>>>16))>>>0)/4294967296-.5;
 };
 const n=u=>{const i=Math.floor(u),t=sm(i,i+1,u);return (1-t)*h(i)+t*h(i+1)};
 const low=compact||!renderer.isWebGLRenderer;
 const profile=low?[0,.19,.53,.83,1.04]:[0,.08,.22,.39,.59,.76,.89,1.04];
 const K=profile.length,step=low ? .35 : .194;
 function berm(nodes,phase,s,offset=null){
   // Positive tangent crossed with outer normal points up; adjacent sections
   // share their vertices, even at the clipped corners of the concrete toes.
   const path=[];
   let len=0;
   for(let q=1;q<nodes.length;q++){
     const [a,b]=nodes[q-1],[c,d]=nodes[q],L=Math.hypot(c-a,d-b),N=Math.ceil(L/step);
     for(let i=0;i<N;i++)path.push([a+(c-a)*i/N,b+(d-b)*i/N,len+L*i/N]);
     len+=L;
   }
   path.push([...nodes.at(-1),len]);
   for(let i=0;i<path.length;i++){
    const [x,z,t]=path[i],u=phase+t, p=path[Math.max(0,i-1)],q=path[Math.min(i+1,path.length-1)];
    const tx=q[0]-p[0],tz=q[1]-p[1],inv=1/Math.hypot(tx,tz),nx=offset ? offset[0] : tz*inv,nz=offset ? offset[1] : -tx*inv;
    const broad=n(u*.127),flute=n(u*.418+71),chips=n(u*1.52-43),knots=n(u*3.23+146);
    const exposed=sm(51,96,z),banks=s<0?1.44:1.00;
    const around=(v,d)=>sm(d,.05,Math.abs(z-v));
    const lobe=s<0 ? .46*around(44.1,2.8)+.72*around(53.8,3.6)+.38*around(67.5,4.9)+.44*around(78.2,1.9)
                :.67*around(43.8,2.7)+.44*around(61.6,4.5)+.31*around(72.3,3.0);
    const width0=s ? .43+banks*exposed+.45*broad+.32*flute+.30*chips+.25*knots+lobe
                   : (offset ? .891 : .48)+.38*broad+.36*flute+.22*chips+.087*knots;
    const pitch=BRIDGE.lampPitch;
    const lens=BRIDGE.lampZ0+pitch*Math.min(BRIDGE.lampsPerSide-1,Math.max(0,Math.round((z-BRIDGE.lampZ0)/pitch)));
    const socket=s?sm(.96,.27,Math.abs(z-lens)):0;
    // Mechanically scraped spans and friable crust are different. In the
    // windward lanes the residue vanishes through the actual deck plane.
    // Curb + lamp sockets retain local pockets, never imply parallel strips.
    const lee=.5+.5*(-.932*nx-.362*nz);
    const blower=.67*n(u*.094-19)+.33*n(u*.28+17);
    const lane=.57*n(u*.173+3)+.29*n(u*.567-85)+.14*flute;
    const wiped=sm(.095,.48,Math.abs(blower-.21*lane));
    const retention=s?clip(.46+.76*lane-.52*wiped+.29*lee+.30*exposed+.38*socket+.35*lobe):1;
    const w=s?Math.max(.067,Math.min(1.85,width0*(.12+.88*retention)))
            :Math.max(.14,Math.min(1.96,width0));
    const lip=sm(0,.57,t)*sm(0,.63,len-t),lift=s?Math.min(.192,.029+.102*w)*sm(.11,.66,retention)
                                                       :offset?Math.min(.164,.072+.092*w):.085+.15*w;
    const edgeHeight=lift*lip*(.975+.19*flute+.137*chips+.079*knots);
    const ground=s?bridgeDeckY(z):BRIDGE.levelY;
    const b0=xyz.length/3;
    for(let j=0;j<K;j++){
     const v=profile[j], breakUp=h(739*i+83*j+(phase|0));
     const d=w*(v+.067*breakUp*Math.sin(v*2.9));
     const px=x+d*nx,pz=z+d*nz;
     const fall=(.84+.15*sm(0,.21,v))*(1-sm(.13,.999,v));
     const ax=Math.abs(px);
     const kerf=Math.min(Math.abs(6.68-ax),Math.abs(6.86-ax),Math.abs(7.32-ax));
     const rims=s&&pz<BRIDGE.rampZ ? .016*sm(.32,.06,kerf)*sm(.19,.77,retention):0;
     const dy=edgeHeight*fall*(1+.16*breakUp+.109*n(u*.80+v*6)-.19*socket)+rims*sm(1.025,.76,v)*lip;
     const scourShade=s?(.76+.24*sm(.20,.82,retention)):1;
     const colour=(.783+.23*sm(.02,.27,v)-.17*sm(.60,.98,v))*(1+.147*breakUp+.105*flute+.077*knots)*scourShade;
     xyz.push(s?bridgeX(px,pz):px,ground-.014+dy,pz);
     saltEdge.push(v);uvs.push(px*.36,pz*.36);rgb.push(base.r*colour,base.g*colour,base.b*colour);
     if(i&&j){
       const a=b0-K+j-1;
       idx.push(a,a+K,a+1,a+1,a+K,a+K+1);
     }
    }
   }
 }
 berm([[-7.708,36],[-7.708,115],[-7.708,147.5]],41,-1);
 berm([[7.708,147.5],[7.708,115],[7.708,36]],172,1);
 for(const x of [-8.94,8.94]){
   const a=2.173,b=1.904,p=28.03,q=28.32,r=32.84,t=33.143;
   berm([[x+b,p],[x+a,q],[x+a,r],[x+b,t],[x-b,t],[x-a,r],[x-a,q],[x-b,p]],x<0?296:501,0);
 }
 // Wind scour along the service benches. Follow the surveyed batter,
 // threading the snow underneath the bottom return, never the walk plane.
 const bank=[[1.155,-4.185],[3.326,-3.671],[3.852,-3.566],[5.848,-3.383],[7.427,-3.258],
   [8.374,-2.819],[9.371,-2.712],[11.93,-2.618],[12.407,-2.546],[13.86,-2.442],
   [15.94,-2.193],[17.497,-2.461]];
 const line=Math.hypot(14.6,12.4);
 berm(bank.reverse().map(([u,v])=>[14+(14.6*u+12.4*(v-.024))/line,36+(-12.4*u+14.6*(v-.024))/line]),1054,0,[12.4/line,14.6/line]);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(idx);geo.computeVertexNormals();
 const pigment=low?new T.MeshLambertMaterial({vertexColors:true})
    :new T.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0,bumpMap:mesh.material.bumpMap,bumpScale:.011});
 if(!low&&pigment.bumpMap){
   // The paving does NOT finish at the color atlas. Its vertex-color
   // chunk multiplies that atlas by the surveyed slab's tint, so sampling
   // the atlas alone was still a bright polygon against the receiving road.
   // Evaluate the actual terraced/tilted receiver once at setup. A small
   // XZ grid prunes triangle searches; no raycast or allocation in frames.
   const floorGeo=mesh.geometry,px=floorGeo.attributes.position,nm=floorGeo.attributes.normal,cs=floorGeo.attributes.color,ix=floorGeo.index;
   const nIndex=ix?ix.count:px.count, bucket=new Map(),key=(x,z)=>(x+128)+(z+128)*256;
   const at=k=>ix?ix.getX(k):k;
   for(let k=0;k<nIndex;k+=3){
     const a=at(k),b=at(k+1),c=at(k+2);
     if(!cs || Math.min(nm.getY(a),nm.getY(b),nm.getY(c))<.68)continue;
     const x=px.getX(a),z=px.getZ(a),dx=px.getX(b)-x,dz=px.getZ(b)-z,ex=px.getX(c)-x,ez=px.getZ(c)-z,det=dx*ez-dz*ex;
     if(Math.abs(det)<1.e-8)continue;
     const tri={a,b,c,x,z,dx,dz,ex,ez,d:1/det};
     for(let u=Math.floor(Math.min(x,x+dx,x+ex)/4);u<=Math.floor(Math.max(x,x+dx,x+ex)/4);u++)
      for(let v=Math.floor(Math.min(z,z+dz,z+ez)/4);v<=Math.floor(Math.max(z,z+dz,z+ez)/4);v++){
       let id=key(u,v);if(!bucket.has(id))bucket.set(id,[]);bucket.get(id).push(tri);
      }
   }
   const groundTint=new Float32Array(xyz.length).fill(1);
   for(let j=0;j<xyz.length;j+=3){
     const x=xyz[j],z=xyz[j+2],y=z>=36?bridgeDeckY(z):BRIDGE.levelY;
     const ls=bucket.get(key(Math.floor(x/4),Math.floor(z/4)));if(!ls)continue;
     let error=.17;
     for(const t of ls){
       let i=( (x-t.x)*t.ez-(z-t.z)*t.ex)*t.d, h=( (z-t.z)*t.dx-(x-t.x)*t.dz)*t.d,l=1-i-h;
       if(Math.min(i,h,l)<-1.e-5)continue;
       const d=Math.abs(l*px.getY(t.a)+i*px.getY(t.b)+h*px.getY(t.c)-y);if(d>=error)continue;
       error=d;
       groundTint[j]=l*cs.getX(t.a)+i*cs.getX(t.b)+h*cs.getX(t.c);
       groundTint[j+1]=l*cs.getY(t.a)+i*cs.getY(t.b)+h*cs.getY(t.c);
       groundTint[j+2]=l*cs.getZ(t.a)+i*cs.getZ(t.b)+h*cs.getZ(t.c);
     }
   }
   geo.setAttribute('bankGroundTint',new T.BufferAttribute(groundTint,3));
   // The outer rim is a granular mix of thawed salt, dirt and wind-blown
   // clumps. Reuse the paving's original grain. No transparent cards.
   geo.setAttribute('saltMargin',new T.Float32BufferAttribute(saltEdge,1));
   pigment.customProgramCacheKey=()=> '09-firn-edge-matched-slab-v3';
   pigment.onBeforeCompile=shader=>{
     shader.uniforms.bankVia={value:ridgeBridge};shader.uniforms.bankYard={value:ridgeCourt};
     shader.vertexShader='attribute vec3 bankGroundTint; varying vec3 bankTone; attribute float saltMargin; varying float packEdge; varying vec3 bankP;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nbankTone=bankGroundTint;packEdge=saltMargin;bankP=position;');
     shader.fragmentShader='varying vec3 bankTone; varying float packEdge; varying vec3 bankP;uniform sampler2D bankVia;uniform sampler2D bankYard;\n'+BRIDGE_FRAME_GLSL+shader.fragmentShader
      .replace('#include <color_fragment>', `
       #include <color_fragment>
       // A berm sits on the receiving slab, not on a generic grey colour.
       // Reconstruct its backing from the exact two mats used by the paving.
       vec2 way=bankP.xz;if(way.y>=f09DeckStations.x)way.x-=f09DeckCenter;
       vec3 under;float supportY;
       if(way.y>=36.){
        vec3 src=texture2D(bankVia,(way-vec2(-8.5,148.5))/vec2(17.,-114.)).rgb;
        under=src*mix(vec3(3.19,3.35,3.57),vec3(2.83,3.01,3.19),smoothstep(63.,89.,way.y));
        supportY=f09DeckY(way.y);
       }else{
        under=texture2D(bankYard,(way-vec2(-42.,37.5))/vec2(84.,-63.)).rgb*vec3(1.23,1.24,1.15);
        supportY=${BRIDGE.levelY.toFixed(4)};
       }
       under/=1.+max(under-.49,vec3(0.))*.43;
       under*=bankTone;
       float mm=max(0.,bankP.y-supportY);
       vec2 bed=vec2(way.x*.64+way.y*.37,way.y*.64-way.x*.37);
       float clod=texture2D(bumpMap,bed*.36+vec2(.63,.08)).r-.5;
       float packSalt=texture2D(bumpMap,vBumpMapUv*1.42+vec2(.17,.58)).r-.5;
       float weather=clamp(1.+1.01*clod+.24*packSalt,.61,1.4);
       float depth=mm*weather;
       float cover=smoothstep(.004,.080,depth);
       float packPaste=1.-cover; // scene's snow transport consumes this exact name.
       float wet=smoothstep(.001,.019,depth)*(1.-smoothstep(.024,.078,depth))*(.75+.34*clod);
       vec3 crust=diffuseColor.rgb*(1.+.44*clod+.37*packSalt);
       vec3 wetCement=under*(1.-wet*vec3(.22,.17,.13));
       diffuseColor.rgb=mix(wetCement,crust,cover);
      `).replace('#include <roughnessmap_fragment>', `
       #include <roughnessmap_fragment>
       roughnessFactor=mix(clamp(.73+.22*clod-.27*wet,.32,.89),.89+.08*packSalt,cover);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 roadNormal=normalize(mat3(viewMatrix)*normalize(vec3(0.,1.,way.y>f09DeckStations.y?f09DeckTop/(f09DeckStations.z-f09DeckStations.y):0.)));
        normal=normalize(mix(roadNormal,normal,smoothstep(.001,.040,depth)));
      `);
   };
 }
 const drift=new T.Mesh(geo,pigment);
 drift.receiveShadow=true;drift.castShadow=true;drift.name='Снежная корка · мост';scene.add(drift);
 return {mesh,drift}
}

