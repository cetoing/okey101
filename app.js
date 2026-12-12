import { tile, eff, analyze, isPair, solve, findPairs, isIslek } from './engine.js';

const C = window.OKEY || { api: '/api' };
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { } return null; };
const SLOTS = 30;

let token = ls('okey_token');
if (!token) { token = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now(); ls('okey_token', token); }
let myName = ls('okey_name') || '';
let code = (new URLSearchParams(location.search).get('oda') || '').toUpperCase();
let V = null, sel = new Set(), staged = [], rack = [], rackKey = '';
let modal = null, seenResult = 0, lastFetch = 0, rtOk = false, drag = null, logSeen = 0, busy = false, tickTimer = 0, joined = false;

// ---------- Sunucu ----------
async function api(action, extra = {}, quiet = false) {
  try {
    const r = await fetch(C.api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(C.key ? { apikey: C.key, Authorization: 'Bearer ' + C.key } : {}) },
      body: JSON.stringify({ action, token, code, ...extra }),
    });
    const out = await r.json();
    if (out.error || !out.code) { if (!quiet) toast(out.error || out.message || 'Sunucuya ulaşılamadı.'); return null; }
    lastFetch = Date.now();
    setView(out);
    return out;
  } catch (e) {
    if (!quiet) toast('Bağlantı hatası. İnternetini kontrol et.');
    return null;
  }
}
const act = async (action, extra) => { if (busy) return null; busy = true; const r = await api(action, extra); busy = false; return r; };
const refresh = () => code && joined && api('state', {}, true);

function setView(v) {
  if (V && v.code === V.code && v.v < V.v) return;
  const wasTurn = V && V.hand && V.phase === 'playing' && V.hand.turn === V.me;
  V = v; code = v.code; joined = true;
  if (new URLSearchParams(location.search).get('oda') !== code) history.replaceState(null, '', '?oda=' + code);
  if (v.hand) {
    const mine = new Set(v.hand.mine);
    sel = new Set([...sel].filter(id => mine.has(id)));
    staged = staged.filter(g => g.every(id => mine.has(id)));
    if (v.phase !== 'playing' || v.players[v.me]?.opened) staged = [];
    syncRack();
    if (v.phase === 'playing' && v.hand.turn === v.me && !wasTurn && navigator.vibrate) navigator.vibrate(60);
  }
  if (v.result && (v.phase === 'handEnd' || v.phase === 'gameOver') && seenResult !== v.result.handNo) { seenResult = v.result.handNo; modal = 'result'; }
  if (v.phase === 'playing' && modal === 'result') modal = null;
  const fresh = v.log.slice(Math.max(0, v.log.length - 3)).join(' ');
  if (logSeen !== fresh) { if (logSeen && v.log.length) toast(v.log[v.log.length - 1], 2600); logSeen = fresh; }
  clearTimeout(tickTimer);
  if (v.phase === 'playing' && v.me >= 0 && v.players[v.hand.turn].bot) {
    const at = v.v;
    tickTimer = setTimeout(() => { if (V && V.v === at) api('tick', { v: at }, true); }, 1000 + v.me * 350);
  }
  if (!drag) render();
}

async function connectRT() {
  if (!C.url) return;
  try {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    const sb = createClient(C.url, C.key);
    let sub = '';
    setInterval(() => {
      if (!code || !joined || sub === code) return;
      sub = code;
      sb.channel('room:' + code).on('broadcast', { event: 'u' }, m => { if (!V || m.payload.v > V.v) refresh(); })
        .subscribe(st => { rtOk = st === 'SUBSCRIBED'; });
    }, 500);
  } catch { rtOk = false; }
}
setInterval(() => { if (document.hidden) return; if (Date.now() - lastFetch > (rtOk ? 9000 : 2000)) { lastFetch = Date.now(); refresh(); } }, 500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

// ---------- Istaka ----------
function syncRack() {
  const H = V.hand, key = `okey_rack_${V.code}_${V.handNo}`;
  if (rackKey !== key) { rackKey = key; try { rack = JSON.parse(ls(key)) || []; } catch { rack = []; } }
  const mine = new Set(H.mine);
  if (!rack.length || !rack.some(x => x != null && mine.has(x))) { rack = new Array(SLOTS).fill(null); layout(arrangedSeri(H.mine)); return; }
  while (rack.length < SLOTS) rack.push(null);
  rack = rack.map(x => (x != null && mine.has(x)) ? x : null);
  for (const id of H.mine) if (!rack.includes(id)) {
    let last = SLOTS - 1; while (last >= 0 && rack[last] == null) last--;
    rack[last + 2 < SLOTS ? last + 2 : last + 1 < SLOTS ? last + 1 : rack.indexOf(null)] = id;
  }
  saveRack();
}
const saveRack = () => ls(rackKey, JSON.stringify(rack));
function layout(items) {
  while (items.length > SLOTS && items.includes(null)) items.splice(items.lastIndexOf(null), 1);
  rack = new Array(SLOTS).fill(null);
  items.slice(0, SLOTS).forEach((x, i) => rack[i] = x);
  saveRack();
}
const sorted = (ids, byNum) => ids.slice().sort((a, b) => {
  const x = eff(a, V.hand.okey), y = eff(b, V.hand.okey);
  return x.w - y.w || (byNum ? x.n - y.n || x.c - y.c : x.c - y.c || x.n - y.n);
});
function arrangedSeri(ids) {
  const s = solve(ids, V.hand.okey, true, 60000), used = new Set(s.groups.flat()), out = [];
  for (const g of s.groups) { out.push(...orderGroup(g), null); }
  return [...out, ...sorted(ids.filter(id => !used.has(id)))];
}
function arrangedCift(ids) {
  const p = findPairs(ids, V.hand.okey), used = new Set(p.flat()), out = [];
  for (const g of p) out.push(...g, null);
  return [...out, ...sorted(ids.filter(id => !used.has(id)), true)];
}
const orderGroup = g => { const a = analyze(g, V.hand.okey); return a ? a.ids : g; };
const handIds = () => { const st = new Set(staged.flat()); return V.hand.mine.filter(id => !st.has(id)); };

// ---------- Çizim ----------
function tileHTML(id, cls = '') {
  const t = tile(id), ok = V.hand.okey;
  if (t.f) return `<div class="tile fake ${cls}" data-id="${id}"><b>★</b><i></i></div>`;
  const w = t.c === ok.c && t.n === ok.n;
  return `<div class="tile c${t.c}${w ? ' okey' : ''} ${cls}" data-id="${id}"><b>${t.n}</b><i></i></div>`;
}
const backHTML = (txt = '') => `<div class="tile back"><b>${txt}</b></div>`;

function render() {
  const app = $('#app');
  if (!V) app.innerHTML = lobbyHTML();
  else if (V.phase === 'lobby') app.innerHTML = roomHTML();
  else app.innerHTML = gameHTML();
  app.insertAdjacentHTML('beforeend', modalHTML());
}

function lobbyHTML() {
  return `<div class="lobby"><div class="card">
    <h1>101 Okey</h1><p class="sub">Arkadaşlarınla aynı masada, tarayıcıdan.</p>
    <label>Adın</label><input id="name" maxlength="16" placeholder="Adını yaz" value="${esc(myName)}">
    ${code ? `<button class="btn big" data-act="join">${esc(code)} odasına katıl</button><button class="btn ghost" data-act="clearCode">Başka oda</button>`
      : `<button class="btn big" data-act="create">Yeni oda kur</button>
    <div class="or">ya da</div>
    <div class="row"><input id="code" maxlength="4" placeholder="Oda kodu" autocapitalize="characters"><button class="btn" data-act="join">Katıl</button></div>`}
    <button class="btn ghost" data-act="rules">Kurallar</button>
  </div></div>`;
}

function roomHTML() {
  const seats = [0, 1, 2, 3].map(i => {
    const p = V.players[i];
    return p ? `<li><span>${p.bot ? '🤖' : '🙂'} ${esc(p.name)}${p.host ? ' <em>oda sahibi</em>' : ''}${i === V.me ? ' <em>sen</em>' : ''}</span>
      ${V.host && !p.host ? `<button class="x" data-act="kick" data-seat="${i}">Çıkar</button>` : ''}</li>` : `<li class="empty">Boş koltuk</li>`;
  }).join('');
  return `<div class="lobby"><div class="card">
    <h1>Oda <span class="code">${V.code}</span></h1>
    <p class="sub">Bu linki arkadaşlarına gönder, girince masaya otururlar.</p>
    <div class="row"><button class="btn" data-act="copy">Linki kopyala</button>${navigator.share ? '<button class="btn" data-act="share">Paylaş</button>' : ''}</div>
    <ul class="seats">${seats}</ul>
    ${V.host ? `
      <div class="row opts"><label>El sayısı <select id="hands">${[1, 3, 5, 7, 9, 11].map(n => `<option ${n === V.opts.hands ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label><input type="checkbox" id="kat" ${V.opts.katlamali ? 'checked' : ''}> Katlamalı</label></div>
      <div class="row">${V.players.length < 4 ? '<button class="btn" data-act="addBot">Bot ekle</button>' : ''}
      <button class="btn big" data-act="start" ${V.players.length < 2 ? 'disabled' : ''}>Oyunu başlat</button></div>`
      : `<p class="wait">${V.opts.hands} el${V.opts.katlamali ? ', katlamalı' : ''}. Oda sahibinin başlatması bekleniyor…</p>`}
    <button class="btn ghost" data-act="rules">Kurallar</button>
  </div></div>`;
}

function gameHTML() {
  const H = V.hand, N = V.players.length, me = V.me < 0 ? 0 : V.me, P = V.players[me];
  const playing = V.phase === 'playing', myTurn = playing && H.turn === V.me;
  const prev = (me + N - 1) % N;
  const order = []; for (let k = N - 1; k >= 1; k--) order.push((me + N - k) % N); // soldan sağa: bir önceki ... bir sonraki
  const opps = order.map(i => {
    const p = V.players[i], top = H.discards[i].at(-1);
    return `<div class="opp${playing && H.turn === i ? ' turn' : ''}">
      <div class="who"><b>${p.bot ? '🤖 ' : ''}${esc(p.name)}</b><span>${p.score} puan</span>
      <span class="tag ${p.opened ? 'on' : ''}">${p.opened === 'cift' ? p.openVal + ' çift açtı' : p.opened ? p.openVal + ' açtı' : 'açmadı'}</span></div>
      <div class="mini">${backHTML(p.n)}${top != null ? tileHTML(top, 's') : '<div class="tile s ghost"></div>'}</div>
      ${V.host && !p.bot && playing ? `<button class="x" data-act="makeBot" data-seat="${i}" title="Yerine bot oynasın">🤖</button>` : ''}
    </div>`;
  }).join('');

  const groups = V.players.map((p, i) => {
    const ms = H.melds.filter(m => m.owner === i);
    return ms.length ? `<div class="mrow"><span class="mname">${esc(p.name)}</span>${ms.map(m =>
      `<div class="meld${m.type === 'pair' ? ' pair' : ''}" data-meld="${m.id}">${m.ids.map(id => tileHTML(id, 's')).join('')}</div>`).join('')}</div>` : '';
  }).join('');

  const side = H.discards[prev].at(-1), mineTop = H.discards[me].at(-1);
  const s = [...sel];
  let status;
  if (!playing) status = 'El bitti.';
  else if (P.bot && V.me >= 0) status = 'Yerine bot oynuyor. <button class="link" data-act="back">Geri dön</button>';
  else if (!myTurn) status = `Sıra: <b>${esc(V.players[H.turn].name)}</b>`;
  else if (!H.drawn) status = `<b>Sıra sende.</b> Ortadan taş çek${H.canSide ? ' ya da soldan gelen taşı al' : ''}.`;
  else if (H.taken != null && H.mine.includes(H.taken)) status = 'Yandan aldığın taşı bu tur perde kullanmalısın.';
  else if (!P.opened) status = `<b>Sıra sende.</b> Açmak için ${H.needSeri} puan ya da ${H.needCift} çift gerekli. Açmayacaksan bir taş at.`;
  else status = '<b>Sıra sende.</b> Taş seçip masadaki pere dokunarak işle ya da bir taş at.';
  if (s.length >= 2) {
    const a = analyze(s, H.okey);
    status += ` <span class="pill">${a ? 'Seçili per: ' + a.pts + ' puan' : isPair(s, H.okey) ? 'Seçili: çift' : 'Seçili taşlar per değil'}</span>`;
  }

  const can = myTurn && H.drawn && !P.bot;
  const btn = (a, t, on = true, cls = '') => `<button class="btn ${cls}" data-act="${a}" ${on ? '' : 'disabled'}>${t}</button>`;
  let bar = btn('sortSeri', 'Seri diz', true, 'ghost') + btn('sortCift', 'Çift diz', true, 'ghost');
  if (can && !P.opened) bar += btn('stage', 'Per ekle', s.length >= 2) + btn('find', 'Per bul');
  if (can && P.opened) bar += btn('meld', 'Per aç', s.length >= 2);
  if (can && H.taken != null && !H.laid) bar += btn('return', 'Geri bırak');
  if (can) bar += btn('discard', 'Taşı at', s.length === 1, 'red');

  let stg = '';
  if (staged.length) {
    const pairs = staged.every(g => g.length === 2 && !analyze(g, H.okey));
    const pts = staged.reduce((x, g) => x + (analyze(g, H.okey)?.pts || 0), 0);
    const ok = pairs ? staged.length >= H.needCift : pts >= H.needSeri;
    stg = `<div class="staging"><div class="sg">${staged.map((g, i) => `<div class="meld" data-act="unstage" data-i="${i}">${orderGroup(g).map(id => tileHTML(id, 's')).join('')}</div>`).join('')}</div>
      <div class="row"><span class="sum ${ok ? 'ok' : ''}">${pairs ? `${staged.length} çift / ${H.needCift}` : `${pts} / ${H.needSeri}`}</span>
      ${btn('open', 'Elini aç', ok, 'big')}${btn('unstageAll', 'Vazgeç', true, 'ghost')}</div></div>`;
  }

  const hid = new Set(staged.flat());
  const slots = rack.map((id, i) => `<div class="slot" data-slot="${i}">${id != null && !hid.has(id) ? tileHTML(id, (sel.has(id) ? 'sel' : '') + (id === H.taken ? ' taken' : '')) : ''}</div>`).join('');

  return `<div class="game">
    <div class="top"><button class="btn ghost" data-act="menu">☰</button>
      <div class="info">Oda <b>${V.code}</b> · El ${V.handNo}/${V.opts.hands}${V.opts.katlamali ? ' · Katlamalı' : ''}</div>
      <button class="btn ghost" data-act="scores">Puanlar</button></div>
    <div class="opps">${opps}</div>
    <div class="melds">${groups || '<p class="hint">Henüz kimse açmadı.</p>'}</div>
    <div class="mid">
      <div class="spot${myTurn && H.canSide ? ' glow' : ''}" data-act="side"><label>Soldan gelen</label>${side != null ? tileHTML(side) : '<div class="tile ghost"></div>'}</div>
      <div class="spot${myTurn && !H.drawn ? ' glow' : ''}" data-act="draw"><label>Orta (${H.pile})</label>${H.pile ? backHTML('') : '<div class="tile ghost"></div>'}</div>
      <div class="spot"><label>Gösterge</label>${tileHTML(H.ind)}</div>
      <div class="spot${can ? ' drop' : ''}" data-act="discard" data-drop="discard"><label>Attığın</label>${mineTop != null ? tileHTML(mineTop) : '<div class="tile ghost"></div>'}</div>
      <div class="me${myTurn ? ' turn' : ''}"><b>${esc(P.name)}</b><span>${P.score} puan</span>
        <span class="tag ${P.opened ? 'on' : ''}">${P.opened === 'cift' ? P.openVal + ' çift açtın' : P.opened ? P.openVal + ' açtın' : 'açmadın'}</span></div>
    </div>
    <div class="status">${status}</div>
    ${stg}
    <div class="bar">${bar}</div>
    <div class="rack">${slots}</div>
  </div>`;
}

function scoreRows() {
  return V.players.map((p, i) => ({ p, i })).sort((a, b) => a.p.score - b.p.score)
    .map(({ p, i }, k) => `<tr class="${i === V.me ? 'me' : ''}"><td>${k + 1}.</td><td>${esc(p.name)}</td><td>${p.score}</td></tr>`).join('');
}

function modalHTML() {
  if (!modal) return '';
  let body = '';
  if (modal === 'rules') body = RULES;
  else if (modal === 'menu') body = `<h2>Menü</h2><div class="col">
      <button class="btn" data-act="copy">Oda linkini kopyala</button><button class="btn" data-act="rules">Kurallar</button>
      <button class="btn red" data-act="leave">Odadan çık</button></div>`;
  else if (modal === 'scores') body = `<h2>Puan durumu</h2><p class="sub">En düşük puan kazanır.</p><table class="sc">${scoreRows()}</table>`;
  else if (modal === 'result' && V.result) {
    const R = V.result, over = V.phase === 'gameOver';
    const best = Math.min(...V.players.map(p => p.score));
    body = `<h2>${over ? 'Oyun bitti' : R.handNo + '. el bitti'}</h2>
      <p class="sub">${R.winner >= 0 ? `<b>${esc(V.players[R.winner].name)}</b> bitirdi${R.notes.length ? ` (${R.notes.join(', ')}; cezalar ×${R.mult})` : ''}.` : 'Ortadaki taşlar bitti, kimse bitiremedi.'}</p>
      <table class="sc"><tr><th>Oyuncu</th><th>Durum</th><th>El</th><th>Ceza</th><th>Toplam</th></tr>
      ${R.rows.map((r, i) => `<tr class="${i === R.winner ? 'win' : ''}"><td>${esc(V.players[i].name)}</td><td>${r.state}${r.state.includes('açtı') ? ' · kalan ' + r.left : ''}</td>
        <td>${r.base > 0 ? '+' : ''}${r.base}</td><td>${r.pen ? '+' + r.pen : '-'}</td><td><b>${V.players[i].score}</b></td></tr>
        ${r.hand.length ? `<tr class="left"><td colspan="5"><div class="meld">${sorted(r.hand).map(id => tileHTML(id, 's')).join('')}</div></td></tr>` : ''}`).join('')}</table>
      ${over ? `<p class="champ">🏆 Kazanan: <b>${V.players.filter(p => p.score === best).map(p => esc(p.name)).join(', ')}</b></p>` : ''}
      ${V.host ? `<button class="btn big" data-act="${over ? 'rematch' : 'next'}">${over ? 'Yeni oyun' : 'Sonraki el'}</button>` : `<p class="wait">Oda sahibi ${over ? 'yeni oyunu' : 'sonraki eli'} başlatacak…</p>`}`;
  } else return '';
  return `<div class="modal" data-act="closeBg"><div class="sheet">${body}<button class="btn ghost close" data-act="close">Kapat</button></div></div>`;
}

const RULES = `<h2>Kurallar</h2><div class="rules">
<p><b>Taşlar:</b> 4 renkte 1'den 13'e ikişer taş ve 2 sahte okey, toplam 106 taş. Herkese 21 taş verilir, eli başlatan 22 taş alır ve taş çekmeden başlar.</p>
<p><b>Okey:</b> Göstergenin aynı renkteki bir üstü okeydir (13 ise 1). Okey her taşın yerine geçer. Sahte okey (★) okey taşının kendi sayısı ve rengi yerine kullanılır.</p>
<p><b>Sıra:</b> Ortadan bir taş çek ya da solundaki oyuncunun son attığı taşı al, sonra bir taş at. Yandan aldığın taşı aynı tur yere açtığın bir perde kullanmak zorundasın; kullanamazsan geri bırakıp ortadan çekersin.</p>
<p><b>Perler:</b> Aynı renkten en az 3 ardışık taş (12-13-1 olmaz) ya da farklı renklerden aynı sayılı 3-4 taş.</p>
<p><b>El açma:</b> Tek seferde perlerinin toplamı en az 101 olmalı ya da en az 5 çift açmalısın. Seri ve çift birlikte açılamaz. Katlamalı oyunda her açan bir öncekinden fazla açmak zorundadır.</p>
<p><b>İşleme:</b> Elini açtıktan sonra yeni per açabilir, masadaki her pere taş ekleyebilirsin. Çift açan yeni seri açamaz ama seri perlere işleyebilir. Masadaki okeyi, yerine geçtiği gerçek taşı koyarak alabilirsin.</p>
<p><b>Bitiş:</b> Son taşını atan eli bitirir. Ortadaki taşlar biterse el orada sona erer.</p>
<p><b>Puanlama (az puan iyidir):</b> Bitiren 101 puan siler. Açamayan 202 ceza alır. Açanlar elinde kalan taşların toplamını alır (elde kalan okey 101 sayılır), çift açanlar bunun iki katını alır. Okey atarak bitirme, çift açıp bitirme ve elden bitme (kimse açmadan tek seferde) cezaları ve silinen puanı ikiye katlar.</p>
<p><b>Cezalar:</b> Okey atmak 101, masadaki bir pere işleyen taşı atmak 101 ceza.</p></div>`;

let toastT = 0;
function toast(msg, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show';
  clearTimeout(toastT); toastT = setTimeout(() => t.className = '', ms);
}

// ---------- Eylemler ----------
const link = () => `${location.origin}${location.pathname}?oda=${V.code}`;
const readName = () => { const el = $('#name'); if (el) { myName = el.value.trim(); ls('okey_name', myName); } return myName; };
const A = {
  async create() { if (!readName()) return toast('Önce adını yaz.'); code = ''; await act('create', { name: myName }); },
  async join() {
    const c = code || ($('#code')?.value || '').trim().toUpperCase();
    if (!readName()) return toast('Önce adını yaz.');
    if (c.length !== 4) return toast('4 harfli oda kodunu yaz.');
    code = c; if (!await act('join', { name: myName })) { if (!V) render(); }
  },
  clearCode() { code = ''; history.replaceState(null, '', location.pathname); render(); },
  async copy() { try { await navigator.clipboard.writeText(link()); toast('Link kopyalandı.'); } catch { toast(link(), 8000); } },
  share() { navigator.share({ title: '101 Okey', text: 'Gel 101 oynayalım!', url: link() }).catch(() => { }); },
  addBot: () => act('addBot'), start: () => act('start'), next: () => act('next'), rematch: () => act('rematch'),
  kick: el => act('kick', { seat: +el.dataset.seat }),
  makeBot: el => confirmDo(`${V.players[+el.dataset.seat].name} yerine bot oynasın mı?`, () => act('makeBot', { seat: +el.dataset.seat })),
  back: () => act('join', {}),
  rules() { modal = 'rules'; render(); }, menu() { modal = 'menu'; render(); }, scores() { modal = 'scores'; render(); },
  close() { modal = null; render(); }, closeBg(el, e) { if (e.target === el) { modal = null; render(); } },
  leave() { V = null; code = ''; joined = false; modal = null; history.replaceState(null, '', location.pathname); render(); },
  draw() { if (myTurn() && !V.hand.drawn) act('draw', { from: 'pile' }); },
  side() { if (myTurn() && V.hand.canSide) act('draw', { from: 'side' }); },
  return: () => act('return'),
  discard() { if (sel.size === 1) discard([...sel][0]); else if (myTurn() && V.hand.drawn) toast('Atmak için tek bir taş seç ya da taşı buraya sürükle.'); },
  sortSeri() { layout(arrangedSeri(handIds())); render(); },
  sortCift() { layout(arrangedCift(handIds())); render(); },
  stage() {
    const g = [...sel], ok = V.hand.okey;
    if (!analyze(g, ok) && !isPair(g, ok)) return toast('Seçtiğin taşlar geçerli bir per ya da çift değil.');
    staged.push(g); sel.clear(); render();
  },
  unstage(el) { staged.splice(+el.dataset.i, 1); render(); },
  unstageAll() { staged = []; render(); },
  find() {
    const H = V.hand, s = solve(H.mine, H.okey, true, 120000), p = findPairs(H.mine, H.okey);
    if (s.score >= H.needSeri) {
      if (s.groups.flat().length === H.mine.length) s.groups.sort((a, b) => a.length - b.length).shift();
      staged = s.groups; sel.clear();
    } else if (p.length >= H.needCift) { staged = p.slice(0, Math.floor((H.mine.length - 1) / 2)); sel.clear(); }
    else toast(`En iyi dizilişin ${s.score} puan ve ${p.length} çift ediyor, açmaya yetmiyor.`);
    render();
  },
  async open() { if (await act('open', { groups: staged })) { staged = []; sel.clear(); render(); } },
  async meld() { if (await act('meld', { ids: [...sel] })) { sel.clear(); render(); } },
};
const myTurn = () => V && V.phase === 'playing' && V.hand.turn === V.me;
async function discard(id) {
  const H = V.hand;
  if (!myTurn() || !H.drawn) return;
  if (H.mine.length > 1) {
    if (eff(id, H.okey).w && !window.confirm('Bu taş okey. Atarsan 101 ceza yazılır. Yine de atılsın mı?')) return;
    if (isIslek(id, H.melds, H.okey) && !window.confirm('Bu taş masadaki bir pere işliyor. Atarsan 101 ceza yazılır. Yine de atılsın mı?')) return;
  }
  if (await act('discard', { id })) { sel.clear(); render(); }
}
async function layoff(meldId, ids) {
  if (!myTurn() || !V.hand.drawn) return;
  if (!V.players[V.me].opened) return toast('İşlemek için önce elini açmalısın.');
  if (await act('layoff', { meldId, ids })) { sel.clear(); render(); }
}
function confirmDo(msg, f) { if (window.confirm(msg)) f(); }

document.addEventListener('click', e => {
  const m = e.target.closest('.melds [data-meld]');
  if (m && sel.size) return layoff(+m.dataset.meld, [...sel]);
  const slot = e.target.closest('.rack .slot');
  if (slot && !e.target.closest('.tile') && sel.size === 1) { moveTo([...sel][0], +slot.dataset.slot); sel.clear(); return render(); }
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && A[el.dataset.act]) A[el.dataset.act](el, e);
});
document.addEventListener('change', e => {
  if (e.target.id === 'hands' || e.target.id === 'kat') act('opts', { hands: +$('#hands').value, katlamali: $('#kat').checked });
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'code' || e.target.id === 'name')) (code || $('#code')?.value ? A.join : A.create)(); });

function moveTo(id, i) {
  const from = rack.indexOf(id);
  if (from < 0 || from === i) return;
  if (rack[i] == null) { rack[i] = id; rack[from] = null; }
  else {
    // Araya sok: en yakın boşluğa doğru kaydır
    rack[from] = null;
    let r = i; while (r < SLOTS && rack[r] != null) r++;
    let l = i; while (l >= 0 && rack[l] != null) l--;
    if (r < SLOTS && (l < 0 || r - i <= i - l)) { for (let k = r; k > i; k--) rack[k] = rack[k - 1]; rack[i] = id; }
    else if (l >= 0) { for (let k = l; k < i; k++) rack[k] = rack[k + 1]; rack[i] = id; }
    else rack[from] = id;
  }
  saveRack();
}

// Sürükle-bırak (fare ve dokunmatik)
document.addEventListener('pointerdown', e => {
  const t = e.target.closest('.rack .tile');
  if (!t || e.button > 0) return;
  drag = { id: +t.dataset.id, x: e.clientX, y: e.clientY, el: t, ghost: null };
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    const r = drag.el.getBoundingClientRect();
    drag.ghost = drag.el.cloneNode(true);
    drag.ghost.classList.add('dragging');
    Object.assign(drag.ghost.style, { width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(drag.ghost);
    drag.el.classList.add('lifted');
  }
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
});
const endDrag = e => {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.ghost) {
    if (e.type === 'pointerup') { sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id); render(); }
    return;
  }
  d.ghost.remove();
  const at = e.type === 'pointerup' ? document.elementFromPoint(e.clientX, e.clientY) : null;
  const slot = at?.closest('.rack .slot'), drop = at?.closest('[data-drop]'), meld = at?.closest('.melds [data-meld]');
  if (slot) moveTo(d.id, +slot.dataset.slot);
  render();
  if (drop) discard(d.id); else if (meld) layoff(+meld.dataset.meld, [d.id]);
};
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);

// ---------- Başlangıç ----------
(async () => {
  render();
  connectRT();
  if (code) {
    const r = await fetch(C.api, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(C.key ? { apikey: C.key, Authorization: 'Bearer ' + C.key } : {}) },
      body: JSON.stringify({ action: 'state', token, code }),
    }).then(r => r.json()).catch(() => null);
    if (r && r.code && r.me >= 0) setView(r);
    else if (r && r.error) { toast(r.error); code = ''; history.replaceState(null, '', location.pathname); render(); }
  }
})();
