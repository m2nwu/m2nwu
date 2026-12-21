// The box, live: lid and tray drawn in WebGL with the camera, lights and sizes of packaging/workshop_v6.py,
// so they can take over from the film where they stand, be picked up, turned, thrown, and go home again.
window.makeLive = function (canvas, onAway) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;

  /* ---------- small vector kit ---------- */
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => a.map(x => x * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qnorm = q => { const l = Math.hypot(...q); return q.map(x => x / l); };
  const qaxis = v => { const a = len(v); if (a < 1e-7) return [0, 0, 0, 1]; const s = Math.sin(a / 2) / a; return [v[0] * s, v[1] * s, v[2] * s, Math.cos(a / 2)]; };
  const nlerp = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return qnorm(a.map((x, i) => x * (1 - t) + b[i] * s * t)); };
  const axes = q => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]]; };
  const toWorld = (m, v) => add(add(mul(m[0], v[0]), m[1], v[1]), m[2], v[2]), toLocal = (m, v) => m.map(a => dot(a, v));

  /* ---------- scene data (from Blender) ---------- */
  const CR = [.998092, .061738, 0], CU = [-.04663, .753852, .655388], CB = [.040462, -.654137, .755293], EYE = [-.05, -5.05, 5.6], F = 38 / 18, AR = 1280 / 854;
  const T = .014;
  const parts = [
    { name: 'lid', W: 2.10, D: 1.01183, H: .38083, home: [-1.95, .72], open: -1, net: 'media/net-lid.webp', size: [3307, 2049], xs: [0, 440.6, 2866.9, 3307], ys: [0, 438.75, 1607.8, 2049] },
    { name: 'tray', W: 2.06, D: .99619, H: .36244, home: [-1.95, -.62], open: 1, net: 'media/net-tray.webp', size: [3301, 2052], xs: [0, 440.25, 2860.9, 3301], ys: [0, 440.3, 1610.9, 2052] },
  ];

  /* ---------- shaders ---------- */
  const RAYS = `
    uniform vec3 uC[2], uH[2]; uniform mat3 uQ[2]; uniform float uOpen[2];
    bool slab(vec3 o, vec3 inv, vec3 c, vec3 h){ vec3 a=(c-h-o)*inv, b=(c+h-o)*inv, lo=min(a,b), hi=max(a,b); return min(hi.x,min(hi.y,hi.z)) > max(max(lo.x,max(lo.y,lo.z)), .001); }
    bool blocked(vec3 p, vec3 d){
      for(int i=0;i<2;i++){
        vec3 o=(p-uC[i])*uQ[i], r=d*uQ[i]; r+=vec3(lessThan(abs(r),vec3(1e-5)))*1e-5; vec3 v=1./r, h=uH[i];
        if(!slab(o,v,vec3(0),h)) continue;
        #ifdef SOLID
          return true;
        #else
          const float t=${T}*.5;
          if(slab(o,v,vec3(0,0,-uOpen[i]*(h.z-t)),vec3(h.xy,t))) return true;
          if(slab(o,v,vec3(h.x-t,0,0),vec3(t,h.yz))||slab(o,v,vec3(t-h.x,0,0),vec3(t,h.yz))) return true;
          if(slab(o,v,vec3(0,h.y-t,0),vec3(h.x,t,h.z))||slab(o,v,vec3(0,t-h.y,0),vec3(h.x,t,h.z))) return true;
        #endif
      }
      return false;
    }
    const vec3 LP[3]=vec3[3](vec3(-4,-3.5,6.5),vec3(5,-4,3),vec3(1,6,4.5));
    const vec3 LD[3]=vec3[3](vec3(.4764,.4168,-.7741),vec3(-.7195,.5756,-.3885),vec3(-.1322,-.793,-.5947));
    const vec3 LC[3]=vec3[3](vec3(1,.97,.92),vec3(.95,.97,1),vec3(1));
    const vec2 LS[3]=vec2[3](vec2(5,520),vec2(6,140),vec2(4,260));     // size, watts
    float noise(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    vec2 seq(int i, vec2 j){ return fract(vec2(.7548777,.5698403)*float(i)+j); }
    vec3 lightPoint(int l, vec2 s){ vec3 u=normalize(cross(LD[l],vec3(0,0,1))), v=cross(u,LD[l]); return LP[l]+((s.x-.5)*u+(s.y-.5)*v)*LS[l].x; }
    float reach(int l, vec3 p, vec3 n, vec3 q, out vec3 d){ d=q-p; float r2=dot(d,d); d/=sqrt(r2); return LS[l].y/3.14159*max(0.,dot(n,d))*max(0.,-dot(LD[l],d))/r2; }
  `;
  const VS = `#version 300 es
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aUV;
    uniform mat3 uR; uniform vec3 uT; uniform vec4 uFrame; out vec3 vP, vN, vUV;
    void main(){ vP=uR*aP+uT; vN=uR*aN; vUV=aUV; vec3 e=vP-vec3(${EYE}); vec3 c=vec3(dot(e,vec3(${CR})),dot(e,vec3(${CU})),dot(e,vec3(${CB})));
      float w=-c.z; gl_Position=vec4(${F}*c.x*uFrame.x+uFrame.z*w, ${F * AR}*c.y*uFrame.y+uFrame.w*w, (30.3*w-18.)/29.7, w); }`;
  const HEAD = `#version 300 es
    precision highp float; precision highp int; in vec3 vP, vN, vUV; out vec4 o;`;
  const FS = HEAD + RAYS + `
    uniform sampler2D uNet;
    void main(){
      vec3 n=normalize(vN), p=vP+n*.003, v=normalize(vec3(${EYE})-vP); if(!gl_FrontFacing) n=-n;
      vec3 base = vUV.z<.5 ? pow(texture(uNet,vUV.xy).rgb,vec3(2.2)) : vUV.z<1.5 ? vec3(.6939,.6445,.552) : vec3(.8148,.7605,.6584);
      bool art=vUV.z<.5; float a2=art?.031:.4, rough=art?.42:.8;
      vec2 j=vec2(noise(gl_FragCoord.xy),noise(gl_FragCoord.yx+47.)); vec3 dif=vec3(0), spec=vec3(0), d;
      for(int l=0;l<3;l++){
        int N=l==0?14:7; float e=0.; 
        for(int i=0;i<N;i++){ float k=reach(l,p,n,lightPoint(l,seq(i,j)),d); if(k>0.&&!blocked(p,d)) e+=k; }
        e/=float(N); dif+=LC[l]*e/3.14159;
        d=normalize(LP[l]-p); vec3 h=normalize(d+v); float nh=max(dot(n,h),0.), lh=max(dot(d,h),.1), q=nh*nh*(a2-1.)+1.;
        spec+=LC[l]*e*.045*a2/(12.566*q*q*lh*lh*(rough+.5));
      }
      vec3 u=normalize(cross(n,abs(n.z)<.9?vec3(0,0,1):vec3(1,0,0))), w=cross(n,u), amb=vec3(0);
      const int A=10;
      for(int i=0;i<A;i++){ vec2 s=seq(i,j.yx); float r=sqrt(s.x), f=6.28318*s.y; d=u*r*cos(f)+w*r*sin(f)+n*sqrt(1.-s.x);
        amb += blocked(p,d) ? base*.22 : d.z>0. ? vec3(.222,.21,.19) : vec3(.44,.39,.33); }
      dif+=amb/float(A);
      vec3 r=reflect(-v,n); float fr=.04+.5*pow(1.-max(dot(n,v),0.),5.)*(1.-rough);
      spec+=fr*(r.z>0.?vec3(.32,.31,.29):vec3(.16,.14,.12));
      vec3 c=base*dif+spec; o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1); }`;
  // shadow on the table: how much of the light that reaches this spot the two pieces take away
  const FLOOR = HEAD + '\n#define SOLID\n' + RAYS + `
    uniform vec4 uArea;
    void main(){
      vec3 n=vec3(0,0,1), p=vP, d; vec2 j=vec2(noise(gl_FragCoord.xy),noise(gl_FragCoord.yx+47.)); float all=0., got=0.;
      for(int l=0;l<3;l++){ int N=l==0?16:6; for(int i=0;i<N;i++){ float k=reach(l,p,n,lightPoint(l,seq(i,j)),d)/float(N); all+=k; if(!blocked(p,d)) got+=k; } }
      const int A=8; for(int i=0;i<A;i++){ vec2 s=seq(i,j.yx); float r=sqrt(s.x), f=6.28318*s.y; float k=.45/float(A); all+=k; if(!blocked(p,vec3(r*cos(f),r*sin(f),sqrt(1.-s.x)))) got+=k; else got+=k*.55; }
      vec2 g=min(p.xy-uArea.xy,uArea.zw-p.xy); o=vec4(0,0,0,(1.-pow(got/all,1./2.2))*smoothstep(0.,1.2,min(g.x,g.y))); }`;
  const LAY = `#version 300 es
    precision highp float; uniform sampler2D uTex; uniform vec2 uPx; in vec2 vT; out vec4 o;
    void main(){ float a=0.; for(int i=0;i<16;i++) a+=texture(uTex,vT+(vec2(i%4,i/4)-1.5)*uPx).a; o=vec4(0,0,0,a/16.); }`;
  const LAYV = `#version 300 es
    layout(location=0) in vec3 aP; out vec2 vT; void main(){ vT=aP.xy*.5+.5; gl_Position=vec4(aP.xy,0,1); }`;
  function program(fs, vs = VS) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src.replace(/vec3\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/g, (_, ...a) => `vec3(${a.slice(0, 3).map(x => x.includes('.') ? x : x + '.').join()})`)); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
    return { p, u };
  }
  let solid, floor, lay;
  try { solid = program(FS); floor = program(FLOOR); lay = program(LAY, LAYV); } catch (e) { console.error(e); return null; }

  /* ---------- meshes ---------- */
  function mesh(part) {
    const { W, D, H, xs, ys, size, open } = part, x = W / 2, y = D / 2, z = H / 2, c = -open * z, f = open * z, data = [];
    const quad = (pts, n, uv, kind) => { const e = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), o = dot(e, n) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of o) data.push(...pts[i], ...n, ...(uv ? [uv[i][0] / size[0], uv[i][1] / size[1]] : [0, 0]), kind); };
    const P = [[-x, -y], [x, -y], [x, y], [-x, y]];
    // closed panel. The tray's underside carries the back-of-box text, turned so that it reads when the tray is tipped over
    quad(P.map(p => [...p, c]), [0, 0, -open], open < 0 ? [[xs[1], ys[2]], [xs[2], ys[2]], [xs[2], ys[1]], [xs[1], ys[1]]] : [[xs[1], ys[1]], [xs[2], ys[1]], [xs[2], ys[2]], [xs[1], ys[2]]], 0);
    quad([[-x, -y, c], [-x, -y, f], [x, -y, f], [x, -y, c]], [0, -1, 0], [[xs[1], ys[2]], [xs[1], ys[3]], [xs[2], ys[3]], [xs[2], ys[2]]], 0);
    quad([[x, y, c], [x, y, f], [-x, y, f], [-x, y, c]], [0, 1, 0], [[xs[2], ys[1]], [xs[2], ys[0]], [xs[1], ys[0]], [xs[1], ys[1]]], 0);
    quad([[-x, y, c], [-x, y, f], [-x, -y, f], [-x, -y, c]], [-1, 0, 0], [[xs[1], ys[1]], [xs[0], ys[1]], [xs[0], ys[2]], [xs[1], ys[2]]], 0);
    quad([[x, -y, c], [x, -y, f], [x, y, f], [x, y, c]], [1, 0, 0], [[xs[2], ys[2]], [xs[3], ys[2]], [xs[3], ys[1]], [xs[2], ys[1]]], 0);
    const a = x - T, b = y - T, g = c + open * T, I = [[-a, -b], [a, -b], [a, b], [-a, b]];
    quad(I.map(p => [...p, g]), [0, 0, open], null, 1);
    for (let i = 0; i < 4; i++) { const k = (i + 1) % 4, n = [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]][i];
      quad([[...I[i], g], [...I[k], g], [...I[k], f], [...I[i], f]], n, null, 1);
      quad([[...P[i], f], [...P[k], f], [...I[k], f], [...I[i], f]], [0, 0, open], null, 2); }
    return vao(data);
  }
  function vao(data) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    return { v, n: data.length / 9 };
  }
  const sheet = vao([[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(p => [...p, 0, 0, 0, 1, 0, 0, 0]));
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  let loaded = 0;
  const bodies = parts.map(p => {
    const b = { ...p, mesh: mesh(p), h: [p.W / 2, p.D / 2, p.H / 2], base: [...p.home, p.H / 2], state: 'home', tex: gl.createTexture() };
    b.I = [0, 1, 2].map(i => 3 / (1.4 * (b.h[(i + 1) % 3] ** 2 + b.h[(i + 2) % 3] ** 2))); // inverse inertia, unit mass
    b.corners = [0, 1, 2, 3, 4, 5, 6, 7].map(k => b.h.map((h, i) => k >> i & 1 ? h : -h));
    rest(b);
    const im = new Image(); im.onload = async () => { try { await im.decode(); } catch {} gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); loaded++; }; im.src = p.net;
    return b;
  });
  function rest(b) { b.state = 'home'; b.p = [...b.base]; b.q = [0, 0, 0, 1]; b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.m = axes(b.q); }

  /* ---------- drawing ---------- */
  let R = { x: 0, y: 0, w: 1, h: 1 }, vw = 1, vh = 1, fine = 1, slow = 0; // fine: drops a little on machines that cannot keep up
  const SOFT = 3.2; let shade = null; // the table's shadow is soft, so it is worked out on a coarser grid and scaled up
  function shadeBuffer(w, h) {
    if (shade && shade.w === w && shade.h === h) return shade;
    if (shade) { gl.deleteTexture(shade.t); gl.deleteFramebuffer(shade.f); }
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return shade = { t, f, w, h };
  }
  function draw() {
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (vw * vh))) * fine, cw = Math.round(vw * dpr), ch = Math.round(vh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const frame = [R.w / vw, R.h / vh, (2 * R.x + R.w) / vw - 1, 1 - (2 * R.y + R.h) / vh];
    const common = ({ p, u }) => { gl.useProgram(p); gl.uniform4fv(u.uFrame, frame); gl.uniform3fv(u.uC, bodies.flatMap(b => b.p)); gl.uniform3fv(u.uH, bodies.flatMap(b => b.h)); gl.uniformMatrix3fv(u.uQ, false, bodies.flatMap(b => b.m.flat())); if (u.uOpen) gl.uniform1fv(u.uOpen, bodies.map(b => b.open)); };
    // 1 shadow on the table, small
    const s = shadeBuffer(Math.ceil(cw / SOFT), Math.ceil(ch / SOFT));
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.w, s.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    common(floor);
    const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const b of bodies) for (const i of [0, 1]) { const r = 2.6 + b.p[2] * 1.3; lo[i] = Math.min(lo[i], b.p[i] - r); hi[i] = Math.max(hi[i], b.p[i] + r); }
    hi[1] = Math.min(hi[1], 9); lo[1] = Math.max(lo[1], -5); lo[0] = Math.max(lo[0], -9); hi[0] = Math.min(hi[0], 9);
    gl.uniform4f(floor.u.uArea, lo[0], lo[1], hi[0], hi[1]);
    gl.uniformMatrix3fv(floor.u.uR, false, [(hi[0] - lo[0]) / 2, 0, 0, 0, (hi[1] - lo[1]) / 2, 0, 0, 0, 1]); gl.uniform3fv(floor.u.uT, [(hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2, 0]);
    gl.bindVertexArray(sheet.v); if (hi[0] > lo[0] && hi[1] > lo[1]) gl.drawArrays(gl.TRIANGLES, 0, sheet.n);
    // 2 that shadow, smoothed, then the two pieces over it
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(lay.p); gl.uniform2f(lay.u.uPx, 1 / s.w, 1 / s.h); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.drawArrays(gl.TRIANGLES, 0, sheet.n);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); common(solid);
    for (const b of bodies) { gl.uniformMatrix3fv(solid.u.uR, false, b.m.flat()); gl.uniform3fv(solid.u.uT, b.p); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.bindVertexArray(b.mesh.v); gl.drawArrays(gl.TRIANGLES, 0, b.mesh.n); }
    gl.disable(gl.CULL_FACE);
  }

  /* ---------- pointer rays ---------- */
  const ray = (x, y) => { const a = ((x - R.x) / R.w * 2 - 1) / F, b = (1 - (y - R.y) / R.h * 2) / (F * AR), d = add(add(mul(CR, a), CU, b), CB, -1); return mul(d, 1 / len(d)); };
  const onPlane = (d, z) => add(EYE, d, (z - EYE[2]) / Math.min(d[2], -.12));
  function hit(x, y) {
    const d = ray(x, y); let best = null, near = 1e9;
    for (const b of bodies) { const o = toLocal(b.m, sub(EYE, b.p)), r = toLocal(b.m, d); let a = -1e9, z = 1e9; for (let i = 0; i < 3; i++) { const s = (-b.h[i] - o[i]) / r[i], t = (b.h[i] - o[i]) / r[i]; a = Math.max(a, Math.min(s, t)); z = Math.min(z, Math.max(s, t)); } if (z > a && a > 0 && a < near) { near = a; best = b; } }
    return best;
  }

  /* ---------- motion ---------- */
  const G = 24, HELD = 1.45, TURN = Math.PI * 2.4; // gravity; height in the hand; radians for a drag across the whole film
  let held = null, last = 0, running = false;
  const atPoint = (b, r) => add(b.v, cross(b.w, r));
  const spinBy = (b, t) => toWorld(b.m, toLocal(b.m, t).map((x, i) => x * b.I[i]));
  const push = (b, j, r) => { b.v = add(b.v, j); b.w = add(b.w, spinBy(b, cross(r, j))); };
  const give = (b, r, n) => 1 + dot(cross(spinBy(b, cross(r, n)), r), n);
  function touch(a, ra, b, rb, n) { // impulse on a along n; b (if any) takes the opposite
    const rel = () => b ? sub(atPoint(a, ra), atPoint(b, rb)) : atPoint(a, ra), vn = dot(rel(), n); if (vn >= 0) return;
    const j = -(1 + (vn < -1.2 ? .34 : 0)) * vn / (give(a, ra, n) + (b ? give(b, rb, n) : 0)); push(a, mul(n, j), ra); if (b) push(b, mul(n, -j), rb);
    const v = rel(), t = add(v, n, -dot(v, n)), s = len(t); if (s < 1e-5) return; const d = mul(t, -1 / s), f = Math.min(.45 * j, s / (give(a, ra, d) + (b ? give(b, rb, d) : 0))); push(a, mul(d, f), ra); if (b) push(b, mul(d, -f), rb);
  }
  function simulate(dt) {
    for (const b of bodies) if (b.state === 'free') {
      b.v[2] -= G * dt; b.p = add(b.p, b.v, dt); b.q = qnorm(qmul(qaxis(mul(b.w, dt)), b.q)); b.m = axes(b.q); b.w = mul(b.w, Math.exp(-.5 * dt)); 
      let deep = 0; for (const c of b.corners) { const r = toWorld(b.m, c), z = b.p[2] + r[2]; if (z < 0) { deep = Math.min(deep, z); touch(b, r, null, null, [0, 0, 1]); } } b.p[2] -= deep;
    }
    const [a, b] = bodies;
    if ((a.state === 'free' || b.state === 'free') && ![a, b].some(x => x.state === 'held' || x.state === 'back')) collide(a, b);
  }
  // box against box: the axis on which they overlap least pushes them apart, at every spot where an edge of one runs inside the other
  function collide(a, b) {
    const d = sub(a.p, b.p); if (len(d) > 2.6) return;
    let deep = 1e9, n = null;
    const size = (x, u) => x.h[0] * Math.abs(dot(x.m[0], u)) + x.h[1] * Math.abs(dot(x.m[1], u)) + x.h[2] * Math.abs(dot(x.m[2], u));
    const crossed = a.m.flatMap(p => b.m.map(q => cross(p, q)));
    for (const [k, u0] of [...a.m, ...b.m, ...crossed].entries()) {
      const l = len(u0); if (l < .05) continue; const u = mul(u0, 1 / l), o = dot(d, u), g = size(a, u) + size(b, u) - Math.abs(o);
      if (g <= 0) return; if (g + (k > 5 ? .01 : 0) < deep) { deep = g; n = mul(u, o < 0 ? -1 : 1); }
    }
    const spots = [];
    for (const [x, y] of [[a, b], [b, a]]) for (let e = 0; e < 8; e++) for (let i = 0; i < 3; i++) {
      if (e >> i & 1) continue;
      const p = toLocal(y.m, sub(add(x.p, toWorld(x.m, x.corners[e])), y.p)), q = toLocal(y.m, sub(add(x.p, toWorld(x.m, x.corners[e | 1 << i])), y.p)), r = sub(q, p); let s = 0, z = 1;
      for (let c = 0; c < 3; c++) { if (Math.abs(r[c]) < 1e-9) { if (Math.abs(p[c]) > y.h[c]) z = -1; continue; } const g = (-y.h[c] - p[c]) / r[c], h = (y.h[c] - p[c]) / r[c]; s = Math.max(s, Math.min(g, h)); z = Math.min(z, Math.max(g, h)); }
      if (z >= s) for (const f of z - s < .02 ? [s] : [s, z]) spots.push(add(y.p, toWorld(y.m, add(p, r, f))));
    }
    if (!spots.length) return;
    const hard = Math.max(...spots.map(s => -dot(sub(atPoint(a, sub(s, a.p)), atPoint(b, sub(s, b.p))), n)));
    if (hard > 1) for (const x of [a, b]) if (x.state === 'home') { x.state = 'free'; x.still = x.age = 0; }
    const A = a.state === 'free', B = b.state === 'free';
    for (const s of spots) { const ra = sub(s, a.p), rb = sub(s, b.p); if (A && B) touch(a, ra, b, rb, n); else if (A) touch(a, ra, null, null, n); else touch(b, rb, null, null, mul(n, -1)); }
    const out = Math.min(deep, .03); if (A) a.p = add(a.p, n, out * (B ? .5 : 1)); if (B) b.p = add(b.p, n, -out * (A ? .5 : 1));
  }
  function goHome(b, quick) { b.state = 'back'; b.from = [b.p, b.q]; b.k = 0; b.T = quick ? .34 : Math.min(1.25, .6 + .12 * len(sub(b.p, b.base))); b.arc = quick ? .1 : Math.max(0, .75 - b.p[2] * .5); }
  const smooth = k => k * k * k * (k * (6 * k - 15) + 10);
  function tick(now) {
    const dt = Math.min(.034, (now - last) / 1000 || .016); last = now;
    slow = dt > .024 ? slow + 1 : Math.max(0, slow - 1); if (slow > 14 && fine > .6) { fine *= .85; slow = 0; }
    for (let i = 0; i < 6; i++) simulate(dt / 6);
    for (const b of bodies) {
      if (b === held) { const k = 1 - Math.exp(-dt * 15); b.p = add(b.p, sub(b.to, b.p), k); b.q = nlerp(b.q, b.turn, 1 - Math.exp(-dt * 20)); b.m = axes(b.q); }
      if (b.state === 'back') { b.k = Math.min(1, b.k + dt / b.T); const k = smooth(b.k); b.p = add(b.from[0], sub(b.base, b.from[0]), k); b.p[2] += Math.sin(Math.PI * k) * b.arc; b.q = nlerp(b.from[1], [0, 0, 0, 1], k); b.m = axes(b.q); if (b.k === 1) rest(b); }
      if (b.state === 'free') { b.age += dt; b.still = len(b.v) + len(b.w) * .4 < .35 ? b.still + dt : 0; b.done = b.still > .9 || b.age > 5 || (b.age > 1.2 && (Math.abs(b.p[0]) > 7 || b.p[1] > 9 || b.p[1] < -4.5)); }
    }
    const loose = bodies.filter(b => b.state === 'free'); // they go home together, so that neither lands on the other
    if (loose.length && (loose.every(b => b.done) || bodies.some(b => b.state === 'back'))) loose.forEach(b => goHome(b));
    draw();
    if (bodies.every(b => b.state === 'home')) { running = false; onAway(false); } else requestAnimationFrame(tick);
  }
  function wake() { if (running) return; running = true; last = performance.now(); draw(); onAway(true); requestAnimationFrame(tick); }

  let track = [], off = [0, 0, 0];
  return {
    bodies, draw, hit: (x, y) => loaded === 2 ? hit(x, y) : null,
    away: () => running, holding: () => !!held,
    size(r) { R = r; vw = innerWidth; vh = innerHeight; if (running) draw(); },
    grab(b, x, y) {
      held = b; b.state = 'held'; b.turn = b.q; b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.to = [b.p[0], b.p[1], HELD];
      off = sub(b.p, onPlane(ray(x, y), HELD)); track = [[performance.now(), x, y]]; wake();
    },
    move(x, y) {
      if (!held) return; const [, px, py] = track[track.length - 1], k = TURN / R.w;
      held.turn = qnorm(qmul(qaxis(add(mul(CU, (x - px) * k), CR, (y - py) * k)), held.turn));
      track.push([performance.now(), x, y]); if (track.length > 12) track.shift();
      const at = onPlane(ray(x, y), HELD); off = mul(off, .985); held.to = [Math.max(-6, Math.min(6, at[0] + off[0])), Math.max(-4, Math.min(7, at[1] + off[1])), HELD];
    },
    drop(calm) {
      const b = held; if (!b) return; held = null;
      const now = performance.now(), t = track.filter(s => now - s[0] < 110), a = t[0], z = t[t.length - 1], dt = a && z !== a ? Math.max(.016, (z[0] - a[0]) / 1000) : 0;
      const u = dt ? (z[1] - a[1]) / dt : 0, w = dt ? (z[2] - a[2]) / dt : 0, speed = Math.hypot(u, w) / R.w;
      if (calm || speed < .35) { goHome(b); return; }               // let go gently: it goes back to its place
      const v = mul(sub(onPlane(ray(z[1], z[2]), HELD), onPlane(ray(a[1], a[2]), HELD)), 1 / dt), s = Math.hypot(v[0], v[1]), c = Math.min(1, 11 / s);
      b.v = [v[0] * c, v[1] * c, Math.min(4.5, 1.2 + s * c * .3)]; const k = TURN / R.w; let r = add(mul(CU, u * k), CR, w * k); r = mul(r, Math.min(1, 13 / len(r)) * .8);
      b.w = r; b.state = 'free'; b.age = b.still = 0;
    },
    recall() { if (held) held = null; for (const b of bodies) if (b.state !== 'home' && !(b.state === 'back' && b.T < .4)) goHome(b, true); },
  };
};
