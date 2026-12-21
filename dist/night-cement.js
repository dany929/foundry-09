import {CAP_STOCK_GLSL} from './cap-stock.js';
import {jacketEdgeFill,jacketEdgeHeader} from './jacket-crevice-j4.js';
import {chartJacketFaces,JACKET_MAP,JACKET_SKIN} from './jacket-field-j3.js';
import {CR19_CURED} from './crown-cure-e4.js';
// One linear data texture. Projected in metres, never from the camera.
import {nightCementData} from './night-cement-data.js';
import {nightFormfaceData} from './night-formface-data.js';
const fn=`
uniform highp sampler2DArray n19Gen; uniform float n19Ready,n19Color,n19Micro;
float n19Hash(vec2 p){p=fract(p*vec2(.3183099,.3678794));p+=dot(p,p.yx+19.19);return fract(p.x*p.y);}
float n19Field(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(n19Hash(i),n19Hash(i+vec2(1.,0.)),f.x),mix(n19Hash(i+vec2(0.,1.)),n19Hash(i+vec2(1.)),f.x),f.y);}
vec4 n19Tile(vec2 q,float seed,vec2 phase){
  // World-station warps change sampling station slowly. No discontinuous
  // random flip at texture borders, no per-triangle RNG, no moving noise.
  vec2 uv=q/2.5+phase;
  uv+=.46*vec2(n19Field(q*.094+seed),n19Field(q*.109+seed+7.3));
  mat2 rot=mat2(.8,.6,-.6,.8);
  float a=smoothstep(.18,.83,n19Field(q*.23+seed*.71));
  vec4 v=mix(texture(n19Gen,vec3(uv,0.)),texture(n19Gen,vec3(rot*uv+.371,0.)),a);
  return v;
}

// Layer 1 contains four different actual ImageGen donor surfaces. Keep the
// vertical gravity axis. Sample gradients from unwrapped physical coordinates,
// not from fract()/a randomly selected cell: gutter remains stable while moving.
vec2 n19FormFace(vec2 ident,vec2 fracCell,vec2 dx,vec2 dy,float piece){
  float seed=n19Hash(ident+vec2(7.73*piece,13.1));
  float j=floor(4.*seed);
  float flip=step(.5,n19Hash(ident+vec2(3.8,5.11*piece)));
  vec2 cell=clamp(fracCell,0.,1.);
  cell.x=mix(cell.x,1.-cell.x,flip); cell.y=1.-cell.y;
  vec2 dir=vec2(1.-2.*flip,-1.);
  vec2 uv=(vec2(mod(j,2.),floor(j*.5))+.025+.95*cell)*.5;
  return textureGrad(n19Gen,vec3(uv,1.),dx*dir*.475,dy*dir*.475).rg-vec2(.5);
}
vec4 n19MacroChart(vec2 coord,vec2 phase,float seed){
 vec2 m=coord+phase*7.;
 return vec4(n19Field(m*vec2(.158,.208)+seed),n19Field(m*vec2(.52,.15)+seed+25.),
             n19Field(m*vec2(1.73,.37)+seed+11.),n19Field(m*.061+seed+15.));
}
vec3 n19Relief(vec3 N,float h,vec3 vx,vec3 vy){
 vec3 s=cross(vy,N),t=cross(N,vx);float d=dot(vx,s);
 vec3 g=(s*dFdx(h)+t*dFdy(h))*sign(d)/max(abs(d),.0000001);
 return normalize(N-g*min(1.,.18/max(.0001,length(g))));
}
`;
function body(drum){
 const pos=drum?'vDetailP':'vec3(vMasonry.z,vMasonry.x,vMasonry.w)';
 const norm=drum?'normalize(vDetailN)':'normalize(f09SNormal)';
 return `
 vec4 n19Meter=vec4(0.);
 {vec3 p=${pos}, n=${norm};
 ${drum?'':JACKET_SKIN}
 float stock=${drum?'1.':'n19Stock'};
 float px=max(length(dFdx(p)),length(dFdy(p)));
 // #968f84 is exclusively the four real 7.35m-radius, 56-sided main
 // hall support drums. This is ONLY a smooth material-space frame; their
 // actual mesh normals, collision, silhouette and lighting remain untouched.
 bool n19UpperLedge=stock>119.5;
 float n19Lateral=clamp(stock-120.,0.,1.);
 bool shaft=stock>4.5&&stock<5.5;
 if(n19UpperLedge)stock=2.;
 if(shaft){
   stock=1.;
   if(abs(n.y)<.32){
     vec2 radial=normalize(p.xz-vec2(sign(p.x)*30.5,sign(p.z)*11.7));
     n=vec3(radial.x,0.,radial.y);
   }
 }
 vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
 if(n19Ready>.5&&stock>.1){
  // Unfold circular precast by true arc length. Planar castings project on
  // their source fabrication plane as opposed to the camera or triangle UV.
  float drum=${drum?'1.':'0.'};
  vec3 wn=abs(n); vec2 coord;
  if(drum>.5){
    coord=vec2(arc,p.y); // details shader's local continuous 11.68m drum arc
  }else if(wn.y>max(wn.x,wn.z)) coord=p.xz;
  else if(stock>1.5&&stock<2.5){
    coord=vec2(dot(vec2(abs(p.x)-30.5,abs(p.z)-11.7),vec2(.627,.7790193)),p.y);
    if(abs(dot(n.xz,vec2(sign(p.x)*.627,sign(p.z)*.779)))>.88)coord.x=dot(vec2(abs(p.x)-30.5,abs(p.z)-11.7),vec2(.779,-.627));
  }else coord=vec2(wn.x>wn.z?p.z:p.x,p.y);
  // Smooth 3D material position, not a discontinuous mirror/seed at global x/z=0.
  vec2 phase=(smoothstep(vec2(-10.),vec2(10.),p.xz)*2.-1.)*vec2(.159,.211);
  float seed=stock*1.31+dot(phase,vec2(15.73,3.71));
  vec4 tex;
  if(stock==1.&&drum<.5){
    // Rounded columns and splayed cap returns have no privileged Cartesian wall:
    // blend independent projections (do not mix their UVs at oblique views).
    vec3 a=pow(wn,vec3(5.)); a/=max(.00001,a.x+a.y+a.z);
    tex=n19Tile(p.zy,seed,phase)*a.x+n19Tile(p.xz,seed,phase+.317)*a.y+n19Tile(p.xy,seed,phase+.614)*a.z;
  }else tex=n19Tile(coord,seed,phase);
  // Faint broad casting paste variations. A lifted form pours successive
  // panels, with gravity-oriented paste bleed; this fills distance mips.
  vec4 deposit;
  // For near-cardinal planar castings this is exactly their previous chart.
  // At a projection transition blend each complete material function instead of
  // cutting from unrelated projected coordinates across a 6-degree shaft facet.
  vec3 wa=abs(n);float dominant=max(wa.x,max(wa.y,wa.z));
  vec3 qw=smoothstep(vec3(dominant-.43),vec3(dominant),wa);
  float nearAxes=qw.x+qw.y+qw.z;
  if(stock==1.&&drum<.5&&nearAxes>1.00001){
    deposit=vec4(0.);
    if(qw.x>.00001)deposit+=qw.x*n19MacroChart(p.zy,phase,seed);
    if(qw.y>.00001)deposit+=qw.y*n19MacroChart(p.xz,phase,seed);
    if(qw.z>.00001)deposit+=qw.z*n19MacroChart(p.xy,phase,seed);
    deposit/=nearAxes;
  }else deposit=n19MacroChart(coord,phase,seed);
  float batch=.42*deposit.x+.58*n19Field(p.xz*.157+p.y*vec2(.11,.09)+seed);
  float flow=deposit.y,streak=deposit.z,dryPaint=deposit.w;
  // Plain aggregate tones may survive in shade; retain a related specular lobe.
  float padToe=0.,padDamp=0.,padSalt=0.,padMottle=0.,padPore=0.;
  float wall=1.-smoothstep(.40,.88,abs(n.y));
  float damp=(1.-smoothstep(2.3,3.05+batch*.22,p.y))*wall;
  float fines=clamp((tex.r-.5)/2.4,-.19,.20); // scene linear base reflectance delta
  float hue=(tex.g-.5)/2.15;
  float signal=1.+4.19*fines+.46*(batch-.50)+wall*(.26*(flow-.5)+.15*(streak-.5))+.13*(dryPaint-.5);
  float liftDelta=0.,formHeight=0.,roughLift=0.,donorMix=0.; vec2 formDonor=vec2(0.);
  if(stock>2.5&&stock<3.5){
    // 0.36m exposed concrete foot, 35mm eased top and separate 55mm grout.
    // Reconstruct the cast bearing frame, so the thin evaporation tide follows
    // true height, not a low-frequency blotch or screen mask. Restrict pigment
    // aging to concrete only. Nothing applied to metal or snow.
    padToe=1.-smoothstep(2.651,2.664,p.y);
    vec2 ap=vec2(abs(p.x)-30.5,abs(p.z)-11.7);
    float ts=dot(ap,vec2(.627,.7790193));
    float vs=dot(ap,vec2(.7790193,-.627));
    float side=abs(dot(n.xz*sign(p.xz),vec2(.7790193,-.627)));
    float along=mix(vs-5.,ts-24.49,smoothstep(.28,.79,side));
    float bands=n19Field(vec2(along*2.95+4.6,p.y*.85+seed));
    float blot=n19Field(vec2(along*8.12+9.1,p.y*2.6+seed));
    float tide=2.415+.078*(bands-.47)+.026*(blot-.53);
    padDamp=(1.-smoothstep(tide-.042,tide+.048,p.y))*padToe*wall;
    float fringe=exp(-pow((p.y-tide-.024)/.032,2.));
    padSalt=fringe*smoothstep(.26,.77,.67*bands+.33*blot)*padToe*wall;
    padMottle=.29*(tex.r-.5)+.11*(bands-.5)+.058*(blot-.5);
    // Pinholes only where the real photographic high-pass and derived
    // depressed height agree, filtered away below resolvable pixel size.
    padPore=smoothstep(.132,.32,.78-tex.a)*(1.-smoothstep(.006,.033,px));
    formHeight-=.00083*padPore;
    roughLift+=.08*padPore-.16*padDamp;
  }
  // Real donor at a second, filtered physical scale. Preserve the soft, poured
  // cement veins and form-oil patterns, not enlarged millimetre pits.
  vec2 fieldUV=coord/9.3+phase*1.41+vec2(.38,.13);
  float sourceMacro=textureLod(n19Gen,vec3(fieldUV,0.),5.).r;
  if(stock==1.&&drum<.5){
    vec3 wa=pow(abs(n),vec3(5.));wa/=max(.00001,wa.x+wa.y+wa.z);
    vec2 o=phase*1.41+vec2(.38,.13);
    sourceMacro=wa.x*textureLod(n19Gen,vec3(p.zy/9.3+o,0.),5.).r+
                wa.y*textureLod(n19Gen,vec3(p.xz/9.3+o+.317,0.),5.).r+
                wa.z*textureLod(n19Gen,vec3(p.xy/9.3+o+.614,0.),5.).r;
   }
  float macroWeight=.56*wall;
  // Match already modeled panel joints/end-of-pour datums, never triangle
  // boundaries. Avoid making a chessboard: only top/bottom neighboring
  // casting batches change and their curing differences taper at sills.
  ${drum?`
   float k=drumLiner(floor((d09U-d09V0)/13.57),fract((d09U-d09V0)/13.57),
       floor(step(d09Lower,d09Y)+step(d09Mid,d09Y)+step(d09UpperLift,d09Y)),wingID,.013);
   liftDelta=.23*(k-.5)*(1.-d09Frost)*(1.-.64*d09Wet);
   // Real 2.714 m mould stations and actual horizontal lift joints/coping.
   // Match the slightly taller/wider shell liner, not the separate rib's 1.22m chart.
   float bot=d09Lift<.5?v09Drip.y:(d09Lift<1.5?d09Lower:(d09Lift<2.5?d09Mid:d09UpperLift));
   float top=d09Lift<.5?d09Lower:(d09Lift<1.5?d09Mid:(d09Lift<2.5?d09UpperLift:v09Drip.x));
   float span=max(.24,top-bot);
   vec2 df=vec2(d09XIn,clamp((p.y-bot)/span,0.,1.));
   formDonor=n19FormFace(vec2(d09Column,d09Lift+21.),df,
       vec2(dFdx(d09U)/2.714,dFdx(p.y)/span),vec2(dFdy(d09U)/2.714,dFdy(p.y)/span),wingID+2.);
   float dEdge=min(min(d09XIn,1.-d09XIn)*2.714,min(df.y,1.-df.y)*span);
   donorMix=.86*d09Field*smoothstep(.007,.053+min(.12,d09PxU)*.4,dEdge);
   // Strictly zero on ice or its wet receiver.
   donorMix*=(1.-d09Frost)*(1.-.58*d09Wet);

  `:`
   if(stock>1.5&&stock<2.5){
     // Lift starts at the measured support stations already authored for this
     // cast; 12.596, 18.244 and 23.903 metres from the drill-hall axis.
     float run=dot(vec2(abs(p.x)-30.5,abs(p.z)-11.7),vec2(.627,.7790193));
     // The inboard SW/SE casts are a separate, continuous casing emitted
     // by west-inner-cast.js, NOT the B03 outer casting. Its actual brow
     // has stations 13.84/16.17/18.62/20.92m, not the B03 shutter courses.
     // Explicit frame was checked against the paired fabricator ranges:
     // selects all 504 inner shell triangles and zero other production tris.
     vec2 inFrame=vec2(abs(p.x)-30.5,abs(p.z)-11.7);
     bool innerShell=p.z>0.&&dot(inFrame,vec2(.7790193,-.627))< -2.;
     float range=(innerShell?0.:1.)*smoothstep(10.9,13.4,run)*wall;
     float pad=.076*smoothstep(18.235,18.254,run)-.128*smoothstep(23.893,23.913,run);
     liftDelta=range*(pad+.053*(flow-.5));
     if(range>.01){float lift=step(18.244,run)+step(23.903,run);
       float station=lift<.5?12.596:(lift<1.5?18.244:23.903);
       float bay=(run-station)/1.88567, yb=(p.y-.234-.132*lift)/1.22;
       float sheetN=n19Hash(vec2(floor(bay)+11.3*lift,floor(yb)+4.15));
       // Curing film left by two adjacent sheets. Visible as a slight shift
       // in brightness and warm/cool paste, NOT black floor-to-ceiling grooves.
       float es=min((.5-abs(fract(bay)-.5))*1.88567,(.5-abs(fract(yb)-.5))*1.22);
       float mask=smoothstep(.004,.036+min(px,.07)*.55,es);
       float mid=1.-smoothstep(.17,.46,px);
       liftDelta+=range*mid*(.11*(sheetN-.5)*mask);
       // The same donor should not be repeated identically on each of the
       // mirrored structures. The manufacturing dimensions ARE mirrored.
       float wing=1.+step(0.,p.x)+2.*step(0.,p.z); 
       vec2 e=vec2(run/1.88567,p.y/1.22);
       formDonor=n19FormFace(vec2(floor(bay)+4.*lift,floor(yb)),vec2(fract(bay),fract(yb)),dFdx(e),dFdy(e),wing);
       // Never collapse a whole photographic panel to one source column on
       // a transverse cast end or a short splay. Its base micro/macro cast
       // texture is already separately parameterized across the section.
       float crossHeading=abs(dot(n.xz*sign(p.xz),vec2(.627,.7790193)));
       float sensibleChart=1.-smoothstep(.32,.74,crossHeading);
       // The high-frequency boundaries follow real molds. Curing age tends
       // to equalize either panel edge; don't turn every surface into a grid.
       float soft=radians(1.)+.19*(.25+.75*abs(formDonor.x));
       donorMix=range*mask*(.50+.50*smoothstep(.012,soft,es))*(1.-smoothstep(.21,.56,px))*.88*sensibleChart;
       // Original charts in shoe-finish already provide indented tie axes.
       // Keep varying local paste around them; don't create extra bolt decals.
       roughLift=range*mid*.09*(sheetN-.5)*mask;
       float fringe=exp(-es/(.021+.017*sheetN))*(.1+.9*smoothstep(.28,.71,streak));
       formHeight=-.00155*range*fringe*mid;
       liftDelta+=.050*fringe*mid*range;
     }
   }
  `}
  ${drum?CR19_CURED:''}
  signal+=liftDelta+(sourceMacro-.5)*macroWeight+1.55*donorMix*formDonor.x;
  hue+=.38*donorMix*formDonor.y;roughLift+=.035*donorMix*formDonor.x;
  // Material body still retains its source albedo even for casts unlit in
  // direct sun; contrast doesn't come from lifting fog or camera exposure.
  vec3 tint=vec3(1.+1.22*hue,1.+.12*hue,1.-1.19*hue);
  // Retain existing occlusion, snow, formed joints, species palette and
  // physically registered runoff. Do not paint them into the image.
  float exposed=mix(1.,.33,smoothstep(.42,.91,n.y));
  ${drum?'exposed*=1.-smoothstep(.16,.88,d09Frost);':'if(stock>3.5){exposed=(1.-smoothstep(.05,.79,estSnow))*(1.-.42*estWet);}'}
  
  vec3 target=diffuseColor.rgb*clamp(signal,.50,1.60)*tint;
  if(stock>2.5&&stock<3.5){
   // Thin wet film fills pores; dry paste at the cap is brighter, dry
   // efflorescence forms only in discontinuous patches slightly up the face.
   vec3 drycast=target*(1.+padMottle+.12*padToe-.075*padPore);
   target=drycast*mix(vec3(1.),vec3(.65,.70,.73),padDamp);
   target+=vec3(.055,.053,.045)*padSalt;
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,target,exposed*n19Color);
  float skin=clamp(tex.b+roughLift+.060*(batch-.5)+.028*(flow-.5)-.15*damp,.54,.92);
  // A water or ice film's own specular lobe supersedes the rough dry
  // aggregate below it. Multiplying dry roughness into that lobe made
  // upper-drum runoff matte and partially erased swept wet stair treads.
  float film=${drum?'max(smoothstep(.12,.76,d09Wet),smoothstep(.18,.84,d09Frost))':'(stock>3.5?max(smoothstep(.06,.64,estWet),smoothstep(.14,.78,estSnow)):(stock>2.5?padDamp*.64:(1.-smoothstep(.51,.72,roughnessFactor))))'};
  float oldR=roughnessFactor;
  roughnessFactor=mix(roughnessFactor,skin,.65*exposed*n19Micro*(1.-film));
  float height=formHeight+(tex.a-.78)*.0022*(1.-smoothstep(.012,.085,px));
  normal=n19Relief(normal,height*exposed*n19Micro*(1.-.80*film),vx,vy);
  ${drum?'':CAP_STOCK_GLSL}
  n19Meter=vec4(roughnessFactor,oldR,film,1.);
 }}
 `.replace('coord=vec2(arc,p.y);',drum?'coord=vec2(arc,p.y);':'coord=p.xy;');
}
export function installGeneratedConcrete(ctx){
 const {THREE:T,scene,renderer}=ctx;
 if(!renderer||renderer.isSoftwareRenderer)return false;
 const search=new URLSearchParams(globalThis.location?.search||'');
 if(search.get('n19cast')==='0')return false;
 const concrete=scene.getObjectByName('Citadel / concrete'),wall=scene.getObjectByName('Фибробетон');
 if(!concrete?.material?.isMeshStandardMaterial||!concrete.material.map)return false;
 // ES3 immutable storage must have the final shape on its first GPU use.
 // A 1x1 allocation cannot accept a later 1024x1024 texSubImage3D. Keep
 // the real Three texture object for every receiver, with zero-copy deferred data
 // upload. All shaders use the existing ready gate until the channels arrive.
 const ready={value:0,status:'pending'},dt=new T.DataArrayTexture(null,1024,1024,2);
 dt.source.dataReady=false;
 dt.name='N19 generated 2.5m cement | linear reflectance (+ warm/cool), roughness, height';
 dt.format=T.RGBAFormat;dt.type=T.UnsignedByteType;dt.wrapR=T.ClampToEdgeWrapping;dt.flipY=false;dt.colorSpace=T.NoColorSpace;dt.wrapS=dt.wrapT=T.RepeatWrapping;
 dt.minFilter=T.LinearMipmapLinearFilter;dt.magFilter=T.LinearFilter;dt.generateMipmaps=true;
 dt.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);dt.needsUpdate=true;
 ctx.n19Pour={texture:dt,ready};
 const tag='foundry09://night19-cast-material';T.DefaultLoadingManager.itemStart(tag);
 
 (async()=>{
   const decode=async(b64)=>{
     const z=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
     return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
   };
   const [micro,pair]=await Promise.all([decode(nightCementData),decode(nightFormfaceData)]);
   const N=1024*1024;
   if(micro.byteLength!==N*4||pair.byteLength!==N*2)throw Error('N19 concrete array dimensions mismatch');
   const px=new Uint8Array(N*8);px.set(micro);
   for(let i=0,j=N*4;i<N;i++,j+=4){px[j]=pair[i*2];px[j+1]=pair[i*2+1];px[j+2]=201;px[j+3]=199;}
   dt.image.data=px;dt.source.dataReady=true;dt.needsUpdate=true;ready.value=1;ready.status='ready';
 })()
 .catch(e=>{ready.status='error';console.warn(e);T.DefaultLoadingManager.itemError(tag);}).finally(()=>T.DefaultLoadingManager.itemEnd(tag));
 // Static fabrication colors are present before lighting; never classify by the
 // final brightness. Small lights, metal, trim, glazing, snow, grip tape and the
 // industrial equipment sharing the batched draw remain excluded.
 const families=[
 ['#b5b1a8',1],['#c8c3ba',1],['#878580',1],['#87847e',1],['#928d86',1],['#aca99f',1],['#8d8981',1],['#d7d8d0',1],['#c7c3b8',1],['#bcbcb6',1],['#968f84',5],['#c2bbaa',1],['#b8b1a6',4],['#aaa59a',4],['#c7c1b3',4],['#d5cfc5',4],['#a99f91',4],['#bcb6a9',2],['#99958a',3],['#787369',3]
 ].map(([hex,id])=>[new T.Color(hex),id]);
 const col=concrete.geometry.attributes.color,ids=new Uint8Array(col.count);
 for(let i=0;i<ids.length;i+=3){
   for(const [v,k] of families)if(Math.abs(col.getX(i)-v.r)+Math.abs(col.getY(i)-v.g)+Math.abs(col.getZ(i)-v.b)<.00024){if(k===4){const p=concrete.geometry.attributes.position,x=Math.abs((p.getX(i)+p.getX(i+1)+p.getX(i+2))/3),z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;if(x<7.7||x>14.3||z<35.4||z>49.24)continue;}ids.fill(k,i,i+3);break;}
 }
 // Re-chart just the cylindrical side strip (448 actual triangles).
 // Original planar UV fallback jumped x <-> z on adjacent 6.43-degree facets,
 // taking the old 15m diffuse, rough and relief into unrelated texels.
 // Circumference / 3 = 15.39m: only 2.6% different pitch. Endpoint U differs
 // by exactly three periods and all legacy sample scales are integer cycles.
 chartJacketFaces(concrete,ids);
 // Only four thin entrance returns use nearest-four physical crease metric.
 for(const [v,j] of concrete.geometry.userData.jacketForms||[])if(j<2)ids.fill(7+j,v,v+6);
 const rawUV=concrete.geometry.attributes.uv,rawP=concrete.geometry.attributes.position,rawN=concrete.geometry.attributes.normal;
 if(rawUV){for(let i=0;i<ids.length;i+=3){
  if(ids[i]!==5||Math.abs(rawN.getY(i))>.32)continue;
  const x0=rawP.getX(i),z0=rawP.getZ(i),cx=Math.sign(x0)*30.5,cz=Math.sign(z0)*11.7;
  const origin=Math.atan2(z0-cz,x0-cx)/(Math.PI*2),phase=.021*(cx+cz)+.263;
  for(let j=i;j<i+3;j++){let u=Math.atan2(rawP.getZ(j)-cz,rawP.getX(j)-cx)/(Math.PI*2);
   u-=Math.round(u-origin);
   rawUV.setXY(j,3*u+phase,rawP.getY(j)*.1);
  }
 }rawUV.needsUpdate=true;}
 // Reuse the existing scalar: 120/121 on the two real top edges, linearly
 // interpolated in the two exposed 10-triangle fields. No extra binding.
 if(search.get('armcap')!=='0')for(const [v,u] of concrete.geometry.userData.n19Ledges||[])ids[v]=120+u;
 concrete.geometry.setAttribute('n19Kind',new T.BufferAttribute(ids,1));
 const controls={n19Gen:{value:dt},n19Ready:ready,n19Color:{value:search.get('n19color')==='0'?0:1},n19Micro:{value:search.get('n19micro')==='0'?0:1}};
 for(const [mesh,drum] of [[concrete,false],[wall,true]]){
 if(!mesh)continue;
 const m=mesh.material,old=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+'|generated-cement-night19-m';
 m.onBeforeCompile=function(s,r){old.call(this,s,r);
 if(!s.fragmentShader.includes('#include <lights_physical_fragment>'))return;
 Object.assign(s.uniforms,controls);
 if(!drum){
 s.vertexShader='attribute float n19Kind; varying float n19Stock;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n n19Stock=n19Kind>=6. && n19Kind<=8.?-n19Kind:n19Kind;');
 s.fragmentShader='varying float n19Stock;\n'+s.fragmentShader.replaceAll('texture2D(ax16FormAtlas,U)','vec4(.5,.5,.5,.72)')
   .replace('vMapUv*vec2(.78,.93)+.23','vMapUv*vec2(n19Stock>4.5?2./3.:.78,.93)+.23')
   .replace('vMapUv*vec2(2.59,1.46)+vec2(.43,.17)','vMapUv*vec2(n19Stock>4.5?8./3.:2.59,1.46)+vec2(.43,.17)')
   .replace('vec3 albedo=texture2D(map,vMapUv).rgb;', `vec3 albedo=texture2D(map,vMapUv).rgb;
       ${JACKET_MAP}
       if(n19Stock>4.5 && n19Stock<5.5 && abs(vMasonry.y)<.32){
         // The legacy 15x10m cast albedo is not vertically tileable: the
         // source has a real runnel at its top only. Place that source under
         // an actual circumferential metal lip; nowhere in a free panel field.
         // Read phase inside the 0.19m width of the solid lip rooted at h.
         float h=vMasonry.x,upper=10.63,course=0.;
         if(h>10.69){upper=14.82;course=1.;}if(h>14.88){upper=18.96;course=2.;}
         if(h>19.02){upper=22.83;course=3.;}if(h>22.89){upper=27.21;course=4.;}
         if(h>27.27){upper=28.4;course=5.;}
         vec2 q=vec2(vMapUv.x+course*.2371,clamp(.993+(h-upper)*.100,.012,.993));
         // Split at the phase seam, not the wrapped derivative. The fine
         // edge blend is confined to +/-14cm and does not blur a whole panel.
         vec2 dx=vec2(dFdx(vMapUv.x),dFdx(h)*.100),dy=vec2(dFdy(vMapUv.x),dFdy(h)*.100);
         float u=fract(q.x),sw=u>.5?u-1.:u;
         if(abs(sw)<.009){
           vec2 a=vec2(min(.9991,1.+sw),q.y),b=vec2(max(.0009,sw),q.y);
           albedo=mix(textureGrad(map,a,dx,dy).rgb,textureGrad(map,b,dx,dy).rgb,smoothstep(-.009,.009,sw));
         }else albedo=textureGrad(map,vec2(u,q.y),dx,dy).rgb;
       }`)
   // Do not age the invisible polygonization lines as construction joints.
   // The 14 actual vertical straps and five separate metal bands remain drawn
   // in the original physical geometry. Top and bottom arrises remain real.
   .replace('float edgeDist=min(vJoin.x,min(vJoin.y,vJoin.z));','float edgeDist=(n19Stock>4.5 && n19Stock<5.5 && abs(vMasonry.y)<.32)?min(abs(vMasonry.x-2.2),abs(vMasonry.x-28.4)):min(vJoin.x,min(vJoin.y,vJoin.z));');
 }
 if(!drum){const edge='float edgeDist=(n19Stock>4.5 && n19Stock<5.5 && abs(vMasonry.y)<.32)?min(abs(vMasonry.x-2.2),abs(vMasonry.x-28.4)):min(vJoin.x,min(vJoin.y,vJoin.z));';
   s.fragmentShader=jacketEdgeHeader+s.fragmentShader.replace(edge,edge+'\n'+jacketEdgeFill(concrete.geometry));}
 if(!drum){
  // Generic renderer includes every quad edge in its crevice signal. Here the
  // source ring contains 5 longitudinal quads for analysis, not 5 wide grooves.
  // Preserve only the physical face boundaries; real thin pour lips are
  // evaluated with optical filtering below the base response.
  const edge='float edge=1.-smoothstep(.003,.015+.092*grime.g,edgeDist);';
  if(!s.fragmentShader.includes(edge))throw Error('Missing structural cast edge response');
  s.fragmentShader=s.fragmentShader.replace(edge,`
    if(n19Stock>119.5){
      float u=clamp(n19Stock-120.,0.,1.);
      vec2 capFrame=vec2(abs(vMasonry.z)-30.5,vMasonry.w-11.7);
      float capT=dot(capFrame,vec2(.627,.7790193));
      // Actual casting span per station is 2.575→2.166 m. The two 4cm sheet
      // lips remain distinct meshes and shelter a little of this top face.
      float w=mix(2.575,2.245,clamp((capT-12.596)/(28.31-12.596),0.,1.));
      w=mix(w,2.166,clamp((capT-28.31)/.61,0.,1.));
      edgeDist=min(min(u,1.-u)*w,1.26*min(abs(capT-12.596),abs(capT-28.92)));
    }
    `+edge);
 }
 s.fragmentShader=fn+s.fragmentShader.replace('#include <lights_physical_fragment>',body(drum)+'\n#include <lights_physical_fragment>');
 if(search.get('qa')==='1'&&search.get('n19FilmMeter')==='1'){
  // Raw diagnostic after color management, only for explicit QA: R is final
  // roughness, G is original R3 film, B is film weight, alpha=1 tagged.
  s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n if(n19Meter.a>.5){gl_FragColor=n19Meter;}');
 }
 };
 m.needsUpdate=true;
 }
 concrete.userData.n19TaggedTris=ids.reduce((s,k)=>s+(k>0),0)/3;
 return true;
}
