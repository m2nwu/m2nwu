import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/* ============ 장소 모델: 유튜브 답사 영상(1:18~16:12) + 안내판 지도 도형 + 사용자 핀 ============
   크기·방향은 지도 흰 면(geo.js)의 최소 외접 사각형에서, 생김새·재질은 영상 장면에서 가져옴.
   단위 m, 원점 위버하우스. 각 장소는 "그룹"(중심·방향) 안에 지역 좌표로 짬: 지역 x = 지도 도형의 긴/짧은 축.
   확신이 낮은 배치는 PLACES 표의 note 에 적어 둠. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 캔버스 재질 (UV 는 모두 m 단위, repeat = 1/한 장의 크기) ---------- */
function cnv(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function speckle(g, w, h, amt, R) { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const n = (R() - .5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; } g.putImageData(d, 0, 0); }
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
function texOf(canvas, mw, mh, aniso) { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / mw, 1 / mh); t.anisotropy = aniso; return t; }

function makeTextures(aniso) {
  const R = rng(11), T = {};
  // 벽돌: 0.24 × 0.075 m, 줄눈 연한 회갈색 (미로·여정)
  T.brick = texOf(cnv(512, 320, (g, w, h) => {
    g.fillStyle = '#b8a594'; g.fillRect(0, 0, w, h);
    const bw = 128, bh = 40;
    for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0); g.fillStyle = hsl(14 + R() * 8, 48 + R() * 14, 42 + R() * 10);
      g.fillRect(x + 4, r * bh + 4, bw - 8, bh - 8);
      g.fillStyle = 'rgba(255,230,210,' + (R() * .18) + ')'; g.fillRect(x + 4 + R() * 60, r * bh + 6, 20 + R() * 50, bh - 14);
    }
    speckle(g, w, h, 26, R);
  }), .96, .6, aniso);
  // 송판 노출 콘크리트 (밝은 것·짙은 것·위버하우스 청회)
  const conc = (base, j) => cnv(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 26) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * j})`; g.fillRect(x, 0, 26, h); g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, 0, 1.5, h); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${R() * .05})`; g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * 60, 6 + R() * 30, 0, 0, TAU); g.fill(); }
    speckle(g, w, h, 18, R);
  });
  T.conc = texOf(conc('#cbc4b8', .06), 2.4, 2.4, aniso);
  T.concDark = texOf(conc('#4d4e50', .05), 2.4, 2.4, aniso);
  // SPACE 2026.7 위버하우스·거북선 사진: 송판 줄은 가로(두꺼운 수평 판재 거푸집) → 가로 판 결 텍스처
  const concH = (base, j) => cnv(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * j})`; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, y, w, 1.6); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${R() * .05})`; g.beginPath(); g.ellipse(R() * w, R() * h, 10 + R() * 60, 6 + R() * 30, 0, 0, TAU); g.fill(); }
    speckle(g, w, h, 18, R);
  });
  T.concGreen = texOf(concH('#78846f', .06), 2.4, 2.4, aniso);   // 영상 11:06 짙은 녹회 → SPACE 사진(s3912_01·05) 햇빛 속 세이지 녹색으로 조금 밝힘, 판 결 가로
  T.concH = texOf(concH('#b9b4aa', .06), 2.4, 2.4, aniso);
  // 메쌓기 돌담 (고요한 아침의 나라): 짙은 청회색 판석을 눕혀 쌓음
  T.slate = texOf(cnv(512, 256, (g, w, h) => {
    g.fillStyle = '#2a2c2f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h;) { const rh = 18 + R() * 26; for (let x = -R() * 40; x < w;) { const rw = 40 + R() * 90; g.fillStyle = hsl(210, 6 + R() * 6, 30 + R() * 16); g.beginPath(); g.moveTo(x + 3 + R() * 6, y + 3); g.lineTo(x + rw - 3, y + 2 + R() * 6); g.lineTo(x + rw - 4 - R() * 6, y + rh - 3); g.lineTo(x + 4, y + rh - 2 - R() * 5); g.fill(); x += rw; } y += rh; }
    speckle(g, w, h, 22, R);
  }), 2, 1, aniso);
  // 한국 돌담: 둥근 막돌 + 황토 줄눈
  T.slab = texOf(cnv(512, 128, (g, w, h) => {   // 기단 장대석: 길쭉한 화강석 두 켜, 가는 줄눈
    g.fillStyle = '#6f6a62'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 2; r++) { let x = r ? -60 : 0; while (x < w) { const sw = 110 + R() * 90; for (const ox of [0, -w, w]) { g.fillStyle = hsl(36 + R() * 6, 6 + R() * 6, 70 + R() * 8); g.fillRect(x + ox + 2, r * 64 + 2, sw - 4, 60);
          for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(${R() < .5 ? '60,55,50' : '255,250,240'},${.05 + R() * .08})`; g.fillRect(x + ox + 2 + R() * (sw - 6), r * 64 + 2 + R() * 58, 1 + R() * 3, 1 + R() * 2); } } x += sw; } }
  }), 3.2, .6, aniso);
  T.fieldstone = texOf(cnv(512, 256, (g, w, h) => {
    // 영상 6:10–6:50 돌담: 둥글넓적한 막돌을 켜켜이(줄마다 높이 다름), 사이는 짙은 흙 줄눈. 가로로 이어 붙게(wrap)
    g.fillStyle = '#9a8e78'; g.fillRect(0, 0, w, h);   // 드론 점검: 멀리서 짙은 회색으로 보여 줄눈·돌 모두 밝힘(SBS t121: 밝은 막돌)
    let y = 0; while (y < h) { const rh = 22 + R() * 18; let x = -R() * 40; while (x < w) { const sw = 30 + R() * 46, cx = x + sw / 2, cy = y + rh / 2 + (R() - .5) * 4, rx = sw / 2 + 1 - R() * 2, ry = rh / 2 + .5 - R() * 2;
        for (const ox of [0, -w, w]) { const L = 62 + R() * 18; g.fillStyle = hsl(34 + R() * 8, 12 + R() * 12, L); g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, j = .9 + R() * .14; const px = cx + ox + Math.cos(a) * rx * j, py = cy + Math.sin(a) * ry * j; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,250,235,.16)'; g.beginPath(); g.ellipse(cx + ox - rx * .15, cy - ry * .3, rx * .6, ry * .35, 0, 0, TAU); g.fill(); }
        x += sw; } y += rh; }
    speckle(g, w, h, 16, R);
  }), 3.4, 1.7, aniso);
  /* 1214 사용자 한국정원 영상: 기와담 몸체 = 넓적하고 모난 막돌(회색·누런 회갈 섞임)을 대충 켜를 맞춰 쌓고, 짙은 회갈 줄눈이 오목하게 들어감(둥근 알 무늬 아님) */
  T.kwall = texOf(cnv(512, 256, (g, w, h) => {   /* 1214 검토(제월문·적연문 사진): 둥근 막돌 + 두꺼운 베이지 줄눈 #CFC2A6, 돌은 회색~누런 회갈 */
    g.fillStyle = '#cfc2a6'; g.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${R() < .5 ? '120,105,85' : '240,232,215'},${.1 + R() * .15})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    let y = 3; while (y < h - 6) { const rh = 22 + R() * 16; let x = -R() * 40; while (x < w) { const sw = 30 + R() * 44, cx = x + sw / 2, cy = y + rh / 2 + (R() - .5) * 3, rx = sw / 2 - 3.5, ry = rh / 2 - 3.5, warm = R() < .5, L = 52 + R() * 20;
        const jit = Array.from({ length: 12 }, () => .88 + R() * .16);
        for (const ox of [0, -w, w]) { g.fillStyle = 'rgba(70,60,45,.35)'; g.beginPath(); g.ellipse(cx + ox + 1, cy + 2, rx + 1, ry + 1, 0, 0, TAU); g.fill();
          g.fillStyle = warm ? hsl(32 + R() * 10, 12 + R() * 12, L) : hsl(40 + R() * 20, 4 + R() * 6, L - 3); g.beginPath(); for (let k = 0; k < 12; k++) { const t = k / 12 * TAU, px = cx + ox + Math.cos(t) * rx * jit[k], py = cy + Math.sin(t) * ry * jit[k]; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill();
          g.fillStyle = 'rgba(255,250,240,.18)'; g.beginPath(); g.ellipse(cx + ox - rx * .2, cy - ry * .35, rx * .55, ry * .3, 0, 0, TAU); g.fill(); }
        x += sw; } y += rh; }
    speckle(g, w, h, 12, R);
  }), 2.0, 1.0, aniso);
  T.rust = texOf(cnv(256, 256, (g, w, h) => {
    g.fillStyle = '#6a3117'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${R() < .5 ? '140,72,30' : '50,22,10'},${R() * .25})`; g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 30, 2 + R() * 10, R() * 3, 0, TAU); g.fill(); }
    speckle(g, w, h, 20, R);
  }), 1.5, 1.5, aniso);
  // 막돌 판석 길 (crazy paving)
  T.flag = texOf(cnv(256, 256, (g, w, h) => {
    const P = []; for (let i = 0; i < 26; i++) P.push([R() * w, R() * h, hsl(38, 8 + R() * 10, 70 + R() * 12)]);
    const d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let b1 = 1e9, b2 = 1e9, bi = 0; for (let i = 0; i < P.length; i++) for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const q = (x - P[i][0] - ox) ** 2 + (y - P[i][1] - oy) ** 2; if (q < b1) { b2 = b1; b1 = q; bi = i; } else if (q < b2) b2 = q; }
      const edge = Math.sqrt(b2) - Math.sqrt(b1) < 3, k = (y * w + x) * 4, l = edge ? 120 : 180 + (bi * 37 % 40); d.data[k] = l; d.data[k + 1] = l - 6; d.data[k + 2] = l - 14; d.data[k + 3] = 255; }
    g.putImageData(d, 0, 0); speckle(g, w, h, 16, R);
  }), 2.2, 2.2, aniso);
  T.marble = texOf(cnv(512, 512, (g, w, h) => {
    g.fillStyle = '#dcdddc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(70,74,80,${.1 + R() * .35})`; g.lineWidth = .5 + R() * 2.5; g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 16; k++) { x += (R() - .3) * 50; y += (R() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
    speckle(g, w, h, 10, R);
  }), 2.5, 2.5, aniso);
  T.roof = texOf(cnv(128, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#3a3d41' : '#2b2e31'; g.fillRect(x, 0, 16, h); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 5, 0, 3, h); }
    for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 2); }
    speckle(g, w, h, 14, R);
  }), .55, .55, aniso);
  T.setts = texOf(cnv(256, 256, (g, w, h) => { g.fillStyle = '#7d7b76'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = hsl(40, 4, 60 + R() * 14); g.fillRect(x + 2, y + 2, 28, 28); } speckle(g, w, h, 16, R); }), .8, .8, aniso);
  T.pavers = texOf(cnv(256, 256, (g, w, h) => { g.fillStyle = '#3c3d3f'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -64; x < w; x += 128) { g.fillStyle = hsl(210, 3, 38 + R() * 12); g.fillRect(x + (y / 32 % 2) * 64 + 2, y + 2, 124, 28); } speckle(g, w, h, 14, R); }), 1, 1, aniso);
  T.terracotta = texOf(cnv(256, 256, (g, w, h) => { g.fillStyle = '#b77d68'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.fillStyle = hsl(14, 42 + R() * 10, 55 + R() * 8); g.fillRect(x + 2, y + 2, 60, 60); } speckle(g, w, h, 14, R); }), 1.2, 1.2, aniso);
  T.hanji = texOf(cnv(256, 256, (g, w, h) => { g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4a2e'; for (let x = 0; x <= w; x += 32) g.fillRect(x - 2, 0, 4, h); for (let y = 0; y <= h; y += 32) g.fillRect(0, y - 2, w, 4); g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); }), 1.2, 1.2, aniso);
  // 붉은 트래버틴 (여정): 가로 결 띠
  T.trav = texOf(cnv(512, 256, (g, w, h) => {
    g.fillStyle = '#c86a45'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `hsla(${14 + R() * 10},${50 + R() * 15}%,${45 + Math.sin(y * .07 + R() * .6) * 9 + R() * 6}%,.55)`; g.fillRect(0, y, w, 2 + R() * 3); }
    for (let x = 0; x < w; x += 128) { g.fillStyle = 'rgba(70,30,20,.5)'; g.fillRect(x, 0, 2, h); }
    speckle(g, w, h, 12, R);
  }), 2.4, 1.2, aniso);
  T.ripple = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), Rr = rng(909), H = new Float32Array(N * N);
    const waves = Array.from({ length: 14 }, () => [Math.floor(Rr() * 6) + 1, Math.floor(Rr() * 6) - 3, Rr() * TAU, .3 + Rr()]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0; for (const [a, b, ph, am] of waves) h += am * Math.sin(TAU * (a * x + b * y) / N + ph) / (a + Math.abs(b)); H[y * N + x] = h; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x], q = (y * N + x) * 4;
      im.data[q] = 128 + dx * 900; im.data[q + 1] = 128 + dy * 900; im.data[q + 2] = 255; im.data[q + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 6); return t; })();
  // 무늬 포장 (영원): 밝은 콘크리트 판 + 문양 박음
  T.mosaic = texOf(cnv(512, 512, (g, w, h) => {
    g.fillStyle = '#b9b6b0'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.fillStyle = hsl(40, 3, 74 + R() * 8); g.fillRect(x + 2, y + 2, R() < .3 ? 124 : 60, 60); }
    for (let i = 0; i < 5; i++) { const x = 40 + R() * 430, y = 40 + R() * 430, r = 18 + R() * 22; g.fillStyle = '#d8d0c4'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#8b6f63' : '#6f7378'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * .9, k * TAU / 8, (k + 1) * TAU / 8); g.fill(); } }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(90,88,84,${R() * .3})`; g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 6, 2 + R() * 5, R() * 3, 0, TAU); g.fill(); }
    speckle(g, w, h, 14, R);
  }), 2.6, 2.6, aniso);
  // 솔잎 바닥 (고난의 시대)
  // 덤불 잎 질감(드론 점검: 매끈한 공이 바위처럼 보임): 회색 바탕에 작은 잎 타원 수천 장(명암만, 색은 인스턴스 색)
  T.leaf = texOf(cnv(256, 256, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, a = R() * TAU, L = 62 + R() * 38; g.fillStyle = `hsl(0,0%,${L}%)`; g.beginPath(); g.ellipse(x, y, 3 + R() * 3, 1.4 + R() * 1.4, a, 0, TAU); g.fill(); } }), 3, 3, aniso);
  T.needles = texOf(cnv(256, 256, (g, w, h) => {
    g.fillStyle = '#4f4234'; g.fillRect(0, 0, w, h);   // 솔잎 바닥: 붉은 갈색 → 위성의 짙은 회갈색
    for (let i = 0; i < 1600; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = 4 + R() * 9; g.strokeStyle = hsl(26 + R() * 12, 22 + R() * 14, 24 + R() * 18); g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }), 1.2, 1.2, aniso);
  return T;
}

/* ---------- 형태 도구 ---------- */
// 지역 xz 다각형 → 위로 솟은 덩어리 (y0 ~ y1). 재질 배열 [윗면·밑면, 옆면]
function prism(pts, y0, y1, holes = [], uv) {
  const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1])));
  holes.forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1])))));
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 48, UVGenerator: uv });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
}
// 원호 벽 옆면 UV = 호 길이(m) × 높이(m): 곡면 벽돌이 끊기지 않게
const arcUV = {
  generateTopUV(g, v, a, b, c) { return [a, b, c].map(i => new THREE.Vector2(v[i * 3], v[i * 3 + 1])); },
  generateSideWallUV(g, v, a, b, c, d) { const f = i => new THREE.Vector2(Math.atan2(v[i * 3 + 1], v[i * 3]) * Math.hypot(v[i * 3], v[i * 3 + 1]), v[i * 3 + 2]); return [f(a), f(b), f(c), f(d)]; }
};
const arcPts = (r, a0, a1, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([r * Math.cos(a), r * Math.sin(a)]); } return o; };
// 고리 조각 (r0~r1, 각 a0~a1, 높이 y0~y1)
function sector(r0, r1, a0, a1, y0, y1) { const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r1 / .5)); return prism([...arcPts(r1, a0, a1, n), ...arcPts(r0, a1, a0, n)], y0, y1, [], arcUV); }
function ring(r0, r1, y0, y1) { const n = Math.ceil(TAU * r1 / .5); return prism(arcPts(r1, 0, TAU, n).slice(0, -1), y0, y1, [arcPts(r0, 0, TAU, n).slice(0, -1)], arcUV); }
// 상자: UV 를 면마다 m 단위로
function box(w, h, d, x = 0, y = 0, z = 0) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
  g.translate(x, y + h / 2, z); return g;
}
const rectPts = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
// 바위: 찌그러뜨린 다면체
function rockGeo(R, s, squash = .7) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2)), p = g.attributes.position, k = [R() * 9, R() * 9, R() * 9];   /* 꼭짓점 합치고 위치 기반 잡음 → 갈라진 틈 없음 */
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .18 * Math.sin(x * 3 + k[0]) * Math.sin(y * 2.6 + k[1]) + .12 * Math.sin(z * 4.1 + k[2]) + .03 * Math.sin(x * 11 + y * 7 + z * 5); p.setXYZ(i, x * n * s, y * n * s * squash, z * n * s * (.8 + .4 * Math.abs(Math.sin(k[0])))); }
  g.computeVertexNormals(); return g;
}

/* ========================================================== */
export function buildPlaces({ S, R: renderer, heightAt, pins, paint, toM, waterCand, env, dig, level }) {
  const aniso = renderer.capabilities.getMaxAnisotropy(), T = makeTextures(aniso);
  // 사진 재질 (지면과 같은 것): UV 가 m 단위라 repeat = 1/타일 크기
  const TL = new THREE.TextureLoader(), A = 'assets/textures/';
  const ph = (f, size, srgb = true) => { const t = TL.load(A + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; };
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    conc: std({ map: T.conc, roughness: .86 }),
    concDark: std({ map: T.concDark, roughness: .88 }),
    concGreen: std({ map: T.concGreen, roughness: .9, envMapIntensity: .6 }),
    concH: std({ map: T.concH, roughness: .88 }),   // 드론 점검: 하늘 반사로 청록처럼 보임 → 덜 반사, 따뜻한 녹회
    brick: std({ map: T.brick, roughness: .9 }),
    coping: std({ color: 0xc0623f, roughness: .75 }),
    terracotta: std({ map: T.terracotta, roughness: .85 }),
    slate: std({ map: T.slate, roughness: .92 }),
    fieldstone: std({ map: T.fieldstone, roughness: .95 }),
    rust: std({ map: T.rust, roughness: .8, metalness: .25 }),
    flag: std({ map: T.flag, roughness: .9 }),
    marble: std({ map: T.marble, roughness: .35, flatShading: true }),
    granite: std({ color: 0xc9c6c0, map: T.setts, roughness: .8 }),
    graniteSlab: std({ map: ph('granite_tile/granite_tile_diff_2k.jpg', 2.4), normalMap: ph('granite_tile/granite_tile_nor_gl_2k.jpg', 2.4, false), roughness: .75 }),
    stone: std({ color: 0xcfcbc4, roughness: .78 }),
    graniteDark: std({ color: 0x5d6064, roughness: .6 }),
    setts: std({ map: T.setts, roughness: .9 }),
    pavers: std({ map: T.pavers, roughness: .85 }),
    roof: std({ map: T.roof, color: 0xa2a5a8, roughness: .82, side: THREE.DoubleSide }),
    ridge: std({ color: 0x2a2c2f, roughness: .6 }),
    wood: std({ color: 0xa08566, roughness: .78 }),   // 영상 w2YcZnh80A8 7:50: 칠하지 않은 결 그대로의 나무(밝은 회갈색)
    woodDark: std({ color: 0x77624b, roughness: .8 }),
    hanji: std({ map: T.hanji, roughness: .9 }),
    mirror: std({ color: 0xd9dde0, metalness: 1, roughness: .04 }),
    steelBlack: std({ color: 0x1c1d1e, metalness: .55, roughness: .45 }),
    blackMat: std({ color: 0x232426, roughness: .8 }),
    white: std({ color: 0xefeeea, roughness: .55 }),
    glass: std({ color: 0x1e2a30, metalness: .8, roughness: .06, envMapIntensity: 1.2 }),   // 영상: 하늘이 비친 짙은 청회 유리(완전 검정 아님)
    water: new THREE.MeshPhysicalMaterial({ color: 0x27322a, roughness: .04, metalness: 0, ior: 1.33, specularIntensity: .7, envMapIntensity: .3, normalMap: T.ripple, normalScale: new THREE.Vector2(.06, .06), transparent: true, opacity: .95 })   /* 1214 krsheet1: 영상 연못은 잔잔하고 짙은 녹색 거울 — 굵은 물결·하늘색 반사를 줄임 */,
    waterBlack: new THREE.MeshPhysicalMaterial({ color: 0x060707, roughness: .02, metalness: 0, specularIntensity: 1, envMapIntensity: 1.1 }),
    waterCopper: new THREE.MeshPhysicalMaterial({ color: 0x4a3626, roughness: .06, metalness: 0, specularIntensity: .6, envMapIntensity: .55 }),
    grass: std({ map: ph('Grass004/Grass004_2K-JPG_Color.jpg', 2.2), normalMap: ph('Grass004/Grass004_2K-JPG_NormalGL.jpg', 2.2, false), roughness: .95 }),
    mulch: std({ color: 0x4a382c, roughness: 1 }),
    sandPink: std({ color: 0xd8b9a4, roughness: .95 }),
    foliage: std({ map: T.leaf, bumpMap: T.leaf, bumpScale: 1.6, color: 0xffffff, roughness: .85, vertexColors: false }),   // 잎 질감 지도(평균 밝기 ≈ .7 → 전체도 조금 어두워짐)   // 매끈한 덤불로 바꾼 뒤 밝게 뜸 → 전체 0.78배
    flower: std({ color: 0xffffff, roughness: .8 }),
    trav: std({ map: T.trav, roughness: .7 }),
    mosaic: std({ map: T.mosaic, roughness: .85 }),
    needles: std({ map: T.needles, roughness: 1 }),
    plant: std({ color: 0x3a5229, roughness: 1 }),
    concLight: std({ map: T.conc, color: 0xe6e2da, roughness: .8 }),
    marbleGrey: std({ map: T.marble, color: 0xa4a9ae, roughness: .4, flatShading: true }),
    blackStone: std({ color: 0x33373a, roughness: .3, metalness: .1 }),   // 위성에선 중간 회색으로 보임(하늘 반사)
    bamboo: std({ color: 0x8a9550, roughness: .7 })
  };
  M.grassDS = M.grass.clone(); M.grassDS.side = THREE.DoubleSide;
  const root = new THREE.Group(); root.name = 'places'; S.add(root);
  const CLEAR = [], EXTRA_TREES = [], LOG = [], NOTREE = [], POST = [];   /* NOTREE: 덧심은 나무(EXTRA_TREES)까지 빼는 자리(퍼걸러 길 등) */
  const pin = k => { const p = pins.find(q => q.key === k); return p ? [p.x, p.z] : null; };
  const MOUND_TUFTS = [], NOFILL = [];   // NOFILL: 바닥 식재 채우기에서 뺄 마당 다각형(월드 m)   // 번영 둔덕 위 풀포기(fill 에서 같이 심음)
  const add = (grp, geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; grp.add(m); return m; };

  // 지반 높이: 발자국 안 표본의 60 % 값 (조성 전 지형이라 경사면에선 한쪽이 묻히고 한쪽은 기단이 드러남)
  function baseY(cx, cz, rad, pc = .6) { const hs = []; for (let i = 0; i < 25; i++) { const a = i * 2.4, r = rad * Math.sqrt(i / 25); hs.push(heightAt(cx + r * Math.cos(a), cz + r * Math.sin(a))); } hs.sort((a, b) => a - b); return hs[Math.min(hs.length - 1, Math.floor(hs.length * pc))]; }
  // 장소 틀: 중심, 지도 도형 축 각(도), 지반 반경
  function frame(name, cx, cz, deg, rad, opt = {}) {
    const g = new THREE.Group(); g.name = name; const y = opt.y ?? baseY(cx, cz, rad, opt.pc ?? .6);
    g.position.set(cx, y, cz); g.rotation.y = -deg * Math.PI / 180; root.add(g);
    // 발자국 아래 지형을 기단 높이로 고름(가장자리 6 m 완만히) — 경사면에서 기단 옆면이 드러나지 않게
    if (opt.flat && level) { const [hw, hd] = opt.flat; level({ x: cx, z: cz, ang: deg * Math.PI / 180, hw, hd: hd ?? hw, round: hd == null, y: y + (opt.flatDy ?? 0) }); }
    if (rad && !opt.keepTrees) CLEAR.push({ x: cx, z: cz, r: rad });
    return g;
  }
  /* 1214 사용자 '난간이 걷기 모드에서 막아야': 난간·펜스 = 넘을 수 없는 선(월드 xz 선분 + 높이 범위), lookdev 걷기가 검사 */
  const BARR = [], barrier = (g, P, h = 1.1) => { for (let i = 0; i < P.length - 1; i++) { const a = local(g, P[i][0], P[i][2]), b = local(g, P[i + 1][0], P[i + 1][2]); BARR.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], y0: g.position.y + Math.min(P[i][1], P[i + 1][1]), y1: g.position.y + Math.max(P[i][1], P[i + 1][1]) + h }); } };
  const local = (g, x, z) => { const c = Math.cos(-g.rotation.y), s = Math.sin(-g.rotation.y); return [g.position.x + x * c - z * s, g.position.z + x * s + z * c]; };
  // 기단: 위면 y=top, 아래로 4 m 묻힘 (경사면 틈 가림)
  const plinth = (g, pts, top, mats, holes) => add(g, prism(pts, top - 8, top, holes), mats);

  // 덤불·꽃: 인스턴스 (색 섞기)
  // 덤불: 꼭짓점을 합쳐(인덱스) 위치 기반 노이즈로 부풀린 뒤 부드러운 법선 — 면마다 따로 흔들려 각지고 검은 삼각형이 보이던 것 고침
  const bushGeo = mergeVertices(new THREE.IcosahedronGeometry(1, 3)); { const p = bushGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 - x * 2.2) * .5 + Math.sin(y * 9 + z * 7) * .25; const k = 1 + n * .22; p.setXYZ(i, x * k, Math.max(-.35, y * k * .95), z * k); } bushGeo.computeVertexNormals(); }
  const flowerGeo = new THREE.IcosahedronGeometry(1, 1);
  const BUF = { bush: [], flower: [] };
  const bush = (g, x, y, z, s, col) => BUF.bush.push({ g, x, y, z, s, col });
  const flower = (g, x, y, z, s, col) => BUF.flower.push({ g, x, y, z, s, col });
  function flushInstances() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), Rr = rng(5);
    for (const [key, geo, mat] of [['bush', bushGeo, M.foliage], ['flower', flowerGeo, M.flower]]) {
      const L = BUF[key]; if (!L.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, L.length); im.castShadow = key === 'bush'; im.receiveShadow = true;
      L.forEach((b, i) => { b.g.updateMatrixWorld(true); v.set(b.x, b.y, b.z).applyMatrix4(b.g.matrixWorld); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Rr() * TAU); sc.set(b.s, b.s * (key === 'bush' ? .8 : .6), b.s); m4.compose(v, q, sc); im.setMatrixAt(i, m4); c.set(b.col); c.offsetHSL((Rr() - .5) * .03, 0, (Rr() - .5) * .08); im.setColorAt(i, c); });
      root.add(im);
    }
  }
  const GREENS = [0x4f6b32, 0x5d7a3a, 0x3f5a2a, 0x6b8442, 0x4a6438];
  const pick = (R, a) => a[Math.floor(R() * a.length)];
  // 원형·고리 화단
  function bed(g, cx, cz, r0, r1, y, R, cols, dens = 1.2) {
    const n = Math.round(Math.PI * (r1 * r1 - r0 * r0) * dens);
    for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)), x = cx + r * Math.cos(a), z = cz + r * Math.sin(a);
      bush(g, x, y + .1, z, .14 + R() * .2, pick(R, GREENS));
      // 꽃: 줄기 끝에 작은 송이 여러 개 (델피니움·데이지처럼)
      if (R() < .6) { const c = pick(R, cols), hh = .3 + R() * .5; for (let k = 0; k < 6; k++) flower(g, x + (R() - .5) * .3, y + hh + k * .05, z + (R() - .5) * .3, .022 + R() * .016, c); } }   /* 1214 검토5(ksheet1): 꽃송이 3–6 cm, 더 많이 */
  }

  /* ==================== 현대정원 · 생각의 섬 ==================== */

  const hanokBase = std({ map: T.slab, color: 0xb3aea4, roughness: .88 });   // 장대석(사진: 흰빛보다 회색 화강석)   // 장대석(밝은 화강석)
  const dryStone = std({ map: T.conc, bumpMap: T.leaf, bumpScale: 1.2, color: 0xe8e4dc, roughness: .95 });   /* 드론 점검: 각진 흰 다면체 → 매끈한 면 + 잔 요철 */
  const tintInst = (im, seed, base = [.44, .39, .33], vr = .22) => { const Rr = rng(seed), c = new THREE.Color(); for (let i = 0; i < im.count; i++) { const v = 1 - vr + Rr() * vr * 2, w = (Rr() - .5) * .06; c.setRGB(Math.pow((base[0] + w) * v, 2.2), Math.pow(base[1] * v, 2.2), Math.pow((base[2] - w) * v, 2.2)); im.setColorAt(i, c); } im.instanceColor.needsUpdate = true; return im; };
  // 쇄석 노출 콘크리트(깨달음 상자, 영상 클로즈업: 흰·검은·회색 자갈알이 촘촘)
  T.agg = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), Rr = rng(77); x.fillStyle = '#77756f'; x.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 5200; k++) { const v = Rr(), c = v < .3 ? 230 - Rr() * 30 : v < .55 ? 40 + Rr() * 30 : 110 + Rr() * 60; x.fillStyle = `rgb(${c},${c * .98 | 0},${c * .95 | 0})`; x.beginPath(); x.arc(Rr() * 256, Rr() * 256, .8 + Rr() * 2.2, 0, TAU); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  // C-2 이데아 (SPACE 2026.7 'POND' + 영상): 40×40 m 검은 돌 판(비탈 따라 기운 판을 단으로), 가운데 계단식 원형 연못(물이 단을 타고 흐름, 계곡 쪽 넘침 가장자리),
  //   스테인리스 거울 원기둥 100개 10×10 격자 — 꼭대기는 한 높이, 바닥 높이에 따라 0.4–4 m. 기둥 꼭대기 안개 노즐
  { const c2Stone = std({ map: T.slab, color: 0x9c9d99, roughness: .75 });   /* 1214 검토(위성 s_c2·영상 kachi 766): 검은 돌 → 밝은 회색 돌 판 */
    const g = frame('C-2 이데아', -63.5, 226.0, 141, 21, { pc: .5 })   /* 구글 위성(완공 후): 판 모서리 네 점 → 중심 (-63.5,226), 변 40.5 m, 51°(+90) */;
    // 구글 위성 1212: 단은 판 모서리가 아니라 등고선 따라(세계 x 에서 -6°) 곧게 놓이고, 가운데 지름 ~37 m 타원 안이 물이 흐르는 계단 연못(줄무늬 그림자 12줄)
    const g2 = frame('C-2 이데아 · 단', -63.0, 224.5, -6, 0, { y: g.position.y }), S2 = 20.25, CR = 7, rd = 2.6;
    const toG2 = (wx, wz) => { const a = -g2.rotation.y, c = Math.cos(a), sn = Math.sin(a), dx = wx - g2.position.x, dz = wz - g2.position.z; return [dx * c + dz * sn, -dx * sn + dz * c]; };
    const plate = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]]) for (let k = 0; k <= 6; k++) { const a = a0 + k / 6 * Math.PI / 2, q = local(g, sx * (S2 - CR) + Math.cos(a) * CR, sz * (S2 - CR) + Math.sin(a) * CR); plate.push(toG2(q[0], q[1])); }
    const RX = 19, RZ = 18.3, oval = arcPts(1, 0, TAU, 72).slice(0, -1).map(([x, z]) => [x * RX, z * RZ]);
    const clip = (poly, z0, z1) => { let P = poly; for (const [sg, zz] of [[1, z0], [-1, z1]]) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = sg * (a[1] - zz) >= 0, ib = sg * (b[1] - zz) >= 0; if (ia) o.push(a); if (ia !== ib) { const t = (zz - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, zz]); } } P = o; } return P; };
    const zs = plate.map(p => p[1]), zMin = Math.min(...zs), zMax = Math.max(...zs), NT = Math.ceil((zMax - zMin) / rd), rowTop = [];
    for (let k = 0; k < NT; k++) { const zA = zMin + k * rd, band = clip(plate, zA, zA + rd); let hs = -1e9; if (band.length) { const xs = band.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs); for (let t = 0; t <= 1; t += .125) for (const dz of [0, .5, 1]) { const q = local(g2, x0 + (x1 - x0) * t, zA + dz * rd); hs = Math.max(hs, heightAt(q[0], q[1])); } } rowTop.push(Math.ceil((hs - g2.position.y) / .3) * .3 + .12); }
    for (let k = 1; k < NT; k++) if (Math.abs(rowTop[k] - rowTop[k - 1]) > .31) rowTop[k] = rowTop[k - 1] + Math.sign(rowTop[k] - rowTop[k - 1]) * .3;
    for (let k = NT - 2; k >= 0; k--) rowTop[k] = Math.max(rowTop[k], rowTop[k + 1]);   /* 사용자 1212 '패널 하나 빠짐': 1.62→1.32→1.62 처럼 한 단만 꺼진 홈 → 단은 한 방향으로만 내려감 */
    const rowOf = z => Math.min(NT - 1, Math.max(0, Math.floor((z - zMin) / rd)));
    for (let k = 0; k < NT; k++) { const zA = zMin + k * rd, y = rowTop[k], band = clip(plate, zA, zA + rd); if (band.length < 3) continue;
      add(g2, prism(band, -4, y), [c2Stone, c2Stone]);
      const wet = clip(oval, zA + .12, zA + rd); if (wet.length > 2) { add(g2, prism(wet, y, y + .025), M.water, false); const lip = clip(oval, zA, zA + .14); if (lip.length > 2) add(g2, prism(lip, y, y + .09), c2Stone); }   // 단 위 얕은 물 + 단 끝 넘침 턱
    }
    // 타원 테두리: 단마다 높이를 따라가는 낮은 돌 턱
    { const rim = []; for (let i = 0; i < 144; i++) { const a = i / 144 * TAU, x = Math.cos(a) * (RX + .35), z = Math.sin(a) * (RZ + .35); rim.push({ x, z, a }); }
      rim.forEach((r, i) => { const n = rim[(i + 1) % rim.length], L = Math.hypot(n.x - r.x, n.z - r.z) + .05, y = rowTop[rowOf((r.z + n.z) / 2)]; const m = add(g2, box(L, .14, .35, 0, 0, 0), c2Stone); m.position.set((r.x + n.x) / 2, y, (r.z + n.z) / 2); m.rotation.y = -Math.atan2(n.z - r.z, n.x - r.x); }); }
    if (dig) dig(g2.position.x, g2.position.z, 24, g2.position.y + Math.min(...rowTop) - .1);
    if (level) for (let k = 0; k < NT; k++) { const band = clip(plate, zMin + k * rd - .02, zMin + (k + 1) * rd + .02); if (band.length > 2) level({ poly: band.map(p => local(g2, p[0], p[1])), y: g2.position.y + rowTop[k] - .06, f: 4.5 }); }   // 판 둘레 땅을 단 높이에 맞춰 묻음(옆면이 1 m 넘게 드러나던 것)
    CLEAR.push({ x: g.position.x, z: g.position.z, r: 30 });
    // 거울 기둥 10×10(판 방향), 간격 3.8 m, 꼭대기 한 높이
    const top = Math.max(...rowTop) + .4, cg = new THREE.CylinderGeometry(.22, .22, 1, 36), mirC = [std({ color: 0xb9bcc0, metalness: 1, roughness: .2, envMapIntensity: 1.1 }), std({ color: 0x8a8f92, metalness: 1, roughness: .3 }), M.steelBlack];   // 드론 점검: 흰 알약+파란 뚜껑 → 가는 스테인리스, 윗면 무광
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const q = local(g, -17.1 + i * 3.8, -17.1 + j * 3.8), l2 = toG2(q[0], q[1]), y0 = rowTop[rowOf(l2[1])], h = Math.max(.4, Math.min(4, top - y0)); const m = add(g2, cg, mirC); m.scale.y = h; m.position.set(l2[0], y0 + h / 2, l2[1]); }
    LOG.push('C-2 이데아: 둥근 모서리 40.5 m 검은 돌 판, 등고선 따라 ' + NT + '단, 가운데 38×37 m 타원 계단 연못(구글 위성), 거울 원기둥 10×10');
  }


  // C-7 선비의 나라: 갓 모양 정자(검은 원반 지붕, 아랫면 거울) + 원형 화단 + 코르텐 테두리의 볼록 잔디 고리. 두 번째 원 무리는 남쪽
  // 구글 위성(완공 후)에서 잰 치수: 바닥 원 r 4.6, 갓 원반 지름 ~5.8 m, 볼록 잔디 고리 바깥 r 8.5(남동쪽에 그늘 초승달), 바깥 고리 조각 r ~12
  { const ctr = [-13.6, 246.3], ctr2 = [-27.6, 266.8];
    const g = frame('C-7 선비의 나라', ctr[0], ctr[1], 30, 13, { flat: [13.5] }), Rr = rng(7);
    add(g, prism(arcPts(4.6, 0, TAU, 80).slice(0, -1), -3, .1), [M.blackMat, M.blackMat]);                       // 검은 원형 바닥(배수 격자)
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; const m = add(g, box(3.6, .015, .05, 0, .1, 0), M.steelBlack, false); m.rotation.y = a; m.position.set(Math.cos(a) * 2.5, 0, -Math.sin(a) * 2.5); }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.85, .2, 96), [M.steelBlack, M.steelBlack, M.mirror]); disc.position.y = 3.4; disc.castShadow = true; g.add(disc);
    const rod = new THREE.CylinderGeometry(.06, .06, 1, 12);
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + .3, m = add(g, rod, M.steelBlack); m.scale.y = 3.3; m.position.set(1.9 * Math.cos(a), 1.75, 1.9 * Math.sin(a)); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU, m = add(g, rod, M.steelBlack); m.scale.y = 2.4; m.position.set(.8 * Math.cos(a), 2.2, .8 * Math.sin(a)); }   // 갓의 모자(대우)
    add(g, new THREE.CylinderGeometry(.85, .85, .32, 40, 1, true), M.steelBlack).position.y = 3.15;
    add(g, ring(.7, 1.0, .1, .5), [M.blackMat, M.blackMat]);
    add(g, ring(4.6, 6.2, -3, .15), [M.mulch, M.mulch], false); bed(g, 0, 0, 4.8, 6.0, .15, Rr, [0xf4f4ef, 0xf4f4ef, 0xe9e2f2, 0xd8352a, 0xf4f4ef]);
    add(g, ring(6.2, 7.0, -3, .12), [std({ color: 0x2f2f2d, roughness: 1 }), M.pavers], false);   /* 검토: 검은 자갈 길 */
    // 코르텐 볼록 잔디 고리: 네 방향 입구
    const corten = std({ map: T.rust, color: 0xa87458, roughness: .8 }), c7Lawn = std({ map: M.grass.map, normalMap: M.grass.normalMap, color: 0xc9c27a, roughness: .95 });   /* 1214 a131: 마른 노란빛 잔디 질감 */   /* 1214 검토(asn2 131): 벽돌처럼 보이던 테 → 0.6 m 코르텐 강판 테 + 노란빛 잔디 */
    for (let k = 0; k < 4; k++) { const a0 = k * TAU / 4 + .2, a1 = (k + 1) * TAU / 4 - .2; add(g, sector(7.0, 8.6, a0, a1, -3, .6), [c7Lawn, corten]); }
    for (let k = 0; k < 3; k++) { const a0 = k * TAU / 3 + .35, a1 = (k + 1) * TAU / 3 - .35; add(g, sector(11.3, 12.6, a0, a1, -3, .45), [c7Lawn, corten]); }
    /* 사용자 1213 '이미 옆에 있잖아': 남쪽 원은 선비의 나라를 한 번 더 베낀 코르텐 고리가 아니라 입구 마당.
       기사(한국경제·파이낸셜뉴스): 반송 두 그루가 어머니 양팔처럼 맞이하고 나선형 길로 갓 쉼터까지 오름. 위성: 평평한 원(r ~9) 가운데 짙은 나무 덩어리 */
    const g2 = frame('C-7 선비의 나라 · 입구 마당', ctr2[0], ctr2[1], 30, 11, { flat: [10] });
    add(g2, prism(arcPts(9, 0, TAU, 72).slice(0, -1), -3, .06), [M.pavers, M.pavers], false);
    add(g2, prism(arcPts(4, 0, TAU, 48).slice(0, -1), -3, .1), [M.mulch, M.mulch], false);
    for (const sx of [-1, 1]) { const w = local(g2, sx * 1.8, 0); EXTRA_TREES.push({ x: w[0], z: w[1], k: 1, s: .5 }); }   /* 반송: 낮고 옆으로 퍼진 소나무 */
    LOG.push('C-7 선비의 나라: 갓 정자 + 코르텐 잔디 고리 2무리');
  }

  /* ---- 공용 도구: 지형 따라 까는 길 띠, 인스턴스 상자·원기둥, 반평면 자르기, 직선 벽 ---- */
  function ribbon(pts, w, mat, lift = .06, step = .6) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))), L = cv.getLength(), n = Math.max(2, Math.ceil(L / step)), pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = cv.getPointAt(t), d = cv.getTangentAt(t);
      for (const s of [-1, 1]) { const x = p.x - d.z * s * w / 2, z = p.z + d.x * s * w / 2; pos.push(x, heightAt(x, z) + lift, z); uv.push(s * w / 2, t * L); } }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; root.add(m); return cv;
  }
  const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, .5, 0);
  function inst(g, geo, items, mat, cast = true) {
    const im = new THREE.InstancedMesh(geo, mat, items.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    items.forEach((b, i) => { if (b.q) q.copy(b.q); else q.setFromAxisAngle(up, b.ry || 0); m4.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d)); im.setMatrixAt(i, m4); });
    im.castShadow = cast; im.receiveShadow = true; g.add(im); return im;
  }
  const clipZ = (poly, z0) => { const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = a[1] >= z0, ib = b[1] >= z0; if (ia) o.push(a); if (ia !== ib) { const t = (z0 - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, z0]); } } return o; };
  const wallSeg = (g, a, b, h, t, mat, y = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), p = new THREE.Group(); p.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); p.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(p); return add(p, box(L, h, t, 0, y, 0), mat); };
  const paintPoly = (g, pts, col = '#00ff00') => paint(gg => { gg.fillStyle = col; const P = pts.map(p => local(g, p[0], p[1])); gg.beginPath(); P.forEach((p, i) => i ? gg.lineTo(p[0], p[1]) : gg.moveTo(p[0], p[1])); gg.closePath(); gg.fill(); });
  if (paint) paint(gg => { gg.fillStyle = '#ff0000'; gg.beginPath(); gg.ellipse(-20.4, 43, 9, 6, -.5, 0, TAU); gg.fill(); });   /* 위버 남쪽 잔디 속 숲바닥 구멍(짙은 얼룩) 메움 */

  // C-8 불굴의 정신 (정원 메모 사진): 지름 27 m 원. 가장자리 콘크리트 고리 길, 안쪽은 돌 테두리 비늘 계단 화단이 가운데로 솟고,
  // 한가운데 눈물방울 꼴(뒤 둥글고 앞 뾰족) 노출 콘크리트 탑. 탑 안은 뾰족한 쪽에서 둥근 쪽으로 오르는 계단, 둥근 벽 위쪽에 네모 창
  { const g = frame('C-8 불굴의 정신', 3.75, 218.75, 27, 15, { pc: .5, flat: [15.2] }), Rr = rng(8), dryLawn = std({ color: 0x5c6638, roughness: .95 }), slateW = std({ map: T.kwall, color: 0x8a8d90, roughness: .9 });   /* 1214 검토(SPACE s3921, 위성 s_c8): 크림 케이크처럼 보이던 단 → 짙은 슬레이트 돌 쌓기 벽 + 올리브 잔디 */   // 구글 위성: 잔디 원 r 12.5, 콘크리트 고리 길 바깥 r 14.8
    plinth(g, arcPts(14.8, 0, TAU, 140).slice(0, -1), .12, [M.concLight, M.conc]);
    add(g, ring(12.4, 12.75, -1, .3), [M.fieldstone, M.fieldstone]);
    const tiers = 6, rO = 12.4, rI = 4.0, dr = (rO - rI) / tiers;
    for (let i = 0; i < tiers; i++) {
      const ra = rO - i * dr, top = .3 + (i + 1) * .3, n = 7 + (tiers - i) * 2, off = (i % 2) * Math.PI / n, pts = [];
      for (let k = 0; k < 200; k++) { const a = k / 200 * TAU, r = ra - .7 * (1 - Math.abs(Math.sin(n * (a - off) / 2))); pts.push([r * Math.cos(a), r * Math.sin(a)]); }
      add(g, prism(pts, -1, top), [dryLawn, slateW]);   // 구글 위성(가을): 단 위는 누렇게 마른 잔디
      const ri = ra - dr; for (let k = 0; k < Math.PI * (ra * ra - ri * ri) * .45; k++) { const a = Rr() * TAU, r = Math.sqrt(ri * ri + Rr() * (ra * ra - ri * ri)) - .55; bush(g, r * Math.cos(a), top + .02, r * Math.sin(a), .15 + Rr() * .1, pick(Rr, [0x3d5a2c, 0x46652f, 0x2f4a24, 0x52703a])); }
    }
    // 탑: 위성에서 눈물방울 길이 16 m(둥근 끝 r 5, 중심 (7.6,216.3)), 뾰족한 끝은 서쪽(171.6°), 그림자로 보아 높이 7 m 남짓
    const tg2 = frame('C-8 불굴의 정신 · 탑', 7.6, 216.3, 261.6, 0, { y: g.position.y });
    const zc = 0, tip = -10.9, Rb = 5.0, t = .35, H = 7.2, y0 = .3 + tiers * .3;
    const tear = (R, tz) => { const b = Math.acos(R / (zc - tz)); return [[0, tz], ...arcPts(R, -Math.PI / 2 + b, 3 * Math.PI / 2 - b, 56).map(p => [p[0], p[1] + zc])]; };
    const outer = tear(Rb, tip), inner = tear(Rb - t, tip + t * (zc - tip) / Rb);
    const c8T = std({ map: M.concH.map, color: 0xe6e2d8, roughness: .9 }); add(tg2, prism(outer, y0 - 3, y0 + H, [inner.slice().reverse()]), [c8T, c8T]);   /* 검토: 너무 흰 탑 → 회색 송판 */   // SPACE '거북선': 바깥벽 두꺼운 수평 판재 거푸집 무늬
    add(tg2, prism(inner, y0 - 3, y0 + .05), [M.conc, M.conc]);
    for (let k = 0; k < 14; k++) { const zk = tip + 3 + k * .62; add(tg2, prism(clipZ(inner, zk), y0, y0 + .05 + (k + 1) * .42), [M.conc, M.conc]); }
    add(tg2, box(1.2, 1.8, t + .06, 0, y0 + 4.8, zc + Rb - t / 2), M.blackMat);   // 둥근 벽의 네모 창 (안쪽 그늘로 표시)
    LOG.push('C-8 불굴의 정신: 비늘 계단 화단 6단 + 눈물방울 콘크리트 탑(안 계단) — 탑 방향은 추정');
  }

  // C-9 고요한 아침의 나라: 동쪽을 중심으로 휜 메쌓기 돌담 계단밭 + 사진처럼 무성한 잎(붓꽃·대상화 흰 꽃)
  { const c = [8.7, 185.0], u = [Math.cos(63 * Math.PI / 180), Math.sin(63 * Math.PI / 180)], v = [-u[1], u[0]];
    const C = [c[0] - v[0] * 26, c[1] - v[1] * 26];
    const g = frame('C-9 고요한 아침의 나라', C[0], C[1], 0, 0, { y: baseY(c[0], c[1], 14) }), Rr = rng(9);
    const dir = Math.atan2(c[1] - C[1], c[0] - C[0]), fsW = std({ map: M.fieldstone.map, color: 0xa39a8a, roughness: .95 });   /* 따뜻한 회갈 막돌(흰색 아님) */
    [[20, .5, .9], [23, .1, 1.1], [26.5, -.3, 1.0], [30, -.6, .8], [33, -.2, .7]].forEach(([r, off, h], i) => {
      const a0 = dir - .42 + off * .1 + (i % 2) * .08, a1 = dir + .45 - (i % 3) * .06, top = h - i * .25;
      add(g, sector(r - .7, r, a0, a1, -3, top), [fsW, fsW]);   // 드론 점검 2차: 초록 판자 윗면 → 메쌓기 돌담(윗면도 돌)
      for (let k = 0; k < 130; k++) { const a = a0 + (a1 - a0) * Rr(), rr = r - .9 - Rr() * 2.4; bush(g, rr * Math.cos(a), Math.max(top - .55, heightAt(...local(g, rr * Math.cos(a), rr * Math.sin(a))) - g.position.y + .05), rr * Math.sin(a), .3 + Rr() * .35, pick(Rr, [0x4f6a2e, 0x5a7236, 0x46602a, 0x6a7448])); if (Rr() < .35) for (let q = 0; q < 3; q++) flower(g, rr * Math.cos(a) + (Rr() - .5) * .4, top - .1 + Rr() * .4, rr * Math.sin(a) + (Rr() - .5) * .4, .05, 0xf6f6f2); }
      const as = a0 + (a1 - a0) * (.3 + .4 * Rr()); for (let s = 0; s < 3; s++) { const m = add(g, box(1.6, .3, .5), M.slate); m.position.set((r - .2 - s * .5) * Math.cos(as), -.1 + top * (1 - s / 3) - .3, (r - .2 - s * .5) * Math.sin(as)); m.rotation.y = -as; }
    });
    CLEAR.push({ x: c[0], z: c[1], r: 16 });
    LOG.push('C-9 고요한 아침의 나라: 돌담 계단밭 5단 + 무성한 잎·흰 꽃');
  }

  // C-10 고난의 시대 (사진): 높은 노출 콘크리트 벽으로 둘러싸고 칸을 나눈 소나무 숲. 벽 한 토막은 옛 돌담, 바닥 솔잎, 벽 밑 고사리
  { const g = frame('C-10 고난의 시대', 20.5, 160.0, 106, 12, { pc: .5, flat: [7.6, 10.6] }), Rr = rng(10), H = 4.3, t = .35, S = .7;   // 1213 사용자 '너무 큰 거 같지 않아': 위성 숲 덩어리(수관)보다 담은 안쪽 — 0.7배로
    const Pa = [-10.4 * S, -14.6 * S], Pb = [10.4 * S, -12.2 * S], Pc = [10.4 * S, 12.2 * S], Pd = [-10.4 * S, 14.6 * S];
    const DN = 3.2;   // 1213 사용자 '벽이 땅으로 안으로 들어가 있어야': 숲 바닥을 파 내리고 담은 옹벽 — 바깥 땅 위로는 허리 높이만
    if (level) level({ poly: [Pa, Pb, Pc, Pd].map(p => local(g, p[0] * .98, p[1] * .98)), y: g.position.y - DN - .1, f: .2, kind: 'min' });
    plinth(g, [Pa, Pb, Pc, Pd], .08 - DN, [M.needles, M.conc]);
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    const walls = [[Pa, Pb], [Pb, lerp(Pb, Pc, .44)], [lerp(Pb, Pc, .56), Pc], [Pc, lerp(Pc, Pd, .3)], [lerp(Pc, Pd, .4), Pd], [Pd, lerp(Pd, Pa, .62)], [lerp(Pd, Pa, .72), Pa],
      [[-10.4 * S, -4 * S], [2 * S, -4 * S]], [[-2 * S, 5 * S], [10.4 * S, 5 * S]], [[3 * S, -12.6 * S], [3 * S, -8 * S]]];
    walls.forEach(([a, b], i) => wallSeg(g, a, b, i < 7 ? DN + .75 : DN - .3, t, i === 8 ? M.fieldstone : M.conc, -DN - .05));
    for (const [a, b] of walls) for (let k = 0; k < 4; k++) { const q = lerp(a, b, Rr()), s = Rr() < .5 ? 1 : -1, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; bush(g, q[0] - (b[1] - a[1]) / d * s * .6, .12 - DN, q[1] + (b[0] - a[0]) / d * s * .6, .3 + Rr() * .25, pick(Rr, [0x5f8f30, 0x6e9c3a, 0x557f2b])); }
    for (let i = 0; i < 38; i++) { const x = (-9.2 + Rr() * 18.4) * S, z = (-12.5 + Rr() * 25) * S; if (Math.abs(z + 4 * S) < .7 || Math.abs(z - 5 * S) < .7) continue; const w = local(g, x, z); EXTRA_TREES.push({ x: w[0], z: w[1], k: Rr() < .5 ? 0 : 1, s: .7 + Rr() * .2 }); }   // 위성: 담 안이 소나무 숲으로 빽빽
    LOG.push('C-10 고난의 시대: 콘크리트 담 소나무 숲(칸막이 3, 옛 돌담 1) — 칸 배치는 추정');
  }

  // C-11 피난길 (사진): 지지대 세운 나무가 빽빽한 굽은 콘크리트 길 — 고난의 시대에서 극복의 시대로
  { const P = [[30, 141.5], [38.5, 149.5], [42.5, 158.5], [43.5, 169], [41.5, 180]], Rr = rng(11);   // 1213 '너무 큰 거 같지 않아': 위성의 고난의 시대 숲 동쪽 밝은 띠를 따라 다시 땀(예전 선은 숲 안으로 말려 들어갔음)
    const cv = ribbon(P, 1.8, M.concLight), stakes = [], up = new THREE.Vector3(0, 1, 0);
    for (let s = 0; s <= 1.0001; s += 1 / 30) { const p = cv.getPointAt(Math.min(1, s)), d = cv.getTangentAt(Math.min(1, s)); CLEAR.push({ x: p.x, z: p.z, r: 3.4 });
      for (const side of [-1, 1]) { if (Rr() < .2) continue; const off = 1.4 + Rr() * 1.1, x = p.x - d.z * side * off, z = p.z + d.x * side * off, y = heightAt(x, z); EXTRA_TREES.push({ x, z, k: 4, s: .2 + Rr() * .07 });   // 지지대 세운 어린 나무 — 작게
        for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + Rr(), fx = x + .6 * Math.cos(a), fz = z + .6 * Math.sin(a), fy = heightAt(fx, fz), v = new THREE.Vector3(x - fx, y + 1.6 - fy, z - fz), L = v.length(); stakes.push({ x: fx, y: fy, z: fz, w: .045, h: L * 1.08, d: .045, q: new THREE.Quaternion().setFromUnitVectors(up, v.normalize()) }); } } }
    inst(root, unitCyl, stakes, M.wood);
    LOG.push(`피난길: 굽은 길 + 지지대 나무 (지지대 ${stakes.length}) — 길 선은 핀·지도 빈자리로 추정`);
  }

  // C-12 극복의 시대 (사진): 화강석 바닥돌 격자 사이로 높낮이 다른 화강석 기둥 무리가 솟음. 지도 흰 띠 둘
  function pillarField(name, cx, cz, deg, W, D, seed) {
    const g = frame(name, cx, cz, deg, Math.max(W, D) / 2 + 1, { pc: .5, flat: [W / 2 + 1.5, D / 2 + 1.5] }), Rr = rng(seed), setts = [], cols = [];
    paintPoly(g, rectPts(W + 3, D + 3));
    // 드론 점검 1212: 무작위 높이 큐브가 '복셀 잡음'처럼 보임 → 0.9 m 격자에 맞춘 기둥 줄, 높이는 덩어리 가운데로 갈수록 3단(0.6/1.2/1.9 m), 바닥은 띠 하나만
    const cl = []; for (let k = 0; k < Math.round(W / 6); k++) cl.push([-W / 2 + (k + .5) * W / Math.round(W / 6), (k % 2 ? 1 : -1) * D * .18]);
    const warm = pillarField.m || (pillarField.m = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#a49e94'; x.fillRect(0, 0, 256, 256); const R2 = rng(77);   /* 1214 투어: 민회색 상자 → 줄눈 없는 통돌 화강석 점무늬(바닥돌 질감은 줄눈이 타일처럼 보여 안 씀) */
      for (let i = 0; i < 9000; i++) { const v = R2(); x.fillStyle = v < .4 ? 'rgba(200,196,188,.8)' : v < .7 ? 'rgba(70,68,66,.7)' : v < .85 ? 'rgba(150,132,112,.7)' : 'rgba(120,116,110,.8)'; x.fillRect(R2() * 256, R2() * 256, 1 + R2() * 1.6, 1 + R2() * 1.6); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return std({ map: t, bumpMap: t, bumpScale: 1.5, roughness: .85 }); })());
    for (let x = -W / 2 + .45; x < W / 2; x += .9) for (let z = -D / 2 + .45; z < D / 2; z += .9) {
      const d = Math.min(...cl.map(c => Math.hypot(x - c[0], (z - c[1]) * 1.3)));
      if (d < 2.7) { const lv = d < 1.0 ? 1.9 : d < 1.9 ? 1.2 : .6; if (Rr() < .9) cols.push({ x, y: -.3, z, w: .48, h: lv + .3, d: .48, ry: 0 }); }
      else if (Math.abs(z) < .9) setts.push({ x, y: -.1, z, w: .8, h: .2, d: .8, ry: 0 });
      else if (Rr() < .55) bush(g, x + (Rr() - .5) * .4, .2, z + (Rr() - .5) * .4, .3 + Rr() * .3, pick(Rr, [0x6b7442, 0x7d7a4a, 0x8a7448, 0x9a8f63])); }   // 기둥 둘레 식재
    inst(g, unitBox, setts, M.granite, false); inst(g, unitBox, cols, warm);
    LOG.push(`${name}: 바닥돌 ${setts.length} + 기둥 ${cols.length}`);
  }
  pillarField('C-12 극복의 시대 · 북', 24.0, 139.2, 17, 20.9, 7.5, 12);
  pillarField('C-12 극복의 시대 · 남', 18.5, 127.5, 50, 16, 5.8, 112);   // 구글 위성 1212: 옛 자리(21.7,112.8)는 번영의 시대 아래 팔 둔덕 위 — 숲 속 밝은 회색 띠(12–27, 120–136)로 옮김(추정)

  // C-13 한강의 기적 (사진): 긴 축을 따라 층층이 낮아지는 검은 돌 물길, 양옆 밝은 콘크리트 판 광장, 줄기 가는 나무 화단, 끝에 검은 돌 비석
  { const g = frame('C-13 한강의 기적', 46.5, 131.2, 107, 23, { pc: .5, flat: [22.5, 9] }), Rr = rng(13), L = 44, D = 17;   // 구글 위성: 가운데 검은 물길 선 (53,110)→(40,152), 양옆 밝은 판·화단 사다리꼴, 폭 ~18 m
    plinth(g, rectPts(L, D), .1, [M.concLight, M.conc]);
    [[-19.5, -7.6, .45], [-6.4, 6.4, .25], [7.6, 17.8, .05]].forEach(([x0, x1, dy]) => { const cx = (x0 + x1) / 2, l = x1 - x0;
      add(g, box(l, .2 + dy, 2.2, cx, .1, 0), M.blackStone); add(g, box(l - .3, .02, 1.6, cx, .26 + dy, 0), M.water, false);
      for (const s of [-1, 1]) add(g, box(l, .08, .3, cx, .3 + dy, s * .95), M.blackStone); });
    add(g, box(1.0, 3.3, .5, 19.3, .1, 0), M.blackStone);
    for (const s of [-1, 1]) for (const [x0, x1] of [[-19, -12], [-5, 2], [8.5, 15.5]]) { const cx = (x0 + x1) / 2 + (s > 0 ? 1.5 : 0), w = x1 - x0, cz = s * 5.4;
      add(g, box(w, .25, 2.6, cx, .1, cz), M.mulch, false);
      for (let k = 0; k < 6; k++) { const q = local(g, cx - w / 2 + (k + .5) * w / 6 + (Rr() - .5) * .5, cz + (Rr() - .5) * 1.2); EXTRA_TREES.push({ x: q[0], z: q[1], k: 5, s: .26 + Rr() * .06 }); }   // 줄기 가는 나무: 막대+공 대신 실제 나무 모델(곧은 줄기)
      for (let k = 0; k < 14; k++) bush(g, cx + (Rr() - .5) * w, .4, cz + s * (1.6 + Rr() * .4), .35 + Rr() * .2, pick(Rr, [0x3f6b2c, 0x4d7a33])); }
    LOG.push('C-13 한강의 기적: 3단 물길 + 검은 비석 + 가는 나무 화단 6');
  }

  // C-4 깨달음 (사진): 가운데 흰 노출 콘크리트 정자 — 네 변이 오목한 판 지붕, 가운데 작은 원 구멍, 네 끝에 돌덩이 쌓은 네모 기둥,
  // 지붕 오목한 곳 아래 둥근 꽃밭, 기둥 사이 거울 벽, 바닥 가운데 흰 대리석 원판. 양옆 지도 흰 띠(35 m)는 등나무 퍼걸러 (사진 왼쪽 등나무 꽃)
  // 영상 yF0HgPz4l_Y(깨달음 편) 확인: 밖은 7×7 m 짙은 회색 쇄석 노출(워시드) 콘크리트 상자(높이 ~4 m, 변 가운데 출입구), 안쪽 벽은 전부 거울 →
  //   속에 네 변이 오목한 흰 판 지붕(기둥 위)·둥근 꽃밭이 끝없이 비침. 앞 광장은 막돌 판석 길, 둘레에 사람 키 넘는 선돌(입석) 여럿
  { const g = frame('C-4 깨달음', -27.5, 128.3, 79, 9,   /* 1214 구글 위성: 상자 윗면 흰 테두리 중심 (-27.5,128.3), 한 변 7.1 m */ { pc: .5, flat: [7.7, 7.7] }), Rr = rng(4), S2 = 3.1, B = 3.5, WH = 3.25, wt = .35;   /* 1214 사용자 영상(깨달음 레퍼런스.mp4 6:44·10:44): 벽 폭 : 높이 ≈ 2.2 → 높이 약 3.2 m */
    plinth(g, rectPts(9, 9), .12, [M.concLight, M.conc]);   // 영상: 상자 둘레 약 0.9 m 얇은 밝은 콘크리트 테   // 위성: 밝은 테두리 약 10 m(15 m 포장은 과했음)
    /* SPACE 2026.7 '대웅전'(s3915): 재활용 노출 골재 콘크리트 모놀리스, 겉면은 커다란 벽돌 줄눈 패턴(스케치 s3915_04·05: 한 단 ≈ 0.58 m, 7단), 밝은 베이지(사진 s3915_02 뒤 상자) */
    /* 1214 영상 8:20–10:00(손 대고 찍은 근접): 굵은 쇄석(검회·황갈·흰 돌 1–2 cm) 노출 콘크리트, 회베이지. 줄눈은 깊고 어두움, 한 단 ≈ 0.55 m, 블록 길이 ≈ 1.45 m(엇갈림) */
    const bigBrick = (() => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 486; const x = cv.getContext('2d'), Rb = rng(415); x.fillStyle = '#b8b0a3'; x.fillRect(0, 0, 640, 486);   /* 1214 ksheet3(452–596s 근접): 회베이지 바탕에 검회·흰·황갈·녹슨 갈 쇄석, 줄눈은 가늘고 얕음 */
      for (let k = 0; k < 26000; k++) { const v = Rb(), c = v < .34 ? [226, 222, 212] : v < .55 ? [58, 58, 60] : v < .72 ? [164, 146, 120] : v < .76 ? [138, 104, 82] : [118, 114, 108], j = (Rb() - .5) * 30; x.fillStyle = `rgb(${c[0] + j | 0},${c[1] + j | 0},${c[2] + j | 0})`; x.beginPath(); x.ellipse(Rb() * 640, Rb() * 486, .8 + Rb() * 2.4, .6 + Rb() * 1.8, Rb() * 3, 0, TAU); x.fill(); }
      x.fillStyle = 'rgba(58,52,44,.72)'; for (const yy of [0, 243]) x.fillRect(0, yy, 640, 4); x.fillRect(0, 0, 4, 243); x.fillRect(320, 243, 4, 243);
      x.fillStyle = 'rgba(255,250,240,.25)'; for (const yy of [4, 247]) x.fillRect(0, yy, 640, 3);   // 줄눈 아랫단 모서리 빛
      const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.45, 1 / 1.1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
    const agg = std({ map: bigBrick, bumpMap: bigBrick, bumpScale: 3, color: 0xe4e0d8, roughness: .97, emissive: 0x6e6a62,   /* 1214 검토7·ksheet0 86s: 흰·검정 점박이 회색 화강 블록, 갈색기 빼기 */ emissiveMap: bigBrick, emissiveIntensity: 1 });   // 영상: 그늘 면도 중간 회색으로 읽힘(쇄석 반사)
    // 상자 벽: 변마다 가운데 1.2 m 출입구, 바깥 쇄석·안쪽 거울
    for (let sd = 0; sd < 4; sd++) { const a = sd * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
      for (const sg of [-1, 1]) { const x0 = sg * .5, x1 = sg * (B + wt), mx = (x0 + x1) / 2, w = Math.abs(x1 - x0), z = -B - wt / 2;
        const wall = add(g, box(w, WH, wt, 0, .12, 0), agg); wall.position.set(mx * c - z * sn, 0, mx * sn + z * c); wall.rotation.y = -a;
        const zi = -B + .02, mm = add(g, box(w - .2, WH - .3, .04, 0, .2, 0), M.mirror); mm.position.set(mx * c - zi * sn, 0, mx * sn + zi * c); mm.rotation.y = -a; }
      const zl = -B - wt / 2, lin = add(g, box(1.0, WH - 2.75, wt, 0, .12 + 2.75, 0), agg);   // 영상 5:56: 문은 좁고 높음(≈ 1.0 × 2.75 m) lin.position.set(-zl * sn, 0, zl * c); lin.rotation.y = -a;
      const zd = -B + .01; for (const sg of [-1, 1]) { const xs = sg * .52, jm = add(g, box(.04, 2.7, wt - .04, 0, .14, 0), M.mirror); jm.position.set(xs * c - zd * sn, 0, xs * sn + zd * c); jm.rotation.y = -a; } }
    // 속(SPACE '원형 개구부 네 개로 조각난 슬래브', 사진 s3915_01·03): 벽 안을 꽉 채운 노출 콘크리트 판에 사분면마다 큰 원 구멍(두꺼운 테) + 가운데 작은 원,
    //   가는 원기둥이 구멍 사이, 구멍 아래마다 둥근 꽃 카펫. 거울 벽이 판 위로 솟아 구멍 속에 X 자로 비침
    const slabM = std({ color: 0xcfc9bf, roughness: .75, emissive: 0x57524b })   /* 영상: 판 밑면은 결 없는 매끈한 중간 회색 */, HC = 1.9, HR = 1.58;   /* 1214 영상 1:35–2:35 올려다본 장면: 사분면 구멍이 벽에 거의 닿을 만큼 큼, 남은 판은 가운데 십자 띠(허리 ≈ 0.6 m)뿐. 가운데는 구멍이 아니라 작은 매입등 */   /* 영상 1:38·7:56: 구멍이 커서 이웃 구멍 사이 판이 잘록(≈ 0.6 m) */
    add(g, prism(rectPts(2 * B, 2 * B), 2.45, 3.0, [...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => arcPts(HR, 0, TAU, 48).slice(0, -1).map(q => [q[0] + sx * HC, q[1] + sz * HC]).reverse())]), [slabM, std({ color: 0xe9e5dc, roughness: .6 })]);   // 영상 2:32: 구멍 테는 밝은 콘크리트(하늘의 X 는 판 위로 솟은 거울 벽이 비춘 것)
    add(g, new THREE.CylinderGeometry(.13, .13, .02, 24).translate(0, 2.44, 0), std({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: .6 }), false);   // 가운데 매입등
    for (const [x, z] of [[.7, 3.05], [-.7, 3.05], [.7, -3.05], [-.7, -3.05], [3.05, .7], [3.05, -.7], [-3.05, .7], [-3.05, -.7]]) add(g, box(.32, 2.33, .32, x, .12, z), slabM);   // 영상 2:14·3:08: 네모 기둥, 문 양옆(구멍 사이 판 아래)
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const p = [sx * HC, sz * HC];
      add(g, prism(arcPts(1.75, 0, TAU, 40).slice(0, -1).map(q => [q[0] + p[0], q[1] + p[1]]), -1, .15), [M.mulch, M.mulch], false);   /* ksheet1 182–212s: 꽃밭은 바닥과 거의 같은 높이, 구멍만큼 넓게 */
      bed(g, p[0], p[1], 0, 1.7, .15, Rr, [0xf5f3ef, 0xf5f3ef, 0xc8303a, 0xe9c6d6, 0x6b8c3e, 0x5d7a3a], 4.5);
      for (let k = 0; k < 14; k++) { const a = Rr() * TAU, r = Math.sqrt(Rr()) * 1.45; bush(g, p[0] + Math.cos(a) * r, .25, p[1] + Math.sin(a) * r, .26 + Rr() * .16, pick(Rr, GREENS)); }
      for (let k = 0; k < 20; k++) { const a = Rr() * TAU, r = .3 + Math.sqrt(Rr()) * 1.35, w = local(g, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); MOUND_TUFTS.push({ x: w[0], y: g.position.y + .15, z: w[1], t: 0, rgb: Rr() < .5 ? '#7d8a4c' : '#9aa060', s: 1.3 + Rr() * .5 }); } }   /* 1214 ksheet3 458–470s: 구멍 아래 꽃밭은 무릎~허리 높이로 넘칠 만큼 빽빽(흰 구절초·그라스) */   // 영상: 구멍 아래 둥근 꽃밭(흰 꽃·붉은 꽃·잎 무성), 바닥은 십자로 남은 매끈한 콘크리트
    add(g, new THREE.CylinderGeometry(.45, .45, .03, 48).translate(0, .135, 0), M.mirror); for (const r of [0, Math.PI / 2]) add(g, box(2 * B, .006, .02, 0, .125, 0), M.blackMat, false).rotation.y = r;   // 영상 2:38: 가운데 스테인리스 원판 + 십자 줄눈
    // 영상 1:14·8:02: 마사토 마당에 막돌 판석 길(폭 ≈ 1.6 m)이 문마다 상자 테에서 바깥으로 이어짐 — 불규칙 다각형 판석 + 틈
    { const tones = [0xb9b5ac, 0xa7a39a, 0xc7c2b7].map(c => std({ color: c, roughness: .95, map: T.gravel || T.conc, bumpMap: T.conc, bumpScale: 2 })), fm = std({ color: 0xa99d88, roughness: 1 })   /* 영상 8:02: 줄눈은 모르타르가 아닌 마사토 */, Rf = rng(416), parts = [[], [], []], mort = [];
      /* 1214 막돌 판석: 띠 안에 지터 격자 씨앗 → 보로노이 칸(반평면 자르기) → 칸마다 2.5 cm 안으로 줄여 줄눈. 크기 0.3–0.7 m 섞임 */
      const clip = (poly, nx, nz, d) => { const out = []; for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length], da = A[0] * nx + A[1] * nz - d, db = B[0] * nx + B[1] * nz - d; if (da <= 0) out.push(A); if (da * db < 0) { const t = da / (da - db); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } } return out; };
      for (let sd = 0; sd < 4; sd++) { const a = sd * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a), W2 = .85, z0 = -4.55, z1 = -9.3, seeds = [];
        mort.push(prism(rectPts(2 * W2, z0 - z1).map(([x, z]) => [x, z + (z0 + z1) / 2]).map(([x, z]) => [x * c - z * sn, x * sn + z * c]), .02, .085));   // 줄눈 바닥(회색 모르타르)
        for (let z = z0 - .2; z > z1; z -= .46) for (let x = -W2 + .2 + (Math.round(z / .46) % 2 ? .23 : 0); x < W2; x += .5) seeds.push([x + (Rf() - .5) * .3, z + (Rf() - .5) * .26]);
        seeds.forEach((s0, si) => { let poly = [[-W2, z0], [W2, z0], [W2, z1], [-W2, z1]];
          seeds.forEach((s1, sj) => { if (si === sj || Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) > 1.4) return; const nx = s1[0] - s0[0], nz = s1[1] - s0[1]; poly = clip(poly, nx, nz, (nx * (s0[0] + s1[0]) + nz * (s0[1] + s1[1])) / 2); });
          if (poly.length < 3) return; const cx = poly.reduce((q, v) => q + v[0], 0) / poly.length, cz = poly.reduce((q, v) => q + v[1], 0) / poly.length;
          const pts = poly.map(([x, z]) => { const d = Math.hypot(x - cx, z - cz) || 1, k = Math.max(0, 1 - .045 / d); return [cx + (x - cx) * k, cz + (z - cz) * k]; }).map(([x, z]) => [x * c - z * sn, x * sn + z * c]);
          parts[Math.floor(Rf() * 3)].push(prism(pts, .06, .105 + Rf() * .025)); }); }
      parts.forEach((ps, k) => ps.length && add(g, mergeGeometries(ps.map(q => q.index ? q.toNonIndexed() : q)), tones[k], false)); add(g, mergeGeometries(mort.map(q => q.index ? q.toNonIndexed() : q)), fm, false); }
    // 선돌: 상자 앞(서쪽 입구 쪽)과 광장 둘레, 높이 2.4–3.6 m
    const menG = (() => { const gg = new THREE.BoxGeometry(1, 1, 1, 3, 6, 2), P = gg.attributes.position, Rm = rng(404); for (let i = 0; i < P.count; i++) { const y = P.getY(i), t = 1 - Math.max(0, y) * .55; P.setX(i, P.getX(i) * t + (Rm() - .5) * .07); P.setZ(i, P.getZ(i) * t + (Rm() - .5) * .07); if (y > .49) P.setY(i, y - Math.abs(P.getX(i)) * .4); } const U = gg.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, U.getY(i) * 3.2);   /* 1214: 키 3.5배로 늘린 인스턴스라 결이 세로 줄무늬(나무처럼) → v 를 늘려 결 비율 맞춤 */ gg.computeVertexNormals(); return gg; })(), men = [];
    for (const [x, z, h] of [[-6.4, -2.2, 4.2], [-6.8, 2.6, 3.4], [-5.2, 6.2, 3.8], [5.8, -5.6, 3.3], [6.3, 4.4, 4.4], [-2.4, -6.6, 3.6]]   /* ksheet2 314–338s: 선돌이 벽(3.25 m)보다 높음 */) men.push({ x, y: .12 + h / 2 - .1, z, w: 1.0 + Rr() * .35, h, d: .62 + Rr() * .2, ry: Rr() * TAU });
    const menT = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'), Rb = rng(4061); x.fillStyle = '#b6a693'; x.fillRect(0, 0, 512, 512);   /* ksheet2 314–338s: 거친 황갈 화강 선돌 — 잔 결 + 큰 얼룩, 줄눈 없음 */
      for (let k = 0; k < 40; k++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); const c = Rb() < .5 ? '150,132,112' : '200,188,170'; g.addColorStop(0, `rgba(${c},.35)`); g.addColorStop(1, `rgba(${c},0)`); x.save(); x.translate(Rb() * 512, Rb() * 512); x.scale(30 + Rb() * 90, 30 + Rb() * 90); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
      for (let k = 0; k < 30000; k++) { const v = Rb(), c = v < .45 ? [214, 204, 188] : v < .7 ? [120, 108, 96] : v < .85 ? [90, 84, 80] : [176, 150, 126]; x.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${.25 + Rb() * .35})`; x.fillRect(Rb() * 512, Rb() * 512, 1 + Rb() * 2, 1 + Rb() * 2); }
      const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
    const menM = std({ map: menT, bumpMap: menT, bumpScale: 4, color: 0xeee8e0, roughness: .95, envMapIntensity: .55 });   /* 근접: 쇄석(T.agg)은 벽과 같은 점박이, 장대석은 줄눈 → 전용 화강 결 */   /* 1214 투어 c4: dryStone 결이 세로로 늘어나 나무처럼 보임 → 화강석 결 */
    tintInst(inst(g, menG, men.filter((_, i) => i % 2), menM), 405, [.95, .84, .75], .1); tintInst(inst(g, menG, men.filter((_, i) => !(i % 2)), menM), 406, [.86, .84, .8], .12);   /* ksheet0 38–62s: 회색(검은 얼룩) 선돌과 황갈 선돌이 섞임 */   /* 1214 ksheet2(314–338s): 선돌은 분홍빛 도는 황갈 화강석, 두툼함 */   /* 1214 투어 c4: 그늘에서 짙은 갈색 기둥처럼 보임 → 밝게 */
    if (paint) paint(gg => { if (gg.__conc) return; gg.fillStyle = '#00ff00'; gg.beginPath(); gg.ellipse(g.position.x, g.position.z, 12.5, 12.5, 0, 0, TAU); gg.fill(); gg.beginPath(); [[-39, 114], [-21, 112], [-19, 152], [-35, 152]].forEach((p, i) => i ? gg.lineTo(p[0], p[1]) : gg.moveTo(p[0], p[1])); gg.closePath(); gg.fill(); });   /* 위성 cmp_c4: 마사 띠가 등나무 두 줄 사이로 z 152 까지 */
    NOFILL.push(arcPts(11.5, 0, TAU, 32).slice(0, -1).map(q => [q[0] + g.position.x, q[1] + g.position.z]));   /* ksheet2: 광장 마사는 맨바닥(풀포기 없음) */   /* 1214 ksheet2·위성: 상자 둘레는 잔디가 아닌 분홍빛 마사 광장 */
    function pergola(cx, cz, deg, len, sh) { const p = frame('C-4 깨달음 · 등나무', cx, cz, deg, 0), posts = [], wist = []; if (level) level({ x: cx + Math.cos(deg * Math.PI / 180) * sh, z: cz + Math.sin(deg * Math.PI / 180) * sh, ang: deg * Math.PI / 180, hw: 2.4, hd: len / 2, y: p.position.y, f: 4 });
      paintPoly(p, rectPts(3.2, len).map(q => [q[0] + sh, q[1]]));
      /* 1214 검토5·ksheet0 32s·ksheet1 272s: 퍼걸러 밑 길 = 길을 가로질러 놓은 연회색 화강석 장대석(폭 0.3 m, 길이 1.2–1.8 m), 한 줄에 두 장 엇갈림 */
      { const bars = []; for (let i = 0; i < 9; i++) { const x = sh - 1.35 + .15 + i * .3; let z = -len / 2 + .1 - Rr() * 1.5; while (z < len / 2) { const L2 = 1.5 + Rr() * 1, z0 = Math.max(z, -len / 2 + .1), z1 = Math.min(z + L2, len / 2 - .1); if (z1 - z0 > .3) { bars.push({ x, y: .02, z: (z0 + z1) / 2, w: .28, h: .1, d: z1 - z0 - .03, ry: (Rr() - .5) * .01 }); } z += L2; }   /* 1214 투어(wc): 퍼걸러 끝 낮은 땅 위로 판이 떠 보임 → 판 양끝 지형 중 낮은 쪽에 맞춤 */ }   /* 검토6(ksheet0 32s·ksheet2 398–416s): 판석은 길 방향으로 길게(1.5–2.5 m × 0.3 m) 엇갈림 */
        const barIM = tintInst(inst(p, new THREE.BoxGeometry(1, 1, 1), bars, std({ map: T.conc, color: 0xd8d3c8, roughness: .85 })), 520, [.86, .84, .8], .06);
        POST.push(() => { const m4 = new THREE.Matrix4(), lo = bars.map(b => Math.min(...[-.5, 0, .5].map(t => { const w = local(p, b.x, b.z + t * b.d); return heightAt(w[0], w[1]) - p.position.y; })));
          let cP = Infinity, cN = -Infinity; bars.forEach((b, i) => { if (lo[i] >= -.12) return; if (b.z > 0) cP = Math.min(cP, b.z - b.d / 2); else cN = Math.max(cN, b.z + b.d / 2); });
          bars.forEach((b, i) => { if (b.z + b.d / 2 > cP || b.z - b.d / 2 < cN) { barIM.getMatrixAt(i, m4); m4.elements[13] = -50; barIM.setMatrixAt(i, m4); } }); barIM.instanceMatrix.needsUpdate = true; barIM.computeBoundingSphere(); });   /* 1214 투어(wc): 화장실 파기(나중 단계) 위로 판 끝이 떠 보임 → 지형 확정 뒤 땅이 꺼지는 곳에서 한 줄로 끊음 */
        for (let z = -len / 2; z <= len / 2; z += 1.5) { const w = local(p, sh, z); CLEAR.push({ x: w[0], z: w[1], r: 1.5 }); NOTREE.push({ x: w[0], z: w[1], r: 1.8 }); }
        /* ksheet2 410–416s: 길 옆 긴 화강석 보 의자(약 3 × 0.45 × 0.45 m), 길과 사이에 자갈 틈 */
        const bn = []; for (const z of [-len * .3, len * .05, len * .35]) bn.push({ x: sh + (z > 0 ? 1.52 : -1.52), y: .22, z, w: .42, h: .45, d: 2.8 + Rr() * .6, ry: (Rr() - .5) * .04 }); tintInst(inst(p, new THREE.BoxGeometry(1, 1, 1), bn, std({ map: T.conc, color: 0xd8d3c8, roughness: .85 })), 521, [.84, .82, .78], .05); }   /* 영상: 퍼걸러 밑 길에는 관목 없음 */
      for (let z = -len / 2 + .6; z <= len / 2; z += 2.6) for (const x of [sh - 1.9, sh + 1.9]) { posts.push({ x, y: 0, z, w: .14, h: 2.9, d: .14 }); if (Rr() < 0) bush(p, sh + (x - sh) * Rr() * 1.1, 3.1 + Rr() * .2, z + Rr() * 2.6, .55 + Rr() * .3, pick(Rr, [0x5b7d34, 0x6b8c3e, 0x4f6f2c]));
        for (let k = 0; k < 16; k++) wist.push({ x: sh + (x - sh) * Rr() * 1.05, y: 2.95 + Rr() * .15, z: z + Rr() * 2.6, w: .035 + Rr() * .015, h: .16 + Rr() * .14, d: .035, ry: Rr() * TAU, c: pick(Rr, [0x6f7a46, 0x7d844e, 0x626c3e]) }); }   /* 1214 ksheet0·2(가을 영상): 보라 꽃송이 없음 → 늘어진 초록 꼬투리 */
      // 영상 4:00·7:10: 등나무 퍼걸러 기둥은 흰 원기둥, 위는 덩굴이 빽빽
      const pc2 = new THREE.CylinderGeometry(.5, .5, 1, 16).translate(0, .5, 0), pcol = std({ map: T.conc, color: 0xc9c2b4, roughness: .85 });   /* 1214 영상 4:30–7:10: 기둥은 흰색이 아니라 회베이지 콘크리트 원기둥(밑동 흰 테), 위는 보 대신 가는 철봉 격자 */
      inst(p, pc2, posts.map(q => ({ ...q, w: .3, d: .3 })), pcol); inst(p, pc2, posts.map(q => ({ ...q, h: .1, w: .42, d: .42 })), M.white);
      for (const x of [sh - 1.9, sh + 1.9]) add(p, box(.05, .05, len, x, 2.92, 0), M.steelBlack); for (let xx = -2.1; xx <= 2.11; xx += .35) add(p, box(.018, .018, len + .6, sh + xx, 3.0, 0), M.steelBlack, false);
      for (let z = -len / 2 + .6; z <= len / 2; z += .65) add(p, box(4.5, .02, .02, sh, 2.98, z), M.steelBlack, false);
      // 드론 점검: 공 덤불이 꽃양배추처럼 보여 → 퍼걸러 위를 덮는 울퉁불퉁한 덩굴 판(가장자리는 늘어짐)
      const vineHoles = L => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const q = c.getContext('2d'), Rh = rng(77 + Math.round(L)); q.fillStyle = '#fff'; q.fillRect(0, 0, 128, 512);
        for (let k = 0; k < 900; k++) { const x = Rh() * 128, y = Rh() * 512, r = 1 + Rh() * 2.6; q.fillStyle = `rgba(0,0,0,${.35 + Rh() * .65})`; q.beginPath(); q.ellipse(x, y, r * (1 + Rh()), r, Rh() * 3, 0, TAU); q.fill(); }
        for (let k = 0; k < 2; k++) q.fillRect(k ? 122 : 0, 0, 6, 512);   // 가장자리 들쭉날쭉
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; };   /* 드론 점검: 덩굴판 한 장 → 틈 사이로 보와 바닥이 비침 */
      { const leafRep = T.leaf.clone(); leafRep.wrapS = leafRep.wrapT = THREE.RepeatWrapping; leafRep.repeat.set(3, len * .6); leafRep.needsUpdate = true; const pg = new THREE.PlaneGeometry(4.9, len + .6, 14, Math.ceil(len * 2)); pg.rotateX(-Math.PI / 2); const pp = pg.attributes.position;
        for (let k = 0; k < pp.count; k++) { const x = pp.getX(k), z = pp.getZ(k), e = Math.max(0, Math.abs(x) - 1.9); pp.setY(k, 3.5 + .2 * Math.sin(x * 2.1 + z * 1.3) * Math.cos(z * 1.7) + .1 * Math.sin(z * 5 + x * 4) + .06 * Math.sin(z * 13 + x * 9) - e * e * 1.4); }
        { const cl = []; for (let k = 0; k < pp.count; k++) { const x = pp.getX(k), z = pp.getZ(k), n = .5 + .5 * Math.sin(x * 1.7 + z * .9) * Math.cos(z * 1.3 - x), v = .7 + .5 * n; cl.push(v * .95, v, v * .85); } pg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); }   /* 잎 덩어리 명암 얼룩 */
        pg.computeVertexNormals(); const vm = add(p, pg, std({ map: leafRep, bumpMap: leafRep, bumpScale: 3, color: 0x34501f, roughness: .95, side: THREE.DoubleSide, vertexColors: true, alphaMap: vineHoles(len), alphaTest: .5, emissive: 0x2a3a16, emissiveMap: leafRep })   /* ksheet0 26–32s: 아래서 보면 햇빛 비친 초록 잎(검은 판 아님) */, true); vm.position.x = sh;
        const lv = []; for (let k = 0; k < 0; k++) { const x = (Rr() - .5) * 4.6, z = (Rr() - .5) * len, e = Math.max(0, Math.abs(x) - 1.9), sc = .14 + Rr() * .16; lv.push({ x: sh + x, y: 3.36 + .12 * Math.sin(x * 3.1 + z * 1.7) * Math.cos(z * 2.3) - e * e * 1.4 + sc * .3, z, w: sc * 1.3, h: sc * .7, d: sc * 1.3, ry: Rr() * TAU }); }
        if (lv.length) tintInst(inst(p, bushGeo, lv, std({ color: 0xffffff, roughness: .95 })), 4400, [.27, .36, .18], .25); }   /* 덩이는 연잎처럼 보여 끔(0개) */   // 위에서 보면 납작한 초록 판 → 잎 덩이 울퉁불퉁
      /* 등나무 꽃: 아래로 늘어진 송이(거꾸로 선 원뿔) */
      { const cg2 = new THREE.SphereGeometry(1, 6, 8).scale(1, .5, 1).translate(0, -.5, 0); cg2.attributes.position.array.forEach((v, i, A) => { if (i % 3 === 1) { const t = Math.min(1, Math.max(0, -v)); A[i - 1] *= 1 - t * .8; A[i + 1] *= 1 - t * .8; } }); cg2.computeVertexNormals();   /* 위 넓고 아래 뾰족한 송이 */ const im = inst(p, cg2, wist, std({ color: 0xffffff, roughness: .8 })); const c = new THREE.Color(); wist.forEach((q, i) => im.setColorAt(i, c.set(q.c))); im.instanceColor.needsUpdate = true; } }
    pergola(-34.9, 137.3, 170, 40, 3.2); pergola(-20.1, 134.8, 171, 40, -3.2);   // 위성: 두 줄 모두 약 40 m
    LOG.push('C-4 깨달음(대웅전): 7×7 m 베이지 노출 골재 큰 벽돌 줄눈 상자(안쪽 거울) + 원 구멍 4 판 지붕·원기둥·둥근 꽃밭 4 + 선돌 6 + 등나무 퍼걸러 2줄 (영상 확인)');
  }

  // C-5 자유 (SPACE + 사진): 노란 석회암 마당. 큰 네모를 T자 돌 12개가, 작은 네모를 4개가 두름. T는 받침이 전체 높이의 1/3, 가로대는 양쪽 3:1로 내밀고 45° 돌린 거울 연마 돌
  let JAYU_Y = null;   /* 화장실 지붕을 자유 마당 높이에 맞추려고 */
  { const g = frame('C-5 자유', -24.9, 91.0, 127, 12, { pc: .5, flat: [11.6, 11.8] }), Rr = rng(5);
    JAYU_Y = g.position.y;
    paintPoly(g, rectPts(22, 22.5));
    // 영상 6tCE8CgVPD8 10:03–10:24: 가운데는 밝은 회색 쇄석 콘크리트 판(큰 줄눈 격자), 둘레 화단(돌·풀) 위에 짙은 돌 받침 + 면을 깎은 스테인리스 막대
    const lime = std({ color: 0x45464a, roughness: .7 }), limeP = std({ color: 0xd8dade, roughness: .12, metalness: .92, flatShading: true, envMapIntensity: 1.3 });
    const pave = std({ map: T.agg, color: 0xf2f0ea, roughness: .9 }); add(g, box(17.6, .1, 17.6, 0, -.02, 0), pave, false);   // 위성: 판 한 변 ~18 m, 십자 줄눈 하나(4칸) + 가장자리 띠
    add(g, box(17.6, .02, .08, 0, .08, 0), M.blackMat, false); add(g, box(.08, .02, 17.6, 0, .08, 0), M.blackMat, false);
    for (const sg of [-1, 1]) { add(g, box(17.6, .02, .06, 0, .08, sg * 7.9), M.blackMat, false); add(g, box(.06, .02, 17.6, sg * 7.9, .08, 0), M.blackMat, false); }
    const bg = new THREE.CylinderGeometry(1, 1, 1, 6, 1); bg.rotateZ(Math.PI / 2); bg.computeVertexNormals();
    const TB = (x, z, ry, L = 4.2, G = g) => { const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry; G.add(p); add(p, box(.7, .8, .7, 0, 0, 0), lime); const b = add(p, bg, limeP); b.scale.set(L, .58, .62); b.position.y = .8 + .5;   /* 영상 t603: 굵은 육각 단면(≈1.1 m) */
      for (let u = -L / 2 + .55; u < L / 2 - .3; u += .55) { const sm = add(p, new THREE.CylinderGeometry(1, 1, .02, 6).rotateZ(Math.PI / 2), M.blackMat, false); sm.scale.set(1, .585, .625); sm.position.set(u, .8 + .5, 0); } };   // 판 이음 줄
    const rk = []; for (let i = 0; i < 70; i++) { const x = (Rr() - .5) * 21.5, z = (Rr() - .5) * 21.5; if (Math.abs(x) < 8 && Math.abs(z) < 8) continue; rk.push({ x, y: .05, z, w: .3 + Rr() * .5, h: .2 + Rr() * .3, d: .3 + Rr() * .4, ry: Rr() * TAU }); }
    tintInst(inst(g, rockGeo(rng(55), 1, .6), rk, dryStone), 56, [.5, .48, .44], .2);
    // 큰 네모(한 변 17 m) 둘레 12 = 변마다 3
    for (let side = 0; side < 4; side++) for (const t of [-5.4, 0, 5.4]) { const a = side * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a), x = c * 8.5 - sn * t, z = sn * 8.5 + c * t; if (Math.abs(z) < 1.3 && Math.abs(x) < 9) { TB(x, z + (z >= 0 ? 1.6 : -1.6), a + Math.PI / 2); continue; } TB(x, z, a + Math.PI / 2); }
    /* 사용자 1213 '자유 큰거 있지 작은 것도': 작은 네모는 큰 네모 안 귀퉁이가 아니라 서쪽 ~30 m 따로(구글 위성 1212: 중심 (-55.3, 94.6), 같은 방향, 판 ~5.5 m, 변마다 T 하나) */
    { const g3 = frame('C-5 자유 · 작은 네모', -55.3, 94.6, 127, 6, { pc: .5, flat: [5.2, 5.2] }), R3 = rng(51);
      paintPoly(g3, rectPts(9.5, 9.5));
      add(g3, box(5.6, .1, 5.6, 0, -.02, 0), pave, false); add(g3, box(5.6, .02, .06, 0, .08, 0), M.blackMat, false); add(g3, box(.06, .02, 5.6, 0, .08, 0), M.blackMat, false);
      for (let side = 0; side < 4; side++) { const a = side * Math.PI / 2; TB(Math.cos(a) * 3.6, Math.sin(a) * 3.6, a + Math.PI / 2, 3.4, g3); }
      const rk3 = []; for (let i = 0; i < 22; i++) { const x = (R3() - .5) * 9, z = (R3() - .5) * 9; if (Math.abs(x) < 3 && Math.abs(z) < 3) continue; rk3.push({ x, y: .05, z, w: .3 + R3() * .4, h: .2 + R3() * .25, d: .3 + R3() * .3, ry: R3() * TAU }); }
      tintInst(inst(g3, rockGeo(rng(57), 1, .6), rk3, dryStone), 58, [.5, .48, .44], .2);
      for (let i = 0; i < 50; i++) { const x = (R3() - .5) * 9, z = (R3() - .5) * 9; if (Math.abs(x) < 3 && Math.abs(z) < 3) continue; bush(g3, x, .05, z, .15 + R3() * .25, pick(R3, [0x6f8a3a, 0xc9b23c, 0x8a2f3a, 0x7d9a48, 0xa7b86a])); } }
    for (let i = 0; i < 140; i++) { const x = (Rr() - .5) * 21, z = (Rr() - .5) * 21; if (Math.abs(x) < 7.9 && Math.abs(z) < 7.9) continue; bush(g, x, .05, z, .15 + Rr() * .3, pick(Rr, [0x6f8a3a, 0xc9b23c, 0x8a2f3a, 0x7d9a48, 0xa7b86a])); }
    LOG.push('C-5 자유: 짙은 돌 받침 + 면 깎은 스테인리스 막대 T 12 + 4, 가운데 쇄석 콘크리트 판, 둘레 돌·풀 화단 (영상 확인)');
  }

  // C-14 번영의 시대: 지도 흰 덩어리 = 볼록한 잔디 둔덕, 작은 원 = 보라·초록 둥근 화단
  { const c = [28, 104], Rr = rng(14), g = frame('C-14 번영의 시대', c[0], c[1], 0, 0);
    // 구글 위성 1212에서 그대로 따 옴: 가운데 갈고리(소용돌이) + 굽은 팔 6 + 작은 둥근 화단 7 (월드 좌표, 폭 m)
    const ARMS = [[2.6, [[19, 92.5], [18.7, 96], [19.5, 100], [21, 103], [23.5, 104.6], [26, 103.6], [26.6, 101.2], [25.2, 99.6], [23.4, 100.4]]],
      [2.8, [[16, 107.5], [20, 110], [24.5, 111.5], [28.6, 112]]], [2.2, [[37.5, 103.5], [40, 106.5], [41.5, 110], [41.5, 113.5]]],
      [2.2, [[30.5, 118.5], [33.5, 116.5], [35.5, 113.5], [36, 110]]], [2.2, [[24.5, 97], [27, 93.5], [31, 90.5]]],
      [2.4, [[33, 96.5], [37, 94], [41, 93.5], [44, 94.5]]], [2, [[35, 99.5], [39, 100.5], [42.5, 103]]]];
    const BEDS = [[13.5, 95], [11.5, 97.5], [15, 101.5], [28.5, 98], [32.5, 99], [35, 102], [34.5, 106.5]];
    const turfDull = std({ map: M.grass.map, normalMap: M.grass.normalMap, color: 0x76764c, roughness: .95 });   // 위성: 둔덕은 칙칙한 올리브 잔디(형광 연두 아님)
    let nm = 0, nb = 0; const MOUNDS = [];
    for (const [w, P0] of ARMS) { const P = P0.map(q => [q[0] - c[0], q[1] - c[1]]);
      /* 1214 검토(위성 s_w): 굵기가 고른 관이 아니라 쉼표 꼴 — 끝(머리) 쪽이 넓고(×1.7) 시작(꼬리) 쪽으로 가늘어짐(×0.45). dist = 그 자리 반폭으로 나눈 거리 */
      const segL = []; let cum = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); segL.push([cum, l]); cum += l; }
      const dist = (x, z) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))), u = (segL[i][0] + segL[i][1] * t) / cum, hw = w / 2 * (.45 + 1.25 * u * u); d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) / hw); } return d * w / 2; };
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; P.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }); x0 -= w * 1.8; x1 += w * 1.8; z0 -= w * 1.8; z1 += w * 1.8;
      const st = .35, nx = Math.ceil((x1 - x0) / st) + 1, nz = Math.ceil((z1 - z0) / st) + 1, H = w * .45, pos = [], idx = [], inside = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * st, z = z0 + j * st, d = dist(x, z), k = Math.max(0, 1 - d / (w / 2)); inside.push(k > 0); pos.push(x, heightAt(x + c[0], z + c[1]) - g.position.y - .05 + H * Math.sin(Math.min(1, k * 1.3) * Math.PI / 2), z); }
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1; if (inside[a] || inside[b] || inside[cc] || inside[d]) idx.push(a, cc, b, b, cc, d); }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals(); add(g, mg, turfDull); nm++;
      { const Rm = rng(600 + nm); for (let k = 0; k < inside.length; k++) if (inside[k] && Rm() < .2) MOUND_TUFTS.push({ x: pos[k * 3] + c[0] + (Rm() - .5) * .3, y: pos[k * 3 + 1] + g.position.y, z: pos[k * 3 + 2] + c[1] + (Rm() - .5) * .3, t: 0, c: 3 + (Rm() < .5 ? 0 : 2) }); }
      const e = P[P.length - 1]; for (let k = 0; k < 5; k++) bush(g, e[0] + (Rr() - .5) * w * .6, heightAt(e[0] + c[0], e[1] + c[1]) - g.position.y + H * .7, e[1] + (Rr() - .5) * w * .6, .5 + Rr() * .3, pick(Rr, [0x2f4a26, 0x3b5a2c]));   // 위성: 팔 끝마다 짙은 관목 덩이
      let L = 0; for (let i = 0; i < P.length - 1; i++) L += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      const m = P[Math.floor(P.length / 2)]; MOUNDS.push({ cx: m[0], cz: m[1], top: heightAt(m[0] + c[0], m[1] + c[1]) - g.position.y + H, A: L * w, w });
    }
    for (const [bx, bz] of BEDS) { const cx = bx - c[0], cz = bz - c[1], r = 1.05, base = heightAt(bx, bz) - g.position.y; add(g, prism(arcPts(r, 0, TAU, 40).slice(0, -1).map(q => [q[0] + cx, q[1] + cz]), base - 2, base + .12), [M.mulch, M.mulch], false);
      const col = nb % 3 === 0 ? [0x6a5a8c, 0x5e5280, 0x75688f] : [0x55703a, 0x617a42, 0x4c6534];   /* 보라를 가라앉힘 */ for (let k = 0; k < r * r * 9; k++) { const a = Rr() * TAU, rr = Math.sqrt(Rr()) * r; flower(g, cx + rr * Math.cos(a), base + .3, cz + rr * Math.sin(a), .16 + Rr() * .08, pick(Rr, col)); } nb++; }
    // 한국경제(2026.5): 언덕에 풀·꽃으로 태극기 건곤감리 4괘 — 큰 둔덕 넷 위에 짙은 관목 띠 3줄(끊긴 줄=음효)
    { const TRI = [[1, 1, 1], [0, 0, 0], [0, 1, 0], [1, 0, 1]], dark = std({ color: 0x3e5a2e, roughness: .95 }), bars = [];   // 검은 줄로 보이던 것 → 짙은 관목 녹색
      const ms = [...MOUNDS].sort((a, b) => b.A - a.A).slice(0, 4); let gx = 0, gz = 0; ms.forEach(m => { gx += m.cx; gz += m.cz; }); gx /= ms.length || 1; gz /= ms.length || 1;
      ms.forEach((m, k) => { const ang = Math.atan2(m.cz - gz, m.cx - gx), L = Math.min(3.2, m.w * .55), c = Math.cos(ang), sn = Math.sin(ang);
        TRI[k].forEach((solid, r) => { const off = (r - 1) * .75; for (const part of solid ? [[0, L]] : [[-L / 2 + L * .21, L * .42], [L / 2 - L * .21, L * .42]]) { const along = solid ? 0 : part[0], len = part[1];
          bars.push({ x: m.cx + c * off - sn * along, y: m.top - .35, z: m.cz + sn * off + c * along, w: .45, h: .5, d: len, ry: -ang }); } }); });
      { const Rb = rng(5151); for (const b of bars) { const n = Math.max(2, Math.round(b.d / .32)); for (let i = 0; i < n; i++) { const t = (i / (n - 1) - .5) * b.d; bush(g, b.x + t * Math.sin(b.ry), b.y + .3, b.z + t * Math.cos(b.ry), .2 + Rb() * .06, pick(Rb, [0x34492a, 0x3c5230, 0x2f4226])); } } } }   /* 드론 점검: 장난감 블록 → 회양목 줄(괘 막대) */
    LOG.push(`C-14 번영의 시대: 굽은 잔디 둔덕 ${nm}(가운데 소용돌이) + 둥근 화단 ${nb} (구글 위성에서 따 옴)`);
  }

  // 위버하우스: 35×37 m. 유리 1층 위로 두꺼운 청회색 슬래브(캔틸레버), 기둥 5개씩, 슬래브 위로 솟은 굴뚝 같은 벽기둥들. 앞마당 돌 포장
  { const g = frame('Überhaus 위버하우스', -4.0, -2.5, 89, 22, { pc: .6, flat: [19.6, 19.6] }), Rr = rng(15);

    /* 1214 사용자 '유리·콘크리트 결도 사진처럼'(정면 사진 확대): 기둥·탑 = 세이지 녹색에 가는 가로 송판 결 + 거친 결,
       판 테두리 띠 = 세로 판 자국에 짙은 녹회 세로 얼룩(빗물 흘러내린 자국), 판 밑면 = 결 없이 밝은 회녹. 유리 = 하늘이 비치는 청회 */
    const ubTex = (w, h, draw, mx, my) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h, rng(1517)); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / mx, 1 / my); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const ubHt = ubTex(512, 512, (x, w, h, Rb) => { x.fillStyle = '#7d8d74'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(50,64,50,${.02 + Rb() * .05})`;   /* 1214 옥상 렌더: 짙은 네모 얼룩이 체크무늬로 보임 → 영상처럼 고른 연녹 */ x.fillRect(Rb() * w, Rb() * h, 40 + Rb() * 200, 10 + Rb() * 60); }
      for (let y = 0; y < h; y += 2) { const v = (Rb() - .5) * 26 + Math.sin(y * .7) * 4; x.fillStyle = `rgba(${v > 0 ? '235,240,225' : '30,40,30'},${Math.abs(v) / 160})`; x.fillRect(0, y, w, 2); }
      for (let y = 0; y < h; y += 72 + Rb() * 26) { x.fillStyle = 'rgba(30,40,32,.62)'; x.fillRect(0, y, w, 3.5); for (let X = 0; X < w; X += 20 + Rb() * 60) { x.fillStyle = `rgba(28,38,30,${.25 + Rb() * .4})`; x.fillRect(X, y - 2 - Rb() * 4, 12 + Rb() * 70, 2 + Rb() * 3); } x.fillStyle = 'rgba(225,232,215,.3)'; x.fillRect(0, y + 3.5, w, 2); }   /* 1214 영상 ub01490: 송판 한 장 ≈ 25–30 cm, 판 사이 깊고 들쭉날쭉한 홈 */
      for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${Rb() < .5 ? '50,62,50' : '200,210,190'},${.03 + Rb() * .06})`; x.fillRect(Rb() * w, Rb() * h, 8 + Rb() * 90, 1 + Rb() * 4); }
      for (let i = 0; i < 5000; i++) { const c = Rb() < .5 ? 60 : 190; x.fillStyle = `rgba(${c},${c + 8},${c - 4},.25)`; x.fillRect(Rb() * w, Rb() * h, 1, 1); } }, 1.6, 1.6);
    const ubVt = ubTex(1024, 256, (x, w, h, Rb) => { x.fillStyle = '#8c9a80'; x.fillRect(0, 0, w, h);
      for (let X = 0; X < w; X += 9 + Rb() * 8) { x.fillStyle = `rgba(${Rb() < .5 ? '40,50,40' : '230,236,220'},${Rb() * .12})`; x.fillRect(X, 0, 9 + Rb() * 8, h); x.fillStyle = 'rgba(35,45,35,.3)'; x.fillRect(X, 0, 1, h); }
      for (let i = 0; i < 70; i++) { const X = Rb() * w, y0 = Rb() * h * .5, L = h * (.25 + Rb() * .7), ww = 6 + Rb() * 26; const gr = x.createLinearGradient(0, y0, 0, y0 + L); gr.addColorStop(0, `rgba(58,72,60,${.1 + Rb() * .16})`); gr.addColorStop(.7, `rgba(58,72,60,${.06 + Rb() * .08})`);   /* 1214 SPACE s3912·ub09410: 띠 얼룩은 옅음 */ gr.addColorStop(1, 'rgba(58,72,60,0)'); x.fillStyle = gr; x.fillRect(X, y0, ww, L); }
      for (let i = 0; i < 4000; i++) { const c = Rb() < .5 ? 70 : 200; x.fillStyle = `rgba(${c},${c + 8},${c - 4},.22)`; x.fillRect(Rb() * w, Rb() * h, 1, 1); } }, 6, 2.2);
    const ubH = std({ map: ubHt, bumpMap: ubHt, bumpScale: 2.2, color: 0xf2f4f0, roughness: .92, envMapIntensity: .5 }), ubV = std({ map: ubVt, bumpMap: ubVt, bumpScale: 1.2, roughness: .92, envMapIntensity: .5 }),
      ubU = std({ color: 0x737d6c, roughness: .9, emissive: 0x141912, envMapIntensity: .12 }),   /* 1214 영상 ubsheet2 5줄: 그늘 밑면이 하얗게 뜸 → 회녹 한 단 어둡게 */
      ubG = std({ color: 0x6d8494, metalness: .72, roughness: .04, envMapIntensity: 1.2 });
    /* 1214 사용자 영상(위버하우스 레퍼런스.mp4): 옥상 바닥 = 흰 바탕에 검정·회색·녹회 조각이 박힌 테라조, 천창 = 지름 ≈ 2 m 둥근 유리에 굵은 검은 테,
       계단 = 옥상에 둥근 구멍(검은 둥근 난간) + 회색 나선 계단이 아래까지, 탑 = 옥상 높이에 녹색 문·검은 승강기 문, 건물 밑 = 잡석·판석·자갈 바위 정원(기둥 밑 조명) */
    const ubTz = ubTex(512, 512, (x, w, h, Rb) => { x.fillStyle = '#b9b8b1'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const r = 1 + Rb() * Rb() * 7, q = Rb(); x.fillStyle = q < .45 ? '#2b2d2c' : q < .7 ? '#7d817c' : q < .85 ? '#6f8a7c' : '#f4f3ef'; x.beginPath(); const cx = Rb() * w, cy = Rb() * h, n = 4 + (Rb() * 3 | 0); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + Rb() * .6, rr = r * (.6 + Rb() * .6); x.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); } x.fill(); } }, 1.6, 1.6);
    const ubTzM = std({ map: ubTz, color: 0xa4a39d, roughness: .45, envMapIntensity: .6 }), ubWood = std({ color: 0x5a3a26, roughness: .7 }), ubDoor = std({ color: 0x6f9a83, roughness: .6 });
    const SX = 7.9, SZ = -7.7, SR = 1.7, stairHole = () => arcPts(SR, 0, TAU, 48).slice(0, -1).map(q => [q[0] + SX, q[1] + SZ]);
    /* 1214 사용자 사진(남쪽 잔디에서 올려다본 정면): 건물 밑단까지 잔디가 완만히 올라옴. 3D 는 기단 끝에서 6 m 를 5 m 안에 떨어지는 절벽 → 남쪽만 국지 성토로 완만하게 */
    if (level) { const y0 = g.position.y; for (let k = 0; k < 8; k++) level({ x: -4.0, z: -2.5 + 24 + 4 * k, ang: 0, hw: 26, hd: 2, y: y0 - .4 - 1.1 * k, f: k ? 4 : 2.5 }); }   // 4 m 마다 1.1 m 내려가는 완만한 잔디 비탈(1:3.6)
    add(g, prism(rectPts(38.5, 38.5), -1, .06), [M.grass, M.grass], false);   // 1214: 아래층은 포장이 아닌 들풀 정원   // 영상: 회색 돌 포장(흰색 아님)   // 구글 위성(완공 후): 옥상 판 36.5×35.5 m, 중심 (-5.3,-2.5)에서 기울어 보인 만큼 보정
    /* 1214 사용자 '위버하우스 더 커야' → SPACE 사진(s3912_01 정면·05 아래·06 항공)과 비교: 평면(36 m)은 위성과 맞고, 높이·덩어리가 모자람.
       SPACE 본문: 세 층 — 아래층(열린 기둥 사이·비탈 따라 지붕 덮인 원형극장), 두꺼운 플랫폼 아래 '부유하는' 중간층(대각선 반대편 두 모서리가 열린 테라스),
       위층(방향 없는 판 + 10 m 독립 기둥). 사진 비례(옥상 위 기둥 10 m 기준): 옥상 판 위면 ≈ 땅 위 10 m, 판 두께 ≈ 2.2 m, 기둥 폭 ≈ 3 m 직사각 */
    const YS = 4.4, YP = 8.3, YD = 10.2;   // 1214 정면 사진: 판 두께 ≈ 1.9 m (아래 기둥 8 m 대비)   // 중간층 바닥 · 플랫폼 아랫면 · 옥상 데크
    /* 1214 사용자 사진(아래층 안쪽): 맨 아래는 유리 방이 아니라 비탈 정원 — 가는 회색 원기둥이 떠 있는 둥근 중간층을 받치고,
       그 둘레를 밝은 회색 둥근 통로(바깥쪽에 촘촘한 철망 펜스)가 감쌈. 아래는 단풍·억새·들꽃이 섞인 자연풍 식재와 큰 바위 */
    const rC = std({ color: 0x77786f, roughness: .8 }), rS = std({ color: 0xb9b8ae, roughness: .85, emissive: 0x24241f });
    // 2층(사용자 1214 '원통 아니야 2층'): 네모 유리 방(정면 사진: 기둥 칸마다 유리) — 바닥 판은 모서리가 둥근 26 m 판, 판 끝 바깥쪽에 촘촘한 철망 펜스
    { const rr = (W, R) => { const pts = [], h = W / 2 - R; for (const [cx2, cz2, a0] of [[h, h, 0], [-h, h, Math.PI / 2], [-h, -h, Math.PI], [h, -h, 3 * Math.PI / 2]]) for (let k = 0; k <= 10; k++) { const a = a0 + k / 10 * Math.PI / 2; pts.push([cx2 + R * Math.cos(a), cz2 + R * Math.sin(a)]); } return pts; };
      add(g, prism(rr(26, 5), YS - .05, YS + .5, [stairHole()]), [rS, rS]);
      add(g, box(22.9, .04, 22.9, 0, YP - .06, 0), ubWood, false);   // 영상: 2층 카페 천장은 짙은 갈색 나무
      /* 1214 사용자 '위버하우스 안에 카페' + 영상 ub06650–07010(카페 안): 2층(4.9–8.2 m) 통유리 방. 속이 찬 거울 상자 → 들여다보이는 유리벽 + 실내.
         바닥 짙은 나무, 천장 = 가운데 짙은 호두색 나무 루버(가운데 선에서 만나는 빗살) + 둘레 2 m 녹회 송판 콘크리트 띠·깊은 보, 천창 구멍마다 밝은 원,
         황동 샹들리에(유리 공 전구), 짙은 나무 탁자·살등받이 의자 줄, 탑 벽면에 격자 유리 진열장·황동 벽등, 흰 꽃가지 꽂은 큰 검은 항아리. 출입: 서쪽 다리 쪽 유리문(z 5.8–8.2) */
      const CF = YS + .5, CH = YP - .06 - CF, DOOR = [5.8, 8.2], glassC = std({ color: 0x9fb2bd, metalness: .35, roughness: .05, transparent: true, opacity: .32, envMapIntensity: 1.3, side: THREE.DoubleSide });
      const cafeFloor = std({ color: 0x3c3a37, roughness: .75, envMapIntensity: .15 })   /* 1214 검토4(ub06650): 바닥 짙은 회색 */, walnut = std({ color: 0x4a2b1d, roughness: .6 }), brass = std({ color: 0xb08a4a, metalness: .85, roughness: .3 }), bulb = std({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.6, roughness: .3 });
      add(g, box(22.9, .03, 22.9, 0, CF, 0), cafeFloor, false);
      for (const [x, z, w, d] of [[0, 11.5, 23, .03], [0, -11.5, 23, .03], [11.5, 0, .03, 23]]) add(g, box(w, CH, d, x, CF, z), glassC, false);
      for (const [z0, z1] of [[-11.5, DOOR[0]], [DOOR[1], 11.5]]) add(g, box(.03, CH, z1 - z0, -11.5, CF, (z0 + z1) / 2), glassC, false);
      add(g, box(.12, .1, DOOR[1] - DOOR[0], -11.5, CF + 2.4, (DOOR[0] + DOOR[1]) / 2), M.steelBlack, false); add(g, box(.03, CH - 2.5, DOOR[1] - DOOR[0], -11.5, CF + 2.5, (DOOR[0] + DOOR[1]) / 2), glassC, false);   // 문 위 인방 + 유리
      for (let k = -11.5; k <= 11.51; k += 2.3) for (const [x, z, w, d] of [[k, 11.5, .1, .1], [k, -11.5, .1, .1], [11.5, k, .1, .1], [-11.5, k, .1, .1]]) { if (x === -11.5 && z > DOOR[0] - .2 && z < DOOR[1] + .2) continue; add(g, box(w, CH, d, x, CF, z), M.steelBlack, false); }
      for (const [x, z, w, d] of [[0, 11.5, 23, .06], [0, -11.5, 23, .06], [11.5, 0, .06, 23], [-11.5, 0, .06, 23]]) add(g, box(w, .06, d, x, CF + .42, z), M.steelBlack, false);   // 영상: 바닥 위 0.4 m 가로 살
      { const sl = cnv(512, 512, (x, w, h) => { x.fillStyle = '#3e2418'; x.fillRect(0, 0, w, h); const R3 = rng(611); for (let y = 0; y < h; y += 16) { x.fillStyle = `hsl(${16 + R3() * 8},${38 + R3() * 12}%,${20 + R3() * 10}%)`; x.fillRect(0, y + 1, w, 14); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, y, w, 1.5); for (let k = 0; k < 6; k++) { x.fillStyle = 'rgba(255,220,180,.05)'; x.fillRect(R3() * w, y + 2 + R3() * 10, 30 + R3() * 120, 1); } } });
        for (const s2 of [-1, 1]) { const t = texOf(sl, 2, 2, 8); t.rotation = s2 * Math.PI / 4; t.center.set(.5, .5); const m = add(g, box(7.4, .03, 14.8, s2 * 3.7, CF + CH - .35, 0), std({ map: t, roughness: .7 }), false); }   // 가운데 빗살 나무 천장(가운데 선에서 만남)
        const band = std({ map: T.conc, color: 0xa3a89e, roughness: .9, envMapIntensity: .35 });   /* 1214 영상 ub06650: 실내 콘크리트는 청록 아닌 회녹 */
        for (const [x, z, w, d] of [[0, 9.9, 23, 3.2], [0, -9.9, 23, 3.2], [9.6, 0, 3.8, 16.6], [-9.6, 0, 3.8, 16.6]]) add(g, box(w, .45, d, x, CF + CH - .45, z), band, false);   // 둘레 낮은 콘크리트 띠(천장 높이 ≈ 2.9 m)
        for (const x of [-4.1, 4.1]) add(g, box(.6, .7, 16.6, x, CF + CH - .7, 0), band, false); }   // 탑을 잇는 깊은 보
      for (const [x, z] of [[0, 0], [-9, 9], [0, -9], [9, 0], [-9, 0], [9, 9], [-9, -9]]) { const d = add(g, new THREE.CircleGeometry(1.0, 40).rotateX(Math.PI / 2), std({ color: 0xe8f2ff, emissive: 0xcfe2ff, emissiveIntensity: 1.1 }), false); d.position.set(x, CF + CH - .37, z); }   // 천창 빛 원
      const towers = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) towers.push([-12.3 + i * 8.2, -12.3 + j * 8.2]);
      { const skin = std({ map: T.conc, color: 0xb2b5ac, roughness: .88, envMapIntensity: .35 }); for (const [tx, tz] of towers) if (Math.abs(tx) < 5 && Math.abs(tz) < 5) add(g, box(2.44, CH - .02, 2.94, tx, CF + .01, tz), skin, false); }   /* 1214 영상 ub06650: 카페 안 탑 벽은 밝은 회색 송판 콘크리트(바깥 청록 줄무늬 아님) — 안쪽 네 탑만 실내 높이에 얇은 겉면 */
      const free = (x, z, r) => towers.every(([tx, tz]) => Math.abs(x - tx) > 1.2 + r || Math.abs(z - tz) > 1.45 + r) && Math.hypot(x - SX, z - SZ) > SR + r + .4 && !(x < -9 && z > DOOR[0] - 1.5 && z < DOOR[1] + 1.5) && Math.abs(x) < 10.9 - r && Math.abs(z) < 10.9 - r;
      // 샹들리에: 황동 대 + 고리 + 유리 공 5
      const globes = [], rods = [];
      for (const [x, z] of [[-6.5, -4], [0, -4.2], [-6.5, 4], [0, 4.2], [6.5, 4], [-1.5, 8.5], [6, 8.5], [-6, -8.5]]) { if (!free(x, z, 0)) continue; rods.push({ x, y: CF + CH - 1.25, z, w: .02, h: .9, d: .02 }); const r = add(g, new THREE.TorusGeometry(.28, .015, 6, 24).rotateX(Math.PI / 2), brass, false); r.position.set(x, CF + CH - 1.25, z);
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; globes.push({ x: x + Math.cos(a) * .28, y: CF + CH - 1.2, z: z + Math.sin(a) * .28, w: .13, h: .13, d: .13 }); } }
      inst(g, unitBox, rods, brass, false); inst(g, new THREE.SphereGeometry(.5, 12, 8), globes, bulb, false);
      // 탁자·의자: 유리벽 따라 줄지어(짙은 나무 1.6×0.8, 살등받이 의자 4)
      const tops = [], legs = [], seats = [], backs = [], slats = [];
      const table = (x, z, ry) => { const c = Math.cos(ry), s3 = Math.sin(ry), R = (u, v) => [x + u * c - v * s3, z + u * s3 + v * c];
        tops.push({ x, y: CF + .72, z, w: 1.6, h: .05, d: .8, ry }); for (const [u, v] of [[-.7, -.32], [.7, -.32], [-.7, .32], [.7, .32]]) { const q = R(u, v); legs.push({ x: q[0], y: CF, z: q[1], w: .06, h: .72, d: .06 }); }
        for (const [u, v, f] of [[-.4, -.7, 1], [.4, -.7, 1], [-.4, .7, -1], [.4, .7, -1]]) { const q = R(u, v), qb = R(u, v - f * .22); seats.push({ x: q[0], y: CF + .44, z: q[1], w: .44, h: .05, d: .42, ry }); backs.push({ x: qb[0], y: CF + .49, z: qb[1], w: .44, h: .05, d: .04, ry });
          for (const du of [-.16, -.05, .05, .16]) { const qs = R(u + du, v - f * .22); slats.push({ x: qs[0], y: CF + .5, z: qs[1], w: .03, h: .42, d: .03, ry }); } for (const [a2, b2] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) { const ql = R(u + a2, v + b2); legs.push({ x: ql[0], y: CF, z: ql[1], w: .035, h: .44, d: .035 }); } } };
      for (let t = -9; t <= 9; t += 3.6) for (const [x, z, ry] of [[t, 9.2, 0], [t, -9.2, 0], [9.2, t, Math.PI / 2], [-9.2, t, Math.PI / 2], [t, 1.2, 0]]) if (free(x, z, .9)) table(x, z, ry);
      inst(g, unitBox, tops, walnut); inst(g, unitBox, legs, walnut, false); inst(g, unitBox, seats, walnut, false); inst(g, unitBox, backs, walnut, false); inst(g, unitBox, slats, walnut, false);
      // 안쪽 탑 네 개의 벽: 격자 유리 진열장 + 황동 벽등
      const cab = [], latt = [], shelfL = [], sconce = [], sglobe = [];
      for (const [tx, tz] of towers) { if (Math.abs(tx) > 5 || Math.abs(tz) > 5) continue; for (const s2 of [-1, 1]) { const x = tx + s2 * 1.42, z = tz;
          cab.push({ x, y: CF, z, w: .4, h: 2.4, d: .9 }); shelfL.push({ x: x + s2 * .21, y: CF + .1, z, w: .01, h: 2.2, d: .8 });
          for (let k = 1; k < 5; k++) latt.push({ x: x + s2 * .215, y: CF + .1, z: z - .4 + k * .16, w: .015, h: 2.2, d: .02 }); for (let k = 1; k < 7; k++) latt.push({ x: x + s2 * .215, y: CF + .1 + k * .31, z, w: .015, h: .02, d: .8 });
          const zz = tz + 1.1; sconce.push({ x: tx + s2 * 1.24, y: CF + 2.2, z: zz, w: .08, h: .25, d: .08 }); sglobe.push({ x: tx + s2 * 1.32, y: CF + 2.4, z: zz, w: .16, h: .16, d: .16 }); } }
      inst(g, unitBox, cab, walnut); inst(g, unitBox, shelfL, std({ color: 0xffe2b0, emissive: 0x6a4a20, roughness: .6 }), false); inst(g, unitBox, latt, walnut, false); inst(g, unitBox, sconce, brass, false); inst(g, new THREE.SphereGeometry(.5, 12, 8), sglobe, bulb, false);
      // 카운터(영상엔 안 보임 — 승강기 탑 곁 낮은 짙은 나무 단으로만) + 흰 꽃가지 항아리
      add(g, box(3.2, .95, .7, -7.6, CF, -6.2), walnut); add(g, box(3.3, .05, .8, -7.6, CF + .95, -6.2), std({ color: 0x2a1c14, roughness: .35 }), false);
      { const vx = 2.4, vz = -1.9, v = add(g, new THREE.SphereGeometry(.38, 20, 14).scale(1, 1.25, 1), std({ color: 0x1e1c1a, roughness: .25, metalness: .1 })); v.position.set(vx, CF + .48, vz);
        const R4 = rng(612), br = [], fl2 = []; for (let k = 0; k < 9; k++) { const a = R4() * TAU, tilt = .3 + R4() * .5, L = .8 + R4() * .9, ex = vx + Math.cos(a) * Math.sin(tilt) * L, ey = CF + .9 + Math.cos(tilt) * L, ez = vz + Math.sin(a) * Math.sin(tilt) * L;
          const a0 = new THREE.Vector3(vx, CF + .85, vz), b0 = new THREE.Vector3(ex, ey, ez); br.push({ x: (vx + ex) / 2, y: (CF + .85 + ey) / 2, z: (vz + ez) / 2, w: .015, h: a0.distanceTo(b0), d: .015, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b0.clone().sub(a0).normalize()) });
          for (let m = 0; m < 6; m++) { const t2 = .45 + m * .1; fl2.push({ x: vx + (ex - vx) * t2 + (R4() - .5) * .12, y: CF + .85 + (ey - CF - .85) * t2 + (R4() - .5) * .1, z: vz + (ez - vz) * t2 + (R4() - .5) * .12, w: .09, h: .09, d: .09 }); } }
        inst(g, new THREE.CylinderGeometry(1, 1, 1, 5), br, std({ color: 0x3a2a20 }), false); inst(g, new THREE.SphereGeometry(.5, 8, 6), fl2, std({ color: 0xf4f0ea, emissive: 0x302c28, roughness: .8 }), false); }
      { const pl = new THREE.PointLight(0xffd6a0, 40, 18, 2); pl.position.set(-3, CF + CH - 1.4, 0); g.add(pl); const pl2 = new THREE.PointLight(0xffd6a0, 32, 16, 2); pl2.position.set(5, CF + CH - 1.4, 6); g.add(pl2); }
      const fp = rr(25.8, 4.9), posts = []; let per = 0;
      /* 1214 걷기 점검: 2층 발코니 난간이 카페 유리문 앞(다리 카페 갈래 도착점)을 막고 있었음 → 서쪽 면 z DOOR±0.1 만큼 난간·유리판을 끊음 */
      const DZ = [DOOR[0] - .1, DOOR[1] + .1], seg = []; fp.forEach((q, k) => { const n = fp[(k + 1) % fp.length];
        if (q[0] < -12.5 && n[0] < -12.5 && Math.min(q[1], n[1]) < DZ[1] && Math.max(q[1], n[1]) > DZ[0]) { const dz = n[1] - q[1], ta = (DZ[0] - q[1]) / dz, tb = (DZ[1] - q[1]) / dz, t0 = Math.max(0, Math.min(ta, tb)), t1 = Math.min(1, Math.max(ta, tb)), ip = t => [q[0] + (n[0] - q[0]) * t, q[1] + dz * t]; if (t0 > .001) seg.push([q, ip(t0)]); if (t1 < .999) seg.push([ip(t1), n]); }
        else seg.push([q, n]); });
      seg.forEach(sg => { sg.push(Math.hypot(sg[1][0] - sg[0][0], sg[1][1] - sg[0][1])); per += sg[2]; barrier(g, [sg[0], sg[1]].map(q => [q[0], YS + .5, q[1]]), 1.3); });
      seg.forEach(([q, n, L2]) => { const m = add(g, box(L2, 1.25, .02, 0, 0, 0), std({ color: 0x1d1f1e, transparent: true, opacity: .55, roughness: .7, side: THREE.DoubleSide }), false); m.position.set((q[0] + n[0]) / 2, YS + .5, (q[1] + n[1]) / 2); m.rotation.y = -Math.atan2(n[1] - q[1], n[0] - q[0]);
        const r2 = add(g, box(L2, .05, .05, 0, 0, 0), M.steelBlack, false); r2.position.set((q[0] + n[0]) / 2, YS + 1.75, (q[1] + n[1]) / 2); r2.rotation.y = m.rotation.y; posts.push({ x: q[0], y: YS + .5, z: q[1], w: .05, h: 1.3, d: .05 }); });
      inst(g, unitBox, posts, M.steelBlack); }
    /* 위버하우스로 가는 다리(사용자 1214: 둥글게 휘고 가는 원기둥이 받치는 것은 다리) — 북서쪽 언덕(땅 ≈ +3.5 m)에서 원호를 그리며 2층 바닥으로 들어옴.
       밝은 회색 판(폭 2.4 m) + 바깥쪽 촘촘한 철망 펜스 + 안쪽 가는 난간, 아래는 지름 0.6 m 회색 원기둥 */
    /* 1214 사용자 '올라가는 다리 두 갈래 — 옥상 직행 + 밑에 카페' · '겹치면 사람이 어떻게 가냐' · '계단처럼 말고, 펜스는 옥상 펜스와 같게, 옥상 펜스와 이어지게'(영상 확인):
       언덕 줄기(r 14) → 넓은 갈림 참 → 안쪽 갈래(r 14)는 2층 카페, 바깥 갈래(r 16.6)는 매끈한 경사로 옥상 판 끝까지 오르고, 난간은 옥상 위로 이어져 둥근 펜스 출입구에 붙음.
       판 = 이음매 없는 밝은 회색 콘크리트 띠(폭 2.4 m), 난간 = 옥상과 같은 검은 세로살(0.13 m 간격) + 굵은 손잡이 + 가는 가로대 */
    { const C = [-26, 12], RB = 14, RO = RB + 2.6, HW = 1.2, DG = Math.PI / 180, a0 = -21 * DG, a1 = -149 * DG, cg = new THREE.CylinderGeometry(.3, .3, 1, 20).translate(0, .5, 0), cs = [], posts = [];
      const gy = (x, z) => { const c = Math.cos(-g.rotation.y), s = Math.sin(-g.rotation.y); return heightAt(g.position.x + x * c - z * s, g.position.z + x * s + z * c) - g.position.y; };
      const at = (a, r) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
      const yEnd = gy(...at(a1, RB)) + .15, yCafe = a => { const t = (a - a0) / (a1 - a0); return (YS + .5) + (yEnd - (YS + .5)) * Math.max(0, (t - .15) / .85) ** 1.2; };
      const sm = u => u * u * (3 - 2 * u), aT = -134 * DG, aF = -126 * DG, yL = yCafe((aT + aF) / 2);
      // 난간 한 줄: 점 [x, y(발), z] 목록을 따라 세로살 + 손잡이·가로대
      const rail = P => { let acc = 0; for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], L = Math.hypot(q[0] - p[0], q[2] - p[2]); while (acc < L) { const u = acc / L; posts.push({ x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, z: p[2] + (q[2] - p[2]) * u, w: .025, h: 1.1, d: .025 }); acc += .13; } acc -= L; }
        for (const [dy, rt] of [[1.1, .035], [1.0, .015], [.1, .015]]) add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1] + dy, p[2]))), P.length * 3, rt, 5), M.steelBlack, false); barrier(g, P); };
      // 다리 판: 원호(중심 C) 따라 이음매 없는 띠
      const deck = (A, Bn, Rr2, Y, N, rails = [1, 1]) => { const pos = [], E = []; for (let k = 0; k <= N; k++) { const t = k / N, a = A + (Bn - A) * t, r = Rr2, y = Y(t), o = at(a, r + HW), i2 = at(a, r - HW); E.push({ a, r, y, o, i: i2 }); }
        const V = (p, y) => [p[0], y, p[1]];
        for (let k = 0; k < N; k++) { const e = E[k], f = E[k + 1], q = (A2, B2, C2, D2) => pos.push(...A2, ...B2, ...C2, ...A2, ...C2, ...D2);
          q(V(e.i, e.y), V(f.i, f.y), V(f.o, f.y), V(e.o, e.y)); q(V(e.o, e.y - .35), V(f.o, f.y - .35), V(f.i, f.y - .35), V(e.i, e.y - .35));
          q(V(e.o, e.y), V(f.o, f.y), V(f.o, f.y - .35), V(e.o, e.y - .35)); q(V(e.i, e.y - .35), V(f.i, f.y - .35), V(f.i, f.y), V(e.i, e.y));
          if (k % 4 === 2) { const c2 = at(e.a, e.r), gh = gy(c2[0], c2[1]); if (e.y - .35 - gh > .6) cs.push({ x: c2[0], y: gh - .3, z: c2[1], w: 1, h: e.y - .35 - gh + .3, d: 1 }); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); const m = add(g, geo, std({ color: 0x9d9c95, roughness: .85, side: THREE.DoubleSide }));
        if (rails[0]) rail(E.map(e => { const p = at(e.a, e.r + HW - .05); return [p[0], e.y, p[1]]; })); if (rails[1]) rail(E.map(e => { const p = at(e.a, e.r - HW + .05); return [p[0], e.y, p[1]]; })); return m; };
      deck(a1, aT, RB, t => yCafe(a1 + (aT - a1) * t), 10);                                                    // 언덕 줄기
      { const m = add(g, sector(RB - HW, RO + HW, aT, aF, yL - .35, yL), [std({ color: 0x9d9c95, roughness: .85 }), std({ color: 0x9d9c95, roughness: .85 })]); m.position.set(C[0], 0, C[1]);   // 갈림 참(난간: 바깥 둘레·안쪽 둘레·언덕 쪽 넓은 부분)
        const arcR = (r, b0, b1) => { const o = []; for (let k = 0; k <= 8; k++) { const p = at(b0 + (b1 - b0) * k / 8, r); o.push([p[0], yL, p[1]]); } return o; };
        rail(arcR(RO + HW - .05, aT, aF)); rail(arcR(RB - HW + .05, aT, aF)); { const p0 = at(aT, RB + HW - .05), p1 = at(aT, RO + HW - .05); rail([[p0[0], yL, p0[1]], [p1[0], yL, p1[1]]]); }
        const c2 = at((aT + aF) / 2, (RB + RO) / 2), gh = gy(c2[0], c2[1]); if (yL - .35 - gh > .6) cs.push({ x: c2[0], y: gh - .3, z: c2[1], w: 1, h: yL - .35 - gh + .3, d: 1 }); }
      deck(aF, a0, RB, t => yCafe(aF + (a0 - aF) * t), 34);                                                    // 카페(2층)행
      const ar = -Math.acos(8 / RO);                                                                          // 옥상 판 서쪽 끝(지역 x = -18)
      deck(aF, ar, RO, t => yCafe(aF) + (YD + .04 - yCafe(aF)) * sm(t), 30);                                 // 옥상행: 매끈한 경사
      // 옥상 위: 다리 양쪽 난간이 그대로 이어져 둥근 펜스(r 15.1)에 닿음
      for (const off of [HW - .05, -HW + .05]) { const o = []; for (let a = ar; a < 0; a += .01) { const p = at(a, RO + off); o.push([p[0], YD + .04, p[1]]); if (Math.hypot(p[0], p[1]) <= 15.1) break; } rail(o); }
      inst(g, cg, cs, rC); inst(g, unitBox, posts, M.steelBlack); }
    // 아래 정원: 단풍 덤불·억새·들꽃 무리 + 큰 바위(사진처럼 비탈에 자연스럽게)
    // 영상: 건물 밑은 들꽃이 아니라 잡석·판석 바위 정원(회색 자갈 바닥, 사이사이 마른 풀), 기둥 밑에 위로 비추는 조명
    /* 1214 위성 cmp_ub·ubsheet2 6줄·SPACE s3912: 건물 둘레 약 30 m 는 나무 없이 마른 화단·잔디 + 둥근 길(나무는 북쪽 숲 띠와 서쪽 끝만) */
    NOTREE.push({ x: -4, z: -6, r: 32 });   /* 월드 좌표(건물 박스 중심 (-4,-11) 기준) */
    add(g, prism(rectPts(33, 33), .06, .09), [std({ map: T.conc, bumpMap: T.conc, bumpScale: 2, color: 0x8a8884, roughness: 1 }), rS], false);   /* 1214 검토5: 둥근 조약돌 무늬 → 깬돌 사이 회색 자갈 바닥 */
    /* 1214 검토5·ubsheet2 3–4줄: 둥근 돌 → 주먹~머리만 한 모난 회색 깬돌이 빽빽(사이사이 흰 판석). 12면체(평면 음영)를 납작·길쭉하게 흔들어 깔기 */
    { const sm = [], sg = new THREE.DodecahedronGeometry(1, 0); for (let k = 0; k < 26000; k++) { const x = (Rr() - .5) * 32, z = (Rr() - .5) * 32, sz = .06 + Rr() * Rr() * .22;   /* 1214 검토7·ubsheet0 1줄4: 가까이서 덩어리가 큼 → 주먹만 하게, 더 촘촘히 */ if (Math.abs(((x + 12.3) % 8.2 + 8.2) % 8.2 - 0) < 1.5 && Math.abs(((z + 12.3) % 8.2 + 8.2) % 8.2) < 1.7) continue; sm.push({ x, y: .07, z, w: sz * (1 + Rr() * .7), h: sz * (.45 + Rr() * .35), d: sz * (.8 + Rr() * .5), ry: Rr() * TAU }); }
      tintInst(inst(g, sg, sm, std({ color: 0xffffff, roughness: .95, flatShading: true, envMapIntensity: .1 })), 1521, [.42, .41, .39], .17);   /* 1214 투어: 가까이서 베이지·푸른 돌이 섞여 장난감처럼 보임 → 편차·하늘 반사 줄임 */
      const fl = []; for (let k = 0; k < 60; k++) { const sz = .5 + Rr() * .7; fl.push({ x: (Rr() - .5) * 30, y: .06, z: (Rr() - .5) * 30, w: sz * 1.4, h: .08, d: sz, ry: Rr() * TAU }); } tintInst(inst(g, sg, fl, std({ color: 0xffffff, roughness: .9, flatShading: true, envMapIntensity: .25 })), 1522, [.64, .62, .58], .08); }
    for (let k = 0; k < 26; k++) bed(g, (Rr() - .5) * 32, (Rr() - .5) * 32, .1, .6 + Rr() * .9, .08, Rr, [0x9a8a5a, 0x7a7a48, 0xb3a074], 1.6);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) add(g, box(.3, .05, .3, -12.3 + i * 8.2 + 1.5, .08, -12.3 + j * 8.2), std({ color: 0xffe2a8, emissive: 0xffd28a, emissiveIntensity: 1.5 }), false);
    { const rs = []; for (let i = 0; i < 5; i++) { const sz = 1 + Rr() * .5; rs.push({ x: (Rr() - .5) * 28, y: .12, z: (Rr() - .5) * 28, w: sz * 2, h: .22, d: sz * 1.2, ry: Rr() * TAU }); } tintInst(inst(g, new THREE.DodecahedronGeometry(1, 0), rs, std({ color: 0xffffff, roughness: .9, flatShading: true, envMapIntensity: .25 })), 1519, [.56, .55, .52], .06); }   /* 검토6(ubsheet2 3줄): 둥근 큰 바위 대신 깬돌 사이로 드러난 납작한 흰 화강 암반 */
    // 플랫폼: 36 m 판(두께 2.2) + 옥상 데크, 바깥 테두리 띠(판 아래로 .2, 데크 위로 .8)
    add(g, prism(rectPts(36, 36), YP, YD, [stairHole()]), [ubU, ubU]); add(g, prism(rectPts(35.4, 35.4), YD, YD + .04, [stairHole()]), [ubTzM, ubTzM], false);   // 영상: 옥상 바닥은 테라조, 계단 자리는 뚫림   // 옥상 테라스 바닥: 위성에서 밝은 회색
    for (const [w, d, x, z] of [[36.6, .6, 0, 18.0], [36.6, .6, 0, -18.0], [.6, 35.4, 18.0, 0], [.6, 35.4, -18.0, 0]]) add(g, box(w, YD - YP + .2, d, x, YP - .2, z), ubV);   // 1214 사진: 판 테두리는 데크와 같은 높이(위로 솟은 턱 없음)
    // 1214 사용자 '옥상 펜스도 원형' + 영상: 옥상 판 가장자리에는 펜스 없음(사각 펜스 삭제) — 펜스는 옥상 위 둥근 고리뿐
    // 옥상(사진 s3912_06): 가운데 둥근 난간 고리(r ≈ 12 m, 판 폭의 2/3)와 작은 원형 천창 8 — 중간층 둥근 천창(사진 05)으로 빛
    { /* 둥근 펜스(r 11 m, 항공 사진 s3912_06 + 사용자 1214): 영상처럼 촘촘한 검은 세로살 + 굵은 손잡이, 높이 1.1 m */
      /* 1214 사용자 '모서리 탑만 바깥으로 가게 안으로 둘러야지': r 15.1 — 가장자리 탑 8·안쪽 탑 4는 안, 모서리 탑 4만 바깥(틈 0.4 m), 다리 닿는 서쪽에 2.4 m 출입구 */
      const RR = 15.1, hit = off => { for (let a = -Math.acos(8 / 16.6); a < 0; a += .002) { const x = -26 + (16.6 + off) * Math.cos(a), z = 12 + (16.6 + off) * Math.sin(a); if (Math.hypot(x, z) <= RR) return Math.atan2(z, x); } return Math.PI; };
      const gA = hit(1.15), gB = hit(-1.15), gc = Math.atan2(Math.sin(gA) + Math.sin(gB), Math.cos(gA) + Math.cos(gB)), gw = Math.abs(Math.atan2(Math.sin(gA - gB), Math.cos(gA - gB))) / 2,   // 출입구 = 다리 두 난간이 닿는 두 점 사이
      NP = Math.round(TAU * RR / .13), posts = [];
      for (let k = 0; k < NP; k++) { const a = k / NP * TAU, da = Math.atan2(Math.sin(a - gc), Math.cos(a - gc)); if (Math.abs(da) < gw) continue; posts.push({ x: RR * Math.cos(a), y: YD, z: RR * Math.sin(a), w: .025, h: 1.1, d: .025 }); } inst(g, unitBox, posts, M.steelBlack);
      { const o = []; for (let k = 0; k <= 160; k++) { const a = gc + gw + (TAU - 2 * gw) * k / 160; o.push([RR * Math.cos(a), YD, RR * Math.sin(a)]); } barrier(g, o); }
      for (const [hy, rt] of [[YD + 1.1, .035], [YD + 1.0, .015], [YD + .1, .015]]) add(g, new THREE.TorusGeometry(RR, rt, 6, 200, TAU - 2 * gw).rotateX(Math.PI / 2).rotateY(-(gc + gw)).translate(0, hy, 0), M.steelBlack, false);
      for (const [x, z] of [[0, 0], [9, 9], [-9, -9], [-9, 9], [0, -9], [9, 0], [-9, 0], [3.5, 12.5], [-12.5, 3.5]]) { const r = 1.0;   // 영상: 지름 ≈ 2 m 둥근 유리(아래가 비쳐 청록) + 굵은 검은 테
        add(g, new THREE.CylinderGeometry(r, r, .06, 48).translate(x, YD + .03, z), std({ color: 0x5d8a8c, metalness: .6, roughness: .05, envMapIntensity: 1.1 })); add(g, ring(r, r + .22, YD, YD + .07).translate(x, 0, z), M.blackMat, false); } }
    // 항공 사진: 고리 앞쪽 오른편에 둥근 유리 계단실(지름 ≈ 3.4 m, 낮은 둥근 난간) — 아래층으로 내려가는 구멍
    { const sx = 7.9, sz = -7.7, r = 1.7;   // 월드(+7.7, +7.9) = 남쪽에서 봐 고리 오른쪽 앞(항공 사진), 고리 선 위: 남쪽에서 봐 고리 오른쪽 앞 add(g, new THREE.CylinderGeometry(r, r, .05, 48).translate(sx, YD + .02, sz), M.blackMat, false);
      barrier(g, arcPts(r, 0, TAU, 32).map(q => [sx + q[0], YD, sz + q[1]]));
      const ps = []; for (let k = 0; k < 96; k++) { const a = k / 96 * TAU; ps.push({ x: sx + r * Math.cos(a), y: YD, z: sz + r * Math.sin(a), w: .03, h: 1.1, d: .03 }); } inst(g, unitBox, ps, M.steelBlack);   /* 영상: 촘촘한 검은 살 */
      for (const hy of [YD + 1.08, YD + .55]) add(g, new THREE.TorusGeometry(r, .025, 6, 64).rotateX(Math.PI / 2).translate(sx, hy, sz), M.steelBlack, false);
      // 영상: 유리 통이 아니라 뚫린 구멍 + 회색 나선 계단(가운데 기둥, 바깥 검은 난간) — 땅에서 옥상까지
      { const n = Math.round(YD / .19), stp = []; for (let k = 0; k < n; k++) { const a = -k * .36, y = .1 + YD * (k + 1) / n; const m = add(g, sector(.18, r - .08, a, a + .42, y - .07, y), [rS, rS]); m.position.set(sx, 0, sz); }
        add(g, new THREE.CylinderGeometry(.18, .18, YD + .1, 16).translate(sx, (YD + .1) / 2, sz), rS);
        const hp = []; for (let k = 0; k <= n * 2; k++) { const a = -k * .18, y = .1 + YD * k / (2 * n) + .95; if (y > YD - .1) break; hp.push(new THREE.Vector3(sx + (r - .1) * Math.cos(a), y, sz + (r - .1) * Math.sin(a))); }
        add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), n * 4, .025, 5), M.steelBlack, false);
        add(g, new THREE.CylinderGeometry(r, r, YD - YP + .02, 48, 1, true).translate(sx, (YD + YP) / 2, sz), std({ color: 0x8f9a8a, roughness: .85, side: THREE.BackSide })); } }
    /* 사용자 1213: 기둥 16개 4×4, 모두 같은 높이(SPACE: 옥상 테라스 위 10 m). 1214 사진: 폭 ≈ 2.5 m 직사각(2.4 × 2.9, 항공 사진 06 비례) */
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -12.3 + i * 8.2, z = -12.3 + j * 8.2, H = YD + 11 - .2;   /* 1214 사용자 '기둥 더 높아야' + 영상 측면: 옥상 위 ≈ 11 m(옥상 아래 높이보다 조금 높음) */   /* 1214 사진: 정면에서 기둥 중심 간격 ≈ 8.1 m, 판 끝에서 ≈ 6 m 안, 옥상 위 ≈ 8 m */
      add(g, box(2.4, H, 2.9, x, .2, z), ubH);
      const lift = (i + j) % 5 === 0, sd = (i + j) % 2 ? 1 : -1;   // 영상: 옥상 높이에서 탑마다 녹색 문 하나, 몇 개는 검은 승강기 문
      add(g, box(.06, lift ? 2.4 : 2.15, lift ? 1.5 : 1.0, x + sd * 1.21, YD + .04, z), lift ? M.blackMat : ubDoor, false); }   // 영상: 밖에서 보면 꽉 찬 네모 기둥, 위성에서도 꼭대기가 막힌 네모
    // 비탈 아래쪽: 덮인 계단식 객석(경사 따라 내려감)
    for (let k = 0; k < 6; k++) add(g, box(4.5 - k * .2, .45, 24, -17 - 1.4 - k * 1.1, .2 - (k + 1) * .45, 0), ubH);
    // 앞마당(북쪽 정원 쪽 = 지역 +x… 도형 축 89° 라 지역 x ≈ 월드 +z): 돌 포장 + 바위 화단
    { const rs = []; for (let i = 0; i < 22; i++) { const sz = .4 + Rr() * .6; rs.push({ x: 19.3 + Rr() * 1.9, y: .1, z: -13.5 + i * 1.3 + Rr() * .6, w: sz * 1.2, h: sz * .6, d: sz, ry: Rr() * TAU }); } tintInst(inst(g, rockGeo(rng(1516), 1, .6), rs, dryStone), 1515, [.5, .48, .44], .2); }   /* 드론 점검: 흰 알 → 회갈 자연석, 묻음 */
    for (let i = 0; i < 50; i++) bush(g, 19 + Rr() * 2.2, .35, -14 + Rr() * 28, .22 + Rr() * .2, pick(Rr, [0x7a6aa8, 0xd59cc0, 0x6b8442, 0x8f86c4]));
    LOG.push('위버하우스: 9칸 격자 속 빈 2 m 기둥 16(옥상 위 10 m) + 3.5 m 내민 옥상 판 + 유리 식당층 + 계단 객석 (SPACE 치수)');
  }

  // (위버하우스 서쪽 둥근 경사로는 구글 위성(완공 후)에 없어 뺌)

  // C-6 미로 (SPACE 'NIET' + KACHI 영상 수직 드론샷): 지름 ~32 m 벽돌 원통, 네 방위 같은 입구 4, 안에 서로 맞물린 원 6개(겹벽 통로·나선 계단),
  //   벽·바닥 모두 벽돌, 한가운데 큰 원 안에 소나무 한 그루
  { const g = frame('C-6 미로', -52.3, 60.1, 0, 16, { pc: .5, flat: [17] }), H = 3.8, t = .35;
    if (level) level({ x: -52.3, z: 60.1, ang: 0, hw: 18.8, round: true, y: g.position.y + .1, f: 7 });   // 1214 걷기: 벽돌 띠(r 18.6) 바깥 땅이 1 m 낮아 턱이 졌음 → 띠까지 땅을 맞추고 7 m에 걸쳐 원래 비탈로 이음(국소 정지)   // 구글 위성(완공 후)에서 원 중심·반지름을 잼(지역 = 월드 방향 그대로)
    // KACHI 수직 드론샷(reference/yt/kachi_t806): 바닥은 밝은 주황 벽돌, 바깥은 두꺼운 벽 한 겹(위가 걷는 띠), 안쪽 원은 단벽 + 반쯤 감기는 나선 통로 벽, 둘레는 짙은 바위·덤불 띠
    plinth(g, arcPts(16, 0, TAU, 140).slice(0, -1), .1, [std({ map: T.terracotta, color: 0xe0b498, roughness: .9 }), M.brick]);
    /* 1214 사용자 항공 사진: 벽은 짙은 적갈 벽돌, 벽 위 갓돌은 선명한 주황 띠(두꺼운 바깥벽은 양쪽 가장자리에만 주황 두 줄, 가운데는 벽돌 걷는 길) */
    const copeM = std({ color: 0xe3592e, roughness: .7 }), mzB = std({ map: T.brick, color: 0x9a6b5e, roughness: .9 }), mzTop = std({ map: T.terracotta, color: 0xc98a6c, roughness: .9 });
    const wall = (r, a0, a1, h = H, cx = 0, cz = 0, tt = t) => { const m = add(g, sector(r - tt / 2, r + tt / 2, a0, a1, .1, .1 + h), [mzB, mzB]); m.position.set(cx, 0, cz);
      const cps = tt > .6 ? [[r - tt / 2 - .03, r - tt / 2 + .14], [r + tt / 2 - .14, r + tt / 2 + .03]] : [[r - tt / 2 - .04, r + tt / 2 + .04]];
      for (const [q0, q1] of cps) { const c = add(g, sector(q0, q1, a0, a1, .1 + h, .18 + h), [copeM, copeM]); c.position.set(cx, 0, cz); }
      if (tt > .6) { const c = add(g, sector(r - tt / 2 + .14, r + tt / 2 - .14, a0, a1, .1 + h, .14 + h), [mzTop, mzTop]); c.position.set(cx, 0, cz); } };
    const gapped = (r, gaps, h, cx = 0, cz = 0, tt = t) => { const gs = gaps.map(a => [a - .7 / r, a + .7 / r]).sort((a, b) => a[0] - b[0]); for (let k = 0; k < gs.length; k++) { const a0 = gs[k][1], a1 = k + 1 < gs.length ? gs[k + 1][0] : gs[0][0] + TAU; wall(r, a0, a1, h, cx, cz, tt); } };
    // 바깥: 두꺼운 벽(1.1 m, 위는 걷는 띠) + 입구 4, 안쪽 얇은 고리 하나(틈 3)
    /* 1214 사용자 항공 사진에서 직접 땀(바깥 원 = 15.95 m 로 맞춘 사영 → 원 맞춤, reference/aerial-1212/drone10_maze_photo_vs_3d.jpg):
       바깥 두 겹(15.6 · 13.9, 사이가 둘레 통로) + 오른쪽 위 세 번째 호(13.1), 소나무 원 두 겹(6.5 · 8.5), 왼쪽 위를 감싸는 큰 호(11.0),
       위 원 두 겹(4.9 · 3.6), 왼쪽 작은 원 두 겹(2.7 · 1.1), 오른쪽 원 두 겹(3.7 · 2.3) */
    const D = Math.PI / 180;
    gapped(15.6, [0, TAU / 4, TAU / 2, 3 * TAU / 4], H, 0, 0, .7); gapped(13.9, [125 * D, -35 * D], H - .2, .4, .5);
    wall(13.1, -75 * D, 5 * D, H - .3, .07, -.4); { let e = 173 * D; while (e < 284 * D && Math.hypot(1.6 + 10.96 * Math.cos(e) + .4, 2.46 + 10.96 * Math.sin(e) + 9.85) > 5.1) e += .002; wall(10.96, 173 * D, e, H - .3, 1.6, 2.46); }   // 1214 걷기 점검: 위 원 바깥벽에서 끝냄(계단 고리를 가로지르지 않게)
    // 위성에서 잰 안쪽 원: [cx, cz, 반지름들, 틈 각도] — 첫 반지름은 원 벽(틈 있음), 나머지는 0.9 m 안쪽으로 반쯤만 감기는 나선 통로 벽
    const MZ = [[-.82, 4.32, 6.52, -60], [-.74, 4.23, 8.49, 155], [-.4, -9.85, 4.9, 90], [-.18, -10.26, 3.59, -90], [-10.66, -5.01, 2.69, 0], [-10.55, -5.01, 1.11, 180], [7.41, -2.96, 3.73, 180], [7.55, -3.29, 2.27, 0]];
    const C6 = [[-.82, 4.32, [6.52]], [-.4, -9.85, [4.9]], [-10.66, -5.01, [2.69]], [7.41, -2.96, [3.73]], [-.74, 4.23, [8.49]]];   // 창 위치용
    for (const [cx, cz, r, gd] of MZ) gapped(r, [gd * D], H - .3, cx, cz);
    /* 1214 사용자 스케치(images/11.png, 사진을 시계 방향 90° 돌린 평면): 분홍 = 2층 통로, 파랑 = 계단(화살표 = 내려가는 쪽), 연두 = 1층.
       2층 = 바깥 두 겹 벽 사이 띠 + 소나무 원 두 겹 사이 띠(남쪽에서 짧은 다리로 이어짐), 벽 위 높이에 판을 덮고 사진의 둥근 구멍(채광)을 뚫음.
       계단 = 왼쪽 작은 원(2.7·1.1)·위 원(4.9·3.6)은 두 겹 사이를 한 바퀴 가깝게 감아 내려감, 오른쪽 원(3.7·2.3)은 소나무 띠에 닿은 곳에서 양쪽으로 갈라져 내려감 */
    { const YT = .1 + H, Y0 = YT - .25, circ = (cx, cz, r, n = 120) => arcPts(r, 0, TAU, n).slice(0, -1).map(q => [q[0] + cx, q[1] + cz]);
      const hole = (x, z, r = .32) => circ(x, z, r, 20).reverse();
      const deck = (oc, oR, ic, iR, nh, ph) => { const hs = [circ(ic[0], ic[1], iR).reverse()];
        for (let k = 0; k < nh; k++) { const a = ph + k * TAU / nh, ux = Math.cos(a), uz = Math.sin(a); let lo = 0, hi = 40; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; Math.hypot(oc[0] + m * ux - ic[0], oc[1] + m * uz - ic[1]) < iR ? lo = m : hi = m; } const rm = (lo + oR) / 2; hs.push(hole(oc[0] + rm * ux, oc[1] + rm * uz)); }
        add(g, prism(circ(oc[0], oc[1], oR), Y0, YT, hs), [mzTop, mzB]);
        for (const [c, r] of [[oc, oR], [ic, iR]]) { const e = add(g, sector(r - .14, r + .02, 0, TAU, YT, YT + .08), [copeM, copeM]); e.position.set(c[0], 0, c[1]); } };
      deck([0, 0], 15.95, [.4, .5], 13.65, 8, .3);            // 바깥 둘레 2층
      deck([-.74, 4.23], 8.72, [-.82, 4.32], 6.3, 6, .5);      // 소나무 원 둘레 2층
      add(g, prism([[-1.6, 12.85], [0, 12.85], [0, 14.2], [-1.6, 14.2]], Y0, YT), [mzTop, mzB]);   // 남쪽 연결 다리(스케치 왼쪽 분홍 가지)
      for (const sx of [-1.6, 0]) add(g, box(.12, .08, 1.35, sx, YT, 13.52), copeM);
      // 나선 계단: 단마다 바닥부터 채운 벽돌 덩어리, 윗면 주황 디딤 끝
      const stair = (cx, cz, rIn, rOut, aTop, sweep) => { const r0 = rIn + t / 2 + .03, r1 = rOut - t / 2 - .03, n = Math.max(8, Math.round(YT / .18));
        for (let k = 0; k < n; k++) { const a0 = aTop + sweep * k / n, a1 = aTop + sweep * (k + 1) / n, y = YT * (1 - k / n), lo = Math.min(a0, a1), hi = Math.max(a0, a1);
          const m = add(g, sector(r0, r1, lo, hi, .1, Math.max(.28, y)), [mzTop, mzB]); m.position.set(cx, 0, cz);
          const e = add(g, sector(r0, r1, sweep > 0 ? lo : hi - .04 * 2 / (r0 + r1), sweep > 0 ? lo + .08 / (r0 + r1) : hi, Math.max(.28, y), Math.max(.28, y) + .02), copeM); e.position.set(cx, 0, cz); } };
      const ang = (x, z) => Math.atan2(z, x);
      { const out = ang(-10.6, -5.01); stair(-10.6, -5.01, 1.11, 2.69, out - 30 * D, -300 * D); }          // 왼쪽 작은 원: 바깥 띠에서 시작해 거의 한 바퀴
      { const out = ang(-.29, -10.05); stair(-.29, -10.05, 3.59, 4.9, out + 45 * D, 270 * D); }            // 위 원: 바깥 띠에서 시작해 반대 방향으로 감김
      { const cx = 7.48, cz = -3.12, rm = 3.0, pc = [-.78, 4.27], a0 = ang(pc[0] - cx, pc[1] - cz); let da = 0; while (da < Math.PI && Math.hypot(cx + rm * Math.cos(a0 + da) - pc[0], cz + rm * Math.sin(a0 + da) - pc[1]) < 8.72) da += .01;
        for (const sg of [1, -1]) stair(cx, cz, 2.27, 3.73, a0 + sg * da, sg * 110 * D); }                  // 오른쪽 원: 소나무 띠 밑에서 양쪽으로
    }
    // 바깥 둘레: 원통 밑을 감싸는 밝은 벽돌 경사 띠(폭 ≈ 1.6 m)
    add(g, ring(15.95, 18.6, -3, .12), [std({ map: T.brick, color: 0xe8cfc2, roughness: .9 }), M.brick]);   /* 1214 검토(kachi 806 수직 영상): 비스듬한 연어색 둔덕 → 땅높이의 연분홍 벽돌 포장 띠(폭 ≈2.6 m) */
    // 둘레 띠: 짙은 바위 + 덤불(드론샷의 어두운 돌 화단)
    { const Rk = rng(606), rocks = []; for (let k = 0; k < 90; k++) { const an = Rk() * TAU, rr = 16.6 + Rk() * 4.2, sz = .5 + Rk() * .9; const lx = rr * Math.cos(an), lz = rr * Math.sin(an), wq = local(g, lx, lz); rocks.push({ x: lx, y: heightAt(wq[0], wq[1]) - g.position.y - sz * .45 - .25, z: lz, w: sz, h: sz * .7, d: sz * .9, ry: Rk() * TAU }); }   /* 비탈 높이에 묻음(떠 있던 것) */
      tintInst(inst(g, rockGeo(rng(607), 1, .6), rocks, dryStone), 608, [.64, .62, .58], .2);   // 1214 검토: 거의 검정 → 회색 화강 잡석
      { const rb = []; for (let k = 0; k < 520; k++) { const an = Rk() * TAU, rr = 16.3 + Rk() * Rk() * 4.2, sz = .25 + Rk() * .45, lx = rr * Math.cos(an), lz = rr * Math.sin(an), wq = local(g, lx, lz); rb.push({ x: lx, y: heightAt(wq[0], wq[1]) - g.position.y - sz * .15, z: lz, w: sz * 1.3, h: sz * .7, d: sz, ry: Rk() * TAU }); }
        tintInst(inst(g, rockGeo(rng(609), 1, .45), rb, dryStone), 610, [.68, .66, .62], .2); }   /* 4차 점검(KACHI 수직샷): 짙은 공 덤불 → 각진 회색 잡석 띠 */
      for (let k = 0; k < 40; k++) { const an = Rk() * TAU, rr = 18 + Rk() * 3; { const wq = local(g, rr * Math.cos(an), rr * Math.sin(an)); bush(g, rr * Math.cos(an), heightAt(wq[0], wq[1]) - g.position.y + .1, rr * Math.sin(an), .3 + Rk() * .3, pick(Rk, [0x4a5532, 0x5d5a3a, 0x3f4a2c])); } }
      CLEAR.push({ x: g.position.x, z: g.position.z, r: 21.5 }); CLEAR.push({ x: -62, z: 78, r: 7 }); }   /* 눈높이·미로 카메라 앞 나무 비움 */
    // 영상 1:05·7:50: 벽마다 둥근 구멍 창(지름 ~1 m, 벽돌 고리 테), 원 안 흰 자갈 나무 구덩이, 쇠 사다리
    { const port = []; for (const [cx, cz, rs] of C6) for (const da of [1.0, 3.9]) { const an = da + cx * .1; port.push({ x: cx + rs[0] * Math.cos(an), y: 1.6, z: cz + rs[0] * Math.sin(an), ry: -an }); }
      for (let k = 0; k < 4; k++) { const an = k * TAU / 4 + TAU / 8; port.push({ x: 15.4 * Math.cos(an), y: 1.7, z: 15.4 * Math.sin(an), ry: -an, big: 1 }); }
      const pg = new THREE.BoxGeometry(t + .14, .6, .6), rg = new THREE.BoxGeometry(.001, .001, .001);   // 1214 사진: 둥근 구멍 → 작은 네모 창(≈ 0.6 m)
      const pgB = new THREE.BoxGeometry(1.24, .7, .7);
      for (const q of port) { const tt = q.big ? 1.1 : t, m = add(g, q.big ? pgB : pg, M.blackMat); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry; for (const sg of [-1, 1]) { const rr = add(g, rg, M.brick); rr.position.set(q.x + Math.cos(-q.ry) * sg * (tt / 2 + .02), q.y, q.z + Math.sin(-q.ry) * sg * (tt / 2 + .02)); rr.rotation.y = q.ry; } } }
    for (const [cx, cz, r] of [[-10.55, -5.01, .6]]) { add(g, prism(arcPts(r, 0, TAU, 40).slice(0, -1).map(q => [q[0] + cx, q[1] + cz]), .02, .16), std({ color: 0xb9b3a6, roughness: .95 }), false);   // 위성: 구덩이는 작고 회색 자갈
      add(g, ring(r, r + .08, .02, .22).translate(cx, 0, cz), std({ color: 0x5a3a28, roughness: .7, metalness: .4 })); }
    { /* 1214 사진: 가운데 원에는 옆으로 퍼진 소나무 한 그루, 밑은 짙은 흙 — 나무는 기존 숲 소나무(pineB, 반송처럼 낮게) 사용(사용자: 새로 만들지 말 것) */
      const px = -.82, pz = 4.32; add(g, prism(arcPts(5.6, 0, TAU, 60).slice(0, -1).map(q => [q[0] + px, q[1] + pz]), .02, .14), std({ color: 0x4a3c30, roughness: 1 }), false);
      const q = local(g, px, pz); EXTRA_TREES.push({ x: q[0], z: q[1], k: 1, s: .85 }); }
    { const Rb = rng(66); for (let k = 0; k < 10; k++) { const an = Rb() * TAU, rr = 2.5 + Math.sqrt(Rb()) * 2.5; bush(g, -.82 + rr * Math.cos(an), .2, 4.32 + rr * Math.sin(an), .15 + Rb() * .15, pick(Rb, GREENS)); } }   // 나무 밑은 흙, 낮은 풀 몇 포기   // 위성: 아래 큰 원 안이 초록 덤불로 꽉 참
    LOG.push('C-6 미로: 사진에서 딴 겹원 벽, 스케치대로 2층 통로 2(바깥 띠·소나무 띠)와 나선 계단 4, 가운데 소나무');
  }

  // C-3 여정 (사진): 땅보다 낮게 꺼진 붉은 트래버틴 원형 계단. 가운데 방사 줄눈 바닥 + 흰 원판, 계단 9단, 둘레 둥근 등받이 벽과 판석 고리
  // 구글 위성(완공 후): 테두리 바깥 r 11.2(밝은 트래버틴 띠), 계단은 북서쪽 반원에만 8단(r 4.2→9.6, 남동쪽을 바라보는 객석), 남동쪽은 평평한 바닥, 둘레 r 11–17.5 장미·관목 고리, 그 밖 판석 길 고리
  { const g = frame('C-3 여정', -41.4, 178.9, 0, 15, { pc: .5, flat: [19.5] }), Rr = rng(3), n = 8, rF = 4.2, rO = 9.6, st = (rO - rF) / n, hS = .36, deep = n * hS + .05, A0 = 2.18, A1 = 5.67;
    const c3Trav = std({ map: T.trav, color: 0xa8806e, roughness: .8 });   /* 1214 검토9·s3920_02: 형광 주황처럼 쨍함 → 탁한 붉은 흙 */   // 1214 검토: 연분홍·살구색 → 사진의 붉은 황토 트래버틴(#b5634c 쪽)
    if (dig) dig(g.position.x, g.position.z, rO + .6, g.position.y - deep - .3);   /* 1212: r 9.3 이면 바닥 가장자리로 흙이 비집고 나옴 → 테두리 벽(9.6–11.2) 속까지 팜 */   /* 사진: 바깥은 땅 높이 그대로(벽이 드럼처럼 드러나던 것) */
    add(g, prism(arcPts(rO + .05, 0, TAU, 96).slice(0, -1), -deep - 2, -deep), [c3Trav, c3Trav]);
    for (let k = 0; k < 40; k++) add(g, box(rF - .75, .006, .03, (rF + .75) / 2, -deep, 0), M.blackMat, false).rotation.y = -k / 40 * TAU;
    add(g, new THREE.CylinderGeometry(.62, .62, .03, 48).translate(0, -deep + .015, 0), M.white);
    const travSide = std({ map: T.trav, color: 0xc49884, emissive: 0x140806, roughness: .75 });   // 1214 사진: 챌면이 검붉게 죽어 보였음 → 붉은 황토빛
    /* 사용자 1212 '여정 채워 줘 계단들' + 사진(yeojeong_raised_ring): 계단은 반원이 아니라 360° 한 바퀴 동심원.
       맨 윗단이 테두리 바로 아래(0.75 m)까지 올라오고 남동쪽 평평한 바닥·입구 틈 없음 */
    const hT = (deep + .75) / n;
    /* SPACE '여정'(s3920_04·05 스케치): 단 높이는 같고 폭은 다름 = 지름 35 m 구가 땅에 남긴 자국 → 안쪽 단이 넓고 바깥으로 갈수록 좁아짐 */
    const RS = 17.5, s0 = Math.sqrt(RS * RS - rF * rF), kS = (s0 - Math.sqrt(RS * RS - rO * rO)) / n, ri = i => Math.sqrt(RS * RS - (s0 - i * kS) ** 2);
    for (let i = 0; i < n; i++) for (const h of [0, Math.PI]) add(g, sector(ri(i), rO + .02, h, h + Math.PI, -deep - 2, -deep + (i + 1) * hT), [c3Trav, travSide]);   /* ring() 은 안쪽 면이 뒤집혀 챌면이 안 보임 → 반원 sector 둘 */
    for (let k = 0; k < 7; k++) { const i = 2 + Math.floor(Rr() * 5), a = Rr() * TAU, r = (ri(i) + ri(i + 1)) / 2; add(g, new THREE.CylinderGeometry(Math.min(.38, (ri(i + 1) - ri(i)) * .45), Math.min(.38, (ri(i + 1) - ri(i)) * .45), .3, 28).translate(r * Math.cos(a), -deep + (i + 1) * hT + .15, r * Math.sin(a)), c3Trav); }
    // 테두리(r 9.6–11.2): 끊김 없는 붉은 돌 고리, 바깥 면은 큰 판돌 줄눈(사진)
    for (const h of [0, Math.PI]) add(g, sector(rO, 11.2, h, h + Math.PI, -deep - 1, 1.1), [c3Trav, travSide]);   /* 사용자 1213 '중간에 떠있는거 채워': ring() 은 안쪽 벽면이 안 보여 윗단과 테두리 사이로 바깥이 비침 → sector 둘 */
    { const jm = std({ color: 0x6a3a2c, roughness: .9 }), NJ = 36; for (let k = 0; k < NJ; k++) { const a = k / NJ * TAU, m = add(g, box(.03, 1.75, .04, 0, 0, 0), jm, false); m.position.set(11.215 * Math.cos(a), -.65, 11.215 * Math.sin(a)); m.rotation.y = -a; const t = add(g, box(1.62, .006, .03, 0, 0, 0), jm, false); t.position.set(10.4 * Math.cos(a), 1.103, 10.4 * Math.sin(a)); t.rotation.y = -a; } }
    add(g, ring(11.2, 12.5, -.6, .08), [c3Trav, c3Trav], false); add(g, ring(12.5, 13.1, -.6, .06), [M.gravelW || std({ color: 0xe9e6de, roughness: 1 }), M.conc], false);   // 1214 사진: 판석 마당 바깥 흰 자갈 테   // 사진(yeojeong_raised_ring): 둘레 붉은 판석 마당 + 흰 자갈 테
    // 둥근 장미·관목 고리 (어린왕자 '나의 장미')
    { const Rr2 = rng(33); for (let i = 0; i < 420; i++) { const a = Rr2() * TAU, r = 12.6 + Rr2() * 4.4; bush(g, r * Math.cos(a), .1, r * Math.sin(a), .2 + Rr2() * .26, Rr2() < .22 ? pick(Rr2, [0x8a3a3e, 0x9a4e52]) : pick(Rr2, [0x4c6b34, 0x5d7a3a, 0x6b7f3c, 0x6e7458, 0x7a7a5a])); } }   /* 드론 점검: 빨강 덩어리 과함 → 회녹 관목 위주, 붉은 꽃 22% 낮은 채도 */
    // 가운데 우물 속 거울(SPACE 비평)
    add(g, new THREE.CylinderGeometry(.5, .5, .02, 40).translate(0, -deep + .035, 0), M.mirror);
    /* 사용자 1212 '경사 옆 잔디로, 길 둥글게 다시': 서쪽 큰 회색 덩어리(항공 분류 콘크리트)와 경사면 → 잔디,
       길은 구글 위성대로 다시 — 서쪽 큰길 5 m 띠, 여정 둘레 둥근 길(r 18.2, 폭 2.4), 큰길과 잇는 짧은 갈래. 붉은 고리 메쉬는 경사에 묻혀 없앰 */
    if (paint) {
      const cx = g.position.x, cz = g.position.z;
      paint(gg => { if (gg.__conc) return; gg.fillStyle = '#ff0000'; gg.beginPath(); gg.moveTo(-84, 145); gg.lineTo(-48, 145); gg.lineTo(-48, 160); gg.lineTo(-58, 200); gg.lineTo(-70, 203); gg.lineTo(-86, 208); gg.closePath(); gg.moveTo(cx + 17, cz); gg.arc(cx, cz, 17, 0, TAU, true); gg.fill('evenodd'); });
      const MAIN = [[-91, 202], [-84, 197], [-77, 193], [-72, 187], [-68, 180], [-65, 172], [-62, 162], [-60.5, 150], [-60, 135], [-60.5, 125]];
      paint(gg => { gg.strokeStyle = gg.__conc ? '#fff' : '#00ff00'; gg.lineCap = gg.lineJoin = 'round';
        gg.lineWidth = 5; gg.beginPath(); gg.moveTo(MAIN[0][0], MAIN[0][1]); for (let i = 1; i < MAIN.length - 1; i++) gg.quadraticCurveTo(MAIN[i][0], MAIN[i][1], (MAIN[i][0] + MAIN[i + 1][0]) / 2, (MAIN[i][1] + MAIN[i + 1][1]) / 2); gg.lineTo(...MAIN[MAIN.length - 1]); gg.stroke();
        gg.lineWidth = 2.4; gg.beginPath(); gg.arc(cx, cz, 18.2, 0, TAU); gg.stroke();
        gg.lineWidth = 3; gg.beginPath(); gg.moveTo(-64.5, 173); gg.lineTo(cx - 18.2 * Math.cos(.32), cz - 18.2 * Math.sin(.32)); gg.stroke(); }, true);
    }
    CLEAR.push({ x: g.position.x, z: g.position.z, r: 19 });
    LOG.push('C-3 여정: 북서쪽 반원 객석 8단 + 평평한 남동쪽 바닥 + 장미 고리 (구글 위성 치수)');
  }
  // C-1 영원 (SPACE 'PATH'): 정원 전체를 도는 고리 길 자체(포장 2,938 m², 60 구간·10 마감·돌 문양 100) — 땅 셰이더의 현대정원 콘크리트 길로 표현
  LOG.push('C-1 영원: 현대정원 고리 길 = 구간별 마감 + 돌 문양 (땅 셰이더)');
  // 화장실 'BATH' (SPACE): 깨달음 옆, 세 면이 땅에 묻힌 긴 막대 + 잔디 지붕, 드러난 한 면은 기둥·보 파사드(부조·덩굴), 가운데 트인 곳이 깨달음 퍼걸러 축과 맞음. 짙은 회색 콘크리트, 75 m²
  { const g = frame('C-WC 화장실 BATH', -27.5, 109.8, 168, 8, { pc: .5, flat: [16, 4], y: JAYU_Y != null ? JAYU_Y - 3.6 : undefined }), L = 30, D = 3.4, H = 3;   /* 1213: 뒤 흙둔덕이 자유보다 3.4 m 높아 자유 남쪽이 경사로 보임 → 지붕 = 자유 마당 높이 */   // 구글 위성: 파사드 선 (-42,113)→(-13,106.6), 남쪽(깨달음 쪽)으로 열리고 북쪽은 흙 덮은 지붕
    /* SPACE 2026.7 '배스'(페소 본 에릭사우센) 모형 사진·입면 소묘·투시 스케치(reference/web/bath_space_2026-07.jpg):
       옹벽 비례의 긴 막대, 세 면은 흙에 묻히고 앞면 하나만 드러남 = 두꺼운 기둥(피어)+위 보의 고전적 정면. 칸마다 겹친 액자 같은 얕은 부조,
       몇 칸에 좁은 출입구. 가운데 큰 개구부 안쪽은 둥근 천창이 뚫린 그늘진 방(벤치). 지붕은 흙·식재로 덮이고 작은 네모 천창 몇 개.
       짙은 회색 콘크리트, 덩굴이 기둥을 타고 오름. 위성: 앞(남쪽) 콘크리트 보행로 */
    const dk = std({ map: T.conc, color: 0xc4c5c2, roughness: .88 }), dk2 = std({ map: T.conc, color: 0xaeb0ad, roughness: .9 });
    const masa = std({ map: T.agg, color: 0xd8ccb2, roughness: .95 }), RW = 3.6;   // 가운데 방 폭
    // 몸체: 가운데 방 자리만 비우고 두 덩어리(앞면 z=0, 뒤로 D 만큼 흙 속)
    for (const sx of [-1, 1]) { const w = L / 2 - RW / 2; add(g, box(w, H + 3, D, sx * (RW / 2 + w / 2), -3, D / 2), dk); }
    // 가운데 방: 바닥·뒷벽·옆벽(밝은 그늘 콘크리트) + 둥근 천창 뚫린 지붕 판 + 벤치
    { const lt = std({ map: T.conc, color: 0xa9aaa6, roughness: .9 });
      add(g, box(RW, .1, D, 0, -.02, D / 2), lt); add(g, box(RW, H, .3, 0, 0, D - .15), lt);
      add(g, prism(rectPts(RW + .02, D + .02).map(([x, z]) => [x, z + D / 2]), H - .05, H + .35, [arcPts(1.15, 0, TAU, 40).slice(0, -1).map(([x, z]) => [x, z + D / 2 + .3]).reverse()]), dk);
      for (const h of [0, Math.PI]) { const q = sector(1.15, 1.45, h, h + Math.PI, H + .35, H + .75); q.translate(0, 0, D / 2 + .3); add(g, q, [dk, dk]); }   // 천창 둘레 턱(지붕 흙 위로 살짝)
      add(g, box(2.6, .45, .6, 0, 0, D - .6), lt); }
    // 앞면: 기둥(피어) + 위 보. 칸 폭 2.4 m
    const NB = 12, bw = (L - RW) / 2 / (NB / 2), pierW = .7;
    for (const sx of [-1, 1]) for (let i = 0; i <= NB / 2; i++) { const x = sx * (RW / 2 + i * bw); add(g, box(pierW, H, .45, x, 0, -.2), dk); }
    add(g, box(L + .3, .55, .6, 0, H - .55, -.25), dk); add(g, box(L + .3, .1, .3, 0, H - .65, -.42), dk2);   // 보 + 아래 얕은 턱
    // 칸마다 얕은 부조(겹친 액자 두 겹) / 몇 칸에 출입구
    const doors = new Set([1, 4, 7, 10]);
    for (let k = 0; k < NB; k++) { const sx = k < NB / 2 ? -1 : 1, i = k < NB / 2 ? NB / 2 - 1 - k : k - NB / 2, cx = sx * (RW / 2 + (i + .5) * bw), iw = bw - pierW;
      for (const [fw, fh, fz] of [[iw - .2, H - .9, -.06], [iw - .6, H - 1.3, -.03]]) { add(g, box(fw, .08, .06, cx, .25 + fh, fz), dk2); add(g, box(.08, fh, .06, cx - fw / 2, .25, fz), dk2); add(g, box(.08, fh, .06, cx + fw / 2, .25, fz), dk2); }
      if (doors.has(k)) { add(g, box(.95, 2.2, .3, cx, 0, .1), M.blackMat); add(g, box(1.15, .1, .1, cx, 2.2, -.05), dk2); } }
    // 덩굴: 기둥 몇 개를 타고 오름(벽에 붙은 얇은 잎 띠)
    { const R7 = rng(648), vine = std({ map: T.leaf, color: 0x56713a, roughness: .9 }); for (const sx of [-1, 1]) for (let i = 1; i <= NB / 2; i++) { if (R7() < .45) continue; const x = sx * (RW / 2 + i * bw), h = 1.2 + R7() * (H - 1.4);
      add(g, box(pierW + .1, h, .08, x, 0, -.46), vine, false); if (R7() < .5) add(g, box(.5 + R7() * .6, .4, .06, x + (R7() - .5) * .8, h - .2, -.47), vine, false); } }
    // 지붕: 흙·식재로 덮임 + 작은 네모 천창
    add(g, box(L / 2 - RW / 2, .25, D + .3, -(RW / 2 + (L / 2 - RW / 2) / 2), H + .35, D / 2 + .15), masa); add(g, box(L / 2 - RW / 2, .25, D + .3, RW / 2 + (L / 2 - RW / 2) / 2, H + .35, D / 2 + .15), masa);
    add(g, box(L / 2 - RW / 2, .35, D, -(RW / 2 + (L / 2 - RW / 2) / 2), H, D / 2), dk); add(g, box(L / 2 - RW / 2, .35, D, RW / 2 + (L / 2 - RW / 2) / 2, H, D / 2), dk);
    for (const x of [-11, -6.5, 6.5, 11]) add(g, box(.7, .08, .7, x, H + .6, D / 2), M.glass, false);
    { const R6 = rng(647); for (let i = 0; i < 30; i++) { const x = (R6() - .5) * (L - 1); if (Math.abs(x) < 2) continue; bush(g, x, H + .6, .5 + R6() * (D - .5), .25 + R6() * .3, pick(R6, [0x55663a, 0x6b7a44, 0x4a5a34])); } }
    if (paint) { const P = [[-L / 2 - 1, -.5], [L / 2 + 1, -.5], [L / 2 + 1, -3.6], [-L / 2 - 1, -3.6]].map(p => local(g, p[0], p[1]));
      paint(gg => { gg.fillStyle = gg.__conc ? '#fff' : '#00ff00'; gg.beginPath(); P.forEach((p, i) => i ? gg.lineTo(p[0], p[1]) : gg.moveTo(p[0], p[1])); gg.closePath(); gg.fill(); }, true); }
    if (level) { const bc = local(g, 0, D + 3.8); level({ x: bc[0], z: bc[1], ang: -g.rotation.y, hw: L / 2 + 1, hd: 2.2, y: g.position.y + H + .3, f: 1.5 }); }   /* 뒤 흙둔덕은 몸체 뒤(z>D)부터, 기울기 짧게 — 앞마당까지 흘러내려 파사드를 묻던 것 */
    LOG.push('화장실 BATH: SPACE 모형·입면대로 피어+보 정면, 부조 액자, 출입구 4, 가운데 둥근 천창 방, 흙 지붕·네모 천창');
  }

  /* ==================== 한국정원 ==================== */
  const rockG0 = rockGeo(rng(4040), 1, .62);
  /* 1214 영상 krsheet0(남도돌담길·계단밭 축대): 쌓은 돌은 둥근 빵이 아니라 면이 진 밝은 회베이지 막돌 → 12면체 꼭짓점을 흔든 깎은 돌(평면 음영) */
  const stoneG = (() => { const R = rng(4042), gm = new THREE.DodecahedronGeometry(1, 0), p = gm.attributes.position, seen = new Map();
    for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, [.82 + R() * .3, .82 + R() * .3, .82 + R() * .3]); const f = seen.get(key); p.setXYZ(i, p.getX(i) * f[0], p.getY(i) * f[1] * .62, p.getZ(i) * f[2]); }   // rockG0 와 같은 크기(가로 1, 높이 0.62)
    gm.computeVertexNormals(); return gm; })();
  // 한옥 부품: 기와 돌담, 팔작지붕, 정자·당·루, 일각문
  function hipRoof(w, d, h, eave) {
    const A = w / 2 + eave, B = d / 2 + eave, Rg = Math.max(.3, w / 2 - d / 2), nx = 28, nz = 16, pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -A + 2 * A * i / nx, z = -B + 2 * B * j / nz, fx = Math.max(0, (A - Math.abs(x)) / (A - Rg)), fz = (B - Math.abs(z)) / B, f = Math.min(1, fx, fz);
      const up = .45 * Math.pow(Math.abs(x) / A, 8) * Math.pow(Math.abs(z) / B, 2) + .3 * Math.pow(Math.abs(x) / A, 6) * Math.pow(Math.abs(z) / B, 6);
      pos.push(x, h * Math.pow(f, 1.35) + up, z); uv.push(fx < fz ? z : x, fx < fz ? x : z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d2 = c + 1; idx.push(a, c, b, b, c, d2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // 팔작지붕 면 높이(hipRoof 과 같은 식) — 기와골·마루·서까래를 그 위에 얹음
  function roofY(x, z, w, d, h, eave) { const A = w / 2 + eave, B = d / 2 + eave, Rg = Math.max(.3, w / 2 - d / 2), fx = Math.max(0, (A - Math.abs(x)) / (A - Rg)), fz = (B - Math.abs(z)) / B, f = Math.min(1, fx, fz);
    return h * Math.pow(Math.max(0, f), 1.35) + .45 * Math.pow(Math.abs(x) / A, 8) * Math.pow(Math.abs(z) / B, 2) + .3 * Math.pow(Math.abs(x) / A, 6) * Math.pow(Math.abs(z) / B, 6); }
  // 수키와 골: 지붕면을 따라 내려가는 반원(삼각 단면) 띠. 긴 면은 x 간격 0.3 m, 합각 쪽 면은 z 간격
  function giwaRows(w, d, h, eave, sp = .27, r = .062) {
    const A = w / 2 + eave, B = d / 2 + eave, Rg = Math.max(.3, w / 2 - d / 2), pos = [], idx = [];
    const strip = pts => { if (pts.length < 2) return; const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) { const [px, py, pz, ax, az] = pts[i]; pos.push(px - ax * r, py + .02, pz - az * r, px, py + r * 1.1, pz, px + ax * r, py + .02, pz + az * r); }
      for (let i = 0; i < pts.length - 1; i++) { const a = base + i * 3, b = a + 3; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); } };
    const face = (u, v, isX) => { const fu = isX ? Math.max(0, (A - Math.abs(u)) / (A - Rg)) : (B - Math.abs(u)) / B, fv = isX ? (B - Math.abs(v)) / B : Math.max(0, (A - Math.abs(v)) / (A - Rg)); return isX ? fv <= fu : fv <= fu; };
    for (let x = -A + sp / 2; x < A; x += sp) for (const sg of [-1, 1]) { const pts = []; for (let k = 0; k <= 16; k++) { const z = sg * B * k / 16, fz = (B - Math.abs(z)) / B, fx = Math.max(0, (A - Math.abs(x)) / (A - Rg)); if (fz > fx + 1e-6) continue; pts.push([x, roofY(x, z, w, d, h, eave), z, 1, 0]); } strip(pts); }
    for (let z = -B + sp / 2; z < B; z += sp) for (const sg of [-1, 1]) { const pts = []; for (let k = 0; k <= 16; k++) { const x = sg * (Rg + (A - Rg) * k / 16), fz = (B - Math.abs(z)) / B, fx = Math.max(0, (A - Math.abs(x)) / (A - Rg)); if (fx > fz + 1e-6) continue; pts.push([x, roofY(x, z, w, d, h, eave), z, 0, 1]); } strip(pts); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
  }
  const tileMat = std({ color: 0x3d4146, roughness: .55 }), raftMat = std({ color: 0xb07a46, roughness: .75 }), plinthStone = std({ color: 0x9a968c, roughness: .9 });
  function roofDetail(p, w, d, h, eave, y0) {
    const rows = new THREE.Mesh(giwaRows(w, d, h, eave), tileMat); rows.position.y = y0; rows.castShadow = rows.receiveShadow = true; p.add(rows);
    const A = w / 2 + eave, B = d / 2 + eave, Rg = Math.max(.3, w / 2 - d / 2);
    // 막새: 기와골마다 처마 끝에 둥근 끝 기와(지름 0.17 m)
    { const mk = [], qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
      for (let x = -A + .15; x < A; x += .3) for (const sg of [-1, 1]) mk.push({ x, y: y0 + roofY(x, sg * B * .995, w, d, h, eave) + .02, z: sg * (B + .01), w: .068, h: .045, d: .068, q: qZ });
      for (let z = -B + .15; z < B; z += .3) for (const sg of [-1, 1]) mk.push({ x: sg * (A + .01), y: y0 + roofY(sg * A * .995, z, w, d, h, eave) + .02, z, w: .068, h: .045, d: .068, q: qX });
      inst(p, new THREE.CylinderGeometry(1, 1, 1, 12), mk, std({ color: 0x34373b, roughness: .5 }), false); }
    // 추녀마루 4: 용마루 끝 → 처마 귀
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const N = 10, P = []; for (let k = 0; k <= N; k++) { const t = k / N * .985, x = sx * (Rg + (A - Rg) * t), z = sz * B * t; P.push(new THREE.Vector3(x, y0 + roofY(x, z, w, d, h, eave) + .05, z)); }
      for (let k = 0; k < N; k++) { const a = P[k], b = P[k + 1], L = a.distanceTo(b); const m = add(p, new THREE.BoxGeometry(.17, .17, L + .04).translate(0, .06, L / 2), M.ridge); m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()); } }
    // 용마루 끝 망와(치켜 올린 끝 기와)
    for (const sx of [-1, 1]) { const m = add(p, new THREE.BoxGeometry(.28, .5, .46), M.ridge); m.position.set(sx * (Rg + .02), y0 + h + .38, 0); m.rotation.z = -sx * .3; }
    // 서까래 끝: 처마 둘레 0.3 m 간격, 둥근 나무 끝이 처마 밑으로 살짝 나옴
    const items = [], qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    // 처마 밑 서까래: 처마 끝에서 도리까지 지붕 밑면을 따라 촘촘히(영상 7:50)
    const up = new THREE.Vector3(0, 1, 0);
    for (let x = -w / 2 - .5; x <= w / 2 + .5; x += .26) for (const sz of [-1, 1]) { const zo = sz * (B - .25), zi = sz * (d / 2 - .1), a = new THREE.Vector3(x, y0 - .16 + roofY(x, zo, w, d, h, eave), zo), b = new THREE.Vector3(x, y0 - .22 + roofY(x, zi, w, d, h, eave), zi), L = a.distanceTo(b);
      items.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, w: .06, h: L, d: .06, q: new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()) }); }
    for (let z = -d / 2 + .2; z <= d / 2 - .2; z += .26) for (const sx of [-1, 1]) { const xo = sx * (A - .25), xi = sx * (w / 2 - .1), a = new THREE.Vector3(xo, y0 - .16 + roofY(xo, z, w, d, h, eave), z), b = new THREE.Vector3(xi, y0 - .22 + roofY(xi, z, w, d, h, eave), z), L = a.distanceTo(b);
      items.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, w: .06, h: L, d: .06, q: new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()) }); }
    inst(p, new THREE.CylinderGeometry(1, 1, 1, 8), items, raftMat, false);
    // 처마 밑면 판(개판): 서까래 위를 덮는 나무 판 — 지붕면 바로 아래
    { const ug = hipRoof(w, d, h, eave); ug.translate(0, -.1, 0); const um = new THREE.Mesh(ug, std({ color: 0x8f7457, roughness: .85, side: THREE.BackSide })); um.position.y = y0; p.add(um); }
  }
  /* 1214 사진(파청헌·영현당·재예당·섬휘루): 나무는 꿀색 소나무(#C08048), 벽은 칸마다 — 가운데 칸 띠살 문짝(가는 세로살 촘촘 + 가로 띠 셋),
     옆 칸은 흰 회벽에 나무 문선·중방, 아래 0.5 m 나무 머름. 마루 띄운 집은 계자 난간 */
  const hW = std({ color: 0xb27c50, roughness: .78, envMapIntensity: .5 }), hWD = std({ color: 0x84553a, roughness: .78, envMapIntensity: .5 }), hPlaster = std({ color: 0xeeeae2, roughness: 1, metalness: 0, envMapIntensity: .15 });   /* 1214 검토3: 회벽이 하늘을 비춰 유리처럼, 나무가 형광 주황 → 무광 회벽·덜 짙은 소나무색 */
  const ttiT = texOf(cnv(256, 512, (x, w, h) => { x.fillStyle = '#efe6d2'; x.fillRect(0, 0, w, h); x.fillStyle = '#b5773f'; for (let u = 0; u < w; u += 16) x.fillRect(u, 0, 5, h); for (const v of [.06, .5, .94]) for (let k = 0; k < 3; k++) x.fillRect(0, v * h - 14 + k * 10, w, 5); x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10); x.fillRect(0, 0, 10, h); x.fillRect(w - 10, 0, 10, h); }), 1, 1, 4);
  ttiT.repeat.set(1, 1); const hDoor = std({ map: ttiT, roughness: .8 });
  function hanokWall(p, x0, z0, x1, z1, fy, H, door) {   // 기둥 사이 한 칸: 머름 + (띠살 문 | 회벽) + 문선
    const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0), q = new THREE.Group(); q.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); q.rotation.y = -ang; p.add(q);
    add(q, box(L - .1, .5, .12, 0, fy, 0), hW); add(q, box(L - .1, .08, .16, 0, fy + .5, 0), hWD);
    if (door) { const dw = Math.min(L - .3, 2.2); for (const sd of [-1, 1]) { const m = add(q, new THREE.PlaneGeometry(dw / 2 - .02, H - .75).translate(0, (H - .75) / 2, 0), hDoor); m.position.set(sd * dw / 4, fy + .58, .07); const m2 = m.clone(); m2.position.z = -.07; m2.rotation.y = Math.PI; q.add(m2); }
      add(q, box(L - .1, H - .75, .06, 0, fy + .58, 0), hWD); if (L - dw > .4) for (const sd of [-1, 1]) add(q, box((L - dw) / 2 - .08, H - .75, .1, sd * (dw / 2 + (L - dw) / 4), fy + .58, 0), hPlaster); }
    else { add(q, box(L - .12, H - .75, .1, 0, fy + .58, 0), hPlaster); add(q, box(L - .1, .08, .14, 0, fy + .58 + (H - .75) * .55, 0), hW); add(q, box(.08, H - .75, .14, 0, fy + .58, 0), hW); }
    add(q, box(L - .1, .1, .16, 0, fy + H - .2, 0), hWD); }
  const juryeonM = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 512; const x = cv.getContext('2d'), Rj = rng(4242);
    x.fillStyle = '#6a4a30'; x.fillRect(0, 0, 64, 512); x.fillStyle = '#efe8da'; x.fillRect(6, 8, 52, 496);
    x.fillStyle = '#1c1814'; for (let k = 0; k < 7; k++) { const cy = 40 + k * 66; for (let m = 0; m < 4 + Math.floor(Rj() * 3); m++) { x.save(); x.translate(32 + (Rj() - .5) * 18, cy + (Rj() - .5) * 34); x.rotate((Rj() - .5) * 1.6); x.fillRect(-10 - Rj() * 6, -2.5, 20 + Rj() * 10, 4 + Rj() * 2); x.restore(); } }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return std({ map: t, roughness: .7, envMapIntensity: .2 }); })();
  function hanok(g, { x = 0, z = 0, w, d, colH = 2.6, walls = false, raised = 0, bays = 3, ry = 0 }) {
    const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p);
    { const wq = local(g, x, z); CLEAR.push({ x: wq[0], z: wq[1], r: Math.hypot(w, d) / 2 + 1.5 }); }   // 지붕 위로 나무가 덮지 않게
    add(p, box(w + .8, 3.6, d + .8, 0, -3, 0), hanokBase);   // 드론 점검: 짙은 청석 → 밝은 화강석 장대석                                   // 기단 (위면 0.6)
    const fy = .6 + raised; if (raised) add(p, box(w * .7, raised - .2, d * .8, w * .1, .6, 0), wallBody); if (raised) { for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) { add(p, box(.32, raised, .32, -w / 2 + w * i / bays, .6, s * d / 2), hW); add(p, box(.55, .25, .55, -w / 2 + w * i / bays, .6, s * d / 2), plinthStone); }   /* 1214 사진 섬휘루·영현당: 마루 밑은 돌 주초 위 나무 기둥 */ add(p, box(w, .18, d, 0, fy - .18, 0), hW); }
    const col = new THREE.BoxGeometry(.27, colH, .27); col.translate(0, colH / 2, 0);   // 영상: 네모 기둥(모기둥)
    for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) { const m = add(p, col, hW); m.position.set(-w / 2 + w * i / bays, fy, s * d / 2); }
    for (const s of [-1, 1]) { add(p, box(w + .3, .32, .25, 0, fy + colH - .1, s * d / 2), hWD); add(p, box(.25, .32, d + .3, s * w / 2, fy + colH - .1, 0), hWD); }
    { const H = colH - .15, xs = Array.from({ length: bays + 1 }, (_, i) => -w / 2 + w * i / bays), mid = Math.floor(bays / 2);
      const room = walls === 'half' ? (xa => xa >= -1e-6) : walls ? (() => true) : (() => false);   // 'half': 오른쪽 반이 방, 왼쪽 반은 트인 마루
      for (const sz of [-1, 1]) for (let i = 0; i < bays; i++) { const xm = (xs[i] + xs[i + 1]) / 2; if (!room(xm)) continue; hanokWall(p, xs[i] + .14, sz * d / 2, xs[i + 1] - .14, sz * d / 2, fy, H, sz > 0 && (i === mid || bays < 3)); }
      for (const sx of [-1, 1]) if (room(sx * w / 2 * .99)) hanokWall(p, sx * w / 2, -d / 2 + .14, sx * w / 2, d / 2 - .14, fy, H, false);
      if (walls === 'half') hanokWall(p, 0, -d / 2 + .14, 0, d / 2 - .14, fy, H, true);
      add(p, box(w, .15, d, 0, fy, 0), hW);
      if (raised) { const bal = []; for (const sz of [-1, 1]) for (let xb = -w / 2 - .45; xb <= w / 2 + .45; xb += .9) bal.push({ x: xb, y: fy + .15, z: sz * (d / 2 + .45), w: .07, h: .75, d: .07 });   // 계자 난간: 쪽마루 끝 동자 + 띠장 둘 + 손잡이
        inst(p, unitBox, bal, hW, false); for (const sz of [-1, 1]) { add(p, box(w + 1, .06, .06, 0, fy + .88, sz * (d / 2 + .45)), hW); add(p, box(w + 1, .2, .04, 0, fy + .42, sz * (d / 2 + .45)), hWD); add(p, box(w + 1, .1, .9, 0, fy + .05, sz * (d / 2 + .45 / 1)), hW); } } }
    const rf = new THREE.Mesh(hipRoof(w, d, Math.min(2.6, d * .55), 1.2), M.roof); rf.position.y = fy + colH + .22; rf.castShadow = rf.receiveShadow = true; p.add(rf);
    roofDetail(p, w, d, Math.min(2.6, d * .55), 1.2, fy + colH + .22);
    for (let i = 0; i <= bays; i++) for (const s2 of [-1, 1]) add(p, box(.5, .32, .5, -w / 2 + w * i / bays, fy - .3, s2 * d / 2), plinthStone);   // 주춧돌
    { const jr = []; for (let i = 0; i <= bays; i++) for (const s2 of [-1, 1]) jr.push({ x: -w / 2 + w * i / bays, y: fy + colH * .2, z: s2 * (d / 2 + .15), w: .2, h: colH * .62, d: .025, ry: s2 > 0 ? 0 : Math.PI }); inst(p, unitBox, jr, juryeonM, false); }   /* 1214 영상 krsheet1: 기둥마다 흰 바탕 검은 글씨 주련(글씨는 추상 붓자국) */
    for (let i = 0; i <= bays; i++) for (const s2 of [-1, 1]) { const cx = -w / 2 + w * i / bays, cz = s2 * d / 2;   // 공포(익공): 기둥머리 주두 + 바깥으로 내민 쇠서
      add(p, box(.42, .2, .42, cx, fy + colH - .02, cz), hWD); add(p, box(.16, .22, .95, cx, fy + colH - .2, cz + s2 * .2), hW); }
    add(p, box(w + .7, .16, d + .7, 0, fy + colH + .06, 0), hWD);   // 도리·장여 (처마 밑 평판은 뺌: 지붕 곡선과 어긋났음)
    add(p, box(Math.max(.6, w - d) + .4, .35, .4, 0, fy + colH + .22 + Math.min(2.6, d * .55) - .05, 0), M.ridge);
    return p;
  }
  // 담장 기와 덮개(영상 w2YcZnh80A8 6:10–6:50): 돌담 위 회벽 띠 → 양쪽으로 흘러내리는 맞배 기와(기와골 0.27 m) → 두 겹 용마루
  const capMat = std({ color: 0x4a4c50, roughness: .55 })   /* 1214 사진: 담 기와는 짙은 먹색이 아니라 중간 회색 */, plasterMat = std({ map: T.kwall, color: 0xf0e8da, roughness: .95 });   /* 검토: 흰 회벽 띠 없음 — 막돌 위에 바로 기와 */
  function wallCap(p, len, t, h) {
    add(p, box(len, .28, t + .02, 0, h - .28, 0), plasterMat);
    const W = t / 2 + .32, Hc = .3, sh = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W, .06), new THREE.Vector2(0, Hc), new THREE.Vector2(-W, .06)]);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); cg.rotateY(Math.PI / 2); cg.translate(-len / 2, h, 0); const cm = add(p, cg, capMat); cm.castShadow = true;
    const sl = Math.hypot(W, Hc - .06), ang = Math.atan2(Hc - .06, W), items = [];
    for (let x = -len / 2 + .1; x < len / 2 - .08; x += .2) for (const sg of [-1, 1]) items.push({ x, y: h + .06 + (Hc - .06) / 2 + .03, z: sg * W / 2, w: .048, h: sl + .04, d: .048, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-sg * (Math.PI / 2 - ang), 0, 0)) });
    inst(p, new THREE.CylinderGeometry(1, 1, 1, 10), items, capMat, false);
    add(p, box(len + .1, .16, .26, 0, h + Hc - .04, 0), M.ridge); add(p, box(len + .1, .1, .18, 0, h + Hc + .1, 0), M.ridge);
  }
  const wallBody = std({ map: T.kwall, bumpMap: T.kwall, bumpScale: 1.3, color: 0xf4ecdf, roughness: .95 });   // 1214 영상: 모난 막돌 켜쌓기
  function tileWall(g, pts, { h = 1.9, t = .55, gaps = [] } = {}) {
    for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let segs = [[0, L]]; for (const gp of gaps.filter(q => q.i === i)) segs = segs.flatMap(([s0, s1]) => gp.t - gp.w / 2 > s0 && gp.t + gp.w / 2 < s1 ? [[s0, gp.t - gp.w / 2], [gp.t + gp.w / 2, s1]] : [[s0, s1]]);
      for (const [s0, s1] of segs) { const len = s1 - s0, mid = (s0 + s1) / 2, cx = a[0] + Math.cos(ang) * mid, cz = a[1] + Math.sin(ang) * mid, p = new THREE.Group(); p.position.set(cx, 0, cz); p.rotation.y = -ang; g.add(p);
        add(p, box(len, h + 3, t, 0, -3, 0), wallBody);   // 드론 점검: 베이지 막돌담(영상 함소연 마당)
        wallCap(p, len, t, h); }
    }
  }
  /* 1214 사용자 '기와벽 안으로 들어가는 문 디테일'(오디오 가이드 사진 제월문·적연문·빙륜문·불차문 + 영상): 소슬 일각문 —
     밝은 소나무 굵은 네모 기둥(돌 주초 위), 문설주·문지방, 인방 위 짙은 현판, 두 짝 널판문(안쪽으로 열림, 띠장 3), 공포 받침, 처마 크게 들린 맞배 기와지붕 + 용마루 */
  const gateWood = std({ color: 0xb8783e, roughness: .7 }), gateWoodD = std({ color: 0x8a5a2e, roughness: .72 }), plankT = texOf(cnv(256, 256, (g2, w, h) => { g2.fillStyle = '#b98654'; g2.fillRect(0, 0, w, h); const R2 = rng(77);
      for (let x = 0; x < w; x += 32) { g2.fillStyle = 'rgba(70,40,20,.55)'; g2.fillRect(x, 0, 2, h); for (let k = 0; k < 30; k++) { g2.fillStyle = `rgba(${R2() < .5 ? '90,55,30' : '230,190,140'},${.08 + R2() * .12})`; g2.fillRect(x + 3 + R2() * 26, 0, 1 + R2() * 2, h); } } }), .9, .9, 4);
  const doorM = std({ map: plankT, color: 0xe8c8a0, roughness: .7 }), boardM = std({ color: 0xc89a66, roughness: .6 }), boardF = std({ color: 0x8a5a30, roughness: .6 }), inkM = std({ color: 0x1c140e, roughness: .5 });
  /* 문 지붕: 사진 제월문·적연문·빙륜문·불차문 — 맞배(박공) 기와지붕, 처마 밑 서까래가 줄지어 드러남, 지붕골 0.27 m, 흰 회 바른 용마루 */
  const gTile = std({ color: 0x4a4c50, roughness: .55 }), lime = std({ color: 0xa9aaa8, roughness: .8 });
  function gateRoof(p, len, W, Hc, y) {
    const sh = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W, .1), new THREE.Vector2(0, Hc), new THREE.Vector2(-W, .1)]);
    const cg = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); cg.rotateY(Math.PI / 2); cg.translate(-len / 2, y, 0); add(p, cg, gTile).castShadow = true;
    const sl = Math.hypot(W, Hc - .1), ang = Math.atan2(Hc - .1, W), items = [], ends = [];
    for (let x = -len / 2 + .1; x < len / 2 - .05; x += .22) for (const sg of [-1, 1]) { items.push({ x, y: y + .1 + (Hc - .1) / 2 + .04, z: sg * W / 2, w: .05, h: sl + .06, d: .05, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-sg * (Math.PI / 2 - ang), 0, 0)) }); ends.push({ x, y: y + .04, z: sg * (W + .02), w: .09, h: .09, d: .04 }); }
    inst(p, new THREE.CylinderGeometry(1, 1, 1, 10), items, gTile, false); inst(p, unitBox, ends, lime, false);
    const raf = []; for (let x = -len / 2 + .15; x < len / 2; x += .3) for (const sg of [-1, 1]) raf.push({ x, y: y - .14, z: sg * W * .55, w: .09, h: .09, d: W * 1.05 }); inst(p, unitBox, raf, gateWood, false);   // 서까래
    add(p, box(len, .05, 2 * W, 0, y - .06, 0), gateWoodD);   // 개판
    add(p, box(len + .15, .2, .3, 0, y + Hc - .06, 0), lime); add(p, box(len + .2, .14, .22, 0, y + Hc + .12, 0), gTile);
    for (const s of [-1, 1]) add(p, box(.06, Hc * .9, 2 * W * .9, s * len / 2, y, 0), gateWoodD);   // 박공 널
  }
  function sosulmun(g, x, z, ry, w = 1.9) {
    const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p); const H = 2.45, px = w / 2 + .16, post = new THREE.CylinderGeometry(.17, .18, 3.3, 14);
    for (const s of [-1, 1]) { add(p, box(.6, .3, .6, s * px, -.1, 0), M.graniteSlab); const m = add(p, post, gateWood); m.position.set(s * px, .2 + 1.65, 0); add(p, box(.12, H, .18, s * (w / 2 - .06), .16, 0), gateWood);
      add(p, box(.9, .12, .32, s * (px + .3), .2, 0), gateWoodD); }                                  // 주초·기둥·문설주
    add(p, box(w, .16, .3, 0, 0, 0), gateWood);                                                      // 문지방
    add(p, box(w + .5, .26, .26, 0, H + .16, 0), gateWood); add(p, box(w + .9, .26, .3, 0, 3.25, 0), gateWood);   // 인방·창방
    for (const zz of [.16, -.16]) { add(p, box(1.0, .3, .05, 0, H + .52, zz), boardF); add(p, box(.92, .24, .06, 0, H + .55, zz), boardM);   // 현판: 밝은 나무판 + 먹 글씨
      for (let k = 0; k < 3; k++) add(p, box(.16, .12, .07, -.26 + k * .26, H + .61, zz), inkM); }
    for (const s of [-1, 1]) add(p, box(.18, .3, 1.5, s * px, 3.12, 0), gateWoodD);                  // 보머리(앞뒤로 내밀어 처마 받침)
    for (const s of [-1, 1]) { const d = new THREE.Group(); d.position.set(s * (w / 2 - .12), .16, -.1); d.rotation.y = s * Math.PI / 2; p.add(d);   // 널판문 두 짝: 안쪽으로 90° 열림
      add(d, box(w / 2 - .12, H - .2, .07, -s * (w / 4 - .06), 0, -.04), doorM); for (const hy of [.3, 1.05, 1.85]) add(d, box(w / 2 - .18, .1, .05, -s * (w / 4 - .06), hy, -.1), gateWoodD); }
    gateRoof(p, w + 1.35, 1.25, .78, 3.42);
    return p;
  }
  function ilgakmun(g, x, z, ry) {
    const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p);
    for (const s of [-1, 1]) { add(p, box(.32, 3, .32, s * 1.05, 0, 0), M.wood); add(p, box(.06, 2.5, .95, s * .5, .05, 0).translate(0, 0, 0), M.woodDark).rotation.y = s * .9; }
    add(p, box(2.6, .3, .35, 0, 2.75, 0), M.woodDark); add(p, box(1.1, .5, .08, 0, 2.2, .2), std({ color: 0x3b2a1c }));
    const rf = new THREE.Mesh(hipRoof(2.4, .8, .7, .6), M.roof); rf.position.y = 3.05; rf.castShadow = true; p.add(rf); add(p, box(2.2, .25, .3, 0, 3.72, 0), M.ridge); roofDetail(p, 2.4, .8, .7, .6, 3.05);   // 일각문 지붕도 기와골·막새·서까래
  }
  const rectRing = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]];

  const KOR_LOW_LV = [];   /* 1214: 아래 마당 평탄면을 위 마당(영현당) 뒤에 다시 적용 — 위 마당 가장자리 6 m 비탈이 아래 마당 담·연못 테를 덮던 것 */
  // 아래 흰 마당(파청헌·함소연): 기와 돌담 두른 마사토 마당, 동쪽(화장실 쪽) 일각문, 돌 수로, 정자 + 네모 연못
  { const g = frame('한국정원 · 파청헌 마당', -107.9, 136.1, 62, 18,   /* 구글 위성 1212: 남쪽 담·북쪽 담 선을 재 보니 4.5 m 북쪽 → (-2,-4) */ { flat: [11, 18.6] }), Rr = rng(31), W = 21.5, D = 36.7; KOR_LOW_LV.push({ x: g.position.x, z: g.position.z, ang: 62 * Math.PI / 180, hw: 11, hd: 18.6, y: g.position.y, f: 1.2 });
    NOFILL.push(rectPts(W, D).map(p => local(g, p[0], p[1])));
    const wc = pin('K-WC') ? pins.filter(p => p.key === 'K-WC').sort((a, b) => Math.hypot(a.x + 106, a.z - 140) - Math.hypot(b.x + 106, b.z - 140))[0] : null;
    // 문 자리: 담 네 변 중 화장실에 가장 가까운 변의 가운데
    const sides = [[0, [0, -D / 2]], [1, [W / 2, 0]], [2, [0, D / 2]], [3, [-W / 2, 0]]].map(([i, p]) => ({ i, p, d: wc ? Math.hypot(local(g, ...p)[0] - wc.x, local(g, ...p)[1] - wc.z) : i }));
    const gate = sides.sort((a, b) => a.d - b.d)[0], segLen = gate.i % 2 ? D : W;
    tileWall(g, rectRing(W, D), { gaps: [{ i: gate.i, t: segLen / 2, w: 2.4 }] });
    sosulmun(g, gate.p[0], gate.p[1], gate.i % 2 ? Math.PI / 2 : 0, 1.9);
    paint(gg => { gg.fillStyle = '#00ff00'; const P = rectPts(W - 1, D - 1).map(p => local(g, p[0], p[1])); gg.beginPath(); P.forEach((p, i) => i ? gg.lineTo(p[0], p[1]) : gg.moveTo(p[0], p[1])); gg.closePath(); gg.fill(); });
    // 돌 수로 (긴 축 따라)
    const k7 = pin('K-7'), k6 = pin('K-6'), toL = (p) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), dx = p[0] - g.position.x, dz = p[1] - g.position.z; return [dx * c - dz * s, dx * s + dz * c]; };
    // 위성 사진: 어두운 네모 연못 (-110.5, 136), 그 동쪽 정자 지붕 (-100, 135.5) — 핀보다 6–8 m 남쪽. 사진(연못 왼쪽·정자 오른쪽)과 맞음
    const pv = toL([-100, 132]), pd = toL([-110.5, 136]);   // 구글 위성 1212(cmp_kor): 큰 짙은 지붕 (-104..-95,128..137) 가운데. 연못은 이전 판독 그대로
    hanok(g, { x: pv[0], z: pv[1], w: 5.4, d: 4.2, bays: 2, walls: 'half' });
    // 함소연(한국일보·GQ): 계류 물이 ㄷ자로 돌며 네모 연못 둘을 이룸, 연못마다 가운데 둥근 돌(천원지방). 장대석 호안, 마당보다 0.6 m 낮은 수면
    { const sq = 4.6, gap = 2.2, cx = pd[0], cz = pd[1];
      for (const s2 of [-1, 1]) { const ox = cx + s2 * (sq / 2 + gap / 2);
        for (const [w, d, x, z] of [[sq + .8, .4, ox, cz - sq / 2 - .2], [sq + .8, .4, ox, cz + sq / 2 + .2], [.4, sq, ox - sq / 2 - .2, cz], [.4, sq, ox + sq / 2 + .2, cz]]) add(g, box(w, 2.8, d, x, -3.15, z), M.graniteSlab);   /* 1214 krsheet1: 회색 장대석 테가 드러나지 않게 윗면을 테 돌 밑(-.35)으로 */
        add(g, box(sq, .02, sq, ox, -.45, cz), M.water, false); add(g, box(sq, .3, sq, ox, -1.1, cz), M.blackMat, false);
        const st = add(g, bushGeo.clone().scale(.58, .22, .52), std({ color: 0x45413b, roughness: 1, envMapIntensity: .2 })); st.position.set(ox, -.42, cz); }   /* krsheet0 5줄: 밝은 회갈 납작 돌 */   /* 1214 영상 krsheet0 끝줄: 물 위로 낮게 뜬 납작한 둥근 돌 한 장 */   /* 드론 점검: 흰 공 → 짙은 자연석 섬 */
      // ㄷ자 물길: 두 연못을 뒤(북)쪽으로 잇고, 양 끝은 마당 밖 계류로
      add(g, box(sq * 2 + gap + 1.2, .02, .7, cx, -.42, cz - sq / 2 - 1.1), M.water, false); for (const s2 of [-1, 1]) add(g, box(sq * 2 + gap + 2, 3.2, .25, cx, -3.2, cz - sq / 2 - 1.1 + s2 * .48), M.graniteSlab);
      if (level) { const q = local(g, cx, cz - 1); level({ x: q[0], z: q[1], ang: -g.rotation.y, hw: sq + gap / 2 + 2.4, hd: sq / 2 + 3.6, y: g.position.y, f: 2.5 }); }   /* 1214 검토3: 연못 둘레 띠 끝이 낮은 땅 위로 절벽처럼 드러남 → 띠 밑 땅을 마당 높이로(연못 파기보다 먼저) */
      if (level) { const L = { x: local(g, cx, cz - .25)[0], z: local(g, cx, cz - .25)[1], ang: -g.rotation.y, hw: sq + gap / 2 + .2, hd: sq / 2 + 1.0, y: g.position.y - 1.2, f: .1, kind: 'min' }; level(L); KOR_LOW_LV.push(L); }   /* 1214: 남쪽 파기가 띠 바깥 끝까지 와 띠 옆면이 절벽처럼 → 북쪽(물길)으로 0.25 m 옮겨 줄임 */
      // 파낸 가장자리가 드러나지 않게: 연못 무리 둘레 마당 높이의 장대석 띠(폭 1.4 m) + 속을 메우는 판(연못 사이·물길 앞)
      const yardSand = std({ color: 0x7d6c58, roughness: 1, envMapIntensity: .3 });   /* 1214: 매끈한 판 → 마사토 결 */
      { const X0 = -(sq + gap / 2 + .4), X1 = -X0, Z0 = cz - sq / 2 - 1.6, Z1 = cz + sq / 2 + .4, b = 1.4, y0 = -.39, hh = .4;
        for (const [w, d, x, z] of [[X1 - X0 + 2 * b, b, cx, Z0 - b / 2], [X1 - X0 + 2 * b, b, cx, Z1 + b / 2], [b, Z1 - Z0, cx + X0 - b / 2, (Z0 + Z1) / 2], [b, Z1 - Z0, cx + X1 + b / 2, (Z0 + Z1) / 2]]) if (false) add(g, box(w, hh + 1, d, x, y0 - 1, z), yardSand);   /* 1214 검토8·krsheet1 1줄: 마사토 마당이 거친 돌 테까지 바로 옴 → 바깥 띠 끔(파기 범위를 줄여 띠 없이도 절벽 안 보임) */   /* 1214 투어 k8a: 바깥 모서리 밑이 파여 떠 보임 → 윗면은 그대로 두고 아래로 1 m 더 */
        add(g, box(gap - .4, hh, sq + .4, cx, y0, cz), yardSand); add(g, box(X1 - X0, hh, .2, cx, y0, cz - sq / 2 - .5), yardSand); }   /* 1214 사진 02 함소연: 판석 띠 없이 마사토 마당이 거친 돌 테까지 바로 옴 */
      /* 1214 영상·사진(함소연): 연못 테는 매끈한 판석이 아니라 모난 자연 화강석 덩이를 한 켜 둘러 놓음 */
      { const Rk = rng(3131), rim = []; for (const s2 of [-1, 1]) { const ox = cx + s2 * (sq / 2 + gap / 2); for (let k = 0; k < 4; k++) for (let t = 0; t < 1; t += .16 + Rk() * .06) { const e = sq + .3, u = -e / 2 + e * t, [x, z] = [[ox + u, cz - e / 2], [ox + e / 2, cz + u], [ox - u, cz + e / 2], [ox - e / 2, cz - u]][k], sz = .45 + Rk() * .35;
          rim.push({ x, y: -.28, z, w: sz * 1.9, h: sz * .55, d: sz * .95, ry: (k % 2 ? Math.PI / 2 : 0) + (Rk() - .5) * .18 }); } }
        /* 1214 검토5·krsheet1 1줄: 테 돌은 윗면이 평평한 큰 화강석 덩이(모서리만 둥글게 깎임) → 상자를 약간 흔든 덩이 */
        const blk = (() => { const gb = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2), P2 = gb.attributes.position, Rb2 = rng(3134); for (let i = 0; i < P2.count; i++) { const x = P2.getX(i), y = P2.getY(i), z = P2.getZ(i), c = Math.abs(x) > .49 && Math.abs(z) > .49 ? .82 : 1; P2.setXYZ(i, x * c * (.92 + Rb2() * .12), y > 0 ? .5 - Rb2() * .06 : -.5, z * c * (.92 + Rb2() * .12)); } gb.computeVertexNormals(); return gb; })();
        tintInst(inst(g, blk, rim, dryStone), 3133, [.6, .59, .56], .14)   /* 1214 krsheet1: 베개 같은 둥근 돌 → 모난 회색 화강석 덩이 */; } }
    EXTRA_TREES.push({ x: local(g, pd[0] + 5.6, pd[1] + 2.4)[0], z: local(g, pd[0] + 5.6, pd[1] + 2.4)[1], k: 1, s: .55 });
    for (const [fx, fz, k] of [[-8, -14, 2], [8, 13, 0], [-8, 12, 3]]) { const w = local(g, fx, fz); EXTRA_TREES.push({ x: w[0], z: w[1], k, s: .45 }); }   // 드론 점검: 마당 나무
    for (let i = 0; i < 48; i++) { const sd = i % 4, u = (Rr() - .5) * .9; const x = sd < 2 ? u * (W - 2) : (sd === 2 ? -1 : 1) * (W / 2 - 1.1), z = sd < 2 ? (sd ? -1 : 1) * (D / 2 - 1.1) : u * (D - 2); if (Math.abs(x - gate.p[0]) < 2.2 && Math.abs(z - gate.p[1]) < 2.2) continue; bush(g, x, .3, z, .4 + Rr() * .35, pick(Rr, [0x3f5a2a, 0x4a6438, 0x55603a])); }   // 드론 점검 2차: 담 안쪽 회양목 띠
    LOG.push('한국정원 파청헌 마당: 기와 돌담·일각문·수로·정자·네모 연못(함소연)');
  }
  // 위 흰 마당(영현당·재예당·청유원·원주암)
  { const g = frame('한국정원 · 영현당 마당', -123.4, 113.7, 59, 19,   /* 같은 보정 (-2,-4) */ { flat: [14.4, 17] }), Rr = rng(32), W = 28.4, D = 33.7;
    NOFILL.push(rectPts(W, D).map(p => local(g, p[0], p[1])));
    /* 1214 걷기 점검: 북쪽 담 가운데 문이 영현당 기단(담 위에 걸친 집) 속에 묻혀 있었음 → 영현당 자리는 담을 끊어 집이 담을 잇게 하고, 북쪽 문은 서쪽으로 9 m 옮김 */
    const yq = k14 => { const c = Math.cos(g.rotation.y), s2 = Math.sin(g.rotation.y), dx = k14[0] - g.position.x, dz = k14[1] - g.position.z; return [dx * c - dz * s2, dx * s2 + dz * c]; };
    const kq = pin('K-14') ? yq(pin('K-14')) : [0, D / 2], onN = Math.abs(kq[1] - D / 2) < 4, gN = -9; for (const zz of [D / 2 - 3.5, D / 2 + 3]) { const w = local(g, gN, zz); CLEAR.push({ x: w[0], z: w[1], r: 3.2 }); }   /* 1214 걷기 렌더: 북문 안팎 바로 앞을 막던 나무 비움 */
    tileWall(g, rectRing(W, D), { gaps: [{ i: 0, t: W / 2, w: 2.4 }, { i: 2, t: W / 2 - gN, w: 2.4 }, ...(onN ? [{ i: 2, t: W / 2 - kq[0], w: 8.2 }] : [])] });
    sosulmun(g, 0, -D / 2, 0, 1.9); sosulmun(g, gN, D / 2, 0, 1.9);   // 1214: 담 틈마다 소슬 일각문(빈 구멍 → 문)
    for (const [fx, fz, k, sc] of [[-11, -14, 2, .42], [11, -13.5, 3, .4], [-12.9, 14.6, 0, .4], [10.5, 14, 2, .38]]) { const w = local(g, fx, fz); EXTRA_TREES.push({ x: w[0], z: w[1], k, s: sc }); }   // 4차 점검: 텅 빈 흰 마당 네 귀퉁이에 느티·소나무
    paint(gg => { gg.fillStyle = '#00ff00'; const P = rectPts(W - 1, D - 1).map(p => local(g, p[0], p[1])); gg.beginPath(); P.forEach((p, i) => i ? gg.lineTo(p[0], p[1]) : gg.moveTo(p[0], p[1])); gg.closePath(); gg.fill(); });
    const toL = (p) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), dx = p[0] - g.position.x, dz = p[1] - g.position.z; return [dx * c - dz * s, dx * s + dz * c]; };
    const k14 = pin('K-14'), k15 = pin('K-15'), k16 = pin('K-16');
    // 영현당(사진): 용반연 물가 돌축대 위에 마루를 띄운 집, 반은 방·반은 난간 마루. 핀 자리 그대로(마당 밖 물가)
    if (k14) { const q = toL(k14); hanok(g, { x: q[0], z: q[1], w: 7.2, d: 4.2, walls: 'half', raised: 1.7, bays: 3 }); }
    // 재예당(사진): 담에 끼운 집, 반은 트인 마루·반은 방
    { const q = toL([-133, 115.6]); hanok(g, { x: q[0], z: q[1], w: 8.6, d: 4.4, walls: 'half', bays: 3, ry: -.05 }); }   // 구글 위성: 마당 서쪽 긴 지붕 (-133,115.6) 9×4.5 m, 62°
    { const q = toL([-111, 117.4]); hanok(g, { x: q[0], z: q[1], w: 6, d: 4.2, walls: true, bays: 3, ry: 1.344 }); }   // 위성: 마당 남쪽 가장자리의 작은 지붕
    // 원주암(사진): 위에 소나무 한 그루가 선 큰 물고기 바위
    if (k16) { const q = toL(k16); const m = add(g, (() => { const g0 = mergeVertices(new THREE.IcosahedronGeometry(1, 4)), pp = g0.attributes.position;   /* 1214 투어: 세분2는 가까이서 큰 면이 각져 보임 → 세분4 + 잔 요철 */
              for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), n = 1 + .17 * Math.sin(x * 3 + 1.3) * Math.sin(y * 2.6 + 4.1) + .11 * Math.sin(z * 4.1 + 2.2) + .08 * Math.sin(x * 9 + y * 7 + z * 5) + .045 * Math.sin(x * 23 - z * 19 + y * 13) - .09 * Math.abs(Math.sin(x * 5.5 + z * 3.7 - y * 2)) - .05 * Math.abs(Math.sin(z * 8.3 - x * 4.4 + y * 6));   /* 능선형 잡음 = 갈라진 바위 결 */ pp.setXYZ(i, x * n * (y < 0 ? 1 + y * .25 : 1), (y < 0 ? y * .3 : y * .8) * n, z * n * (y < 0 ? 1 + y * .25 : 1)); }   /* 밑은 안쪽으로 오므려 땅에 묻힘 */
              g0.computeVertexNormals(); return g0; })().scale(2.4, 1.5, 2.0), std({ map: T.conc, bumpMap: T.conc, bumpScale: 6, color: 0x6a645c, roughness: .95, envMapIntensity: .3 }));   /* 검토6(krsheet1 2줄 3칸): 매끈한 갈색 덩이 → 짙은 회색 모난 바위 */ { const w = local(g, q[0], q[1]); m.position.set(q[0], heightAt(w[0], w[1]) - g.position.y + .2, q[1]); } m.rotation.y = .7;   // 드론 점검: 매끈한 갈색 자연석(묻힘)
      { const w = local(g, q[0] + 1.6, q[1] + .8); EXTRA_TREES.push({ x: w[0], z: w[1], k: 0, s: .32 }); } }   // 막대+공 분재 대신 바위 곁 작은 소나무
    for (let i = 0; i < 40; i++) { const sd = i % 4, u = (Rr() - .5) * .9; const x = sd < 2 ? u * (W - 2) : (sd === 2 ? -1 : 1) * (W / 2 - 1.2), z = sd < 2 ? (sd ? -1 : 1) * (D / 2 - 1.2) : u * (D - 2); bush(g, x, .3, z, .4 + Rr() * .35, pick(Rr, [0x3f5a2a, 0x4a6438, 0x55603a])); }   // 드론 점검: 마당 한가운데 흩뿌린 연두 공 대신 담 안쪽 1 m 띠 식재
    for (const [fx, fz, k] of [[-.36, -.38, 3], [.38, .34, 0], [-.42, .16, 2]])   /* 1214: 북문(x −9) 앞을 막아 귀퉁이 쪽으로 */ { const w = local(g, fx * W, fz * D); EXTRA_TREES.push({ x: w[0], z: w[1], k, s: .45 + Rr() * .1 }); }   // 드론 점검(SBS t19): 마당마다 5–8 m 나무 몇 그루
    LOG.push('한국정원 영현당 마당: 기와 돌담·영현당·재예당·원주암');
  }
  if (level) KOR_LOW_LV.forEach(L => level({ ...L }));
  // 섬휘루: 물가의 누각(마루를 띄운 정자)
  { const g = frame('K-10 섬휘루', -148.1, 142.3, 45, 6); hanok(g, { w: 7, d: 4.4, raised: 1.6, bays: 3, walls: 'half' }); }
  { const c = pin('K-11'); if (c) { const g = frame('K-11 서섬암', c[0], c[1], 0, 0), m = add(g, rockGeo(rng(111), 2.2, 1.0), std({ map: T.leaf, bumpMap: T.leaf, bumpScale: 1.5, color: 0x7a746a, roughness: .85 })); m.position.y = .9;   /* 드론 점검: 검은 알 → 회갈 자연석, 반쯤 묻음 */ } }
  // 경외암
  // 경외암(사진): 한옥이 아니라 송판 노출 콘크리트 담으로 둘러싼 빈 마당 + 유리 벽 방(나무 천장). 마당 담 한쪽에 네모 창
  { const g = frame('K-31 경외암', -213.4, 1.9, 179, 11, { pc: .5, flat: [5.2, 11.2] }), kConc = std({ map: T.conc, color: 0xe6dcc8, roughness: .9, envMapIntensity: .4 });   /* 1214 검토3: 보랏빛 회색·얼룩 → 선곡서원과 같은 따뜻한 송판 콘크리트 */
    plinth(g, rectPts(10, 22), .15, [M.graniteSlab, kConc]);
    add(g, box(9.4, 3.2, 7, 0, .15, -7), M.glass); add(g, box(10, .45, 7.6, 0, 3.35, -7), kConc);
    for (const s of [-1, 1]) add(g, box(.4, 3.2, 7, s * 4.8, .15, -7), kConc); add(g, box(10, 3.2, .4, 0, .15, -10.6), kConc);
    for (const s of [-1, 1]) add(g, box(.4, 5.2, 14.6, s * 4.8, .15, 3.7), kConc);
    add(g, box(3.8, 5.2, .4, -3.1, .15, 10.8), kConc); add(g, box(3.8, 5.2, .4, 3.1, .15, 10.8), kConc); add(g, box(2.4, 2.6, .4, 0, 2.75, 10.8), kConc);
    add(g, box(6, .12, 1.4, 0, .15, -2.6), M.graniteSlab);
    // 한국일보·Wallpaper: 좌종 뒤 통창 너머 담 안 마당에 고요한 물과 마사토
    add(g, box(8.6, .3, 9, 0, -.05, 4.8), M.sandPink, false); add(g, box(6.4, .02, 6.6, 0, .26, 5), M.waterBlack, false); for (const [w, d, x, z] of [[6.8, .2, 0, 1.6], [6.8, .2, 0, 8.4], [.2, 6.8, -3.3, 5], [.2, 6.8, 3.3, 5]]) add(g, box(w, .12, d, x, .2, z), M.graniteSlab, false); }
  // 서낭당 나무 둘레 솟대
  { const c = pin('K-2'); if (c) { const g = frame('K-2 솟대', c[0], c[1], 0, 0), Rr = rng(2); CLEAR.push({ x: c[0], z: c[1], r: 9 });   /* 1214 검토4(krsheet0): 솟대는 나무 그늘 아닌 트인 하늘 아래 */
    /* 1214 영상 krsheet0(남도돌담길): 솟대 = 전봇대 같은 T자 각목이 아니라 가늘고 굽은 검은 장대(3–4.5 m) 꼭대기에 목이 긴 나무 새 한 마리 */
    const poleM = std({ color: 0x2b2622, roughness: .9 }), birdM = std({ color: 0x35302b, roughness: .8 }), body = new THREE.SphereGeometry(1, 10, 6), seg = new THREE.CylinderGeometry(.75, 1, 1, 6).translate(0, .5, 0);
    for (let i = 0; i < 9; i++) { const a = Rr() * TAU, r = 3 + Rr() * 5, h = 3 + Rr() * 1.6, x0 = r * Math.cos(a), z0 = r * Math.sin(a);
      let px = x0, py = 0, pz = z0; const n = 3; for (let k = 0; k < n; k++) { const L = h / n, tx = (Rr() - .5) * .22, tz = (Rr() - .5) * .22, rad = .06 - k * .012, m = add(g, seg, poleM); m.scale.set(rad, L, rad); m.position.set(px, py, pz); m.rotation.set(tz, 0, -tx); px += Math.sin(tx) * L; pz += Math.sin(tz) * L; py += Math.cos(tx) * Math.cos(tz) * L; }
      const yaw = Rr() * TAU, bg = new THREE.Group(); bg.position.set(px, py + .03, pz); bg.rotation.y = yaw; bg.scale.setScalar(.5); g.add(bg);   /* 1214 메덩내 렌더: 새 몸길이 ~1 m 가 멀리서 원반(버섯)처럼 보임 → 실제 솟대 새 크기(40–50 cm)로 */
      const bd = new THREE.Mesh(body, birdM); bd.scale.set(.34, .11, .11); bg.add(bd);
      const nk = new THREE.Mesh(seg, birdM); nk.scale.set(.03, .36, .03); nk.position.set(.24, .02, 0); nk.rotation.z = -.55; bg.add(nk);
      const hd = new THREE.Mesh(body, birdM); hd.scale.set(.08, .055, .055); hd.position.set(.24 + Math.sin(.55) * .36, .02 + Math.cos(.55) * .36, 0); bg.add(hd);
      const bk = new THREE.Mesh(seg, birdM); bk.scale.set(.012, .16, .012); bk.position.copy(hd.position); bk.rotation.z = -1.5; bg.add(bk);
      const tl = new THREE.Mesh(body, birdM); tl.scale.set(.16, .02, .07); tl.position.set(-.36, .05, 0); tl.rotation.z = .2; bg.add(tl); } } }

  // 남도돌담길 계단밭 (SBS 드론 2025.8 + 위성 줄무늬): 비탈을 등고선 따라 휘는 자연석 축대로 깎은 밭·논 — 벼·청보리·고추·가지·목화
  //   0.5 m 격자 전용 메시: 평평한 단(작물 색)과 그 사이 가파른 축대(돌 색). 단 높이 0.7 m
  { const Rr = rng(404), st = .7, d = .25, TER = [[[-113, 151], [-101, 146], [-86, 141], [-84, 152], [-88, 162], [-96, 170], [-104, 176], [-109, 176], [-111, 167]]];   // 구글 위성 1212: 계단밭은 동쪽 한 덩어리뿐(서쪽 (-145..-123)은 숲·마사토 길이라 뺌)
    const CROP = [[.44, .56, .23], [.36, .44, .2], [.52, .42, .3], [.47, .58, .25], [.58, .54, .3]]   /* 드론 점검: 벼 초록·짙은 작물·갈아엎은 흙을 번갈아 */, STONE = [.62, .58, .52];   // 영상 w2YcZnh80A8 12:00–14:00: 대부분 벼(초록~익는 황록)
    const banks = [];
    let nT = 0;
    for (const poly of TER) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; poly.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
      x0 -= d; z0 -= d; x1 += d; z1 += d; const yb = heightAt(poly[0][0], poly[0][1]), nx = Math.ceil((x1 - x0) / d) + 1, nz = Math.ceil((z1 - z0) / d) + 1, K = [], IN = [], RIM = [], pos = [], col = [], idx = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * d, z = z0 + j * d; IN.push(pip([x, z], poly)); K.push(Math.round((heightAt(x, z) - yb) / st)); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, k = K[q], x = x0 + i * d, z = z0 + j * d;
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const ii = i + a, jj = j + b; return ii >= 0 && jj >= 0 && ii < nx && jj < nz && K[jj * nx + ii] !== k; });   /* 단벽 위아래 줄 모두 돌색 */
        const rim = !IN[q] && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => { const ii = i + a, jj = j + b; return ii >= 0 && jj >= 0 && ii < nx && jj < nz && IN[jj * nx + ii]; }); RIM.push(rim);
        pos.push(x, rim ? heightAt(x, z) + .02 : yb + k * st + .3, z); const c = rim ? STONE : edge ? STONE : CROP[((k % 5) + 5) % 5], v = (.58 + Rr() * .18) * (.88 + .12 * Math.sin((x * .8 + z) * 9));   /* 어둡게 + 모 줄 무늬 */ col.push(Math.pow(c[0] * v, 2.2), Math.pow(c[1] * v, 2.2), Math.pow(c[2] * v, 2.2)); }   // 정점 색은 선형값
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; const ok = q2 => IN[q2] || RIM[q2]; if (!(ok(a) && ok(b) && ok(c) && ok(e))) continue; if (!(IN[a] || IN[b] || IN[c] || IN[e])) continue; idx.push(a, c, b, b, c, e); }   /* 둘레 한 칸 = 땅으로 내려가는 치마(떠 보이던 가장자리) */
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, std({ vertexColors: true, roughness: .95, side: THREE.DoubleSide })); m.receiveShadow = true; m.castShadow = true; m.name = '계단밭'; root.add(m); nT += idx.length / 6;
      /* 1214 검토3·영상 krsheet0: 단이 색 띠로만 보임 → 단마다 빽빽한 벼·부추꽃 포기(풀포기 인스턴스, 무릎 높이). 단벽 줄·바깥 테는 뺌 */
      { const RICE = ['#7da03a', '#8fb040', '#6f9a34', '#9db84a'], CHIVE = ['#7f9c48', '#e6ead8'], Rc = rng(4050 + nT % 97);
        for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i, k = K[q]; if (!IN[q] || Rc() < .2) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => K[(j + b) * nx + i + a] !== k)) continue;
          const band = ((k % 5) + 5) % 5; if (band === 2) continue;   // 고추·가지 줄은 기존 덤불
          const pal = band === 4 ? CHIVE : RICE; MOUND_TUFTS.push({ x: x0 + i * d + (Rc() - .5) * .2, y: yb + k * st + .3, z: z0 + j * d + (Rc() - .5) * .2, t: 0, s: .6 + Rc() * .15, rgb: band === 4 && Rc() < .35 ? CHIVE[1] : pal[Math.floor(Rc() * (band === 4 ? 1 : pal.length))] }); } }   /* 검토6: 벼·부추는 무릎 아래 고른 밭 */
      if (level) level({ poly, kind: 'quant', y: yb, st, f: 1 });   // 밑 지형도 같이 깎아 메시 아래로 숨김
      // 메쌓기 축대: 높은 이웃 칸과 맞닿은 칸마다 막돌 두 켜(영상 10:36·11:20)
      for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i, k = K[q]; if (!IN[q]) continue;
        for (const [a2, b2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q2 = (j + b2) * nx + i + a2; if (!IN[q2] || K[q2] <= k) continue; const x = x0 + (i + a2 * .5) * d, z = z0 + (j + b2 * .5) * d, ry = Math.atan2(b2, a2);
          for (let h = 0; h < Math.min(5, Math.round((K[q2] - k) * st / .19) + 1); h++) { const sh = (h & 1) * .25 * (a2 ? 0 : 1), sv = (h & 1) * .25 * (b2 ? 0 : 1); banks.push({ x: x + sv + (Rr() - .5) * .06, y: yb + k * st + .1 + h * .19, z: z + sh + (Rr() - .5) * .06, w: .2 + Rr() * .1, h: .17 + Rr() * .05, d: .3 + Rr() * .1, ry: -ry + (Rr() - .5) * .3 }); } } }   /* 검토6(krsheet0 1줄): 축대 돌은 0.2–0.35 m 둥근 잔돌을 켜켜이 */   /* 1214 투어: 하나 걸러 놓아 축대 면이 회색 판으로 비침 → 칸마다 엇갈려 쌓은 막돌로 면을 다 덮음(krsheet0) */
      /* 1214 투어: 바깥 테(밭 → 땅) 낙차도 매끈한 회색 치마로 보임 → 높이차만큼 막돌 */
      for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (!IN[q]) continue; const top = yb + K[q] * st + .3;
        for (const [a2, b2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q2 = (j + b2) * nx + i + a2; if (IN[q2]) continue; const x = x0 + (i + a2 * .6) * d, z = z0 + (j + b2 * .6) * d, g0 = heightAt(x, z), dh = top - g0; if (dh < .25) continue; const ry = Math.atan2(b2, a2);
          for (let h = 0; h < Math.min(8, Math.ceil(dh / .19)); h++) { const o = (h & 1) * .25; banks.push({ x: x + (b2 ? o : 0) + (Rr() - .5) * .06, y: g0 + .08 + h * .19, z: z + (a2 ? o : 0) + (Rr() - .5) * .06, w: .2 + Rr() * .1, h: .17 + Rr() * .05, d: .3 + Rr() * .1, ry: -ry + (Rr() - .5) * .3 }); } } }
      // 이랑 작물(고추·가지·목화) 몇 줄
      for (let k = 0; k < 260; k++) { const x = x0 + Rr() * (x1 - x0), z = z0 + Rr() * (z1 - z0); if (!pip([x, z], poly)) continue; const kk = Math.round((heightAt(x, z) - yb) / st); if (((kk % 5) + 5) % 5 !== 2) continue; bush(root, x, yb + kk * st + .38, z, .25 + Rr() * .12, pick(Rr, [0x3f5a2a, 0x4f6b32, 0x5d7a3a])); }
    }
    tintInst(inst(root, rockG0, banks, dryStone), 4041, [.7, .68, .64], .14);
    LOG.push(`남도돌담길 계단밭: 0.5 m 격자 ${nT}칸, 단 0.7 m (구역은 위성 줄무늬·드론 영상 기준)`);
  }
  // 남도돌담길 (영상 Mountain Path TV 2:18·2:50): 마사토 길 양옆 갓 없는 낮은 자연석 담(약 1 m), 한쪽은 논 — 계단밭 사이로 언덕을 휘어 오름
  { const P = [[-111, 182], [-115.5, 172], [-118.5, 162], [-118, 157]], cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1]))), Rr = rng(44), items = [];
    const N = Math.ceil(cv.getLength() / .55);
    paint(gg => { gg.strokeStyle = '#00ff00'; gg.lineWidth = 2.6; gg.lineCap = 'round'; gg.beginPath(); for (let i = 0; i <= 60; i++) { const p = cv.getPointAt(i / 60); i ? gg.lineTo(p.x, p.z) : gg.moveTo(p.x, p.z); } gg.stroke(); });
    for (let i = 0; i <= N; i++) { const t = i / N, p = cv.getPointAt(t), tg = cv.getTangentAt(t), nx = -tg.z, nz = tg.x;
      for (const s2 of [-1, 1]) { const x = p.x + nx * s2 * 1.55, z = p.z + nz * s2 * 1.55, y = heightAt(x, z), ry = -Math.atan2(tg.z, tg.x);
        items.push({ x, y: y + .12, z, w: .42 + Rr() * .12, h: .34 + Rr() * .1, d: .4, ry: ry + (Rr() - .5) * .4 });
        items.push({ x: x + tg.x * .27, y: y + .5, z: z + tg.z * .27, w: .36 + Rr() * .1, h: .28 + Rr() * .08, d: .36, ry: ry + (Rr() - .5) * .5 });
        items.push({ x: x - tg.x * .1, y: y + .82, z: z - tg.z * .1, w: .3 + Rr() * .1, h: .22 + Rr() * .06, d: .33, ry: ry + (Rr() - .5) * .5 }); } }
    tintInst(inst(root, stoneG, items, dryStone), 45, [.68, .65, .6], .16);
    LOG.push(`남도돌담길: 마사토 길 + 양옆 낮은 자연석 담 돌 ${items.length}`);
  }
  // K-8 무영원 (기욤 고스 드 고르, 세계일보·한국일보): 먹빛 물을 채운 둥근 '검은 연못', 둘레로 방사형으로 세운 돌판이 화단 경계, 은쑥 등 자생 여러해살이
  { const c = null && pin('K-8'); if (c) {   /* 사용자 1213 '일단 빼기': 위성에 둥근 검은 연못이 안 보여 꺼둠(코드는 남김) */ const g = frame('K-8 무영원', c[0], c[1], 0, 9, { flat: [10] }), Rr = rng(8);
    add(g, ring(3.4, 3.9, -2, .25), [M.graniteDark, M.graniteDark]); add(g, prism(arcPts(3.45, 0, TAU, 64).slice(0, -1), -.2, .12), M.waterBlack, false);
    const slab = std({ color: 0x77746c, roughness: .9 }), items = [];
    for (let k = 0; k < 36; k++) { const a = k / 36 * TAU; for (let j = 0; j < 4; j++) { const r = 4.6 + j * 1.3 + (k % 2) * .5; if (r > 9) continue; items.push({ x: r * Math.cos(a), y: .02, z: r * Math.sin(a), w: 1.1 + Rr() * .3, h: .14 + Rr() * .1, d: .55, ry: -a }); } }   // 드론 점검: 세운 판이 태양광 패널처럼 보여 → 바닥에 눕힌 방사형 돌판
    inst(g, unitBox, items, slab);
    for (let i = 0; i < 220; i++) { const a = Rr() * TAU, r = 4.2 + Rr() * 4.8; bush(g, r * Math.cos(a), .05, r * Math.sin(a), .18 + Rr() * .22, pick(Rr, [0x8a9480, 0x7e8a72, 0x6f7f60, 0x939a86])); }
    // 문인석 길: 무영원으로 이어지는 길가 돌 문인석 6
    /* 사용자 1212: 원기둥+공 머리 문인석이 사람처럼 보임 → 사람 형상 없이 거친 선돌로 */
    const stones = [];
    for (let i = 0; i < 6; i++) { const x = -12 - (i >> 1) * 3.5, z = (i % 2 ? 1 : -1) * 1.8, h = 1.1 + Rr() * .5, w = .45 + Rr() * .2;
      stones.push({ x, y: h * .35, z, w, h, d: w * .8, ry: Rr() * TAU }); }
    tintInst(inst(g, rockGeo(rng(856), 1, 1.1), stones, dryStone), 857, [.55, .53, .49], .12);
    LOG.push('K-8 무영원: 검은 원형 연못 + 방사형 세운 돌판 + 은쑥 화단, 문인석 길 6'); } }
  // K-21 유생돌정원: 모래 위 크고 작은 바위 40여 개, 선 바위 섞임
  { const c = [-136.7, 44.8] /* 1214 사진 31: 취병루 계단 바로 앞 모래 마당(핀은 26 m 남쪽이었음) → 취병루 정면에서 11 m */, g = frame('K-21 유생돌정원', c[0], c[1], 0, 15), Rr = rng(21); NOFILL.push([[-11, -9], [11, -9], [11, 9], [-11, 9]].map(p => [c[0] + p[0], c[1] + p[1]]));
    // 드론 점검 1212(IROJE 수직 사진): 흰 바위 무더기가 아니라 직사각형 자갈 마당(약 18×14 m)에 회색 선돌 40여 개를 느슨한 2 m 격자로 세움
    g.rotation.y = 34 * Math.PI / 180;
    if (level) level({ poly: rectPts(21, 17).map(p => local(g, p[0], p[1])), y: 7.17, kind: 'flat', f: 4 });   /* 1214: 취병루 바닥(선곡서원 광장 높이)과 같은 평평한 모래 마당 — 둔덕이 돌을 덮던 것 */
    paintPoly(g, rectPts(19, 15));
    CLEAR.push({ x: g.position.x, z: g.position.z, r: 22 });   // 둘레 나무 비워 한옥 쪽에서 보이게
    /* 1214 영상(유생돌정원 앞을 걸으며)·사진 30/31: 선돌이 작지 않음 — 높이 0.9–2.6 m, 폭 1–2.2 m 모난 큰 바위가 2.5 m 안팎 간격, 짙은 회색과 밝은 회색이 섞임, 바닥은 밝은 마사 */
    /* 1214 사진 30·31: 모난 선돌이 아니라 둥근 큰 바위(지름 1.3–2.6 m, 높이 1–2.4 m)가 모래 마당에 약 3 m 간격, 짙은 회색과 밝은 회색이 반반 */
    /* 1214 영상(krsheet3 2줄): 둥근 덩어리만이 아니라 평평한 면이 진 모난 화강 덩어리 → 두 가지는 깎은 면(12면체 꼭짓점 흔들어 평면 음영), 하나는 둥근 바위 */
    const facet = k => { const R = rng(2140 + k), gm = new THREE.DodecahedronGeometry(1, 0), p = gm.attributes.position, seen = new Map();
      for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, [.8 + R() * .35, .8 + R() * .35, .8 + R() * .35]); const f = seen.get(key); p.setXYZ(i, p.getX(i) * f[0], Math.max(-.75, p.getY(i)) * f[1], p.getZ(i) * f[2]); }
      const ng = gm.toNonIndexed(); ng.computeVertexNormals(); return ng; };
    { const geos = [facet(0), facet(1), facet(2)]   /* 검토6(krsheet3): 둥근 바위 없이 모두 깨진 덩이 */, sets = [[], [], [], [], [], []];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { if (Rr() < .15) continue; const sx = -7.5 + i * 3 + (Rr() - .5) * 1.4, sz = -6 + j * 3 + (Rr() - .5) * 1.4, wq = local(g, sx, sz), sc = .8 + Rr() * .6, h = sc * (1.25 + Rr() * .9);
        sets[(i * 5 + j) % 3 + (Rr() < .3 ? 3 : 0)].push({ x: sx, y: heightAt(wq[0], wq[1]) - g.position.y - .25 + h * .5, z: sz, w: sc * (.95 + Rr() * .55), h, d: sc * (.75 + Rr() * .4), ry: Rr() * TAU }); }   /* 1214 검토4·krsheet3 2–3줄: 넓적한 덩이보다 곧추선 모난 선돌(높이 > 폭) */
      sets.forEach((st, k) => { if (!st.length) return; const im = inst(g, geos[k % 3], st.map(o => ({ ...o, y: o.y - o.h * .14, w: o.w * .72, h: o.h * .78, d: o.d * .72 })), dryStone); tintInst(im, 2122 + k, k < 3 ? [.62, .61, .58] : [.5, .49, .47], .14);   /* 1214 검토8·ir01: 검정에 가까움 → 중간 회색 */ }); }   /* 1214 krsheet3 2–3줄 재대조: 돌은 높이 1–2 m, 대부분 짙은 회색(일부 거의 검정), 흰 돌 거의 없음 */
    /* 1214 검토3·영상 krsheet3 1–2줄: 돌 사이·마당 가장자리에 키 큰 억새·그라스 무리 → 마당 둘레 띠(가장자리 2.5 m)에 빽빽하게, 안쪽엔 드문드문 */
    { const Rg = rng(2160); for (let k = 0; k < 300; k++) { const sx = (Rg() - .5) * 21, sz = (Rg() - .5) * 17, edge = Math.max(Math.abs(sx) - 8, Math.abs(sz) - 6); if (edge < 0 && Rg() < .95) continue;   /* krsheet3: 돌밭 안은 거의 맨 모래 */ const cc = Rg() < .5 ? 0 : 4; for (let m = 0; m < 4; m++) { const w = local(g, sx + (Rg() - .5) * .7, sz + (Rg() - .5) * .7); MOUND_TUFTS.push({ x: w[0], y: heightAt(w[0], w[1]), z: w[1], t: 0, rgb: cc ? '#8a9451' : '#a8a066', s: 1.9 + Rg() * .8 }); } } }   /* 검토4: 억새는 1–1.5 m */
    LOG.push('K-21 유생돌정원: 자갈 마당 + 선돌 격자');
  }

  // 북쪽 흰 마당(선곡서원·지일당·취병루·독락의 탑): 돌 포장 마당 위 송판 콘크리트 건물들
  // 선곡서원(IROJE 승효상): IROJE 수직 드론 사진에서 건물 윤곽을 따라 그린 뒤(사진 px), 구글 위성(완공 후)의 네 모서리에 맞춘 닮음 변환으로 월드에 올림(잔차 ≤2 m)
  //   위 = 네모 고리 건물(속 마당·배롱나무), 서쪽 긴 동 → 남쪽 끝 가로 동(취병루, 필로티 위 트인 마루), 그 사이 아래 마당(돌 포장), 동쪽 옥연 위로 내민 상자
  let SEONGOK_POND = null, SEONGOK_KEEP = null;
  { const DS = .1412, D0 = [462.25, 506];
    const g = frame('한국정원 · 선곡서원', -156.35, 24.14, -34.03, 26, { keepTrees: true, pc: .5 }), Rr = rng(41);
    const L = (px, py) => [(px - D0[0]) * DS, (py - D0[1]) * DS], P = a => a.map(q => L(q[0], q[1])), W = a => P(a).map(q => local(g, q[0], q[1]));
    const toL = (p) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), dx = p[0] - g.position.x, dz = p[1] - g.position.z; return [dx * c - dz * s, dx * s + dz * c]; };
    const stepM = std({ map: T.conc, color: 0xd9d3c8, roughness: .85 }), sgGlass = std({ color: 0x8e9ba2, metalness: .55, roughness: .05, envMapIntensity: 1.6 }), sgFrame = std({ color: 0xecebe6, roughness: .6 }), sgPave = std({ map: T.setts, color: 0xbcb4a6, roughness: .9 })   /* 검토: 밝은 화강 고삽석 #C9C3B6 */, sgWood = std({ color: 0x8a4c30, roughness: .65 });
    const Y0 = g.position.y, UP = 1.2, H1 = 3.8, wh = std({ map: T.conc, color: 0xe6dcc8, roughness: .88 }), capW = std({ map: T.conc, color: 0xeee6d6, roughness: .85 });   /* 1214 영상 krsheet2: 그늘에서 갈색으로 죽어 한 단 밝힘, 지붕 끝 흰 띠 → 같은 송판 콘크리트 갓 */   /* 검토: 따뜻한 베이지 #C6BCA8 */   /* 1214 영상: 하얗지 않고 따뜻한 회베이지 송판 */   // 1213: 김용관 사진 — 밝은 웜그레이 송판(예전 색은 그늘에서 갈색으로 가라앉음)   // 영상 jHyoAZLv0tE 8:38: 따뜻한 회베이지 송판 콘크리트
    const RING = [[375, 397], [488, 340], [565, 470], [452, 527]], VOID = [[418, 411], [484, 382], [521, 459], [452, 488]];
    const WING = [[427, 497], [452, 503], [452, 611], [427, 611]], BAR = [[427, 611], [566, 611], [566, 643], [427, 643]], PLAZA = [[452, 503], [548, 503], [548, 611], [452, 611]];
    const BOXP = [[548, 536], [594, 530], [597, 551], [551, 557]];
    if (level) { level({ poly: W(RING), y: Y0 + UP, kind: 'flat', f: 5 }); level({ poly: W([...PLAZA.slice(0, 2), ...BAR.slice(1, 3), [427, 643], [427, 497]]), y: Y0 + .15, kind: 'flat', f: 5 }); }
    for (const q of [[470, 440, 15], [500, 570, 13], [450, 600, 9]]) { const w = local(g, ...L(q[0], q[1])); CLEAR.push({ x: w[0], z: w[1], r: q[2] }); }
    // 위 마당 + 고리 건물: 기단(화강석) 위에 송판 콘크리트 고리, 흰 지붕 판
    plinth(g, P(RING), UP, [M.graniteSlab, M.conc]);
    /* 1214 사진 32: 광장 계단은 고리 벽에 막히지 않고 서쪽 날개와 북카페 상자 사이 트인 틈으로 속마당까지 올라감 → 고리 남쪽 변(k=2)을 t .60–.85 에서 끊음(걸어서 속마당 진입) */
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], SPANS = k => k === 2 ? [[0, .60], [.85, 1]] : [[0, 1]];
    { const ring = P(RING), vo = P(VOID); for (let k = 0; k < 4; k++) for (const [t0, t1] of SPANS(k)) { const q = [lerp2(ring[k], ring[(k + 1) % 4], t0), lerp2(ring[k], ring[(k + 1) % 4], t1), lerp2(vo[k], vo[(k + 1) % 4], t1), lerp2(vo[k], vo[(k + 1) % 4], t0)];
        add(g, prism(q, UP, UP + H1, []), wh); add(g, prism(q, UP + H1, UP + H1 + .35, []), capW);
        for (const poly of [ring, vo]) wallSeg(g, lerp2(poly[k], poly[(k + 1) % 4], t0), lerp2(poly[k], poly[(k + 1) % 4], t1), .45, .25, wh, UP + H1 + .35);   // 드론 점검: 지붕 판 가장자리 난간벽(IROJE 사진)
        const ma = lerp2(ring[k], vo[k], .5), mb = lerp2(ring[(k + 1) % 4], vo[(k + 1) % 4], .5); wallSeg(g, lerp2(ma, mb, t0), lerp2(ma, mb, t1), .08, .5, M.glass, UP + H1 + .35); } }   // 천창 띠
    { const v = P(VOID); for (let k = 0; k < 4; k++) for (const [t0, t1] of SPANS(k)) { const a = lerp2(v[k], v[(k + 1) % 4], t0), b = lerp2(v[k], v[(k + 1) % 4], t1), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const gl = add(g, box(len - .6, H1 - .7, .06, 0, 0, 0), sgGlass); gl.position.set(m[0], UP + .3, m[1]); gl.rotation.y = -ang;
      /* 1214 영상(krsheet2 속마당): 속마당 면은 검은 유리 띠가 아니라 흰 창틀의 키 큰 창 — 세로 살 1.1 m 간격, 문 높이 가로 살, 아래 0.3 m 콘크리트 턱 */
      const fr = [], ca = Math.cos(ang), sa = Math.sin(ang), n0 = Math.round((len - .6) / 1.1);
      for (let i = 0; i <= n0; i++) { const u = -(len - .6) / 2 + i * (len - .6) / n0; fr.push({ x: m[0] + ca * u, y: UP + .3, z: m[1] + sa * u, w: .09, h: H1 - .7, d: .14, ry: -ang }); }
      for (const hy of [UP + .3, UP + 2.45, UP + H1 - .45]) fr.push({ x: m[0], y: hy, z: m[1], w: len - .6, h: .08, d: .14, ry: -ang });
      inst(g, unitBox, fr, sgFrame, false); } }
    add(g, prism(P(VOID), UP - .02, UP + .04, []), sgPave, false);   // 1214 영상: 속마당은 회갈 벽돌 포장   // 드론 점검: 속마당이 파란 구멍 → 회색 돌 포장(IROJE 수직 사진)
    { const q = local(g, ...L(468, 448)); EXTRA_TREES.push({ x: q[0], z: q[1], k: 2, s: .32 }); }   // 배롱나무
    // 계단: 위 마당 → 아래 마당 (고리 남쪽 변 아래)
    /* 1214 걷기 점검: 계단이 고리 기단 속에 묻혀 막혔음 → 고리 남쪽 모서리(비스듬)에 직각으로, 틈(t .60–.85) 가운데에서 광장으로 내려가는 7단(폭 3.4 m, 단 너비 0.34 m) */
    const RSTEP = (() => { const r2 = P(RING)[2], r3 = P(RING)[3], C = lerp2(r2, r3, .725), ex = r3[0] - r2[0], ez = r3[1] - r2[1], el = Math.hypot(ex, ez), e = [ex / el, ez / el], n = [-e[1], e[0]]; return { C, e, n: n[1] > 0 ? n : [-n[0], -n[1]], ang: Math.atan2(ez, ex) }; })();
    for (let k = 0; k < 7; k++) { const c = [RSTEP.C[0] + RSTEP.n[0] * (k + .5) * .34, RSTEP.C[1] + RSTEP.n[1] * (k + .5) * .34], h = .3 + (UP - .3) * (7 - k) / 8, m = add(g, box(3.4, h + 1, .36, 0, -1, 0), stepM); m.position.set(c[0], 0, c[1]); m.rotation.y = -RSTEP.ang; }
    // 아래 마당: 돌 포장
    plinth(g, P(PLAZA), .3, [sgPave, sgPave]);   // 1214 영상: 광장도 회색 벽돌 포장(흰 타일 아님)   // 1213: .15 는 다듬은 땅과 겹쳐 모래가 비침 → 한 단 올림
    // 1213 사용자 '중앙 광장 디테일': IROJE 2층 평면·김용관 사진(reference/web/seongok) — 취병루로 오르는 가운데 계단 + 양옆 낮은 화단, 서원 고리 쪽 계단 옆 작은 수반과 가는 물길, 연못 쪽 화강석 단 두 켜와 물로 내민 돌판
    { const S2 = std({ map: T.conc, color: 0xd9cdbb, roughness: .9 }), lg = std({ map: T.conc, color: 0xe8e4dc, roughness: .8 }), soil = std({ color: 0x3d3428, roughness: 1 });
      const bx = (x0, y0, x1, y1, h0, h1, m) => { const a = L(x0, y0), b = L(x1, y1); return add(g, box(Math.abs(b[0] - a[0]), h1 - h0, Math.abs(b[1] - a[1]), (a[0] + b[0]) / 2, h0, (a[1] + b[1]) / 2), m); };
      // 취병루 가운데 계단(광장 → 위 마루 3.2 m): 12단
      for (let k = 0; k < 12; k++) bx(489, 590 + k * 2.2, 516, 590 + (k + 1) * 2.2 + .4, .3, .3 + (k + 1) * .242, lg);
      /* 1214 검토(사진 32, ir10): 계단마다 흰 세로살 난간(살 간격 0.1 m, 높이 1.1 m, 위 손잡이) */
      { const rw = std({ color: 0xe6e6e2, roughness: .5 }), bal = [];
        const rail = (px, py0, py1, hf) => { const pts = []; for (let py = py0; py <= py1 + 1e-6; py += .1 / .1412) { const q = L(px, py), y = hf(py); bal.push({ x: q[0], y, z: q[1], w: .02, h: 1.1, d: .02 }); pts.push(new THREE.Vector3(q[0], y + 1.1, q[1])); }
          if (pts.length > 1) add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, .025, 5), rw, false); };
        for (const px of [489.3, 515.7]) rail(px, 590, 616.4, py => .3 + Math.min(12, Math.max(0, Math.floor((py - 590) / 2.2) + 1)) * .242);
        for (const sd of [-1.75, 1.75]) { const pts = []; for (let k = 0; k <= 7; k++) { const u = Math.min(7, k) * .34, q = [RSTEP.C[0] + RSTEP.n[0] * u + RSTEP.e[0] * sd, RSTEP.C[1] + RSTEP.n[1] * u + RSTEP.e[1] * sd], y = .3 + (UP - .3) * (7 - Math.min(6, k)) / 8; bal.push({ x: q[0], y, z: q[1], w: .02, h: 1.1, d: .02 }); pts.push(new THREE.Vector3(q[0], y + 1.1, q[1])); } add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .025, 5), rw, false); }
        inst(g, unitBox, bal, rw, false); }
      // 양옆 낮은 화단(송판 콘크리트 테두리, 흙 + 풀)
      const Rq = rng(4171);
      for (const [x0, x1] of [[466, 487], [519, 546]]) { bx(x0, 593, x1, 611, .3, .85, S2); bx(x0 + 1.2, 594.2, x1 - 1.2, 609.8, .85, .87, soil);
        for (let i = 0; i < 9; i++) { const q = L(x0 + 2 + Rq() * (x1 - x0 - 4), 595.5 + Rq() * 13); bush(g, q[0], .87, q[1], .22 + Rq() * .18, pick(Rq, [0x7d8a4a, 0x8c8a50, 0x6f7d42])); } }
      // 고리 쪽 계단 옆 작은 수반 + 남쪽 화단까지 가는 물길(폭 0.35 m)
      bx(462, 524, 476, 535, .3, .62, S2); bx(463.2, 525.2, 474.8, 533.8, .55, .58, M.water);   // 1214: 계단 서쪽 옆으로 옮긴 수반(사진 32 물확)
      { const a = L(471.5, 535), b = L(474, 593); add(g, box(Math.abs(b[0] - a[0]), .05, Math.abs(b[1] - a[1]), (a[0] + b[0]) / 2, .27, (a[1] + b[1]) / 2), M.water, false); bx(470.8, 535, 471.5, 593, .3, .34, lg); bx(474, 535, 474.7, 593, .3, .34, lg); }
      // 연못 쪽 가장자리: 화강석 단 두 켜 + 물 쪽 옹벽, 물로 내민 돌판
      bx(546, 503, 549.5, 612, -.15, .3, lg); bx(549.5, 503, 553, 612, -1.8, -.15, lg);
      bx(549, 590, 579, 598, -1.8, .22, lg);
      // 독락의 탑: IROJE 평면·사진 — 광장 끝 연못 속에 선 가는 송판 콘크리트 탑, 꼭대기를 비스듬히 자름(높이 약 15 m)
      /* 1214 검토(사진 32·35, krsheet1): 탑은 2단 매스가 아니라 한 덩어리 판상 — 넓은 면 4.5 m × 깊이 2.2 m, 높은 쪽 16 m → 폭 0.35 지점부터 한 방향으로 비스듬히 잘려 낮은 쪽 12.5 m.
         밑동 통로는 덧붙인 문틀이 아니라 매스를 파낸 관통 구멍(폭 2.0 · 높이 3.2 m, 한쪽 모서리에서 0.6 m 안), 속에 0.25 m 두께 안쪽 틀이 0.3 m 들어가 있음 */
      { const c = L(557, 563), TW = 4.5, TD = 2.2, x0 = -TW / 2, ox0 = x0 + .6, ox1 = ox0 + 2.0, yb = .3, yo = yb + 3.2;
        const sh = new THREE.Shape([[x0, yo], [TW / 2, yo], [TW / 2, 12.5], [x0 + .35 * TW, 16], [x0, 16]].map(q => new THREE.Vector2(q[0], q[1])));
        const tg = new THREE.ExtrudeGeometry(sh, { depth: TD, bevelEnabled: false }); tg.translate(0, 0, -TD / 2); const tw = add(g, tg, wh); tw.position.set(c[0], 0, c[1]);
        add(g, box(TW, yb + 2.5, TD, c[0], -2.5, c[1]), wh);
        add(g, box(ox0 - x0, yo - yb, TD, c[0] + (x0 + ox0) / 2, yb, c[1]), wh); add(g, box(TW / 2 - ox1, yo - yb, TD, c[0] + (ox1 + TW / 2) / 2, yb, c[1]), wh);
        for (const sx of [ox0 + .125, ox1 - .125]) add(g, box(.25, yo - yb, TD - .6, c[0] + sx, yb, c[1]), wh); add(g, box(ox1 - ox0, .25, TD - .6, c[0] + (ox0 + ox1) / 2, yo - .25, c[1]), wh);
        add(g, box(ox1 - ox0, .02, TD, c[0] + (ox0 + ox1) / 2, yb, c[1]), M.setts, false); }
      // 위 마당(속마당): 배롱나무 둥근 화단 + 긴 돌 의자
      { const q = L(468, 448);   /* 1214 영상: 속마당 나무 화단은 둥근 것이 아니라 낮은 네모 콘크리트 화분(≈2.4 m) */
        { const pl = add(g, prism(rectPts(2.5, 2.5), UP, UP + .45, [rectPts(2.1, 2.1)]), [S2, S2]); pl.position.set(q[0], 0, q[1]); pl.rotation.y = 34.03 * Math.PI / 180 * 0; const d1 = add(g, box(2.1, .05, 2.1, q[0], UP + .36, q[1]), std({ color: 0x7a3a2e, roughness: 1 })); }   /* 검토(kr03640): 적갈색 멀치 */
        const v = P(VOID), a = v[2], b = v[3], m = [(a[0] * .7 + b[0] * .3), (a[1] * .7 + b[1] * .3)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), bn = add(g, box(4.2, .45, .55, 0, 0, 0), lg); bn.position.set(m[0] - Math.sin(ang) * -.9, UP, m[1] + Math.cos(ang) * -.9); bn.rotation.y = -ang; }
      SEONGOK_KEEP = W([[436, 490], [553, 490], [553, 600], [582, 586], [582, 602], [566, 650], [436, 650]]);   // 연못 바위가 광장·탑 둘레로 넘어오지 않게
    }
    // 서쪽 긴 동: 2층 송판 콘크리트, 마당 쪽 면에 둥근 창 띠
    plinth(g, P(WING), .15, [M.conc, M.conc]); add(g, prism(P(WING), .15, .15 + H1 + UP, []), wh); add(g, prism(P(WING), .15 + H1 + UP, .5 + H1 + UP, []), capW);
    for (let k = 0; k < 7; k++) { const q = L(452.3, 512 + k * 14); const w = add(g, new THREE.CylinderGeometry(.55, .55, .1, 28).rotateZ(Math.PI / 2), M.glass); w.position.set(q[0], 2.6, q[1]); const r = add(g, new THREE.TorusGeometry(.57, .035, 6, 32).rotateY(Math.PI / 2), M.conc); r.position.copy(w.position); }
    // 남쪽 끝 가로 동 = 취병루: 아래로 걸어 지나고 위는 트인 마루(흰 난간·판 지붕)
    { const b = P(BAR), x0 = b[0][0], x1 = b[1][0], z0 = b[0][1], z1 = b[2][1], zc = (z0 + z1) / 2, dz = z1 - z0, Lx = x1 - x0, fl = 2.8;
      for (let k = 0; k <= 8; k++) { const x = x0 + .3 + k * (Lx - .6) / 8; for (const s2 of [-1, 1]) { add(g, box(.5, fl, .5, x, .15, zc + s2 * (dz / 2 - .4)), wh); add(g, box(.5, 2.8, .5, x, fl + .4, zc + s2 * (dz / 2 - .4)), wh); } }
      add(g, box(Lx, .4, dz, (x0 + x1) / 2, fl, zc), wh); add(g, box(Lx + .5, .45, dz + .5, (x0 + x1) / 2, fl + 3.2, zc), capW);
      /* 1214 사진 31(취병루 정면): 필로티 양 끝에 V자 사선 버팀대 — 아래 한 점에서 위 판 두 모서리로 */
      for (const xe of [x0 + 1.2, x1 - 1.2]) for (const s2 of [-1, 1]) for (const sx of [-1, 1]) { const zf = zc + s2 * (dz / 2 - .4), A = new THREE.Vector3(xe, .2, zf), B = new THREE.Vector3(xe + sx * 1.0, fl, zf), m = add(g, box(.28, A.distanceTo(B), .28, 0, -A.distanceTo(B) / 2, 0), wh);
        m.position.copy(A.clone().add(B).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); }
      const bars = []; for (let x = x0; x <= x1; x += .14) for (const s2 of [-1, 1]) bars.push({ x, y: fl + .4, z: zc + s2 * (dz / 2 - .15), w: .025, h: 1.05, d: .025 }); inst(g, unitBox, bars, M.white, false);
      for (const s2 of [-1, 1]) add(g, box(Lx, .05, .05, (x0 + x1) / 2, fl + 1.45, zc + s2 * (dz / 2 - .15)), M.white); }
    // 1213: 예전 '옥연 위로 내민 상자'·'위성 흰 네모 탑'은 드론 사진의 탑 꼭대기를 잘못 읽은 것 → 광장 끝 탑 하나로 합침. 둥근 창 둘은 고리 동 남쪽 면(사진 wp_o9)
    { const a = P(RING)[3], b = P(RING)[2], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx0 = Math.sin(ang), nz0 = -Math.cos(ang);
      // 광장 쪽 면(북카페): 사진 wp_8e·평면 6 — 좁은 송판 기둥 사이 통유리, 끝 쪽은 막힌 벽에 둥근 창
      for (let t = .46; t <= .95; t += .06) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, f = add(g, box(.35, H1 - .1, .55, 0, 0, 0), wh); f.position.set(x - nx0 * .3, UP, z - nz0 * .3); f.rotation.y = -ang; }
      { const t0 = .44, t1 = .97, x = a[0] + (b[0] - a[0]) * (t0 + t1) / 2, z = a[1] + (b[1] - a[1]) * (t0 + t1) / 2, L2 = len * (t1 - t0);
        /* 1214 영상(krsheet2 4·5줄): 기둥 사이 안쪽 벽 = 붉은 나무 판 벽에 흰 창틀 키 큰 창이 칸마다 하나씩, 둥근 작은 창도 섞임 */
        const wd = add(g, box(L2, H1 - .3, .08, 0, 0, 0), sgWood); wd.position.set(x - nx0 * .05, UP + .1, z - nz0 * .05); wd.rotation.y = -ang;
        const fr = [], pn = [], ca = Math.cos(ang), sa = Math.sin(ang); for (let t = t0 + .03; t < t1 - .02; t += .06) { const u = (t - (t0 + t1) / 2) * len, cx = x + ca * u - nx0 * .1, cz = z + sa * u - nz0 * .1;
          pn.push({ x: cx, y: UP + .5, z: cz, w: 1.0, h: 2.6, d: .03, ry: -ang }); for (const du of [-.52, .52]) fr.push({ x: cx + ca * du, y: UP + .45, z: cz + sa * du, w: .08, h: 2.7, d: .1, ry: -ang }); fr.push({ x: cx, y: UP + 3.1, z: cz, w: 1.12, h: .08, d: .1, ry: -ang }); fr.push({ x: cx, y: UP + .45, z: cz, w: 1.12, h: .08, d: .1, ry: -ang }); }
        inst(g, unitBox, pn, sgGlass, false); inst(g, unitBox, fr, sgFrame, false); }
      /* 1214 사진 32: 둥근 창 둘은 북카페 상자의 서쪽 끝면(계단 틈 쪽)에 */
      { const vo = P(VOID), po = lerp2(a, b, .40), pi = lerp2(vo[3], vo[2], .40), dx = a[0] - b[0], dz = a[1] - b[1], dl = Math.hypot(dx, dz), ux = dx / dl, uz = dz / dl;
        for (const f of [.3, .62]) { const q = lerp2(po, pi, f), w = add(g, new THREE.CylinderGeometry(.55, .55, .1, 28).rotateX(Math.PI / 2), M.glass); w.position.set(q[0] + ux * .02, UP + 2.2, q[1] + uz * .02); w.rotation.y = Math.atan2(ux, uz);
          const r = add(g, new THREE.TorusGeometry(.57, .035, 6, 32), M.conc); r.position.copy(w.position); r.rotation.y = w.rotation.y; } } }
    // 옥연: 드론 사진의 연못 윤곽(마당 동쪽, 동쪽 가장자리는 큰 바위)
    SEONGOK_POND = W([[550, 452], [600, 447], [640, 458], [662, 500], [667, 560], [655, 605], [625, 640], [566, 646], [552, 612], [549, 560], [550, 500]]);
    LOG.push('선곡서원: IROJE 드론 사진 윤곽 → 구글 위성 네 점 닮음 변환(축척 0.141 m/px, -34°)');
  }

  /* ==================== 물: 공식 지도 물 도형(G) — 옥연·용반연은 고른 수면, 메덩내·문파샘길 등 좁은 물길은 비탈 따라 흐르는 수면 ====================
     조사(세계일보·한국일보·공식): 메덩내=사람이 쌓은 400 m 계류(자연석), 용반연=주변보다 한 단 높은 옥빛 연못(물이 바위 넘어 떨어짐), 옥연=서원 아래마당 동쪽 연못(놓은 돌 호안),
     문파샘길=경주솔밭 속 포석정처럼 굽은 물길. 땅은 수면 아래로 파고(level poly), 가장자리엔 자연석. */
  let nWater = 0; const bankRocks = [];
  /* 1214 선곡 사진(ir03·wp_8eWU3SE74)·krsheet1: 물가 바위는 둥근 빵이 아니라 면이 진 회백 화강석 → 20면체(세분 1)를 위치 잡음으로 흔들고 평면 음영 */
  const rockG = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, k = [1.3, 4.1, 2.7];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .2 * Math.sin(x * 3 + k[0]) * Math.sin(y * 2.6 + k[1]) + .14 * Math.sin(z * 4.1 + k[2]); p.setXYZ(i, x * n, y * n * .62, z * n * (.85 + .3 * Math.abs(x))); }   /* 밑면을 깎으면 기존 배치 높이에서 떠 보임 → 옛 돌과 같은 깊이 */
    g.computeVertexNormals(); return g; })();
  const densify = (o, st) => { const q = []; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / st)); for (let k = 0; k < n; k++) q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return q; };
  const polyArea = o => { let A = 0; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; A += a[0] * b[1] - b[0] * a[1]; } return Math.abs(A / 2); };
  const polyLen = o => { let L = 0; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; };
  const WATER_NAMES = { G1: '옥연', G2: '옥연 물길', G3: '문파샘길', G4: '샘', G5: '용반연', G6: '함소연 물길', G7: '함소연 물길', G8: '함소연 물길', G9: '메덩내', G10: '메덩내 (빨래터)' };
  if (waterCand?.korean) for (const q of waterCand.korean.cand.filter(c => c.kind === 'grey')) {
    const roi = waterCand.korean.roi, o0 = (q.id === 'G1' && SEONGOK_POND) ? SEONGOK_POND : q.o.map(p => toM(p[0] + roi[0], p[1] + roi[1], 'korean')), o = densify(o0, 1.2), Rr = rng(500 + nWater);
    const A = polyArea(o0), widthM = 2 * A / polyLen(o0), pond = widthM > 5;
    const h0 = o.map(p => heightAt(p[0], p[1]));
    let mesh;
    if (pond) {   // 고른 수면: 둘레 땅 높이의 하위 25 %
      const hs = [...h0].sort((a, b) => a - b), lvl = hs[Math.floor(hs.length * .25)] - (q.id === 'G5' ? -.35 : .25);   // 용반연은 한 단 높음
      if (level) level({ poly: o0, y: lvl - .9, kind: 'min', f: 1.6 });
      const wg = new THREE.ShapeGeometry(new THREE.Shape(o.map(p => new THREE.Vector2(p[0], -p[1]))), 8); wg.rotateX(-Math.PI / 2); wg.translate(0, lvl, 0);
      mesh = new THREE.Mesh(wg, M.water); root.add(mesh);
      for (let k = 0; k < o.length; k++) { if (q.id === 'G1' && SEONGOK_KEEP && pip(o[k], SEONGOK_KEEP)) continue; const p = o[k], big = Rr() < .25, sc = big ? 1.1 + Rr() * 1.1 : .45 + Rr() * .5; bankRocks.push({ x: p[0] + (Rr() - .5) * .6, y: lvl + sc * .12, z: p[1] + (Rr() - .5) * .6, w: sc * (1 + Rr() * .5), h: sc * (.7 + Rr() * .5), d: sc, ry: Rr() * TAU }); }
    } else {      // 흐르는 물: 둘레 각 점의 원래 땅보다 0.35 m 아래 수면, 땅은 0.8 m 파 냄
      const sh = new THREE.Shape(o.map(p => new THREE.Vector2(p[0], -p[1]))), wg = new THREE.ShapeGeometry(sh, 4); wg.rotateX(-Math.PI / 2);
      const pp = wg.attributes.position; for (let k = 0; k < pp.count; k++) pp.setY(k, heightAt(pp.getX(k), pp.getZ(k)) - .38);   // 파기 전 땅 기준
      const bedY = []; for (let k = 0; k < o.length; k += 6) { const a = o[k], b = o[(k + Math.floor(o.length / 2)) % o.length], t = .3 + Rr() * .4, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 4) bedY.push([x, heightAt(x, z) - .62, z]); }
      if (level) level({ poly: o0, kind: 'sub', dep: .85, f: 1.4 });
      wg.computeVertexNormals(); mesh = new THREE.Mesh(wg, M.water); root.add(mesh);
      for (let k = 0; k < o.length; k++) { if (Rr() < .25) continue; const p = o[k], sc = (q.id === 'G3' ? .5 : 1) * (.3 + Rr() * .55); bankRocks.push({ x: p[0], y: h0[k] - (q.id === 'G3' ? .25 : .5) + sc * .3, z: p[1], w: sc * (1 + Rr() * .6), h: sc * .8, d: sc, ry: Rr() * TAU }); }
      for (const [x, y, z] of bedY) bankRocks.push({ x, y, z, w: .5 + Rr() * .4, h: .35, d: .45, ry: Rr() * TAU });   // 물속 돌
    }
    mesh.receiveShadow = true; mesh.name = '물 ' + q.id + ' ' + (WATER_NAMES[q.id] || '');
    // 옥연(G1): 징검돌
    /* 1214 한국정원 영상(krsheet3 3–5줄) 경주솔밭: 굽은 물길 둘레는 빽빽한 숲이 아니라 줄기 굽은 키 큰 소나무가 5–6 m 간격으로 듬성듬성, 바닥은 풀밭 → 숲을 비우고 기존 소나무를 다시 심음 */
    if (q.id === 'G3') { let sx = 0, sz = 0; o0.forEach(p => { sx += p[0]; sz += p[1]; }); const cx = sx / o0.length, cz = sz / o0.length, Rp = rng(3303); CLEAR.push({ x: cx, z: cz, r: 19 });
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = cx + i * 5.6 + (Rp() - .5) * 2.4, z = cz + j * 5.6 + (Rp() - .5) * 2.4; if (Math.hypot(x - cx, z - cz) > 18) continue;
        let dmin = 1e9; for (const p of o0) dmin = Math.min(dmin, Math.hypot(p[0] - x, p[1] - z)); if (dmin < 1.6 || pip([x, z], o0)) continue; EXTRA_TREES.push({ x, z, k: Rp() < .7 ? 1 : 0, s: .8 + Rp() * .35 }); }
      /* 1214 검토·영상: 솔밭 바닥은 고른 잔디가 아니라 밟혀 드러난 흙에 풀이 듬성 → 마사 칸을 반투명 얼룩으로 겹쳐 칠함 */
      if (paint) paint(gg => { if (gg.__conc) return; const R2 = rng(3304); for (let k = 0; k < 70; k++) { const a = R2() * TAU, r = Math.sqrt(R2()) * 17, rx = 1 + R2() * 3, rz = .8 + R2() * 2.2; gg.fillStyle = `rgba(0,255,0,${(.3 + R2() * .45).toFixed(2)})`; gg.beginPath(); gg.ellipse(cx + r * Math.cos(a), cz + r * Math.sin(a), rx, rz, R2() * Math.PI, 0, TAU); gg.fill(); } }); }
    if (q.id === 'G1') { let sx = 0, sz = 0; o0.forEach(p => { sx += p[0]; sz += p[1]; }); const cx = sx / o0.length, cz = sz / o0.length, y = mesh.geometry.attributes.position.getY(0);
      { const sl = []; for (let i = 0; i < 9; i++) sl.push({ x: cx - 8 + i * 1.9, y: y - .02, z: cz + Math.sin(i * .8) * 1.5, w: .55 + .1 * Math.sin(i * 2.3), h: .3, d: .42, ry: .6 * Math.sin(i * 1.7) }); tintInst(inst(root, stoneG, sl, dryStone), 3306, [.62, .6, .57], .1); }   /* 검토6(krsheet1 4줄): 흰 네모 판 → 물 위 0.15 m 솟은 회색 모난 징검돌 */   /* 1214 krsheet1: 징검돌은 밝은 회색 화강석 */
      { const Rd = rng(3305); for (let k = 0; k < o.length; k += Math.max(3, Math.floor(o.length / 16))) { const p = o[k], dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1, off = 2.2 + Rd() * 1.5, x = p[0] + dx / L * off, z = p[1] + dz / L * off; if (SEONGOK_KEEP && pip([x, z], SEONGOK_KEEP)) continue; bed(root, x, z, 0, .7 + Rd() * .5, heightAt(x, z) - .05, Rd, [0xf7f5f0, 0xf7f5f0, 0xf7f5f0, 0xefe6b8], 2.4); } }   /* 1214 krsheet1 4–5줄: 옥연 둘레 바위 틈마다 흰 구절초 무더기 */   /* 1214 검토(사진 36 옥연): 둥근 조약돌 → 평평한 장방형 화강 판석 징검돌 1.2×0.6 m */
      for (let k = 0; k < o.length; k += 2) { const p = o[k], dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1; if (SEONGOK_KEEP && pip(p, SEONGOK_KEEP)) continue; for (let r = 0; r < 2; r++) { const off = 1.4 + r * 1.6 + Rr() * .8, sc = .8 + Rr() * 1.1; bankRocks.push({ x: p[0] + dx / L * off, y: heightAt(p[0] + dx / L * off, p[1] + dz / L * off) - .2 + sc * .2, z: p[1] + dz / L * off, w: sc * (1 + Rr() * .5), h: sc * .75, d: sc, ry: Rr() * TAU }); } } }   // 드론 점검: 옥연 둘레 화강석 바위 띠 4–5 m
    nWater++;
  }
  /* 1214 투어(g5c): 비탈 물가 바위 밑이 낮은 쪽에서 0.3–0.6 m 떠 보임 → 발자국 낮은 쪽까지 내려 묻음(최대 키의 절반) */
  for (const b of bankRocks) { const r = .7 * Math.max(b.w, b.d); let hm = heightAt(b.x, b.z); for (let a = 0; a < 8; a++) hm = Math.min(hm, heightAt(b.x + Math.cos(a * .785) * r, b.z + Math.sin(a * .785) * r)); const gap = (b.y - .78 * b.h) - (hm - .08); if (gap > 0) b.y -= Math.min(gap, .5 * b.h); }
  tintInst(inst(root, rockG, bankRocks, dryStone, true), 46, [.6, .6, .59], .18);   /* 1214 영상(krsheet0·3): 물가 돌은 갈색 빵 덩어리가 아니라 밝은 회베이지 자연석 */
  LOG.push(`물: 공식 지도 물 도형 ${nWater}곳 — 연못은 고른 수면, 계류는 비탈 따라 흐름, 자연석 호안 ${bankRocks.length}개`);

  flushInstances();
  // 거울 기둥·갓 지붕 아랫면: 주변(숲·광장)을 비추도록 이데아 한가운데에서 찍은 큐브맵. 숲까지 올린 뒤 한 번 찍음
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cubeCam = new THREE.CubeCamera(.5, 2000, cubeRT);
  { const c = [-63.5, 226.0]; cubeCam.position.set(c[0], baseY(c[0], c[1], 10) + 2, c[1]); S.add(cubeCam); }
  M.mirror.envMap = cubeRT.texture; M.mirror.envMapIntensity = 1;
  for (const f of POST) f();   /* 지형이 모두 확정된 뒤 */
  const refresh = () => { root.visible = false; cubeCam.update(renderer, S); root.visible = true; };
  // 바닥 식재 채우기(드론 점검 1212: 길 사이 맨땅이 너무 많음 — 위성·드론 영상은 억새·숙근초·관목으로 70–85% 덮임)
  //   L = [{x, y, z, t}] t 0 = 풀포기(억새·그라스, 가는 잎 다발), 1 = 낮은 관목 덩이
  const tuftGeo = (() => { const pos = [], col = [], Rt = rng(77); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + Rt() * .4, lean = .15 + Rt() * .3, h = .6 + Rt() * .45, w = .018, ca = Math.cos(a), sa = Math.sin(a);
      const bx = ca * .06, bz = sa * .06; pos.push(bx - sa * w, 0, bz + ca * w, bx + sa * w, 0, bz - ca * w, ca * lean, h, sa * lean); col.push(.62, .62, .55, .62, .62, .55, 1.3, 1.25, 1.1); }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g2.computeVertexNormals(); return g2; })();
  const tuftMat = std({ vertexColors: true, roughness: .9, side: THREE.DoubleSide });
  let fillMeshes = [];
  function fill(L) {
    fillMeshes.forEach(m => { root.remove(m); m.dispose(); }); fillMeshes = [];
    L = L.concat(MOUND_TUFTS);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), Rf = rng(91), up = new THREE.Vector3(0, 1, 0);
    const TU = ['#b0a676', '#a19a68', '#bdb084', '#97935f', '#c4b488', '#8f8c58'], SH = ['#6b7442', '#7d7a4a', '#5a6a38', '#748048', '#6f7a44', '#8a7448', '#7b8450'];
    for (const [t, geo, mat, pal, cs] of [[0, tuftGeo, tuftMat, TU, false], [1, bushGeo, M.foliage, SH, true]]) {
      const P = L.filter(p => p.t === t); if (!P.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, P.length); im.castShadow = cs; im.receiveShadow = true;
      P.forEach((p, i) => { const s = (t ? .35 + Rf() * .45 : .45 + Rf() * .5) * (p.s || 1); q.setFromAxisAngle(up, Rf() * TAU); v.set(p.x, p.y + (t ? s * .35 : -.02), p.z); sc.set(s * (t ? 1.2 : 1), s * (t ? .8 : 1), s * (t ? 1.2 : 1)); m4.compose(v, q, sc); im.setMatrixAt(i, m4);
        c.set(p.rgb || pal[p.c != null && Rf() < .8 ? p.c % pal.length : Math.floor(Rf() * pal.length)]).convertSRGBToLinear().multiplyScalar(.85 + Rf() * .3);   /* 드리프트마다 한 색이 주 */ im.setColorAt(i, c); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.name = t ? '바닥 관목' : '바닥 풀포기'; root.add(im); fillMeshes.push(im); }
    LOG.push(`바닥 식재 채우기: 풀포기 ${L.filter(p => !p.t).length} + 관목 ${L.filter(p => p.t).length}`);
  }
  return { refresh, group: root, clear: CLEAR, notree: NOTREE, extraTrees: EXTRA_TREES, log: LOG, fill, nofill: NOFILL, barriers: BARR };
}

// 다각형 안 판정 (xz)
function pip(pt, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
