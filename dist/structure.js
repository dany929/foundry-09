import {applyStairRailProfile} from './stair-rail-profile.js';
import {installGuideSkin} from './guide-skin.js';
import {westWorkingThroat} from './west-working-throat.js';
import {buildWestInnerCast} from './west-inner-cast.js';
import {actuatorFoot} from './actuator-foot.js';
import { archiveLevels, DRUM_X } from './roof-terraces.js';
import { buildEastJacket, EAST_RUNNEL } from './east-jacket.js';
import { buildWestExchange } from './west-exchange.js';
import { buildEastStair } from './east-stair.js';
import { EAST_TREAD_WEATHER, EAST_TREAD_APPEARANCE, EAST_TREAD_ROUGH } from './east-tread-weather.js';
import {BRIDGE,bridgeFit,bridgeX,bridgeContains,bridgeDeckY} from './bridge-registration.js';
import {seatCoping,CONTACT_FIELD} from './arm-coping.js';
import {plantOuterBearing} from './outer-bearing.js';
import {coachShoe} from './coach-shoe.js';
import {carveLiftPocket} from './shutter-pocket.js';
import {shutterPulls} from './shutter-pulls.js';
import {westReturn} from './rear-bearing.js';
import {concreteCast} from "./detailsCast.js";
// District interchange — metres, +Z approach. Static architectural geometry.
export default function build(ctx) {
 const { THREE:T, scene, registerCollider:emitCollider=()=>{}, registerGround:emitGround=()=>{} }=ctx;
 const C='#b5b1a8', S='#c8c3ba', D='#878580', A='#55555a', K='#35353b', F='#25272b', L='#6d6d70', G='#272a2f', U='#1f2126', W='#d6d9e0';
 const root=new T.Group(); root.name='04 | Citadel';scene.add(root);
 const groups=new Map();
 // SY14: build in a single handed fabrication frame. Build each load path once and
 // hand the whole assembly (including cavity, mating steel and pedestals)
 // about the entrance datum x=0. Nothing is mirrored in the camera or shader.
 let recordingPair=null;
 const floor=sample=>{
   emitGround(sample);
   if(recordingPair)emitGround((x,z,footY)=>sample(-x,z,footY));
 };
 const collide=(...v)=>{emitCollider(...v);if(recordingPair)recordingPair.push(v)};
 function pairedPlant(label,buildMaster){
   const begins=new Map([...groups].map(([k,g])=>[k,g.p.length/9]));
   const hits=[];recordingPair=hits;
   try{buildMaster()}finally{recordingPair=null}
   for(const [x0,z0,x1,z1,y0,y1] of hits)emitCollider(-x1,z0,-x0,z1,y0,y1);
   for(const [kind,g] of groups){
     const first=begins.get(kind)||0,end=g.p.length/9;
     if(end===first)continue;
     (g.paired??=[]).push({label,first,end,mirror:end});
     for(let t=first;t<end;t++){
       const o=t*9;
       for(const d of [0,6,3]){
         const i=o+d;
         g.p.push(-g.p[i],g.p[i+1],g.p[i+2]);
         g.co.push(g.co[i],g.co[i+1],g.co[i+2]);
       }
       const e=g.q[t];g.q.push(e===1?2:e===2?1:e);
     }
   }
 }
 // Transfer the custom tube normals/UVs, material tags and edge distances
 // after the master is shaded. Flat materials retain world-space UV mapping.
 // Differential normal of a ruled, four-corner formwork fillet. Sampling
 // each cell separately preserves the creases along the lip, between pours
 // and across changes in taper. A shared internal diagonal is not a joint.
 // Position, UV charts, polygon count, contacts and collision stay untouched.
 function finishCastChamfers(geom,g){
   const pos=geom.attributes.position,norm=geom.attributes.normal,cpTag=new Uint8Array(pos.count);
   const v=i=>new T.Vector3().fromBufferAttribute(pos,i);
   const sub=(a,b)=>new T.Vector3().subVectors(a,b);
   const cp=(a,b)=>new T.Vector3().crossVectors(a,b).normalize();
   for(const [start,last,side] of g.castChamfers)for(let j=0;j<last;j++){
     const i=start+6*j, a=v(i),b=v(i+1),c=v(i+2),d=v(i+5);
     const u0=sub(b,a),u1=sub(c,d),v0=sub(d,a),v1=sub(c,b);
     const n=[cp(u0,v0),cp(u0,v1),cp(u1,v1),cp(u1,v0)];
     if(n.some(q=>q.lengthSq()<.99))continue;
     // Original casting is the western master. Keep the source surface
     // attached when triangulation winding is reversed for its eastern pair.
     const code=2*(1+side*last+j);
     for(const [idx,k] of [0,1,2,0,2,3].entries()){
       const q=n[k];if(side<2)norm.setXYZ(i+idx,q.x,q.y,q.z);
       cpTag[i+idx]=code+([1,0,0,1,0,1][idx]);
     }
   }
   geom.setAttribute('castProfile',new T.BufferAttribute(cpTag,1));
 }
 function finishPairs(geom,g){
   const spins=(g.spins||[]).map(([rows,start])=>[start/9,start/9+(2*(rows.length-1)*rows[0].length+2*(rows[0].length-2))]);
   for(const {first,end,mirror} of g.paired||[]){
     for(let t=first;t<end;t++){
       const spun=spins.some(([a,b])=>a<=t&&t<b),dest=mirror+t-first;
       for(const [key,attr] of Object.entries(geom.attributes)){
         if(key==='position'||key==='color'||(key==='uv'&&!spun))continue;
         const n=attr.itemSize,a=attr.array;
         for(let k=0;k<3;k++){
           const i=(3*t+(k?3-k:0))*n,j=(3*dest+k)*n;
           for(let c=0;c<n;c++)a[j+c]=(key==='normal'&&c===0?-1:1)*a[i+c];
         }
       }
     }
   }
 }
 let material='concrete', bridgeRegistered=false;
 const onBridge=([x,y,z])=>[bridgeX(x,z),y,z];
 const next=(m)=>{material=m;};
 const cache={};
 function tri(a,b,c,color,sh=1,edges=0) {
   if(!groups.has(material)) groups.set(material,{p:[],co:[],q:[]});
   const g=groups.get(material), col=cache[color]??(cache[color]=new T.Color(color));
   if(bridgeRegistered){a=onBridge(a);b=onBridge(b);c=onBridge(c);}
   g.p.push(...a,...b,...c);g.q.push(edges);
   for(let j=0;j<3;j++) g.co.push(col.r*sh,col.g*sh,col.b*sh);
 }
 function quad(a,b,c,d,color,sh=1){tri(a,b,c,color,sh,1);tri(a,c,d,color,sh,2)}
 const circ=(r,n=40,xc=0,zc=0)=>Array.from({length:n},(_,i)=>{let a=i*2*Math.PI/n;return [xc+r*Math.cos(a),zc+r*Math.sin(a)]});
 const rect=(w,d,c=0)=>{let x=w/2,z=d/2;return c?[[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c]]:[[-x,-z],[x,-z],[x,z],[-x,z]]};
 function rings(r,color,reflected=false){
   const n=r[0].length,last=r.length-1;
   // Keep the physical diagonal through a warped facet when reflecting it.
   // Reversing row indices changes the triangulation as well as the normal.
   const side=reflected?(a,b,c,d,k)=>quad(c,b,a,d,k):quad;
   const cap=reflected?(a,b,c,k)=>tri(a,c,b,k):tri;
   for(let i=0;i<n;i++){
     let j=(i+1)%n;
     for(let t=0;t<last;t++)side(r[t][i],r[t+1][i],r[t+1][j],r[t][j],color);
     if(i>0&&i<n-1){cap(r[0][0],r[0][i],r[0][j],color);cap(r[last][0],r[last][j],r[last][i],color)}
   }
 }
 // Turned, physically continuous stock. Record only these side strips;
 // the neighbouring die-cut faces and both end caps remain hard.
 function conduit(path,paint,stock=0,chord=false){
   const start=groups.get(material)?.p.length||0;
   rings(path,paint);
   const g=groups.get(material);
   (g.spins??=[]).push([path,start,stock,chord]);
 }
 function finishConduits(geom,g){
   const normal=geom.attributes.normal.array,uv=geom.attributes.uv?.array;
   const wear=geom.attributes.joinDistance?.array;
   const finish=uv&&g.spins.some(t=>t[2])?new Uint8Array(normal.length/3):null;
   for(const [rows,start,stock,chord] of g.spins){
     const n=rows[0].length,last=rows.length-1;
     const N=rows.map((row,j)=>row.map((p,i)=>{
       const prev=j?unit(add(p,rows[j-1][i],-1)):[0,0,0];
       const next=j<last?unit(add(rows[j+1][i],p,-1)):[0,0,0];
       // A half-round flat back is a folded edge, not another arc.
       const around=chord&&i===0?add(row[1],p,-1):
         chord&&i===n-1?add(p,row[n-2],-1):add(row[(i+1)%n],row[(i+n-1)%n],-1);
       return unit(cross(add(prev,next),around))
     }));
     // Arc-length coordinates, no projected box seams or edge-polish
     // bands between samples of the same uninterrupted cable.
     const centers=rows.map(row=>row.reduce((a,b)=>add(a,b,1/n),[0,0,0]));
     const dx=Math.hypot(...add(rows[0][0],rows[0][1],-1))/8.7;
     const s=[0];
     for(let j=1;j<=last;j++)s.push(s[j-1]+Math.hypot(...add(centers[j],centers[j-1],-1))/7.71);
     let k=start;
     const write=(j,i)=>{
       normal.set(N[j][i%n],k);
       if(uv){uv[k/3*2]=i*dx;uv[k/3*2+1]=s[j];}
       if(wear)wear.fill(4,k,k+3);
       if(finish&&stock)finish[k/3]=stock;
       k+=3;
     };
     for(let i=0;i<n;i++){
       if(chord&&i===n-1){ k+=18*last; continue; }
       for(let j=0;j<last;j++){
         write(j,i);write(j+1,i);write(j+1,i+1);
         write(j,i);write(j+1,i+1);write(j,i+1);
       }
       if(i>0&&i<n-1)k+=18;
     }
   }
   if(finish)geom.setAttribute("strokeFinish",new T.BufferAttribute(finish,1));
 }
 // Turned alloy grades on the actuators and large exchanger main.
 // Tag the swept strips when the part is made. Leave both end caps, racks,
 // bearing doors, and pipes in their existing material and draw call.
 function installPistonPlating(geom,mat){
   if(!geom.hasAttribute('strokeFinish'))return;
   const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'|piston-brush-5|riser-2.3';
   mat.onBeforeCompile=function(s,r){
     prior.call(this,s,r);
     s.vertexShader='attribute float strokeFinish; varying float vStrokeFinish;\n'+s.vertexShader
       .replace('#include <begin_vertex>','#include <begin_vertex>\n vStrokeFinish=strokeFinish;');
     s.fragmentShader=`
       varying float vStrokeFinish;
       float st09CDF(float x,float width){return .5+.5*x*inversesqrt(x*x+width*width);}
     `+s.fragmentShader
       .replace('#include <normal_fragment_begin>',`
         float st09Strength=0.;
         vec4 st09Grip=vec4(0.);
         if(vStrokeFinish>2.5){
           // Two grades of rolled steel meet at the real lower coupling.
           float station=vMapUv.y*7.71;
           float grade=1.-smoothstep(5.668,5.810,station);
           float barrel=smoothstep(.184,.283,station)*(1.-smoothstep(11.877,11.998,station));
           float bead=1.-smoothstep(.047,.095,abs(station-5.74));
           bead=max(bead,1.-smoothstep(.019,.055,abs(station-7.323)));
           bead=max(bead,1.-smoothstep(.064,.119,abs(station-10.432)));
           float body=barrel*(1.-.66*bead);
           vec3 steel=mix(vec3(.234,.241,.258),vec3(.425,.432,.457),grade);
           float roll=.067*(grain-.5)+.046*(grime.b-.5);
           diffuseColor.rgb=mix(vec3(.097,.092,.089),steel,body)*(1.+2.1*roll);
           roughnessFactor=mix(.56,mix(.452,.342,grade),body)+roll;
           metalnessFactor=mix(.647,.943,body);
           st09Strength=.89;
         }else if(vStrokeFinish>.5){
           float drive=step(1.5,vStrokeFinish);
           vec3 steel=mix(vec3(.078,.083,.09),vec3(.143,.149,.156),drive);
           // Side UVs run around and along the turned stock at metre scale.
           // Wiper marks stop at each real ferrule; runnels are directional
           // and already mip-filtered. No extra grain texture or screen noise.
           float t=7.71*vMapUv.y-13.982;
           st09Grip=t< -8.13?vec4(-12.394,-8.216,.105,.060):
                    t< -5.12?vec4(-8.041,-5.706,.060,.107):
                              vec4(-4.574,-3.047,.107,.121);
           float edge=max(.0,min(t-st09Grip.x,st09Grip.y-t));
           float band=drive*(.73*exp(-16.*edge)+.24*exp(-65.*abs(edge-.081)));
           float turn=min(vMapUv.x,mix(.09448,.36383,drive)-vMapUv.x);
           float rub=(.41*wear.b+.59*grime.b-.5)*smoothstep(0.,.025,turn);
           diffuseColor.rgb=steel*(1.+.18*(grain-.5)+.27*rub+.08*(grime.a-.5));
           diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.69,.62),band);
           roughnessFactor=mix(.532,.484,drive)+.092*(grain-.5)+.162*rub-.132*band;
           metalnessFactor=mix(.727,.866,drive)-.12*band;
           st09Strength=mix(.55,.83,drive);
         }
         #include <normal_fragment_begin>
         vec3 st09Form=normal;
       `).replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         if(st09Strength>0.)normal=normalize(mix(normal,st09Form,st09Strength));
       `).replace('#include <aomap_fragment>',`
         #include <aomap_fragment>
         #if defined(STANDARD) && !defined(USE_ENVMAP) && defined(S09_CLOUD_DEFINED)
         if(vStrokeFinish>2.5){
           // What can the exchanger main see? Project the rough lobe
           // about the actual branch line, nacelle and adjacent pier.
           float a=material.roughness*material.roughness;
           float turn=.82*a*(.36+1.25/(1.+3.*winterView)-.3*winterView);
           vec3 R=normalize((1.-a)*winterR+turn*winterN);
           mat2x3 branch=mat2x3(vec3(0.,-.264084,-.964500),
                                vec3(-.998118,.059137,-.016192));
           vec2 toRod=(vec3(-12.193816,19.260715,24.876583)-vWinterP)*branch;
           float inv=1./max(.072,length(toRod));
           vec2 toward=toRod*inv,outRay=R*branch;
           float gap=toward.x*outRay.y-toward.y*outRay.x;
           float edge=.273*inv*length(outRay);
           float pipe=st09CDF(gap+edge,1.26*a)-st09CDF(gap-edge,1.26*a);
           float disk=1.-.945*pipe*smoothstep(-.06,.23,dot(toward,outRay));
           vec2 arch=max(vec2(.04),vec2(-9.98,26.24)-vWinterP.xy);
           float span=length(arch);
           float side=st09CDF(arch.x*R.y-arch.y*max(.0,R.x),.84*a*span);
           float cover=1.-smoothstep(-.14,.46,R.x)*side*smoothstep(.05,1.,R.z+.42)
                            *(1.-smoothstep(3.4,6.5,span));
           float rear=st09CDF(R.z+(vWinterP.z-18.6)/6.5,1.71*a);
           // The further west wing folds around the rear of the bay.
           float wing=st09CDF(R.z+.40*R.x,1.48*a);
           float open=.921*disk*cover*rear*wing*st09CDF(R.y-.118,1.47*a);
           float pier=st09CDF(R.x-.089,.96*a)*st09CDF(R.z-.02,1.82*a);
           // Pale concrete returns the key on one side. The rest of the
           // opening receives the live sky and moves with the reflected ray.
           vec3 sky=vec3(.372,.401,.495),wall=vec3(.479,.488,.536);
           if(s09SunMode>.5){
             float up=max(.17,R.y);
             vec2 wind=s09CloudClock*vec2(3.66,1.44);
             vec2 lo=vWinterP.xz+(194.-vWinterP.y)*R.xz/up+wind+s09CloudShift;
             vec2 hi=vWinterP.xz+(439.-vWinterP.y)*R.xz/up+wind*.66+s09CloudShift*.81;
             float level=clamp(log2(32.*a/(up*sqrt(up))),1.,7.);
             float beam=textureLod(s09Clouds,lo/1440.,level).g*
                        textureLod(s09Clouds,hi/2530.+vec2(.21,.63),level).a;
             beam=mix(1.,beam,s09CloudEnabled);
             float phase=pow(1.+10.*(1.-clamp(dot(R,s09SunDir),0.,1.)),-1.5);
             sky=vec3(.077,.105,.14)+vec3(.96,.68,.47)*phase*(.3+.81*beam);
             wall=vec3(.056,.063,.075)+vec3(.128,.079,.044)*s09CloudTrans(vWinterP);
           }
           vec3 brdf=EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,
                                    material.specularF90,material.roughness);
           reflectedLight.indirectSpecular*=.109+.22*open;
           reflectedLight.indirectSpecular+=brdf*open*mix(sky,wall,pier);
         }else if(vStrokeFinish>1.5){
           // Project the visible GGX lobe into the actual canted stroke.
           // As the eye grazes the rod its reflected lobe shifts toward N.
           vec3 side=vec3(sign(vWinterP.x),1.,1.);
           mat3 axes=mat3(vec3(.996454,.070119,-.046499),
                          vec3(-.084136,.830451,-.550701),
                          vec3(0.,.552661,.833406));
           vec3 p=(vWinterP*side-vec3(8.728,27.8,25.11))*axes;
           float a=material.roughness*material.roughness;
           float toward=.87*a*(.36+1.25/(1.+3.*winterView)-.3*winterView);
           vec3 centre=(1.-a)*winterR+toward*winterN;
           vec3 ray=(centre*side)*axes;
           // Integrate the angular wedge between both sloped side lips.
           // Their projected half-planes include the rounded transition.
           vec2 inEdge=normalize(p.xz-vec2(-1.034,.70)-p.y*vec2(.064,.063));
           vec2 outEdge=normalize(p.xz-vec2(1.116,-.39));
           vec2 slope=ray.xz-ray.y*vec2(.064,.063);
           float inside=dot(vec2(-inEdge.y,inEdge.x),slope);
           float outside=dot(vec2(outEdge.y,-outEdge.x),ray.xz);
           float seen=st09CDF(mix(inside,outside,smoothstep(-.27,.27,ray.x)),.77*a);
           // Each long guide cuts out only its own angular interval.
           vec2 toRod=vec2(sign(ray.x)*.883,0.)-p.xz;
           float rInv=1./max(.15,length(toRod));
           float miss=abs(toRod.x*ray.z-toRod.y*ray.x)*rInv;
           float spread=.147*length(ray.xz)*rInv;
           float occult=st09CDF(miss+spread,1.19*a)-st09CDF(miss-spread,1.19*a);
           seen*=1.-min(.89,1.29*occult*smoothstep(.0,.29,dot(toRod,ray.xz)*rInv));
           // Project onto the raised circular edge of the next ferrule.
           float k=abs(ray.y);
           vec2 nextRim=ray.y>=0.?vec2(st09Grip.y-p.y,st09Grip.w):vec2(p.y-st09Grip.x,st09Grip.z);
           float lip=length(k*p.xz+nextRim.x*ray.xz)-k*(.507+nextRim.y);
           seen*=mix(1.,st09CDF(lip,.65*a*length(nextRim)),smoothstep(0.,.35,k));
           // The thrust block and the diagonal return of the overhanging
           // shell cover part of the upper cone at the top of the stroke.
           float reach=max(.12,-2.416-p.y);
           vec2 hit=p.xz*ray.y+ray.xz*reach;
           float cap=max(abs(hit.x)-1.13*ray.y,hit.y-.734*ray.y);
           float capArea=smoothstep(.12,.61,ray.y)*(1.-smoothstep(1.,3.,reach));
           float axial=ray.y-.517*ray.z;
           float run=max(.12,-1.882+.517*(p.z-.51)-p.y);
           float line=dot(p.xz*axial+ray.xz*run,vec2(1.,1.056));
           float skew=max(line-1.93*axial,.541*axial-line);
           float hoodArea=smoothstep(0.,.53,axial)*(1.-smoothstep(2.55,4.55,run));
           seen*=min(mix(1.,st09CDF(cap,2.68*a*reach),capArea),
                     mix(1.,st09CDF(skew,3.*a*run),hoodArea));
           seen=.069+.931*seen;
           reflectedLight.indirectSpecular*=.26+.74*seen;
           vec3 brdf=EnvironmentBRDF(geometryNormal,geometryViewDir,material.specularColor,
                                    material.specularF90,material.roughness);
           // An obstructed ray sees its metal/stone receiver. The inner wall
           // facing the key catches a faint warm return as the cloud lifts.
           vec3 tray=vec3(.022,.024,.027)*mix(1.,.37,s09SunMode);
           #if NUM_DIR_LIGHTS > 0
             float cheek=smoothstep(.12,.68,-ray.x)*(1.-seen);
             float lightSide=dot(axes[0]*side,directionalLights[0].direction*mat3(viewMatrix));
             if(cheek>.001 && lightSide>0.)
               tray+=.034*directionalLights[0].color*lightSide*cheek*s09CloudTrans(vWinterP);
           #endif
           reflectedLight.indirectSpecular+=brdf*tray*(1.-seen);
           if(s09SunMode>.5){
             // The moving cloud decks, sampled over the footprint of a
             // rough reflection. No second direct sun; the GGX key is intact.
             vec3 R=normalize(centre);
             float up=max(.18,R.y);
             vec2 motion=s09CloudClock*vec2(3.66,1.44);
             vec2 lo=vWinterP.xz+(194.-vWinterP.y)*R.xz/up+motion+s09CloudShift;
             vec2 hi=vWinterP.xz+(439.-vWinterP.y)*R.xz/up+motion*.66+s09CloudShift*.81;
             float level=clamp(log2(32.*a/(up*sqrt(up))),1.,7.);
             float beam=textureLod(s09Clouds,lo/1440.,level).g*
                        textureLod(s09Clouds,hi/2530.+vec2(.21,.63),level).a;
             float mu=clamp(dot(R,s09SunDir),0.,1.);
             float phase=pow(1.+10.*(1.-mu),-1.5);
             vec3 lobe=vec3(.167,.184,.201)+vec3(1.15,.86,.59)*phase*(.30+.84*beam);
             float bank=seen*skyExposure*smoothstep(.03,.34,R.y);
             reflectedLight.indirectSpecular+=brdf*bank*lobe;
           }
         }
         #endif
       `);
   }
 }
 function prism(path,b,t,col,xc=0,zc=0){rings([b,t].map(y=>path.map(([x,z])=>[x+xc,y,z+zc])),col)}
 function box(x,b,z,w,h,d,col,cut=0){prism(rect(w,d,cut),b,b+h,col,x,z)}
 function loft(levels,col){rings(levels.map(([y,x,z,w,d,c])=>rect(w,d,c).map(([i,j])=>[x+i,y,z+j])),col)}
 function cyl(x,b,z,r,h,c,n=40){prism(circ(r,n,x,z),b,b+h,c)}
 const both=[-1,1],pi=Math.PI, mix=(a,b,t)=>a+(b-a)*t;
 const J='#625e5b',I='#a09c91',O='#c47e48',R='#8c4f39',TARNISH='#594e48',E='#ffbd6c';
 let seed=527493;
 const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const l=Math.hypot(...a);return l?[a[0]/l,a[1]/l,a[2]/l]:[1,0,0]};
 // Extrude straight profiles along their centreline. Align the long faces with gravity.
 function sweep(a,b,path,col){
   const dp=unit(add(b,a,-1)), ex=unit(cross(Math.abs(dp[1])>.999?[0,0,1]:[0,1,0],dp)), ey=cross(ex,dp);
   rings([a,b].map(p=>path.map(([x,y])=>add(add(p,ex,x),ey,y))),col)
 }
 const beam=(a,b,w,h,c,cut=0)=>sweep(a,b,rect(w,h,cut),c);
 const tube=(a,b,r,c,n=10)=>sweep(a,b,circ(r,n),c);
 function rolledStairRail(a,b,r,c,cuts){
   const start=groups.get(material)?.p.length||0;
   tube(a,b,r,c,cuts);
   (groups.get(material).stairRolled??=[]).push({start,a,b,cuts});
 }
 const cable=(points,r,c,n)=>points.slice(1).forEach((p,i)=>tube(points[i],p,r,c,n));
 function tapered(path,col){ // each station: z, x, bottom, top, width, corner
   rings(path.map(([z,x,b,t,w,c])=>rect(w,t-b,c).map(([u,v])=>[x+u,(b+t)*.5-v,z])),col)
 }
 const doorLight=(x,y,z,w,h,d,c=E)=>{
   const prev=material;next('light');box(x,y,z,w,h,d,c); next(prev);
 };
 // Edge caps and scarf joints interrupt the long concrete courses.
 function course(x1,z1,x2,z2,b,t,w,c,cut=.05){
   beam([x1,(b+t)/2,z1],[x2,(b+t)/2,z2],w,t-b,c,Math.min(cut,w*.48,(t-b)*.48));
 }
 // Perimeter bastion. Two ground levels meet at the eastern service stair.
 const plan=[[-40.5,-8.2],[-28.6,-23.6],[28.6,-23.6],[40.5,-8.2],[40.5,8.2],[28.6,23.6],[14,36],[-14,36],[-28.6,23.6],[-40.5,8.2]];
 prism(plan,2,9.44,D);prism(plan,9.44,9.86,C);
 next('paving');prism(plan,9.86,10,'#9b978e');next('concrete');
 const inside=(x,z)=>plan.every(([X,Z],i)=>{let [a,b]=plan[(i+1)%plan.length];return (a-X)*(z-Z)>=(b-Z)*(x-X)-.005});
 const ramp=bridgeDeckY;
 floor((x,z,footY=10)=>{
   if(inside(x,z))return 10;
   if(bridgeContains(x,z)&&z>=BRIDGE.headZ-.05&&z<=BRIDGE.toeZ&&(footY>6||Math.abs(footY-ramp(z))<.65))return ramp(z);
 });
 // At the foot of the viaduct the two walk planes meet; only the underside
 // with insufficient headroom blocks pedestrians approaching from below.
 const [rampL,rampR]=bridgeFit(140);
 collide(rampL,135.80,rampR,141.95,-1,1.14);
 // Foundation joints; the short piers spring out from the corner walls.
 // Edge frames used to start their posts at the first but not the last
 // vertex. On a reflected corner that placed the cap on the wrong tangent.
 // The flanks now share a fabrication; one post per corner on the chamfer,
 // never another post at the same endpoint on an adjoining face.
 function perimeterBay(i){
   const [x1,z1]=plan[i],[x2,z2]=plan[(i+1)%plan.length];
   const len=Math.hypot(x2-x1,z2-z1), ex=(x2-x1)/len, ez=(z2-z1)/len;
   function P(t,h=0,n=0){return [x1+t*ex+ez*n,h,z1+t*ez-ex*n]}
   const run=(offset,b,t,d,color,inset=0)=>beam(P(inset,(b+t)/2,offset),P(len-inset,(b+t)/2,offset),d,t-b,color);
   run(.07,2.26,2.64,.31,J);run(.02,6.14,6.23,.12,J);run(.03,8.72,8.87,.16,J);
   run(.06,9.48,10.12,.54,S);run(.06,10.12,10.16,.54,W);
   const n=Math.ceil(len/6);
   for(let j=0;j<=n;j++){
     const a=j*len/n;
     if(j<n){
       beam(P(a+.02,6.3,-.06),P(a+len/n-.02,6.3,-.06),.32,5.23,random()<.5?'#87847e':'#928d86');
       for(let h of [3.34,6.23,8.51]){
         beam(P(a+.005,h,.11),P(a+len/n-.02,h,.11),.04,.043,J);
       }
       for(let e=1;e<4;e++){
         let p=P(a+e*len/n/4,3,.12);
         beam(p,P(a+e*len/n/4,9.4,.12),.033,.045,J);
       }
     }
     const onCorner=j===0||j===n;
     if(onCorner?i!==0:i!==9&&(j%2)!==0)continue;
     const path=[[-.09,2.27,9.7,2.4,D],[.17,9.1,10.40,2.55,C],[.17,10.40,10.48,2.47,W]];
     for(const [out,b,t,w,cl] of path){
       beam(P(a-w*.5,(b+t)/2,out),P(a+w*.5,(b+t)/2,out),1.4,t-b,cl,.035)
     }
     const p=P(a,2.31,.59);collide(p[0]-.76,p[2]-.76,p[0]+.76,p[2]+.76,2.29,9.84);
   }
 }
 pairedPlant('rear diagonal podium returns',()=>perimeterBay(0));
 perimeterBay(1); // reflection-invariant full-width rear wall
 pairedPlant('lateral podium fascia',()=>perimeterBay(9));
 // Preserve the existing dressing random stream after obsolete bays.
 for(let i=0;i<24;i++)random();
 for(const side of both){
   // Ends of vertical construction joints, steel maintenance door.
   const x=side*40.5;
   box(x,2.3,0,1.5,5.3,9.3,A,.14);
   box(x+.81*side,2.3,0,.28,4.95,8.63,F,.06);
   for(let k=0;k<13;k++)box(x+side*.97,2.3+k*.352,0,.07,.311,8.35,J);
   for(const t of both){
     box(x+side*.8,2.3,t*4.47,1,5.3,.63,C,.12);
     doorLight(x+side*1.34,5.98,t*4.44,.08,.51,.18);
   }
   box(x+side*.8,7.56,0,1.65,.5,9.8,S,.1);
   collide(x-1.62,-4.9,x+1.62,4.9,2.2,9.9);
   collide(34.25*side-6.25,-3.55,34.25*side+6.25,3.55,9.8,39.7);
 }
 // Both stairs use the real 44-tread right-hand flight, including walk
 // surface, portal headroom, handrails and mirrored capsule obstacles.
 pairedPlant('porch access stair',()=>buildEastStair({box,beam,tube,rolledStairRail,rings,collide,next,bridgeFit,floor}));
 // Viaduct: beam decks, cross bearings and compression shoes. The
 // centerline is the physical chamber axis, not a fitted screen feature.
 // Share the rigid section with the carrier, ground, fixtures and snow.
 function bridgeCollider(x1,z1,x2,z2,b,t) {
   const zlo=Math.min(z1,z2),zhi=Math.max(z1,z2);
   const lo=Math.min(bridgeX(x1,zlo),bridgeX(x1,zhi));
   const hi=Math.max(bridgeX(x2,zlo),bridgeX(x2,zhi));
   collide(lo,z1,hi,z2,b,t);
 }
 bridgeRegistered=true;
 next('paving');
 tapered([BRIDGE.headZ,BRIDGE.rampZ,BRIDGE.toeZ].map(z=>[z,0,ramp(z)-1.7,ramp(z),2*BRIDGE.halfWidth,0]),'#aaa69c');
 next('concrete');
 for(const s of both){
   for(let i=0;i<4;i++){
     const x=s*(.96+i*1.96);
     box(x,7.62,75.6,.45,.78,79.1,D,.035);
   }
   for(let i=0;i<19;i++){
     const z0=BRIDGE.headZ+i*BRIDGE.lampPitch*.5,z1=z0+BRIDGE.lampPitch*.5,x=s*BRIDGE.railX;
     course(x,z0+.019,x,z1-.019,9.69,10.58,.36,C);
     course(x,z0+.019,x,z1-.019,10.58,10.62,.37,W);
     course(x+s*.16,z0,x+s*.16,z1,8.47,8.73,.18,D);
     if(i%2===0){
       box(x,9.97,z0+.28,.52,.89,.53,D,.052);
       doorLight(s*BRIDGE.lampX,BRIDGE.lampY-.09,BRIDGE.lampZ0+i*BRIDGE.lampPitch*.5,.028,.18,.21);
       box(x,10.86,z0+.28,.5,.06,.52,W,.02);
     }
   }
   for(let x of [6.68,6.86,7.32])course(x*s,36,x*s,115,10.006,10.018,x===6.68?.07:.035,x===6.68?'#c6beb0':D,0);
   beam([s*7.85,10.29,115],[s*7.85,.29,147.5],.36,.62,C,.03);
   for(let j=0;j<44;j++){
     bridgeCollider(s*7.85-.19,36+j*79/44,s*7.85+.19,36+(j+1)*79/44,7.45,11);
   }
   for(let i=0;i<13;i++){
     const z=115+2.5*i;
     bridgeCollider(s*7.85-.19,z,s*7.85+.19,z+2.5,ramp(z+2.5)-.08,ramp(z)+.62);
   }
 }
 // Flush construction joints are integrated into the deck material (see deck.js).
 for(let z of [49.55,74,98.4,114.9]){
   box(0,6.78,z,16.15,1.77,1.55,'#8d8981',.29);
   for(let side of both){
     let x=side*(z===49.55?4.68:6.57); // clear the lower approach to the side stair
     loft([[-.1,x,z,3.19,4.42,.26],[1.57,x,z,2.59,2.53,.21],[5.06,x,z,2.32,1.76,.17],[6.94,x,z,3.3,1.78,.22]],C);
     box(x,6.43,z,3.58,.38,1.99,A,.15);
     box(x,7.98,z,2.2,1.99,2.26,C,.16);
     bridgeCollider(x-1.61,z-2.21,x+1.61,z+2.21,-1,9.95);
   }
 }
 bridgeRegistered=false;
 // Accessible chamfered gateway, service walls and upper bridge.
 // Preserve the cast envelope; subtract the full hall and the entrance throat.
 // Exterior chamfers are the same as on the solid first-walk block.
 const wing=[[-20.8,-18],[-9.4,-18],[-9.4,14],[-20.8,14],[-24,10.8],[-24,-14.8]];
 prism(wing,10,34,D);
 prism(wing.map(([x,z])=>[-x,z]).reverse(),10,34,D);
 box(0,10,-15.5,18.8,24,5,D);
 box(0,28.50,-2.5,18.8,5.50,21,D);
 // Cast the shutter head cavity from its measured full travel. The fixed
 // external aris and sill stay put; the moving leaf does not vanish into
 // solid concrete, and its back plate does not strike the room-side soffit.
 const pocketBox=(x,b,z,w,h,d,col,cut=0,back=col)=>carveLiftPocket({tri,quad,
   footprint:rect(w,d,cut).map(([u,v])=>[x+u,z+v]),bottom:b,top:b+h,outside:col,inside:back});
 pocketBox(0,14.7,11,18.8,19.3,6,D,0,'#645f5b');
 for(const s of both)pocketBox(s*6.60,10,11,5.60,4.70,6,D,0,'#645f5b');
 pocketBox(0,16.7,15.85,39,17.3,3.9,D,.6,'#645f5b');
 for(const s of both){
   box(s*12,10,15.8,15.8,6.7,4,C,.25);
   collide(s*12-7.9,12,s*12+7.9,18,9.8,17);
 }
 collide(-24,-18,-9.4,14,0,35);
 collide(9.4,-18,24,14,0,35);
 collide(-9.4,-18,9.4,-13,0,35);
 collide(-9.4,8,-3.80,14.06,9.8,15);
 collide(3.80,8,9.4,14.06,9.8,15);
 box(0,31.49,0,61,9.71,34.4,C,1);
 box(0,41.2,0,61,4.36,32.78,G,1);
 // Slab under the four stepped archive roofs. The cross-shaped upstand
 // above this level is closed by the shared terrace in details.js.
 box(0,45.56,0,61,1.44,34.4,C,1);
 // Walk-up scale. A separate machined lift leaf opens into the airlock
 // behind the load-bearing concrete portal. Handles move with the leaf.
 next('metal');
 const graphite='#35363b',teal='#393e43',yellow='#ad864c',iron='#45454a',steel='#777779',pane='#25272d';
 function shutter(x,y,z,w,h){
   box(x,y,z,w,h,.22,F,.056);
   for(let i=0;i<6;i++){
     const a=x+w*((i+.5)/6-.5), wc=w/6-.027;
     box(a,y+.106,z+.13,wc,h-.17,.134,i%2===0?iron:teal,.055);
     box(a,y+.32,z+.21,wc*.82,h*.43,.044,graphite,.019);
     box(a,y+h*.55,z+.22,wc*.77,h*.31,.061,F,.026);
     box(a,y+h*.57,z+.25,wc*.67,h*.266,.043,i===1||i===4?'#5a4b41':K,.018);
     for(let d of [.645,.735,.824])box(a,y+h*d,z+.276,wc*.76,.037,.035,A);
   }
   for(let s of both){
     const a=x+s*(w*.5-.051);
     box(a,y,z+.26,.155,h,.29,A,.049);
     for(let j=0;j<4;j++) box(a,y+.12+j*(h-.34)/3,z+.26,.24,.15,.33,J,.023);
   }
   for(let d of [.032,.506,.88,.96])box(x,y+h*d,z+.26,w,.099,.177,iron,.032);
   box(x,y,z+.24,.17,h,.32,U,.047);
 }
 next('gate');
 shutter(0,10,14.11,7.83,4.79);
 shutterPulls({face:14.11+.21+.044/2,box,tube,conduit});
 // A braced plate on the room side avoids showing the hollow façade in return.
 box(0,10.03,13.967,7.80,4.71,.073,G,.039);
 for(const s of both){
   box(1.92*s,10.25,13.908,3.61,4.24,.055,K,.081);
   for(const q of both)box((1.92+q*1.64)*s,10.29,13.862,.12,4.17,.061,A,.02);
 }
 for(const y of [10.25,12.46,14.40])box(0,y,13.834,7.46,.10,.088,iron,.024);
 next('metal');
 pocketBox(0,14.77,14.57,8.12,1.92,1.2,A,.18,'#38383d');
 // Moving-leaf safety remains in gate.js. Only the three fixed guide
 // profiles that project farther inward than their jamb get their own
 // bounds; use their actual cast/fixture dimensions, not a wider throat.
 const fixedTrim=(x,y,z,w,h,d)=>collide(x-w*.5,z-d*.5,x+w*.5,z+d*.5,y,y+h);
 for(const s of both){
   pocketBox(3.94*s,10.03,16,.44,5.72,3.79,A,.16,'#38383d');
   box(3.75*s,10.15,15.89,.18,4.89,1.78,graphite,.055);
   for(let i=0;i<7;i++){
     const guide=[3.64*s,10.32+.67*i,15.89,.13,.032,1.67];
     box(...guide,steel); fixedTrim(...guide);
   }
   const bumper=[3.71*s,10.68,16.92,.25,1.37,.49],lens=[3.58*s,11.32,16.94,.034,.18,.23];
   box(...bumper,U,.071); fixedTrim(...bumper);
   doorLight(...lens,'#e5b181'); fixedTrim(...lens);
   box(3.93*s,10,17.50,.57,5.34,.68,'#79746e',.046);
   for(let i=0;i<11;i++){
     const y=10.26+i*.373;
     beam([3.73*s,y,17.884],[4.13*s,y+.192,17.884],.041,.125,i%3===1?R:yellow);
   }
   box(s*4.95,10,17.99,1.31,5.25,.62,F,.095);
   box(s*4.95,10.34,18.28,.88,4.72,.25,A,.083);
   box(s*4.97,11.48,18.43,.35,1.11,.16,F,.033);
   doorLight(s*4.97,11.755,18.537,.174,.689,.065,'#ffab51');
   for(let j=0;j<6;j++)box(s*4.97,11.77+j*.131,18.575,.217,.019,.024,iron);
   // Cast corner jambs, curb protectors and inspection posts.
   next('concrete');
   for(let y of [10,10.53,12.73,13.88,14.76]){
     const h=(y===10?.5:y===10.53?2.17:y===12.73?1.12:y===13.88?.85:1.58);
     box(6.05*s,y,18,1.03,h,1.52,y<10.5?D:C,.096);
   }
   next('metal');
   box(s*3.22,10,18.5,.26,.89,.29,K,.05);
   box(s*3.22,10.75,18.5,.265,.17,.30,yellow,.05);
   box(s*3.22,10.91,18.5,.28,.1,.32,A,.05);
   collide(s*3.22-.135,18.36,s*3.22+.135,18.65,10,11.04);
   collide(s*5.3-1.21,17.63,s*5.3+1.21,18.77,10,16.3);
   collide(s*3.95-.32,14,s*3.95+.32,17.75,10,16.3);
   // Side access bays are splayed so the route is visible at eye level.
   shutter(s*13.51,10.05,17.89,5.26,4.04);
   box(s*13.51,14.07,18.37,5.66,.62,1.3,A,.13);
   doorLight(s*13.51,14.12,18.94,3.58,.091,.17,'#ddae7d');
   for(let e of both) {
     const x=s*13.51+e*2.83;
     box(x,10,18.13,.39,5.81,.95,D,.067);
     box(x,10,18.20,.50,.92,1.04,C,.084);
     box(x,10.95,18.28,.46,.20,.89,J,.06);
   }
   collide(s*13.51-3.09,17.73,s*13.51+3.09,18.59,10,16);
 }
 // The host owns the moving gate safety collision.
 for(let i=-4;i<=4;i++)beam([i*.84,15.10,14.83],[i*.84,15.10,18.45],.18,.4,K);
 pocketBox(0,15.16,16.65,8.36,1.5,4.33,iron,.1,'#38383d');
 box(0,15.39,18.8,9.68,1.21,.25,graphite,.064);
 box(0,15.63,18.962,5.1,.51,.22,U,.042);
 doorLight(0,15.82,19.089,4.62,.129,.054,'#ffc179');
 for(let j=-3;j<=3;j++)box(j*.7,15.70,19.122,.036,.34,.06,A);
 box(0,16.61,18.78,11.58,.37,.93,C,.13);
 box(0,16.98,18.78,11.48,.073,.82,W,.018);
 for(const h of [17.06,21.34,25.62,29.90]){
   const top=h>29;
   box(0,h,17.99,35.98,.47,.91,K,.105);
   box(0,h+.33,18.45,36.12,.23,.35,C,.05);
   for(let j=-8;j<=8;j++){
     const x=j*2.09;
     box(x,h+.49,17.926,2.049,top?1.51:2.44,.33,j%3===0?teal:K,.053);
     if(!top){
       box(x,h+.73,18.096,1.98,1.83,.063,j%5===0?'#5a473c':pane);
       if(h===17.06 && j>=-3 && j<=3)doorLight(x,h+1.25,18.139,2.02,.142,.051,j%3===0?'#aa6b42':'#754833');
       for(let u of [-.6,0,.6])box(x+u,h+.69,18.171,.057,1.91,.09,A);
       box(x,h+2.545,18.056,2.07,.21,.4,A);
       box(x,h+2.96,18.041,2.06,1.29,.46,j%2===1?I:D,.038);
       if(j%3===1)for(let k=0;k<4;k++)box(x,h+3.18+k*.248,18.276,1.74,.123,.035,J);
     }
   }
 }
 for(const s of both){
   // Centred support stacks: laminated riser slabs split by black shadow gaps.
   for(const x of [6.4,10.1,16.85]){
     box(s*x,10,18.31,.76,21.5,.71,G,.065);
     for(let j=0;j<5;j++){
       const y=10.07+4.29*j;
       box(x*s,y,18.61,.58,4.18,.56,j%2===0?D:I,.11);
       box(x*s,y+.06,18.79,.44,.17,.32,A,.023)
     }
     collide(x*s-.451,17.7,x*s+.451,18.89,10,31);
   }
   // Duct risers have split collars and layered weather caps, not a painted line.
   for(let k=0;k<3;k++){
     const x=(7.19+.65*k)*s,r=.15+.073*k;
     cyl(x,10.09,18.85,r,20.1,k===0?R:k===1?L:K,10);
     for(let j=0;j<5;j++)cyl(x,10.33+4.23*j,18.85,r+.061,.21,A,10);
     tube([x,30.19,18.85],[x,31.99,17.02],r,k===0?R:k===1?L:K,10);
   }
   collide(s*7.9-1.22,17.8,s*7.9+1.22,19.22,10,31);
 }
 // The transfer bridge is a trussed recessed gallery above the service roof.
 for(const face of both){
   next('metal');
   for(let i=-8;i<=8;i++){
     const x=i*2.43;
     box(x,41.41,face*16.485,2.348,3.95,.17,i%4?'#332e2f':'#4f3932',.04);
     box(x,41.7,face*16.60,2.31,.46,.101,i%4===0?'#ba7150':'#87553f');
     for(const u of [-.58,.58])box(x+u,41.41,16.65*face,.054,4.12,.16,A);
     box(x,42.44,16.65*face,2.39,.16,.15,steel);
     box(x,43.96,16.68*face,2.4,.115,.15,iron);
     box(x+1.214,41.28,16.79*face,.19,4.28,.51,A,.055);
   }
   for(const s of both)for(let i=0;i<4;i++){
     let x=s*(5.65+3.55*i);
     beam([x,41.24,16.9*face],[x+s*1.63,45.56,16.9*face],.342,.41,iron,.051);
     beam([x,41.24,17.10*face],[x+s*1.63,45.56,17.10*face],.14,.08,D,.03);
   }
   for(let y of [41.10,45.55]){
     box(0,y,16.97*face,37.5,.19,.76,A,.059);
     box(0,y+.19,17.23*face,37.5,.09,.28,S,.022)
   }
   next('concrete');
   for(let j=-4;j<=4;j++){
     const x=j*3.46;
     box(x,31.71,17.14*face,3.43,8.93,.24,j%2===0?C:'#aca99f',.045);
     for(let y of [32.43,39.5])for(let u of [-1,1])box(x+u*1.45,y,17.279*face,.09,.15,.05,D);
   }
   for(const s of both){
     box(s*17.81,32.42,17.44*face,5.27,17.57,.58,D,.16);
     for(let k=0;k<2;k++){
       const x=(16.48+k*2.94)*s;
       box(x,41.12,17.58*face,2.36,8.89,1.18,C,.17);
       box(x,49.7,17.42*face,2.39,.381,1.54,S,.13);
     }
     box(17.95*s,41.12,17.8*face,.42,8.88,.21,TARNISH);
     for(let y of [37.08,40.92])box(17.78*s,y,17.78*face,5.45,.092,.23,I,.035);
   }
 }
 // Four drill halls. Rotating the same rib frame around each bearing keeps the
 // spacing of the centre rail, anchor shoes and twin concrete spars consistent.
 for(const sz of both)pairedPlant(sz>0?'front load frame and carriage':'rear load frame and carriage',()=>{
   const sx=-1;
   const x=DRUM_X*sx,z=11.7*sz;
   next('concrete');
   cyl(x,2.2,z,7.35,26.2,'#968f84',56);cyl(x,28.4,z,8.25,1.4,A,56);
   for(const h of [10.63,14.82,18.96,22.83,27.21]){
     cyl(x,h,z,7.39,.082,'#494541',56);
     cyl(x,h+.082,z,7.41,.11,'#a09a8f',56)
   }
   for(let i=0;i<14;i++){
     const a=i/14*Math.PI*2+.05;
     box(x+7.343*Math.sin(a),10.61,z+7.343*Math.cos(a),.073,17.9,.073,J)
   }
   // Short chord bands approximate the round stem without invisible
   // corners at eye height or a penetrating camera on the cardinal axes.
   for(let j=-7;j<=7;j++){
     const span=Math.sqrt(7.40*7.40-j*j);
     collide(x-span,z+j-.51,x+span,z+j+.51,2,29.8);
   }
   // Open transfer arch; the bottom of its block is recessed behind the glazing.
   const archiveTop=archiveLevels(sx,sz)[0];
   box(26*sx,10,10.36*sz,14.2,archiveTop-10.122,11.62,C,.59);
   const compressionHead=41.02;
   box(18.31*sx,10,16.56*sz,3.96,compressionHead-10,3.44,C,.38);
   box(18.67*sx,23.91,18.18*sz,2.84,8.65,1.02,S,.21);
   beam([14.4*sx,31.72,17.72*sz],[17.75*sx,28.04,17.72*sz],1.68,1.48,C,.26);
   beam([14.3*sx,31.09,17.76*sz],[17.41*sx,27.68,17.76*sz],1.7,.13,D,.03);
   collide(26*sx-7.1,10.36*sz-5.81,26*sx+7.1,10.36*sz+5.81,9.5,archiveTop);
   collide(18.31*sx-1.98,16.56*sz-1.72,18.31*sx+1.98,16.56*sz+1.72,10,compressionHead);
   const ux=sx*.627,uz=sz*.7790193;
   // An authored metre of steel, bolt pitch or support span stays a metre.
   // The four independent sockets can differ, but never shear their shared
   // local-to-world planting frames to fit an oblique photograph.
   const Q=(i,t,y)=>[x+uz*i+ux*t,y,z-ux*i+uz*t];
   // Profile: distance, lateral offset, soffit, crown, width, edge chamfer.
   function arm(profile,col,finish=0) {
     const first=finish?(groups.get(material)?.p.length||0)/3:0;
     rings(profile.map(([t,i,b,h,w,c=.12])=>rect(w,h-b,c).map(([u,v])=>Q(u+i,t,(h+b)/2-v))),col)
     if(finish){const g=groups.get(material);(g.westCarriage??=[]).push([first,g.p.length/3,finish]);}
   }
   for(const side of both){
     const s=side;
     next('concrete');
     const rib=[[-8.6,5.97*s,21.1,34.54,3.66,.26],[-3,5.93*s,18.66,29.41,4.31,.36],
      [2,6.21*s,16.09,23.47,4.2,.34],[10.8,7.91*s,15.99,22.63,4.0,.29],
      [12.24,8.24*s,15.16,22.02,4.17,.34],[26.66,8.26*s,4.87,8.59,4.08,.38],
      [27.38,8.25*s,5.21,7.93,3.71,.39]];
     const inboard=sz>0&&s===-sx;
     if(inboard){
       // Aim the cast support at its actual building socket. Derive valid
       // t,i stations from world centres and merge into the SAME rib mesh.
       // This replaces the former floating add-on haunch and its clipped end.
       const socket=(xx,zz,b,h,w,c)=>{const dx=sx*xx-x,dz=zz-z;return [ux*dx+uz*dz,uz*dx-ux*dz,b,h,w,c]};
       const rebuilt=[
         socket(17.22,17.93,29.43,36.79,4.12,.34),
         socket(18.08,19.08,26.89,35.51,4.31,.38),
         socket(20.65,20.47,22.73,31.82,4.57,.39),
         socket(23.78,21.56,18.55,26.52,4.49,.34),
         socket(27.70,23.11,16.66,23.63,4.14,.32)
       ];
       rib.splice(0,3,...rebuilt);
     }
     if(sx<0&&sz<0){
       // Ref cut shows thicker concrete than the old pencil web. Retain
       // the top surface and fill the lower edge within the same footing.
       for(const [j,h]of [[1,.58],[2,1.86],[3,2.54],[4,2.37],[5,.93],[6,.89]])rib[j][2]-=h;
     }
     let returnPlate=null;
     if(sz>0&&s===sx){
       // The fixed outer load frames are the same casting planted on two
       // actual bearings. The mechanical guideways and the inner service
       // shoulder at the building socket still differ between the two halls.
       const at=(v,t,y)=>Q(sx*v,t,y);
       returnPlate=plantOuterBearing(at,next,beam,tube,(rows,col)=>{
         // This is the survey-defined continuous outer casting, not its steel
         // plates, foundation or grouted joints. Record only the two narrow
         // lower arris sweeps, with their real sides and section ends intact.
         const g=groups.get(material),first=(g?.p.length||0)/3;
         rings(rows,col,sx<0);
         if(material==='concrete'&&col==='#bcb6a9'){
           const grp=groups.get(material), faces=rows[0].length,last=rows.length-1;
           let start=first;
           for(let side=0;side<faces;side++){
             // Upper surface only, after the measured joint at t=12.596.
             // Store exact inner/outer loci from the authored physical contour,
             // well clear of the separate metal drip lips and shoulder faces.
             if(side===0)for(let j=7;j<last;j++){
               const a=start+6*j;for(let v=a;v<a+6;v++){
                 const x=grp.p[3*v],y=grp.p[3*v+1],z=grp.p[3*v+2];
                 let isInner=false,found=false;
                 for(const row of [rows[j],rows[j+1]])for(let k=0;k<2;k++)
                   if(Math.hypot(x-row[k][0],y-row[k][1],z-row[k][2])<.00001){found=true;isInner=k===0;}
                 if(!found)throw Error('Upper casting contour mismatch');
                 (grp.n19Ledges??=[]).push([v,isInner?0:1]);
               }
             }
             if([2,3,5,6].includes(side))(grp.castChamfers??=[]).push([start,last,side===5?1:side===2?2:side===6?3:0]);
             start+=6*last+(side>0&&side<faces-1?6:0);
           }
         }
       },collide);
       random();random();
     }else if(sx<0&&sz<0&&s>0){
       returnPlate=westReturn(Q,next,beam,tube,rings,collide);
       // Keep both weather-strip draws so seeded wear elsewhere is unchanged.
       random();random();
     }else{
     const weatherBands=both.map(()=>random()<.75?W:S);
     if(sx<0&&sz>0&&inboard){
       returnPlate=buildWestInnerCast({Q,rings,rib,shade:weatherBands[1]});
     }else{
       arm(rib,'#bcb6a9');
       returnPlate=seatCoping(Q,rings,rib,s,inboard,weatherBands);
     }
     coachShoe({rib,side:s,arm,Q,tube,next});
     }
     // The foundry's triangular enclosure mark is cast into the outside plate.
     const m=returnPlate;
     // Keep the registered mounting centre, but level the inspection sign
     // in gravity. Plate is rebated 12 mm into the casting; the stamped
     // triangle, four bolt heads and oxidised centre boss stand proud.
     const corners=[[17.50,13.974],[20.42,13.974],[20.42,11.95],[17.50,11.95]];
     rings([-.058,-.025].map(d=>corners.map(([t,y])=>m(t,y,d))),'#b0a99d');
     for(let k=0;k<4;k++){
       const [t,y]=corners[k],a=t<18.96?t+.145:t-.145,b=y<13?y+.139:y-.139;
       beam(m(t,y,-.008),m(...corners[(k+1)%4],-.008),.041,.039,'#6e6055');
       tube(m(a,b,-.026),m(a,b,.026),.061,A,6);
     }
     {
      beam(m(17.93,13.112,.021),m(19.99,13.112,.021),.113,.104,J);
     beam(m(17.93,13.112,.021),m(18.96,12.269,.021),.114,.128,TARNISH);
     beam(m(19.99,13.112,.021),m(18.96,12.269,.021),.114,.128,TARNISH);
     }
     tube(m(18.96,13.135,-.025),m(18.96,13.135,.122),.264,J,12);
     tube(m(18.96,13.135,.115),m(18.96,13.135,.155),.209,R,12);
     // Long black guide rails and their protective caps escape from the
     // central inset. Trims are separate so grazes pick up the narrow edges.
     const v=side*4.96;
     arm([[4.5,v,15.33,18.91,1.09,.11],[12.21,v,14.1,19.04,1.17,.13],[20.99,v,8.16,11.17,1.13,.16],[29.94,v,2.56,4.99,1.22,.2],[32.10,v,2.28,3.48,1.34,.16]],G);
     for(let d of [-.45,.45]){
       beam(Q(v+d,4.5,18.91),Q(v+d,12.21,19.04),.114,.23,"#686768",.042);
       beam(Q(v+d,12.21,19.04),Q(v+d,20.99,11.17),.114,.23,"#686768",.042);
       beam(Q(v+d,20.99,11.17),Q(v+d,29.84,5.01),.117,.22,"#686768",.04);
     }
     for(let d of [18,25,30]){
       const y=d===18?13.82:d===25?8.4:4.76;
       beam(Q(v-.61,d,y),Q(v+.61,d,y),.30,.44,'#48494e',.044);
     }
     arm([[29.22,v,2.25,3.27,1.94,.18],[31.7,v,2.25,2.96,2.09,.19],[32.61,v,2.25,2.54,2.25,.09]],A);
     for(let d of [-.67,.67])tube(Q(v+d,31.69,2.69),Q(v+d,31.69,3.14),.129,A,6)
   }
   next('metal');
   if(sx<0&&sz>0)westWorkingThroat({Q,arm,beam,rings:(...r)=>{
     // Only this authoring call produces the four 126×112mm strips. The
     // solid webs and shields use arm(), the two lower stops use beam().
     const g=groups.get(material),first=g.p.length/9;
     rings(...r);(g.wearStrips??=[]).push([first,g.p.length/9]);
   }});
   else{
   arm([[4,0,14.95,19.08,9.9,.55],[11.96,0,13.30,18.95,9.55,.52],
        [20.63,0,7.38,11.49,9.21,.48],[26.6,0,2.63,6.44,8.87,.35],[29.16,0,2.28,3.93,8.58,.25]],F);
   arm([[5.22,0,16,19.65,7.7,.26],[11.56,0,17.02,19.6,7.75,.31],
        [20.9,0,10.03,11.74,7.86,.24],[22.57,0,9.91,10.54,6.19,.21]],A);
   arm([[5.32,0,18.79,19.73,6.13,.17],[11.57,0,18.1,19.70,6.39,.19],[20.95,0,10.55,11.84,6.18,.21],[21.84,0,10.50,11.03,4.62,.21]],'#414248');
   for(let d of both){
     for(let i=0;i<2;i++){
       const o=(3.41+i*.66)*d;
       beam(Q(o,5.4,19.61),Q(o,11.7,19.61),.156,.167,i?K:L);
       beam(Q(o,11.7,19.61),Q(o,20.71,11.97),.15,.127,i?A:L);
     }
     beam(Q(2.94*d,20.47,11.99),Q(2.11*d,21.87,10.91),.115,.12,L);
     beam(Q(3.47*d,23.2,9.34),Q(3.48*d,30.66,3.16),.45,.51,'#525357',.13);
   }
   }
   arm([[22.06,0,9.41,10.33,4.99,.13],[23.7,0,8.33,9.23,4.3,.12],[28.74,0,4.04,6.31,2.37,.14],[30.18,0,3.73,4.79,2.17,.13]],'#404044',sx<0&&sz>0?12:0);
   arm([[28.05,0,2.29,4.1,6.92,.39],[30.09,0,2.29,4.02,6.63,.38],[30.24,0,2.29,3.82,6.33,.31]],J);
   for(let j=-2;j<=2;j++)beam(Q(j*.94,30.27,2.31),Q(j*.94,30.27,3.81),.08,.12,'#716d65');
   // A pedestrian may cross under the raised arch but not through the shoes.
   for(let t=19;t<=32;t+=2)for(let i=-9;i<=9;i+=2){
     if(sx<0&&sz<0&&i>5)continue;
     if(sz>0&&sx<0&&i< -5.7)continue; // real outboard shoe has independent contacts
     if(t>29&&Math.abs(i)>6.1||t<21&&Math.abs(i)>5.7)continue;
     const [cx,,cz]=Q(i,t,0),rad=sx<0&&sz>0&&t>=27?1.23:1.16;
     collide(cx-rad,cz-rad,cx+rad,cz+rad,2,8.32);
   }
   if(sx<0&&sz>0)for(const i of [-4.96,4.96])for(const t of [32.08,32.57]){
     const [cx,,cz]=Q(i,t,0);
     collide(cx-.785,cz-.86,cx+.785,cz+.86,2.24,3.15);
   }
 });
 // Advance past the retired east-only dress draws; do not reseed the district.
 for(let i=0;i<8;i++)random();
 // Black relay crown. Open air between the two blades; all collars, flanges and
 // exposed conductors stand proud of the painted outer armour.
 next('metal');
 const X='#191b22',Y='#424349',N='#777579',B='#a37455', Z='#56555a';
 const post=(x,z,b,t,r,col,n=8)=>cyl(x,b,z,r,t-b,col,n);
 const ringTube=(x,z,y,r,h,col)=>cyl(x,y,z,r,h,col,16);
 // Narrow saddle buried into the facade, never filling the split in the crown.
 loft([[27.4,0,20.1,8,6.8,1.5],[34,0,19.7,14.8,10.9,2],[38.4,0,19.86,15.28,10.37,2],
       [42.3,0,19.73,14.84,9.86,2],[49.3,0,19.2,12.31,8.95,1.8],[60.7,0,19.2,9.18,5.25,.93]],F);
 for(const s of both){
   // Machined cheek plates terminate under inclined stop planes. Solve each
   // straight generatrix against each plane. The face does not develop a
   // diagonal kink even with raking light or an oblique camera.
   const bladeHull=(profile,bottom,top,paint)=>{
     const order=s<0?[...profile].reverse():profile;
     rings([bottom,top].map(bound=>order.map(point=>{
       const a=point(0),b=point(1),f=h=>typeof bound==='number'?bound:bound(...h);
       const y=f(a)/(1-(f(b)-f(a))),p=point(y);
       return [s*p[0],y,p[2]];
     })),paint)
   };
   const bladeSection=y=>{
     const h=y-64.6,i=1.684-.0095*h,o=5.725-.0862*h;
     const front=x=>22.235-.076*h-.046*(x-i),back=x=>18.089+.20*(x-i)+.0065*h;
     return {i,o,back,front};
   };
   const vane=(u,v)=>y=>{
     const {i,o,back,front}=bladeSection(y),x=u<0?o+u:i+u;
     return [x,y,(v<0?front(x):back(x))+v];
   };
   const cut=(x,y,z)=>91.02-1.405*x+.158*(z-19.42);
   const shoulder=(a,d=0)=>y=>{
     const {o,front}=bladeSection(y),w=.614-.014*(y-64.6);
     const x=o-.09-w*a+d;
     return [x,y,front(x)-.1-.918*(1-a)*w];
   };
   const profile=[vane(.17,.012),vane(-.27,.012),vane(-.09,.23),shoulder(0),
                  shoulder(1),vane(.19,-.10),vane(.01,-.29),vane(.01,.18)];
   bladeHull(profile,62.48,(x,y,z)=>cut(x,y,z)-.54,K);
   // Paired cap rails leave a recessed drain channel across the inclined
   // cut. Keep each cheek in its own half so the sky slot stays open.
   const cap=(x,y,z)=>cut(x,y,z)+.079-.154*(x-1.62);
   const fold=[vane(.01,-.74),vane(.32,-.74),vane(.32,-.032),vane(.25,-.012),
               vane(.016,-.014),y=>{const {i,front}=bladeSection(y);return [i-.101,y,front(i)-.055]}];
   bladeHull(fold,63.25,cap,X);
   const panelEdge=dz=>y=>{const [x,h,z]=shoulder(1,-.049)(y);return [x,h,z+dz]};
   const panel=[vane(.37,-.403),panelEdge(-.303),panelEdge(.049),vane(.37,-.051)];
   bladeHull(panel,63.23,cap,K);
   const ridge=[vane(.05,.092),vane(-.37,.092),vane(-.37,.48),vane(.05,.48)];
   bladeHull(ridge,63.31,(x,y,z)=>cap(x,y,z)+.108,K);
   const edge=[vane(-.21,.21),vane(-.004,.21),vane(-.004,.72),vane(-.21,.72)];
   bladeHull(edge,64.65,(x,y,z)=>cap(x,y,z)-.084,X);
   const web=(dx,dz)=>y=>{
     const {i,back,front}=bladeSection(y);
     return [i+dx,y,mix(back(i),front(i),.55)+dz]
   };
   bladeHull([web(-.078,-.144),web(.083,-.144),web(.083,.143),web(-.078,.143)],65.1,(x,y,z)=>cut(x,y,z)-.76,K);
   for(const h of [68.55,69.9,74.65,76.3,82.1]){
     // The four exposed inner rails share a +2.53 m register from the
     // right inner return. Use the same fabrication elevations opposite;
     // the concealed rear braces and the lower equipment rib stay put.
     const v=h===68.55?h:h+2.53;
     const rib=bladeSection(v);
     beam([s*(rib.i-.01),v,rib.back(rib.i)+.24],[s*(rib.i-.01),v,rib.front(rib.i)-.48],.09,.117,Y,.016);
     const {i,o,back}=bladeSection(h);
     beam([s*(i+.24),h+.04,back(i+.24)+.033],[s*(o-.34),h+.04,back(o-.34)+.033],.06,.075,Y);
   }
   // Lower tapered stone-metal fins. The shoulders are folded on a much
   // wider brake than the upper vane. The centre-facing return is inset.
   const socketSection=y=>{
     const h=65.2-y,i=.93+.002*h,o=5.75+.05*h,b=17.86-.009*h;
     const k=3.274+.0185*h,z=23.685+.125*h;
     const front=x=>z-.035*(x-k),fold=x=>z-.885*(x-k);
     return {i,o,b,k,z,front,fold};
   };
   const socket=(u,v)=>y=>{
     const {i,o,b,k,front,fold}=socketSection(y);
     const x=u<0?o+u:u>=1?k+u-1:i+u;
     return [x,y,v<0?(u<0?fold(x):front(x))+v:b+v+.064*(x-1.6)];
   };
   const face=[socket(.697,.035),socket(-.47,.035),socket(-.004,.501),
               socket(-.004,-.047),socket(1,-.047),socket(.26,-.047),socket(.008,-.3),socket(.008,2.98)];
   const weather=(x,y,z)=>65.225-.416*(z-23.685);
   const seat=(x,y,z)=>45.60+.124*(x-1.1)-.39*(z-25.95);
   const parting=x=>61.51-.689*x;
   bladeHull(face,seat,parting,Y);
   bladeHull(face,parting,x=>parting(x)+.072,F);
   bladeHull(face,x=>parting(x)+.072,(x,y,z)=>weather(x,y,z)-.151,Y);
   bladeHull(face,(x,y,z)=>weather(x,y,z)-.151,weather,A);
   const rail=[socket(.004,-.61),socket(.133,-.61),socket(.133,-.101),socket(.004,-.203)];
   bladeHull(rail,seat,weather,K);
   // Splayed exterior stiffener and its sunk seat in the cap.
   const flute=(dx,dz)=>y=>{
     const {o}=socketSection(y);
     return [o+dx,y,21.1+.074*(65.2-y)+dz];
   };
   const channel=[flute(-.32,-1.52),flute(.116,-1.52),flute(.32,-1.306),
                  flute(.32,.058),flute(.085,.249),flute(-.32,.249)];
   bladeHull(channel,49.77,(x,y,z)=>60.69-.57*(z-21),K);
   // Flush inspection insert beside each contact bank. Its datum comes
   // from the inclined front plane, including the small return recess.
   const leaf=(x,z)=>y=>[x,y,socketSection(y).front(x)+z];
   bladeHull([leaf(1.515,-.104),leaf(2.073,-.104),leaf(2.073,-.023),leaf(1.515,-.023)],49.13,52.51,X);
   bladeHull([leaf(1.556,-.039),leaf(2.032,-.039),leaf(2.032,-.004),leaf(1.556,-.004)],49.20,52.443,Y);
   const sill=[leaf(1.419,-.09),leaf(2.86,-.09),leaf(2.86,-.012),leaf(1.419,-.012)];
   bladeHull(sill,x=>47.325+.443*x,x=>47.442+.443*x,F);
   // Angled architectural join. The shoulder is supported by three
   // actual folded plates. A mitre plane joins their two roof slopes.
   const shieldSection=y=>{
     const h=y-44.5,k=3.872-.034*h,p=6.803-.028*h,o=8.216-.058*h;
     const face=x=>28.527-.562*(x-1.083)-.138*h;
     const mid=x=>face(k)-.786*(x-k);
     const edge=x=>mid(p)-1.58*(x-p);
     const t=mid(p),rear=t-1.521;
     return {k,p,o,t,rear,face,mid,edge};
   };
   const shellLine=fn=>y=>{
     const f=shieldSection(y),[x,z]=fn(f,y-44.5);
     return [x,y,z];
   };
   const bevelA=shellLine(f=>[f.k,f.face(f.k)]);
   const bevelB=shellLine(f=>[f.p,f.t]);
   const keyA=shellLine(f=>[f.k,f.rear]),keyB=shellLine(f=>[f.p-.714*1.521,f.rear]);
   const jamb=[shellLine(f=>[.86,f.rear]),keyA,bevelA,
               shellLine(f=>[1.08,f.face(1.08)]),shellLine(f=>[.86,f.face(1.08)-.184])];
   const wing=[keyA,keyB,bevelB,bevelA];
   const flare=f=>f.o-.107*(f.edge(f.o)-18.21);
   const cheek=[shellLine(f=>[f.p-.714*1.521-.108*(f.rear-17.27),17.27]),
                shellLine(f=>[flare(f)-.53,17.27]),shellLine(f=>[flare(f),18.21]),
                shellLine(f=>[f.o,f.edge(f.o)]),bevelB,keyB];
   const roof=(x,y,z)=>47.46-1.119*(z-25.87)+.035*(x-3.55);
   const mitre=(x,y,z)=>{
     const f=shieldSection(y);
     return x-f.p-.714*(z-f.t);
   };
   const sideRoof=(x,y,z)=>roof(x,y,z)-1.325*mitre(x,y,z);
   // A relieved underside gives the two folded bearing hoods room to
   // sit under the relay, even along the back of the stamped panel.
   const joint=(x,y,z)=>38.65-.454*(x-1.08)-.96*(z-shieldSection(y).face(x));
   const raised=(x,y,z)=>joint(x,y,z)+1.302*(x-shieldSection(y).k);
   const sideLow=(x,y,z)=>raised(x,y,z)-.736*mitre(x,y,z);
   const tier=(surface,d)=>(x,y,z)=>surface(x,y,z)+d;
   for(const [path,low,high,paint] of [[jamb,joint,roof,N],[wing,raised,roof,N],[cheek,sideLow,sideRoof,A]]){
     bladeHull(path,tier(low,-.61),low,F);
     bladeHull(path,low,tier(high,-.27),K);
     bladeHull(path,tier(high,-.27),tier(high,-.091),X);
     bladeHull(path,tier(high,-.091),high,paint);
   }
   // Edge beads follow the actual brake lines at both panel junctions.
   const edgeLine=(side,x,d)=>shellLine(f=>side?[f.p+x,f.t+d]:[f.k+x,f.face(f.k)+d]);
   for(const outer of [false,true]){
     const bead=[edgeLine(outer,-.041,-.019),edgeLine(outer,.037,-.089),
                 edgeLine(outer,.037,-.014),edgeLine(outer,-.041,.056)];
     bladeHull(bead,outer?raised:joint,tier(roof,-.283),A);
   }
   const seamPoint=(x,y)=>[x*s,y,shieldSection(y).mid(x)+.006];
   beam(seamPoint(shieldSection(42.165).k+.037,42.165),seamPoint(5.523,39.68),.041,.069,X);
   // Inset collector. Project the louvers, guides and cap into the same
   // shear as the front skin; their feet sit below the finished surface.
   const slat=(x,d)=>shellLine(f=>[x,f.face(x)+d]);
   const insert=(x0,x1,d1,d2,b,t,c)=>{
     bladeHull([slat(x0,d1),slat(x1,d1),slat(x1,d2),slat(x0,d2)],b,t,c);
   };
   insert(2.28,3.095,-.068,.031,40.11,42.24,F);
   for(let j=0;j<8;j++)insert(2.331,3.034,.02,.094,40.17+j*.261,40.303+j*.261,X);
   insert(2.498,2.605,-.012,.021,42.746,43.72,R);
   const strip=(x,d)=>shellLine(f=>[x,f.face(1.08)+d]);
   const central=(x0,x1,d1,d2,b,t,c)=>{
     bladeHull([strip(x0,d1),strip(x1,d1),strip(x1,d2),strip(x0,d2)],b,t,c);
   };
   const lip=(x,y,z)=>roof(.86,y,z);
   central(0,.86,-4.833,-.53,37.79,tier(lip,-.248),F);
   central(0,.86,-4.833,-.281,tier(lip,-.285),tier(lip,-.121),A);
   central(.77,.86,-4.76,-.215,tier(lip,-.133),lip,L);
   central(0,.845,-.845,-.219,44.07,tier(lip,-.234),L);
   central(.711,.878,-.601,-.153,38.53,44.28,K);
   central(.565,.711,-.509,-.289,38.6,44.074,X);
   central(0,.718,-.74,-.248,38.374,38.67,Y);
   central(0,.558,-.551,-.361,38.77,43.83,TARNISH);
   const conductor=y=>[s*.291,y,shieldSection(y).face(1.08)-.307];
   tube(conductor(38.55),conductor(44.21),.128,B,10);
   for(const h of [39.07,40.28,43.39])tube(conductor(h),conductor(h+.16),.156,A,10);
   for(const h of [38.84,40.33,43.36])central(0,.492,-.401,-.139,h,h+.207,h>42?N:F);
 }
 // Conductive grille. Its copper ribs stay behind the two front returns.
 // All the spacers and edge battens share the same slope as the casting.
 const grille=(x,b,off,w,h,d,col,cut=0)=>{
   rings([b,b+h].map(y=>rect(w,d,cut).map(([u,v])=>[x+u,y,24.005+.124*(60-y)+off+v])),col);
 };
 grille(0,45.87,-.95,1.91,15.39,1.54,F,.17);
 grille(0,50.45,-.147,1.14,10.04,.108,TARNISH,.04);
 grille(0,46.84,-.094,1.14,3.65,.24,Y,.048);
 for(const s of both){
   grille(s*.77,46.77,-.13,.19,13.77,.278,L,.05);
   grille(s*.487,50.48,-.036,.073,9.67,.162,B);
   grille(s*.338,46.98,.021,.042,3.46,.058,X);
 }
 for(let j=11;j<44;j++){
   const h=47.22+j*.294;
   grille(0,h,-.021,.91,.144,.174,j%8===0?L:B);
 }
 for(const h of [47.3,50.5,55.25,60.02])grille(0,h,.02,1.68,.205,.265,X,.07);
 for(const [y,h,r,c] of [[60.3,.76,1.39,Y],[61,.36,1.27,F],[61.3,.31,1.1,N],
                          [61.58,2.93,.97,K],[64.5,.47,.89,A],[64.96,.94,.658,X],[65.89,.86,.545,K]])
   ringTube(0,20.31,y,r,h,c);
 for(const [x,z,h] of [[-.303,20.21,72.21],[.281,20.37,73.09]]){
   post(x,z,66.68,67.62,.151,K);post(x,z,67.59,68.6,.087,A);post(x,z,68.56,h,.0595,L);
 }
 // Lower sleeve. The folded aprons are mitred along a common return,
 // not through the neighboring bearing cases. Behind them is a thin web.
 tapered([[22.9,0,30.35,38.65,3.84,.43],[27.6,0,30.35,38.34,3.77,.51],
          [28.74,0,30.41,37.55,3.75,.58]],F);
 tapered([[27.38,0,30.6,36.236,4.03,.77],[28.97,0,30.51,36.298,5.39,1.56],
          [29.495,0,30.48,36.312,5.615,1.54]],X);
 {
   const fold=(x,y)=>30.11-.559*(x-1.15)-.349*(y-35.78)+.184*Math.max(0,34.42-y);
   const strip=(s,y,x0,x1,depth,cut=null,d=0)=>{
     const loop=[[x0,-depth],[x1,-depth],[x1,0],[x0,0]].map(([x,h])=>{
       const t=cut?cut(x):y;
       return [s*x,t,fold(x,t)+h+d]
     });
     return s<0?loop.reverse():loop
   };
   for(const s of both){
     const base=strip(s,36.238,1.15,3.147,.124);
     const roof=x=>38.139-.454*(x-1.08);
     rings([base,strip(s,0,1.15,3.9,.124,roof)],Y);
     const low=x=>30.773+.186*x;
     const apron=[[0,1.634,2.571,.423,low],[0,1.715,2.794,.423,x=>low(x)+.18],
                  [31.963,1.821,3.132,.423],[32.667,2.509,3.687,.481],
                  [33.374,2.694,3.922,.423],[34.42,2.927,4.074,.237],
                  [35.54,1.816,3.219,.139],[36.238,1.15,3.147,.124]];
     rings(apron.map(([y,i,o,d,cut])=>strip(s,y,i,o,d,cut)),Y);
     rings(apron.map(([y,i,o,d,cut])=>strip(s,y,i+.054,i+.204,.084,cut,.037)),N);
     rings(apron.map(([y,i,o,d,cut])=>strip(s,y,o-.164,o-.092,.058,cut,.021)),A);
     rings([strip(s,0,1.754,2.495,.38,x=>low(x)-.169,-.105),
            strip(s,0,1.754,2.495,.38,x=>low(x)+.065,-.105)],F);
   }
   const plate=(y0,y1,w,back,out,c)=>rings([y0,y1].map(y=>
     [[-w,back],[w,back],[w,out],[-w,out]].map(([x,h])=>[x,y,fold(1.15,y)+h])),c);
   plate(36.238,38.107,1.15,-1.825,0,Y);
   plate(36.488,37.92,.046,-.05,.015,K);
   // Continuous sloped upper plane with a bronze inspection cover.
   // The octagonal socket stays visible around the entire shoulder.
   const fall=z=>35.685-1.173*(z-29.5);
   const shell=[[29.07,2.54,.976,32.04,.582],[29.55,2.561,.967,31.93,.593],
                [31.45,1.353,.901,29.9,.391],[33.42,1.27,.832,29.758,.333],
                [33.67,1.169,.817,29.924,.27]];
   rings(shell.map(([z,w,r,b,v])=>{
     const t=fall(z),h=t-.665*(w-r),j=b+.54*v;
     return [[-r,t],[r,t],[w,h],[w,j],[w-v,b],[-w+v,b],[-w,j],[-w,h]].map(([x,y])=>[x,y,z]);
   }),A);
   const cap=(z0,z1,w0,w1,lo,hi,c)=>rings([[z0,w0],[z1,w1]].map(([z,w])=>
     [[-w,hi],[w,hi],[w,lo],[-w,lo]].map(([x,h])=>[x,fall(z)+h,z])),c);
   cap(29.58,33.606,.883,.747,-.057,.081,L);
   cap(29.708,30.329,.678,.657,.055,.109,N);
   cap(32.19,33.544,.687,.653,.04,.149,G);
   cap(32.265,33.47,.6,.569,.116,.17,I);
   box(0,30.091,33.676,1.392,.247,.092,G,.033);
   for(let j=-2;j<=2;j++)box(j*.242,30.113,33.735,.124,.201,.069,J);
   for(const s of both){
     const x=.903*s;
     post(x,33.219,29.368,29.984,.287,F,10);
     post(x,33.219,29.296,29.514,.323,J,10);
     post(x,33.219,28.556,29.367,.184,G,8);
   }
 }
 // Transfer harness. The suspended return lies in a separate plane
 // in front of the doorway. Both ends plug into the same collector.
 {
   const ports=[[-.759,.095,F],[-.494,.14,TARNISH],[-.126,.194,G],
                [.316,.219,R],[.681,.121,B]];
   const trail=[
     [30,26.75],[27.8,26.62],[26.413,26.79],[25.639,27.251],
     [25.16,27.92],[24.71,29.46],[24.184,31.41],[23.8,32.375],
     [23.675,33.114],[23.677,33.296],[23.742,33.466],[23.864,33.602],
     [24.026,33.685],[24.207,33.705],[24.384,33.66],[24.532,33.555],
     [24.634,33.404],[25.11,32.159],[25.653,30.474],
     [26.066,29.705],[26.752,29.293],[27.526,29.145],[30,29.14]
   ];
   // Bisect the actual tangents at every bend. The signed mitre length
   // keeps corresponding edges parallel; no seams at the lower bend.
   for(const [x,r,c] of ports){
     const offset=trail.map(([y,z])=>{
       const u=Math.max(0,Math.min(1,(27.1-y)/3.5)),f=u*u*(3-2*u);
       return [0,y+f*(.181*x+.047*Math.cos(4*x)),z-f*x*.278]
     });
     const t=offset.slice(1).map((p,i)=>unit(add(p,offset[i],-1)));
     conduit(offset.map((p,i)=>{
       const u=t[i]||t[i-1],v=t[i-1]||t[i],d=unit(add(u,v));
       const h=cross([1,0,0],d),k=1/(d[1]*u[1]+d[2]*u[2]);
       return circ(r,10).map(([a,b])=>{
         const [,y,z]=add(p,h,b*k);
         return [x+a+.114*(y-30),y,z]
       });
     }),c);
   }
   box(-.06,29.643,27.969,2.868,.941,3.663,G,.306);
   for(const z of [26.75,29.14]){
     box(-.078,29.483,z,2.61,.311,.94,A,.139);
     box(-.101,29.327,z,2.441,.204,.762,U,.128);
   }
   box(-.393,26.772,27.986,2.137,.859,3.435,F,.198);
   box(-.379,27.164,27.986,2.214,.18,3.535,Y,.214);
   // The lower crosshead hangs on the weathered cheek plates.
   for(const s of both){
     loft([[26.94,1.314*s-.35,27.415,.71,1.578,.188],
           [27.481,1.361*s-.294,27.766,.794,2.852,.221],
           [29.371,1.533*s-.122,27.853,.754,3.232,.197],
           [30.871,1.581*s-.041,27.798,.621,3.314,.178]],G);
     const axle=x=>[x*s-.21,28.441,27.749];
     tube(axle(1.657),axle(1.927),.533,Y,12);
     tube(axle(1.913),axle(2.001),.405,F,12);
     tube(axle(1.953),axle(2.048),.189,J,8);
   }
   // A suspended keeper takes the weight of the outboard return.
   const clamp=[-.602,24.814,32.894],t=unit([0,.527,-1.308]);
   beam(add(clamp,t,-.098),add(clamp,t,.098),2.076,.623,G,.104);
   beam(add(clamp,t,-.039),add(clamp,t,.039),2.118,.646,J,.111);
   for(const s of both){
     const seat=add(clamp,[1,0,0],s*.981);
     tube([s*.903,28.754,33.219],seat,.044,J,8);
     tube(add(seat,[1,0,0],s*-.099),add(seat,[1,0,0],s*.153),.151,F,10);
   }
 }
 for(const s of both){
   const X0=8.94*s;
   // The three moving columns seat inside a narrow bearing between two
   // concrete cheeks. Only the upper casting spreads beyond that channel.
   const shaft=(a,t,d=0)=>[X0+s*a,27.8+t*.907858+d*.419278,25.11-t*.419278+d*.907858];
   beam(shaft(0,-.65,-.46),shaft(0,8.43,-.46),2.76,2.60,K,.32);
   beam(shaft(0,-.68,-.42),shaft(0,-.27,-.42),2.79,2.58,F,.34);
   beam(shaft(0,1.30,-.45),shaft(0,1.45,-.45),2.79,2.64,Y,.33);
   // Handed fabrication frame, in metres. Both door leaves are laid out on
   // an inclined plane. This is independent of viewing position and weather.
   const dN=unit([.64,.31,.704]),dU=unit([dN[2],0,-dN[0]]),dV=cross(dN,dU);
   const shell=(u,v,w)=>{
     const p=add(add(add([8.94,27.8,25.11],dU,u),dV,v),dN,w);
     p[0]*=s;return p
   };
   // Each ring is an intersection of machining planes. Changing the depth
   // moves the actual folded ridge; cap and return stay planar in raking light.
   const shroud=(planes,stops,paint)=>{
     const loop=([w,k])=>{
       const path=planes.map(([a,b,c,d],i)=>{
         const [e,f,g,h]=planes[i?i-1:planes.length-1];
         const j=d-c*w-k*Math.hypot(a,b),l=h-g*w-k*Math.hypot(e,f),det=a*f-b*e;
         return shell((j*f-l*b)/det,(a*l-e*j)/det,w);
       });
       return s<0?path.reverse():path;
     };
     rings(stops.map(loop),paint);
   };
   const door=(path,stations,paint)=>shroud(path.map(([u,v],i)=>{
     const [x,y]=path[(i+1)%path.length];
     return [y-v,u-x,0,u*y-v*x]
   }),stations,paint);
   const frame=[[.09,-1.86],[.23,-1.46],[1.62,4.1],[1.22,5.11],[-4.54,7.14],
                [-5.46,5.88],[-6,3.96],[-4.54,1.85]];
   const caseback=[[-.05,.7],[1.47,3.08],[2.43,6.79],[1.71,8.03],[-2.61,8.92],[-5.14,7.83],
                   [-5.61,4.66],[-4.4,2.49]];
   door(caseback,[[1.31,.19],[1.12,0],[-1.95,0],[-2.17,.42]],K);
   door(frame,[[1.47,.082],[1.36,0],[.53,.024],[.38,.17]],Y);
   door(frame,[[1.555,.19],[1.523,.141],[1.464,.141]],F);
   door(frame,[[1.604,.26],[1.58,.223],[1.541,.223]],Y);
   const hatch=[[-.65,-.58],[.24,3.59],[-.17,4.23],[-3.82,5.46],[-4.7,4.98],
                [-4.93,3.65],[-4.09,2.09]];
   door(hatch,[[1.642,.028],[1.639,0],[1.60,0]],X);
   door(hatch,[[1.688,.165],[1.669,.125],[1.639,.125]],K);
   for(const [u,v] of [[-.8,-.18],[-4.39,3.84],[-.46,3.75],[-3.54,4.94]]){
     tube(shell(u,v,1.67),shell(u,v,1.714),.073,Z,6);
   }
   const hood=[[.2961,.8124,.5023,9.87],[-.4115,.5554,.7227,8.05],
               [-.435,-1,.10,-4.74],[1.638,-1,.14,-3.59]];
   shroud(hood,[[2.65,.12],[2.53,0],[.73,0],[.48,.18]],Y);
   shroud(hood,[[2.701,.211],[2.688,.18],[2.647,.18]],K);
   // Fluted load-bearing legs. The existing concrete plinth, its sign
   // and its walk footprint stay fixed. The casting above it is canted.
   next('concrete');
   actuatorFoot({x:X0,box,collide,palette:{base:D,head:C,cap:S}});
   const U0=unit([-1.157,11.42,-7.573]),V0=unit([0,-U0[2],U0[1]]),W0=cross(U0,V0);
   const rail=(a,t,d=0)=>{
     const p=add(add(add([8.728,27.8,25.11],W0,a),U0,t),V0,d);
     p[0]*=s;return p
   };
   const turn=path=>s<0?path.reverse():path;
   const flange=(t,l,r,b,h,cut)=>turn(rect(r-l,h-b,cut).map(([a,d])=>rail(a+(l+r)/2,t,d+(b+h)/2)));
   const bed=(path,col,y0=15.074)=>rings([path.map(([x,y,z])=>[x,y0,z]),path],col);
   // Bottom plane of every casting has its own continuous vertical
   // return into the plinth; no tip is balanced on a chamfer.
   const housing=(l,r,topL,topR,b,h,t,c,col)=>{
     const lower=flange(-13.33,l,r,b,h,c);
     bed(lower,col);
     rings([lower,flange(t,topL,topR,b,h,c)],col);
   };
   housing(-1.58,1.212,-1.204,1.204,-2.425,-.828,-.998,.138,D);
   // The inboard rib transfers into the inner beam above the actuator.
   // It stays plumb in X; the stroke itself widens toward the foot.
   const cheek=(stations,c,col)=>{
     const path=stations.map(([y,l,r,b,h])=>turn(rect(r-l,h-b,c).map(([x,z])=>[s*(x+(l+r)*.5),y,z+(b+h)*.5])));
     rings(path,col)
   };
   const innerCourse=[
     [15.074,7.014,8.017,28.166,33.013],
     [24.286,6.930,7.794,23.491,27.726],
     [25.263,5.427,7.770,22.953,27.166],
     [27.746,5.332,7.706,21.612,25.824]
   ];
   cheek(innerCourse,.096,C);
   cheek(innerCourse.map(([y,l,r,b,h])=>[y,l+.02,r-.02,h-.035,h+.104]),.031,S);
   // The nose turns under the rear shoulder without cutting into it.
   cheek([[27.687,5.361,7.68,24.851,25.929],
          [28.547,5.318,7.647,25.279,25.454]],.05,D);
   housing(1.116,1.431,1.116,1.833,-2.402,-.65,-1.696,.093,D);
   housing(1.145,1.407,1.145,1.809,-.683,-.563,-1.696,.031,J);
   // Guided shaft train. All center distances are measured normal
   // to the same stroke, including the thinner hydraulic guides.
   next('metal');
   const foot=flange(-14.009,-1.76,1.09,-1.075,.542,.094);
   // Recess the shoe into the casting under the plinth cap.
   next('concrete');bed(foot,C,14.914);next('metal');
   rings([foot,flange(-13.901,-1.747,1.077,-1.062,.534,.089)],J);
   // Recessed thrust block below the slanted bearing door. No
   // piston or retainer cuts through that lower folded corner.
   rings([flange(-2.362,-1.068,1.068,-1.619,-.406,.087),
          flange(-.419,-1.037,1.037,-1.619,-.409,.086)],F);
   rings([flange(-2.463,-1.108,1.108,-1.59,.705,.129),
          flange(-2.382,-1.148,1.148,-1.63,.745,.169),
          flange(-2.028,-1.148,1.148,-1.63,.745,.169)],A);
   // Opposing stud patterns, cut in the same frame as the two bearing
   // plates. The front two studs clear the cylinder even at the rolled rim.
   for(const d of [.414,-.679])for(const e of both){
     const stud=(t,dir)=>{
       const h=(b,r)=>turn(circ(r,6).map(([x,z])=>rail(e*.624+x,t+dir*b,d+z)));
       const rows=[h(-.017,.069),h(.037,.069),h(.048,.057)];
       rings(dir>0?rows:rows.reverse(),J)
     };
     stud(-13.901,1);stud(-2.463,-1)
   }
   for(const n of [-1,0,1]){
     const a=n*.883,r=n?.133:.507;
     const section=(t,w)=>turn(circ(w,n?10:16).map(([x,d])=>rail(a+x,t,d)));
     const ferrule=(b,t,w,c)=>{
       const bevel=n?.023:.04;
       if(!n&&t-b>.4){
         // Short holding loops isolate the turned bore from each bevel.
         const toe=b< -13.9;
         const land=toe?b+.163:b+bevel;
         conduit([section(b,toe?.512:w-bevel),section(land,w),section(land+.023,w),
                  section(t-bevel-.023,w),section(t-bevel,w),section(t,w-bevel)],c);
       }else rings([section(b,w-bevel),section(b+bevel,w),section(t-bevel,w),section(t,w-bevel)],c);
     };
     conduit([section(-13.982,r),section(-2.238,r)],n?G:L,n?1:2);
     if(n){
       ferrule(-13.949,-12.37,.191,F);
       for(const t of [-9.42,-5.02,-2.686])ferrule(t,t+.189,.184,J);
     }else{
       ferrule(-13.917,-12.51,.635,G);
       ferrule(-12.566,-12.394,.612,N);
       ferrule(-8.216,-8.041,.567,G);
       ferrule(-5.672,-4.608,.572,A);
       for(const t of [-5.706,-4.731])ferrule(t,t+.157,.614,F);
       ferrule(-3.047,-2.384,.628,G);
     }
   }
 }
 // Four inclined heat exchangers stand between the front pilasters and the
 // outside drums. Their axes follow the two oblique edges of the forecourt.
 // The fin banks sit in deep housings; the return ducts meet the riser wall.
 pairedPlant('gallery saddle, returns and exchanger',()=>{
 // West gallery saddle. A low spring rises to a canted soffit; the rear
 // seats are the existing archive pillar, transfer wall and terrace edge.
 {
   const spring=(x,b,f)=>{
     const z=19.462,t=43.405;
     return [[t-.057,z],[t,z-.057],[t,18.337],[t-.057,18.28],
             [b+.042,18.28],[b,18.322],[b,18.906],[f,z]].map(([y,d])=>[x,y,d]);
   };
   next('concrete');
   rings([spring(-20.092,36.976,37.186),spring(-18.194,36.976,37.186),
          spring(-15.471,38.323,39.574)],'#d7d8d0');
   rings([spring(-15.471,38.323,39.574),spring(-8.563,38.323,39.574)],'#7d838b');
   const mount=(x0,x1,b,t,z0,z1,c,f=.033)=>box((x0+x1)/2,b,(z0+z1)/2,x1-x0,t-b,z1-z0,c,f);
   // Split the back bearing around the projecting wall ties at Y39.50.
   for(const [a,b] of [[38.613,39.457],[39.691,40.581]])mount(-14.885,-8.938,a,b,17.26,18.28,D);
   next('metal');
   mount(-14.897,-10.133,34.352,38.613,17.26,17.776,'#383942',.024);
   mount(-15.428,-8.673,37.475,38.323,17.827,18.9,'#414045',.028);
   // Two weathering leaves stand either side of a recessed oxide return.
   next('concrete');
   const curb=Math.fround(17.2),top=Math.fround(50.051);
   const fold=(x)=>[[50.126,19.501],[50.981,18.227],[50.981,17.283],[50.91,17.211],
      [50.081,17.211],[50.081,19.501]].map(([y,z])=>[x,y,z]);
   for(const [a,b] of [[-20.092,-18.285],[-17.612,-14.102]]){
     mount(a,b,43.405,50.081,18.28,19.471,a< -18?'#c7c3b8':'#bcbcb6',.124);
     rings([fold(a),fold(b)],S);
     mount(a+.209,Math.min(-15.489,b-.383),44.119,49.333,18.17,18.28,D,.018);
   }
   next('metal');
   mount(-18.285,-17.612,43.405,49.885,18.28,18.727,'#b67555',.026);
   mount(-18.285,-17.612,49.885,50.081,18.28,18.796,A,.032);
   // A concrete beam protects the deep opening underneath the warmer
   // louvres. The mullions lean across the reveal, clear of the back pan.
   const l=-14.086,h=-8.563;
   next('concrete');
   mount(l,h,43.405,46.68,17.414,19.438,'#7a7e83',.055);
   next('metal');
   mount(l+.198,h-.197,45.944,46.643,17.2,17.414,K,.027);
   // The cill pitches away from the louvres and ends in a drip.
   const cill=x=>[[47.526,18.751],[47.526,curb],[46.68,curb],[46.68,19.437],
      [46.736,19.483],[46.802,19.483],[46.912,19.635],[47.108,19.641]].map(([y,z])=>[x,y,z]);
   rings([cill(l),cill(h)],'#64686d');
   // Match the terrace's packed edge along the rear of the clerestory.
   mount(l,h,47.526,49.953,curb,18.109,'#565759',.025);
   mount(l+.05,h-.05,47.628,48.411,18.109,18.204,'#ad684f',.02);
   mount(l+.05,h-.05,48.411,48.524,18.109,18.226,'#514748',.018);
   mount(l+.05,h-.05,49.704,49.91,18.109,18.226,iron,.016);
   mount(l+.05,h-.05,47.526,47.628,18.109,18.226,'#745149',.016);
   for(const [x,w,shift] of [[-13.93,.224,.142],[-11.99,.291,1.253],[-9.101,.232,.257]]){
     loft([[47.526,x,18.515,w,.578,.024],[49.953,x+shift,18.515,w,.578,.024]],steel);
   }
   mount(l,h,49.953,top,curb,19.502,iron,.036);
   mount(l,h,top,50.872,curb,19.553,'#515258',.044);
   next('concrete');
   mount(l,h,50.872,50.94,curb,19.564,'#74797e',.048);
   mount(l,h,50.94,51.605,curb,17.921,'#888480',.038);
 }
 // West gallery barrel. A half-round receiver is let into a flat service
 // chest. Its rear land bears on the lintel stay; two courses at the foot
 // key into the existing horizontal reveals. The return riser runs in front.
 {
   next('metal');
   const back=18.675,zc=18.29,xc=-13.619,base=28.462;
   // Clipped diametral sections, not a cylinder interpenetrating the wall.
   const bell=(x,y,r,n=16,land=back)=>{
     const a=Math.asin((land-zc)/r);
     return Array.from({length:n+1},(_,i)=>{
       const t=a+(pi-2*a)*i/n;
       return [x+r*Math.cos(t),y,(i&&i<n)?zc+r*Math.sin(t):land];
     });
   };
   const spun=(rows,paint,x=xc,n=16,land=back)=>conduit(rows.map(([h,r])=>bell(x,h,r,n,land)),paint,0,true);
   // Shallow rolled standing beads integral with the barrel. A broad hood
   // is offset to the service side for clearance at the west wing heel.
   spun([[base,1.682],[base+.065,1.706],[base+.159,1.706],[base+.261,1.675],
         [base+.314,1.675],[29.852,1.675],[29.909,1.675],[29.958,1.716],[30.061,1.716],[30.145,1.675],
         [30.217,1.675],[32.313,1.675],[32.369,1.675],[32.421,1.745],[32.535,1.745],[32.573,1.695],
         [32.622,1.695],[32.657,1.742],[32.738,1.742],[32.813,1.674],
         [32.872,1.674],[32.935,1.753],[33.052,1.753],[33.165,1.659],
         [33.206,1.659],[35.264,1.659],[35.314,1.659],[35.475,1.696],[35.521,1.696]],'#525152');
   const capX=-13.18,capLand=17.892;
   spun([[35.521,2.055],[35.572,2.109],[35.633,2.109],[36.092,2.109],[36.136,2.109],
         [36.222,2.069]],'#585961',capX,17,capLand);
   rings([bell(capX,36.222,2.069,17,capLand),bell(capX,36.916,.736,17,capLand)],'#454853');
   spun([[36.916,.719],[36.978,.719],[36.993,.684]],'#40414a',capX,11,capLand);
   // The flat rear land of the receiver is welded to the solid masonry
   // section between the top of the window and the upper armour course.
   box(-13.493,32.56,18.2375,2.41,1.178,.875,'#373739',.044);
   const shelf=(b,t,z,x0,x1,backZ,paint,rake=0)=>{
     const level=(y,f,fall=0)=>rect(x1-x0-2*f,z-backZ-2*f,.065)
       .map(([u,v])=>[(x0+x1)*.5+u,y+fall*(.5+v/(z-backZ)),(z+backZ)*.5+v]);
     rings([level(b,.047,rake),level(b+.06,0,rake),level(t-.059,0),level(t,.045)],paint);
   };
   shelf(27.13,base,20.084,-15.913,-12.078,18.689,'#575457');
   box(-14.251,23.862,19.226,4.166,3.268,1.202,'#575458',.064);
   shelf(21.559,23.862,20.154,-16.36,-11.987,18.625,'#515053',.53);
   box(-15.574,23.862,19.869,.171,3.268,.084,'#393c44',.019);
 }
 // Exchange returns upstream. Two sweeps from the surveyed rear socket of
 // the inner western exchanger to a common intake chest. The canted axes
 // follow independent silhouette and normal-field fits, not a billboard.
 {
   next('metal');
   const dx=-.679,dz=Math.sqrt(1-dx*dx),k=.684;
   const seat=[-16.526-dx*6.811,14.42+k*6.811,30.96-dz*6.811];
   const W=[dz,0,-dx],H=unit([dx*k,1,dz*k]),N=unit([-dx,k,-dz]);
   const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
   // Transport the transverse frame through both turns. Each tube,
   // including the raised ferrules, is one capped watertight surface.
   const returnLine=(u,h,r,sides,rise,U,length,radii,c)=>{
     let p=add(add(seat,W,u),H,h),t=N,w=unit(cross(N,U));
     const rows=[],cut=(offset=0,radius=r)=>{
       const ctr=add(p,t,offset),d=cross(w,t);
       rows.push(circ(radius,sides).map(([a,b])=>add(add(ctr,w,a),d,b)));
     };
     const walk=distance=>{p=add(p,t,distance);cut()};
     const turnTo=(goal,radius)=>{
       const axis=unit(cross(t,goal)),y=cross(axis,t),a=dot(axis,w),b=dot(y,w);
       const q=p,z=t,angle=Math.acos(dot(t,goal)),n=Math.max(3,Math.ceil(6*angle));
       for(let j=1;j<=n;j++){
         const th=angle*j/n,C0=Math.cos(th),S0=Math.sin(th);
         p=add(add(q,z,radius*S0),y,radius*(1-C0));
         t=add(add([0,0,0],z,C0),y,S0);
         w=add(add(add([0,0,0],axis,a),y,b*C0),z,-b*S0);
         cut();
       }
     };
     const large=r>.4;
     const flange=(at,dir,rim,d)=>{
       for(const [offset,a] of [[0,.79],[.095,1],[.49,1],[.64,.78],[.80,.17],[.86,0]])
         cut(at+dir*d*offset,r+(rim-r)*a);
     };
     flange(0,1,large?.646:.302,rise);
     walk(rise);turnTo(U,radii[0]);
     const band=(s,width)=>{
       const m=large?.037:.026;
       cut(s-width-.024);cut(s-width);cut(s-width*.65,r+m);
       cut(s+width*.65,r+m);cut(s+width);cut(s+width+.024);
     };
     band(large?4.93:4.58,.071);
     if(large)band(6.513,.039);
     band(length-.334,.091);
     walk(length);turnTo([0,0,-1],radii[1]);
     const gap=p[2]-19.54;
     cut(gap-.234);
     for(const [f,a] of [[.30,0],[.45,.83],[.56,1],[.93,1],[1,.85]])
       cut(gap-.206*(1-f),r+a*(large?.081:.048));
     conduit(rows,c,large?3:0);
   };
   // A single intake chest seats on the existing rib and the solid
   // masonry course beside it. Both ports end on its front face.
   const bracket=(x,y,w,h,bevel,z0,z1,col)=>{
     const face=z=>rect(w,h,bevel).reverse().map(([a,b])=>[x+a,y+b,z]);
     rings([face(z0),face(z1)],col)
   };
   bracket(-10.10,29.051,.331,2.695,.031,18.89,19.17,A);
   bracket(-11.013,29.207,.639,1.104,.063,18.271,19.17,G);
   bracket(-10.703,29.238,2.538,3.624,.127,19.17,19.54,'#383942');
   // The valve chest bears on a cranked tapered web which returns to the
   // solid wall below the first window sill. Keep both bends accessible.
   const web=[[-11.432,19.221],[-11.387,19.544],[-11.026,20.238],
              [-10.951,20.277],[-10.582,20.071],[-10.524,19.851],[-10.763,19.221]].reverse();
   const cut=(y,g=1)=>web.map(([x,z])=>[x+.045*(y-27.426),y,19.221+g*(z-19.221)-.248*(y-27.426)]);
   rings([cut(16.752),cut(26.532),cut(27.426,.239)],'#36373e');
   const shoe=(b,t,z,w)=>{
     const x=z<19?-11.738:-11.473;
     return rect(w,t-b,.046).reverse().map(([i,j])=>[x+i,(t+b)*.5+j,z]);
   };
   rings([shoe(14.988,16.531,17.8,1.434),shoe(15.261,16.677,18.707,1.399),
          shoe(16.212,16.752,21.676,1.212),shoe(16.386,16.752,23.051,1.212)],'#424247');
   // Outboard load path: a formed return running to the lintel, with a
   // separate intake cowl projecting over the service side of the valve.
   const returnShoe=(b,t,z,w)=>rect(w,t-b,.055).reverse().map(([a,c])=>
     [-13.386+a,(t+b)*.5+c,z]);
   rings([returnShoe(15.161,16.529,17.8,1.624),returnShoe(15.373,16.7,18.694,1.645),
          returnShoe(16.335,16.7,20.422,1.645)],'#484850');
   // Roll both edges of the forged spar into a narrower neck. The
   // contours run uninterrupted through the bend, unlike stamped plates.
   const section=[[.082,0],[0,.06],[0,.5],[.036,.618],[.124,.731],[.232,.769],
                  [.268,.785],[.313,.879],[.402,1.079],[.546,1.24],[.778,1.333],
                  [.98,1.31],[1.092,1.281],[1.157,1.326],[1.313,1.475],[1.358,1.466],
                  [1.36,1.404],[1.364,.355],[1.35,.287],[1.203,.14],[1.05,.011]];
   const spar=(x,y,z,w,d)=>section.map(([a,b])=>[x+w*a,y,z+d*b]).reverse();
   conduit([spar(-14.096,16.7,18.805,1.032,1),spar(-14.023,23.46,21.281,1.053,.93),
            spar(-14.02,24.168,21.54,1.052,.926),spar(-13.921,24.948,21.74,.959,.899),
            spar(-13.629,26.835,21.94,.753,.687),spar(-13.429,27.81,21.98,.572,.512),
            spar(-13.316,28.46,21.78,.53,.51),spar(-13.014,29.184,20.94,.487,.532),
            spar(-12.818,30.314,19.954,.506,.55)],'#323237');
   const hood=(x,b,t,z0)=>{
     const z=y=>21.23+.390693*(x+11.753)-.13853*(y-31.233);
     return [[t,z(t)-.21],[t-.485*(z(t)-.21-z0),z0],
             [b,z0],[b,z(b)-.075],[b+.053,z(b+.053)],[t-.17,z(t-.17)],
             [t-.145,z(t-.145)+.07],[t-.052,z(t-.052)+.07],[t,z(t)+.005]].map(([y,h])=>[x,y,h]);
   };
   rings([hood(-13.369,31.007,31.295,20.058),hood(-12.936,30.314,31.522,19.929),
          hood(-11.914,30.314,32.008,19.54),hood(-10.996,30.314,32.471,19.54)],'#3a393b');
   // Folded vertical keeper flanks the lip, seated against the same chest.
   const keeper=(x,z,y)=>[[29.533,19.54],[29.533,z-.102],[29.645,z],
     [y-.119,z-.427],[y,z-.563],[y,20.718],[y-.146,20.423],[31.341,19.54]]
     .map(([e,h])=>[x,e,h]);
   rings([keeper(-10.996,21.684,33.168),keeper(-10.719,22.079,33.375),
          keeper(-10.488,22.158,33.39),keeper(-10.436,22.107,33.342)],'#393b41');
   returnLine(-.310,-1.171,.524,16,.216,unit([.117708,.902563,-.414155]),9.956,
              [.994,.811],'#52535e');
   returnLine(-.916743,-.352,.247,12,.161,unit([.061314,.962685,-.263587]),9.47,
              [.643,.414],'#424247');
 }
 buildWestExchange({quad,rings,beam,tube,collide,next,pigment:()=>groups.get(material).co});
 });
 // Serial numbers cut from a stencil. Painted strips sit just proud of their
 // backing; there are no billboard textures or screen-facing labels.
 function stencil(x,y,z,digit,size,col){
   // Two continuous cut plates form the 0; one pierced plate forms the 9.
   // Mitered corners, a rolled front edge and a back flush to the real pour.
   // No coplanar overlaps at the old horizontal/vertical bar junctions.
   const mount=z>30?33.42:18.925, front=z+.006, roll=.0041*size;
   function blank(out,inset) {
     const rings=inset?[out,inset]:[out],bottom=[],lip=[],top=[];
     const paths=rings.map(loop=>{
       const start=top.length;
       const across=(a,b)=>{
         const x=a[1]-b[1],y=b[0]-a[0],d=Math.hypot(x,y);
         return [x/d,y/d];
       };
       loop.forEach((p,k)=>{
         const n=loop.length,a=across(loop[(k+n-1)%n],p),b=across(p,loop[(k+1)%n]);
         const m=roll/(1+a[0]*b[0]+a[1]*b[1]),u=x+size*p[0],v=y+size*p[1];
         bottom.push([u,v,mount]);lip.push([u,v,front-roll]);
         top.push([u+m*(a[0]+b[0]),v+m*(a[1]+b[1]),front]);
       });
       for(let k=0;k<loop.length;k++){
         const a=start+k,b=start+(k+1)%loop.length;
         quad(bottom[a],bottom[b],lip[b],lip[a],col);
         quad(lip[a],lip[b],top[b],top[a],col);
       }
       return loop.map((_,k)=>new T.Vector2(...top[start+k]));
     });
     // This is an applied surface; the wall itself closes the underside.
     for(const [a,b,c] of T.ShapeUtils.triangulateShape(paths[0],paths.slice(1)))
       tri(top[a],top[b],top[c],col);
   }
   if(digit===0){
     const arch=[[-.277,.453],[-.277,.071],[-.206,0],[.206,0],[.277,.071],[.277,.453],
                 [.175,.453],[.175,.126],[.148,.099],[-.148,.099],[-.175,.126],[-.175,.453]];
     blank(arch);blank(arch.map(([u,v])=>[u,.994-v]).reverse());
   }else{
     blank([[-.277,.521],[-.206,.45],[.175,.45],[.175,.126],[.148,.099],[-.209,.099],
            [-.209,0],[.206,0],[.277,.071],[.277,.923],[.206,.994],[-.206,.994],[-.277,.923]],
           [[-.175,.576],[-.175,.868],[-.148,.895],[.148,.895],[.175,.868],[.175,.576],
            [.148,.549],[-.148,.549]]);
   }
 }
 for(const s of both){
   const x=8.94*s;
   stencil(x-.338,13.55,33.431,0,.965,'#766e63');
   stencil(x+.338,13.55,33.431,9,.965,'#766e63');
   stencil(s*3.63,15.68,18.937,s<0?0:9,.633,'#c7b28a');
   for(const j of both){
     box(x+j*1.73,10.04,33.242,.127,2.76,.08,'#817a71');
     for(const h of [10.42,12.51])tube([x+j*1.73,h,33.23],[x+j*1.73,h,33.33],.063,A,6);
   }
   // Black folded sill and two small cast inspection covers at each pilaster.
   box(x,10.06,33.242,3.45,.16,.061,J);
   box(4.98*s,10.63,18.421,.52,.421,.076,K,.027);
   for(let i=0;i<4;i++)box(4.98*s,10.70+.081*i,18.46,.4,.039,.032,N);
   // North facade: enclosed cooling plenums separated by a recessed access
   // spine and two sets of high service galleries suspended from the V-braces.
   const a=s*9.76;
   next('concrete');
   box(a,10,-18.31,10.64,2.66,1.31,D,.2);
   for(const t of both){
     box(a+5.03*t,12.56,-18.99,.69,16.87,1.21,C,.12);
     box(a+5.03*t,28.48,-18.71,1.07,2.26,1.42,S,.13);
   }
   next('metal');
   for(const y of [12.67,20.84]){
     box(a,y,-18.26,9.74,7.87,.84,K,.15);
     for(let i=0;i<12;i++){
       const h=y+.51+.572*i;
       box(a,h,-18.84,9.35,.31,.48,i%4===0?'#77726c':'#626261');
     }
     for(let i=-1;i<=1;i++)box(a+i*2.39,y+.22,-19.07,.143,7.64,.27,A);
   }
   for(const y of [12.63,20.53,28.51]){
     box(a,y,-19.04,10.77,.33,2.09,A,.05);
     box(a,y+.33,-19.06,10.77,.055,2.09,S);
     for(let i=-3;i<=3;i++)box(a+i*1.61,y+.36,-20.03,.068,1.04,.068,iron);
     for(let n of [.84,1.39])box(a,y+n,-20.03,9.73,.061,.069,iron);
   }
   for(let i=0;i<3;i++){
     const u=s*(.89+1.18*i),r=i===2?.32:.49;
     cyl(u,10.31,-19.3,r,19.78,i===2?TARNISH:iron,12);
     for(let h of [10.37,15.86,21.24,26.97])cyl(u,h,-19.3,r+.105,.22,L,12);
     tube([u,30.02,-19.31],[u,31.17,-17.85],r,A,12);
     box(u,10,-19.3,1.21,.93,1.27,J,.072);
   }
   collide(s*7.76-7.8,-20.1,s*7.76+7.8,-17.95,9.85,31.9);
 }
 // Texture coordinates are in metres, not in screen pixels. The surface field
 // and silhouette-edge distances are generated once; the camera affects only
 // roughness response, viewing angle and map LOD.
 function surfaceField(){
   const size=512;
   const make=()=>new Float32Array(size*size), texture=make(),drainage=make(), patina=make();
   function layer(dst,nx,ny,gain){
     const noise=Float32Array.from({length:nx*ny},()=>random()-.5);
     const curve=x=>x*x*(3-2*x);
     for(let v=0,i=0;v<size;v++){
       const y=v*ny/size,y0=y|0,y1=((y0+1)%ny)*nx,sy=curve(y-y0),row=y0*nx;
       for(let u=0;u<size;u++,i++){
         const x=u*nx/size,x0=x|0,x1=(x0+1)%nx,sx=curve(x-x0);
         dst[i]+=gain*mix(mix(noise[row+x0],noise[row+x1],sx),mix(noise[y1+x0],noise[y1+x1],sx),sy);
       }
     }
   }
   layer(patina,5,4,.79);layer(patina,11,7,.57);layer(patina,27,19,.37);
   layer(texture,40,32,.45);layer(texture,105,91,.39);layer(texture,239,156,.3);
   layer(drainage,62,3,.63);layer(drainage,173,6,.53);layer(drainage,380,21,.48);
   const bytes=new Uint8ClampedArray(size*size*4);
   for(let i=0;i<size*size;i++){
     const grit=random()-.5, p=patina[i],t=texture[i],d=drainage[i],k=i*4;
     bytes[k]=127.5+155*t+105*grit+13*p-82*Math.max(0,d-.29);
     bytes[k+1]=127.5+115*p+69*t+85*grit;
     bytes[k+2]=127.5+235*d+60*t;
     bytes[k+3]=127.5+174*p+85*t+40*grit;
   }
   const field=new T.DataTexture(new Uint8Array(bytes.buffer),size,size,T.RGBAFormat,T.UnsignedByteType);
   field.name='Castings | microrelief · porosity · runnels · oxide';
   field.generateMipmaps=true;field.wrapS=field.wrapT=T.RepeatWrapping;
   field.magFilter=T.LinearFilter;field.minFilter=T.LinearMipmapLinearFilter;field.needsUpdate=true;
   return field
 }
 const hardware=ctx.renderer?.isWebGLRenderer && !ctx.renderer.isSoftwareRenderer && typeof document!=='undefined';
 const relief=hardware?surfaceField():null;
 const concrete=hardware?new T.TextureLoader().load(concreteCast):null;
 if(concrete){
   concrete.name='Cast formwork · 15×10m';concrete.colorSpace=T.SRGBColorSpace;
   concrete.wrapS=T.RepeatWrapping;concrete.wrapT=T.RepeatWrapping;
   concrete.anisotropy=Math.min(4,ctx.renderer.capabilities?.getMaxAnisotropy?.()||1);
 }
 function prepareSurface(geom,g,metal,mat){
   const pos=geom.attributes.position.array, normal=geom.attributes.normal.array;
   const uv=new Float32Array(pos.length/3*2), edges=new Float32Array(pos.length);
   for(let k=0,ti=0;k<pos.length;k+=9,ti++){
     const u=Math.abs(normal[k]),v=Math.abs(normal[k+1]),w=Math.abs(normal[k+2]);
     const top=v>u&&v>w,along=u>w;
     const x0=pos[k],y0=pos[k+1],z0=pos[k+2],x1=pos[k+3],y1=pos[k+4],z1=pos[k+5],x2=pos[k+6],y2=pos[k+7],z2=pos[k+8];
     const a=Math.hypot(x2-x1,y2-y1,z2-z1),b=Math.hypot(x0-x2,y0-y2,z0-z2),c=Math.hypot(x1-x0,y1-y0,z1-z0);
     const p=.5*(a+b+c), area=2*Math.sqrt(Math.max(0,p*(p-a)*(p-b)*(p-c)));
     const mode=g.q[ti], invA=area/(a||1),invB=area/(b||1),invC=area/(c||1);
     for(let i=0;i<3;i++){
       const j=k/3+i;
       uv[2*j]=(along&&!top?pos[3*j+2]:pos[3*j])/(metal?8.7:15);
       uv[2*j+1]=(top?pos[3*j+2]:pos[3*j+1])/(metal?7.71:10);
       edges[3*j]=mode?(i===0?invA:0):4;
       edges[3*j+1]=mode===1||!mode?4:i===1?invB:0;
       edges[3*j+2]=mode===2||!mode?4:i===2?invC:0;
     }
   }
   geom.setAttribute('uv',new T.BufferAttribute(uv,2));geom.setAttribute('joinDistance',new T.BufferAttribute(edges,3));
   mat.map=metal?relief:concrete;
   mat.bumpMap=relief;mat.bumpScale=metal?.047:.154;
   mat.customProgramCacheKey=()=>metal?'foundryFe48':'foundryCast48';
   mat.onBeforeCompile=shader=>{
     shader.uniforms.foundryLayer={value:relief};
     shader.vertexShader='attribute vec3 joinDistance;varying vec3 vJoin;varying vec4 vMasonry;\n'+shader.vertexShader.replace(
       '#include <begin_vertex>','#include <begin_vertex>\n vJoin=joinDistance;vMasonry=vec4(position.y,normal.y,position.xz);');
     shader.fragmentShader='varying vec3 vJoin;varying vec4 vMasonry;uniform sampler2D foundryLayer;\n'+CONTACT_FIELD+shader.fragmentShader.replace(
       '#include <map_fragment>', `
       vec4 wear=texture2D(foundryLayer,vMapUv*vec2(.78,.93)+.23);
       vec4 grime=texture2D(foundryLayer,vMapUv*vec2(2.59,1.46)+vec2(.43,.17));
       float grain=min(1.,.47*wear.g+.37*grime.r+.16*grime.g);
       float edgeDist=min(vJoin.x,min(vJoin.y,vJoin.z));
       float edge=1.-smoothstep(.003,.015+.092*grime.g,edgeDist);
       float rim=1.-smoothstep(.0015,.006+.022*wear.g,edgeDist);
       float up=smoothstep(.58,.94,vMasonry.y);
       float leak=smoothstep(.64,.95,.72*wear.b+.34*grime.b)*(.2+.8*wear.a)*(1.-up);
       float mottled=smoothstep(.36,.78,.46*grime.r+.29*grime.a+.25*wear.a);
       float floorLine=f09WalkingSurface(vMasonry.zw,vMasonry.x);
       float damp=1.-smoothstep(.01,.22+.69*grime.a,floorLine);
       float crevice=1.-smoothstep(.013,.16+.42*grain,edgeDist);
       `+(metal?`
       // Cold blackened steel; a smooth abrasion rim catches reflected sky.
       vec3 gain=vec3(.745+.38*wear.a+.14*mottled+.48*(grain-.5));
       gain*=vec3(1.)-vec3(.16,.32,.4)*leak;
       gain*=1.-.15*crevice-.24*damp;
       diffuseColor.rgb*=gain;
       diffuseColor.rgb+=vec3(.054,.05,.046)*(rim*.65+edge*.35)*(.48+grain);
       `:`
       // Laitance, tie holes, oxide and a dark line where snowmelt runs back.
       vec3 albedo=texture2D(map,vMapUv).rgb;
       vec3 castColor=clamp(albedo*vec3(1.86,2.08,2.33),vec3(.15),vec3(1.43));
       float variation=1.+.38*(grain-.5)+.22*(wear.a-.5)+.12*(grime.a-.5);
       castColor=mix(castColor,vec3(.97),up*.61);
       castColor*=variation*(1.-.21*crevice-.27*damp);
       castColor*=vec3(1.)-vec3(.34,.5,.60)*leak;
       ${EAST_RUNNEL}
       diffuseColor.rgb*=castColor;
       float powder=up*smoothstep(.44,.76,.47*wear.a+.26*grime.r+.32*grime.g+.18*edge);
       ${EAST_TREAD_WEATHER}
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.74,.79),powder*.82);
       ${EAST_TREAD_APPEARANCE}
       diffuseColor.rgb+=vec3(.067,.064,.061)*rim*(.4+grain);
       `));
     shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
       `#include <roughnessmap_fragment>
       roughnessFactor=clamp(roughnessFactor+.26*(grain-.5)+.13*(wear.a-.5)-.08*damp-${metal?'.225':'.081'}*edge,.235,.96);
       ${metal?'':EAST_TREAD_ROUGH}
       `);
   };
 }
 pairedPlant('forecourt retaining frontage',()=>buildEastJacket({quad,tri,T,beam,collide,floor,next,frontCast:j=>{
   const g=groups.get('concrete');(g.jacketForms??=[]).push([g.p.length/3,j]);
 }}));
 let gateMesh;
 for(const [m,g] of groups){
   const steelPart=m==='metal'||m==='gate';
   const geom=new T.BufferGeometry();
   if(g.jacketForms){
     const pair=(g.paired||[]).find(t=>t.label==='forecourt retaining frontage');
     geom.userData.jacketForms=g.jacketForms.slice();
     if(pair){const off=3*(pair.mirror-pair.first);for(const [v,j] of g.jacketForms)geom.userData.jacketForms.push([v+off,j]);}
   }
   if(g.n19Ledges){
     geom.userData.n19Ledges=[...g.n19Ledges];
     for(const [v,u] of g.n19Ledges){const t=(g.paired||[]).find(q=>q.first*3<=v&&q.end*3>v);
       if(t){const i=v%3,mirror=(t.mirror-t.first)*3+v-i+(i===1?2:i===2?1:0);
         geom.userData.n19Ledges.push([mirror,u]);}}
   }
   if(g.westCarriage){
     geom.userData.westCarriage=[...g.westCarriage];
     for(const [a,b,k] of g.westCarriage){const twin=(g.paired||[]).find(t=>t.first<=a/3&&t.end>=b/3);
       if(twin){const off=3*(twin.mirror-twin.first);geom.userData.westCarriage.push([a+off,b+off,k]);}}
   }
   geom.setAttribute('position',new T.Float32BufferAttribute(g.p,3));geom.setAttribute('color',new T.Float32BufferAttribute(g.co,3));
   geom.computeVertexNormals();
   const mat=m==='light'?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:steelPart?.57:.865,metalness:steelPart?.33:.024,side:T.DoubleSide});
   if(hardware && (steelPart||m==='concrete'))prepareSurface(geom,g,steelPart,mat);
   if(g.wearStrips)installGuideSkin(T,geom,mat,g,hardware);
   if(g.castChamfers)finishCastChamfers(geom,g);
   if(g.spins){finishConduits(geom,g);installPistonPlating(geom,mat)}
   if(hardware&&g.stairRolled){
     const q=new URLSearchParams(globalThis.location?.search||'');
     if(q.get('qa')!=='1'||q.get('roundstair')!=='0')applyStairRailProfile(geom,g.stairRolled);
   }
   finishPairs(geom,g);
   const part=new T.Mesh(geom,mat);
   if(g.paired)part.userData.fabricationPairs=g.paired;
   part.receiveShadow=m!=='light';part.castShadow=m!=='light'&&m!=='gate';
   part.name='Citadel / '+m;
   if(m==='gate'){gateMesh=part;part.userData.doorLeaf=true}
   root.add(part)
 }
 return {root,setGate(progress){
   if(gateMesh)gateMesh.position.y=5.34*Math.max(0,Math.min(1,progress||0))
 }}
}
