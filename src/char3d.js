// 3B karakterler: three.js ile basit şekillerden kurulan, masada oturan oyuncular.
// Tek bir WebGL çizici var; her görünüm buradan sayfadaki 2B tuvale kopyalanır.
import * as THREE from 'three';

const SIZE = 320, HY = 1.98;
let R = null, scene, camSeat, camFace, PAL, ok = false, raf = 0, last = 0;
const chars = new Map(), shots = new Map();
const G = {}, MATS = new Map();
const geo = (k, f) => G[k] || (G[k] = f());
const SPH = () => geo('sph', () => new THREE.SphereGeometry(1, 28, 20));
const CYL = () => geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 24));
const BOX = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
const CONE = () => geo('cone', () => new THREE.ConeGeometry(1, 1, 12));
const torus = (r, t, arc = Math.PI * 2, rs = 8, ts = 28) => geo(`t${r}|${t}|${arc}|${rs}|${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
const cap = th => geo('cap' + th, () => new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * th));
const shell = th => geo('shell' + th, () => new THREE.SphereGeometry(1, 24, 14, 0, Math.PI, Math.PI * th, Math.PI * (1 - th)));
const mat = (color, o) => {
  const k = color + (o ? JSON.stringify(o) : '');
  let m = MATS.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: .74, metalness: 0, ...o }); MATS.set(k, m); }
  return m;
};
function add(parent, g, m, p, s, r) {
  const x = new THREE.Mesh(g, m);
  if (p) x.position.set(p[0], p[1], p[2]);
  if (s != null) { if (typeof s === 'number') x.scale.setScalar(s); else x.scale.set(s[0], s[1], s[2]); }
  if (r) x.rotation.set(r[0], r[1], r[2]);
  parent.add(x);
  return x;
}
const both = f => { f(1); f(-1); };
function mix(hex, to, f) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join('');
}
const dark = (h, f) => mix(h, '#000000', f), light = (h, f) => mix(h, '#ffffff', f);
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 255000; };

// ---------- Saç ----------
function hair(H, style, c, skin) {
  const m = mat(c), d = mat(dark(c, .22));
  const scalp = (mm = m, th = .5, tilt = -.55, k = 1.05, roll = 0) => add(H, cap(th), mm, [0, 0, 0], [.57 * k, .64 * k, .59 * k], [tilt, 0, roll]);
  switch (style) {
    case 1: scalp(); break;
    case 2: scalp(mat(mix(c, skin, .45)), .5, -.55, 1.045); break;
    case 3: scalp(); scalp(m, .5, -.43, 1.085, .24); break;
    case 4:
      scalp(lum(c) > .55 ? mat('#3b2a20') : d, .5, -.5, 1.05);
      add(H, SPH(), m, [0, .5, .1], [.5, .25, .5], [-.2, 0, 0]);
      add(H, SPH(), m, [0, .52, .4], [.38, .17, .2], [-.6, 0, 0]);
      break;
    case 5: {
      scalp(d, .5, -.5, 1.04);
      for (let i = 0; i < 30; i++) {
        const y = 1 - i / 29 * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (y < .42 && z > .15) continue;
        add(H, SPH(), i % 2 ? m : d, [x * .6, y * .66 + .03, z * .62], .17);
      }
      break;
    }
    case 6: add(H, SPH(), m, [0, .34, -.32], [.84, .8, .78]); break;
    case 7:
      scalp(m, .5, -.5); add(H, SPH(), d, [0, -.45, -.3], [.64, .95, .42]);
      both(s => add(H, SPH(), m, [.56 * s, -.55, .08], [.14, .62, .17]));
      break;
    case 8:
      scalp(m, .5, -.5); add(H, SPH(), d, [0, -.45, -.3], [.72, 1.0, .46]);
      both(s => { for (let k = 0; k < 4; k++) add(H, SPH(), k % 2 ? d : m, [(.6 + (k % 2) * .06) * s, -.12 - .3 * k, .1], .2); });
      break;
    case 9:
      scalp(m, .5, -.45); add(H, SPH(), d, [0, -.12, -.2], [.66, .6, .5]);
      both(s => add(H, SPH(), m, [.55 * s, -.22, .1], [.16, .42, .3]));
      scalp(m, .5, -.37, 1.085);
      break;
    case 10: scalp(m, .5, -.5); add(H, SPH(), m, [0, .78, -.12], .25); break;
    case 11:
      scalp(m, .5, -.5); add(H, SPH(), m, [0, .25, -.6], .13);
      add(H, SPH(), d, [0, -.15, -.74], [.13, .44, .15], [-.35, 0, 0]);
      break;
    case 12: scalp(m, .5, -.5); add(H, SPH(), d, [0, -.25, -.25], [.66, .75, .45]); scalp(m, .5, -.43, 1.085, .24); break;
    case 13:
      scalp(m, .5, -.42); add(H, SPH(), d, [0, -.1, -.25], [.64, .55, .45]);
      both(s => { add(H, SPH(), m, [.3 * s, .41, .36], [.3, .15, .25], [-.25, 0, -.55 * s]); add(H, SPH(), m, [.57 * s, -.02, .12], [.14, .3, .22]); });
      break;
    case 14:
      scalp(d, .5, -.5, 1.05);
      [[0, .74, .08, 0], [-.22, .7, .1, .3], [.22, .7, .1, -.3], [-.4, .58, .06, .62], [.4, .58, .06, -.62], [-.12, .68, .32, .15], [.12, .68, .32, -.15], [-.32, .58, .3, .45], [.32, .58, .3, -.45],
        [0, .7, -.16, 0], [-.26, .64, -.16, .4], [.26, .64, -.16, -.4]]
        .forEach(([x, y, z, rz], i) => add(H, CONE(), m, [x, y, z], [.17, .44 + (i % 3) * .06, .17], [z > .25 ? .45 : z < 0 ? -.3 : .12, 0, rz]));
      break;
  }
}

// ---------- Baş ----------
function buildHead(a) {
  const [sk, hs, hc, ey, mo, be, gl, hat, , tc, , ex] = a;
  const H = new THREE.Group();
  const skin = PAL.SKIN[sk], sm = mat(skin), hcol = PAL.HAIRC[hc], tcol = PAL.TOPC[tc];
  const browC = lum(hcol) > .55 ? dark(hcol, .55) : dark(hcol, .1), bm = mat(browC), dk = mat('#2b1d14');
  add(H, SPH(), sm, [0, 0, 0], [.57, .64, .59]);
  add(H, SPH(), sm, [0, -.3, .1], [.4, .36, .44]);
  both(s => add(H, SPH(), sm, [.57 * s, -.02, -.02], [.07, .13, .1]));
  // Gözler
  const eyes = new THREE.Group(); H.add(eyes); H.userData.eyes = eyes;
  both(s => {
    if (mo === 4) return add(H, torus(.08, .017, Math.PI), dk, [.215 * s, .03, .555]);
    add(eyes, SPH(), mat('#ffffff', { roughness: .35 }), [.215 * s, .06, .512], [.1, .105, .05]);
    add(eyes, SPH(), mat(PAL.EYEC[ey], { roughness: .4 }), [.215 * s, .055, .54], [.072, .072, .032]);
    add(eyes, SPH(), mat('#111111', { roughness: .3 }), [.215 * s, .055, .562], [.03, .03, .014]);
    add(eyes, SPH(), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: .6 }), [.215 * s + .028, .085, .574], .013);
  });
  both(s => add(H, SPH(), bm, [.22 * s, .215, .525], [.105, .026, .035], [0, 0, -.1 * s]));
  add(H, SPH(), mat(dark(skin, .05)), [0, -.075, .575], [.07, .085, .09]);
  // Sakal
  const stub = lum(hcol) > .55 ? '#3b2a20' : hcol, full = be === 4 || be === 5, mz = full ? .058 : 0;
  if (be === 1 || be === 6) add(H, shell(.6), mat(stub, { transparent: true, opacity: .15, depthWrite: false }), [0, 0, 0], [.578, .65, .6]);
  if (full) add(H, shell(.56), bm, [0, 0, 0], [.6, .7, .64]);
  if (be === 5) add(H, SPH(), bm, [0, -.72, .3], [.34, .36, .26]);
  if (be === 3) add(H, SPH(), bm, [0, -.52, .4], [.19, .17, .16]);
  if (be === 2 || be === 3 || be === 6) add(H, SPH(), bm, [0, -.185, .56], [.19, .04, .05]);
  if (full) add(H, SPH(), mat(dark(browC, .2)), [0, -.17, .615], [.2, .042, .05]);
  // Ağız
  const lip = mat('#8a3b33');
  if (mo === 0) add(H, torus(.13, .02, 2.0), lip, [0, -.2, .548 + mz], null, [.15, 0, Math.PI + .57]);
  if (mo === 2) add(H, SPH(), lip, [0, -.3, .545 + mz], [.1, .019, .02]);
  if (mo === 3) add(H, torus(.13, .02, 1.5), lip, [.02, -.2, .548 + mz], null, [.15, 0, Math.PI + 1.1]);
  if (mo === 1 || mo === 4) {
    add(H, geo('mouth', () => new THREE.CircleGeometry(.13, 20, Math.PI, Math.PI)), mat('#7a2530'), [0, -.235, .553 + mz], null, [.1, 0, 0]);
    add(H, BOX(), mat('#ffffff'), [0, -.252, .557 + mz], [.2, .034, .008], [.1, 0, 0]);
  }
  // Saç ve baş aksesuarı
  if (hat !== 3) hair(H, hs, hcol, skin);
  const tm = mat(tcol), td = mat(dark(tcol, .22));
  if (hat === 1) {
    add(H, cap(.5), tm, [0, .1, -.02], [.63, .62, .65], [-.3, 0, 0]);
    add(H, CYL(), td, [0, .31, .6], [.42, .025, .34], [.22, 0, 0]);
    add(H, SPH(), td, [0, .7, -.2], .045);
  }
  if (hat === 2) {
    add(H, cap(.55), tm, [0, .06, -.02], [.64, .74, .66], [-.32, 0, 0]);
    add(H, torus(.6, .085), td, [0, .22, -.02], [1, 1.05, 1], [Math.PI / 2 - .32, 0, 0]);
    add(H, SPH(), mat(light(tcol, .3)), [0, .82, -.22], .14);
  }
  if (hat === 3) add(H, SPH(), tm, [0, .09, -.27], [.75, .79, .75]);
  if (hat >= 4) {
    const hp = ['#16181d', '#f1f3f5', '#cdb9f2'][hat - 4], hd = ['#ef4444', '#c9ced6', '#8b5cf6'][hat - 4], pm = mat(hp, { roughness: .45 });
    add(H, torus(.69, .05, Math.PI), pm, [0, .02, -.03], [1, 1.06, 1]);
    both(s => { add(H, CYL(), pm, [.66 * s, -.02, -.03], [.21, .15, .21], [0, 0, Math.PI / 2]); add(H, CYL(), mat(hd), [.7 * s, -.02, -.03], [.11, .1, .11], [0, 0, Math.PI / 2]); });
  }
  // Gözlük
  if (gl) {
    const gold = gl === 4, fm = gold ? mat('#d4af55', { metalness: .7, roughness: .3 }) : mat('#1f2937', { roughness: .4 });
    both(s => {
      const p = [.215 * s, .06, .6];
      if (gl === 1) add(H, torus(.135, .016), fm, p);
      else if (gold) add(H, torus(.15, .009), fm, p);
      else {
        add(H, torus(.15, .017, Math.PI * 2, 6, 4), fm, p, [1.2, .86, 1], [0, 0, Math.PI / 4]);
        if (gl === 3) add(H, BOX(), mat('#0b0f17', { roughness: .2 }), p, [.25, .18, .012]);
      }
      if (gl !== 3) add(H, geo('lens', () => new THREE.CircleGeometry(.135, 20)), mat('#ffffff', { transparent: true, opacity: .14, depthWrite: false }), p);
      add(H, BOX(), fm, [.475 * s, .07, .31], [gold ? .008 : .014, gold ? .008 : .016, .62], [0, .347 * s, 0]);
    });
    add(H, SPH(), fm, [0, .075, .605], [.075, gold ? .008 : .014, .012]);
  }
  if (ex >= 2) add(H, SPH(), mat('#f5d36b', { metalness: .6, roughness: .3 }), [-.585, -.16, -.01], .045);
  return H;
}

// ---------- Gövde ----------
const TORSO = () => geo('torso', () => new THREE.LatheGeometry(
  [[0, 1.02], [.2, 1.02], [.42, .97], [.7, .84], [.9, .6], [.97, .3], [.98, -.2], [.94, -.9], [0, -.9]].map(p => new THREE.Vector2(p[0], p[1])), 28));
function chair(root) {
  add(root, BOX(), mat('#7d3a26'), [0, .3, -.74], [2.2, 2.7, .16]);
  add(root, CYL(), mat('#5a2a1c'), [0, 1.66, -.74], [.11, 2.3, .11], [0, 0, Math.PI / 2]);
  both(s => add(root, CYL(), mat('#5a2a1c'), [1.1 * s, .3, -.74], [.1, 2.7, .1]));
}
function buildBody(root, a) {
  const [sk, , , , , , , hat, top, tc, , ex] = a;
  const skin = PAL.SKIN[sk], sm = mat(skin), tcol = PAL.TOPC[tc], tm = mat(tcol), td = mat(dark(tcol, .22)), wh = mat('#f3f4f6');
  const B = new THREE.Group(); root.add(B); root.userData.body = B;
  add(B, TORSO(), tm, [0, 0, 0], [1, 1, .6]);
  const arm = top === 1 ? sm : top === 4 || top === 5 ? wh : tm;
  both(s => add(B, SPH(), arm, [.97 * s, .2, 0], [.27, .58, .31], [0, 0, .12 * s]));
  if (top === 1) both(s => add(B, SPH(), sm, [.8 * s, .7, 0], [.24, .2, .28]));
  add(B, CYL(), mat(dark(skin, .08)), [0, 1.1, -.02], [.22, .44, .22]);
  if (top === 0 || top === 4 || top === 5) add(B, torus(.27, .05), top === 5 ? wh : td, [0, .99, 0], [1, 1, .8], [Math.PI / 2, 0, 0]);
  if (top === 2) {
    add(B, torus(.4, .17), td, [0, 1.0, -.14], null, [Math.PI / 2 + .3, 0, 0]);
    both(s => add(B, CYL(), wh, [.1 * s, .7, .5], [.013, .34, .013], [.2, 0, 0]));
  }
  if (top === 3) {
    const lm = mat(light(tcol, .22));
    both(s => add(B, BOX(), lm, [.19 * s, .98, .27], [.3, .05, .2], [.55, -.5 * s, -.3 * s]));
    add(B, SPH(), wh, [0, .72, .5], .03); add(B, SPH(), wh, [0, .42, .575], .03);
  }
  if (hat === 3) add(B, geo('drape', () => new THREE.CylinderGeometry(.5, .98, .75, 24)), tm, [0, .98, 0], [1, 1, .72]);
  if (ex === 1 || ex === 3) add(B, torus(.37, .028), mat('#d6dae0', { metalness: .75, roughness: .3 }), [0, .9, .16], null, [1.12, 0, 0]);
}

function build(key) {
  const root = new THREE.Group();
  chair(root);
  let head;
  if (key.startsWith('bot')) {
    const ac = ['#22d3ee', '#f59e0b', '#a3e635', '#f472b6'][(+key.slice(4) || 0) % 4], m = mat('#aeb7c2', { metalness: .5, roughness: .4 }), md = mat('#7b8794', { metalness: .5, roughness: .45 });
    const B = new THREE.Group(); root.add(B); root.userData.body = B;
    add(B, TORSO(), md, [0, 0, 0], [1, 1, .6]);
    both(s => add(B, SPH(), md, [.97 * s, .2, 0], [.27, .58, .31], [0, 0, .12 * s]));
    add(B, CYL(), md, [0, 1.1, 0], [.18, .44, .18]);
    add(B, BOX(), mat('#1f2937'), [0, .45, .57], [.5, .26, .06]);
    add(B, SPH(), mat(ac, { emissive: ac, emissiveIntensity: .7 }), [-.12, .45, .6], .05);
    add(B, SPH(), mat('#ef4444', { emissive: '#ef4444', emissiveIntensity: .7 }), [.1, .45, .6], .05);
    head = new THREE.Group();
    add(head, BOX(), m, [0, 0, 0], [1.08, .92, .92]);
    add(head, BOX(), mat('#111827', { roughness: .25 }), [0, .04, .47], [.82, .34, .08]);
    const eyes = new THREE.Group(); head.add(eyes); head.userData.eyes = eyes;
    both(s => add(eyes, SPH(), mat(ac, { emissive: ac, emissiveIntensity: .9 }), [.2 * s, .04, .5], .1));
    add(head, CYL(), md, [0, .68, 0], [.03, .3, .03]);
    add(head, SPH(), mat(ac, { emissive: ac, emissiveIntensity: .8 }), [0, .86, 0], .09);
    both(s => add(head, CYL(), md, [.55 * s, 0, 0], [.14, .12, .14], [0, 0, Math.PI / 2]));
    for (let i = -2; i <= 2; i++) add(head, BOX(), mat('#374151'), [i * .07, -.3, .5], [.022, .1, .02]);
  } else {
    const a = key.split(',').map(Number);
    buildBody(root, a);
    head = buildHead(a);
  }
  head.position.set(0, HY, 0); head.scale.setScalar(1.5);
  root.userData.body.scale.set(.84, .9, .95);
  root.add(head);
  root.userData.head = head;
  root.userData.ph = Math.random() * 20;
  root.userData.blink = performance.now() / 1000 + 1.5 + Math.random() * 3;
  root.visible = false;
  scene.add(root);
  return root;
}

function pose(c, t, yaw, o = {}) {
  const u = c.userData, ph = u.ph;
  c.rotation.y = yaw + (o.spin ? Math.sin(t * .7) * .65 : 0);
  u.body.scale.y = 1 + .012 * Math.sin(t * 1.7 + ph);
  u.head.position.y = HY + .014 * Math.sin(t * 1.7 + ph);
  if (o.still) { u.head.rotation.set(0, 0, 0); u.head.userData.eyes.scale.y = 1; return; }
  const th = o.turn ? 1 : 0;
  u.head.rotation.y = (o.spin ? 0 : -yaw * .35) + .13 * Math.sin(t * (.5 + th * .5) + ph);
  u.head.rotation.x = .1 * th + .04 * Math.sin(t * .9 + ph * 2) + (o.turn ? .05 * Math.sin(t * 2.4) : 0);
  u.head.rotation.z = .03 * Math.sin(t * .6 + ph * 3);
  if (t > u.blink + .13) u.blink = t + 2 + Math.random() * 3.5;
  u.head.userData.eyes.scale.y = t > u.blink ? .08 : 1;
}
function show(c) { for (const x of chars.values()) x.visible = x === c; }
const get = id => { let c = chars.get(id); if (!c) { c = build(id.split('|')[0]); chars.set(id, c); } return c; };

export function setup(pal) {
  PAL = pal;
  try {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    R.setPixelRatio(1); R.setSize(SIZE, SIZE, false); R.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#b7a594', 1.55));
    const key = new THREE.DirectionalLight('#fff6e8', 1.9); key.position.set(2.2, 3.5, 6); scene.add(key);
    const rim = new THREE.DirectionalLight('#ffd9a0', .9); rim.position.set(-3, 2.5, -4); scene.add(rim);
    camSeat = new THREE.PerspectiveCamera(30, 1, .1, 50); camSeat.position.set(0, 2.7, 6.9); camSeat.lookAt(0, 1.62, 0);
    camFace = new THREE.PerspectiveCamera(30, 1, .1, 50); camFace.position.set(0, 2.3, 5.1); camFace.lookAt(0, 2.0, 0);
    R.domElement.addEventListener('webglcontextlost', e => e.preventDefault());
    ok = true;
  } catch { ok = false; }
  return ok;
}

// Küçük yuvarlak resimler için tek seferlik görüntü
export function portrait(key) {
  let u = shots.get(key);
  if (u) return u;
  const c = get(key + '|shot');
  pose(c, 0, 0, { still: true }); show(c);
  R.render(scene, camFace);
  const cv = document.createElement('canvas'); cv.width = cv.height = 144;
  cv.getContext('2d').drawImage(R.domElement, 0, 0, 144, 144);
  u = cv.toDataURL('image/png');
  if (shots.size > 300) shots.clear();
  shots.set(key, u);
  scene.remove(c); chars.delete(key + '|shot');
  return u;
}

function draw(cv, now) {
  const w = cv.clientWidth;
  if (!w) return;
  const px = Math.round(w * Math.min(window.devicePixelRatio || 1, 2));
  if (cv.width !== px) cv.width = cv.height = px;
  const d = cv.dataset, spin = d.mode === 'spin', c = get(d.av + '|' + (d.id || ''));
  pose(c, now / 1000, +d.yaw || 0, { spin, turn: d.turn === '1' }); show(c);
  R.render(scene, spin ? camFace : camSeat);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, px, px);
  ctx.drawImage(R.domElement, 0, 0, px, px);
}
function frame(now) {
  raf = 0;
  const cs = document.querySelectorAll('canvas.c3d');
  if (!cs.length) return;
  if (!document.hidden && now - last >= 32) { last = now; for (const cv of cs) draw(cv, now); }
  raf = requestAnimationFrame(frame);
}
// Sayfa yeniden çizildikten sonra çağrılır: tuvalleri hemen doldurur, kullanılmayan modelleri atar
export function sync() {
  if (!ok) return;
  const cs = document.querySelectorAll('canvas.c3d'), used = new Set();
  const now = performance.now();
  for (const cv of cs) { used.add(cv.dataset.av + '|' + (cv.dataset.id || '')); draw(cv, now); }
  for (const [k, c] of chars) if (!used.has(k)) { scene.remove(c); chars.delete(k); }
  if (cs.length && !raf) raf = requestAnimationFrame(frame);
}
