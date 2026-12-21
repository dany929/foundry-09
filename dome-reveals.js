import { drumAxis } from './roof-terraces.js';

// Unlike the metre-scale winter survey, a pane sees its actual 71 mm return
// sash and the deep concrete columns. Read the angular edges from archiveBay's
// split quads, not from a repeated metre grid (the west piers are staggered).
export function revealBounds(T,geo){
  const p=geo.getAttribute('position');
  if(!p||p.count%4)return false;
  const data=new Float32Array(p.count*4);
  const start=-Math.acos(5.50/11.70),tau=2*Math.PI;
  const angle=(i)=>{
    const x=p.getX(i),z=p.getZ(i);
    const u=Math.atan2(Math.abs(x)-drumAxis(x,z),Math.abs(z)-11.7);
    return u<start-.01?u+tau:u;
  };
  let total=0;
  for(let i=0;i<p.count;){
    if(p.getY(i)>51.5){i+=4;continue;} // separate raised clerestory
    let j=i;
    const strip=[];
    while(j<p.count && Math.abs(p.getY(j)-p.getY(i))<.03){
      const a=angle(j),b=angle(j+1);
      if(strip.length && a<strip[strip.length-1].b)break;
      if(b<=a||b-a>.079)return false;
      strip.push({j,a,b});j+=4;
    }
    let lo=strip[0].a-start>.022?strip[0].a:-tau;
    for(let k=0;k<strip.length;k++){
      const e=strip[k];
      if(k&&e.a-strip[k-1].b>.024)lo=e.a;
      e.lo=lo;
    }
    let hi=tau;
    for(let k=strip.length-1;k>=0;k--){
      const e=strip[k];
      if(k<strip.length-1&&strip[k+1].a-e.b>.024)hi=e.b;
      const box=[e.a,e.b,e.lo,hi];
      // π is a cut of the glass run rather than a real return.
      if(Math.PI-e.b<.00001)box[1]=tau;
      if(e.a-start<.00001)box[0]=-tau;
      for(let t=0;t<4;t++)data.set(box,4*(e.j+t));
    }
    total+=strip.length;i=j;
  }
  if(!total)return false;
  geo.setAttribute('s09Bounds',new T.BufferAttribute(data,4));
  return true;
}

export const REVEAL_GLSL=`
  // Exact positive root for a reflected ray crossing a tapered cylinder.
  // The left and right openings are tested at the depth of each reveal,
  // not projected onto a plane at the glazing.
  float s09Side(vec2 limits,float a,float r,vec2 d,float dy,
                float rim,float slope,float cone,float windowPx){
    float shrink=slope*dy;
    float delta=(rim-r)*(rim+r);
    float b=r*d.x+rim*shrink;
    float t=delta/max(.0001,b+sqrt(max(.0,b*b+(dot(d,d)-shrink*shrink)*delta)));
    vec2 h=vec2(r,.0)+t*d;
    float u=h.y/max(.0001,h.x);
    float outA=a+u/(1.+.319*u*u);
    float bound=min(outA-limits.x,limits.y-outA);
    float sensitivity=max(.1,dot(h,d)/max(.1,rim-shrink*t)+shrink);
    float blur=windowPx+cone*t*sqrt(1.+d.y*d.y/(sensitivity*sensitivity));
    float separation=bound*(rim-shrink*t);
    return .5+.5*separation*inversesqrt(separation*separation+blur*blur);
  }
  float s09Reveal(vec4 cut,vec2 p,vec2 dir,float rise,float a,float y,float h,
                  vec2 footprint,float rough,float pixel,float minorSlope){
    if(cut.y<=cut.x||rise<.06)return 1.;
    float r=length(p);
    vec2 d=vec2(dot(p,dir),dot(p.yx*vec2(1.,-1.),dir))/r;
    float alpha=rough*rough;
    float cone=sqrt(4.*alpha*alpha/(1.+14.*alpha)+.115*pixel*pixel);
    // Head plus the chamfer returning to the concrete deck 160 mm above.
    float t=max(.0,h-y)/rise;
    vec2 at=p+dir*t,past=at+dir*(.16/rise);
    // Chord, not tangent radius: the 68-edge precast band crosses only
    // the part of a ray that is still inside the actual curved run.
    float u=t*d.y/max(.001,r+t*d.x);
    float angle=a+u/(1.+.319*u*u);
    float f=fract((angle+1.081408715)*16.1022917284);
    float chord=.02221*f*(1.-f);
    float pass=(min(length(at)-11.54,length(past)-11.663)+chord)*rise;
    float dr=dot(at,dir)/max(.1,length(at));
    float blur=.002+.345*footprint.y*abs(dr)+cone*t*sqrt(rise*rise+dr*dr);
    float head=.5+.5*pass*inversesqrt(pass*pass+blur*blur);
    float screen=.001+.227*footprint.x;
    if(a<-.71||a>2.77){
      float edge=11.54*min(angle+1.081408715,3.14159265-angle);
      float w=screen+cone*t;
      float coverage=.5+.5*edge*inversesqrt(edge*edge+w*w);
      head=1.-coverage*(1.-head);
    }
    float jamb=.14/(h+.487);
    float pier=s09Side(cut.zw,a,r,d,rise,11.676-jamb*(y+.487),jamb,cone,screen);
    // Project the 71 mm rail from its own unperturbed, tilted plane.
    // The post terminates at a rib edge, not the centre of the glass chord.
    float nail=11.06656+minorSlope*(.5*(h-.487)-y);
    float sash=s09Side(cut.xy,a,r,d,rise,nail,minorSlope,cone,screen);
    return head*min(sash,pier);
  }
`;

export function installReveals(T,mesh){
  if(!revealBounds(T,mesh.geometry))return;
  const m=mesh.material,prev=m.onBeforeCompile,old=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
    prev.call(this,shader,renderer);
    if(!shader.fragmentShader.includes('float duskFoot=fwidth(duskU);'))return;
    shader.vertexShader='attribute vec4 s09Bounds; varying vec4 vS09Bounds; varying float s09SashSlope;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vS09Bounds=s09Bounds; s09SashSlope=normal.y*inversesqrt(max(.1,dot(normal.xz,normal.xz)));');
    shader.fragmentShader=REVEAL_GLSL+`
      varying vec4 vS09Bounds; varying float s09SashSlope;
      #define S09_APERTURE s09Reveal(vS09Bounds,duskRing,sign(vWindowPos.xz)*winterR.xz,winterR.y,duskU*.06283185307,duskRelY,duskPaneH,s09PaneFoot,material.roughness,s09Pixel,s09SashSlope)
    `+shader.fragmentShader.replace('float duskFoot=fwidth(duskU);',`
      float duskFoot=fwidth(duskU);
      vec2 s09PaneFoot=vec2(duskFoot,fwidth(duskRelY));
    `);
  };
  m.customProgramCacheKey=()=>old+'|angular-apertures1';
}
