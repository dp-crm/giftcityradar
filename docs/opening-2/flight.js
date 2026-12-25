/* GIFT City Radar, second opening: one dive from space to GIFT City in morning light.
   Plain WebGL2, no libraries, no model files.
   Ground: Sentinel-2 pictures of November and December 2026, each about three times closer than the last.
   Clouds: weather satellites. Air: worked out from how sunlight scatters, the same rule from space to street.
   Buildings: open map outlines, raised to their height, with fronts, shade and shadows drawn below.
   Units are kilometres east, north and up from 23.1605 N, 72.6845 E. */
{
const hero = document.querySelector('.hero'), cv = document.getElementById('zoom'), place = document.getElementById('place'), hud = document.getElementById('hud');
const $ = id => document.getElementById(id), root = 'img/';
const HALF = [2.2, 5.4, 17, 54, 170, 540, 1700];                 // km from centre to edge of each picture
const net = navigator.connection || {};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || net.saveData || /2g/.test(net.effectiveType || '');
const seen = { get: () => { try { return sessionStorage.getItem('gcrFlight2'); } catch { return null; } }, set: () => { try { sessionStorage.setItem('gcrFlight2', '1'); } catch {} } };
const done = () => { hero.classList.add('landed'); hero.classList.remove('flying'); place.textContent = ''; seen.set(); };
const poster = () => { hero.classList.add('poster'); done(); };
const rad = Math.PI / 180, SA = 152 * rad, SE = 33 * rad, SUN = [Math.sin(SA) * Math.cos(SE), Math.cos(SA) * Math.cos(SE), Math.sin(SE)];   // about 9.30 in the morning, late December

/* ---- Shaders ---- */
const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform vec3 O,F,Rt,Up,sun;uniform vec2 tanf,nf;uniform float shift,time;
const float R=6371.,PI=3.14159265,E=5.2;
vec4 pj(vec3 p){vec3 v=p-O;float w=dot(v,F);return vec4(dot(v,Rt)/tanf.x,dot(v,Up)/tanf.y+shift*w,(nf.y+nf.x)/(nf.y-nf.x)*w-2.*nf.x*nf.y/(nf.y-nf.x),w);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*ns(p);p=mat2(.8,-.6,.6,.8)*p*2.03+7.1;w*=.5;}return a;}
// Air: blue light scatters most, dust scatters all colours. H is how fast the air thins with height.
const vec3 BR=vec3(.0058,.0135,.0331);const float BM=.030,HR=8.,HM=1.3;
vec3 sunT(float h,float mu){h=max(h,0.);float ch=1./(max(mu,0.)+.035*exp(-max(mu,0.)*9.));float blk=smoothstep(-.035,.03,mu+sqrt(2.*h/R));return exp(-(BR*HR*exp(-h/HR)+BM*1.1*HM*exp(-h/HM))*ch)*blk;}
float pR(float c){return .0596831*(1.+c*c);}
float pM(float c){const float g=.74;return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
// light added and light kept along a line of sight of length t
vec3 airlight(vec3 d,float t0,float t1,out vec3 T,float j){float c=dot(d,sun),r=pR(c),m=pM(c);vec3 L=vec3(0),od=vec3(0);const int N=12;float len=t1-t0,px=0.;vec3 C=vec3(O.xy,O.z+R);bool in_=O.z<60.;
 for(int i=0;i<N;i++){float u=(float(i)+1.)/float(N);float x=in_?u*u*len:u*len,ds=x-px;vec3 p=C+d*(t0+px+ds*mix(.5,j,in_?.10:.55));px=x;float l=length(p),h=l-R,mu=dot(p,sun)/l;
  float a=exp(-max(h,0.)/HR),b=exp(-max(h,0.)/HM)*BM;vec3 e=(BR*a+b*1.1)*ds;vec3 s=sunT(h,mu);
  L+=exp(-od-e*.5)*(s*(BR*a*r+b*m)+(BR*a+b)*vec3(.030,.034,.040)*smoothstep(-.12,.25,mu))*ds;od+=e;}
 T=exp(-od);return L*E;}
vec3 skyC(vec3 d){float e=max(d.z,0.);vec3 c=mix(vec3(.50,.60,.70),vec3(.17,.30,.56),pow(e,.42));float s=max(dot(d,sun),0.);return c*.82+vec3(1.,.84,.62)*(pow(s,8.)*.35+pow(s,900.)*18.);}
const vec3 SUNC=vec3(1.,.900,.735)*.92,AMB=vec3(.150,.205,.290)*1.5;    // sunlight and skylight at the ground, already divided by pi
vec3 haze(vec3 c,vec3 d,float t){t*=mix(1.,.30,smoothstep(1.,8.,O.z));vec3 e=exp(-(BR+BM*1.1)*t);float s=max(dot(d,sun),0.);return c*e+(vec3(.40,.50,.62)+vec3(.5,.36,.2)*pow(s,6.))*(1.-e);}`;
const SHADE = `
uniform highp sampler2DShadow Sh;uniform vec3 S1,S2;
float shadow(vec3 p,vec3 n){p+=n*.0016;vec3 q=vec3(dot(p,S1),dot(p,S2),dot(p,sun))/2.1;if(max(max(abs(q.x),abs(q.y)),abs(q.z))>.98)return 1.;q=q*.5+.5;q.z=1.-q.z-.0006;float s=0.;const float k=.62/2048.;
 for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;s+=texture(Sh,vec3(q.xy+o*k,q.z));}return s*.25;}`;
const GROUND_V = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,.99999,1);}`;
const GROUND_F = COMMON + SHADE + `
in vec2 q;out vec4 o;
uniform sampler2D T[8],World,India,Region;uniform float H[7];uniform vec2 LL;uniform vec2 Riv[10];uniform float patchOn,cloud,relief,foot,city,puffs;
float hgt(vec2 m){vec2 u=vec2(m.x,-m.y)/3800.+.5;float e=smoothstep(.49,.36,max(abs(u.x-.5),abs(u.y-.5)));float h=textureLod(Region,vec2(u.x,u.y*.5),0.).r;h=max(h-.05,0.);return h*h*8.6*e;}
vec2 geo(vec3 n){float sl=sin(LL.x),cl=cos(LL.x);return vec2((LL.y+atan(n.x,n.z*cl-n.y*sl))/6.2831853+.5,.5-asin(clamp(n.z*sl+n.y*cl,-1.,1.))/PI);}
float n3(vec3 p){float z=floor(p.z);return mix(ns(p.xy+z*17.3),ns(p.xy+z*17.3+17.3),smoothstep(0.,1.,p.z-z));}
// today's clouds: the whole Earth, and a sharper piece around India
float cld(vec3 n,vec2 dx,vec2 dy){vec2 u=geo(n);float v=clamp(u.y,.003,.997)*.5;float c=textureGrad(World,vec2(u.x,v),dx*vec2(1,.5),dy*vec2(1,.5)).r;
 vec2 k=(u-vec2(2503./4096.,546./2048.))/vec2(682./4096.,500./2048.);float e=smoothstep(.5,.42,max(abs(k.x-.5),abs(k.y-.5)));if(e>0.)c=mix(c,textureGrad(India,k,dx*6.,dy*4.1).r,e);
 float w=smoothstep(9000.,1500.,O.z);if(w>0.&&c>.01){vec2 m=n.xy*R;float f=fbm(m*.022+3.)*.62+fbm(m*.09)*.38;c=mix(c,clamp(c*1.5*smoothstep(.20,.72,f+c*.42),0.,1.),w*.8);}return c;}
float spark(vec2 m,float z,float w){vec2 g=m/z,i=floor(g),f=fract(g)-.5;vec2 j=(vec2(h1(i),h1(i+7.3))-.5)*.62;return step(1.-w*.62,h1(i+3.7))*exp(-dot(f-j,f-j)*46.)*(.35+4.*pow(h1(i+1.9),5.));}
float puff(vec3 p){vec3 w=p*vec3(.62,.62,1.05);return n3(w)*.50+n3(w*2.2+5.)*.26+n3(w*4.9+9.)*.15+n3(w*10.7+3.)*.09;}
uniform vec3 aimAt;
float cuml(vec3 w){float e=(w.z-1.7)/1.5;if(e<0.||e>1.)return 0.;vec3 ax=aimAt-O;float al=clamp(dot(w-O,ax)/dot(ax,ax),0.,1.);float hole=smoothstep(.9,1.5,length(w-O-ax*al)/(.10+2.5*al));if(hole<=0.)return 0.;float cover=smoothstep(.35,.8,ns(w.xy*.13+3.1));return hole*smoothstep(.60,.70,puff(w)-.15*e+.14*cover-.03)*smoothstep(0.,.10,e)*smoothstep(1.,.55,e);}
void main(){
 vec3 d=normalize(F+Rt*q.x*tanf.x+Up*(q.y-shift)*tanf.y);float j=h1(gl_FragCoord.xy+fract(time)*61.);
 vec3 C=vec3(O.xy,O.z+R);float b=dot(C,d),c=dot(O.xy,O.xy)+O.z*O.z+2.*O.z*R,k=b*b-c;bool hit=k>=0.&&b<0.;
 float top=90.,ka=b*b-(c-2.*R*top-top*top),a0=0.,a1=0.;if(ka>0.){a0=max(-b-sqrt(ka),0.);a1=max(-b+sqrt(ka),0.);}
 vec3 col,Tr=vec3(1),L=vec3(0);float t=0.;
 if(!hit){                                               // stars, and the thin bright edge of the air
  vec2 g=d.xy*300./(1.+abs(d.z));vec2 gi=floor(g);float sz=h1(gi);float st=step(.984,sz)*smoothstep(.42,.0,length(fract(g)-.5))*(.05+.9*pow(fract(sz*911.),10.));
  float mw=exp(-pow(dot(d,normalize(vec3(.55,-.35,.75)))*3.4,2.));mw*=.30+.8*(n3(d*5.)*.6+n3(d*13.)*.4)-.6*smoothstep(.45,.75,n3(d*8.+5.)*.6+n3(d*21.)*.4);
  col=(vec3(.0012,.0022,.005)+vec3(.018,.021,.030)*max(mw,0.)+st*vec3(.85,.92,1.))*smoothstep(12.,60.,O.z);
  if(a1>a0)L=airlight(d,a0,a1,Tr,j);col=col*Tr+L;
  float sd=max(dot(d,sun),0.);col+=vec3(1.,.95,.86)*Tr*(smoothstep(.99982,.99992,sd)*60.+pow(sd,5000.)*3.+pow(sd,220.)*.16);
 }else{
  t=c/(-b+sqrt(k));vec3 n0=(C+d*t)/R;vec2 m=n0.xy*R;
  if(relief>.02&&n0.z>.3&&length(m)<2600.){              // follow the line of sight over the mountains
   float tp=9.*relief,kt=b*b-(c-2.*R*tp-tp*tp);float a=O.z<tp?0.:c<0.?0.:-b-sqrt(max(kt,0.));float st=(t-max(a,0.))/20.,x=max(a,0.)+st*j*.6,px=x;float dl=1.,pd=1.;
   for(int i=0;i<20;i++){vec3 w=C+d*x;float l=length(w);dl=l-R-hgt(w.xy/l*R)*relief;if(dl<0.)break;pd=dl;px=x;x+=st;if(x>t)break;}
   if(dl<0.){x=mix(px,x,pd/(pd-dl));vec3 w=C+d*x;t=min(x,t);n0=w/length(w);m=n0.xy*R;}
  }
  vec2 uv=geo(n0),dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
  float px=max(t*foot/max(dot(n0,-d),.10),.0002);         // km on the ground covered by one dot of the screen
  col=textureGrad(T[0],uv,dx,dy).rgb;float front=step(0.,n0.z);
  #define P(i) {vec2 u=vec2(m.x,-m.y)/H[i-1]*.5+.5;vec3 s=texture(T[i],u).rgb;col=mix(col,s,patchOn*front*(1.-smoothstep(.62,.985,max(abs(u.x-.5),abs(u.y-.5))*2.+(ns(m/H[i-1]*9.)-.5)*.10)));}
  P(7) P(6) P(5) P(4) P(3) P(2) P(1)
  vec3 A=.40*pow(col,vec3(1.6));float lum=dot(A,vec3(.3,.5,.2));
  float sea=smoothstep(.004,.022,A.b-A.r)*smoothstep(.10,.05,A.r)*smoothstep(2.,30.,O.z);
  float river=0.;if(O.z<8.&&m.x<-.6&&m.x>-2.4&&abs(m.y)<2.2){float w=9.;for(int i=0;i<9;i++){vec2 a=Riv[i],e=Riv[i+1]-a,f=m-a;w=min(w,length(f-e*clamp(dot(f,e)/dot(e,e),0.,1.)));}river=smoothstep(.24,.16,w)*smoothstep(.035,.085,col.g-col.r)*smoothstep(8.,2.,O.z)*smoothstep(2.4,2.0,-m.x);}
  // what the satellite cannot see: grain of soil, crop rows, scrub. It only shows when we are close.
  A=mix(A,vec3(.030,.052,.046)+A*.25,river);float cl=smoothstep(.030,.004,px);
  if(cl>0.){float green=smoothstep(-.004,.014,A.g-A.r),g1=fbm(m*46.),g2=fbm(m*190.+3.);vec2 fc=floor((m+vec2(ns(m*3.),ns(m*3.+9.))*.06)*7.);float an=h1(fc)*PI;float row=sin(dot(m,vec2(cos(an),sin(an)))*2.*PI/.0055)*smoothstep(.0028,.0008,px);
   float field=(1.-smoothstep(.13,.20,lum))*smoothstep(1.15,1.5,length(m-vec2(.0,.2)));
   float g3=ns(m*900.)*.6+ns(m*2300.+5.)*.4,nr=smoothstep(.0045,.0012,px);A*=max(1.+cl*(1.-river)*((g1-.47)*.70+(g2-.47)*1.1*smoothstep(.012,.002,px)+(g3-.5)*.55*nr+row*.12*field),.25);
   A=mix(A,A*vec3(.72,.80,.66),green*(1.-river)*cl*smoothstep(.46,.62,g2)*.8);
   float bush=smoothstep(.66,.74,ns(m*260.+1.7))*smoothstep(.45,.6,ns(m*31.+4.))*nr*(1.-river);A=mix(A,vec3(.045,.055,.022),bush*.75);}
  A*=1.+(fbm(m/max(px*7.,.05))-.47)*.26*(1.-sea)*smoothstep(4.,60.,O.z)*smoothstep(3000.,500.,O.z);
  vec3 n=n0;if(relief>.02&&n0.z>.3){float e=max(px*1.3,4.2);vec2 g=vec2(hgt(m+vec2(e,0))-hgt(m-vec2(e,0)),hgt(m+vec2(0,e))-hgt(m-vec2(0,e)))/(2.*e);n=normalize(n0-vec3(g,0.)*(1.+relief)*1.6);}
  float m0=dot(n0,sun),mu=dot(n,sun);vec3 st=sunT(0.,m0)*E/PI;
  float cs=0.,cc=0.,ch=0.;vec3 cn=n0;
  if(cloud>0.){float sh=R+mix(9.,22.,smoothstep(500.,6000.,O.z)),kc=b*b-(dot(C,C)-sh*sh);if(O.z>sh-R&&kc>0.){cn=(C+d*(-b-sqrt(kc)))/sh;cc=cld(cn,dx,dy)*cloud;ch=cc-cld(normalize(cn+normalize(sun-cn*dot(cn,sun))*.0040),dx,dy)*cloud;}
   cs=cld(normalize(n0+normalize(sun-n0*m0)*.0026),dx,dy)*cloud;}
  float lit=1.;if(city>0.&&max(abs(m.x),abs(m.y))<3.)lit=mix(1.,shadow(vec3(m,0.),vec3(0)),city);
  if(puffs>0.&&O.z<30.){vec2 sm=m+sun.xy/sun.z*2.2;lit*=1.-.62*puffs*cuml(vec3(sm,2.2));}
  vec3 amb=vec3(.150,.205,.290)*1.5*smoothstep(-.16,.35,m0)+vec3(.0010,.0016,.0032);
  col=A*(st*max(mu,0.)*(1.-.80*cs)*lit+amb*mix(.72,1.,lit));
  vec3 hv=normalize(sun-d);float nh=max(dot(n0,hv),0.),fr=.02+.98*pow(1.-max(dot(n0,-d),0.),5.);
  col+=st*sea*(pow(nh,220.)*.30+pow(nh,22.)*.05)*(1.-cs)*(.6+.8*fbm(m*.004));
  if(river>0.){vec2 w=vec2(ns(m*420.+time*.6)-.5,ns(m*420.-time*.5+7.)-.5)*.05;vec3 rn=normalize(vec3(w,1.));vec3 rf=reflect(d,rn);col=mix(col,col*.8+skyC(vec3(rf.xy,abs(rf.z)))*fr*lit*1.6,river);}
  // city lights where it is still night
  float night=smoothstep(.10,-.10,m0);if(night>0.){float w=textureGrad(World,vec2(uv.x,clamp(uv.y,.003,.997)*.5+.5),dx*vec2(1,.5),dy*vec2(1,.5)).r;w*=w;col+=mix(vec3(1.,.55,.20),vec3(1.,.82,.55),smoothstep(.3,1.,w))*w*night*.85*(1.-.8*cc);}
  float cm=dot(cn,sun);vec3 cw=sunT(6.,cm)*E/PI*(max(cm,0.)*.70+.06*smoothstep(-.1,.2,cm)+ch*.9*smoothstep(-.05,.2,cm))+vec3(.13,.17,.23)*smoothstep(-.12,.3,cm);cw*=.78+.44*fbm(cn.xy*R*.02+8.);
  col=mix(col,max(cw,0.),clamp(cc*1.15,0.,.97));
  L=airlight(d,a0,t,Tr,j);float up=max(dot(n0,-d),0.),kp=mix(1.,.42,smoothstep(.12,.55,up)*smoothstep(1.,12.,O.z));col=col*pow(Tr,vec3(kp))+L*kp;
 }
 // small morning clouds between 1.7 and 3.2 km, walked through in short steps
 if(puffs>0.&&O.z<34.){float z0=O.z>3.2?(3.2-O.z)/d.z:0.,z1=d.z<0.?(1.7-O.z)/d.z:(O.z<3.2?min(9.,(3.2-O.z)/max(d.z,.001)):-1.);if(O.z>3.2&&d.z>=0.)z1=-1.;if(O.z<1.7){z0=(1.7-O.z)/max(d.z,1e-4);z1=(3.2-O.z)/max(d.z,1e-4);if(d.z<=.01)z1=-1.;}
  if(z1>z0&&z0<70.){z1=min(z1,z0+9.);float A=0.;vec3 s=vec3(0);const int N=22;float sp=(z1-z0)/float(N),x=z0+sp*j;
   for(int i=0;i<N&&A<.98;i++){vec3 w=O+d*x;float dn=cuml(w);if(dn>.01){float sh=cuml(w+sun*.16)+cuml(w+sun*.42);vec3 cc=SUNC*E/PI*.42*exp(-sh*.85)*(1.+1.3*pow(max(dot(d,sun),0.),6.))+vec3(.24,.30,.38)*(.75+.4*(w.z-1.7));float a=(1.-exp(-dn*sp*9.))*(1.-A);s+=cc*a;A+=a;}x+=sp;}
   float f=exp(-z0*.012);col=mix(col,s/max(A,.001)*f+L*(1.-f)*1.3,A*puffs*smoothstep(60.,30.,z0));}}
 o=vec4(max(col,0.),1);}`;

/* Buildings: glass towers, flats with balconies, offices with bands, and small plastered houses */
const CITY_V = COMMON + `
in vec3 a;in vec4 b;in vec3 c;out vec3 wp;flat out vec3 nn;out vec2 uv;flat out vec4 info;
void main(){wp=a;nn=b.y>.5?vec3(0,0,1):vec3(cos(b.x),sin(b.x),0.);uv=vec2(b.z,a.z*1000.);info=vec4(b.w,c);gl_Position=pj(a);}`;
const CITY_F = COMMON + SHADE + `
in vec3 wp;flat in vec3 nn;in vec2 uv;flat in vec4 info;out vec4 o;uniform float fade;
float bar(float x,float s,float w){float f=fwidth(x)+1e-4;float q=abs(fract(x/s+.5)-.5)*s;return mix(1.-smoothstep(w-f*.5,w+f*.5,q),min(1.,2.*w/s),clamp(f/s*1.8-.35,0.,1.));}
vec3 around(vec3 d){float a=atan(d.y,d.x)*7.,h=h1(vec2(floor(a),3.))*.30*step(.45,h1(vec2(floor(a),8.)));float e=d.z/max(length(d.xy),.05);
 vec3 g=mix(vec3(.17,.145,.11),vec3(.36,.42,.48),smoothstep(-.5,0.,e));vec3 s=skyC(vec3(d.xy,max(d.z,0.)));vec3 c=mix(g,s,smoothstep(-.03,.02,e));return mix(c,vec3(.20,.23,.27),smoothstep(h+.012,h-.012,e)*step(.001,h)*smoothstep(-.2,.0,e)*.8);}
void main(){vec3 v=wp-O;float t=length(v);vec3 d=v/t,n=nn;float kind=info.x,wl=info.y,H=info.z,sd=info.w;
 float lit=shadow(wp,n)*step(0.,dot(n,sun)),nl=max(dot(n,sun),0.);vec3 S=SUNC*E/PI*nl*lit;float z=uv.y,occ=mix(.50,1.,smoothstep(0.,16.,z));
 vec3 A=vec3(AMB)*(.62+.38*n.z)*occ+vec3(.115,.088,.060)*(1.-n.z)*occ;vec3 c;
 bool tall=kind>1.5,gift=kind>2.5;
 if(n.z>.5){                                             // roofs: slab, parapet dirt, plant, tanks and solar panels
  float r=sd;vec3 a=tall?mix(vec3(.30,.29,.27),vec3(.50,.48,.45),r):(r<.45?vec3(.52,.50,.47):r<.75?vec3(.33,.30,.27):vec3(.36,.22,.16));vec2 m=wp.xy*1000.;a*=.74+.45*fbm(m*.16)+.10*(ns(m*1.7)-.5);
  if(tall){vec2 g=m/7.+sd*9.;vec2 f=fract(g)-.5;float on=step(.60,h1(floor(g)));float w=step(max(abs(f.x)*1.3,abs(f.y)),.34)*on;float sl=step(.5,h1(floor(g)+3.));a=mix(a,mix(vec3(.42),vec3(.035,.050,.085)+.05*step(.86,fract(f.x*9.)),sl),w);}
  c=a*(S+A);}
 else if(!tall){float fh=3.3,bw=wl/max(1.,floor(wl/3.4+.5));vec3 w=sd<.3?vec3(.60,.57,.52):sd<.55?vec3(.55,.46,.36):sd<.8?vec3(.48,.47,.46):vec3(.52,.38,.30);w*=.85+.25*fbm(vec2(uv.x,z)*.5);
  float win=(1.-bar(uv.x,bw,bw*.30))*(1.-bar(z,fh,fh*.30));vec3 gl=vec3(.030,.036,.044)+around(reflect(d,n))*.10;c=mix(w*(S+A),gl,win);c=mix(c,w*1.1*(S+A),bar(z,fh,.10));}
 else{
  float fh=gift?4.1:sd>.45&&sd<.80?3.2:3.8,base=6.;bool lobby=z<base;float zz=lobby?z:z-base;float bays=max(1.,floor(wl/(sd>.45&&sd<.80?4.4:1.6)+.5)),bw=wl/bays;
  vec2 cell=floor(vec2(uv.x/bw,zz/fh));vec3 T=vec3(-n.y,n.x,0.);float far=smoothstep(.25,.8,max(fwidth(uv.x)/bw,fwidth(z)/fh));
  vec3 pn=normalize(n+T*(h1(cell+sd)-.5)*.022*(1.-far)+vec3(0,0,(h1(cell+5.)-.5)*.014*(1.-far)));vec3 rf=reflect(d,pn);
  float fr=.09+.91*pow(1.-max(dot(-d,n),0.),5.);vec3 ref=around(rf);
  float blind=mix(step(.62,h1(cell+7.7)),.38,far),room=mix(h1(cell+1.3),.5,far);
  vec3 in_=vec3(.022,.026,.032)+vec3(.10,.095,.085)*room*room*.5+blind*vec3(.20,.195,.18)*(S*.55+A)*.8;
  vec3 tint=gift?vec3(.50,.70,.92):sd<.2?vec3(.52,.72,.84):sd<.45?vec3(.62,.78,.78):vec3(.80,.86,.90);
  vec3 glass=in_*tint*(1.-fr)+ref*mix(tint,vec3(1),fr)*(fr+(gift?.34:.24));
  if(sd>.45&&sd<.80&&!gift&&!lobby){                      // flats: slabs, balconies in shade, coloured panels
   vec3 w=sd<.58?vec3(.60,.56,.50):sd<.70?vec3(.62,.61,.59):vec3(.50,.40,.32);float bal=step(.42,h1(vec2(cell.x,floor(sd*50.))));float dp=clamp((zz/fh-cell.y),0.,1.);
   vec3 wall=w*(S+A)*(.92+.12*ns(uv*.4));float hole=(1.-bar(uv.x,bw,mix(.75,.35,bal)))*(1.-bar(zz,fh,mix(.72,.24,bal)));
   vec3 deep=mix(glass,w*(S*.15+A*.55)*.7,.35)*mix(.55,.95,1.-dp*bal);c=mix(wall,deep,hole);
   float rail=bal*(1.-bar(uv.x,bw,.35))*smoothstep(.02,.06,dp)*smoothstep(.36,.32,dp);c=mix(c,mix(w*.9*(S+A),glass,.55),rail*(1.-far)+rail*far*.6);c=mix(c,w*1.12*(S+A),bar(zz,fh,.16));
  }else{
   vec3 metal=(gift?vec3(.34,.38,.43):sd>.8?vec3(.56,.54,.50):vec3(.40,.42,.44));vec3 ml=metal*(S+A);
   float slab=bar(zz,fh,lobby?.2:sd>.8&&!gift?.95:gift?.42:.34),mull=bar(uv.x,lobby?bw*4.:bw,lobby?.25:.05);
   vec3 sp=sd>.8&&!gift?ml:mix(glass*.62,ml,.35);c=mix(glass,sp,slab);c=mix(c,ml,mull*.8);
   if(sd<.45&&sd>.2&&!gift)c=mix(c,ml*1.15,bar(uv.x,bw*3.,.22));
   if(gift){float e=min(uv.x,wl-uv.x);c=mix(c,vec3(.55,.57,.60)*(S+A),smoothstep(1.3+fwidth(uv.x),1.1,e));c=mix(c,vec3(.60,.62,.64)*(S+A),smoothstep(H-5.2,H-4.8,z));c=mix(c,vec3(.03,.035,.045)+ref*.12,smoothstep(.2,.0,abs(fract(z/33.)-.5)*33.-1.2)*step(8.,z)*.75);}
   if(lobby)c*=mix(.55,.95,smoothstep(base,1.,z));}
  c=mix(c,vec3(.56,.55,.53)*(S+A),smoothstep(H-1.1,H-.9,z));
 }
 o=vec4(mix(haze(c,d,t),haze(vec3(.26,.24,.21)*(SUNC*.8+AMB),d,t),1.-fade),1);}`;

/* Roads, metres along and across */
const ROAD_V = COMMON + `
in vec3 a;in vec4 b;out vec3 wp;out vec2 uv;flat out vec2 mt;
void main(){wp=a;uv=b.xy;mt=b.zw;gl_Position=pj(a+vec3(0,0,.0003));}`;
const ROAD_F = COMMON + SHADE + `
in vec3 wp;in vec2 uv;flat in vec2 mt;out vec4 o;uniform float fade;
float ln(float x,float w){float f=fwidth(x)+1e-4;return clamp((w+f*.5-abs(x))/f,0.,1.)*min(1.,w*2./f+.25);}
void main(){vec3 v=wp-O;float t=length(v);vec3 d=v/t;float mat=mt.x,av=abs(uv.y);vec3 c;float n1=ns(uv*vec2(.5,.9)),n2=ns(uv*9.);
 if(mat<.5){c=vec3(.150,.146,.140)*(.86+.22*n1+.12*n2);c*=1.-.10*smoothstep(.6,.2,abs(abs(av-5.1)-1.75));
  if(mt.y>.5){float dash=ln(av-5.1,.09)*smoothstep(.02,.0,abs(fract(uv.x/9.)-.18)-.165);c=mix(c,vec3(.62),max(dash,max(ln(av-8.35,.08),ln(av-1.85,.08)))*.8);}
  if(mt.y>1.5){float z=step(.5,fract(uv.y/1.1))*step(1.7,av)*step(av,8.3);c=mix(c,vec3(.62),z*.8);}}
 else if(mat<1.5)c=vec3(.42,.41,.39);
 else if(mat<2.5)c=vec3(.34,.30,.26)*(.86+.28*h1(floor(uv/.6)));
 else c=vec3(.070,.098,.040)*(.6+.8*n2);
 float s=shadow(wp,vec3(0,0,1));c*=SUNC*E/PI*sun.z*s+AMB*mix(.75,1.,s);if(fade<.05)discard;o=vec4(haze(c,d,t),1);}`;

const CAR_V = COMMON + `
in vec3 a;in vec3 n;in float k;out vec3 wp;flat out vec3 nn;flat out float kk;uniform vec4 at;
void main(){float s=sin(at.w),c=cos(at.w);vec3 p=vec3(a.x*c+a.y*s,-a.x*s+a.y*c,a.z)+at.xyz;nn=vec3(n.x*c+n.y*s,-n.x*s+n.y*c,n.z);wp=p;kk=k;gl_Position=pj(p);}`;
const CAR_F = COMMON + SHADE + `
in vec3 wp;flat in vec3 nn;flat in float kk;out vec4 o;uniform vec3 paint;
void main(){vec3 v=wp-O;float t=length(v);vec3 d=v/t;float s=shadow(wp,nn);vec3 a=kk<.5?paint:kk<1.5?vec3(.02,.025,.03):vec3(.02);vec3 c=a*(SUNC*E/PI*max(dot(nn,sun),0.)*s+AMB*(.6+.4*nn.z));vec3 r=reflect(d,nn);c+=skyC(vec3(r.xy,abs(r.z)))*(.05+.5*pow(1.-max(dot(-d,nn),0.),5.))*(kk<1.5?1.:.1);o=vec4(haze(c,d,t),1);}`;

/* Trees: small round crowns, lit from the sun's side */
const TREE_V = COMMON + `
in vec4 a;out float s,t;out vec3 dd,wp;uniform float px;
void main(){vec3 p=vec3(a.xy,a.z*.60),v=p-O;t=length(v);dd=v/t;s=a.w;wp=p;gl_Position=pj(p);gl_PointSize=clamp(a.z*1.05/tanf.y*px/gl_Position.w,0.,64.);}`;
const TREE_F = COMMON + SHADE + `
in float s,t;in vec3 dd,wp;out vec4 o;uniform float fade;
void main(){vec2 p=vec2(gl_PointCoord.x*2.-1.,1.-gl_PointCoord.y*2.);float r=length(p),an=atan(p.y,p.x);float edge=.80+.10*sin(an*5.+s*40.)+.07*sin(an*11.+s*90.);if(r>edge)discard;
 vec2 g=p*3.1+s*31.;float lf=ns(g)*.6+ns(g*2.6)*.4;vec3 n=normalize(vec3(p+(vec2(ns(g*1.7),ns(g*1.7+9.))-.5)*1.1,sqrt(max(1.-r*r,.05))));vec3 N=normalize(Rt*n.x+Up*n.y-F*n.z);
 vec3 c=mix(vec3(.050,.066,.020),vec3(.120,.124,.040),s*.7+lf*.5-.15);float sh=shadow(wp,sun*.8);float l=max(dot(N,sun)*.75+.25,0.)*(.45+.9*lf);
 c*=SUNC*E/PI*l*sh*1.25+AMB*vec3(.85,.80,.62)*(.55+.45*N.z)*(.55+.6*lf);if(h1(vec2(s,s*3.))>fade)discard;o=vec4(haze(c,dd,t),1);}`;

/* The sun's view, for shadows */
const SH_V = `#version 300 es
in vec4 a;uniform vec3 S1,S2,sun;uniform float pt;void main(){vec3 p=vec3(a.xy,pt>.5?a.z*.62:a.z);gl_Position=vec4(dot(p,S1)/2.1,dot(p,S2)/2.1,-dot(p,sun)/2.1,1);gl_PointSize=a.z*.95/4.2*2048.;}`;
const SH_F = `#version 300 es
precision highp float;uniform float pt;void main(){if(pt>.5&&length(gl_PointCoord-.5)>.47)discard;}`;

const POST_F = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D S,Bl;uniform float rush,time,expo;uniform vec2 px,mid;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
vec3 bl(vec2 u,float l){vec2 e=px*exp2(l)*1.1;return (textureLod(Bl,u+e,l).rgb+textureLod(Bl,u-e,l).rgb+textureLod(Bl,u+vec2(e.x,-e.y),l).rgb+textureLod(Bl,u+vec2(-e.x,e.y),l).rgb)*.25;}
void main(){vec2 u=q*.5+.5;vec3 c=texture(S,u).rgb;
 if(rush>.004){vec2 k=u-mid;float w=min(dot(k,k)*2.2,.6);vec3 s=c;float j=h1(gl_FragCoord.xy+time);for(int i=1;i<8;i++)s+=min(texture(S,u-k*(float(i)-j)/7.*rush*w).rgb,4.);c=s/8.;}
 c+=(bl(u,1.)*.30+bl(u,3.)*.34+bl(u,5.)*.36)*.30;c*=expo;
 c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;
 c=pow(clamp(c,0.,1.),vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.24);c=mix(c,c*c*(3.-2.*c),.34);c*=1.-.22*pow(length(q*vec2(.60,.55)),2.8);
 c+=(h1(gl_FragCoord.xy+time)-.5)*.014;o=vec4(c,1);}`;
const PICK_F = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D S;void main(){vec3 c=texture(S,q*.5+.5).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(min(c,6.)*smoothstep(.75,2.2,l),1);}`;
const STREET = [[-512, -45], [-490, 45], [-469, 128], [-448, 217], [-423, 317]];
const AVENUE = [[-890, 520], [-565, 443], [-500, 427], [-328, 383], [-68, 319], [40, 293], [120, 273], [150, 265], [176, 268], [197, 283], [219, 314], [248, 352], [308, 409], [374, 458], [490, 497]];
const SOUTH = [[-716, 97], [-660, 309], [-640, 340], [-612, 361], [-592, 363], [-560, 357], [-426, 324], [-284, 289], [-235, 276], [-85, 240], [-4, 214], [40, 190], [82, 158], [120, 90], [168, -8]];
const OTHERS = [[[-850, 602], [-495, 608], [-428, 613], [-403, 612], [-290, 575], [-224, 558], [-208, 560], [-92, 580], [-60, 576], [0, 558], [99, 531], [325, 470], [380, 462]], [[-535, 440], [-515, 520], [-495, 600]], [[-332, 390], [-283, 570]], [[-60, 322], [0, 552]], [[-243, 278], [-300, 8]], [[-713, 95], [-600, 66], [-500, 24], [-440, -10], [-352, -90]]];
const FAR = [[[-1500, 640], [-910, 540]], [[327, -203], [153, -698], [60, -1250]], [[908, 218], [1563, 193]], [[574, 520], [599, 1281]],
  Array.from({ length: 33 }, (_, i) => [549 + 212 * Math.cos(i * Math.PI / 16), 156 + 212 * Math.sin(i * Math.PI / 16)]), Array.from({ length: 22 }, (_, i) => [549 + 372 * Math.cos(1.9 - i * .165), 156 + 372 * Math.sin(1.9 - i * .165)])];
const JOIN = [[-495, 24, 17], [-425, 322, 17], [-535, 436, 15], [-332, 386, 15], [-60, 318, 15], [-243, 279, 15], [-650, 322, 15], [-495, 605, 14], [-283, 573, 14], [0, 556, 14], [-713, 97, 14]];

const RIVER = [[-2.2, 1.23], [-1.67, .53], [-1.32, -.04], [-1.06, -.53], [-.88, -.88], [-.88, -1.14], [-.97, -1.54], [-1.32, -1.76], [-1.76, -1.89], [-2.2, -1.94]];   // the Sabarmati, km
const TOWERS = [-420, 440];                                       // between GIFT One and GIFT Two

const start = async () => {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return poster();
  const prog = (v, f) => { const p = gl.createProgram(); [[v, gl.VERTEX_SHADER], [f, gl.FRAGMENT_SHADER]].forEach(([s, t]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }); gl.linkProgram(p); const u = {}; let ok = false; return { p, use() { if (!ok) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p)); ok = true; } gl.useProgram(p); }, u: n => n in u ? u[n] : u[n] = gl.getUniformLocation(p, n), a: n => gl.getAttribLocation(p, n) }; };
  const Gd = prog(GROUND_V, GROUND_F), Po = prog(GROUND_V, POST_F), Pk = prog(GROUND_V, PICK_F);
  let Bd, Rd, Cr, Tr, Sm;                                         // the city programs compile while we are still in space
  const vao = (pr, data, parts) => { const o = gl.createVertexArray(); gl.bindVertexArray(o); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = parts.reduce((s, q) => s + q[1], 0) * 4; let of = 0; for (const [n, k] of parts) { const l = pr.a(n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, of); } of += k * 4; } return { o, buf, st, n: data.length * 4 / st }; };
  const again = (pr, v, n, k) => { const o = gl.createVertexArray(); gl.bindVertexArray(o); gl.bindBuffer(gl.ARRAY_BUFFER, v.buf); const l = pr.a(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, v.st, 0); return { o, n: v.n }; };
  const draw = (v, mode = gl.TRIANGLES) => { gl.bindVertexArray(v.o); gl.drawArrays(mode, 0, v.n); };
  const quad = vao(Gd, [-1, -1, 3, -1, -1, 3], [['p', 2]]);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = (src, i, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const load = async (n, i) => { const r = await fetch(root + n + '.webp'); if (!r.ok) throw Error(n); const b = await createImageBitmap(await r.blob()); tex(b, i, i == 0 || i == 8); return b; };
  // texture units: 0-7 ground, 8 world clouds and lights, 9 clouds round India, 10 heights, 11 scene, 12 glow, 13 shadows
  for (const i of [1, 2, 3, 4, 5, 6, 7, 9, 10]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  const newDepth = n => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const SN = 2048, tD = newDepth(SN), S1 = [Math.cos(SA), -Math.sin(SA), 0], S2 = [-Math.sin(SA) * Math.sin(SE), -Math.cos(SA) * Math.sin(SE), Math.cos(SE)];
  await Promise.all([load('earth', 0), load('world', 8)]);
  let city, road, car, trees, ready = false;
  let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;

  /* ---- Building the city ---- */
  const cityMesh = list => {
    const v = [];
    list.forEach(([h, k, ...q], id) => {
      const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i] / 1000, q[i + 1] / 1000]);
      const H = h / 1000, n = P.length, sd = k == 3 ? .2 : (id * .61803) % 1; let run = 0;
      const wall = (a, b, z0, z1, kind) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1000, g = Math.atan2(a[0] - b[0], b[1] - a[1]); for (const [p, z, u] of [[a, z0, 0], [b, z0, L], [b, z1, L], [a, z0, 0], [b, z1, L], [a, z1, 0]]) v.push(p[0], p[1], z, g, 0, u, kind, L, h, sd); run += L; };
      P.forEach((a, i) => wall(a, P[(i + 1) % n], 0, H, k));
      const roof = [], I = P.map((_, i) => i); let guard = 200;    // ear clipping for the roof
      const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      while (I.length > 2 && guard--) for (let i = 0; i < I.length; i++) { const x = I[(i + I.length - 1) % I.length], y = I[i], z = I[(i + 1) % I.length]; if (cr(P[x], P[y], P[z]) <= 0 && guard > 20) continue; if (guard > 20 && I.some(w => w != x && w != y && w != z && cr(P[x], P[y], P[w]) >= 0 && cr(P[y], P[z], P[w]) >= 0 && cr(P[z], P[x], P[w]) >= 0)) continue; roof.push(x, y, z); I.splice(i, 1); break; }
      const top = (Q, z) => { for (const i of roof) v.push(Q[i][0], Q[i][1], z, 0, 1, 0, k, 1, h, sd); }; top(P, H);
      if (k > 1 && n < 9) { const cx = P.reduce((q, a) => q + a[0], 0) / n, cy = P.reduce((q, a) => q + a[1], 0) / n, K = P.map(a => [cx + (a[0] - cx) * .55, cy + (a[1] - cy) * .55]); K.forEach((a, i) => wall(a, K[(i + 1) % n], H, H + .006, .9)); top(K, H + .006); }
    });
    return v;
  };
  // points every few metres along a line, with the direction across it
  const walk = (R, step) => { const o = []; let u = 0; for (let i = 0; i < R.length - 1; i++) { const [a, b] = [R[i], R[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / step); for (let j = 0; j < n + (i == R.length - 2); j++) { const w = j / n; o.push([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, u + L * w]); } u += L; } o.forEach((p, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(o.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; p.push((b[1] - a[1]) / L, -(b[0] - a[0]) / L); }); return o; };
  const joinAt = (x, y, k = 1) => JOIN.some(j => Math.hypot(x - j[0], y - j[1]) < j[2] * k);
  // cross section of an avenue: [from, height, to, height, material, detail]
  const SECT = [[1.5, 0, 8.7, 0, 0, 1], [8.7, 0, 8.7, .16, 1, 1], [8.7, .16, 8.95, .16, 1, 0], [8.95, .16, 13, .16, 2, 0], [1.5, 0, 1.5, .18, 1, 1], [1.5, .18, 1.25, .18, 1, 0], [1.25, .18, .8, .18, 3, 0], [.8, .18, .8, .72, 4, 1], [.8, .72, 0, .76, 4, 0]];
  const roadMesh = () => {
    const v = [], strip = (p, q, a, za, b, zb, m, d) => { const P = (w, x, z) => v.push((w[0] + w[3] * x) / 1000, (w[1] + w[4] * x) / 1000, z / 1000, w[2], z && a == b ? x + z : x, m, d); P(p, a, za); P(q, a, za); P(q, b, zb); P(p, a, za); P(q, b, zb); P(p, b, zb); };
    for (const R of [STREET, AVENUE, SOUTH, ...OTHERS]) { const W = walk(R, 3); for (let i = 0; i < W.length - 1; i++) { const p = W[i], q = W[i + 1], cross = joinAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      if (cross) { strip(p, q, -13, 0, 13, 0, 0, 0); continue; }
      for (const [a, za, b, zb, m, d] of SECT) { strip(p, q, a, za, b, zb, m, d); strip(p, q, -a, za, -b, zb, m, d); } } }
    return v;
  };
  const box = (o, x0, x1, y0, y1, z0, z1, c) => { const f = (n, ...p) => { for (const i of [0, 1, 2, 0, 2, 3]) o.push(...p[i], ...n, ...c); };
    f([1, 0, 0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); f([-1, 0, 0], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); f([0, 1, 0], [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); f([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); f([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); f([0, 0, -1], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); };
  const build = async (pics, list) => {
    [Bd, Rd, Cr, Tr, Sm] = [[CITY_V, CITY_F], [ROAD_V, ROAD_F], [CAR_V, CAR_F], [TREE_V, TREE_F], [SH_V, SH_F]].map(a => prog(...a));
    const rest = () => new Promise(r => setTimeout(r, 24));       // leave room for the globe to keep turning
    await rest(); city = vao(Bd, cityMesh(list), [['a', 3], ['b', 4], ['c', 3]]); await rest();
    road = vao(Rd, roadMesh(), [['a', 3], ['b', 4]]); await rest();
    const c0 = [], bx = (x0, x1, y0, y1, z0, z1, k, sl = 0) => { const o = []; box(o, x0, x1, y0, y1, z0, z1, [0, 0, 0, 0]); for (let i = 0; i < o.length; i += 10) { const top = o[i + 2] == z1; c0.push(o[i] * (top ? 1 - sl * .5 : 1) / 1000, (o[i + 1] * (top ? 1 - sl : 1)) / 1000, o[i + 2] / 1000, o[i + 3], o[i + 4], o[i + 5], k); } };
    bx(-.9, .9, -2.15, 2.15, .30, .95, 0); bx(-.80, .80, -1.55, .95, .95, 1.42, 1, .28); bx(-.62, .62, -1.1, .5, 1.42, 1.47, 0); for (const y of [-1.35, 1.35]) bx(-.92, .92, y - .33, y + .33, 0, .55, 2);
    car = vao(Cr, c0, [['a', 3], ['n', 3], ['k', 1]]); await rest();
    // trees: along the avenues, and wherever the satellite sees dark green
    const T = [], P = list.map(b => { const q = b.slice(2); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); y0 = Math.min(y0, q[i + 1]); y1 = Math.max(y1, q[i + 1]); } return [x0 - 3, x1 + 3, y0 - 3, y1 + 3]; }), G = new Map(), key = (x, y) => (x >> 5) * 4096 + (y >> 5);
    for (const b of P) for (let x = b[0] >> 5; x <= b[1] >> 5; x++) for (let y = b[2] >> 5; y <= b[3] >> 5; y++) { const k = x * 4096 + y; (G.get(k) || G.set(k, []).get(k)).push(b); }
    const R8 = new Set(); for (const R of [STREET, AVENUE, SOUTH, ...OTHERS]) for (const p of walk(R, 5)) for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (a * a + b * b < 6) R8.add(Math.round(p[0] / 7 + a) * 4096 + Math.round(p[1] / 7 + b));
    const free = (x, y) => !(G.get(key(x, y)) || []).some(b => x > b[0] && x < b[1] && y > b[2] && y < b[3]) && !R8.has(Math.round(x / 7) * 4096 + Math.round(y / 7));
    for (const R of [STREET, AVENUE, SOUTH, ...OTHERS]) for (const p of walk(R, 9)) if (!joinAt(p[0], p[1], 1.4)) { for (const e of [-15.5, 15.5]) if (rnd() < .8) { const x = p[0] + p[3] * e, y = p[1] + p[4] * e; T.push(x / 1000, y / 1000, .0055 + rnd() * .0035, rnd()); } if (rnd() < .45) T.push(p[0] / 1000, p[1] / 1000, .0034, rnd()); }
    await rest();
    const wet = (x, y) => RIVER.some((a, i) => { const b = RIVER[i + 1]; if (!b) return false; const e = [b[0] - a[0], b[1] - a[1]], k = Math.max(0, Math.min(1, ((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2))); return Math.hypot(x - a[0] - e[0] * k, y - a[1] - e[1] * k) < .19; });
    const N = 900, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(pics[0], 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data; await rest();
    for (let i = 0; i < 260000 && T.length < 4 * 21000; i++) { const u = rnd(), v = rnd(), j = ((v * N | 0) * N + (u * N | 0)) * 4, [r, g, b] = [d[j], d[j + 1], d[j + 2]], X = (u * 2 - 1) * 2200, Y = (1 - v * 2) * 2200, l = r + g + b; if (!(g > r - 2 && g > b + 10 && l > 90 && l < 300) || wet(X / 1000, Y / 1000) || rnd() < (l - 120) / 230 || !free(X, Y)) continue; T.push(X / 1000, Y / 1000, .0045 + rnd() * rnd() * .0085, rnd()); if (i % 40000 == 0) await rest(); }
    trees = vao(Tr, T, [['a', 4]]); await rest();
    // shadows never change, so they are drawn once
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tD, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.viewport(0, 0, SN, SN); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, null); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    Sm.use(); gl.uniform3fv(Sm.u('S1'), S1); gl.uniform3fv(Sm.u('S2'), S2); gl.uniform3fv(Sm.u('sun'), SUN); gl.uniform1f(Sm.u('pt'), 0); draw(again(Sm, city, 'a', 3)); gl.uniform1f(Sm.u('pt'), 1); draw(again(Sm, trees, 'a', 4), gl.POINTS);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, tD);
    ready = true;
  };

  /* ---- Off-screen pictures ---- */
  const newTex = i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i == 11 ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); return t; };
  const tS = newTex(11), tB = newTex(12), fS = gl.createFramebuffer(), fA = gl.createFramebuffer(), fB = gl.createFramebuffer(), rC = gl.createRenderbuffer(), rD = gl.createRenderbuffer();
  let W = 0, Hh = 0, scale = Math.min(devicePixelRatio, matchMedia('(pointer:coarse)').matches ? 1.35 : 1.5), samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const size = () => {
    const w = Math.max(2, Math.round(cv.clientWidth * scale)), h = Math.max(2, Math.round(cv.clientHeight * scale)); if (w == W && h == Hh) return; W = cv.width = w; Hh = cv.height = h;
    const F_ = gl.RGBA16F, img = (t, i, w, h) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, F_, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); };
    img(tS, 11, w, h); img(tB, 12, w >> 1, h >> 1);
    const att = (f, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }; att(fS, tS); att(fB, tB); gl.bindFramebuffer(gl.FRAMEBUFFER, fA);
    for (;;) { gl.bindRenderbuffer(gl.RENDERBUFFER, rC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, F_, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rC); gl.bindRenderbuffer(gl.RENDERBUFFER, rD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rD); if (!samples || gl.checkFramebufferStatus(gl.FRAMEBUFFER) == gl.FRAMEBUFFER_COMPLETE) break; samples = samples > 2 ? 2 : 0; }
  };

  /* ---- The dive ---- */
  const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const END = 21, NAMES = [[5200, 1250, 'India'], [1000, 150, 'Gujarat'], [90, 11, 'Gandhinagar'], [4.6, 1.5, 'GIFT City']];
  // smooth curve through [second, value]
  const spline = K => t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const k = j => K[Math.max(0, Math.min(K.length - 1, j))], [a, b] = [k(i), k(i + 1)], sl = j => { const p = k(j - 1), q = k(j + 1); return (q[1] - p[1]) / (q[0] - p[0] || 1); }; const L = b[0] - a[0], x = Math.min(1, Math.max(0, (t - a[0]) / L)), x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * L * (i ? sl(i) : 0) + (3 * x2 - 2 * x3) * b[1] + (x3 - x2) * L * (i == K.length - 2 ? 0 : sl(i + 1)); };
  const dist = spline([[0, 21000], [2.2, 14500], [4.4, 6200], [6.4, 2300], [8.2, 760], [9.8, 240], [11.2, 78], [12.6, 25], [14, 8.4], [15.4, 3.4], [17.2, 1.75], [19, 1.12], [END, .86]].map(([t, h]) => [t, Math.log(h)]));   // km to GIFT City
  const slope = spline([[0, 1.12], [2.2, 1.0], [4.4, .80], [6.4, .66], [8.2, .62], [9.8, .68], [11.2, .80], [12.6, .82], [14, .66], [15.4, .46], [17.2, .33], [19, .25], [END, .205]]);   // how steeply we look down
  const course = spline([[0, 1.75], [2.2, 1.45], [4.4, 1.0], [6.4, .62], [8.2, .36], [9.8, .12], [11.2, -.14], [12.6, -.38], [14, -.52], [15.4, -.46], [17.2, -.18], [19, .16], [END, .42]]);   // compass direction we face
  const camera = (t, after, asp) => {
    const tall = asp < .9, D = Math.exp(dist(t)) * (tall ? mix(1.0, 1.12, ss(14, END, t)) : 1), el = slope(t), wayT = course(t) + after * .16, land = ss(16.5, END, t);
    const roll = (course(t + .12) - course(t - .12)) / .24 * (-.42) * ss(.5, 3, t) * (1 - ss(18.5, END, t)), aim = ss(300, 4, D);
    const shake = ss(200, 40, D) * ss(4, 12, D) * .0032, hd = wayT + Math.sin(t * 31) * shake * .6, pitch = el + Math.sin(t * 37 + 1) * shake * .5;
    const cp = Math.cos(el), tz = .055 * ss(6, 2, D), O = [TOWERS[0] / 1000 * aim - Math.sin(wayT) * cp * D, TOWERS[1] / 1000 * aim - Math.cos(wayT) * cp * D, Math.sin(el) * D + tz];
    let fov = mix(tall ? 50 : 36, tall ? 58 : 44, ss(9, 14, t)); fov += (tall ? 3 : 5) * ss(8, 11, t) * (1 - ss(13, 15.5, t));
    if (tall) fov = 2 / rad * Math.atan(Math.tan(fov * rad / 2) * mix(1.25, 1, ss(0, 6, t)));
    const shift = .17 * (1 - ss(0, 3.4, t)) - (tall ? .06 : .20) * ss(2.5, 5.5, t) * (1 - ss(8.6, 11.5, t)) - (tall ? .56 : .30) * land;
    const f = [Math.sin(hd), Math.cos(hd)], sp = Math.sin(pitch), cq = Math.cos(pitch), r = [f[1], -f[0], 0], v = [f[0] * sp, f[1] * sp, cq], cr = Math.cos(roll), sr = Math.sin(roll), ty = Math.tan(fov * rad / 2);
    const side = tall ? 0 : .26 * land * ty * asp;                // the towers end up right of the headline
    let F = [f[0] * cq, f[1] * cq, -sp]; if (side) { F = F.map((x, i) => x - r[i] * side); const l = Math.hypot(...F); F = F.map(x => x / l); const k = Math.hypot(F[1], F[0]); r[0] = F[1] / k; r[1] = -F[0] / k; v[0] = -F[2] * F[0] / k; v[1] = -F[2] * F[1] / k; v[2] = k; }
    return { O, F, Rt: r.map((x, i) => x * cr + v[i] * sr), Up: v.map((x, i) => x * cr - r[i] * sr), tanf: [ty * asp, ty], shift, D };
  };
  // cars keep left, as in India: road, direction, start, speed in metres a second, colour
  const PAINT = [[.62, .62, .61], [.60, .60, .60], [.34, .35, .37], [.04, .05, .07], [.40, .05, .04], [.05, .10, .24], [.55, .52, .46]];
  const CARS = [STREET, AVENUE, SOUTH, ...OTHERS.slice(0, 4)].flatMap((R, n) => { const W = walk(R, 1), L = W.length; return Array.from({ length: Math.max(3, L / 75 | 0) }, (_, i) => ({ W, d: i % 2 ? -1 : 1, a: (i * 79 + n * 37) % L, v: 10 + (i * 7 + n) % 5, c: PAINT[(i * 3 + n) % 7], lane: i % 3 ? 3.4 : 6.8 })); });
  let clear = 0, hold = 0, fade = 0;                               // clear: how far the close pictures have faded in
  const figure = x => x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : x >= 10 ? Math.round(x) : x;
  const frame = (t, after, clock) => {
    size(); const C = camera(t, after, W / Hh), { O, F, Rt, Up, tanf, shift, D } = C, nf = O[2] < 1.2 ? [.05, 60] : [.4, 160];
    const cam = p => { p.use(); gl.uniform3fv(p.u('O'), O); gl.uniform3fv(p.u('F'), F); gl.uniform3fv(p.u('Rt'), Rt); gl.uniform3fv(p.u('Up'), Up); gl.uniform3fv(p.u('sun'), SUN); gl.uniform2fv(p.u('tanf'), tanf); gl.uniform2fv(p.u('nf'), nf); gl.uniform1f(p.u('shift'), shift); gl.uniform1f(p.u('time'), clock);
      if (p.u('Sh')) { gl.uniform1i(p.u('Sh'), 13); gl.uniform3fv(p.u('S1'), S1); gl.uniform3fv(p.u('S2'), S2); } if (p.u('fade')) gl.uniform1f(p.u('fade'), fade); if (p.u('px')) gl.uniform1f(p.u('px'), Hh / 2); };
    fade = ready ? ss(26, 11, D) : 0; const on = fade > 0;
    hero.style.setProperty('--pin', (50 - shift * 50).toFixed(2) + '%');
    const unbind = i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }, bind = (i, x) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); };
    unbind(11); gl.bindFramebuffer(gl.FRAMEBUFFER, fA); gl.viewport(0, 0, W, Hh); gl.clear(gl.DEPTH_BUFFER_BIT);
    cam(Gd); gl.disable(gl.DEPTH_TEST); const u = Gd.u; gl.uniform1iv(u('T'), [0, 1, 2, 3, 4, 5, 6, 7]); gl.uniform1fv(u('H'), HALF); gl.uniform2fv(u('Riv'), RIVER.flat()); gl.uniform1i(u('World'), 8); gl.uniform1i(u('India'), 9); gl.uniform1i(u('Region'), 10); gl.uniform2f(u('LL'), 23.1605 * rad, 72.6845 * rad);
    gl.uniform3f(u('aimAt'), -.05, .25, 0); gl.uniform1f(u('patchOn'), clear); gl.uniform1f(u('relief'), clear * mix(1.2, 4.5, ss(60, 1500, O[2])) * ss(12, 60, O[2])); gl.uniform1f(u('foot'), 2 * tanf[1] / Hh); gl.uniform1f(u('cloud'), ss(90, 420, O[2])); gl.uniform1f(u('city'), fade); gl.uniform1f(u('puffs'), ready ? ss(34, 20, O[2]) * ss(1.7, 3.4, D) : 0); draw(quad);
    if (on) { gl.enable(gl.DEPTH_TEST); cam(Bd); draw(city); cam(Rd); draw(road);
      if (O[2] < 1.6) { cam(Cr); for (const c of CARS) { const L = c.W.length - 1; let k = c.a + c.d * c.v * clock; k = (k % L + L) % L; const i = Math.min(L - 1, k | 0), a = c.W[i], b = c.W[i + 1], w = k - i, e = -c.d * c.lane; gl.uniform4f(Cr.u('at'), (mix(a[0], b[0], w) + a[3] * e) / 1000, (mix(a[1], b[1], w) + a[4] * e) / 1000, .0004, Math.atan2(-a[4], a[3]) + (c.d < 0 ? Math.PI : 0)); gl.uniform3fv(Cr.u('paint'), c.c); draw(car); } }
      cam(Tr); draw(trees, gl.POINTS); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fA); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fS); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.disable(gl.DEPTH_TEST); bind(11, tS);
    unbind(12); gl.bindFramebuffer(gl.FRAMEBUFFER, fB); gl.viewport(0, 0, W >> 1, Hh >> 1); Pk.use(); gl.uniform1i(Pk.u('S'), 11); draw(quad); bind(12, tB); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); Po.use(); gl.uniform1i(Po.u('S'), 11); gl.uniform1i(Po.u('Bl'), 12); gl.uniform1f(Po.u('rush'), ss(5, 9, t) * (1 - ss(12.5, 15, t)) * .022); gl.uniform1f(Po.u('time'), clock % 7); gl.uniform1f(Po.u('expo'), mix(1.28, 1.62, ss(1500, 60, O[2]))); gl.uniform2f(Po.u('px'), 2 / W, 2 / Hh); gl.uniform2f(Po.u('mid'), .5, .5 + shift * .5); draw(quad);
    // names on the way down, and how high we are
    const nm = t < 17.4 ? NAMES.find(([a, b]) => D < a && D > b) : null, text = nm ? nm[2] : '';
    if (place.textContent != text) { place.textContent = text; place.classList.remove('in'); void place.offsetWidth; if (text) place.classList.add('in'); }
    if (hud) { const h = O[2], v = h >= 10 ? figure(h).toLocaleString('en-IN') + ' km' : h >= 1 ? h.toFixed(1) + ' km' : Math.round(h * 100) * 10 + ' m'; if (hud.textContent != v) hud.textContent = v; const c = $('hudc'), w = h > 90 ? c.dataset.a : c.dataset.b; if (c.textContent != w) c.textContent = w; }
  };

  let t = 0, clock = 0, last = 0, raf = 0, after = 0, visible = true, slow = 0, count = 0, stuck = 0;
  const HOLD = 3.4, SHOW = END - 1.4;
  const swing = a => 1 - Math.exp(-a / 9);
  const loop = n => { const ms = n - last, dt = Math.min(.05, ms / 1000 || 0); last = n; clock += dt;
    if (ms >= 400 && ++stuck > 7) { cancelAnimationFrame(raf); cv.hidden = true; return poster(); }
    if (ms > 0 && ms < 400 && t > 1) { stuck = 0; slow += ms; if (++count == 12) { const m = slow / count; slow = count = 0; if (m > 24 && scale > .55) scale = Math.max(.55, scale * (m > 40 ? .7 : .84)); } }   // sharpness gives way before smoothness
    if (ready) clear = Math.min(1, clear + dt / .7);
    if (t < END) { hold += ((ready ? 1 : Math.max(0, Math.min(1, (HOLD - t) / 1.6))) - hold) * Math.min(1, dt * 4); t += dt * hold; } else after += dt;
    if (t > SHOW && hero.classList.contains('flying')) done();
    try { frame(t, swing(after), clock); } catch (e) { return fail(e); } if (after < 24 && visible) raf = requestAnimationFrame(loop); else raf = 0; };
  const play = () => { cancelAnimationFrame(raf); t = 0; after = 0; hold = 1; last = performance.now(); hero.classList.add('flying'); hero.classList.remove('landed'); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { const was = visible; visible = e[0].isIntersecting; if (visible && !was && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(cv);
  $('skip').onclick = () => { if (!ready) { cv.hidden = true; return poster(); } t = END; done(); };
  $('again').onclick = () => { cv.hidden = false; hero.classList.remove('poster'); play(); };
  new ResizeObserver(() => { if (!raf) frame(t, swing(after), clock); }).observe(cv);
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); cv.hidden = true; poster(); });
  window.zoomFrame = (a, b = 0) => { cancelAnimationFrame(raf); raf = 1; t = a; after = b; clear = ready ? 1 : 0; frame(a, swing(b), a + b); if (a > SHOW) done(); return ready; };
  window.zoomFrame.camera = camera;
  play();
  const late = setTimeout(() => { if (!ready) { cancelAnimationFrame(raf); cv.hidden = true; poster(); } }, 15000);
  Promise.all([...HALF.map((h, i) => load('g' + h, i + 1)), load('india', 9), load('region', 10), fetch('city.json').then(r => r.json())]).then(l => build(l, l.pop())).then(() => clearTimeout(late), e => { clearTimeout(late); cancelAnimationFrame(raf); fail(e); });
};
const fail = e => { console.error(e); cv.hidden = true; poster(); };
const wait = () => { poster(); $('again').onclick = () => { hero.classList.remove('poster'); $('again').onclick = null; start().catch(fail); }; };
if (still || seen.get()) wait();                                  // the flight plays by itself once a visit
else if (document.readyState == 'complete') start().catch(fail); else addEventListener('load', () => start().catch(fail), { once: true });
}
