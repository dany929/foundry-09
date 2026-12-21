// 3 x 2 removable screening cassettes under the two service headhouses.
// The roof below is continuous. Runoff drains through the FRONT vertical
// curb onto the existing roof; no opportunistic holes in a structural deck.
export function serviceTray({box,q,tri,T,mark=()=>{}}){
 const X=[-4.09,-1.36,1.36,4.09],W=[.14,.108,.108,.14],
       Z=[-12.86,-8.29,-3.72],D=[.16,.16,.16],back=-12.94,front=-3.64;
 const grade=52.75,panTop=52.811,bed=52.957,rim=53.231;
 const carbon=0x393a3c,metal=0x6c6862,satin=0x686969,seal=0x37373a;
 const B=(l,r,b,t,a,z,c)=>{if(r>l&&t>b&&z>a){mark('rect');box((l+r)/2,(b+t)/2,(a+z)/2,r-l,t-b,z-a,c)}};
 // Folded waterproof pan. The bedding is continuous; the lower edge is
 // flashed 4mm below the existing roof. All stools follow the actual
 // fall, rather than giving the pan a hidden intersection with their feet.
 const slope=z=>panTop+.013+.046*(front-z)/(front-back);
 const wedge=(name,l,r,a,z,lo,hi,col)=>{
  mark(name);const A=[l,lo(a),a],B=[r,lo(a),a],C=[r,lo(z),z],D=[l,lo(z),z];
  const E=[l,hi(a),a],F=[r,hi(a),a],G=[r,hi(z),z],H=[l,hi(z),z];
  q(A,B,C,D,col);q(H,G,F,E,col);q(B,A,E,F,col);q(D,C,G,H,col);q(A,D,H,E,col);q(C,B,F,G,col);
 };
 wedge('sealed-pan',-4.16,4.16,back,front,z=>grade-.004,slope,0x535557);
 const foot=(l,r,a,z,top,c)=>wedge('bed',l,r,a,z,slope,()=>top,c);
 // Longitudinal seal upstands. The two centre rails are supported on
 // short transverse stools, leaving a real free drainage section beneath.
 for(let i=0;i<X.length;i++){
  const l=X[i]-W[i]/2,r=X[i]+W[i]/2;
  if(i===0||i===3)foot(l,r,back,front,52.905,0x4a4948);
  else for(const z of [Z[0]+.13,Z[1],Z[2]-.13])foot(l,r,z-.088,z+.088,52.905,carbon);
  B(l,r,52.905,53.259,back,front,metal);
 }
 for(let ix=0;ix<3;ix++){
  const L=X[ix]+W[ix]/2,R=X[ix+1]-W[ix+1]/2;
  // Header ends bear against the inner faces of the continuous mullions:
  // no X-bars, no pair of steel bars occupying one plane at a crossing.
  for(let iz=0;iz<3;iz++){
   const a=Z[iz]-D[iz]/2,z=Z[iz]+D[iz]/2;
   B(L,R,52.907,53.259,a,z,iz===1?0x8b8275:metal);
   if(iz===0)foot(L,R,a,z,52.907,carbon);
   if(iz===2){
    const drain=(L+R)*.5;
    foot(L,drain-.105,a,z,52.907,carbon);
    foot(drain+.105,R,a,z,52.907,carbon);
   }
  }
  for(let iz=0;iz<2;iz++){
   const A=Z[iz]+D[iz]/2,H=Z[iz+1]-D[iz+1]/2;
   // Two 92mm-wide continuous machined seats receive each removable frame.
   for(const [u,v] of [[L,L+.092],[R-.092,R]])B(u,v,52.921,bed,A,H,0x565557);
   const gap=.017,l=L+gap,r=R-gap,a=A+gap,h=H-gap,rail=.076;
   B(l,l+rail,bed,rim,a,h,satin);B(r-rail,r,bed,rim,a,h,satin);
   B(l+rail,r-rail,bed,rim,a,a+rail,satin);B(l+rail,r-rail,bed,rim,h-rail,h,satin);
   // One independent angle stiffener per cassette, not two coplanar
   // crossed solids. The reference normal pass resolves the opposite
   // diagonal in the near right bay. Each angle ends against the inner
   // straight legs, and never extends through a transverse bank.
   const il=l+rail,ir=r-rail,ia=a+rail,ib=h-rail;
   const positive=[[false,false,false],[false,false,true]][iz][ix];
   const z0=positive?ia+.22:ib-.22,z1=positive?ib-.22:ia+.22;
   const chord=Math.hypot(ir-il,z1-z0)/(ir-il);
   function strap(d0,d1,bot,top,col){
    mark('individual-angle');const e0=d0*chord,e1=d1*chord;
    const S=[[il,bot,z0+e0],[ir,bot,z1+e0],[ir,bot,z1+e1],[il,bot,z0+e1]],U=S.map(([x,y,z])=>[x,top,z]);
    q(S[0],S[1],S[2],S[3],col);q(U[3],U[2],U[1],U[0],col);
    for(let i=0;i<4;i++){const j=(i+1)%4;q(S[i],U[i],U[j],S[j],col);}
   }
   strap(-.046,.046,53.154,53.189,0x777875);
   strap(-.046,-.022,53.044,53.154,0x535456);
   // Three broad recessed folded panels retain local drainage gaps. The
   // shaped screen is below the angle: light can read the actual depth.
   const pitch=(ib-ia)/3;
   for(let j=0;j<3;j++){
    const zz=ia+j*pitch+.077, end=ia+(j+1)*pitch-.230;
    const yz=[[53.015,zz],[53.029,zz+.059],[52.985,end],[52.961,end],[53.005,zz+.059],[52.991,zz]];
    mark('formed-blade');const Lf=yz.map(([y,z])=>[il,y,z]),Rf=yz.map(([y,z])=>[ir,y,z]);
    for(let t=0;t<6;t++){const k=(t+1)%6;const hue=t===1?(j===1||j===4?0x5f6061:0x626366):t===0?0x797873:0x444649;q(Lf[t],Lf[k],Rf[k],Rf[t],hue);}
    const polygon=yz.map(([y,z])=>new T.Vector2(y,z));
    for(const [i,k,h0]of T.ShapeUtils.triangulateShape(polygon,[])){tri(Lf[i],Lf[h0],Lf[k],seal);tri(Rf[i],Rf[k],Rf[h0],seal);}
   }
  }
 }
}
