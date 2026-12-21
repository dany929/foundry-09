// The service lane collects windblown grain between the stepped tower
// footings. Stamp their actual outlines onto the existing ground; there
// is no translucent skirt or second coplanar surface. Four vertices in
// each live grid cell, the same planar diagonal for boots and wheels.
export function leeSnow(T,ground,registerGround) {
 const X=-95,Z=-94,p=.375,W=633,H=249,n=W*H;
 const clamp=(x,a,b)=>Math.min(Math.max(x,a),b),soft=x=>x*x*(3-2*x);
 const sm=(a,b,x)=>soft(clamp((x-a)/(b-a),0,1));
 const wall=new Float32Array(n).fill(5),clear=new Float32Array(n).fill(5),catchment=new Float32Array(n);
 // A footprint in metres. Positive a rotates the local depth toward +X.
 function stamp(x,z,w,d,a,entry=false){
   const c=Math.cos(a),s=Math.sin(a),hx=w*.5,hz=d*.5;
   const ex=hx*Math.abs(c)+hz*Math.abs(s)+2,ez=hx*Math.abs(s)+hz*Math.abs(c)+2;
   const i0=clamp(Math.floor((x-ex-X)/p),1,W-1),i1=clamp(Math.ceil((x+ex-X)/p),1,W-1);
   const j0=clamp(Math.floor((z-ez-Z)/p),1,H-1),j1=clamp(Math.ceil((z+ez-Z)/p),1,H-1);
   for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
     const dx=X+i*p-x,dz=Z+j*p-z,k=j*W+i;
     const u=c*dx-s*dz,v=s*dx+c*dz;
     const qx=Math.abs(u)-hx,qz=Math.abs(v)-hz;
     const q=Math.min(Math.max(qx,qz),0)+Math.hypot(Math.max(0,qx),Math.max(0,qz));
     if(entry){clear[k]=Math.min(clear[k],q);continue}
     if(q>=wall[k])continue;
     const x0=qx>qz?Math.sign(u):0,z0=qx<=qz?Math.sign(v):0;
     const cu=Math.sign(u)*(qx>0?qx:x0!==0?.10:0),cv=Math.sign(v)*(qz>0?qz:z0!==0?.10:0);
     const r=Math.max(.1,Math.hypot(cu,cv));
     const lee=(.932*(c*cu+s*cv)+.362*(c*cv-s*cu))/r;
     // The wind scours the face but leaves a heavier seam in its lee.
     wall[k]=q;
     catchment[k]=clamp(.91+.278*lee+.19*sm(-1.2,.2,Math.min(qx,qz)),.56,1.29);
   }
 }
 function hash(x,z){
   let a=(Math.imul(x,64001387)^Math.imul(z,83927171))|0;
   a=Math.imul(a^(a>>>16),0x7feb352d);
   a=Math.imul(a^(a>>>15),0x846ca68b);
   return ((a^(a>>>16))>>>0)/4294967296-.5;
 }
 function noise(x,z){
   const i=Math.floor(x),j=Math.floor(z),u=soft(x-i),v=soft(z-j);
   return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1));
 }
 function finish(){
   const h=new Float32Array(n),active=new Uint8Array(n);
   for(let j=2;j<H-2;j++)for(let i=2;i<W-2;i++){
     const k=j*W+i,q=wall[k];
     if(q>=1.97||q<-.85||clear[k]<=.17)continue;
     const x=X+p*i,z=Z+p*j,l=.932*x+.362*z,t=.932*z-.362*x;
     const s=noise(.34*l,.66*t),b=noise(.91*l,1.385*t),m=noise(.102*l,.147*t);
     // Leave the last metre at the loading spur and west junction clear.
     const roads=x<0?.79*sm(-66.20,-68.09,z)*sm(-93.75,-93.0,z):sm(-1.45,-3.06,z)*sm(105.38,106.69,x)*sm(2.5,3.8,Math.abs(z+31)+Math.max(0,x-114));
     const wind=catchment[k],weight=sm(-.4,.017,m+.87*s+.25*b);
     const span=clamp(.73+wind*.783+.941*s+.39*b,.38,1.82);
     const acc=sm(-.85,-.12,q)*sm(span,-.072,Math.max(0,q))*(.142+.111*m+.055*b+.020*hash(i-528,j));
     const y=weight*wind*acc*roads*sm(.17,.83,clear[k]);
     if(y<.0023)continue;
     h[k]=Math.min(.157,y);
     for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)active[k+a*W+b]=1;
   }
   // Sparse monotone strip triangulation. All non-flat cells retain every
   // corner, while an uninterrupted level row only needs its two endpoints.
   const v=[],normal=[],uv=[],idx=[];
   function put(x,z,y=0,nx=0,nz=0){
     const m=1/Math.hypot(1,nx,nz);
     v.push(x,-z,y);normal.push(-nx*m,nz*m,m);uv.push(.5+x/384,.5-z/384);
   }
   function zip(a,b,k,sign=1){
     const B=idx.length;
     let i=0,j=0;
     const at=p=>k===0?v[3*p]:-v[3*p+1];
     while(i+1<a.length||j+1<b.length){
       if(j+1>=b.length||(i+1<a.length&&at(a[i+1])-at(b[j])<=at(b[j+1])-at(a[i]))){
         idx.push(a[i],b[j],a[i+1]);i++;
       } else {idx.push(a[i],b[j],b[j+1]);j++;}
     }
     if(sign<0)for(let k=B;k<idx.length;k+=3){
       const q=idx[k];idx[k]=idx[k+1];idx[k+1]=q;
     }
   }
   const L=[],R=[],top=[],bottom=[];
   let prev=[];
   const east=X+(W-1)*p,south=Z+(H-1)*p;
   for(let j=0;j<H;j++){
     const z=Z+j*p,row=[];
     L.push(v.length/3);row.push(v.length/3);put(X,z);
     for(let i=1;i<W-1;i++){
       const k=j*W+i,xCell=X+i*p;
       if(active[k]||i%64===0||((xCell>=95||(xCell< -16&&j<83))&&i%8===0)){
         row.push(v.length/3);
         put(X+i*p,z,h[k],(h[k+1]-h[k-1])/(2*p),((h[k+W]||0)-(h[k-W]||0))/(2*p));
       }
     }
     R.push(v.length/3);row.push(v.length/3);put(east,z);
     if(j>0)zip(prev,row,0);
     else top.push(...row);
     if(j===H-1)bottom.push(...row);
     prev=row;
   }
   // Relax the two long flanks toward the ground perimeter at roughly
   // constant aspect ratio. Long subpixel wedges into the horizon can
   // destabilise interpolation on fixed-precision rasterisers.
   function apron(bound,x1,x2){
      let ring=bound,sgn=Math.sign(x2-x1);
      for(const [x,rows] of [[x1+sgn*3,62],[x1+sgn*12,12],[x1+sgn*34,4],[x2,2]]){
        const trace=[];
        for(let i=0;i<=rows;i++){
          trace.push(v.length/3);put(x,Z+(south-Z)*i/rows);
        }
        zip(ring,trace,1,-sgn);
        ring=trace;
        if(sgn>0){top.push(trace[0]);bottom.push(trace[rows])}
        else{top.unshift(trace[0]);bottom.unshift(trace[rows])}
      }
   }
   apron(L,X,-192);apron(R,east,192);
   function fill(row,z){
     const a=v.length/3;put(-192,z);put(192,z);zip(row,[a,a+1],0,Math.sign(z));
   }
   fill(top,-192);fill(bottom,192);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));
   g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setIndex(idx);
   g.computeBoundingSphere();
   ground.geometry.dispose();ground.geometry=g;
   function driftSurface(x,z){
     if(x<103 && (x> -16.5 || z> -65.7))return;
     const fx=(x-X)/p,fz=(z-Z)/p,i=Math.floor(fx),j=Math.floor(fz);
     if(i<0||i>=W-1||j<0||j>=H-1)return;
     const u=fx-i,v=fz-j,k=j*W+i;
     return u+v<=1?h[k]*(1-u-v)+h[k+1]*u+h[k+W]*v:
                      h[k+W+1]*(u+v-1)+h[k+1]*(1-v)+h[k+W]*(1-u);
   }
   registerGround?.(driftSurface);
 }
 return {stamp,finish};
}

