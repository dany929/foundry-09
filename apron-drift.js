import {stopDeposit} from './stop-wakes.js';
import {patchYardSurface} from './yard-surface.js';
import {rimDistance,driftToe} from './apron-rim.js';
import {swApronTreads,SW_SUPPORT_SLICE} from './sw-apron-lane.js';
// Accumulation on the lower inspection apron. All physical coordinates are m.
// Slice the *actual* support meshes a few cm above the slab. That same field
// supplies a raised lee crust and its broken transition to damp concrete.
// One startup calculation. No view-dependent decals, no extra render pass.
export function makeApronDrift(T,scene,hut) {
 const PAD=2.30, section=SW_SUPPORT_SLICE, W=384,H=306,scale=3, X=-64,Z=-47, N=W*H;
 const metres=1/scale, reach=3.2, dx=new Float32Array(N), dz=new Float32Array(N);
 const dsq=new Float32Array(N).fill(reach*reach);
 // Nearest point within a 3.2m corridor, not a bounding box of the whole arch.
 function segment(x,z,u,v){
   const length2=(u-x)**2+(v-z)**2;
   if(length2<1e-5 || Math.min(z,v)>52.5 || Math.max(z,v)<-47.5 ||
     Math.min(x,u)>64.5 || Math.max(x,u)<-64.5)return;
   const ia=Math.max(0,Math.ceil((Math.min(x,u)-X-reach)*scale)), ib=Math.min(W-1,Math.floor((Math.max(x,u)-X+reach)*scale));
   const ja=Math.max(0,Math.ceil((Math.min(z,v)-Z-reach)*scale)), jb=Math.min(H-1,Math.floor((Math.max(z,v)-Z+reach)*scale));
   const ex=u-x,ez=v-z, k=1/length2;
   for(let j=ja;j<=jb;j++){
    const rz=Z+j*metres-z,off=j*W;
    for(let i=ia;i<=ib;i++){
     const rx=X+i*metres-x, t=Math.max(0,Math.min(1,(rx*ex+rz*ez)*k)), a=rx-t*ex, b=rz-t*ez;
     const d=a*a+b*b,n=off+i;
     if(d<dsq[n]){dsq[n]=d;dx[n]=a;dz[n]=b}
    }
   }
 }
 for(const kind of ['concrete','metal']){
   const geo=scene.getObjectByName('Citadel / '+kind)?.geometry;
   if(!geo || geo.index)continue;
   const p=geo.attributes.position.array;
   for(let i=0;i<p.length;i+=9){
    if((p[i+1]<section)===(p[i+4]<section)&&(p[i+4]<section)===(p[i+7]<section))continue;
    let sx=0,sz=0,found=false;
    for(let k=0;k<9;k+=3){
      const a=i+k,b=i+(k+3)%9;
      if((p[a+1]<section)===(p[b+1]<section))continue;
      const t=(section-p[a+1])/(p[b+1]-p[a+1]);
      const x=p[a]+t*(p[b]-p[a]),z=p[a+2]+t*(p[b+2]-p[a+2]);
      if(!found){sx=x;sz=z;found=true}
      else segment(sx,sz,x,z);
    }
   }
 }
 // Service hut in the lee of the west gate.
 const left=hut.x-hut.w*.5,right=hut.x+hut.w*.5;
 const back=hut.z+hut.d*.5;
 segment(left,hut.z-hut.d*.5,left,back);
 segment(left,back,right,back);segment(right,back,right,back-1.2);
 const sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>x*x*(3-2*x), sm=(a,b,x)=>smooth(sat((x-a)/(b-a)));
 const hash=(x,z)=>{
   let v=(Math.imul(x,0x738c120d)^Math.imul(z,0x9e3779b1))|0;
   v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b);
   return ((v^(v>>>16))>>>0)/4294967296-.5
 };
 function noise(x,z){
   const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b);
   return (1-u)*(hash(a,b)*(1-v)+hash(a,b+1)*v)+u*(hash(a+1,b)*(1-v)+hash(a+1,b+1)*v)
 }

 // SW shoe: trace the manufactured eight-corner bottom outline of the NEW
 // raised footing. If that insert is not present (AX15), do not infer one.
 // Do not edit all piers or cut a circular hole in their surrounding snow.
 const padOutline=[];
 {
   const g=scene.getObjectByName('Citadel / concrete')?.geometry,tag=new T.Color('#99958a');
   const pos=g?.attributes.position,col=g?.attributes.color,seen=new Set();
   if(pos&&col)for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     if(x< -57.0||x> -50.||z<23.8||z>30.8||Math.abs(y-2.25)>.002)continue;
     if(Math.abs(col.getX(i)-tag.r)+Math.abs(col.getY(i)-tag.g)+Math.abs(col.getZ(i)-tag.b)>.00035)continue;
     const k=Math.round(x*10000)+':'+Math.round(z*10000);
     if(!seen.has(k)){seen.add(k);padOutline.push([x,z]);}
   }
   if(padOutline.length!==8)padOutline.length=0;
   else{
     const cx=padOutline.reduce((a,p)=>a+p[0],0)/8,cz=padOutline.reduce((a,p)=>a+p[1],0)/8;
     padOutline.sort((a,b)=>Math.atan2(a[1]-cz,a[0]-cx)-Math.atan2(b[1]-cz,b[0]-cx));
   }
 }
 const padEdges=padOutline.map((p,i)=>{const b=padOutline[(i+1)%8],x=b[0]-p[0],z=b[1]-p[1],inv=1/(x*x+z*z);
   return [p[0],p[1],x,z,inv];});
 function swFootSnow(x,z){
   if(!padEdges.length||x< -58.0||x> -49.0||z<22.35||z>32.25)return 1;
   let min=99,inside=true;
   for(const [ox,oz,ex,ez,inv]of padEdges){const dx=x-ox,dz=z-oz,u=sat((dx*ex+dz*ez)*inv);
     inside=inside&&(ex*dz-ez*dx>=-.00001);min=Math.min(min,(dx-u*ex)**2+(dz-u*ez)**2);}
   if(inside)return 0;
   const dist=Math.sqrt(min);
   // Keep beyond half a cell diagonal in the bed: even the triangulated
   // 333mm mesh cannot cross into the solid at positive height.
   if(dist<=.478)return 0;
   const run=.627*(-x-30.5)+.7790193*(z-11.7),across=.7790193*(-x-30.5)-.627*(z-11.7);
   // A shallow service opening on the approach-facing side; old deposit
   // persists on the opposite/rear perimeter. This is part of the existing
   // maintained yard, not a stylised white ring around a dark square.
   const approach=sm(-.31,1.32,(26.50-run)*.83+(across-8.33)*.62);
   const scallop=.20*noise(x*.8+1.6,z*1.17-.3)+.16*noise(x*2.0,z*.7);
   return sm(.478+.15*approach,.69+(.80+scallop)*approach,dist);
 }
 const height=new Float32Array(N).fill(-.016), stamp=new Uint8Array(N*2);
 // Contact at a wall, lobes around ploughed corners and leeward streaks.
 // The same wind vector as the exposed powder. Service drive, pedestrian
 // corridors and both ends of the external stair are kept free of ridges.
 for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
   const n=j*W+i,x=X+i*metres,z=Z+j*metres,ax=Math.abs(x),az=Math.abs(z);
   const edge=Math.min(63-ax,z+46,(94-ax+z)*.70710678,rimDistance(x,z));
   if(edge<.055 || (x<-38&&az<5.86) || (ax<11&&z>31))continue;
   // Cull the interior of the continuous foundation, but leave an overlap
   // at its battered concrete walls. Exclude the ramp / stair openings.
   const footprint=az<8.2?40.5:az<23.6?40.5-(az-8.2)*(11.9/15.4):
     z<0 || z>36 ? -1 : 28.6-(z-23.6)*(14.6/12.4);
   if(ax<footprint-.60)continue;
   const d=Math.sqrt(dsq[n]), leeward=(-.932*dx[n]-.362*dz[n])/(d+.22);
   const lx=.932*x+.362*z,lz=-.362*x+.932*z;
   // Outside the walls use a handful of plough deposits, not a white
   // outline around every footprint. Break their boundaries below.
   const lobe=(a,b,c,e,skew=0)=>sat(1-((x-a+skew*(z-b))/c)**2-((z-b)/e)**2);
   const roll=Math.max(lobe(-29.79,28.78,3.32,2.71,.61),.88*lobe(-18.91,37.61,3.34,2.07,-.26),
    .89*lobe(24.7,28.15,3.72,3.22,-.64),.66*lobe(-27.50,46.91,3.46,1.53,.8),
    .62*lobe(-48.31,39.27,2.85,2.4,.4),.55*lobe(17.6,33.9,2.37,2.21,.6),
    .46*lobe(-27.08,42.62,2.12,1.24,-.52),.55*lobe(-28.04,31.09,1.48,2.64,.92),
    .44*lobe(-24.80,45.39,1.80,.85,-.6));
   if(d>=reach-.0001&&edge>1.7&&roll<.008)continue;
   const wide=noise(x*.21+7,z*.18-8), base=noise(lx*.50,lz*.77+2.4), broken=noise(lx*1.21,lz*2.21);
   const fine=hash(i,j), mix=wide*.67+base*.51+broken*.39+fine*.17;
   const drift=Math.max(.20,.82+.29*leeward+mix*1.43);
   const slough=sm(1.0,.0,d/drift);
   // The service cover is scraped open each morning, leaving two raised shoulders.
   const front=x+24.12,run=z-31.29;
   const swept=Math.max(sm(.923,1.58,Math.abs(.857*front+.516*run)),sm(.511,1.83,Math.abs(.857*run-.516*front)));
   const clearing=swept*sm(5.86,6.55,az) * (1.-sm(30.2,34.1,z)*sm(18.,15.2,ax))
     * (1.-sm(19.1,20.2,x)*sm(39.5,37.99,x)*sm(1.25,.78,Math.abs(z-39.35)));
   const face=(.243+wide*.197+base*.088+broken*.043)*slough;
   const apronEdge=sm(1.37,.55,edge)*sat(.42+wide*1.85+base*.68+broken*.52)*.079;
   const shell=sm(.28,.92,roll+.45*base+.34*broken+.28*fine)*sm(.22,.79,roll);
   const mound=(.145+.11*wide+.108*base+.08*broken)*shell*sm(43.,39.,z);
   const snow=Math.max(apronEdge,mound,face+roll*.096*slough);
   // Pack only the two true swept wheel bands. Do not remove the snow
   // bedding against the actual shoes or the original rim/flashing.
   const tread=swApronTreads(x,z)*sm(.25,.79,d)*sm(.85,1.48,edge);
   const erosion=1.-.78*tread;
   // A scour cut on an exposed face does not have the same cross section as
   // a sheltered pocket. Only erode the old support ridge; isolated plough
   // piles and the previously-contact-tested shoe exclusion remain intact.
   const shelter=sm(-.66,.58,leeward+.39*wide+.22*base);
   const scrape=1.-(1.-shelter)*.48*sm(.015,.11,face)*(1.-shell);
   const pile=snow*clearing*sm(.14,.52,edge)*erosion*scrape;
   const haze=sm(1.91,.19,d/drift-.52*broken-.18*fine);
   const load=sat(Math.max(haze*.97,1.05*roll+.75*mix*sm(.0,.23,roll),sm(1.39,.49,edge)*.68)*(1+base*.42+wide*.29+fine*.39))*clearing;
   const glaze=Math.max(sm(2.26,.39,d/drift),.81*sm(1.9,0,edge),roll*1.17);
   stamp[n*2]=Math.round(load*erosion*(.62+.38*scrape)*255);
   stamp[n*2+1]=Math.round(Math.max(sat(glaze*(.84+.26*wide+.32*broken)),tread*sat(.325+.24*broken+.16*wide))*255);
   height[n]=Math.min(.46,pile*(1+fine*.126)-.020);
   const localSnow=swFootSnow(x,z);
   if(localSnow<1){
     // Emit the same local mass estimate to geometry AND its two material
     // channels. Leave the pre-existing vehicle tracks and far drifts alone.
     const residual=sm(.0,.11,localSnow);
     height[n]=Math.max(-.016,(height[n]+.016)*localSnow-.016);
     stamp[n*2]=Math.round(stamp[n*2]*localSnow);
     // A scraped service margin can remain slightly damp without becoming a
     // glossy black permanent puddle or a false new tire track.
     stamp[n*2+1]=Math.round(stamp[n*2+1]*(.51+.49*residual));
   }

 }
 if(new URLSearchParams(globalThis.location?.search||'').get('stopwakes')!=='0')stopDeposit(height,stamp,W,H,X,Z,scale,noise,sm,rimDistance);
 // A vehicle has turned north out of the receiving yard. Pack the two
 // wheel sweeps into the existing thaw channel: meltwater reflects a little
 // more sky than the dry slab. No decal geometry or extra texture lookup.
 for(let j=1;j<H-1;j++) {
   const z=Z+j*metres;
   if(z<-18 || z>2.7)continue;
   for(let i=1;i<W-1;i++){
    const x=X+i*metres;
    if(x>-39)break;
    if(x<-54)continue;
    const bend=Math.hypot(x+39.58,Math.min(0,z+5.36))-10.61;
    const exit=Math.hypot(x+54.4,Math.min(0,z+5.6))-10.17;
    const wheel=d=>sm(.415,.077,Math.abs(Math.abs(d)-.896));
    const wet=Math.max(wheel(bend)*sm(-39.97,-44.43,x)*sm(2.68,-2.46,z),
       .56*wheel(exit)*sm(-51.51,-46.21,x)*sm(-4.45,-9.73,z));
    const n=(j*W+i)*2;
    stamp[n+1]=Math.max(stamp[n+1],Math.round(wet*sat(.854+noise(x*1.4,z*1.44)*.92)*255));
   }
 }
 // Use the *same* UVs, normals and PBR material as the paving. The edge
 // blends back into the slab in 3 centimetres, even in a shadow. Raised
 // triangles are purely visual; the underlying walking surface stays flat.
 function append(paving){
   const pts=Array.from(paving.attributes.position.array),uv=Array.from(paving.attributes.uv.array);
   const faces=Array.from({length:pts.length/3},(_,i)=>i);
   const ids=new Uint32Array(N), first=pts.length;
   function point(n){
     if(ids[n])return ids[n]-1;
     const x=X+(n%W)*metres,z=Z+Math.floor(n/W)*metres,h=height[n];
     const a=pts.length/3;
     pts.push(x,PAD+h,z);
     uv.push(.5+x/144,.5-z/144);
     ids[n]=a+1;return a;
   }
   for(let n=W+1;n<N-W-1;n++){
     if(Math.max(height[n],height[n+1],height[n+W],height[n+W+1])<=0)continue;
     const a=point(n),b=point(n+1),c=point(n+W),d=point(n+W+1);
     if(Math.abs(height[n]-height[n+W+1])<Math.abs(height[n+W]-height[n+1])) faces.push(a,c,d,d,b,a);
     else faces.push(a,c,b,b,c,d);
   }
   const crestEnd=pts.length;
   driftToe(pts,uv,faces,noise,hash);
   paving.clearGroups();
   paving.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   paving.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   paving.setIndex(faces);
   paving.deleteAttribute('normal');paving.computeVertexNormals();
   // Reduce slope at the underlap so the transition does not pick up an
   // implausible hard reflection when seen at a grazing angle.
   const normals=paving.attributes.normal.array;
   for(let i=first;i<crestEnd;i+=3){
    const t=sm(.003,.072,pts[i+1]-PAD);
    const x=normals[i]*t,y=1+(normals[i+1]-1)*t,z=normals[i+2]*t,L=1/Math.sqrt(x*x+y*y+z*z);
    normals[i]=x*L;normals[i+1]=y*L;normals[i+2]=z*L;
   }
 }
 const texture=new T.DataTexture(stamp,W,H,T.RGFormat,T.UnsignedByteType);
 texture.name='Карта снега · ниже подиума'; texture.magFilter=T.LinearFilter;
 texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
 const shaderPatch=shader=>{
   shader.uniforms.apronField={value:texture};
   shader.fragmentShader=`uniform sampler2D apronField;
   float bankHash(vec2 c){vec3 a=fract(c.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
   float bankNoise(vec2 uv){vec2 i=floor(uv),f=fract(uv);f=f*f*(3.-2.*f);
    return mix(mix(bankHash(i),bankHash(i+vec2(1.,0.)),f.x),mix(bankHash(i+vec2(0.,1.)),bankHash(i+1.),f.x),f.y);}
   `+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>',`
       vec2 apronUV=((ps.xz+vec2(64.,47.))*3.+.5)/vec2(384.,306.);
       vec2 residue=texture2D(apronField,apronUV).rg*smoothstep(2.262,2.297,ps.y);
       // Mass continues past the relief and thins into wet aggregate.
       // Use the same scene-space wind as the startup height field. The
       // intermediary is granular slush, not a white-to-grey opacity ramp.
       vec2 shelterAxes=vec2(dot(ps.xz,vec2(.932,.362)),dot(ps.xz,vec2(-.362,.932)));
       float shelterBroad=texture2D(winterSilt,shelterAxes*vec2(.067,.142)+vec2(.31,.67)).r-.5;
       float shelterVein=texture2D(winterSilt,shelterAxes*vec2(.285,.69)+vec2(.671,.235)).r-.5;
       float breakup=clamp(1.85*shelterBroad+1.18*shelterVein+.31*gravel,-.38,.38);
       float speckle=clamp(.30*pebbles+.21*gravel,-.09,.09);
       float lip=smoothstep(2.304,2.479,ps.y);
       float field=clamp(residue.r*(.78+.62*breakup)+
            smoothstep(.04,.30,residue.r)*(1.-smoothstep(.63,.97,residue.r))*
            (.37*breakup+speckle),0.,1.);
       // At the load-bearing shell the edge comprises disconnected grains,
       // not a veil of grey paint. Two well-filtered scales: 6–20 cm
       // wind-combed raftlets and 0.8–2 cm crumb clusters. Thin cells
       // expose their actual substrate between surviving bits.
       float footprint=max(length(dFdx(ps.xz)),length(dFdy(ps.xz)));
       vec2 eddy=shelterAxes*vec2(3.7,5.1);
       float ridge=bankNoise(eddy+vec2(2.8*shelterVein,3.3*shelterBroad))-.5;
       float marbles=bankNoise(eddy*2.67+vec2(2.15,4.76)+1.8*ridge)-.5;
       float grit=bankNoise(eddy*11.43+vec2(19.7,11.3))-.5;
       float detail=clamp(1.-smoothstep(.018,.13,footprint),0.,1.);
       float clusters=.65*ridge*(1.-smoothstep(.10,.42,footprint))
                     +.43*marbles*(1.-smoothstep(.039,.21,footprint))+.25*grit*detail;
       float bulk=clamp(.99*field+1.03*lip,0.,1.);
       float frag=smoothstep(.03,.20,field+.27*lip)*(1.-smoothstep(.70,.98,bulk));
       float burial=clamp(bulk+clusters*.95*frag,0.,1.);
       float binWidth=.030+min(.10,.58*fwidth(burial));
       float body=smoothstep(.285-binWidth,.76+binWidth,burial);
       float fringe=smoothstep(.025,.32,field)*(1.-body);
       float thaw=smoothstep(.045,.81,residue.g)*clamp(.74+.39*breakup+.19*damp,.49,.95);
       float melt=clamp(fringe*(.46+.77*thaw)+.15*thaw*(1.-body),0.,1.);
       float peck=frag*smoothstep(.18-binWidth*.36,.36+binWidth*.36,burial-.17+clusters*.41);
       float frostCover=clamp(body+.13*peck+.038*fringe,0.,1.);
       vec3 frostAlbedo=mix(vec3(.552,.573,.588),vec3(.756,.781,.802),body)
            *(1.+.16*shelterBroad+.13*shelterVein+.12*gravel+.075*pebbles);
       // Traffic polishes the bare slab and darkens porous exposed stone.
       // Preserve the reflectance of settled snow and the vertical apron fascia.
       float slabWear=(1.-powder)*smoothstep(2.262,2.297,ps.y);
       // The long service run on the downwind (western) side retains
       // more meltwater. The eastern apron drains to bare, warmer stone.
       float leeFilm=1.-smoothstep(-19.,26.,dot(ps.xz,vec2(.932,.362))+damp*26.);
       vec3 wetSlab=mix(vec3(.941,.899,.891),vec3(.846,.807,.801),leeFilm)+vec3(.072*damp+.026*gravel);
       diffuseColor.rgb*=mix(vec3(1.),wetSlab,slabWear);
       // Toe faces carry U > 1; they share the same physical snow response.
       #ifdef USE_MAP
       float outsideToe=step(1.0,vMapUv.x);
       float toeThickness=smoothstep(-.008,.195,ps.y+.036*breakup);
       frostCover=mix(frostCover,.59+.398*toeThickness,outsideToe);
       frostAlbedo=mix(frostAlbedo,mix(vec3(.507,.523,.545),vec3(.756,.773,.785),toeThickness),outsideToe);
       melt=max(melt,outsideToe*(1.-toeThickness)*.53);
       body=max(body,outsideToe*toeThickness);
       #endif
       powder=max(powder,frostCover);
       // Exposed stone absorbs water; a grey, granular slush intervenes before
       // deep snow becomes optically opaque. Keep cracks visible through thin snow.
       vec3 sink=diffuseColor.rgb*(1.-.13*thaw-.20*melt);
       vec3 slush=mix(sink,vec3(.39,.407,.416),clamp(.095+.27*field+.17*clusters,0.,.52));
       diffuseColor.rgb=mix(mix(sink,slush,fringe*.73),frostAlbedo,frostCover*.98);
       #include <roughnessmap_fragment>`)
     .replace('roughnessFactor=clamp(roughnessFactor+damp*.95+gravel*.64+powder*.38,.30,.98);',
       'roughnessFactor=mix(clamp(roughnessFactor+damp*.95+gravel*.64+powder*.38-.23*thaw-.19*melt,.26,.98),.875+.032*body,frostCover);');
   patchYardSurface(T,shader);
 };
 return {append,shaderPatch,texture}
}
