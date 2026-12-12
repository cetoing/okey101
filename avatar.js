// İnsan görünümlü karakterler: küçük bir sayı dizisinden SVG çizer.
// Dizi: [ten, saç, saç rengi, göz, ifade, sakal, gözlük, baş, üst, üst rengi, zemin, takı]
const SKIN = ['#fde0c8', '#f6cfa9', '#e9b88f', '#d39c70', '#a9744f', '#7a4f33'];
const HAIRC = ['#1c1917', '#3b2a20', '#5c3d28', '#8a5a35', '#b98b55', '#e3c789', '#efe6d2', '#a8452a', '#8d8d8d', '#e9e9e9', '#3b82f6', '#ec4899', '#8b1e2d'];
const EYEC = ['#5b3a1e', '#2b1d14', '#4b7a3c', '#3f78b5', '#8a6a2f', '#6b7280'];
const TOPC = ['#1f2937', '#f3f4f6', '#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0d9488', '#14532d', '#56682c'];
const BGC = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca', '#ddd6fe', '#fed7aa', '#e5e7eb', '#99f6e4', '#475569', '#7f1d1d'];

export const PAL = { SKIN, HAIRC, EYEC, TOPC, BGC };
export const FIELDS = [
  { k: 'Ten', colors: SKIN },
  { k: 'Saç', names: ['Kel', 'Kısa', 'Sıfır', 'Yana taralı', 'Kabarık', 'Kıvırcık', 'Afro', 'Uzun düz', 'Uzun dalgalı', 'Küt', 'Topuz', 'At kuyruğu', 'Omuz hizası', 'Dalgalı', 'Dik'] },
  { k: 'Saç rengi', colors: HAIRC },
  { k: 'Göz', colors: EYEC },
  { k: 'İfade', names: ['Gülümseme', 'Kahkaha', 'Ciddi', 'Muzip', 'Keyifli'] },
  { k: 'Sakal', names: ['Yok', 'Kirli sakal', 'Bıyık', 'Keçi sakalı', 'Sakal', 'Uzun sakal', 'Bıyık + kirli sakal'] },
  { k: 'Gözlük', names: ['Yok', 'Yuvarlak', 'Köşeli', 'Güneş gözlüğü', 'İnce çerçeve'] },
  { k: 'Baş', names: ['Yok', 'Şapka', 'Bere', 'Başörtüsü', 'Siyah kulaklık', 'Beyaz kulaklık', 'Lila kulaklık'] },
  { k: 'Üst', names: ['Tişört', 'Atlet', 'Kapüşonlu', 'Gömlek', 'Reglan', 'Yelek'] },
  { k: 'Üst rengi', colors: TOPC },
  { k: 'Zemin', colors: BGC },
  { k: 'Takı', names: ['Yok', 'Zincir', 'Küpe', 'Zincir + küpe'] },
];
const LEN = FIELDS.map(f => (f.colors || f.names).length);

export const cleanAvatar = a => Array.isArray(a) ? LEN.map((n, i) => Number.isInteger(a[i]) && a[i] >= 0 && a[i] < n ? a[i] : 0) : null;
export function randomAvatar(seed) {
  let x = seed == null ? Math.floor(Math.random() * 2 ** 31) : (seed + 1) * 2654435761 >>> 0;
  const r = n => { x = (x * 1103515245 + 12345) >>> 0; return (x >>> 8) % n; };
  const a = LEN.map(n => r(n));
  a[0] = r(4); a[2] = r(3) ? r(6) : r(LEN[2]); a[4] = r(2) ? 0 : a[4];
  a[5] = r(3) ? 0 : a[5]; a[6] = r(3) ? 0 : a[6]; a[7] = r(4) ? 0 : a[7]; a[11] = r(3) ? 0 : a[11];
  if (a[7] === 3) a[5] = 0;
  return a;
}

function mix(hex, to, f) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join('');
}
const dark = (h, f) => mix(h, '#000000', f), light = (h, f) => mix(h, '#ffffff', f);
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 255000; };
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const mirror = s => `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
const both = s => s + mirror(s);

const CAP = 'M28 46C24.5 19 75.5 19 72 46C71 38 67 32.5 60 31.5C50 34.5 40 34.5 33 32.5C30 36.5 28.5 41 28 46Z';
const PART = 'M28 48C24 18 76 18 72 48C70 38 62 31 50 30C38 31 30 38 28 48Z';
const SIDE = 'M28 46C24 18.5 77 16.5 72 46C71 38.5 68 34.5 65 32.5C55 39.5 40 37.5 31 31.5C29 36.5 28.5 41.5 28 46Z';

function hair(style, c) {
  const d = dark(c, .28), o = { back: '', front: '', locks: '' };
  switch (style) {
    case 1: o.front = P(CAP, c); break;
    case 2: o.front = P('M28.6 44C27 22.5 73 22.5 71.4 44C69 34 60 30.5 50 30.5C40 30.5 31 34 28.6 44Z', c, 'opacity=".62"'); break;
    case 3: o.front = P(SIDE, c) + P('M33 31C42 36 55 37 64 32', 'none', `stroke="${d}" stroke-width="1" stroke-linecap="round" opacity=".6"`); break;
    case 4: {
      const s = lum(c) > .55 ? '#3b2a20' : d;
      o.front = both(P('M28.3 46C27 36 29 30.5 33.5 28.5L35 34C31.5 37 30.3 41 29.8 46Z', s)) +
        P('M30 35.5C26 22 38 13 52 14C64 14.5 72.5 23 70 35.5C65 31.5 58 30.5 51 32C43 33.5 35.5 33 30 35.5Z', c) +
        P('M36 27C42 20 52 18 61 21M41 30C47 25 55 24 63 27', 'none', `stroke="${dark(c, .16)}" stroke-width="1.1" stroke-linecap="round" opacity=".55"`);
      break;
    }
    case 5:
      o.front = [[30.5, 38, 6.5], [35, 28.5, 8], [44.5, 22.5, 8.5], [55.5, 22.5, 8.5], [65, 28.5, 8], [69.5, 38, 6.5], [50, 27, 8], [40.5, 31, 5.5], [59.5, 31, 5.5]]
        .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? c : dark(c, .1)}"/>`).join('');
      break;
    case 6:
      o.back = `<circle cx="50" cy="35" r="27.5" fill="${c}"/>`;
      o.front = P('M29.5 42C29.5 26 70.5 26 70.5 42C66 34.5 58 32 50 32C42 32 34 34.5 29.5 42Z', c);
      break;
    case 7:
      o.back = P('M24 46C21 14 79 14 76 46L78 88L22 88Z', d);
      o.front = P(PART, c);
      o.locks = both(P('M28 44C25 56 24 72 26 88L35.5 88C32 74 31 60 31.5 50Z', c));
      break;
    case 8:
      o.back = P('M23 46C19 12 81 12 77 46C82 56 76 62 80 72C82 80 78 86 78 90L22 90C22 86 18 80 20 72C24 62 18 56 23 46Z', d);
      o.front = P('M28 48C23 17 77 17 72 48C71 40 68 35 64 32.5C54 38.5 40 37.5 32 33C29.5 38 28.5 43 28 48Z', c);
      o.locks = both(P('M28 45C22 54 28 62 23 72C21 80 24 86 26 90L36 90C31 80 35 72 31 64C29 58 31 52 31 48Z', c));
      break;
    case 9:
      o.back = P('M24 46C21 14 79 14 76 46L77.5 67Q50 73 22.5 67Z', d);
      o.front = P('M28 46C25 19 75 19 72 46L72 38.5C60 35.5 40 35.5 28 38.5Z', c);
      o.locks = both(P('M28 40C25 48 24 58 24.5 67L33 68C31.5 60 31 52 31 46Z', c));
      break;
    case 10:
      o.back = `<circle cx="50" cy="20.5" r="8.5" fill="${c}"/><circle cx="50" cy="20.5" r="8.5" fill="none" stroke="${d}" stroke-width="1" opacity=".5"/>`;
      o.front = P(PART, c);
      break;
    case 11:
      o.back = P('M66 24C84 20 91 40 85 58C83 65 78 67 77 62C80 50 78 38 69 32Z', d);
      o.front = P(PART, c);
      break;
    case 12:
      o.back = P('M24.5 46C21.5 15 78.5 15 75.5 46L76.5 70Q70.5 75 64.5 70L64 50L36 50L35.5 70Q29.5 75 23.5 70Z', d);
      o.front = P(SIDE, c);
      break;
    case 13:
      o.back = P('M25 44C21 14 79 14 75 44C78 50 76 56 72.5 58L70 44L30 44L27.5 58C24 56 22 50 25 44Z', d);
      o.front = both(P('M50 22.5C40 20 28 25 26.5 39C25.5 45 27 50 29.5 52C29 46 31 41 34.5 39C40.5 36 46 33 50 28.5Z', c)) +
        both(P('M46 25C40 26 33 30 31 38', 'none', `stroke="${d}" stroke-width="1.1" stroke-linecap="round" opacity=".7"`));
      break;
    case 14:
      o.front = both(P('M28.3 46C27 36 29 30.5 33.5 28.5L35 34C31.5 37 30.3 41 29.8 46Z', d)) +
        P('M30 35.5L28.5 27L32.5 29.5L33 20L37.5 25L40 14.5L44.5 21.5L48.5 11L52.5 20.5L57.5 12.5L60 22L66 16L66.5 26L71.5 24L70 35.5C65 31.5 58 30.5 51 32C43 33.5 35.5 33 30 35.5Z', c);
      break;
  }
  const ol = x => x && `<g stroke="${dark(c, lum(c) > .55 ? .32 : .45)}" stroke-width=".7" stroke-linejoin="round">${x}</g>`;
  o.front = ol(o.front); o.locks = ol(o.locks);
  return o;
}

const CHAIR = `<path d="M17 100L17 46C17 33 83 33 83 46L83 100Z" fill="#5a2a1c"/><path d="M21 100L21 47.5C21 38 79 38 79 47.5L79 100Z" fill="#7d3a26"/><path d="M30 44L30 100M50 41L50 100M70 44L70 100" stroke="#5a2a1c" stroke-width="1.2" opacity=".55"/>`;
const wrap = (s, fig) => `<svg class="${fig ? 'figsvg' : 'avsvg'}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;

// Botlar için robot karakter
export function robotSVG(i = 0, fig = false) {
  const ac = ['#22d3ee', '#f59e0b', '#a3e635', '#f472b6'][i % 4], m = '#aeb7c2', md = '#7b8794';
  let s = fig ? CHAIR : `<rect width="100" height="100" fill="#334155"/>`;
  s += `<g transform="translate(50 100) scale(1.12) translate(-50 -100)"><path d="M14 100C15 86 27 79 40 77.5L60 77.5C73 79 85 86 86 100Z" fill="${md}"/><rect x="40" y="84" width="20" height="9" rx="2" fill="#1f2937"/><circle cx="45" cy="88.5" r="1.8" fill="${ac}"/><circle cx="51" cy="88.5" r="1.8" fill="#ef4444"/>` +
    `<rect x="44" y="68" width="12" height="11" fill="${md}"/><path d="M50 30L50 20" stroke="${md}" stroke-width="2.4"/><circle cx="50" cy="18" r="4" fill="${ac}"/>` +
    `<rect x="22" y="43" width="7" height="14" rx="3" fill="${md}"/><rect x="71" y="43" width="7" height="14" rx="3" fill="${md}"/>` +
    `<rect x="27" y="29" width="46" height="42" rx="12" fill="${m}"/><rect x="27" y="29" width="46" height="42" rx="12" fill="none" stroke="${md}" stroke-width="1.5"/>` +
    `<rect x="32" y="38" width="36" height="17" rx="8.5" fill="#111827"/><circle cx="41.5" cy="46.5" r="4.2" fill="${ac}"/><circle cx="58.5" cy="46.5" r="4.2" fill="${ac}"/><circle cx="42.8" cy="45.2" r="1.3" fill="#fff"/><circle cx="59.8" cy="45.2" r="1.3" fill="#fff"/>` +
    `<path d="M41 62.5L59 62.5M44 59.5L44 65.5M48 59.5L48 65.5M52 59.5L52 65.5M56 59.5L56 65.5" stroke="#374151" stroke-width="1.3" stroke-linecap="round"/></g>`;
  return wrap(s, fig);
}

export function avatarSVG(av, fig = false) {
  const a = cleanAvatar(av) || randomAvatar(typeof av === 'number' ? av : 0);
  const [sk, hs, hc, ey, mo, be, gl, hat, top, tc, bg, ex] = a;
  const skin = SKIN[sk], sd = dark(skin, .13), sd2 = dark(skin, .3), hcol = HAIRC[hc], tcol = TOPC[tc], td = dark(tcol, .22);
  const brow = lum(hcol) > .55 ? dark(hcol, .55) : dark(hcol, .1);
  const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const H = hat === 3 ? { back: '', front: '', locks: '' } : hair(hs, hcol);
  if ((hat === 1 || hat === 2) && (hs === 10 || hs === 6)) H.back = '';
  let s = (fig ? CHAIR : `<rect width="100" height="100" fill="${BGC[bg]}"/>`) + `<g transform="translate(50 100) scale(1.15) translate(-50 -100)">`;
  s += H.back;
  if (hat === 3) s += P('M23.5 46C21 12 79 12 76.5 46C77.5 64 72 78 66 86L34 86C28 78 22.5 64 23.5 46Z', td);
  if (top === 2) s += P('M30 80C30 62 70 62 70 80L62 84L38 84Z', td);
  // Gövde
  const body = 'M11 100C12 85 25 78.5 40 76.5L60 76.5C75 78.5 88 85 89 100Z';
  if (top === 1) s += P(body, skin) + P('M27 100C29 90 32 82 35.5 77.2L40.5 76.6C42 86 46 90.5 50 90.5C54 90.5 58 86 59.5 76.6L64.5 77.2C68 82 71 90 73 100Z', tcol);
  else if (top === 4) s += P(body, '#f3f4f6') + P('M29 100C30 90 33 82 38 77L62 77C67 82 70 90 71 100Z', tcol);
  else if (top === 5) s += P(body, '#f3f4f6') + both(P('M11 100C12 85 25 78.5 39.5 76.6L46 100Z', tcol) + P('M39.5 76.6L46 100', 'none', `stroke="${light(tcol, .25)}" stroke-width="1.2"`));
  else s += P(body, tcol);
  // Boyun
  s += P('M42.3 60L42.3 77Q50 84.5 57.7 77L57.7 60Z', sd);
  if (top !== 1) s += P('M42.3 77Q50 84.5 57.7 77', 'none', `stroke="${top === 5 ? '#c9ced6' : td}" stroke-width="1.6" ${line}`);
  if (top === 2) s += `<path d="M45.5 82L45 92M54.5 82L55 92" stroke="#f3f4f6" stroke-width="1.3" ${line}/>`;
  if (top === 3) s += both(P('M42.3 75.5L50 84L43.5 89.5L37 78Z', light(tcol, .25))) + `<path d="M50 85L50 100" stroke="${td}" stroke-width="1" ${line}/>`;
  if (ex === 1 || ex === 3) s += `<path d="M41.5 75Q50 96 58.5 75" stroke="#d6dae0" stroke-width="2.3" stroke-dasharray="2.6 1.3" ${line}/>`;
  s += H.locks;
  // Kulaklar ve baş
  s += both(`<ellipse cx="28.3" cy="48.5" rx="4.2" ry="5.4" fill="${skin}"/><path d="M27 46.5Q29.5 48.5 27.6 51" stroke="${sd2}" stroke-width=".9" ${line} opacity=".6"/>`);
  if (ex >= 2) s += `<circle cx="27.2" cy="54.2" r="1.7" fill="#f5d36b" stroke="#b8902a" stroke-width=".5"/>`;
  s += P('M29 44C29 25 71 25 71 44C71 59 62 71 50 71C38 71 29 59 29 44Z', skin);
  s += both(`<ellipse cx="36.5" cy="56" rx="3.6" ry="2.4" fill="#ff6b6b" opacity=".16"/>`);
  // Sakal
  const beardD = 'M29.4 46C30 50 31 53.5 33.5 54.5C36.5 55.5 39 55.5 42 57C46 55.3 54 55.3 58 57C61 55.5 63.5 55.5 66.5 54.5C69 53.5 70 50 70.6 46C72 60 63 72.6 50 72.6C37 72.6 28 60 29.4 46Z';
  const mustD = 'M40.5 59.3C42.5 55.4 47 54.6 50 56.2C53 54.6 57.5 55.4 59.5 59.3C56 57.9 53 58 50 58.7C47 58 44 57.9 40.5 59.3Z';
  const lip = `<ellipse cx="50" cy="62.3" rx="6.3" ry="3" fill="${skin}"/>`;
  if (be === 1 || be === 6) s += P(beardD, hcol === '#efe6d2' || lum(hcol) > .55 ? '#3b2a20' : hcol, 'opacity=".26"');
  if (be === 4) s += P(beardD, brow) + lip;
  if (be === 5) s += P('M29.4 46C30 50 31 53.5 33.5 54.5C36.5 55.5 39 55.5 42 57C46 55.3 54 55.3 58 57C61 55.5 63.5 55.5 66.5 54.5C69 53.5 70 50 70.6 46C73 62 66 83 50 83C34 83 27 62 29.4 46Z', brow) + lip;
  if (be === 3) s += P('M41 58.5C40 64 43 72.6 50 72.6C57 72.6 60 64 59 58.5C57.5 62 55.5 66.5 50 66.5C44.5 66.5 42.5 62 41 58.5Z', brow);
  // Yüz
  const eye = mo === 4
    ? `<path d="M37.6 47.6Q41.5 43.4 45.4 47.6" stroke="#2b1d14" stroke-width="1.7" ${line}/>`
    : `<ellipse cx="41.5" cy="47" rx="3.9" ry="3.1" fill="#fff"/><circle cx="41.5" cy="47.2" r="2.5" fill="${EYEC[ey]}"/><circle cx="41.5" cy="47.2" r="1.15" fill="#111"/><circle cx="42.4" cy="46.3" r=".65" fill="#fff"/><path d="M37.2 46.3Q41.5 42.7 45.8 46.3" stroke="#2b1d14" stroke-width="1.1" ${line}/>`;
  s += both(eye);
  s += both(`<path d="M36.4 41.4Q41.4 38.4 46 40.9" stroke="${brow}" stroke-width="1.9" ${line}/>`);
  s += `<path d="M50.6 49C49.2 52 48 54.4 49.4 55.5Q51 56.2 52.4 55.4" stroke="${sd2}" stroke-width="1.2" ${line}/>`;
  const mc = '#8a3b33';
  if (mo === 0) s += `<path d="M43.6 61Q50 66.6 56.4 61" stroke="${mc}" stroke-width="1.9" ${line}/>`;
  if (mo === 1 || mo === 4) s += P('M42.6 60.4Q50 62.6 57.4 60.4Q56 68.4 50 68.4Q44 68.4 42.6 60.4Z', '#7a2530') + P('M43.4 60.7Q50 62.8 56.6 60.7L56.2 62.7Q50 64.4 43.8 62.7Z', '#fff');
  if (mo === 2) s += `<path d="M44.5 62.4Q50 63.4 55.5 62.4" stroke="${mc}" stroke-width="1.9" ${line}/>`;
  if (mo === 3) s += `<path d="M44 62.2Q51.5 65.4 57 59.8" stroke="${mc}" stroke-width="1.9" ${line}/>`;
  if (be === 2 || be === 3 || be === 6) s += P(mustD, brow);
  if (be === 4 || be === 5) s += P(mustD, dark(brow, .15));
  // Saç ve baş aksesuarı
  s += H.front;
  if (hat === 3) s += `<path fill-rule="evenodd" fill="${tcol}" d="M23.5 46C21 12 79 12 76.5 46C77.5 62 71 76 62 80L38 80C29 76 22.5 62 23.5 46ZM32 46C32 31.5 68 31.5 68 46C68 59 60 69.5 50 69.5C40 69.5 32 59 32 46Z"/>` +
    P('M32 46C32 31.5 68 31.5 68 46', 'none', `stroke="${td}" stroke-width="1" ${line} opacity=".6"`) + P('M34 70Q50 82 66 70L71 88Q50 95 29 88Z', tcol);
  if (gl) {
    const fr = gl === 4 ? '#c9a24a' : '#1f2937';
    const lens = gl === 4 ? `<circle cx="41.5" cy="47.2" r="6.9" fill="rgba(255,255,255,.14)" stroke="${fr}" stroke-width="1.1"/>`
      : gl === 1 ? `<circle cx="41.5" cy="47.2" r="6.4" fill="rgba(255,255,255,.2)" stroke="${fr}" stroke-width="1.6"/>`
      : `<rect x="34.3" y="42.4" width="14.4" height="9.8" rx="2.6" fill="${gl === 3 ? '#111827' : 'rgba(255,255,255,.2)'}" stroke="${fr}" stroke-width="1.6"/>`;
    s += both(lens + `<path d="M35 46L29.5 45" stroke="${fr}" stroke-width="1.5" ${line}/>`) + `<path d="M48 46.4Q50 45 52 46.4" stroke="${fr}" stroke-width="1.5" ${line}/>`;
  }
  if (hat === 1) s += P('M27.5 37C26 16 74 16 72.5 37C60 32.5 40 32.5 27.5 37Z', tcol) + P('M24 38.5Q50 28.5 76 38.5Q50 42.5 24 38.5Z', td) + `<circle cx="50" cy="20.7" r="1.6" fill="${td}"/>`;
  if (hat === 2) s += P('M27 40C24.5 13 75.5 13 73 40Z', tcol) + P('M26 35.5Q50 30 74 35.5L74 42.5Q50 37 26 42.5Z', td) + `<circle cx="50" cy="17" r="4.2" fill="${light(tcol, .3)}"/>`;
  if (hat >= 4) {
    const hp = ['#16181d', '#f1f3f5', '#cdb9f2'][hat - 4], hd = ['#ef4444', '#c9ced6', '#a78bfa'][hat - 4];
    s += `<path d="M26 44C22 12 78 12 74 44" stroke="${hp}" stroke-width="4.6" ${line}/><path d="M26 44C22 12 78 12 74 44" stroke="${hd}" stroke-width="1" ${line} opacity=".8"/>` +
      both(`<rect x="19.5" y="38" width="10.5" height="19" rx="4.8" fill="${hp}"/><rect x="21.3" y="42" width="2.2" height="11" rx="1.1" fill="${hd}"/>`);
  }
  return wrap(s + '</g>', fig);
}
