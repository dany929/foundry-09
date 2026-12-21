import {LOCK_JOINTS,STEEL,DRAINS,DRAIN,BORE_PLATE} from './interior-joints.js';
import {addGateWitness} from './interior-witness.js';
import { installInteriorThaw } from './interior-thaw.js';
// Foundry 09. Service floor +10.00 m, observation landing +14.20 m.
// Static fittings, authored marks and four small shutter readouts. No third-party assets.
export default function buildInteriorDressing(ctx) {
  const {THREE:T,scene}=ctx, compact=ctx.compact || ctx.renderer?.isSoftwareRenderer;
  const hasThaw=installInteriorThaw(ctx);
  function newZone(zone){
    const g=new T.Group(); g.name='interior: dressing / '+zone; g.userData.interior=zone;
    (ctx.interior?.isObject3D ? ctx.interior : scene).add(g);return g;
  }
  const vestibule=newZone('vestibule'), catwalk=newZone('catwalk');
  const bush=0x72706c, cave=0x303438, rubber=0x2d3235, slate=0x525558;
  const grey=0x747672, putty=0x9d968b, iron=0x484546, zinc=0x7b7873, pipeColor=0x535a56;
  const ochre=0xac8753, soft=0xb9ae9a, rust=0x814e3a;
  const stock=new T.BoxGeometry(1,1,1);
  const blank=new T.Shape();
  blank.moveTo(-.466,-.466);blank.lineTo(.466,-.466);blank.lineTo(.466,.466);blank.lineTo(-.466,.466);blank.closePath();
  const formed=new T.ExtrudeGeometry(blank,{depth:.932,bevelEnabled:true,bevelThickness:.034,bevelSize:.034,bevelSegments:2,steps:1});
  formed.translate(0,0,-.466);formed.rotateX(-Math.PI/2);
  const turn=new T.CylinderGeometry(.5,.5,1,compact?8:12);
  const o=new T.Object3D(), v=new T.Vector3(), uy=new T.Vector3(0,1,0), M=new Map();
  // Material, ink and bootprint sampling cannot move physical parts. Keep
  // the calibrated high-detail colours even when no DOM canvas is present.
  let zone=vestibule,seed=2773453405;
  const stream=value=>()=> (value=(Math.imul(value,1664525)+1013904223)>>>0)*2.3283064365386963e-10;
  const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)*2.3283064365386963e-10;
  const clip=(x,a,b)=>Math.max(a,Math.min(x,b));
  const tintMap=new Map();
  const tint=(c,span)=>{
    if(!tintMap.has(c))tintMap.set(c,new T.Color(c));
    return tintMap.get(c).clone().multiplyScalar(1+(rand()-.5)*span)
  };
  const enamel=new T.MeshStandardMaterial({color:0xffffff,roughness:.73,metalness:.145});
  if(!ctx.renderer?.isSoftwareRenderer){
    enamel.customProgramCacheKey=()=> 'interior-enamel-02';
    enamel.onBeforeCompile=(s,renderer,equipment=false)=>{
      s.vertexShader='varying vec3 serviceWorld;\n'+s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nserviceWorld=mvPosition.xyz * mat3(viewMatrix) + cameraPosition;');
      s.fragmentShader=`
        varying vec3 serviceWorld;
        float gritHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
        float grainField(vec3 p) {
          vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          vec4 a=vec4(gritHash(i),gritHash(i+vec3(0,1,0)),gritHash(i+vec3(0,0,1)),gritHash(i+vec3(0,1,1)));
          vec4 b=vec4(gritHash(i+vec3(1,0,0)),gritHash(i+vec3(1,1,0)),gritHash(i+vec3(1,0,1)),gritHash(i+vec3(1,1,1)));
          vec4 c=mix(a,b,f.x);
          return mix(mix(c.x,c.y,f.y),mix(c.z,c.w,f.y),f.z);
        }
      `+s.fragmentShader.replace('#include <map_fragment>',`
         #include <map_fragment>
         float dw = length(fwidth(serviceWorld));
         float mineralGrain=smoothstep(.25,.74,grainField(serviceWorld*vec3(2.86,1.21,2.97)));
         float contact=(1.-smoothstep(.24,.65,mod(serviceWorld.y-10.0+4.2,4.2)));
         float grain=(grainField(serviceWorld*113.)-.5)*(1.-smoothstep(.007,.02,dw));
         float scratch=grainField(serviceWorld*vec3(37.,1.82,38.));
         diffuseColor.rgb*=1.+(mineralGrain-.5)*.111+grain*.104-contact*.095;
         diffuseColor.rgb*=1.-.09*smoothstep(.718,.93,scratch)*mineralGrain*(1.-smoothstep(.012,.05,dw));
      `).replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         ${equipment?'roughnessFactor=clamp(serviceFinish.y+grain*.17+(mineralGrain-.5)*.11,.26,.95);':
           'roughnessFactor=clamp(roughnessFactor+grain*.19+(mineralGrain-.5)*.13,.42,.95);'}
      `);
    };
  }
  // Give mounted furniture one receiver identity. Its castings, two
  // sweeps, machined strip and painted door share a draw without losing
  // their own lightmap chart, vertex tint or surface finish.
  let assembly=false;
  const metalwork=[];
  function inst(geo,palette,span=.08){
    if(assembly){
      o.updateMatrix();
      metalwork.push([geo,o.matrix.clone(),tint(palette,span),palette]);
      return;
    }
    if(!M.has(zone))M.set(zone,new Map());
    const d=M.get(zone);if(!d.has(geo))d.set(geo,[]);
    o.updateMatrix();d.get(geo).push([o.matrix.clone(),palette.isColor?palette:tint(palette,span)]);
  }
  function box(x,y,z,w,h,d,col,angle=0,rx=0,rz=0,span=.06,shape=stock){
    o.position.set(x,y,z);o.rotation.set(rx,angle,rz,'YXZ');o.scale.set(w,h,d);inst(shape,col,span);
  }
  function rod(a,b,diam,c,geo=turn,d2=diam){
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=v.length();
    if(len<.0005)return;
    o.scale.set(diam,len,d2);o.position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    o.quaternion.setFromUnitVectors(uy,v.divideScalar(len));inst(geo,c,.08);
  }
  function post(x,y,z,width,high,depth,heading=0,paint=slate){
    box(x,y+.027,z,width+.078,.052,depth+.074,iron,heading);
    box(x,y+high/2,z,width,high,depth,paint,heading,0,0,.085,high>.85&&width>.12?formed:stock);
    box(x,y+high-.009,z,width+.006,.019,depth+.006,zinc,heading);
  }
  function contact(x,z,w,d,y,h){
    ctx.addInteriorContact?.(x-w*.5,z-d*.5,x+w*.5,z+d*.5,y+h);
  }
  function block(x,z,w,d,y,h){
    ctx.registerCollider?.(x-w*.5,z-d*.5,x+w*.5,z+d*.5,y,y+h);
  }
  // One formed conduit along a succession of tangent bends. Build the
  // actual run once, not uncapped rods passing through a structural rib.
  function chase(paths,r){
    const path=new T.CurvePath();
    for(const row of paths){
      const points=row.map(p=>new T.Vector3(...p));
      path.add(row.length===2?new T.LineCurve3(...points):
               row.length===3?new T.QuadraticBezierCurve3(...points):new T.CubicBezierCurve3(...points));
    }
    const g=new T.TubeGeometry(path,compact?58:107,r,compact?8:12,false);
    o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);
    inst(g,pipeColor);
  }
  // Rasterize signs from authored typography. No URL fetches or external fonts.
  function canvas(w,h){
    if(typeof document==='undefined')return;
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const q=c.getContext('2d');if(q)return {c,q};
  }
  const signs=[
    ['09  /  ПРОХОД','ЛИТЕЙНЫЙ УЗЕЛ   /   СМЕНА 04',0x383e39,0xddd3b9],
    ['+4.20   /   09','ГАЛЕРЕЯ  ·  ВЫХОД К МОСТУ ↓',0x444643,0xc4b9a0],
    ['К ДЕЖУРНОМУ  →','ШЛЮЗ  /  ПОДОЖДИТЕ СИГНАЛА',0x777165,0xe0d8c3],
    ['П1  •  ШЛЮЗ','ИНДИКАТОРЫ   /   24 В',0x303d3a,0x95b9a0],
    ['СМЕНА 04   /   ПОРЯДОК','1  ПРИЛОЖИТЬ ПРОПУСК\n2  ДОЖДАТЬСЯ СИГНАЛА\n3  НЕ ЗАНИМАТЬ ПРОЕЗД',0x837c6d,0xdfd5bd],
    ['С-04  /  ДУБЛЁР','МПа   /   °C',0xb9b499,0x423d33],
    ['НЕ ЗАГРОМОЖДАТЬ','ТЕПЛОВОЙ КОНТУР  /  ОБХОД',0x625747,0xe1d4b9],
    ['К МОСТУ   ↑','СЕКТОР ЗАПАД  /  0.00',0x515753,0xcac2ac],
    ['ГАЛЕРЕЯ  →','НАБЛЮДЕНИЕ   /  +4.20',0x4b4c48,0xc9beaa]
  ];
  const atlasSide=1024,cellW=512,cellH=204,AT=canvas(atlasSide,atlasSide);
  const hex=c=>'#'+c.toString(16).padStart(6,'0');
  // The gallery repeater uses two fan scales calibrated to the drum's
  // pressure and temperature dials. No extra canvas draw per animation tick.
  // Hand-cut shapes for 09 / ПРОХОД. The rectangular enamel tag has
  // almost twice the artwork's aspect; these counters and stroke widths
  // are compensated before mipmapping, independent of installed fonts.
  function passStamp(q,ink,ground){
    q.save();q.translate(33,39);
    const paint=hex(ground);
    const poly=points=>{
      q.beginPath();q.moveTo(...points[0]);
      for(let k=1;k<points.length;k++)q.lineTo(...points[k]);
      q.closePath();q.fill();
    };
    const frame=(x,y,w,h,a,b)=>poly([[x+a,y],[x+w-a,y],[x+w,y+b],
      [x+w,y+h-b],[x+w-a,y+h],[x+a,y+h],[x,y+h-b],[x,y+b]]);
    const ring=(h=81)=>{
      frame(1,0,40,h,7,10);
      q.fillStyle=paint;frame(10,13,22,h-26,3,5);q.fillStyle=hex(ink);
    };
    q.fillStyle=hex(ink);
    for(const glyph of '09/ПРОХОД'){
      switch(glyph){
        case '0':case 'О': ring();break;
        case '9':
          ring(49);
          poly([[32,33],[41,33],[41,71],[34,81],[8,81],[1,71],[1,61],
                [10,61],[10,65],[13,68],[29,68],[32,64]]);break;
        case '/':poly([[7,83],[27,-2],[36,-2],[16,83]]);break;
        case 'П':poly([[1,81],[1,0],[41,0],[41,81],[32,81],[32,13],[10,13],[10,81]]);break;
        case 'Р':ring(52);q.fillRect(1,0,9,81);break;
        case 'Х':
          poly([[0,0],[10,0],[42,81],[32,81]]);
          poly([[32,0],[42,0],[10,81],[0,81]]);break;
        case 'Д':
          poly([[-2,91],[-2,68],[2,68],[8,43],[8,0],[38,0],[38,68],[43,68],[43,91],[35,91],[35,81],[6,81],[6,91]]);
          q.fillStyle=paint;poly([[11,68],[17,44],[17,13],[29,13],[29,68]]);
          break;
      }
      q.translate(50.5,0);
    }
    q.restore();
  }
  function repeaterFace(q){
    q.fillStyle='#b9b499';q.fillRect(0,0,cellW,cellH);
    q.fillStyle='#353632';q.textAlign='center';q.font='bold 19px sans-serif';
    q.fillText('С-04   /   КОНТРОЛЬ',256,26);
    for(const [cx,unit,multiple] of [[134,'МПа',1],[378,'°C',20]]){
      const cy=160;
      q.save();q.translate(cx,cy);
      q.strokeStyle='#4f493e';q.lineWidth=2.4;
      q.beginPath();q.arc(0,0,100,-.92-Math.PI/2,.92-Math.PI/2);q.stroke();
      for(let j=0;j<=14;j++){
        const a=1.84*j/14-.92,u=Math.sin(a),v=-Math.cos(a);
        q.lineWidth=j%2?1.9:3.4;
        q.strokeStyle=j>11?'#7a3526':'#3c3a31';
        q.beginPath();q.moveTo(100*u,100*v);q.lineTo((j%2?108:116)*u,(j%2?108:116)*v);q.stroke();
        if(j%2===0){
          q.fillStyle=q.strokeStyle;q.font='bold 16px sans-serif';
          q.fillText(String(multiple*j/2),82*u,82*v+5,28);
        }
      }
      q.fillStyle='#423d33';q.font='bold 19px sans-serif';q.fillText(unit,0,29);
      q.fillRect(-94,13,65,1.8);q.fillRect(29,13,65,1.8);
      q.restore();
    }
    q.fillRect(254,49,4,129);
  }
  let mapped=null;
  if(AT && !ctx.renderer?.isSoftwareRenderer){
    const {c,q}=AT,rand=stream(33943221);
    for(let n=0;n<signs.length;n++){
      const [title,legend,paint,ink]=signs[n],x=(n%2)*cellW,y=Math.floor(n/2)*cellH;
      q.save();q.translate(x,y);q.beginPath();q.rect(0,0,cellW,cellH);q.clip();
      q.fillStyle=hex(paint);q.fillRect(0,0,cellW,cellH);
      if(n===5)repeaterFace(q);else{
      q.fillStyle='rgba(220,205,179,.47)';q.fillRect(19,21,474,4);q.fillRect(19,190,474,4);
      const preview=legend.split('\n');
      q.fillStyle=hex(ink);
      if(n===0){
        passStamp(q,ink,paint);
        q.font='bold 34px sans-serif';q.textAlign='center';
        q.fillText(legend,256,168,438);
      }else{
      q.font=(n===3?'bold 56px':n===4?'bold 36px':'bold 42px')+' sans-serif';
      q.fillText(title,34,n===3?95:83,444);
      q.font=(n===3?'bold 31px':n===4?'bold 24px':'bold 25px')+' sans-serif';
      preview.forEach((l,k)=>q.fillText(l,34,(n===3?148:116)+k*26,442));
      }
      }
      for(let p=0;p<1500;p++){
        const xx=rand()*512,yy=rand()*cellH;
        const margin=clip(1-Math.min(xx,yy,512-xx,cellH-yy)/48,0,1);
        q.globalAlpha=(.01+.22*margin)*rand();q.fillStyle=hex(rand()<.62?paint:0xafa28d);
        q.fillRect(xx,yy,rand()*(margin>.5?5:2)+.8,rand()*1.8+.7);
      }
      q.restore();
    }
    const tex=new T.CanvasTexture(c);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.name='Foundry 09 · authored enamel tags';
    mapped=new T.MeshStandardMaterial({map:tex,color:0xffffff,roughness:.79,metalness:.05});
    const hands=ctx.interiorMaterials?.handAngles;
    if(hands){
      // Both instruments see the very same angles. The original gauge
      // faces +X, so positive roll travels left when viewed from outside.
      mapped.customProgramCacheKey=()=> 'f09-engraved-controls-v1';
      mapped.onBeforeCompile=s=>{
        s.uniforms.f09Repeat={value:hands};
        s.fragmentShader='uniform vec2 f09Repeat;\n'+s.fragmentShader.replace(
          '#include <map_fragment>',`
          #include <map_fragment>
          vec2 f09At=vec2(vMapUv.x,1.-vMapUv.y)*1024.-vec2(512.,408.);
          float f09Right=step(256.,f09At.x);
          float f09Roll=mix(f09Repeat.x,f09Repeat.y,f09Right);
          float f09Read=clamp((2.054-f09Roll)/(14.*.306),0.,1.);
          float f09Radian=mix(-.92,.92,f09Read);
          vec2 f09Tick=vec2(sin(f09Radian),-cos(f09Radian));
          vec2 f09Dial=f09At-vec2(mix(134.,378.,f09Right),160.);
          float f09Line=clamp(dot(f09Dial,f09Tick),-7.,104.);
          float f09InkD=min(length(f09Dial-f09Tick*f09Line)-2.15,length(f09Dial)-6.4);
          float f09Pen=max(.43,.47*length(fwidth(f09At)));
          // This face is the second column, third row of the existing
          // atlas. An integer cell test prevents bleeding into other signs.
          if(all(greaterThan(f09At,vec2(0.)))&&all(lessThan(f09At,vec2(512.,204.)))){
            float f09Ink=(1.-smoothstep(-f09Pen,f09Pen,f09InkD))*min(1.,3.1/f09Pen);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.083,.021,.014),f09Ink);
          }`);
      };
    }
  }
  function plate(n,x,y,z,w,h,a,angleX=0,style='paint',depth=.0385){
    const g=new T.PlaneGeometry(w,h);
    const uv=g.getAttribute('uv'),ix=n%2,iy=Math.floor(n/2);
    for(let k=0;k<uv.count;k++)uv.setXY(k,(ix*cellW+4+uv.getX(k)*(cellW-8))/atlasSide,1-(iy*cellH+4+(1-uv.getY(k))*(cellH-8))/atlasSide);
    const wallDepth=(depth+.0009)*.5,cs=Math.cos(angleX);
    box(x-Math.sin(a)*wallDepth*cs,y+Math.sin(angleX)*wallDepth,z-Math.cos(a)*wallDepth*cs,
      w+.036,h+.036,depth-.0009,style==='panel'?cave:zinc,a,angleX);
    if(mapped){
      const m=new T.Mesh(g,mapped);m.position.set(x,y,z);m.rotation.set(angleX,a,0,'YXZ');
      m.name='interior: '+signs[n][0];m.receiveShadow=true;zone.add(m);
    }else g.dispose();
    if(style==='panel')return;
    for(let i of [-1,1])for(let j of [-1,1]){
      const s=i*(w*.5-.014);
      const v=j*(h*.5-.016),dy=v*cs-Math.sin(angleX)*.0056,dn=Math.sin(angleX)*v+cs*.0056;
      box(x+s*Math.cos(a)+Math.sin(a)*dn,y+dy,z-s*Math.sin(a)+Math.cos(a)*dn,.012,.012,.013,zinc,a,angleX);
    }
  }
  // The sill trench receives snow, not a decorative light strip. Traversable raised grating <20 mm.
  for(const {z,span:L} of DRAINS){
    const throat=DRAIN.width-2*DRAIN.rail,offset=(DRAIN.width-DRAIN.rail)*.5;
    // The insert rests on the slab, slats sit on the insert and both are
    // clear of the side rails. The entire metal surface ends at +10.033.
    box(0,10.0175,z,L,.005,throat,rubber);
    for(const s of [-1,1])box(0,10.024,z+s*offset,L+2*DRAIN.end,.018,DRAIN.rail,zinc);
    const count=Math.floor(L/(compact?.102:.045));
    for(let i=0;i<count;i++)box((i+.5-count*.5)*L/count,10.0265,z,.018,.013,throat-.0004,rand()<.69?iron:slate);
  }
  // Embedded slush marks: thin grey melt paths, rather than raising a carpet over the slab.
  // Camera reads roughness at player height; overview sees only translucent aggregate.
  if(!compact&&!hasThaw){
    const f=canvas(512,448);
    if(f){
      const {c,q}=f,rand=stream(2888605983);
      function ellipse(x,y,rx,ry,color,alpha){
        q.save();q.translate(x,y);q.scale(rx,ry);
        const grad=q.createRadialGradient(0,0,0,0,0,1);
        grad.addColorStop(0,color.replace('A',alpha.toFixed(3)));
        grad.addColorStop(.52,color.replace('A',(alpha*.83).toFixed(3)));
        grad.addColorStop(1,color.replace('A','0'));
        q.fillStyle=grad;q.fillRect(-1,-1,2,2);q.restore();
      }
      for(let i=0;i<1350;i++){
        const yy=rand()*438, xx=256+(rand()-.5)*492,drift=Math.abs(xx-256)/256, edge=Math.abs(yy-372);
        const salt=Math.min(1,.45*drift+Math.exp(-edge*.013)*.44);
        const damp=.115*Math.exp(-Math.pow((xx-256)/136,2))*Math.exp(-Math.abs(yy-346)*.006);
        ellipse(xx,yy,5+rand()*24,2+rand()*13,'rgba(148,151,150,A)',salt*rand()*.11);
        ellipse(xx,yy,4+rand()*17,4+rand()*9,'rgba(33,37,39,A)',damp*rand()*.4);
      }
      const PX=x=>(x+3.74)*512/7.48, PY=z=>(z-8.082)*448/5.94;
      // Dust and meltwater only under objects, along protected wall edges,
      // and at the uphill lip of the drain where water actually collects.
      for(const [x,z,rx,rz,k] of [[-3.42,11.16,.41,.94,.45],[3.28,10.52,.53,.63,.61],
        [2.581,11.74,.23,.21,.56],[2.58,12.93,.23,.22,.59],[2.58,9.69,.23,.20,.51]]){
        for(let i=0;i<24;i++){
          const sx=x+(rand()-.5)*rx*.86,sz=z+(rand()-.5)*rz*1.08;
          ellipse(PX(sx),PY(sz),PX(rx)-PX(0),PY(rz)-PY(0),'rgba(47,49,48,A)',(.041+.043*rand())*k);
        }
      }
      for(let s of [-1,1])for(let i=0;i<93;i++){
        const u=(.04+.39*rand()**2), z=8.1+rand()*5.83, x=s*(3.7-u);
        ellipse(PX(x),PY(z),4+rand()*17,3+rand()*16,'rgba(67,63,56,A)',(.015+.078*rand())*(1-u*1.38));
        if(i%6===0)ellipse(PX(x-.02),PY(z),2+rand()*5,1+rand()*4,'rgba(166,162,148,A)',.19+rand()*.11);
      }
      for(let i=0;i<172;i++){
        const x=(rand()-.5)*6.25,z=13.61+(rand()-.5)*.81;
        const near=1.-Math.min(1,Math.abs(z-13.45)*3.7);
        const track=Math.exp(-Math.pow((Math.abs(x)-1.15)*1.34,2));
        ellipse(PX(x),PY(z),3+rand()*11,2+rand()*4,'rgba(43,48,50,A)',near*(.028+.138*track)*rand());
        if(i%3===0)ellipse(PX(x),PY(z+.07),2.6+rand()*4.9,2+rand()*4.8,'rgba(159,160,152,A)',near*(.12+.18*track)*rand());
      }
      let left=-1;
      for(let y=426;y>76;y-=25+rand()*8){
        left*=-1;const x=307+left*8+(rand()-.5)*12,fade=.4+(y/448)*.44;
        q.save();q.translate(x,y);q.rotate(left*.039+(rand()-.5)*.15);
        q.fillStyle='rgba(45,47,45,'+fade*.31+')';
        q.beginPath();q.roundRect(-2.4,-8.8,5.7,5.94,1.08);q.fill();
        q.beginPath();q.roundRect(-3.91,1,7.71,11.44,2.9);q.fill();
        q.globalCompositeOperation='destination-out';
        q.fillStyle='rgba(0,0,0,.44)';
        for(let k=0;k<4;k++){
          q.fillRect(-3.45,2.8+k*2.08,7.27,.64);
          q.fillRect(-.34,2.4+k*2.15,.71,1.78);
        }
        q.globalCompositeOperation='source-over';
        q.beginPath();
        q.restore();
      }
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
      const dirt=new T.Mesh(new T.PlaneGeometry(7.48,5.94),new T.MeshStandardMaterial({map:tex,color:0xffffff,transparent:true,roughness:.39,metalness:.06,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
      dirt.name='interior: thaw trail and bootprint rub';dirt.rotation.x=-Math.PI/2;dirt.position.set(0,10.017,11.052);
      dirt.receiveShadow=true;vestibule.add(dirt);
    }
  }
  // Painted wheel guide and glass bead escape line. The reserved central lane remains empty.
  const cuts=[...LOCK_JOINTS.map(z=>[z,STEEL.lockWidth*.5+STEEL.splay+.004]),
              ...DRAINS.map(({z})=>[z,DRAIN.width*.5+DRAIN.clearance])].sort((a,b)=>a[0]-b[0]);
  // The compact grating has fewer bars, not different paint registration.
  seed=2888605983;
  for(let s of [-1,1])for(let j=0;j<8;j++){
    const z=8.81+j*.60, x=s*(1.86+(rand()-.5)*.013);
    // One tint per original dash: masking a drain must not re-randomise
    // anything further along the route. Both ends are bedded on the slab.
    const len=.521+rand()*.030, pigment=tint(j<3?0x9c8863:0x9b8a6b,.13);
    const last=z+len*.5;
    let start=z-len*.5;
    const brush=end=>{if(end>start+.008)box(x,10.0159,(start+end)*.5,.059,.0018,end-start,pigment)};
    for(const [centre,r] of cuts){
      if(centre-r>=last)break;
      if(centre+r<=start)continue;
      brush(centre-r);start=centre+r;
    }
    brush(last);
  }
  {
    const {dx,y,z,depth,tilt,w,h}=BORE_PLATE;
    for(const xx of [-dx,dx])box(xx,14.476,z-.045,.101,.048,.147,slate);
    plate(0,0,y,z,w,h,0,tilt,'paint',depth);
  }
  assembly=true;
  // West side: cold exchange pocket. Original seat and boot stand are backed by a cast curb.
  {
    const x=-3.39,z=11.16;
    block(x,z,.71,1.74,10,.55);
    contact(x,z,.71,1.77,10,.193);
    // A single recess behind the slats leaves room for the vertical rib.
    box(-3.320,10.105,z,.570,.18,1.77,bush);
    box(-3.264,10.208,z,.434,.026,1.64,rubber);
    for(let i=0;i<18;i++)box(-3.264,10.2255,z-.766+i*.088,.42,.009,.033,zinc);
    for(const a of [-1,1]){
      const q=z+a*.767;
      box(-3.578,10.310,z+a*.767,.052,.230,.113,iron);
      box(-3.424,10.434,q,.360,.018,.116,slate);
    }
    box(-3.370,10.489,z,.47,.092,1.78,grey);
    for(let i=0;i<4;i++)box(-3.514+i*.096,10.5485,z,.089,.027,1.74,putty,0,0,0,.096);
    // Keep the whole card within the cast bay. The mullion at 11.93
    // used to hide the middle line of the operating instructions.
    box(-3.671,11.29,10.979,.023,.61,1.62,iron);
    plate(4,-3.621,11.28,10.979,.63,.378,Math.PI/2);
    box(-3.6755,12.89,13.129,.018,.242,.776,iron);
    plate(7,-3.628,12.89,13.129,.72,.201,Math.PI/2);
    for(let i=0;i<3;i++){
      const k=10.46+i*.519;
      box(-3.6635,11.661,k,.042,.117,.087,slate);
      rod([-3.6425,11.665,k],[-3.579,11.665,k],.026,zinc);
      rod([-3.579,11.665,k],[-3.551,11.724,k],.024,zinc);
    }
    box(-3.559,10.049,12.216,.092,.068,.090,iron);
    box(-3.612,11.824,9.074,.145,.127,.142,slate);
    chase([
      [[-3.559,10.083,12.216],[-3.559,11.716,12.216]],
      [[-3.559,11.716,12.216],[-3.559,11.824,12.216],[-3.559,11.824,12.108]],
      [[-3.559,11.824,12.108],[-3.559,11.824,9.145]]
    ],.020);
    for(const q of [9.532,10.814,11.682])box(-3.63175,11.824,q,.1055,.042,.038,zinc);
  }
  // East side: badge verification console and compact shutter controller. Its lamp follows the single gate state.
  // Four gate indicators and the down-facing reader lens share a draw
  // and keep their real envelope. Indicators have no artificial point light.
  const lights=new T.InstancedMesh(stock,new T.MeshBasicMaterial({color:0xffffff,fog:false}),5);
  lights.name='interior: shutter indicators and task lens';
  const lampColour=new T.Color();
  function lens(i,x,y,z,w,h,d,angle=0){
    o.position.set(x,y,z);o.rotation.set(0,0,angle,'YXZ');o.scale.set(w,h,d);
    o.updateMatrix();lights.setMatrixAt(i,o.matrix);
  }
  function glow(i,colour,k){lights.setColorAt(i,lampColour.setHex(colour).multiplyScalar(k))}
  vestibule.add(lights);
  {
    const x=3.234,z=10.519;
    block(x,z,.82,1.12,10,1.37);
    contact(x,z,.508,1.002,10,.14);
    // Folded pedestal, floor flange and sloped neck bear on the true
    // seats instead of running a stand through a larger door-sized box.
    box(x,10.039,z,.50,.048,1.002,slate);
    box(x,10.08625,z,.421,.0465,.912,iron);
    box(x,10.16,z,.476,.101,.98,iron);
    box(x,10.524,z,.46,.627,.924,putty,0,0,0,.06,formed);
    box(x-.246,10.524,z,.032,.574,.846,grey);
    box(x-.287,10.472,z,.05,.066,.223,rubber);
    for(const k of [-1,1]){
      const q=z+k*.379;
      for(const y of [10.28,10.765])box(x-.276,y,q,.028,.039,.046,0x666463);
      box(x-.2755,10.608,q,.027,.103,.053,zinc);
      box(x-.2975,10.608,q,.017,.019,.041,iron);
    }
    for(let i=0;i<8;i++)box(x-.271,10.345,z-.213+i*.036,.018,.032,.024,0x666863);
    box(x-.215,10.905,z-.213,.016,.030,.167,0x9d9180);
    // Fascia, keycaps and jewel lenses all use the sloped top's local
    // frame. Independent world heights buried half the keys in its skin.
    const a=-.12,ca=Math.cos(a),sa=Math.sin(a);
    const deck=(u,v,s)=>[x-.034+ca*u-sa*v,11.217+sa*u+ca*v,z+s];
    const key=(u,v,t,w,h,d,col)=>box(...deck(u,v,t),w,h,d,col,0,0,a);
    const neck=formed.clone(),pos=neck.getAttribute('position'),bottom=10.8375;
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i)*.414,height=11.217+(sa*(u+.034)-.148)/ca;
      pos.setXYZ(i,u,(height-bottom)*(pos.getY(i)+.5),pos.getZ(i)*.884);
    }
    neck.computeVertexNormals();
    box(x,bottom,z,1,1,1,slate,0,0,0,.07,neck);
    key(0,-.1265,0,.68,.043,1.05,zinc);
    box(...deck(0,0,0),.66,.21,1.015,0x545859,0,0,a,.06,formed);
    key(-.340,0,0,.020,.145,.925,iron);
    plate(3,...deck(-.365,-.002,-.21),.325,.097,-Math.PI/2,a,'panel',.015);
    for(let i=0;i<3;i++){
      const t=.047+i*.105;
      key(-.359,.004,t,.018,.056,.080,cave);
      lens(i,...deck(-.376,.004,t),.016,.029,.053,a);
    }
    for(const side of [-1,1]){
      key(.083,.1275,side*.423,.337,.045,.039,putty);
      for(let i=0;i<3;i++)key(-.075+i*.144,.115,side*.371,.038,.020,.031,iron);
    }
    for(let i=0;i<6;i++)key(-.215+i*.047,.112,.211,.029,.014,.057,0x85847a);

    // Mount the badge reader on the actual +X wall coating, 3.6825 m.
    const zz=12.424;
    box(3.618,11.196,zz,.129,.482,.294,cave,0,0,0,.055,formed);
    box(3.5415,11.196,zz,.024,.405,.25,putty);
    box(3.522,11.243,zz,.015,.18,.181,0x35413b);
    box(3.5255,11.363,zz,.008,.034,.084,iron);
    lens(3,3.5195,11.363,zz,.004,.018,.058);
    box(3.522,11.12,zz,.015,.026,.12,iron);

    // The reader has its own modest work light. Put an opal lens 1 mm
    // above its irradiance origin. Keep both forward of the bezel so
    // the source illuminates the face and is not inside its own trim.
    box(3.617,11.567,zz,.041,.260,.040,pipeColor);
    box(3.54325,11.767,zz,.2825,.072,.318,slate);
    for(const side of [-1,1])box(3.461,11.714,zz+side*.112,.106,.034,.022,iron);
    box(3.617,11.714,zz,.060,.034,.086,iron);
    lens(4,3.462,11.721,zz,.092,.020,.164);
    glow(4,0xffd6a5,.76);
    ctx.addInteriorFixture?.({zone:'vestibule',x:3.462,y:11.710,z:zz,w:.164,axis:'z',
      radius:1.42,strength:.245,soft:.12,color:0xffbd7e,dir:[.13,-.99,0]});
    // Rise in the gap behind the service lines. Step away from the wall
    // only above them so the central mullion is clear in the crossing.
    box(3.6315,11.516,10.49,.106,.113,.134,iron);
    chase([
      [[3.617,11.803,zz],[3.617,12.471,zz]],
      [[3.617,12.471,zz],[3.617,12.565,zz],[3.617,12.565,12.330]],
      [[3.617,12.565,12.330],[3.617,12.565,12.225],[3.573,12.565,12.216],[3.573,12.565,12.105]],
      [[3.573,12.565,12.105],[3.573,12.565,10.821]],
      [[3.573,12.565,10.821],[3.573,12.565,10.713],[3.617,12.565,10.697],[3.617,12.565,10.584]],
      [[3.617,12.565,10.584],[3.617,12.565,10.490],[3.617,12.471,10.490]],
      [[3.617,12.471,10.490],[3.617,11.5725,10.490]]
    ],.013);
    for(const q of [10.901,11.332,11.817])box(3.63525,12.565,q,.0985,.029,.039,zinc);
    // One fold-down cabinet and paper instruction sign, attached to the cast wall.
    box(3.64325,11.648,9.451,.0785,.812,.613,slate);
    box(3.593,11.648,9.451,.022,.757,.557,0x65635f);
    for(const off of [-.184,.184])box(3.5585,11.648,9.441+off,.047,.063,.114,rubber);
    for(const off of [-.201,.201])box(3.5725,11.927,9.441+off,.019,.023,.023,iron);
    box(3.5745,11.393,9.381,.015,.092,.25,0x7c7062);
    box(3.548,11.719,9.608,.024,.231,.037,zinc);
    for(const dy of [-.096,.096])box(3.571,11.719+dy,9.608,.022,.037,.037,zinc);
    plate(2,3.646,12.876,9.474,.56,.204,-Math.PI/2);
    const guardPost=(u,v)=>{
      const a=Math.PI/4;
      box(u,10.041,v,.219,.052,.215,iron,a);
      box(u,10.4025,v,.141,.671,.141,ochre,a,0,0,.085,formed);
      box(u,10.79,v,.162,.104,.155,cave,a);
      box(u,10.867,v,.141,.050,.141,ochre,a);
      box(u,10.9015,v,.147,.019,.147,zinc,a);
    };
    for(const zz of [12.93,9.69]){
      const xx=2.58;
      guardPost(xx,zz);
      block(xx,zz,.228,.228,10,.915);
      contact(xx,zz,.205,.205,10,.06);
    }
    rod([2.581,10.66,12.864],[2.581,10.66,11.806],.062,ochre);
    rod([2.581,10.25,12.864],[2.581,10.25,11.806],.049,iron);
    block(2.581,12.335,.085,1.19,10.20,.5);
    guardPost(2.581,11.74);
    block(2.581,11.74,.228,.228,10,.915);
    contact(2.581,11.74,.205,.205,10,.063);
  }
  assembly=false;
  weldFurniture(vestibule);
  function weldFurniture(group){
    const finishes=new Map([
      [zinc,[.55,.46]],[iron,[.31,.61]],[cave,[.12,.7]],
      [putty,[.075,.63]],[bush,[.23,.63]],[rubber,[.01,.91]],
      [0x9d886e,[.47,.38]],[0x35413b,[.045,.31]],[ochre,[.08,.67]],[pipeColor,[.15,.65]]
    ]);
    let count=0;
    for(const [g] of metalwork)count+=g.index?.count??g.attributes.position.count;
    const p=new Float32Array(3*count),n=new Float32Array(3*count);
    const c=new Float32Array(3*count),u=new Float32Array(2*count);
    const nm=new T.Matrix3(),vertex=new T.Vector3();
    let j=0;
    for(const [g,m,tint,palette] of metalwork){
      const a=g.attributes,total=g.index?.count??a.position.count;
      const finish=finishes.get(palette)??[.145,.73];
      nm.getNormalMatrix(m);
      for(let i=0;i<total;i++,j++){
        const k=g.index?g.index.getX(i):i;
        vertex.fromBufferAttribute(a.position,k).applyMatrix4(m).toArray(p,3*j);
        vertex.fromBufferAttribute(a.normal,k).applyNormalMatrix(nm).toArray(n,3*j);
        tint.toArray(c,3*j);
        u.set(finish,2*j);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(p,3));
    g.setAttribute('normal',new T.BufferAttribute(n,3));
    g.setAttribute('color',new T.BufferAttribute(c,3));
    g.setAttribute('uv',new T.BufferAttribute(u,2));
    const finish=enamel.clone();
    finish.vertexColors=true;
    if(!ctx.renderer?.isSoftwareRenderer){
      finish.customProgramCacheKey=()=> 'interior-enamel-furniture-01';
      finish.onBeforeCompile=shader=>{
        enamel.onBeforeCompile(shader,null,true);
        shader.vertexShader='varying vec2 serviceFinish;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\nserviceFinish=uv;');
        shader.fragmentShader='varying vec2 serviceFinish;\n'+shader.fragmentShader.replace(
          '#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=serviceFinish.x;');
      };
    }
    const m=new T.Mesh(g,finish);
    m.name='Section / '+group.userData.interior+'/equipment';m.castShadow=m.receiveShadow=true;
    group.add(m);
    metalwork.length=0;
  }
  // At the exit of the bore, the wall sign directs traffic towards the WEST stair.
  plate(8,-4.73,12.07,7.8585,.91,.279,Math.PI);
  // WEST overlook: welded bars, kickplates and infill. Pickets used to
  // extend 30.5 mm below the deck yet miss the underside of the cap rail.
  zone=catwalk;
  assembly=true;
  function guard(a,b){
    // Keep the physical walk boundary exactly as before.
    block((a[0]+b[0])*.5,(a[1]+b[1])*.5,Math.abs(a[0]-b[0])+.08,Math.abs(a[1]-b[1])+.08,14.2,1.15);
    const [ax,az]=a,bx=Math.max(-9.251,b[0]),bz=b[1];
    const L=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/L,dz=(bz-az)/L;
    const angle=-Math.atan2(dz,dx),n=Math.ceil(L/1.20),bay=L/n;
    const pos=(u,y)=>[ax+dx*u,y,az+dz*u];
    for(let i=0;i<=n;i++){
      if(i===0&&az===-10.7)continue;
      const u=i*bay;
      box(...pos(u,14.226),.112,.052,.112,iron,angle);
      box(...pos(u,14.75675),.053,1.0095,.053,0x7f7466,angle);
      box(...pos(u,15.303),.080,.083,.080,zinc,angle);
      for(const s of [-1,1])box(...pos(u+s*.041,14.259),.014,.014,.019,zinc,angle);
    }
    for(let i=0;i<n;i++){
      const u=i*bay,mid=u+bay*.5;
      // The rail is actually interrupted at each fitting; its rubbed
      // segment occupies the same cylindrical section without an overlay.
      const cuts=[.040,bay*.31,bay*.68,bay-.040];
      for(let j=0;j<3;j++)rod(pos(u+cuts[j],15.303),pos(u+cuts[j+1],15.303),.068,j===1?0x9d886e:ochre);
      rod(pos(u+.0265,14.727),pos(u+bay-.0265,14.727),.034,iron);
      box(...pos(mid,14.293),bay-.112,.186,.041,slate,angle);
      const total=Math.floor(bay/(compact?.22:.132));
      for(let j=1;j<=total;j++){
        const k=u+(j/(total+1))*bay,c=j%5===0?zinc:slate;
        box(...pos(k,14.548),.012,.324,.014,c,angle);
        box(...pos(k,15.0065),.012,.525,.014,c,angle);
      }
    }
  }
  guard([-5.82,-6.73],[-5.82,-10.7]);
  guard([-5.82,-10.7],[-9.37,-10.7]);
  for(const y of [14.962,15.044])box(-6.19,y,-10.69075,.576,.041,.0045,zinc);
  plate(1,-6.19,15.003,-10.65,.58,.206,0,0,'panel');
  plate(6,-9.2705,15.56,-8.197,.59,.205,Math.PI/2);
  // Twin pointer repeater: sheet-metal side cheeks, bearing rails,
  // side handles outside the printed area, and a real top switch bank.
  {
    const z=-9.11;
    block(-9.04,z,.39,.838,14.2,1.02);
    for(const q of [-9.408,-8.919])box(-9.2725,14.8725,q,.073,.539,.066,iron);
    box(-9.082,14.666,z,.308,.338,.806,iron);
    box(-8.914,14.669,z,.028,.292,.748,slate);
    box(-8.892,14.722,z,.016,.044,.497,cave);
    for(const y of [14.554,14.79])for(const s of [-1,1])
      box(-8.894,y,z+s*.326,.012,.018,.018,zinc);
    const slope=Math.atan2(.110,.374),ca=Math.cos(slope),sa=Math.sin(slope);
    const cheek=new T.Shape();
    cheek.moveTo(-.154,-.187);cheek.lineTo(.154,-.187);cheek.lineTo(.044,.187);cheek.lineTo(-.154,.187);cheek.closePath();
    const shell=new T.ExtrudeGeometry(cheek,{depth:.806,bevelEnabled:false,steps:1});
    box(-9.082,15.022,z-.403,1,1,1,slate,0,0,0,.045,shell);
    const face=(u,v,w)=>[-8.983+ca*u-sa*v,15.022+sa*u+ca*v,z+w];
    const trim=(u,v,w,a,b,d,c)=>box(...face(u,v,w),a,b,d,c,0,0,slope);
    plate(5,...face(.030,.005,0),.556,.216,Math.PI/2,-slope,'panel',.030);
    for(const s of [-1,1]){
      trim(.017,.005,s*.307,.034,.253,.022,zinc);
      trim(.017,.005+s*.138,0,.034,.020,.636,iron);
      trim(.075,.005,s*.357,.026,.196,.026,zinc);
      for(const side of [-1,1])trim(.031,.005+side*.084,s*.357,.062,.024,.026,iron);
    }
    box(-9.131,15.218,z,.126,.018,.409,cave);
    for(let i=-2;i<=2;i++)box(-9.131,15.239,z+i*.069,.067,.024,.040,i===-2?0x976c4d:putty);
    for(const s of [-1,1]){
      const q=z+s*.305;
      box(-9.177,14.221,q,.094,.042,.094,iron);
      rod([-9.177,14.242,q],[-9.177,14.451,q],s>0?.041:.054,s>0?rust:pipeColor);
      rod([-9.177,14.451,q],[-9.177,14.497,q],.082,zinc);
    }
  }
  assembly=false;
  weldFurniture(catwalk);

  for(const [group,batches] of M)for(const [geometry,list] of batches){
    const m=new T.InstancedMesh(geometry,enamel,list.length); 
    m.name='interior: metal furniture';m.castShadow=m.receiveShadow=true;
    list.forEach(([mx,c],i)=>{m.setMatrixAt(i,mx);m.setColorAt(i,c)});
    m.computeBoundingSphere();group.add(m);
  }
  lights.computeBoundingSphere();
  const witness=addGateWitness(ctx);
  let last=-1;
  function update(dt,t){
    witness?.();
    const p=ctx.gateState?.progress??0, target=ctx.gateState?.target??0;
    const open=target>.5&&p>=.96,shut=target<=.5&&p<.04;
    const active=!open&&!shut,mode=open?2:active?1:0;
    if(mode===last&&(!active||ctx.reducedMotion))return;
    last=mode;
    const k=ctx.reducedMotion?.77:.77+.038*Math.sin((t||0)*4.2);
    glow(0,0xd77b5c,shut?.81:.063);
    glow(1,0xeab76b,active?k:.048);
    glow(2,0x87c0a4,open?.93:.072);
    glow(3,active?0xe4a058:open?0x91d1b2:0xd4ac79,active?.67:open?.87:.33);
    lights.instanceColor.needsUpdate=true;
  }
  update(0,0);
  return {update};
}
