// The west pair share a service plinth. The shroud section is taken
// perpendicular to the inclined bank: its lower lip steps back naturally.
export function buildWestExchange({quad,rings,beam,tube,collide,next,pigment}){
 const L=Math.hypot(20.6,12.4),c=20.6/L,s=12.4/L;
 const p=(u,h,v)=>[-28.6+c*u-s*v,h,23.6+s*u+c*v];
 const coal='#272a2d',metal='#515055',steel='#727071',silver='#989491',oxide='#625249',stone='#89837a',salt='#96938d';
 const H0=12.94,H1=12.48,back=-5.843;
 const limit=17.26,rear=u=>Math.max(back,(u*c-limit)/s);
 const top=u=>H0+(H1-H0)*Math.min(1,Math.max(0,(u-9.64)/(11.46-9.64)));
 const stations=[[2.46,-.84,'#9d9183'],[3.1,-.61,stone],[4.68,-.565,'#75695a'],[5.03,-.44,'#8f857a'],
   [7.58,-.48,'#918a7e'],[9.64,-.44,'#8e8375'],[10.57,-.59,'#746e64'],[11.46,-.258,'#857965'],
   [13.48,-.22,salt],[15.65,-.226,'#83796d'],[(limit+s*back)/c,-.217,'#8e8479'],[17.48,-.21,'#9c9386'],[19.63,-.187,'#928679']];
 const face=(u,v,h)=>p(u,h,v-.128*(h-10));
 function contact(A,B){
  const n=Math.ceil(Math.hypot(A[0]-B[0],A[2]-B[2])/1.16);
  for(let i=0;i<n;i++){
   const x=A[0]+(B[0]-A[0])*(i+.5)/n,z=A[2]+(B[2]-A[2])*(i+.5)/n;
   const w=.055+Math.abs(B[0]-A[0])*.5/n,d=.055+Math.abs(B[2]-A[2])*.5/n;
   collide(x-w,z-d,x+w,z+d,9.99,H0);
  }
 }
 // Runoff under the recessed slot drains: broad tide marks and three
 // localized streaks, baked into vertex colour along this wall only.
 function patina(u,y){
  const wet=(x,w,k)=>{const d=(u-x+.026*Math.sin(4*y+x))/w;return 1-k*Math.exp(-d*d)};
  const b=(1.106+.107*Math.sin(u*2.69)+.063*Math.cos(y*6-u*5));
  const apron=.48+.51*Math.min(1,(y-9.98)*2.1);
  return apron*b*wet(3.63,.29,.88)*wet(4.76,.36,.87)*wet(5.39,.25,.73)*wet(8.81,.163,.66)
    *wet(11.61,.18,.46)*wet(12.48,.52,.88)*wet(13.17,.17,.78)*wet(17.36,.31,.46);
 }
 function weathered(a,b,v,w,color){
  const N=Math.ceil((b-a)/.147);
  const sample=(i,z)=>{
    const t=i/N,u=a+(b-a)*t,h=9.976+(top(u)-9.976)*z;
    return [face(u,v+(w-v)*t,h),patina(u,h)];
  };
  for(let i=0;i<N;i++){
   let A=sample(i,0),B=sample(i+1,0);
   for(const z of [.08,.473,.76,1]){
    const C=sample(i+1,z),D=sample(i,z);
    quad(A[0],B[0],C[0],D[0],color);
    // quad emits A B C, A C D into the active material buffer.
    const colors=pigment();let j=colors.length-18;
    for(const [,k] of [A,B,C,A,C,D])for(let h=0;h<3;h++)colors[j++]*=k;
    A=D;B=C;
   }
  }
 }
 next('concrete');
 for(let j=1;j<stations.length;j++){
   const [a,v,color]=stations[j-1],[b,w]=stations[j];
   const A=face(a,v,9.976),B=face(b,w,9.976),C=face(b,w,top(b)),D=face(a,v,top(a));
   const E=p(a,top(a),rear(a)),F=p(b,top(b),rear(b)),H=p(a,9.98,rear(a)),G=p(b,9.98,rear(b));
   weathered(a,b,v,w,color);quad(D,C,F,E,'#706b63');quad(G,H,E,F,'#716e69');
   contact(A,B);contact(G,H);
   if(j===1){quad(H,A,D,E,stone);contact(H,A)}
   if(j===stations.length-1){quad(B,G,F,C,stone);contact(B,G)}
   const rib=(h,k,d,m,col)=>beam(face(a+.004,v+k,h),face(b-.004,w+k,h),d,m,col);
   rib(10.128,.032,.088,.177,'#615e5a');
   beam(face(a+.002,v+.026,top(a)-.079),face(b-.002,w+.026,top(b)-.079),.143,.154,'#7e786d');
   if(j<8)rib(11.286,.020,.085,.043,'#524c45');
   if(j>1)beam(face(a,v+.018,10.216),face(a,v+.018,top(a)-.15),.041,.038,'#655d53');
 }
 // Folded utility trunk and outer cheek, seated on the bench.
 const duct=(u0,u1,v0,v1,h0,h1,col)=>{
   const profile=(v,y)=>[p(u0,y,v),p(u1,y,v),p(u1,top(u1)-.009,v),p(u0,top(u0)-.009,v)];
   rings([profile(v1,h1),profile(v0,h0)],col);
 };
 duct(2.832,5.272,-1.484,-5.733,13.639,16.269,'#817b70');
 duct(3.167,4.833,-1.913,-5.696,13.98,16.661,'#a6a096');
 duct(10.53,11.83,-1.498,-5.681,13.512,16.649,'#5f5a55');
 // Left transfer duct widens into a mitred folded section.
 const mouth=(u,z,h,w,a)=>[p(u-w,h,z),p(u+w,h,z),p(u+w,h-a,z),p(u-w,h-a,z)];
 rings([mouth(3.52,-5.539,16.943,.792,.402),mouth(3.43,-3.481,15.55,1.021,.861),mouth(3.90,-2.473,14.91,1.081,.36)],'#b0a899');
 next('metal');
 for(const u of [3.21,4.775]){
  beam(p(u,13.949,-1.923),p(u,16.632,-5.706),.163,.14,steel);
  beam(p(u,13.953,-1.926),p(u,12.24,-1.936),.13,.15,oxide);
 }
 for(const [u,v] of [[3.636,-.624],[4.756,-.537],[8.811,-.446],[12.412,-.28]]){
  const h=top(u)-.277,w=v-.128*(h-10);
  beam(p(u-.265,h,w+.041),p(u+.265,h,w+.041),.225,.153,'#47403b');
  beam(p(u-.241,h+.061,w+.087),p(u+.241,h+.061,w+.087),.19,.061,steel);
  beam(p(u-.162,h-.033,w+.164),p(u+.162,h-.033,w+.164),.042,.062,coal);
 }
 // Three staggered return lines on the exposed wall go into a closed drain below.
 for(const [i,h,r] of [[0,11.277,.044],[1,11.533,.073],[2,11.792,.041]]){
   const port=(u,H,off=0)=>p(u,H,-.162-.105*(H-10)+off-.015*i);
   const a=11.926+i*.174,b=19.566-i*.195;
   tube(port(a,10.078),port(a,h),r,oxide,8);
   tube(port(a-r*.55,h),port(b,h),r,i===1?'#403b37':coal,8);
   tube(port(b,h),port(b,h,-.219),r,steel,8);
   for(const u of [13.211,16.039,18.744])tube(port(u-.071,h),port(u+.071,h),r+.031,'#75685b',8);
 }
 for(const u of [13.19,16.05,18.75]){
   beam(p(u,11.137,-.257),p(u,11.943,-.351),.231,.08,oxide);
   for(const h of [11.198,11.898])beam(p(u-.096,h,-.212-.114*(h-10)),p(u+.096,h,-.212-.114*(h-10)),.174,.056,steel);
 }
 for(const [cx,cz,H,dx,run,W,plate] of [
  [-22.32,27.0,14.76,-.709,7.312,3.792,'#66666a'],
  [-16.526,30.96,14.42,-.679,6.811,3.199,'#706e72']
 ]){
   const outer=W>3.5;
   const dz=Math.sqrt(1-dx*dx),k=.684,g=1/Math.hypot(1,k);
   const P=(u,t,h)=>[cx+dz*u+dx*t,h,cz-dx*u+dz*t];
   const S=(u,t,h=0)=>P(u,t+k*g*h,H-k*t+g*h);
   const rail=(u,a,b,h,w,d,col,cut=0)=>beam(S(u,a,h),S(u,b,h),w,d,col,cut);
   const cross=(a,b,t,h,w,d,col,cut=0)=>beam(S(a,t,h),S(b,t,h),w,d,col,cut);
   const shroud=(t,w)=>{
     const r=w/2;
     return [[-r+.158,0],[r-.159,0],[r+.023,-.233],[r+.217,-1.448],[r-.026,-1.79],
       [r-.312,-1.88],[-r+.312,-1.88],[-r+.012,-1.79],[-r-.203,-1.448],[-r-.02,-.233]]
       .map(([u,h])=>S(u,t,h));
   };
   // Concrete cradle follows the underside and runs into the rear riser.
   const toe=-1.999,heel=-run-.68;
   const seat=t=>H-k*t-1.878/g;
   const former=(t,w)=>[P(-w,t,seat(t)),P(w,t,seat(t)),P(w,t,10),P(-w,t,10)];
   next('concrete');
   rings([former(heel,W*.372),former(toe,W*.372)],'#868078');

   for(const side of [-1,1]){
    const u=side*W*.375;
    const [x,,z]=P(u,0,10),d=-(x+28.6)*s+(z-23.6)*c;
    const t=(back-d)/(-s*dx+c*dz);
    contact(P(u,Math.max(t+.3,heel+.02),10),P(u,heel,10));
   }
   contact(P(-W*.375,heel,10),P(W*.375,heel,10));
   next('metal');
   for(const side of [-1,1]){
    const u=side*W*.375;
    beam(P(u,heel,seat(heel)-.117),P(u,toe,seat(toe)-.117),.135,.221,metal);
    for(let j=0;j<4;j++){
      const t=heel+.246+j*1.62;
      beam(P(u,t,10.016),P(u,t,seat(t)-.16),.098,.17,'#635b50');
    }
   }
   rings([shroud(-run,.906*W),shroud(-run+.452,W*.974),shroud(-.452,W),shroud(-.067,W*.974),shroud(0,W*.939)],plate);
   // Set-in longitudinal grate and the sliding guide bars bolted on its cheeks.
   const a=-run+(outer?1.23:1.163),b=outer?-2.309:-2.082,f=W*(outer?.247:.215);
   const delta=outer?-.44:-.063;
   const track=(u,...v)=>rail(delta+u,...v);
   const saddle=(u,v,...args)=>cross(delta+u,delta+v,...args);
   track(0,a,b,.095,2*f+.38,.19,'#323134',.068);
   track(0,a+.195,b-.199,.203,2*f-.119,.051,'#202123');
   for(const e of [-1,1]){
    const u=e*f;
    track(u,a+.064,b-.061,.341,.321,.493,'#777578',.071);
    track(u-e*.044,a+.11,b-.111,.588,outer?.209:.166,.081,outer?'#979799':'#716e6f');
    tube(S(delta+u*.542,a+.123,.342),S(delta+u*.542,b-.124,.342),.127,outer?'#aaa8aa':'#3e3e43',10);
    tube(S(delta+u*.542,a+.174,.372),S(delta+u*.542,a+.384,.372),.169,metal,10);
    for(const t of [a+.3,b-.251]){
      saddle(u-.175,u+.175,t,.322,.213,.41,'#46464a',.05);
      saddle(u-.114,u+.114,t,.553,.097,.11,'#888782',.039);
    }

   }
   for(let j=0;j<9;j++){
      const t=a+.366+(b-a-.74)*j/8;
      saddle(-f+.208,f-.208,t,.244,.135,.098,j%3===0?'#474647':'#333335');
   }
   saddle(-f-.173,f+.173,a+.021,.271,.367,.431,outer?steel:silver,.072);
   if(outer){
    track(-.012,a-.85,a+.06,.105,1.09,.232,'#777579',.086);
    track(.586,a-.754,b+.21,.243,.305,.471,'#999799',.087);
    track(.598,a-.58,b+.02,.49,.143,.043,'#939296');
   }
   saddle(-f-.258,f+.258,b-.008,.264,.399,.509,'#636065',.061);
   saddle(-f-.224,f+.224,b+.093,.52,.214,.106,'#8e8d8e',.033);
   rail(-.436,-1.365,-.631,.0255,1.018,.051,metal);
   rail(-.436,-1.333,-.663,.063,.964,.031,outer?'#616064':'#67666b');
   for(const u of [-.822,-.062])cross(u-.049,u+.049,-1.245,.095,.083,.065,silver);
   const lug=(u,t)=>tube(S(u,t,.062),S(u,t,.171),.072,steel,6);
   for(const u of [-.752,.147]){
    rail(u,-.415,-.048,.053,.229,.106,'#747276',.023);
    lug(u,-.196);
   }
   // Outside elbow lands on the actual battered face, not the inclined
   // shroud. Section rings follow the two tangency arcs over the coping.
   const ux=outer?-.064:.306,hose=outer?.243:.216,returns=outer?12.233:12.242;
   const portHeight=-.948,T0=k*g*portHeight,y0=H+g*portHeight;
   const [x0,,z0]=P(ux,0,0),u0=(x0+28.6)*c+(z0-23.6)*s,v0=-(x0+28.6)*s+(z0-23.6)*c;
   const du=dx*c+dz*s,dv=dz*c-dx*s;
   const [u1,v1]=stations[outer?3:8],[u2,v2]=stations[outer?4:9];
   const slope=(v2-v1)/(u2-u1);
   const endT=(v1+(u0-u1)*slope-.128*(returns-10)-v0)/(dv-du*slope);
   const R=.419,D=outer?.374:.329;
   const t1=outer?-.021:.117,y1=y0-k*(t1-T0);
   const t2=t1+R*(1-k*g),y2=y1-R*g;
   const plan=[[T0-.007,y0+.007*k,Math.atan(k)]];
   for(let j=0;j<=4;j++){
    const a=Math.atan(k)+(.5*Math.PI-Math.atan(k))*j/4;
    plan.push([t1+R*(Math.sin(a)-k*g),y1+R*(Math.cos(a)-g),a]);
   }
   for(let j=0;j<=6;j++){
    const a=.5*Math.PI*(1+j/6);
    plan.push([t2+D*(Math.sin(a)-1),returns+D*(1+Math.cos(a)),a]);
   }
   plan.push([endT+.036,returns,Math.PI]);
   rings(plan.map(([t,y,angle])=>Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6,r=hose*Math.sin(a);
    return P(ux+hose*Math.cos(a),t-r*Math.sin(angle),y-r*Math.cos(angle));
   })),outer?'#68696c':'#5b5d60');
   const throat=(a,b,r,color)=>tube(S(ux,a,portHeight),S(ux,b,portHeight),r,color,12);
   throat(-.014,.099,.489,'#333339');
   throat(.092,.191,.382,'#726f6e');
   throat(.186,.246,.312,'#858586');
   const collar=(h,z,r,color)=>tube(P(ux,t2,h),P(ux,t2,z),r,color,12);
   const yc=(y2+returns+D)*.5;
   collar(yc-.104,yc+.106,hose+.079,metal);
   collar(yc-.087,yc-.039,hose+.091,silver);
   collar(yc+.078,yc+.12,hose+.071,steel);
   const center=u0+endT*du,vs=v1+(center-u1)*slope;
   // Back ring follows both the slope and the batter of its own wall.
   const boss=(r,y)=>Array.from({length:12},(_,i)=>{
     const a=i*Math.PI/6,u=center+r*Math.cos(a);
     return face(u,vs+(u-center)*slope+y,returns-r*Math.sin(a));
   });
   rings([boss(.386,-.005),boss(.386,.098),boss(.332,.157)],metal);
   for(let n=0;n<6;n++){
     const a=n*Math.PI/3,u=center+.326*Math.cos(a),h=returns+.326*Math.sin(a),v=vs+(u-center)*slope;
     tube(face(u,v+.119,h),face(u,v+.19,h),.041,silver,6);
   }
 }
}
