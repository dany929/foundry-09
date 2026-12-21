import {HALL_JOINTS,LOCK_JOINTS,STEEL,lockOpening,DRAIN,DRAINS,BORE_PLATE} from './interior-joints.js';
// Foundry 09 • primary architectural section. Coordinates are metres.
// The visible floor, collision and walk surfaces reference the same datums.
export const INTERIOR_PLAN=Object.freeze({
 floor:10, clearTop:28.50, hall:Object.freeze({xMin:-9.40,xMax:9.40,zMin:-13,zMax:8}),
 airlock:Object.freeze({xMin:-3.80,xMax:3.80,zMin:8,zMax:14.11,ceiling:14.70,portal:2.70}),
 stair:Object.freeze({xMin:-8.55,xMax:-6.15,zHigh:-6.73,zLow:5.40,topY:14.20,risers:24}),
 gallery:Object.freeze({xMin:-9.37,xMax:-5.80,zMin:-10.70,zMax:-6.73,topY:14.20})
});
const {stair,gallery,floor}=INTERIOR_PLAN;
const reach=(h,y)=>y+.58>=h;
export function interiorFloor(x,z,y=floor){
 const t=(stair.zLow-z)/(stair.zLow-stair.zHigh);
 if(x>=stair.xMin && x<=stair.xMax && t>=0 && t<=1){
   const h=floor+(stair.topY-floor)*t;
   if(reach(h,y))return h;
 }
 if(x>=gallery.xMin && x<=gallery.xMax && z>=gallery.zMin && z<=gallery.zMax && reach(gallery.topY,y))
   return gallery.topY;
}

export default function buildInteriorShell(ctx){
 const {THREE:T,scene,registerCollider:solid=()=>{},registerGround=()=>{}}=ctx;
 const root=new T.Group();root.name='Foundry 09 / Architectural interior';scene.add(root);
 let part='hall';
 const batches=new Map(),colors={};
 const concrete='#a8a194', pale='#bcafa0', dark='#77736b', sand='#948a7d', shadow='#4c4b48';
 const iron='#55575c', black='#2e343a', steel='#81858a', oxide='#645346', amber='#997142';
 const pairs=[-1,1];
 function attr(role){
   const id=part+'/'+role;
   return batches.get(id)??(batches.set(id,{p:[],c:[],smooth:[],part,role}),batches.get(id));
 }
 function tri(a,b,c,role,col,na=null,nb=na,nc=na){
   const data=attr(role), k=colors[col]??(colors[col]=new T.Color(col));
   if(na)data.smooth.push(data.p.length,...na,...nb,...nc);
   data.p.push(...a,...b,...c);for(let q=0;q<3;q++)data.c.push(k.r,k.g,k.b);
 }
 function quad(a,b,c,d,role,col,na=null,nb=na,nc=na,nd=na){
   tri(a,b,c,role,col,na,nb,nc);tri(a,c,d,role,col,na,nc,nd);
 }
 function tubePath(r,n){return Array.from({length:n},(_,i)=>[r*Math.cos(2*Math.PI*i/n),r*Math.sin(2*Math.PI*i/n)])}
 function rect(w,d,ch=0){
   const x=w*.5,z=d*.5,c=Math.min(ch,x*.499,z*.499);
   return c?[[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c]]
           :[[-x,-z],[x,-z],[x,z],[-x,z]];
 }
 function meshRings(rings,role,col,start=true,finish=true){
   const first=rings[0],last=rings.at(-1),n=first.length;
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     for(let k=1;k<rings.length;k++)quad(rings[k-1][i],rings[k][i],rings[k][j],rings[k-1][j],role,col);
     if(i===0||i===n-1)continue;
     if(start)tri(first[0],first[i],first[j],role,col);
     if(finish)tri(last[0],last[j],last[i],role,col);
   }
 }
 function brick(x,b,z,w,h,d,role,col,ch=0,endBevel=0,topOnly=false){
   const e=Math.min(endBevel,.24*Math.min(w,h,d));
   const outline=rect(w,d,ch);
   // Preserve the existing outer outline. Thin planar bevels on the end
   // faces convert a razor blackout to a real highlight at close range.
   const cap=e?rect(w-2*e,d-2*e,ch>0?Math.max(.001,ch-(2-Math.SQRT2)*e):0):outline;
   const at=(p,y)=>p.map(([u,v])=>[x+u,y,z+v]);
   const low=e&&!topOnly?[at(cap,b),at(outline,b+e)]:[at(outline,b)];
   const high=e?[at(outline,b+h-e),at(cap,b+h)]:[at(outline,b+h)];
   meshRings([...low,...high],role,col);
 }
 // Replace the knife-edge vertical blackout with a shoe rising continuously
 // from the existing slab. The visible steel width is measured on its top.
 function joint(x,b,z,w,h,d,col){
   const ring=(width,y)=>rect(w,width).map(([u,v])=>[x+u,y,z+v]);
   meshRings([ring(d+2*STEEL.splay,b),ring(d,b+h)],'iron',col);
 }
 function span(x0,x1,y0,y1,z0,z1,role,col,ch=0){
   brick((x0+x1)*.5,y0,(z0+z1)*.5,x1-x0,y1-y0,z1-z0,role,col,ch)
 }
 function polyInZ(profile,z0,z1,role,col){
   // Same two-dimensional winding as the beam section.
   meshRings([z0,z1].map(z=>profile.map(([x,y])=>[x,y,z])),role,col);
 }
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function norm(a){const L=Math.sqrt(dot(a,a))||1;return a.map(v=>v/L)}
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function along(a,b,path,role,col){
   const d=norm(b.map((v,i)=>v-a[i])),ex=norm(cross(Math.abs(d[1])>.998?[0,0,1]:[0,1,0],d)),ey=cross(ex,d);
   meshRings([a,b].map(p=>path.map(([u,v])=>p.map((x,i)=>x+u*ex[i]+v*ey[i]))),role,col);
 }
 function beam(a,b,w,h,role,col,ch=0){along(a,b,rect(w,h,ch),role,col)}
 function pipe(a,b,r,col,n=10){
   // Use analytically radial vertex normals only on the rolled mantle. The
   // backing cap still meets the tube at a sharp flange. Neither tessellation
   // nor diameter changes, and grazing light can move continuously.
   const d=norm(b.map((v,i)=>v-a[i]));
   const ex=norm(cross(Math.abs(d[1])>.998?[0,0,1]:[0,1,0],d)),ey=cross(ex,d);
   const normal=tubePath(1,n).map(([u,v])=>ex.map((x,k)=>u*x+v*ey[k]));
   const ring=c=>normal.map(v=>c.map((x,k)=>x+r*v[k]));
   const A=ring(a),B=ring(b);
   for(let i=0;i<n;i++){
     const j=(i+1)%n;quad(A[i],B[i],B[j],A[j],'iron',col,normal[i],normal[i],normal[j],normal[j]);
     if(i===0||j===0)continue;
     tri(A[0],A[i],A[j],'iron',col);tri(B[0],B[j],B[i],'iron',col);
   }
 }
 // Parallel-to-z service runs share a half-phased lathe profile. The wall
 // side of every collar is flat, so the shoe can seat on the actual surface.
 function lathedLine(ox,y,n){
     const step=2*Math.PI/n,phase=Math.PI/n;
     const normals=Array.from({length:n},(_,i)=>[Math.cos(phase+i*step),-Math.sin(phase+i*step),0]);
     return function lathe(profile,col){
       let prev=null,rad=0;
       for(const [z,rr] of profile){
         const ring=normals.map(v=>[ox+rr*v[0],y+rr*v[1],z]);
         if(prev)for(let i=0;i<n;i++){
           const j=(i+1)%n;
           if(rad===rr)quad(prev[i],ring[i],ring[j],prev[j],'iron',col, normals[i],normals[i],normals[j],normals[j]);
           else quad(prev[i],ring[i],ring[j],prev[j],'iron',col);
         }
         prev=ring;rad=rr;
       }
     }
 }
 function obstacle(x,z,w,d,b,t){solid(x-w*.5,z-d*.5,x+w*.5,z+d*.5,b,t)}
 
 // Decompression throat: deep light baffles lower than the hall roof, two
 // inset bands of stain darkened concrete, and an open hexagonal lintel.
 part='vestibule';
 span(-3.81,3.81,9.995,10.015,7.846,14.49,'floor','#948d81');
 for(const s of pairs){
   // All fixed steel terminates before the shutter. Its deepest inward
   // return is z=13.790, including the small transverse lifting ribs.
   const stop=13.767;
   const wall=(a,b,lo,hi,z0,z1,role,c,ch=0,e=0)=>
     brick(s*(a+b)*.5,lo,(z0+z1)*.5,b-a,hi-lo,z1-z0,role,c,ch,e);
   wall(3.748,3.800,10.015,14.500,8,stop,'board',dark);
   wall(3.6825,3.748,10.015,14.500,8,8.610,'iron',shadow);
   // There is a 5 mm gasket above the walking slab. The three base
   // covers stop on either side of each transverse steel key.
   wall(3.674,3.748,10.020,10.246,8.610,13.710,'iron',black);
   const spread=STEEL.lockWidth*.5+STEEL.splay+.001;
   let begin=8.61;
   for(const z of LOCK_JOINTS)if(z>begin){
     wall(3.677,3.748,10.015,10.020,begin,z-spread,'iron',shadow);
     begin=z+spread;
   }
   for(let k=0;k<3;k++){
     const a=[8.610,10.016,12.018][k],b=[9.946,11.948,13.710][k];
     wall(3.6825,3.748,10.246,11.40,a,b,'paint',k===1?oxide:sand,.008);
     wall(3.696,3.748,11.40,11.42,a,b,'iron',black);
     wall(3.6845,3.748,11.42,14.340,a,b,'board',k===1?concrete:pale,.007);
     wall(3.6845,3.748,14.340,14.500,a,b,'iron',shadow);
     // Vertical reveals key into the actual lining instead of punching
     // through it. Keep the slender pair and the shadow between them.
     if(k!==2){
       wall(3.676,3.748,10.246,14.50,b,b+.070,'iron',black);
       for(const [A,B] of [[b-.042,b+.027],[b+.043,b+.112]]){
         const left=A<b;
         const split=left?b:b+.07;
         wall(3.6075,3.676,10.246,14.50,A,B,'iron',iron,.010);
         const l=left?A:split,r=left?split:B;
         wall(3.676,3.6825,10.246,11.40,l,r,'iron',shadow);
         wall(3.676,3.6845,11.42,14.50,l,r,'iron',shadow);
       }
     }
     for(const z of [a+.160,b-(k===0?.101:.160)])for(const y of [11.65,14.12]){
       pipe([s*3.6845,y,z],[s*3.6735,y,z],.047,shadow,10);
       pipe([s*3.6735,y,z],[s*3.6365,y,z],.032,steel,6);
     }
   }
   // Folded guide on the stationary face of the moving leaf. Its broad
   // back sits over the floor key, clear of both the drain and the lift.
   wall(3.4785,3.748,10.020,14.500,13.710,stop,'iron',black,.006);
   wall(3.4215,3.4785,10.020,14.500,13.712,13.765,'iron',steel,.007);
   wall(3.359,3.6075,14.223,14.500,8.678,13.710,'iron',iron,.035,.009);
   wall(3.396,3.570,14.196,14.223,8.721,13.674,'iron',shadow,.025,.005);
   // A pair of airlock service lines. The original lines ran through
   // mullions and stopped in free air. Feed them from the pier into an
   // enclosure carried by the concrete wall, behind the walk boundary.
   const stops=[8.963,9.801,11.018,12.258,13.162];
   const wallFace=3.6845,shoeFace=3.6635,manifold=13.548;
   const lineX=3.537,n=12,band=.056,r=.038,cc=Math.cos(Math.PI/n);
   const xEnd=3.462;
   brick(s*(wallFace+xEnd)*.5,11.922,manifold+.078,wallFace-xEnd,.465,.156,'iron',shadow);
   for(const y of [11.959,12.352])
     pipe([s*xEnd,y,manifold+.078],[s*(xEnd-.014),y,manifold+.078],.013,steel,6);
   for(const z of stops){
     brick(s*(wallFace+shoeFace)*.5,11.923,z,wallFace-shoeFace,.438,.119,'iron',shadow);
     for(const y of [11.965,12.322])
       pipe([s*shoeFace,y,z],[s*(shoeFace-.016),y,z],.012,steel,6);
   }
   for(const y of [12.05,12.24]){
     const lathe=lathedLine(s*lineX,y,n),col=y<12.10?oxide:iron;
     const tangent=lineX+band*cc;
     lathe([[8.61,band],[8.65,band],[8.65,r]],steel);
     let z0=8.65;
     for(const z of stops){
       // Each collar replaces the section it surrounds, not a second solid.
       lathe([[z0,r],[z-.038,r]],col);
       lathe([[z-.038,r],[z-.038,band],[z+.038,band],[z+.038,r]],steel);
       z0=z+.038;
       brick(s*(tangent+shoeFace)*.5,y-.011,z,shoeFace-tangent,.022,.057,'iron',iron);
     }
     lathe([[z0,r],[manifold-.043,r]],col);
     lathe([[manifold-.043,r],[manifold-.043,band],[manifold,band]],steel);
   }
   obstacle(s*3.61,11.31,.46,6.43,9.99,14.75);
 }
 // Flat underside at 14.500 m is shared by the sign and both light trays.
 // The backing meets the real concrete soffit at 14.700 m. Gaskets occupy
 // the joint instead of overlapping adjacent cassettes. Stop at the slider.
 span(-3.800,3.800,14.593,14.700,8.000,13.767,'board',dark);
 span(-3.800,3.800,14.500,14.593,8.000,8.650,'iron',iron);
 for(const [a,b,col] of [[8.650,10.018,dark],[10.056,12.021,'#807c75'],[12.059,13.767,dark]]){
   brick(0,14.500,(a+b)*.5,7.60,.093,b-a,'board',col,.013,.005);
   if(b<13.767){
     span(-3.800,3.800,14.500,14.593,b,b+.038,'iron',black);
     span(-2.765,2.765,14.478,14.500,b-.012,b+.050,'iron',iron,.007);
   }
 }
 // The two ceiling conduits now have a true cross-section and a clear
 // air gap. The six collars flank the access lids, rather than running
 // through a longer rectangular solid. All end castings bear from above.
 for(const s of pairs){
   const tray=(a,b,y0,y1,z0,z1,role,c,ch=0,e=0)=>
     brick(s*(a+b)*.5,y0,(z0+z1)*.5,b-a,y1-y0,z1-z0,role,c,ch,e);
   for(const [a,b] of [[8.660,8.759],[13.627,13.747]])
     tray(2.783,3.331,14.216,14.500,a,b,'iron',iron,.012,.007);
   const cy=14.356,rx=2.935,n=12,r=.048,rr=.071,collarX=rx+rr*Math.cos(Math.PI/n);
   const lathe=lathedLine(s*rx,cy,n);
   lathe([[8.759,rr],[8.811,rr],[8.811,r]],steel);
   let from=8.811;
   for(const [a,b] of [[8.759,10.016],[10.016,12.055],[12.055,13.627]]){
     const trim=.015;
     tray(3.077,3.326,14.291,14.500,a,b,'paint',shadow,.011);
     tray(3.082,3.321,14.268,14.291,a+trim,b-trim,'iron',iron,.020,.005);
     tray(3.103,3.300,14.259,14.268,a+.037,b-.037,'paint','#676661',.016,.002);
     for(const z of [a+.227,b-.227]){
       lathe([[from,r],[z-.034,r]],black);
       lathe([[z-.034,r],[z-.034,rr],[z+.034,rr],[z+.034,r]],steel);
       from=z+.034;
       tray(collarX,3.077,cy-.014,cy+.014,z-.024,z+.024,'iron',iron);
       for(const x of [3.131,3.272])
         pipe([s*x,14.259,z],[s*x,14.245,z],.016,shadow,6);
     }
   }
   lathe([[from,r],[13.575,r]],black);
   lathe([[13.575,r],[13.575,rr],[13.627,rr]],steel);
 }
 for(const z of LOCK_JOINTS){
   const clear=lockOpening(z),end=STEEL.lockSpan*.5;
   if(clear)for(const s of pairs)joint(s*(clear+end)*.5,10.015,z,end-clear,.005,STEEL.lockWidth,iron);
   else joint(0,10.015,z,z<8.61?5.34:STEEL.lockSpan,.005,STEEL.lockWidth,iron);
   for(let u of [-1.5,1.5])brick(u,10.015,z+.12,.37,.0018,.053,'safety',amber);
 }
 // The physical aperture shares the light's clear width and height.
 // Leave the actual transverse drain open under both stepped jamb feet.
 const half=2.670,jamb=2.748,flange=2.974,cheek=3.6825;
 const collarBack=8.610,collarFront=7.385,capY=14.345;
 const drain=DRAINS.find(d=>Math.abs(d.z-8.41)<.01);
 const trench=drain.span*.5+DRAIN.end+.002;
 const aZ=drain.z-DRAIN.width*.5-.001,bZ=drain.z+DRAIN.width*.5+.001;
 for (const s of pairs){
   const part=(a,b,y0,y1,z0,z1,role,c,ch=0,e=0)=>
     brick(s*(a+b)*.5,y0,(z0+z1)*.5,b-a,y1-y0,z1-z0,role,c,ch,e);
   part(half,cheek,10.013,10.033,collarFront,7.846,'iron',shadow);
   part(trench,cheek,10.015,10.033,7.846,collarBack,'iron',shadow);
   part(half,trench,10.015,10.033,7.846,aZ,'iron',shadow);
   part(half,trench,10.015,10.033,bZ,collarBack,'iron',shadow);
   part(half,jamb,10.015,10.033,collarBack,8.65,'iron',shadow);
   part(half,jamb,10.033,10.299,collarFront,8.65,'iron',iron);
   part(half,jamb,10.299,14.267,collarFront,7.506,'iron',iron);
   part(half,jamb,10.299,14.267,7.506,8.529,'board',concrete);
   part(half,jamb,10.299,14.267,8.529,8.65,'iron',iron);
   part(half,jamb,14.267,capY,collarFront,8.65,'iron',iron);
   part(jamb,flange,10.033,capY,collarFront,7.443,'iron','#595855',.006,.004);
   part(jamb,flange,10.033,capY,7.443,8.552,'board',sand);
   part(jamb,flange,10.033,capY,8.552,collarBack,'iron','#595855',.006,.004);
   part(flange,cheek,10.033,capY,collarFront,collarBack,'board',concrete,.041);
   for(const t of pairs){
     const z=t<0?collarFront:collarBack;
     part(jamb,flange,10.033,10.266,Math.min(z,z+t*.027),Math.max(z,z+t*.027),'paint',oxide,.006,.003);
     for(let i=0;i<8;i++){
       const p=d=>[s*2.857,10.48+i*.469,z+t*d];
       pipe(p(0),p(.015),.057,shadow,12);
       pipe(p(.015),p(.045),.038,steel,6);
     }
   }
   obstacle(s*3.23,7.97,1.01,1.263,10,15.62);
 }
 span(-cheek,cheek,capY,14.395,collarFront,8.65,'iron','#494d4c');
 span(-cheek,cheek,14.395,14.500,collarFront,8.65,'board',sand);
 // Soft rear shoulder returns up to the soffit, never into the exterior.
 brick(0,14.500,7.7265,2*cheek,2.515,.547,'board',concrete,.054,.016);
 for(const y of [14.876,16.635])for(const x of [-3.146,-1.921,-.640,.640,1.921,3.146]){
   pipe([x,y,7.453],[x,y,7.444],.044,'#625e57',10);
   pipe([x,y,7.444],[x,y,7.434],.029,'#6f6d65',6);
 }
 span(-cheek,cheek,14.500,14.692,8,8.1405,'board',dark);
 // Brackets meet the inclined back face of the enamel nameplate and
 // each ceiling shoe. Side profiles remain closed even from below.
 {
   const {y,z,depth,tilt,dx}=BORE_PLATE;
   const sin=Math.sin(tilt),cos=Math.cos(tilt);
   const edge=v=>[y+cos*v+sin*depth,z+sin*v-cos*depth];
   const ledge=y+.222;
   const profile=[edge(.049),edge(.139),[ledge,z+.010],[ledge,z-.098]];
   for(const s of pairs){
     meshRings([s*dx-.024,s*dx+.024].map(x=>profile.map(([a,b])=>[x,a,b])),'iron',iron);
     brick(s*dx,ledge,z-.045,.036,14.452-ledge,.038,'iron',steel,.003);
   }
 }

 part='hall';
 // The slab is shallow so it cannot change the exterior's paved apron; the
 // 15-mm reveal lets the original pavement continue across the entry seam.
 span(-9.399,9.399,9.975,10.013,-13.014,7.846,'floor','#8b8479');
 for(const z of HALL_JOINTS)for(const s of pairs){
   joint(s*STEEL.hallOffset,10.013,z,STEEL.hallSpan,.008,STEEL.hallWidth,'#625a50');
 }
 for(const s of pairs){
   // Leave an actual break on each steel joint. The old 8 mm raised
   // paint shared a plane with every steel strip, causing temporal crawl.
   const paintGap=STEEL.hallWidth*.5+STEEL.splay+.002;
   let paintFrom=-12.83;
   for(const cut of [...HALL_JOINTS,7.75+paintGap]){
     const end=cut-paintGap;
     brick(s*4.41,10.013,(paintFrom+end)*.5,.031,.0018,end-paintFrom,'paint','#736556');
     paintFrom=cut+paintGap;
   }
   // Discontinuous floor delineators lead to maintenance aisles rather than
   // implying the central turbine footprint is traversable.
   for(const z of [-11.41,-8.2,-4.66,-1.15,2.34,5.52]){
     brick(s*4.54,10.013,z,.095,.0018,.95,'safety',z===5.52?amber:'#8d785e');
     brick(s*4.70375,10.013,z+.41,.2325,.0018,.074,'safety',amber);
   }
   // The outer wing starts at |x|=9.400. Line the actual reveal rather
   // than letting raw exterior concrete show through as a black slot.
   const side=(a,b,y0,y1,z0,z1,role,c,ch=0,cap=0)=>
     brick(s*(a+b)*.5,y0,(z0+z1)*.5,b-a,y1-y0,z1-z0,role,c,ch,cap);
   const stud=(x,y,z,r,c=steel)=>{
     pipe([s*x,y,z],[s*(x-.007),y,z],r,shadow,10);
     pipe([s*(x-.007),y,z],[s*(x-.020),y,z],r*.695,c,6);
   };
   const bays=[[-12.892,-8.825],[-8.590,-3.610],[-3.415,1.895],[1.975,7.879]];
   const nearWall=9.309;
   side(9.210,9.4,10.013,10.32,-12.892,7.879,'iron',shadow,.011,.005);
   for(let i=0;i<bays.length;i++){
     const [a,b]=bays[i];
     side(9.339,9.4,10.32,11.889,a,b,'paint',i%2===0?'#776858':'#766d61',.016,.006);
     side(nearWall,9.4,11.907,18.206,a,b,'board',i%2===0?concrete:'#8b857a',.022,.005);
     side(nearWall,9.4,18.224,21.24,a,b,'board',i%2===0?sand:dark,.019,.005);
     side(nearWall,9.4,24.72,28.37,a,b,'board',dark,.019,.005);
     for(const y of [11.889,18.206])side(9.365,9.4,y,y+.018,a,b,'iron',shadow);
     const rails=i===0?[[a+.028,-12.115],[-11.285,b-.028]]:
       i===3?[[a+.028,6.385],[7.215,b-.028]]:[[a+.028,b-.028]];
     for(const [lo,hi] of rails){
       side(9.246,nearWall,14.54,14.603,lo,hi,'iron',shadow,0,.008);
       side(9.2415,nearWall,17.62,17.704,lo,hi,'iron',shadow,0,.009);
     }
     for(const z of [a+.352,b-.352]){
       for(const y of [12.31,15.12,17.77,20.77,25.15,27.89])
         if(!(Math.abs(z+2.46)<.749&&y>19.934))stud(nearWall,y,z,.044,'#64625e');
     }
   }
   for(let i=1;i<bays.length;i++){
     const a=bays[i-1][1],b=bays[i][0],mid=(a+b)*.5;
     // Recessed channel with two returned flanges. The lower strip
     // behind the gallery terminates flush against the 14.20 m deck pan.
     for(const [lo,hi] of [[10.32,21.24],[24.72,28.37]]){
       side(9.375,9.4,lo,hi,a,b,'iron','#474843');
       for(const z of [a+.015,b-.015])
         side(9.331,9.375,lo,hi,z-.009,z+.009,'iron','#706f66',.003);
       for(const y of [11.896,14.571,17.662,20.493,25.162,27.084]){
         if(y<lo||y>hi)continue;
         side(9.308,9.331,y-.027,y+.027,a+.005,b-.005,'iron',iron,.003,.002);
         stud(9.308,y,mid,.014,steel);
       }
     }
     if(i===1&&s===-1)side(nearWall,9.331,14.142,14.20,a,b,'iron',iron);
   }
   // Blind relay frames. The return grilles are real folded vanes in a
   // sealed recess: the glass reflects the room, not an invented sky.
   // Each assembly stops at a concrete pier shoulder, never through it.
   side(nearWall,9.4,21.24,24.72,-12.892,7.879,'iron',black);
   function relay(a,b,returnAir=false){
     const w=b-a,left=a+.062,right=b-.062;
     side(9.188,nearWall,21.24,21.565,a,b,'iron','#535353',.011,.008);
     side(9.111,9.188,21.462,21.532,a+.023,b-.023,'iron',steel,.009,.008);
     side(9.191,nearWall,24.422,24.72,a,b,'iron','#484747',.011,.007);
     for(const z of [a,b-.062])side(9.182,nearWall,21.565,24.422,z,z+.062,'iron',iron,.006);
     if(returnAir){
       for(let j=0;j<11;j++){
         const y=21.665+j*.260;
         const profile=[[9.309,y+.106],[9.174,y-.048],[9.174,y-.083],[9.309,y+.071]].map(([x,h])=>[s*x,h]);
         if(s>0)profile.reverse();
         polyInZ(profile,left,right,'iron',j%3?'#555958':'#535657');
       }
     }else{
       const panes=Math.max(1,Math.round(w/.94)),pitch=(right-left+.056)/panes;
       side(9.172,nearWall,22.075,22.149,left,right,'iron',iron,0,.009);
       for(let j=0;j<panes;j++){
         const aa=left+j*pitch,bb=aa+pitch-.056;
         for(const [lo,hi] of [[21.565,22.075],[22.149,24.422]]){
           side(9.246,nearWall,lo,hi,aa,bb,'glaze',j%2?'#535d63':'#4e585e');
           if(j+1<panes)side(9.184,nearWall,lo,hi,bb,bb+.056,'iron',iron,.007);
         }
       }
     }
   }
   relay(-9.655,-6.75);
   relay(-6.75,-4.915,true);
   relay(-4.915,-3.165);
   relay(-1.755,-.145);
   relay(-.145,1.525,true);
   relay(1.525,3.995);
   relay(5.405,6.385);

   // Each return actually enters both column faces rather than running
   // through the concrete and leaving disconnected ends behind the piers.
   // A half-step phase gives the clamps a flat on their wall-facing side.
   const n=16,phase=Math.PI/n,xSeat=9.283;
   const clamps=[-10.74,-7.65,-4.10,-.78,2.89,5.76];
   const za=-11.285,zb=6.385;
   for(const z of clamps){
     brick(s*9.296,17.715,z,.026,1.45,.19,'iron',shadow,.008);
     for(const y of [17.76,19.12])
       pipe([s*xSeat,y,z],[s*(xSeat-.021),y,z],.019,steel,6);
   }
   for(const [y,r,c,ox] of [[17.95,.183,iron,8.98],[18.42,.105,oxide,9.040],[19.01,.094,black,9.052]]){
     const lathe=lathedLine(s*ox,y,n);
     const R=r+.028;
     lathe([[za,R],[za+.045,R],[za+.045,r+.012],[za+.115,r+.012],[za+.115,r]],steel);
     let z0=za+.115;
     for(const z of clamps){
       const rad=r+.034,k=ox+rad*Math.cos(phase);
       lathe([[z0,r],[z-.071,r]],c);
       lathe([[z-.071,r],[z-.071,rad],[z+.071,rad],[z+.071,r]],steel);
       z0=z+.071;
       // Shoe bearing must fit even on the narrowest phased flat.
       brick(s*(k+xSeat)*.5,y-.019,z,xSeat-k,.038,.09,'iron',shadow);
     }
     lathe([[z0,r],[zb-.115,r]],c);
     lathe([[zb-.115,r],[zb-.115,r+.012],[zb-.045,r+.012],[zb-.045,R],[zb,R]],steel);
   }
   obstacle(s*9.35,-2.50,.26,21.2,9.97,28.55);
 }
 // Back of the exchange bay. Preserve the three real mounting depths
 // used by the return bank above, with closed steel joints behind the reveals.
 span(-9.309,9.309,10.013,28.37,-13,-12.969,'iron',shadow);
 for(let i=-4;i<=4;i++){
   const x=i*2.085,a=Math.max(-9.309,x-1.033),b=Math.min(9.309,x+1.033);
   const panel=(lo,hi,face,role,c)=>
     brick(.5*(a+b),lo,.5*(face-12.969),b-a,hi-lo,face+12.969,role,c,.009,.004);
   if(Math.abs(i)>1){
     panel(10.013,13.720,-12.919,'paint',i%2===0?dark:oxide);
     panel(13.738,23.690,-12.903,'board',i%2===0?sand:concrete);
   }else{
     panel(10.013,23.690,-12.919,'board',i===0?concrete:sand);
   }
   panel(23.740,28.370,-12.871,'board',i%2===0?sand:dark);
   if(i!==4)span(b,b+.019,10.013,28.370,-12.969,-12.951,'iron',iron);
   if(Math.abs(i)>1)span(a,b,13.720,13.738,-12.969,-12.944,'iron',iron);
   span(a,b,23.690,23.740,-12.969,-12.922,'iron',shadow);
 }
 for(const s of pairs){
   // This is a *fixed* north inspection cover. Each return, retained
   // stiffener and head plate sits inside the unchanged exclusion contour.
   brick(s*9.3545,10.013,-12.946,.091,18.357,.108,'iron',shadow);
   const x=6.885*s;
   const coat=(a,b,y0,y1,z0,z1,role,c,ch=0,e=0)=>
     brick(x+(a+b)*.5,y0,(z0+z1)*.5,b-a,y1-y0,z1-z0,role,c,ch,e);
   // The feet land to either side of the actual 29 mm floor joint.
   const key=HALL_JOINTS[0],relief=STEEL.hallWidth*.5+STEEL.splay+.002;
   for(const [a,b] of [[-12.919,key-relief],[key+relief,-11.963]])
     coat(-1.550,1.550,10.013,10.079,a,b,'iron',shadow,.017,.005);
   for(const dx of [-.920,.920]){
     coat(dx-.112,dx+.112,10.109,13.678,-12.919,-12.692,'iron',iron,.011);
     coat(dx-.112,dx+.112,13.794,15.798,-12.903,-12.692,'iron',iron,.011);
   }
   coat(-1.544,1.544,10.079,15.880,-12.692,-12.298,'iron',black,.028,.009);
   coat(-1.518,1.518,10.079,10.195,-12.298,-11.963,'iron',iron,.012,.005);
   coat(-1.529,1.529,15.605,15.823,-12.298,-11.957,'iron',iron,.015,.008);
   coat(-.009,.009,10.195,15.605,-12.298,-12.270,'iron',shadow);
   for(const d of pairs){
     const A=d<0?-1.384:.009,B=d<0?-.009:1.384;
     coat(A,B,10.195,15.605,-12.298,-12.236,'paint',s===d?'#666660':'#60605f',.009,.004);
     const u=d*1.4435;
     coat(u-.0545,u+.0545,10.195,15.605,-12.298,-12.129,'iron',shadow,.007);
     coat(u-.0545,u+.0545,10.195,15.605,-12.129,-11.997,'iron','#707172',.010,.008);
     for(let k=0;k<8;k++){
       const y=10.503+k*.686;
       const profile=[[y+.089,-12.236],[y-.086,-12.236],[y-.037,-12.051],[y+.055,-12.051]];
       meshRings([x+A+.039,x+B-.039].map(X=>profile.map(([r,z])=>[X,r,z])),'iron',
                 k===0?'#6d6659':k===7?'#565959':'#444845');
       pipe([x+u,y,-11.997],[x+u,y,-11.991],.033,shadow,10);
       pipe([x+u,y,-11.991],[x+u,y,-11.969],.022,steel,6);
     }
   }
   coat(-1.539,1.539,15.823,15.865,-12.298,-12.113,'iron',steel,.010,.004);
   obstacle(x,-12.52,3.16,1.14,9.99,16.0);
   for(const z of [-11.7,6.8]){
     brick(s*8.9645,10.52,z,.689,15.3,.83,'board',dark,.093);
     // Carry the four end piers through a pressure break to the soffit.
     brick(s*8.9645,25.820,z,.689,.081,.83,'iron',iron,.093);
     brick(s*8.9645,25.901,z,.689,2.384,.83,'board',dark,.093);
     brick(s*8.937,28.285,z,.744,.085,.920,'iron',iron,.069);
     brick(s*8.88975,10.013,z,.6405,.307,.94,'iron',shadow,.095);
     brick(s*8.93925,10.320,z,.7395,.200,.94,'iron',shadow,.095);
     obstacle(s*8.98,z,.821,.94,10,26);
   }
   // One continuous return at each side. The previous outermost panel
   // left 0.77 m of raw exterior shell visible from inside the gallery.
   const wall=(a,b,y0,y1,z0,role,c,ch=0,e=0)=>
     brick(s*(a+b)*.5,y0,(z0+8)*.5,b-a,y1-y0,8-z0,role,c,ch,e);
   wall(cheek,3.81,10.015,10.295,7.846,'iron',shadow);
   wall(3.81,9.309,10.013,10.295,7.831,'iron',shadow);
   // Nameplate is wholly within bay 0. Dressed joints lie at the true stops.
   const bays=[[cheek,5.386],[5.404,7.105],[7.123,8.824],[8.842,9.309]];
   for(let i=0;i<bays.length;i++){
     const [a,b]=bays[i];
     wall(a,b,10.295,14.230,7.897,'paint',i%2?oxide:sand,.014,.006);
     wall(a,b,14.250,24.660,7.879,'board',i===1?sand:concrete,.018,.006);
     wall(a,b,24.690,28.370,7.880,'board',dark,.014,.005);
     wall(a,b,14.230,14.250,7.935,'iron',iron);
     wall(a,b,24.660,24.690,7.935,'iron',shadow);
     if(i!==0)wall(bays[i-1][1],a,10.295,28.37,7.944,'iron',shadow);
   }
   wall(9.309,9.4,10.013,28.37,7.879,'iron',shadow);
   wall(2.906,cheek,17.015,28.37,7.880,'board',dark,.018);
 }
 // Three inspection panels and a cross strap. The top now meets the
 // central return on the roof rather than penetrating it.
 for(let i=-1;i<=1;i++){
   const w=(5.812-.036)/3,x=i*(w+.018),c=i===0?'#92877a':concrete;
   brick(x,17.015,7.9185,w,7.593,.163,'board',c,.018,.008);
   brick(x,24.690,7.9185,w,3.680,.163,'board',dark,.018,.008);
   if(i!==1){
     const gap=x+w*.5+.009;
     brick(gap,17.015,7.969,.018,7.593,.062,'iron',shadow);
     brick(gap,24.690,7.969,.018,3.68,.062,'iron',shadow);
   }
   for(const y of [17.44,24.20,28.11])for(const q of pairs)
     pipe([x+.742*q,y,7.837],[x+.742*q,y,7.802],.041,shadow,8);
 }
 brick(0,24.608,7.872,5.812,.082,.256,'iron',shadow,.017,.007);
 // Rear return bank. Cabinet rails bear on the actual wall panels (the
 // central board, outer boards and high boards have different face depths).
 const blade=(x0,x1,y,back,front,high,low,gauge,c)=>{
   const prof=[[y+high,back],[y+high-gauge,back],[y-low-gauge,front],[y-low,front]];
   meshRings([x0,x1].map(x=>prof.map(([u,v])=>[x,u,v])),'iron',c);
 };
 for(const x of [.847,2.712,4.93]){
   const z=x>3.2?-12.903:-12.919;
   span(x-.073,x+.073,17.314,23.602,z,-12.716,'iron',iron,.011);
   span(x-.073,x+.073,23.762,23.882,-12.871,-12.716,'iron',iron,.011);
 }
 brick(2.89,17.14,-12.580,4.57,6.78,.272,'board','#98948a',.088,.012);
 brick(2.89,17.99,-12.3795,4.22,5.53,.129,'iron','#37393b',.039,.008);
 span(1.01,4.77,18.22,23.23,-12.315,-12.263,'iron',black);
 for(let j=0;j<17;j++){
   const yy=18.427+j*.282;
   blade(1.01,4.77,yy,-12.263,-12.077,.087,.053,.043,j%4?'#545254':'#6d6a61');
 }
 for(const x of [1.075,2.91,4.705]){
   span(x-.056,x+.056,18.22,23.23,-12.077,-11.996,'iron',iron,.012);
   for(const yy of [18.63,22.21])
     pipe([x,yy,-11.996],[x,yy,-11.963],.036,steel,6);
 }
 for(const [a,b] of [[18.048,18.22],[23.23,23.408]]){
   span(.88,4.90,a,b,-12.315,-11.962,'iron',iron,.019);
 }
 // Continuous swept rings in the YZ plane. The wall end and the roof end
 // are seated, collars replace rather than encase a solid tube, and tangent
 // rings at both ends of each offset keep moving highlights unbroken.
 function riser(x,n=12){
   const ring=Array.from({length:n},(_,k)=>{
     const t=(k+.5)*2*Math.PI/n;return [Math.cos(t),Math.sin(t)];
   });
   let prev,oldNorm,oldR;
   return (y,z,dy,dz,r,c)=>{
     const t=Math.hypot(dy,dz);
     const normal=ring.map(([a,b])=>[a,-b*dz/t,b*dy/t]);
     const next=normal.map(([u,v,w])=>[x+r*u,y+r*v,z+r*w]);
     if(prev)for(let i=0;i<n;i++){
       const j=(i+1)%n;
       if(oldR===r)quad(prev[i],next[i],next[j],prev[j],'iron',c,
         oldNorm[i],normal[i],normal[j],oldNorm[j]);
       else quad(prev[i],next[i],next[j],prev[j],'iron',c);
     }
     prev=next;oldNorm=normal;oldR=r;
   };
 }
 const feeds=[
   [-12.18,[17.334,19.222]],[-11.99,[21.641,23.515]],[-12.14,[25.474,27.624]]
 ];
 for(const [,ys] of feeds)for(const y of ys){
   const z=y<24?-12.919:-12.871;
   span(-.517,.577,y-.137,y+.137,z,z+.047,'iron',iron,.009);
   for(const x of [-.454,.528])for(const j of pairs){
     pipe([x,y+j*.087,z+.047],[x,y+j*.087,z+.067],.021,steel,6);
   }
 }
 for(const [x,r,c] of [[-.279,.137,iron],[.078,.126,oxide],[.435,.107,iron]]){
   const ring=riser(x),b=r+.027;
   const start=16.47,R=.358;
   ring(start,-12.919,0,1,b,steel);
   ring(start,-12.851,0,1,b,steel);ring(start,-12.851,0,1,r,steel);
   for(let j=0;j<=7;j++){
     const a=j*Math.PI/14,cos=Math.cos(a),sin=Math.sin(a);
     ring(start+R*(1-cos),-12.18-R*(1-sin),sin,cos,r,c);
   }
   for(let k=0;k<feeds.length;k++){
     const [z,heights]=feeds[k];
     for(const y of heights){
       const lo=y-.059,hi=y+.059;
       ring(lo,z,1,0,r,c);ring(lo,z,1,0,b,steel);
       ring(hi,z,1,0,b,steel);ring(hi,z,1,0,r,steel);
       const eye=z-b*Math.cos(Math.PI/12);
       const wall=(y<24?-12.919:-12.871)+.047;
       span(x-.030,x+.030,y-.032,y+.032,wall,eye,'iron',iron);
     }
     if(k<2){
       const y0=k===0?19.61:23.92,L=k===0?.51:.54,d=feeds[k+1][0]-z;
       for(let m=0;m<=6;m++){
         const t=m/6;
         ring(y0+L*t,z+d*t*t*(3-2*t),L,6*d*t*(1-t),r,c);
       }
     }
   }
   ring(28.292,-12.14,1,0,r,c);ring(28.292,-12.14,1,0,b,steel);
   ring(28.37,-12.14,1,0,b,steel);
 }
 // A second service case hangs from two returned rails. Both small
 // elbows terminate on the same concrete board behind the case.
 for(const x of [-2.951,-2.009]){
   span(x-.090,x+.090,14.39,16.75,-12.919,-12.736,'iron',iron,.010);
 }
 brick(-2.48,14.30,-12.402,1.66,2.54,.668,'paint','#747065',.083,.021);
 brick(-2.48,14.45,-12.019,1.43,2.26,.098,'iron',iron,.019,.007);
 for(let j=0;j<5;j++)
   blade(-3.095,-1.865,14.752+j*.367,-11.97,-11.882,.075,.044,.036,shadow);
 for(const x of [-3.118,-1.842]){
   span(x-.023,x+.023,14.53,16.61,-11.970,-11.866,'iron',steel,.007);
   for(const y of [14.67,15.57,16.46])
     pipe([x,y,-11.866],[x,y,-11.846],.016,iron,6);
 }
 for(const x of [-2.951,-2.009]){
   const ring=riser(x),r=.091,b=.117,R=.31,Z=-12.324;
   ring(16.84,Z,1,0,b,steel);ring(16.908,Z,1,0,b,steel);
   ring(16.908,Z,1,0,r,steel);
   for(let j=0;j<=7;j++){
     const a=j*Math.PI/14,cos=Math.cos(a),sin=Math.sin(a);
     ring(17.83+R*sin,Z-R*(1-cos),cos,-sin,r,oxide);
   }
   ring(18.14,-12.859,0,-1,r,oxide);ring(18.14,-12.859,0,-1,b,steel);
   ring(18.14,-12.919,0,-1,b,steel);
 }
 ctx.addInteriorOccluder?.(.605,17.14,-12.919,5.175,23.92,-11.962);
 ctx.addInteriorOccluder?.(-3.31,14.30,-12.919,-1.65,16.84,-11.866);
 // Low tapered corbels carry returned roof members and a steel crane runway.
 // Section cutters are plane-to-plane; no diagonal pier enters the glazing.
 const trestles=[-10.36,-2.46,4.70];
 const runway=6.79,bridgeZ=-3.94;
 const slopeX=y=>8.545-(y-24.72)*(8.545-7.28)/(26.15-24.72);
 for(const z of trestles){
   for(const s of pairs){
     // Keep the Z caps outward after reflection across the hall.
     const form=(p,d,role,c)=>{
       const q=p.map(([x,y])=>[x*s,y]);
       const a=q.reduce((acc,[x,y],i)=>{
         const [X,Y]=q[(i+1)%q.length];return acc+x*Y-y*X;
       },0);
       if(a>0)q.reverse();
       polyInZ(q,z-d*.5,z+d*.5,role,c);
     };
     form([[9.309,19.934],[9.146,19.934],[8.545,20.738],[9.309,20.738]],
          1.41,'board',concrete);
     brick(s*8.927,20.738,z,.764,.056,1.41,'iron','#666463');
     brick(s*8.927,20.794,z,.764,3.926,1.41,'board',concrete,.075);
     form([[9.309,24.72],[8.545,24.72],[7.28,26.15],[7.28,28.37],[9.309,28.37]],
          1.32,'board',concrete);
     // Diagonal bearing, then the web and flanges cut to its *front*
     // face. Keep space under the shoe for the suspended luminaires.
     const bearing=y=>slopeX(y)-.058;
     const lo=24.751,hi=26.075;
     form([[slopeX(lo),lo],[bearing(lo),lo],[bearing(hi),hi],[slopeX(hi),hi]],
          1.068,'iron',iron);
     for(const [x,a,b,d,c] of [
       [6.495,24.784,24.849,.586,iron],
       [6.549,24.849,25.038,.156,'#474949'],
       [6.467,25.038,25.110,.674,steel]
     ])form([[x,a],[bearing(a),a],[bearing(b),b],[x,b]],d,'iron',c);
     // Cleat fasteners follow the actual tilted face rather than a world axis.
     const k=(8.545-7.28)/(26.15-24.72),L=Math.hypot(1,k);
     for(const y of [25.221,25.911])for(const j of pairs){
       const p=t=>[s*(bearing(y)-t/L),y-t*k/L,z+j*.397];
       pipe(p(0),p(.019),.059,shadow,8);
       pipe(p(.019),p(.050),.038,steel,6);
     }
   }
   brick(0,26.100,z,14.56,.109,1.230,'iron',iron,.040,.012);
   brick(0,26.209,z,14.56,1.041,1.390,'board',concrete,.113,.018);
   brick(0,27.250,z,14.56,1.120,.980,'board',dark,.080);
 }
 // Each seam sits at the actual joint and returns into the high slab.
 // No daylight slits and no iron ties cutting through the concrete beams.
 {
   let za=-12.871;
   for(const z of [-8.833,-4.686,-.539,3.608,7.854]){
     const end=z===7.854;
     span(-9.395,9.395,28.37,28.50,za,z-.017,'board','#827c73');
     if(!end){
       span(-9.309,9.309,28.357,28.50,z-.017,z+.017,'iron',shadow);
       span(-9.309,9.309,28.285,28.357,z-.063,z+.063,'iron',iron,.010);
     }else{
       // The central return projects further than either side.
       for(const s of pairs)brick(s*6.1075,28.37,7.8585,6.403,.13,.043,'board',dark);
     }
     za=z+.017;
   }
 }
 // Parked travelling beam. The wheel axles run across, not along, the
 // longitudinal tracks. Tread tangency is at exactly 25.597 m.
 for(const s of pairs){
   const X=s*runway,Z=bridgeZ;
   for(const [w,a,b,c] of [
     [.460,25.110,25.172,iron],[.122,25.172,25.438,shadow],
     [.460,25.438,25.500,iron],[.154,25.500,25.529,'#626365'],
     [.073,25.529,25.597,'#939394']
   ])brick(X,a,-2.51,w,b-a,20.58,'iron',c,.008);
   for(const stop of [-12.536,7.513]){
     const sign=stop<0?1:-1;
     brick(X,25.597,stop,.302,.329,.183,'iron',iron,.024);
     pipe([X,25.805,stop+sign*.0915],[X,25.805,stop+sign*.173],.094,black,10);
   }
   for(const j of pairs){
     brick(s*(runway+.190*j),25.615,Z,.120,.452,1.384,'iron',iron,.028);
   }
   brick(X,26.067,Z,.500,.078,1.384,'iron',steel,.024,.010);
   for(const z of [Z-.413,Z+.413]){
     const p=dx=>[s*(runway+dx),25.805,z];
     pipe(p(-.077),p(.077),.208,'#73736f',16);
     for(const j of pairs){
       pipe(p(j*.077),p(j*.103),.232,shadow,16);
       pipe(p(j*.103),p(j*.130),.056,iron,10);
       pipe(p(j*.250),p(j*.276),.088,black,10);
       pipe(p(j*.276),p(j*.292),.058,steel,6);
     }
   }
 }
 const bridge=(a,b,d,role,c,ch=.012)=>
   brick(0,a,bridgeZ,13.08,b-a,d,role,c,ch);
 bridge(25.615,25.705,.662,'paint','#866240');
 bridge(25.705,26.055,.246,'paint','#896540');
 bridge(26.055,26.145,.662,'paint','#856444');
 for(const x of [-6.381,-4.363,-2.257,-.16,2.17,4.371,6.381])
   for(const j of pairs)brick(x,25.705,bridgeZ+j*.227,.092,.350,.208,'paint','#9a7850',.009);
 // Bolted saddle, twin drops and a pinned lower lifting eye. This is
 // parked hardware; nothing here is animated or attached to the player.
 {
   const X=2.18,Z=bridgeZ;
   brick(X,25.485,Z,1.026,.130,.991,'iron','#68685f',.078,.013);
   brick(X,24.990,Z,.891,.495,.912,'iron','#484a47',.113,.016);
   for(const s of pairs){
     const x=X+s*.185;
     pipe([x,24.990,Z],[x,24.919,Z],.076,steel,10);
     pipe([x,24.919,Z],[x,22.966,Z],.031,iron,8);
     pipe([x,22.966,Z],[x,22.920,Z],.069,shadow,10);
   }
   brick(X,22.630,Z,.591,.290,.292,'paint','#946b40',.054,.013);
   for(const s of pairs){
     brick(X+s*.146,22.235,Z,.066,.395,.157,'iron',iron,.012);
     pipe([X+s*.179,22.313,Z],[X+s*.205,22.313,Z],.048,steel,6);
   }
   pipe([X-.113,22.313,Z],[X+.113,22.313,Z],.057,steel,12);
 }

 part='catwalk';
 const lifts=stair.risers, run=(stair.zLow-stair.zHigh)/lifts, rise=(stair.topY-floor)/lifts;
 const stairX=(stair.xMin+stair.xMax)/2,edges=[stair.xMin,stair.xMax],ws=stair.xMax-stair.xMin;
 // Stamped pans bear on folded webs. Longitudinal u increases up the
// stair; every bracket, flange and post uses the actual rise/run.
 const grade=rise/run, length=stair.zLow-stair.zHigh;
 const H=u=>floor+u*grade, Z=u=>stair.zLow-u;
 const sideX=(x,s)=>x-s*.077;
 const colX=(x,s)=>x+s*.045;
 function section(x,w,profile,col){
   // Clockwise in (run,height). The outward normal of the first cap is -X.
   meshRings([x-w*.5,x+w*.5].map(X=>profile.map(([u,y])=>[X,y,Z(u)])),'iron',col);
 }
 const slab=10.013;
 for(let i=0;i<lifts;i++){
   const a=i*run,b=a+run,z=Z((a+b)*.5),y=floor+rise*(i+1);
   const accent=i%4===0?steel:iron;
   const end=i===lifts-1?.006:0;
   brick(stairX,y-.106,z-.020-end/2,ws,.106,run-.052+end,'traction',i%4===0?'#626367':'#525456',.011);
   // The wear profile bears against the front of the pan. Relieve its
   // leading edge only; there is no daylight slit behind the strip.
   section(stairX,ws-.027,[[a+.006,y-.083],[a+.006,y-.0032],
     [a+.0092,y],[a+.046,y],[a+.046,y-.083]],accent);
   for(const dx of [-.985,-.332,.332,.985])
     pipe([stairX+dx,y-.042,Z(a+.006)],[stairX+dx,y-.042,Z(a+.0018)],.009,black,6);
   for(const s of pairs){
     const x=sideX(edges[s<0?0:1],s);
     const start=a+.053,end=b-.012;
     if(i===0){
       brick(x,slab,Z((start+end)/2),.158,y-.106-slab,end-start,'iron',iron,.01);
     }else{
       const lip=y-.123;
       section(x,.122,[[start,H(start)-.135],[start,lip],[end,lip],[end,H(end)-.135]],iron);
       brick(x,lip,Z((start+end)*.5),.157,.017,end-start,'iron',steel,.007);
       pipe([x+s*.061,y-.163,Z(a+.132)],[x+s*.072,y-.163,Z(a+.132)],.018,steel,6);
     }
   }
 }
 // A three-piece I section replaces two interpenetrating box beams.
 // The bottom end is scribed to the actual floor, not extended below it.
 const toe=(slab+.355-floor)/grade;
 for(const x of edges){
   const s=x===stair.xMin?-1:1;
   const x0=sideX(x,s),xp=colX(x,s);
   section(x0,.218,[[run,slab],[run,H(run)-.135],[length,H(length)-.135],[length,H(length)-.162]],steel);
   section(x0,.041,[[run,slab],[length,H(length)-.162],[length,H(length)-.355],[toe,slab]],iron);
   const heel=(slab+.382-floor)/grade;
   section(x0,.196,[[toe,slab],[length,H(length)-.355],[length,H(length)-.382],[heel,slab]],iron);
   // Sloped round rails with vertical end cuts. Radial normals let the
   // highlight slide continuously even where the returning edge meets it.
   const cos=1/Math.hypot(1,grade);
   function bar(u0,u1,h,r,col){
     const ns=tubePath(1,12).map(([c,q])=>[c,q*cos,q*cos*grade]);
     const ring=u=>ns.map(([c,q])=>[xp+r*c,H(u)+h+q*r/(cos*cos),Z(u)]);
     const A=ring(u0),B=ring(u1);
     for(let k=0;k<12;k++){
       const j=(k+1)%12;
       quad(A[k],B[k],B[j],A[j],'iron',col,ns[k],ns[k],ns[j],ns[j]);
       if(k===0||!j)continue;
       tri(A[0],A[k],A[j],'iron',col);tri(B[0],B[j],B[k],'iron',col);
     }
   }
   // A cut-through post under the last step leaves its upper half
   // unsupported. Carry the outer half on a web up from the top flange.
   section(xp,.086,[[length-.0825,H(length-.0825)-.135],
     [length-.0825,stair.topY],[length,stair.topY],[length,stair.topY-.135]],iron);
   // A boxed landing elbow seats the sloping rail and its cross-return.
   const elbow=stair.topY+1.030;
   brick(xp,elbow,Z(length),.088,.122,.134,'iron',steel,.006,.004);
   bar(-.048,length-.067,1.103,.036,iron);
   for(let i=0;i<=6;i++){
     const u=i*run*4,p=H(u),z=Z(u);
     const a=u-.048,b=u+.048;
     if(i<6)bar(b,u+run*4-.048,.527,.026,iron);
     // On the landings the post ends on a horizontal plate. Between
     // landings the plate seats on the flange, clear of each tread edge.
     const end=i===0||i===6,low=i===0?slab:stair.topY;
     if(end)brick(xp,low,z,.086,p+.093-low,.165,'iron',black,.006);
     else section(xp,.086,[[u-.082,H(u-.082)-.135],[u-.082,p+.093],[u+.082,p+.093],[u+.082,H(u+.082)-.135]],black);
     const crown=u=>i===6?elbow:H(u)+1.103-.036/cos;
     section(xp,.074,[[a,p+.093],[a,crown(a)],[b,crown(b)],[b,p+.093]],iron);
     for(const offset of [-.047,.047])
       pipe([xp+s*.043,p+.052,Z(u+offset)],[xp+s*.054,p+.052,Z(u+offset)],.014,steel,6);
   }
   for(let i=0;i<lifts;i++){
     const z=stair.zLow-(i+.5)*run,b=floor+rise*i;
     obstacle(x,z,.17,run+.01,b-.284,b+1.23);
   }
 }
 // Block entry from the side until the underside has full standing clearance;
 // after that the columns alone are solid so the path is genuinely stacked.
 for(let i=0;i<lifts;i++){
   const y=floor+rise*i,z=stair.zLow-(i+.5)*run;
   if(y<12.13)obstacle(stairX,z,ws-.26,run+.008,y-.28,y-.14);
 }
 for(const z of [-.41,-5.94]){
   const x=stair.xMin+.135,u=stair.zLow-z;
   const a=u-.144,b=u+.144,stemTop=H(a)-.411;
   // Let the rear foot bridge its 8 mm steel slab joint.
   if(z<-1){
     for(const s of pairs)brick(x,slab,z+.02+s*.085,.272,.008,.116,'iron',iron);
   }
   const seat=z<-1?slab+.008:slab;
   brick(x,seat,z,.272,10.082-seat,.330,'iron',black,.023);
   brick(x,10.082,z,.224,stemTop-10.082,.244,'iron',iron,.019);
   section(x,.251,[[a,stemTop],[a,H(a)-.382],[b,H(b)-.382],[b,stemTop]],steel);
   obstacle(x,z,.235,.30,10,z<-1?13.6:11.63);
 }
 brick(stairX,13.808,gallery.zMax-.04,ws+.19,.150,.08,'iron',iron,.012);
 // An actual landing pan with seven flush seams. The old trim floated
 // 1 mm clear and stood 10 mm proud of the walking surface.
 const left=-9.309,right=gallery.xMax,z0=gallery.zMin,z1=gallery.zMax;
 const sill=gallery.topY-.045;
 span(left,right,13.958,sill,z0,z1,'iron',iron);
 let strip=left;
 for(let i=0;i<=7;i++){
   const x=i===7?right:gallery.xMin+.279+i*.509-.006;
   span(strip,x,sill,gallery.topY,z0,z1,'traction',i%2?'#5d5b56':'#5c5b57');
   if(i===7)break;
   span(x,x+.012,sill,gallery.topY,z0,z1,'iron','#393b3a');
   strip=x+.012;
 }
 // The two headers carry the landing. Ends bear on the plates and
 // the lower flange of the stairs continues into the front header.
 const back=z0+.26,front=z1-.39;
 for(const z of [back,front])beam([left,13.811,z],[right,13.811,z],.217,.294,'iron',iron,.035);
 for(const x of [-8.85,-6.01]){
   beam([x,13.840,back+.1085],[x,13.840,front-.1085],.151,.236,'iron',iron,.020);
   brick(x,10.013,back,.462,.117,.446,'iron',iron,.047);
   brick(x,10.130,back,.252,3.443,.264,'iron',black,.052);
   brick(x,13.573,back,.317,.091,.336,'iron',steel,.022);
   for(const s of pairs)
     pipe([x+s*.179,10.130,back],[x+s*.179,10.154,back],.029,black,6);
   obstacle(x,back,.485,.465,9.98,14.15);
 }
 for(const x of [stair.xMin+.077,stair.xMax-.077]){
   span(x-.089,x+.089,13.831,13.958,front+.1085,z1-.08,'iron',iron);
 }
 span(left,right,13.924,gallery.topY,z0-.064,z0,'iron',steel);
 span(right,right+.036,13.924,gallery.topY,z0-.064,z1,'iron',steel);
 for(let i=0;i<6;i++){
   const z=z0+.215+i*.7;
   pipe([right+.036,14.063,z],[right+.046,14.063,z],.024,iron,6);
 }
 // South return guards are real welded profiles, aligned with the short
 // edge collision. The wider guard protects the upper shoulder at the stair.
 for(const s of pairs){
   const z=gallery.zMax,postX=colX(s<0?stair.xMin:stair.xMax,s);
   const end=s<0?-9.242:-5.8465;
   if(s<0){
     brick(end,14.20,z,.103,.063,.144,'iron',black,.012);
     brick(end,14.263,z,.066,1.004,.082,'iron',iron,.012);
   }
   for(const y of [14.727,15.303]){
     const mid=y<15;
     const start=postX+s*(mid?.037:.044);
     const endX=end+(s<0&&mid?.033:0);
     pipe([start,y,z],[endX,y,z],mid?.026:.036,iron,12);
   }
 }
 // The high edge runs into the north railing owned by the dressing module.
 // A short south toe prevents lateral stepping off at the side of the stair.
 obstacle((gallery.xMin+stair.xMin)*.5,gallery.zMax,stair.xMin-gallery.xMin,.105,14.19,15.22);
 obstacle((gallery.xMax+stair.xMax)*.5,gallery.zMax,gallery.xMax-stair.xMax,.105,14.19,15.22);
 
 const segments={};
 function room(name){
   if(!segments[name]){
     const g=new T.Group();g.name='Interior / '+name;g.userData.interior=name;
     segments[name]=g;root.add(g);
   }
   return segments[name];
 }
 const assumed={board:[.88,.025],paint:[.81,.16],iron:[.61,.38],glaze:[.32,.34],floor:[.82,.034],traction:[.65,.37],safety:[.81,.06]};
 const shared=ctx.interiorMaterials;
 const finalMats=new Map();
 function surface(role){
   if(finalMats.has(role))return finalMats.get(role);
   const original=shared?.get?.(role)??shared?.[role];
   const [roughness,metalness]=assumed[role];
   const m=original?.clone?.()??new T.MeshStandardMaterial({roughness,metalness});
   if(original){
     m.onBeforeCompile=original.onBeforeCompile;
     m.customProgramCacheKey=()=>original.customProgramCacheKey()+'-shellVertexPaint';
   }
   m.color.set(0xffffff);m.vertexColors=true;m.side=T.DoubleSide;
   finalMats.set(role,m);return m;
 }
 for(const [name,{p,c,smooth,role,part:scope}] of batches){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();
   const uv=new Float32Array(p.length/3*2),normal=geo.attributes.normal.array;
   // Single packed stream per part; no additional draw calls or texture maps.
   for(let i=0;i<smooth.length;i+=10){
     const offset=smooth[i];
     for(let j=0;j<9;j++)normal[offset+j]=smooth[i+j+1];
   }
   for(let i=0,j=0;i<p.length;i+=3,j+=2){
     const ax=Math.abs(normal[i]),ay=Math.abs(normal[i+1]),az=Math.abs(normal[i+2]);
     uv[j]=ax>az&&ax>ay?p[i+2]*.25:p[i]*.25;
     uv[j+1]=ay>ax&&ay>az?p[i+2]*.25:p[i+1]*.25;
   }
   geo.setAttribute('uv',new T.BufferAttribute(uv,2));
   const m=new T.Mesh(geo,surface(role));m.name='Section / '+name;m.castShadow=m.receiveShadow=true;
   room(scope).add(m);
 }
 registerGround(interiorFloor);
 return {root,groundAt:interiorFloor,plan:INTERIOR_PLAN}
}
