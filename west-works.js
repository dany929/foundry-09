import {westGalleryParts} from './west-service-gallery.js';
// Freight service on the west loop. One continuous folded dock wall;
// panel sizes in metres. The two roller bays sit under the lower pressure
// bridge, not on the front of the taller rear building.
export function westWorks({box,ribbon,block,compact,deposition,lens,practicals,duct}){
 const salt=0xd8d6d3,ice=0xe4e4e4,lime=0xc3c0b9,pale=0xb8b5ae,stone=0xaaa7a3,band=0x908d8c;
 const damp=0x777675,zinc=0x777579,felt=0x5f5f64,iron=0x484951,steel=0x565761,brass=0x887054,red=0x774e44;
 const dark=0x333842,plate=0x999793,slit=0x22262d;
 // Convert the kit's repeatable panel sizes to the measured survey grid.
 // Each cut is a shared datum: side returns, cap seals and footprint clips
 // use the same affine segment on each bay; there is no screen-space offset.
 function axis(knots,offset){
   return v=>{
     for(let j=1;j<knots.length;j++)if(v<=knots[j]){
       const t=Math.max(0,(v-knots[j-1])/(knots[j]-knots[j-1]));
       return v+offset[j-1]+t*(offset[j]-offset[j-1]);
     }
     return v+offset[offset.length-1];
   };
 }
 const X=axis([-90.30,-65.74,-54.20,-46.10,-37.21,-28.32,-19.84],[0,-1.195,1.54,-.27,1.485,.74,-.70]);
 const Y=axis([0,1.15,3.45,5.03,6.22,8.95],[0,.135,.14,-.16,-.445,-1.10]);
 const planZ=axis([-92.17,-85.77,-80.7,-71.34,-69.65,-67.99,-66.8],[-.37,-.145,-.61,.555,.15,.16,-.125]);
 function B(l,r,a,h,b,f,col,n=0){
   l=X(l);r=X(r);a=Y(a);h=Y(h);b=planZ(b);f=planZ(f);
   if(n===-1||n===1||n===-2){
     const side=n===-2?0:n;
     if(practicals)practicals.push({x:(l+r)/2,y:a,z:(b+f)/2,side,radius:side?(f-b)/2:(r-l)/2});
     (lens||box)((l+r)/2,(a+h)/2,(b+f)/2,r-l,h-a,f-b,col);return;
   }
   if(a===0)deposition?.stamp((l+r)/2,(b+f)/2,r-l,f-b,0);
   (n&&ribbon||box)((l+r)/2,(a+h)/2,(b+f)/2,r-l,h-a,f-b,col,0,0,0,.052,n);
 }
 function entry(l,r,b,f){deposition?.stamp((X(l)+X(r))/2,(planZ(b)+planZ(f))/2,X(r)-X(l),planZ(f)-planZ(b),0,true)}
 function C(l,r,b,f,y=8){l=X(l);r=X(r);b=planZ(b);f=planZ(f);y=Y(y);block((l+r)/2,(b+f)/2,r-l,f-b,-.01,y)}
 function core(l,r,b,f,h,col=stone){
   B(l,r,0,.37,b,f,damp);B(l,r,.37,h,b,f,col);
   C(l,r,b,f,h);
 }
 function deck(l,r,b,f,h,col=salt){
   const o=.19;
   B(l,r,h,h+.27,b,b+o,band);B(l,r,h,h+.27,f-o,f,pale);
   for(const i of [l,r-o])B(i,i+o,h,h+.27,b+o,f-o,stone);
   B(l+o,r-o,h,h+.082,b+o,f-o,col);
   B(l,r,h+.27,h+.34,f-o,f,ice);
   if(!compact){
     for(const i of [l,r-o])B(i,i+o,h+.27,h+.34,b+o,f-o,salt);
     B(l+.19,r-.19,h+.082,h+.15,f-o-.35,f-o,salt);
   }
 }
 function vent(x,z,y,w,d,h,oxide=false){
   const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5;
   B(l-.1,r+.1,y,y+.142,a-.1,b+.1,zinc);
   B(l,r,y+.142,y+h,a,b,oxide?red:plate);
   B(l-.08,r+.08,y+h,y+h+.092,a-.08,b+.08,felt);
   B(l-.05,r+.05,y+h+.092,y+h+.16,a-.05,b+.05,salt);
   B(l+.11,r-.11,y+.25,y+h-.08,b,b+.038,iron);
   if(!compact){
     for(let i=0;i<4;i++){
       const s=y+.25+(h-.33)*(.065+.25*i);
       B(l+.15,r-.15,s,s+.033,b+.038,b+.092,zinc);
     }
     B(l+.12,r-.12,y+h+.16,y+h+.22,a+.12,b-.12,zinc);
     B(l+.16,r-.16,y+h+.22,y+h+.227,a+.16,b-.16,iron);
     for(let j=0;j<4;j++){
       const u=l+.16+(r-l-.32)*(.07+.25*j);
       B(u,u+.036,y+h+.227,y+h+.266,a+.16,b-.16,zinc);
     }
   }
 }
 // A low lean-to around an open court. Each bay on the continuous loading
 // side gets a strip of inset office lights and its own pressure jacket.
 core(-90.3,-54.2,-80.7,-70.6,5.03,band);
 deck(-90.3,-54.2,-80.7,-70.6,5.03,0xcac8c7);
 const pitch=36.1/7;
 for(let j=0;j<7;j++){
   const l=-90.3+pitch*j,r=l+pitch,m=(l+r)/2;
   const front=-70.6;
   B(l,r,0,.44,front,-69.73,damp);
   B(l,r,.44,2.12,front,-69.93,j===3?stone:0x9d9b97);
   B(l,r,2.12,2.28,front,-69.70,pale);
   B(l,r,2.28,3.31,front,-70.30,0x434651,4);
   B(l,r,3.31,3.47,front,-69.71,zinc);
   B(l,r,3.47,4.78,front,-69.85,band);
   B(l,r,4.78,4.88,front,-69.65,pale);
   B(l,r,4.88,5.03,front,-69.8,salt);
   B(l,l+.26,2.28,3.31,-70.30,-69.83,stone);
   B(r-.19,r,2.28,3.31,-70.30,-69.83,stone);
   if(!compact){
     for(let k=1;k<=3;k++){
       const u=l+.26+(pitch-.45)*k/4;
       B(u-.025,u+.025,2.28,3.31,-70.30,-70.15,iron);
     }
     for(const u of [l+.02,m])B(u,u+.10,.44,2.12,-69.93,-69.86,zinc);
     B(l+.10,l+.42,3.47,4.71,-69.85,-69.728,stone);
     B(l+.45,r-.1,4.06,4.115,-69.85,-69.79,stone);
   }
   if(j===2||j===5||j===6)vent(m,-77.12,5.112,2.23,1.35,.72);
 }
 C(-90.3,-54.2,-70.6,-69.65,5.03);
 // Two independent roof lines: snow in the rebate is an actual strip
 // catching against the inside face. Set the taller plant back to its pier.
 core(-90.3,-42.05,-92.17,-85.77,5.82);
 deck(-90.3,-42.05,-92.17,-85.77,5.82);
 B(-90.3,-54.2,0,3.82,-85.77,-85.42,damp);
 C(-90.3,-54.2,-85.77,-85.42,3.82);
 B(-90.3,-54.2,3.82,4.38,-85.77,-85.62,0x494850,33);
 B(-90.3,-54.2,4.38,4.72,-85.77,-85.38,pale);
 B(-90.3,-54.2,4.72,4.805,-85.77,-85.38,ice);
 core(-42.05,-19.84,-91.12,-83.08,7.39);
 deck(-42.05,-19.84,-91.12,-83.08,7.39);
 B(-41.68,-20.44,7.472,8.16,-89.18,-85.65,stone);
 B(-41.73,-20.39,8.16,8.225,-89.23,-85.60,salt);
 B(-41.54,-20.51,7.56,7.76,-85.65,-85.56,damp);
 vent(-23.24,-84.45,7.472,1.14,.71,.64);
 // Gatehouse returns. The frost shoulders widen towards their soles. Thin
 // steel hoops remain distinct from the cast substrate even in high mode.
 function hip(l,r,b,f,k,zToe){
   core(l,r,b,f,k,pale);deck(l,r,b,f,k,salt);
   const m=(l+r)/2,al=m-1.20,ar=m+1.20,mid=zToe-.67;
   B(l,r,0,1.43,f,zToe,stone);
   B(l,r,1.43,k-.78,f,mid,pale);
   B(l,r,k-.78,k,f,mid+.11,stone);
   B(l,r,k,k+.21,f,mid+.08,salt);
   B(al,ar,1.43,k-.78,mid,mid+.16,band);
   B(al,ar,2.38,6.38,mid+.16,mid+.26,steel);
   B(al+.05,ar-.05,2.55,6.27,mid+.26,mid+.34,stone);
   for(const [i,h] of [[l,l+1.22],[r-1.22,r]]){
     B(i,h,1.43,k-.36,mid+.11,zToe-.25,stone);
     B(i,h,1.43,k-.78,mid,mid+.11,stone);
     B(i,h,k-.36,k-.29,mid+.11,zToe-.25,salt);
   }
   for(const x of [al-.28,ar+.28]){
     B(x-.16,x+.16,1.43,k-.78,mid,mid+.052,zinc);
     if(!compact)for(let q=0;q<6;q++)for(const dx of [-.093,.093]){
       const y=1.56+q*.85;
       B(x+dx-.026,x+dx+.026,y,y+.054,mid+.052,mid+.085,iron);
     }
   }
   if(!compact){
     for(const x of [l+.11,r-.32])B(x,x+.21,.16,1.31,zToe,zToe+.081,band);
     for(let h=0;h<5;h++)B(al+.12,ar-.12,2.83+.69*h,2.88+.69*h,mid+.34,mid+.423,pale);
   }
   C(l,r,f,zToe+.081,k);
   vent(m,b+2.44,k+.082,2.31,1.31,.88);
 }
 hip(-54.2,-46.1,-85.77,-69.05,8.95,-66.80);
 hip(-28.32,-19.84,-83.08,-69.93,8.59,-67.99);
 // Twin roller doors on independent guides under a common concrete deck.
 const A=-46.1,Z=-28.32,F=-71.34;
 core(A,-42.05,-85.77,F,6.22,pale);
 core(-42.05,Z,-83.08,F,6.22,pale);
 deck(A,Z,-83.08,F,6.22,0xc8c7c8);
 B(A,-42.05,6.22,6.302,-85.77,-83.08,0xcecccb);
 B(A,Z,3.45,3.61,F,-70.37,zinc);
 B(A,Z,3.61,5.87,F,-70.56,stone);
 B(A,Z,5.87,6.16,F,-70.28,pale);
 B(A,Z,6.16,6.28,F,-70.32,salt);
 for(let j=0;j<2;j++){
   const x=j?-33.02:-41.4,l=x-2.62,r=x+2.62;
   B(l,r,0,3.45,F,F+.19,j?0x8e8378:0x757577);
   for(const i of [l,r-.124]){
     B(i,i+.124,0,3.45,F+.19,F+.31,iron);
     if(!compact)for(let n=0;n<9;n++){
       const y=.12+n*.365;
       B(i,i+.124,y,y+.139,F+.31,F+.36,brass);
     }
   }
   B(l+.124,r-.124,0,.14,F+.19,F+.27,iron);
   B(l+.124,r-.124,2.68,2.94,F+.19,F+.204,0x424445,8);
   if(!compact)for(let n=1;n<22;n++){
     const y=n*.15;
     if(y<2.68||y>2.94)B(l+.14,r-.14,y,y+.017,F+.19,F+.21,n%4?band:brass);
   }
   B(l,r,3.61,4.05,-70.56,-70.4,plate);
   B(x-1,x+1,3.68,3.86,-70.4,-69.97,iron);
   B(x-.88,x+.88,3.615,3.68,-70.32,-70.06,0xffd198,-2);
   entry(l+.08,r-.08,F,-67.70);
   for(const u of [x-1.24,x,x+1.24]){
     B(u-.3,u+.3,4.21,5.57,-70.56,-70.13,band);
     B(u-.3,u+.3,5.57,5.655,-70.56,-70.13,salt);
     if(!compact)B(u-.064,u+.064,4.45,5.38,-70.13,-70.09,zinc);
   }
   vent(x,-75.2,6.302,1.56,1.14,.73);
 }
 for(const [l,r] of [[A,-44.02],[-38.78,-35.64],[-30.40,Z]]){
   const x=(l+r)/2;
   B(l,r,0,3.45,F,-70.30,pale);
   B(l+.18,r-.18,3.45,3.61,-70.37,-70.30,stone);
   B(l+.18,r-.18,3.61,5.87,-70.56,-70.30,pale);
   B(l+.28,r-.28,5.87,6.16,-70.28,-69.99,pale);
   B(l+.28,r-.28,6.16,6.27,-70.32,-69.99,ice);
   B(l+.38,r-.38,0,4.05,-70.30,-69.65,damp);
   B(l+.38,r-.38,4.05,4.14,-70.30,-69.65,salt);
   for(const i of [x-.16,x+.16]){
     B(i-.091,i+.091,0,3.88,-69.65,-69.44,jointTint(i));
     if(!compact)for(const h of [.17,1.02,2.19,3.74])B(i-.133,i+.133,h,h+.107,-69.44,-69.39,iron);
   }
   C(l,r,F,-69.39,6.28);
 }
 function jointTint(i){return i<-37?zinc:steel}
 C(-44.02,-38.78,F,F+.36,3.45); C(-35.64,-30.40,F,F+.36,3.45);
 // The rear is seen at ground level on the return path. Express long
 // expansion joints and the smaller glass insets on the cold side too.
 for(const [l,r,y,z] of [[-90.3,-42.05,5.82,-92.17],[-42.05,-19.84,7.39,-91.12]]){
   const count=Math.round((r-l)/5.2),w=(r-l)/count;
   for(let j=0;j<count;j++){
     const x=l+(j+.5)*w;
     B(x-.09,x+.09,0,y,z-.16,z,damp);
     C(x-.09,x+.09,z-.16,z,y);
     B(x+.225,x+.45*w,y-1.69,y-.95,z-.092,z,0x3b3d43,2);
     B(x+.205,x+.46*w,y-1.826,y-1.69,z-.14,z,zinc);
   }
 }
 // Personnel hatches use the same physical wall planes that bound the
 // alley and loading court. There is a low grille and mechanical return
 // for each insulated hatch; the canopy carries an opal insert.
 function hatch(x,z,sign){
   const f=(a,b)=>sign>0?[x+a,x+b]:[x-b,x-a];
   function panel(l,r,y,h,b,t,col,n=0){
     B(...f(l,r),y,h,z+b,z+t,col,n);
   }
   panel(0,.12,0,2.58,-.89,.89,iron);
   panel(.12,.23,.03,2.39,-.69,.69,0x58585b);
   panel(.23,.31,.14,.42,-.64,.64,zinc);
   panel(.23,.29,1.56,1.99,-.48,.48,dark);
   panel(.29,.307,1.60,1.95,-.43,.43,0x524e44);
   for(const t of [-.89,.73])panel(.12,.25,0,2.43,t,t+.16,band);
   panel(.12,.26,2.43,2.58,-.89,.89,plate);
   if(!compact){
     for(const y of [.49,1.07,2.10])panel(.25,.295,y,y+.135,-.875,-.764,steel);
     panel(.23,.33,.88,1.19,.49,.56,iron);
     panel(.33,.412,.97,1.04,.37,.56,brass);
     panel(.23,.29,2.10,2.23,-.312,.312,pale);
     for(const t of [-.12,.006,.132])panel(.29,.302,2.118,2.202,t,t+.047,red);
   }
   for(const t of [-1.02,.93]){
     panel(0,.18,1.86,2.79,t,t+.09,band);
     panel(.18,.68,2.61,2.79,t,t+.09,zinc);
   }
   panel(0,1.06,2.79,2.94,-1.19,1.19,steel);
   panel(0,1.02,2.94,3.06,-1.15,1.15,0xcdcbcb);
   panel(.26,.67,2.685,2.79,-.69,.69,iron);
   panel(.30,.63,2.627,2.685,-.58,.58,0xffdda2,-sign);
   const [l,r]=f(0,.413);C(l,r,z-1.03,z+1.03,2.79);
   const wide=f(0,2.25);
   entry(...wide,z-.96,z+.96);
   for(const u of [-1,1]){
     const a=u>0?1.29:-1.90;
     panel(0,.10,.23,5.7,a,a+.61,band);
     panel(.1,.23,.32,5.42,a+.22,a+.39,damp);
     for(const y of [.56,2.66,4.89])panel(.23,.325,y,y+.111,a+.15,a+.46,zinc);
     C(...f(0,.326),z+a,z+a+.61,5.7);
   }
 }
 hatch(-54.2,-83.12,-1);
 hatch(-19.84,-75.44,1);
 // The west hatch faces a screened return plenum. The side facing the
 // road is cut into paired, staggered valve covers rather than a bare slab.
 for(let j=0;j<5;j++){
   const z=-88.70+3.12*j;
   if(Math.abs(z+75.44)<3.54)continue;
   const split=z<-83.08;
   const h=split?6.16:7.28;
   const a=-19.84;
   B(a,a+.33,.18,h,z-.27,z+.27,stone);
   B(a+.33,a+.42,.18,1.53,z-.23,z+.23,band);
   B(a+.33,a+.45,h-.70,h,z-.25,z+.25,pale);
   B(a+.33,a+.45,h,h+.074,z-.25,z+.25,ice);
   C(a,a+.42,z-.27,z+.27,h);
   if(j===0||j===2){
    B(a,a+.115,2.48,3.86,z+.35,z+2.70,felt);
    for(let k=0;k<5;k++){
     B(a+.115,a+.225,2.54+.254*k,2.616+.254*k,z+.44,z+2.61,plate);
    }
    B(a,a+.36,3.86,3.95,z+.28,z+2.77,lime);
    B(a,a+.35,3.95,4.05,z+.32,z+2.73,salt);
   }
 }
 // Rearward side of the annex, visible along the court. Line up the
 // exhaust strip with transverse supports and the low entrance footing.
 for(let j=0;j<7;j++){
   const x=-90.3+(j+.5)*pitch;
   B(x-pitch*.46,x+pitch*.46,2.23,3.30,-80.81,-80.70,steel);
   B(x-pitch*.49,x+pitch*.49,2.05,2.23,-80.93,-80.70,band);
   B(x-pitch*.46,x+pitch*.46,3.30,3.43,-81.17,-80.70,stone);
   B(x-pitch*.44,x+pitch*.44,3.43,3.49,-81.11,-80.70,ice);
   B(x-.06,x+.06,2.23,3.30,-80.91,-80.81,plate);
   B(x-.21,x+.21,0,2.05,-80.87,-80.70,band);
   C(x-.21,x+.21,-80.87,-80.70,2.05);
   if(!compact)for(let n=0;n<5;n++)for(const s of [-1,1]){
    const q=x+s*pitch*.225;
    B(q-pitch*.193,q+pitch*.193,2.33+.188*n,2.39+.188*n,-80.88,-80.81,zinc);
   }
 }
 for(const u of [-70,-59]){
   const k=5.112,z=-72.62;
   B(u-.25,u+.25,k,k+.147,z-.6,z+.64,zinc);
   for(let i=0;i<3;i++){
     const r=z-.50+i*.41;
     B(u-.111,u+.111,k+.147,k+1.07,r,r+.21,steel);
     B(u-.136,u+.136,k+1.07,k+1.17,r-.035,r+.245,iron);
   }
 }
 // Append after the original district colour stream, preserving all old
 // instance transforms and colours, then restore the original main seed.
 westGalleryParts({box,block,duct,compact,deckY:Y(6.302),rearY:Y(8.225)});
}

// Three-point Gauss integration over narrow opal lamps. Geometry is the
// source: each signed half-width is computed after fitting the steelwork.
export function workApronLight(T,shader,practicals){
 if(practicals.length!==4)return;
 shader.uniforms.foundryFeeds={value:practicals.map(({x,y,z,side,radius})=>
  new T.Vector4(x,y,z,side?side*(radius+3):radius))};
 shader.fragmentShader='uniform vec4 foundryFeeds[4];\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(slabPos.x < -16.5 && slabPos.x > -57. && slabPos.z < -64. &&
      slabPos.z > -87. && slabPos.y < 4.0){
     vec3 wn=normalize(normal*mat3(viewMatrix));
     float po=0.;
     for(int j=0;j<4;j++){
       vec4 e=foundryFeeds[j];
       vec3 dr=e.xyz-slabPos;
       float w2=dot(dr,dr);
       if(dr.y<=0. || w2>18.49)continue;
       bool side=abs(e.w)>3.;
       float depth=side?-sign(e.w)*dr.x:dr.z;
       float depthLimit=side?.59:1.03;
       if(depth>depthLimit)continue; // the lining is opaque on both sides
       float h=side?abs(e.w)-3.:e.w,irr=0.;
       vec3 d=(side?vec3(0.,0.,h):vec3(h,0.,0.))*.77459666924;
       for(int k=-1;k<=1;k++){
         vec3 ray=dr+float(k)*d;
         float r2=dot(ray,ray)+.017;
         irr+=(k==0?.44444444:.27777778)*max(0.,dot(wn,ray))*dr.y/(r2*r2);
       }
       po+=h*irr*(1.-smoothstep(8.5,18.49,w2))*(1.-smoothstep(depthLimit-.15,depthLimit,depth));
     }
     outgoingLight+=diffuseColor.rgb*vec3(.225,.147,.081)*po;
   }
   #include <opaque_fragment>`);
}

