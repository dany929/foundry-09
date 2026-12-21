// Sub-voxel shadow response, tied to the real static receivers. No substitute
// for the dynamic shutter, no screen masks, and no additional render pass.
import {unpackReceiverPlanes} from './room-layout.js';
import {roomMeta as M, roomZ} from './room-transfer-data.js';
import {receiverID} from './room-transfer-key.js';
export function createRoomTransfer(ctx) {
 const {THREE:T}=ctx;
 let enabled=false,pending,status='unloaded',claimed=0;
 const placeholder=new T.DataTexture(new Uint8Array([0,0]),1,1,T.RGFormat);
 placeholder.needsUpdate=true;
 const weight={value:0},map={value:placeholder},batch=[];
 const uniforms={uF09LocalTransfer:map,uF09TransferWeight:weight};
 function add(mesh) {
   if(!mesh?.isMesh||!mesh.geometry?.attributes?.position)return;
   const g=mesh.geometry,id=receiverID(mesh), span=id?M.views[id]:null;
   if(ctx.compact||ctx.allowBakedGI===false||!span||(g.index?.count??g.attributes.position.count)!==span[1]){
     // Assign a shared small zero stream for uncharted geometry rather than
     // relying on mutable generic attribute values from a different VAO.
     if(!g.attributes.f09LocalUV)g.setAttribute('f09LocalUV',new T.BufferAttribute(new Uint8Array(2*g.attributes.position.count),2,true));
     return;
   }
   // A unique corner on opposite sides of each crease. Positions, normals,
   // materials, draw count, contacts and colliders are all unmodified.
   const geom=g.index?g.toNonIndexed():g;
   const uv=new T.BufferAttribute(new Uint16Array(span[1]*2),2,true);
   geom.setAttribute('f09LocalUV',uv);mesh.geometry=geom;
   batch.push({span,uv});claimed++;
 }
 function decode(){
  if(pending||status!=='unloaded')return;
  if(typeof DecompressionStream!=='function'||typeof Blob!=='function'||typeof atob!=='function'){status='fallback';return;}
  const tag='foundry09://subvoxel-receiver-transfer';
  status='decoding';T.DefaultLoadingManager.itemStart(tag);
  pending=(async()=>{
   try{
     const bytes=atob(roomZ),zipped=new Uint8Array(bytes.length);
     for(let i=0;i<bytes.length;i++)zipped[i]=bytes.charCodeAt(i);
     const payload=await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
     if(payload.byteLength!==4*M.verts+2*M.w*M.h)throw Error('Transfer length');
     const raw=M.planes===1?unpackReceiverPlanes(payload,M.verts):payload;
     const uv=new Uint16Array(raw,0,M.verts*2);
     const rg=new Uint8Array(raw,M.verts*4);
     // Invert the lossless per-channel median edge predictor.
     const pitch=M.w*2;
     for(let row=1;row<M.h;row++){
       const end=(row+1)*pitch;
       for(let k=row*pitch+2;k<end;k++){
         const a=rg[k-2],b=rg[k-pitch],c=rg[k-pitch-2];
         rg[k]+=Math.min(Math.max(a,b),Math.max(Math.min(a,b),a+b-c));
       }
     }
     const texture=new T.DataTexture(rg,M.w,M.h,T.RGFormat,T.UnsignedByteType);
     texture.name='Foundry 09 / static receiver visibility and key';
     texture.colorSpace=T.NoColorSpace;
     texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
     for(const {span,uv:attr} of batch){
       attr.array.set(uv.subarray(2*span[0],2*(span[0]+span[1])));
       attr.needsUpdate=true;
     }
     map.value=texture;status='ready';
   }catch(e){status='fallback';console.warn('Room: using base irradiance',e?.message);}
   finally{T.DefaultLoadingManager.itemEnd(tag)}
  })();
 }
 return {add,uniforms,setEnabled(on){
   enabled=!!on&&ctx.allowBakedGI!==false&&ctx.compact!==true;
   if(enabled)decode();else weight.value=0;
 },update(dt){if(enabled&&status==='ready')weight.value=T.MathUtils.damp(weight.value,1,10.,Math.min(.20,dt||0));},
 get claimed(){return claimed},get ready(){return pending},get status(){return status}};
}
export const ROOM_PARS=`
uniform sampler2D uF09LocalTransfer;
uniform float uF09TransferWeight;
varying vec2 f09Tile;
`;
export const ROOM_LIGHT=`
  float f09TightSpec=1.;
  if(uF09TransferWeight>.001 && f09Tile.y>.0001){
    vec2 f09Fine=texture2D(uF09LocalTransfer,f09Tile).rg;
    float f09Occ=clamp(f09Fine.x,0.,1.);
    float f09E=.32*f09Fine.y*f09Fine.y/max(.045,1.-f09Fine.y*f09Fine.y);
    float f09Old=max(.001,dot(f09Ambient,vec3(.2126,.7152,.0722)));
    vec3 f09Tint=clamp(f09Ambient/f09Old,vec3(.56),vec3(1.8));
    // Only the fixed luminaires and contact component are cached. Incoming
    // daylight, spinning dials and the moving shutter remain live.
    float f09Fill=.058+.49*min(.34,dot(f09L0,vec3(.2126,.7152,.0722)));
    float f09Fixed=f09Fill+1.11*min(f09E,2.25);
    float f09Cavity=1.-.71*f09Occ;
    f09Ambient=mix(f09Ambient,mix(f09Ambient,f09Tint*f09Fixed,.69)*f09Cavity,uF09TransferWeight);
    f09BakedDiffuse*=1.-.55*uF09TransferWeight*f09Occ;
    f09TightSpec=1.-.82*uF09TransferWeight*f09Occ;
  }
`;
