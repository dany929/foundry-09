import {makeGaugeCovers,finishSignals} from './interior-instruments.js';
import { createInteriorMaterials } from './interior-materials.js';

// Four masses: outboard journal, split condenser shell, coupling cage, feed barrels.
// Clashes and circulation are checked in the same metre space as the architecture.
export default function buildInteriorMachine(ctx){
 const T=ctx.THREE,g=new T.Group(),M=ctx.interiorMaterials??createInteriorMaterials(T,{renderer:ctx.renderer});
 g.name='C-04 / Turbine-condensing train';g.userData.interior='machine';
 const TAU=Math.PI*2,Y=13.47,N=ctx.renderer?.isSoftwareRenderer?32:64, floor=10, V=(x,y,z)=>new T.Vector3(x,y,z);
 const AX=V(0,1,0),AZ=V(0,0,1),IX=new T.Quaternion(),QZ=new T.Quaternion().setFromUnitVectors(AX,AZ),zero=V(0,0,0);
 const K=M.get('iron',0x353837),dark=M.get('rubber',0x262727),cast=M.get('iron',0x56605c),seam=M.get('iron',0x4b504b),old=M.get('paint',0x767b69),canopy=M.get('castface',0x959788);
 const polish=M.get('machined',0x82837b), milled=M.get('machined',0x5f6767), oxide=M.get('iron',0x54463a),bolt=M.get('touch',0x757267),shoe=M.get('iron',0x5c5c54),copper=M.get('brass',0x927759),coat=M.get('board',0x858077), tread=M.traction;
 const glass=M.get('glaze',0x343d3b),porcelain=M.get('ceramic',0xa7a396),safety=M.get('safety',0x8b733f);
 const status=new T.MeshBasicMaterial({name:'Active relay / glass',color:0xd6ae74});
 const dead=M.get('paint',0x5a3e35);
 const batches=new Map(), unit=new T.BoxGeometry();
 function append(geo,mat,x=0,y=0,z=0,S=V(1,1,1),Q=IX){
   let b=batches.get(mat);
   if(!b){ b={p:[],n:[],i:[]};batches.set(mat,b); }
   const p=geo.attributes.position, n=geo.attributes.normal, idx=geo.index;
   const offset=b.p.length/3, tmp=V(0,0,0);
   for(let k=0;k<p.count;k++){
     tmp.fromBufferAttribute(p,k).multiply(S).applyQuaternion(Q);
     b.p.push(tmp.x+x,tmp.y+y,tmp.z+z);
     tmp.fromBufferAttribute(n,k).divide(S).applyQuaternion(Q).normalize();
     b.n.push(tmp.x,tmp.y,tmp.z);
   }
   if(idx)for(let k=0;k<idx.count;k++)b.i.push(offset+idx.getX(k));
   else for(let k=0;k<p.count;k++)b.i.push(offset+k);
 }
 function box(x,y,z,w,h,d,m,axis='y',angle=0){
   const v=axis==='x'?V(1,0,0):axis==='z'?AZ:AX;
   append(unit,m,x,y,z,V(w,h,d),angle?new T.Quaternion().setFromAxisAngle(v,angle):IX);
 }
 function cylinder(x,y,z,r0,r1,h,mat,segs=20,angle=0,Q=QZ){
   const geo=new T.CylinderGeometry(r1,r0,h,segs,1,false,angle);
   append(geo,mat,x,y,z,V(1,1,1),Q);geo.dispose();
 }
 function prof(pts,mat,xc=0,yc=Y,count=N,theta=0,length=TAU){
   const geo=new T.LatheGeometry(pts.map(([r,z])=>new T.Vector2(r,z)),count,theta,length);
   append(geo,mat,xc,yc,0,V(1,1,1),QZ);geo.dispose();
 }
 function pipeBetween(a,b,r,mat,n=16,r2=r,cap=true){
   const d=b.clone().sub(a),mid=a.clone().lerp(b,.5);
   const geo=new T.CylinderGeometry(r2,r,d.length(),n,1,!cap);
   append(geo,mat,...mid.toArray(),V(1,1,1),new T.Quaternion().setFromUnitVectors(AX,d.normalize()));geo.dispose();
 }
 function pipe(points,r,mat,segs=28,radial=12){
   const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal',.5);
   const geo=new T.TubeGeometry(curve,segs,r,radial,false);
   append(geo,mat);geo.dispose();
 }
 // Analytic quarter bends. The straight runs use the same ring count and
 // angular phase, so even the low-detail elbows meet without seam caps.
 const tubeN=N>32?16:12;
 function elbow(center,radialA,radialB,R,r,mat){
   const mtx=new T.Matrix4().makeBasis(radialA,radialB,V(0,0,0).crossVectors(radialA,radialB));
   const bend=new T.TorusGeometry(R,r,tubeN,tubeN/2,Math.PI/2);
   append(bend,mat,...center.toArray(),V(1,1,1),new T.Quaternion().setFromRotationMatrix(mtx));bend.dispose();
 }
 function footbolt(x,y,z,head=bolt,r=.112){
   const washer=.56*r,cap=.85*r;
   cylinder(x,y+washer*.5,z,r*1.25,r*1.25,washer,seam,12,0,IX);
   cylinder(x,y+washer+cap*.5,z,r*.89,r*.84,cap,head,6,.28,IX);
 }
 function zbolt(x,y,z,head=bolt,r=.103){
   const washer=.43*r,cap=.70*r;
   cylinder(x,y,z+washer*.5,r*1.26,r*1.26,washer,seam,12);
   if(z>1.70&&r>=.05){
     // A spanner bears on six flats, not a continuously shaded cylinder.
     // Machine a short crown facet into the prominent front heads only.
     const section=new T.Shape();
     for(let i=0;i<6;i++){
       const a=.16+TAU*i/6, u=.735*r*Math.sin(a),v=-.735*r*Math.cos(a);
       if(i===0)section.moveTo(u,v);else section.lineTo(u,v);
     }
     section.closePath();
     const edge=.081*r;
     const hex=new T.ExtrudeGeometry(section,{depth:cap-2*edge,bevelEnabled:true,
       bevelThickness:edge,bevelSize:.077*r,bevelSegments:1,steps:1});
     append(hex,head,x,y,z+washer+edge);hex.dispose();
   }else cylinder(x,y,z+washer+cap*.5,r*.83,r*.78,cap,head,6,.16);
 }
 function bolts(r,z,n,xc=0,yc=Y,material=bolt,a0=.14,size=.098){
   for(let i=0;i<n;i++){
     const a=a0+TAU*i/n;
     zbolt(xc+r*Math.sin(a),yc+r*Math.cos(a),z,material,size);
   }
 }
 function slab(x,y,z,w,h,d,mat,bevel=.08){
   // Structural blocks, 30-80mm cast rebates. This geometry is six flats
   // with milled/bevel strips, not an over-rounded visual seam.
   const s=new T.Shape();
   s.moveTo(-w/2+bevel,-h/2);s.lineTo(w/2-bevel,-h/2);s.lineTo(w/2,-h/2+bevel);s.lineTo(w/2,h/2-bevel);
   s.lineTo(w/2-bevel,h/2);s.lineTo(-w/2+bevel,h/2);s.lineTo(-w/2,h/2-bevel);s.lineTo(-w/2,-h/2+bevel);s.closePath();
   const geo=new T.ExtrudeGeometry(s,{depth:d-2*bevel*.36,bevelEnabled:true,bevelSegments:1,bevelSize:bevel*.41,bevelThickness:bevel*.36,steps:1,curveSegments:1});
   append(geo,mat,x,y,z-d/2+bevel*.36);geo.dispose();
 }
 // ExtrudeGeometry grows the bevel in X and Y. Subtract that allowance
 // before extrusion for load-bearing contact faces; depth is handled in slab().
 function fitSlab(x,y,z,w,h,d,mat,b){
   const extra=.82*b;
   if(Math.min(w,h)-extra<=2*b)throw Error('Insufficient flat for bevel');
   slab(x,y,z,w-extra,h-extra,d,mat,b);
 }
 function collider(xa,za,xb,zb,y0=floor,y1=15.2){ctx.registerCollider?.(xa,za,xb,zb,y0,y1)}
 // Concrete cradle on the slab. Steel seats and rubber isolators live on it.
 fitSlab(0,10.13675,-3.672,6.43,.2475,12.11,coat,.080);
 fitSlab(0,10.312,-3.68,6.24,.103,11.91,shoe,.034);
 collider(-3.27,-9.74,3.27,2.42,10,10.375);
 for(const s of [-1,1]){
   box(s*3.115,10.386,-3.62,.119,.045,11.42,bolt);
   // Two real deck sockets break the load rail. Its upper cap and each shoe
   // share the same datum rather than hovering above the bed.
   for(const [lo,hi] of [[-9.31,-5.812],[-5.448,.608],[.972,2.15]]){
     box(s*2.901,10.41075,(hi+lo)*.5,.293,.0945,hi-lo,cast);
     box(s*2.901,10.472,(hi+lo)*.5,.137,.028,hi-lo,shoe);
   }
   for(const z of [-7.94,-5.73,-.97,.78]){
     // Steel shims span the 95 mm between the bed and the anchor plates.
     // Four cap screws sit outside, not through the rubber isolator.
     box(s*2.27,10.411,z,.874,.095,.852,shoe);
     fitSlab(s*2.27,10.563,z,.96,.209,.94,K,.032);
     fitSlab(s*2.27,10.77875,z,.66,.2225,.645,dark,.043);
     fitSlab(s*2.27,11.12,z,.83,.46,.83,cast,.061);
     fitSlab(s*1.94,11.535,z,1.14,.37,.821,seam,.07);
     box(s*1.79,11.65,z,1.0,.46,.68,cast,'z',s*.51);
     for(const i of [-1,1])for(const k of [-1,1])footbolt(s*2.27+i*.406,10.6675,z+k*.394,shoe,.046);
   }
   // Flush cable raceway: removable anti-slip panels set just below the yellow
   // machine service perimeter. No walkable ridge, no hidden collision.
   box(s*3.58,10.011,-3.66,.285,.022,11.7,K);
   for(let i=0;i<12;i++){
     const z=1.62-i*.956;
     box(s*3.58,10.022,z,.244,.012,.895,tread);
     if(N>32)for(let q=0;q<4;q++)box(s*3.58,10.033,z-.278+q*.182,.189,.01,.021,seam);
     // Amber lift index on the outside shoulder of each removable panel.
     // The old separate guide was buried 3 mm under the main concrete and
     // would have duplicated the adjacent marked pedestrian lane if raised.
     box(s*3.670,10.0288,z+.369,.032,.0016,.088,safety);
   }
 }
 // Short outer end journals. The broad front annular plate is suspended above
 // the slab; the dark center is a recess occupied by its bearing and seals.
 prof([[.44,1.56],[1.31,1.56],[1.68,1.44],[2.16,1.16],[2.34,.87]],cast);
 prof([[2.34,.86],[2.47,1.0],[2.49,1.20],[2.48,1.55],[2.43,1.66],[2.414,1.722],[2.407,1.73],[2.387,1.73],[.884,1.73],[.839,1.68],[.832,1.57]],canopy);
 prof([[2.457,1.197],[2.516,1.237],[2.516,1.417],[2.481,1.467]],milled);
 // Continuous machined seats. Use the same meridian count and angular
 // phase through bronze, steel and polished lip. No overlapping cones or
 // open pinhole: the shallow centre-drill has its own recessed termination.
 prof([[.839,1.68],[.845,1.755],[.831,1.813],[.808,1.813],[.674,1.813]],copper);
 prof([[.674,1.813],[.682,1.821],[.694,1.837],[.694,1.886],[.688,1.900],
       [.649,1.932],[.441,2.019],[.338,2.127],[.316,2.151],[.315,2.157]],milled);
 prof([[.315,2.157],[.315,2.166],[.334,2.187],[.341,2.206],[.337,2.245],
       [.325,2.278],[.306,2.294],[.252,2.318],[.240,2.32],[.215,2.32],
       [.044,2.32],[.029,2.32],[.023,2.314],[.017,2.304],[.012,2.300]],polish);
 const seat=new T.CircleGeometry(.012,N);
 append(seat,seam,0,Y,2.300);seat.dispose();
 // Two explicitly turned flat lands seat the entire washer circumference,
 // including its outermost edge at the lower radial tessellation.
 bolts(2.267,1.730,26,0,Y,bolt,.036,.097);
 bolts(.7635,1.813,10,0,Y,shoe,.091,.050);
 // One tapered foundry web per sector. Rings in (tangent, radius) space
 // give the casting a rolled-in foot on the plate, a short sloping flank
 // and a broad rounded crown. Omit a duplicate hidden face at z=1.730.
 {
   const profile=[
     // height, inset, out-turn of the normal
     [0,0,0],[.003,.014,.43],[.012,.024,.88],[.025,.029,1.29],
     [.083,.040,1.385],[.095,.045,1.05],[.104,.055,.54],[.107,.068,0]
   ];
   const positions=[],normals=[],indices=[],step=N>32?3:2;
   for(let i=0;i<8;i++){
     const a=(i+.5)*TAU/8,sa=Math.sin(a),ca=Math.cos(a);
     const vertex=(x,r,h,nx,nr,nz)=>{
       positions.push(x*ca+r*sa,Y-x*sa+r*ca,1.73+h);
       normals.push(nx*ca+nr*sa,-nx*sa+nr*ca,nz);
     };
     let prior=-1;
     const m=4*(step+1);
     for(const [h,inset,tilt] of profile){
       const base=positions.length/3;
       for(let k=0;k<4;k++){
         const outer=k===1||k===2;
         const x=(k<2?1:-1)*((outer?.126:.103)-.078);
         const r=outer?2.103-.078:.930+.078;
         for(let j=0;j<=step;j++){
           const angle=(k-1+j/step)*Math.PI/2;
           const u=Math.cos(angle),v=Math.sin(angle),b=.078-inset;
           vertex(x+b*u,r+b*v,h,Math.sin(tilt)*u,Math.sin(tilt)*v,Math.cos(tilt));
         }
       }
       if(prior>=0)for(let u=0;u<m;u++){
         const v=(u+1)%m;
         indices.push(prior+u,prior+v,base+v,prior+u,base+v,base+u);
       }
       prior=base;
     }
     const centre=positions.length/3;
     vertex(0,1.51,profile.at(-1)[0],0,0,1);
     for(let j=0;j<m;j++)indices.push(centre,prior+j,prior+(j+1)%m);
   }
   const webs=new T.BufferGeometry();
   webs.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   webs.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   webs.setIndex(indices);append(webs,canopy);webs.dispose();
 }
 // Split case runs along the real shaft, asymmetric crown has larger upper
 // clearance where service lines and hoist lugs attach.
 prof([[1.74,-5.472],[1.89,-5.319],[2.12,-5.031],[2.23,-4.688],[2.30,-4.206],[2.34,-1.14],[2.34,.644],[2.342,.91]],old);
 prof([[2.211,-4.84],[2.265,-4.78],[2.398,-4.71],[2.402,-4.449],[2.362,-4.376],[2.281,-4.32]],cast);
 prof([[2.301,-1.52],[2.352,-1.48],[2.450,-1.39],[2.488,-1.322],[2.488,-1.187],[2.471,-1.146],[2.340,-1.146],[2.326,-1.069]],canopy);
 prof([[2.316,.348],[2.399,.413],[2.412,.525],[2.398,.667],[2.34,.727]],cast);
 // Only the exposed upper cover has forward-facing service heads. The
 // lower half of this front shoulder is occupied by the casing and mounts.
 for(let i=-4;i<=3;i++){
   const a=(i+.5)*TAU/16;
   zbolt(2.405*Math.sin(a),Y+2.405*Math.cos(a),-1.146,shoe,.0365);
 }
 for(const s of [-1,1]){
   fitSlab(s*2.279,Y-.12675,-1.93,1.11,.2615,6.13,seam,.077);
   fitSlab(s*2.375,Y+.055,-1.94,.90,.102,6.11,canopy,.026);
   for(let i=0;i<8;i++)footbolt(s*2.618,Y+.106,.746-i*.726,shoe,.105);
   // Lower split half passes into a sealed condensate tray. Curved body above,
   // angular service volume below, both tied back to the supporting seats.
   slab(s*1.39,12.17,-2.29,1.94,1.77,4.43,cast,.15);
   slab(s*2.166,11.824,-2.03,1.34,1.10,1.91,old,.13);
   if(s<0)for(const j of [-1,1])box(-2.8998,12.042,-2.03+j*.574,.021,.358,.655,shoe);
   else for(const y of [11.65,12.197])box(2.8934,y,-1.642,.0082,.17,.862,dark);
 }
 // Coupling cage, axially narrower to create visual cadence. Nested journal,
 // cage arches and rear gearbox are each volumetric.
 prof([[1.572,-6.383],[1.606,-6.224],[1.573,-5.54],[1.842,-5.365],[1.761,-5.257]],seam);
 prof([[.53,-6.855],[.53,-6.516],[.82,-6.473],[.89,-6.37],[.89,-5.675],[.733,-5.55]],bolt);
 prof([[1.498,-6.413],[1.559,-6.327],[1.565,-5.62],[1.52,-5.533]],K,0,Y,54,.60,TAU-1.20);
 // Coupling cage: capture both ends of all fourteen longitudinal bars.
 prof([[1.66,-5.512],[1.951,-5.512],[2.061,-5.512],[2.084,-5.473],[2.064,-5.371],[1.889,-5.320],[1.841,-5.306]],seam);
 for(let i=0;i<14;i++){const a=i*TAU/14,r=1.964;
   const x=r*Math.sin(a),y=Y+r*Math.cos(a);
   box(x,y,-5.986,.131,.189,.948,shoe,'z',-a);
 }
 prof([[.049,-9.523],[1.275,-9.511],[1.755,-9.378],[2.094,-9.103],[2.216,-8.85],[2.245,-6.778],[2.217,-6.564],[2.206,-6.493],[2.197,-6.46],[1.906,-6.46],[.67,-6.46]],cast);
 prof([[2.187,-8.752],[2.281,-8.727],[2.309,-8.657],[2.287,-8.405],[2.247,-8.344]],canopy);
 prof([[2.195,-7.24],[2.268,-7.109],[2.271,-6.987],[2.246,-6.899]],old);
 for(let i=0;i<28;i++){
   const a=i*TAU/28,r=2.173;
   if(Math.cos(a)<-.62)continue;
   box(r*Math.sin(a),Y+r*Math.cos(a),-7.839,.101,.237,1.612,seam,'z',-a);
 }
 bolts(2.120,-6.460,20,0,Y,shoe,.111,.044);
 // Thin lifting eyes, not giant fantasy greebles.
 for(const [x,y,z] of [[-.99,15.573,.264],[1.04,15.589,.138],[-.78,15.578,-4.06],[.77,15.566,-4.1]]){
   box(x,y,z,.42,.151,.393,shoe);
   const ring=new T.TorusGeometry(.141,.055,6,12);
   append(ring,oxide,x,y+.214,z,V(1.03,1.119,1));ring.dispose();
 }
 // Exhaust neck and cooler return pipes. Radii measured from industrial hall
 // photography, ends disappear into actual flanged parts, not empty space.
 const feed=new T.Quaternion().setFromAxisAngle(AZ,.527);
 // Start and finish on the actual socket planes. The old interpolated
 // elbow pinched inside a radius smaller than its wall and inverted six
 // faces. Two tangent-continuous bends keep a centreline radius >727 mm
 // for a 537 mm tube, without changing the crest or the outlet location.
 const axis=AX.clone().applyQuaternion(feed),lip=V(-1.575,16.054,-4.51);
 const join=(distance)=>lip.clone().addScaledVector(axis,distance);
 cylinder(...join(-.7835).toArray(),.711,.741,.352,shoe,28,0,feed);
 cylinder(...join(-.3395).toArray(),.686,.656,.536,cast,30,0,feed);
 cylinder(...lip.toArray(),.705,.686,.143,milled,30,0,feed);
 const apex=V(-2.667,16.588,-5.727),tangent=V(-.057,-.104,-.581);
 const outlet=V(-2.70,14.8225,-7.45);
 const bend=new T.CurvePath();
 bend.add(new T.CubicBezierCurve3(join(.0715),join(.7425),apex.clone().sub(tangent),apex));
 bend.add(new T.CubicBezierCurve3(apex,apex.clone().add(tangent),outlet.clone().addScaledVector(AX,.848),outlet));
 const returnDuct=new T.TubeGeometry(bend,N>32?46:34,.537,N>32?24:16,false);
 append(returnDuct,seam);returnDuct.dispose();
 cylinder(-2.7,14.62,-7.45,.672,.658,.405,cast,26,0,IX);
 cylinder(-2.7,14.291,-7.45,.591,.583,.253,old,26,0,IX);
 pipeBetween(V(-2.70,14.1645,-7.45),V(-2.70,10.578,-7.45),.454,old,26);
 for(const y of [10.493,12.4,13.93]){
   cylinder(-2.70,y,-7.45,.558,.558,.17,shoe,25,0,IX);
   for(let i=0;i<7;i++){
     let t=i*TAU/7;footbolt(-2.70+.5055*Math.cos(t),y+.085,-7.45+.5055*Math.sin(t),bolt,.0365);
   }
 }
 // The delivery pipe is rigid on five feet. A spline between the bends
 // would bow through each clamp, despite identical endpoint heights.
 const serviceY=11.014,serviceX=2.901,serviceR=.122,turnR=.248;
 function saddle(x,z){
   const y=serviceY,r=.154,theta=TAU/tubeN;
   // Turned ring with an open bore; its polished edge is 45.5 mm from centre.
   prof([[serviceR,z-.0455],[.146,z-.0455],[r,z-.0375],[r,z+.0375],
     [.146,z+.0455],[serviceR,z+.0455]],seam,x,y,tubeN);
   // Web has a concave polygonal crown coincident with the four bottom
   // segments of the real ring; a rectangular peg would pierce the tube.
   const a=r*Math.sin(theta),b=r*Math.cos(theta),c=r*Math.sin(2*theta),d=r*Math.cos(2*theta);
   const outline=[[-.052,10.524],[.052,10.524],[.052,y-.219],[c,y-.166],[c,y-d],
     [a,y-b],[0,y-r],[-a,y-b],[-c,y-d],[-c,y-.166],[-.052,y-.219]];
   const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
   const web=new T.ExtrudeGeometry(shape,{depth:.073,bevelEnabled:false,steps:1,curveSegments:1});
   append(web,shoe,x,0,z-.0365);web.dispose();
   box(x,10.505,z,.136,.038,.257,shoe);
   for(const d of [-1,1])footbolt(x,10.524,z+d*.089,bolt,.0185);
 }
 for(const s of [-1,1]){
   const x=s*serviceX,mat=s>0?copper:oxide;
   const y0=serviceY-turnR;
   for(const d of [-1,1]){
     const z=d===1?.79:-5.63;
     box(x,10.43,z,.292,.133,.364,cast);
     cylinder(x,10.5185,z,.142,.142,.044,seam,tubeN,0,IX);
     cylinder(x,10.5705,z,.14,serviceR,.060,mat,tubeN,0,IX);
     for(const i of [-1,1])for(const k of [-1,1])footbolt(x+i*.112,10.4965,z+k*.137,bolt,.015);
     pipeBetween(V(x,10.6005,z),V(x,y0,z),serviceR,mat,tubeN,serviceR,false);
     elbow(V(x,y0,z-d*turnR),V(0,0,d),AX,turnR,serviceR,mat);
   }
   pipeBetween(V(x,serviceY,-5.63+turnR),V(x,serviceY,.79-turnR),serviceR,mat,tubeN,serviceR,false);
   for(let i=0;i<5;i++)saddle(x,-.43-i*1.124);
   // Upper bypass connects two milled bosses on the actual reservoir side.
   // Both port collars sit on the extruded +/−2.4215 m side face.
   const vx=s*2.856,vy=12.555,vz=-3.735,br=.196,pr=.108;
   for(const d of [-1,1]){
     const z=vz+d*.557;
     pipeBetween(V(s*2.4215,vy,z),V(s*2.4735,vy,z),.166,seam,tubeN);
     pipeBetween(V(s*2.4735,vy,z),V(s*2.5075,vy,z),.139,bolt,tubeN,.125);
     pipeBetween(V(s*2.5075,vy,z),V(s*(2.856-br),vy,z),pr,copper,tubeN,pr,false);
     elbow(V(s*(2.856-br),vy,z-d*br),V(0,0,d),V(s,0,0),br,pr,copper);
     const length=s>0?.245:0;
     pipeBetween(V(vx,vy,z-d*br),V(vx,vy,vz+d*length),pr,copper,tubeN,pr,false);
     if(s>0)pipeBetween(V(vx,vy,vz+d*.245),V(vx,vy,vz+d*.154),.132,seam,tubeN,.14);
   }
 }
 // West return sump, all seating inside the bounds. Its simple cap contrasts
 // with the many concentric radii on the journal.
 slab(-2.93,10.682,-8.52,1.296,.465,1.71,cast,.087);
 cylinder(-2.91,11.595,-8.5,.483,.483,1.61,old,28,0,IX);
 cylinder(-2.91,12.403,-8.5,.477,.362,.22,shoe,24,0,IX);
 pipe([[-2.91,12.51,-8.5],[-2.91,12.74,-8.49],[-2.73,12.953,-8.34],[-2.53,13.006,-7.92],[-2.39,13.00,-7.67]],.138,seam,22,14);
 // The wheel clears both the split-case shelf above and its own gland nuts.
 const ux=2.856,uz=-3.735;
 cylinder(ux,12.5665,uz,.229,.220,.367,oxide,20,0,IX);
 cylinder(ux,12.789,uz,.257,.252,.078,shoe,20,0,IX);
 cylinder(ux,12.918,uz,.055,.049,.18,bolt,12,0,IX);
 for(let i=0;i<6;i++){
   const a=i*TAU/6;footbolt(ux+.19*Math.sin(a),12.828,uz+.19*Math.cos(a),bolt,.028);
 }
 const wheel=new T.TorusGeometry(.307,.032,7,28);
 append(wheel,dead,ux,12.986,uz,V(1,1,1),new T.Quaternion().setFromAxisAngle(V(1,0,0),Math.PI*.5));
 wheel.dispose();
 for(let i=0;i<3;i++){
   const a=i*TAU/3,pt=r=>V(ux+r*Math.sin(a),12.986,uz+r*Math.cos(a));
   pipeBetween(pt(.042),pt(.288),.020,dead,8);
 }
 cylinder(ux,13.019,uz,.046,.042,.022,milled,6,0,IX);
 // Right-side standing-height service panel. Stop and inspect; nothing
 // critical blocks the left staircase. Dials and buttons are actual parts.
 const panel=[3.136,12.138,-1.445], QX=new T.Quaternion().setFromUnitVectors(AX,V(1,0,0));
 fitSlab(...panel,.477,1.436,1.41,old,.065);
 box(3.421,12.121,-1.445,.124,1.314,1.286,canopy);
 box(3.486,12.091,-1.445,.034,1.178,1.168,K);
 box(3.513,12.091,-1.445,.025,1.128,1.122,old);
 for(const z of [-2.029,-.862])for(const y of [11.55,12.63])
   cylinder(3.533,y,z,.024,.024,.017,bolt,6,0,QX);
 // Captive leads terminate *between* the anti-slip bars on the raceway.
 // Relief boots stay inside the panel's existing walking exclusion contour.
 for(const [z,end] of [[-1.86,-2.027],[-1.03,-1.071]]){
   const x=3.183,tx=3.575;
   box(x,11.333,z,.204,.174,.195,K);
   cylinder(x,11.221,z,.069,.069,.05,bolt,6,.22,IX);
   cylinder(x,11.176,z,.050,.058,.04,dark,12,0,IX);
   pipe([[x,11.156,z],[x,11.045,z],[3.201,10.865,z-.013],[3.332,10.655,(z+end)*.5],
     [3.515,10.433,end+.014],[tx,10.262,end],[tx,10.145,end]],.044,dark,22,12);
   cylinder(tx,10.045,end,.072,.072,.034,seam,14,0,IX);
   cylinder(tx,10.082,end,.063,.063,.040,bolt,6,.22,IX);
   cylinder(tx,10.1235,end,.053,.047,.043,dark,12,0,IX);
 }
 const needles=[],gauges=[[12.365,-1.732,.209,1.17],[12.349,-1.181,.181,1.61]];
 for(const [y,z,r,seed] of gauges){
   cylinder(3.549,y,z,r*1.12,r*1.11,.066,seam,28,0,QX);
   cylinder(3.585,y,z,r,r*.978,.043,bolt,32,0,QX);
   cylinder(3.609,y,z,r*.858,r*.858,.019,porcelain,28,0,QX);
   // A rolled steel retaining bezel captures the 3.2 mm glass above the
   // full moving-needle envelope. The front edge stays inside the collider.
   const lip=new T.LatheGeometry([[.969,.6065],[.969,.621],[.957,.639],[.923,.646],
     [.876,.646],[.862,.642],[.862,.6065]].map(([a,x])=>new T.Vector2(a*r,x+3)),28);
   append(lip,milled,0,y,z,V(1,1,1),QX);lip.dispose();
   const stamp=M.get('iron',0x45433c);
   for(let i=0;i<15;i++){
     const a=-2.23+i*.306, rr=i%2?r*.762:r*.748;
     box(3.622,y+rr*Math.cos(a),z+rr*Math.sin(a),.005,i%2?.015:.022,.007,stamp,'x',a);
   }
   cylinder(3.626,y,z,.023,.023,.017,bolt,12,0,QX);
   const n=new T.Mesh(new T.BoxGeometry(.013,r*.713,.010),dead),holder=new T.Group();
   n.userData.movingIndicator=true;
   n.position.y=r*.276;holder.add(n);holder.position.set(3.629,y,z);
   holder.rotation.x=seed;g.add(holder);needles.push({holder,seed});
 }
 for(const [z,y,mat] of [[-1.842,11.82,status],[-1.652,11.82,dead],[-1.452,11.82,dead],[-1.221,11.82,status],[-1.034,11.82,seam]]){
   cylinder(3.550,y,z,.060,.060,.035,shoe,14,0,QX);
   const contour=(pairs,m)=>{
     const lathe=new T.LatheGeometry(pairs.map(([r,x])=>new T.Vector2(r,3+x)),20);
     append(lathe,m,0,y,z,V(1,1,1),QX);lathe.dispose();
   };
   contour([[.048,.5675],[.048,.575],[.045,.581],[.039,.581],[.039,.5675]],milled);
   contour([[.0387,.5675],[.0387,.581],[.036,.586],[.031,.5905],[.020,.5935],[0,.5945]],mat);
 }
 // A protected lamp over the face; the lighting subsystem provides the soft
 // spill asynchronously, so this never adds a point-light pass.
 // Porcelain lenses face +X. The grille must project beyond their x=3.619
 // surface and throw light *back* at them. The overhang is above headroom.
 const lx=3.804,lz=-1.439;
 for(const end of [-1,1]){
   const z=lz+end*.455;
   box(3.168,12.875,z,.302,.038,.147,seam);
   for(const side of [-1,1])footbolt(3.168+side*.104,12.894,z,bolt,.023);
   box(3.168,12.975,z,.092,.162,.085,shoe);
   box(3.4445,13.055,z,.461,.064,.085,shoe);
   pipeBetween(V(3.211,12.922,z),V(3.508,13.028,z),.021,seam,7);
 }
 pipe([[3.219,12.856,lz],[3.222,12.947,lz],[3.352,13.011,lz],[3.675,13.011,lz]],.018,dark,10,7);
 box(lx,13.021,lz,.258,.127,1.078,shoe);
 box(lx,12.939,lz,.196,.037,.858,porcelain);
 box(lx,12.912,lz,.139,.017,.727,status);
 for(const side of [-1,1])box(lx+side*.109,12.908,lz,.022,.099,.86,K);
 for(let i=-3;i<=3;i++)box(lx,12.869,lz+i*.102,.196,.021,.016,K);
 ctx.addInteriorFixture?.({zone:'hall',x:lx,y:12.902,z:lz,w:.727,axis:'z',soft:.34,
   color:0xffcd93,strength:.92,radius:1.56,dir:[-.364,-.931,0]});
 // Tag stencilled into the bearing cover: lettering is 3D and stays true
 // to the surface, not an overlay GUI or neon screen.
 const strokes={
   C:[[.89,.995,.14,.995],[.14,.995,0,.81],[0,.81,0,.19],[0,.19,.14,0],[.14,0,.89,0]],
   '-':[[.22,.49,.71,.49]],
   0:[[.12,.995,.83,.995],[.83,.995,1,.82],[1,.82,1,.18],[1,.18,.84,0],[.84,0,.12,0],[.12,0,0,.165],[0,.165,0,.82],[0,.82,.12,.995]],
   4:[[.81,0,.81,1],[.81,1,0,.35],[0,.35,1,.35]],
   1:[[.32,.865,.64,1],[.64,1,.64,.03],[.36,.015,.84,.015]]
 };
 function lettering(str,x,y,z,h,plane='front',m=porcelain){
   let i=0;
   for(const ch of str){
     for(const [xa,ya,xb,yb] of strokes[ch]||[]){
       const a=xa*h*.63,b=xb*h*.63,c=ya*h,d=yb*h;
       const u=i*h*.775+(a+b)*.5,v=y+(c+d)*.5;
       const W=.064*h,L=Math.hypot(b-a,d-c)+W*.55,ang=Math.atan2(d-c,b-a);
       if(plane==='right')box(x,v,z-u,.008,W,L,m,'x',ang);
       else box(x+u,v,z,L,W,.008,m,'z',ang);
     }
     i++;
   }
 }
 // Front label rests on a low OEM-style plate. An understated repeat at the
 // control box makes the space legible from the aisle.
 box(-1.317,14.59,1.757,1.027,.355,.054,seam);
 box(-1.317,14.59,1.790,.929,.270,.012,K);
 for(const x of [-1.747,-.882])for(const y of [14.502,14.687])zbolt(x,y,1.796,shoe,.017);
 lettering('C-04',-1.595,14.513,1.800,.172);
 lettering('C-04',3.529,11.633,-1.275,.087,'right');
 // Rear confined service edge, durable human-size rail plus skirt. Keep
 // right circulation open for the loop past the stairs.
 const rail=M.get('safety',0x917544);
 for(const z of [-9.48,-8.42,-7.43]){
   box(-3.685,10.062,z,.232,.081,.233,shoe);
   pipeBetween(V(-3.685,10.102,z),V(-3.685,11.09,z),.038,rail,10);
 }
 for(const y of [10.60,11.088])pipeBetween(V(-3.685,y,-9.51),V(-3.685,y,-7.389),.039,rail,10);
 box(-3.685,10.15,-8.465,.037,.143,2.11,rail);
 collider(-3.804,-9.60,-3.575,-7.299,10,11.13);
 // Add conservative supported-block collisions only where a person can hit
 // them. The large rear corner and small front nose have separate bounds.
 collider(-3.388,-9.523,2.54,-6.38,10.37,16.17);
 collider(-2.69,-6.38,2.60,-4.34,10.37,16.10);
 collider(-2.953,-4.34,2.974,.893,10.37,16.32);
 collider(-2.56,.893,2.56,1.798,10.37,16.12);
 collider(-.722,1.798,.722,2.327,11.97,14.39);
 collider(2.894,-2.198,3.649,-.72,10.37,12.91);
 for(const [mat,b] of batches){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
   geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
   geo.setIndex(b.i);geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,mat);
   mesh.name=mat.name||'C-04 / relay indicators';
   mesh.castShadow=mat!==status;mesh.receiveShadow=mat!==status;g.add(mesh);
 }
 finishSignals(ctx,status,lx,12.902,lz);
 const covers=makeGaugeCovers(ctx,gauges,lx,12.902,lz);
 if(covers)g.add(covers.mesh);
 ctx.scene.add(g);
 return {group:g,update(dt,elapsed){
   covers?.update();
   if(!Number.isFinite(elapsed))return;
   for(const {holder,seed} of needles)holder.rotation.x=seed+.052*Math.sin(elapsed*.93+seed)+.012*Math.sin(elapsed*6.15+seed);
   M.handAngles?.set(needles[0].holder.rotation.x,needles[1].holder.rotation.x);
 }};
}
