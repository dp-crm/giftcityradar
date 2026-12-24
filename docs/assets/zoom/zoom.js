/* GIFT City Radar opening zoom. Plain WebGL2, no libraries.
   One camera flies from space to GIFT City. The ground is a stack of satellite
   pictures, each four times closer than the last; the city is real map outlines. */
{
const hero = document.querySelector('.hero'), cv = document.getElementById('zoom'), place = document.getElementById('place');
const $ = id => document.getElementById(id), root = 'assets/zoom/img/';
const HALF = [1900, 1100, 480, 120, 30, 7.5, 1.9];               // km from centre to edge
const FILES = ['earth', 'z1900', 'z1100', 'z480', 'z120', 'z30', 'z7.5', 'z1.9'];
const net = navigator.connection || {};
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || net.saveData || /2g/.test(net.effectiveType || '');
const done = () => { hero.classList.add('landed'); hero.classList.remove('flying'); place.textContent = ''; };
const poster = () => { hero.classList.add('poster'); done(); };

const GLSL_COMMON = `#version 300 es
precision highp float;
uniform vec3 O,F,Rt,Up;uniform vec2 tanf;uniform float shift,low,es;
const vec3 SUN=normalize(vec3(.62,-.55,.42));
vec3 sky(vec3 d){float e=max(d.z,0.)*es;
 vec3 c=mix(vec3(.47,.61,.73),vec3(.33,.48,.62),smoothstep(0.,.05,e));
 c=mix(c,vec3(.20,.34,.49),smoothstep(.03,.12,e));c=mix(c,vec3(.11,.22,.35),smoothstep(.09,.24,e));c=mix(c,vec3(.063,.141,.227),smoothstep(.18,.5,e));
 float s=max(dot(normalize(d.xy+1e-5),normalize(vec2(.78,.62))),0.);return c+vec3(.10,.08,.05)*pow(s,10.)*exp(-e*14.);}
vec3 haze(vec3 c,vec3 d,float t){return mix(c,sky(vec3(d.xy,.012))*mix(.72,1.,smoothstep(4.,30.,t)),(1.-exp(-max(t-.8,0.)/8.))*low*(1.-.85*smoothstep(.12,.55,-d.z)));}`;
const GROUND_V = `#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,.9999,1);}`;
const GROUND_F = GLSL_COMMON + `
in vec2 q;out vec4 o;
uniform sampler2D T[8];uniform float H[7];uniform vec2 LL;uniform float patchOn,cloud,time;
const float R=6371.;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*ns(p);p=p*2.03+7.1;w*=.5;}return a;}
void main(){
 vec3 d=normalize(F+Rt*q.x*tanf.x+Up*(q.y-shift)*tanf.y);
 vec3 C=vec3(O.xy,O.z+R);float b=dot(C,d),c=dot(O.xy,O.xy)+O.z*O.z+2.*O.z*R,k=b*b-c;
 vec3 col;float st=0.;
 if(k<0.||b>0.){                                         // sky or space
  float near=length(C-d*b)-R;vec2 g=d.xy*180./(1.+abs(d.z));
  st=step(.9975,hash(floor(g)))*smoothstep(.5,.0,length(fract(g)-.5));
  vec3 space=vec3(.012,.025,.07)+st*.75+vec3(.22,.48,1.)*exp(-max(near,0.)/150.)*.85*(b<0.?1.:0.);
  col=mix(space,sky(d),low);
 }else{
  float t=c/(-b+sqrt(k));vec3 p=O+d*t;vec3 n=vec3(p.xy,p.z+R)/R;
  float sl=sin(LL.x),cl=cos(LL.x);
  float lat=asin(clamp(n.z*sl+n.y*cl,-1.,1.)),lon=LL.y+atan(n.x,n.z*cl-n.y*sl);
  vec2 uv=vec2(lon/6.2831853+.5,.5-lat/3.14159265);
  vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
  col=textureGrad(T[0],uv,dx,dy).rgb;
  vec2 m=p.xy;float r=max(abs(m.x),abs(m.y));
  #define P(i) {vec2 u=vec2(m.x,-m.y)/H[i-1]*.5+.5;vec3 s=texture(T[i],u).rgb;col=mix(col,s,patchOn*(1.-smoothstep(.62,.97,length(m)/H[i-1])));}
  P(1) P(2) P(3) P(4) P(5) P(6) P(7)
  float day=mix(.35+.9*max(dot(n,normalize(vec3(.35,.25,.9))),0.),1.,smoothstep(4000.,1200.,O.z));
  col*=day;
  col+=vec3(.20,.42,.85)*pow(1.-max(dot(n,-d),0.),3.)*.75*smoothstep(1200.,5000.,O.z);
  if(low>0.){                                            // close to the ground
   float g=ns(m*420.)*.5+ns(m*160.)*.5;float fade=exp(-t/1.6);
   float water=smoothstep(.02,.10,min(col.g-col.r,col.g-col.b*.9))*step(col.r,.36)*step(m.x,-.62)*step(-1.9,m.x);
   col*=1.+(g-.5)*.22*fade*low*(1.-water);
   float gr=dot(col,vec3(.3,.5,.2));vec3 w=mix(vec3(gr),col,.75)*vec3(.33,.40,.52)+vec3(.010,.022,.042);
   vec3 rf=normalize(vec3(d.xy+(vec2(ns(m*300.+time*.4),ns(m*300.-time*.3))-.5)*.10,abs(d.z)+.02));
   w=mix(w,sky(rf)*.92,water*(.45+.5*pow(1.-abs(d.z),3.)));
   col=mix(col,w,low);
  }
  col=haze(col,d,t);
 }
 if(cloud>0.){float f=smoothstep(.42,.85,fbm(q*vec2(tanf.x,tanf.y)*(3.2-time*0.)*O.z*.16+O.z*.05));col=mix(col,vec3(.95,.96,1.),f*cloud);}
 o=vec4(col,1);}`;
const CITY_V = GLSL_COMMON + `
in vec3 a;in vec4 b;out vec3 wp;out vec3 nn;out vec2 uv;out float kind;uniform float grow;
void main(){vec3 p=vec3(a.xy,a.z*grow);wp=p;nn=vec3(cos(b.x),sin(b.x),0.);if(b.y>.5)nn=vec3(0,0,1);uv=vec2(b.z,a.z*1000.);kind=b.w;
 vec3 v=p-O;float w=dot(v,F);float n=.02,f=60.;gl_Position=vec4(dot(v,Rt)/tanf.x,dot(v,Up)/tanf.y+shift*w,(f+n)/(f-n)*w-2.*f*n/(f-n),w);}`;
const CITY_F = GLSL_COMMON + `
in vec3 wp;in vec3 nn;in vec2 uv;in float kind;out vec4 o;
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float grid(float x,float w){float f=fwidth(x);float a=smoothstep(w+f,w,abs(fract(x)-.5)*-1.+.5);return mix(a,w*2.,clamp(f*1.6,0.,1.));}
void main(){vec3 v=wp-O;float t=length(v);vec3 d=v/t;vec3 n=normalize(nn);
 float sun=max(dot(n,SUN),0.);vec3 c;
 vec2 id=floor(vec2(uv.x/3.4,uv.y/3.8));float far=clamp(fwidth(uv.x/3.4)*1.3,0.,1.);float bid=h1(floor(wp.xy*3.));
 vec3 glow=mix(vec3(1.,.62,.26),vec3(1.,.86,.62),h1(id+9.1));
 if(n.z>.5)c=mix(vec3(.09,.14,.21),vec3(.16,.21,.29),h1(floor(wp.xy*60.)));
 else if(kind<1.5){float w=(1.-grid(uv.x/3.4,.26))*(1.-grid(uv.y/3.8,.30));c=mix(vec3(.20,.25,.33),vec3(.13,.18,.26),bid)*(.55+.6*sun);
  c=mix(c,glow*.95,w*mix(step(.62,h1(id+2.3)),.34,far));}
 else{                                                   // glass towers
  vec3 r=reflect(d,n);r.z=abs(r.z)*.7+.03;float fr=pow(1.-abs(dot(d,n)),2.);vec3 g=mix(vec3(.035,.075,.19),sky(normalize(r)),.22+.5*fr);
  g*=1.+(h1(id)-.5)*.35*(1.-far);
  float fl=grid(uv.y/3.8,.12),mu=grid(uv.x/3.4,.06);float band=step(.55,h1(vec2(id.y,bid)));float on=step(mix(.86,.55,band),h1(id+3.7));
  c=g+vec3(.35,.45,.55)*pow(sun,1.4)*.30;c=mix(c,glow*(.72+.4*h1(id+1.7)),mix(on,.26,far)*.86);
  c=mix(c,vec3(.09,.15,.24)+vec3(.10,.13,.17)*sun,max(fl*.80,mu*.6));}
 c*=mix(.62,1.,smoothstep(0.,.018,wp.z));
 o=vec4(haze(c,d,t),1);}`;
const SHADE_V = GLSL_COMMON + `
in vec3 a;out float t;uniform float grow;
void main(){vec3 p=vec3(a.xy-SUN.xy/SUN.z*a.z*grow,.0004);vec3 v=p-O;t=length(v);float w=dot(v,F),n=.02,f=60.;gl_Position=vec4(dot(v,Rt)/tanf.x,dot(v,Up)/tanf.y+shift*w,(f+n)/(f-n)*w-2.*f*n/(f-n),w);}`;
const SHADE_F = GLSL_COMMON + `
in float t;out vec4 o;void main(){o=vec4(.01,.012,.04,.50*exp(-t/6.5)*low);}`;
const TREE_V = GLSL_COMMON + `
in vec4 a;out float s;out float t;out vec3 dd;uniform float grow,px;
void main(){vec3 v=vec3(a.xy,a.z*.5*grow)-O;float w=dot(v,F);t=length(v);dd=v/t;s=a.w;float n=.02,f=60.;
 gl_Position=vec4(dot(v,Rt)/tanf.x,dot(v,Up)/tanf.y+shift*w,(f+n)/(f-n)*w-2.*f*n/(f-n),w);gl_PointSize=clamp(a.z*grow/tanf.y*px/w,0.,60.);}`;
const TREE_F = GLSL_COMMON + `
in float s;in float t;in vec3 dd;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p)+.22*sin(atan(p.y,p.x)*7.+s*40.);if(r>.86)discard;
 vec3 c=mix(vec3(.035,.065,.06),vec3(.085,.105,.075),s)*(.75+.75*max(dot(normalize(vec2(.7,-.75)),p),0.)+.12*-p.y);o=vec4(haze(c,dd,t),1);}`;

const LAMP_F = GLSL_COMMON + `
in float s;in float t;in vec3 dd;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float a=exp(-r*r*22.)*1.4+.20*exp(-r*r*4.);a*=smoothstep(1.,.8,r);o=vec4(mix(vec3(1.,.58,.22),vec3(1.,.82,.58),s)*a*low*exp(-t/9.),1);}`;
// main roads, metres east and north of the centre, read from the satellite picture
const ROADS = [[[-1500,640],[-910,540],[79,267],[327,193]],[[79,267],[327,-203],[153,-698],[60,-1250]],[[908,218],[1563,193]],[[574,520],[599,1281]],
  Array.from({length:33},(_,i)=>[549+212*Math.cos(i*Math.PI/16),156+212*Math.sin(i*Math.PI/16)]),Array.from({length:22},(_,i)=>[549+372*Math.cos(1.9-i*.165),156+372*Math.sin(1.9-i*.165)])];
const start = async () => {
  const gl = cv.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!gl) return poster();
  const prog = (v, f) => { const p = gl.createProgram(); [[v, gl.VERTEX_SHADER], [f, gl.FRAGMENT_SHADER]].forEach(([s, t]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.linkProgram(p); const u = {}; return { p, u: n => u[n] ??= gl.getUniformLocation(p, n), a: n => gl.getAttribLocation(p, n) }; };
  const G = prog(GROUND_V, GROUND_F), B = prog(CITY_V, CITY_F), W = prog(TREE_V, TREE_F), S = prog(SHADE_V, SHADE_F), Q = prog(TREE_V, LAMP_F);
  const vao = (pr, data, parts) => { const o = gl.createVertexArray(); gl.bindVertexArray(o); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const st = parts.reduce((s, q) => s + q[1], 0) * 4; let of = 0; for (const [n, k] of parts) { const l = pr.a(n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, of); } of += k * 4; } return o; };
  const quad = vao(G, [-1, -1, 3, -1, -1, 3], [['p', 2]]);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const load = async (n, i) => { const r = await fetch(root + n + '.webp'); if (!r.ok) throw Error(n); const b = await createImageBitmap(await r.blob()); const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return b; };
  await load(FILES[0], 0);
  let city, shade, cityN, trees, treeN, lamps, lampN, ready = false;
  const rest = Promise.all([...FILES.slice(1).map((n, i) => load(n, i + 1)), fetch('assets/zoom/city.json').then(r => r.json())]).then(l => {
    const v = [];
    for (const [h, k, ...q] of l.pop()) {
      const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i] / 1000, q[i + 1] / 1000]);
      const H = h / 1000, n = P.length; let run = 0;
      P.forEach((a, i) => { const b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1000, g = Math.atan2(a[0] - b[0], b[1] - a[1]);
        const V = (p, z, u) => v.push(p[0], p[1], z, g, 0, u, k); V(a, 0, run); V(b, 0, run + L); V(b, H, run + L); V(a, 0, run); V(b, H, run + L); V(a, H, run); run += L; });
      const roof = []; const I = P.map((_, i) => i); let guard = 200;       // ear clipping for the roof
      const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      while (I.length > 2 && guard--) for (let i = 0; i < I.length; i++) { const x = I[(i + I.length - 1) % I.length], y = I[i], z = I[(i + 1) % I.length]; if (cr(P[x], P[y], P[z]) <= 0 && guard > 20) continue; if (guard > 20 && I.some(w => w != x && w != y && w != z && cr(P[x], P[y], P[w]) >= 0 && cr(P[y], P[z], P[w]) >= 0 && cr(P[z], P[x], P[w]) >= 0)) continue; roof.push(x, y, z); I.splice(i, 1); break; }
      for (const i of roof) v.push(P[i][0], P[i][1], H, 0, 1, 0, k);
      if (k == 2 && n < 9) {                                // plant room on the roof
        const cx = P.reduce((q, a) => q + a[0], 0) / n, cy = P.reduce((q, a) => q + a[1], 0) / n, K = P.map(a => [cx + (a[0] - cx) * .55, cy + (a[1] - cy) * .55]), Z = H + .006;
        K.forEach((a, i) => { const b = K[(i + 1) % n], g = Math.atan2(a[0] - b[0], b[1] - a[1]); for (const [q, z] of [[a, H], [b, H], [b, Z], [a, H], [b, Z], [a, Z]]) v.push(q[0], q[1], z, g, 0, 0, 0.9); });
        for (const i of roof) v.push(K[i][0], K[i][1], Z, 0, 1, 0, k);
      }
    }
    city = vao(B, v, [['a', 3], ['b', 4]]); shade = vao(S, v, [['a', 3], ['-', 4]]); cityN = v.length / 7;
    // plant trees where the satellite picture is green
    const c = document.createElement('canvas'), N = c.width = c.height = 380, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(l[6], 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data, w = []; let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 160000 && w.length < 15000 * 4; i++) { const u = rnd(), y = rnd(), j = ((y * N | 0) * N + (u * N | 0)) * 4, [r, g, b] = [d[j], d[j + 1], d[j + 2]]; const X = (u * 2 - 1) * 1.9, Y = (1 - y * 2) * 1.9; if (g > r - 9 && g > b + 6 && r + g + b < 300 && r + g + b > 60 && !(X < -.6 && g > r + 16)) w.push(X, Y, .006 + rnd() * .008, rnd()); }
    trees = vao(W, w, [['a', 4]]); treeN = w.length / 4;
    const q = [];
    for (const R of ROADS) for (let i = 0; i < R.length - 1; i++) { const [a, b] = [R[i], R[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; for (let u = 0; u < L; u += 26) for (const e of [-13, 13]) q.push((a[0] + (b[0] - a[0]) * u / L + nx * e) / 1000, (a[1] + (b[1] - a[1]) * u / L + ny * e) / 1000, .020, .2 + rnd() * .3); }
    for (let i = 0; i < v.length; i += 7 * 18) if (rnd() < .5) q.push(v[i] + (rnd() - .5) * .03, v[i + 1] + (rnd() - .5) * .03, .015, rnd());
    for (let i = 0; i < 220; i++) { const a = rnd() * 6.283, d = 1.7 + rnd() * rnd() * 14, x = d * Math.cos(a), y = d * Math.sin(a), k = 4 + rnd() * 14; for (let j = 0; j < k; j++) q.push(x + (rnd() + rnd() - 1) * .32, y + (rnd() + rnd() - 1) * .32, .016 + d * .0022 + rnd() * .012, rnd()); }
    lamps = vao(Q, q, [['a', 4]]); lampN = q.length / 4; ready = true;
  });

  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const NAMES = [[9000, 1700, 'India'], [1500, 260, 'Gujarat'], [150, 12, 'Gandhinagar'], [9, .5, 'GIFT City', 'Investments Globally Simplified']];
  // key frames: seconds, log height in km. Slows a little over India and Gujarat.
  const KEYS = [[0, 20000], [1.7, 11500], [3.4, 3300], [4.9, 720], [6.4, 60], [7.7, 6.2], [8.6, 2.3], [11.2, 1.0]].map(([t, h]) => [t, Math.log(h)]);
  const curve = t => { let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++; const k = j => KEYS[Math.max(0, Math.min(KEYS.length - 1, j))], [a, b] = [k(i), k(i + 1)], sl = j => { const p = k(j - 1), q = k(j + 1); return (q[1] - p[1]) / (q[0] - p[0] || 1); }; const L = b[0] - a[0], x = Math.min(1, Math.max(0, (t - a[0]) / L)), x2 = x * x, x3 = x2 * x; return Math.exp((2 * x3 - 3 * x2 + 1) * a[1] + (x3 - 2 * x2 + x) * L * (i ? sl(i) : 0) + (3 * x2 - 2 * x3) * b[1] + (x3 - x2) * L * (i == KEYS.length - 2 ? 0 : sl(i + 1))); };
  const END = 11.2;
  const frame = (t, drift) => {
    const w = Math.round(cv.clientWidth * Math.min(devicePixelRatio, 1.5)), hh = Math.round(cv.clientHeight * w / cv.clientWidth); if (cv.width != w || cv.height != hh) { cv.width = w; cv.height = hh; }
    const asp = w / hh, tall = asp < .9, spin = 1 - ease(t / 2.9), land = ease((t - 7.5) / 3.7);
    const D = curve(Math.min(t, END)), dist = land ? mix(D, tall ? 2.25 : 2.5, land) : D;
    const pitch = mix(Math.PI / 2, tall ? .10 : .074, land), hd = mix(0, 1.02, ease((t - 6.8) / 4.4)) + drift * .10;
    const f = [Math.sin(hd), Math.cos(hd)], cp = Math.cos(pitch), sp = Math.sin(pitch);
    const F = [f[0] * cp, f[1] * cp, -sp], Rt = [f[1], -f[0], 0], Up = [f[0] * sp, f[1] * sp, cp];
    const aim = ss(400, 5, D), T = [mix(0, tall ? -.36 : -.10, aim), mix(0, tall ? .42 : .36, aim), .05 * land], O = T.map((v, i) => v - F[i] * dist);
    const ty = Math.tan(mix(tall ? 46 : 38, tall ? 34 : 26, land) * Math.PI / 360) * (t < 3.4 && tall ? mix(1.55, 1, ease(t / 3.4)) : 1), tanf = [ty * asp, ty], shift = mix(0, tall ? -.62 : -.50, land), low = ss(26, 2.4, O[2]) * ss(7.2, 9.2, t);
    gl.viewport(0, 0, w, hh); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cam = p => { gl.useProgram(p.p); gl.uniform3fv(p.u('O'), O); gl.uniform3fv(p.u('F'), F); gl.uniform3fv(p.u('Rt'), Rt); gl.uniform3fv(p.u('Up'), Up); gl.uniform2fv(p.u('tanf'), tanf); gl.uniform1f(p.u('shift'), shift); gl.uniform1f(p.u('low'), low); gl.uniform1f(p.u('es'), tall ? 1 : 1.75); };
    cam(G); gl.disable(gl.DEPTH_TEST); gl.uniform1iv(G.u('T'), [0, 1, 2, 3, 4, 5, 6, 7]); gl.uniform1fv(G.u('H'), HALF); gl.uniform2f(G.u('LL'), (23.1605 - 14 * spin) * Math.PI / 180, (72.6845 - 118 * spin) * Math.PI / 180); gl.uniform1f(G.u('patchOn'), ready ? ss(.02, .001, spin) : 0); gl.uniform1f(G.u('cloud'), t < 9 ? ss(60, 14, D) * ss(2.6, 5.5, D) * .55 : 0); gl.uniform1f(G.u('time'), t + drift * 9); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (ready && D < 5) { const grow = Math.max(.001, ease((t - 7.9) / 2.3)); gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); cam(S); gl.uniform1f(S.u('grow'), grow); gl.bindVertexArray(shade); gl.drawArrays(gl.TRIANGLES, 0, cityN); gl.disable(gl.BLEND);
      cam(B); gl.uniform1f(B.u('grow'), grow); gl.bindVertexArray(city); gl.drawArrays(gl.TRIANGLES, 0, cityN);
      cam(W); gl.uniform1f(W.u('grow'), grow); gl.uniform1f(W.u('px'), hh / 2); gl.bindVertexArray(trees); gl.drawArrays(gl.POINTS, 0, treeN);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); cam(Q); gl.uniform1f(Q.u('grow'), 1); gl.uniform1f(Q.u('px'), hh / 2); gl.bindVertexArray(lamps); gl.drawArrays(gl.POINTS, 0, lampN); gl.depthMask(true); gl.disable(gl.BLEND); }
    hero.classList.toggle('nopin', land > .12);
    const nm = NAMES.find(([a, b]) => D < a && D > b); const s = land > .55 || !nm ? '' : nm[2]; if (place.textContent != s) { place.textContent = s; if (nm?.[3] && s) place.dataset.sub = nm[3]; else delete place.dataset.sub; place.classList.remove('in'); void place.offsetWidth; if (s) place.classList.add('in'); }
  };
  let t = 0, last = 0, raf = 0, after = 0, visible = true;
  const HOLD = 1.0;
  const loop = n => { const dt = Math.min(.05, (n - last) / 1000 || 0); last = n;
    if (t < END) { t += dt; if (!ready && t > HOLD) t = HOLD; } else after += dt;
    if (t > 9.5 && hero.classList.contains('flying')) done();
    const dr = 1 - Math.exp(-after / 5); frame(t, dr); if (after < 16 && visible) raf = requestAnimationFrame(loop); else raf = 0; };
  const play = () => { cancelAnimationFrame(raf); t = after = 0; last = performance.now(); hero.classList.add('flying'); hero.classList.remove('landed'); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { const was = visible; visible = e[0].isIntersecting; if (visible && !was && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(cv);
  $('skip').onclick = () => { if (!ready) { cv.hidden = true; return poster(); } t = END; done(); };
  $('again').onclick = () => { cv.hidden = false; hero.classList.remove('poster'); play(); };
  const ro = new ResizeObserver(() => { if (!raf) frame(t, 1 - Math.exp(-after / 5)); }); ro.observe(cv);
  cv.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); cv.hidden = true; poster(); });
  window.zoomFrame = (a, b = 0) => { cancelAnimationFrame(raf); raf = 1; t = a; after = b; frame(a, 1 - Math.exp(-b / 5)); if (a > 9.5) done(); return ready; };
  play();
  const late = setTimeout(() => { if (!ready) { cancelAnimationFrame(raf); cv.hidden = true; poster(); } }, 9000);
  rest.then(() => clearTimeout(late), () => { clearTimeout(late); cv.hidden = true; poster(); });
};
const fail = e => { console.error(e); cv.hidden = true; poster(); };
if (still) { poster(); $('again').onclick = () => { hero.classList.remove('poster'); $('again').onclick = null; start().catch(fail); }; }
else if (document.readyState == 'complete') start().catch(fail); else addEventListener('load', () => start().catch(fail), { once: true });
}
