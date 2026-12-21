// West thermal station. All parts are real solids or members in the two
// shared district batches. Elevations measured from the service street.
export function reliefHall({prism,box,block,compact,plinth,metal,glass,ice,light,pipe}){
 const zinc=0x95928b, rim=0xbababa, alloy=0x9f9b97;
 const front=-116.40,crest=16.83,center=-38.67,width=29.34;
 const columns=[-49.37,-44.76,-40.15,-36.14,-31.62,-26.81];
 const fades=[-1,1];
 const offset=125+front; // prism depths are relative to the gallery axis
 const plate=(x,y,z,w,h,d,c)=>box(x,y,front+z,w,h,d,c);
 const socket=(x,y,z,w,h,d,c)=>plate(x,y,z+d*.5,w,h,d,c);
 // Work face and wind parapet, attached to the transfer core (-53.34..-24).
 socket(center,.654,0,width,1.308,.305,plinth);
 socket(center,13.295,0,width-.22,.93,.188,metal);
 socket(center,15.059,0,width,2.59,.35,alloy);
 socket(center,16.409,0,width+.082,.11,.391,rim);
 socket(center,16.633,0,width,.33,.292,zinc);
 plate(center,16.91,.170,width+.05,.222,.34,ice);
 for(let k=0;k<6;k++){
   const x=columns[k],w=k===2||k===3?1.478:1.661;
   // The heel is set proud of the pilaster. A second path is left along
   // the road; the apron under the feet is not a walkable blank rectangle.
   const shape=[
    [.305,-.028,plinth],[7.46,-.028,zinc],[7.255,1.291,rim],
    [6.541,2.409,alloy],[4.721,3.138,zinc],[3.804,4.214,0x969591],
    [3.059,10.903,light],[2.885,11.237,rim],[1.397,12.623,alloy],
    [.926,12.73,rim],[.121,12.73,plinth],[.121,1.31,plinth],[.305,1.31,plinth]
   ].map(([v,y,c])=>[v+offset,y,c]);
   prism(x-w*.5,x+w*.5,shape,0x747371);
   // Side flanges follow the true shoe sections and taper before the
   // top elbow. The inner cap is omitted only on an enclosed interface.
   const shoe=[[.316,-.012,metal],[7.414,-.012,zinc],[7.202,1.246,alloy],
    [6.465,2.362,rim],[4.724,3.068,zinc],[3.79,3.977,alloy],
    [3.247,3.995,zinc],[3.247,1.264,zinc],[.316,1.264,plinth]].map(([v,y,c])=>[offset+v,y,c]);
   const thin=k===2||k===3?.503:.597;
   for(const s of fades){
     const a=x+w*.5*s,b=a+thin*s;
     prism(Math.min(a,b),Math.max(a,b),shoe,zinc,s<0?1:2);
     plate(x+s*(w*.5+.057),8.301,1.122,.114,8.894,2.002,0x827e79);
     plate(x+s*(w*.5+.18),7.042,.282,.128,11.469,.35,rim);
     if(!compact){
       plate(x+s*(w*.5+.098),3.032,3.907,.124,.25,.69,plinth);
       plate(x+s*(w*.5+.087),3.134,3.908,.136,.044,.678,ice);
     }
   }
   if(!compact){
     // Test access cover, recessed latch and two retaining ties.
     const slope=.157455, length=1.15;
     box(x,.685,front+7.368,w*.75,length,.061,0x74716c,0,-0,-slope);
     box(x,.707,front+7.405,w*.596,.839,.031,zinc,0,0,-slope);
     for(const s of fades){
       box(x+s*w*.316,.71,front+7.406,.07,.151,.067,metal,0,0,-slope);
       plate(x+s*(w*.5+.060),11.414,2.2545,.128,.143,.263,plinth);
     }
   }
   block(x,front+3.889,w+2*thin,7.195,-.1,2.401);
   block(x,front+2.523,w+2*thin,4.446,2.4,4.08);
   block(x,front+1.981,w+.172,3.655,4.07,12.754);
   if(k<5){
     const next=columns[k+1],slot=(x+next)*.5,left=next-x-2.28;
     socket(slot,6.935,0,left,11.231,.114,0x8b8786);
     socket(slot,7.06,.114,.142,11,.126,0x706e6e);
     if(!compact)for(let i=1;i<=6;i++)socket(slot,1.462+i*1.481,.114,left-.102,.029,.034,0x676464);
   }
 }
 // High head houses on a shared intake yoke. The east side cantilevers
 // over the gallery. Its low connection is at y=13.27, not street level.
 prism(-24,-18.298,[[-3.164,13.17],[4.38,13.17],[5.053,14.136],[5.053,16.83],[-3.164,16.83]],plinth,2,
   [[-3.164,15.319],[4.38,15.319],[5.053,16.285],[5.053,16.83],[-3.164,16.83]]);
 block(-21.149,-124.06,5.704,8.25,13.15,16.83);
 // Cross passage sits on the large, left-hand core and on the cantilever.
 box(-33.9,20.971,-124.248,12.878,8.282,7.804,0x908e87);
 box(-33.9,25.505,-124.248,12.878,.786,7.804,rim);
 box(-33.9,25.957,-124.248,12.863,.118,7.79,ice);
 for(let k=0;k<16;k++){
   const y=17.035+k*.51;
   // Individual louvers socket into the uprights. The central service
   // riser replaces a bank; no hidden slats run through the casting.
   const strips=[[-39.7295,-36.1005],[-31.6485,-28.0205]];
   if(y<19.298)strips.push([-35.7895,-35.4115],[-34.8865,-32.9395],[-32.4145,-31.9595]);
   else if(y>25.296)strips.push([-35.7895,-31.9595]);
   else strips.push([-35.7895,-35.59],[-32.236,-31.9595]);
   for(const [a,b] of strips)box((a+b)*.5,y,-120.299,b-a,.083,.094,0x5b5956);
 }
 for(const x of [-39.885,-35.945,-31.804,-27.865]){
   box(x,21.206,-120.141,.311,8.386,.41,alloy);
   box(x,17.09,-119.671,.364,.454,.53,plinth);
 }
 box(-33.913,22.251,-119.634,3.354,5.811,1.424,0x91908e);
 box(-33.913,22.236,-118.901,3.025,5.461,.111,0x9d9c99);
 box(-33.913,25.205,-119.626,3.356,.097,1.425,ice);
 for(const s of fades)box(-33.913+s*1.236,18.08775,-119.812,.525,2.5155,1.09,0x817e7a);
 for(const [a,b] of [[-49.247,-40.339],[-27.461,-18.29]]){
   const m=(a+b)*.5,w=b-a;
   prism(a,b,[[-3.314,16.83,plinth],[5.28,16.83,0x6e6c68], [5.936,17.414,alloy],
     [5.936,26.205,zinc],[5.456,26.557,light],[5.456,28.217,ice],
     [-2.96,28.217,light],[-3.314,27.941,zinc]],0x898785);
   block(m,-123.69,w,9.29,16.821,28.27);
   const side=a<-40?-1:1,tx=m+side*.936;
   box(tx,21.665,-118.652,5.864,7.96,.824,rim);
   box(tx,25.727,-118.682,5.915,.165,.898,ice);
   for(let i=0;i<5;i++)box(tx,17.88+i*.514,-118.202,5.764,.147,.089,0x534f4e);
   for(let j=0;j<4;j++){
     const cx=m-.375*w+j*.25*w;
     box(cx,27.61,-119.499,.36,.199,.123,plinth);
     if(!compact)box(tx+(j-1.5)*1.316,21.092,-118.219,.107,.168,.05,0x615e60);
   }
   for(const t of fades)box(m+t*(w*.5-.094),28.314,-123.747,.18,.199,8.386,zinc);
   for(const z of [-127.86,-119.661])box(m,28.314,z,w-.36,.199,.189,zinc);
   box(m,28.254,-123.68,w-.381,.075,7.996,0xd1d1d0);
   box(tx,28.464,-124.42,3.253,.374,2.397,zinc);
   box(tx,28.757,-124.42,3.036,.214,2.22,rim);
   for(let j=0;j<4;j++)box(tx+.788*((j&1)*2-1),28.875,-124.42+.614*((j>>1)*2-1),1.18,.032,.704,metal);
   if(!compact)for(const t of fades)pipe(tx+t*1.78,28.381,-124.42,.143,.185,0x83817f);
 }
}
