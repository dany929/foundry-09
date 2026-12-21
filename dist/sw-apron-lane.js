// Physically registered trace within the fixed west apron entrance/yard.
// This is a static mark left by a compact service vehicle, not a fleet route.
// C++ albedo and the browser's packing/wetness use these SAME sampled points.
export const SW_TREAD=.83, SW_SUPPORT_SLICE=2.415;
const stations=Object.freeze([
 [-63,1.69],[-59.5,1.69],[-54,1.78],[-51.5,3.52],[-50.5,7.4],[-50.7,11.76],
 [-52.3,16.24],[-56.6,23.5],[-59.35,30.4],[-58.6,35.6],[-54.8,41.0],
 [-49.05,43.7],[-43.23,43.7],[-38.2,42.08],[-33.3,38.7],[-30.68,37.91],[-27.3,38.0]
]);
function cut(P){
 const next=[P[0]];
 for(let i=1;i<P.length;i++)for(const w of [.25,.75])next.push([
   P[i-1][0]+w*(P[i][0]-P[i-1][0]),P[i-1][1]+w*(P[i][1]-P[i-1][1])
 ]);
 return [...next,P.at(-1)];
}
export const swApronSweep=Object.freeze(cut(cut(cut(stations))).map(q=>Object.freeze(q.map(v=>Number(v.toFixed(6))))));
export const swFootLimits=Object.freeze({x0:-59.4,x1:-33.0,z0:26.0,z1:46.8});
export const swApronSegments=Object.freeze(swApronSweep.slice(1).map((b,i)=>{
 const a=swApronSweep[i],ux=b[0]-a[0],uz=b[1]-a[1],l=Math.hypot(ux,uz);
 return Object.freeze({a,b,u:ux/l,v:uz/l,l});
}));
const smooth=(a,b,v)=>{const s=Math.min(1,Math.max(0,(v-a)/(b-a)));return s*s*(3-2*s)};
const arclength=swApronSegments.reduce((a,b)=>a+b.l,0);
const band=[];let p=0;for(const r of swApronSegments){band.push({...r,start:p});p+=r.l;}
const fore=band.filter(r=>Math.max(r.a[1],r.b[1])>=24.0);
export function swApronTreads(x,z){
 if(x> -25.8||x< -61.7||z<24.1||z>46.5)return 0;
 let best=6,m=0,t=0;
 for(const r of fore){
  if(x<Math.min(r.a[0],r.b[0])-1.65||x>Math.max(r.a[0],r.b[0])+1.65||
     z<Math.min(r.a[1],r.b[1])-1.65||z>Math.max(r.a[1],r.b[1])+1.65)continue;
  const a=x-r.a[0],b=z-r.a[1],n=Math.min(r.l,Math.max(0,a*r.u+b*r.v));const q=(a-r.u*n)**2+(b-r.v*n)**2;
  if(q<best){best=q;m=r.u*b-r.v*a;t=r.start+n;}
 }
 if(best>=5.9)return 0;
 const tread=smooth(.38,.070,Math.abs(Math.abs(m)-SW_TREAD));
 const gate=smooth(24.1,30.7,z)*smooth(0.15,2.85,arclength-t);
 return tread*gate;
}
// Same true lower-slab cut as apron-drift. Export only measured SW steel
// perimeter for the compact baked contact strip, not a silhouette projection.
export function sampleSWSteelContacts(scene){
 const f=swFootLimits,p=scene.getObjectByName('Citadel / metal')?.geometry?.attributes.position;
 if(!p)throw Error('Cannot bake SW contact strip without actual steel');
 const out=[],set=new Set();
 for(let k=0;k<p.count;k+=3){
  const P=[k,k+1,k+2].map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);
  if(P.every(v=>v[0]<f.x0)||P.every(v=>v[0]>f.x1)||P.every(v=>v[2]<f.z0)||P.every(v=>v[2]>f.z1))continue;
  const ends=[];
  for(let i=0;i<3;i++){
   const a=P[i],b=P[(i+1)%3];
   if((a[1]<SW_SUPPORT_SLICE)===(b[1]<SW_SUPPORT_SLICE))continue;
   const t=(SW_SUPPORT_SLICE-a[1])/(b[1]-a[1]);
   ends.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);
  }
  if(ends.length!==2)continue;
  if(Math.hypot(ends[0][0]-ends[1][0],ends[0][1]-ends[1][1])<.001)continue;
  const key=ends.map(a=>a.map(v=>v.toFixed(6)).join(',')).sort().join('|');
  if(!set.has(key)){set.add(key);out.push(ends.flat());}
 }
 if(out.length<50)throw Error('Incomplete SW contact pier cuts '+out.length);
 return out;
}
