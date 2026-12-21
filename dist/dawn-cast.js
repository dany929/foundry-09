import {graphiteMap} from './carriage-stock.js';
import { carriageLibrary,carriagePBR,carriageNormal } from './carriage-platen.js';
import { COLLAR_LEDGE_GLSL } from './collar-ledge-finish.js';
// Relay tower: the black material is a satin graphite weather coat, not bare
// steel. The unpainted copper, vent slots, retaining ribs and bolts stay as is.
// Tag the existing wall triangles in object space; no mask comes from a camera.
function tagRelayPanels(T,g){
  const pos=g.getAttribute('position'), col=g.getAttribute('color');
  if(!pos||!col||g.index)return false;
  const ids=new Uint8Array(col.count),colours=['#35353b','#191b22','#424349'].map(c=>new T.Color(c));
  const foldCap=new T.Color('#55555a'), foldedSaddle=new T.Color('#25272b');
  const shield=new T.Color('#70717a'),tie=new T.Color('#727680'),ledger=new T.Color('#777579');
  const uv=g.getAttribute('uv'),nor=g.getAttribute('normal');
  const font=new T.Color('#766e63'),plate=new T.Color('#b0a99d');
  const match=(i,t)=>Math.abs(col.getX(i)-t.r)+Math.abs(col.getY(i)-t.g)+Math.abs(col.getZ(i)-t.b)<.00025;
  for(let i=0;i<pos.count;i+=3){
    const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3;
    const y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
    const z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3;
    // The sloping pressure shield and the lower standing seam share the
    // rolled field along their actual pitch, not the horizontal XZ axes.
    if(x>28.&&y>9.22&&y<21.47&&z>14.1&&z<40.97){
      const deck=match(i,shield)?6:match(i,tie)?7:0;
      if(deck){
        ids[i]=ids[i+1]=ids[i+2]=deck;
        if(uv&&Math.abs(nor.getY(i))>.49)for(let j=i;j<i+3;j++){
          const dx=pos.getX(j)-30.5,dz=pos.getZ(j)-11.7;
          const run=.627*dx+.7790193*dz,lat=.7790193*dx-.627*dz;
          const arc=deck===6?run-14.96+.296*Math.max(0,run-14.96):(run-25.433)*1.073;
          uv.setXY(j,.49+lat/5.19,.24+arc/10.71);
        }
        continue;
      }
    }
    if(y>40&&y<53&&z>22&&z<30&&Math.abs(x)<9&&nor.getY(i)>.64&&nor.getZ(i)>.72&&match(i,ledger)){
      let roof=true;
      for(let j=i;j<i+3;j++) {
        const fy=47.46-1.119*(pos.getZ(j)-25.87)+.035*(Math.abs(pos.getX(j))-3.55);
        roof&&=Math.abs(pos.getY(j)-fy)<.018;
      }
      if(roof){ids[i]=ids[i+1]=ids[i+2]=8;continue;}
    }
    if(y<16.){
     const mark=match(i,plate)?5:(z>33.40&&z<33.45&&Math.abs(Math.abs(x)-8.94)<.68&&match(i,font)?4:0);
     if(mark)ids[i]=ids[i+1]=ids[i+2]=mark;
     continue;
    }
    if(y<25.2||z<15.36||z>32.59||Math.abs(x)>12.1)continue;
    // Actual tilted cap on each socket and outward folded return under the twin
    // vanes. Keep counterweights, deep slot walls, radiators and lower hatch alone.
    if(Math.abs(x)<8.7 && y>40.0 && y<68.0 && z>16.7 && z<29.7){
      const nx=nor.getX(i),ny=nor.getY(i),nz=nor.getZ(i);
      const outward=nx*x+nz*(z-19.65);
      const cap=(match(i,foldCap) && ny>.29);
      const saddle=(match(i,foldedSaddle) && ny>-.04 && outward>2.5);
      if(cap||saddle){ids[i]=ids[i+1]=ids[i+2]=cap?9:10;continue}
    }
    const id=colours.findIndex(c=>match(i,c));if(id<0)continue;
    const code=id+1;
    ids[i]=ids[i+1]=ids[i+2]=code;
  }
  for(const [a,b,k] of g.userData.westCarriage||[])ids.fill(k,a,b);
  if(uv)uv.needsUpdate=true;
  g.setAttribute('dawnPanel',new T.BufferAttribute(ids,1,false));return true;
}

function relayCoat(ctx){
 const {THREE:T,scene}=ctx;
 const part=scene.getObjectByName('Citadel / metal');
 if(!part?.material?.isMeshStandardMaterial||!tagRelayPanels(T,part.geometry))return false;
 const orig=part.material,m=orig.clone(),prior=orig.onBeforeCompile,k=orig.customProgramCacheKey();
 m.customProgramCacheKey=()=>k+'|f09-relay-graphite-3|stencil-3|collar-ledges|socket-fabrication-1|carriage-return-1';
 const stockActive=(ctx.renderer?.capabilities?.maxTextures??0)>=16;
 const cpU=stockActive?graphiteMap(T):null;
 if(cpU)ctx.carriageDonor=cpU.cpGraphiteReady;
 m.onBeforeCompile=function(s,r){
    prior.call(this,s,r);
    if(stockActive){Object.assign(s.uniforms,cpU);s.fragmentShader='#define CP_GRAPHITE_STOCK 1\nuniform sampler2D cpGraphite;uniform float cpGraphiteReady,cpGraphiteOn,cpFoldOn;\n'+s.fragmentShader;}
   s.vertexShader='attribute float dawnPanel; varying float vDawnPanel;\n'+s.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\n vDawnPanel=dawnPanel;');
   s.fragmentShader='#define F09_RELAY 1\nvarying float vDawnPanel;\n'+carriageLibrary+'\n'+s.fragmentShader
    .replace('#include <normal_fragment_begin>',`
      // The thin dry film is dielectric. Its rubbed, tight bends only expose
      // small areas of the underlying conductive plate. Roughness responds to
      // weathering along the vertical extrusion, not to post-process contrast.
      float d09Area=vDawnPanel;
      float d09Coat=step(.5,d09Area)*(1.-step(3.5,d09Area));
      float d09Joint=max(0.,edgeDist);
      float d09Width=min(.31,max(.0001,fwidth(d09Joint)));
      float d09Roll=1.-smoothstep(.011+d09Width*.24,.053+d09Width*.49,d09Joint);
      d09Roll*=min(1.,.096/max(.006,d09Width));
      float d09Melt=0.,d09Scuff=0.;
      if(d09Coat>.5){
        float d09Upper=smoothstep(58.,64.,vMasonry.x);
        float d09Kind=d09Area;
        float d09Core=1.-step(.4,abs(d09Kind-1.));
        float d09Lock=1.-step(.4,abs(d09Kind-2.));
        float d09Flank=1.-d09Core-d09Lock;
        // Stirred graphite final coat: blue-black interlocks, cooler
        // reflecting rolled sheet on the upper blades, satin lower castings.
        vec3 d09Gain=mix(vec3(1.60,1.65,1.67),vec3(2.11,2.16,2.22),d09Upper)*d09Core+
                    mix(vec3(1.71,1.72,1.78),vec3(2.64,2.72,2.57),d09Upper)*d09Lock+
                    vec3(1.177,1.203,1.217)*d09Flank;
        float d09Streak=smoothstep(.62,.91,.84*wear.b+.16*grime.b);
        d09Melt=d09Streak*(.27+.35*wear.a)*(1.-up);
        d09Scuff=d09Roll*smoothstep(.22,.74,grime.r+.14*(wear.g-.5));
        vec3 d09Premix=vColor.rgb*d09Gain;
        vec3 d09Skin=mix(d09Premix,diffuseColor.rgb*d09Gain,.53+.14*d09Lock);
        d09Skin*=1.-.134*d09Melt+.11*(grain-.5)+.041*(grime.a-.5);
        diffuseColor.rgb=mix(d09Skin,vec3(.246,.256,.271),.34*d09Scuff);
        roughnessFactor=clamp(.535+.053*d09Lock+.106*(grime.g-.5)-.163*d09Melt-.111*d09Scuff,.325,.69);
        metalnessFactor=mix(.056,.71,d09Scuff);
      }
      // Graphite powdercoat: exposure is on the sloping shoulder, not all
      // edges. Broad chalking on the high plate, vertical traces below drip
      // exits, exposed satin substrate on bolted returns. No view-facing colour.
      if(d09Coat>.5||(d09Area>8.5&&d09Area<10.5)){
        vec3 sp=f09SRaw,nsp=normalize(f09SNormal);
        float capSp=step(8.5,d09Area)*(1.-step(9.5,d09Area));
        float padSp=step(9.5,d09Area);
        float sPo=abs(sp.x),openSp=smoothstep(-.4,2.2,nsp.x*sp.x+nsp.z*(sp.z-19.6));
        float topSp=smoothstep(44.,67.,sp.y);
        float faceSp=.52*openSp+.48*smoothstep(.06,.66,nsp.y);
        float ySp=sp.y-64.6;
        // Long blade: use the actual taper to follow its rolled outer flank;
        // neither a screen silhouette nor a per-triangle beveled line.
        float bladeSp=smoothstep(62.6,64.8,sp.y);
        float widthSp=5.725-.0862*ySp;
        float taperSp=1.-smoothstep(.16,.74,abs(sPo-widthSp+.21));
        float crestSp=clamp(.57*capSp+.32*smoothstep(.12,.82,nsp.y)
                            +.58*bladeSp*taperSp*openSp,0.,1.);
        float jacketSp=max(faceSp*(.42+.58*topSp),crestSp);
        // 0.9–3 m wet/dry variation follows the plate, extends down from top
        // and stays horizontal-scale filtered. Scratches remain in the old
        // detail material: these are larger coating and runoff differences.
        vec2 sto=vec2(sp.x*.228+sp.z*.149,sp.y*.082);
        vec4 swr=texture2D(foundryLayer,sto+vec2(.285,.448));
        vec4 sst=texture2D(foundryLayer,vec2(sp.x*.334-sp.z*.178,sp.y*.028)+vec2(.85,.204));
        float runoffSp=smoothstep(.38,.67,.67*sst.a+.33*swr.b)*(1.-smoothstep(.22,.8,nsp.y));
        float bloomSp=smoothstep(.28,.71,.45*swr.g+.21*swr.a+.34*sst.b);
        float ashSp=clamp(jacketSp*(.29+.79*bloomSp)*(1.-.54*runoffSp),0.,.93);
        vec3 fadedSp=vec3(.18,.192,.207);
        // A small amount of cold graphite dust in faded binder. A cap can
        // carry chalked primer; a cleaned wet depression stays darker.
        vec3 grAlbedo=mix(diffuseColor.rgb,fadedSp,ashSp*(.52+.33*crestSp));
        // Front-face runs keep their original dark oxide. Oblique exposed folded
        // returns are cooler due to a weathered coating, not painted rim light.
        diffuseColor.rgb=grAlbedo;
        if(capSp>.5){
          float pocket=smoothstep(.18,.78,nsp.y)*(.58+.42*bloomSp);
          float frostAmount=pocket*clamp(.40+.98*swr.a-.62*sst.b,.16,.77);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.474,.485,.502),frostAmount);
          roughnessFactor=mix(roughnessFactor,.77,frostAmount);
          metalnessFactor*=1.-.91*frostAmount;
        }
        diffuseColor.rgb*=1.-.17*runoffSp*jacketSp;
        float glossSp=clamp(.28*runoffSp+.63*crestSp*(.44+.56*swr.r),0.,1.);
        roughnessFactor=clamp(mix(roughnessFactor,.34,glossSp)+.038*ashSp,.29,.79);
        metalnessFactor=mix(metalnessFactor,.41,glossSp*(.53+.47*crestSp));
      }
      ${carriagePBR}
      if(d09Area>7.5&&d09Area<8.5){
        ${COLLAR_LEDGE_GLSL}
      }else if(d09Area>5.5&&d09Area<7.5){
        // Rough zinc, cleaned by melt on the leading edges and weathered
        // in the crease below the folded shoulder. UVs follow the sheet.
        vec2 a09Plan=f09SRaw.xz-vec2(30.5,11.7);
        float a09T=dot(a09Plan,vec2(.627,.7790193));
        float a09V=dot(a09Plan,vec2(.7790193,-.627));
        float a09Press=1.-step(6.5,d09Area);
        float a09Shoulder=exp(-pow2((a09T-14.94)/2.015))*a09Press;
        float a09Shade=1.-smoothstep(12.1,16.7,a09T);
        float a09Strip=abs(a09V+1.235);
        float a09Arris=2.209-.159*clamp((a09T-14.96)/7.41,0.,1.)
                              -.91*clamp((a09T-22.37)/1.07,0.,1.);
        float a09Edge=(1.-smoothstep(.041,.39,abs(a09Strip-a09Arris)))*a09Press;
        float a09Joint=.51*a09Edge+.34*a09Shoulder+.46*d09Roll;
        float a09Streak=smoothstep(.49,.96,.68*wear.b+.32*grime.b);
        float a09Wipe=clamp(a09Joint*a09Streak+.115*wear.a,.0,1.);
        float a09Damp=a09Shoulder*(.84+.22*wear.g)+.42*a09Streak;
        float a09Scratch=smoothstep(.59,.924,.53*wear.g+.47*grime.r);
        vec3 a09Paint=mix(vColor.rgb,diffuseColor.rgb,.81);
        a09Paint*=1.12-.196*a09Press-.238*a09Damp-.19*a09Shade;
        a09Paint*=vec3(.975,.977,.975)+vec3(.118,.112,.095)*(grime.a-.42);
        diffuseColor.rgb=mix(a09Paint,vec3(.361,.364,.372),.71*a09Wipe+.53*a09Scratch);
        metalnessFactor=.294+.292*a09Wipe+.215*a09Scratch;
        roughnessFactor=clamp(.565+.134*(grime.a-.47)-.126*a09Damp-.135*a09Wipe,.318,.674);
      }else if(d09Area>3.5&&d09Area<5.5){

        // Painted steel, not luminous type. The zinc return is visible at
        // grazing angles; the oxidised front remains broad and readable.
        float p09Front=abs(normalize(f09SNormal).z);
        if(d09Area<4.5){
          float p09Zinc=(1.-smoothstep(.85,.995,p09Front))*(.71+.29*wear.g);
          vec3 p09Enamel=mix(vColor.rgb*vec3(1.23,1.28,1.32)*(1.+.124*(grain-.5)),diffuseColor.rgb,.14);
          diffuseColor.rgb=mix(p09Enamel,vec3(.284,.284,.278),p09Zinc*.56);
          roughnessFactor=.72-.26*p09Zinc+.094*(grain-.5);
          metalnessFactor=.038+.49*p09Zinc;
        }else{
          // Runoff is projected from the four real face fasteners; it
          // stays inside the pressed zinc backing and follows gravity.
          vec2 p09R=abs(f09SRaw.xz)-vec2(30.5,11.7);
          float p09T=dot(p09R,vec2(.627,.7790193));
          bool westBearing=f09SRaw.x<0.&&f09SRaw.z<0.&&dot(p09R,vec2(.7790193,-.627))>0.;
          bool eastBearing=f09SRaw.x>0.&&f09SRaw.z>0.&&dot(p09R,vec2(.7790193,-.627))<0.;
          bool farBearing=f09SRaw.z>0.&&dot(p09R,vec2(.7790193,-.627))>0.;
          if(farBearing)p09T+=.384;
          if(eastBearing)p09T=18.96+(p09T-20.49)/1.08;
          if(westBearing)p09T=18.96+(p09T-16.04)/1.027;
          float p09Dy=13.835+(westBearing?.315:(eastBearing?1.756:(farBearing?1.305:0.)))-f09SRaw.y;
          float p09Bolt=abs(p09T-18.96)-1.315;
          float p09Line=exp(-pow2(p09Bolt/.081))*smoothstep(-.07,.047,p09Dy)*exp(-2.85*p09Dy);
          float p09Centre=exp(-pow2((p09T-18.96)/.146))*exp(-3.4*abs(p09Dy-1.59));
          float p09Patina=clamp((p09Line+p09Centre)*(.63+.45*wear.g),0.,1.);
          diffuseColor.rgb*=vec3(1.088,1.069,1.044)*mix(vec3(1.),vec3(.772,.501,.359),p09Patina);
          if(westBearing)diffuseColor.rgb*=vec3(.772,.793,.814);
          roughnessFactor=.67-.19*p09Patina+.154*(grime.r-.5);
          metalnessFactor=.15+.24*d09Roll;
        }
      }
      #include <normal_fragment_begin>
    `).replace('#include <normal_fragment_maps>',`
      vec3 d09PaintBase=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,d09PaintBase,d09Coat*(.41+.43*d09Melt)));
      ${carriageNormal}
    `);
 };
 part.material=m;return true;
}
export function installDawnCast(ctx){
  if(ctx.renderer?.isSoftwareRenderer||typeof document==='undefined')return;
  relayCoat(ctx);
}
