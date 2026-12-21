// North service court, between the existing two approach roads and behind
// the elevated relief spine. Extents are world metres. Only the visible
// shells and connected low links are fitted; unseen backs stay rectangular.
const rooms=[
 // id, west, east, rear, face, eave, front roof cut
 ['west',3.05,10.14,-156.32,-142.18,10.55,.60],
 ['lean',10.14,12.84,-144.11,-141.88,4.96,.27],
 ['main',13.12,23.52,-144.86,-136.89,8.49,.91],
 ['link',23.52,28.33,-141.76,-138.40,4.12,.35],
 ['east',28.33,33.00,-146.66,-137.68,7.02,.58],
 ['back',15.46,23.34,-160.92,-154.96,2.86,.23]
];
const leanNose=.94, leanUnder=2.24, leanRise=.24;
const westFace=rooms[0][1];
// Three visible lined-return curves end at continuous ground shoes;
// constants are spatial stations, not screen offsets.
export const northPressureReturns=Object.freeze([
  [westFace-1.31,5.28,-153.38,.163],
  [westFace-1.52,5.03,-148.78,.173],
  [westFace-1.29,4.68,-144.63,.168]
]);
export const northPressureFootprints=[...rooms.map(([id,a,b,c,face])=>{
  const d=face-(id==='lean'?leanNose:0);return [(a+b)*.5,(c+d)*.5,b-a,d-c];
}),...northPressureReturns.map(([x,,z])=>[x,z,.712,.664])];
export const northPressureRooms=rooms;
export function northPressureYard({T,add,box,beam,block,mineral,compact,plinth,metal,glass,ice}) {
 const colors={
  stone:0x9e9a94, main:0xa9a49c, salt:0xb2afa9, zinc:0x898783, frost:0xcfced0, lining:0x74716c,
  frame:0x888680, deep:0x68676a
 };
 const V=[],C=[],I=[],color=new T.Color();
 function shade(vertices,k,flip=false){
   const i=V.length/3;V.push(...vertices.flat());color.setHex(k);
   for(let j=0;j<vertices.length;j++)C.push(color.r,color.g,color.b);
   if(vertices.length===3)I.push(...(flip?[i,i+2,i+1]:[i,i+1,i+2]));
   else I.push(...(flip?[i,i+2,i+1,i,i+3,i+2]:[i,i+1,i+2,i,i+2,i+3]));
 }
 // Continuously seated shaped roof. Its lower flat edge shares the
 // exact upper wall elevation. The front folded face is actual geometry.
 function folded(a,b,ring,paints) {
   const row=x=>ring.map(([z,y])=>[x,y,z]),A=row(a),B=row(b);
   for(let i=0;i<A.length;i++){
     const j=(i+1)%A.length;
     shade([A[i],A[j],B[j],B[i]],paints[i]??colors.frame,true);
   }
   const tri=T.ShapeUtils.triangulateShape(ring.map(a=>new T.Vector2(a[0],a[1])),[]);
   for(const [i,j,k] of tri){
     shade([A[i],A[j],A[k]],colors.frame);
     shade([B[i],B[j],B[k]],colors.frame,true);
   }
 }
 function roof(a,b,c,d,h,cut,light) {
   folded(a,b,[[c,h-cut],[d,h-cut],[d-.036,h-cut+.103],[d-cut*.782,h],[c+.265,h],[c,h-.185]],
    [colors.frame,colors.frame,light,colors.frost,colors.frame,colors.frame]);
 }
 for(const [id,left,right,rear,front,H,cut] of rooms){
   const w=right-left,d=front-rear,x=(left+right)*.5,z=(rear+front)*.5;
   const y0=H-cut,hasHead=id==='west'||id==='main'||id==='east';
   const body=id==='main'?colors.main:colors.stone;
   // Body rests on-grade. The two low links seat on the sidewalls of the
   // larger rooms without blocking the forecourt lanes.
   if(id==='lean'){
     // The reference exposes paving in front of this upper casing. Its
     // 940 mm projection bears on the short solid service plate and is
     // returned underneath, leaving at least 2.24 m of clear headroom.
     const toe=front-leanNose,baseD=toe-rear,cz=(toe+rear)*.5,lip=leanUnder+leanRise;
     box(x,.44,cz,w,.88,baseD,plinth);
     box(x,(leanUnder+.88)*.5,cz,w,leanUnder-.88,baseD,body);
     folded(left,right,[[rear,leanUnder],[toe,leanUnder],[front,lip],[front,y0],
       [front-.036,y0+.103],[front-cut*.782,H],[rear+.265,H],[rear,H-.185]],
       [colors.deep,colors.frame,body,colors.frame,colors.salt,colors.frost,colors.frame,body]);
     block(x,cz,w,baseD,-.03,leanUnder);
     block(x,z,w,d,leanUnder,H);
   }else{
     box(x,.44,z,w,.88,d,plinth);
     box(x,(y0+.88)*.5,z,w,y0-.88,d,body);
     block(x,z,w,d,-.03,H);
   }
   if(id!=='lean')roof(left,right,rear,front,H,cut,colors.salt);
   const skin=(x,y,span,hh,dt,c)=>box(x,y,front+dt*.5,span,hh,dt,c);
   if(hasHead){
     const y=id==='west'?5.71:id==='main'?4.88:3.94;
     // Wall opening families expressed as dark inset lining and real
     // sill/header projections. Keep heavy shallow cut jambs, not a flat
     // decade of tiny windows.
     skin(x,y,w-.891,.705,.032,glass);
     skin(x,y-.399,w-.750,.092,.184,colors.salt);
     skin(x,y+.401,w-.749,.109,.176,colors.frame);
     if(!compact)for(let i=1;i<=4;i++)skin(left+.49+(w-.98)*i/5,y,.072,.691,.069,colors.deep);
     for(const t of [-1,1]){
       const px=x+t*(w*.5-.455);
       skin(px,y0*.531,.744,y0-.596,.246,colors.frame);
       box(px,y0*.531,front+.268,.493,y0-.601,.044,colors.salt);
       block(px,front+.147,.744,.294,0,y0-.28);
     }
     if(id==='main'){
       skin(x,2.268,w-.92,1.327,.121,colors.lining);
       for(let i=1;i<3;i++)skin(left+.48+(w-.96)*i/3,2.271,.135,1.37,.225,colors.zinc);
     }
     if(id==='west'||id==='east'){
       const yy=id==='west'?3.281:2.941;
       for(const dz of [-.27,0,.29])box(left-.085,yy+dz,z,.171,.132,d-.566,colors.frame);
       block(left-.085,z,.172,d-.566,yy-.343,yy+.363);
     }
     const xUnit=x+(id==='main'?.146:-.169)*w,zUnit=rear+d*.39;
     box(xUnit,H+.057,zUnit,Math.min(2.233,w*.326)+.235,.114,1.636,colors.zinc);
     box(xUnit,H+.395,zUnit,Math.min(2.233,w*.326),.562,1.462,colors.frame);
     box(xUnit,H+.718,zUnit,Math.min(2.233,w*.326)+.110,.084,1.536,colors.frost);
     if(!compact)box(xUnit,H+.395,zUnit+.737,Math.min(2.014,w*.28),.377,.025,colors.deep);
   } else {
     const seat=id==='lean'?2.59:.85;
     skin(x,(y0+seat)*.5,w-.614,y0-seat-.021,.052,colors.lining);
     skin(x,y0-.518,w-.412,.169,.181,colors.salt);
     // The rear store's front opens onto the existing service walk;
     // solid collision stays on its footprint, not across the access lane.
     if(!compact)for(let i=1;i<=3;i++)skin(left+(w*i/4),(y0+seat)*.5,.071,y0-seat-.023,.071,colors.zinc);
   }
 }
 // Three side returns shown on the west shell. Curve ends are seated in
 // actual metal collars; the uninterrupted sweep has no separate elbows.
 const lineMaterial=mineral(new T.MeshLambertMaterial({color:0x775853}),'facade');
 for(const [x,y,z,R] of northPressureReturns){
   const B=(xx,yy)=>new T.Vector3(xx,yy,z);
   const from=westFace-.141;
   const a=B(from,y), b=B(x+.59,y), c=B(x,y-.62), d=B(x,.283);
   const path=new T.CurvePath();
   path.add(new T.LineCurve3(a,b));
   path.add(new T.CubicBezierCurve3(b,B(x+.266,y),B(x,y-.274),c));
   path.add(new T.LineCurve3(c,d));
   const tube=new T.TubeGeometry(path,compact?16:32,R,compact?8:12,false);
   add(tube,lineMaterial,'North pressure court / west guided return');
   beam(westFace-.31,y,z,westFace+.029,y,z,R*2.62,metal);
   beam(x,.170,z,x,.345,z,R*2.59,metal);
   box(x,.081,z,.712,.162,.664,plinth);
   box(x,.180,z,.542,.041,.501,colors.zinc);
   if(!compact)for(const v of [-1,1])box(x+v*.26,.188,z,.059,.045,.063,metal);
   block(x,z,.712,.664,-.03,y+.186);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(V,3));
 g.setAttribute('color',new T.Float32BufferAttribute(C,3));
 g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();
 add(g,mineral(new T.MeshLambertMaterial({vertexColors:true}),'facade'),'North pressure court / folded roof shells');
}
