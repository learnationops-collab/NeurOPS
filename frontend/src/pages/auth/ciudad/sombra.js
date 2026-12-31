// La luz de la ciudad del Portal, en WebGL2: el cielo, la luna, el agua con el reflejo y el color del edificio encendido.
// Viene tal cual del diseño «Home Learnation» (Mario, 31/12/2026).

const COMMON = `#version 300 es
precision highp float;precision highp int;
const vec3 C1=vec3(.42,.23,1.),C2=vec3(1.,.13,.44),C3=vec3(.06,.72,.36),C4=vec3(.04,.62,.82),C5=vec3(.16,.33,1.),WARM=vec3(1.,.55,.2);
vec3 gc(int i){return i==1?C1:i==2?C2:i==3?C3:i==4?C4:C5;}
float CXX(int i){return i==0?182.:i==1?427.:i==2?693.:i==3?959.:1235.;}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
float fb2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fb3(vec3 p){return .55*n3(p)+.3*n3(p*2.1+3.)+.15*n3(p*4.3+7.);}
`;
export const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
export const DRAW = COMMON + `
uniform sampler2D a0,a1;uniform vec2 uRes;uniform float uT,uLuz;uniform float uHot[5];
out vec4 o;
vec3 moon(vec2 a,inout float cov){
 vec2 d=(a-vec2(1256,262))/40.;float r=length(d);vec3 c=vec3(0);
 c+=vec3(.55,.42,1.)*(.24*exp(-max(r-1.,0.)*1.05)+.09*exp(-max(r-1.,0.)*.3));
 if(r<1.04){vec3 n=vec3(d.x,-d.y,sqrt(max(1.-r*r,0.)));vec3 l=normalize(vec3(-.5,.5,.62));
  float cr=fb3(n*3.1+4.),k=0.;
  for(int i=0;i<7;i++){float f=float(i);vec3 q=normalize(vec3(h1(f+1.)*1.7-.85,h1(f+7.)*1.7-.85,.75));float e=distance(n,q)/(.13+.17*h1(f+3.));k+=smoothstep(1.,.75,e)*.2-smoothstep(.16,.0,abs(e-1.))*.13;}
  float nl=dot(n,l)-(cr-.5)*.35;
  float wrap=clamp((nl+.55)/1.55,0.,1.);
  vec3 sss=vec3(1.,.36,.62)*smoothstep(-.55,.12,nl)*smoothstep(.62,.0,nl)*.62;
  float thin=pow(1.-n.z,2.2);
  vec3 s=vec3(1.05,.93,1.12)*pow(wrap,1.25)*(1.-k*1.7)*(.45+.9*cr)*.66+sss*.75+vec3(.62,.36,1.)*thin*.42+vec3(.07,.035,.14);
  float m=smoothstep(1.03,.97,r);c=mix(c,s,m);cov=m;}
 return c;}
vec3 sky(vec2 a,float st0){
 float y=clamp(a.y/560.,-.4,1.);
 vec3 c=mix(vec3(.004,.006,.03),vec3(.014,.022,.13),smoothstep(-.1,.45,y));
 c=mix(c,vec3(.11,.03,.27),smoothstep(.38,.72,y));c=mix(c,vec3(.52,.07,.33),smoothstep(.66,.95,y));
 float nb=fb2(a*vec2(.0032,.0052)+vec2(uT*.006,2.));c*=.72+.62*nb;c+=vec3(.12,.05,.3)*smoothstep(.52,.85,nb)*(1.-y)*.55;
 vec2 g=a/17.,i=floor(g),f=fract(g)-.5;float h=h2(i+3.);
 if(h>.86&&st0>.5){vec2 q=f-(vec2(h2(i+9.),h2(i+17.))-.5)*.7;float s=.5+.5*sin(uT*(.6+h2(i)*1.6)+h*90.);c+=vec3(.85,.86,1.)*smoothstep(.085*(.35+h2(i+5.)),0.,length(q))*(.25+.9*s)*(1.-smoothstep(.45,.8,y));}
 float cov=0.;vec3 m=moon(a,cov);c=c*(1.-cov)+m;
 float cl=fb2(vec2(a.x*.0042+uT*.012,a.y*.022));c+=vec3(.42,.16,.5)*smoothstep(.5,.8,cl)*smoothstep(330.,430.,a.y)*.34;
 vec2 b=a-vec2(427,392);float an=.62*sin(uT*.24)-.12;vec2 q=vec2(b.x*cos(an)+b.y*sin(an),b.x*sin(an)-b.y*cos(an));
 if(q.y>0.){float wd=5.+q.y*.24;float e=smoothstep(wd,wd*.12,abs(q.x));c+=vec3(1.,.52,.82)*e*exp(-q.y*.0042)*.36*(.65+.7*n2(vec2(q.x*.03,q.y*.014-uT*.35)));}
 float st=mod(uT,11.)/1.1;if(st<1.){vec2 p0=vec2(620,150)+vec2(-300,120)*st,dr=normalize(vec2(-300,120)),e=a-p0;float al=dot(e,-dr);float pr=length(e+dr*al);c+=vec3(1.,.9,1.)*smoothstep(1.8,0.,pr)*step(0.,al)*exp(-al*.022)*sin(st*3.14)*1.3;}
 return c;}
vec4 city(vec2 p){
 vec2 u=vec2((p.x+180.)/1800.,(560.-p.y)/400.);if(u.y<0.||u.y>1.||u.x<0.||u.x>1.)return vec4(0);
 vec4 c=texture(a0,u),l=texture(a1,u);c.rgb=pow(c.rgb/max(c.a,.001),vec3(2.2))*c.a;
 float hot=p.x<288.?uHot[0]:p.x<565.?uHot[1]:p.x<820.?uHot[2]:p.x<1097.?uHot[3]:uHot[4];
 c.rgb+=WARM*l.a*hot*1.2;return c;}
void main(){
 float k=max(uRes.x/1800.,uRes.y/900.);vec2 f=gl_FragCoord.xy;
 vec2 a=vec2((f.x-uRes.x*.5)/k+720.,562.-(f.y-uRes.y*.5)/k);vec3 c;
 if(a.y>560.){
  float dp=120./max(a.y-440.,1.);
  vec2 w=vec2((a.x-720.)*.01*dp,dp*22.);float amp=smoothstep(560.,760.,a.y);
  float r1=n2(vec2(w.x*2.2+uT*.18,w.y*3.2-uT*.42))-.5,r2=n2(vec2(w.x*5.4-uT*.3,w.y*7.5+uT*.6))-.5;
  vec2 b=a+vec2(r1*10.+r2*5.,r1*22.+r2*9.)*(.2+.8*amp);b.y=max(b.y,561.);
  vec3 rf=sky(vec2(b.x,880.-b.y),0.);vec4 t=city(vec2(b.x,1120.-b.y));rf=rf*(1.-t.a)+t.rgb;
  c=mix(vec3(.006,.01,.05),rf,mix(.78,.24,smoothstep(562.,960.,a.y)));
  float sp=smoothstep(.62,.95,n2(vec2(w.x*7.,w.y*13.-uT*.9))+r1*.35);
  c+=vec3(.9,.72,1.15)*sp*exp(-pow((a.x-1256.)/(56.+(a.y-560.)*.42),2.))*.95;
  c+=vec3(.3,.2,.62)*sp*.09;
  for(int i=0;i<5;i++){float dx=(a.x-CXX(i))/(74.+(a.y-560.)*.14);c+=gc(i+1)*exp(-dx*dx)*(.03+.17*uHot[i])*(.6+.9*sp)*smoothstep(1000.,560.,a.y);}
 }else{
  c=sky(a,1.);
  for(int i=0;i<5;i++){vec2 d=(a-vec2(CXX(i),450.))/vec2(160.,210.);c+=gc(i+1)*uHot[i]*exp(-dot(d,d)*2.2)*.46;}
 }
 vec2 v=f/uRes-.5;c*=1.-.55*dot(v,v);
 c*=.95*uLuz;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 c=pow(c,vec3(1./2.2));c+=(h2(f+fract(uT)*61.)-.5)*.022;
 o=vec4(c,1);
}`;
