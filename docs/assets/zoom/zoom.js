/* GIFT City Radar opening flight. Plain WebGL2, no libraries, no model files.
   One unbroken shot: space, the Sun setting over India while its city lights come on, down through
   the clouds to Gandhinagar, then a drone flight three metres
   above a real street to GIFT One Tower, and up again to the home page.
   Ground: satellite pictures, each about four times closer than the last.
   Streets and building outlines: open map data. Glass, rooms, trees, lamps and cars are drawn by the code below.
   Units are kilometres east, north and up from 23.1605 N, 72.6845 E. */
{
const hero = document.querySelector('.hero'), cv = document.getElementById('zoom'), place = document.getElementById('place');
const $ = id => document.getElementById(id), root = 'assets/zoom/img/';
const HALF = [1900, 1100, 480, 120, 30, 7.5, 1.9];               // km from centre to edge of each picture
const FILES = ['earth', 'z1900', 'z1100', 'z480', 'z120', 'z30', 'z7.5', 'z1.9'];
const net = navigator.connection || {};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || net.saveData || /2g/.test(net.effectiveType || '') || navigator.deviceMemory <= 3 || matchMedia('(display-mode:standalone)').matches || navigator.standalone;
const seen = { get: () => { try { return localStorage.getItem('gcrFlight'); } catch { return null; } }, set: () => { try { localStorage.setItem('gcrFlight', '1'); } catch {} } };
const done = () => { hero.classList.add('landed'); hero.classList.remove('flying'); place.textContent = ''; seen.set(); };
// the still picture is fetched only when it is needed, never alongside the flight
const poster = () => { const s = hero.querySelector('source'), i = hero.querySelector('.pic'); if (s.dataset.srcset) { s.srcset = s.dataset.srcset; i.src = i.dataset.src; delete s.dataset.srcset; } hero.classList.add('poster'); done(); };

/* ---- Shaders ---- */
const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform vec3 O,F,Rt,Up;uniform vec2 tanf,nf;uniform float shift,low,mz,time,near;
#define EYE vec3(O.xy,O.z*mz)
vec4 pj(vec3 p){vec3 v=vec3(p.xy,p.z*mz)-O;float w=dot(v,F);return vec4(dot(v,Rt)/tanf.x,dot(v,Up)/tanf.y+shift*w,(nf.y+nf.x)/(nf.y-nf.x)*w-2.*nf.x*nf.y/(nf.y-nf.x),w);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*ns(p);p=p*2.03+7.1;w*=.5;}return a;}
vec3 sky(vec3 d){float e=max(d.z,0.);
 vec3 c=mix(vec3(.205,.300,.430),vec3(.115,.195,.320),smoothstep(0.,.07,e));
 c=mix(c,vec3(.060,.118,.215),smoothstep(.05,.22,e));c=mix(c,vec3(.022,.052,.110),smoothstep(.18,.75,e));
 float s=max(dot(normalize(d.xy+1e-5),vec2(.62,.78)),0.);return c+vec3(.20,.12,.06)*pow(s,5.)*exp(-e*13.);}
vec3 haze(vec3 c,vec3 d,float t){float f=1.-exp(-max(t-.12,0.)/mix(6.,2.6,near));return mix(c,sky(vec3(d.xy,.03))*.92,f*low*(1.-.85*smoothstep(.12,.55,-d.z)));}
const vec3 WARM=vec3(1.,.69,.40);
// light from the street lamps along the two avenues of the tour
float lampAt(vec2 m,vec2 a,vec2 g,float len){vec2 q=(m-a)*1000.;float u=dot(q,g),v=dot(q,vec2(g.y,-g.x));float k=(fract(u/28.+.5)-.5)*28.;return exp(-v*v/190.)*(.30+.9*exp(-k*k/62.))*smoothstep(-20.,10.,u)*smoothstep(len+20.,len-10.,u);}
float lampGlow(vec2 m){return lampAt(m,vec2(-.4955,.0225),vec2(.2389,.9710),296.)+lampAt(m,vec2(-.530,.434),vec2(.9704,-.2415),760.)+.8*lampAt(m,vec2(-.612,.367),vec2(.9704,-.2415),560.);}`;
const GROUND_V = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,.99999,1);}`;
const WET = `
uniform sampler2D Rf;uniform vec2 res;
vec3 mirror(vec2 m,float t,float rough){vec2 u=gl_FragCoord.xy/res;float k=1./(1.+t*26.);
 u.x+=(ns(m*2600.)-.5)*.010*k*rough;u.y+=(ns(m*1900.+9.)-.5)*.030*k;float sp=.016*rough;vec3 c=vec3(0);
 for(int i=0;i<7;i++){float y=float(i)-2.;c+=textureLod(Rf,u+vec2((h1(m*9e4+y)-.5)*.004*rough,y*sp),1.+rough*1.2).rgb*(i==2?2.:1.);}return c/8.;}`;
const GROUND_F = COMMON + WET + `
in vec2 q;out vec4 o;
uniform sampler2D T[8],World,Region,Near;uniform float H[7];uniform vec2 LL;uniform float patchOn,cloud,relief,foot;uniform vec3 sun;
const float R=6371.;
// height of the land in km, square root coded, around India
float hgt(vec2 m){vec2 u=vec2(m.x,-m.y)/3800.+.5;float e=smoothstep(.5,.44,max(abs(u.x-.5),abs(u.y-.5)));float h=textureLod(Region,vec2(u.x,u.y*.5),0.).r;h=max(h-.05,0.);return h*h*8.6*e;}
vec2 geo(vec3 n){float sl=sin(LL.x),cl=cos(LL.x);return vec2((LL.y+atan(n.x,n.z*cl-n.y*sl))/6.2831853+.5,.5-asin(clamp(n.z*sl+n.y*cl,-1.,1.))/3.14159265);}
float cld(vec3 n,vec2 dx,vec2 dy){vec2 u=geo(n);float v=clamp(u.y,.003,.997)*.5;float c=textureGrad(World,vec2(u.x,v),dx*vec2(1,.5),dy*vec2(1,.5)).r;
 vec2 m=n.xy*R;float k=smoothstep(5200.,1500.,O.z);if(k>0.&&c>.01){float f=fbm(m*.012+3.)*.6+fbm(m*.05)*.4;c=mix(c,clamp(c*1.35*smoothstep(.26,.74,f+c*.28),0.,1.),k);}return c;}
// small points of light, so that towns stay sharp however close we are
float spark(vec2 m,float z,float w){vec2 g=m/z,i=floor(g),f=fract(g)-.5;vec2 j=(vec2(h1(i),h1(i+7.3))-.5)*.62;float p=h1(i+3.7);return step(1.-w*.62,p)*exp(-dot(f-j,f-j)*46.)*(.35+4.*pow(h1(i+1.9),5.));}
float sparks(vec2 m,float px,float w){float l=log2(max(px*6.,.03)),k=floor(l),f=l-k;return mix(spark(m,exp2(k),w),spark(m+.37,exp2(k+1.),w),f);}
float n3(vec3 p){float z=floor(p.z);return mix(ns(p.xy+z*17.3),ns(p.xy+z*17.3+17.3),smoothstep(0.,1.,p.z-z));}
float puff(vec3 p){vec3 w=p*vec3(.105,.105,.26);return n3(w)*.50+n3(w*2.3+5.)*.27+n3(w*5.1+9.)*.15+n3(w*11.+3.)*.08;}
void main(){
 vec3 d=normalize(F+Rt*q.x*tanf.x+Up*(q.y-shift)*tanf.y);
 vec3 C=vec3(O.xy,O.z+R);float b=dot(C,d),c=dot(O.xy,O.xy)+O.z*O.z+2.*O.z*R,k=b*b-c;
 vec3 col;
 if(mz<0.){o=vec4(sky(vec3(d.xy,-d.z)),1);return;}       // the mirrored view needs only sky
 float up=smoothstep(3.,22.,O.z);                        // 1 while we are above the weather
 float Ha=clamp(O.z*.011,8.,95.);                        // the air is drawn a little thicker from far away
 bool hit=k>=0.&&b<0.;
 // the band of air along the edge of the Earth
 vec3 near_=C-d*min(b,0.);float alt=max(length(near_)-R,0.);if(b>=0.)alt=max(O.z,0.);
 float se=dot(normalize(near_),sun);vec3 air=mix(vec3(.20,.48,1.),vec3(1.,.42,.14),exp(-pow((se+.02)*9.,2.))*exp(-alt/Ha*.9)*.9);
 float lit=smoothstep(-.22,.10,se);
 if(!hit){                                               // sky or space
  vec2 g=d.xy*260./(1.+abs(d.z));vec2 gi=floor(g);float sz=h1(gi);
  float st=step(.980,sz)*smoothstep(.45,.0,length(fract(g)-.5))*(.12+1.5*pow(fract(sz*911.),9.));
  float mw=exp(-pow(dot(d,normalize(vec3(.55,-.35,.75)))*3.2,2.));vec2 mu=d.xy/(1.2+d.z)*4.;mw*=.35+.9*fbm(mu*1.5)-.7*smoothstep(.5,.8,fbm(mu*2.3+5.));
  vec3 space=vec3(.0035,.0065,.017)+vec3(.050,.058,.085)*max(mw,0.)+st*vec3(.85,.92,1.)*(.7+max(mw,0.));
  space=mix(space,air*(1.15*lit+.02),1.-exp(-exp(-alt/Ha)*(1.9*lit+.10)));
  space+=vec3(.25,.45,.9)*exp(-alt/(Ha*3.6))*.16*lit;
  vec3 s=sky(d);float cl=fbm(d.xy/(d.z+.16)*1.5);s+=vec3(.10,.12,.16)*smoothstep(.45,.85,cl)*smoothstep(.02,.2,d.z)*.55;s+=step(.9975,h1(floor(d.xy*180./(1.+abs(d.z)))))*.10*smoothstep(.15,.5,d.z);
  vec3 dusk=mix(vec3(.62,.36,.22),vec3(.10,.18,.34),smoothstep(-.02,.16,d.z))*(.55+.45*dot(normalize(d.xy+1e-5),normalize(sun.xy)));
  col=mix(mix(mix(dusk,s,.55),space,up),s,low);
 }else{
  float t=c/(-b+sqrt(k));vec3 p=O+d*t;vec3 n0=vec3(p.xy,p.z+R)/R;vec2 m=n0.xy*R;float h=0.;
  if(relief>.02&&n0.z>.3&&length(m)<2600.){              // follow the line of sight over the mountains
   float top=9.*relief,kt=b*b-(c-2.*R*top-top*top);float a=O.z<top?0.:c<0.?0.:-b-sqrt(max(kt,0.));float st=(t-max(a,0.))/20.,x=max(a,0.)+st*h1(gl_FragCoord.xy)*.6,px=x;float dl=1.,pd=1.;
   for(int i=0;i<20;i++){vec3 w=C+d*x;float l=length(w);h=hgt(w.xy/l*R)*relief;dl=l-R-h;if(dl<0.)break;pd=dl;px=x;x+=st;if(x>t)break;}
   if(dl<0.){float f=pd/(pd-dl);x=mix(px,x,f);vec3 w=C+d*x;float l=length(w);t=min(x,t);n0=w/l;m=n0.xy*R;p=O+d*t;}
  }
  vec2 uv=geo(n0);
  vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
  float px=max(t*foot/max(dot(n0,-d),.12),.0004);         // km on the ground covered by one dot of the screen
  col=textureGrad(T[0],uv,dx,dy).rgb;float front=step(0.,n0.z);
  #define P(i) {vec2 u=vec2(m.x,-m.y)/H[i-1]*.5+.5;vec3 s=texture(T[i],u).rgb;col=mix(col,s,patchOn*front*(1.-smoothstep(.55,.99,length(m)/H[i-1]+(ns(m/H[i-1]*7.)-.5)*.16)));}
  P(1) P(2) P(3) P(4) P(5) P(6) P(7)
  vec3 alb=col,glow=vec3(0);
  if(up>0.||low<1.){                                      // sunlight, shade, sea, clouds and city lights
   float sea=smoothstep(.02,.14,col.b-col.r)*smoothstep(.60,.40,col.g);
   vec3 A=pow(col,vec3(2.3))*.92;A=mix(A,A*vec3(.55,.75,.95)+vec3(.002,.010,.026),sea);
   A*=1.+(fbm(m/max(px*9.,.05))-.47)*.55*(1.-sea)*smoothstep(3000.,600.,O.z);
   vec3 n=n0;if(relief>.02&&n0.z>.3){float e=max(px*1.3,4.2);vec2 g=vec2(hgt(m+vec2(e,0))-hgt(m-vec2(e,0)),hgt(m+vec2(0,e))-hgt(m-vec2(0,e)))/(2.*e);n=normalize(n0-vec3(g,0.)*(5.+relief*4.));}
   float m0=dot(n0,sun),mu=dot(n,sun);
   vec3 sunc=vec3(1.,.96,.90)*exp(-vec3(.035,.10,.24)*1./(max(m0,0.)+.055))*smoothstep(-.10,.05,m0)*2.7;
   float cs=0.,cc=0.,ch=0.;vec3 cn=n0;
   if(cloud>0.){float sh=R+7.+5.*smoothstep(500.,4000.,O.z),kc=b*b-(dot(C,C)-sh*sh);if(O.z>sh-R){cn=(C+d*(-b-sqrt(max(kc,0.))))/sh;cc=cld(cn,dx,dy)*cloud;vec3 off=normalize(sun-n0*m0)*.0045;ch=cc-cld(normalize(cn+off),dx,dy)*cloud;}
    cs=cld(normalize(n0+normalize(sun-n0*m0)*.0030),dx,dy)*cloud;}
   vec3 amb=mix(vec3(.022,.050,.115),vec3(.13,.19,.31),smoothstep(-.14,.12,m0))*(.62+.38*n.z/max(n0.z,.3)*1.);
   amb+=vec3(.075,.125,.225)*smoothstep(150.,8.,O.z);amb*=mix(.50,1.,smoothstep(2.,11.,O.z));        // eyes get used to the dusk as we come down
   vec3 L=sunc*max(mu,0.)*(1.-.75*cs)+amb;
   vec3 g=A*L;
   vec3 hv=normalize(sun-d);float sp=pow(max(dot(n0,hv),0.),220.)*1.6+pow(max(dot(n0,hv),0.),28.)*.22;g+=sunc*sea*sp*(1.-cs);
   g+=sea*vec3(.02,.05,.10)*pow(1.-max(dot(n0,-d),0.),4.)*smoothstep(-.15,.1,m0);
   // city lights, from night satellite data
   float night=smoothstep(.16,-.06,m0);
   if(night>0.){float w=textureGrad(World,vec2(uv.x,clamp(uv.y,.003,.997)*.5+.5),dx*vec2(1,.5),dy*vec2(1,.5)).r;w*=w*1.1;
    if(front>0.){vec2 u=vec2(m.x,-m.y)/3800.+.5;float r1=texture(Region,vec2(u.x,clamp(u.y,.002,.998)*.5+.5)).r;r1=pow(r1,1.7)*1.9;w=mix(w,r1,patchOn*smoothstep(1880.,1600.,max(abs(m.x),abs(m.y))));
     u=vec2(m.x,-m.y)/520.+.5;float r2=texture(Near,u).r;r2=pow(r2,1.9)*1.7;w=mix(w,r2,patchOn*smoothstep(258.,190.,length(m)));}
    float fine=smoothstep(900.,120.,O.z);float town=mix(1.,smoothstep(.22,.55,dot(alb,vec3(.33)))*1.5+.15,smoothstep(60.,12.,O.z))*(1.-smoothstep(.15,.24,alb.r-alb.b)*smoothstep(40.,12.,O.z));float wt=min(w,1.)*min(town,1.2);w=mix(w,wt*.13+sparks(m,px,wt)*1.5+sparks(m.yx*1.6+3.,px,wt*wt)*.8,fine);
    glow=mix(vec3(1.,.55,.20),vec3(1.,.82,.55),smoothstep(.3,1.4,w))*w*night*1.7*(1.-.8*cc);g+=glow;}
   vec3 cw=sunc*(.10+max(dot(cn,sun),0.)*.62+ch*1.1)+amb*1.3;cw*=.62+.80*fbm(cn.xy*R*.016+8.);g=mix(g,max(cw,0.)*.62,clamp(cc*1.12,0.,.96));
   // air between us and the ground
   float path=1.-exp(-.15/max(dot(n0,-d),.045)*smoothstep(0.,60.,O.z));vec3 ac=mix(vec3(.16,.34,.74),vec3(.72,.34,.18),exp(-pow((m0+.02)*7.,2.))*.45)*(.05+1.05*smoothstep(-.16,.22,m0));
   g=mix(g,ac,path*.86);
   float veil=(1.-exp(-t/mix(95.,900.,smoothstep(5.,150.,O.z))))*(1.-up);g=mix(g,mix(vec3(.10,.17,.30),vec3(.50,.32,.22),.35),veil*.75);
   g=g*(2.51*g+.03)/(g*(2.43*g+.59)+.14);g=pow(clamp(g,0.,1.),vec3(1./2.05));
   col=g;
  }
  if(low>0.){                                            // close to the ground, after dark
   float water=smoothstep(.02,.10,min(alb.g-alb.r,alb.g-alb.b*.9))*step(alb.r,.36)*step(m.x,-.62)*step(-1.9,m.x);
   float green=smoothstep(-.02,.05,alb.g-alb.r);
   float fine=exp(-t*9.),mid=exp(-t/1.6);
   float g=ns(m*420.)*.5+ns(m*160.)*.5,f=ns(m*9000.)*.5+ns(m*2300.)*.5;
   float gr=dot(alb,vec3(.3,.5,.2));
   vec3 a=pow(mix(vec3(gr),alb,.68),vec3(1.75))*vec3(.92,.86,.76)*(1.+(g-.5)*.8*mid*(1.-water));
   vec3 lawn=vec3(.050,.085,.038)*(.55+.9*f),earth=vec3(.15,.125,.10)*(.7+.6*f);
   a=mix(a,mix(earth,lawn,green),fine*near*.85*(1.-water));
   vec2 sq=(m-vec2(-.4955,.0225))*1000.;sq=vec2(dot(sq,vec2(.2389,.9710)),dot(sq,vec2(.9710,-.2389)));
   float yard=near*exp(-t*5.)*smoothstep(48.,40.,abs(sq.y))*smoothstep(-60.,-40.,sq.x)*smoothstep(296.,290.,sq.x);   // paved forecourts beside the street
   if(yard>.01){vec2 k=sq/vec2(1.2,.6);vec2 e=abs(fract(k)-.5);float j=max(smoothstep(.5,.485,e.x)*smoothstep(.5,.47,e.y),1.-exp(-t*40.));vec3 pv=vec3(.120,.122,.126)*(.72+.5*h1(floor(k)))*(.8+.35*g)*mix(.6,1.,j);pv=mix(pv,vec3(.20,.19,.175)*(.8+.3*g),step(.86,fract(sq.x/9.6)));a=mix(a,pv,yard);}
   vec3 w=a*mix(vec3(.17,.215,.32),vec3(.34,.40,.52),near)+vec3(.005,.011,.022);
   w+=a*WARM*lampGlow(m)*2.6*mid*(1.-water);
   if(yard>.01&&mz>0.){float fr=.03+.80*pow(1.-max(-d.z,0.),4.);w=mix(w,mirror(m,t,1.3),fr*yard*.42);}
   vec3 rf=normalize(vec3(d.xy+(vec2(ns(m*300.+time*.4),ns(m*300.-time*.3))-.5)*.10,abs(d.z)+.02));
   w=mix(w,sky(rf)*.92,water*(.45+.5*pow(1.-abs(d.z),3.)));
   w+=glow*.42*smoothstep(.25,1.6,O.z);
   col=mix(col,w,low);
  }
  col=haze(col,d,t);
 }
 // the cloud deck we fall through: a slab from 9 to 14 km, walked through in small steps
 if(O.z>4.&&O.z<150.&&d.z<-.02||O.z>8.5&&O.z<14.5){float z0=O.z>14.?(14.-O.z)/d.z:0.,z1=d.z<0.?(9.-O.z)/d.z:min(30.,(14.-O.z)/max(d.z,.001));if(z1>z0){z1=min(z1,z0+46.);float A=0.;vec3 s=vec3(0);float st=(z1-z0)/11.,x=z0+st*h1(gl_FragCoord.xy+time);
  float amt=smoothstep(150.,55.,O.z);
  for(int i=0;i<11&&A<.97;i++){vec3 w=O+d*x;float e=(w.z-9.)/5.,pf=puff(w);float dn=smoothstep(.56,.72,pf+.06*(1.-e)-.02)*smoothstep(0.,.12,e)*smoothstep(1.,.5,e);
   if(dn>.01){float lt=puff(w+vec3(sun.xy*1.5,.9));vec3 cc=mix(vec3(.10,.155,.27),vec3(.74,.60,.58),clamp((pf-lt)*4.6+.04+.30*e,0.,1.));float a=(1.-exp(-dn*st*.8))*amt*(1.-A);s+=cc*a;A+=a;}x+=st;}
  col=col*(1.-A)+s;}}
 // the Sun, when it is in view and not behind the Earth
 if(up>0.){float sd=max(dot(d,sun),0.);float clear=hit?0.:1.;col+=vec3(1.,.93,.80)*(smoothstep(.99975,.9999,sd)*3.+pow(sd,2600.)*.9)*clear*up+vec3(1.,.66,.36)*(pow(sd,180.)*.32+pow(sd,16.)*.10)*up*(hit?.6:1.);}
 o=vec4(col,1);}`;

/* Buildings. Behind each pane is a room worked out by following the line of sight to its walls. */
const CITY_V = COMMON + `
in vec3 a;in vec4 b;in vec3 c;out vec3 wp;flat out vec3 nn;out vec2 uv;flat out vec4 info;uniform float grow;
void main(){vec3 p=vec3(a.xy,a.z*grow);wp=p;nn=b.y>.5?vec3(0,0,1):vec3(cos(b.x),sin(b.x),0.);uv=vec2(b.z,a.z*1000.);info=vec4(b.w,c);gl_Position=pj(p);}`;
const CITY_F = COMMON + `
in vec3 wp;flat in vec3 nn;in vec2 uv;flat in vec4 info;out vec4 o;
// a line of half width w metres in a cell of size s, softened with distance
float bar(float x,float s,float w){float f=fwidth(x)+1e-4;float q=abs(fract(x/s+.5)-.5)*s;return mix(1.-smoothstep(w-f*.5,w+f*.5,q),min(1.,2.*w/s),clamp(f/s*1.8-.35,0.,1.));}
vec3 around(vec3 d){vec3 c=sky(d);                        // what the glass sees: sky, far towers and their windows
 float a=atan(d.y,d.x)*9.,h=h1(vec2(floor(a),3.))*.42*step(.35,h1(vec2(floor(a),8.)));float e=d.z/max(length(d.xy),.05);
 float in_=smoothstep(h+.01,h-.01,e);vec2 w=vec2(fract(a)*7.,e*46.);float l=step(.70,h1(floor(w)+floor(a)))*step(.2,fract(w.x))*step(.35,fract(w.y));
 return mix(c,vec3(.022,.034,.055)+vec3(1.,.72,.42)*l*.55,in_*.9);}
void main(){vec3 v=wp-EYE;float t=length(v);vec3 d=v/t;vec3 n=nn;float kind=info.x,wl=info.y,H=info.z,sd=info.w;
 if(mz<0.&&wp.z<0.)discard;
 vec3 c;float lg=lampGlow(wp.xy);
 if(n.z>.5){c=mix(vec3(.030,.044,.066),vec3(.060,.080,.110),h1(floor(wp.xy*60.)));c+=c*WARM*lg*exp(-wp.z*90.)*3.;}
 else{
  float z=uv.y;vec3 T=vec3(-n.y,n.x,0.);bool tall=kind>1.5,gift=kind>2.5;
  float fh=tall?(gift?4.2:3.9):3.4,bays=max(1.,floor(wl/(tall?1.6:3.2)+.5)),bw=wl/bays;
  float base=tall?6.:0.;bool lobby=z<base;float zz=lobby?z:z-base;
  float rw=lobby?bw*4.:bw*(tall?(sd<.45?3.:5.):1.),rh=lobby?base:fh,rd=lobby?11.:6.;
  vec2 cell=floor(vec2(uv.x/rw,zz/rh)),p=vec2(uv.x,zz)-cell*vec2(rw,rh);
  vec3 r=vec3(dot(d,T),d.z,max(-dot(d,n),.02));
  vec3 q=vec3(r.x>0.?rw-p.x:-p.x,r.y>0.?rh-p.y:-p.y,rd)/(r+vec3(1e-5));q=max(q,0.);
  float hit=min(q.x,min(q.y,q.z));vec3 at=vec3(p,0.)+r*hit;
  float seed=h1(cell+floor(sd*97.)+floor(wp.xy*2.)*0.),fl=h1(vec2(cell.y,sd*61.));
  float lit=lobby?1.:step(mix(.82,.46,step(.55,fl)),seed)*(.45+.75*h1(cell+3.3));
  if(!tall)lit=step(.60,seed);
  vec3 lamp=mix(vec3(1.,.66,.34),vec3(.92,.95,1.),lobby?.22:step(.50,h1(vec2(fl,sd)))*.80);
  // room: ceiling panels, back wall with desks and shelves, floor
  vec3 room;
  if(hit==q.y){room=r.y>0.?lamp*(.20+2.6*step(.36,fract(at.x/1.8))*step(fract(at.x/1.8),.54)*step(.30,fract(at.z/2.4))):vec3(.11,.085,.065)*lamp*1.6;}
  else if(hit==q.z){float s=h1(floor(vec2(at.x*1.4,at.y*1.1))+seed*40.);float g=.30+.85*pow(at.y/rh,1.6)*(.6+.4*cos((fract(at.x/1.8)-.45)*6.28));room=lamp*mix(vec3(.24,.22,.20),vec3(.46,.42,.37),s)*g;float ds=1.05+.30*h1(vec2(floor(at.x*1.1),seed*9.));if(at.y<ds)room*=.22;else if(at.y<ds+.45&&fract(at.x*.9)<.55)room=mix(room,vec3(.30,.48,.75)*.8,step(.6,h1(vec2(floor(at.x*.9),seed*5.))));
   if(lobby){float sl=step(.12,fract(at.x/.42)),dr=step(fract(at.x/9.),.22);room=lamp*mix(vec3(.30,.19,.10)*(.55+.45*sl),vec3(.62,.58,.52),step(.42,fract(at.x/9.+.1)))*(.35+.95*pow(at.y/rh,1.4));room=mix(room,vec3(.05,.05,.055),dr*step(at.y,2.6));if(at.y<1.05&&fract(at.x/9.)>.55)room=lamp*.16;}}
  else{room=lamp*vec3(.32,.30,.27)*(.30+.7*at.y/rh);if(lobby)room=lamp*vec3(.30,.19,.10)*(.45+.55*step(.14,fract(at.z/.5)))*(.30+1.1*pow(at.y/rh,1.5));}
  room*=exp(-hit*.07)*(lobby?.95:1.05);
  float blind=step(.72,h1(cell+7.7))*(1.-float(lobby));if(blind>.5&&p.y>rh*.45)room=lamp*.26*(.8+.2*step(.5,fract(p.y*9.)));
  vec3 dark=vec3(.010,.016,.026)+room*.030;
  float px=fwidth(uv.x)/rw;float far=smoothstep(.22,.75,max(px,fwidth(z)/rh));
  vec3 inside=mix(dark,room*1.45,lit);
  vec3 mean=lamp*(tall?.20:.13)*(lobby?1.7:1.)*mix(.55,1.5,step(.55,fl));inside=mix(inside,mean,far);
  // glass in front of it
  vec3 pane=n+T*(h1(floor(vec2(uv.x/bw,z/fh))+sd)-.5)*.018*(1.-far);vec3 rf=reflect(d,normalize(pane));rf.z=abs(rf.z);
  float fr=.055+.95*pow(1.-max(dot(-d,n),0.),5.);vec3 tint=sd<.35?vec3(.80,.92,1.):sd<.7?vec3(.75,.88,.92):vec3(.92,.90,.86);
  vec3 g=inside*tint*(1.-fr)*.86+around(rf)*(fr*1.05+.10);
  // frames: slabs, mullions, fins and solid walls
  float slab=bar(zz,rh,lobby?.18:(sd>.72?.75:.32)),mull=bar(uv.x,lobby?rw*.5:bw,lobby?.10:.045);
  vec3 metal=(sd>.72?vec3(.115,.120,.130):vec3(.050,.066,.090));
  metal=metal*(vec3(.55,.75,1.05)+WARM*(lg*4.5*exp(-wp.z*62.)+.10))+around(rf)*.05;
  if(kind<1.5){float win=(1.-bar(uv.x,bw,.62))*(1.-bar(zz,fh,.85));vec3 wall=mix(vec3(.17,.17,.18),vec3(.23,.20,.17),sd)*(vec3(.30,.42,.62)+WARM*lg*3.*exp(-wp.z*62.));c=mix(wall,inside*.9,win);}
  else{c=mix(g,metal,max(slab,mull));
   if(sd>.45&&sd<.72&&!lobby){float fin=bar(uv.x,bw*2.,.16);c=mix(c,metal*1.5,fin);}
   if(gift){float e=min(uv.x,wl-uv.x);float ed=smoothstep(.55+fwidth(uv.x),.30,e);c=mix(c,vec3(.62,.80,1.)*1.7,ed*step(base,z));   // lit edges of the twin towers
    c=mix(c,vec3(1.,.80,.48)*2.3,smoothstep(H-1.6,H-1.2,z)*(1.-smoothstep(H-.5,H-.2,z)));c=mix(c,vec3(1.,.78,.45)*1.7,smoothstep(.35,.15,abs(z-base)));}
   else if(H>50.&&fract(sd*7.3)>.45)c+=vec3(.95,.80,.55)*1.5*smoothstep(H-1.1,H-.8,z)*(1.-smoothstep(H-.35,H-.1,z));}
  if(tall&&z<base+.9){float col=bar(uv.x,rw,.27);c=mix(c,vec3(.085,.085,.09)*(vec3(.5,.62,.85)+WARM*(lg*3.4*exp(-wp.z*90.)+.35)),lobby?col:0.);
   float can=smoothstep(base-.75,base-.70,z)*smoothstep(base+.75,base+.70,z);c=mix(c,vec3(.030,.038,.050)*2.+around(rf)*.06,can);c+=vec3(1.,.78,.50)*1.1*smoothstep(base-.98,base-.92,z)*smoothstep(base-.72,base-.78,z);}
  c*=mix(.45,1.,smoothstep(0.,.5,z));
 }
 o=vec4(haze(c,d,t),1);}`;

/* Roads: metres along and across, so markings stay sharp at any distance */
const ROAD_V = COMMON + `
in vec3 a;in vec4 b;out vec3 wp;out vec2 uv;flat out vec2 mt;
void main(){wp=a;uv=b.xy;mt=b.zw;gl_Position=pj(a+vec3(0,0,.00002));}`;
const ROAD_F = COMMON + WET + `
in vec3 wp;in vec2 uv;flat in vec2 mt;out vec4 o;
float ln(float x,float w){float f=fwidth(x)+1e-4;return clamp((w+f*.5-abs(x))/f,0.,1.)*min(1.,w*2./f+.25);}
void main(){vec3 v=wp-EYE;float t=length(v);vec3 d=v/t;vec2 m=wp.xy;float mat=mt.x,av=abs(uv.y);
 if(t>1.4&&near<.01)discard;
 float lg=lampGlow(m);float fd=exp(-t*14.);float n1=ns(uv*vec2(2.1,2.1)),n2=ns(uv*38.),n3=h1(floor(uv*160.));
 float kk=(fract(uv.x/28.+.5)-.5)*28.;lg=max(lg,exp(-uv.y*uv.y/190.)*(.22+.75*exp(-kk*kk/62.)));
 vec3 c;float gloss=0.,rough=1.;
 if(mat<.5){                                             // asphalt, just after rain
  float al=.040+.018*n1+.022*(n2-.5)*fd+.030*(n3-.5)*fd*fd;al*=1.-.18*smoothstep(.5,.2,abs(abs(av-5.1)-1.75));c=vec3(al)*vec3(.94,1.,1.08);
  if(mt.y>.5){float dash=ln(av-5.1,.07)*smoothstep(.02,.0,abs(fract(uv.x/9.)-.18)-.165);float edge=max(ln(av-8.35,.06),ln(av-1.85,.06));c=mix(c,vec3(.62,.63,.62)*(.75+.35*n2),max(dash,edge)*.88);}
  if(mt.y>1.5){float z=step(.5,fract(uv.y/1.1))*step(1.7,av)*step(av,8.3);c=mix(c,vec3(.62),z*.85);}
  float pud=smoothstep(.50,.74,fbm(uv*vec2(.11,.23)));gloss=mix(.52,1.,pud);rough=mix(.85,.12,pud);c*=mix(1.,.55,pud);
 }else if(mat<1.5){c=vec3(.24)*(.75+.4*n2);if(mt.y>.5)c=mix(vec3(.030),vec3(.46,.42,.30),step(.5,fract(uv.x/1.6)))*(.8+.3*n2);}   // kerb
 else if(mat<2.5){vec2 k=uv/vec2(.60,.60);k.x+=.5*mod(floor(k.y),2.);vec2 e=abs(fract(k)-.5);float j=smoothstep(.5,.46,max(e.x,e.y));c=mix(vec3(.085),vec3(.155,.148,.140)*(.75+.5*h1(floor(k))),mix(.75,j,fd));gloss=.16;rough=1.3;}
 else if(mat<3.5){c=vec3(.040,.074,.030)*(.45+.6*n2+.8*ns(uv*9.))*mix(1.,.7+.6*n3,fd);}                                       // grass
 else{float h=ns(uv*7.)*.55+ns(uv*21.)*.45;c=vec3(.030,.060,.026)*(.35+1.35*h)*(mt.y>.5?.65+.7*smoothstep(0.,.0007,wp.z):1.15);}  // hedge
 vec3 L=vec3(.30,.42,.64)*.75+WARM*lg*(mat>3.5?3.2:3.9);c*=L;
 if(gloss>0.&&near>.01&&mz>0.){float fr=.05+.95*pow(1.-max(-d.z,0.),3.4);c=mix(c,mirror(m,t,rough),clamp(fr*gloss*1.3,0.,.94)*near);}
 o=vec4(haze(c,d,t),1);}`;

/* Lamp posts, cars and the gateway */
const PROP_V = COMMON + `
in vec3 a;in vec3 n;in vec4 b;out vec3 wp;out vec3 nn;out vec3 lp;flat out vec4 col;uniform vec4 at;uniform float grow;
void main(){float s=sin(at.w),k=cos(at.w);lp=a;vec3 p=at.w>90.?a:vec3(a.x*k+a.y*s,-a.x*s+a.y*k,a.z)+at.xyz;nn=at.w>90.?n:vec3(n.x*k+n.y*s,-n.x*s+n.y*k,n.z);p.z*=grow;wp=p;col=b;gl_Position=pj(p);}`;
const PROP_F = COMMON + `
in vec3 wp;in vec3 nn;in vec3 lp;flat in vec4 col;out vec4 o;uniform sampler2D Lg;uniform float shine;uniform vec3 paint;
void main(){if(mz<0.&&wp.z<0.)discard;vec3 v=wp-EYE;float t=length(v);vec3 d=v/t,n=normalize(nn);float k=col.a;vec3 c;
 vec3 r=reflect(d,n);float fr=pow(1.-max(dot(-d,n),0.),5.),lg=lampGlow(wp.xy);
 vec3 env=sky(vec3(r.xy,abs(r.z)))+WARM*.9*smoothstep(.86,.99,ns(r.xy*7.+wp.xy*60.))+WARM*.35*smoothstep(.1,-.4,r.z);
 vec3 L=vec3(.34,.46,.68)*(.55+.45*n.z)+WARM*lg*(1.7+1.3*n.z);
 if(k<.5)c=col.rgb*L;                                    // plain
 else if(k<1.5)c=col.rgb;                                // light
 else if(k<2.5){c=paint*col.rgb*L*.9+env*(.10+.9*fr);}   // car paint
 else if(k<3.5){c=vec3(.006,.009,.013)+env*(.16+.84*fr);}// car glass
 else{                                                   // gateway: warm metal and stone, lit from the ground
  float up=1.15*exp(-wp.z*95.)+.55;vec3 spot=vec3(1.,.80,.52);
  if(k<4.5){float ht=wp.z*1000.,front=step(.5,abs(n.y));vec3 G=vec3(.74,.50,.26);
   float arch=exp(-pow((ht-7.)*.16,2.))*front;             // light washing up the pillars and down from the lintel
   float wash=.09+1.05*exp(-ht*.30)+.24*arch+.20*exp(-(16.5-ht)*.8);float soft=.80+.40*ns(vec2(lp.x*140.+ht*.05,ht*.10));
   c=G*spot*wash*soft*mix(.55,1.,front)+G*mix(sky(vec3(.3,.7,.10+ht*.02)),vec3(.9,.72,.5),.12)*(.75+.5*fr);
   vec2 pn=abs(fract(lp.xz*vec2(235.,302.))-.5);c*=mix(1.,.40,smoothstep(.489,.496,max(pn.x,pn.y))*front);}
  else if(k<5.5){float mb=smoothstep(.35,.75,fbm(lp.xz*vec2(330.,520.)+fbm(lp.xz*700.)*2.));c=mix(vec3(.012,.024,.046),vec3(.040,.062,.095),mb)*(spot*.9+.6)+env*.06;}
  else{                                                  // the raised emblem
   vec2 u=col.rg;u=vec2(lp.x-col.r,lp.z-col.g)/col.b*.5+.5;vec2 e=vec2(1./420.,0.);
   #define HT(q) (dot(textureLod(Lg,q,0.).rgb,vec3(.6,.4,.1))+.55*textureLod(Lg,q,0.).a)
   vec4 s=texture(Lg,vec2(u.x,1.-u.y));s.rgb/=max(s.a,.01);float cut=s.a;vec2 w=vec2(u.x,1.-u.y);
   vec2 g=vec2(HT(w+e.xy)-HT(w-e.xy),HT(w+e.yx)-HT(w-e.yx));vec3 N=normalize(vec3(-g.x*1.5,g.y*1.5,1.));
   float gold=smoothstep(.06,.30,s.r-s.b);vec3 l=normalize(vec3(-.55,.75,.8));float df=max(dot(N,l),0.);
   vec3 h=normalize(l+vec3(0,0,1));float sp=pow(max(dot(N,h),0.),34.);
   float sweep=exp(-pow((u.x+u.y*.35-shine)*7.,2.));
   c=s.rgb*s.rgb*(.42+1.05*df)*mix(1.05,1.7,gold)+mix(vec3(.25,.35,.5),vec3(1.2,.85,.45),gold)*sp*.7+vec3(1.,.86,.60)*sweep*(.25+gold*1.5);if(cut<.02)discard;c=mix(vec3(.022,.036,.062)*(spot*.9+.6),c,cut);}
 }
 o=vec4(haze(c,d,t),1);}`;

/* Trees near the street are pictures drawn once on a canvas; far ones are dots */
const LEAF_V = COMMON + `
in vec4 a;in vec4 b;out vec2 u;out vec3 wp;out float tn;uniform float grow;
void main(){vec3 s=normalize(vec3(Rt.xy,0.));float sway=sin(time*1.3+a.x*900.)*.00010*b.y*b.y;vec3 p=vec3(a.xy,0.)+s*(b.x*a.w*.5+sway)+vec3(0,0,b.y*a.w*grow);u=vec2((b.x*.5+.5+mod(b.z,4.))/4.,(1.-b.y+floor(b.z/4.))*.5);wp=p;tn=b.w;gl_Position=pj(p);}`;
const LEAF_F = COMMON + `
in vec2 u;in vec3 wp;in float tn;out vec4 o;uniform sampler2D Tr;
void main(){vec4 s=texture(Tr,u);float a=s.a;a=clamp((a-.42)/max(fwidth(a),.08)+.5,0.,1.);if(a<.08)discard;vec3 v=wp-EYE;float t=length(v);
 vec3 c=s.rgb/max(s.a,.05);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.62)*vec3(1.05,.96,.95);c=c*c*(.42+.35*tn);float lg=lampGlow(wp.xy);c*=vec3(.42,.60,.86)*.95+WARM*(lg*4.6*mix(1.,.45,smoothstep(.002,.010,wp.z))+.10);o=vec4(haze(c,v/t,t),a);}`;
const DOT_V = COMMON + `
in vec4 a;out float s;out float t;out vec3 dd;uniform float grow,px;
void main(){vec3 p=vec3(a.xy,a.z*.5*grow),v=p-EYE;t=length(v);dd=v/t;s=a.w;gl_Position=pj(p);gl_PointSize=clamp(a.z*grow/tanf.y*px/gl_Position.w,0.,60.);}`;
const DOT_F = COMMON + `
in float s;in float t;in vec3 dd;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p)+.22*sin(atan(p.y,p.x)*7.+s*40.);if(r>.86)discard;
 vec3 c=mix(vec3(.018,.036,.034),vec3(.044,.060,.044),s)*(.75+.75*max(dot(normalize(vec2(.7,-.75)),p),0.)+.12*-p.y);o=vec4(haze(c,dd,t),1);}`;
// light sprites: a = place, b = size in km, colour
const GLOW_V = COMMON + `
in vec3 a;in vec4 b;out vec3 c;out float t;uniform float px;uniform vec4 at;
void main(){float s=sin(at.w),k=cos(at.w);vec3 p=at.w>90.?a:vec3(a.x*k+a.y*s,-a.x*s+a.y*k,a.z)+at.xyz;vec3 v=p-EYE;t=length(v);c=b.yzw;if(at.w<90.){float f=dot(normalize(-v.xy),vec2(s,k)*sign(a.y));c*=smoothstep(-.1,.9,f);}
 gl_Position=pj(p-normalize(v)*.0004);float z=b.x/tanf.y*px/gl_Position.w;gl_PointSize=clamp(z,1.5,px*.55);c*=min(1.,z/1.5);}`;
const GLOW_F = COMMON + `
in vec3 c;in float t;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float a=exp(-r*r*46.)*2.4+.16*exp(-r*r*5.);a*=smoothstep(1.,.7,r);o=vec4(c*a*low*exp(-t/7.),1);}`;
// final picture: glow, film curve, soft edges
const POST_F = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D S,Bl;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
uniform float low,rush,time,fade;uniform vec2 px;
vec3 bl(vec2 u,float l){vec2 e=px*exp2(l)*1.1;return (textureLod(Bl,u+e,l).rgb+textureLod(Bl,u-e,l).rgb+textureLod(Bl,u+vec2(e.x,-e.y),l).rgb+textureLod(Bl,u+vec2(-e.x,e.y),l).rgb)*.25;}
void main(){vec2 u=q*.5+.5;vec3 c=texture(S,u).rgb;
 if(rush>.01){vec2 k=(u-vec2(.5,.52));float w=dot(k,k);vec3 s=c;for(int i=1;i<7;i++)s+=texture(S,u-k*float(i)/6.*rush*w*(float(i)+h1(gl_FragCoord.xy+time)-.5)/float(i)*.17).rgb;c=s/7.;}
 if(low>0.){vec3 b=bl(u,1.)*.30+bl(u,2.)*.26+bl(u,3.)*.20+bl(u,4.)*.14+bl(u,5.)*.10;vec3 h=c*1.12+b*.55;
  h=(h*(2.51*h+.03))/(h*(2.43*h+.59)+.14);h=pow(clamp(h,0.,1.),vec3(.80));h*=1.-.30*pow(length(q*vec2(.62,.55)),2.6);c=mix(c,h,low);}
 c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.98,78.23)))*43758.5)-.5)*.012;o=vec4(c*fade,1);}`;
const PICK_F = `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D S;void main(){vec3 c=texture(S,q*.5+.5).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(min(c,4.)*smoothstep(.55,1.25,l),1);}`;

/* ---- The streets, metres from the centre, from open map data ---- */
const AXIS = [.2389, .9710];                                      // direction of the street that leads to GIFT One
const STREET = [[-512, -45], [-490, 45], [-469, 128], [-448, 217], [-423, 317]];
const AVENUE = [[-890, 520], [-565, 443], [-500, 427], [-328, 383], [-68, 319], [40, 293], [120, 273], [150, 265], [176, 268], [197, 283], [219, 314], [248, 352], [308, 409], [374, 458], [490, 497]];
const SOUTH = [[-716, 97], [-660, 309], [-640, 340], [-612, 361], [-592, 363], [-560, 357], [-426, 324], [-284, 289], [-235, 276], [-85, 240], [-4, 214], [40, 190], [82, 158], [120, 90], [168, -8]];
const OTHERS = [[[-850, 602], [-495, 608], [-428, 613], [-403, 612], [-290, 575], [-224, 558], [-208, 560], [-92, 580], [-60, 576], [0, 558], [99, 531], [325, 470], [380, 462]], [[-535, 440], [-515, 520], [-495, 600]], [[-332, 390], [-283, 570]], [[-60, 322], [0, 552]], [[-243, 278], [-300, 8]], [[-713, 95], [-600, 66], [-500, 24], [-440, -10], [-352, -90]]];
const FAR = [[[-1500, 640], [-910, 540]], [[327, -203], [153, -698], [60, -1250]], [[908, 218], [1563, 193]], [[574, 520], [599, 1281]],
  Array.from({ length: 33 }, (_, i) => [549 + 212 * Math.cos(i * Math.PI / 16), 156 + 212 * Math.sin(i * Math.PI / 16)]), Array.from({ length: 22 }, (_, i) => [549 + 372 * Math.cos(1.9 - i * .165), 156 + 372 * Math.sin(1.9 - i * .165)])];
const JOIN = [[-495, 24, 17], [-425, 322, 17], [-535, 436, 15], [-332, 386, 15], [-60, 318, 15], [-243, 279, 15], [-650, 322, 15], [-495, 605, 14], [-283, 573, 14], [0, 556, 14], [-713, 97, 14]];
const GATE = [-396.5, 431];                                       // our own gateway, on the line between GIFT One and GIFT Two

const start = async () => {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return poster();
  const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const prog = (v, f) => { const p = gl.createProgram(); [[v, gl.VERTEX_SHADER], [f, gl.FRAGMENT_SHADER]].forEach(([s, t]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }); gl.linkProgram(p); const u = {}; let ok = false; return { p, use() { if (!ok) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p)); ok = true; } gl.useProgram(p); }, u: n => n in u ? u[n] : u[n] = gl.getUniformLocation(p, n), a: n => gl.getAttribLocation(p, n) }; };
  const Gd = prog(GROUND_V, GROUND_F), Po = prog(GROUND_V, POST_F);
  let Bd, Rd, Pr, Lf, Dt, Gw, Pk;                                 // the city programs compile while the globe turns
  const vao = (pr, data, parts) => { const o = gl.createVertexArray(); gl.bindVertexArray(o); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = parts.reduce((s, q) => s + q[1], 0) * 4; let of = 0; for (const [n, k] of parts) { const l = pr.a(n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, of); } of += k * 4; } return { o, n: data.length * 4 / st }; };
  const draw = (v, mode = gl.TRIANGLES) => { gl.bindVertexArray(v.o); gl.drawArrays(mode, 0, v.n); };
  const quad = vao(Gd, [-1, -1, 3, -1, -1, 3], [['p', 2]]);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = (src, i, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  // AVIF is about a third smaller; browsers that cannot open this two-dot test picture get WebP
  const ext = await fetch('data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIAAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKG1kYXQSAAoIGAA2iAhoNCAyEh7Hh4VZ3///4sAAAJA1jjx+rQ==').then(r => r.blob()).then(createImageBitmap).then(() => '.avif', () => '.webp');
  const load = async (n, i) => { const r = await fetch(root + n + ext); if (!r.ok) throw Error(n); const b = await createImageBitmap(await r.blob()); tex(b, i, !i || i == 13); return b; };
  // texture units: 0-7 ground, 8 mirror, 9 trees, 10 emblem, 11 scene, 12 glow
  await Promise.all([load(FILES[0], 0), load('world', 13)]);
  let city, road, props, car, carLights, lamps, dots, leaves, ready = false;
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
  const onAxis = (x, y) => Math.abs((x - GATE[0]) * AXIS[1] - (y - GATE[1]) * AXIS[0]);    // metres from the line to the gateway
  // cross section of an avenue: [from, height, to, height, material, detail]
  const SECT = [[1.5, 0, 8.7, 0, 0, 1], [8.7, 0, 8.7, .16, 1, 1], [8.7, .16, 8.95, .16, 1, 0], [8.95, .16, 13, .16, 2, 0], [1.5, 0, 1.5, .18, 1, 1], [1.5, .18, 1.25, .18, 1, 0], [1.25, .18, .8, .18, 3, 0], [.8, .18, .8, .72, 4, 1], [.8, .72, 0, .76, 4, 0]];
  const roadMesh = () => {
    const v = [], strip = (p, q, a, za, b, zb, m, d) => { const P = (w, x, z) => v.push((w[0] + w[3] * x) / 1000, (w[1] + w[4] * x) / 1000, z / 1000, w[2], z && a == b ? x + z : x, m, d); P(p, a, za); P(q, a, za); P(q, b, zb); P(p, a, za); P(q, b, zb); P(p, b, zb); };
    for (const R of [STREET, AVENUE, SOUTH, ...OTHERS]) { const W = walk(R, 3); if (R == STREET) for (let i = 8; i < W.length - 1; i++) for (const e of [-1, 1]) { const p = W[i], q = W[i + 1]; if (i % 5 < 3 && !joinAt(p[0], p[1], 1.3)) { strip(p, q, 17.2 * e, 0, 17.2 * e, .55, 1, 0); strip(p, q, 17.2 * e, .55, 17.5 * e, .55, 1, 0); strip(p, q, 17.4 * e, .55, 17.4 * e, 1.15, 4, 0); strip(p, q, 17.4 * e, 1.15, 18.6 * e, 1.15, 4, 0); strip(p, q, 18.7 * e, 0, 18.7 * e, .6, 1, 0); } } for (let i = 0; i < W.length - 1; i++) { const p = W[i], q = W[i + 1], cross = joinAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      if (cross) { strip(p, q, -13, 0, 13, 0, 0, 0); continue; }
      for (const [a, za, b, zb, m, d] of SECT) { strip(p, q, a, za, b, zb, m, d); strip(p, q, -a, za, -b, zb, m, d); } } }
    // paved walk from the south avenue, over the green, to the gateway
    const w = walk([[-420, 337], [-407, 390]], 3); for (let i = 0; i < w.length - 1; i++) { strip(w[i], w[i + 1], -6, .05, 6, .05, 2, 0); for (const e of [-1, 1]) { strip(w[i], w[i + 1], 6 * e, .05, 6 * e, .5, 4, 1); strip(w[i], w[i + 1], 6 * e, .5, 7 * e, .5, 4, 0); } }
    const f = walk([[-403, 415], [-386, 484]], 3); for (let i = 0; i < f.length - 1; i++) strip(f[i], f[i + 1], -20, .05, 20, .05, 2, 0);
    return v;
  };
  const box = (o, x0, x1, y0, y1, z0, z1, c) => { const f = (n, ...p) => { for (const i of [0, 1, 2, 0, 2, 3]) o.push(...p[i], ...n, ...c); };
    f([1, 0, 0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); f([-1, 0, 0], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); f([0, 1, 0], [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); f([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); f([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); f([0, 0, -1], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); };
  const put = (out, part, x, y, h) => { const k = Math.cos(h), n = Math.sin(h); for (let i = 0; i < part.length; i += 10) { const [a, b, z, p, q, r, ...c] = part.slice(i, i + 10); out.push((x + a * k + b * n) / 1000, (y - a * n + b * k) / 1000, z / 1000, p * k + q * n, -p * n + q * k, r, ...c); } };
  const carMesh = () => {                                         // body and cabin from a side outline, nose towards +y
    const o = [], side = [[-2.15, .32], [-2.2, .72], [-2.05, .92], [-1.35, .98], [1.0, .95], [2.0, .78], [2.2, .55], [2.15, .32]], cab = [[-1.75, .96], [-1.15, 1.42], [.15, 1.46], [1.05, .95]];
    const ex = (S, w0, w1, c, ct) => { for (let i = 0; i < S.length - 1; i++) { const [a, b] = [S[i], S[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [0, -(b[1] - a[1]) / L, (b[0] - a[0]) / L], w = z => z > 1.2 ? w1 : w0; const q = [[-w(a[1]), ...a], [w(a[1]), ...a], [w(b[1]), ...b], [-w(b[1]), ...b]]; for (const j of [0, 1, 2, 0, 2, 3]) o.push(...q[j], ...n, ...(ct && a[1] > 1.2 && b[1] > 1.2 ? ct : c)); }
      for (const e of [-1, 1]) for (let i = 1; i < S.length - 1; i++) for (const p of e > 0 ? [S[0], S[i], S[i + 1]] : [S[0], S[i + 1], S[i]]) o.push(e * (p[1] > 1.2 ? w1 : w0), ...p, e, 0, .25, ...c); };
    ex(side, .88, .88, [1, 1, 1, 2]); ex(cab, .80, .62, [0, 0, 0, 3], [1, 1, 1, 2]);
    for (const y of [-1.35, 1.35]) for (const x of [-.9, .72]) { const P = Array.from({ length: 11 }, (_, i) => [y + .33 * Math.cos(i * .628), .33 + .33 * Math.sin(i * .628)]); for (const X of [x, x + .18]) for (let i = 0; i < 10; i++) for (const p of [[y, .33], P[i], P[i + 1]]) o.push(X, ...p, X > 0 ? 1 : -1, 0, 0, .02, .02, .025, 0); }
    for (const e of [-1, 1]) { box(o, e * .62 - .17, e * .62 + .17, 2.10, 2.17, .58, .72, [5, 4.7, 4, 1]); box(o, e * .62 - .18, e * .62 + .18, -2.2, -2.13, .74, .86, [3.2, .10, .06, 1]); }
    for (let i = 0; i < o.length; i += 10) for (const j of [0, 1, 2]) o[i + j] /= 1000; return o;
  };
  const treeArt = () => {                                         // four trees: two broad, one tall, one palm
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), R = Math.random; Math.random = rnd;
    const limb = (a, b, g, l, w, d) => { const e = a + Math.cos(g) * l, f = b - Math.sin(g) * l; x.lineWidth = w; x.strokeStyle = '#3b3229'; x.beginPath(); x.moveTo(a, b); x.lineTo(e, f); x.stroke(); if (d) for (let i = 0; i < 3; i++) limb(e, f, g + (rnd() - .5) * 1.5, l * (.62 + rnd() * .2), w * .62, d - 1); };
    x.lineCap = 'round';
    for (const [i, rx, ry, cy, n] of [[0, 104, 76, 92, 2600], [1, 88, 84, 96, 2400], [2, 58, 104, 116, 2300]]) { const X = 128 + i * 256; limb(X, 256, Math.PI / 2, 62, 9, 3);
      const L = []; for (let k = 0; k < 22; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * .72; L.push([X + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry, (.26 + rnd() * .22) * Math.min(rx, ry)]); } L.sort((a, b) => b[1] - a[1]);
      for (const [a, b, r] of L) for (let k = 0; k < n / 22; k++) { const g = rnd() * 6.283, q = Math.sqrt(rnd()) * r, u = Math.cos(g) * q, w = Math.sin(g) * q * .85, l = 36 + 74 * Math.max(0, .5 - w / r * .5 - u / r * .15) + rnd() * 34; x.fillStyle = `rgb(${l * .66 | 0},${l | 0},${l * .42 | 0})`; x.beginPath(); x.ellipse(a + u, b + w, 1.6 + rnd() * 2.6, 1.1 + rnd() * 1.3, rnd() * 3.14, 0, 6.3); x.fill(); } }
    const X = 896; x.strokeStyle = '#5a4c3e'; x.lineWidth = 9; x.beginPath(); x.moveTo(X, 256); x.quadraticCurveTo(X - 5, 160, X + 2, 74); x.stroke(); x.lineWidth = 1; x.strokeStyle = '#2c241d'; for (let y = 82; y < 252; y += 6) { x.beginPath(); x.moveTo(X - 6, y); x.lineTo(X + 5, y + 2); x.stroke(); }
    for (let k = 0; k < 19; k++) { const g = -2.75 + k / 18 * 5.5 + (rnd() - .5) * .2, l = 78 + rnd() * 26, dr = 34 + 40 * Math.abs(Math.sin(g / 1.7)); let [a, b] = [X + 2, 72]; for (let j = 1; j < 34; j++) { const w = j / 33, e = X + 2 + Math.sin(g) * l * w, f = 72 - Math.cos(g / 1.9) * 62 * w + dr * w * w * 1.25, t = 13 * Math.sin(w * 2.9) + 2, q = 52 + 60 * (1 - w) + rnd() * 30; x.strokeStyle = `rgb(${q * .66 | 0},${q | 0},${q * .45 | 0})`; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, b); x.lineTo(e, f); x.moveTo(e, f); x.lineTo(e - t * .5, f + t); x.moveTo(e, f); x.lineTo(e + t * .5, f + t); x.stroke(); a = e; b = f; } }
    // people on the pavement, seen from behind
    const cloth = ['#39434f', '#5b3a34', '#6d6a62', '#2d4a4a'], leg = ['#1c2027', '#22262c', '#2a2622', '#1b1d22'], skin = ['#6e4a36', '#7d5640', '#5d3f2f', '#74503a'];
    for (let i = 0; i < 4; i++) { const X = 128 + i * 256, w = i % 2 ? 25 : 30; x.lineCap = 'round'; x.strokeStyle = leg[i]; x.lineWidth = 17; for (const e of [-1, 1]) { x.beginPath(); x.moveTo(X + e * 9, 385); x.lineTo(X + e * 13 + (e > 0 ? 7 : -4), 502); x.stroke(); }
      x.fillStyle = cloth[i]; x.beginPath(); x.moveTo(X - w, 318); x.quadraticCurveTo(X, 300, X + w, 318); x.lineTo(X + w * .82, 402); x.lineTo(X - w * .82, 402); x.fill(); x.strokeStyle = cloth[i]; x.lineWidth = 11; for (const e of [-1, 1]) { x.beginPath(); x.moveTo(X + e * w, 324); x.lineTo(X + e * (w + 8), 368); x.lineTo(X + e * (w + 3), 400); x.stroke(); }
      x.fillStyle = skin[i]; x.fillRect(X - 6, 294, 12, 16); x.beginPath(); x.ellipse(X, 281, 13, 17, 0, 0, 6.3); x.fill(); x.fillStyle = '#15120f'; x.beginPath(); x.ellipse(X, 277, 14, 15, 0, 0, 6.3); x.fill(); if (i == 1) x.fillRect(X - 13, 277, 26, 34); if (i == 2) { x.fillStyle = '#23262b'; x.fillRect(X - 17, 322, 34, 46); } }
    Math.random = R; return c;
  };
  const build = async (pics, list) => {
    [Bd, Rd, Pr, Lf, Dt, Gw, Pk] = [[CITY_V, CITY_F], [ROAD_V, ROAD_F], [PROP_V, PROP_F], [LEAF_V, LEAF_F], [DOT_V, DOT_F], [GLOW_V, GLOW_F], [GROUND_V, PICK_F]].map(a => prog(...a));
    const rest = () => new Promise(r => setTimeout(r, 30));       // leave room for the globe to keep turning
    await rest(); const cm = cityMesh(list); city = vao(Bd, cm, [['a', 3], ['b', 4], ['c', 3]]); await rest();
    road = vao(Rd, roadMesh(), [['a', 3], ['b', 4]]); await rest();
    // lamp posts, trees along the pavement, and the gateway
    const M = [], G = [], T = [], post = [], grey = [.10, .11, .13, 0];
    box(post, -.09, .09, -.09, .09, 0, 8.6, grey); box(post, -2.3, 2.3, -.05, .05, 8.5, 8.62, grey); for (const e of [-1, 1]) box(post, e * 2.1 - .42, e * 2.1 + .42, -.14, .14, 8.40, 8.50, [6, 4.3, 2.3, 1]);
    const tree = (x, y, h, k) => { const c = rnd(); for (const [u, w] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) T.push(x / 1000, y / 1000, 0, h / 1000, u, w, k, c); };
    for (const [R, k] of [[STREET, 1], [AVENUE, 1], [SOUTH, 1], ...OTHERS.map(o => [o, 0])]) { const W = walk(R, 1), len = W.at(-1)[2]; let from = 0; if (R == AVENUE) from = W.reduce((b, p) => Math.hypot(p[0] + 530, p[1] - 434) < Math.hypot(b[0] + 530, b[1] - 434) ? p : b)[2] % 28; if (R == STREET) from = W.reduce((b, p) => Math.hypot(p[0] + 495.5, p[1] - 22.5) < Math.hypot(b[0] + 495.5, b[1] - 22.5) ? p : b)[2] % 28; if (R == SOUTH) from = W.reduce((b, p) => Math.hypot(p[0] + 612, p[1] - 361) < Math.hypot(b[0] + 612, b[1] - 361) ? p : b)[2] % 28;
      const at = u => { const i = Math.min(W.length - 1, W.findIndex(p => p[2] >= u)); return W[i < 0 ? W.length - 1 : i]; };
      for (let u = from; u < len; u += 28) { const [x, y, , nx, ny] = at(u); if (joinAt(x, y, .9) || R != STREET && onAxis(x, y) < 13) continue; put(M, post, x, y, Math.atan2(-ny, nx)); for (const e of [-2.1, 2.1]) G.push((x + nx * e) / 1000, (y + ny * e) / 1000, .00842, .0036, 1.5, 1.06, .62); }
      for (let u = from + 7; u < len; u += 7) { const [x, y, , nx, ny] = at(u); if (joinAt(x, y, 1.25)) continue; const j = Math.round((u - from) / 7) % 4, off = R != STREET && onAxis(x, y) < 15; if (j == 2 && !off) tree(x, y, 7.5 + rnd() * 1.5, 3); if (j % 2 && !off) for (const e of [-11.7, 11.7]) if (rnd() < .86) tree(x + nx * e, y + ny * e, 6.2 + rnd() * 2.8, rnd() * 3 | 0); } }
    for (let i = 0; i < 46; i++) { const u = 20 + rnd() * 262, e = (rnd() < .5 ? -1 : 1) * (9.8 + rnd() * 3.6 + (rnd() < .3 ? 8 : 0)); tree(-495.5 + AXIS[0] * u + AXIS[1] * e, 22.5 + AXIS[1] * u - AXIS[0] * e, 1.62 + rnd() * .2, 4 + (rnd() * 4 | 0)); }
    for (let i = 0; i < 90; i++) { const u = 8 + rnd() * 46, e = (rnd() < .5 ? -1 : 1) * (11 + rnd() * 70); tree(-425 + AXIS[0] * u + AXIS[1] * e, 330 + AXIS[1] * u - AXIS[0] * e, 5 + rnd() * 5, rnd() * 3 | 0); }
    for (const e of [-1, 1]) for (let u = 0; u < 3; u++) tree(GATE[0] + AXIS[1] * e * (13.5 + u * 6) + AXIS[0] * 2, GATE[1] - AXIS[0] * e * (13.5 + u * 6) + AXIS[1] * 2, 8.5, 3);
    const g = [], gold = [1, 1, 1, 4], hd = Math.atan2(AXIS[0], AXIS[1]);
    box(g, -9.5, -5.2, -1.6, 1.6, 0, 16.5, gold); box(g, 5.2, 9.5, -1.6, 1.6, 0, 16.5, gold); box(g, -5.2, 5.2, -1.6, 1.6, 8.6, 16.5, gold); box(g, -4.6, 4.6, -1.68, -1.5, 9.0, 16.1, [0, 0, 0, 5]); box(g, -12.5, 12.5, -3.4, 3.4, 0, .3, [.16, .15, .14, 0]);
    for (const x of [-5.1, 5.1]) box(g, x - .1, x + .1, -1.72, -1.6, .3, 8.6, [2.6, 1.9, 1.0, 1]); box(g, -5.2, 5.2, -1.72, -1.6, 8.5, 8.62, [2.6, 1.9, 1.0, 1]);
    gate = vao(Pr, g.map((x, i) => i % 10 < 3 ? x / 1000 : x), [['a', 3], ['n', 3], ['b', 4]]);
    const m = [], er = 3.35, ez = 12.55, ec = [0, ez / 1000, er / 1000, 6]; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) m.push(x * er / 1000, -.00183, (ez + z * er) / 1000, 0, -1, 0, ...ec); emblem = vao(Pr, m, [['a', 3], ['n', 3], ['b', 4]]);
    gateAt = [GATE[0] / 1000, GATE[1] / 1000, 0, hd]; for (const e of [-7.4, 7.4]) G.push((GATE[0] + AXIS[1] * e - AXIS[0] * 3) / 1000, (GATE[1] - AXIS[0] * e - AXIS[1] * 3) / 1000, .0004, .004, .9, .62, .30);
    props = vao(Pr, M, [['a', 3], ['n', 3], ['b', 4]]); car = vao(Pr, carMesh(), [['a', 3], ['n', 3], ['b', 4]]);
    carLights = vao(Gw, [[-.62, 2.2, .65, 3.2, 1.7, 1.6, 1.4], [.62, 2.2, .65, 3.2, 1.7, 1.6, 1.4], [-.62, -2.22, .8, 1.7, 1.0, .05, .03], [.62, -2.22, .8, 1.7, 1.0, .05, .03]].flatMap(a => a.map((x, i) => i < 4 ? x / 1000 : x)), [['a', 3], ['b', 4]]); await rest();
    // trees where the satellite picture is green: full trees near the tour, dots further out
    const c = document.createElement('canvas'), N = c.width = c.height = 380, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(pics[6], 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data, w = [];
    const lines = [STREET, AVENUE, SOUTH, ...OTHERS].flatMap(R => walk(R, 8)), inside = (X, Y) => list.some(b => { let r = false; for (let i = 2, j = b.length - 2; i < b.length; j = i, i += 2) if (b[i + 1] > Y != b[j + 1] > Y && X < (b[j] - b[i]) * (Y - b[i + 1]) / (b[j + 1] - b[i + 1]) + b[i]) r = !r; return r; });
    for (let i = 0; i < 160000 && w.length < 13000 * 4; i++) { const u = rnd(), y = rnd(), j = ((y * N | 0) * N + (u * N | 0)) * 4, [r, g, b] = [d[j], d[j + 1], d[j + 2]], X = (u * 2 - 1) * 1.9, Y = (1 - y * 2) * 1.9; if (!(g > r - 9 && g > b + 6 && r + g + b < 300 && r + g + b > 60 && !(X < -.6 && g > r + 16))) continue; const h = .006 + rnd() * .008;
      if (Math.hypot(X + .42, Y - .22) < .36) { const p = [X * 1000, Y * 1000]; if (lines.some(l => Math.hypot(l[0] - p[0], l[1] - p[1]) < 16) || onAxis(...p) < 22 || inside(...p)) continue; tree(...p, h * 800, rnd() * 3 | 0); } else w.push(X, Y, h, rnd()); }
    dots = vao(Dt, w, [['a', 4]]); leaves = vao(Lf, T, [['a', 4], ['b', 4]]); await rest();
    for (const R of FAR) for (const p of walk(R, 26)) for (const e of [-13, 13]) G.push((p[0] + p[3] * e) / 1000, (p[1] + p[4] * e) / 1000, .008, .012, 1.1, .66, .32);
    for (let i = 0; i < cm.length; i += 10 * 18) if (rnd() < .5 && Math.hypot(cm[i] + .42, cm[i + 1] - .22) > .33) { const k = rnd(); G.push(cm[i] + (rnd() - .5) * .03, cm[i + 1] + (rnd() - .5) * .03, .007, .010, 1, .60 + .2 * k, .28 + .3 * k); }
    for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, r = 1.7 + rnd() * rnd() * 14, x = r * Math.cos(a), y = r * Math.sin(a), k = 4 + rnd() * 14; for (let j = 0; j < k; j++) { const q = rnd(); G.push(x + (rnd() + rnd() - 1) * .32, y + (rnd() + rnd() - 1) * .32, .007, .010 + r * .0018, 1, .60 + .25 * q, .26 + .36 * q); } }
    for (const [h, k, X, Y] of list) if (h > 80) G.push(X / 1000, Y / 1000, h / 1000 + .007, .010, 1.4, .10, .07);
    lamps = vao(Gw, G, [['a', 3], ['b', 4]]); await rest();
    tex(treeArt(), 9); await rest();
    const lg = new Image(); lg.src = $('logo').querySelector('.mk').src; await lg.decode(); const lc = document.createElement('canvas'); lc.width = lc.height = 512; lc.getContext('2d').drawImage(lg, 0, 0, 512, 512 * 690 / 710); tex(lc, 10);
    ready = true;
  };
  let gate, emblem, gateAt;

  /* ---- Off-screen pictures ---- */
  const newTex = i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i == 11 ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); return t; };
  const tS = newTex(11), tM = newTex(8), tB = newTex(12), fS = gl.createFramebuffer(), fA = gl.createFramebuffer(), fM = gl.createFramebuffer(), fB = gl.createFramebuffer(), rC = gl.createRenderbuffer(), rD = gl.createRenderbuffer(), rM = gl.createRenderbuffer();
  let W = 0, Hh = 0, scale = Math.min(devicePixelRatio, matchMedia('(pointer:coarse)').matches ? 1.25 : 1.5), samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const size = () => {
    const w = Math.max(2, Math.round(cv.clientWidth * scale)), h = Math.max(2, Math.round(cv.clientHeight * scale)); if (w == W && h == Hh) return; W = cv.width = w; Hh = cv.height = h;
    const F_ = hdr ? gl.RGBA16F : gl.RGBA8, ty = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, img = (t, i, w, h) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, F_, w, h, 0, gl.RGBA, ty, null); };
    img(tS, 11, w, h); img(tM, 8, w >> 1, h >> 1); img(tB, 12, w >> 1, h >> 1);
    const att = (f, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }; att(fS, tS); att(fB, tB); att(fM, tM);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rM); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w >> 1, h >> 1); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rM);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fA);
    for (;;) { gl.bindRenderbuffer(gl.RENDERBUFFER, rC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, F_, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rC); gl.bindRenderbuffer(gl.RENDERBUFFER, rD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rD); if (!samples || gl.checkFramebufferStatus(gl.FRAMEBUFFER) == gl.FRAMEBUFFER_COMPLETE) break; samples = samples > 2 ? 2 : 0; }
  };

  /* ---- The flight ---- */
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const NAMES = [[4300, 1150, 'India'], [950, 190, 'Gujarat'], [120, 17, 'Gandhinagar']], T0 = -3.4;   // the flight starts below zero, zero is over Arabia
  const T1 = 8.6, T2 = 17.3, T3 = 19.5, END = 23.6;                  // street, gateway, lift-off, home page
  // smooth curve through [second, value]
  const spline = K => t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const k = j => K[Math.max(0, Math.min(K.length - 1, j))], [a, b] = [k(i), k(i + 1)], sl = j => { const p = k(j - 1), q = k(j + 1); return (q[1] - p[1]) / (q[0] - p[0] || 1); }; const L = b[0] - a[0], x = Math.min(1, Math.max(0, (t - a[0]) / L)), x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * L * (i ? sl(i) : 0) + (3 * x2 - 2 * x3) * b[1] + (x3 - x2) * L * (i == K.length - 2 ? 0 : sl(i + 1)); };
  const dist = spline([[T0, 17500], [-1.8, 10500], [-.2, 4700], [1.4, 2050], [2.9, 840], [4.2, 235], [5.4, 44], [6.6, 7.0], [7.6, 1.25], [T1 + .5, .24]].map(([t, h]) => [t, Math.log(h)])), curve = t => Math.exp(dist(t));
  const slope = spline([[T0, 1.02], [-1.8, .88], [-.2, .70], [1.4, .60], [2.9, .56], [4.2, .62], [5.4, .74], [6.6, .72], [7.6, .42], [T1 + .5, .012]]);                 // how steeply we look down at GIFT City
  const course = spline([[T0, 1.55], [-1.8, 1.18], [-.2, .74], [1.4, .42], [2.9, .26], [4.2, .18], [5.4, .12], [6.8, Math.atan2(...AXIS)], [8.4, Math.atan2(...AXIS)], [30, Math.atan2(...AXIS)]]);  // compass direction we face; exactly along the street from 8.4 on, or the drone drifts over the pavement
  const sunAt = t => { const e = mix(.52, -.13, ss(-1.9, 4.9, t)), a = 4.36; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; };               // the Sun sets over India on the way down
  const RUN = .3925, H0 = Math.atan2(AXIS[0], AXIS[1]);              // length of the street flight, its compass direction
  const along = t => { const x = Math.min(1, Math.max(0, (t - T1 + .9) / (T2 - T1 + .9))); return RUN * (x < 1 ? mix(ease(x), x * x * (3 - 2 * x), .6) : 1); };
  const camera = (t, drift, asp) => {
    const tall = asp < .9, D = curve(t), el = slope(t), way = course(t), tilt = ss(6.6, T1 + .5, t), up = ease((t - T3) / (END - T3)), u = along(t), go = ss(T1 - .6, T1 + 1, t) * (1 - ss(T2 - 1.6, T2, t));
    const arrive = ss(T2 - 2.2, T2 + .4, t), sw = Math.sin((t - T1) * 1.15) * go;
    let hd = way + sw * .035, pitch = el - arrive * (tall ? .17 : .150), roll = Math.cos((t - T1) * 1.15) * go * -.045, dist = D * (1 - ss(T1 + .5, T1 + .5, t));
    const dir = () => { const cp = Math.cos(pitch); return [Math.sin(hd) * cp, Math.cos(hd) * cp, -Math.sin(pitch)]; };
    let fwd = dir(); const S0 = [-.4980, .0170], aim = ss(400, 5, D);
    // before the street: look at a point ahead on the street from distance D
    const lead = .24, tx = mix(0, S0[0] + AXIS[0] * lead, aim), ty_ = mix(0, S0[1] + AXIS[1] * lead, aim), side = mix(-.0052, 0, ss(.24, .33, u)) * ss(T1 - 1.5, T1, t) + sw * .0016;
    let O; { const q = Math.max(D, lead), g = [Math.sin(way), Math.cos(way)], p0 = el; O = [tx - g[0] * Math.cos(p0) * q + AXIS[0] * u + AXIS[1] * side, ty_ - g[1] * Math.cos(p0) * q + AXIS[1] * u - AXIS[0] * side, Math.sin(p0) * q + .0002 + .0012 * ss(.25, .31, u) * (1 - ss(.33, .39, u)) + .0008 * arrive]; }
    let fov = mix(tall ? 46 : 38, tall ? 62 : 52, ss(7, T1, t)) - arrive * (tall ? 0 : 8);
    if (t < 2.9 && tall) fov = 2 / Math.PI * 180 * Math.atan(Math.tan(fov * Math.PI / 360) * mix(1.7, 1, ease((t - T0) / (2.9 - T0))));
    let shift = .34 * (1 - ss(T0, -.4, t)) - (tall ? .10 : .24) * ss(-2.4, 1.2, t) * (1 - ss(5.6, 7.6, t));  // keeps the horizon in the picture
     const push = ss(T2 - .2, T3 + .6, t) * .0025; O[0] += AXIS[0] * push; O[1] += AXIS[1] * push;
    if (up > 0 || t > T3) {                                       // rise backwards along the street, turning to the skyline
      const x = (t - T3) / (END - T3), e = Math.min(1, Math.max(0, x)), h = ease(e), z = ss(0, .44, e), P1 = [O[0] - AXIS[0] * .56, O[1] - AXIS[1] * .56], E = tall ? [-1.10, -.40, .160] : [-1.06, -.34, .138], a = (1 - h) * (1 - h), b = 2 * h * (1 - h), c = h * h;
      O = [a * O[0] + b * P1[0] + c * E[0], a * O[1] + b * P1[1] + c * E[1], Math.exp(mix(Math.log(O[2]), Math.log(E[2]), z))];
      hd = mix(hd, tall ? .74 : .80, ease((e - .12) / .88)) + drift * .07; pitch = mix(pitch, tall ? .085 : .070, ease(e * 1.15)); fov = mix(fov, tall ? 48 : 36, h); shift = mix(0, tall ? -.60 : -.42, ease((e - .1) / .9)); roll = 0;
    }
    fwd = dir(); const f = [Math.sin(hd), Math.cos(hd)], sp = Math.sin(pitch), cp = Math.cos(pitch), r = [f[1], -f[0], 0], v = [f[0] * sp, f[1] * sp, cp], cr = Math.cos(roll), sr = Math.sin(roll), ty = Math.tan(fov * Math.PI / 360);
    return { O, F: fwd, Rt: r.map((x, i) => x * cr + v[i] * sr), Up: v.map((x, i) => x * cr - r[i] * sr), tanf: [ty * asp, ty], shift, D: t < T1 ? D : .003, up, go, tall };
  };
  // cars keep left, as in India: lane line, direction, start, speed in metres a second, colour
  const CARS = [[STREET, 1, 40, 11, [.55, .56, .58]], [STREET, 1, 118, 12, [.05, .07, .11]], [STREET, 1, 205, 11, [.60, .60, .58]], [STREET, -1, 330, 13, [.45, .05, .05]], [STREET, -1, 250, 12, [.62, .62, .62]], [STREET, -1, 180, 13, [.12, .13, .15]], [STREET, -1, 420, 12, [.60, .60, .60]], [AVENUE, 1, 250, 14, [.6, .6, .6]], [AVENUE, 1, 180, 13, [.08, .09, .12]], [AVENUE, -1, 640, 14, [.5, .5, .52]], [AVENUE, -1, 760, 13, [.10, .16, .32]], [SOUTH, 1, 330, 12, [.6, .6, .6]], [SOUTH, -1, 700, 13, [.35, .33, .30]], [SOUTH, 1, 120, 12, [.1, .1, .1]]].map(([R, d, a, v, c], i) => ({ W: walk(R, 1), d, a, v, c, lane: i % 2 ? 3.4 : 6.8 }));
  let clear = 0, hold = 0;                                          // clear: how far the close pictures have faded in
  let mark = null;                                                 // where the emblem is on the screen, for the hand-over to the page header
  const frame = (t, drift) => {
    size(); const C = camera(t, drift, W / Hh), { O, F, Rt, Up, tanf, shift } = C, low = ss(6.5, 1.0, C.O[2]), near = ss(.34, .05, O[2]) * (t > 6.6 ? 1 : 0), nf = O[2] < .02 ? [.0006, 14] : O[2] < .12 ? [.003, 25] : [.02, 60];
    const cam = (p, mz = 1) => { p.use(); const e = mz < 0; gl.uniform3f(p.u('O'), O[0], O[1], e ? -O[2] : O[2]); gl.uniform3f(p.u('F'), F[0], F[1], F[2]); gl.uniform3fv(p.u('Rt'), Rt); gl.uniform3fv(p.u('Up'), Up); gl.uniform2fv(p.u('tanf'), tanf); gl.uniform2fv(p.u('nf'), nf); gl.uniform1f(p.u('shift'), shift); gl.uniform1f(p.u('low'), low); gl.uniform1f(p.u('near'), near); gl.uniform1f(p.u('time'), t + drift * 9); gl.uniform1f(p.u('mz'), mz); };
    // the mirrored city below the road is drawn by turning heights over and keeping the camera where it is
    const camM = p => { cam(p, -1); gl.uniform3f(p.u('O'), O[0], O[1], O[2]); };
    const scene = (use, m) => { const grow = Math.max(.001, ease((t - 6.7) / 1.2)), S = (p, ...n) => { use(p); if (p.u('grow')) gl.uniform1f(p.u('grow'), grow); if (p.u('px')) gl.uniform1f(p.u('px'), (m ? Hh >> 1 : Hh) / 2); };
      gl.enable(gl.DEPTH_TEST); S(Bd); draw(city);
      if (!m) { S(Rd); gl.uniform1i(Rd.u('Rf'), 8); gl.uniform2f(Rd.u('res'), W, Hh); draw(road); }
      if (O[2] < .5) { S(Pr); gl.uniform1i(Pr.u('Lg'), 10); gl.uniform4f(Pr.u('at'), 0, 0, 0, 99); draw(props); gl.uniform1f(Pr.u('shine'), (t - T2 + .3) / 1.7 * 2 - .3);
        gl.uniform4fv(Pr.u('at'), gateAt); draw(gate); draw(emblem);
        for (const c of CARS) { const L = c.W.length - 1; let u = c.a + c.d * c.v * (t - 9); u = (u % L + L) % L; const i = Math.min(L - 1, u | 0), a = c.W[i], b = c.W[i + 1], w = u - i, x = mix(a[0], b[0], w), y = mix(a[1], b[1], w), e = -c.d * c.lane, ax = a[3], ay = a[4]; c.at = [(x + ax * e) / 1000, (y + ay * e) / 1000, .00002, Math.atan2(-ay, ax) + (c.d < 0 ? Math.PI : 0)]; gl.uniform4fv(Pr.u('at'), c.at); gl.uniform3fv(Pr.u('paint'), c.c); draw(car); } }
      if (O[2] > .02 && !m) { S(Dt); draw(dots, gl.POINTS); }
      S(Lf); gl.uniform1i(Lf.u('Tr'), 9); if (samples && !m) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(leaves); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); S(Gw); gl.uniform4f(Gw.u('at'), 0, 0, 0, 99); draw(lamps, gl.POINTS); if (O[2] < .5) for (const c of CARS) { gl.uniform4fv(Gw.u('at'), c.at); draw(carLights, gl.POINTS); } gl.depthMask(true); gl.disable(gl.BLEND); };
    const ground = use => { use(Gd); gl.disable(gl.DEPTH_TEST); gl.uniform1iv(Gd.u('T'), [0, 1, 2, 3, 4, 5, 6, 7]); gl.uniform1fv(Gd.u('H'), HALF); gl.uniform1i(Gd.u('Rf'), 8); gl.uniform2f(Gd.u('LL'), 23.1605 * Math.PI / 180, 72.6845 * Math.PI / 180); gl.uniform1i(Gd.u('World'), 13); gl.uniform1i(Gd.u('Region'), 14); gl.uniform1i(Gd.u('Near'), 15); gl.uniform1f(Gd.u('patchOn'), clear); gl.uniform1f(Gd.u('relief'), clear * mix(1, 9, ss(60, 1500, O[2])) * ss(12, 60, O[2])); gl.uniform1f(Gd.u('foot'), 2 * tanf[1] / Hh); gl.uniform3fv(Gd.u('sun'), sunAt(t)); gl.uniform1f(Gd.u('cloud'), ss(130, 420, O[2])); draw(quad); };
    const on = ready && t > 6.4;
    // unbind targets from the texture units before drawing into them
    hero.style.setProperty('--pin', (50 - shift * 50).toFixed(2) + '%');
    const free = i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }, bind = (i, x) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); };
    if (on && near > .01) { free(8); gl.bindFramebuffer(gl.FRAMEBUFFER, fM); gl.viewport(0, 0, W >> 1, Hh >> 1); gl.clear(gl.DEPTH_BUFFER_BIT); ground(camM); scene(camM, true); bind(8, tM); gl.generateMipmap(gl.TEXTURE_2D); }
    free(11); gl.bindFramebuffer(gl.FRAMEBUFFER, fA); gl.viewport(0, 0, W, Hh); gl.clear(gl.DEPTH_BUFFER_BIT); ground(cam); if (on) scene(cam);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fA); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fS); gl.blitFramebuffer(0, 0, W, Hh, 0, 0, W, Hh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.disable(gl.DEPTH_TEST); bind(11, tS);
    if (on) { free(12); gl.bindFramebuffer(gl.FRAMEBUFFER, fB); gl.viewport(0, 0, W >> 1, Hh >> 1); Pk.use(); gl.uniform1i(Pk.u('S'), 11); draw(quad); bind(12, tB); gl.generateMipmap(gl.TEXTURE_2D); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, Hh); Po.use(); gl.uniform1i(Po.u('S'), 11); gl.uniform1i(Po.u('Bl'), 12); gl.uniform1f(Po.u('low'), on ? low : 0); gl.uniform1f(Po.u('rush'), C.go); gl.uniform1f(Po.u('time'), t % 7); gl.uniform1f(Po.u('fade'), 1); gl.uniform2f(Po.u('px'), 2 / W, 2 / Hh); draw(quad);
    // names on the way down, then the title at the gateway
    if (on && t > T2 - .5 && t < T3 + .3) { const p = [GATE[0] / 1000 - AXIS[0] * .0018 - O[0], GATE[1] / 1000 - AXIS[1] * .0018 - O[1], .01255 - O[2]], dot = v => v[0] * p[0] + v[1] * p[1] + v[2] * p[2], w = dot(F); mark = [(dot(Rt) / tanf[0] / w * .5 + .5) * cv.clientWidth, (.5 - (dot(Up) / tanf[1] / w + shift) * .5) * cv.clientHeight, .00335 / tanf[1] / w * cv.clientHeight]; }
    const land = t > T2 - .1 && t < T3 + .2, nm = land ? [0, 0, 'GIFT City', 'Investments Globally Simplified'] : t < T1 - 1 ? NAMES.find(([a, b]) => C.D < a && C.D > b) : null, text = nm ? nm[2] : '';
    hero.classList.toggle('nopin', t > 6.0); hero.classList.toggle('arrived', land);
    if (place.textContent != text) { place.textContent = text; if (nm?.[3]) place.dataset.sub = nm[3]; else delete place.dataset.sub; place.classList.remove('in'); void place.offsetWidth; if (text) place.classList.add('in'); }
  };
  // The emblem leaves the gateway and becomes the logo in the page header
  let flown = false;
  const handOver = () => {
    flown = true; const to = $('logo').querySelector('.mk'), b = to.getBoundingClientRect(), h = cv.getBoundingClientRect(); if (!mark || !to.animate || b.bottom < 0 || h.top < 0) return;
    const i = to.cloneNode(); i.alt = ''; i.className = 'flymark'; document.body.append(i); const z = mark[2] * 2, x = h.left + mark[0] - z / 2, y = h.top + mark[1] - z / 2, k = b.width / z;
    Object.assign(i.style, { left: x + 'px', top: y + 'px', width: z + 'px', height: z + 'px' });
    const a = i.animate([{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: 1, offset: .16, easing: 'cubic-bezier(.6,0,.2,1)' }, { transform: `translate(${b.left - x}px,${b.top - y}px) scale(${k},${b.height / z})`, opacity: 1, offset: .94 }, { transform: `translate(${b.left - x}px,${b.top - y}px) scale(${k},${b.height / z})`, opacity: 0 }], { duration: 1900, fill: 'both', transformOrigin: '0 0' });
    a.onfinish = a.oncancel = () => i.remove();
  };

  let t = T0, last = 0, raf = 0, after = 0, visible = true, slow = 0, count = 0, stuck = 0;
  const HOLD = .2, SHOW = END - 1.1;
  const loop = n => { const ms = n - last, dt = Math.min(.05, ms / 1000 || 0); last = n;
    if (ms >= 400 && ++stuck > 7) { cancelAnimationFrame(raf); cv.hidden = true; return poster(); }
    if (ms > 0 && ms < 400 && t > T0 + 1) { stuck = 0; slow += ms; if (++count == 12) { const m = slow / count; slow = count = 0; if (m > 24 && scale > .55) scale = Math.max(.55, scale * (m > 40 ? .7 : .84)); else if (m > 70 && t > T1 && t < T3) t = T3; } }   // sharpness gives way before smoothness
    if (ready) clear = Math.min(1, clear + dt / .7);
    if (t < END) { hold += ((ready ? 1 : Math.max(0, Math.min(1, (HOLD - t) / 1.6))) - hold) * Math.min(1, dt * 4); t += dt * hold; } else after += dt;
    if (t > T3 - .1 && t < T3 + 1 && !flown) handOver();
    if (t > SHOW && hero.classList.contains('flying')) done();
    try { frame(t, 1 - Math.exp(-after / 5)); } catch (e) { return fail(e); } if (after < 14 && visible) raf = requestAnimationFrame(loop); else raf = 0; };
  const play = () => { seen.set(); cancelAnimationFrame(raf); t = T0; after = 0; hold = 1; flown = false; last = performance.now(); hero.classList.add('flying'); hero.classList.remove('landed'); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { const was = visible; visible = e[0].isIntersecting; if (visible && !was && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(cv);
  $('skip').onclick = () => { if (!ready) { cv.hidden = true; return poster(); } t = END; flown = true; done(); };
  $('again').onclick = () => { cv.hidden = false; hero.classList.remove('poster'); play(); };
  new ResizeObserver(() => { if (!raf) frame(t, 1 - Math.exp(-after / 5)); }).observe(cv);
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); cv.hidden = true; poster(); });
  window.zoomFrame = (a, b = 0) => { cancelAnimationFrame(raf); raf = 1; t = a; after = b; flown = true; clear = ready ? 1 : 0; frame(a, 1 - Math.exp(-b / 5)); if (a > SHOW) done(); return ready; };
  window.zoomFrame.camera = camera;
  play();
  const late = setTimeout(() => { if (!ready) { cancelAnimationFrame(raf); cv.hidden = true; poster(); } }, 12000);
  Promise.all([...FILES.slice(1).map((n, i) => load(n, i + 1)), load('region', 14), load('near', 15), fetch('assets/zoom/city.json').then(r => r.json())]).then(l => build(l, l.pop())).then(() => clearTimeout(late), e => { clearTimeout(late); cancelAnimationFrame(raf); fail(e); });
};
const fail = e => { console.error(e); cv.hidden = true; poster(); };
const wait = () => { poster(); $('again').onclick = () => { hero.classList.remove('poster'); $('again').onclick = null; start().catch(fail); }; };
if (still || seen.get()) wait();                                  // the flight plays by itself only the first time on a device
else if (document.readyState == 'complete') start().catch(fail); else addEventListener('load', () => start().catch(fail), { once: true });
}
