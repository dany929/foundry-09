// Actual CastStop world matrices followed by directional opening/fetch.
export const CAST_SURVEY=[[61.0063629,35.4137459,-0.6860971,0.72751,0.829553,0.773438,1.0],[59.0184059,37.521698,-0.6860971,0.72751,0.82333,0.789062,1.0],[57.0304451,39.6296539,-0.6860971,0.72751,0.82563,0.78125,1.0],[55.0424843,41.737606,-0.6860971,0.72751,0.839092,0.757812,1.0],[53.0545235,43.8455582,-0.6860971,0.72751,0.85684,0.773438,1.0],[51.0665627,45.9535141,-0.6860971,0.72751,0.87657,0.78125,1.0],[49.0786057,48.0614662,-0.6860971,0.72751,0.899831,0.796875,1.0],[47.5400009,50.0859985,-1,0.0,0.916408,0.789062,1.0],[44.8190002,50.0859985,-1,0.0,0.960268,0.773438,0.756132],[42.0979996,50.0859985,-1,0.0,0.992692,0.773438,0.756132],[39.3769989,50.0859985,-1,0.0,0.989783,0.75,0.753773],[36.6559982,50.0859985,-1,0.0,1.0,0.71875,0.754212],[34.0638008,50.0859985,-1,0.0,1.0,0.695312,0.744254],[31.4939995,50.0859985,-1,0.0,0.992316,0.71875,0.743854],[28.6217995,50.0859985,-1,0.0,0.993337,0.71875,0.790781],[25.7719994,50.0859985,-1,0.0,0.994381,0.6875,0.776794],[23.0510006,50.0859985,-1,0.0,0.990384,0.671875,0.754426],[20.3299999,50.0859985,-1,0.0,0.992523,0.65625,0.756132],[17.6089993,50.0859985,-1,0.0,0.987538,0.632812,0.756132],[-15.0950003,49.887001,-1,0.0,0.813478,0.578125,0.892999],[-18.0300007,49.887001,-1,0.0,0.846375,0.640625,0.782546],[-20.9650002,49.887001,-1,0.0,0.869895,0.648438,0.788157],[-23.8999996,49.887001,-1,0.0,0.892632,0.671875,0.789066],[-26.8349991,49.887001,-1,0.0,0.891078,0.6875,0.796939],[-29.7700005,49.887001,-1,0.0,0.90082,0.726562,0.799547],[-32.7050018,49.887001,-1,0.0,0.918991,0.734375,0.800873],[-35.6399994,49.887001,-1,0.0,0.937912,0.734375,0.800873],[-38.5750008,49.887001,-1,0.0,0.958652,0.757812,0.800873],[-41.5099983,49.887001,-1,0.0,0.970717,0.796875,0.800873],[-44.4449997,49.887001,-1,0.0,0.98218,0.8125,0.800873],[-47.3800011,49.887001,-1,0.0,0.989951,0.789062,0.800873],[-49.9461365,49.6693039,-0.647818,-0.7617951,0.986174,0.8125,0.733691],[-51.6907425,47.6177483,-0.647818,-0.7617951,0.99118,0.804688,0.668413],[-53.4353523,45.5661926,-0.647818,-0.7617951,0.999509,0.820312,0.754107],[-55.1799622,43.5146408,-0.647818,-0.7617951,0.993542,0.804688,0.810431],[-56.9245682,41.4630852,-0.647818,-0.7617951,0.991645,0.8125,0.823906],[-58.669178,39.4115295,-0.647818,-0.7617951,0.888885,0.8125,0.795714],[-60.413784,37.3599777,-0.647818,-0.7617951,0.810676,0.820312,0.800073]];
// Winter accumulation on the 38 existing front cast wheel stops.
// Static authored silhouette, clearance and runoff stay unchanged. The frontal
// street, upper forecourt, staircase openings and planar curb face are not receivers.
export function stopDeposit(height,stamp,W,H,X,Z,scale,noise,sm,rim){
 const K=1/scale; const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
 const wdx=-.932,wdz=-.362,bdx=.362,bdz=-.932;
 for(const row of CAST_SURVEY){
  const [sx,sz,ux,uz,fetch,sky,front]=row,vx=-uz,vz=ux;
  const wa=.4965*Math.abs(ux*wdx+uz*wdz)+.4625*Math.abs(vx*wdx+vz*wdz);
  const wb=.4965*Math.abs(ux*bdx+uz*bdz)+.4625*Math.abs(vx*bdx+vz*bdz);
  const openness=sm(.53,.85,sky),supply=sm(.68,.995,fetch)*.45+.55*sm(.60,.98,front);
  const broad=noise(.17*sx+.62,.112*sz-3.44),prev=noise(.104*sx,sz*.092);
  const body=limit(.22+.66*openness+.21*supply+1.45*broad+.55*prev,.10,1.);
  const len=.64+1.26*body+.28*supply; 
  const ia=Math.max(1,Math.floor((sx-3.6-X)*scale)),ib=Math.min(W-2,Math.ceil((sx+3.60-X)*scale));
  const ja=Math.max(1,Math.floor((sz-3.6-Z)*scale)),jb=Math.min(H-2,Math.ceil((sz+3.60-Z)*scale));
  for(let j=ja;j<=jb;j++)for(let i=ia;i<=ib;i++){
   const x=X+i*K,z=Z+j*K,ex=x-sx,ez=z-sz,idx=j*W+i;
   const r=rim(x,z);if(r<.05||r>4.6||Math.abs(x)<11)continue;
   const wind=ex*wdx+ez*wdz,cross=ex*bdx+ez*bdz;
   const lc=Math.abs(ex*ux+ez*uz),lt=Math.abs(ex*vx+ez*vz);
   const outside=Math.hypot(Math.max(0,lc-.4965),Math.max(0,lt-.4625));
   const ve=noise(x*.61+1.82,z*.85-4.26),crumb=noise(x*1.56+2.71,z*2.18);
   const t=Math.max(0.,wind-wa);
   const span=wb+.33+.15*t+.19*ve+.13*crumb;
   const core=1.-sm(.22*span,span+.30,Math.abs(cross-.18*t-.21*ve));
   const tail=1.-sm(.04,len+.25*ve+.19*crumb,t);
   const behind=sm(-wa*.32,wa*.98,wind+.10*ve);
   const frontToe=(1.-sm(.05,.30+.12*ve,outside))*.19*body;
   const wake=body*tail*core*behind;
   const rimfit=sm(.05,.38,r);
   // Between castings a plough leaves an apron-side burr; the exposed
   // centre is cleared, snow pockets persist around the two abrupt bends
   // where the truck cannot carry its windrow at a constant offset.
   // Use actual two corner loci, NOT equally spaced postage stamps.
   const bend=Math.max(Math.exp(-((x-47.708)**2+(z-51.395)**2)/43),
                       Math.exp(-((x+50.172)**2+(z-51.395)**2)/57));
   const accum=limit(.30+1.10*noise(x*.087+14.6,z*.078-.3)+.41*noise(x*.235,z*.17+4.95)+.55*bend+.21*openness,0.,1.);
   const width=.28+1.61*accum+.24*ve+.15*crumb;
   const join=(1.-sm(.54*width,width+.22,r))*(1.-sm(1.75,2.20,Math.hypot(ex,ez)))*accum;
   const s=limit(Math.max(wake+.087*ve*core*tail,frontToe,1.12*join)*rimfit,0,1);
   if(s<=.018)continue;
   const salt=s*.98+Math.max(0,.10*crumb)*s;
   // Existing roughness and opacity channels, not another map or draw.
   stamp[2*idx]=Math.max(stamp[2*idx],Math.round(255*salt));
   stamp[2*idx+1]=Math.max(stamp[2*idx+1],Math.round(255*Math.min(.84,s*.93+.10*s*ve)));
   // Mesh contour compares a regular 1/3 m triangulation against a conservative
   // rectangle around the true tapered 54mm chamfer. Positive added relief starts
   // well outside it; a triangle cannot cut through a solid stopper. The
   // first small band is settled/optically opaque, not displaced geometry.
   const gate=sm(.485,.72,outside)*sm(.20,.49,r);
   const y=(.10*s+.021*s*s+.011*s*ve)*gate-.019;
   if(y>.0001&&y>height[idx]){
    // A wake can reach the following casting, not just its own anchor.
    // Constrain the *new* raised receiver against all nearby real shells,
    // including one entire 1/3m cell diagonal to leave the interpolated
    // triangle outside. Keep its coating and shared ground wetness below.
    let margin=1.;
    for(const [cx,cz,ax,az] of CAST_SURVEY){const dx=x-cx,dz=z-cz;if(Math.abs(dx)>1.7||Math.abs(dz)>1.7)continue;
     const U=Math.abs(dx*ax+dz*az),V=Math.abs(-dx*az+dz*ax);
     const dd=Math.hypot(Math.max(0,U-.4965),Math.max(0,V-.4625));margin=Math.min(margin,sm(.515,.775,dd));
    }
    const raised=y*margin-.002*(1.-margin);if(raised>.0001)height[idx]=Math.max(height[idx],raised);
   }
  }
 }
}
// Surface on the *real* tapered casting, not an auxiliary cap mesh.
// The same light/UV domain/ground recording is shared with the adjacent slab.
export function stopperMaterial(ctx,mat,field,mesh,rows){
 if(!ctx.n19Pour?.texture||!field||!mesh?.isInstancedMesh||mesh.count!==CAST_SURVEY.length)return null;
 const T=ctx.THREE;const station=new Float32Array(mesh.count*3);
 for(let i=0;i<mesh.count;i++){
  const [x,z,,,e,o,f]=CAST_SURVEY[i],p=rows[i][0].elements;
  if(Math.hypot(x-p[12],z-p[14])>.002)return null;
  station.set([e,o,f],i*3);
 }
 mesh.geometry.setAttribute('stopWeather',new T.InstancedBufferAttribute(station,3));
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();mat.name='Exterior cast stops / individual snow, form and thaw';
 mat.customProgramCacheKey=()=>key+'|f09 real stopper receiver / 3';
 mat.onBeforeCompile=function(s,r){prev.call(this,s,r);
  s.uniforms.stopDonor={value:ctx.n19Pour.texture};s.uniforms.stopReady=ctx.n19Pour.ready;s.uniforms.stopBed={value:field};
  const vary='varying vec3 stopPos;flat varying vec3 stopSection;flat varying vec2 stopForward;\n';
  s.vertexShader='attribute vec3 stopWeather;\n'+vary+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    stopPos=position;stopSection=stopWeather;stopForward=normalize(instanceMatrix[0].xz);`);
  s.fragmentShader=vary+`
uniform highp sampler2DArray stopDonor;uniform float stopReady;uniform sampler2D stopBed;
vec3 sMetricNormal(vec3 n,float h,vec3 x,vec3 y){vec3 r=cross(y,n),q=cross(n,x);float v=dot(x,r);
 vec3 g=sign(v)*(r*dFdx(h)+q*dFdy(h))/max(.00000003,abs(v));return normalize(n-g*min(1.,.22/max(.0001,length(g))));}
`+s.fragmentShader.replace('#include <lights_physical_fragment>',`
    if(stopReady>0.5){
     vec3 w=normalize(nonPerturbedNormal * mat3(viewMatrix));
     float Y=stopPos.y, up=smoothstep(.63,.98,w.y);
     vec2 C=stopForward, Z=vec2(-C.y,C.x);
     vec2 local=stopPos.xz,cc=slabPos.xz-local.x*C-local.y*Z;
     float seed=fract(dot(cc,vec2(.18173,.30691)));
     // Continuous sampling across the two small forty-five-degree returns.
     vec3 normalLocal=abs(vec3(dot(w.xz,C),w.y,dot(w.xz,Z)));vec3 wt=pow(normalLocal,vec3(3));wt/=max(.0001,wt.x+wt.y+wt.z);
     vec2 shift=.13*cc+vec2(.28,.764)*seed;
     vec4 donor=wt.x*texture(stopDonor,vec3(shift+vec2(local.y,Y)/2.5,0.))+
       wt.y*texture(stopDonor,vec3(shift+local/2.5,0.))+
       wt.z*texture(stopDonor,vec3(shift+vec2(local.x,Y)/2.5,0.));
     vec2 fieldUV=((slabPos.xz+vec2(64.,47.))*3.+.5)/vec2(384.,306.);
     vec2 bed=texture(stopBed,fieldUV).rg;
     float reach=stopSection.x,sky=stopSection.y;
     vec2 rel=local.x*C+local.y*Z;
     float wind=dot(rel,vec2(-.932,-.362)),crosswind=dot(rel,vec2(.362,-.932));
     float n0=texture2D(winterSilt,(cc+rel*2.12)*.82+.311).r-.5;
     float n1=texture2D(winterSilt,slabPos.xz*.81+vec2(1.36,.77)*wind).r-.5;
     float down=smoothstep(-.54,.39,wind+.12*n0);
     // Snow remains mostly on the local crown; the *real* cap is .614 × .546m.
     // Windward masked spots reveal the original concrete. Upper vertical
     // shell is not a white rim, and dark capillary moisture is driven by bed.
     float load=.29+.41*sky+.18*down+.54*n0+.27*n1-.14*(1.-down)*reach-.06*seed;
     // A scooped windward window crosses the crown itself. The first
     // real upwind block may retain a sheltered patch instead of uniformly
     // hitting max opacity as soon as its geometric bevel faces upward.
     float Ncap=texture2D(winterSilt,slabPos.xz*3.65+vec2(seed*1.17,seed*.53)).r-.5;
     float frostSkin=texture2D(winterSilt,slabPos.xz*12.2+.65*seed).r-.5;
     float lane=crosswind+.118*sin(10.2*wind+11.7*seed)+.22*Ncap;
     float breeze=exp(-pow((lane-(seed-.5)*.30)/(.090+.109*(1.-seed)),2.))
              *(1.-smoothstep(.065,.34,wind+.06*Ncap));
     float exposedLip=1.-smoothstep(-.30,.26,wind+.12*Ncap+.065*frostSkin);
     float pile=load-.41*exposedLip-.34*breeze+.28*Ncap+.102*frostSkin+.12*(seed-.47);
     float sw=smoothstep(.245,.50,pile)*up*smoothstep(.783,.821,Y);
     float moisture=(1.-smoothstep(.035,.23+.08*n1,Y))*smoothstep(.13,.67,bed.g)*(1.-up);
     float tide=smoothstep(.17,.24,Y+.10*n1)*(1.-smoothstep(.20,.31,Y+.10*n1))*smoothstep(.36,.71,bed.g);
     vec3 src=diffuseColor.rgb, stopperCast=src*(.92+1.32*(donor.r-.5)+.20*(donor.g-.5)+.13*n1);
     stopperCast*=mix(vec3(1.),vec3(.73,.77,.79),moisture);stopperCast+=vec3(.033,.031,.026)*tide;
     vec3 snow=vec3(.65,.68,.69)*(1.+.109*n1+.05*n0);
     diffuseColor.rgb=mix(stopperCast,snow,sw);
     roughnessFactor=mix(clamp(donor.b-.16*moisture,.48,.92),.90,sw);metalnessFactor=0.;
     float d=(donor.a-.78)*.0023*(1.-sw)*(1.-.62*moisture);
     normal=sMetricNormal(normal,d,dFdx(-vViewPosition),dFdy(-vViewPosition));
    }
    #include <lights_physical_fragment>`);
 };
 return mat;
}
