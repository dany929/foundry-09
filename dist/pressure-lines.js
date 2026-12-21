// Two overhead loops share a physical datum with the court. Each straight
// run is partitioned into sleeves, not covered by coincident smaller pipes.
import {northSupplyEnd,southSupplyEnd,eastGrid} from './east-court.js';
export function pressureLines({T,g,tube,instance,box,beam,block,unit,compact}){
 const metal=0x52555d,plinth=0x868585,light=0xc0bdb5,ice=0xd9dce1;
 const zinc=0x595957,seal=0x34353b,number=0xc9a572, red=0x80463a;
 const pair=[-1,+1],theta=Math.PI/12,C=Math.cos(theta),S=Math.sin(theta);
 // Rotated survey blocks meet the cardinal lines at a 4.73° skew.
 // Cut one collar die in pipe-local space. Reuse it on all six joints.
 const angle=Math.tan(eastGrid.yaw)/.4,shoe=tube.clone();
 shoe.userData={scarf:angle};
 const POS=shoe.getAttribute('position'),N=shoe.getAttribute('normal');
 for(let i=0;i<POS.count;i++)if(POS.getY(i)>0){
   POS.setY(i,.5+angle*POS.getZ(i));
   if(N.getY(i)>.9){const m=1/Math.hypot(1,angle);N.setXYZ(i,0,m,-angle*m)}
 }
 const Vec=T.Vector3,R=new T.Matrix4().makeBasis(new Vec(0,-1,0),new Vec(0,0,-1),new Vec(1,0,0));
 function cut(axis,x,y,z,diam){
   const length=diam*.4;
   g.scale.set(diam,length,diam);
   if(axis===0){g.position.set(x-length*.5,y,z);g.rotation.set(0,0,-Math.PI*.5)}
   else{g.position.set(x,y,z+length*.5);g.quaternion.setFromRotationMatrix(R)}
   instance(shoe,zinc,.067);
   return axis===0?x-length:z+length;
 }
 function line(axis,fixed,y,begin,end,D,body,collars,top){
   const P=axis===0? x=>[x,y,fixed] : z=>[fixed,y,z];
   let cursor=begin;
   function span(to,diameter,color,cap=false){
     if(to-cursor<=1e-6)throw Error('Pressure-line order');
     beam(...P(cursor),...P(to),diameter,color);
     if(axis===0&&top&&!compact&&!cap){
        // The ice sits tangent to the north-facing upper facet of the
        // actual 12-sided jacket. It does not bridge any expansion joint.
        const m=(cursor+to)/2,L=to-cursor,r=.5*diameter,th=.039;
        if(L>.65)box(m,y+(r*C+.5*th)*C,fixed-(r*C+th*.5)*S,
          L-.074,th,2*r*S*.94,ice,0,0,-theta);
     }
     cursor=to;
   }
   for(const [a,b,repair] of collars){
     if(a>cursor)span(a,D,body);
     const d=D+(D>.60?.057:.067);
     if(repair){
       const worn=D>.6?.686:.551;
       span(a+.066,worn,0x61514a,true);span(b-.066,worn-.019,0x807a74);
       span(b,worn,0x61514a,true);
     }else if(!compact&&b-a>.105){
       span(a+.037,d,zinc,true);span(b-.037,d-.027,seal,true);span(b,d,zinc,true);
     }else span(b,d,zinc,true);
   }
   if(cursor<end)span(end,D,body);
   if(Math.abs(cursor-end)>.0001)throw Error('Pressure-line end stop');
 }
 // First exchange: the 3.40 m wide block stands at X=39.
 for(let j=0;j<3;j++){
   const y=6.99+(j===1?.13:0),z=-52.094+j*.694;
   const end=cut(0,northSupplyEnd(z),y,z,j===1?.689:.559);
   const collars=[[40.7,40.837]];
   for(let k=0;k<8;k++)collars.push([43.1+k*6,43.214+k*6]);

   collars.push([55.91,56.59,true],[76.95,77.81,true]);
   collars.sort((a,b)=>a[0]-b[0]);
   line(0,z,y,40.7,end,j===1?.636:.50,j===1?0xa8a6a0:0x777576,collars,true);
 }
 for(const x of [52.1,71.4,81.65]){
   // Load shoes cover the historic 20 and 82 mm free spans. Stagger
   // the two bracing planes so one member need not pass through another.
   for(const s of pair){
     const z=-51.4+s*1.08;
     box(x,3.804,z,.31,5.048,.29,plinth);
     box(x,.64,z,.56,1.28,.59,0x97938c);
     const q=x+s*.3285;
     beam(q,1.58,-51.4+s*1.08,q,6.158,-51.4-s*1.08,.127,zinc,unit);
     for(const [zz,h] of [[z,1.58],[-51.4-s*1.08,6.158]])
        box(x+s*.210,h,zz,.11,.229,.202,metal);
     block(x,z,.56,.59,-1,7);
   }
   box(x,6.488,-51.4,.59,.32,3.1,metal);
   for(let j=0;j<3;j++){
      const z=-52.094+j*.694,t=j===1?6.802:6.740;
      box(x,.5*(6.648+t),z,.433,t-6.648,j===1?.439:.35,seal);
   }
 }
 // The downstream box is a sealed transverse manifold at the cut-out in
 // the actual west wall. The cover, fascia and each lateral touch a seat.
 box(108.192,8.239,-4.022,.616,1.934,2.516,0x726f6c);
 box(108.122,9.25,-4.022,.756,.088,2.516,ice);
 for(const s of pair)box(107.848,8.239,-4.022+s*1.184,.072,1.934,.109,metal);
 for(let i=0;i<3;i++){
    const x=97.7+i*.65,h=8.05+(i%2)*.13,bend=-3.3-.722*i;
    const paint=i===1?red:0x797b80;
    const b=cut(1,x,h,southSupplyEnd(x),.537),joints=[-33.74,-27.75,-19,-8,-5.926].map(z=>[z,z+.14]);
    line(1,x,h,b,bend-.283,.47,paint,joints,false);
    line(0,bend,h,x+.283,107.884,.47,paint,[[x+.84,x+.99],[106.84,107.05],[107.729,107.884]],false);
    box(x,h,bend,.566,.566,.566,paint);
    box(x,h+.317,bend,.411,.068,.411,zinc);
    box(x,h+.374,bend,.34,.046,.34,ice);
    if(!compact)box(x-.29,h,bend,.014,.183,.28,i===1?number:zinc);
 }
 for(const z of [-35.4,-21.9,-11.4,-5.3]){
    for(const s of pair){
      box(98.38+s*1.19,3.73,z,.19,7.46,.21,metal);
      block(98.38+s*1.19,z,.23,.24,0,8);
    }
    box(98.38,7.58,z,3.2,.24,.47,light);
    for(let i=0;i<3;i++){
       const t=8.05+(i%2)*.13-.235;
       box(97.7+i*.65,.5*(t+7.70),z,.329,t-7.70,.314,seal);
    }
 }
}

