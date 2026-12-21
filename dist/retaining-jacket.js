// Survey frame in metres along the podium's west approach. A continuous
// frost-battered retaining jacket leaves the upper service walk usable.
export function buildWestJacket({quad,beam,tube,collide,floor,next}){
 const L=Math.hypot(20.6,12.4),ex=20.6/L,ez=12.4/L;
 const p=(u,y,v)=>[-28.6+ex*u-ez*v,y,23.6+ez*u+ex*v];
 const cream='#d1c9bc',salt='#d2d4d7',zinc='#8b8c8c',tar='#343535',iron='#474748',frost='#a29e96',light='#bdb7ab';
 // Run, amount proud of the former flat wall, material of the next face.
 const path=[
   [.02,3.31,'#beb7a9'],[.51,4.51,light],[1.16,4.59,cream],[2.08,3.86,light],[2.34,3.39,'#9b958d'],
   [5.02,3.496,'#979086'],[5.39,4.03,'#a79f8f'],[6.04,4.23,'#958474'],
   [9.34,4.37,'#989184'],[9.63,4.62,'#8e8c84'],[10.02,4.66,'#958f86'],[10.39,4.15,'#9c978d'],
   [13.13,4.244,'#aba59a'],[13.80,6.213,'#bdb6ac'],[15.36,6.536,cream],[16.54,5.928,light],
   [17.12,4.82,'#968d83'],[19.63,4.87,'#928b7c'],[20.20,5.40,'#9f9a8e'],
   [20.89,5.55,'#b1a598'],[21.85,4.60,'#716a64'],[23.72,3.38,'#75736c'],[23.98,2.22]
 ];
 const slope=.116,lean=y=>slope*(y-2.3);
 const inside=.558,top=11.57;
 const ledge=[[-.115,2.22],[0,2.22],[.024,2.31],[.024,2.55],[0,2.61],
              [0,10.50],[.085,10.503],[.085,10.59],[.235,10.59],[.235,11.366],
              [.188,11.421],[.188,top-.032],[.154,top],[-inside,top],
              [-inside-.04,top-.055],[-inside-.04,11.30],[-inside+.02,11.29],[-inside+.02,10.0],[0,10.0]];
 function layer(vertex,n){
   const [u,v]=vertex,[offs,h]=ledge[n];return p(u,h,n===0||n===18?offs:v-lean(h)+offs);
 }
 function faces(a,b){
   const face=a[2];
   const shades=[tar,iron,'#676259',frost,face,tar,iron,'#8f8a81',light,cream,zinc,salt,salt,light,light,iron,frost,'#9b978e',tar];
   for(let j=0;j<ledge.length;j++){
     const k=(j+1)%ledge.length;
     if(j===17)next('paving');
     quad(layer(a,j),layer(b,j),layer(b,k),layer(a,k),shades[j]);
     if(j===17)next('concrete');
   }
 }
 const touch=(a,b,width,h0,h1)=>{
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]),N=Math.max(1,Math.ceil(len/.88));
   const dx=(b[0]-a[0])/N,dz=(b[1]-a[1])/N;
   for(let j=0;j<N;j++){
     const [x,,z]=p(a[0]+(j+.5)*dx,0,a[1]+(j+.5)*dz);
     const w=(Math.abs(ex*dx-ez*dz)+width*ez)/2,d=(Math.abs(ez*dx+ex*dz)+width*ex)/2;
     collide(x-w,z-d,x+w,z+d,h0,h1);
   }
 };
 function course(a,b,h,k,thickness,height,color,cut=0,pad=.002){
   const du=b[0]-a[0],dv=b[1]-a[1],n=Math.hypot(du,dv),q=pad/n,r=k-lean(h);
   beam(p(a[0]+q*du,h,a[1]+q*dv+r),p(b[0]-q*du,h,b[1]-q*dv+r),thickness,height,color,cut);
 }
 next('concrete');
 for(let i=0;i+1<path.length;i++){
   const a=path[i],b=path[i+1];
   faces(a,b);touch([a[0],a[1]-.83],[b[0],b[1]-.83],1.49,2.26,top);
   const pier=i<4||i>=12&&i<=15;
   for(const h of pier?[4.92,7.63,10.208]:[4.688,7.438,10.197]){
     if(i===7&&h<5)continue;
     course(a,b,h,.014,.069,.048,pier?'#928a7e':'#514d49');
   }
   if(!pier&&b[0]-a[0]>1.9){
    for(let j=0;j<2;j++){
      const u=a[0]+(b[0]-a[0])*(j+.5)*.5,v=a[1]+(b[1]-a[1])*(j+.5)*.5;
      beam(p(u,i===7?4.48:2.67,v-lean(i===7?4.48:2.67)+.018),p(u,10.51,v-lean(10.51)+.018),.036,.036,'#554e46');
    }
   }
   if(i===7){
    for(let j=0;j<9;j++)course(a,b,5.073+j*.531,.019,.058,.035,'#574f49',0,.09);
   }
   if(pier&&i!==3&&i!==15)course(a,b,10.258,.061,.145,.246,'#a59f93',.031);
 }
 // Closing cheeks perpendicular to the long wall. The cheek at the bridge
 // ends inside the slab and never overlaps the through lane.
 for(const [v,side] of [[path[0],1],[path.at(-1),-1]]){
   const u=v[0];
   for(const [bottom,h,cap] of [[2.22,10.503,0],[10.503,10.592,.076],[10.592,11.373,.227],[11.373,top,.186]]){
    const r=v[1]-lean(bottom)+cap,s=v[1]-lean(h)+cap;
    const points=[p(u,bottom,-.115),p(u,bottom,r),p(u,h,s),p(u,h,-.115)];
    if(side<0)points.reverse();
    quad(...points,h>11.4?salt:h>10.51?light:'#817b71');
   }
   const al=u+side*.141,far=v[1]-lean(top);
   beam(p(al,10.76,.006),p(al,10.76,far),.323,1.52,frost,.021);
   beam(p(al,11.55,-.006),p(al,11.55,far+.028),.393,.088,salt,.026);
   touch([al,.008],[al,far],.571,2.27,11.59);
 }
 // Two small, snow-topped floodlight brackets and raised coping joints.
 for(const i of [5,9]){
   const a=path[i],b=path[i+1];
   const u=(a[0]+b[0])*.5,v=(a[1]+b[1])*.5;
   const A=[u-.368,v],B=[u+.368,v];
   course(A,B,10.46,.239,.634,.384,'#7d7972',.038);
   course(A,B,10.62,.448,.574,.181,cream,.032);
   course(A,B,10.747,.444,.613,.084,salt,.033);
   course(A,B,10.394,.592,.274,.141,iron,.022);
 }
 // Closed rain leader on the cut face beside the viaduct.
 const scupper=(i,h,k,w,H,d,col,cut=.012)=>{
   const a=path[20],b=path[21],du=b[0]-a[0],dv=b[1]-a[1];
   const l=Math.hypot(du,dv),u=du/l,v=dv/l;
   const x=a[0]+u*i-v*k,z=a[1]+v*i+u*k-lean(h);
   beam(p(x-u*w*.5,h,z-v*w*.5),p(x+u*w*.5,h,z+v*w*.5),d,H,col,Math.min(cut,d*.43,H*.43));
 };
 scupper(1.39,6.293,.072,1.094,7.968,.583,'#635e57',.066);
 scupper(1.39,9.866,.223,1.141,.426,.751,light,.049);
 scupper(1.39,10.217,.216,1.276,.338,.89,cream,.038);
 scupper(1.39,9.272,.272,.796,.721,.591,'#57524d',.071);
 scupper(1.39,8.966,.351,.861,.129,.57,frost,.026);
 next('metal');
 for(const e of [-1,1]){
  scupper(1.39+e*.282,5.606,.281,.111,6.574,.46,'#494344');
  for(const h of [2.65,5.38,8.42])scupper(1.39+e*.282,h,.351,.163,.114,.384,'#756f64');
 }
 // Recessed service wall, fixed inspection cover and outside junction.
 const a=path[7],b=path[8],mid=(a[0]+b[0])*.5,C=(a[1]+b[1])*.5,t=(b[1]-a[1])/(b[0]-a[0]);
 const run=(i,h,k,w,H,d,col,cut=.01)=>{
   const u=mid+i;
   course([u-w*.5,C+(i-w*.5)*t],[u+w*.5,C+(i+w*.5)*t],h,k+lean(h)-.117,d,H,col,Math.min(cut,.44*d,.44*H),0);
 };
 next('metal');
 run(0,3.262,-.016,2.124,1.907,.339,tar);
 for(const e of [-1,1]){
   run(e*1.013,3.245,.204,.161,1.934,.182,iron);
   run(e*.481,3.252,.167,.949,1.782,.071,e<0?'#47413d':'#504743');
   run(e*.072,3.282,.229,.061,.37,.068,zinc);
   run(e*.072,3.258,.274,.028,.229,.046,iron);
   for(let j=0;j<2;j++){
    run(e*.919,2.787+1.066*j,.219,.109,.147,.082,'#6a635b');
    run(e*.966,2.792+1.066*j,.274,.054,.192,.062,zinc);
   }
 }
 run(0,4.252,.201,2.275,.177,.364,iron);
 run(0,4.377,.207,2.31,.094,.391,frost);
 run(0,4.436,.184,2.273,.037,.35,salt);
 run(0,2.357,.331,2.268,.129,.573,iron);
 run(0,2.429,.362,2.288,.028,.59,zinc);
 for(const side of [-1,1]){
    run(side*.491,3.746,.208,.699,.474,.026,'#443f3d');
    run(side*.483,2.787,.209,.672,.324,.032,'#645a52');
    for(let j=0;j<4;j++)run(side*.483,2.699+j*.063,.234,.568,.025,.025,iron,0);
 }
 run(.414,3.632,.229,.29,.085,.033,'#948976');
 run(-1.284,3.927,.127,.271,.443,.321,'#58555a');
 run(-1.284,3.949,.291,.253,.373,.057,'#47454a');
 run(-1.284,4.152,.207,.342,.064,.327,zinc);
 run(-1.287,4.011,.32,.144,.041,.017,'#c5975c');
 const sidePoint=(i,y,k)=>p(mid+i,y,C+i*t+k-.117);
 tube(sidePoint(-1.274,4.17,.113),sidePoint(-1.274,4.757,.113),.035,zinc,6);
 tube(sidePoint(-1.274,4.751,.113),sidePoint(-.79,4.751,.113),.035,zinc,6);
 tube(sidePoint(-.79,4.751,.113),sidePoint(-.79,4.42,.113),.035,zinc,6);
 next('concrete');
 floor((x,z)=>{
   if(x< -33||x> -7.5||z<23||z>40)return;
   const u=(x+28.6)*ex+(z-23.6)*ez,v=-(x+28.6)*ez+(z-23.6)*ex;
   if(u<path[0][0]||u>path.at(-1)[0]||v<-.1)return;
   for(let i=1;i<path.length;i++){
     const b=path[i];if(u>b[0])continue;
     const a=path[i-1];
     if(v<a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0])-1.42)return 10;
     return;
   }
 });
}
