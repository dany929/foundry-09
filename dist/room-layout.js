// Lossless storage transform only; UV, energy, material and atlas dimensions
// remain byte-identical. In the portable file, adjacent vertex deltas and
// illumination residuals are stored in independent byte planes so DEFLATE
// can exploit long runs even where the neighbouring channel is noisy.
export function packReceiverPlanes(raw,verts){
 const view=new DataView(raw),out=new Uint8Array(raw.byteLength),uvSize=4*verts;
 const samples=(raw.byteLength-uvSize)/2;
 if(samples<0||!Number.isInteger(samples))throw new Error('Transfer dimensions');
 for(let axis=0;axis<2;axis++){
   let last=0;
   for(let i=0;i<verts;i++){
     const value=view.getUint16(4*i+2*axis,true);
     const delta=(value-last)&65535;
     out[2*axis*verts+i]=delta&255;out[(2*axis+1)*verts+i]=delta>>8;
     last=value;
   }
   for(let i=0;i<samples;i++)out[uvSize+axis*samples+i]=view.getUint8(uvSize+2*i+axis);
 }
 return out;
}
export function unpackReceiverPlanes(raw,verts){
 const src=new Uint8Array(raw),out=new Uint8Array(raw.byteLength),uvSize=4*verts;
 const samples=(raw.byteLength-uvSize)/2;
 if(samples<0||!Number.isInteger(samples))throw new Error('Transfer dimensions');
 for(let axis=0;axis<2;axis++){
   let pos=0;
   for(let i=0;i<verts;i++){
     pos=(pos+src[2*axis*verts+i]+(src[(2*axis+1)*verts+i]<<8))&65535;
     out[4*i+2*axis]=pos&255;out[4*i+2*axis+1]=pos>>8;
   }
   for(let i=0;i<samples;i++)out[uvSize+2*i+axis]=src[uvSize+axis*samples+i];
 }
 return out.buffer;
}
