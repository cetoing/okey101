// Oyun sesleri: hepsi tarayıcıda üretilir (ses dosyası yok).
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { } return null; };
let ctx = null, out = null, noise = null, offline = false, muted = ls('okey_mute') === '1';

function setup(c) {
  ctx = c;
  out = c.createGain(); out.gain.value = .8;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 6;
  out.connect(comp); comp.connect(c.destination);
  noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function ac() {
  if (muted) return null;
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { setup(new A()); } catch { return null; } }
  if (!offline && ctx.state === 'suspended' && ctx.resume) ctx.resume();
  return ctx;
}
// İlk dokunuşta sesi açar (tarayıcılar kullanıcı dokunmadan ses çalmaz)
export const unlock = () => { ac(); };
export const isMuted = () => muted;
export function setMuted(m) { muted = m; ls('okey_mute', m ? '1' : '0'); if (!m) tick(); }

const env = (g, t, peak, dur, att = .002) => {
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, .0002), t + att);
  g.gain.exponentialRampToValueAtTime(.0001, t + att + dur);
};
function tone(t, type, f0, f1, peak, dur, att) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, peak, dur, att);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + .05);
}
function hiss(t, freq, q, peak, dur, att) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  env(g, t, peak, dur, att);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * .8); s.stop(t + dur + .05);
}
// Taş tıkırtısı: kısa bir çıtırtı + taşın gövde sesi + alttan hafif tok vuruş
function clackAt(t, vol = .5, pitch = 1, thump = 1) {
  const p = pitch * (.94 + Math.random() * .12);
  hiss(t, 3400 * p, 1.4, vol * 2.4, .028, .001);
  tone(t, 'triangle', 1250 * p, 560 * p, vol * .9, .05, .001);
  if (thump) tone(t, 'sine', 210 * p, 120, vol * .8 * thump, .08, .002);
}
function bell(t, f, vol = .14, dur = .7) {
  tone(t, 'sine', f, f, vol, dur, .004);
  tone(t, 'sine', f * 2.01, f * 2.01, vol * .35, dur * .55, .004);
  tone(t, 'sine', f * 3.02, f * 3.02, vol * .12, dur * .3, .004);
}
const play = f => { const c = ac(); if (c) { try { f(c.currentTime + .01); } catch { } } };

export const tick = () => play(t => clackAt(t, .2, 1.6, 0));
export const place = () => play(t => clackAt(t, .45, 1.1, .6));
export const draw = (v = 1) => play(t => { hiss(t, 1900, .7, .09 * v, .11, .05); clackAt(t + .1, .34 * v, 1.15, .7); });
export const discard = (v = 1) => play(t => { clackAt(t, .85 * v, .86, 1.2); clackAt(t + .045, .2 * v, 1.25, 0); });
export const sort = () => play(t => { for (let i = 0; i < 7; i++) clackAt(t + i * .032 + Math.random() * .012, .16, .9 + Math.random() * .6, .4); });
export const shuffle = () => play(t => { for (let i = 0; i < 18; i++) clackAt(t + Math.random() * .75, .08 + Math.random() * .14, .75 + Math.random() * .8, .5); });
export const meld = (v = 1) => play(t => { clackAt(t, .4 * v, 1, 1); clackAt(t + .07, .32 * v, 1.12, .8); bell(t + .1, 1318.5, .07 * v, .5); });
export const open = (v = 1) => play(t => {
  for (let i = 0; i < 6; i++) clackAt(t + i * .06, .36 * v, .9 + i * .06, .9);
  [523.25, 659.25, 783.99].forEach((f, i) => bell(t + .38 + i * .09, f, .11 * v, .9));
});
export const penalty = () => play(t => {
  tone(t, 'triangle', 311, 300, .2, .2, .01); tone(t + .2, 'triangle', 233, 196, .22, .38, .01);
  tone(t, 'sine', 120, 70, .25, .25, .005);
});
export const turn = () => play(t => { bell(t, 659.25, .14, .5); bell(t + .13, 987.77, .14, .7); });
export const win = () => play(t => {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(t + i * .11, f, .15, .9));
  [523.25, 659.25, 783.99, 1046.5].forEach(f => bell(t + .5, f, .09, 1.4));
  for (let i = 0; i < 5; i++) clackAt(t + i * .05, .2, 1 + i * .08, .5);
});
export const end = () => play(t => { bell(t, 783.99, .1, .7); bell(t + .16, 659.25, .1, .7); bell(t + .32, 523.25, .11, 1.1); });

// Test: bir sesi çevrim dışı üretip seviyesini ölçer
export async function probe(name) {
  const keep = [ctx, out, noise, muted];
  const off = new OfflineAudioContext(1, 44100 * 2, 44100);
  setup(off); muted = false; offline = true;
  ({ tick, place, draw, discard, sort, shuffle, meld, open, penalty, turn, win, end })[name]();
  const buf = await off.startRendering();
  [ctx, out, noise, muted] = keep; offline = false;
  const d = buf.getChannelData(0);
  let peak = 0, sum = 0, lastLoud = 0;
  for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += a * a; if (a > .003) lastLoud = i; }
  return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), seconds: +(lastLoud / 44100).toFixed(2) };
}
