// Angled return banks at the eastern process chamber. Cross-sections lie
// normal to each carriage; the steel work drops into a measured cast shoe.
export function buildEastExchange({quad,tri,rings,conduit,beam,tube,collide,next,pigment}){
 const L=Math.hypot(14.6,12.4),e=14.6/L,s=12.4/L,p=(u,h,v)=>[14+e*u+s*v,h,36-s*u+e*v];
 const coal='#272a2d',metal='#515055',steel='#727071',silver='#989491',oxide='#625249',stone='#89837a',salt='#96938d';
 const H0=12.672,H1=13.038;
 const top=u=>H0+(H1-H0)*Math.min(1,Math.max(0,(u-7.427)/.947));
 const stations=[
  [1.155,-4.185,-5.41,'#c7c3bc'],[3.326,-3.671,-7.989,'#b8b2a6'],[3.852,-3.566,-8.742,'#dad4c7'],
  [5.848,-3.383,-8.873,'#b9ada0'],[7.427,-3.258,-8.885,'#b9b4a6'],
  [8.374,-2.819,-8.911,'#bdb4a2'],[9.371,-2.712,-8.939,'#b7afa4'],
  [11.93,-2.618,-8.903,'#ddd5ca'],[12.407,-2.546,-8.796,'#ece5d9'],
  [13.86,-2.442,-7.955,'#e3dace'],[15.94,-2.193,-6.644,'#cfc5b6'],
  [17.497,-2.461,-5.662,'#b8af9e']
 ];
 const face=(u,v,h)=>p(u,h,v-.102*(h-10));
 function contact(A,B,fine){
  const n=Math.ceil(Math.hypot(B[0]-A[0],B[2]-A[2])/(fine?.459:1.147));
  for(let i=0;i<n;i++){
   const x=A[0]+(B[0]-A[0])*(i+.5)/n,z=A[2]+(B[2]-A[2])*(i+.5)/n;
   const w=.08+Math.abs(B[0]-A[0])*.5/n,d=.08+Math.abs(B[2]-A[2])*.5/n;
   collide(x-w,z-d,x+w,z+d,9.99,H1);
  }
 }
 // Scuppers leave a dark narrow run at the lip and a pale tide line
 // at the bottom. Broad field is painted only beneath these real drains.
 const drains=[[3.93,.247,.82],[5.84,.178,.86],[7.307,.266,.63],
  [9.678,.148,.52],[11.602,.139,.56],[13.591,.381,.78],[14.667,.145,.72],[15.594,.148,.64]];
 function weather(u,h){
   let k=(.859+.221*Math.min(1,(h-9.99)*2.01))*(1.13+.054*Math.sin(u*4.7+h)+.043*Math.cos(u*2.62-h*5));
   for(const [x,w,t] of drains){
    const q=(u-x+.022*Math.sin(h*2.18+x))/(w*(1+.26*Math.sin(4*h+x)));
    k*=1-.78*t*Math.exp(-q*q);
   }
   return k;
 }
 const segment=u=>Math.max(0,stations.findIndex(t=>t[0]>=u)-1);
 function wall(u,h,d=0){
   let i=segment(u);const [a,v]=stations[i],[b,w]=stations[i+1];
   return face(u,v+(w-v)*(u-a)/(b-a)+d,h);
 }
 next('concrete');
 for(let j=1;j<stations.length;j++){
   const [a,v,l,color]=stations[j-1],[b,w,m]=stations[j];
   const A=face(a,v,10),B=face(b,w,10),C=face(b,w,top(b)),D=face(a,v,top(a));
   const E=p(a,top(a),l),F=p(b,top(b),m),H=p(a,10,l),G=p(b,10,m);
   const N=Math.ceil((b-a)/.113);
   const sample=(i,z)=>{
     const t=i/N,u=a+(b-a)*t,h=10+(top(u)-10)*z;
     return [face(u,v+(w-v)*t,h),weather(u,h)];
   };
   for(let i=0;i<N;i++){
    let a1=sample(i,0),b1=sample(i+1,0);
    for(const z of [.098,.476,.781,1]){
      const c1=sample(i+1,z),d1=sample(i,z);
      quad(a1[0],b1[0],c1[0],d1[0],color);
      const colors=pigment();let k=colors.length-18;
      for(const [,f] of [a1,b1,c1,a1,c1,d1])for(let q=0;q<3;q++)colors[k++]*=f;
      a1=d1;b1=c1;
    }
   }
   quad(D,C,F,E,'#878279');quad(G,H,E,F,'#78726b');
   contact(A,B,true);contact(G,H,false);
   if(j===1){quad(H,A,D,E,stone);contact(H,A,false)}
   if(j===stations.length-1){quad(B,G,F,C,stone);contact(B,G,false)}
   beam(face(a,v+.038,10.127),face(b,w+.038,10.127),.12,.21,'#7f786d');
   beam(face(a,v+.033,top(a)-.079),face(b,w+.033,top(b)-.079),.129,.156,'#c8bdae');
   if(j>1)beam(wall(a,10.236,.011),wall(a,top(a)-.164,.011),.045,.045,'#675d54');
 }
 next('metal');
 for(const [u] of drains){
   const h=top(u)-.241;
   beam(wall(u-.165,h,.069),wall(u+.165,h,.069),.159,.112,metal);
   beam(wall(u-.116,h-.022,.149),wall(u+.116,h-.022,.149),.072,.057,coal);
 }
 // Heat return recirculation, folded in to avoid the inspection walk.
 for(const [i,h] of [[0,10.911],[1,11.113],[2,11.251]]){
   const r=i===1?.058:.037,off=.12+i*.01;
   const path=[[3.163-i*.167,10.04],[3.163-i*.167,h],[3.326,h],[3.852,h],
     [5.848,h],[7.137-i*.223,h],[7.137-i*.223,11.529+i*.132]];
   const pts=path.map(([u,y])=>wall(u,y,off));
   for(let j=1;j<pts.length;j++)tube(pts[j-1],pts[j],r,oxide,8);
   const [u,y]=path.at(-1);tube(pts.at(-1),wall(u,y,-.009),r+.016,metal,10);
 }
 for(const u of [3.771,5.596,6.347]){
   beam(wall(u,10.798,.058),wall(u,11.362,.058),.138,.106,metal);
   for(const h of [10.87,11.304])beam(wall(u-.046,h,.125),wall(u+.046,h,.125),.183,.048,steel);
 }
 // The outside thermal return crosses above the service lane. Its folded
 // hem and bearing seat are both measured from the supported section.
 const folded=(x,h,t)=>p(16.153+x+.207*t,h+.052*t,-5.207+t);
 const hood=(t)=>[[0,16.066],[1.356,17.299],[1.792,17.299],[1.834,15.57],
   [1.633,15.354],[.016,15.354],[-.065,15.489]].map(([x,h])=>folded(x,h,t));
 next('metal');
 rings([hood(0),hood(4.751)],'#acaaab');
 const foldedBox=(t,l,r,h,H)=>[folded(l,H,t),folded(r,H,t),folded(r,h,t),folded(l,h,t)];
 rings([0,4.751].map(t=>foldedBox(t,-.077,.039,15.884,15.985)),'#939194');
 rings([0,4.751].map(t=>foldedBox(t,-.096,.055,15.541,15.643)),'#343338');
 const post=t=>[folded(.059,15.354,t),folded(.733,15.354,t),
   folded(.733,H1-.052*t,t),folded(.059,H1-.052*t,t)];
 next('concrete');
 rings([post(.128),post(2.384)],'#81786b');
 const cheek=x=>[folded(x,15.354,2.384),folded(x,13.554,2.384),
   folded(x,15.024,4.672),folded(x,15.354,4.672)];
 next('metal');
 rings([cheek(.019),cheek(.646)],'#484745');
 for(const [cx,cz,H,dx,k,run,W,plate] of [
   [16.5196,31.1922,15.21,0.642,0.808,5.946,3.25,'#6a6a70'],
   [21.6585,28.4514,16.31,0.69,0.667,7.13,3.99,'#65656b']
 ]){
   const outer=W>3.60;
   const dz=Math.sqrt(1-dx*dx),g=1/Math.hypot(1,k);
   const P=(u,t,h)=>[cx+dz*u+dx*t,h,cz-dx*u+dz*t];
   const S=(u,t,h=0)=>P(u,t+k*g*h,H-k*t+g*h);
   const rail=(u,a,b,h,w,d,col,cut=0)=>beam(S(u,a,h),S(u,b,h),w,d,col,cut);
   const cross=(a,b,t,h,w,d,col,cut=0)=>beam(S(a,t,h),S(b,t,h),w,d,col,cut);
   const shroud=(t,w,flare=0)=>{
     const l=w/2+flare,r=flare>0?(outer?1.691:1.317):(t===-run?w/2:outer?1.388:1.193);
     return [[-l+.158,0],[r-.159,0],[r+.023,-.233],[r+.217,-1.448],[r-.026,-1.79],
       [r-.312,-1.88],[-l+.312,-1.88],[-l+.012,-1.79],[-l-(outer?.215:.311),-1.448],[-l-.02,-.233]]
       .map(([u,h])=>S(u,t,h));
   };
   const toe=outer?-2.57:-1.999,heel=-run-.68;
   const seat=t=>H-k*t-1.88/g;
   const base=outer?H1:H0;
   const former=(t,w)=>[P(-w,t,seat(t)),P(w,t,seat(t)),P(w,t,base),P(-w,t,base)];
   next('concrete');
   rings([former(heel,W*.367),former(toe,W*.367)],'#77736d');
   next('metal');
   for(const side of [-1,1]){
     const u=side*W*.367;
     beam(P(u,heel,seat(heel)-.154),P(u,toe,seat(toe)-.154),.135,.229,metal);
     for(let j=0;j<3;j++){
       const t=heel+.291+j*(toe-heel-.611)/2;
       beam(P(u,t,base+.005),P(u,t,seat(t)-.176),.105,.126,oxide);
     }
   }
   const wing=outer?.907:.183,join=outer?-3.247:-1.978;
   // Manganese skirts, rolled satin top and a bare folded edge. The
   // edge highlight responds to the sky; it is never an emissive strip.
   const shell=[shroud(-run,.906*W),shroud(-run+.435,W*(outer?.546:.704)),shroud(join-.128,W*(outer?.546:.704)),
     shroud(join+.124,W*(outer?.69:.777),wing),shroud(-.267,W*(outer?.69:.777),wing),shroud(-.069,W*(outer?.68:.743),wing),shroud(0,W*(outer?.663:.726),wing)];
   const colours=pigment();let offset=colours.length;
   rings(shell,plate);
   const panels=[outer?1.416:1.72,1.57,.67,.55,.49,.49,.48,.49,outer?.338:.441,1.83];
   for(let i=0;i<panels.length;i++){
     for(let j=1;j<shell.length;j++){
       const f=panels[i]*((j===1||j===shell.length-1)&&i===0?1.21:1);
       for(let k=0;k<18;k++)colours[offset++]*=f;
     }
     if(i>0&&i<panels.length-1)offset+=18;
   }
   // Carriage cover: a recessed longitudinal slot between raised polished guides.
   // Every transverse keeper is cut on a plane normal to the guide.
   const rack=(u,t,h,y,w,d,paint)=>{
     const railFace=q=>[S(u-w,q,h+d),S(u+w,q,h+d),S(u+w,q,h),S(u-w,q,h)];
     rings([railFace(t),railFace(y)],paint);
   };
   const a=-run+(outer?1.272:.703),b=outer?-1.737:-1.687,q=.261,r=outer?.658:.596;
   rack(q,a,0,b,r+.172,.104,'#2b2b31');
   rack(q,a+.165,.104,b-.16,r-.22,.017,'#1f2025');
   for(const j of [-1,1]){
     const u=q+j*r;
     rail(u,a+.09,b-.07,.272,.211,.42,'#515157',.049);
     rail(u-.03*j,a+.169,b-.136,.508,.104,.065,'#949395');
     tube(S(q+r*j*.528,a+.254,.266),S(q+r*j*.528,b-.192,.266),.116,'#78767a',10);
     rail(q+r*j*.528,a+.178,b-.182,.158,.202,.097,metal);
     for(const t of [a+.208,b-.241]){
       rack(u,t-.095,.103,t+.095,.195,.348,metal);
       rack(u,t-.046,.448,t+.046,.115,.109,silver);
     }
   }
   rack(q,a-.036,0,a+.16,r+.198,.425,'#76757a');
   rack(q,b-.176,0,b+.04,r+.241,.386,'#4a4b50');
   rack(q,b-.104,.386,b+.011,r+.224,.152,'#919094');
   rack(-.28,-1.154,0,-.562,.282,.053,'#5a595b');
   rack(-.28,-1.046,.052,-.644,.197,.042,'#777377');
   for(const u of [-.371,-.198])tube(S(u,-.843,.089),S(u,-.843,.141),.046,silver,6);
   // Rolled metal hem, cut short of both pressed shoulders.
   const rearWidth=W*(outer?.546:.704)*.5,frontWidth=W*(outer?.69:.777)*.5+wing;
   for(const [u,A,B] of [[-rearWidth+.156,-run+.473,join-.185],[-frontWidth+.156,join+.188,-.317]]){
     rail(u,A,B,.009,.081,.046,'#dad9d8',.015);
   }
   // Removable lower plate closes against the furnace shoe.
   const reveal=h=>toe-k*g*h+.075;
   const plateSection=(u)=>[S(u,reveal(-1.88),-1.88),S(u,-.045,-1.88),
     S(u,-.091,-2.28),S(u,-.196,-2.389),S(u,reveal(-2.389),-2.389)];
   rings([plateSection(outer?1.249:.941),plateSection(-frontWidth+.417)],'#414145');
   // Folded skirt bridges the small step between the narrow upper
   // carriage and the cold shoe, clear of the return risers behind it.
   const brace=t=>{
      const a=-rearWidth-(outer?.215:.311);
      const b=a-(outer?.436:.211);
      return [[a,-1.448],[b,-2.487],[b-.088,-2.487],[b-.160,-2.344],
         [a-.157,-1.448]].map(([u,h])=>S(u,t,h));
   };
   rings([brace(-run+1.056),brace(join-.173)],outer?'#47464c':'#505056');
   // Return elbow follows two circular tangencies to its wall flange.
   const ux=outer?.18:.231,hose=outer?.222:.188,returns=outer?12.566:12.125;
   const portHeight=-.948,T0=k*g*portHeight,y0=H+g*portHeight;
   const [x0,,z0]=P(ux,0,0),u0=(x0-14)*e-(z0-36)*s,v0=(x0-14)*s+(z0-36)*e;
   const du=dx*e-dz*s,dv=dz*e+dx*s;
   const ix=segment(u0-2.5*du);
   const [u1,v1]=stations[ix],[u2,v2]=stations[ix+1];
   const slope=(v2-v1)/(u2-u1);
   const endT=(v1+(u0-u1)*slope-.102*(returns-10)-v0)/(dv-du*slope);
   const R=.398,D=outer?.374:.329;
   const t1=outer?-.119:-.05,y1=y0-k*(t1-T0);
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
   conduit(plan.map(([t,y,angle])=>Array.from({length:12},(_,i)=>{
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
