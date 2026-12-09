// UI for the demo. Data and ranking come from lineup-core.js; nothing here is typed-in data
// except the seed-1 report values drawn as reference dots (copied from extension/results/report_*_s1.json).
import { loadDemo, scoresFor, lineup, probabilities, play } from './lineup-core.js';

const $ = (s, r = document) => r.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const pct = (x, d = 0) => (100 * x).toFixed(d) + '%';
const f3 = (x) => x.toFixed(3);

const CONDS = [
  { id: 'w2v', group: 'Models (seed 1)', color: '#1f5fa8' },
  { id: 'deepmel', group: null, color: '#c0392b' },
  { id: 'envelope', group: null, color: '#6b6b6b' },
  { id: 'w2v_mean_layer', group: 'Subject-layer swap (wav2vec)', color: '#3b8ea5' },
  { id: 'w2v_donor', group: null, color: '#3b8ea5' },
  { id: 'w2v_no_frontopolar', group: 'Scalp region removed (wav2vec)', color: '#7b5ea7' },
  { id: 'w2v_no_fronto_central', group: null, color: '#7b5ea7' },
  { id: 'w2v_no_left_temporal', group: null, color: '#7b5ea7' },
  { id: 'w2v_no_right_temporal', group: null, color: '#7b5ea7' },
  { id: 'w2v_no_occipital', group: null, color: '#7b5ea7' },
];
const CORE = ['w2v', 'deepmel', 'envelope'];
const REGION_OF = { w2v_no_frontopolar: 'no_frontopolar', w2v_no_fronto_central: 'no_fronto_central', w2v_no_left_temporal: 'no_left_temporal', w2v_no_right_temporal: 'no_right_temporal', w2v_no_occipital: 'no_occipital' };
// Seed-1 band curves from extension/results/report_{w2v,deepmel,envelope}_s1.json (index 0 = most similar band).
const REPORT_BAND = {
  w2v: [0.7346, 0.7573, 0.7672, 0.7734, 0.7776, 0.7826, 0.7869, 0.7908, 0.7954, 0.8017],
  deepmel: [0.6901, 0.7135, 0.7252, 0.7316, 0.7357, 0.7397, 0.7424, 0.7452, 0.7474, 0.7509],
  envelope: [0.5464, 0.5677, 0.5794, 0.5855, 0.5899, 0.592, 0.594, 0.5944, 0.595, 0.5945],
};

const state = { p: 0, t: 0, kind: 'hard', band: 1, size: 10, quiz: false, env: true, inspect: 'w2v' };
let D, extra, labels = {};
const loaded = new Set();

function mk(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
}
const svg = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
};

/* ---------------- lineup computation ---------------- */
function itemsFor(cond) {
  const q = D.scores[cond];
  if (!q) return null;
  const band = state.kind === 'band' ? state.band : null;
  const kind = state.kind === 'band' ? 'hard' : state.kind;
  return probabilities(lineup(D, q, cond, state.p, state.t, kind, state.size, band));
}
const words = (id) => D.M.clips[id].clip_words || '(no words listed)';
const hash = (a, b) => { let h = (a * 2654435761) ^ (b * 40503); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };

/* ---------------- loudness contours from the mp3 ---------------- */
let ac; const segBuf = {}; const envCache = {};
async function contour(id) {
  if (envCache[id]) return envCache[id];
  const c = D.M.clips[id];
  try {
    const buf = await segment(c.seg);
    const x = buf.getChannelData(0), sr = buf.sampleRate, n = 24, bin = Math.floor(0.125 * sr);
    const s0 = Math.floor(c.start * sr), out = [];
    for (let i = 0; i < n; i++) {
      let s = 0, m = 0;
      for (let j = s0 + i * bin; j < s0 + (i + 1) * bin && j < x.length; j++) { s += x[j] * x[j]; m++; }
      out.push(20 * Math.log10(Math.sqrt(s / Math.max(m, 1)) + 1e-5));
    }
    return (envCache[id] = out);
  } catch (e) { return (envCache[id] = null); }
}
function sparkPath(v, lo, hi) {
  return v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * 100).toFixed(1)} ${(26 - 24 * Math.min(1, Math.max(0, (y - lo) / (hi - lo))) ).toFixed(1)}`).join('');
}
async function drawSpark(node, id, heardId) {
  const [a, h] = await Promise.all([contour(id), contour(heardId)]);
  if (!a || !h || !node.isConnected) return;
  const all = [...a, ...h]; const hi = Math.max(...all), lo = Math.max(hi - 50, Math.min(...all));
  node.replaceChildren(
    svg('path', { d: sparkPath(h, lo, hi), fill: 'none', stroke: '#b4540a', 'stroke-width': 2.4, 'vector-effect': 'non-scaling-stroke', opacity: .75 }),
    id === heardId ? null : svg('path', { d: sparkPath(a, lo, hi), fill: 'none', stroke: '#222', 'stroke-width': 1.6, 'vector-effect': 'non-scaling-stroke' }));
}

/* ---------------- playing ---------------- */
// Plays the 3 s slice from the decoded sound file (Web Audio). This does not depend on the server
// supporting byte-range requests, which seeking inside an MP3 needs. lineup-core's play() is the fallback.
let seq = null, src = null;
function getAC() { ac ??= new (window.AudioContext || window.webkitAudioContext)(); return ac; }
function segment(seg) {
  segBuf[seg] ??= fetch(`${D.dir}/audio/seg${seg}.mp3`).then((r) => { if (!r.ok) throw new Error('audio ' + r.status); return r.arrayBuffer(); }).then((b) => getAC().decodeAudioData(b));
  return segBuf[seg];
}
async function playClip(id, nodes = []) {
  document.querySelectorAll('.playing').forEach((n) => n.classList.remove('playing'));
  try { src?.stop(); } catch (e) { /* already stopped */ }
  const c = D.M.clips[id];
  const note = $('#audio-note');
  try {
    const ctx = getAC(); if (ctx.state !== 'running') await ctx.resume();
    note.textContent = 'Loading audio…';
    const buf = await segment(c.seg);
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination);
    s.start(0, c.start, 3); src = s; note.textContent = '';
    nodes.forEach((n) => n.classList.add('playing'));
    s.onended = () => nodes.forEach((n) => n.classList.remove('playing'));
  } catch (e) {
    console.error(e); note.textContent = 'Web Audio failed (' + e.message + '); trying the browser player.';
    try { play(D, id); } catch (e2) { note.textContent = 'Could not play audio: ' + e2.message; }
  }
}
function stopSeq() { if (seq) { seq.stop = true; seq = null; } try { src?.stop(); } catch (e) { /* stopped */ } $('#play-note').textContent = ''; }
async function playAll(order) {
  stopSeq(); const me = (seq = { stop: false });
  for (let i = 0; i < order.length && !me.stop; i++) {
    $('#play-note').textContent = `Playing candidate ${i + 1} of ${order.length}`;
    const card = document.querySelector(`.cand[data-clip="${order[i]}"]`);
    await playClip(order[i], card ? [card] : []);
    card?.scrollIntoView({ block: 'nearest' });
    await new Promise((r) => setTimeout(r, 3150));
  }
  if (!me.stop) $('#play-note').textContent = 'Done.';
}

/* ---------------- rendering ---------------- */
let cur = null; // {order, res}
function render() {
  const w = itemsFor('w2v');
  if (!w) return;
  if (!w.some((c) => c.heard)) {
    $('#heard-line').textContent = 'This participant has no EEG window for that clip. Pick another participant or clip.';
    $('#cands').replaceChildren(); $('#matrix tbody').replaceChildren(); $('#sum-line').textContent = '';
    return;
  }
  const res = {};
  CONDS.forEach((c) => { const it = itemsFor(c.id); if (it) res[c.id] = it; });
  const heard = w.find((c) => c.heard).clip;
  const hc = D.M.clips[heard];
  const n = w.length;
  const order = w.map((c) => c.clip).sort((a, b) => hash(a, state.t) - hash(b, state.t));
  cur = { order, res, heard, n };

  $('#heard-line').replaceChildren(mk('span', { class: 'tag', text: 'heard' }), ' ', mk('q', { text: words(heard) }),
    mk('span', { class: 'small muted', text: `  ·  sound file ${hc.seg}, ${hc.start.toFixed(2)} to ${(hc.start + 3).toFixed(2)} s` }));
  $('#size-val').textContent = state.size;
  $('#size-hint').textContent = n < state.size ? `This clip has only ${n} candidates in this band (the data holds about 20 per band 1–9).` : `Lineup of ${n}: 1 heard clip and ${n - 1} wrong clips. Chance for the top choice = ${pct(1 / n, 1)}.`;
  $('#band-val').textContent = state.band;
  $('#kind-hint').textContent = { hard: 'The 49 wrong clips most similar in loudness contour (first ones used first).', easy: 'Random eligible wrong clips: the lineup of the original paper.', band: 'Wrong clips drawn from one similarity band only.' }[state.kind];

  // candidate cards
  const hide = state.quiz && !revealed;
  $('#cands').replaceChildren(...order.map((id, i) => {
    const sp = svg('svg', { class: 'spark', viewBox: '0 0 100 28', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const card = mk('div', { class: 'cand' + (id === heard && !hide ? ' heard' : ''), 'data-clip': id },
      mk('div', { class: 'top' }, mk('span', { class: 'no', text: '#' + (i + 1) }), id === heard && !hide ? mk('span', { class: 'tag', text: 'heard' }) : null,
        mk('button', { class: 'small', 'aria-label': `Play candidate ${i + 1}`, onclick: () => { stopSeq(); playClip(id, [card]); } }, '▶ play')),
      mk('div', { class: 'words', text: words(id) }), state.env ? sp : null);
    if (state.env) drawSpark(sp, id, heard);
    return card;
  }));
  const numOf = Object.fromEntries(order.map((id, i) => [id, i + 1]));

  // matrix
  const tb = $('#matrix tbody'); tb.replaceChildren();
  CONDS.forEach((c) => {
    if (c.group) tb.append(mk('tr', { class: 'grp' }, mk('td', { colspan: 4, text: c.group })));
    const it = res[c.id];
    const tr = mk('tr', { class: 'cond' + (state.inspect === c.id ? ' sel' : ''), tabindex: 0, 'aria-label': `Inspect ${labels[c.id]}` });
    const sel = () => { state.inspect = c.id; render(); };
    tr.addEventListener('click', sel); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel(); } });
    tr.append(mk('td', { class: 'name' }, mk('span', { class: 'dot', style: `background:${c.color}` }), labels[c.id] || c.id));
    if (!it) { tr.append(mk('td', { colspan: 3, class: 'muted', text: 'loading scores…' })); tb.append(tr); return; }
    const k = it.findIndex((x) => x.heard), ph = it[k].prob;
    const bar = mk('div', { class: 'pbar', title: `chance ${pct(1 / n, 1)}` }, mk('i', { style: `width:${(100 * ph).toFixed(1)}%;background:${c.color};opacity:.55` }), mk('span', { text: pct(ph, 1) }), mk('u', { style: `left:${(100 / n).toFixed(2)}%` }));
    const mx = Math.max(...it.map((x) => x.prob));
    const strip = mk('div', { class: 'strip', 'aria-hidden': 'true' }, it.map((x) => mk('b', { class: x.heard ? 'h' : '', style: `background:${shade(c.color, Math.sqrt(x.prob / mx))}` })));
    tr.append(mk('td', { text: `${k + 1} of ${n}` }), mk('td', {}, bar), mk('td', {}, strip));
    tb.append(tr);
  });
  const w2 = res.w2v.findIndex((x) => x.heard), dm = res.deepmel?.findIndex((x) => x.heard), ev = res.envelope?.findIndex((x) => x.heard);
  $('#sum-line').textContent = `Heard clip ranked ${w2 + 1} of ${n} by wav2vec` + (dm >= 0 ? `, ${dm + 1} by Deep Mel` : '') + (ev >= 0 ? `, ${ev + 1} by the envelope model.` : '.') + ` (Lower is better; guessing would give about ${((n + 1) / 2).toFixed(1)}.)`;

  // inspect list
  const it = res[state.inspect];
  $('#inspect-h').textContent = `Ranking in detail: ${labels[state.inspect] || state.inspect}`;
  const rl = $('#rank-list'); rl.replaceChildren();
  if (it) {
    const mx = it[0].prob; const col = CONDS.find((c) => c.id === state.inspect).color;
    it.forEach((x, i) => {
      const sp = svg('svg', { class: 'spark', viewBox: '0 0 100 28', preserveAspectRatio: 'none', style: 'height:16px;margin-top:2px', 'aria-hidden': 'true' });
      const row = mk('div', { class: 'rank-row' + (x.heard ? ' heard' : ''), 'data-clip': x.clip },
        mk('span', { class: 'r', text: i + 1 }),
        mk('span', { class: 'w' }, x.heard ? mk('span', { class: 'tag', text: 'heard' }) : null, x.heard ? ' ' : '', words(x.clip), ' ', mk('small', { text: '#' + numOf[x.clip] }), state.env ? sp : null),
        mk('div', { class: 'pbar' }, mk('i', { style: `width:${(100 * x.prob / mx).toFixed(1)}%;background:${col};opacity:.55` }), mk('span', { text: pct(x.prob, 1) })),
        mk('button', { class: 'small', 'aria-label': 'Play this clip', onclick: () => { stopSeq(); playClip(x.clip, [row, document.querySelector(`.cand[data-clip="${x.clip}"]`)].filter(Boolean)); } }, '▶'));
      rl.append(row);
      if (state.env) drawSpark(sp, x.clip, heard);
    });
  }
  drawScalp();
  $('#maskmsg').hidden = !hide; $('#models-inner').classList.toggle('masked', hide);
  scheduleAgg();
}
let revealed = false;
function shade(hex, t) { // blend white to the colour
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${c.map((v) => Math.round(255 - (255 - v) * (0.12 + 0.88 * t))).join(',')})`;
}

/* ---------------- scalp map ---------------- */
function drawScalp() {
  const L = extra.layout, s = $('#scalp'); s.replaceChildren();
  const ws = L.weights.filter((_, i) => L.valid[i]); const wlo = Math.min(...ws), whi = Math.max(...ws);
  const Y = (y) => 1 - y;
  s.append(svg('rect', { x: -0.2, y: -0.2, width: 1.4, height: 1.4, fill: '#fff' }));
  s.append(svg('text', { x: 0.5, y: -0.15, 'text-anchor': 'middle', style: 'font-size:.05px' }, 'front'));
  Object.entries(REGION_OF).forEach(([cond, key]) => {
    const r = extra.regions[key];
    const circle = svg('circle', { class: 'disc' + (state.inspect === cond ? ' sel' : ''), cx: r.center[0], cy: Y(r.center[1]), r: 0.2, tabindex: 0, role: 'button', 'aria-label': `Select ${labels[cond]}` },
      svg('title', {}, `${labels[cond]} (${r.sensors_removed} sensors)`));
    const pick = () => { state.inspect = cond; render(); };
    circle.addEventListener('click', pick); circle.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(); });
    s.append(circle);
  });
  L.positions.forEach((p, i) => {
    if (!L.valid[i]) return;
    const t = (L.weights[i] - wlo) / (whi - wlo || 1);
    s.append(svg('circle', { cx: p[0], cy: Y(p[1]), r: 0.022, fill: `rgb(${Math.round(235 - 190 * t)},${Math.round(240 - 150 * t)},${Math.round(250 - 70 * t)})`, stroke: '#345', 'stroke-width': 0.004, 'pointer-events': 'none' }, svg('title', {}, `sensor ${L.names[i]}, attention ${L.weights[i].toFixed(3)}`)));
  });
  Object.entries(REGION_OF).forEach(([cond, key]) => {
    const r = extra.regions[key]; const short = labels[cond].replace('wavelength', '').replace('wav2vec, ', '').replace(' sensors removed', '');
    s.append(svg('text', { x: r.center[0], y: Y(r.center[1]) + 0.012, 'text-anchor': 'middle', style: 'font-size:.042px;font-weight:700' }, short));
  });
  const key = REGION_OF[state.inspect], pr = key && extra.probes[key];
  $('#scalp-note').textContent = pr
    ? `${labels[state.inspect]}: ${pr.sensors_removed} sensors removed. Over all participants and clips, F_easy drops by ${pr.drop_F_easy[0].toFixed(3)} [${pr.drop_F_easy[1].toFixed(3)}, ${pr.drop_F_easy[2].toFixed(3)}]; ${pct(pr.share_of_random_patches_dropping_as_much)} of 20 random patches drop as much (from extra.json).`
    : 'Dots: the 60 EEG sensors (front of the head at the top), shaded by the wav2vec model’s mean attention weight (darker = more). Dashed discs: the five regions that can be removed from the spatial attention; click one.';
}

/* ---------------- aggregate over everyone ---------------- */
let aggTok = 0; const aggCache = {}; let aggTimer;
function scheduleAgg() { clearTimeout(aggTimer); aggTimer = setTimeout(runAgg, 120); }
async function runAgg() {
  const tok = ++aggTok; const tb = $('#agg tbody'); const { M } = D;
  const key = `${state.kind}|${state.size}|${state.band}`;
  tb.replaceChildren(...CONDS.map((c) => mk('tr', { 'data-c': c.id }, mk('td', {}, mk('span', { class: 'dot', style: `background:${c.color}` }), labels[c.id]), mk('td', { class: 'barcell muted', text: '…' }), mk('td', { class: 'num' }), mk('td', { class: 'num' }))));
  for (const c of CONDS) {
    if (tok !== aggTok) return;
    const q = D.scores[c.id]; const tr = tb.querySelector(`tr[data-c="${c.id}"]`);
    if (!q) { tr.children[1].textContent = 'loading…'; continue; }
    const ck = c.id + '|' + key;
    if (!aggCache[ck]) {
      await new Promise((r) => setTimeout(r));
      if (tok !== aggTok) return;
      let top1 = 0, F = 0, pr = 0, ch = 0, m = 0;
      const band = state.kind === 'band' ? state.band : null, kind = state.kind === 'band' ? 'hard' : state.kind;
      for (let p = 0; p < M.P; p++) for (let t = 0; t < M.T; t++) {
        const it = probabilities(lineup(D, q, c.id, p, t, kind, state.size, band));
        const k = it.findIndex((x) => x.heard); if (k < 0 || it.length < 2) continue;
        m++; top1 += k === 0; F += (it.length - 1 - k) / (it.length - 1); pr += it[k].prob; ch += 1 / it.length;
      }
      aggCache[ck] = { top1: top1 / m, F: F / m, pr: pr / m, ch: ch / m, m };
    }
    const a = aggCache[ck];
    tr.children[1].replaceChildren(mk('div', { class: 'pbar' }, mk('i', { style: `width:${(100 * a.top1).toFixed(1)}%;background:${c.color};opacity:.55` }), mk('span', { text: pct(a.top1, 1) }), mk('u', { style: `left:${(100 * a.ch).toFixed(2)}%` })));
    tr.children[1].classList.remove('muted');
    tr.children[2].textContent = f3(a.F); tr.children[3].textContent = pct(a.pr, 1);
    $('#agg-note').textContent = `Dashed tick = chance for the top choice (${pct(a.ch, 1)}); chance for “distractors beaten” is 0.500. Averaged over lineups: ${a.m.toLocaleString()} participant × clip pairs with a window.`;
  }
}

/* ---------------- live charts ---------------- */
function liveStats(cond) {
  const q = D.scores[cond], { M } = D; const band = Array(10).fill(0), fe = [], fh = [];
  for (let p = 0; p < M.P; p++) {
    const pb = Array(10).fill(0); let e = 0, h = 0, n = 0;
    for (let t = 0; t < M.T; t++) {
      const b = (p * M.T + t) * M.K, s0 = q[b]; if (s0 === -32768) continue; n++;
      const s = Array(10).fill(0), c = Array(10).fill(0); let se = 0, ce = 0, sh = 0, ch = 0;
      for (let k = 1; k < M.K; k++) {
        const v = q[b + k]; if (v === -32768) continue; const w = s0 > v ? 1 : s0 === v ? .5 : 0; const bd = M.bands[t][k];
        s[bd] += w; c[bd]++; if (k < 50) { sh += w; ch++; } else { se += w; ce++; }
      }
      for (let i = 0; i < 10; i++) pb[i] += s[i] / c[i]; e += se / ce; h += sh / ch;
    }
    for (let i = 0; i < 10; i++) band[i] += pb[i] / n / M.P; fe.push(e / n); fh.push(h / n);
  }
  return { band, fe, fh };
}
function axisChart(w, h, m, xr, yr, xt, yt, xl, yl) {
  const s = svg('svg', { class: 'chart', viewBox: `0 0 ${w} ${h}`, role: 'img' });
  const X = (v) => m.l + (v - xr[0]) / (xr[1] - xr[0]) * (w - m.l - m.r), Y = (v) => h - m.b - (v - yr[0]) / (yr[1] - yr[0]) * (h - m.t - m.b);
  s.append(svg('rect', { x: m.l, y: m.t, width: w - m.l - m.r, height: h - m.t - m.b, fill: '#fff', stroke: '#ccc' }));
  yt.forEach((v) => { s.append(svg('line', { x1: m.l, x2: w - m.r, y1: Y(v), y2: Y(v), stroke: '#eee' }), svg('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, v.toFixed(2))); });
  xt.forEach(([v, t]) => s.append(svg('text', { x: X(v), y: h - m.b + 16, 'text-anchor': 'middle' }, t)));
  s.append(svg('text', { x: (m.l + w - m.r) / 2, y: h - 6, 'text-anchor': 'middle' }, xl), svg('text', { x: 14, y: (m.t + h - m.b) / 2, 'text-anchor': 'middle', transform: `rotate(-90 14 ${(m.t + h - m.b) / 2})` }, yl));
  return { s, X, Y };
}
function legend(items) { return mk('div', { class: 'legend' }, items.map(([c, t]) => mk('span', {}, mk('span', { class: 'dot', style: `background:${c}` }), t))); }
function drawCharts() {
  const st = Object.fromEntries(CORE.map((c) => [c, liveStats(c)]));
  const names = { w2v: 'wav2vec', deepmel: 'Deep Mel', envelope: 'Envelope' };
  // band curve; x = 1 (least similar) .. 10 (most similar) as in the results figure
  let ch = axisChart(760, 340, { l: 54, r: 14, t: 12, b: 48 }, [0.6, 10.4], [0.5, 0.85], [...Array(10)].map((_, i) => [i + 1, i + 1]), [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85], 'Distractor band (1 = least similar loudness contour, 10 = most similar)', 'Fraction of distractors beaten');
  ch.s.append(svg('line', { x1: ch.X(0.6), x2: ch.X(10.4), y1: ch.Y(0.5), y2: ch.Y(0.5), stroke: '#000', 'stroke-dasharray': '5 4' }), svg('text', { x: ch.X(10.4) - 4, y: ch.Y(0.5) - 5, 'text-anchor': 'end' }, 'chance'));
  CORE.forEach((c) => {
    const col = CONDS.find((x) => x.id === c).color, pts = st[c].band.map((v, i) => [10 - i, v]).sort((a, b) => a[0] - b[0]);
    ch.s.append(svg('path', { d: pts.map(([x, y], i) => `${i ? 'L' : 'M'}${ch.X(x)} ${ch.Y(y)}`).join(''), fill: 'none', stroke: col, 'stroke-width': 3 }));
    pts.forEach(([x, y]) => ch.s.append(svg('circle', { cx: ch.X(x), cy: ch.Y(y), r: 3.5, fill: col })));
    REPORT_BAND[c].forEach((v, i) => ch.s.append(svg('rect', { x: ch.X(10 - i) - 4, y: ch.Y(v) - 4, width: 8, height: 8, fill: 'none', stroke: '#000', 'stroke-width': 1.3, transform: `rotate(45 ${ch.X(10 - i)} ${ch.Y(v)})` })));
  });
  ch.s.setAttribute('aria-label', 'Fraction of distractors beaten by band for three models, falling toward the most similar band');
  $('#chart-band').replaceChildren(legend([...CORE.map((c) => [CONDS.find((x) => x.id === c).color, names[c] + ' (live)']), ['#fff', '◇ outlined diamonds: seed-1 report values']]), ch.s);
  // scatter
  ch = axisChart(760, 420, { l: 54, r: 14, t: 12, b: 48 }, [0.48, 0.92], [0.48, 0.92], [0.5, 0.6, 0.7, 0.8, 0.9].map((v) => [v, v.toFixed(1)]), [0.5, 0.6, 0.7, 0.8, 0.9], 'F on easy lineups (participant mean)', 'F on hard lineups');
  ch.s.append(svg('line', { x1: ch.X(0.48), y1: ch.Y(0.48), x2: ch.X(0.92), y2: ch.Y(0.92), stroke: '#555', 'stroke-dasharray': '6 4' }), svg('text', { x: ch.X(0.9), y: ch.Y(0.9) + 16, 'text-anchor': 'end' }, 'no loss'),
    svg('line', { x1: ch.X(0.48), x2: ch.X(0.92), y1: ch.Y(0.5), y2: ch.Y(0.5), stroke: '#000' }), svg('text', { x: ch.X(0.915), y: ch.Y(0.5) - 5, 'text-anchor': 'end' }, 'chance on hard lineups'));
  CORE.forEach((c) => st[c].fe.forEach((e, p) => ch.s.append(svg('circle', { cx: ch.X(e), cy: ch.Y(st[c].fh[p]), r: 4, fill: CONDS.find((x) => x.id === c).color, 'fill-opacity': .55, stroke: '#fff', 'stroke-width': .6 }, svg('title', {}, `${names[c]}, participant ${p}: F_easy ${e.toFixed(3)}, F_hard ${st[c].fh[p].toFixed(3)}`)))));
  ch.s.setAttribute('aria-label', 'Scatter of hard against easy accuracy for each participant and model');
  $('#chart-scatter').replaceChildren(legend(CORE.map((c) => [CONDS.find((x) => x.id === c).color, names[c]])), ch.s);
}

/* ---------------- controls ---------------- */
function setKind(k) { state.kind = k; ['hard', 'band', 'easy'].forEach((x) => $('#k-' + x).setAttribute('aria-pressed', x === k)); $('#band-field').hidden = k !== 'band'; render(); }
function nextWithWindow(dp) { // keep a participant that has a window for the current clip
  const q = D.scores.w2v, { M } = D;
  for (let i = 0; i < M.P; i++) { const p = (state.p + i * dp + M.P * 3) % M.P; if (q[(p * M.T + state.t) * M.K] !== -32768) return p; }
  return state.p;
}
async function init() {
  D = await loadDemo('data');
  extra = await (await fetch('data/extra.json')).json(); labels = extra.labels;
  const { M } = D;
  $('#sel-p').replaceChildren(...[...Array(M.P)].map((_, i) => mk('option', { value: i, text: `Participant ${i}` })));
  $('#sel-t').replaceChildren(...[...Array(M.T)].map((_, t) => mk('option', { value: t, text: `Clip ${t}: ${M.clips[M.slots[t][0]].clip_words.slice(0, 48)}` })));
  $('#sel-p').onchange = (e) => { state.p = +e.target.value; render(); };
  $('#sel-t').onchange = (e) => { state.t = +e.target.value; state.p = nextWithWindow(1); $('#sel-p').value = state.p; render(); };
  $('#rand-p').onclick = () => { state.p = Math.floor(Math.random() * M.P); state.p = nextWithWindow(1); $('#sel-p').value = state.p; render(); };
  $('#rand-t').onclick = () => { state.t = Math.floor(Math.random() * M.T); $('#sel-t').value = state.t; state.p = nextWithWindow(1); $('#sel-p').value = state.p; revealed = false; render(); };
  $('#prev-t').onclick = () => { state.t = (state.t + M.T - 1) % M.T; $('#sel-t').value = state.t; state.p = nextWithWindow(1); $('#sel-p').value = state.p; revealed = false; render(); };
  $('#next-t').onclick = () => { state.t = (state.t + 1) % M.T; $('#sel-t').value = state.t; state.p = nextWithWindow(1); $('#sel-p').value = state.p; revealed = false; render(); };
  ['hard', 'band', 'easy'].forEach((k) => ($('#k-' + k).onclick = () => setKind(k)));
  $('#rng-size').oninput = (e) => { state.size = +e.target.value; render(); };
  $('#rng-band').oninput = (e) => { state.band = +e.target.value; render(); };
  $('#opt-quiz').onchange = (e) => { state.quiz = e.target.checked; revealed = false; render(); };
  $('#opt-env').onchange = (e) => { state.env = e.target.checked; render(); };
  $('#reveal').onclick = () => { revealed = true; render(); };
  $('#play-heard').onclick = () => { stopSeq(); if (cur) playClip(cur.heard, []); };
  $('#play-all').onclick = () => cur && playAll(cur.order);
  $('#stop-all').onclick = stopSeq;

  const status = $('#status-load');
  status.textContent = 'Loading the three main models (about 9 MB)…';
  await Promise.all(CORE.map(async (c) => { await scoresFor(D, c); loaded.add(c); }));
  render(); drawCharts();
  status.textContent = 'Loading the subject-layer and region conditions (about 21 MB)…';
  for (const c of CONDS.filter((x) => !CORE.includes(x.id))) { await scoresFor(D, c.id); loaded.add(c.id); status.textContent = `Loaded ${loaded.size} of ${CONDS.length} conditions…`; render(); }
  status.textContent = 'All 10 conditions loaded.';
}

init().catch((e) => { const b = $('#loaderr'); b.hidden = false; b.textContent = 'The demo data could not be loaded (' + e.message + '). Serve this folder over HTTP; the published link needs nothing.'; console.error(e); });
