// Outdoor plant. All seats, impeller radii and signal lenses use the same
// offsets in metres as the corresponding mounting surfaces below them.
import {archiveLevels} from './roof-terraces.js';

const aerials=[
  // X, Z, height above landing, mast radius, number of crossarms
  [-38.58,15.23,4.213,.092,2],
  [-27.14,20.04,3.266,.061,1],
  [ 33.70,19.47,4.198,.067,2],
  [ 24.77,18.43,2.631,.053,0],
];
const warnings=[-1,1].map(sx=>{
  // On the sealed formwork seam rather than at a camera-space anchor.
  const a=(sx<0?-2.12:-3.32)/11.68,dx=sx*Math.sin(a),dz=Math.cos(a);
  const x=30.5*sx,z=11.7,h=archiveLevels(sx,1)[1]-3.055;
  const at=(r,v=0,t=0)=>[x+r*dx+t*dz,h+v,z+r*dz-t*dx];
  return {at,yaw:Math.atan2(dx,dz)};
});
export const plantLights=[
  ...aerials.filter(m=>m[4]>1).map(([x,z,h],i)=>[x,archiveLevels(x,1)[0]+h+.045,z,.084,.115,.57+i*.19]),
  ...warnings.map(({at})=>[...at(12.036),.117,.202,0,'service'])
];

export function addPlant({q,can,rod,box,steel,zinc,graphite,frame,ash,lip,reduced}) {
  for(const [x,z,h,r,ties] of aerials) {
    const y=archiveLevels(x,1)[0],scale=r/.092;
    can(x,y-.002,z,.848*scale,.221,0x90887e,16,.744*scale);
    can(x,y+.218,z,.329*scale,.235,graphite,12,.276*scale);
    can(x,y+.45,z,.191*scale,.246,steel,12,.154*scale);
    can(x,y+.694,z,r,h-.694,0x494646,8,r*.31);
    if(reduced)continue;
    for(let k=0;k<ties;k++) {
      const t=y+h*(.485+.226*k),dir=(x<0?-1:1)*(k?1:-1);
      can(x,t-.065,z,r*1.29,.130,frame,8);
      rod([x+dir*r,t,z],[x+dir*.436,t,z],.043,steel,6);
      can(x+dir*.449,t-.211,z,.072,.585,ash,8);
      can(x+dir*.449,t+.368,z,.026,.452,frame,6,.018);
    }
    for(let k=0;k<4;k++) {
      const a=k*Math.PI*.5+.71;
      can(x+.534*scale*Math.cos(a),y+.218,z+.534*scale*Math.sin(a),.051,.035,graphite,6);
    }
  }
  // Two amber service markers, one above each front archive band.
  for(const {at,yaw} of warnings) {
    box(...at(11.687,-.034),.223,.360,.088,frame,yaw);
    box(...at(11.879,-.218),.243,.052,.459,graphite,yaw);
    can(...at(12.036,-.205),.139,.063,steel,10);
    if(reduced)continue;
    for(const s of [-1,1]) {
      rod(at(11.719,-.183,s*.08),at(12.036,-.184,s*.135),.018,steel,5);
      rod(at(12.036,-.183,s*.135),at(12.036,.132,s*.135),.016,steel,5);
    }
    can(...at(12.036,.127),.162,.035,graphite,10,.151);
  }
}

export function addFan({q,can,box,steel,zinc,graphite,nearBlack,ash,reduced},x,y,z,size) {
  const r=1.21*size,n=reduced?12:24,at=(a,w,h)=>[x+r*w*Math.sin(a),y+h*size,z+r*w*Math.cos(a)];
  // The socket is sunk into the fan deck. The fixed guard spans the annulus
  // above the impeller rather than hovering on four overlapping crossbars.
  can(x,y-.001,z,r,.097*size+.001,zinc,n);
  can(x,y+.096*size,z,.904*r,.011*size,nearBlack,n);
  can(x,y+.106*size,z,.246*r,.085*size,steel,12,.218*r);
  for(let j=0;j<n;j++) {
    const a=Math.PI*2*j/n,b=Math.PI*2*(j+1)/n;
    const band=(u,v,t,w,col)=>q(at(a,u,v),at(b,u,v),at(b,t,w),at(a,t,w),col);
    band(.982,.096,.982,.228,steel);
    band(.982,.228,.899,.228,zinc);
    band(.899,.228,.899,.106,graphite);
    if(reduced)continue;
    for(const rr of [.455,.701]){
      band(rr,.236,rr,.254,ash);
      band(rr,.254,rr-.016,.254,zinc);
      band(rr-.016,.254,rr-.016,.236,graphite);
    }
  }
  if(reduced)return;
  can(x,y+.190*size,z,.101*r,.060*size,ash,12);
  for(let j=0;j<8;j++){
    const a=Math.PI*j/4;
    const p=[at(a,.23,.124),at(a+.12,.847,.13),at(a+.51,.824,.175),at(a+.28,.226,.158)];
    const b=p.map(([x,y,z])=>[x,y-.009*size,z]);
    q(p[0],p[1],p[2],p[3],j%2?graphite:0x565555);
    q(b[0],b[1],b[2],b[3],graphite,true);
    for(let k=0;k<4;k++){
      const d=(k+1)%4;
      q(p[k],p[d],b[d],b[k],graphite,true);
    }
    const A=at(a,.094,.219),B=at(a,.911,.219);
    box((A[0]+B[0])*.5,A[1],(A[2]+B[2])*.5,.047*size,.035*size,r*.817,ash,a);
  }
}
