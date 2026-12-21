import {installRoofInnerReturn} from './roof-inner-return.js';
import { westRoofPair, westSleeveReturn } from './west-roof-pair.js';
import {swSoffitPlant,swRibSpan,swTrain} from './soffit-plant.js';
import {serviceTray} from './roof-service-tray.js';
import {headhouse,mouthZ} from './headhouse-pressing.js';
import {archiveDatum,archiveGLSL} from './archive-datum.js';
import { archiveBay, archiveDrift } from './archive-bays.js';
import { integrateSill } from './sill-integrator.js';
import { addPlant,addFan } from './roof-plant.js';
import { shoulderSnow,seatDrips } from './dawn-joints.js';
import { shapeRim } from './roof-ice.js';
import { archiveLevels,seatTerraces,roundCast,drumAxis,axisGLSL } from './roof-terraces.js';
import { installShoeFinish } from './shoe-finish.js';
import { installGeneratedConcrete } from './night-cement.js';
import { installDawnCast } from './dawn-cast.js';
import { installWingCastTone } from './wing-cast-tone.js';
import { createHeroSurfaces, installCineThresholdMaterial } from './hero-surfaces.js';
import { concreteCast } from './detailsCast.js';
import { drainage, freeze } from './detailsMaps.js';
// Envelope of the four archives. Units are metres, Y up. No screen-space impostors.
export default function build(ctx) {
  const T = ctx.THREE, group = new T.Group();
  group.name = '04 / Архивы и климатическая станция';
  const TAU = Math.PI*2, PI = Math.PI;
  let state = 37191223;
  function rand(){ state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296; }
  const cs = new Map();
  function c(hex, gain=1){
    if(Array.isArray(hex)) return [hex[0]*gain,hex[1]*gain,hex[2]*gain];
    if(!cs.has(hex)) cs.set(hex, new T.Color(hex).toArray());
    const v=cs.get(hex);return [v[0]*gain,v[1]*gain,v[2]*gain];
  }
  const batch = ()=>({p:[],i:[],c:[],uv:[]});
  const solid=batch(), glazed=batch(), wall=batch();
  let buf=solid;
  function q(a,b,d,e,shade,flip=false,sh2=shade,uv=null) {
    const i=buf.p.length/3, aa=Array.isArray(shade)?shade:c(shade),bb=sh2===shade?aa:Array.isArray(sh2)?sh2:c(sh2);
    buf.p.push(...a,...b,...d,...e);
    if(flip) buf.i.push(i,i+2,i+1,i,i+3,i+2);else buf.i.push(i,i+1,i+2,i,i+2,i+3);
    buf.c.push(...aa,...aa,...bb,...bb);
    if(uv) buf.uv.push(...uv);
  }
  // local +Z faces the viewer when yaw=0; a box uses 24 split-normal vertices.
  function box(x,y,z,w,h,d,col,yaw=0){
    const co=Math.cos(yaw),si=Math.sin(yaw);
    function pt(a,b,t){return [x+(a*w*co+t*d*si)*.5,y+b*h*.5,z+(t*d*co-a*w*si)*.5]}
    const a=pt(-1,-1,1), b=pt(1,-1,1), d1=pt(1,1,1),e=pt(-1,1,1),f=pt(1,-1,-1),g=pt(-1,-1,-1),k=pt(-1,1,-1),l=pt(1,1,-1);
    q(a,b,d1,e,col);q(b,f,l,d1,col);q(f,g,k,l,col);q(g,a,e,k,col);q(e,d1,l,k,col);q(g,f,b,a,col);
  }
  const software=!!ctx.renderer?.isSoftwareRenderer;
  const reduced=software||!!ctx.compact;
  const cap=batch(), rounds=[], drips=[], rimSamples=[], innerReturn=[];
  const graphite=0x525154, steel=0x706f72, zinc=0x94928d, ash=0x696867;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  const norm=v=>{const a=1/Math.hypot(...v);return [v[0]*a,v[1]*a,v[2]*a]};
  function tri(a,b,d,shade,tex=false){
    const id=buf.p.length/3;
    buf.p.push(...a,...b,...d);
    buf.i.push(id,id+1,id+2);
    const clr=Array.isArray(shade)?shade:c(shade);
    buf.c.push(...clr,...clr,...clr);
    if(tex)for(const v of [a,b,d])buf.uv.push(v[0]/88+.5,.5+v[2]/48);
  }
  function rim(p,axis,r,N) {
    const X=norm(cross(axis, Math.abs(axis[0])>.7?[0,1,0]:[1,0,0]));
    const Z=cross(axis,X);
    return Array.from({length:N},(_,i)=>add(add(p,X,r*Math.cos(TAU*i/N)),Z,r*Math.sin(TAU*i/N)));
  }
  function rod(a,b,r,col,N=6,r2=r,closed=true){
    const axis=norm(sub(b,a)),l=rim(a,axis,r,N),u=rim(b,axis,r2,N);
    for(let j=0;j<N;j++){
      const k=(j+1)%N;
      q(l[j],l[k],u[k],u[j],col);
      if(closed&&j!==0&&j!==N-1){tri(l[0],l[k],l[j],col);tri(u[0],u[j],u[k],col);}
    }
  }
  const can=(x,b,z,r,h,col,N=12,r2=r,closed=true)=>rod([x,b,z],[x,b+h,z],r,col,N,r2,closed);
  function beam(a,b,w,h,col){
    const delta=sub(b,a),len=Math.hypot(delta[0],delta[2]),p=add(a,delta,.5);
    box(...p,w,h,len,col,Math.atan2(delta[0],delta[2]));
  }
  // Watertight wall belt; polygon is horizontal and counterclockwise in XZ.
  function wallBelt(P,y,Y,col,topCol=col){
    for(let j=0;j<P.length;j++){
      let [x,z]=P[j],[X,Z]=P[(j+1)%P.length];
      q([x,y,z],[X,y,Z],[X,Y,Z],[x,Y,z],col,true,topCol);
    }
  }
  function paving(P,y,col,asSnow=false){
    const cacheBuf=buf;if(asSnow)buf=cap;
    const xz=P.map(([x,z])=>new T.Vector2(x,z));
    const tris=T.ShapeUtils.triangulateShape(xz,[]);
    const pts=P.map(([x,z])=>[x,y,z]);
    for(let [i,j,k] of tris) {
      const a=pts[i],b=pts[j],d=pts[k];
      const normalY=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]);
      if(normalY>0)tri(a,b,d,col,asSnow);else tri(a,d,b,col,asSnow);
    }
    buf=cacheBuf;
  }
  function edge(P,y,w,h,col) {
    for(let i=0;i<P.length;i++){
      const [x,z]=P[i],[a,b]=P[(i+1)%P.length];
      beam([x,y,z],[a,y,b],w,h,col);
    }
  }
  function xz(x,z,w,d,t=.38){
    let a=x-w*.5,b=x+w*.5,j=z-d*.5,k=z+d*.5;
    return [[a+t,j],[b-t,j],[b,j+t],[b,k-t],[b-t,k],[a+t,k],[a,k-t],[a,j+t]];
  }
  function shadeBox(x,y,z,w,h,d){
    // Cheap contact term for large roof fittings; one slab on grade, not a decal.
    box(x,y+.045,z,w+.15,.09,d+.15,0x777572);
    box(x,y+.09+h*.5,z,w,h,d,panel);
    box(x,y+.13+h,z,w+.12,.095,d+.12,lip);
  }
  function grille(x,y,z,w,h,rot,count=5) {
    const k=Math.sin(rot),t=Math.cos(rot);
    box(x,y,z,w,.98*h,.066,nearBlack,rot);
    const dy=h/count;
    for(let n=0;n<count;n++)box(x+k*.059,y+h*.5-(n+.5)*dy,z+t*.059,w,Math.min(.068,dy*.55),.105,steel,rot);
  }

  const frame=0x555454, concrete=0xb6b1a8, lip=0xc5bfb3, snow=0xdce0e6, panel=0x959087, nearBlack=0x28282e;
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*drumAxis(sx,sz),z=sz*11.7,sgn=sx*sz, mirrored=sgn<0;
    // Registered in orthographic screen space against the four user passes.
    // SY14 front pair shares exact physical band elevations and clear heights.
    // The northern pair shares its lower service mezzanine. Its outer
    // apron returns around the bearing, not through the support cylinder.
    const low=sz<0;
    const [ground,pitch,windowH]=archiveDatum(sx,sz);
    const bands=[ground,ground+pitch,ground+2*pitch];
    const capY=bands[2]+windowH+.16;
    // Transfer ring, envelope and lining use the actual column axis at every
    // height. No per-level shift fitted to a perspective screenshot.
    const pt=(a,r,y)=>[x+sx*r*Math.sin(a),y,z+sz*r*Math.cos(a)];
    const step=TAU/100,leftEdge=-Math.acos(5.50/11.70),n=reduced?36:68;
    const yawAt=angle=>Math.atan2(sx*Math.sin(angle),sz*Math.cos(angle));
    function radial(a,r,y,w,h,d,k){const p=pt(a,r,y);box(...p,w,h,d,k,yawAt(a));}
    function ring(r1,y1,r2,y2,col,shade=col,from=leftEdge,to=PI, count=n,uv0=0){
      for(let j=0;j<count;j++){
        const a=from+(to-from)*j/count,b=from+(to-from)*(j+1)/count;
        const uv=buf===wall?[uv0+a/TAU*2.5,(y1-40.42)/9.58,uv0+b/TAU*2.5,(y1-40.42)/9.58,uv0+b/TAU*2.5,(y2-40.42)/9.58,uv0+a/TAU*2.5,(y2-40.42)/9.58]:null;
        q(pt(a,r1,y1),pt(b,r1,y1),pt(b,r2,y2),pt(a,r2,y2),col,mirrored,shade,uv);
      }
    }
    // Recessed stem, returning sill and projecting concrete deck at each real storey.
    const skirt=low?28.24:30.04;
    function basin(a,b,div){
      // The dropped NW skirt uses a deeper annular transfer section. Its
      // inner lip beds on the column crown; the downstand clears the column.
      const rib=(r0,h0,r1,h1,t,w=t)=>ring(r0,h0,r1,h1,t,w,a,b,div);
      // This is a bearing, not a tangent: a 576 mm wide planar seat on
      // the real column cap; the exposed portion then turns up and out.
      rib(7.640,30.022,7.640,29.80,0x756f68);
      rib(7.640,29.80,8.216,29.80,0x6d6862);
      rib(8.216,29.80,9.36,29.94,0x6d6862);
      rib(9.36,29.94,9.40,28.09,0x5c5a57,0x696662);
      rib(9.40,28.09,9.55,27.94,0x686460,0x7a746d);
      rib(9.55,27.94,11.32,27.94,0x716c67,0x8a8378);
      rib(11.32,27.94,11.66,skirt,0x89877f,concrete);
    }
    if(low)basin(leftEdge,PI,n);
    else{
      ring(8.12,29.72,11.32,29.8,0x625c57,0x847e76);
      ring(11.32,29.8,11.66,skirt,0x89877f,concrete);
    }
    for(let i=0;i<bands.length;i++){
      const base=bands[i],top=base+windowH;
      const bot=i===0?skirt:bands[i-1]+windowH+.16;
      ring(11.66,bot,11.66,base-.394,c(concrete,.80),concrete);
      ring(11.66,base-.394,11.696,base-.367,frame);
      ring(11.696,base-.367,11.746,base-.296,concrete,lip);
      ring(11.746,base-.296,11.746,base-.137,c(lip,.89),lip);
      ring(11.746,base-.137,11.711,base-.067,lip,reduced?snow:lip);
      ring(11.711,base-.067,11.68,base,reduced?snow:lip);
      // Preserve the room seed order independently of angular tessellation.
      const shades=Array.from({length:67},()=>rand()<.022?0x5b4636:c(0x272933,.70+.50*rand()));
      const glaze=on=>{buf=on?glazed:solid;};
      archiveBay({sx,sz,base,windowH,i,leftEdge,n,step,pt,q,tri,glaze,shades,c,concrete,frame,snow:reduced?snow:c(lip,.94),lip});
      ring(11.54,top,i===2?11.67:11.66,top+.16,0x777169,0x938e80);
    }
    // Profile intentionally closes against the inner bridge wall; 50m is roof datum.
    const off=rand();
    // Filled construction joints lie flush. Their dark gasket, raised lip,
    // normal and retained frost are filtered continuously in the cast BRDF.
    // The previous 5 cm triangles flickered even on the public front camera.
    buf=wall;
    const [floor,coping]=archiveLevels(sx,sz),thaw=[];
    const record=(kind,call)=>{
      const start=solid.p.length/3;call();
      rounds.push([start,solid.p.length/3,x,z,kind]);
    };
    ring(11.67,capY,11.67,coping-.854,c(0xbfbab2,.941),c(0xc4beb4,.978),leftEdge,PI,n,off);
    buf=solid;
    ring(11.67,coping-.854,11.736,coping-.790,panel);
    record(1,()=>ring(11.736,coping-.790,11.736,coping-.760,lip));
    record(2,()=>ring(11.736,coping-.760,10.976,coping,lip,reduced?snow:lip));
    const fromInner=solid.p.length/3;
    ring(10.976,coping,10.544,coping,reduced?snow:lip);
    const midwayInner=solid.p.length/3;
    record(-1,()=>ring(10.544,coping,10.544,floor+.009,panel));
    innerReturn.push([fromInner,midwayInner,solid.p.length/3]);
    ring(10.544,floor+.009,10.51,floor-.011,c(snow,.73));
    // Windward accretion sits on the parapet with a ragged melt return.
    // The lower, partly sheltered sills collect less than exposed roofs.
    if(!reduced){
      // Six longitudinal rails. Share normals between ribbons for a thawed,
      // continuous edge; the innermost and underside rows lap into the sill.
      const swatch=[0xa5a8ae,0xbfc4cc,0xd8dce2,0xe3e6e9,0xe0e3e7,0xc2c7cf].map(t=>c(t));
      const salt=13.851*sx+4.641*sz,origin=leftEdge-.002,tail=PI-.147;
      archiveDrift({sx,sz,step,pt,leftEdge,n,bands,solid,swatch,lip:c(lip)});
      const y=coping,divisions=8*n,seed=salt+50.52*2.73;
      for(let j=0;j<=divisions;j++){
        const a=leftEdge+(PI-leftEdge)*j/divisions,t=seed+11.68*a;
        const l=Math.max(0,Math.min(1,.48+.34*Math.sin(t*1.046+seed)+.18*Math.sin(t*2.81-1.18)+.21*Math.sin(t*4.39)+.13*Math.sin(t*6.6)));
        const i=solid.p.length/3;
        const h=(PI-leftEdge)/(2*n),chord=Math.cos(h)/Math.cos(h*((j%8)*.25-1));
        const row=new Array(6),lightness=shapeRim(row,a,origin,tail,l,salt,sx,sz,y);
        if(j%2===0)thaw.push(shoulderSnow(row,y)); // unchanged drips/registered wall sampling
        for(let k=0;k<row.length;k++){
          const radius=row[k][0],height=row[k][1],cover=height-y+Math.max(0,radius-10.976);
          solid.p.push(...pt(a,radius*chord,height));
          // On the 0-to-45mm feather, transition through the real cast tint,
          // not a globally white six-rail strip. Elevation supplies opacity.
          const under=c(lip);solid.c.push(...under); // inherit the actual cast; snow pigment is evaluated at the pixel footprint.
          rimSamples.push([i+k,x,z,radius,cover]);
          if(j&&k){
            const v=i+k;
            if(mirrored)solid.i.push(v-7,v,v-1,v-7,v-6,v);
            else solid.i.push(v-7,v-1,v,v-7,v,v-6);
          }
        }
      }
    }

    seatDrips(drips,thaw,n,coping-.854,capY);

    const pots=[[-.33,2.3,.38],[-.12,3.3,.58],[.086,2.03,.36],[.63,1.2,.28],[1.27,2.2,.43],[1.62,1.5,.27],[2.1,1.23,.29]];
    if(low){
      // Return the exchange train under the dropped gallery; its shoes
      // sit between ribs instead of overlapping them or the bearing.
      const plate=27.94;
      for(const [a,len,radius] of pots){
        const [X,_,Z]=pt(a,10.45,plate),bot=plate-len;
        can(X,bot,Z,radius*.72,.24,graphite,8,radius);
        can(X,bot+.24,Z,radius,.16,steel,8,radius,false);
        can(X,bot+.4,Z,radius+.035,.14,nearBlack,8);
        can(X,bot+.54,Z,radius,len-.98,steel,8,radius,false);
        can(X,plate-.44,Z,radius+.075,.44,0x464446,8);
      }
      for(let j=-6;j<20;j++){
        const a=j*.134;
        if(pots.some(([t,_,r])=>Math.abs(a-t)<(r+.28)/10.4))continue;
        radial(a,10.4,plate-.0775,.105,.155,1.56,0x615c55);
        if(j%3===0)radial(a,10.932,plate-.28,.32,.25,.41,0x514c49);
      }
    }else{
      // Hanging heat exchangers in the shadow of the flange, with bands and short returns.
      const frontPair=sz>0;
      // SY14: main front load assemblies now share physical seats. Hand the
      // full matching exchanger train with its common rib/pipe exclusions.
      const eastStock=sx>0&&frontPair?swTrain:null;
      if(frontPair){
        if(sx<0)swSoffitPlant({q,tri,reduced});
        else{
          const flip=p=>[-p[0],p[1],p[2]];
          swSoffitPlant({reduced,spec:eastStock,
            q:(a,b,c,d,k)=>{tri(flip(a),flip(c),flip(b),k);tri(flip(a),flip(d),flip(c),k);},
            tri:(a,b,c,k)=>tri(flip(a),flip(c),flip(b),k)});
        }
      }
      // The outer round replaces two coarse legacy cans, both of which
      // occupy its actual envelope. Leaving either duplicate clips its stock.
      for(const [a,len,r] of pots){
        if(frontPair&&a<1.10)continue;
        const [X,_,Z]=pt(a,8.79,0),bot=29.8-len;
        can(X,bot,Z,r*.72,.24,graphite,8,r);
        can(X,bot+.24,Z,r,len-.23,steel,8,r,false);
        can(X,bot+.4,Z,r+.035,.14,nearBlack,8);
        can(X,29.3,Z,r+.075,.44,0x464446,8);
        radial(a,8.13,bot+.52,r*.56,.31,1.58,graphite);
      }
      for(let i=-6;i<21;i++){
        const a=i*.134;
        if(frontPair){
          for(const [p,P] of swRibSpan(a,8.72,11.40,.0525,eastStock||swTrain))radial(a,(p+P)/2,29.77,.105,.155,P-p,0x615c55);
          if(i%3===0)for(const [p,P] of swRibSpan(a,10.815,11.225,.16,eastStock||swTrain))radial(a,(p+P)/2,29.62,.32,.25,P-p,0x514c49);
        }else{
          radial(a,10.06,29.77,.105,.155,2.68,0x615c55);
          if(i%3===0)radial(a,11.02,29.62,.32,.25,.41,0x514c49);
        }
      }
      // Additional underside, invisible in overview but present when walking.
      ring(.01,29.72,8.12,29.72,0x585653,0x5d5855);
      ring(.01,29.72,8.12,29.72,0x585653,0x5d5855,-PI/2,leftEdge,9);
    }
    // Dark lining blocks glimpses through junctions when looking straight up.
    ring(10.826,29.824,10.826,floor-.095,0x38363a,0x302f34,-PI,PI,reduced?32:56);
    ring(.01,30.022,11.099,30.022,0x38363a,0x39383b,-PI,PI,reduced?32:56);
    if(low){
      basin(-PI/2,leftEdge,9);
      ring(11.66,skirt,11.66,bands[0]-.059,0x716f6c,0x84817c,-PI/2,leftEdge,9);
    }else{
      ring(8.12,29.72,11.67,29.79,0x656465,0x727273,-PI/2,leftEdge,9);
      ring(11.67,29.79,11.67,Math.min(31.52,bands[0]-.059),0x716f6c,0x84817c,-PI/2,leftEdge,9);
    }


    for(let v=0;v<7;v++){
      const k=-.92+v*.48;
      radial(k,10.763,coping+.006,.043,.023,.392,panel);
    }
  }
  seatTerraces({paving,wallBelt,panel,lip,n:reduced?36:68});
  // Outboard service chases saddle the seams between each pair of archives.
  for(const sign of [-1,1]){
    const shape=(v,y,d)=>[v*sign,y,d];
    box(35.43*sign,30.015,0,10.1,40.03,6.88,0x827e77);
    box(38.41*sign,40.09,0,5.06,20.02,6.96,frame);
    for(const zone of [-2.28,0,2.28]){
      const profile=[[10,38.74,40.48],[12.28,38.74,41.12],[14.27,39.05,44.5],[17.63,39.05,44.5],[21.42,39.05,42.23],[48.88,39.05,42.23],[50.35,38.42,41.12],[50.62,38.42,40.67]];
      const path=profile.map(([y,x,X])=>[shape(x,y,zone-1.04),shape(X,y,zone-1.04),shape(X,y,zone+.945),shape(x,y,zone+.945)]);
      for(let i=0;i<path.length-1;i++){
        const a=path[i],b=path[i+1];
        for(let k=0;k<4;k++){
          const j=(k+1)%4;
          const tint=k===1?(i===5||i===6?snow:c(lip,.91+.04*rand())):c(panel,.89);
          q(a[k],b[k],b[j],a[j],tint,sign<0);
        }
      }
      const end=path[path.length-1];
      q(end[0],end[1],end[2],end[3],snow,sign>0);
      if(!reduced){
        for(let i=0;i<6;i++)box(42.234*sign,23+i*4.1,zone,.052,.055,1.975,panel);
        grille(44.525*sign,16,zone,1.38,1.73,sign*PI*.5,6);
      }
    }
    // Flashed side channels between three fins.
    for(const t of [-3.49,-1.185,1.087,3.35]){
      box(sign*41.1,34.83,t,2.04,28.16,.23,frame);
      box(sign*41.36,49.014,t,1.01,.194,.21,zinc);
    }
  }
  // The raised roof is a folded plan, not a rectangle. Two outboard bays have
  // a wider front landing; the recess between them frames the central spire.
  const terrace=[[-32.2,-2.78],[-26.63,-9.4],[-14.2,-9.4],[-10.9,-13.3],[10.9,-13.3],[14.2,-9.4],[26.65,-9.4],[32.2,-2.78],[32.2,5.24],[27.44,10],[23.3,10],[21.5,11.72],[15.3,11.72],[11.62,6.72],[-11.62,6.72],[-15.3,11.72],[-21.5,11.72],[-23.3,10],[-27.44,10],[-32.2,5.24]];
  wallBelt(terrace,47.001,50.035,panel,concrete);
  wallBelt(terrace,50.035,50.38,frame,zinc);
  wallBelt(terrace,50.38,51.63,panel,concrete);
  buf=glazed;
  wallBelt(terrace,51.63,52.43,0x2f2f36,0x1e1d23);
  buf=solid;
  // Clerestory follows the true chamfered perimeter, not a projected row.
  for(let j=0;j<terrace.length;j++){
    const [x,z]=terrace[j],[X,Z]=terrace[(j+1)%terrace.length];
    const dx=X-x,dz=Z-z,n=Math.max(1,Math.round(Math.hypot(dx,dz)/(reduced?2.24:1.125)));
    const angle=Math.atan2(dx,dz);
    for(let i=0;i<n;i++)box(x+dx*i/n,52.034,z+dz*i/n,i===0?.21:.131,.821,i===0?.142:.064,frame,angle);
    beam([x,51.64,z],[X,51.64,Z],.125,.074,zinc);
  }
  wallBelt(terrace,52.43,52.75,0x8d8883,lip);
  paving(terrace,52.75,0xdadbdc,true);
  edge(terrace,52.79,.20,.155,0xbdb9b4);
  for(const s of [-1,1]){
    // Mechanical room with a splayed top, louvre wall and front service plinth.
    const x=s*8.26,z=-8.31;
    const {p,u,pressFace}=headhouse(s,{xz,T,q,tri,reduced});
    // Load carried down to the lower roof where the trapezoid projects.
    box(x,51.401,-13.27,7.72,2.74,2.318,0x858077);
    if(!reduced)for(const k of [-1,1])grille(x+k*1.75,51.52,-14.44,3.13,1.47,PI,7);
    wallBelt(p,52.706,53.41,graphite);
    for(let v=0;v<p.length;v++){
      const i=(v+1)%p.length;
      const V=(a,b)=>[a[0],b,a[1]];
      if(v===4)pressFace();else q(V(p[v],53.41),V(u[v],56.24),V(u[i],56.24),V(p[i],53.41),0x5d5c60,false,0x767679);
    }
    paving(u,56.24,0x636368);
    edge(u,56.308,.15,.18,zinc);
    for(const f of [-1,1]){
      box(x+f*1.27,56.262,z+2.91,2.36,.05,2.36,steel);
      box(x+f*1.27,56.302,z+2.91,2.10,.051,2.06,graphite);
      if(!reduced)for(let i=-4;i<5;i++)box(x+f*1.27,56.345,z+2.91+.205*i,2.02,.05,.075,zinc);
    }
    // Side air intake with two trapezoid hoods.
    for(const zz of [-1.46,3.09]){
      const len=4.33;
      const outline=[[32.06,47.011],[36.65,47.011],[36.65,50.75],[34.21,52.99],[32.06,52.99]];
      const slice=(p,hi)=>[p[0]*s,p[1],zz+hi*len*.5];
      for(let i=0;i<outline.length;i++){
        const a=outline[i],b=outline[(i+1)%outline.length];
        q(slice(a,-1),slice(b,-1),slice(b,1),slice(a,1),i===2?graphite:i===3?panel:steel,s<0);
        if(i>0&&i<outline.length-1){
          tri(slice(outline[0],s),slice(a,s),slice(b,s),steel);
          tri(slice(outline[0],-s),slice(b,-s),slice(a,-s),graphite);
        }
      }
      for(let k=0;k<8;k++){
        const shift=k*.285;
        box(s*(34.46+shift),52.854-shift*.922,zz,.126,.124,len-.21,zinc);
      }
      box(s*33.25,53.04,zz,1.75,.1,len-.35,c(snow,.67+rand()*.2));
    }
    // Raised maintenance platforms in front of the paired cooling plants.
    const hop=xz(s*18.38,9.31,7.48,4.1,.53);
    wallBelt(hop,52.707,53.12,graphite);
    paving(hop,53.12,0xa29993,true);edge(hop,53.14,.11,.13,lip);
    for(let i=-1;i<=1;i+=2){
      const X=s*18.38+i*2.02;
      box(X,53.21,9.46,.55,.21,2.48,zinc);
      box(X,53.41,8.76,.32,.27,.32,graphite);
      rod([X,53.47,8.76],[X,53.89,7.74],.105,steel,6);
      rod([X,53.89,7.74],[X,53.03,7.43],.105,zinc,6);
    }
    box(s*17.1,51.02,11.748,.73,1.37,.08,frame);
    box(s*17.1,51.02,11.808,.6,1.28,.051,0x757477);
    box(s*17.1,51.65,11.822,.74,.096,.123,lip);
  }

  // Mechanical plant. Pipe paths are in XYZ, clipped straight runs and elbows;
  // the mounts, turns and cable trays are visible at fly-through distance.
  function route(points,r,col) {
    const N=reduced?5:8;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],d=norm(sub(b,a));
      rod(add(a,d,-.03),add(b,d,.03),r,col,N,r,false);
      if(i>1){rod(add(a,d,-.015),add(a,d,.13),r*1.14,graphite,N);}
    }
  }
  const hardware={q,can,rod,box,steel,zinc,graphite,frame,ash,lip,nearBlack,reduced};
  function coolingFan(x,y,z,size=1){addFan(hardware,x,y,z,size)}
  for(const s of [-1,1]){
    const x=s*19.38,z=1.18;
    box(x,52.90,z,7.63,.38,7.3,0x6e6862);
    box(x,53.75,z,7.32,1.43,7.0,0x95918d);
    box(x,54.526,z,7.47,.161,7.12,0xbcb9b2);
    for(const a of [-1,1]){
      grille(x+a*1.8,53.705,z+3.506,2.84,1.19,0,6);
      grille(x+s*3.68,53.705,z+a*1.75,2.94,1.18,s*PI*.5,7);
      box(x-3.679*s,53.71,z+a*1.75,.13,1.1,2.67,0x706860);
      for(const b of [-1,1])coolingFan(x+a*1.76,54.606,z+b*1.69);
    }
    box(x,53.72,z+3.53,.43,1.29,.22,s>0?0x8b6042:0x80796b);
    for(const a of [-1,1]){
      // Steel service manifolds on snow, gantry saddles at 2.4m intervals.
      const X=s*(27.68+a*.63),Y=53.18,Z=-1.44+a*.53;
      route([[X,52.64,5.66],[X,Y,5.40],[X,Y,Z+.27],[X-.30*s,Y,Z],[s*23,Y,Z]],.17,a>0?0x706768:steel);
      for(let i=0;i<3;i++){
        const uz=.24+i*2.29;
        box(X,52.933,uz,.48,.37,.167,graphite);
        can(X,53.24,uz,.125,.129,0x90908a,6);
      }
      // Duct trunk from central intake to the distribution manifold.
      const N=s*(8.30+a*.87),z0=2.38+a*.41;
      if(s<0){
        // The west original shows a short turn-down at each visible sleeve.
        // Preserve that sealed jacket; not a long roof-level link to the fan.
        westSleeveReturn({q,reduced,x:N,mouth:mouthZ,color:a>0?steel:0x706e70});
      }else {
        route([[N,53.97,mouthZ+.03],[N,53.97,mouthZ+.30],[N,53.30,mouthZ+.83],[N,53.30,z0-.51],[N+s*.46,53.30,z0],[s*15.73,53.30,z0]],.29,a>0?steel:0x706e70);
        for(const side of [1,2]){
          const X=s*(10.45+side*2.28);
          box(X,53.02,z0,.2,.5,.81,graphite);
          rod([X-.082,53.3,z0],[X+.082,53.3,z0],.345,0x46454a,8);
        }
      }
      // Smaller umbilicals, routed to the outboard maintenance bay.
      if(!reduced){
        const i=6.58+.21*a, position=(22.78+.19*a)*s;
        route([[position,53.38,4.33],[position,52.96,i],[21.99*s,52.96,i+.1],[(13.83-.21*a)*s,52.96,i+.1],[(13.83-.21*a)*s,52.96,4.23],[(13.83-.21*a)*s,52.7,4.06]],.073,0x996249);
      }
    }
    if(!reduced)for(const m of [14.53,17.1,19.69,21.55]){
      box(s*m,52.818,6.68,.136,.168,.77,frame);
      box(s*m,52.972,6.68,.072,.19,.073,steel);
    }
    // Front-facing observation hatches and a broad flanged plate.
    const landing=archiveLevels(s,1)[0], A=s<0?-32.51:30.63,B=s<0?15.61:15.90;
    const X=A-1.77*s;
    const cover=xz(A,B,8.31,4.99,.20);
    wallBelt(cover,landing-.003,landing+0.309,graphite,steel);
    paving(cover,landing+0.309,panel,true);
    const boundary=xz(A,B,7.984,4.664,.123);
    wallBelt(cover,landing+.309,landing+.429,zinc);
    wallBelt([...boundary].reverse(),landing+.309,landing+.429,steel);
    for(let j=0;j<8;j++){
      const a=cover[j],b=cover[(j+1)%8],c=boundary[(j+1)%8],d=boundary[j];
      const up=p=>[p[0],landing+.429,p[1]];
      q(up(a),up(d),up(c),up(b),zinc);
    }
    if(!reduced){
      for(let n=0;n<12;n++){
        const t=Math.PI*n/6+.13,u=X+1.225*Math.cos(t),v=B+1.225*Math.sin(t);
        can(u,landing+.683,v,.052,.067,steel,6);
      }
      for(let i=-1;i<=1;i+=2){
        box(X+i*.449,landing+.819,B,.117,.104,.152,graphite);
        rod([X+i*.449,landing+.851,B],[X+i*.449,landing+.957,B],.035,steel,6);
      }
      rod([X-.449,landing+.956,B],[X+.449,landing+.956,B],.035,steel,6);
    }
    for(let i=-1;i<=1;i++)box(A+i*3.34,landing+0.474,B+2.507,.58,.32,.349,steel);

    can(X,landing+.307,B,1.49,.191,graphite,28);
    can(X,landing+0.497,B,1.31,.187,panel,28);
    can(X,landing+0.679,B,1.09,.056,steel,28);
    can(X,landing+0.729,B,.90,.04,panel,28);
    box(A+1.57*s,landing+.500,B-.74,2.89,.388,1.83,graphite);
    box(A+1.57*s,landing+.730,B-.74,2.52,.073,1.54,steel);
    for(let i=0;i<7;i++)box(A+1.57*s,landing+0.795,B-1.31+i*.19,2.35,.063,.097,0x454448);
    for(let a=0;a<2;a++)route([[A+s*3.61,landing+.273,B-2.28+a*.32],[A+s*3.24,landing+0.739,B-2.31+a*.32],[A+s*1.58,landing+0.739,B-2.31+a*.32],[A+s*.97,landing+.262,B-2.31+a*.32]],.088,zinc);
    for(let k=-3;k<=3;k++){
      if(!reduced)box(A+k*1.05,landing+0.379,B+2.36,.17,.157,.19,0x4e4c49);
    }
  }
  westRoofPair({q,tri,box,reduced});
  // Six separate service covers, held in the same original inter-room bay.
  serviceTray({box,q,tri,T});
  // Antenna lattice with tapered triangular chords. Asymmetric offsets distinguish
  // maintenance systems from the strongly symmetrical concrete substructure.
  function lattice(x,y,z,S,threeFaces=true){
    const P=(a,h)=>[x+Math.cos(a)*S*(1.245-.088*h),y+h*S,z+Math.sin(a)*S*(1.245-.088*h)];
    box(x,y+.084*S,z,2.67*S,.168*S,2.47*S,graphite);
    const sides=threeFaces?3:4;
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides,b=(i+1)*TAU/sides;
      rod(P(a,.16),P(a,8.48),.102*S,0x444448,5,.064*S,false);
      for(let k=0;k<5;k++){
        const h=k*1.63+.2;
        rod(P(a,h),P(b,h),.059*S,0x393940,4,.066*S,false);
        rod(P(a,h),P(b,h+1.63),.052*S,0x4c4c52,4,.052*S,false);
        if(!reduced)rod(P(b,h),P(a,h+1.63),.048*S,0x56565c,4,.048*S,false);
      }
      const h=6.03+i*.82;
      const X=Math.cos(a),Z=Math.sin(a);
      const Q=add(P(a,h),[X,0,Z],.72*S);
      rod(P(a,h),Q,.082*S,graphite,5);
      box(...Q,.202*S,1.85*S,.382*S,i===1?steel:graphite,-a);
      rod(add(Q,[0,1,0],.74*S),add(Q,[0,1,0],2.34*S),.035*S,frame,5);
    }
    can(x,y+.15*S,z,.106*S,8.32*S,graphite,6);
    can(x,y+8.44*S,z,.051*S,4.47*S,0x464349,6,.024*S);
  }
  lattice(-8.95,56.246,-8.74,1.004,true);
  const nw=archiveLevels(-1,-1)[0],nwZ=-13.87;
  shadeBox(-35.02,nw,nwZ+.79,3.36,2.23,3.78);
  lattice(-34.93,nw+2.404,nwZ,.588,true);
  shadeBox(-27.85,nw,-15.04,3.38,.94,3.55);
  for(const i of [-1,1]){
    for(const j of [-1,1])coolingFan(-27.85+i*.78,nw+1.117,-15.04+j*.8,.512);
    grille(-27.85+i*.76,nw+.617,-13.26,1.23,.74,0,5);
    const zz=nwZ-.17+i*.48;
    route([[-33.42,nw+1.267,zz],[-31.45,nw+1.267,zz],[-30.87,nw+.471,zz],[-29.38,nw+.471,zz]],.18,steel);
  }
  addPlant(hardware);
  // Microwave downlinks. A ruled paraboloid with real front/back and feed struts.
  function dish(x,y,z,S,axis) {
    const A=norm(axis),point=[x,y+4.41*S,z],N=reduced?20:36;
    function P(h,r) {return rim(add(point,A,h*S),A,r*S,N)}
    function half(r){return .085*r*r}
    can(x,y,z,1.991*S,.21*S,ash,N);
    can(x,y+.196*S,z,1.65*S,.23*S,zinc,N,1.38*S);
    can(x,y+.42*S,z,.70*S,.368*S,graphite,12,.62*S);
    const b=[x,y+.78*S,z];
    rod(b,add(point,A,-.40*S),.441*S,0x47464a,11,.328*S);
    for(const s of [-1,1])rod(add(b,[s,0,0],.569*S),add(point,A,-.48*S),.129*S,steel,6);
    rod(add(point,A,-.77*S),point,.39*S,graphite,12,.81*S);
    const levels=[.026,.628,1.28,1.948,2.48];
    const rings=levels.map(r=>P(half(r),r)),backs=levels.map(r=>P(half(r)-.115,r));
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      const tint=i%4===2?0xc3c2c2:0xc8c7c3;
      for(let n=0;n<levels.length-1;n++){
        const l=rings[n],r=rings[n+1],p=backs[n],d=backs[n+1];
        q(l[i],r[i],r[j],l[j],tint);
        q(p[i],d[i],d[j],p[j],steel,true);
        if(i%6===0&&!reduced)rod(p[i],d[i],.039*S,graphite,5,.053*S,false);
      }
      q(rings[4][i],backs[4][i],backs[4][j],rings[4][j],frame);
    }
    const feed=add(point,A,2.11*S);
    for(let i=0;i<3;i++)rod(rings[4][Math.floor(N*i/3)],feed,.033*S,frame,5,.035*S,false);
    rod(add(point,A,-.06*S),feed,.052*S,ash,6);
    rod(add(feed,A,-.19*S),add(feed,A,.47*S),.093*S,frame,8,.071*S);
  }
  const ne=archiveLevels(1,-1)[0];
  dish(32.56,ne,-14.89,1.0,[.36,.83,.52]);
  dish(36.53,archiveLevels(1,1)[0],13.90,.558,[-.32,.76,.56]);
  can(29.80,ne,-15.38,.15,.783,ash,8);
  can(29.80,ne+.758,-15.38,.056,3.18,frame,6,.03);

  function finish(data,label,material,cast){
    if(!data.p.length)return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(data.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(data.c,3));
    if(data.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
    geo.setIndex(data.i);geo.computeVertexNormals();
    // Smooth upright cast norms along the true circular formwork.
    // Do not soften the silhouette, shelf edges, or planar clerestory frames.
    if(data===solid){
      roundCast(geo,rounds);
      // Normals converge onto the actual bevel at the lip; higher deposited
      // snow retains its own wind-eroded slope instead of painted shading.
      const p=geo.attributes.position,v=geo.attributes.normal;
      const depth=new Float32Array(p.count).fill(-1);
      for(const [i,cx,cz,r,d] of rimSamples){
        depth[i]=d;
        let u=Math.max(0,Math.min(1,(d-.002)/.040));u=u*u*(3-2*u);
        const dx=p.getX(i)-cx,dz=p.getZ(i)-cz,h=r>10.976?Math.SQRT1_2:0,inv=h/Math.hypot(dx,dz);
        let nx=dx*inv*(1-u)+u*v.getX(i),ny=(h?Math.SQRT1_2:1)*(1-u)+u*v.getY(i),nz=dz*inv*(1-u)+u*v.getZ(i),m=1/Math.hypot(nx,ny,nz);
        v.setXYZ(i,nx*m,ny*m,nz*m);
      }
      // Retain the existing -1 unset/positive snow profile convention; the
      // only two tagged sources are the upper inner face and cast return.
      for(const [from,mid,to] of innerReturn){depth.fill(-2,from,mid);depth.fill(-3,mid,to)}
      geo.setAttribute('rimDeposit',new T.BufferAttribute(depth,1));
    }
    if(data===wall){
      geo.setAttribute('f09Drip',new T.Float32BufferAttribute(drips,4));
      const pos=geo.attributes.position, norm=geo.attributes.normal;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        if(y>50.10)continue;
        const a=x-Math.sign(x)*drumAxis(x,z),b=z-Math.sign(z)*11.7,m=Math.hypot(a,b);
        if(m<10.4||m>11.90)continue;
        norm.setXYZ(i,a/m,0,b/m);
      }
    }
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);mesh.name=label;
    mesh.castShadow=cast;mesh.receiveShadow=true;
    group.add(mesh);
  }
  // Generated albedo + baked per-metre accumulation, wet tracking, salt and oxidation.
  // Coordinates live in the shell, not the camera. Reflections and roughness stay live.
  function map(src){
    if(software || typeof document==='undefined')return null;
    const m=new T.TextureLoader().load(src);
    m.wrapS=T.RepeatWrapping;m.wrapT=T.MirroredRepeatWrapping;
    m.colorSpace=T.SRGBColorSpace;m.anisotropy=Math.min(4,ctx.renderer?.capabilities?.getMaxAnisotropy?.()||1);
    return m;
  }
  const cast=map(concreteCast),rain=map(drainage),frost=map(freeze);
  const cine=createHeroSurfaces(ctx);
  function finishMat(mode,baseMap) {
    const m=new T.MeshStandardMaterial({vertexColors:true,map:baseMap,roughness:.81,metalness:.018});
    if(!cast||!rain||!frost)return m;
    m.customProgramCacheKey=()=>('wing-wear-v13-'+mode+(cine?'|hero-cine-r6':''));
    m.onBeforeCompile=(shader)=>{
      Object.assign(shader.uniforms,{uCast:{value:cast},uRunoff:{value:rain}});
      shader.vertexShader='varying vec3 vDetailP; varying vec3 vDetailN;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvDetailP=position;vDetailN=normal;');
      if(mode===0){
        shader.vertexShader='attribute float rimDeposit;varying float f09RimDepth;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nf09RimDepth=rimDeposit;');
      }
      if(mode===1&&cine){
        shader.vertexShader='attribute vec4 f09Drip; varying vec4 v09Drip;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nv09Drip=f09Drip;');
      }
      const head=(mode===0?`varying float f09RimDepth;
        float f09RimHash(vec2 p){
          vec3 f=fract(p.xyx*vec3(.1031,.103,.0973));
          f+=dot(f,f.yzx+33.33);
          return fract((f.x+f.y)*f.z);
        }
        float f09RimLayer(vec2 p,vec2 span){
          vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
          float n=mix(mix(f09RimHash(i),f09RimHash(i+vec2(1.,0.)),u.x),mix(f09RimHash(i+vec2(0.,1.)),f09RimHash(i+1.),u.x),u.y);
          return mix(n,.5,smoothstep(.26,1.,max(span.x,span.y)));
        }`:'')+`
        varying vec3 vDetailP;
        varying vec3 vDetailN;
        uniform sampler2D uCast, uRunoff;
        float slopeFalloff(float x) {return exp(-x*x);}
      `;
      const tint=`
        vec3 dp=vDetailP,dn=normalize(vDetailN);
        vec2 delta=abs(dp.xz)-vec2(${axisGLSL('dp')},11.7);
        float rho=length(delta),arc=atan(delta.x,delta.y)*11.68;
        float wingID=step(0.,dp.x)*1.2623+step(0.,dp.z)*2.597;
        vec2 faceUV=vec2(abs(dn.x)>abs(dn.z)?dp.z:dp.x,dp.y);
        float upWeight=smoothstep(.47,.90,abs(dn.y));
        float lowRear=(1.-step(0.,dp.x))*(1.-step(0.,dp.z));
        float horizontal=step(29.74-1.90*lowRear,dp.y)*step(10.85,rho)*step(rho,11.95)*step(3.5,abs(dp.z));
        float cladding=step(40.43-1.70*lowRear,dp.y)*horizontal;
        float course=floor((dp.y-29.78+1.90*lowRear)/3.6);
        float qy=(dp.y-29.78+1.90*lowRear)-course*3.6;
        float maskBrick=smoothstep(.155,.295,dot(diffuseColor.rgb,vec3(.28,.58,.14)));
        float maskSnow=upWeight*smoothstep(.52,.68,diffuseColor.b);
        vec2 flatUV=mix(faceUV,dp.xz,upWeight);
        // 15x10 metre scan on the main concrete, shorter strokes along sills.
        vec2 shellUV=vec2(arc*.065+wingID,(dp.y-40.43)/10.05);
        // Unfold the short step treads and jamb faces. Their height or arc
        // can be constant, so cylindrical projection alone collapses a UV.
        vec2 jambT=vec2(delta.y,-delta.x)*sign(dp.xz)/max(.1,rho);
        vec2 dripTurn=vec2(dot(dn.xz,jambT),dn.y)*(11.68-rho);
        vec2 lowUV=vec2((arc+dripTurn.x)*.071+wingID*.74+course*.35,
                        .48+(qy+dripTurn.y)*.276);
        vec2 rawUV=mix(flatUV/vec2(15.,10.),mix(lowUV,shellUV,cladding),horizontal);
        vec2 stainUV=vec2(rawUV.x*.584+.173,rawUV.y*.99+.012);
        vec3 sampleCast=texture2D(uCast,rawUV).rgb;
        vec3 sampleStain=texture2D(uRunoff,stainUV).rgb;
        vec3 sampleDust=texture2D(uCast,flatUV/vec2(4.7,3.13)+vec2(.041,.372)).rgb;
        vec3 normalCast=clamp(sampleCast*vec3(1.99,2.213,2.564),.104,1.51);
        float pore=clamp((sampleDust.g-.46)*1.55,-.144,.112);
        float wet=clamp((1.-normalCast.g)*.84+(1.-sampleStain.g)*.75,0.,1.);
        float grime=clamp(1.-sampleStain.g,.0,.76);
        float oxide=smoothstep(.024,.195,normalCast.r-normalCast.b)*.87;
        float courseShade=fract(wingID*4.923+course*.213);
        float screwAxis=abs(fract((arc+courseShade*2.16)/7.34+.467)-.5)*7.34;
        float ribbonRust=horizontal*(1.-cladding)*slopeFalloff(screwAxis/(.24+.97*courseShade))*slopeFalloff((qy-1.48)/1.18);
        oxide=clamp(oxide+ribbonRust*(1.-.67*courseShade),0.,1.);
        float wetLine=horizontal*smoothstep(.30,.91,wet+.47*oxide)*.18;
        float metal=(1.-maskBrick)*.34;
        float newR=.84-.21*wet-.19*metal+.03*pore-.11*wetLine;
        float baseOxide=.48*maskBrick+.085;
        #ifdef D_HIGHSHELL
          diffuseColor.rgb*=mix(vec3(1.),normalCast,.97)*(1.+.34*pore);
          diffuseColor.rgb*=clamp(1.10-.64*grime,.62,1.11);
          float salt=(1.-smoothstep(40.38,42.43,dp.y))*smoothstep(.96,1.19,normalCast.g+.5*pore);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.755,.76),salt*.31);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.51,.36),oxide*.6);

          float bruise=slopeFalloff((dp.y-49.72)/1.46);
          float streak=wet*smoothstep(.05,.23,.42-normalCast.g+.21*grime);
          diffuseColor.rgb*=vec3(1.34,1.40,1.445)*clamp(1.-.19*bruise*wet-.24*streak,.62,1.0);
          metal=.012;
        #elif defined(D_FLATFROST)
          float dry=smoothstep(.70,.98,sampledDiffuseColor.g);
          diffuseColor.rgb*=clamp(1.03+.60*pore-.15*grime,.72,1.16);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.,1.006,1.029),dry);
          metal=.015; newR=.63+.25*dry-.13*wet;
          // Short-range occlusion at the base of machines, and on snow
          // sheltered by the windward parapet. Prevents a paper cutout rim.
          float narrow=1.-smoothstep(.14,.84,10.537-rho);
          float apron=step(3.56,abs(dp.z))*step(22.33,abs(dp.x))*step(dp.y,50.12);
          float plantFoot=length(max(abs(vec2(abs(dp.x),dp.z)-vec2(19.38,1.18))-vec2(3.82,3.64),vec2(0.)));
          float fan=step(52.72,dp.y)*step(dp.y,52.78)*(1.-smoothstep(0.,.81,plantFoot));
          float dishFoot=1.-smoothstep(1.81,2.73,length(dp.xz-vec2(32.56,-14.89)));
          float holderFoot=1.-smoothstep(1.03,1.56,length(dp.xz-vec2(36.53,13.90)));
          diffuseColor.rgb*=1.-.23*narrow*apron-.31*fan-.28*(dishFoot+holderFoot);
        #else
          vec3 metalCast=vec3(.88-.11*grime+.45*pore+.12*normalCast.g);
          vec3 oxidation=mix(vec3(1.),vec3(.835,.525,.327),oxide*baseOxide);
          vec3 wallCast=clamp(mix(vec3(1.),normalCast,.73)*(.995+.62*pore-.61*grime),.20,1.19);
          float edge=horizontal*(1.-cladding)*slopeFalloff((qy-.16)/.27);
          diffuseColor.rgb*=mix(metalCast,wallCast,maskBrick*(1.-.72*maskSnow))*oxidation*(1.-.29*edge);
          
          float sill=horizontal*(1.-cladding)*maskBrick*(1.-maskSnow);
          float oxidePatch=slopeFalloff((arc-.82)/2.16)*(.16+.72*grime+.23*wet);
          oxidePatch+=slopeFalloff((arc-11.87)/.974)*(.17+.63*grime+.29*wet);
          float patina=clamp(oxidePatch*sill*1.17,.0,.68);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.804,.469,.281),patina);
          diffuseColor.rgb*=(1.+.045*upWeight)*(1.+.167*sill);
          if(dp.y>46.4&&horizontal>.5&&vColor.b>.46) {
            // An unbroken strip of accumulated snow cannot take a rusty tone.
            diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,.86*smoothstep(.46,.58,vColor.b));
          }
          newR=mix(newR,.92,maskSnow*.84);
          if(f09RimDepth>0.){
            // In metres along/over the chord. Form separate cm-size grains
            // before the dense snow, not a uniform translucent airbrush.
            vec2 locale=vec2(arc,rho-10.976),foot=fwidth(locale),co=vec2(1.51,4.1),me=vec2(14.3,8.6),mi=vec2(59.,44.);
            float coarse=f09RimLayer(locale*co+vec2(11.,17.),foot*co);
            float mid=f09RimLayer(locale*me+vec2(27.,3.1),foot*me);
            float fine=f09RimLayer(locale*mi+vec2(2.,19.),foot*mi);
            float thick=max(0.,f09RimDepth);
            float threshold=.008+.023*(1.-coarse)+.019*(1.-mid)+.011*(1.-fine);
            float pix=.0018+.54*fwidth(f09RimDepth);
            // Transition thickness is measured, not a hard atom threshold and
            // not an amplitude fade painted down the whole bevel.
            float dense=smoothstep(.024,.089,thick), film=.23*smoothstep(.004,.025,thick)*(.38+.62*mid);
            float veil=mix(film,1.,smoothstep(threshold-.007-pix,threshold+.015+pix,thick));
            float pore=smoothstep(.004,.019,thick)*(1.-veil);
            vec3 crystal=mix(vec3(.492,.520,.540),vec3(.676,.703,.724),dense)
              *(.776+.193*coarse+.186*mid+.105*fine);
            diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.095*pore),crystal,veil);
            newR=mix(newR-.14*pore,.86+.055*fine,veil); metal*=1.-veil;
          }
        #endif
      `;
      const role=mode===1?'#define D_HIGHSHELL\n':mode===2?'#define D_FLATFROST\n':'';
      shader.fragmentShader=role+head+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+tint+'\n// NEXT_HERO_WEATHER\n')
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(newR,.285,.965);')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal;');
      cine?.coat(shader,mode);
      if(mode===0&&cine)integrateSill(shader,reduced?36:68);
      if(mode===0)installRoofInnerReturn(shader,reduced?36:68);
    };
    return m;
  }
  finish(solid,'Этажные пояса и инженерные сети',finishMat(0,null),true);
  finish(wall,'Фибробетон',finishMat(1,rain),true);
  finish(cap,'Распределение снега',finishMat(2,frost),true);
  // The rooms have deep recesses, not sky-blue glazing. The reflected horizon,
  // interior returns and transom shadows shift with the view rather than the UVs.
  const glassMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.084,roughness:.38});
  glassMat.customProgramCacheKey=()=> 'drum-window-parallax-v3';
  glassMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vWindowPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvWindowPos=position;');
    shader.fragmentShader='varying vec3 vWindowPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 vp=vWindowPos;
      vec3 wn=normalize(normal*mat3(viewMatrix));
      vec3 wo=normalize((isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition))*mat3(viewMatrix));
      vec3 wt=normalize(vec3(wn.z,0.,-wn.x));
      vec3 wr=reflect(-wo,wn);
      float facing=max(.092,dot(wo,wn));
      float terraceMask=smoothstep(.05,.15,facing);
      vec2 hull=abs(vp.xz)-vec2(${axisGLSL('vp')},11.7);
      float arcU=atan(hull.x,hull.y)*11.32*sign(vp.x*vp.z);
      vec3 datum=${archiveGLSL('vp')};
      float k=floor((vp.y-datum.x)/datum.y);
      float relY=(vp.y-datum.x-datum.y*k)*1.64/datum.z;
      if(vp.y>51.5) { arcU=dot(vp.xz,wt.xz); relY=(vp.y-51.63)*2.05; k=7.; }
      float roomSeed=437.2306*sin(floor(arcU/3.55)*7.93+3.191*k+9.7*sign(vp.z)+.323*sign(vp.x));
      float cell=fract(roomSeed),incidence=smoothstep(.13,.78,facing);
      // Room depth test for a horizontal strip of occupied offices.
      vec2 hit=vec2(arcU,relY)-vec2(dot(wt,wo),wo.y)*1.68/facing;
      float roomX=fract(hit.x*.2817);
      float duct=smoothstep(.023,.067,roomX)*(1.-smoothstep(.922,.961,roomX));
      float roomY=smoothstep(-.32,.18,hit.y)*(1.-smoothstep(1.9,2.3,hit.y));
      float strip=(1.-smoothstep(.024,.086,abs(hit.y-1.32)))*step(.78,cell)*duct;
      vec3 interior=mix(vec3(.0032,.0032,.0037),vec3(.022,.010,.003),smoothstep(.72,.94,cell));
      interior=interior*roomY*duct+vec3(.084,.041,.012)*strip;
      float horizon=smoothstep(-.79,.58,wr.y);
      float glassGain=(.82+cell*.41)*(.79+pow(1.-clamp(facing,0.,1.),3.0)*1.85);
      vec3 reflection=mix(vec3(.0062,.0068,.0070),vec3(.047,.055,.074),horizon)*glassGain;
      float paneFade=smoothstep(.01,.105,relY)*(1.-.48*smoothstep(1.21,1.62,relY));
      outgoingLight+=terraceMask*paneFade*(interior*incidence+reflection);
      #include <opaque_fragment>
    `);
  };
  cine?.glazing(glassMat);
  finish(glazed,'Световые ленты',glassMat,false);
  ctx.scene.add(group);
  if(cine){installCineThresholdMaterial(ctx);installWingCastTone(ctx);installDawnCast(ctx);installShoeFinish(ctx);installGeneratedConcrete(ctx);}
  return {group,setEnabled(mode){cine?.mode(mode);},update(){cine?.mode(ctx.cinematic===true);}};
}
