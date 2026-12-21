// The structural headwall follows the east-west building grid and the
// named road datum, not an oblique-image slope. Authored left/right chamfer
// geometry, the west service ramp and the side stair stay independent.
export const APRON = Object.freeze({
 halfWidth:63,topY:2.30,backZ:-46,backChamfer:15,frontZ:51.395,
 westChamferX:-50.172,eastChamferX:47.708,westChamferSlope:1.17594,eastChamferSlope:1.06036,
 entranceX:-55,entranceHalfDepth:5.6
});
export const front = _x=>APRON.frontZ;
const {halfWidth:X,backZ,backChamfer,frontZ:Z,entranceX,entranceHalfDepth}=APRON;
const west=APRON.westChamferSlope,east=APRON.eastChamferSlope,xW=APRON.westChamferX,xE=APRON.eastChamferX;
const bw=Z-xW*west,be=Z+xE*east;
export const apronNose=Object.freeze([[X,be-X*east],[xE,Z],[xW,Z],[-X,bw-X*west]].map(p=>Object.freeze(p)));
const wm=1/Math.hypot(1,west),em=1/Math.hypot(1,east);
const backExtent=X-backZ-backChamfer;
export function rimDistance(x,z){
 return Math.min(Z-z,(bw+x*west-z)*wm,(be-x*east-z)*em);
}
export function apronTopContains(x,z){
 return Math.abs(x)<=X && z>=backZ && Math.abs(x)-z<=backExtent && rimDistance(x,z)>=0 &&
   !(x<entranceX&&Math.abs(z)<=entranceHalfDepth);
}
// Curb runoff and projected traffic shadow use the same cast planes as the
// paving cap, movement boundary and raised edge. No second visual outline.
const gl=v=>Number.isInteger(v)?v.toFixed(1):String(v);
export const APRON_RIM_GLSL=`
#ifndef F09_APRON_RIM
#define F09_APRON_RIM
const float f09ApronY=${gl(APRON.topY)};
float f09ApronRimZ(vec2 xz){
 return min(min(${gl(Z)},${gl(bw)}+${gl(west)}*xz.x),${gl(be)}-${gl(east)}*xz.x)-xz.y;
}
bool f09ApronTop(vec2 xz){
 return abs(xz.x)<=${gl(X)}&&xz.y>=${gl(backZ)}&&abs(xz.x)-xz.y<=${gl(backExtent)}&&f09ApronRimZ(xz)>=0.&&
        !(xz.x<${gl(entranceX)}&&abs(xz.y)<=${gl(entranceHalfDepth)});
}
#endif
`;
// A single cast shell shared by the exposed bays. Positive-Y top and
// ejected side walls, chamfered base, chipped arris and sloping shoulder.
export function castStop(T){
 const pts=[];
 function ring(y,w,d,c){
   const x=w*.5,z=d*.5;
   return [[-x+c,y,z],[x-c,y,z],[x,y,z-c],[x,y,-z+c],[x-c,y,-z],[-x+c,y,-z],[-x,y,-z+c],[-x,y,z-c]];
 }
 const bands=[ring(0,.985,.917,.054),ring(.038,.993,.925,.048),
   ring(.799,.681,.613,.046),ring(.83,.614,.546,.029)];
 for(let k=1;k<bands.length;k++){
   const a=bands[k-1],b=bands[k];
   for(let i=0;i<8;i++){
     const j=(i+1)%8;
     pts.push(...a[i],...a[j],...b[i],...a[j],...b[j],...b[i]);
   }
 }
 const a=bands[0],b=bands[3];
 for(let i=1;i<7;i++)pts.push(...a[0],...a[i+1],...a[i],...b[0],...b[i],...b[i+1]);
 const shape=new T.BufferGeometry();
 shape.type='CastStop';shape.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 shape.computeVertexNormals();
 return shape;
}

// One indexed drift against the exterior of all three cast faces.
// The shared bevel stations are line intersections, not two loose ribbons.
export function driftToe(pts,uv,faces,noise,hash){
 const points=apronNose;
 const dir=points.slice(1).map(([x,z],i)=>{
   const a=x-points[i][0],b=z-points[i][1],L=Math.hypot(a,b);
   return [b/L,-a/L,L];
 });
 let index=0,last=-1;
 for(let leg=0;leg<3;leg++){
   const [sx,sz,L]=dir[leg],steps=Math.ceil(L/.273);
   const [x0,z0]=points[leg];
   for(let j=(leg?1:0);j<=steps;j++,index++){
     const t=L*j/steps,x=x0-sz*t,z=z0+sx*t;
     let dx=sx,dz=sz;
     const prev=t<1.65,other=dir[leg+(prev?-1:1)];
     if(other){
       const [a,b]=other,d=1+sx*a+sz*b;
       const f=Math.max(0,1-(prev?t:L-t)/1.65);
       dx+=((sx+a)/d-sx)*f;dz+=((sz+b)/d-sz)*f;
     }
     const fade=Math.max(0,Math.min(1,(Math.abs(x)-7.3)/4,(leg===0?t:leg===2?L-t:2)/1.82));
     const broad=noise(x*.19+13,z*.25),rim=noise(x*.51,z*.78),chip=hash(index,137);
     const H=fade*Math.min(.34,Math.max(.125,.207+.238*broad+.127*rim+.036*chip));
     const W=Math.max(.34,.89+1.06*broad+.62*rim+.316*chip);
     const k=pts.length/3;
     for(let i=0;i<5;i++){
       const f=[0,.125,.36,.69,1][i],h=[1.,1.027,.69,.23,0.][i];
       const dis=.17+f*W,px=x+dx*dis,pz=z+dz*dis;
       pts.push(px,h*H+.026*fade*hash(index,i)-.021,pz);
       uv.push(1.5+px/144,.5-pz/144);
       if(last>=0&&i>0)faces.push(last+i-1,k+i-1,last+i,last+i,k+i-1,k+i);
     }
     last=k;
   }
 }
}

// Closure strips are bent around the same return planes as the walls.
// Never leave the raw extruded concrete visible behind a moving camera.
export function rimFlashing(T){
 const pts=[],path=[[63,26],...apronNose,[-63,26]];
 const tangent=path.slice(1).map(([x,z],i)=>{
   const u=x-path[i][0],v=z-path[i][1],L=Math.hypot(u,v);
   return [u/L,v/L];
 });
 function span(a,b,c,d){
   pts.push(...a,...c,...d,...d,...b,...a);
 }
 function cover(j,y,lip){
   const [x,z]=path[j],[u,v]=tangent[j-1],[U,V]=tangent[j];
   const off=lip?.089:.015+(2.15-y)*.11+.029*Math.hypot(1,.11);
   const h=lip?.011:.019, left=j===1?(lip?.108:.042):off, right=j===4?(lip?.108:.042):off;
   const a=[x-h*u+left*v,y,z-h*v-left*u],b=[x+h*U+right*V,y,z+h*V-right*U];
   const d=1+v*V+u*U;
   // Equal-face mitres; the square sidewalls at the outside corners
   // use a shallow folded transition where the batter tapers out.
   const c=(j===1||j===4)?[(a[0]+b[0])*.5,y,(a[2]+b[2])*.5]:
     [x+off*(v+V)/d,y,z-off*(u+U)/d];
   return [a,c,b];
 }
 for(let j=1;j<=4;j++){
   const ring=[cover(j,.018,false),cover(j,2.142,false),cover(j,2.142,true),cover(j,2.30,true)];
   for(let i=1;i<ring.length;i++){
     const a=ring[i-1],b=ring[i];
     for(let k=0;k<2;k++)span(a[k],a[k+1],b[k],b[k+1]);
   }
   const [x,z]=path[j],a=ring[3],p=[x,2.30,z];
   pts.push(...p,...a[1],...a[0],...p,...a[2],...a[1]);
 }
 // Recessed filler in the 38 mm movement joints between cast panels.
 for(let j=1;j<=3;j++){
   const n=j===2?20:5;
   const [x,z]=path[j],[a,b]=path[j+1],[u,v]=tangent[j];
   for(let k=1;k<n;k++){
     const X=x+(a-x)*k/n,Z=z+(b-z)*k/n;
     const p=(s,y)=>[X+s*u+(.027+(2.15-y)*.11)*v,y,Z+s*v-(.027+(2.15-y)*.11)*u];
     span(p(-.019,.019),p(.019,.019),p(-.019,2.142),p(.019,2.142));
   }
 }
 const shape=new T.BufferGeometry();
 shape.type='Folded concrete joints';
 shape.setAttribute('position',new T.Float32BufferAttribute(pts,3));shape.computeVertexNormals();
 return shape;
}
