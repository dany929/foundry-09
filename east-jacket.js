// Two battered piers and a closed service wall. The old stair is still
// visible and usable; neither the center span nor the gate axis is moved.
export function buildEastJacket({quad,tri,T,beam,collide,floor,next,frontCast}){
 const L=Math.hypot(14.6,12.4),e=14.6/L,k=12.4/L;
 const uEnd=(40.5-14)*e+(36-8.2)*k, vEnd=(40.5-14)*k+(8.2-36)*e;
 const p=(u,h,v)=>[14+e*u+k*v,h,36-k*u+e*v];
 const inner=u=>Math.max(0,u-L)*vEnd/(uEnd-L);
 const coal='#363536',steel='#74716f',cold='#81858a',salt='#d6d6d7',stone='#b8b1a4',face='#a79e90',cream='#cdc7ba';
 const rows=[
   [0,.664,10.958,stone],[.381,.768,10.98,stone],[.709,.847,10.98,'#ada99f'],
   [.746,1.181,10.98,'#aaa69d'],[.787,1.46,10.98,'#d9d7cc'],
   [1.185,1.823,10.98,'#e1dfd6'],[1.874,2.447,10.98,'#dfddd6'],[2.201,2.739,10.98,'#dbd7ce'],
   [2.59,2.811,10.98,'#dbd6ca'],[3.75,2.77,10.98,'#d4cfc3'],[4.433,2.41,10.98,face],
   [4.814,1.832,10.98,'#9d968e'],[5.234,.856,10.925,'#b9aea1'],
   [8.927,.895,10.925,'#bab1a5'],[12.494,.842,10.925,'#b0a699'],[15.003,.878,10.925,'#8d8a85'],
   [15.027,1.517,11.145,'#938f8a'],[15.045,2.028,11.145,'#928f8c'],
   [15.375,2.462,11.145,'#8f8b87'],[15.758,2.918,11.145,'#888683'],
   [16.142,3.358,11.145,'#969593'],[16.521,3.688,11.145,'#a09d95'],
   [17.322,3.641,11.145,'#a6a296'],[18.142,3.559,11.145,'#928b82'],
   [18.941,3.128,10.993,face],[19.963,2.098,10.888,face],
   [23.178,2.285,10.832,'#777268'],[23.382,2.766,10.796,'#9e9488'],
   [23.764,3.106,10.752,'#918579'],[25.923,3.197,10.71,cold],
   [28.619,3.307,10.67,'#87817b'],[29.451,2.933,10.67,'#76726f'],
   [31.712,1.193,10.68,face],[32.594,-.184,10.68,'#817b73'],
   [33.62,-1.79,10.52,face],[36.021,-2.809,10.52,'#87847e'],[uEnd,vEnd+.524,10.52,face]
 ];
 // Keep a real retaining thickness above the old polygon, including at
 // the two returns where the extension tapers back to the service stair.
 // Vertical sheet running lightly inwards with the weight of the wall.
 // Reduce the set-back to zero at the two existing returns.
 const shift=(r,h)=>Math.min(7.677,Math.max(0,h-2.288))*.129*Math.min(1,r[0]/.683,(uEnd-r[0])/6.56);
 const U=(r,h)=>r[0]+shift(r,h);
 const outside=(r,h,off=0)=>r[1]+off-.4805*shift(r,h);
 const V=(r,h,off)=>p(U(r,h),h,outside(r,h,off));
 const shape=r=>{
   const h=r[2];
   return [p(r[0],2.241,inner(r[0])),V(r,2.241,.048),V(r,2.467,.059),V(r,2.534,0),
           V(r,h-.813,0),V(r,h-.769,.092),V(r,h-.713,.193),V(r,h-.189,.193),
           V(r,h-.145,.122),V(r,h-.053,.122),V(r,h,.098),V(r,h,-.272),
           V(r,h-.064,-.303),V(r,h-.214,-.303),V(r,h-.243,-.253),
           V(r,10,-.253),p(U(r,10),10,inner(U(r,10)))];
 };
 // A full-height axis-aligned prism would occupy the service hatch
 // landing. Keep the two floor contacts separate on this narrow run.
 const contact=(a,b)=>{
   const hatch=a[0]>=8.91&&a[0]<14.6;
   const ds=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(ds/(hatch?.208:1.13)));
   function band(A,B,C,D,low,high,m){
     for(let j=0;j<m;j++){
       const q=j/m,r=(j+1)/m;
       const span=i=>[A[i]+q*(B[i]-A[i]),A[i]+r*(B[i]-A[i]),C[i]+q*(D[i]-C[i]),C[i]+r*(D[i]-C[i])];
       const X=span(0),Z=span(2);
       collide(Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z),low,high);
     }
   }
   const A=V(a,2.288,.034),B=V(b,2.288,.034),C=V(a,a[2],-.327),D=V(b,b[2],-.327);
   if(hatch){
     band(A,B,V(a,4.28),V(b,4.28),2.249,4.28,n);
     band(V(a,9.92,-.243),V(b,9.92,-.243),C,D,4.28,Math.max(a[2],b[2]),Math.ceil(ds/.76));
   }else band(A,B,C,D,2.249,Math.max(a[2],b[2]),n);
 };
 // The eastern drill drum already passes through the old foundation.
 // The real 56-sided drill penetration passes through the whole apron.
 // Both upper and buried lower closure stop at a 2 mm expansion joint.
 const disk=Array.from({length:56},(_,i)=>{
   const a=(i+.5)*Math.PI/28,x=Math.cos(a),z=Math.sin(a);
   return q=>(q[0]-30.5)*x+(q[2]-11.7)*z-(7.35*Math.cos(Math.PI/56)+.002);
 });
 function shelf(f,tint){
   if(disk.some(dist=>f.every(q=>dist(q)>=0))){quad(...f,tint);return}
   for(const dist of disk){
     const inside=[],outside=[];
     for(let i=0;i<f.length;i++){
       const a=f[i],b=f[(i+1)%f.length],da=dist(a),db=dist(b);
       (da<0?inside:outside).push(a);
       if((da<0)!==(db<0)){
         const q=a.map((v,j)=>v+da/(da-db)*(b[j]-v));
         inside.push(q);outside.push(q);
       }
     }
     for(let j=1;j<outside.length-1;j++){
       const [a,b,c]=[outside[0],outside[j],outside[j+1]];
       if(Math.abs((a[0]-c[0])*(b[2]-c[2])-(a[2]-c[2])*(b[0]-c[0]))>1e-9)tri(a,b,c,tint);
     }
     if(inside.length<3)break;
     f=inside;
   }
 }
 next('concrete');
 for(let j=0;j<rows.length-1;j++){
   const a=rows[j],b=rows[j+1],A=shape(a),B=shape(b),pier=j>=2&&j<=11||j>=15&&j<=23;
   const shades=['#68615a','#817970','#989087',a[3],'#77726c','#9a948a',pier?stone:'#a89f92',face,cream,cream,salt,cream,face,'#746f6b','#9b9489','#989288'];
   for(let i=0;i<A.length-1;i++){
    if(i===15){next('paving');shelf([A[i],B[i],B[i+1],A[i+1]],shades[i]);next('concrete')}
    else if(i===0)shelf([A[i],B[i],B[i+1],A[i+1]],shades[i]);
    else {if(i===3 && frontCast)frontCast(j);quad(A[i],B[i],B[i+1],A[i+1],shades[i]);}
   }
   contact(a,b);
   for(const h of pier?[5.026,7.968]:[5.262,8.841])beam(V(a,h,.012),V(b,h,.012),.043,.047,pier?'#79746e':'#71695f');
   if(!pier&&b[0]-a[0]>1.891){
    const n=Math.round((b[0]-a[0])/1.44);
    for(let i=0;i<n;i++){
     const q=i/n;
     const seam=h=>p((1-q)*U(a,h)+q*U(b,h),h,(1-q)*outside(a,h)+q*outside(b,h)+.004);
     beam(seam((j===13&&i===1||j===28)?5.262:2.523),seam(Math.min(a[2],b[2])-.856),.033,.036,'#746d67');
    }
   }
   if(pier){
    beam(V(a,a[2]-.987,.038),V(b,b[2]-.987,.038),.108,.149,'#938b81',.016);
   }
 }
 for(const [row,sg] of [[rows[0],1],[rows.at(-1),-1]]){
   const end=shape(row);
   const X=end.map(w=>w[0]),Z=end.map(w=>w[2]);
   collide(Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z),2.249,row[2]);
   const profile=end.map(([x,y,z])=>new T.Vector2(k*(x-14)+e*(z-36),y));
   for(let [i,j,l] of T.ShapeUtils.triangulateShape(profile,[])){
     const a=profile[i],b=profile[j],c=profile[l];
     if(((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))*sg<0)[j,l]=[l,j];
     tri(end[i],end[j],end[l],Math.min(a.y,b.y,c.y)>row[2]-.16?salt:stone);
   }
 }
 // A pair of maintenance doors below the two roof drains.
 function service(j,u,width,height,shade){
  const a=rows[j],b=rows[j+1];
  const at=(i,h,d)=>{
    const q=(u+i-a[0])/(b[0]-a[0]);
    return p(u+i,h,(1-q)*a[1]+q*b[1]+d);
  };
  const panel=(i,h,n,w,H,D,color,r=.006)=>beam(at(i-w/2,h,n),at(i+w/2,h,n),D,H,color,Math.min(r,H*.4,D*.4));
  const y=2.263+height*.5;
  next('metal');
  panel(0,y,-.055,width+.23,height+.05,.346,coal);
  for(const side of [-1,1]){
   panel(side*width*.5,y,.133,.147,height+.13,.223,steel);
   panel(side*width*.234,y,.156,width*.45,height-.112,.081,shade);
   panel(side*.061,y+.061,.224,.057,.382,.085,coal);
   panel(side*.068,y+.026,.271,.042,.167,.059,steel);
   for(const h of [2.868,2.26+height-.395])panel(side*(width*.5-.052),h,.229,.138,.103,.045,steel);
   panel(side*width*.231,y-.482,.211,width*.336,.336,.046,coal);
   for(let i=0;i<3;i++)panel(side*width*.231,y-.59+i*.11,.239,width*.277,.032,.035,steel);
  }
  panel(0,y+.5*height+.026,.047,width+.419,.199,.526,steel);
  panel(0,y+.5*height+.18,.092,width+.441,.131,.635,'#b1ac9e');
  panel(0,y+.5*height+.265,.079,width+.48,.041,.614,salt);
  panel(.41,y+.517,.219,.306,.081,.063,'#af956a');
  panel(0,2.328,.173,width+.168,.112,.374,steel);
  for(let t=0;t<6;t++){
    const a0=at((t/6-.5)*(width+.231),2.3,.217),a1=at(((t+1)/6-.5)*(width+.231),2.3,.217);
    collide(Math.min(a0[0],a1[0]),Math.min(a0[2],a1[2]),Math.max(a0[0],a1[0]),Math.max(a0[2],a1[2]),2.27,2.59+height);
  }
  panel(width*.5+.062,y+.496,.193,.192,.36,.213,coal);
  panel(width*.5+.088,y+.562,.301,.098,.038,.028,'#c28c56');
  const [x,,z]=at(width*.5+.062,y+.496,.203);
  collide(x-.151,z-.151,x+.151,z+.151,y+.287,y+.696);
  next('concrete');
 }
 service(13,10.741,1.613,2.293,'#75604b');
 service(28,24.873,1.528,2.062,'#4e4843');
 for(const u of [10.201,12.584]){
   const j=u>12.49?14:13,a=rows[j],b=rows[j+1],t=(u-a[0])/(b[0]-a[0]);
   const at=(i,h,d)=>p((1-t)*U(a,h)+t*U(b,h)+i,h,(1-t)*outside(a,h)+t*outside(b,h)+d);
   const strip=(h,w,H,d,D,shade)=>beam(at(-w*.5,h,d),at(w*.5,h,d),D,H,shade,.032);
   strip(10.267,.817,.312,.312,.732,'#857c70');
   strip(10.367,.704,.253,.68,.973,cream);
   strip(10.534,.789,.137,.701,.962,salt);
   strip(10.219,.619,.129,.805,.653,'#554e45');
 }
 floor((x,z)=>{
   if(x<13.996||x>41.5||z<7.49||z>38)return;
   const u=(x-14)*e-(z-36)*k,v=(x-14)*k+(z-36)*e;
   if(u<0||u>uEnd||v<inner(u)-.02)return;
   for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j];if(u>U(b,10))continue;
    const q=(u-U(a,10))/(U(b,10)-U(a,10));
    if(v<(1-q)*outside(a,10,-.248)+q*outside(b,10,-.248))return 10;
    return;
   }
 });
}


// Water is confined to the two physical scuppers and the panels below.
// Reuse the cast formwork grain; no decals, sampler or new texture read.
export const EAST_RUNNEL=`
       if(abs(vMasonry.z)>20.5 && abs(vMasonry.z)<26.6 && vMasonry.w>26. && vMasonry.w<32.7 &&
          vMasonry.x>3. && vMasonry.x<10.296 && abs(vMasonry.y)<.5) {
         vec2 runP=vec2(abs(vMasonry.z),vMasonry.w)-vec2(14.,36.);
         float setBack=min(7.677,vMasonry.x-2.288)*.129;
         float stripU=dot(runP,vec2(.7622,-.6473))-setBack;
         float stripV=dot(runP,vec2(.6473,.7622))+setBack*.4805;
         float stem=min(abs(stripU-10.201),abs(stripU-12.584));
         float rise=10.296-vMasonry.x;
         float stain=(1.-smoothstep(.142,.493+wear.b*.15,stem))*(1.-smoothstep(1.7,5.16,rise));
         float tails=1.-smoothstep(.025,.102+.077*grime.b,abs(stem-.258+.044*(grime.r-.48)));
         stain+=tails*(1.-smoothstep(1.8+grime.b,5.68+wear.a,rise))*.74;
         float run=min(1.,stain)*(.4+.56*wear.b+.21*grime.g)*(1.-smoothstep(.207,.316,abs(stripV-.87)));
         damp=max(damp,run);
         castColor*=vec3(1.)-run*vec3(.32,.394,.495);
       }
`;
