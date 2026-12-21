import {northBays} from './north-spine.js';
import {westCheckpoint as W} from './apron-service.js';
import {bridgeFit,bridgeX} from './bridge-registration.js';
/*
  Foundry 09: the city is still passing heat.
  The broad moving air is handled by the scene lighting. This module only
  carries loose snow close to surfaces and shows a few occupied service stations.
  Authored metres, deterministic motion, no physics or network assets.
 */
const WX=-.932, WZ=-.362;
const windSites=[
 // x, ground y, z, fetch m, width m, maximum rising m, exposure, strength, number
 [7.14,10,83.4,16,3.33,.31,.77,1.03,8],       // white dust across worn bridge
 [7.30,10,105.5,15.3,1.91,.41,.82,.91,7],    // windward upper shoulder
 [7.36,10,40.95,11.1,2.41,.34,.70,.87,7],    // exposed wings before gateway
 [-62.45,0.00,39.7,9.1,3.21,.28,.52,.78,6], // west pad buttress
 [-70.88,0,10.92,14.8,3.92,.40,.70,1.13,9],  // service checkpoint, outside ramp
 [-54.44,0,64.76,18.6,4.68,.46,.66,1.05,8], // road toward crossing
 [16.01,0,69.52,17.5,4.67,.47,.50,.85,8],   // under viaduct's open bay, not interior
 [45.29,0,63.16,16.5,4.17,.44,.78,.92,8],   // crosswind on the tractive lanes
 [79.28,0,28.54,17.1,3.16,.36,.85,1.14,9],  // framed by right pipeyard
 [81.85,0,-21.87,14.6,3.31,.47,.79,1.03,8], // run between industrial blocks
 [53.55,0,-55.06,18.1,3.71,.44,.81,.83,8],  // north pipe intersection
 [-8.40,0,-122.13,13.75,3.74,.42,.70,.80,7], // under distant logistics line
 [50.83,2.30,35.87,12.8,3.60,.36,.67,.85,8]  // around the rear of outer right foot
];

function makeWinds(T,renderer,root,compact){
 const state={uDriftTime:{value:0},uDriftOpacity:{value:0},uDriftOrtho:{value:0},
  uDriftBridge:{value:new T.Vector4(...bridgeFit(36),...bridgeFit(115))}};
 if(!renderer?.isWebGLRenderer||renderer.isSoftwareRenderer)return {state,triangles:0,emitters:0};
 let seed=1374849;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)*2.3283064365386963e-10);
 const draw=(mesh,label)=>{mesh.name=label;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;root.add(mesh)};
 const GLSL=`
  const vec2 wind=vec2(${WX},${WZ});
  const vec2 crosswind=vec2(${-WZ},${WX});
  uniform float uDriftTime, uDriftOpacity, uDriftOrtho;
  uniform vec4 uDriftBridge;
  attribute vec4 origin, motion, shape;
  varying vec2 ribbonUV;
  varying vec4 flow;
  float pulse(float f){return smoothstep(.05,.27,f)*(1.-smoothstep(.72,.98,f));}
  float spanCover(vec2 xz){
    if(origin.y<9.9)return 1.;
    vec2 bridge=mix(uDriftBridge.xy,uDriftBridge.zw,clamp((xz.y-36.)/79.,0.,1.));
    return smoothstep(bridge.x-.75,bridge.x+1.2,xz.x)*(1.-smoothstep(bridge.y-.2,bridge.y+.56,xz.x))*smoothstep(33.1,35.8,xz.y);
  }
 `;
 const mPrinciple={side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,
   uniforms:state,blending:T.NormalBlending,fog:false,toneMapped:true};
 function geometry(xy,indices,granules){
   const g=new T.InstancedBufferGeometry(),pA=[],pB=[],pC=[];
   g.setAttribute('position',new T.Float32BufferAttribute(xy,3));g.setIndex(indices);
   for(const [rawX,y,z,fetch,wide,rise,lit,strong,count] of windSites){
     const x=y===10?bridgeX(rawX,z):rawX;
     const n=granules?(compact?17:44):Math.ceil(count*(compact?.50:1.0));
     const off=rnd()*13;
     for(let i=0;i<n;i++){
       const width=wide*(rnd()-.50),laneY=granules?.043+.132*rnd():.028+.028*rnd();
       const speed=granules?2.22+3.21*rnd():1.97+1.94*rnd();
       const period=fetch/speed,begin=rnd(),rough=rnd();
       const length=granules?.031+.135*rnd()**2:2.12+4.21*rnd(), w=granules?.013+.031*rnd():.54+1.03*rnd();
       pA.push(x+(-WZ)*width,y+laneY,z+WX*width,fetch);
       pB.push(period,begin,off,lit);
       pC.push(length,w,rise*(.69+.61*rnd()),strong*(.65+.62*rough));
     }
   }
   g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(pA),4));
   g.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(pB),4));
   g.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(pC),4));
   g.instanceCount=pA.length/4;
   return g;
 }
 // Bound each wisp by a swept ellipsoid and integrate its short optical
 // path, not a translucent folded sheet. No camera-locked flakes or horizon.
 const cell=32,G=new Uint8Array(cell*cell*cell);
 const lattices=[4,8,16].map(n=>({n,values:Float32Array.from({length:n**3},rnd)}));
 const ease=t=>t*t*(3-2*t),mi=(a,b,f)=>a+(b-a)*f;
 let d=0;
 for(let y=0;y<cell;y++)for(let z=0;z<cell;z++)for(let x=0;x<cell;x++){
   let h=0,w=.60;
   for(const {n,values:v} of lattices){
     const i=x*n/cell,k=z*n/cell,l=y*n/cell,p=i|0,q=k|0,r=l|0;
     const u=ease(i-p), s=ease(k-q), t=ease(l-r);
     const read=(a,b,c)=>v[(a%n)+n*(b%n)+n*n*(c%n)];
     h+=w*mi(mi(mi(read(p,q,r),read(p+1,q,r),u),mi(read(p,q+1,r),read(p+1,q+1,r),u),s),
       mi(mi(read(p,q,r+1),read(p+1,q,r+1),u),mi(read(p,q+1,r+1),read(p+1,q+1,r+1),u),s),t);
     w*=.50;
   }
   G[d++]=Math.max(0,Math.min(255,Math.round(23.+244*h)));
 }
 const noise=new T.Data3DTexture(G,cell,cell,cell);
 noise.name='Cinematic / tiled wind density';
 noise.format=T.RedFormat;noise.type=T.UnsignedByteType;
 noise.minFilter=noise.magFilter=T.LinearFilter;
 noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping;noise.unpackAlignment=1;noise.needsUpdate=true;
 const cube=new T.BoxGeometry(2,2,2);
 const ribbons=geometry(Array.from(cube.attributes.position.array),Array.from(cube.index.array),false);
 cube.dispose();
 const veil=new T.ShaderMaterial({...mPrinciple,side:T.FrontSide,
  uniforms:{...state,uWindDensity:{value:noise}},name:'Cinematic / leeward ground volumes',vertexShader:GLSL+`
    varying vec3 vWispPoint, vWispEye, vWispAim, vWispSize;
    void main(){
      float life=fract(uDriftTime/motion.x+motion.y), p=motion.z;
      float gust=.29+.71*pow(.5+.5*sin(uDriftTime*.62+p),2.);
      vec3 size=vec3(.41*shape.x+.85*life,max(.092,shape.z*(.22+.28*pulse(life))),shape.y*(.44+.32*life));
      vec2 plane=origin.xz+wind*(origin.w*life)+crosswind*(sin(life*8.1+p)*.31+sin(uDriftTime*.62+p)*.13);
      vec3 center=vec3(plane.x,origin.y+size.y,plane.y);
      vec3 P=position*size;
      vec3 world=center+vec3(wind*P.x+crosswind*P.z,P.y).xzy;
      vec3 off=cameraPosition-center;
      vec3 fwd=-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      vWispEye=vec3(dot(off.xz,wind),off.y,dot(off.xz,crosswind))/size;
      vWispAim=vec3(dot(fwd.xz,wind),fwd.y,dot(fwd.xz,crosswind))/size;
      vWispPoint=position;vWispSize=size;
      float d=length((viewMatrix*vec4(center,1.)).xyz);
      float appear=pulse(life)*mix((1.-smoothstep(66.,149.,d))*smoothstep(.34,1.04,d),.82,uDriftOrtho);
      flow=vec4(appear*shape.w*gust*spanCover(plane), motion.w, p+motion.y*2.7, life);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }
  `,fragmentShader:`
    uniform float uDriftTime,uDriftOpacity,uDriftOrtho;
    uniform highp sampler3D uWindDensity;
    varying vec4 flow;
    varying vec3 vWispPoint, vWispEye, vWispAim, vWispSize;
    void main(){
      if(flow.x*uDriftOpacity<.008)discard;
      vec3 dir=normalize(mix(vWispPoint-vWispEye,vWispAim,uDriftOrtho));
      dir=sign(dir+.000001)*max(abs(dir),.00001);
      vec3 A=(-vec3(1.)-vWispPoint)/dir,B=(vec3(1.)-vWispPoint)/dir,E=max(A,B);
      float exitDist=max(0.,min(min(E.x,E.y),E.z));
      float depth=exitDist * length(dir*vWispSize);
      const int SAMPLES = ${compact?4:6};
      float sum=0.;
      float seed=flow.z*2.6;
      for(int i=0;i<SAMPLES;i++){
        float q=(float(i)+.5)/float(SAMPLES);
        vec3 p=vWispPoint+q*exitDist*dir;
        vec3 k=p;
        k.z+=(.22*sin(3.4*p.x+seed-uDriftTime*.88)+.08*sin(7.8*p.x+uDriftTime*.54+seed));
        k.y=(k.y+.23+.16*sin(4.5*p.x+seed))*1.21;
        float rim=1.-smoothstep(.14,1.05,dot(k,k));
        vec3 coord=vec3(k.x*.48-flow.w*.95,k.z*.57+.27*seed,k.y*.32+.16*seed);
        float cloud=texture(uWindDensity,coord+vec3(uDriftTime*.042,.15,.08)).r;
        float split=texture(uWindDensity,coord*2.02+vec3(-uDriftTime*.08,.43,.65)).r;
        sum+=rim*smoothstep(.21,.69,cloud*.72+split*.28);
      }
      float a=(1.-exp(-1.03*sum*depth/float(SAMPLES)))*flow.x*uDriftOpacity;
      a=min(.27,a);
      if(a<.0025)discard;
      vec3 tint=mix(vec3(.56,.626,.699),vec3(.873,.899,.936),flow.y);
      gl_FragColor=vec4(tint,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `});
 const r=new T.Mesh(ribbons,veil);r.renderOrder=4;draw(r,'Cinematic / volumetric drifting powder');
 const grains=geometry([-1,-1,0,1,-1,0,1,1,0,-1,1,0],[0,1,2,0,2,3],true);
 const specks=new T.ShaderMaterial({...mPrinciple,name:'Cinematic / drifting grains',vertexShader:GLSL+`
     void main(){
       float f=fract(uDriftTime/motion.x+motion.y);
       float event=.33+.67*pow(.5+.5*sin(.86*uDriftTime+motion.z*.93),2.);
       float shuffle=sin(f*9.6+motion.z*2.78+motion.y*26.18);
       vec2 p=origin.xz+wind*(f*origin.w)+crosswind*(shuffle*.39+sin(f*32.3+motion.y*6.8)*.082);
       float height=origin.y+shape.z*(.16+.63*abs(shuffle))*pulse(f);
       vec4 space=viewMatrix*vec4(p.x,height,p.y,1.);
       vec2 axis=normalize(((viewMatrix*vec4(wind.x,.04,wind.y,0.)).xy)+vec2(.0001,.0));
       vec2 normal=vec2(-axis.y,axis.x);
       float dist=length(space.xyz);
       flow=vec4(pulse(f)*shape.w*event*spanCover(p)*smoothstep(.35,1.20,dist)*(1.-smoothstep(22.,51.,dist))*(1.-uDriftOrtho*.98),motion.w,motion.z,1.);
       space.xy+=axis*position.x*shape.x*.5+normal*position.y*shape.y*.5;
       gl_Position=projectionMatrix*space;
       ribbonUV=position.xy;
     }
   `,fragmentShader:`
     uniform float uDriftOpacity;varying vec2 ribbonUV;varying vec4 flow;
     void main(){
       vec2 p=ribbonUV;
       float blob=pow(max(0.,1.-dot(p,p)),1.46);
       float opacity=.21*blob*flow.x*uDriftOpacity;
       if (opacity < .006) discard;
       gl_FragColor=vec4(mix(vec3(.662,.723,.808),vec3(.968,.975,.979),flow.y),opacity);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }
   `});
 const g=new T.Mesh(grains,specks);g.renderOrder=5;draw(g,'Cinematic / saltating grains');
 return {state,triangles:ribbons.index.count*ribbons.instanceCount/3+grains.index.count*grains.instanceCount/3,
  emitters:windSites.length,grains:grains.instanceCount,ribbons:ribbons.instanceCount};
}

function buildServiceDistrict(T,group,compact) {
 const unit=new T.BoxGeometry(1,1,1),round=new T.CylinderGeometry(.5,.5,1,compact?8:12);
 const matrix=new T.Object3D(),v=new T.Vector3(),up=new T.Vector3(0,1,0), batches=new Map(),colors=new Map();
 const painted=new T.MeshStandardMaterial({roughness:.72,metalness:.23,color:0xffffff});
 const lamps=new T.MeshBasicMaterial({color:0xffffff});
 const snow=new T.MeshLambertMaterial({color:0xffffff});
 const ox=0x61514a, dark=0x515050, ash=0x807a74, ochre=0x9b7045, tan=0x968674;
 const shade=0x3c4248, wire=0x55565d, blue=0x69707a, zinc=0xa29990;
 function use(geo,mat,color){
   if(!batches.has(mat))batches.set(mat,new Map());
   const by=batches.get(mat);
   if(!by.has(geo))by.set(geo,[]);
   if(!colors.has(color))colors.set(color,new T.Color(color));
   matrix.updateMatrix();by.get(geo).push([matrix.matrix.clone(),colors.get(color)]);
 }
 function box(x,y,z,w,h,d,color,a=0,m=painted){
   matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(0,a,0);use(unit,m,color);
 }
 function line(a,b,d,color,m=painted,geo=round){
   v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=v.length();
   if(len<.00012)return;
   matrix.rotation.set(0,0,0);matrix.position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
   matrix.quaternion.setFromUnitVectors(up,v.divideScalar(len));matrix.scale.set(d,len,d);use(geo,m,color);
 }
 function face(x,y,z,w,h,color,angle,accent,rows=2){
   const dx=Math.sin(angle),dz=Math.cos(angle);
   box(x,y,z,w+.16,h+.128,.063,shade,angle);
   box(x+.038*dx,y,z+.038*dz,w,h,.031,color,angle,lamps);
   for(let j=1;j<rows;j++)box(x+.057*dx,y+(j/rows-.5)*h,z+.057*dz,w,.049,.012,dark,angle);
   box(x+.064*dx,y+h*.53,z+.064*dz,w+.045,.046,.067,ash,angle);
   if(accent){
     box(x+.063*dx,y+h*.538,z+.063*dz,w,.022,.067,0xbfbfc1,angle,snow);
   }
 }
 // A heated logistics line, mostly in darkness. A few real panes break in
 // clusters over the route. Do not use one bright window on every floor.
 // The flue lip is common to day and low sun; no duplicate chimney here.
 for(const [j,{a,n,step,faceZ}] of northBays().entries()){
   for(const k of [[3,4,8],[2,6,7],[1,2,8],[5,6,7],[1]][j]){
     if(k>=n)continue;
     const x=a+step*(k+.5),y=6.383,z=faceZ+.0315;
     const hue=k%3===0?0x9a7858:k%2===0?0x998774:0xaa9072;
     face(x,y,z,Math.min(1.11,step-.31),.676,hue,0,false,2);
     if(k%4===0)box(x+.17,y-.15,z+.056,.160,.303,.005,0x554e46,0,lamps);
   }
 }

 // Western exchange: use the existing high gallery and two working bays.
 for(const [x,y,z,w,h,angle,c] of [
   [-38.32,15.06,-116.0185,1.60,.78,0,0xa9957e],[-36.23,15.06,-116.0185,1.26,.86,0,0xb29b7c],
   [-106.38,5.04,-8.3085,1.06,.55,0,0x8d7862],[-104.95,5.04,-8.3085,.94,.55,0,0xa4886c],
   [116.689,5.919,25.6005,1.077,.68,0,0x8d785f],[118.438,5.919,25.6005,.75,.68,0,0xa1876e],
   [107.1995,5.917,19.64,1.21,.64,-Math.PI/2,0xa78e6e],[107.1995,5.917,21.03,.96,.604,-Math.PI/2,0x937d65],
   [82.98,4.424,-12.3085,1.19,.38,0,0x9c8568]
 ])face(x,y,z,w,h,c,angle,true,3);

 // East heat circuit. Same tank footprints and fence; the return kit is
 // mounted on the equipment's existing skin rather than scattered on the path.
 const bz=17.451,by=2.06;
 line([94.97,by,bz],[101.79,by,bz],.184,dark);
 line([94.97,by,bz],[94.97,4.89,bz],.184,wire);
 line([101.79,by,bz],[101.79,4.54,bz],.174,wire);
 for(const x of [94.97,101.79]){
   line([x,by,bz],[x,by+.176,bz],.269,ash);
   line([x,3.37,bz],[x,3.49,bz],.248,zinc);
   line([x,4.16,bz],[x,4.24,bz],.224,ox);
   line([x,3.434,bz],[x,3.434,bz+.30],.114,shade);
   box(x,3.434,bz+.30,.416,.077,.417,ox,Math.PI/4);
   for(const y of [2.68,4.03])box(x,y,17.255,.273,.082,.393,wire);
 }
 box(95.14,1.44,17.278,.58,.705,.311,blue);
 box(95.145,1.44,17.458,.501,.607,.029,shade);
 box(95.29,1.59,17.479,.073,.059,.022,0xcf9c66,0,lamps);
 box(95.13,1.59,17.479,.107,.054,.025,0xb58351,0,lamps);
 for(const x of [99.5,100.86]) line([x,by-.002,bz],[x+.11,by-.002,bz],.232,zinc);
 // Repaired insulation lives on the actual pressure lines, including in
 // the overview and the contact bake. No duplicate sleeve draw here.
 // Small armed plates in the established checkpoint and tanks, no gameplay button.
 for(const [x,y,z,a,fw=.415] of [[W.x-.54,2.84,W.z-W.d*.5-.1675,Math.PI],[95.925,1.737,26.9865,0],[39.777,2.941,-49.4205,0,.304]]){
   box(x,y,z,fw,.25,.095,wire,a);
   box(x+.066*Math.sin(a),y,z+.066*Math.cos(a),.255,.118,.044,0x786052,a,lamps);
   box(x+.105*Math.sin(a),y+.026,z+.105*Math.cos(a),.135,.056,.019,0xb9956a,a,lamps);
 }
 let tris=0,calls=0;
 for(const [mat,by] of batches)for(const [geometry,transforms] of by){
   const m=new T.InstancedMesh(geometry,mat,transforms.length);
   m.name='Cinematic / service district '+geometry.type;
   m.receiveShadow=mat!==lamps;m.castShadow=false;
   transforms.forEach(([mx,color],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,color)});
   m.computeBoundingSphere();group.add(m);
   tris+=(geometry.index?.count||geometry.attributes.position.count)*transforms.length/3;
   calls++;
 }
 return {tris,calls};
}

export default function buildCinematicDistrict(ctx){
 const {THREE:T,scene,renderer}=ctx,compact=!!ctx.compact;
 const dress=new T.Group(),wind=new T.Group();
 dress.name='Cinematic / functional service district';wind.name='Cinematic / grounded spindrift';
 scene.add(dress,wind);
 const fixed=buildServiceDistrict(T,dress,compact),moving=makeWinds(T,renderer,wind,compact);
 let target=ctx.cinematic?1:0,amount=target;
 // Also allow the user to turn motion off in system accessibility settings.
 const reduced=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const gain=reduced?0:1;
 // Exact opening/reference view must remain as authored. Optional atmosphere
 // and service panes can be examined in the perspective shot rail or walk.
 const allows=c=>!ctx.referenceAudit&&!renderer?.isSoftwareRenderer&&(!c?.isOrthographicCamera||ctx.districtInOverview===true);
 function setEnabled(on,immediate=false){
   target=on?1:0;dress.visible=!!target&&allows(ctx.camera);
   if(immediate)amount=target;
   wind.visible=allows(ctx.camera)&&gain>0&&amount>.002&&moving.triangles>0;
   moving.state.uDriftOpacity.value=amount*gain;
 }
 function update(dt,t,camera){
   amount=T.MathUtils.damp(amount,target,target?4.2:5.8,Math.min(.2,dt||0));
   moving.state.uDriftTime.value=Math.max(0,t||0);
   moving.state.uDriftOpacity.value=amount*gain;
   moving.state.uDriftOrtho.value=camera?.isOrthographicCamera?1:0;
   const active=allows(camera);
   dress.visible=!!target&&active;
   wind.visible=active&&gain>0&&amount>.002&&moving.triangles>0;
 }
 setEnabled(!!target,true);
 return {update,setEnabled,groups:{dress,wind},
  budget:{staticTriangles:fixed.tris,staticCalls:fixed.calls,animatedTriangles:moving.triangles,animatedCalls:moving.triangles?2:0,emitters:moving.emitters,particles:moving.grains,wisps:moving.ribbons}};
}
