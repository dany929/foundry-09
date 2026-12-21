import {PROBE_PARS} from './cine-probe.js';
// Locally engraved analogue faces. Vector numerals keep the markings stable
// offline, independent of platform fonts. 0–7 MPa and 0–140 degrees C.
export function makeDialSheet(T){
  const N=384;
  const canvas=document.createElement('canvas');
  canvas.width=N*2;canvas.height=N;
  const g=canvas.getContext('2d');
  if(!g?.getImageData)return null;
  g.fillStyle='#ffffff';g.fillRect(0,0,2*N,N);g.lineCap='round';g.lineJoin='round';
  // Upper-left Cartesian polylines on a 6 x 10 drafting grid.
  const glyphs={
   0:[[1,1,2,0,4,0,5,1,6,3,6,7,5,9,4,10,2,10,1,9,0,7,0,3,1,1]],
   1:[[1,2,3,0,3,10],[.6,10,5.5,10]],
   2:[[0,2,1,1,2.5,0,4.4,0,5.7,1,6,2.7,5.3,4.5,0,10,6,10]],
   3:[[0,1.2,1.5,.2,3,0,5,.5,6,1.8,5.6,3.3,4.8,4.3,2.3,4.8,4.8,4.8,6,6.9,5.8,8.2,4.5,9.6,3.1,10,1.3,9.7,0,8.7]],
   4:[[4.7,10,4.7,0,0,6.6,6.5,6.6]],
   5:[[5.9,.2,.7,.2,.4,4.5,2,3.8,4.1,3.8,5.6,4.8,6,7,5.7,8.2,4.6,9.5,3,10,1.2,9.6,0,8.5]],
   6:[[5.7,.6,4.3,.1,2.6,.1,1.1,1,0,4,0,7,1,9,2.5,10,4.1,10,5.7,8.7,6,6.9,5.5,5.3,4.2,4.3,2.6,4.2,.4,5.2]],
   7:[[0,.2,6,.2,1.5,10]],8:[[3,4.8,5.5,3.5,5.8,2,4.2,.1,1.7,.1,.2,2,.6,3.5,3,4.8,5.7,6,6,8,4.4,9.8,1.8,9.8,0,8,.4,6,3,4.8]],
   M:[[0,10,0,0,3,6,6,0,6,10]],P:[[0,10,0,0,4.4,0,6,1.9,6,3.7,4.7,5,0,5]],
   a:[[.4,4.2,1.8,3.2,4.5,3.4,5.5,4.7,5.5,9.8],[5.2,6,2.5,5.9,.4,7,.4,8.7,1.8,10,3.6,9.9,5.3,8.6]],
   '°':[[3,0,4.5,.6,4.6,2.3,3,3.6,1.4,2.3,1.5,.6,3,0]],
   C:[[6,1.4,4,0,2,0,.5,1.4,0,4,0,6,.5,8.6,2,10,4,10,6,8.6]]
  };
  function label(t,x,y,h){
    const s=h/10;g.save();g.translate(x-(t.length*8.75-2.75)*s*.5,y-h*.5);g.scale(s,s);
    g.lineWidth=1.42;
    for(const c of t){
      for(const path of glyphs[c]){
        g.beginPath();g.moveTo(path[0],path[1]);
        for(let j=2;j<path.length;j+=2)g.lineTo(path[j],path[j+1]);
        g.stroke();
      }
      g.translate(8.75,0);
    }
    g.restore();
  }
  const ink='#24221d',rust='#963a23';
  for(let d=0;d<2;d++){
    g.save();g.translate((d+.5)*N,N*.5);g.scale(N*.5,N*.5);
    const low=2.23-14*.306,interval=.306;
    const arc=(r,a,b,w,c)=>{g.beginPath();g.arc(0,0,r,a-Math.PI*.5,b-Math.PI*.5);g.lineWidth=w;g.strokeStyle=c;g.stroke();};
    arc(.957,-Math.PI,Math.PI,.015,'#7b776d');
    arc(.779,low,2.23,.009,ink);
    arc(.937,low+interval*11.5,2.23,.033,rust);
    for(let j=0;j<=70;j++){
      const t=low+j*interval/5,a=j%10===0?.734:(j%5===0?.78:.820);
      g.lineWidth=j%5?.009:.022;g.strokeStyle=j>=60?rust:ink;
      g.beginPath();g.moveTo(Math.sin(t)*a,-Math.cos(t)*a);
      g.lineTo(Math.sin(t)*.898,-Math.cos(t)*.898);g.stroke();
      if(j%10===0)label(String(j/10*(d?20:1)),.565*Math.sin(t),-.575*Math.cos(t),d?.117:.153);
    }
    g.strokeStyle=ink;label(d?'°C':'MPa',0,.438,.138);
    g.beginPath();g.moveTo(-.158,.595);g.lineTo(.158,.595);
    g.lineWidth=.012;g.stroke();g.restore();
  }
  const bytes=g.getImageData(0,0,N*2,N).data;
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),N*2,N,T.RGBAFormat);
  t.name='C-04 / dial engravings';t.colorSpace=T.NoColorSpace;
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
}
export const DIAL_DECL='uniform vec2 mfdHands;uniform sampler2D mfdEngraving;\n';
export const DIAL_BODY=`
  // C-04 centres in metres. Draw on the ceramic insert, never on the case.
  float mfdWhich=step(-1.46,mfdP.z);
  vec2 mfdPointer=mfdP.zy-mix(vec2(-1.732,12.365),vec2(-1.181,12.349),mfdWhich);
  float mfdBase=mix(.209,.181,mfdWhich);
  vec2 mfdDialUV=clamp(.5-mfdPointer/(1.716*mfdBase),.002,.998);
  mfdDialUV.x=.5*(mfdDialUV.x+mfdWhich);
  vec3 mfdInk=texture2D(mfdEngraving,mfdDialUV).rgb;
  if(abs(mfdP.x-3.6185)<.002&&mfdN.x>.97){
    float mfdT=mix(mfdHands.x,mfdHands.y,mfdWhich);
    vec2 mfdRod=vec2(sin(mfdT),cos(mfdT));
    // The live hand lies 10.5 mm in front of the face. Project towards the
    // lens and integrate its width along the normal to the moving hand.
    vec2 mfdAt=mfdPointer+.05660*(vec2(-1.439,12.902)-mfdP.zy);
    float mfdAlong=clamp(dot(mfdAt,mfdRod),-.0805*mfdBase,.6325*mfdBase);
    float mfdPen=.0028+.0206*abs(mfdRod.y)+.64*mfdPx;
    float mfdShade=1.-smoothstep(max(0.,.004-.35*mfdPen),.005+mfdPen,length(mfdAt-mfdAlong*mfdRod));
    float mfdEdge=length(mfdPointer)/(.858*mfdBase);
    diffuseColor.rgb*=mix(vec3(1.),mfdInk,.946)*(1.-.46*mfdShade*min(1.,.009/mfdPen));
    diffuseColor.rgb*=1.-.27*smoothstep(.877,1.,mfdEdge);
    mfdRough=.375+.062*mfdMa+.093*(1.-mfdInk.g);
    mfdHeight*=.45;
  }
`;


// Same emission for direct and reflected rays. The warm light is behind an
// opal cover with a modest prism pitch, softened by the pixel footprint.
const OPAL=`
vec3 f09Emitter(vec2 p,vec2 px){
  float u=abs(p.x)/.0695,v=abs(p.y)/.3635;
  float edge=smoothstep(.63,1.,u)+smoothstep(.89,1.,v);
  float prism=cos(p.y*541.654)*(1.-smoothstep(.003,.011,px.y));
  float filament=exp(-6.2*u*u);
  return vec3(1.162,.871,.531)*(.92+.26*filament-.22*min(edge,1.)+.040*prism);
}
`;
export function finishSignals(ctx,material,lx,ly,lz){
  if(!ctx.renderer?.isWebGLRenderer||ctx.referenceAudit||ctx.compact)return;
  material.customProgramCacheKey=()=>'f09-refract-relay-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.uF09SignalGain=ctx.cinemaState?.strength||{value:0};
    shader.uniforms.uF09EmitterCentre={value:new ctx.THREE.Vector3(lx,ly,lz)};
    const shared='varying vec3 f09SignP,f09SignN;\n';
    shader.vertexShader=shared+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nf09SignP=position;f09SignN=normal;');
    shader.fragmentShader=shared+OPAL+
      'uniform float uF09SignalGain;uniform vec3 uF09EmitterCentre;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 f09Dp=fwidth(f09SignP.xz);
        if(uF09SignalGain>.001){
          vec3 n=normalize(f09SignN),c;
          if(f09SignP.y>12.7){
            c=f09Emitter(f09SignP.xz-uF09EmitterCentre.xz,f09Dp)*(.29+.71*max(-n.y,0.));
          }else{
            // Amber pilots share the same housing material and receive the
            // overhead lens in their curved clear shoulder, not a painted dot.
            vec2 q=(f09SignP.yz-vec2(11.82,mix(-1.842,-1.221,step(-1.53,f09SignP.z))))/.039;
            float r2=dot(q,q),hot=exp(-2.4*r2);
            float margin=smoothstep(.56,1.0,r2);
            vec3 v=normalize(cameraPosition-f09SignP),l=normalize(uF09EmitterCentre-f09SignP);
            float h=pow(max(dot(normalize(v+l),n),0.),69.);
            c=mix(vec3(.53,.221,.058),vec3(1.60,.992,.36),hot)*(.91-.58*margin);
            c+=vec3(.98,.80,.58)*h*.59;
          }
          diffuseColor.rgb=mix(diffuseColor.rgb,c,uF09SignalGain);
        }
      `);
  };
}

// One transparent batch, sorted once for two non-overlapping coplanar covers.
// The open gauge face remains an ordinary opaque surface behind its real hands.
export function makeGaugeCovers(ctx,gauges,lx,ly,lz){
 const T=ctx.THREE;
 if(!ctx.cineProbe?.uniforms||!ctx.allowCineProbes||ctx.compact||ctx.referenceAudit)return null;
 const positions=[],circles=[],indices=[];
 for(const [y,z,r] of gauges){
   const rr=.862*r,base=positions.length/3;
   positions.push(3.642,y,z);
   circles.push(0,0);
   for(let i=0;i<28;i++){
     const a=i*2*Math.PI/28,c=Math.cos(a),s=Math.sin(a);
     positions.push(3.642,y+rr*c,z+rr*s);
     circles.push(c,s);indices.push(base,base+i+1,base+(i+1)%28+1);
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('disc',new T.Float32BufferAttribute(circles,2));
 geo.setIndex(indices);geo.computeBoundingSphere();
 const fade={value:1};
 const mat=new T.ShaderMaterial({
   name:'C-04 / cover glass',transparent:true,blending:T.NormalBlending,depthWrite:false,
   side:T.FrontSide,depthTest:true,uniforms:{...ctx.cineProbe.uniforms,
     uLampCentre:{value:new T.Vector3(lx,ly,lz)},uNearCover:fade},
   vertexShader:`
     attribute vec2 disc;
     varying vec3 glassP;
     varying vec2 glassD;
     void main(){
       glassP=(modelMatrix*vec4(position,1.)).xyz;
       glassD=disc;
       gl_Position=projectionMatrix*viewMatrix*vec4(glassP,1.);
     }`,
   fragmentShader:PROBE_PARS+OPAL+`
     uniform vec3 uLampCentre;
     uniform float uNearCover;
     varying vec3 glassP;
     varying vec2 glassD;
     float gate(float side,float limit,float blur){
       return 1.-smoothstep(limit-blur,limit+blur,abs(side));
     }
     void main(){
       // Two uncoated dielectric interfaces, IOR 1.50. The ceramic sheet and
       // moving pointers behind the glass are already in the opaque buffer.
       vec3 eye=normalize(cameraPosition-glassP);
       float edge=smoothstep(.76,.99,length(glassD));
       vec3 n=normalize(vec3(1.,glassD*.014));
       float ct=clamp(dot(eye,n),.0,1.),f=.04+.96*pow(1.-ct,5.);
       float a=2.*f/(1.+f);
       vec3 ray=reflect(-eye,n);
       vec3 radiance=vec3(.051,.061,.068);
       if(uF09ProbeWeight>.001){
         vec3 dir=f09ProjectProbe(glassP,ray,uF09ProbeA);
         radiance=mix(radiance,1.08*f09CaptureRadiance(dir,.078+edge*.067,0.),uF09ProbeWeight);
       }
       // A far-field capture cannot reproduce this nearby moving highlight.
       // Reflect toward the actual underside of the service lamp, testing its
       // 139 x 727 mm lens and seven 16 mm-wide louvres at their own depth.
       vec3 d=uLampCentre-glassP;
       vec2 slope=ray.xz/max(.055,ray.y);
       vec2 at=slope*d.y-d.xz;
       vec2 aa=clamp(fwidth(at)*.72,vec2(.003),vec2(.03));
       vec2 b=aa+(.007+.006*edge);
       float facing=smoothstep(.09,.29,ray.y);
       float lens=facing*gate(at.x,.0695,b.x)*gate(at.y,.3635,b.y);
       vec2 grill=at-slope*.033;
       float nearest=clamp(floor(grill.y/.102+.5),-3.,3.);
       float mask=gate(grill.x,.098,b.x)*gate(grill.y-.102*nearest,.008,.65*b.y);
       float frame=gate(grill.x,.109,b.x)*gate(grill.y,.43,b.y);
       radiance=mix(radiance,vec3(.026,.024,.019),.78*max(mask,frame)*facing);
       radiance+=f09Emitter(at,aa)*lens*(1.-.91*mask);
       // The rim gasket slightly dulls grazing reflections. Source-over keeps
       // alpha one over opaque pixels, including in a temporal resolve.
       radiance*=1.-.19*edge;
       gl_FragColor=vec4(radiance,a*uNearCover);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 });
 const mesh=new T.Mesh(geo,mat);mesh.name=mat.name;mesh.visible=false;
 const center=new T.Vector3(3.642,12.357,-1.442);
 return {mesh,update(){
   const cam=ctx.camera;
   const d=cam.position.distanceTo(center);
   mesh.visible=!!ctx.cinematic&&cam.isPerspectiveCamera===true&&cam.position.x>center.x&&d<5.25;
   if(mesh.visible)fade.value=1-T.MathUtils.smoothstep(d,3.25,5.25);
 }};
}
