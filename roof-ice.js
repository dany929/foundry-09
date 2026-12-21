// Snow deposited along the actual 760 mm canted coping. r is radial and y
// world elevation. Only *outermost* returns are buried; central rails never
// alternately cross the cast, which formerly left triangular gaps when a
// lightly covered station faded out between two deep neighbours.
const ease=(lo,hi,x)=>{const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t)};
export function shapeRim(row,a,origin,tail,l,salt,sx,sz,y){
 const R=10.976, wind=-.931*sx*Math.sin(a)-.366*sz*Math.cos(a),run=11.68*a;
 const broad=.16*Math.sin(run*.59+salt)+.084*Math.sin(run*1.79-.45*salt)+.052*Math.sin(run*5.67+.22*salt);
 const cap=ease(0,.74,11.68*Math.min(a-origin,tail-a));
 const grains=.52*Math.sin(13.7*run+.73*salt)+.31*Math.sin(7.9*run+1.1*salt)+.17*Math.cos(18.6*run);
 const filled=ease(.10,.80,.50*l+.245+.19*wind+broad);
 const h=(.009+.099*filled+.008*grains*filled)*cap;
 const toe=.030+(.053+.438*filled+.058*l+.031*grains*filled)*cap;
 const inner=.04+.15*cap+.068*cap*filled;
 // Seat the very ends below the cast so a zero-coverage station does
 // not introduce coplanar snow polygons in front of the bare return.
 const settle=.016*(1.-ease(.012,.26,cap));
 const put=(k,r,rel)=>{row[k]=[R+r,y-Math.max(0,r)+rel-settle];};
 put(0,toe+.047,-.012);        // outside the deposit, shallowly seated
 put(1,toe,.002+.010*filled*cap);
 put(2,toe*.51,.67*h);
 put(3,0,h);                   // kink is on the actual bevel/top junction
 put(4,-inner*.61,.57*h);
 put(5,-inner-.029,-.012);
 return .748+.103*filled+.028*grains;
}
