import {stopperMaterial} from './stop-wakes.js';
import {n19RetainingMaterial} from './n19-retaining.js';
import {retainingCapShader} from './retaining-cap-normals.js';
import {northPressureYard} from './north-pressure-yard.js';
import {westServiceDuct} from './west-service-gallery.js';
import {gateFinish,makeWestCanopy,westCanopyFloor} from './west-canopy.js';
import {westWorks,workApronLight} from './west-works.js';
import {leeSnow} from './lee-snow.js';
import {meterFacade} from './district-heat-shed.js';
import {stripGlass} from './district-ribbon.js';
import {thermalRise} from './thermal-rise.js';
import {eastCourt} from './east-court.js';
import {pressureLines} from './pressure-lines.js';
import {serviceEstate, finishVentTop} from './north-estate.js';
import {flue,exchanger} from './plant-mounts.js';
import {frostStation} from './frost-stations.js';
import {northSpine,northRoad,eastLoop} from './north-spine.js';
import {addApronService,westCheckpoint} from './apron-service.js';
import {makeApronDrift} from './apron-drift.js';
import {APRON,APRON_RIM_GLSL,apronTopContains,front,rimDistance,castStop,apronNose,rimFlashing} from './apron-rim.js';
import {surveyedBelt,ploughPrevious,rearPloughStation} from './rear-road.js';
import {roads,apron,grain} from './env-maps.js';
import {ROAD_FILM,ROAD_ROUGH,ROAD_NORMAL,ROAD_SPEC} from './winter-road-response.js';
// District / ground layer, all measurements in metres. +z faces the viaduct.
const {topY:PAD,halfWidth:X,backZ:ZN,backChamfer:C,entranceHalfDepth:G}=APRON;
const gateSlope=x=>PAD*Math.min(1,Math.max(0,(x+69)/14));
const edge = [[-X,-G],[-X,ZN+C],[-X+C,ZN],[X-C,ZN],[X,ZN+C],...apronNose,[-X,G]];
const onRamp = (x,z) => x>=-69 && x<-55 && Math.abs(z)<=G;
export function districtFloor(x,z,y=PAD) {
 if(onRamp(x,z))return gateSlope(x);
 if(apronTopContains(x,z))return PAD;
 // The toe flares 0.28 m beyond the top. Reject a low street approach
 // inside the swept body radius, but never extend the upper walking face.
 if(y<1 && z>apronNose[x<0?3:0][1]-.05 && Math.abs(x)<=X+.32 && rimDistance(x,z)>-.60)return PAD;
 return undefined;
}
const lots = [[9,-114,14,12],[68,-116,12,12],[-62.5,-64,12,10],[85,23,13,12],[-94,31,11,11],[49,93,13,12]];
const blocks = [
 // x,z,width,depth,height,form 
 [-38.67,-122.90,29.34,13.0,16.83,'exchange'],[-75,-119,23,13,12,'warehouse'],
 [-55.07,-79.54,70.46,25.37,9.29,'works'],
 [-98,-22,20,27,9,'service'],[-116,16,26,14,8,'service'],[-128,43,28,19,12,'warehouse'],
 [-98,63,14,30,15,'housing'],
 [27.65,-118.86,10.50,4.42,3.26,'shed'],[15,-150,36,23,13,'pressureyard'],[-21,-155,11,22,16,'housing'],
 [105.11,-51.33,27.8,24.3,14.3,'court'], [103.45,-95.66,13.44,13.47,9.46,'arcade'], [96.40,-118.81,28,20.6,15.2,'housing'],
 [89.48,-94.52,9.14,13.56,9.52,'cabinet'],[87,-19,15,13,7.9,'service'],[90.75,-7.25,6.1,10.5,6.22,'heatmeter'],
 [126.361,-66.613,16.94,24.82,40.79,'stack'],
 [88,60,18,25,12,'service'],[76,92,17,24,19,'housing'],[99,82,16,14,15,'tower'],
 [-56,98,18,25,9.6,'warehouse'],[-16,147,13,27,19,'housing'],[44,161.6,28,24,16,'housing'],
 [113.8,18.0,13,15,14,'housing'], [68,-154,33.6,13,13,'warehouse'],
 [-106.36,-81.42,14.4,19.6,32.45,'thermal'],[-115.4,-124.5,26.2,15.12,59.36,'thermal'],
 [-157.73,-123.18,25.54,22.13,83.13,'thermal'],[133.74,-109.36,20.261,20.34,48.91,'thermal'],
 [176.92,-86.4,26.71,22.6,67.51,'thermal']
];
// The belt offers a narrow clear route between the snow apron and outlying works.
export const belt = surveyedBelt;
function cheapRoads(T) {
 const c=document.createElement('canvas'); c.width=c.height=1536;
 const q=c.getContext('2d'); q.scale(4,4); q.translate(192,192);
 q.fillStyle='#d8dce4';q.fillRect(-192,-192,384,384);q.lineCap=q.lineJoin='round';
 for(const p of [belt,[[-192,0],[-54,0]],[[71.04,4],[192,4]],[[72.13,37],[192,37]],[[67.55,-31],[104,-31]],[[-10,-58],[-10,-192]],northRoad,eastLoop,[[-192,-104],[-10,-104]],[[24,65],[24,192]],[[-26,65],[-26,192]]]) {
   q.beginPath();p.forEach(([x,z])=>q.lineTo(x,z));
   for(const [width,value] of [[8,'#d4d7df'],[7,'#c2c6cd'],[6.3,'#a5a9b1'],[4.75,'#969aa2'],[2.9,'#9b9fa8'],[1.1,'#acb0b6']]) {q.lineWidth=width;q.strokeStyle=value;q.stroke()}
 }
 const tx=new T.CanvasTexture(c);tx.anisotropy=4;tx.colorSpace=T.SRGBColorSpace;return tx;
}
export default function build(ctx){
 const {THREE:T,scene,registerCollider,registerGround}=ctx;
 const group=new T.Group();group.name='DECEMBER / perimeter district';scene.add(group);
 const add=(geo,mat,name,cast=true)=>{
    const mesh = new T.Mesh(geo,mat);mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true;group.add(mesh);return mesh;
 };
 const sw=!!ctx.renderer?.isSoftwareRenderer;
 function mapLoad(url,repeat=false,gray=false){
   if(typeof Image==='undefined')return null;
   const tex=new T.TextureLoader().load(url,()=>{if(sw&&ctx.renderer?.shadowMap)ctx.renderer.shadowMap.needsUpdate=true;});
   if(!gray)tex.colorSpace=T.SRGBColorSpace;
   if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.anisotropy=ctx.compact?2:4;
   return tex
 }
 const rough=sw?null:mapLoad(grain,true,true);
 const driftField=sw||ctx.compact||!ctx.renderer?.isWebGLRenderer?null:makeApronDrift(T,scene,westCheckpoint);
 function mineral(mat,type){
   if(!rough||sw)return mat;
   mat.customProgramCacheKey=()=>('district-mineral-2-'+type+(type==='road'?'-film1':''));
   mat.onBeforeCompile=shader=>{
     shader.uniforms.winterSilt={value:rough};
     shader.vertexShader='varying vec3 slabPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       slabPos = (mvPosition.xyz * mat3(viewMatrix)) + cameraPosition;
     `);
     shader.fragmentShader=APRON_RIM_GLSL+'uniform sampler2D winterSilt;\nvarying vec3 slabPos;\n'+shader.fragmentShader;
     const floor=type!=='facade';
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
       #include <map_fragment>
       vec3 ps=slabPos;
       float floatGrey=dot(diffuseColor.rgb,vec3(.21,.72,.07));
       float powder=smoothstep(.37,.61,floatGrey);
       float gravel=texture2D(winterSilt,ps.xz*.25).r-.5;
       float pebbles=texture2D(winterSilt,ps.xz*.97).r-.5;
       float damp=texture2D(winterSilt,ps.xz*.059).r-.5;
       ${floor?`
       diffuseColor.rgb *= 1. + (gravel*.98+pebbles*.92+damp*.51)*(1.-powder*.61);
       ${type==='road'?`
         // Bed stains stay below the scoured line. Exposed white flakes
         // bury the darker melt film and soften the reflectance peak.
         // Same receiver on the flat road and its bank: no separate diffuse
         // boundary at y=0. The soil-rich, shallow ploughed toe is denser and
         // wetter than the exposed crest; both vary with the original road grit.
         float depth=max(ps.y,0.)*clamp(1.+.53*gravel+.29*pebbles,.68,1.36);
         float bankSoil=smoothstep(.003,.023,depth)*(1.-smoothstep(.043,.112,depth));
         float soilMass=clamp(.67+1.72*damp+.87*gravel+.47*pebbles,0.,1.);
         diffuseColor.rgb*=1.-bankSoil*soilMass*vec3(.26,.32,.37);
         float highDrift=smoothstep(.012,.108,depth);
         vec3 looseSnow=vec3(.757,.781,.797)+vec3(.26*gravel+.137*pebbles+.041*damp);
         vec3 brackishSnow=vec3(.533,.535,.521)+vec3(.162*gravel+.092*pebbles);
         // Screen printing/road paint cannot leak through a 10 cm snowpack.
         diffuseColor.rgb=mix(diffuseColor.rgb,mix(looseSnow,brackishSnow,bankSoil*soilMass*.62),highDrift);
         ${ROAD_FILM}
       ` : ''}
       `:`
       vec3 nn=normalize(vNormal * mat3(viewMatrix));
       vec2 uvm=(abs(nn.x)>abs(nn.z)) ? vec2(ps.z+ps.x*.051,ps.y):vec2(ps.x+ps.z*.051,ps.y);
       vec2 cscale=vec2(.075,.078);
       float patina=texture2D(winterSilt,uvm*cscale).r;
       float run=texture2D(winterSilt,uvm*vec2(.26,.018)).r;
       float dapple=texture2D(winterSilt,uvm*vec2(.86,.11)).r;
       float tide=1.-smoothstep(.55,3.38,ps.y+patina*1.4);
       float streak=smoothstep(.50,.70,run*.74+dapple*.26)*(.60+patina*.40);
       vec3 cladding=vec3(1. + (patina-.50)*.59+(run-.50)*.48+(dapple-.50)*.33-tide*.23) - vec3(.18,.22,.24)*streak;
       float accumulationMask=smoothstep(-.108,.078,gravel*.28+damp*.81+pebbles*.09);
       vec3 top=vec3(1.+gravel*.34+damp*.52-(1.-accumulationMask)*.23);
       diffuseColor.rgb*=mix(cladding,top,smoothstep(.54,.90,nn.y));
       // Runoff in the lee of the coping, with a pale band of efflorescence
       // where windblown snow wets the toe. Reuse the district grain.
       if(ps.y>2.301 && ps.y<3.131 && ps.z>33.21 && abs(ps.x)<63.35) {
         float joint=f09ApronRimZ(ps.xz);
         float wetBand=1.-smoothstep(2.309,2.545,ps.y+.126*damp+.138*pebbles);
         diffuseColor.rgb*=1.-.315*wetBand*(1.-smoothstep(2.2,3.,joint));
       }
       if(ps.y<2.301 && ps.z>33.21 && abs(ps.x)<63.35) {
         float dampRim=f09ApronRimZ(ps.xz);
         float edge=(1.-smoothstep(.20,.54,abs(dampRim)))*(1.-smoothstep(.47,.84,abs(nn.y)));
         float fall=.57*run+.21*patina+.22*dapple-.5;
         float trail=smoothstep(-.071,.118,fall-.025+.176*(ps.y-1.91)+gravel*.24);
         float neck=smoothstep(1.18,2.27,ps.y+fall*.56+gravel*.52);
         float dry=1.-smoothstep(.045,1.73,ps.y+.58*fall+gravel*.97+pebbles*.63);
         float salt=1.-smoothstep(.05,.55,ps.y+fall*.59+.63*damp+.78*gravel);
         vec3 wall=diffuseColor.rgb*(1.+.57*dry-.27*neck-.36*trail);
         wall=mix(wall,vec3(.650,.676,.714)*(1.+pebbles*.45+damp*.36),.57*salt);
         diffuseColor.rgb=mix(diffuseColor.rgb,wall,edge);
       }
       `}
     `);
     if(!ctx.compact&&(type==='road'||type==='facade'))workApronLight(T,shader,practicals);
     if(mat.isMeshStandardMaterial)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       roughnessFactor=clamp(roughnessFactor+damp*.95+gravel*.64+powder*.38,.30,.98);
       ${type==='road'?ROAD_ROUGH+'roughnessFactor=clamp(roughnessFactor-.22*bankSoil*soilMass,.28,.97);':''}
     `);
     if(mat.isMeshStandardMaterial&&floor)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec2 soilSlope=vec2(
         texture2D(winterSilt,ps.xz*.25+vec2(.024,.056)).r-.50,
         texture2D(winterSilt,ps.xz*.25+vec2(.081,.013)).r-.50
       );
       vec3 normalNoise=vec3(soilSlope.x-.25*pebbles,0.,soilSlope.y+.13*gravel);
       ${type==='road'?ROAD_NORMAL:`normal=normalize(normal+mat3(viewMatrix)*normalNoise*(.42-.18*powder));`}
     `);
     if(type==='road')shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+ROAD_SPEC);
     if(type==='apron')driftField?.shaderPatch(shader);
     if(mat.isMeshStandardMaterial&&!ctx.compact&&(type==='apron'||type==='road'))westCanopyFloor(shader);
   };
   return mat;
 }
 const txRoads=mapLoad(roads)||cheapRoads(T);
 const tiled=mineral(new T.MeshStandardMaterial({color:0xffffff,map:txRoads,roughness:.51,metalness:.018}),'road');
 const ground=add(new T.PlaneGeometry(384,384),tiled,'Snow cartography',false);
 ground.rotation.x=-Math.PI/2;
 const far=add(new T.PlaneGeometry(3600,3600),new T.MeshLambertMaterial({color:0xcdd2d9}),'Permafrost',false);
 far.rotation.x=-Math.PI/2;far.position.y=-.10;
 let seed=259767, random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const shader=mineral(new T.MeshLambertMaterial({color:0xffffff}),'facade');
 const unit=new T.BoxGeometry(1,1,1), tube=new T.CylinderGeometry(.5,.5,1,12), g=new T.Object3D(),rgb=new T.Color();
 const litGeometry=unit.clone(),practicals=[];
 const canopyGeo=sw?null:unit.clone(),canopyCodes=[];
 const ventGeo=rough?unit.clone():null;
 const ventLid=!ventGeo?null:function(x,y,z,w,h,d,col,ry,rz,rx,amount){
   g.position.set(x,y,z);g.scale.set(w,h,d);g.rotation.set(rx,ry,rz,'YXZ');
   instance(ventGeo,col,amount);
 };
 const batches=new Map(), colorCache=new Map();
 const retainingCapsGeo=sw?null:unit.clone();let stampRetainingCap=false;
 const vary=(color,amount=0)=>{if(!colorCache.has(color))colorCache.set(color,new T.Color(color));return rgb.copy(colorCache.get(color)).multiplyScalar(1+(random()-.5)*amount).clone()};
 const n19WallMat=(!sw&&ctx.n19Pour&&new URLSearchParams(globalThis.location?.search||'').get('n19retaining')!=='0')?n19RetainingMaterial(ctx,mineral(new T.MeshStandardMaterial({color:0xffffff,metalness:0,roughness:.79}),"facade")):null;
 const n19Panels=n19WallMat?unit.clone():null;let n19PanelStamp=false;
 function n19CastBox(...q){n19PanelStamp=true;try{box(...q)}finally{n19PanelStamp=false}}
 function instance(geo,tint,amount=0){
   if(n19PanelStamp&&geo===unit&&n19Panels)geo=n19Panels;
   // Changed only the finish of existing metal, masonry and snow at the
   // measured west gate. Instance transforms, pivots, collisions and all
   // unrelated district boxes are preserved. Emissive lenses stay separate.
   if(canopyGeo&&geo===unit&&Math.abs(g.position.x-westCheckpoint.gateX)<2.2&&
      Math.abs(g.position.z-westCheckpoint.gateZ)<7.46&&g.position.y<8.01){
     geo=canopyGeo;canopyCodes.push(gateFinish(tint));
   }else if(stampRetainingCap&&geo===unit&&retainingCapsGeo)geo=retainingCapsGeo;
   if(!batches.has(geo))batches.set(geo,[]);
   g.updateMatrix();batches.get(geo).push([g.matrix.clone(),vary(tint,amount)]);
 }
 function box(x,y,z,w,h,d,col,ry=0,rz=0,rx=0,amount=.075){
   g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'YXZ');g.scale.set(w,h,d);instance(unit,col,amount)
 }
 function retainingBox(...args){stampRetainingCap=true;try{box(...args)}finally{stampRetainingCap=false}}
 const liteGeo=sw?null:new T.BoxGeometry(1,1,1),liteData=[];
 // Pass a count explicitly rather than guessing it from an object's size.
 const ribbon=sw?box:function(x,y,z,w,h,d,col,ry,rz,rx,amount,count){
   g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'YXZ');g.scale.set(w,h,d);
   instance(liteGeo,col,amount);
   liteData.push(Math.max(w,d),h,d>w?1:0,count);
 };
 const TUBE=new T.Vector3(0,1,0),v=new T.Vector3();
 function beam(x1,y1,z1,x2,y2,z2,diameter,col,geo=tube){
   v.set(x2-x1,y2-y1,z2-z1);
   const len=v.length();if(len<.0001)return;
   g.scale.set(diameter,len,diameter);g.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);g.quaternion.setFromUnitVectors(TUBE,v.normalize());instance(geo,col,.085)
 }
 const pipe=(x,y,z,r,h,col)=>{g.position.set(x,y,z);g.rotation.set(0,0,0);g.scale.set(r*2,h,r*2);instance(tube,col,.1)};
 const block=(x,z,w,d,y0=-20,y1=70)=>registerCollider?.(x-w/2,z-d/2,x+w/2,z+d/2,y0,y1);
 const metal=0x52555d,shade=0x393f48,glass=0x535960,ice=0xd9dce1,wall=0xaaa69f,light=0xc0bdb5,plinth=0x868585;
 // Outer ground cap. The service lane slips continuously from the lower street to the upper apron.
 const outline=[...edge,[-55,G],[-55,-G]];
 const poly=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
 const paving=new T.ExtrudeGeometry(poly,{depth:PAD+.045,bevelEnabled:false});
 paving.rotateX(-Math.PI/2);paving.translate(0,-.045,0);

 const ap=sw?null:mapLoad(apron);
 const vat=paving.getAttribute('position'),uv=paving.getAttribute('uv');
 for(let i=0;i<vat.count;i++)uv.setXY(i,.5+vat.getX(i)/144,.5-vat.getZ(i)/144);
 driftField?.append(paving);
 const paved=add(paving,mineral(new T.MeshStandardMaterial({map:ap,color:ap?0xffffff:0x98938d,roughness:.73,metalness:.014}),'apron'),'Inspection apron +2.30 m');
 const grade=Math.atan2(PAD,14),gradeLength=Math.hypot(14,PAD);
 const ramp=new T.BoxGeometry(gradeLength,.20,G*2);
 ramp.rotateZ(grade);ramp.translate(-62+Math.sin(grade)*.10,PAD*.5-.10*Math.cos(grade),0);
 const xyz=ramp.getAttribute('position'),st=ramp.getAttribute('uv');
 for(let i=0;i<xyz.count;i++)st.setXY(i,.5+xyz.getX(i)/144,.5-xyz.getZ(i)/144);
 const motorway=add(ramp,paved.material,'Gate ramp / textured grade');
 // Keep pedestrians on the ramp, not through the cheek walls.
 for(const sign of [-1,1]) {
   block(-62,sign*(G+.14),14,.28,-5,PAD+.78);
   box(-62,PAD*.5+.27,sign*(G+.13),gradeLength,.53,.24,0xb1ada7,0,grade);
 }
 const casting=castStop(T);
 batches.set(rimFlashing(T),[[new T.Matrix4(),new T.Color(0x877f73)]]);
 for(let i=0;i<edge.length-1;i++){
   const [xa,za]=edge[i], [xb,zb]=edge[i+1], length=Math.hypot(xb-xa,zb-za), yaw=-Math.atan2(zb-za,xb-xa);
   const nx=-(zb-za)/length,nz=(xb-xa)/length, dx=(xb-xa)/length,dz=(zb-za)/length;
   const exposed=i>=5 && i<=7;
   const n=exposed?(i===6?34:7):i===4?24:Math.round(length/2.85);
   for(let j=0;j<n;j++){
     if(exposed){
       // Tapered wheel stops on the splayed curb. Leave the whole stair
       // landing and the underside of the service deck unobstructed.
       if(i===6 && j>=12 && j<21)continue;
       // Keep the mirrored west stair landing clear; preserve material RNG.
       if(i===6&&j===21){random();random();continue;}
       const s=i===5?.069+j*.130:.059+j*.136;
       const x=i===6?(j<12?47.54-2.721*j+.28*Math.max(0,1-Math.abs(j-6)*.54):-12.16-2.935*(j-21)):xa+(xb-xa)*s+nx*1.29;
       const z=i===6?front(x)-(j<12?1.309:1.508):za+(zb-za)*s+nz*1.29;
       g.position.set(x,PAD,z);g.rotation.set(0,yaw,0,'YXZ');g.scale.set(1,1,1);
       instance(casting,0xb5ada2,.13); random(); // retain the downstream material sequence
       block(x,z,Math.abs(dx)*.993+Math.abs(dz)*.925,Math.abs(dx)*.925+Math.abs(dz)*.993,PAD,PAD+.83);
     }else{
       const x=xa+(j+.38)*(xb-xa)/n+nx*.47,z=za+(j+.38)*(zb-za)/n+nz*.47;
       box(x,PAD+.235,z,.57,.47,.6,0x817f7d,yaw);box(x,PAD+.47,z,.55,.065,.58,ice,yaw);
       block(x,z,.57,.59,PAD,PAD+.51);
     }
   }
 }
 registerGround?.(districtFloor);
 // Gate valve shed. Its base follows the ramp itself, not the flat floor behind.
 const amber=0xdea25d, ox=0x894e3c, blue=0x56616d, warm=0xb6977d, hull=0xf2f1ee;
 const pair=[-1,1], tau=2*Math.PI;
 const {gateX:gx,gateTop:gt,gateZ:gz,gateDepth:gd}=westCheckpoint;
 for (const s of pair) {
   box(gx,(gt-.93+.64)*.5,5.22*s,3.1,gt-.93-.64,.64,plinth);
   box(gx,(gt-1)*.5,5.65*s,2.11,gt-1,.35,metal);
   box(gx-1.6,(gt+1.48)*.5,5.22*s,.12,gt-1.48,.53,shade);
   box(gx,gt-1.33,5.22*s,3.0,.22,.75,shade);
   block(gx,5.3*s,3.1,.79,.12,gt);
   box(gx-1.69,gt-3.56,5.22*s,.08,1.20,.17,amber);
   const baseY=gateSlope(gx-1.7);
   for(let j=0;j<3;j++)box(gx-1.7,baseY+1.15+j*.21,5.22*s,.054,.095,.54,0xb29662);
 }
 box(gx,gt-.55,gz,3.2,.85,gd,metal);
 box(gx,gt-.08,gz,3.08,.16,gd+.04,ice);
 box(gx,gt-.25,gz,3.36,.10,gd+.21,plinth);
 box(gx+1.64,gt-.54,0,.1,.42,4.7,shade);
 box(gx+1.73,gt-.54,-2.02,.06,.20,.63,amber);
 for(let i=0;i<8;i++)box(gx+1.72,gt-.50,-1.52+i*.33,.05,.17,.15,warm);
 // The apron vertical reveal is panelized rather than a single grey prism.
 for(let i=0;i<edge.length-1;i++){
   const [xa,za]=edge[i], [xb,zb]=edge[i+1], len=Math.hypot(xb-xa,zb-za), yaw=-Math.atan2(zb-za,xb-xa);
   const nx=-(zb-za)/len, nz=(xb-xa)/len;
   const count=(i===5||i===7)?5:i===4?14:i===8?6:Math.ceil(len/5.1);
   for(let j=0;j<count;j++){
     const t=(j+.5)/count,x=xa+(xb-xa)*t,z=za+(zb-za)*t;
     if(i>=5 && i<=7){
       const base=.11, fall=Math.atan(base), seat=.015+base*1.075;
       n19CastBox(x-nx*seat,1.075,z-nz*seat,len/count-.038,2.15/Math.cos(fall),.058,0xb3ab9f,yaw,0,fall,.26);
       retainingBox(x-nx*.036,2.221,z-nz*.036,len/count-.022,.158,.106,0xbcb5aa,yaw);
       box(x-nx*.276,.056,z-nz*.276,len/count-.028,.112,.116,0x89847c,yaw);
       if(j%3===0)box(x-nx*(seat+.036),1.075,z-nz*(seat+.036),.076,2.102,.016,0x91877a,yaw,0,fall);
       continue;
     }
     n19CastBox(x-nx*.016,1.08,z-nz*.016,len/count-.038,2.16,.052,0x908c85,yaw,0,0,.39);
     retainingBox(x-nx*.048,2.21,z-nz*.048,len/count-.022,.197,.12,0xb0ada6,yaw);
     // The long north side already has metre-registered plough/snow ridges
     // fed by the roadway's normal/material response. The obsolete rectangular
     // ice strip over them read as uninterrupted fluorescent trim from a
     // pedestrian angle; don't overlay a second deposit. Preserve RNG order.
     if(i===2)random();
     else box(x-nx*.069,.07,z-nz*.069,len/count,.19,.31,ice,yaw);
     if(j%3===0)box(x-nx*.053,1.1,z-nz*.053,.10,1.98,.065,0x82796f,yaw);
   }
 }
 // Outbuildings. Service halls, skip-floor housing, ribbed towers and the western exchanger
 // share a small family of structural spans, not a baked skyline.
 function roofStation(x,z,w,d,h,style){
    const cover=h+.14;
    const classA=style==='housing'||style==='tower', classB=style==='exchange';
    const units=Math.min(4,Math.ceil(.0035*w*d));
    for(let k=0;k<units;k++){
       const px=x-w*.25+((k%2)*.46)*w,pz=z-d*.21+Math.floor(k/2)*d*.46;
       const sx=Math.min(3.9,w*.30),sz=Math.min(3.2,d*.36),exh=classA?1.65:.78;
       box(px,cover+.02,pz,sx+.64,.15,sz+.59,plinth);
       box(px,cover+.5*exh+.095,pz,sx,exh,sz,0x88888a);
       box(px,cover+.5*exh+.095,pz+.5*sz,sx*.87,exh*.55,.08,metal);
       box(px,cover+exh+.16,pz,sx+.15,.115,sz+.12,ice);
       if(k===0&&!classA){
           for(let n of [-.20,.20]){
             pipe(px+sx*n,cover+exh+.212,pz,sx*.165,.163,metal);
             pipe(px+sx*n,cover+exh+.295,pz,sx*.129,.035,shade);
             pipe(px+sx*n,cover+exh+.32,pz,sx*.035,.036,plinth);
           }
       }
    }
    if(w>11 && d>8){
       for(let i=0;i<2;i++) {
         const a=x+w*(.30+.048*i),b=z+d*.3;
         pipe(a,cover+.69,b,.14,1.37,i===0?ox:metal);pipe(a,cover+1.35,b,.19,.13,0x6e6e70);
         box(a,cover+.11,b-.29*d,.24,.18,d*.56,0x97958e);
       }
    }
    const parapet=classB?.55:.29;
    for(const s of pair){
       box(x,cover,z+s*(d/2-.09),w+.06,parapet,.15,light);
       box(x+s*(w/2-.09),cover,z,.15,parapet,d-.1,light);
       box(x,cover+parapet*.5,z+s*(d/2-.09),w+.04,.054,.177,ice);
    }
 }
 function wallRun(x,z,span,height,yaw,form,seed,primary,workshopPanes=false){
    const co=Math.cos(yaw),si=Math.sin(yaw);
    const panelCore=(u,y,v,a,b,e,t,g=.08)=>box(x+co*u+si*v,y,z-si*u+co*v,a,b,e,t,yaw,0,0,g);
    // Seat the north expansion sleeve against the structural return, not
    // against the windows. Split only the cladding that enters its bounds.
    const duct=Math.abs(x-108.50)<.005&&si<-.999&&Math.abs(z+11)<.02;
    const slot=Math.abs(x-82.4)<.005&&si<-.999, centerU=duct?-4.022-z:-125-z;
    const panel=slot||duct?function(u,y,v,a,b,e,t,g){
       const left=u-.5*a,right=u+.5*a,low=y-b*.5,high=y+b*.5;
       const A=Math.max(centerU-(duct?1.258:2.572),left),B=Math.min(centerU+(duct?1.258:2.549),right);
       const C=Math.max(duct?7.272:3.557,low),D=Math.min(duct?9.294:8.691,high);
       if(B<=A||D<=C){panelCore(u,y,v,a,b,e,t,g);return;}
       const prior=seed;
       function part(L,R,bottom,top){
         if(R-L>.006&&top-bottom>.006)panelCore((R+L)*.5,(top+bottom)*.5,v,R-L,top-bottom,e,t,g);
       }
       part(left,A,low,high);part(B,right,low,high);part(A,B,low,C);part(A,B,D,high);
       if(duct){seed=prior;random();}
    }:panelCore;
    if(slot){
       for(const e of [-2.462,2.439])panelCore(centerU+e,6.124,.113,.22,5.134,.226,plinth);
       for(const y of [3.667,8.581])panelCore(centerU-.0115,y,.113,4.681,.22,.226,plinth);
    }
    const vertical=(u,y,v,r,h,c)=>pipe(x+co*u+si*v,y,z-si*u+co*v,r,h,c);
    const tall=form==='housing'||form==='tower'||form==='yard',big=form==='exchange',shed=form==='shed';
    const bayCount=Math.max(1,Math.round(span/(big?4.6:tall?6.0:6.5)));
    let width=span/bayCount;
    panel(0,.42,.09,span,.84,.24,plinth);
    panel(0,height-.47,.135,span,.35,.32,light);
    if(tall) {
      // Wide dark ribbons recessed between sheathed service cores.
      const floorCount = Math.floor((height-1.35)/2.87);
      const floorStep=(height-1.09)/floorCount;
      const vent=.3+Math.abs(seed%3)*.05;
      for(let y=0;y<floorCount;y++){
         const b=1.08+(y+.5)*floorStep;
         panel(0,b,.026,span-.65,1.22,.086,0x434951,.33);
         panel(0,b-.652,.094,span-.52,.12,.24,light);
         panel(0,b+.62,.09,span-.51,.106,.23,plinth);
         if(random()<.23)panel((random()-.5)*(span-2.5),b,.071,.8,1.18,.018,random()<.47?0x6b7880:0x8b7666);
      }
      const n=Math.round(span/1.53),colHeight=floorCount*floorStep-.66;
      for(let j=1;j<n;j++)panel((j/n-.5)*span,1.03+.50*floorCount*floorStep,.078,.054,colHeight,.023,0x8b8985);
      for(let j=0;j<=bayCount;j++){
         const u=width*j-span/2, wide=(j===0||j===bayCount||j%3===0);
         const dw=wide?1.04:.26, od=wide?.44:.22;
         const t=(j===0?.5:(j===bayCount?-.5:0))*dw;
         panel(u+t,.5*height,.10,dw,height+.09,od,wide?0xacaba8:0x999899,.21);
         if(wide)panel(u+t,height+.04,.10,dw+.04,.106,od+.09,ice);
      }
      if((seed%2===0&&span>16)||form==='tower'){
        const side=(seed%3===0?1:-1)*(span*.22),cw=form==='tower'?2.45:1.44;
        panel(side,height/2,.34,cw,height+.57,.96,0xa19d99);
        panel(side-cw*.32,height/2,.85,.17,height,.087,metal);
        panel(side,height+.33,.34,cw+.13,.09,1.11,ice);
        if(form==='tower'){
         panel(side,1.25,.9,cw+.9,2.5,1.26,plinth);
         panel(side,3.6,.75,cw+.68,3.45,.9,0x9c9993);
        }
      }
    } else if(big) {
       panel(0,15.78,.09,span-1.88,2.34,.22,glass);
       for(let i=0;i<bayCount;i++){
          const u=(i+.5)*width-span/2;
          panel(u,7.8,.12,width*.9,11.8,.21,0x8f8e8b);
          panel(u,8.1,.54,.78,15.52,1.92,light);
          panel(u,1.21,1.71,1.6,2.42,3.18,plinth);
          panel(u,2.74,1.54,1.31,2.57,1.73,0xa5a198);
          if(i%3!==1){
            panel(u,22.77,.66,width*.99,10.30,2.32,0xb0ada7);
            for(let j=0;j<4;j++)panel(u,18.6+.56*j,1.86,width*.95,.14,.18,metal);
          }else{
            panel(u,22.77,.09,width*.8,10.3,.24,plinth);
            for(let j=0;j<10;j++)panel(u,18.44+.85*j,.21,width*.69,.17,.11,metal);
          }
       }
    } else {
       for(let j=0;j<bayCount;j++){
          const u=(.5+j)*width-span/2;
          const mainBay=primary&&(j%3===1||bayCount===1), row=shed?2.6:3.15;
          panel(u,.5*height,.02,width-.062,height-.63,.09,wall,.17);
          if(mainBay){
             const dy=shed?2.42:3.55,diam=Math.min(4.6,width-.77);
             panel(u,dy/2,.113,diam,dy,.17,shade);
             panel(u,dy*.46,.216,diam-.34,dy*.91,.07,0x666362);
             for(let n=0;n<7;n++)panel(u,.22+n*dy*.123,.275,diam-.29,.044,.039,0x8d8b84);
             panel(u,dy+.16,.27,diam+.22,.31,.79,plinth);
             panel(u,dy+.33,.27,diam+.25,.053,.81,ice);
             for(const s of pair){
                 panel(u+s*(diam/2+.05),dy/2,.23,.18,dy,.45,metal);
                 panel(u+s*(diam/2+.05),dy*.65,.49,.11,.35,.052,amber);
             }
          }else{
            // The reference west return of the east workshop has two warm inset banks;
            // use only its two measured strips with three real dividing mullions each.
            if(workshopPanes&&!sw)
               ribbon(x+co*u+si*.085,height*.56,z-si*u+co*.085,width-.85,.93,.15,glass,yaw,0,0,.08,-4);
            else panel(u,height*.56,.085,width-.85,.93,.15,glass);
            panel(u,height*.56-.47,.176,width-.65,.102,.30,light);
            for(let s=1;s<4;s++)panel(u+((s/4)-.5)*(width-.85),height*.56,.174,.067,.98,.12,plinth);
          }
          if(height>6.1)panel(u,height-1.41,.101,width-.65,.47,.11,metal);
       }
       for(let j=0;j<=bayCount;j++){
         const u=width*j-span/2,v=(j===0||j===bayCount)?.17:.27;
         panel(u,height/2,.20,v+.18,height+.1,.67,0xb7b3aa);
         if(j===1 && span>11) {vertical(u+.41,height*.48,.33,.104,height*.96,ox);vertical(u+.68,height*.48,.33,.117,height*.88,metal)}
       }
    }
 }
 function buildHall(x,z,w,d,h,form,id){
    if(form==='arcade'||form==='cabinet'){serviceEstate({box,ribbon,pipe,block,metal,plinth,light,ventLid,compact:!!ctx.compact||sw},form==='cabinet');return;}
    if(form==='thermal'){frostStation({box,pipe,block,light,metal,plinth,compact:sw||!!ctx.compact},x,z,w,d,h,id);return;}
    const metering=form==='heatmeter';
    const roadDoorZ=z+d*.5+.223,partyWallZ=z-d*.5;
    if(metering)registerCollider?.(x-w*.5-.29,partyWallZ,x+w*.5+.29,roadDoorZ,-2,h);
    else block(x,z,w+.48,d+.48,-2,h);
    if(form==='exchange'){
      box(x,h*.5,z,w,h,d,0x8d8987);
      // Side wall panels stop short of the incoming east gallery.
      for(let i=0;i<7;i++)box(x-w*.5-.032,8.412,z-d*.41+.136*d*i,.064,16.82,1.66,i%3===2?plinth:wall);
      for(let i=0;i<13;i++)box(x-w*.467+w*.07766*i,8.412,z-d*.5-.032,1.94,16.82,.064,i%3===1?plinth:wall);
      for(const side of [-1,1])box(x+w*.5+.061,8.412,-125+side*3.191,.122,16.82,.343,plinth);
      for(const y of [3.519,8.685])box(x+w*.5+.061,y,-125,.122,.366,6.039,plinth);
      return;
    }
    box(x,h*.5,z,w,h,d,id%3===0?0x9d9c99:wall,0,0,0,.15);
    box(x,h+.073,z,w-.17,.154,d-.17,id%3===0?0xc8c9c9:0xd0d1d3);
    roofStation(x,z,w,d,h,form);
    if(metering) {
      meterFacade({box,beam,block,registerGround},x,z,w,d,h);
      wallRun(x-w/2,z,d,h,-Math.PI/2,'shed',id+1,false);
      wallRun(x+w/2,z,d,h,Math.PI/2,'shed',id+3,false);
      // The hidden north return attaches to the existing service hall.
      // Do not duplicate an extra facade inside the shared wall.
      return;
    }
    const workshopPanes=x===87&&z===-19&&form==='service';
    wallRun(x,z+d/2,w,h,0,form,id,true);
    wallRun(x-w/2,z,d,h,-Math.PI/2,form,id+1,false,workshopPanes);
    wallRun(x,z-d/2,w,h,Math.PI,form,id+2,false);
    wallRun(x+w/2,z,d,h,Math.PI/2,form,id+3,true);
 }
 const deposition=sw||ctx.compact?null:leeSnow(T,ground,registerGround);
 let hallId=0;
 for(const [x,z,w,d,h,form] of blocks){
    // Stable seeds for the eastern precinct and the unchanged lower city.
    if(hallId===1)seed=2595879164;
    if(hallId===16)seed=1005634714;
    if(hallId===17)seed=1652393266;
    if(hallId===19)seed=1361444164;
    if(form==='pressureyard'){
       const before=seed;
       northPressureYard({T,add,box,beam,block,mineral,compact:!!ctx.compact||sw,plinth,metal,glass,ice});
       // Bounded replacement: keep LCG parity with the previous six-bay
       // service placeholder (242 draws in all three rendering profiles).
       seed=before;for(let i=0;i<242;i++)random();
       hallId++;
       continue;
    }
    if(form==='works'){
       const ductMaterial=mineral(new T.MeshLambertMaterial({color:0x777a7a}),'facade');
       const duct=p=>{
          const m=add(westServiceDuct(T,p),ductMaterial,'West works / jacketed service return');
          m.castShadow=true;m.receiveShadow=true;
       };
       westWorks({box,ribbon,block,lens:emissive,practicals,deposition,duct,compact:!!ctx.compact||sw});
       hallId+=3;seed=1441578590;
       continue;
    }
    if(form==='stack'){
       thermalRise({box,ribbon,pipe,T,g,instance,block,deposition,compact:!!ctx.compact||sw});
       deposition?.finish();
       hallId+=3;seed=922027457;
       continue;
    }
    if(form==='court'){eastCourt({box,ribbon,beam,pipe,block,unit,compact:!!ctx.compact||sw});hallId+=4;continue;}
    if(form==='heatmeter'){
       const former=seed;
       buildHall(x,z,w,d,h,form,hallId++);
       // Match the 82 LCG draws of the old one-bay shed, verified in all
       // three render profiles. Adjacent pipe and stack color is unchanged.
       seed=former;for(let i=0;i<82;i++)random();
       continue;
    }
    if(form==='yard'){
      for(const side of pair)buildHall(x+side*(w/2-3.75),z,7.5,d,h,'yard',hallId++);
      for(const side of pair)buildHall(x,z+side*(d/2-3.2),w-15.2,6.4,h-1.6,'yard',hallId++);
    }else buildHall(x,z,w,d,h,form,hallId++);
 }
 // A glazed logistics conduit, not a line placed against the background.
 northSpine({ctx,T,add,pipe,mineral,box,beam,block,compact:!!ctx.compact||sw,plinth,metal,glass,ice,light,unit});
 // Independent fixed street stream so a new support does not reseed the ground.
 seed=2270845141;
 // Full-scale street furniture. Units, headroom and kerb clearance are fixed in world metres.
 const burnt=0x8c4d38, crimson=0x7d4538, petrol=0x364e62, darkZinc=0x616066, chalk=0xada9a0;
 const dLite=!!ctx.compact||sw;
 function container(x,z,paint,alongX=false,y=0){
   const w=2.438,d=6.058,h=2.591,a=alongX?Math.PI/2:0;
   const place=(u,v,t,W,H,D,col)=>box(x+(alongX?t:u),y+v,z+(alongX?-u:t),W,H,D,col,a);
   block(x,z,alongX?d:w,alongX?w:d,y,y+h);
   place(0,h/2,0,w-.09,h-.09,d-.09,paint);
   place(0,h-.01,0,w-.13,.093,d-.12,0xb9b9b6);
   for(const s of pair){
      place(s*(w*.5-.074),h-.074,0,.155,.15,d,paint);
      place(s*(w*.5-.07),.112,0,.15,.175,d,0x57504c);
      for(const e of pair) place(s*(w*.5-.064),h*.5,e*(d*.5-.073),.168,h,.164,paint);
      place(s*.547,h*.48,d*.5-.02,1.026,2.33,.06,paint);
      place(s*.406,h*.48,d*.5+.024,.055,2.45,.055,0xa7a39a);
      place(s*.56,1.038,d*.5+.074,.37,.047,.042,darkZinc);
      place(s*.47,h*.78,d*.5+.019,.34,.135,.029,s>0?chalk:0x545556);
      if(!dLite)for(let k=-7;k<8;k++)place(s*(w*.5-.038),h*.5,k*.36,.076,2.25,.102,paint);
   }
   if(!dLite)for(let k=-4;k<=4;k++)place(k*.227,h+.043,0,.082,.041,d-.25,k%3?0xa8a8a6:ice);
 }
 for(const p of [[-70.3,-59,petrol],[-73.23,-59,crimson],[-76.13,-59,burnt],[-.2,-114,petrol],[-3.4,-114,burnt],
 [96.7,23.9,petrol],[99.55,23.9,burnt],[102.4,23.9,0x895842],
 [58.5,92.8,petrol],[61.35,92.8,burnt],[64.18,92.8,burnt],
 [-104.4,32,0x817b72],[-107.45,32,crimson],[81.8,-6.3,0x7a5d4d,true],[-73.23,-65.82,0x7b7b72,true],
 [27.1,-90.6,burnt],[24.1,-90.6,petrol],[30.11,-90.6,0x777771]])container(...p);
 // Directional pole luminaires with steel feet, feed box, head casing and lens.

 function emissive(x,y,z,w,h,d,col,angle=0){
   g.position.set(x,y,z);g.scale.set(w,h,d);g.rotation.set(0,angle,0);instance(litGeometry,col,.10)
 }
 function pole(x,z,dx,dz,height=6.45,signal=false){
   const a=-Math.atan2(dz,dx), y=height;
   block(x,z,.33,.33,-.1,y);
   pipe(x,.11,z,.182,.22,plinth);
   beam(x,.14,z,x,y-.36,z,.088,0x52545a,dLite?unit:tube);
   pipe(x,.68,z,.086,1.15,0x646367);
   if(!dLite){
     pipe(x,.31,z,.134,.197,darkZinc);
     pipe(x,1.24,z,.092,.054,0x959396);
     box(x-dx*.09,.96,z-dz*.09,.106,.445,.155,shade,a);
   }
   beam(x,y-.36,z,x+.32*dx,y-.06,z+.32*dz,.067,metal,unit);
   beam(x+.32*dx,y-.06,z+.32*dz,x+1.45*dx,y+.033,z+1.45*dz,.072,0x7b7b77,unit);
   box(x+1.52*dx,y+.02,z+1.52*dz,.66,.126,.26,metal,a);
   box(x+1.56*dx,y+.096,z+1.56*dz,.59,.043,.233,ice,a);
   emissive(x+1.53*dx,y-.052,z+1.53*dz,.48,.035,.18,0xd0c2a5,a);
   if(signal){
     const px=x+dx*.21,pz=z+dz*.21;
     box(px,3.35,pz,.34,.86,.35,0x37373b,a);
     for(let j=-1;j<=1;j++){
         box(px+.21*dx,3.35+j*.256,pz+.21*dz,.16,.064,.305,shade,a);
         emissive(px+.187*dx,3.26+j*.256,pz+.187*dz,.045,.116,.127,j===1?0xe1973e:0x504744,a);
     }
   }
 }
 for(const x of [-58,-40,-20,18,33,48]) pole(x,59.55,0,1,6.17+(x===-40?.21:0),x===33);
 for(const x of [-61,-35,-17,17,32,44]) pole(x,70.2,0,-1,6.52,x===-35);
 for(const z of [-28,-11,11,28,44])pole(-71.97,z,-1,0,6.41,z===11);
 for(const z of [-23,-7.1,8.05,27,44])pole(-82.38,z,1,0,6.12,z===-7.1);
 for(const [x,z] of [[63.16,-35],[64.13,-18],[66.19,0],[67.16,16],[67.72,29]])pole(x,z,1,0,6.28,z===0);
 for(const [x,z] of [[71.31,-41],[74.93,-10.4],[76.50,14],[77.38,31.6]])pole(x,z,-1,0,6.42,z===14);
 for(const x of [-44,-27,-15,2,19,38])pole(x,-63.3,0,1,6.20,x===-15);
 for(const x of [-31,-17,1,20,36,50])pole(x,-52.25,0,-1);
 for(const [x,z] of [[43.82,-76],[41.53,-92],[39.55,-111],[39.20,-130]])pole(x,z,1,0);
 for(const z of [-74,-91,-109,-130.8])pole(-14.5,z,1,0);
 for(const z of [73.7,89,107,127])pole(19.05,z,1,0);
 for(const z of [86,101,125])pole(-30.9,z,1,0);
 // Side checkpoint building, pedestrian shutter and low queue rail.
 {
   const {x,z,w,d}=westCheckpoint,h=2.94;
   block(x,z,w,d,PAD,PAD+h+.36);
   box(x,PAD+1.48,z,w,h,d,0x777977);
   box(x,PAD+1.79,z,w+.056,1.03,d+.08,0x3e494f);
   box(x,PAD+2.34,z,w+.21,.15,d+.21,metal);
   box(x,PAD+2.96,z,w+.39,.28,d+.39,metal);
   box(x,PAD+3.125,z,w+.28,.079,d+.33,ice);
   for(const a of pair)for(const b of pair)box(x+a*(w*.5-.035),PAD+1.48,z+b*(d*.5-.022),.14,h,.13,chalk);
   for(let i=-2;i<=2;i++)box(x+i*(w-.16)/4,PAD+1.83,z-d*.5-.051,.071,1.23,.064,0x85827e);
   for(const a of pair){
      box(x+a*.54,PAD+.54,z-d*.5-.055,.91,.72,.13,0x656765);
      emissive(x+a*.53,PAD+1.65,z-d*.5-.057,.41,.28,.034,0xd38e50);
   }
   for(let i=0;i<3;i++)box(x-.6+.61*i,PAD+1.02,z-d*.5-.071,.4,.071,.03,0xdbd1b7);
   box(x+w*.5+.03,PAD+1.14,z+.6,.14,2.27,.99,metal);
   pipe(flue[0],PAD+3.49,flue[2],.244,.92,plinth);
   pipe(flue[0],flue[1]-.06,flue[2],.32,.12,shade);
   pipe(x+.65,PAD+4.23,z+1.76,.031,2.27,metal);
   for(const s of pair){
     const xx=gx-2.5,zz=s*4.83,yy=gateSlope(xx);
     box(xx,yy+.54,zz,.48,1.08,.44,0x7c7062);
     box(xx,yy+1.01,zz,.52,.22,.5,shade);
     beam(xx,yy+1.12,zz,xx,yy+4.42,zz-s*1.09,.084,0xc9beab,unit);
     for(let i=1;i<6;i++)box(xx,yy+1.15+.51*i,zz-s*(.51*i/3.30)*1.09,.094,.20,.108,ox,0,0,-s*.314);
     emissive(xx-.27,yy+.88,zz,.035,.18,.27,0xeb9f4b);
     block(xx,zz,.52,.52,yy,yy+1.17);
   }
   box(gx-.11,gt-1.16,0,1.48,.099,7.3,metal);
   for(const s of [-1,1])emissive(gx-.1,gt-1.227,s*1.51,.24,.051,2.4,0xf9c486);
 }

 // Fenced heating stations. Rolled shell, crowned roof, ice,
 // ladder and return line rather than intersecting cylinders.
 const drumGeo=new T.CylinderGeometry(.5,.5,1,dLite?12:24);
 const shoulderGeo=new T.CylinderGeometry(.29,.5,1,dLite?12:24);
 const taper=(x,y,z,d,h,c,col)=>{g.position.set(x,y,z);g.scale.set(d,h,d);g.rotation.set(0,0,0);instance(c,col,.087)};
 function tank(x,z,r,h){
   block(x,z,r*2+.36,r*2+.36,0,h+.5);
   taper(x,.203,z,r*2+.5,.406,drumGeo,plinth);
   taper(x,h/2+.2,z,r*2,h-.4,drumGeo,0x918d88);
   taper(x,h+.21,z,r*2,.43,shoulderGeo,0xb3afab);
   taper(x,h+.35,z,r*1.72,.295,shoulderGeo,ice);
   taper(x,h+.52,z,r*1.04,.043,drumGeo,ice);
   pipe(x,h+.56,z,.33,.13,metal);
   pipe(x,h+.66,z,.306,.11,0xbcbaba);
   for(const k of [.13,.41,.70,.99])taper(x,k*h,z,r*2+.08,.083,drumGeo,k<.2?ox:0x686764);
   for(const s of pair) {
     beam(x+s*.297,.18,z+r+.07,x+s*.297,h+.51,z+r+.07,.052,0x68574a,unit);
     if(!dLite)for(let i=1;i<h;i+=1.43)box(x+s*.297,i,z+r+.015,.073,.102,.31,plinth);
   }
   if(!dLite)for(let i=.39;i<h+.32;i+=.33)box(x,i,z+r+.08,.598,.042,.041,burnt);
   beam(x-r-.17,.1,z,x-r-.17,h+.79,z,.121,ox);
   beam(x-r-.17,h+.79,z,x,h+.79,z,.121,darkZinc);
   pipe(x,h+.70,z,.091,.23,metal);
 }
 function fence(x,z,w,d) {
    for(const side of pair){
       run(x-w/2,z+side*d/2,x+w/2,z+side*d/2,side===1);
       run(x+side*w/2,z-d/2,x+side*w/2,z+d/2,false);
    }
    function run(xa,za,xb,zb,gap){
       const L=Math.hypot(xb-xa,zb-za),n=Math.round(L/2.49),dx=(xb-xa)/n,dz=(zb-za)/n;
       const X=k=>xa+k*dx,Z=k=>za+k*dz;
       for(let k=0;k<n;k++){
          const omit=gap&&Math.abs(k+.5-n*.5)<1.0;
          box(X(k),1.01,Z(k),.079,2.02,.079,darkZinc);
          if(omit)continue;
          block(X(k+.5),Z(k+.5),Math.abs(dx)+.065,Math.abs(dz)+.065,-.1,2);
          for(const y of [.15,1.9])beam(X(k),y,Z(k),X(k+1),y,Z(k+1),.049,metal,unit);
          if(!dLite){
             for(let n=1;n<=6;n++)box(X(k+n/7),1.02,Z(k+n/7),.022,1.73,.022,metal);
             if(k%3===0)beam(X(k),.15,Z(k),X(k+1),1.90,Z(k+1),.036,metal,unit);
          }
      }
    }
 }
 for(const p of [[96,15.6,1.83,5.85],[101.1,15.8,1.67,5.1],[57.75,83.04,1.37,4.48],[61.3,83.04,1.37,4.48],[64.81,83.04,1.37,4.48],[-102.8,38.91,1.98,5.17],[-107.9,39.27,1.8,4.54],[33.25,-104.1,2.17,5.89]]) tank(...p);
 fence(98.41,20.33,11.8,19.03);fence(61.45,89.91,10.85,20.76);fence(-105.67,36.72,10.85,17.49);
 // Feed and insulated return lines carried on independent trestles.
 // Insulated exchanger and reinforced coupling collars at both downstream ends.
 {
   const [x,,z]=exchanger;
   block(x,z,3.4,3.76,0,7.68);
   box(x,3.81,z,3.4,7.62,3.76,0x85827c);
   box(x,.43,z,3.58,.86,3.95,plinth);
   box(x,7.54,z,3.51,.12,3.86,darkZinc);
   box(x,7.73,z,3.63,.23,3.95,ice);
   for(const k of [-1,0,1]){
      box(x+k,3.52,z+1.887,.81,5.42,.09,0x656366);
      box(x+k,3.52,z+1.95,.083,5.37,.13,0x968f87);
      box(x-1.71,4.53,z+k,.12,4.87,.78,petrol);
   }
 }
 const heatSeed=seed;
 pressureLines({T,g,tube,instance,box,beam,block,unit,compact:dLite});
 // The original 93 stream draws belong to this group. Keep subsequent
 // tower, crane and traffic shades independent from local tessellation.
 seed=heatSeed;for(let j=0;j<93;j++)random();
 function tower(x,z){
    const rise=[0,3.6,7.4,10.65,13.7],rad=[1.76,1.31,.84,.54,.25];
    for(let k=0;k<4;k++){
       const a=rad[k],b=rad[k+1],lo=rise[k],hi=rise[k+1];
       for(const s of pair)for(const t of pair){
         beam(x+s*a,lo,z+t*a,x+s*b,hi,z+t*b,.123,0x55545b,unit);
         beam(x+s*a,lo,z+t*a,x-s*b,hi,z+t*b,.072,darkZinc,unit);
         beam(x+s*a,lo,z+t*a,x+s*b,hi,z-t*b,.072,metal,unit);
         if(k===0) {
           box(x+s*a,.34,z+t*a,.53,.68,.53,plinth);
           block(x+s*a,z+t*a,.58,.58,0,.91);
         }
       }
       for(const s of pair){
         beam(x+s*b,hi,z-b,x+s*b,hi,z+b,.094,metal,unit);
         beam(x-b,hi,z+s*b,x+b,hi,z+s*b,.094,metal,unit);
       }
    }
    for(const k of [10.4,12.3]){
       const w=k<12?2.81:2.17;
       box(x,k,z,.18,.154,w*2,metal);
       for(const s of pair) {
          beam(x,k+1.2,z,x,k,z+w*s,.093,darkZinc,unit);
          pipe(x,k-.26,z+w*s,.091,.53,0x696966);
       }
    }
 }
 tower(77.55,-48.75);tower(34.6,-48.75);
 if(!dLite){
    for(const s of pair)for(const y of [9.91,11.86])for(let k=0;k<18;k++){
       const p=i=>[77.55-42.95*i/18,y-1.12*Math.sin(Math.PI*i/18),-48.75+s*(y<10?2.8:2.21)];
       beam(...p(k),...p(k+1),.028,metal,unit)
    }
 }

 // Plough windrows accumulate in the strip between the kerb and the pedestrian walk.
 // The road data uses the same two passes of corner cutting as the SDF albedo baker.
 if(!dLite){
   const pts=[],pigment=[],idx=[];
   const breaks=[[-77,0,9.5],[-69,-39,5],[-10,-58,6.6],[-18,-58,1.1],[50,-58,6.7],[67.55,-31,4.9],[71.04,4,5.65],[71.45,12,1.5],[72.30,29,1.55],[72.13,37,5.3],[32,65,1.45],[24,65,6.31],[0,65,8],[-26,65,6],[-34,65,1.53],[-77,36,3.28]];
   const clip=t=>Math.max(0,Math.min(1,t));
   function ridge(path,side,wallSide){
     let strip=-1,prevRise=0;
     const profile=wallSide?[-.03,.13,.38,.75,1.12]:[3.19,3.56,3.91,4.42,5.02];
     const tint=wallSide?[0x737072,0xb5b7bb,0xd0d2d4,0xd4d8de,0xd9dbe0]:[0x5d5f62,0x9c9894,0xcac9c8,0xd3d5d8,0xd9dce2];
     const s=profile.length;
     for(let i=1;i<path.length;i++){
       const [xa,za]=path[i-1],[xb,zb]=path[i],L=Math.hypot(xb-xa,zb-za);
       if(L<.02)continue;
       const n=Math.ceil(L/(wallSide?1.09:.65));
       const dx=(xb-xa)/L,dz=(zb-za)/L;
       for(let k=0;k<n+(i===path.length-1?1:0);k++){
         const x=xa+(xb-xa)*k/n,z=za+(zb-za)*k/n;
         let fade=1;
         if(wallSide)fade=clip((Math.abs(z)-5.9)*.76);
         else for(const [a,b,width] of breaks)fade=Math.min(fade,clip((Math.hypot(x-a,z-b)-width)*.54));
         const [roadZ,tx,tz]=wallSide?[z,dx,dz]:rearPloughStation(x,z,dx,dz);
         const warp=side*(Math.sin(x*.44+z*.52)*.05+Math.cos(z*1.4+x*.84)*.04+(random()-.5)*.16);
         const fill=.67+.28*Math.sin(z*.57-x*.52+side)+.31*Math.sin(x*.17+z*.19)+.39*(random()-.5);
         const rise=fade*Math.min(.272,Math.max(.014,(wallSide?.196:.161)*fill));
         if(prevRise<.004&&rise<.004){strip=-1;continue}
         const m=pts.length/3;
         for(let l=0;l<s;l++){
           const r=profile[l]+warp+(random()-.5)*(l<2?.132:.24);
           const y=(l===0||l===s-1)?-.032:rise*(wallSide?[0,1,.78,.29,0][l]:[0,.46,1,.44,0][l])*(.73+.44*random())-.008;
           const t=random()-.5;
           pts.push(x-side*tz*r+tx*.23*t,y,roadZ+side*tx*r+tz*.23*t);
           const pigmentMix=vary(tint[l],l<=2?.43:.15);
           pigment.push(pigmentMix.r,pigmentMix.g,pigmentMix.b);
           if(l>0&&strip>=0){
             const a=strip+l-1,b=strip+l,c=m+l-1,d=m+l;
             if(side>0)idx.push(a,b,c,c,b,d);else idx.push(a,c,b,b,c,d);
           }
         }
         strip=m;prevRise=rise;
       }
     }
   }
   for(const s of pair)ridge(ploughPrevious,s,false);
   ridge(edge,-1,true);
   const drift=new T.BufferGeometry();
   drift.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   drift.setAttribute('color',new T.Float32BufferAttribute(pigment,3));
   drift.setIndex(idx);drift.computeVertexNormals();drift.computeBoundingSphere();
   // R3's Lambert vertex-colour strips interrupted the road in a hard
   // polygon wherever the crests emerged. Use the exact road pigment,
   // roughness, sky response and slab UV phase at the intersection. This
   // shares its road program/bindings; no extra pass or texture lookup.
   const bankUV=new Float32Array(pts.length/3*2);
   for(let k=0,j=0;k<pts.length;k+=3,j+=2){
     bankUV[j]=.5+pts[k]/384;bankUV[j+1]=.5-pts[k+2]/384;
   }
   drift.setAttribute('uv',new T.BufferAttribute(bankUV,2));
   const slope=drift.attributes.normal;
   for(let i=0;i<slope.count;i++){
     // Relax into the actual nearly planar receiving road at the finite
     // thickness intersection; the full bank slope returns above 48 mm.
     const u=clip((pts[i*3+1]+.014)/.062),f=u*u*(3-2*u);
     const x=f*slope.getX(i),y=1+f*(slope.getY(i)-1),z=f*slope.getZ(i),iv=1/Math.hypot(x,y,z);
     slope.setXYZ(i,x*iv,y*iv,z*iv);
   }
   add(drift,tiled,'Windblown snow / plough wakes');
 }
 addApronService({box,emissive,block,low:dLite,floor:PAD});
 // The return-line valve house used to vent 675 mm above a blank roof.
 // Seat its relief stack on the top sheet. Append to the existing batches
 // after all seeded instances: no colour, building or snow stream shifts.
 {
   const [x,lip,z]=exchanger,top=7.845;
   box(x,top+.044,z,.82,.088,.82,darkZinc);
   pipe(x,(top+.088+lip-.115)*.5,z,.222,lip-.115-(top+.088),metal);
   pipe(x,lip-.064,z,.292,.102,plinth);
   pipe(x,lip-.0065,z,.222,.013,0x252730);
 }
 for(const [geo,batch] of batches) {
   const lit=geo===litGeometry,glazed=geo===liteGeo;
   if(glazed)geo.setAttribute('bayDims',new T.InstancedBufferAttribute(new Float32Array(liteData),4));
   const canopy=geo===canopyGeo;
   if(canopy)geo.setAttribute('axGateFinish',new T.InstancedBufferAttribute(new Float32Array(canopyCodes),1));
   const capMaterial=geo===retainingCapsGeo?retainingCapShader(mineral(new T.MeshLambertMaterial({color:0xffffff}),'facade')):null;
   const vMaterial=geo===ventGeo?finishVentTop(mineral(new T.MeshLambertMaterial({color:0xffffff}),'facade')):null;
   const mesh=new T.InstancedMesh(geo,vMaterial||capMaterial|| (canopy?makeWestCanopy(T,ctx,rough):glazed?stripGlass(T):lit?new T.MeshBasicMaterial({color:0xffffff}):shader),batch.length);
   mesh.name=vMaterial?'North industrial / seated vent lids':capMaterial?'Retaining wall / cast exterior coping':canopy?'West checkpoint / coated shell':glazed?'Factory district/ribbon':'Factory district · '+geo.type;
   if(n19Panels&&geo===n19Panels){mesh.name='Retaining wall / separately poured exterior slabs';mesh.material=n19WallMat;mesh.userData.n19RetainingPanels=batch.length;}
   if(geo===casting&&driftField&&new URLSearchParams(globalThis.location?.search||'').get('stopwakes')!=='0'){
      const pbr=mineral(new T.MeshStandardMaterial({color:0xffffff,roughness:.81,metalness:0}),'facade');
      const stop=stopperMaterial(ctx,pbr,driftField.texture,mesh,batch);if(stop)mesh.material=stop;
   }
   mesh.castShadow=true;mesh.receiveShadow=true;
   batch.forEach(([mx,t],n)=>{mesh.setMatrixAt(n,mx);mesh.setColorAt(n,t)});
   mesh.computeBoundingSphere();group.add(mesh);
 }
 return {group,groundAt:districtFloor};
}
