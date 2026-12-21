import {nr19Surface} from './relief-cast-n4.js';
import {reliefHall} from './relief-hall.js';
// The north heat exchange is an elevated enclosed gallery between two
// service buildings. Coordinates are world metres; profiles are Z,Y and
// travel along +X. The street and the six lots stay independently usable.
export const northRoad=[[50,-58],[50,-68],[47.2,-83],[44.18,-108],[43.8,-124],[43.8,-192]];
export const eastLoop=[[83,-69],[81.24,-82],[78.75,-101],[78.75,-113],[79.06,-124.5],[79.75,-135]];
export const jettyZ=-125.00;
export const ribs=[3.06,28.91,51.81,74.83];
export const hallEnds=[-24,82.40];

// Shared longitudinal coordinates. Even at a span change, the operational
// windows and their frame joints move together, including in compact mode.
export function northBays(){
 const starts=[hallEnds[0],...ribs.map(x=>x+1.046)];
 const ends=[...ribs.map(x=>x-3.148),hallEnds[1]];
 return starts.map((a,j)=>{
   const b=ends[j],w=b-a,n=Math.max(3,Math.round(w/1.589));
   return {a,b,w,m:(a+b)*.5,n,step:w/n,faceZ:jettyZ+2.103};
 });
}

export function northSpine({ctx,T,add,pipe,mineral,box,beam,block,compact,plinth,metal,glass,ice,light,unit}) {
 const p=[],colors=[],idx=[],cache=new Map(),Z=jettyZ;
 const C=v=>{
   if(!cache.has(v))cache.set(v,new T.Color(v).toArray());
   return cache.get(v);
 };
 const point=(x,t)=>[x,t[1],Z+t[0]];
 // A simple section is swept from a to b without interior coaxial plates.
 // Split the vertices by normal plane. A side bevel is actual formwork,
 // not a line painted on a camera-facing panel.
 function prism(a,b,shape,matter,closed=3,end=shape){
   const n=shape.length;
   for(let i=0;i<n;i++){
     const v=shape[i],w=shape[(i+1)%n],c=C(v[2]??matter),k=p.length/3;
     p.push(...point(a,v),...point(b,end[i]),...point(b,end[(i+1)%n]),...point(a,w));
     colors.push(...c,...c,...c,...c);
     idx.push(k,k+1,k+2,k,k+2,k+3);
   }
   if(!closed)return;
   const triangles=T.ShapeUtils.triangulateShape(shape.map(a=>new T.Vector2(a[0],a[1])),[]);
   for(let j=0;j<2;j++)if(closed&(1<<j)){
    const k=p.length/3,x=j?b:a,c=C(matter);
    for(const v of (j?end:shape)){p.push(...point(x,v));colors.push(...c)}
    for(const [u,v,w] of triangles)if(j)idx.push(k+u,k+w,k+v);else idx.push(k+u,k+v,k+w);
   }
 }
 const frost=0xd0cfd0, alloy=0x999795, bands=0x74706d, lining=0x545353, zinc=0x9b9994;
 // Top trough and two snow-catching ledges formed in one watertight edge.
 const boxSection=[
  [-2.06,3.822,0x595959],[2.018,3.822,0x6f6b67],[2.018,4.518,0x68635f],
  [2.292,4.73,0x91908d],[2.292,5.687,ice],[1.997,5.687,0x57575d],[1.997,7.154,lining],
  [2.292,7.154,zinc],[2.292,8.003,0xa9a6a1],[1.861,8.434,0xc9cacd],
  [1.381,8.434,bands],[1.381,8.131,0x8b8987],[-.528,8.131,0xf2f2ef],
  [-1.525,8.131,0xa7a6a4],[-1.525,8.422,0xd2d0cc],[-1.939,8.422,light],
  [-2.315,7.98,zinc],[-2.315,7.10,plinth],[-2.088,7.10,0x666266],[-2.088,5.521,frost],
  [-2.315,5.521,zinc],[-2.315,4.30,bands]
 ];
 // A double expansion joint. One full-depth head and one slim clamp
 // enclose the tapered yoke; the gallery continues between the two.
 // A transverse asymmetric folded jaw: the crown is a ruled surface,
 // not a Z-profile rotated to face a single observer. In the longitudinal
 // sweep, the outer bevel runs at a fixed gradient through the three rings.
 function cheek(h,c){
   return [[-2.119,3.499,plinth],[2.119,3.499,0x7a746e],[2.923,4.548,alloy],
     [2.923,8.625,0x97948f],[2.923-.88*(h-8.625),h,c],
     [-2.867+.16*(h-8.831),h,alloy],[-2.867,8.831,alloy],[-2.867,4.436,bands]];
 }
 const pedestal=[
  [-2.504,-.042,plinth],[1.642,-.042,0x908e89],[1.642,.35,bands],
  [1.527,.57,0xaaa79f],[1.527,3.146,bands],[-2.373,3.146,alloy],
  [-2.373,.57,bands],[-2.504,.35,alloy]
 ];
 function chair(x){
   const center=x-1.389;
   prism(x-.553,x+.553,pedestal,0x4d4b49);
   prism(x-2.873,x+1.019,[[-2.403,3.146,lining],[1.792,3.146,zinc],
      [1.792,3.499,metal],[-2.403,3.499,bands]],zinc);
   prism(x-3.148,x-1.648,cheek(9.036,0x979998),0x666461,1,cheek(10.313,0x979998));
   prism(x-1.648,x-1.106,cheek(10.313,0x9f9d98),0x777571,0);
   prism(x-1.106,x-.418,cheek(10.313,0xaba9a7),0x777571,2,cheek(9.767,0xaba9a7));
   prism(x+.116,x+.680,cheek(10.188,0xb5b4b2),0x797572,1);
   prism(x+.680,x+1.046,cheek(10.188,0xb0afad),0x777571,2,cheek(9.883,0xb0afad));
   prism(x-.418,x+.116,boxSection,alloy,0);
   if(!compact)for(const s of [-1,1]){
     const z=s>0?2.923:-2.867;
     box(center-.224,7.03,Z+z+.029*s,.146,1.268,.061,bands);
     box(x-.284,1.818,Z+(s>0?1.553:-2.399),.097,2.311,.054,0x67615d);
   }
   block(x,Z-.431,1.12,4.164,-.1,3.146);
   block(x-1.051,Z+.017,4.20,5.88,3.145,10.32);
 }
 for(const x of ribs)chair(x);
 // The blind outermost bearing stops short of the east apartment road.
 // Position by the tower feet, never by a percentage of the bay.
 for(const x of [-1.72,8.285,24.2,33.96,47.995,56.61,70.47]){
   prism(x-.369,x+.369,[[-2.032,-.041],[.071,-.041,0x97958e],[.071,2.687,light],
     [1.872,3.42,alloy],[1.872,3.822,bands],[-2.032,3.822]],0x5b5957);
   block(x,Z-.9805,.748,2.12,-.1,2.687);
   block(x,Z-.08,.748,3.915,2.687,3.822);
 }
 for(const {a,b,m,w,n,step} of northBays()){
   prism(a,b,boxSection,alloy,0);
   block(m,Z,w,4.63,3.82,8.44);
   for(const s of [-1,1]){
      const z=s>0?2.049:-2.140;
      box(m,6.393,Z+z,w-.027,1.392,.108,0x464d57);
      for(let k=1;k<n;k++){
        const x=a+k*step;box(x,6.398,Z+z+.081*s,.051,1.401,.056,k%4===0?alloy:bands);
        if(!compact&&k%4===0)box(x,7.504,Z+(s>0?2.312:-2.335),.038,.675,.043,bands);
      }
      if(!compact){
       box(m,5.759,Z+z+.136*s,w-.075,.059,.056,0x635f5a);
       box(m,6.991,Z+z+.136*s,w-.075,.069,.056,0x73716b);
      }
   }
   if(!compact)for(let k=1;k<n;k+=3)box(a+step*k,8.143,Z-.04,.095,.028,2.46,0x807871);
   if(!compact&&w>14)for(const s of [-1,1]){
       // The flexible loop clears both the loading lane and the large
       // bearing; both shoes clamp to the underside of the cast slab.
       const hook=xx=>{box(xx,3.731,Z+s*1.052,.137,.185,.121,metal);return [xx,3.672,Z+s*1.052]};
       const span=w*.209;
       let prev=hook(m-span);
       const end=hook(m+span);
       for(let i=1;i<=9;i++){
         const t=i/9,u=2*t-1;
         const next=i===9?end:[m+span*u,3.672-.303*(1-u*u),Z+s*1.052];
         beam(...prev,...next,.044,0x4b4949,unit);prev=next;
       }
   }
 }
 reliefHall({prism,box,block,compact,plinth,metal,glass,ice,light,pipe});
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
 add(g,nr19Surface(ctx,mineral(new T.MeshLambertMaterial({vertexColors:true}),'facade')),'Factory district · northern relief spine');
}
