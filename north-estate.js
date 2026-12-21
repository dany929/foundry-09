// Cooling works on the north-east loop. All released metres are world
// dimensions; the densest vents are paired within each occupied floor.
export function surveyBox({block},ax,az,yaw,x,z,w,d,low,top){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const px=ax+c*x+s*z,pz=az-s*x+c*z;
 const xz=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>[px+.5*(c*w*u+s*d*v),pz+.5*(-s*w*u+c*d*v)]);
 const zs=xz.map(a=>a[1]),back=Math.min(...zs),front=Math.max(...zs);
 // Slice the rotated outline in world Z. At no point is the collision
 // plane inside a sharp corner. The maximum overrun is bounded by pitch.
 const n=Math.max(1,Math.ceil((front-back)/.86));
 for(let i=0;i<n;i++){
   const a=back+(front-back)*i/n,b=back+(front-back)*(i+1)/n,cuts=[];
   for(let j=0;j<4;j++){
    const [x0,z0]=xz[j],[x1,z1]=xz[(j+1)%4];
    if(z0>=a&&z0<=b)cuts.push(x0);
    if(Math.abs(z0-z1)>1e-8)for(const t of [a,b]){
     const u=(t-z0)/(z1-z0);if(u>0&&u<1)cuts.push(x0+(x1-x0)*u);
    }
   }
   const l=Math.min(...cuts),r=Math.max(...cuts);
   if(!Number.isFinite(l+r))throw Error('Bad housing outline');
   block((l+r)/2,(a+b)/2,r-l,b-a,low,top);
 }
}

export function serviceEstate(hardware,west) {
 const {box,pipe,compact,plinth,metal,light,ventLid}=hardware;
 const ax=west?90.382:103.33,az=west?-92.058:-92.218,yaw=west?.0815:.0328;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const color=west?0x9f9c98:0x747378, sill=west?0x8b8988:0x635f5f,strip=west?0x353a44:0x20242c;
 const ice=0xe5e5e6, zinc=0x807c78, glass=0x515967;
 const B=(x,y,z,w,h,d,t,a=0,amount=.045,cells=0)=>(cells&&hardware.ribbon||box)(ax+c*x+s*z,y,az-s*x+c*z,w,h,d,t,a+yaw,0,0,amount,cells);
 const tube=(x,y,z,r,h,t)=>pipe(ax+c*x+s*z,y,az-s*x+c*z,r,h,t);
 function body(x,z,w,d,h,front){
   const H=h-.102;
   // A full-depth plinth and a single insulated shell; the upper ledges
   // and pocket lights attach to it, not to distance-culled trim.
   B(x,.506,z,w,1.012,d,plinth);
   B(x,1.012+(H-1.012)*.5,z-.085,w,H-1.012,d-.17,color);
   B(x,1.012+(H-1.012)*.5,z+d*.5-.085,w,H-1.012,.17,west?0xe6e5e2:0x878789);
   B(x,H+.051,z,w-.287,.102,d-.287,west?0xf8f8fa:0xd1d1d4);
   for(const q of [-1,1]){
     B(x+(w*.5-.07175)*q,H+.063,z,.1435,.126,d,zinc);
     B(x,H+.063,z+(d*.5-.07175)*q,w-.287,.126,.1435,zinc);
     B(x+(w*.5-.07175)*q,H+.152,z,.1435,.052,d,ice);
     B(x,H+.152,z+(d*.5-.07175)*q,w-.287,.052,.1435,ice);
   }
   const gate=front&&west;
   const ys=west?[1.274,2.418,3.559,4.766,6.006,7.214,8.457]:[1.252,2.512,3.807,5.024,6.168,7.362,8.493];
   function vents(a,span,xx,zz,bands,levels,doors=false){
     const u=Math.cos(a),v=Math.sin(a);
     const place=(r,y,depth,W,H,D,m,g=.04,cells=0)=>B(xx+u*r+v*(depth+D*.5),y,zz-v*r+u*(depth+D*.5),W,H,D,m,a,g,cells);
     const clear=span-.61,edge=clear*.5,partition=bands.length>1;
     for(const level of levels){
       for(const [l,r] of bands){
         const L=l*edge,R=r*edge,len=R-L,mid=(R+L)/2;
         const ww=west?.476:.532;
         const n=Math.ceil(len/(west?1.079:1.794));
         place(mid,level,0,len,ww,.034,strip,.15,n);
         place(mid,level-ww*.5-.041,0,len,.082,.121,sill);
         if(!compact) {
          for(let j=1;j<n;j++)place(L+j*len/n,level,.034,.043,ww,.033,zinc);
          place(mid,level+ww*.5+.013,0,len,.026,.057,plinth);
         }
       }
     }
     if(partition){
       const n=bands.length-1;
       for(let j=0;j<n;j++){
         const L=bands[j][1]*edge,R=bands[j+1][0]*edge,m=(L+R)*.5,p=R-L;
         const seat=doors?2.39:.462;
         place(m,(H+seat)*.5,0,p,H-seat,.249,west?0x9f9c9b:0x777475);
         place(m,(H+seat)*.5,.249,p*.73,H-seat,.066,west?0xc1bfbd:0x93938f);
         if(!compact)place(L+p*.32,(H+seat)*.5,.315,.038,H-seat,.021,sill);
         place(m,H+.086,0,p,.172,.32,ice);
         if(doors){
           place(m,1.134,0,p,2.268,.091,0x4e5359);
           place(m,1.104,.091,p*.744,2.117,.04,0x656469);
           place(m,2.329,0,p,.122,.45,plinth);
           place(m+.242,1.108,.131,.038,.214,.055,0xc2b194);
         }
       }
     }
     for(const q of [-1,1]){
       if(!west&&front&&a===0&&q===1)continue;
       place((edge+.1015)*q,H*.5,0,.203,H,.126,west?0xaaa6a3:0x7c7c7e);
       place((edge+.1015)*q,H+.056,0,.203,.112,.126,ice);
     }
   }
   if(front)vents(0,w,x,z+d/2,west?[[-1,-.212],[.212,1]]:[[-1,.534]],ys,gate);
   if(front&&!west){
     const m=x+w*.377,g=z+d*.5;
     B(m,H*.5,g+.107,w*.211,H,.214,0x605f61);
     for(const r of [-1,1])B(m+r*w*.113,H*.5,g+.214,w*.015,H,.428,0x9f9c97);
     B(m,H+.11,g+.208,w*.241,.22,.416,ice);
     if(!compact)for(const r of [-1,1])B(m+r*w*.069,H*.5,g+.237,.063,H,.046,metal);
     surveyBox(hardware,ax,az,yaw,m,g+.214,w*.241,.428,0,H+.22);
   }
   else if(west&&!front)vents(0,1.504,x-w*.5+.752,z+d/2,[[-1,1]],ys.slice(1,-1));
   if(!front)vents(Math.PI,w,x,z-d/2,[[-1,-.12],[.12,1]],ys.slice(1,-1));
   for(const r of [-1,1]){
    const nas=front&&west?[[-1,-.346],[.196,1]]:[[-1,1]];
    vents(r*Math.PI*.5,d,x+w*.5*r,z,nas,ys.slice(1));
   }
   surveyBox(hardware,ax,az,yaw,x,z,w+.342,d+.307,-.05,H+.181);
   if(!front)surveyBox(hardware,ax,az,yaw,x,z-d/2-.172,(w-.61)*.12+.032,.344,.461,H+.18);
   if(front&&west)surveyBox(hardware,ax,az,yaw,x,z+d/2+.197,(w-.61)*.212+.057,.518,-.05,H+.181);
   if(front&&west)for(const r of [-1,1])surveyBox(hardware,ax,az,yaw,x+(w/2+.172)*r,z+.0375*(d-.61)*r,.344,.273*(d-.61),.461,H+.18);
   // One curb, one louvered air handler and one snow lip.
   const a=x+(front?-1:1)*w*(west?.239:.225),b=z-(front?.022:.128)*d;
   const aw=Math.min(2.24,.32*w),ad=Math.min(d*.39,2.35),height=front?.807:1.344;
   B(a,h+.075,b,aw+.195,.15,ad+.192,0x797a7b);
   B(a,h+.150+height/2,b,aw,height,ad,zinc);
   if(ventLid)ventLid(ax+c*a+s*b,h+.216+height,az-s*a+c*b,aw+.095,.132,ad+.135,0xa19e99,yaw,0,0,.045);
   else B(a,h+.216+height,b,aw+.095,.132,ad+.135,ice);
   if(!compact)for(const q of [-1,1]){
     B(a,h+.202+height*.5,b+q*(ad*.5+.026),aw*.83,.67*height,.052,glass);
     for(let k=1;k<4;k++)B(a,h+.202+height*(k*.17+.072),b+q*(ad*.5+.069),aw*.83,.038,.034,plinth);
   }
   if(!compact){
    if(front&&!west) {
      const m=x+w*.221,fz=z-.148*d;
      B(m,h+.075,fz,4.181,.15,2.981,plinth);
      B(m,h+.903,fz,4.017,1.506,2.809,0x787673);
      B(m,h+1.72,fz,4.188,.128,2.90,0xaba9a8);
      B(m,h+.97,fz+1.432,3.439,.804,.055,0x40434a);
      for(let j=-1;j<=1;j++)B(m+j*.912,h+.97,fz+1.485,.084,.804,.051,metal);
    }
    for(const r of [-1,1]){
     tube(x-r*.406,h+.363,z+d*.336,.091,.726,metal);
     tube(x-r*.406,h+.765,z+d*.336,.125,.078,plinth);
    }
   }
 }
 if(west){
   body(0,0,6.944,8.168,9.526,true);
   body(-1.531,-6.549,6.944,4.93,9.526,false);
 } else{
   body(0,0,13.002,6.004,9.427,true);
   body(1.306,-6.516,9.504,7.028,8.733,false);
 }
}

 // Four northeast sheet-metal lids only. Same mesh, no collision changes.
 // A deposit rests on the exposed upper face; no thick white vertical edge.
 export function finishVentTop(material) {
   const previous=material.onBeforeCompile,old=material.customProgramCacheKey();
   material.customProgramCacheKey=()=>old+'|wind-cleared-north-vent-lids';
   material.onBeforeCompile=function(sh,renderer){
     previous.call(this,sh,renderer);
     sh.vertexShader='varying vec4 ventTop; varying vec2 ventHalf;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       ventHalf=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))*.5;
       ventTop=vec4(ventHalf*(2.*position.xz),normal.y,position.y);
     `);
     sh.fragmentShader='varying vec4 ventTop; varying vec2 ventHalf;\n'+sh.fragmentShader.replace('#include <alphamap_fragment>',`
       #include <alphamap_fragment>
       vec2 capP=ventTop.xy,capEdge=ventHalf-abs(capP);
       float rim=min(capEdge.x,capEdge.y);
       if(ventTop.z>.9){
         // Southwest wind as at the apron, streaked in world metres.
         float cell=texture2D(winterSilt,vec2(dot(slabPos.xz,vec2(.932,.362)),dot(slabPos.xz,vec2(-.362,.932)))*vec2(.73,2.17)).g;
         float grit=texture2D(winterSilt,slabPos.xz*4.59+vec2(.31,.79)).r;
         float lee=clamp(.52-dot(capP,vec2(.927,.374))*.65,0.,1.);
         float bank=.084+(1.-lee)*.155+(cell-.50)*.146+(grit-.50)*.071;
         float foot=.008+.71*fwidth(rim);
         float frost=smoothstep(bank-foot,bank+.052+foot,rim)*smoothstep(.20,.52,.48*lee+.37*cell+.15*grit);
         vec3 salt=vec3(.548,.589,.635)*(.87+.15*cell+.085*grit);
         diffuseColor.rgb=mix(diffuseColor.rgb*(.95-.08*lee),salt,frost);
       }else{
         float seam=1.-smoothstep(.030,.089,abs(ventTop.w+.22));
         diffuseColor.rgb*=1.-.047*seam;
       }
     `);
   };
   return material;
 }
