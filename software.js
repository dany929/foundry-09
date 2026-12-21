// Small offline fallback for browsers without WebGL2. It rasterises the same Three.js
// scene graph, with an independent depth buffer, static sun map and camera clipping.
// The normal path is always WebGL. The CPU path favours a responsive moving camera.
export default function makeSoftware(canvas,T) {
  const g=canvas.getContext('2d',{alpha:false,desynchronized:true});
  const SS=1536,shadowDepth=new Float32Array(SS*SS);
  const sun=new T.OrthographicCamera(-165,165,139,-139,52,504);
  const lightDir = new T.Vector3(.64,.72,.335).normalize();
  sun.position.copy(lightDir).multiplyScalar(295);sun.position.y+=25;sun.lookAt(0,25,0);sun.updateMatrixWorld();
  const lightM=new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
  const inv=new T.Matrix4(),sunFromCamera=new T.Matrix4(),pv=new T.Matrix4(),prev=new T.Matrix4();
  const clip=new Float64Array(12);
  const gamma=new Uint8ClampedArray(8192);
  for(let i=0;i<gamma.length;i++)gamma[i]=Math.round(255*Math.max(0,1.055*(i/4096)**(1/2.4)-.055));
  const enc=x=>gamma[Math.max(0,Math.min(8191,(x*4096)|0))];
  const pack=(r,g,b)=>enc(r)|(enc(g)<<8)|(enc(b)<<16)|0xff000000;
  let w=1,h=1,W=1,H=1,depth,lit,dark,bmp,out,staticParts=[],roadImage=null;
  let lastMotion=-100,needs=true,touched=true,density=1,sunPass=false;
  const renderer={
    isSoftwareRenderer:true,
    shadowMap:{needsUpdate:true},capabilities:{maxTextureSize:2048},getContext:()=>null,
    setSize(x,y){W=x;H=y;needs=true;touched=true;},setPixelRatio(x){density=x;needs=true;},
    getPixelRatio:()=>density,getSize:q=>q.set(W,H),render,dispose(){staticParts=[]},
    info:{render:{triangles:0,calls:0}}
  };
  function resize(bound){
    const factor=Math.min(1.5,density,Math.sqrt(bound/(W*H))),tw=Math.round(W*factor),th=Math.round(H*factor);
    if(tw===w&&th===h&&bmp)return;
    canvas.width=w=tw;canvas.height=h=th;
    bmp=g.createImageData(w,h);out=new Uint32Array(bmp.data.buffer);
    lit=new Int32Array(w*h);dark=new Int32Array(w*h);depth=new Float32Array(w*h);
  }
  // Flatten each static draw into world space once. Non-indexed meshes share the
  // same raster path as instanced façades, glazing and prefabricated slabs.
  function gather(scene){
    staticParts=[];roadImage=null;
    scene.updateMatrixWorld(true);
    let triCount=0;
    const worldMat=new T.Matrix4(),tmp=new T.Matrix4(),rgb=new T.Color(),pt=new T.Vector3();
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh || mesh.isSkinnedMesh || !mesh.geometry?.attributes?.position)return;
      const m=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
      if(!m||!m.visible||m.opacity<.45||m.isShaderMaterial||/sky|cloud|небо/i.test(mesh.name))return;
      const a=mesh.geometry.attributes, pos=a.position,colors=a.color,idx=mesh.geometry.index,ind=idx?.array;
      const count=mesh.isInstancedMesh?mesh.count:1,nv=pos.count,nt=Math.floor((ind?.length||nv)/3);
      if(!count||!nt)return;
      const verts=new Float32Array(count*nv*3), order=new Uint32Array(count*nt*3);
      const xyzw=new Float32Array(nv*count*4);
      const tint=new Int32Array(count*nt*3);
      if(m.map?.image?.width && mesh.geometry.type==='PlaneGeometry'&&mesh.geometry.parameters.width>=300) {
        const img=m.map.image;
        const s=document.createElement('canvas');s.width=img.width;s.height=img.height;
        const sc=s.getContext('2d');sc.drawImage(img,0,0);
        roadImage={raw:sc.getImageData(0,0,s.width,s.height).data,sz:s.width,span:mesh.geometry.parameters.width};
      }
      const road=!!m.map && mesh.geometry.type==='PlaneGeometry'&&mesh.geometry.parameters.width>=300;
      for(let k=0;k<count;k++) {
        if(mesh.isInstancedMesh){
          mesh.getMatrixAt(k,tmp);worldMat.multiplyMatrices(mesh.matrixWorld,tmp);
          if(mesh.instanceColor){mesh.getColorAt(k,rgb);if(m.color)rgb.multiply(m.color)}
          else rgb.copy(m.color);
        }else {worldMat.copy(mesh.matrixWorld);rgb.copy(m.color||new T.Color(0xbcbfc2))}
        for(let j=0;j<nv;j++)pt.fromBufferAttribute(pos,j).applyMatrix4(worldMat).toArray(verts,3*(k*nv+j));
        for(let ti=0;ti<nt;ti++){
          const t=ti*3, id=(k*nt+ti)*3;
          const ia=ind?ind[t]:t,ib=ind?ind[t+1]:t+1,ic=ind?ind[t+2]:t+2;
          const A=(order[id]=k*nv+ia)*3,B=(order[id+1]=k*nv+ib)*3,C=(order[id+2]=k*nv+ic)*3;
          const ux=verts[B]-verts[A],uy=verts[B+1]-verts[A+1],uz=verts[B+2]-verts[A+2],
                vx=verts[C]-verts[A],vy=verts[C+1]-verts[A+1],vz=verts[C+2]-verts[A+2];
          const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
          const invlen=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
          let r=rgb.r,b=rgb.b,g=rgb.g;
          if(colors&&m.vertexColors){r*=(colors.getX(ia)+colors.getX(ib)+colors.getX(ic))/3;g*=(colors.getY(ia)+colors.getY(ib)+colors.getY(ic))/3;b*=(colors.getZ(ia)+colors.getZ(ib)+colors.getZ(ic))/3}
          let ambient=.333+.085*ny*invlen;
          let sunAmount=(nx*lightDir.x+ny*lightDir.y+nz*lightDir.z)*invlen*.91;
          if(m.isMeshBasicMaterial){ambient=1;sunAmount=0}
          const direct=Math.max(sunAmount,0),backlit=Math.max(-sunAmount,0);
          const er=(m.emissive?.r||0)*(m.emissiveIntensity||0),eg=(m.emissive?.g||0)*(m.emissiveIntensity||0),eb=(m.emissive?.b||0)*(m.emissiveIntensity||0);
          const rr=r*ambient*.87+er,gg=g*ambient*.98+eg,bb=b*ambient*1.14+eb;
          tint[id]=road ? 0 : pack(rr+r*direct,gg+g*direct*.91,bb+b*direct*.80);
          tint[id+1]=road ? 0 : pack(rr,gg,bb);
          tint[id+2]=road ? 0 : pack(rr+r*backlit,gg+g*backlit*.91,bb+b*backlit*.80);
        }
      }
      triCount+=count*nt;
      staticParts.push({verts,order,xyzw,tint,cast:mesh.castShadow,receive:mesh.receiveShadow,side:m.side});
    });
    renderer.info.render.triangles=triCount;renderer.info.render.calls=staticParts.length;
    shadowDepth.fill(0);sunPass=true;
    for(const part of staticParts)if(part.cast)draw(part,lightM.elements,SS,SS,false);
    sunPass=false;
  }
  // Depth is inverse distance in perspective and 1-z01 for the reference view.
  function draw(part,M,width,height,perspective){
    const {verts:V,order:I,xyzw:C,tint:K,receive,side}=part;
    for(let a=0,i=0;a<V.length;a+=3,i+=4){
      const x=V[a],y=V[a+1],z=V[a+2];
      const cx=M[0]*x+M[4]*y+M[8]*z+M[12],cy=M[1]*x+M[5]*y+M[9]*z+M[13];
      const d=perspective?M[3]*x+M[7]*y+M[11]*z+M[15]:1,invd=1/d;
      C[i]=(cx*invd+1)*width*.5;C[i+1]=(1-cy*invd)*height*.5;
      C[i+2]=perspective?invd:(1-(M[2]*x+M[6]*y+M[10]*z+M[14]))*.5;C[i+3]=d;
    }
    for(let id=0;id<I.length;id+=3){
      const a=I[id]*4,b=I[id+1]*4,c=I[id+2]*4;
      if(perspective&&(C[a+3]<.09 || C[b+3]<.09 || C[c+3]<.09)){
        if(C[a+3]<.09&&C[b+3]<.09&&C[c+3]<.09)continue;
        // Clip the few boundary faces intersecting the near plane.
        let n=0,last=c;
        for(let k=0;k<3;k++){
          const j=(k===0?a:k===1?b:c),d=C[j+3],p=C[last+3];
          if((p<.09)!==(d<.09)){
            const f=(.09-p)/(d-p);
            clip[n++]=(C[last]*p*(1-f)+C[j]*d*f)/.09;
            clip[n++]=(C[last+1]*p*(1-f)+C[j+1]*d*f)/.09;
            clip[n++]=1/.09;
          }
          if(d>=.09){clip[n++]=C[j];clip[n++]=C[j+1];clip[n++]=C[j+2]}
          last=j;
        }
        for(let j=6;j<n;j+=3)raster(clip,0,j-3,j,width,height,K,id,receive,side);
      }else raster(C,a,b,c,width,height,K,id,receive,side);
    }
  }
  function raster(C,a,b,c,width,height,K,id,receive,side){
    const x=C[a],y=C[a+1],bx=C[b],by=C[b+1],cx=C[c],cy=C[c+1];
    const minX=Math.max(0,Math.ceil(Math.min(x,bx,cx)-.5)),maxX=Math.min(width-1,Math.floor(Math.max(x,bx,cx)-.5));
    if(minX>maxX)return;
    const minY=Math.max(0,Math.ceil(Math.min(y,by,cy)-.5)),maxY=Math.min(height-1,Math.floor(Math.max(y,by,cy)-.5));
    if(minY>maxY)return;
    const ux=bx-x,uy=by-y,vx=cx-x,vy=cy-y,area=ux*vy-uy*vx;
    if((!sunPass&&((area>0&&side===0)||(area<0&&side===1)))||Math.abs(area)<.00001)return;
    const iA=1/area,xx=minX+.5-x,yy=minY+.5-y;
    const da=(vy*xx-vx*yy)*iA,db=(ux*yy-uy*xx)*iA;
    const dax=vy*iA,dbx=-uy*iA,day=-vx*iA,dby=ux*iA;
    const base=C[a+2],du=C[b+2]-base,dv=C[c+2]-base;
    const zbuf=sunPass?shadowDepth:depth,albedo=K[id+(area>0?2:0)],shade=receive?K[id+1]:albedo;
    for(let k=minY;k<=maxY;k++){
      let u=da+day*(k-minY),v=db+dby*(k-minY),ptr=k*width+minX;
      for(let i=minX;i<=maxX;i++,ptr++,u+=dax,v+=dbx){
        if(u<-.000001||v<-.000001||u+v>1.000001)continue;
        const z=base+u*du+v*dv;
        if(z>zbuf[ptr]){
          zbuf[ptr]=z;
          if(!sunPass){lit[ptr]=albedo;dark[ptr]=shade}
        }
      }
    }
  }
  function finish(camera,scene,moving){
    const perspective=camera.isPerspectiveCamera;
    inv.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    sunFromCamera.multiplyMatrices(lightM,inv);
    const S=sunFromCamera.elements,F=inv.elements,P=camera.projectionMatrix.elements;
    const far=camera.far,near=camera.near,n=scene.fog?.near??10,f=scene.fog?.far??340;
    for(let j=0,i=0;j<h;j++){
      const Y=1-2*(j+.5)/h,skyAmt=Math.max(0,Math.min(1,Y*.6+(perspective?camera.rotation.x:0)));
      const sky=(205-68*skyAmt|0)|((212-48*skyAmt|0)<<8)|((222-31*skyAmt|0)<<16)|0xff000000;
      for(let k=0;k<w;k++,i++){
        const D=depth[i];if(!D){out[i]=sky;continue}
        const X=2*(k+.5)/w-1,dist=perspective?1/D:far-D*(far-near);
        const Z=perspective?-P[10]+P[14]*D:1-2*D,cw=perspective?dist:1;
        const sx=((S[0]*X+S[4]*Y+S[8]*Z+S[12])*cw+1)*SS*.5,sy=(1-(S[1]*X+S[5]*Y+S[9]*Z+S[13])*cw)*SS*.5;
        const sd=(1-(S[2]*X+S[6]*Y+S[10]*Z+S[14])*cw)*.5+.00045;
        let sh=0;
        if(sx>1&&sy>1&&sx<SS-1&&sy<SS-1){
          if(moving)sh=+(shadowDepth[(sy|0)*SS+(sx|0)]>sd);
          else {
            const jx=(sx-.5)|0,jy=(sy-.5)|0,idx=jy*SS+jx,fx=sx-jx-.5,fy=sy-jy-.5;
            sh=(1-fy)*((1-fx)*(shadowDepth[idx]>sd)+fx*(shadowDepth[idx+1]>sd))+
                     fy*((1-fx)*(shadowDepth[idx+SS]>sd)+fx*(shadowDepth[idx+1+SS]>sd));
          }
        }
        let r,g,b;
        if(lit[i]===0&&roadImage){
          const {raw,sz,span}=roadImage;
          const u=((F[0]*X+F[4]*Y+F[8]*Z+F[12])*cw/span+.5)*sz;
          const v=((F[2]*X+F[6]*Y+F[10]*Z+F[14])*cw/span+.5)*sz;
          const pi=4*((v|0)*sz+(u|0));
          r=(raw[pi]??211)*(.997-.37*sh);g=(raw[pi+1]??216)*(1-.32*sh);b=(raw[pi+2]??225)*(1-.25*sh);
        }else{
          const L=lit[i],A=dark[i];
          r=(L&255)*(1-sh)+(A&255)*sh;g=((L>>8)&255)*(1-sh)+((A>>8)&255)*sh;b=((L>>16)&255)*(1-sh)+((A>>16)&255)*sh;
        }
        let fog=Math.max(0,Math.min(1,(dist-n)/(f-n)));fog=fog*fog*(3-2*fog);
        out[i]=(r+(205-r)*fog|0)|((g+(212-g)*fog|0)<<8)|((b+(222-b)*fog|0)<<16)|0xff000000;
      }
    }
    g.putImageData(bmp,0,0);
  }
  function render(scene,camera){
    const now=performance.now();pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(renderer.shadowMap.needsUpdate){gather(scene);renderer.shadowMap.needsUpdate=false;needs=true}
    if(!prev.equals(pv)){prev.copy(pv);lastMotion=now;needs=true}
    const moving=now-lastMotion<180;
    if(!needs && !(touched && !moving))return;
    touched=moving;needs=false;
    resize(moving?260000:2050000);
    depth.fill(0);
    for(const part of staticParts)draw(part,pv.elements,w,h,!!camera.isPerspectiveCamera);
    finish(camera,scene,moving);
  }
  return renderer;
}
