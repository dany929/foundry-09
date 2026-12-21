// Skin of the two rooftop mechanical rooms. Front and side folds are
// formed at different pitches; the machine centre, four drums, rear
// mounting plinth and shared central grate remain on their survey axes.
const xhalf=4.04,dy=2.83,y0=53.41,y1=y0+dy;
const sideSlope=.46,frontSlope=.855;
const rear=-14.585,toe=-.535,topRear=rear+1.005,topFront=toe-frontSlope*dy;
export const ductY=53.97;
export const sheetZ=y=>toe-frontSlope*(y-y0);
export const mouthZ=sheetZ(ductY)+.398;
export function headhouse(s,{xz,T,q,tri,reduced}){
 const x=s*8.26,front=toe,back=rear,wi=2*xhalf,upWidth=wi-2*sideSlope*dy;
 const p=xz(x,(front+back)*.5,wi,front-back,.29);
 const u=xz(x,(topFront+topRear)*.5,upWidth,topFront-topRear,.25);
 // The current mesh has two genuine horizontal Ø580 connections; in
 // the original a solid sloping quad passed straight through each duct.
 const pressFace=()=>{
   const centres=[s*(8.30-.87),s*(8.30+.87)].sort((a,b)=>a-b);
   const pipeSides=reduced?5:8,N=reduced?20:24,tau=2*Math.PI,R=.374;
   const pts=(cx,r,yz)=>Array.from({length:N},(_,i)=>{const a=tau*i/N,rr=typeof r==='function'?r(a):r,y=ductY+rr*Math.cos(a);
    return [cx-rr*Math.sin(a),y,typeof yz==='number'?yz:yz(y)]});
   const loops=centres.map(cx=>pts(cx,R,sheetZ));
   const rect=[[p[4][0],y0],[p[5][0],y0],[u[5][0],y1],[u[4][0],y1]];
   const outer=rect.map(([x,y])=>new T.Vector2(x,y)),holes=loops.map(a=>a.map(([x,y])=>new T.Vector2(x,y)));
   const verts=[...outer,...holes.flat()];const tn=T.ShapeUtils.triangulateShape(outer,holes);
   for(const ids of tn){const [a,b,d]=ids.map(i=>verts[i]);const loc=z=>[z.x,z.y,sheetZ(z.y)];
    const det=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);if(det>0)tri(loc(a),loc(b),loc(d),0x67666a);else tri(loc(a),loc(d),loc(b),0x67666a);}
   // Pressed steel flashing folds into the cut; a tapered outer socket
   // ends in an actual annular lip. No opaque cover or floating fake ring.
   for(const cx of centres){
    // The emitted service tube is octagonal (pentagonal in compact).
    // End the elastomer in that same section rather than leaving an
    // annular daylight slot between a round hole and a faceted pipe.
    const stock=(a,r)=>r*Math.cos(Math.PI/pipeSides)/Math.cos((a%(tau/pipeSides))-Math.PI/pipeSides);
    const station=[pts(cx,R,sheetZ),pts(cx,.410,y=>sheetZ(y)+.026),pts(cx,.416,y=>sheetZ(y)+.048),pts(cx,.355,y=>sheetZ(y)+.080),pts(cx,.341,mouthZ-.065),pts(cx,.330,mouthZ-.035),pts(cx,a=>stock(a,.303),mouthZ-.035),pts(cx,a=>stock(a,.29),mouthZ)];
    const shade=[0x686564,0x7c7770,0x726c65,0x625d59,0x69645e,0x77716a,0x3d3c3e];
    for(let j=0;j<station.length-1;j++)for(let i=0;i<N;i++){const k=(i+1)%N;q(station[j][i],station[j][k],station[j+1][k],station[j+1][i],shade[j]);}
   }
 };
 return {p,u,pressFace};
}
