// The front-west drum in the source has two planar-cased drops and two
// round-ended ones. Their use is not surveyed. They are closed shells hung
// from a real lower transfer seat; no pipes/routes through unknown rooms.
const PI=Math.PI,TAU=2*PI;
export const swTrain=Object.freeze([
 // station a, radius to axis, discharge/casing datum, width, depth
 {name:'broad folded return',a:.6009,r:9.22,len:6.09,w:1.38,d:1.18,style:'box',yaw:-.50},
 {name:'round shell',a:-.01128,r:9.00,len:4.55,w:1.02,d:1.02,style:'round'},
 {name:'fairing and sloped closure',a:-.16916,r:9.65,len:6.06,w:1.27,d:1.34,style:'hood',yaw:.188},
 {name:'small round shell',a:-.40940,r:9.03,len:4.72,w:.96,d:.96,style:'round'},
 {name:'short service fitting west',a:1.03811,r:9.04,len:3.0,w:.67,d:.67,style:'short'},
 {name:'short service fitting east',a:.23958,r:9.27,len:2.67,w:.57,d:.57,style:'short'}
]);
const sizes={'collar':0x585557,'shoulder':0x6c6867,'shell':0x626165,'seam':0x48474a,'ends':0x535258,'silver':0x777575};
export function swSoffitPlant({q,tri,reduced,observe,capCell,spec=swTrain}){
 const edge=-Math.acos(5.5/11.7),seg=reduced?36:68,d=(PI-edge)/seg;
 const seat=(x,z)=>{const ca=Math.atan2(-(x+30.5),z-11.7),rr=Math.hypot(x+30.5,z-11.7);
   const i=Math.min(seg-1,Math.max(0,Math.floor((ca-edge)/d))),ca0=edge+(i+.5)*d;
   const radius=rr*Math.cos(ca-ca0)/Math.cos(.5*d);
   return 29.72+.08*(radius-8.12)/(11.32-8.12);
 };
 for(const part of spec){
  const {a,r,w,d:depth,len,style}=part;
  const x=-30.5-r*Math.sin(a),z=11.7+r*Math.cos(a),yaw=part.yaw??-a;
  const tx=Math.cos(yaw),tz=-Math.sin(yaw),fx=Math.sin(yaw),fz=Math.cos(yaw),bed=seat(x,z);
  const round=style==='round'||style==='short';
  let uv;
  if(round){const n=reduced?14:24;uv=Array.from({length:n},(_,i)=>[Math.sin(TAU*i/n),Math.cos(TAU*i/n)]);}
  else{
   // A folded, gently radiused rectangular section is visually distinct from
   // a circular vessel. In particular keep a broad front plane on the hood.
   const k=style==='hood'?.42:.14;
   uv=[[-1+k,1],[1-k,1],[1-k*.28,1-k*.28],[1,1-k],[1,-1+k],[1-k*.28,-1+k*.28],[1-k,-1],[-1+k,-1],[-1+k*.28,-1+k*.28],[-1,-1+k],[-1,1-k],[-1+k*.28,1-k*.28]];
  }
  // Each row is a single contiguous physical piece. No nested cylinder,
  // duplicated strap/hidden end caps or pipe running through support.
  const shape=round?(style==='short'?[
   [0,.44,.44,0,'ends'],[.13,.62,.62,0,'ends'],[.19,1,1,0,'silver'],[.32,1,1,0,'shoulder'],
   [.36,.65,.65,0,'seam'],[len-.48,.69,.69,0,'shell'],[len-.40,1.12,1.12,0,'shoulder'],[len-.25,1.12,1.12,0,'collar'],[len-.23,.88,.88,0,'seam'],[len-.16,.88,.88,0,'collar'],[len-.14,1.32,1.32,0,'shoulder'],[len,1.32,1.32,0,'collar']
  ]:[
   [0,.28,.28,0,'ends'],[.09,.64,.64,0,'ends'],[.22,.88,.88,0,'ends'],[.39,1.0,1.0,0,'shell'],
   [.48,1.012,1.012,0,'shell'],[.57,1.,1.,0,'seam'],[len-1.00,.96,.96,0,'shell'],
   [len-.93,1.08,1.08,0,'silver'],[len-.83,1.08,1.08,0,'collar'],[len-.80,.86,.86,0,'seam'],
   [len-.28,.85,.85,0,'shell'],[len-.21,1.24,1.24,0,'shoulder'],[len,1.24,1.24,0,'collar']
  ]):[
   [0,.77,.50,-.30,'ends'],[.12,.81,.54,-.275,'ends'],[.95,1,1,0,'ends'],
   [1.03,1.015,1.015,0,'seam'],[1.12,1,1,0,'shoulder'],[len-1.04,.94,.83,-.19,'shell'],
   [len-.96,.96,.87,-.19,'seam'],[len-.82,.96,.87,-.19,'shoulder'],[len-.72,.82,.78,-.12,'shell'],
   [len-.24,.83,.80,0,'shell'],[len-.20,1.12,1.14,0,'shoulder'],[len,1.12,1.14,0,'collar']
  ];
  let previous;
  for(let j=0;j<shape.length;j++){
   const [h,sw,sd,vOff,mat]=shape[j];
   const V=uv.map(([u,v])=>{let U=u*w*.5*sw,F=v*depth*.5*sd+vOff;
    const X=x+U*tx+F*fx,Z=z+U*tz+F*fz;
    return [X,j===shape.length-1?seat(X,Z):bed-len+h,Z];
   });
   observe?.(part.name,j,V,mat);
   if(j===shape.length-1){
    // The counterface is a faceted rather than ideal conical casting. Break
    // the hanger cap and its rim at the actual sector planes. A fan over all
    // sectors would put a nearly 1 mm hidden penetration under a broad flange.
    const fn=(v,angle)=>-(v[0]+30.5)*Math.cos(angle)-(v[2]-11.7)*Math.sin(angle);
    const at=(a,b,t)=>[a[0]+t*(b[0]-a[0]),0,a[2]+t*(b[2]-a[2])];
    const level=v=>[v[0],seat(v[0],v[2]),v[2]];
    const clip=(P,angle,side)=>{let R=[];for(let k=0;k<P.length;k++){const u=P[k],v=P[(k+1)%P.length],a=side*fn(u,angle),b=side*fn(v,angle);
      if(a>=-1.e-10)R.push(u);if((a>0)!==(b>0)&&Math.min(Math.abs(a),Math.abs(b))>1.e-10)R.push(at(u,v,a/(a-b)));}return R};
    const minA=Math.min(...V.map(v=>Math.atan2(-(v[0]+30.5),v[2]-11.7))),maxA=Math.max(...V.map(v=>Math.atan2(-(v[0]+30.5),v[2]-11.7)));
    const j0=Math.max(0,Math.floor((minA-edge)/d)),j1=Math.min(seg-1,Math.floor((maxA-edge)/d));
    for(let h=j0;h<=j1;h++){
     const P=clip(clip(V,edge+h*d,1),edge+(h+1)*d,-1).map(level);
     if(P.length<3)continue;
     for(let k=1;k<P.length-1;k++)tri(P[0],P[k],P[k+1],sizes.collar);
     capCell?.(part.name,j,P.map(v=>[v[0],previous[0][1],v[2]]),P);
    }
    for(let i=0;i<V.length;i++){
     const i2=(i+1)%V.length,points=[0,1],a=V[i],b=V[i2];
     for(let h=j0+1;h<=j1;h++){const A=fn(a,edge+h*d),B=fn(b,edge+h*d);if(A*B<0)points.push(A/(A-B));}
     points.sort((x,y)=>x-y);
     for(let h=1;h<points.length;h++){const v=level(at(a,b,points[h-1])),w=level(at(a,b,points[h]));
      q([v[0],previous[i][1],v[2]],[w[0],previous[i][1],w[2]],w,v,sizes[mat]);}
    }
   }else if(previous)for(let i=0;i<V.length;i++){const k=(i+1)%V.length;q(previous[i],previous[k],V[k],V[i],sizes[mat]);}
   if(j===0)for(let i=1;i<V.length-1;i++)tri(V[0],V[i+1],V[i],sizes.ends);
   previous=V;
  }
 }
}
// Existing narrow soffit ribs terminate before each hanger collar. Keep their
// outboard brackets where they are clear; the deck, bearing and rim are unchanged.
export function swRibSpan(a,lo,hi,hw,stock=swTrain){
 let parts=[[lo,hi]];
 for(const s of stock){const da=a-s.a,trans=Math.abs(s.r*Math.sin(da)),along=s.r*Math.cos(da);
  // Rectangle displaced relative to radial axis: use the conservatively
  // expanded true footprint, not one cut for the whole southern gallery.
  const round=s.style==='round'||s.style==='short',dx=s.w*.5*(round?(s.style==='short'?1.32:1.24):1.12),dz=s.d*.5*(round?(s.style==='short'?1.32:1.24):1.14);
  const delta=(s.yaw??-s.a)+a,lat=round?dx:Math.abs(dx*Math.cos(delta))+Math.abs(dz*Math.sin(delta)),rad=round?dz:Math.abs(dx*Math.sin(delta))+Math.abs(dz*Math.cos(delta));
  if(trans>=lat+hw+.045)continue;
  const half=round?Math.sqrt(Math.max(0,(rad+.045)**2-Math.max(0,trans-hw)**2))+.025:rad+.045;
  const y=along-half,Y=along+half;
  parts=parts.flatMap(([p,P])=>P<=y||p>=Y?[[p,P]]:[[p,Math.min(y,P)],[Math.max(Y,p),P]].filter(([l,u])=>u-l>.155));
 }
 return parts;
}
