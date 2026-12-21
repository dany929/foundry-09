// Leaf-local hardware, no controller, collision or room changes. Dimensions
// below in millimetres about the face of the 76 mm centre stile. This is a
// near-field locator, not the permission light at the control desk.
export function addGateWitness(ctx){
  const {THREE:T,scene}=ctx;
  const leaf=scene.getObjectByName('Citadel / gate');
  if(!leaf?.userData?.doorLeaf)return;
  const P=[],C=[],A=[],colours=new Map(),compact=ctx.compact||ctx.renderer?.isSoftwareRenderer;
  const datum=[0,11.873,14.510];
  const steel=[.54,.36,0],brass=[.47,.52,0],rubber=[.78,.035,0],enamel=[.69,.13,0];
  const soot=0x373739, zinc=0x958d80,black=0x232428,ochre=0xc29a63;
  function tri(a,b,c,tint,finish){
    const col=colours.get(tint)??new T.Color(tint);
    colours.set(tint,col);
    for(const p of [a,b,c]){
      P.push(p[0]*.001,p[1]*.001,p[2]*.001);
      C.push(col.r,col.g,col.b);A.push(...finish);
    }
  }
  // Convex sections, aligned lap faces. Chamfers catch the real upper
  // jamb reflections; face paint and fasteners occupy their own depth.
  function skin(loops,c,mat,closed=true){
    for(let n=1;n<loops.length;n++){
      const a=loops[n-1],b=loops[n];
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        tri(a[i],a[j],b[i],c,mat);
        tri(b[i],a[j],b[j],c,mat);
      }
    }
    const a=loops[0],b=loops.at(-1);
    for(let i=1;i<b.length-1;i++){
      if(closed&&loops.length>1)tri(a[0],a[i+1],a[i],c,mat);
      tri(b[0],b[i],b[i+1],c,mat);
    }
  }
  function plate(x,y,z,w,h,d,tint,finish=steel,cut=0,bevel=0){
    const shape=(t,inset)=>{
      const a=w/2-inset,b=h/2-inset,k=Math.min(cut,a-.02,b-.02);
      const xy=k>0?[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
      return xy.map(([u,v])=>[x+u,y+v,t]);
    };
    skin(d===0?[shape(z,0)]:bevel?[shape(z,0),shape(z+d-bevel,0),shape(z+d,bevel)]:[shape(z,0),shape(z+d,0)],tint,finish);
  }
  function bolt(x,y,z,r,seed){
    const ring=(dz,t)=>Array.from({length:6},(_,i)=>{
      const a=Math.PI*i/3+seed;return [x+Math.cos(a)*t,y+Math.sin(a)*t,z+dz]
    });
    skin([ring(0,r),ring(1.15,r),ring(1.8,r-.65)],zinc,brass);
    plate(x,y,z+1.8,2.8,.58,.06,black,rubber);
  }
  // Folded housing flush to the stile. A phenolic insert carries a real
  // prismatic lens and a small cast identifier below the fixed 0 / 9.
  plate(0,0,0,72,284,3,0x504f4c,steel,5,.8);
  plate(0,0,3,68,280,1.8,0x75736c,enamel,4,.55);
  for(const s of [-1,1])for(const k of [-1,1])bolt(s*23,k*128,4.8,3.5,(s*.49+k)*.45);
  plate(0,67,4.8,57,68,2,0x2e3436,enamel,3,.85);
  // Stencilled numerals. Split uprights leave the typical spray bridges.
  for(const s of [-1,1]){
    const x=s*11.5,y=67;
    for(const v of [-1,1])plate(x,y+v*16.2,6.8,15,3.5,.32,0xd5c8a8,enamel,1);
    for(const v of [-1,1])for(const h of [-1,1])
      if(!(s===1&&v===-1&&h===-1))plate(x+h*7.1,y+v*8.05,6.8,3.8,12.25,.32,0xd5c8a8,enamel,.9);
    if(s===1)plate(x,y,6.8,10.5,3.4,.32,0xd5c8a8,enamel,.8);
  }
  plate(0,-12,4.8,60,33,5.2,0x594e42,brass,3,1.1);
  plate(0,-12,10,55,24,1.6,black,rubber,2,.45);
  // Barrel lens. Separate facets, all opaque; no billboard or bloom quad.
  const b=compact?7:15;
  let a;
  for(let i=0;i<=b;i++){
    const angle=(i/b-.5)*Math.PI*.89;
    const x=23.5*Math.sin(angle),z=11.6+4.3*(Math.cos(angle)-Math.cos(.445*Math.PI));
    const f=[[x,-19.5,z],[x,-4.5,z]];
    if(a){
      const g=.73+.27*Math.cos(angle),
        m=[.32,.03,g];
      tri(a[0],f[0],a[1],0xf6af5a,m);tri(f[0],f[1],a[1],0xf6af5a,m);
      for(let k=0;k<2;k++){
        const p=[a[k][0],a[k][1],11.6],q=[x,f[k][1],11.6];
        if(k){if(i>1)tri(a[k],f[k],p,0xbc7131,m);if(i<b)tri(f[k],q,p,0xbc7131,m)}
        else {if(i>1)tri(a[k],p,f[k],0xbc7131,m);if(i<b)tri(f[k],p,q,0xbc7131,m)}
      }
    }
    a=f;
  }
  for(const s of [-1,1])plate(0,-12+s*20.5,4.8,62,4,11.5,0x595757,steel,1,.6);
  plate(0,-86,4.8,43,22,2,soot,steel,2,.7);
  for(const s of [-1,1])bolt(s*14,-86,6.8,3.6,s*.41);
  plate(0,-86,6.8,14,5,1.3,0x231d18,rubber,1,.45);
  // Inspection slits on the two latch cheeks cover the centre pilot's
  // blind cone at an oblique approach. Both share its supply and travel.
  // The cheek panel fronts are at z=14.342; keep the shoe track clear.
  for(const s of [-1,1]){
    const x=s*252;
    plate(x,-534,-168,58,1950,5,0x474749,steel,3,.85);
    plate(x-s*22,-534,-163,5,1934,4,0x817c73,steel,1,.6);
    for(const y of [-1420,-849,-370,350])
      bolt(x+s*7,y,-163,6,.24*s+y*.03);
    plate(x+s*3,-14,-163,42,153,8,0x756e62,steel,3,1.4);
    plate(x+s*3,-12,-155,30,76,3,black,rubber,2,.6);
    // Thin amber glass, with louvres seated in its recessed black bezel.
    for(const y of [-30,-12,6])
      plate(x+s*3,y,-152,17,13,2.8,0xcc8f52,[.285,.07,.37],1,.45);
    for(const y of [-21,-3])
      plate(x+s*3,y,-152,27,3,5,soot,steel,.8,.38);
    for(const y of [-73,45])
      bolt(x+s*3,y,-155,3.7,.37*s+y*.02);
  }

  // A compression shoe seats on the actual 10.015 m inner slab. The
  // outside edge skirts the sliding centre and both existing side shoes.
  plate(0,-1850.5,-576,6830,15,64,black,rubber,0,1.6);
  for(const s of [-1,1]){
    const x=s*1750;
    plate(x,-1818.5,-290,3330,79,43,0x393538,rubber,3,3.5);
    plate(x,-1810,-247,3320,45,5,0x69594a,steel,2,1);
    for(let i=0;i<13;i++){
      const u=s*(123+i*258);
      // The shop paint is a film, not a separate floating plate.
      const cx=u+s*72,cy=-1810,cz=-241.65,tint=i%4?ochre:0xae8b62;
      const skew=(x,y)=>[cx+x+s*y*.58,cy+y,cz];
      skin([[skew(-72,-15.5),skew(72,-15.5),skew(72,15.5),skew(-72,15.5)]],tint,enamel,false);
    }
  }
  plate(0,-1801,0,72,92,6,soot,rubber,3,1);
  for(const y of [-1821,-1781])plate(0,y,6,63,19,2,ochre,enamel,1,.45);

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geo.setAttribute('gateGrade',new T.Float32BufferAttribute(A,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:.15});
  const drive={value:.65};
  if(!ctx.renderer?.isSoftwareRenderer){
    mat.customProgramCacheKey=()=> 'f09-leaf-witness-1';
    mat.onBeforeCompile=s=>{
      s.uniforms.f09StileLight=drive;
      s.vertexShader='attribute vec3 gateGrade; varying vec3 f09Grade,f09Plate;\n'+s.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nf09Grade=gateGrade; f09Plate=position;');
      s.fragmentShader='uniform float f09StileLight; varying vec3 f09Grade,f09Plate;\n'+s.fragmentShader.replace(
        '#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=f09Grade.x;').replace(
        '#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=f09Grade.y;').replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 amber=vec3(1.,.472,.144);
        // The same cast signal serves the centre and side housings. No
        // screen-space glows: all distances are local to the moving leaf.
        vec3 source=vec3(0.,-.012,.014);
        if(f09Plate.z<-.128&&f09Plate.z>-.191)
          source=vec3(.255*sign(f09Plate.x),-.012,-.149);
        vec3 lobe=f09Plate-source;
        lobe.x*=.63;

        float bleed=.000215/(.00061+dot(lobe,lobe));
        // Deflectors immediately above/below the cartridge leave
        // a stronger warm rim nearby than on the cast identifier.
        float lip=1.-smoothstep(.015,.050,abs(lobe.y));
        vec3 lit=diffuseColor.rgb*amber*bleed*(.60+1.75*lip);
        // The visible steel is not an unlit billboard. Narrow housing
        // facets see more of the bright horizon than their dark return.
        vec3 N=normal*mat3(viewMatrix);
        vec3 V=normalize(vViewPosition)*mat3(viewMatrix);
        float dull=f09Grade.x;
        float polished=1.-smoothstep(.43,.79,dull);
        vec3 reflected=reflect(-V,N);
        float face=smoothstep(-.18,.85,N.z);
        float horizon=smoothstep(.11,.71,reflected.z);
        float key=smoothstep(.13,.48,abs(N.x)+abs(N.y));
        // A narrow reflection of the overhead aperture slides over
        // the ribbed glass as the walker moves. Filter ribs below a pixel.
        float fw=length(fwidth(f09Plate));
        float fine=1.-smoothstep(.0007,.0028,fw);
        float ribs=.5+.5*cos(2060.*f09Plate.x);
        float slot=pow(max(0.,1.-abs(reflected.y-.016)*3.2),3.);
        float louver=1.+(.075*ribs-.042)*fine;
        float glass=smoothstep(.1,.7,f09Grade.z);
        totalEmissiveRadiance+=glass*slot*vec3(.146,.113,.082);
        float scuff=(.55*sin(413.*f09Plate.y+27.*sin(4.2*f09Plate.x))
                    +.45*sin(2670.*f09Plate.y-43.*f09Plate.x))*fine;
        float inside=smoothstep(-.49,-.30,f09Plate.z);
        vec3 tint=vec3(.27,.286,.30);
        totalEmissiveRadiance+=inside*tint*((.48+.036*scuff)*face*diffuseColor.rgb+.013*horizon*polished+.025*key);
        
        totalEmissiveRadiance+=f09StileLight*(amber*f09Grade.z*louver+lit);`);
    };
  }
  const tag=new T.Mesh(geo,mat);
  tag.name='Gate / centre locator and seam';
  tag.position.set(...datum);
  tag.receiveShadow=true;tag.castShadow=false;
  leaf.add(tag);
  const target=new T.Vector3(...datum);
  return function track(){
    const p=ctx.gateState?.progress??0;
    const camera=ctx.camera;
    tag.visible=!!camera?.isPerspectiveCamera&&target.distanceToSquared(camera.position)<37*37;
    // The amber locator travels with the leaf, never indicates passability.
    // Real movement raises it gradually; no ticking phase or flashing light.
    drive.value=.65+.50*(4*p*(1-p));
  };
}

