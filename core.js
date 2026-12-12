// 101 Okey — oda ve el yönetimi (sunucuda çalışır)
import { tile, okeyOf, eff, tileValue, analyze, isPair, addToMeld, isIslek, findPairs, solve } from './engine.js';

const fail = m => { throw new Error(m); };
// Sapmasız rastgele sayı: aralık dışında kalan değerler atılıp yeniden çekilir
const rnd = n => { const a = new Uint32Array(1), lim = 2 ** 32 - (2 ** 32 % n); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[rnd(LETTERS.length)]).join('');
const AWAY_MS = 60000;
const BOTS = ['Bot Ayşe', 'Bot Mehmet', 'Bot Zeynep', 'Bot Can'];

export function newRoom(code, token, name) {
  return {
    code, host: token, phase: 'lobby', opts: { hands: 5, katlamali: false },
    players: [{ token, name: cleanName(name), bot: false, score: 0, av: 0 }],
    handNo: 0, starter: 0, hand: null, log: [], result: null, mid: 1,
  };
}
const cleanAv = (a, d) => Array.isArray(a) && a.length <= 16 && a.every(x => Number.isInteger(x) && x >= 0 && x < 64) ? a.slice()
  : Number.isInteger(a) && a >= 0 && a < 16 ? a : d;
const cleanName = n => (String(n || '').trim().slice(0, 16)) || 'Oyuncu';
const say = (S, t) => { S.log.push(t); if (S.log.length > 40) S.log.shift(); };

function startHand(S) {
  const N = S.players.length, ids = Array.from({ length: 106 }, (_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) { const j = rnd(i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const ind = ids.splice(ids.findIndex(i => i < 104), 1)[0];
  const hands = [];
  for (let s = 0; s < N; s++) hands.push(ids.splice(0, s === S.starter ? 22 : 21));
  S.handNo++;
  S.hand = {
    ind, okey: okeyOf(ind), pile: ids, hands, discards: hands.map(() => []), melds: [],
    opened: hands.map(() => null), openVal: hands.map(() => 0), openTurn: hands.map(() => -1),
    pen: hands.map(() => 0), turn: S.starter, turnNo: 0, drawn: true, taken: null, laid: false, noSide: false,
    last: null, maxSeri: 100, maxCift: 4,
  };
  S.phase = 'playing'; S.result = null;
  say(S, `${S.handNo}. el başladı. İlk taşı ${S.players[S.starter].name} atacak.`);
}

const need = (H, o, kind) => kind === 'seri' ? (o.katlamali ? H.maxSeri + 1 : 101) : (o.katlamali ? H.maxCift + 1 : 5);

function takeFromHand(H, s, ids) {
  const set = new Set(ids);
  if (set.size !== ids.length || !ids.length) fail('Geçersiz taş seçimi.');
  for (const id of ids) if (!H.hands[s].includes(id)) fail('Bu taş elinde değil.');
  if (H.hands[s].length - ids.length < 1) fail('Atmak için elinde en az bir taş kalmalı.');
  H.hands[s] = H.hands[s].filter(id => !set.has(id));
}

function putMeld(S, s, ids, pairOk, seriOk) {
  const H = S.hand, a = seriOk ? analyze(ids, H.okey) : null;
  if (a) { H.melds.push({ id: S.mid++, owner: s, ...a }); return a.pts; }
  if (pairOk && isPair(ids, H.okey)) { H.melds.push({ id: S.mid++, owner: s, type: 'pair', ids }); return 0; }
  fail('Bu taşlar geçerli bir per değil.');
}

function doOpen(S, s, groups) {
  const H = S.hand, P = S.players[s];
  if (H.opened[s]) fail('Zaten açtın.');
  if (!Array.isArray(groups) || !groups.length) fail('Açmak için per seç.');
  const all = groups.flat();
  const pairs = groups.every(g => g.length === 2);
  if (pairs) {
    if (!groups.every(g => isPair(g, H.okey))) fail('Çiftlerin hepsi aynı iki taştan oluşmalı.');
    const n = need(H, S.opts, 'cift');
    if (groups.length < n) fail(`Çift açmak için en az ${n} çift gerekli.`);
  } else {
    const an = groups.map(g => analyze(g, H.okey));
    if (an.some(a => !a)) fail('Perlerden biri geçersiz. Seri ve çift birlikte açılamaz.');
    const pts = an.reduce((x, a) => x + a.pts, 0), n = need(H, S.opts, 'seri');
    if (pts < n) fail(`Açmak için en az ${n} gerekli, senin perlerin ${pts} ediyor.`);
  }
  if (H.taken != null && !all.includes(H.taken)) fail('Yandan aldığın taşı açtığın perlerde kullanmalısın.');
  takeFromHand(H, s, all);
  let pts = 0;
  for (const g of groups) pts += putMeld(S, s, g, pairs, !pairs);
  H.opened[s] = pairs ? 'cift' : 'seri';
  H.openVal[s] = pairs ? groups.length : pts;
  H.openTurn[s] = H.turnNo;
  if (pairs) H.maxCift = Math.max(H.maxCift, groups.length); else H.maxSeri = Math.max(H.maxSeri, pts);
  H.laid = true;
  say(S, pairs ? `${P.name} ${groups.length} çiftle açtı.` : `${P.name} ${pts} ile açtı.`);
}

function doMeld(S, s, ids) {
  const H = S.hand;
  if (!H.opened[s]) fail('Önce elini açmalısın.');
  const seri = H.opened[s] === 'seri';
  if (!seri && !isPair(ids, H.okey)) fail('Çift açan oyuncu yeni seri açamaz, sadece çift açabilir ya da işleyebilir.');
  if (seri && ids.length === 2 && !H.opened.includes('cift')) fail('Masada çift açan yokken çift işlenemez.');
  const pairOk = !seri || H.opened.includes('cift');
  if (!(seri && analyze(ids, H.okey)) && !(pairOk && isPair(ids, H.okey))) fail('Bu taşlar geçerli bir per değil.');
  takeFromHand(H, s, ids);
  putMeld(S, s, ids, pairOk, seri);
  H.laid = true;
}

function doLayoff(S, s, meldId, ids) {
  const H = S.hand;
  if (!H.opened[s]) fail('İşlemek için önce elini açmalısın.');
  const i = H.melds.findIndex(m => m.id === meldId);
  if (i < 0) fail('Per bulunamadı.');
  if (H.melds[i].type === 'pair') fail('Çiftlere taş işlenmez.');
  const r = addToMeld(H.melds[i], ids, H.okey);
  if (!r) fail('Bu taş o pere işlemiyor.');
  takeFromHand(H, s, ids);
  H.melds[i] = r.meld;
  H.hands[s].push(...r.back);
  if (r.back.length) say(S, `${S.players[s].name} masadaki okeyi aldı.`);
  H.laid = true;
}

function doDraw(S, s, from) {
  const H = S.hand;
  if (H.drawn) fail('Bu tur taş çektin.');
  if (from === 'side') {
    const p = (s + S.players.length - 1) % S.players.length;
    if (H.noSide || !H.last || H.last.seat !== p) fail('Yandan alınacak taş yok.');
    H.discards[p].pop();
    H.hands[s].push(H.last.id);
    H.taken = H.last.id; H.last = null;
  } else {
    if (!H.pile.length) fail('Ortada taş kalmadı.');
    H.hands[s].push(H.pile.pop());
  }
  H.drawn = true;
}

function doReturn(S, s) {
  const H = S.hand;
  if (H.taken == null || H.laid || !H.hands[s].includes(H.taken)) fail('Taş geri bırakılamaz.');
  const p = (s + S.players.length - 1) % S.players.length;
  H.hands[s] = H.hands[s].filter(id => id !== H.taken);
  H.discards[p].push(H.taken);
  H.taken = null; H.drawn = false; H.noSide = true;
}

function doDiscard(S, s, id) {
  const H = S.hand, P = S.players[s], N = S.players.length;
  if (!H.drawn) fail('Önce taş çekmelisin.');
  if (!H.hands[s].includes(id)) fail('Bu taş elinde değil.');
  if (H.taken != null && H.hands[s].includes(H.taken))
    fail('Yandan aldığın taşı bu tur kullanmalısın ya da geri bırakmalısın.');
  H.hands[s] = H.hands[s].filter(x => x !== id);
  const wild = eff(id, H.okey).w;
  H.discards[s].push(id);
  if (!H.hands[s].length) return endHand(S, s, wild);
  if (wild) { H.pen[s] += 101; say(S, `${P.name} okey attı: 101 ceza.`); }
  else if (isIslek(id, H.melds, H.okey)) { H.pen[s] += 101; say(S, `${P.name} işlek taş attı: 101 ceza.`); }
  H.last = { seat: s, id };
  H.turn = (s + 1) % N; H.turnNo++;
  H.drawn = false; H.taken = null; H.laid = false; H.noSide = false;
  if (!H.pile.length) endHand(S, -1, false);
}

function endHand(S, w, wild) {
  const H = S.hand, N = S.players.length;
  let mult = 1; const notes = [];
  if (w >= 0) {
    if (wild) { mult *= 2; notes.push('okeyle bitiş'); }
    if (H.opened[w] === 'cift') { mult *= 2; notes.push('çiftle bitiş'); }
    if (H.openTurn[w] === H.turnNo && H.opened.every((o, i) => i === w || !o)) { mult *= 2; notes.push('elden bitiş'); }
  }
  const anyOpen = H.opened.some(Boolean);
  const rows = [];
  for (let s = 0; s < N; s++) {
    let base = 0, state;
    const left = H.hands[s].reduce((x, id) => x + tileValue(id, H.okey), 0);
    if (s === w) { base = -101 * mult; state = 'bitti'; }
    else if (!H.opened[s]) { base = w >= 0 || anyOpen ? 202 * mult : 0; state = 'açmadı'; }
    else { base = left * (H.opened[s] === 'cift' ? 2 : 1) * mult; state = H.opened[s] === 'cift' ? 'çift açtı' : 'açtı'; }
    const total = base + H.pen[s];
    S.players[s].score += total;
    rows.push({ state, left, base, pen: H.pen[s], total, hand: H.hands[s] });
  }
  S.result = { winner: w, mult, notes, rows, handNo: S.handNo };
  S.phase = S.handNo >= S.opts.hands ? 'gameOver' : 'handEnd';
  say(S, w >= 0 ? `${S.players[w].name} eli bitirdi${notes.length ? ' (' + notes.join(', ') + ')' : ''}.` : 'Ortadaki taşlar bitti, el sona erdi.');
}

// ---- Bot ----
function botTurn(S) {
  const H = S.hand, s = H.turn, ok = H.okey;
  if (H.taken != null && H.hands[s].includes(H.taken)) { if (H.laid) H.taken = null; else doReturn(S, s); }
  if (!H.drawn) doDraw(S, s, 'pile');
  const hand = () => H.hands[s];
  const tryDo = f => { try { f(); return true; } catch { return false; } };
  // Botlar açabilecekleri eli hemen fark etmez: ilk turlarda düşük, sonra artan bir ihtimalle açarlar
  const bt = H.bt || (H.bt = {}); bt[s] = (bt[s] || 0) + 1;
  if (!H.opened[s] && rnd(100) >= Math.min(15 * bt[s], 75)) { /* bu tur açmayı denemez */ }
  else if (!H.opened[s]) {
    const b = solve(hand(), ok, true, 40000);
    if (b.score >= need(H, S.opts, 'seri')) {
      if (b.groups.flat().length === hand().length) b.groups.sort((x, y) => x.length - y.length).shift();
      tryDo(() => doOpen(S, s, b.groups));
    } else {
      const p = findPairs(hand(), ok);
      if (p.length >= need(H, S.opts, 'cift')) tryDo(() => doOpen(S, s, p));
    }
  } else if (H.opened[s] === 'seri') {
    const b = solve(hand(), ok, false, 40000);
    for (const g of b.groups) if (hand().length - g.length >= 1) tryDo(() => doMeld(S, s, g));
  } else {
    for (const g of findPairs(hand().filter(id => !eff(id, ok).w), ok)) if (hand().length > 2) tryDo(() => doMeld(S, s, g));
  }
  if (H.opened[s]) {
    let moved = true;
    while (moved && hand().length > 1) {
      moved = false;
      for (const id of hand()) {
        if (eff(id, ok).w) continue;
        if (H.melds.some(m => m.type !== 'pair' && tryDo(() => doLayoff(S, s, m.id, [id])))) { moved = true; break; }
      }
    }
  }
  // Atılacak taş: okey ve işlek olmayan, eldeki diğer taşlarla en az bağı olan
  const E = hand().map(id => eff(id, ok));
  const score = e => {
    if (e.w) return 1000;
    let u = isIslek(e.id, H.melds, ok) ? 500 : 0;
    for (const o of E) {
      if (o.id === e.id || o.w) continue;
      if (o.c === e.c && o.n === e.n) u += 4;
      else if (o.c === e.c && Math.abs(o.n - e.n) === 1) u += 3;
      else if (o.c === e.c && Math.abs(o.n - e.n) === 2) u += 1;
      else if (o.n === e.n) u += 2;
    }
    return u * 20 + (H.opened[s] ? -e.n : e.n);
  };
  E.sort((a, b) => score(a) - score(b));
  doDiscard(S, s, E[0].id);
}

// ---- Eylemler ----
export function apply(S, a, token) {
  const s = S.players.findIndex(p => p.token === token);
  const host = token === S.host;
  const H = S.hand;
  switch (a.action) {
    case 'join':
      if (s >= 0) {
        const p = S.players[s];
        if (a.name) p.name = cleanName(a.name);
        p.av = cleanAv(a.av, p.av);
        if (p.bot && S.phase !== 'lobby') say(S, `${p.name} oyuna geri döndü.`);
        p.bot = false; p.away = false;
        return;
      }
      if (S.phase !== 'lobby') fail('Oyun başlamış, bu odaya artık katılamazsın.');
      if (S.players.length >= 4) fail('Oda dolu.');
      S.players.push({ token, name: cleanName(a.name), bot: false, score: 0, av: cleanAv(a.av, S.players.length) });
      return;
    case 'avatar':
      if (s < 0) fail('Bu odada değilsin.');
      S.players[s].av = cleanAv(a.av, S.players[s].av);
      return;
    case 'leave':
      if (s < 0) return;
      if (S.phase === 'lobby') { if (!host) S.players.splice(s, 1); return; }
      S.players[s].bot = true; S.players[s].away = false;
      return say(S, `${S.players[s].name} oyundan çıktı, yerine bot oynuyor.`);
    case 'addBot':
      if (!host || S.phase !== 'lobby') fail('Sadece oda sahibi bot ekleyebilir.');
      if (S.players.length >= 4) fail('Oda dolu.');
      S.players.push({ token: 'bot-' + S.mid++, name: BOTS.find(n => !S.players.some(p => p.name === n)), bot: true, score: 0, av: -1 });
      return;
    case 'kick':
      if (!host || S.phase !== 'lobby' || !S.players[a.seat] || S.players[a.seat].token === S.host) fail('Çıkarılamadı.');
      S.players.splice(a.seat, 1);
      return;
    case 'opts':
      if (!host || S.phase !== 'lobby') fail('Ayarları sadece oda sahibi değiştirebilir.');
      S.opts.hands = [1, 3, 5, 7, 9, 11].includes(a.hands) ? a.hands : S.opts.hands;
      if (typeof a.katlamali === 'boolean') S.opts.katlamali = a.katlamali;
      return;
    case 'start':
      if (!host || S.phase !== 'lobby') fail('Oyunu sadece oda sahibi başlatabilir.');
      if (S.players.length < 2) fail('En az 2 oyuncu gerekli. Bot ekleyebilirsin.');
      S.starter = rnd(S.players.length);
      return startHand(S);
    case 'next':
      if (S.phase !== 'handEnd') fail('El henüz bitmedi.');
      if (!host) fail('Sonraki eli oda sahibi başlatır.');
      S.starter = (S.starter + 1) % S.players.length;
      return startHand(S);
    case 'rematch':
      if (!host || S.phase !== 'gameOver') fail('Yeni oyunu oda sahibi başlatır.');
      S.players.forEach(p => p.score = 0);
      S.handNo = 0; S.hand = null; S.result = null; S.phase = 'lobby';
      return;
    case 'makeBot':
      if (!host || !S.players[a.seat] || S.players[a.seat].token === S.host) fail('Yapılamadı.');
      S.players[a.seat].bot = true;
      return say(S, `${S.players[a.seat].name} yerine bot oynuyor.`);
    case 'tick':
      if (S.phase !== 'playing') return;
      if (a._away && !S.players[H.turn].bot) {
        const p = S.players[H.turn];
        p.bot = true; p.away = true;
        say(S, `${p.name} bağlantıda değil, yerine bot oynuyor.`);
      }
      if (S.players[H.turn].bot) botTurn(S);
      return;
  }
  if (s < 0) fail('Bu odada değilsin.');
  if (S.phase !== 'playing') fail('Şu an oynanan bir el yok.');
  if (H.turn !== s) fail('Sıra sende değil.');
  if (S.players[s].bot) fail('Yerine bot oynuyor.');
  switch (a.action) {
    case 'draw': return doDraw(S, s, a.from);
    case 'return': return doReturn(S, s);
    case 'discard': return doDiscard(S, s, a.id);
  }
  if (!H.drawn) fail('Önce taş çekmelisin.');
  switch (a.action) {
    case 'open': return doOpen(S, s, a.groups);
    case 'meld': return doMeld(S, s, a.ids);
    case 'layoff': return doLayoff(S, s, a.meldId, a.ids);
  }
  fail('Bilinmeyen işlem.');
}

export function view(S, token, v) {
  const me = S.players.findIndex(p => p.token === token), H = S.hand;
  const out = {
    v, code: S.code, phase: S.phase, opts: S.opts, me, host: token === S.host, handNo: S.handNo,
    players: S.players.map((p, i) => ({
      name: p.name, bot: p.bot, away: !!p.away, av: p.av ?? i, score: p.score, host: p.token === S.host,
      n: H ? H.hands[i].length : 0, opened: H ? H.opened[i] : null, openVal: H ? H.openVal[i] : 0, pen: H ? H.pen[i] : 0,
    })),
    log: S.log.slice(-12), result: S.result,
  };
  if (H) out.hand = {
    ind: H.ind, okey: H.okey, pile: H.pile.length, turn: H.turn, drawn: H.drawn, taken: H.taken, laid: H.laid,
    canSide: !H.drawn && !H.noSide && !!H.last && H.last.seat === (H.turn + S.players.length - 1) % S.players.length,
    discards: H.discards, melds: H.melds, mine: me >= 0 ? H.hands[me] : [],
    needSeri: need(H, S.opts, 'seri'), needCift: need(H, S.opts, 'cift'),
  };
  return out;
}

// store: { get(code) -> {state, v} | null, create(code, state) -> bool, put(code, state, v) -> bool,
//          beat(code, token), seen(code, token) -> ms }
export async function handle(body, store, notify) {
  const token = String(body.token || '');
  if (token.length < 8 || token.startsWith('bot-')) return { error: 'Geçersiz oturum.' };
  try {
    delete body._away;
    if (body.action === 'create') {
      for (let i = 0; i < 8; i++) {
        const code = newCode(), S = newRoom(code, token, body.name);
        S.players[0].av = cleanAv(body.av, 0);
        if (await store.create(code, S)) { await store.beat(code, token); return view(S, token, 1); }
      }
      fail('Oda kurulamadı, tekrar dene.');
    }
    const code = String(body.code || '').toUpperCase().trim();
    if (body.hb || !['state', 'tick'].includes(body.action)) await store.beat(code, token);
    for (let i = 0; i < 4; i++) {
      const row = await store.get(code);
      if (!row) fail('Böyle bir oda yok. Kodu kontrol et.');
      if (body.action === 'state') return view(row.state, token, row.v);
      if (body.action === 'tick' && body.v !== row.v) return view(row.state, token, row.v);
      if (body.action === 'tick' && row.state.phase === 'playing') {
        // Sırası gelen oyuncu bir dakikadır bağlı değilse yerine bot oynar
        const p = row.state.players[row.state.hand.turn];
        if (!p.bot) {
          if (p.token === token || Date.now() - await store.seen(code, p.token) < AWAY_MS) return view(row.state, token, row.v);
          body._away = true;
        }
      }
      apply(row.state, body, token);
      if (await store.put(code, row.state, row.v)) {
        await notify(code, row.v + 1);
        return view(row.state, token, row.v + 1);
      }
    }
    fail('Sunucu meşgul, tekrar dene.');
  } catch (e) {
    return { error: e.message || 'Hata' };
  }
}
