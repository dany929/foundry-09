// Local measured western gallery. The lower pressure plenum lands
// on the dock; the upper housing bears on it and the rear collector.
export const westGallery = Object.freeze({
 left:-41.25,right:-27.92,back:-87.68,front:-81.33,
 frontBearingBack:-83.075,rearBearingFront:-86.92,
 crown:8.40,pipeZ:-79.48,pipeX:Object.freeze([-32.36,-31.27,-30.18])
});
export function westGalleryParts({box,block,duct,compact,deckY,rearY}){
 const a=westGallery,L=a.left,R=a.right,B=a.back,F=a.front,Q=a.crown;
 const sill=rearY+.105,coreFront=F-.098;
 const grey=0xaaa59e,lap=0x97948b,stone=0xaba7a0,lip=0xd1ceca;
 const dark=0x626468,boot=0x797776;
 const part=(l,r,b,f,y,h,t)=>box((l+r)*.5,(y+h)*.5,(b+f)*.5,r-l,h-y,f-b,t,0,0,0,.052);
 // Existing cast caps are bearing surfaces, not texture-height guesses.
 // The housing floor spans the saddle to the fore-plenum head plate.
 part(L+.16,R-.16,B+.012,a.rearBearingFront,rearY,sill,boot);
 part(L,R,a.frontBearingBack,coreFront,deckY,sill,stone);
 part(L,R,coreFront,F+.035,deckY,deckY+.33,lap);
 part(L,R,coreFront,F,deckY+.33,deckY+.975,stone);
 part(L,R,coreFront,F+.025,deckY+.975,deckY+1.075,lip);
 part(L,R,coreFront,F,deckY+1.075,sill,grey);
 part(L,R,B,coreFront,sill,Q-.185,grey);
 part(L,R,coreFront,F,sill,Q-.185,lap);
 part(L-.033,R+.033,B-.033,F+.041,Q-.185,Q,lip);
 part(L-.032,R+.032,B-.031,B+.082,Q,Q+.112,stone);
 part(L-.032,R+.032,F-.068,F+.040,Q,Q+.086,lip);
 for(const x of [L+.031,R-.031])part(x-.062,x+.062,B+.082,F-.068,Q,Q+.086,stone);

 for(const x of a.pipeX){
   const pipeY=deckY+1.245;
   // Closed plenum collars and deck boots anchor the three returns.
   // Actual swept pipes have welded bends rather than separate elbows.
   part(x-.218,x+.218,F,F+.173,pipeY-.135,pipeY+.219,dark);
   part(x-.228,x+.228,a.pipeZ-.211,a.pipeZ+.211,deckY,deckY+.161,boot);
   part(x-.174,x+.174,a.pipeZ-.166,a.pipeZ+.166,deckY+.161,deckY+.209,dark);
   duct?.({x,startZ:F+.173,endZ:a.pipeZ,topY:pipeY,endY:deckY+.209,
          elbow:.36,radius:.121,compact});
 }
 // Upper reservation only. Never extend those roofs down to street grade.
 block?.((L+R)/2,(B+F)*.5,R-L,F-B,sill,Q+.112);
 block?.((L+R)/2,(a.frontBearingBack+F)*.5,R-L,F-a.frontBearingBack,deckY,sill);
}
export function westServiceDuct(T,p){
 const path=[[p.topY,p.startZ,0.,1.]];
 const count=p.compact?4:8,sides=p.compact?8:12;
 for(let i=0;i<=count;i++){
    const u=Math.PI*.5*i/count;
    path.push([p.topY-p.elbow*(1-Math.cos(u)),p.endZ-p.elbow*(1-Math.sin(u)),-Math.sin(u),Math.cos(u)]);
 }
 path.push([p.endY,p.endZ,-1.,0.]);
 const vertices=[],normals=[],indices=[];
 for(let j=0;j<path.length;j++){
   const [y,z,ty,tz]=path[j];
   for(let k=0;k<sides;k++){
     const a=2*Math.PI*k/sides,q=Math.cos(a),n=Math.sin(a);
     vertices.push(p.x+p.radius*q,y+p.radius*n*tz,z-p.radius*n*ty);
     normals.push(q,n*tz,-n*ty);
     if(j+1<path.length){
       const v=j*sides+k,w=j*sides+(k+1)%sides;
       indices.push(v,w,v+sides,w,w+sides,v+sides);
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setIndex(indices);geo.computeBoundingBox();
 return geo;
}
