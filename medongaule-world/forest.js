/* ============ 나무·숲 ============
   ez-tree(MIT)로 나무 종류를 만들고 두 단계로 그림:
   · 가까이(LOD_R 안): 진짜 3D 나무(InstancedMesh, 그림자 드리움). 카메라가 움직이면 목록을 다시 고름.
   · 멀리: 같은 나무를 옆·위에서 찍어 둔 그림(임포스터)을 세운 판·눕힌 판으로. 수만 그루를 가볍게.
   두 단계 경계는 점무늬(디더)로 섞어 튀지 않게.
   배치: 정원 밖은 숲(소나무는 능선·높은 곳, 참나무·물푸레는 골짜기), 정원 안은 잔디 구역에만 드문드문.
   핀 위치로 경주솔밭(K-18)=소나무 숲, 봉상숲(K-29)=은행나무 대용, 고로쇠나무 숲(K-32)=활엽수 숲, 메도우가든(C-15)=나무 없음.
   크기는 실제 높이(m)에 맞춤. 수종·밀도는 추정 — 사진 대조로 다듬을 것. */
import * as THREE from 'three';
import { Tree, TreePreset } from './assets/vendor/ez-tree-1.1.0/ez-tree.es.js';

export const LOD_R = 120;          // 3D 나무를 그리는 반경(m)
const FADE = 18;                   // 경계에서 섞는 폭(m)

// 종류: 프리셋, 실제 높이(m), 시드, 잎 색, 줄기 색
const KINDS = [
  { key: 'pineA', preset: 'Pine Large', h: 17, seed: 101, leaf: 0xb9c9a0, bark: 0xe0b69c },   // 소나무 (줄기 위쪽 붉은 기)
  { key: 'pineB', preset: 'Pine Medium', h: 13, seed: 202, leaf: 0xb3c49a, bark: 0xd9b19a },
  { key: 'oakA', preset: 'Oak Large', h: 15, seed: 303, leaf: 0xc7d6a8, bark: 0xcfc6bb },     // 참나무류
  { key: 'oakB', preset: 'Oak Medium', h: 11, seed: 404, leaf: 0xc2d4a0, bark: 0xcfc6bb },
  { key: 'ashA', preset: 'Ash Medium', h: 13, seed: 505, leaf: 0xc9dba6, bark: 0xd3cbc0 },    // 물푸레·단풍·고로쇠 대용
  { key: 'ginkgo', preset: 'Aspen Large', h: 16, seed: 606, leaf: 0x6f9a3e, bark: 0xcdc3b6 }, // 은행나무 대용(곧은 줄기, 연두)
  { key: 'bushA', preset: 'Bush 1', h: 2.2, seed: 707, leaf: 0xbccb9c, bark: 0xbdb5aa },
  { key: 'bushB', preset: 'Bush 2', h: 1.8, seed: 808, leaf: 0xc4d0a2, bark: 0xbdb5aa }
];

// 가볍게: 마디·둘레 분할과 잎 수를 줄이고 잎을 조금 키워 빈 곳을 메움
function lighten(o) {
  for (const k in o.branch.sections) o.branch.sections[k] = Math.max(3, Math.round(o.branch.sections[k] * .55));
  for (const k in o.branch.segments) o.branch.segments[k] = Math.max(3, Math.round(o.branch.segments[k] * .6));
  o.leaves.count = Math.max(4, Math.round(o.leaves.count * .55)); o.leaves.size *= 1.3;
}

function buildKind(k, env) {
  const t = new Tree(); t.options.copy(JSON.parse(JSON.stringify(TreePreset[k.preset]))); t.options.seed = k.seed;
  lighten(t.options); t.generate();
  const box = new THREE.Box3().setFromObject(t), s = k.h / (box.max.y - box.min.y);
  const bg = t.branchesMesh.geometry.clone(), lg = t.leavesMesh.geometry.clone();
  for (const g of [bg, lg]) { g.translate(0, -box.min.y, 0); g.scale(s, s, s); g.translate(0, -.7, 0);   /* 1213 걷기 점검: 비탈에서 밑동이 떠 보임 → 더 묻음 */ g.computeBoundingSphere(); }
  const pb = t.branchesMesh.material, pl = t.leavesMesh.material;
  const barkMat = new THREE.MeshStandardMaterial({ map: pb.map, normalMap: pb.normalMap, roughnessMap: pb.roughnessMap, aoMap: pb.aoMap, color: k.bark, roughness: 1, metalness: 0 });
  const leafMat = new THREE.MeshStandardMaterial({ map: pl.map, color: k.leaf, side: THREE.DoubleSide, alphaTest: .45, roughness: .78, metalness: 0 });
  const w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * s;
  return { ...k, bg, lg, barkMat, leafMat, w, src: t };
}

/* ---------- 임포스터 굽기: 종류마다 옆·위 두 장, 한 장의 아틀라스에 ---------- */
const CELL = 256;
function bakeAtlas(R, kinds, env) {
  const cols = kinds.length, rt = new THREE.WebGLRenderTarget(CELL * cols, CELL * 2, { samples: 4, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace });
  rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = 1;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(.4, 1, .8); sc.add(key);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const prevVP = R.getViewport(new THREE.Vector4()), prevSc = R.getScissor(new THREE.Vector4()), prevRT = R.getRenderTarget(), prevClear = R.getClearColor(new THREE.Color()), prevA = R.getClearAlpha(), prevAuto = R.autoClear;
  R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.autoClear = false; R.clear();
  kinds.forEach((k, i) => {
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(k.bg, k.barkMat), new THREE.Mesh(k.lg, k.leafMat)); sc.add(grp);
    const Q = Math.max(k.h, k.w) * 1.04;
    k.side = Q; k.top = k.w * 1.04;
    // side: looking along -z, base at the bottom of the cell
    cam.left = -Q / 2; cam.right = Q / 2; cam.bottom = 0; cam.top = Q; cam.near = .1; cam.far = 200; cam.position.set(0, -.3, 60); cam.up.set(0, 1, 0); cam.lookAt(0, -.3, 0); cam.updateProjectionMatrix();
    R.setViewport(i * CELL, CELL, CELL, CELL); R.setScissor(i * CELL, CELL, CELL, CELL); R.setScissorTest(true); R.render(sc, cam);
    // top: looking straight down
    const W = k.top; cam.left = -W / 2; cam.right = W / 2; cam.bottom = -W / 2; cam.top = W / 2; cam.position.set(0, 80, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    R.setViewport(i * CELL, 0, CELL, CELL); R.setScissor(i * CELL, 0, CELL, CELL); R.render(sc, cam);
    sc.remove(grp);
  });
  R.setScissorTest(false); R.setRenderTarget(prevRT); R.setViewport(prevVP); R.setScissor(prevSc); R.setClearColor(prevClear, prevA); R.autoClear = prevAuto;
  return rt;
}

/* ---------- 배치 ---------- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function vnoise(x, z) { const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }

export function placeTrees({ T, heightAt, mask, BB, MPP, pins, sil, pip }) {
  const { data, width: MW, height: MH } = mask;
  const at = (x, z) => { const i = Math.floor((x - BB.x0) / MPP), j = Math.floor((z - BB.z0) / MPP); if (i < 0 || j < 0 || i >= MW || j >= MH) return [0, 0, 0]; const k = (j * MW + i) * 4; return [data[k] / 255, data[k + 1] / 255, data[k + 2] / 255]; };
  const any = (x, z) => { const m = at(x, z); return m[0] + m[1] + m[2] > .1; };
  const pin = key => { const p = pins.find(q => q.key === key); return p ? [p.x, p.z] : null; };
  const zones = [['K-18', 34, 'pine', 4.5], ['K-29', 26, 'ginkgo', 5], ['K-32', 32, 'ash', 5]].map(([k, r, kind, sp]) => ({ c: pin(k), r, kind, sp })).filter(z => z.c);
  const meadow = pin('C-15');
  const out = []; const R = rng(7);
  const ix = { pineA: 0, pineB: 1, oakA: 2, oakB: 3, ashA: 4, ginkgo: 5, bushA: 6, bushB: 7 };
  const push = (x, z, kind, sc) => out.push({ x, z, y: heightAt(x, z), k: ix[kind], s: sc * (.85 + R() * .3), r: R() * Math.PI * 2 });

  // 숲: 6 m 격자에 흔들어 심고, 정원·정원 둘레 4 m 는 비움
  const X0 = T.x0 + 12, X1 = T.x0 + (T.nx - 1) * T.cell - 12, Z0 = T.z0 + 12, Z1 = T.z0 + (T.nz - 1) * T.cell - 12, SP = 6;
  for (let z = Z0; z < Z1; z += SP) for (let x = X0; x < X1; x += SP) {
    const px = x + (R() - .5) * SP * .9, pz = z + (R() - .5) * SP * .9;
    if (any(px, pz) || any(px + 4, pz) || any(px - 4, pz) || any(px, pz + 4) || any(px, pz - 4)) continue;
    if (sil.some(r => pip([px, pz], r))) continue;
    if (R() < .12) continue;                                                         // gaps in the canopy
    const ridge = heightAt(px, pz) - (heightAt(px + 40, pz) + heightAt(px - 40, pz) + heightAt(px, pz + 40) + heightAt(px, pz - 40)) / 4;
    const pineP = THREE.MathUtils.clamp(.35 + ridge * .08 + (vnoise(px * .012, pz * .012) - .5) * .9, .05, .92);
    if (R() < pineP) push(px, pz, R() < .6 ? 'pineA' : 'pineB', 1);
    else { const q = R(); push(px, pz, q < .4 ? 'oakA' : q < .75 ? 'oakB' : 'ashA', 1); }
    if (R() < .18) push(px + (R() - .5) * 4, pz + (R() - .5) * 4, R() < .5 ? 'bushA' : 'bushB', 1);   // understorey
  }
  // 식재 화단(마스크 G≈.55, 위성에서 거칠게 얼룩진 낮은 관목·숙근초 자리): 2 m 격자에 낮은 덤불
  { const bedAt = (x, z) => { const m = at(x, z); return m[0] < .15 && m[2] < .15 && m[1] > .4 && m[1] < .7; }; let nb = 0;
    for (let z = Z0; z < Z1; z += 2.1) for (let x = X0; x < X1; x += 2.1) { const px = x + (R() - .5) * 1.6, pz = z + (R() - .5) * 1.6;
      if (!bedAt(px, pz) || !bedAt(px + 1, pz) || !bedAt(px - 1, pz) || !bedAt(px, pz + 1) || !bedAt(px, pz - 1) || R() < .35) continue;
      push(px, pz, R() < .5 ? 'bushA' : 'bushB', .5 + R() * .3); nb++; }
    console.log('[forest] bed bushes', nb); }
  // 정원 안: 항공 사진에서 나무 그늘(검정)로 보이는 자리에만 심음 — 실제 나무 위치. 길·마당과 1.5 m 띄움
  const dark = (x, z) => { const m = at(x, z); return m[0] + m[1] + m[2] < .1; };
  const clearOf = (x, z) => { for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (!dark(x + dx, z + dz)) return false; return true; };
  const nearGarden = (x, z) => sil.some(r => pip([x, z], r)) || any(x + 4, z) || any(x - 4, z) || any(x, z + 4) || any(x, z - 4) || any(x, z);
  const isK = (x, z) => pip([x, z], sil[1]);
  for (let z = BB.z0; z < BB.z1; z += 4.5) for (let x = BB.x0; x < BB.x1; x += 4.5) {
    const px = x + (R() - .5) * 3.5, pz = z + (R() - .5) * 3.5;
    if (zones.some(zz => Math.hypot(px - zz.c[0], pz - zz.c[1]) < zz.r)) continue;
    if (!nearGarden(px, pz) || !dark(px, pz) || !clearOf(px, pz)) continue;
    const q = R(), k = isK(px, pz) ? (q < .25 ? 'pineB' : q < .32 ? 'pineA' : q < .62 ? 'oakA' : q < .8 ? 'oakB' : 'ashA') : (q < .3 ? 'oakB' : q < .55 ? 'ashA' : q < .75 ? 'pineB' : 'oakA');
    push(px, pz, k, isK(px, pz) ? .68 : .8);   // 드론 점검: 한국정원 안 나무가 25–35 m 탑처럼 가려 → 활엽 60%, 키 낮춤
    if (R() < .2) push(px + (R() - .5) * 3, pz + (R() - .5) * 3, R() < .5 ? 'bushA' : 'bushB', 1);
  }
  // 핀으로 잡은 숲: 경주솔밭·봉상숲·고로쇠나무 숲
  for (const zz of zones) for (let z = -zz.r; z <= zz.r; z += zz.sp) for (let x = -zz.r; x <= zz.r; x += zz.sp) {
    const px = zz.c[0] + x + (R() - .5) * zz.sp * .7, pz = zz.c[1] + z + (R() - .5) * zz.sp * .7;
    if (Math.hypot(px - zz.c[0], pz - zz.c[1]) > zz.r) continue;
    const m = at(px, pz); if (m[1] > .5 || m[2] > .3) continue;                     // keep the paths and stone clear
    const edgeT = Math.hypot(px - zz.c[0], pz - zz.c[1]) / zz.r, mixOut = edgeT > .55 && R() < (edgeT - .55) * 2.2;   // 드론 점검: 숲 덩어리 가장자리가 칼같아 → 바깥쪽으로 갈수록 다른 나무 섞음
    push(px, pz, mixOut ? (R() < .5 ? 'oakA' : 'pineB') : zz.kind === 'pine' ? (R() < .7 ? 'pineA' : 'pineB') : zz.kind === 'ginkgo' ? 'ginkgo' : 'ashA', zz.kind === 'pine' ? .95 : 1);
  }
  return out;
}

/* ---------- 장면에 올리기 ---------- */
export function createForest({ R, S, CAM, env, trees, fog }) {
  const kinds = KINDS.map(k => buildKind(k, env));
  const atlas = bakeAtlas(R, kinds, env);
  const group = new THREE.Group(); S.add(group);

  // 3D: 종류마다 줄기·잎 InstancedMesh
  const byKind = kinds.map(() => []); trees.forEach((t, i) => byKind[t.k].push(i));
  const near = kinds.map((k, ki) => {
    const cap = Math.min(byKind[ki].length, 2200);
    const b = new THREE.InstancedMesh(k.bg, k.barkMat, cap), l = new THREE.InstancedMesh(k.lg, k.leafMat, cap);
    for (const m of [b, l]) { m.castShadow = !k.key.startsWith('bush'); m.receiveShadow = true; m.count = 0; m.frustumCulled = false; group.add(m); }   /* 1214 최적화: 한 화면 5천만 삼각형 중 관목(1.5천 그루×7.5천 삼각형)이 그림자 패스에서 한 번 더 그려짐 → 낮은 관목은 그림자 드리우지 않음 */
    // dither out the outer edge so the 3D tree and its picture overlap without a pop
    for (const mat of [k.barkMat, k.leafMat]) mat.onBeforeCompile = sh => {
      sh.uniforms.uLod = uLod;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTD;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_INSTANCING\n{ vec4 tp = modelMatrix * instanceMatrix * vec4(0,0,0,1); vTD = length(tp.xz - cameraPosition.xz); }\n#else\nvTD = 0.;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTD; uniform vec2 uLod;\nfloat dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (smoothstep(uLod.x - uLod.y, uLod.x, vTD) > dith(gl_FragCoord.xy)) discard;');
    }, mat.needsUpdate = true;
    return { b, l, ids: byKind[ki], cap };
  });
  const uLod = { value: new THREE.Vector2(LOD_R, FADE) };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  let last = new THREE.Vector3(1e9, 0, 0);
  function update() {
    if (CAM.position.distanceToSquared(last) < 36) return; last.copy(CAM.position);
    const cx = CAM.position.x, cz = CAM.position.z, r2 = LOD_R * LOD_R;
    for (const n of near) { let c = 0;
      for (const i of n.ids) { const t = trees[i], dx = t.x - cx, dz = t.z - cz; if (dx * dx + dz * dz > r2 || c >= n.cap) continue;
        q.setFromAxisAngle(up, t.r); m4.compose(pv.set(t.x, t.y, t.z), q, sv.set(t.s, t.s, t.s)); n.b.setMatrixAt(c, m4); n.l.setMatrixAt(c, m4); c++; }
      n.b.count = n.l.count = c; n.b.instanceMatrix.needsUpdate = n.l.instanceMatrix.needsUpdate = true; }
  }

  // 멀리: 세운 판 + 눕힌 판
  const N = trees.length, a0 = new Float32Array(N * 4), a1 = new Float32Array(N * 4);
  trees.forEach((t, i) => { const k = kinds[t.k]; a0.set([t.x, t.y, t.z, t.s], i * 4); a1.set([t.k, k.side, k.top, k.h], i * 4); a1[i * 4] += (t.r > Math.PI ? .5 : 0); });   // +.5 = mirrored
  const uni = {
    uAtlas: { value: atlas.texture }, uCols: { value: kinds.length }, uLod, uLight: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) },
    fogColor: { value: fog.color }, fogDensity: { value: fog.density }
  };
  const vs = (top) => `
    uniform float uCols;
    attribute vec4 iA; attribute vec4 iB; varying vec2 vUv; varying float vDist; varying float vFade; varying float vFogDepth; varying float vShade;
    void main(){
      vec3 base = iA.xyz; float s = iA.w, kind = floor(iB.x), mir = fract(iB.x) > .25 ? 1. : 0.;
      vec3 toC = cameraPosition - base; float dist = length(toC.xz); vec3 dir = normalize(toC);
      float elev = asin(clamp(dir.y, -1., 1.));
      vec3 wp; vec2 uv = position.xy * .5 + .5;
      ${top ? `
        float W = iB.z * s; wp = base + vec3(position.x * W * .5, iB.w * s * .62, -position.y * W * .5);
        vUv = vec2((kind + uv.x) / uCols, uv.y * .5);
        vFade = smoothstep(.35, .75, elev);  vShade = 1.;` : `
        float Q = iB.y * s; vec3 right = normalize(vec3(toC.z, 0., -toC.x));
        wp = base + right * position.x * Q * .5 + vec3(0., uv.y * Q, 0.);
        float u = mir > .5 ? 1. - uv.x : uv.x;
        vUv = vec2((kind + u) / uCols, .5 + uv.y * .5);
        vFade = 1. - smoothstep(1.05, 1.35, elev); vShade = mix(.62, 1., uv.y);`}
      vDist = dist;
      vec4 mv = viewMatrix * vec4(wp, 1.); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv;
    }`;
  const fs = `
    uniform sampler2D uAtlas; uniform float uCols; uniform vec2 uLod; uniform float uLight; uniform vec3 uTint; uniform vec3 fogColor; uniform float fogDensity;
    varying vec2 vUv; varying float vDist; varying float vFade; varying float vFogDepth; varying float vShade;
    float dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main(){
      vec4 c = texture2D(uAtlas, vUv);
      if (c.a < .5) discard;
      float d = dith(gl_FragCoord.xy);
      if (smoothstep(uLod.x - uLod.y, uLod.x, vDist) < d) discard;    // the 3D tree is drawn here
      if (vFade < d) discard;
      vec3 col = c.rgb / max(c.a, 1e-3) * uLight * uTint * vShade;
      float f = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      gl_FragColor = vec4(mix(col, fogColor, f), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const quad = new THREE.PlaneGeometry(2, 2);
  for (const top of [false, true]) {
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a0, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(a1, 4)); g.instanceCount = N;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni, vertexShader: vs(top), fragmentShader: fs, side: THREE.DoubleSide }));
    m.frustumCulled = false; group.add(m);
  }
  update();
  return { update, group, kinds, atlas, uni, near, count: N };
}
