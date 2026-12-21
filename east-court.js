// The east compressor court. One survey grid rotates all nine real solids,
// their repeating bays, truss sockets and walk obstacles. No photographic
// elevation or billboards. All members use existing district batches.
import {surveyBox} from './north-estate.js';

const x0=104,z0=-50,yaw=.0825,c=Math.cos(yaw),s=Math.sin(yaw);
export const eastGrid={x0,z0,yaw};
// Terminations on the machine-side face of two expansion sleeves, in world
// metres. A round pipe's end sits on the scarf-cut face of its fixed socket.
export const northSupplyEnd=z=>x0+(-10.748+s*(z-z0))/c;
export const southSupplyEnd=x=>z0+(10.099-s*(x-x0))/c;

export function eastCourt(hardware){
 const {box,pipe,compact}=hardware;
 const chalk=0xc2bcb3,concrete=0x9c9995,shadow=0x767275,opening=0x373d45,snow=0xe4e4e6;
 const sleeve=0x615f60,skin=0xaba89e,stone=0xb7b3af,steel=0x484951,bronze=0x827469,iron=0x656263;
 const dark=0x32373f,clear=0xadb2b3,felt=0x797877;
 function B(x,y,z,w,h,d,col,amount=.056,cells=0){
   if(w>0&&h>0&&d>0)(cells&&hardware.ribbon||box)(x0+c*x+s*z,y,z0-s*x+c*z,w,h,d,col,yaw,0,0,amount,cells);
 }
 const P=(x,y,z,r,h,col)=>pipe(x0+c*x+s*z,y,z0-s*x+c*z,r,h,col);
 function fence(l,r,b,f,low,top){
   surveyBox(hardware,x0,z0,yaw,(l+r)/2,(b+f)/2,r-l,f-b,low,top);
 }
 function unit(l,r,b,f,h,col,finish=0xd7d8db){
   const a={l,r,b,f,h},d=f-b,w=r-l,x=.5*(l+r),z=.5*(b+f);
   B(x,.602,z,w,1.204,d,0x818082);
   B(x,.5*(1.204+h-.088),z,w,h-.088-1.204,d,col);
   B(x,h-.044,z,w-.224,.088,d-.224,finish);
   for(const sign of [-1,1]){
     B(x+sign*(w*.5-.056),h+.009,z,.112,.194,d,concrete);
     B(x,h+.009,z+sign*(d*.5-.056),w-.224,.194,.112,concrete);
     if(!compact) {
       B(x+sign*(w*.5-.056),h+.129,z,.112,.046,d,snow);
       B(x,h+.129,z+sign*(d*.5-.056),w-.224,.046,.112,snow);
     }
   }
   fence(l-.183,r+.183,b-.183,f+.183,-.08,h+.152);
   return a;
 }
 // Service kiosk, plenum and prominent half-caps are different by bay.
 function intake(a,x,z,w,d,h,k){
   const y=a.h;
   B(x,y+.086,z,w+.24,.172,d+.28,iron);
   B(x,y+.172+.5*h,z,w,h,d,shadow);
   B(x,y+.235+h,z,w+.125,.126,d+.155,0xbcbfc5);
   B(x,y+.323+h,z,w-.12,.05,d-.19,snow);
   B(x,y+.172+.5*h,z+.5*d+.02,w-.27,h*.71,.04,opening);
   if(compact)return;
   for(let j=-1;j<=1;j++)B(x,y+.172+(.5+.224*j)*h,z+.5*d+.065,w-.27,.031,.05,iron);
   if(k===1||k===2){
     const n=k===1?2:3;
     for(let j=0;j<n;j++){
       const cx=x+(j-(n-1)*.5)*(w-.35)/n;
       P(cx,y+.348+h+.041,z,.31,.082,steel);
       P(cx,y+.348+h+.103,z,.16,.042,sleeve);
     }
   }
 }
 function manifold(a,x,z,w,d,count){
   const y=a.h;
   B(x,y+.109,z,w,.218,d,0xa8a8a9);
   B(x,y+.299,z,w-.087,.162,d-.194,opening);
   if(!compact)for(let j=0;j<count;j++){
      const q=x+((j+.5)/count-.5)*(w-.15);
      B(q,y+.537,z,.121,.314,d-.228,sleeve);
      B(q,y+.735,z,.121,.082,d-.228,stone);
   }
 }
 // An elevation uses the same dimensions as its support. Coordinates along
 // a wall are X on an end and Z on a flank. Positive "out" always leaves it.
 function face(a,dir){
   const side=dir==='w'||dir==='e',sign=dir==='w'||dir==='n'?-1:1;
   const plane=dir==='s'?a.f:dir==='n'?a.b:dir==='w'?a.l:a.r;
   const min=side?a.b:a.l,max=side?a.f:a.r;
   function slab(l,r,y0,y1,out,inset,col,amount=.045,cells=0){
     const m=.5*(l+r),y=.5*(y0+y1),w=r-l,h=y1-y0,p=plane+sign*(out+inset)*.5,d=inset-out;
     if(side)B(p,y,m,d,h,w,col,amount,cells);else B(m,y,p,w,h,d,col,amount,cells);
   }
   function contact(l,r,step,h){
     const p=plane+step*sign;
     if(side)fence(Math.min(plane,p),Math.max(plane,p),l,r,-.08,h);
     else fence(l,r,Math.min(plane,p),Math.max(plane,p),-.08,h);
   }
   function band(l,r,levels,start,pitch,gap=0.466,glass=opening){
     for(let j=0;j<levels;j++){
        const h=start+j*pitch;
        const n=Math.max(1,Math.round((r-l)/1.30));
        slab(l,r,h-gap*.5,h+gap*.5,0,.035,glass,.138,n);
        slab(l,r,h-gap*.5-.058,h-gap*.5,0,.127,0x89878a);
        if(!compact){
          for(let k=1;k<n;k++){
            const u=l+(r-l)*k/n;
            slab(u-.021,u+.021,h-gap*.5,h+gap*.5,.035,.061,steel);
          }
        }
     }
   }
   function pier(l,r,depth,cap=a.h+.28,color=stone){
      const pad=Math.min(.062,(r-l)*.15);
      slab(l,r,0,1.02,0,depth+.127,shadow);
      slab(l,r,1.02,cap-.091,0,depth,color,.061);
      slab(l,r,cap-.091,cap,0,depth+.037,snow);
      if(!compact&&depth>.34){
        slab(l+pad,l+2*pad,1.02,cap-.091,depth,depth+.047,sleeve);
        slab(l+2*pad,r-pad,2.06,2.15,depth,depth+.052,skin);
      }
      contact(l,r,depth+.127,cap);
   }
   function door(x,w,tall){
      const t=tall?2.754:2.178;
      slab(x-w*.5,x+w*.5,0,t,0,.077,0x464850);
      slab(x-w*.5+.1,x+w*.5-.1,.052,t-.11,.077,.125,sleeve);
      slab(x-w*.5-.1,x+w*.5+.1,t,t+.174,0,.443,iron);
      if(!compact){
        slab(x-w*.5+.17,x+w*.5-.17,t-.58,t-.20,.125,.14,dark);
        slab(x+.14,x+.221,.930,1.073,.125,.173,bronze);
        slab(x-.29,x+.29,t,t+.039,.443,.469,0xc4ab81);
      }
   }
   return {slab,contact,band,pier,door,min,max};
 }
 function pack(a,levels=7){
   // Engineered cheeks sit between the four narrow stacks of heat louvers.
   const wall=face(a,'w'),step=(a.f-a.b-.738)/4;
   for(let i=0;i<=4;i++){
      const u=a.b+.369+step*i;
      wall.pier(u-.346,u+.346,.712,a.h+.13,i===2?skin:stone);
      if(i<4)wall.band(u+.374,u+step-.374,levels,1.91,1.175,.497);
   }
   const f=face(a,'s'),m=(a.l+a.r)*.5;
   f.pier(a.l+.104,a.l+.361,.23,a.h+.07);
   f.pier(a.r-.36,a.r-.101,.23,a.h+.07);
   f.band(a.l+.39,a.r-.38,levels-1,3.034,1.173,.481);
   f.door(m,1.68,false);
   for(const q of [-1,1]){
     const x=m+q*2.137;
     f.slab(x-.222,x+.222,.291,2.707,0,.127,0x7c7e83);
   }
   face(a,'n').band(a.l+.41,a.r-.41,levels-1,2.004,1.213);
   face(a,'e').band(a.b+.88,a.f-.76,4,2.576,1.614,.598);
 }
 const rear=unit(-11.215,-4.041,-29.653,-17.067,10.623,0x98989b);
 const yard=unit(3.46,11.766,-29.381,-20.792,9.47,0x797676,0xb7b6b7);
 pack(rear);pack(yard,6);
 intake(rear,-7.705,-26.412,2.467,2.420,1.086,0);
 intake(rear,-6.837,-20.572,2.682,2.218,1.5,2);
 manifold(yard,7.687,-25.442,4.46,2.9,5);
 const west=unit(-9.34,-3.814,-11.527,9.56,12.544,0x818182,0xd7d7da);
 const north=unit(-3.814,5.117,-12.788,-6.482,11.42,0x848489,0xc1c2c3);
 const turn=unit(5.117,12.142,-8.195,-3.521,14.306,0xb4b0ad);
 const east=unit(8.161,13.44,-3.521,4.30,12.471,0x88898a);
 const core=unit(-3.814,-1.63,4.30,10.194,13.326,0xbab6b4);
 const front=unit(-1.63,10.259,4.30,9.614,12.477,0xc7c5c1);
 const end=unit(10.259,15.018,4.30,10.032,13.304,0xbfbcb8);
 const side=face(west,'w');
 // Between two of the seven piers the transfer from the furnace crosses
 // a closed manifold. This deliberately has no window behind pipework.
 const jambs=[-11.074,-7.12,-4.219,-.637,2.477,5.881,9.117];
 for(let j=0;j<jambs.length;j++){
   const q=jambs[j];
   side.pier(q-.383,q+.383,j===0||j===6?1.177:.836,west.h+.117,0x93908f);
   if(j&&j!==3)side.band(jambs[j-1]+.411,q-.411,8,2.112,1.264,.559);
 }
 side.slab(-3.741,-1.053,5.858,8.181,0,1.408,0x736d69);
 side.slab(-3.741,-1.053,8.181,8.278,0,1.408,stone);
 side.door(-2.417,1.76,false);
 const ws=face(west,'s');
 ws.pier(-9.129,-8.85,.143,west.h+.18);
 ws.pier(-4.38,-4.088,.177,west.h+.197);
 ws.band(-8.803,-4.459,3,9.241,1.142,.421);
 ws.band(-8.803,-4.459,3,3.731,1.2,.421);
 ws.slab(-7.945,-5.119,7.055,8.861,0,.539,iron);
 ws.slab(-7.945,-5.119,8.861,8.95,0,.539,stone);
 ws.door(-6.536,1.51,false);
 const inner=face(west,'e');
 inner.band(-6.423,4.248,7,2.683,1.243);
 const n=face(north,'s');n.band(-3.613,4.877,7,2.384,1.333,.505);
 face(north,'n').band(-3.591,4.961,7,2.306,1.345,.57);
 face(west,'n').band(-9.17,-4.10,4,2.30,2.388,.63);
 const service=face(turn,'s');
 service.pier(5.277,5.702,.287,turn.h+.103);service.pier(7.559,7.945,.287,turn.h+.103);
 service.slab(5.907,7.362,1.85,11.988,0,.067,iron);
 face(east,'w').band(-3.222,3.96,7,2.626,1.335,.534);
 face(east,'e').band(-3.252,3.912,7,2.626,1.335,.534);
 const street=face(front,'s');
 street.band(-1.463,3.791,7,3.251,1.23,.48);street.band(4.487,10.111,7,3.251,1.23,.48);
 street.pier(3.827,4.459,.16,front.h+.094);
 street.door(1.078,2.064,true);street.door(7.349,1.86,true);
 const badgel=face(core,'s'),badger=face(end,'s');
 badgel.slab(-3.192,-2.61,2.198,10.448,0,.081,iron);
 badger.slab(11.213,11.66,2.143,11.871,0,.049,sleeve);
 badger.slab(11.364,11.524,2.143,11.871,.049,.085,opening);
 badger.pier(14.285,14.938,.19,end.h+.174);
 badger.door(12.817,1.221,false);
 face(front,'n').band(-1.397,7.892,6,2.32,1.318,.669);
 intake(west,-6.594,-6.875,2.625,3.28,.805,2);
 intake(west,-6.362,-.702,2.473,2.877,.907,0);
 manifold(west,-6.424,4.561,2.947,2.675,4);
 intake(front,2.13,7.373,3.416,2.169,.682,2);
 manifold(east,10.998,.228,2.957,3.323,4);
 intake(turn,9.365,-5.881,2.18,2.211,.702,0);
}

