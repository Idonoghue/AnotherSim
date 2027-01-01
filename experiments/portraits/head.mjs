// A head made of numbers: skull, jaw, nose, lids, hair, beard, glasses and clothes as smooth solids, drawn by walking a
// ray to them. Anybody can be made, of any age, and made older. No picture comes in from outside.
//   const h = head(PERSON, { w, h })    { beauty: canvas, sitter: what every style of a photograph needs }
// Units: eyes at y 0, the chin near -1.1, the crown near 1.15, the face looks along +z.
import { G, blur, clamp, make, map, step } from './image.mjs';

// What can be said of a person. Everything has a middle value, and only what differs is given
export const PLAIN = {
  turn: 0.42, nod: 0.0, lean: 0.0, age: 40, woman: 0, fat: 0.3, wide: 1, jaw: 1, chin: 1, long: 1, cheek: 1, brow: 1,
  nose: 1, noseWide: 1, hook: 0, tip: 0, eye: 1, apart: 1, lid: 0.3, mouth: 1, lips: 1, smile: 0, ear: 1, neck: 1,
  hair: 1, recede: 0.2, high: 0, part: 0.35, curl: 0, grey: 0, beard: 0, moustache: 0, droop: 0.4, length: 0.3,
  glasses: 0, collar: 1, tie: 1, hat: 0, seed: 1,
  skin: [0.83, 0.6, 0.47], hairColour: [0.26, 0.17, 0.1], coat: [0.17, 0.18, 0.2], tieColour: [0.3, 0.1, 0.1], eyes: [0.3, 0.38, 0.42],
};
export const MADE = {
  finance: { turn: -0.5, age: 56, fat: 0.25, long: 1.06, jaw: 0.96, nose: 1.18, hook: 0.5, lid: 0.45, brow: 1.1, recede: 0.55, grey: 0.85, beard: 1, moustache: 1, length: 0.35, glasses: 1, tie: 2, collar: 2, hairColour: [0.32, 0.25, 0.18], coat: [0.13, 0.15, 0.17], seed: 3 },
  works: { turn: 0.06, age: 47, fat: 0.55, wide: 1.08, jaw: 1.2, neck: 1.18, nose: 1.0, noseWide: 1.25, lid: 0.4, brow: 1.35, recede: 0.15, grey: 0.12, moustache: 1.35, droop: 1, hairColour: [0.17, 0.1, 0.06], coat: [0.23, 0.17, 0.12], skin: [0.78, 0.52, 0.38], tieColour: [0.1, 0.1, 0.12], seed: 5 },
  planning: { turn: 0.32, nod: -0.06, age: 36, fat: 0.1, long: 1.04, wide: 0.97, jaw: 1.02, chin: 1.2, nose: 0.98, tip: 0.5, ear: 1.3, lid: 0.15, smile: 0.5, part: -0.4, high: 0.25, hairColour: [0.42, 0.27, 0.13], coat: [0.2, 0.26, 0.31], tieColour: [0.38, 0.12, 0.1], tie: 1, seed: 7 },
  staff: { turn: 0.3, woman: 1, age: 46, fat: 0.35, wide: 0.99, jaw: 0.86, chin: 0.9, nose: 0.98, lid: 0.3, mouth: 0.95, lips: 0.75, hair: 2, recede: 0, high: 0.5, grey: 0.12, hairColour: [0.25, 0.15, 0.09], coat: [0.27, 0.2, 0.3], collar: 3, tie: 0, seed: 9 },
  candidate: { turn: -0.45, woman: 1, age: 27, fat: 0.1, wide: 0.95, jaw: 0.82, chin: 0.95, nose: 0.9, tip: 0.3, eye: 1.16, lid: 0.15, brow: 0.9, lips: 1.3, smile: 0.2, hair: 3, recede: 0, high: 0.4, curl: 1, hairColour: [0.14, 0.09, 0.06], coat: [0.17, 0.23, 0.18], collar: 4, tie: 0, eyes: [0.25, 0.16, 0.09], seed: 11 },
};
const NAMES = Object.keys(PLAIN).filter((k) => typeof PLAIN[k] === 'number'),
  COLOURS = Object.keys(PLAIN).filter((k) => typeof PLAIN[k] !== 'number');

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 res; uniform float pass; uniform float zoom;
${NAMES.map((n) => `uniform float ${n}_;`).join(' ')}
${COLOURS.map((n) => `uniform vec3 ${n}_;`).join(' ')}
float old, fem;
float hash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.03+7.1)*.27+noise(p*4.1+3.3)*.15+noise(p*8.2+1.7)*.08; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ell(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float cap(vec3 p, vec3 a, vec3 b, float r1, float r2){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r1,r2,h); }
float torus(vec3 p, float R, float r){ return length(vec2(length(p.xy)-R,p.z))-r; }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }

// The face without hair. q is mirrored to one side
float skull(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float d=ell(p-vec3(0.,.40,-.20), vec3(.665*mix(1.,wide_,.6),.72,.90));
  d=smin(d, ell(p-vec3(0.,.22,.20), vec3(.59*wide_,.60,.60)), .22);                      // forehead
  return d;
}
float face(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float L=long_;
  float d=skull(p);
  d=smin(d, ell(p-vec3(0.,-.40*L,.16), vec3(.565*wide_,.60,.62)), .20);                  // middle of the face
  d=smin(d, ell(q-vec3(.235*jaw_,-.74*L,.12), vec3(.24*mix(.92,1.05,jaw_-.5),.22,.42)), .24); // jaw
  d=smin(d, ell(p-vec3(0.,-.98*L,.47+.05*chin_), vec3(.21*mix(.95,1.1,jaw_-.5),.17,.20)), .17);   // chin
  d=smin(d, length(q-vec3(.43*wide_,-.22,.46))-.17*cheek_, .20);                         // cheekbones
  d=smin(d, ell(q-vec3(.35,-.52*L,.30), vec3(.18,.25,.27)*(.66+.6*fat_)), .18);          // cheeks
  d=smin(d, ell(p-vec3(0.,-1.02*L-.10*fat_,.12), vec3(.36,.20*(.5+fat_+.4*old),.42)), .22*fat_+.08);  // under the chin
  // Brow ridge, and the hollows of the eyes under it
  d=smin(d, cap(q, vec3(.10,.15,.745), vec3(.44,.15,.545), .062*brow_, .045*brow_), .13);
  float ex=.285*apart_;
  d=smax(d, -ell(q-vec3(ex,-.005,.86), vec3(.215,.125,.235)), .13);
  d=smax(d, -ell(q-vec3(.115,-.02,.90), vec3(.07,.12,.15)), .09);
  // Nose
  float nl=-.36-.07*(nose_-1.)*3.;
  float tipz=1.005+.10*(nose_-1.)*2.;
  vec3 a=vec3(0.,.10,.735), m=vec3(0.,-.10,.845+.055*hook_), b=vec3(0.,nl+.045*tip_,tipz);
  float n=min(cap(p,a,m,.055,.064), cap(p,m,b,.064,.082*noseWide_));
  n=smin(n, ell(p-b-vec3(0.,-.01,-.01), vec3(.088*noseWide_,.078,.085)), .05);
  n=smin(n, ell(q-vec3(.095*noseWide_,nl-.02,tipz-.125), vec3(.060,.060,.085)), .045);
  d=smin(d, n, .085);
  d=smax(d, -ell(q-vec3(.052*noseWide_,nl-.088,tipz-.075), vec3(.030,.030,.050)), .025);
  // Mouth: the swelling over the teeth, two lips, the line between
  float my=-.655*L, up=smile_*.045*smoothstep(.05,.22,q.x)*1.;
  float mw=.245*mouth_;
  vec3 s=vec3(q.x,p.y-my-up-.012*cos(q.x*9.),p.z);
  d=smin(d, ell(p-vec3(0.,my+.03,.56), vec3(.27,.20,.265)), .16);
  float curve=.845-.9*q.x*q.x;
  float lu=length(vec3(max(q.x-mw*.55,0.)*1.2, s.y-.030, s.z-curve+.030))-.040*lips_*(1.-smoothstep(mw*.4,mw*1.1,q.x)*.85);
  float ll=length(vec3(max(q.x-mw*.40,0.)*1.3, s.y+.042, s.z-curve+.036))-.046*lips_*(1.-smoothstep(mw*.3,mw*1.05,q.x)*.85);
  d=smin(d, min(lu,ll), .035);
  d=smax(d, -(length(vec2(s.y, max(0.,(curve+.03)-s.z)))-.011+step(mw*1.06,q.x)*.05+smoothstep(mw*.8,mw*1.08,q.x)*.02), .018);
  d=smax(d, -ell(q-vec3(mw*1.13,my+up*.8,curve-.02), vec3(.030,.028,.05)), .04);
  d=smax(d, -ell(p-vec3(0.,my-.165,.90), vec3(.16,.045,.10)), .07);                       // under the lower lip
  d=smax(d, -ell(p-vec3(0.,my+.125,.925), vec3(.022,.07,.05)), .035);                     // groove under the nose
  // Years: folds beside the nose and mouth, bags, hollow temples
  float fold=cap(q, vec3(.135,nl+.03,.875), vec3(.285,my-.02,.70), .012, .008);
  d=smax(d, -(fold-.012*old), .03+.035*old);
  float bag=length(vec2(length((q.xy-vec2(ex,-.02))*vec2(1.,1.5))-.20, q.z-.70))-.008;
  d=smax(d, -(bag-.008*old+(1.-step(q.y,-.03))*.2), .03+.02*old);
  d=smin(d, ell(q-vec3(.34,-.86*L,.33), vec3(.16,.13,.15)*(.4+.75*old*fat_+.35*old)), .14*old+.02);  // jowls
  d=smax(d, -ell(q-vec3(.72,.20,.38), vec3(.14,.24,.20)), .16);                            // temples
  // Lids: a shell round the eyeball with a slit
  vec3 e=q-vec3(ex,-.005,.60);
  float ball=length(e)-.158;
  float open_=.050*eye_*(1.-.50*lid_-.18*old);
  float slit=max(abs(e.y+.010-.018*cos(e.x*9.))-open_*sqrt(max(0.,1.-pow(e.x/(.128*eye_),2.))), -e.z);
  float lids=max(ball-.022, -(slit-.0));
  d=smin(d, max(lids, -(e.z-.02)), .032);
  // Ear
  vec3 r=q-vec3(.655*wide_,-.09,-.14); r.xz=mat2(.95,.31,-.31,.95)*r.xz; r.yz=mat2(.985,.17,-.17,.985)*r.yz;
  float E=ell(r, vec3(.058,.215*ear_,.135*ear_));
  E=smax(E, -ell(r-vec3(.055,.03,.01), vec3(.055,.155*ear_,.090*ear_)), .03);
  E=smin(E, cap(r, vec3(.02,.08,.02), vec3(.02,-.06,-.03), .022,.026), .03);
  E=smin(E, length(r-vec3(.0,-.155*ear_,.03))-.046*ear_, .05);
  d=smin(d, E, .035);
  // Neck
  float nr=.385*neck_*mix(1.,.80,fem);
  float N=cap(p, vec3(0.,-.55,-.20), vec3(0.,-2.1,-.34), nr, nr*1.12);
  N=smin(N, cap(q, vec3(.42,-.55,-.18), vec3(.08,-1.62,.10), .07,.06), .12);
  d=smin(d, N, .12);
  return d;
}
// Strands: fine ridges that run along a hair style's own direction
float strands(vec3 p, out float shade){
  vec3 c=p-vec3(part_*.9,1.1,.15);
  float a=atan(c.x,c.z+.3), l=length(c.xy);
  vec3 u=vec3(p.z*9.+p.y*2.4+abs(c.x)*1.6, abs(c.x)*1.3+p.y*.6, 1.);
  if(hair_>1.5&&hair_<2.5) u=vec3(atan(p.x,p.y-.05)*10.+p.z*.7, p.z*1.3+length(p.xy), 2.);
  float f=noise(u*vec3(1.6,1.,1.)+seed_), g=noise(u*vec3(5.,1.4,1.)+3.), h=noise(u*vec3(15.,1.8,1.)+9.);
  float r=f*.5+g*.32+h*.18;
  if(curl_>.01){ float k=abs(noise(p*6.5+seed_)-.5)*2., m=abs(noise(p*12.+4.)-.5)*2.; float j=abs(noise(p*23.+2.)-.5)*2.; r=mix(r, 1.-(k*.45+m*.33+j*.22), curl_*.9); }
  shade=r; return r;
}
float hairline(vec3 p){
  // What is kept clear for the face: a rounded window, higher at the temples with the years
  vec3 q=vec3(abs(p.x),p.yz);
  float rc=recede_;
  float d=ell(q-vec3(0.,-.16+.16*rc,1.02), vec3(.60*wide_,.80+.10*rc,.80));
  d=smin(d, ell(q-vec3(.40,.50+.10*rc,.72), vec3(.22+.10*rc,.24+.12*rc,.34+.22*rc)), .10);
  d=smin(d, ell(q-vec3(.62,-.42,.52), vec3(.34,.60,.58)), .12);                           // in front of the ear
  d=smin(d, ell(q-vec3(.72,-.10,-.14), vec3(.18,.235*ear_,.155*ear_)), .05);                // round the ear
  return d;
}
float hairs(vec3 p){
  if(hair_<.5) return 9.;
  float sh, r=strands(p,sh);
  float edge=(noise(p*vec3(26.,9.,26.))-.5)*.05;
  float d;
  if(hair_<1.5){
    float thick=.030+.085*(1.+1.6*high_)*smoothstep(.45,1.05,p.y)*(1.-.6*recede_);
    thick+=.045*smoothstep(.0,.22,abs(p.x-part_*.8))*smoothstep(.7,1.,p.y)-.01;
    thick*=mix(.55,1.,smoothstep(-.5,.5,p.y));
    d=skull(p)-thick-(r-.5)*.040;
    d=smax(d, -(hairline(p)+edge*.9), .075);
    d=smax(d, -(p.y+.60+.25*p.z), .06);
    if(recede_>.75) d=smax(d, -ell(p-vec3(0.,1.12,-.1), vec3(.52,.42,.78)), .08);
  } else {
    // Hair put up: a roll swept off the forehead all round, and a knot on top
    float roll=.085+.22*high_*smoothstep(.1,.8,p.y);
    roll*=smoothstep(-.75,.1,p.y)*.75+.25;
    d=skull(p)-roll-(r-.5)*mix(.060,.13,curl_);
    vec3 q=vec3(abs(p.x),p.yz);
    d=smax(d, -(ell(q-vec3(0.,-.19,1.0), vec3(.60*wide_,.79,.82))+edge*.6), .07);
    d=smax(d, -(ell(q-vec3(.62,-.44,.50), vec3(.34,.60,.56))), .06);
    d=smax(d, -ell(q-vec3(.74,-.20,-.10), vec3(.16,.17,.14)), .05);
    d=smax(d, -(p.y+.62+.35*p.z), .10);
    vec3 k=p-vec3(0.,1.14+.12*high_,-.28);
    float knot=ell(k, vec3(.36,.24,.34))-(noise(vec3(atan(k.x,k.z)*3.+k.y*9.,k.y*3.,1.))-.5)*.10-(r-.5)*.05;
    d=smin(d, knot, .05);
  }
  return d;
}
float beards(vec3 p, out float shade){
  vec3 q=vec3(abs(p.x),p.yz);
  float L=long_, d=9.;
  float f=noise(vec3(q.x*15.+p.z*15.+p.y*2.5,p.y*3.0,seed_)), g=noise(vec3(q.x*40.+p.z*40.+p.y*5.,p.y*6.,seed_+3.));
  float r=f*.6+g*.4; shade=r;
  float my=-.655*L;
  if(beard_>.01){
    float B=ell(p-vec3(0.,-.86*L-.12*length_,.34), vec3(.56*wide_*mix(.9,1.05,jaw_-.5),.36+.26*length_,.52));
    B=smin(B, ell(q-vec3(.54*wide_,-.50,.12), vec3(.13,.42,.22)), .12);
    B=smin(B, cap(p, vec3(0.,-.95*L,.62), vec3(0.,-1.06*L-.55*length_,.60), .25, .15), .16);
    B-=(r-.5)*.085;
    B=smax(B, -(ell(q-vec3(.0,-.34,.95), vec3(.47,.36,.60))+(g-.5)*.04), .06);              // bare cheeks
    B=smax(B, -(ell(p-vec3(0.,my+.012,.96), vec3(.155*mouth_,.050,.22))), .025);             // the mouth
    B=smax(B, p.y-.02, .03);
    d=min(d,B);
  }
  if(moustache_>.01){
    float k=moustache_;
    float x=q.x;
    float M=min(cap(q, vec3(.03,-.475*L,.945), vec3(.20,-.555*L,.845), .050*k,.058*k),
                cap(q, vec3(.20,-.555*L,.845), vec3(.335+.03*k,-.60*L-.11*droop_*k,.70), .056*k,.018*k));
    M-=(r-.5)*.05;
    d=smin(d,M,.03);
  }
  return d;
}
float cloth(vec3 p, out float m){
  vec3 q=vec3(abs(p.x),p.yz);
  float wob=(noise(p*3.+seed_)-.5)*.035;
  // Shoulders and chest
  float d=cap(q, vec3(.0,-1.78,-.36), vec3(1.10*mix(1.,.86,fem),-2.12,-.36), .46,.40);
  d=smin(d, ell(p-vec3(0.,-2.60,-.12), vec3(1.22*mix(1.,.9,fem),1.0,.66)), .25);
  d+=wob; m=4.;
  float V=.40-(-1.42-p.y)*.36;                                                            // the opening of the coat
  if(fem<.5){
    float inV=smoothstep(.0,.02,q.x-max(V,.02));
    d+=.035*(1.-inV);
    // Lapels lie on top and have an edge
    float lw=V+.30+.12*smoothstep(-1.75,-1.95,p.y)-.18*smoothstep(-2.05,-2.1,p.y)*step(-2.3,p.y);
    float lap=step(q.x,lw)*inV; d-=.030*smoothstep(0.,.02,lw-q.x)*inV*step(-3.2,p.y);
    if(inV<.5) m=5.;
    // Collar
    float cr=.415*neck_;
    float cz=p.z+.19+(p.y+1.4)*.10;
    float c=abs(length(vec2(p.x,cz))-cr-.02*(p.y+1.3))-.018;
    float top=collar_>1.5?-1.20:-1.24;
    c=max(c, abs(p.y-(top-.22+.16*smoothstep(.2,-.4,p.z)*1.))-.20);
    if(c<d){ d=c; m=5.; }
    // Points turned down
    float pt=box(vec3(q.x-.17-(-1.30-p.y)*.15, p.y+1.47, p.z-.245-.10*(-1.30-p.y)), vec3(.155,.155+.02*q.x,.016), .012);
    pt=max(pt, (q.x-.05)*.55-(p.y+1.72)*.9-.02);
    if(collar_<1.5&&pt<d){ d=pt; m=5.; }
    if(tie_>.5){
      float t;
      if(tie_<1.5){ t=ell(p-vec3(0.,-1.56,.30), vec3(.095,.085,.07)); t=smin(t, box(p-vec3(0.,-2.05,.42+(p.y+2.)*-.22), vec3(.085+.05*(-1.6-p.y),.48,.03), .03), .04); }
      else { t=ell(q-vec3(.17,-1.53,.30), vec3(.185,.088+.05*q.x,.06)); t=smin(t, length(p-vec3(0.,-1.53,.34))-.065, .01); }
      t+=(noise(p*vec3(20.,6.,6.))-.5)*.014;
      if(t<d){ d=t; m=6.; }
    }
    if(collar_>1.5){ // a waistcoat
      float w=d; }
  } else if(collar_<3.5){
    // A high collar of the same stuff, with a row of beads
    float nr=.335;
    float cz=p.z+.19+(p.y+1.4)*.10;
    float c=length(vec2(p.x,cz))-nr-.05-.04*smoothstep(-1.4,-1.8,p.y)-.012*sin(p.y*70.);
    c=max(c, p.y+1.13+.16*smoothstep(.0,.45,p.z)+.02*sin(atan(p.x,cz)*26.));
    d=smin(d,c,.10);
    float an=atan(p.x,cz), k=.16; float id=floor(an/k+.5)*k;
    float bd=length(vec3(sin(id)*(nr+.075),0.,cos(id)*(nr+.075))-vec3(p.x,p.y+1.19+.14*smoothstep(.0,.45,p.z),cz))-.026;
    if(bd<d){ d=bd; m=5.; }
    d-=.018*smoothstep(.45,.55,noise(p*vec3(9.,9.,9.)))*step(3.5,m)*step(m,4.5);
  } else {
    // A jacket over a white stock with a brooch
    float V2=.30-(-1.50-p.y)*.20; float inV=smoothstep(0.,.02,q.x-max(V2,.10));
    float c=length(vec2(p.x,p.z+.19+(p.y+1.4)*.10))-.40-.05*smoothstep(-1.45,-1.75,p.y)-.014*sin(p.y*34.+p.x*3.);
    c=max(c, p.y+1.15+.14*smoothstep(.0,.45,p.z));
    if(inV<.5) m=5.; else d-=.05;
    float lw=V2+.33; d-=.025*smoothstep(0.,.02,lw-q.x)*inV;
    // Full sleeves
    d=smin(d, ell(q-vec3(1.04,-2.20,-.34), vec3(.42,.42,.42))-.03*sin(q.x*30.), .10);
    if(c<d){ d=c; m=5.; }
    float br=ell(p-vec3(0.,-1.56,.33), vec3(.085,.085,.05)); if(br<d){ d=br; m=7.; }
  }
  return d;
}
float eyeball(vec3 p){ vec3 q=vec3(abs(p.x),p.yz); return length(q-vec3(.285*apart_,-.005,.60))-.158; }
float specs(vec3 p){
  if(glasses_<.5) return 9.;
  vec3 q=vec3(abs(p.x),p.yz);
  vec3 a=q-vec3(.285*apart_,-.03,.865); a.xz=mat2(.97,.22,-.22,.97)*a.xz;
  float d=torus(a*vec3(1.,1.06,1.),.178,.0125);
  float t=clamp(q.x/.12,0.,1.);
  d=min(d, length(vec2(p.y-.01-.045*cos(q.x*12.), p.z-.925+.3*q.x*q.x))-.012+step(.125,q.x)*.5);
  d=min(d, cap(q, vec3(.455,-.01,.81), vec3(.74*wide_,.03,-.10), .011,.011));
  return d;
}
vec2 scene(vec3 p){
  float m, sh;
  vec2 r=vec2(face(p),1.);
  float d=eyeball(p); if(d<r.x) r=vec2(d,8.);
  d=hairs(p); if(d<r.x) r=vec2(d,2.);
  if(beard_+moustache_>.01){ d=beards(p,sh); if(d<r.x) r=vec2(d,3.); }
  d=cloth(p,m); if(d<r.x) r=vec2(d,m);
  d=specs(p); if(d<r.x) r=vec2(d,7.);
  return r;
}
vec3 normal(vec3 p, float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*scene(p+k.xyy*e).x+k.yyx*scene(p+k.yyx*e).x+k.yxy*scene(p+k.yxy*e).x+k.xxx*scene(p+k.xxx*e).x); }
float shadow(vec3 p, vec3 l){ float r=1.,t=.03; for(int i=0;i<34;i++){ float d=scene(p+l*t).x; r=min(r,9.*d/t); t+=clamp(d,.025,.16); if(r<.01||t>3.) break; } return clamp(r,0.,1.); }
float hollow(vec3 p, vec3 n){ float o=0.,s=1.; for(int i=1;i<=5;i++){ float h=.05*float(i)*float(i)*.45+.015; o+=(h-scene(p+n*h).x)*s; s*=.72; } return clamp(1.-1.5*o,0.,1.); }
mat3 pose(){ float a=turn_, b=nod_, c=lean_; mat3 Y=mat3(cos(a),0.,sin(a),0.,1.,0.,-sin(a),0.,cos(a)), X=mat3(1.,0.,0.,0.,cos(b),-sin(b),0.,sin(b),cos(b)), Z=mat3(cos(c),-sin(c),0.,sin(c),cos(c),0.,0.,0.,1.); return Y*X*Z; }
void main(){
  old=clamp((age_-28.)/40.,0.,1.15); fem=woman_;
  vec3 sum=vec3(0.); float A=0.;
  int N=pass<.5?4:1;
  mat3 R=pose();
  for(int k=0;k<N;k++){
    vec2 j=N==1?vec2(0.):vec2(float(k%2),float(k/2))*.5-.25;
    vec2 uv=(gl_FragCoord.xy+j-.5*res)/res.y*zoom;
    vec3 ro=vec3(uv.x*.86,uv.y*.86-.44,11.), rd=normalize(vec3(uv.x*.14,uv.y*.14,-11.));
    ro=transpose(R)*ro; rd=transpose(R)*rd;
    float t=8.5; vec2 h=vec2(1.,0.);
    for(int i=0;i<150;i++){ h=scene(ro+rd*t); if(h.x<.0012||t>14.) break; t+=h.x*.62; }
    if(t>14.||h.x>.02){ if(pass>.5){ o=vec4(0.,0.,0.,1.); return; } continue; }
    vec3 p=ro+rd*t; float m=h.y;
    if(pass>.5&&pass<1.5){ o=vec4(m/9.,0.,0.,1.); return; }
    vec3 n=normal(p, m==2.||m==3.?.004:.0025);
    if(pass>1.5){ vec3 w=R*n; o=vec4(w*.5+.5,1.); return; }
    vec3 q=vec3(abs(p.x),p.yz);
    // Fine skin: pores, lines on the forehead and beside the eyes
    if(m==1.){
      float e=.0035; float W=0.;
      float fy=p.y*22.+sin(p.x*5.)*.8+noise(p*3.)*2.;
      vec3 g=vec3(0.);
      float fore=smoothstep(.22,.34,p.y)*smoothstep(.78,.6,p.y)*smoothstep(.55,.2,q.x)*smoothstep(.2,.7,old);
      g.y+=cos(fy)*fore*.20;
      float frown=smoothstep(.08,.16,p.y)*smoothstep(.34,.24,p.y)*exp(-pow((q.x-.055)/.020,2.))*brow_*smoothstep(.1,.6,old); g.x+=sign(p.x)*frown*.5*(q.x<.055?-1.:1.);
      vec2 c=q.xy-vec2(.47,-.01); float an=atan(c.y,c.x); float crow=smoothstep(.02,.06,length(c))*smoothstep(.24,.08,length(c))*step(0.,c.x)*smoothstep(.15,.8,old);
      g.xy+=vec2(-c.y,c.x)/max(length(c),.02)*cos(an*13.)*crow*.28*vec2(sign(p.x),1.);
      g+=(vec3(noise(p*55.),noise(p*55.+9.),noise(p*55.+17.))-.5)*.16*(.6+.5*old);
      g+=(vec3(noise(p*17.),noise(p*17.+9.),noise(p*17.+17.))-.5)*.10*(.3+old);
      n=normalize(n+g);
    }
    vec3 wn=R*n, v=vec3(0.,0.,1.);
    vec3 L=normalize(vec3(-.62,.62,.62)), F=normalize(vec3(.8,.1,.55)), B=normalize(vec3(.75,.35,-.55));
    float sh=shadow(p+n*.012, transpose(R)*L), ao=hollow(p,n);
    float nl=dot(wn,L);
    vec3 alb=vec3(.5); float gl=18., ks=.12; float wrap=0.; float s2;
    float my=-.655*long_;
    if(m==1.){
      alb=pow(skin_,vec3(1.9));
      float red=exp(-dot((q-vec3(.38,-.34,.62))/vec3(.19,.16,.3),(q-vec3(.38,-.34,.62))/vec3(.19,.16,.3)))*.9+exp(-dot((p-vec3(0.,-.36,1.))/vec3(.14,.13,.2),(p-vec3(0.,-.36,1.))/vec3(.14,.13,.2)))*.8;
      alb*=mix(vec3(1.),vec3(1.04,.80,.76),clamp(red,0.,1.)*.75);
      alb*=1.-.16*(fbm(p*6.)-.4)-.12*old*smoothstep(.5,.75,noise(p*9.+5.));
      float mw=.245*mouth_;
      float lp=smoothstep(.085*lips_,.055*lips_,abs(p.y-my+.006-smile_*.03*smoothstep(.05,.22,q.x))*(1.+1.4*pow(q.x/mw,2.)))*smoothstep(mw*1.06,mw*.9,q.x)*smoothstep(.55,.65,p.z);
      alb=mix(alb,pow(skin_,vec3(1.9))*vec3(.78,.40,.38),lp*mix(.55,.95,fem));
      // Eyebrows: short hairs in an arch
      float bx=q.x-.285*apart_, by=p.y-.185-.035*brow_*0.-.045*cos(bx*5.5)+.03*smoothstep(.0,.25,bx);
      float eb=smoothstep(.048*mix(1.2,.75,fem)*mix(1.,.45,smoothstep(0.,.24,bx)),.012,abs(by))*smoothstep(-.20,-.15,bx)*smoothstep(.24,.15,bx)*step(.4,p.z);
      eb*=.55+.6*noise(vec3(q.x*60.+p.y*40.,p.y*30.-q.x*12.,2.));
      alb=mix(alb,mix(hairColour_*.8,vec3(.5),grey_*.5),clamp(eb*mix(1.15,.9,fem),0.,1.));
      // Lashes and the dark line of the lid
      vec3 e=q-vec3(.285*apart_,-.005,.605);
      float rim=smoothstep(.030,.0,abs(length(e)-.180))*step(.4,p.z);
      if(fem<.5){ float stub=smoothstep(-.30,-.55,p.y)*smoothstep(-.35,.1,p.z)*(1.-beard_); alb=mix(alb,alb*vec3(.78,.77,.80),stub*.40); }
      wrap=.22; ks=.20; gl=14.;
    } else if(m==2.||m==3.){
      float r; if(m==2.) strands(p,r); else beards(p,r);
      vec3 hc=mix(hairColour_*1.25, vec3(.66,.63,.58), clamp(grey_*(m==3.?1.05:1.)+ (r-.5)*.5*grey_,0.,1.));
      alb=hc*hc*(.16+1.9*r*r+.5*r)*1.25; ks=.25; gl=10.; wrap=.1;
    } else if(m==4.){
      alb=pow(coat_,vec3(1.7))*1.2*(.80+.28*noise(p*vec3(70.,70.,70.))); ks=.03; gl=6.;
      alb*=1.-.25*smoothstep(.02,.0,abs(fract(p.x*9.)-.5)-.48)*0.;
    } else if(m==5.){ alb=vec3(.72,.70,.63)*(.94+.08*noise(p*50.)); ks=.05;
    } else if(m==6.){ alb=pow(tieColour_,vec3(1.6))*(.8+.4*noise(p*vec3(60.,18.,18.))); ks=.16; gl=12.;
    } else if(m==7.){ alb=fem>.5?vec3(.45,.36,.2):vec3(.34,.28,.16); ks=.9; gl=30.;
    } else if(m==8.){
      vec3 e=q-vec3(.285*apart_,-.005,.605); vec3 look=normalize(vec3(turn_*-.25*sign(p.x)*0.,.0,1.));
      vec3 en=normalize(e);
      vec3 gaze=normalize(transpose(R)*vec3(R[2].x*.55,.0,1.)); gaze.x*=sign(p.x);
      float c=acos(clamp(dot(en,normalize(vec3(gaze.x,gaze.y-.02,gaze.z))),-1.,1.));
      float ir=.44*mix(1.,1.1,eye_-1.);
      alb=mix(vec3(.60,.56,.50), eyes_*eyes_*(.55+.9*noise(vec3(atan(en.x,en.y)*6.,c*10.,1.))), smoothstep(ir+.03,ir-.03,c));
      alb=mix(alb, eyes_*.25, smoothstep(.06,.0,abs(c-ir)));
      alb=mix(alb, vec3(.015), smoothstep(.19,.15,c));
      // The lid throws a shadow on the ball
      alb*=mix(.42,1.,smoothstep(.075,.015,e.y)); ks=1.2; gl=220.; n=normalize(mix(n,en,.5)); wn=R*n*vec3(1.);
    }
    float dif=clamp((nl+wrap)/(1.+wrap),0.,1.)*mix(sh,1.,wrap*.25);
    vec3 warm=m==1.?vec3(1.,.97-.0*sh,.93):vec3(1.,.97,.92);
    vec3 col=alb*(warm*2.5*dif + vec3(.50,.52,.58)*.42*clamp(.5+.5*dot(wn,F),0.,1.)*ao + vec3(.34,.33,.34)*.8*ao*(.55+.45*wn.y) + vec3(.9,.85,.75)*.35*pow(clamp(dot(wn,B),0.,1.),1.5)*ao);
    if(m==1.) col+=vec3(.55,.14,.07)*alb*.30*smoothstep(-.35,.15,nl)*smoothstep(.55,.05,nl);           // blood under thin skin
    vec3 H=normalize(L+v); float sp=pow(clamp(dot(wn,H),0.,1.),gl)*ks*sh;
    if(m==2.||m==3.){ vec3 T=normalize(cross(wn,vec3(0.,0.,1.))+vec3(.001)); float th=dot(T,H); sp=pow(max(0.,1.-th*th),12.)*.16*(sh*.8+.2)*clamp(nl+.4,0.,1.); }
    col+=sp*vec3(1.,.96,.9);
    float fr=pow(1.-clamp(wn.z,0.,1.),3.); col+=fr*.05*vec3(.8,.85,1.)*ao;
    col=pow(col*.80/(1.+col*.25),vec3(1./2.1));
    sum+=col; A+=1.;
  }
  if(A<.5){ o=vec4(0.); return; }
  o=vec4(sum/A, A/float(N));
}`;

let gl, prog, at;
function ready() {
  if (gl) return;
  const c = document.createElement('canvas');
  gl = c.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
  if (!gl) throw Error('no WebGL2');
  const sh = (t, s) => {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x));
    return x;
  };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  at = (n) => gl.getUniformLocation(prog, n);
}
// pass 0: as it looks, 1: what each place is made of, 2: which way it faces
export function trace(person, w, h, pass = 0, zoom = 3.62) {
  ready();
  const q = { ...PLAIN, ...person };
  gl.canvas.width = w;
  gl.canvas.height = h;
  gl.viewport(0, 0, w, h);
  gl.uniform2f(at('res'), w, h);
  gl.uniform1f(at('pass'), pass);
  gl.uniform1f(at('zoom'), zoom);
  for (const n of NAMES) gl.uniform1f(at(n + '_'), q[n]);
  for (const n of COLOURS) gl.uniform3fv(at(n + '_'), q[n]);
  // In strips, so that the card is never kept from others for long
  gl.enable(gl.SCISSOR_TEST);
  const px = new Uint8Array(w * h * 4),
    S = 60;
  for (let y = 0; y < h; y += S) {
    gl.scissor(0, y, w, S);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
  }
  gl.disable(gl.SCISSOR_TEST);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const o = new Uint8ClampedArray(px.length);
  for (let y = 0; y < h; y++) o.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  return o;
}
const project = (q, [x, y, z], W, H, zoom) => {
  // The same turn as pose() in the shader, for the marks a style needs
  const a = q.turn,
    X = Math.cos(a) * x - Math.sin(a) * z,
    k = H / zoom;
  return [W / 2 + X * k, H / 2 - (y + 0.44 * 1) * k];
};
// Made ready like a photograph: even tones, masks, marks. Then any style can draw it
export function modelled(key, person, W = 960, H = 1200, zoom = 3.62) {
  const q = { ...PLAIN, ...person },
    look = trace(q, W, H, 0, zoom),
    what = trace(q, W, H, 1, zoom),
    id = (i) => Math.round((what[i * 4] / 255) * 9),
    of = (...n) => blur(make(W, H, (x, y, i) => (n.includes(id(i)) ? 1 : 0)), 1.2),
    back = of(0),
    tone = make(W, H, (x, y, i) => {
      const a = look[i * 4 + 3] / 255,
        l = (look[i * 4] * 0.3 + look[i * 4 + 1] * 0.59 + look[i * 4 + 2] * 0.11) / 255,
        r = Math.hypot((x / W - 0.5) * 1.5, (y / H - 0.42) * 1.15);
      const wall = clamp(0.5 + 0.62 * step(0.25, 0.72, r));
      return clamp(l * 1.12 * a + wall * (1 - a));
    });
  // A knife needs an eye to be dark: the iris is taken down, the white left
  const full = map(tone, (v, i) => (id(i) === 8 ? (v < 0.5 ? v * 0.3 : v) : v));
  const P = (v) => project(q, v, W, H, zoom),
    ring = (x, y, z, rx, ry) => [...Array(6)].map((_, k) => P([x + Math.cos((k * Math.PI) / 3) * rx, y + Math.sin((k * Math.PI) / 3) * ry, z]));
  const marks = {
    leftEye: ring(-0.285, 0, 0.77, 0.14, 0.05), rightEye: ring(0.285, 0, 0.77, 0.14, 0.05), leftPupil: [P([-0.285, 0, 0.77])], rightPupil: [P([0.285, 0, 0.77])],
    nose: [P([-0.1, -0.36, 0.95]), P([0, -0.4, 1.05]), P([0.1, -0.36, 0.95])], crest: [P([0, 0.05, 0.8]), P([0, -0.2, 0.95]), P([0, -0.35, 1.05])],
    outerLips: ring(0, -0.66, 0.85, 0.2, 0.07),
    contour: [[-0.7, 0, 0.1], [-0.62, -0.5, 0.2], [-0.4, -0.9, 0.3], [0, -1.12, 0.5], [0.4, -0.9, 0.3], [0.62, -0.5, 0.2], [0.7, 0, 0.1]].map(P),
  };
  if (marks.leftEye[0][0] > marks.rightEye[0][0]) [marks.leftEye, marks.rightEye, marks.leftPupil, marks.rightPupil] = [marks.rightEye, marks.leftEye, marks.rightPupil, marks.leftPupil];
  const e = P([0, 0, 0]),
    hexes = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
  const lips = blur(make(W, H, (x, y, i) => (id(i) === 1 && Math.hypot((x - marks.outerLips.reduce((a, v) => a + v[0] / 6, 0)) / 82, (y - marks.outerLips.reduce((a, v) => a + v[1] / 6, 0)) / 26) < 1 ? 1 : 0)), 5);
  return {
    key, W, H, tone, full, hair: of(2), beard: of(3), linen: of(5), tie: of(6), skin: of(1, 8), coat: of(4), back, lips, marks, person: map(back, (v) => 1 - v),
    close: [e[0], e[1] + 20, 860],
    hairColour: hexes(q.hairColour.map((v) => v * (1 - q.grey) * 1.3 + 0.62 * q.grey)), skinColour: hexes(q.skin), coatColour: hexes(q.coat.map((v) => v * 1.3)), tieColour: hexes(q.tieColour), eyes: hexes(q.eyes), wall: '#7a7155',
    look,
  };
}
