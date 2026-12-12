// 101 Okey — ortak oyun mantığı (sunucu ve tarayıcı aynı dosyayı kullanır)
// Taş kimliği: 0..103 normal taşlar, 104-105 sahte okey.
export const tile = id => id >= 104 ? { id, f: true } : { id, c: id % 4, n: ((id >> 2) % 13) + 1 };

export const okeyOf = ind => { const t = tile(ind); return { c: t.c, n: t.n === 13 ? 1 : t.n + 1 }; };

// Taşın oyundaki karşılığı: sahte okey, okey taşının yerine geçer; okey taşı jokerdir (w).
export function eff(id, ok) {
  const t = tile(id);
  if (t.f) return { id, c: ok.c, n: ok.n, w: false };
  return { id, c: t.c, n: t.n, w: t.c === ok.c && t.n === ok.n };
}

// Elde kalan taşın ceza değeri
export const tileValue = (id, ok) => { const e = eff(id, ok); return e.w ? 101 : e.n; };

function trySet(reals, wilds) {
  const tot = reals.length + wilds.length;
  if (tot < 3 || tot > 4 || !reals.length) return null;
  const n = reals[0].n, seen = new Set();
  for (const r of reals) { if (r.n !== n || seen.has(r.c)) return null; seen.add(r.c); }
  return { type: 'set', n, ids: [...reals.map(r => r.id), ...wilds.map(w => w.id)], pts: n * tot };
}

function tryRun(reals, wilds) {
  const tot = reals.length + wilds.length;
  if (tot < 3 || !reals.length) return null;
  const c = reals[0].c, by = new Map();
  for (const r of reals) { if (r.c !== c || by.has(r.n)) return null; by.set(r.n, r.id); }
  let lo = Math.min(...by.keys()), hi = Math.max(...by.keys());
  let extra = wilds.length - (hi - lo + 1 - reals.length);
  if (extra < 0) return null;
  while (extra > 0 && hi < 13) { hi++; extra--; }
  while (extra > 0 && lo > 1) { lo--; extra--; }
  if (extra > 0) return null;
  const ids = [], w = wilds.map(x => x.id);
  let pts = 0;
  for (let n = lo; n <= hi; n++) { ids.push(by.has(n) ? by.get(n) : w.shift()); pts += n; }
  return { type: 'run', c, lo, ids, pts };
}

// Bir taş grubunun geçerli per olup olmadığını bulur (seri ya da aynı sayılı grup).
export function analyze(ids, ok) {
  const E = ids.map(id => eff(id, ok));
  const reals = E.filter(e => !e.w), wilds = E.filter(e => e.w);
  const a = trySet(reals, wilds), b = tryRun(reals, wilds);
  if (a && b) return a.pts >= b.pts ? a : b;
  return a || b;
}

export function isPair(ids, ok) {
  if (ids.length !== 2) return false;
  const [a, b] = ids.map(id => eff(id, ok));
  return a.w || b.w || (a.c === b.c && a.n === b.n);
}

// Masadaki pere taş ekleme. Yeni per döner ya da null. `back` oyuncuya geri dönen okeylerdir.
export function addToMeld(m, ids, ok) {
  if (m.type === 'pair') return null;
  const add = ids.map(id => eff(id, ok));
  if (m.type === 'set') {
    const cur = m.ids.map(id => eff(id, ok));
    const reals = cur.filter(e => !e.w), wilds = cur.filter(e => e.w);
    const all = [...reals, ...add.filter(e => !e.w)];
    // Okeyi geri alma: dört renk de gerçek taşla tamamlanmalı
    if (wilds.length === 1 && add.every(e => !e.w) && all.length === 4) {
      const s = trySet(all, []);
      if (s) return { meld: { ...m, ids: s.ids }, back: [wilds[0].id] };
    }
    const s = trySet(all, [...wilds, ...add.filter(e => e.w)]);
    return s ? { meld: { ...m, ids: s.ids }, back: [] } : null;
  }
  let lo = m.lo, list = m.ids.slice();
  const back = [], left = add.filter(e => !e.w), wl = add.filter(e => e.w);
  let moved = true;
  while (left.length && moved) {
    moved = false;
    for (let i = 0; i < left.length; i++) {
      const t = left[i];
      if (t.c !== m.c) return null;
      const pos = t.n - lo;
      if (pos >= 0 && pos < list.length && eff(list[pos], ok).w) { back.push(list[pos]); list[pos] = t.id; }
      else if (t.n === lo - 1) { list.unshift(t.id); lo--; }
      else if (t.n === lo + list.length) list.push(t.id);
      else continue;
      left.splice(i, 1); moved = true; break;
    }
  }
  if (left.length) return null;
  for (const w of wl) {
    if (lo + list.length <= 13) list.push(w.id);
    else if (lo > 1) { list.unshift(w.id); lo--; }
    else return null;
  }
  return { meld: { ...m, lo, ids: list }, back };
}

// Atılan taş masadaki bir pere işliyor mu?
export function isIslek(id, melds, ok) {
  if (eff(id, ok).w) return false;
  return melds.some(m => { const r = addToMeld(m, [id], ok); return r && !r.back.length; });
}

export function findPairs(ids, ok) {
  const by = new Map(), wilds = [], out = [], single = [];
  for (const id of ids) {
    const e = eff(id, ok);
    if (e.w) { wilds.push(id); continue; }
    const k = e.c * 14 + e.n;
    if (by.has(k)) { out.push([by.get(k), id]); by.delete(k); } else by.set(k, id);
  }
  single.push(...by.values());
  single.sort((a, b) => eff(b, ok).n - eff(a, ok).n);
  while (wilds.length && single.length) out.push([single.shift(), wilds.shift()]);
  if (wilds.length === 2) out.push(wilds);
  return out;
}

// En iyi per dizilimini arar. byPts: puanı en yüksek; değilse en çok taşı kullanan.
export function solve(ids, ok, byPts = true, limit = 80000) {
  const E = ids.map(id => eff(id, ok));
  const wilds = E.filter(e => e.w).map(e => e.id);
  const R = E.filter(e => !e.w).sort((a, b) => a.c - b.c || a.n - b.n);
  const used = new Array(R.length).fill(false);
  const suffix = new Array(R.length + 1).fill(0);
  for (let i = R.length - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + (byPts ? R[i].n : 1);
  let best = { score: 0, groups: [] }, nodes = 0;
  const groups = [];
  const find = (from, c, n) => { for (let j = from; j < R.length; j++) if (!used[j] && R[j].c === c && R[j].n === n) return j; return -1; };

  function rec(i, w, score) {
    if (++nodes > limit) return;
    while (i < R.length && used[i]) i++;
    if (score > best.score) best = { score, groups: groups.map(g => g.slice()) };
    if (i >= R.length) return;
    if (score + suffix[i] + (wilds.length - w) * (byPts ? 13 : 1) <= best.score) return;
    const t = R[i];
    used[i] = true;
    // Seriler: t ile başlar (önüne okey gelebilir)
    for (let pre = 0; pre <= Math.min(wilds.length - w, t.n - 1, 2); pre++) {
      const g = []; let s = 0;
      for (let k = pre; k >= 1; k--) { g.push(wilds[w + pre - k]); s += byPts ? t.n - k : 1; }
      g.push(t.id); s += byPts ? t.n : 1;
      ext(g, t.n + 1, w + pre, s, []);
    }
    function ext(g, n, wu, s, taken) {
      if (g.length >= 3) { groups.push(g.slice()); rec(i + 1, wu, score + s); groups.pop(); }
      if (n > 13 || nodes > limit) return;
      const j = find(i + 1, t.c, n);
      if (j >= 0) { used[j] = true; g.push(R[j].id); ext(g, n + 1, wu, s + (byPts ? n : 1), taken); g.pop(); used[j] = false; }
      if (wu < wilds.length) { g.push(wilds[wu]); ext(g, n + 1, wu + 1, s + (byPts ? n : 1), taken); g.pop(); }
    }
    // Aynı sayılı gruplar
    const others = [];
    for (let c = 0; c < 4; c++) if (c !== t.c) { const j = find(i + 1, c, t.n); if (j >= 0) others.push(j); }
    for (let mask = 0; mask < 1 << others.length; mask++) {
      const pick = others.filter((_, b) => mask >> b & 1);
      for (let k = 0; k <= wilds.length - w; k++) {
        const size = 1 + pick.length + k;
        if (size < 3 || size > 4) continue;
        pick.forEach(j => used[j] = true);
        groups.push([t.id, ...pick.map(j => R[j].id), ...wilds.slice(w, w + k)]);
        rec(i + 1, w + k, score + (byPts ? t.n * size : size));
        groups.pop();
        pick.forEach(j => used[j] = false);
      }
    }
    // t açıkta kalır
    rec(i + 1, w, score);
    used[i] = false;
  }
  rec(0, 0, 0);
  return best;
}
