// Two individually seated upper-deck service lines visible between the
// western fan and the pressure room. Nothing is extrapolated behind the mast.
const floor=52.75,h=54.12,r=.206;
export const roofPairRoutes=[
 [[-20.48,52.775,5.43],[-20.48,h,5.43],[-6.844,h,5.43],[-6.844,h,.455],[-6.844,52.775,.455]],
 [[-17.598,52.775,6.089],[-17.598,h,6.089],[-6.022,h,6.089],[-6.022,h,.682],[-6.022,52.775,.682]]
];
const plus=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
const sub=(a,b)=>plus(a,b,-1);
const mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/Math.hypot(...a));
export function pairedStations(points,steps=7,R=.485){
 const path=[points[0]],axes=[unit(sub(points[1],points[0]))];
 for(let i=1;i<points.length-1;i++){
   const a=points[i],u=unit(sub(a,points[i-1])),v=unit(sub(points[i+1],a));
   const start=plus(a,u,-R),ctr=plus(start,v,R);
   for(let j=0;j<=steps;j++){
     const t=j/steps*Math.PI*.5;
     path.push(plus(plus(ctr,u,R*Math.sin(t)),v,-R*Math.cos(t)));
     axes.push(plus(mul(u,Math.cos(t)),v,Math.sin(t)));
   }
 }
 path.push(points.at(-1));axes.push(unit(sub(points.at(-1),points.at(-2))));
 return {path,axes};
}
function swept(points,n,step,R,r,N,q,color){
 const {path,axes}=pairedStations(points,step,R);
 const rings=path.map((p,k)=>{
   const a=axes[k],m=unit(plus(N,a,-dot(N,a)));
   N=m;const b=cross(a,m);
   return Array.from({length:n},(_,j)=>{
     const k=j/n*Math.PI*2;
     return plus(plus(p,m,r*Math.cos(k)),b,r*Math.sin(k));
   });
 });
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
   const m=(j+1)%n;q(rings[k][j],rings[k][m],rings[k+1][m],rings[k+1][j],color);
 }
 return path;
}
export function westSleeveReturn({q,reduced,x,mouth,color}){
 const n=reduced?5:8,steps=reduced?4:6,r=.29,z=.322;
 // Preserve identical section, clocking and initial straight reach into
 // the B08 sleeved cut. The vertical end sits in a sealed roof cap; no
 // assertion about the hidden network after the actual upright.
 const P=[[x,53.97,mouth],[x,53.97,z],[x,floor+.029,z]];
 swept(P,n,steps,.403,r,[0,1,0],q,color);
 const ends=[0,-1,0];
 const m=[0,0,1], b=cross(ends,m);
 const ring=(y,R)=>Array.from({length:n},(_,k)=>{
   const a=k/n*Math.PI*2;
   return plus(plus([x,y,z],m,R*Math.cos(a)),b,R*Math.sin(a));
 });
 // Annular rebate with a broad foot and a positive collar around the stock.
 const shape=[[floor,.333],[floor+.018,.353],[floor+.122,.353],
   [floor+.136,.329],[floor+.143,r],[floor,r]].map(([y,d])=>ring(y,d));
 for(let i=0;i<shape.length;i++)for(let j=0;j<n;j++){
   const k=(j+1)%n,nx=(i+1)%shape.length;
   q(shape[i][j],shape[nx][j],shape[nx][k],shape[i][k],i===3?0x454348:0x696461);
 }
}
export function westRoofPair({q,tri,box,reduced}){
 const n=reduced?8:14,step=reduced?4:7,TAU=2*Math.PI,shade=[0x7d7770,0x6a655f],
       floorShade=0x534d48,steel=0x817a71,gasket=0x404044;
 for(const [i,pline] of roofPairRoutes.entries()){
   const r=.206,path=swept(pline,n,step,.485,r,[1,0,0],q,shade[i]);
   // A single kind of annular landing collar around the actual vertical
   // leg. Wall, grout and gasket are coaxial rings, never hidden solid caps.
   const flanges=(p)=>{
     const [x,,z]=p;
     const ring=(y,R)=>Array.from({length:n},(_,j)=>{
       const a=j/n*TAU;
       return [x+R*Math.cos(a),y,z-R*Math.sin(a)];
     });
     const profile=[[floor,.287],[floor+.011,.299],[floor+.104,.299],[floor+.114,.284],
                    [floor+.129,.234],[floor+.167,.219],[floor+.167,r],[floor,r]];
     const a=profile.map(([y,R])=>ring(y,R));
     for(let k=0;k<a.length;k++){
       const m=(k+1)%a.length;
       for(let i=0;i<n;i++){
         const j=(i+1)%n;
         q(a[k][i],a[k][j],a[m][j],a[m][i],k<3?floorShade:k>=4?gasket:steel);
       }
     }
   };
   flanges(path[0]);flanges(path.at(-1));
   // Small channels end just at the actual underside (same radius as the
   // ring, not its AABB). Fewer brackets in compact, same design geometry.
   const z=pline[1][2];
   for(const x of i?[ -14.77,-8.82]:[-16.67,-11.51,-8.74]){
     const B=53.916;
     box(x,floor+.038,z-.042,.28,.076,.222,floorShade);
     box(x,(floor+.076+B-.056)/2,z-.038,.128,B-.056-(floor+.076),.131,steel);
     box(x,B-.028,z-.012,.21,.056,.104,gasket);
   }
 }
}
