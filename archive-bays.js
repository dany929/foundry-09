// Paired drums share one fabrication schedule. Preserve the AX13 west
// master and the distinct (but paired) rear service mezzanine.
export const archiveFrontJambs=Object.freeze({origin:2.34,pitch:7.657});
function jambs(sz,step){
  const pitch=11.68*step, heavy=new Map();
  for(let j=-2;j<6;j++){
    const sta=sz<0?(7+10*j)*pitch:archiveFrontJambs.origin+archiveFrontJambs.pitch*j;
    const k=Math.round(sta/pitch),offset=Math.max(-.207,Math.min(.207,sta-k*pitch));
    heavy.set(k,offset/11.68);
  }
  if(sz>0)heavy.set(-17,0);
  return heavy;
}
// Concrete cheeks and a galvanized frame above a two-step drainage trough.
// Each cheek follows the stepped reveals exactly: no inset boxes crossing
// the shelf or seams cut across the panes. Units are metres, y is up.
export function archiveBay({sx,sz,base,windowH,i,leftEdge,n,step,pt,q,tri,glaze,shades,c,concrete,frame,snow,lip}){
  const flip=sx*sz<0, span=(Math.PI-leftEdge)/n;
  const foot=.487, slope=(sz>0?.052-.005*i:.008);
  const toe=10.997+slope*(1-2*foot/windowH),head=10.997-slope;
  const cuts=[leftEdge,Math.PI],cast=[...cuts];
  const heavy=jambs(sz,step);
  const at=k=>k*step+(heavy.get(k)||0);
  const reveal=k=>heavy.has(k)?.265/11.67:.049/11.04;
  const code=a=>{
    const k0=Math.round(a/step);
    // A structural leg can straddle the centre of its adjacent pane.
    for(let k=Math.max(-17,k0-1);k<=Math.min(49,k0+1);k++){
      if(Math.abs(a-at(k))<reveal(k))return heavy.has(k)?2:1;
    }
    return 0;
  };
  for(let j=1;j<n;j++)cast.push(leftEdge+span*j);
  for(let k=-17;k<50;k++){
    for(const a of [at(k)-reveal(k),at(k)+reveal(k)]){
      if(a<=leftEdge)continue;
      cuts.push(a);
      if(heavy.has(k))cast.push(a);
    }
  }
  cuts.sort((a,b)=>a-b);cast.sort((a,b)=>a-b);
  // Evaluate lips on the real 36/68-section support chord; the nominal
  // circle misses the low-detail surface by as much as 20 mm.
  const chord=(a,lo,d)=>Math.cos(.5*d)/Math.cos(((a-lo)/d-Math.floor((a-lo)/d)-.5)*d);
  const profile=a=>{
    const h=chord(a,leftEdge,span),g=chord(a,0,step);
    return [[11.68*h,0],[11.374*h,0],[11.374*h,.253],[11.331*h,.296],
            [11.131*h,.296],[11.131*h,foot],[toe*g,foot],[head*g,windowH],[11.54*h,windowH]];
  };
  const on=(a,v)=>pt(a,v[0],base+v[1]);
  const leg=v=>[v[0]+.071,v[1]];
  const upright=c(concrete,.79);
  const colors=[[snow,c(lip,.69)],[c(lip,.85),lip],[lip,c(lip,1.08)],
                [c(lip,1.07),c(lip,.89)],[0x7a7874,0x9b9994]];
  for(let j=1;j<cast.length;j++){
    const a=cast[j-1],b=cast[j],p=profile(a),t=profile(b);
    if(code(.5*(a+b))===2){
      q(on(a,p[0]),on(b,t[0]),on(b,t[8]),on(a,p[8]),upright,flip,c(upright,.91));
    }else{
      for(let h=0;h<5;h++){
        const [lo,hi]=colors[h];
        q(on(a,p[h]),on(b,t[h]),on(b,t[h+1]),on(a,p[h+1]),lo,flip,hi);
      }
    }
  }
  // End faces turn back up to the head without crossing the zinc shoe.
  const side=(a,p,left,tall)=>{
    const v=tall?p:[leg(p[6]),p[6],p[7],leg(p[7])];
    const draw=(i,j,k)=>{
      const d=on(a,v[i]),b=on(a,v[j]),e=on(a,v[k]),s=tall?c(concrete,.79):frame;
      if(left!==flip)tri(d,b,e,s);else tri(d,e,b,s);
    };
    if(tall){
      draw(0,1,2);draw(0,2,3);draw(0,3,8);
      draw(3,4,5);draw(3,5,8);draw(5,6,7);draw(5,7,8);
    }else{draw(0,1,2);draw(0,2,3)}
  };
  const silver=0x938f89;
  let p=profile(leftEdge),last=0;
  for(let j=1;j<cuts.length;j++){
    const a=cuts[j-1],b=cuts[j],mid=.5*(a+b),mode=code(mid),t=profile(b);
    if(mode!==last){
      side(a,p,mode<last,Math.max(last,mode)===2);
      last=mode;
    }
    if(mode!==2){
      const glass=mode===0;
      const where=(a,r)=>on(a,glass?r:leg(r));
      const s0=where(a,p[6]),s1=where(b,t[6]),h0=where(a,p[7]),h1=where(b,t[7]);
      const shade=shades[Math.floor(mid/step)+17]??0x202127;
      if(glass)glaze(true);
      q(s0,s1,h1,h0,glass?shade:0x767677,flip,glass?c(shade,.62):0x56555a);
      if(glass)glaze(false);
      // Carry the shoe to each break in the concrete, without duplicating
      // the glass or converting the bent jamb into another curved sheet.
      let toe0=on(a,p[5]),lintel0=on(a,p[8]);
      for(let k=1+Math.floor((a-leftEdge)/span);leftEdge+span*k<b-1e-8;k++){
        const u=leftEdge+span*k;
        if(u<a+1e-8)continue;
        const v=profile(u),toe1=on(u,v[5]),lintel1=on(u,v[8]);
        if(flip){
          tri(s0,toe1,toe0,silver);tri(h0,lintel0,lintel1,frame);
        }else{
          tri(s0,toe0,toe1,silver);tri(h0,lintel1,lintel0,frame);
        }
        toe0=toe1;lintel0=lintel1;
      }
      q(toe0,on(b,t[5]),s1,s0,silver,flip);
      q(h0,h1,on(b,t[8]),lintel0,frame,flip);
    }
    p=t;
  }
}


// Wind strips the exposed outer columns. Deposits collect in the lee of
// the solid cheeks; none crosses them or floats behind the glass. The local
// melt profile starts and ends on the real cast chords, even at 68 sides.
export function archiveDrift({sx,sz,step,pt,leftEdge,n,bands,solid,swatch,lip}){
  const flip=sx*sz<0,segments=n*3,inc=(Math.PI-leftEdge)/segments;
  const posts=Array.from(jambs(sz,step),([k,u])=>11.68*(k*step+u));
  const clamp=x=>Math.max(0,Math.min(1,x));
  const spots=sx<0?[
    [[-9.2,.91,.91],[-5.7,.61,.55],[.35,1.32,.36],[5.6,.91,.38]],
    [[-9,.71,.63],[-4.1,1.78,.96],[-1.2,.66,.79],[5.9,1.32,.73],[12.56,1.91,.71]],
    [[-7.29,1.81,.85],[.31,1.32,.77],[4.3,1.46,.94],[6.28,.81,.67]]
  ]:[
    [[-8.52,1.39,.47],[-.54,1.17,.97],[3.84,1.41,.78],[10.7,.94,.32]],
    [[-5.31,.97,.64],[-2.41,1.11,.72],[2.24,1.62,.46],[9.8,1.65,.85]],
    [[-7.42,.68,.72],[-.32,.86,.91],[5.67,1.3,.68]]
  ];
  for(let band=0;band<bands.length;band++){
    const y=bands[band],seed=y*2.73+13.851*sx+4.641*sz;
    let prior=0,prev;
    const face=(p,b,c)=>flip?solid.i.push(p,c,b):solid.i.push(p,b,c);
    for(let j=0;j<=segments;j++){
      const a=leftEdge+j*inc,u=11.68*a,t=seed+u;
      const shelter=sz>0?spots[band].reduce((m,[p,w,h])=>
        Math.max(m,h*Math.exp(-(((u-p)/w)**2))),0):0;
      const side=sz<0?1:clamp((u-12.5)*.38);
      const shade=side*clamp(.09+.43*Math.sin(t*.83+seed)+.23*Math.sin(t*2.81-1.18));
      const d=Math.min(...posts.map(p=>Math.abs(p-u)));
      const raw=Math.max(shelter,shade)*(.86+.18*Math.sin(t*3.22)+.13*Math.sin(t*6.6))*
        clamp((d-.547)*2.84);
      const k=raw<.087||j===0||j===segments?0:Math.min(raw,1.05);
      const h=(j%3)/3-.5;
      const chord=Math.cos(1.5*inc)/Math.cos(3*h*inc);
      const row=[[11.746,-.165-.091*k*k],[11.746+.031*k,-.137],
        [11.711+.048*k,-.067],[11.68+.026*k,.025*k],
        [11.584-.038*k,.104*k],[11.428-.018*k,0]];
      // Emit only vertices that belong to a visible triangle. At a dry
      // end a flat triangle would coincide with the vertical or horizontal
      // concrete return, so only the rising triangle is used at each tip.
      const ids=[];
      const curr=m=>{
        if(ids[m]!==undefined)return ids[m];
        const [r,v]=row[m],id=solid.p.length/3;
        // At the dry ends let the cast lip emerge through thin ice.
        // The bed runs from the pale outside edge to the shaded reveal.
        const bed=m<3?1:m===3?.94:m===4?.861:.735;
        const depth=clamp(k*(m<3?2.58:3.97));
        solid.p.push(...pt(a,r*chord,y+v));
        solid.c.push(...swatch[m].map((v,c)=>v*depth+lip[c]*bed*(1-depth)));
        return ids[m]=id;
      };
      if(j&&(k||prior))for(let m=1;m<row.length;m++){
        if(m!==1||k)face(prev(m-1),curr(m-1),curr(m));
        if(m!==5||prior)face(prev(m-1),curr(m),prev(m));
      }
      prior=k;prev=curr;
    }
  }
}

