// Solid SW inboard casting only: stand the inner face on the local
// true bearing frame, not the mirrored B03 heel. Keep its actual soffit
// and B04 steel shoe below it, independently of the upper tapered casing.
const stations=[
 // t, top world Y, blend at upper wall
 [10.8,22.63,0],[12.24,22.02,0],
 [13.84,23.30,.78],[16.17,23.42,1],[18.62,23.38,1],
 [20.92,21.90,1],[23.63,19.35,1],[26.66,16.62,1],[27.38,15.86,1],
 [29.67,13.48,1],[30.34,11.72,1]];
function between(rows,t){
 let k=1;while(k<rows.length-1&&rows[k][0]<t)k++;
 const a=rows[k-1],b=rows[k],u=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));return a.map((x,j)=>x+(b[j]-x)*u);
}
export function buildWestInnerCast({Q,rings,rib,shade,capture}) {
 function state(t){
  const [_,i,b,h,w,c]=between(rib,t),a=i-w/2,q=i+w/2;
  const next=between(stations,t),lift=t<10.80?h:next[1],mix=next[2],b0=t<=27.38?b:5.21+(t-27.38)*.62;
  const bevel=t<=12.24?c:.366;
  const face=(y)=>q+(14.38-.181*t-.060*y-q)*mix;
  return {a,q,b:b0,h:lift,cut:bevel,face,p:y=>Math.max(a+1.5,face(y))};
 }
 function points(t){
  const r=state(t),{a,b,h,cut:c,p}=r;
  // Manifold 8-sided ring, upward slope only on the top arris. The actual
  // positive side is one planar family below its chamfer. Negative side,
  // base and B04 channel have their original coordinates until t=27.38.
  const support=t<=27.38?r.q:Math.min(r.q,p(b));
  const bot=t<=12.24?support:support+Math.min(0,p(b+c)-support)*Math.min(1,Math.max(0,(t-27.38)/1.6));
  return [[a+c,h],[p(h-c)-c,h],[p(h-c),h-c],[p(b+c),b+c],[bot-c,b],[a+c,b],[a,b+c],[a,h-c]].map(([u,y])=>Q(u,t,y));
 }
 const S=[...new Set([...rib.map(q=>q[0]),...stations.map(q=>q[0])])].sort((a,b)=>a-b);const PP=S.map(points);capture?.(PP);rings(PP,'#bcb6a9');
 // Support both shallow coping strips on the exact manufactured crown.
 for(const j of [-1,1])for(let k=0;k<S.length-1;k++){
  const a=S[k]+.013,b=S[k+1]-.013;if(b-a<.015)continue;
  const top=t=>{
   const o=state(t),width=j>0?.24:.137,base=j>0?o.p(o.h-o.cut)-o.cut-.11:o.a+o.cut+.09;
   const L=base+(j>0?-width:0),R=L+width,H=o.h;
   return [[L,H],[R,H],[R,H+.044],[L,H+.044]].map(([u,y])=>Q(u,t,y));
  };
  rings([top(a),top(b)],j>0?(shade??'#d1d3d6'):'#bcbfc4',true);
 }
 return (t,y,d=0)=>{
  const s=state(t),p=s.p(y);
  return Q(p+.058+d,t,y);
 };
}
