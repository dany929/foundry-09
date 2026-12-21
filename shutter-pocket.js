// Fixed solids are trimmed to this opening; no simulation or booleans are
// done per frame. Dimensions include the actual moving leaf and its clamps.
export const SHUTTER_CAVITY=Object.freeze({x0:-4.045,x1:4.045,y0:9.969,y1:20.23,z0:13.767,z1:14.585});
const eps=1e-8;
const vsub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((q,x,i)=>q+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length2=v=>dot(v,v);
// Positive half-space including its plane.
function clip(poly,signed){
 const p=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],A=signed(a),B=signed(b);
  if(A>=-eps)p.push(a);
  if((A>eps&&B< -eps)||(A< -eps&&B>eps))p.push(a.map((v,k)=>v+(b[k]-v)*A/(A-B)));
 }
 const out=[];for(const v of p)if(!out.length||length2(vsub(v,out.at(-1)))>1e-14)out.push(v);
 if(out.length>1&&length2(vsub(out[0],out.at(-1)))<1e-14)out.pop();return out.length>=3?out:[];
}
export function carveLiftPocket({tri,quad,footprint,bottom,top,outside,inside=outside,slot=SHUTTER_CAVITY}){
 const {x0,x1,y0,y1,z0,z1}=slot;
 const cuts=[q=>q[0]-x0,q=>x1-q[0],q=>q[1]-y0,q=>y1-q[1],q=>q[2]-z0,q=>z1-q[2]];
 function emit(poly,normal,color){
   for(let i=1;i<poly.length-1;i++){const [a,b,c]=[poly[0],poly[i],poly[i+1]],n=cross(vsub(b,a),vsub(c,a));if(length2(n)<1e-14)continue;
     if(dot(n,normal)>0)tri(a,b,c,color);else tri(a,c,b,color);
   }
 }
 function skin(poly,n,side=false){
   // External faces disjoint from the pocket keep the stock emitter's
   // vertex order, diagonal and edge attributes, including the front lintel.
   if(cuts.some(f=>poly.every(p=>f(p)<-eps))){
     if(side)quad(...poly,outside);else emit(poly,n,outside);
     return;
   }
   let rest=poly;
   for(const f of cuts){if(!rest.length)break;const v=rest.map(f);
     if(Math.min(...v)>=-eps)continue;if(Math.max(...v)< -eps){emit(rest,n,outside);return;}
     emit(clip(rest,q=>-f(q)),n,outside);rest=clip(rest,f);
   }
 }
 const floor=footprint.map(([x,z])=>[x,bottom,z]),roof=footprint.map(([x,z])=>[x,top,z]);
 skin(floor,[0,-1,0]);skin(roof,[0,1,0]);
 const hull=[q=>q[1]-bottom,q=>top-q[1]];
 for(let i=0;i<footprint.length;i++){
  const j=(i+1)%footprint.length,[a,b]=footprint[i],[x,z]=footprint[j],dx=x-a,dz=z-b;
  if(Math.hypot(dx,dz)<eps)continue;
  skin([floor[i],roof[i],roof[j],floor[j]],[dz,0,-dx],true);
  hull.push(p=>dx*(p[2]-b)-dz*(p[0]-a));
 }
 const inset=(poly,n)=>{
   let f=poly;for(const h of hull){f=clip(f,h);if(!f.length)return}
   // Keep only true cut surfaces, not the face of a slot flush with an
   // exterior plane: the original bottom has no skin across the entry.
   const center=f.reduce((a,v)=>a.map((e,j)=>e+v[j]/f.length),[0,0,0]);
   const intoStock=center.map((x,i)=>x-n[i]*1e-5);
   if(hull.some(h=>h(intoStock)<-eps))return;
   emit(f,n,inside);
 };
 const lx=x=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];
 const ly=y=>[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]];
 const lz=z=>[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
 inset(lx(x0),[1,0,0]);inset(lx(x1),[-1,0,0]);inset(ly(y0),[0,1,0]);inset(ly(y1),[0,-1,0]);inset(lz(z0),[0,0,1]);inset(lz(z1),[0,0,-1]);
}
