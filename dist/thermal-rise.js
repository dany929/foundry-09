// The high thermal stack and its detached low gatehouse. Setbacks on the
// west face are real stepped volumes. The four sloping thrust shoes use a
// shared section swept to the clear distance between the corner returns.
import {surveyBox} from './north-estate.js';
export const stackSurvey={x:126.361,z:-66.613,yaw:.0610};
export const gateSurvey={x:129.747,z:-47.611,yaw:.064};
export function thermalRise(hw) {
 const {box,pipe,T,g,instance,compact}=hw;
 const chalk=0xbcb8b0, backing=0x969390,linings=0x777475,sole=0x6e6d70;
 const seal=0x3b3f46,glass=0x464d59,bar=0x696765,mullion=0x59585a;
 const flint=0xb1aba5,frost=0xd8d9db,snow=0xe9e9ec,oxide=0x8a6558;
 const pitch=1.249;
 function plate(grid){
   const C=Math.cos(grid.yaw),S=Math.sin(grid.yaw);
   const P=(u,v)=>[grid.x+C*u+S*v,grid.z+C*v-S*u];
   const B=(x,y,z,w,h,d,t,drift=.060,cells=0)=>{
     if(!(w>0&&h>0&&d>0))throw Error('Zero thermal plate');
     const [X,Z]=P(x,z);if(y-h*.5<.001)hw.deposition?.stamp(X,Z,w,d,grid.yaw);(cells&&hw.ribbon||box)(X,y,Z,w,h,d,t,grid.yaw,0,0,drift,cells);
   };
   const term=(l,r,b,f,bottom,top,t)=>B(.5*(l+r),.5*(bottom+top),.5*(b+f),r-l,top-bottom,f-b,t);
   const PIP=(x,y,z,r,h,t)=>{const [X,Z]=P(x,z);pipe(X,y,Z,r,h,t)};
   const block=(l,r,b,f,h)=>surveyBox(hw,grid.x,grid.z,grid.yaw,(l+r)/2,(b+f)/2,r-l,f-b,-.02,h);
   function wing(x0,x1,z0,z1,h,color,metal=linings){
     const pl=(b,t,c)=>term(x0,x1,z0,z1,b,t,c);
     pl(0,1.02,metal);pl(1.02,h-.22,color);pl(h-.22,h-.117,backing);pl(h-.117,h,frost);
     block(x0-.11,x1+.11,z0-.11,z1+.11,h);
     return {x0,x1,z0,z1,h}
   }
   function wall(x,direction){
     const side=direction==='w'||direction==='e',s=direction==='w'||direction==='n'?-1:1;
     function depth(l,r,b,t,u,v,col,noise,cells){
        const y=(b+t)*.5,h=t-b,p=(l+r)*.5,w=r-l,z=x+s*.5*(u+v),d=v-u;
        if(side)B(z,y,p,d,h,w,col,noise,cells);else B(p,y,z,w,h,d,col,noise,cells);
     }
     function clip(l,r,h,d){
        const a=Math.min(x,x+s*d),b=Math.max(x,x+s*d);
        if(side)block(a,b,l,r,h);else block(l,r,a,b,h);
     }
     // A glass/vent run occupies the gap between two continuous landings.
     function lights(l,r,base,n,step,d,count,tint){
       const high=base+step*(n-1),width=r-l;
       for(let j=0;j<n;j++){
         const h=base+j*step,u=h-d*.5,v=h+d*.5;
         depth(l,r,u,v,0,.038,tint,.12,count);
         depth(l,r,u-.068,u,0,.127,backing);
         if(!compact){
           depth(l,r,v,v+.031,0,.067,bar);
           for(let k=1;k<count;k++){
             const a=l+width*k/count;
             depth(a-.026,a+.026,u,v,.038,.066,mullion);
           }
         }
       }
       depth(l-.101,l,base-.5*d-.068,high+.5*d+.031,0,.145,flint);
       depth(r,r+.101,base-.5*d-.068,high+.5*d+.031,0,.145,flint);
     }
     function pylon(l,r,t,d,col=backing){
       depth(l,r,0,.966,0,d+.087,sole);
       depth(l,r,.966,t-.079,0,d,col);
       depth(l,r,t-.079,t,0,d+.027,snow);
       clip(l,r,t,d+.087);
     }
     function door(mid,width=1.61){
       const l=mid-width*.5,r=l+width;
       const [X,Z]=side?P(x+s*.86,mid):P(mid,x+s*.86);
       hw.deposition?.stamp(X,Z,side?2.54:width+.37,side?width+.37:2.54,grid.yaw,true);
       depth(l,r,0,2.411,0,.066,0x504e50);
       for(const h of [-1,1]){
         const x=mid+h*width*.242;
         depth(x-width*.234,x+width*.234,.035,2.325,.066,.091,0x646164);
         depth(x-width*.145,x+width*.145,1.644,2.117,.091,.115,seal);
         if(!compact)depth(mid+h*.085-.026,mid+h*.085+.026,.917,1.133,.091,.187,flint);
       }
       depth(l-.109,r+.109,2.411,2.539,0,.571,linings);
       depth(l-.109,r+.109,2.539,2.60,0,.529,frost);
       // Shoulder hinges are inlaid into the leaf, a paired sliding
       // channel and rubber boot take the load at each side. Keep the
       // compact proxy and physical no-go area identical.
       if(!compact){
         for(const sign of [-1,1]){
           const u=mid+sign*width*.438;
           for(const y of [.317,1.465,2.105]){
             depth(u-.021,u+.021,y-.056,y+.056,.091,.113,0x414042);
             depth(u-.024,u+.024,y-.021,y+.021,.113,.127,0x797472);
           }
           const q=mid+sign*width*.242;
           depth(q-width*.154,q+width*.154,1.616,1.644,.091,.137,linings);
           depth(q-width*.154,q+width*.154,2.117,2.136,.091,.131,seal);
           depth(q-width*.208,q+width*.208,.055,.229,.091,.101,0x807c78);
           const e=mid+sign*(width*.5-.0105);
           depth(e-.0105,e+.0105,.026,2.395,.066,.139,0x797575);
         }
         depth(mid-.339,mid+.339,2.418,2.493,.571,.598,0x554d4a);
         depth(mid-.301,mid+.301,2.43,2.467,.598,.603,0xeac9a6);
       }
       clip(l,r,2.411,.187);
     }
     function formwork(l,r,start,limit,pitch,col){
       for(let h=start;h<limit-.1;h+=pitch)depth(l,r,h-.017,h+.017,0,.014,col);
     }
     return {depth,clip,lights,pylon,door,formwork};
   }
   return {P,B,term,PIP,block,wing,wall}
 }
 // One reusable right-handed convex section. The top node and foot
 // have a small level seat to keep compression off the inclined skin.
 function stock(){
   const g=new T.BufferGeometry();
   const points=[],tri=[];
   const ring=[[0,0],[0,1],[-.13,1],[-1,.56],[-1,0]];
   function P(k,z){return [ring[k][0],ring[k][1],z]}
   const put=(...q)=>{const i=points.length/3;for(const p of q)points.push(...p);
     for(let k=1;k<q.length-1;k++)tri.push(i,i+k,i+k+1)};
   for(let k=0;k<ring.length;k++){
     const l=(k+1)%ring.length;
     put(P(k,-.5),P(l,-.5),P(l,.5),P(k,.5));
   }
   put(...ring.map((q,i)=>P(i,.5)));
   put(...ring.map((q,i)=>P(i,-.5)).reverse());
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));
   const tex=new Float32Array(points.length/3*2);
   g.setAttribute('uv',new T.BufferAttribute(tex,2));g.setIndex(tri);g.computeVertexNormals();
   g.userData.shoe=ring;
   return g;
 }
 const shoe=stock();
 const a=plate(stackSurvey);
 const {P,term,wing,wall,PIP}=a;
 const zBack=-23.215,h=40.79;
 const edges=[[-6.21,-3.628,-17.276],[-3.628,-2.043,-12.517],[-2.043,-1.464,-8.611],[-1.464,0,-4.094],[0,3.693,0],[3.693,7.065,1.601],[7.065,10.73,1.601]];
 // Keep the two flanks staggered at the foot but the top deck level.
 const lands=edges.map(([l,r,z],i)=>wing(l,r,zBack,z,h,i===4?0xada8a4:i===6?0xb7b5b1:i===5?0xbcbab7:i<2?0x535055:i===2?0x605e63:0x757170));
 for(let i=0;i<lands.length;i++){
   const {x0:l,x1:r,z1:f}=lands[i],m=(l+r)/2;
   const flank=wall(l,'w'),face=wall(f,'s'),rear=wall(zBack,'n');
   const b=i?lands[i-1].z1:zBack;
   const d=f-b;
   if(d>2){
     const height=8.51-.142*i,width=1.77+.111*i;
     const z0=b+.721,z1=f-.232;
     for(const [t,boost] of [[z0+.301,0],[z1-.301,.176]]){
       const w=.602, [x,z]=P(l,t);
       g.position.set(x,0,z);g.rotation.set(0,stackSurvey.yaw,0);
       g.scale.set(width,height+boost,w);
       const [X,Z]=P(l-width*.5,t);
       hw.deposition?.stamp(X,Z,width,w,stackSurvey.yaw);
       instance(shoe,i===4?0x848082:i<2?0x58585e:0x6a6667,.07);
       a.block(l-width,l,t-.5*w,t+.5*w,height+boost);
     }
     if(z1-z0>1.279){
       const min=z0+.602,max=z1-.602;
       flank.depth(min,max,0,3.515,0,width-.115,0x58565c);
       flank.depth(min,max,3.515,3.682,0,width-.115,backing);
       flank.depth(min,max,3.682,3.771,0,width-.132,frost);
       // A removable service panel sits below each condenser's sill.
       // The back panel retreats between two inclined structural cheeks.
       if(!compact){
         const c=.5*(min+max),w=.39*(max-min),u=width-.115;
         flank.depth(c-w,c+w,.257,3.113,u,u+.013,0x504f50);
         for(const side of [-1,1]){
          const t=c+side*(w-.024);
          flank.depth(t-.016,t+.016,.257,3.113,u+.013,u+.042,0x72706f);
         }
         for(const y of [.299,1.793,3.05]){
           flank.depth(c-w+.05,c+w-.05,y-.027,y+.027,u+.013,u+.038,0x635e5d);
         }
         for(let j=0;j<7;j++){
           const y=2.459+j*.079;
           flank.depth(c-w+.077,c+w-.077,y,y+.033,u+.013,u+.059,0x444241);
         }
       }
       flank.clip(min,max,3.771,width-.056);
       flank.depth(min,max,3.771,height-.214,0,.107,0x55545a);
     }
     flank.lights(b+.375,f-.359,9.146,25,pitch,.577,3,i===4?0x52515b:0x2b2d33);
     flank.depth(f-.169,f-.083,height+.27,h-.694,0,.077,0x635e5c);
     flank.depth(b+.136,b+.207,.939,h-.443,0,.067,linings);
     flank.clip(b+.136,b+.207,h-.443,.067);
   }
   if(i===5){
     face.lights(l+.268,r-.27,1.68,31,pitch,.581,3,0x4c515a);
     face.pylon(l+.018,l+.127,h+.235,.194,0xbab9b7);
     face.pylon(r-.134,r-.022,h+.235,.193,0xc8c9c8);
   }else{
     if(i===4||i===6){
       face.formwork(l+.01,r-.01,3.117,h,6.248,0x888480);
       if(i===4)face.depth(m-.017,m+.017,.21,3.10,0,.016,0x837d79);
       if(!compact)for(let j=0;j<6;j++){
         const y=3.141+j*6.248;
         face.depth(m-.021,m+.021,y,y+6.198,0,.016,0x847f7d);
         if(i===4&&j%2===1)face.depth(m+.112,m+.145,y+.077,y+2.653,.0,.012,oxide);
       }
       if(i===6)face.door(m,1.676);
     }else{
       face.formwork(l+.012,r-.014,1.04,h-.1,3.12,i%2?0x626365:0x6c6e73);
     }
   }
   if(r-l>.9)rear.lights(l+.186,r-.186,2.037,15,2.518,.812,Math.max(1,Math.round((r-l)/1.17)),glass);
 }
 const e=wall(10.73,'e');
 for(let i=0;i<4;i++){
   const c=-22.671+5.983*i;
   e.lights(c+.2,c+5.496,3.68,15,2.502,.823,4,glass);
 }
 e.door(-13.92);
 const roof=(x,z,sx,sz,hatch,tint)=>{
    term(x-sx*.5,x+sx*.5,z-sz*.5,z+sz*.5,h,h+.239,linings);
    term(x-sx*.5+.068,x+sx*.5-.068,z-sz*.5+.07,z+sz*.5-.07,h+.239,h+hatch-.051,tint);
    term(x-sx*.5,x+sx*.5,z-sz*.5,z+sz*.5,h+hatch-.051,h+hatch,frost);
 };
 roof(1.773,-14.886,6.47,5.402,2.671,0x8a8882);
 roof(4.593,-4.465,3.145,3.767,1.128,0x7a7571);
 for(const x of [7.92,9.246])for(const z of [-13.73,-15.021,-16.12]){
   PIP(x,h+.366,z,.477,.732,bar);PIP(x,h+.807,z,.51,.15,backing);PIP(x,h+.899,z,.444,.034,seal);
 }
 PIP(2.365,h+3.928,-13.17,.09,2.514,0x716967);
 PIP(2.365,h+6.292,-13.17,.044,2.214,linings);
 // Eastern low service court. The loading entrance is recessed along
 // the real street and the folded facade wraps the filter bay above it.
 const b=plate(gateSurvey),top=10.071;
 b.wing(0,7.916,-6.627,0,top,0x8c8b8e);
 b.wing(1.204,7.916,0,6.486,top,0x949699);
 b.wing(2.61,7.916,6.486,8.942,top,0xbdb7ac);
 b.wall(0,'w').lights(-6.357,-.288,1.86,7,1.169,.519,5,0x424653);
 b.wall(0,'s').depth(.03,1.17,1.11,9.764,0,.066,0x514e50);
 const w=b.wall(1.204,'w');
 w.lights(.324,6.127,3.083,6,1.174,.47,5,0x454450);
 w.door(3.118);
 b.wall(6.486,'s').depth(1.298,2.57,.873,9.878,0,.044,0x5f5957);
 b.wall(2.61,'w').lights(6.734,8.671,1.711,7,1.163,.482,2,0x48484c);
 const f=b.wall(8.942,'s');
 f.door(6.514);
 f.formwork(2.642,7.772,3.113,top-.12,2.37,0x858278);
 b.wall(-6.627,'n').lights(.412,7.551,1.78,7,1.172,.483,6,glass);
 b.wall(7.916,'e').lights(-6.398,8.677,1.772,7,1.171,.446,11,glass);
 function boxTop(t,x,z,w,d,h,H,vent=true){
   t.term(x,x+w,z,z+d,h,h+H,vent?0x777373:0x999594);
   t.term(x-.044,x+w+.044,z-.044,z+d+.044,h+H,h+H+.073,snow);
   if(vent)t.wall(z+d,'s').lights(x+.211,x+w-.252,h+.48,1,.5,.356,Math.max(2,Math.round(w)),seal);
 }
 boxTop(b,2.522,-4.461,2.741,2.752,top,1.36,true);
 boxTop(b,4.417,3.285,1.727,1.166,top,.879,false);
 // The horseshoe on the feeder spur has one blocked end, one canted
 // daylight face and an enclosed stair on its street leg.
 const c=plate({x:107.397,z:-16.915,yaw:.068});
 c.wing(0,5.319,-9.379,0,12.27,0x98958f);
 c.wing(5.319,6.097,-9.379,-.728,11.80,0x645d59);
 c.wing(6.097,11.748,-9.379,-.217,11.79,0x686462);
 c.wing(11.748,18.207,-9.379,7.449,11.84,0x5b595c);
 const west=c.wall(0,'w');
 west.pylon(-5.288,-4.817,12.389,.373,0x82807e);
 west.lights(-9.128,-5.503,1.514,9,1.256,.461,3,0x404049);
 west.lights(-4.576,-.316,1.528,9,1.253,.468,4,0x505059);
 const door=c.wall(0,'s');
 door.door(1.994);
 door.lights(.234,5.071,3.498,7,1.295,.448,4,0x3d4047);
 door.pylon(4.873,5.195,2.893,.183,0x757171);
 const recess=c.wall(-.217,'s');
 recess.lights(6.352,11.473,1.409,9,1.209,.477,4,0x252831);
 c.wall(11.748,'w').lights(.04,7.125,1.482,9,1.208,.448,5,0x22232a);
 const foot=c.wall(7.449,'s');
 foot.door(14.823);
 foot.lights(12.018,17.938,3.389,7,1.202,.497,5,0x262831);
 c.wall(18.207,'e').lights(-9.037,7.124,1.447,9,1.21,.49,12,0x2e3139);
 const back=c.wall(-9.379,'n');
 for(let j=0;j<3;j++){
   const l=.207+j*6.091;
   back.lights(l,l+5.54,3.609,7,1.204,.476,4,0x414048);
 }
 back.door(3.109);
 boxTop(c,1.626,-6.35,2.349,4.431,12.27,2.18,false);
 boxTop(c,7.163,-7.179,2.498,2.164,11.79,.887);
 boxTop(c,13.477,-4.55,3.474,2.917,11.84,.937);
 for(const x of [14.4,16.062])for(const z of [1.922,3.323,4.724]){
   c.PIP(x,12.104,z,.473,.528,bar);c.PIP(x,12.423,z,.517,.11,backing);c.PIP(x,12.495,z,.456,.034,seal);
 }
 // Set the narrow link back from the east carriageway: a walking edge
 // remains between the entrance hood and the ploughed wheel tracks.
 const d=plate({x:109.847,z:-1.533,yaw:.062});
 d.wing(0,1.067,-4.45,0,13.659,0x82817f);
 d.wing(1.067,2.289,-4.45,.48,13.152,0x5c5958);
 d.wing(2.289,12.117,-4.45,.925,13.401,0xa09c97);
 const front=d.wall(.925,'s');
 front.lights(2.612,11.819,3.147,9,1.218,.462,8,0x40414b);
 front.door(5.537);
 d.wall(0,'w').lights(-4.083,-.343,1.607,10,1.197,.458,3,0x373b43);
 d.wall(12.117,'e').lights(-4.195,.631,1.607,10,1.197,.458,4,0x45484e);
 d.wall(-4.45,'n').lights(.254,11.823,1.579,10,1.197,.467,9,0x41414a);
 boxTop(d,2.747,-3.866,2.221,4.168,13.401,2.96,false);
 boxTop(d,6.114,-2.373,4.474,2.641,13.401,.863);
}
