// World-metre street survey. x is the rear cast-wall axis; +z faces the bridge.
// The north belt is an actual straight 100 m road behind the 96 m back wall.
// Junction arcs belong outside the 96 m enclosure width, not in the span.
export const REAR_ROAD=Object.freeze({z:-58,minimumX:-48,maximumX:48,halfWidth:3.48});
const west=Object.freeze([[-77,0],[-77,-26],[-75,-33],[-69,-39]]);
const eastAndSouth=Object.freeze([[63.4,-48.69],[66.30,-39.8],[67.90,-26.9],[68.87,-15.65],[70.65,-1.9],
 [71.51,12.8],[72.03,26.8],[72.88,34.35],[70.8,43.65],[60.24,56.65],[53,62],[45,65],
 [-57,65],[-66,63],[-74,55],[-77,47],[-77,0]]);
export const previousBelt=Object.freeze([...west,[-54,-51],[-47,-56],[-40,-58],[50,-58],[57,-55.45],...eastAndSouth]);
const {z}=REAR_ROAD;
export const surveyedBelt=Object.freeze([...west,[-60,-50],[-55,-55.15],[-52,-57.30],[-50,z],[-47,z],
 [48,z],[52,z],[55,-57.10],[57,-55.45],...eastAndSouth]);
const cut=path=>[path[0],...path.slice(1).flatMap((q,i)=>[[.75*path[i][0]+.25*q[0],.75*path[i][1]+.25*q[1]],
 [.25*path[i][0]+.75*q[0],.25*path[i][1]+.75*q[1]]]),path.at(-1)];
export const ploughPrevious=cut(cut(previousBelt));
export const ploughSurvey=cut(cut(surveyedBelt));
// Retarget only the identified rear plough strip. Keep the existing RNG
// and cross-section noise, so unrelated weather outside the street is exact.
// Each new height section keeps its physically consistent offset and tangent.
export function rearPloughStation(x,z,dx,dz){
 if(dx<=0 || x< -71 || x>65 || z> -37)return [z,dx,dz];
 for(let i=1;i<ploughSurvey.length;i++){
  const [l,a]=ploughSurvey[i-1],[r,b]=ploughSurvey[i];
  if(!((r-l)>1e-7&&x>=l-1e-7&&x<=r+1e-7&&a< -36&&b< -36))continue;
  const u=r-l,v=b-a,len=Math.hypot(u,v);
  return [a+v*Math.min(1,Math.max(0,(x-l)/u)),u/len,v/len];
 }
 return [z,dx,dz];
}
