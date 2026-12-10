// demo/decoder.js: "from scores to a ranking" widget. Uses the same frozen score files as the demo.
import { loadDemo, scoresFor, lineup, probabilities } from './lineup-core.js';
const $ = (s) => document.querySelector(s);
const root = $('#dec-live');
if (root) {
  const st = { m: 'w2v', p: 0, t: 0 };
  let D;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  async function draw() {
    const q = await scoresFor(D, st.m);
    const items = probabilities(lineup(D, q, st.m, st.p, st.t, 'hard', 6));
    const body = $('#dec-rows'); body.replaceChildren();
    if (!items.some((c) => c.heard)) { body.append(Object.assign(el('tr'), {})); body.firstChild.append(Object.assign(el('td', 'muted', 'This participant has no window for this clip. Try another.'), { colSpan: 5 })); return; }
    const mx = Math.max(...items.map((c) => c.score));
    items.forEach((c, i) => {
      const tr = el('tr', c.heard ? 'heard' : '');
      tr.append(el('td', '', String(i + 1)));
      tr.append(el('td', '', (c.heard ? 'HEARD: ' : '') + (D.M.clips[c.clip].clip_words || '(no words listed)')));
      tr.append(el('td', 'num', c.score.toFixed(2)));
      tr.append(el('td', 'num', Math.exp(c.score - mx).toFixed(3)));
      const td = el('td'); const bar = el('div', 'bar'); bar.style.width = (c.prob * 100).toFixed(1) + '%'; if (c.heard) bar.style.background = '#b4540a';
      td.append(bar, el('span', 'num', ' ' + (c.prob * 100).toFixed(1) + '%')); tr.append(td); body.append(tr);
    });
    const r = items.findIndex((c) => c.heard) + 1;
    $('#dec-note').textContent = `The heard clip ranks ${r} of ${items.length}. Chance for ${items.length} candidates is ${(100 / items.length).toFixed(1)}%.`;
  }
  (async () => {
    try {
      D = await loadDemo('data');
      $('#dec-p').max = D.M.P - 1; $('#dec-t').max = D.M.T - 1;
      const upd = () => { st.m = $('#dec-m').value; st.p = +$('#dec-p').value; st.t = +$('#dec-t').value; $('#dec-pv').textContent = st.p + 1; $('#dec-tv').textContent = st.t + 1; draw(); };
      ['#dec-m', '#dec-p', '#dec-t'].forEach((s) => $(s).addEventListener('input', upd));
      upd();
    } catch (e) { $('#dec-note').textContent = 'Scores could not be loaded (serve this folder over HTTP).'; }
  })();
}

// ---- side by side: the paper's test (random wrong clips) vs the loudness-matched test ----
if (document.querySelector('#cmp-live')) {
  const S = { m: 'w2v', p: 0, t: 0, n: 10 };
  const e = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  let D2;
  function col(items, box, note) {
    box.replaceChildren();
    if (!items.some((c) => c.heard)) { box.append(e('p', 'muted small', 'No window for this participant and clip. Try another.')); note.textContent = ''; return; }
    items.forEach((c) => {
      const r = e('div', 'cmp-row' + (c.heard ? ' h' : ''));
      const b = e('div', 'b'); b.style.width = Math.max(1, c.prob * 55).toFixed(1) + '%';
      r.append(e('span', 'w', (c.heard ? '▶ ' : '') + (D2.M.clips[c.clip].clip_words || '')), b, e('span', 'small', (c.prob * 100).toFixed(1) + '%'));
      box.append(r);
    });
    const rk = items.findIndex((c) => c.heard) + 1;
    note.textContent = `Heard clip: rank ${rk} of ${items.length}, probability ${(items.find((c) => c.heard).prob * 100).toFixed(1)}% (chance ${(100 / items.length).toFixed(1)}%).`;
  }
  async function draw2() {
    const q = await scoresFor(D2, S.m);
    col(probabilities(lineup(D2, q, S.m, S.p, S.t, 'easy', S.n)), document.querySelector('#cmp-easy'), document.querySelector('#cmp-easy-n'));
    col(probabilities(lineup(D2, q, S.m, S.p, S.t, 'hard', S.n)), document.querySelector('#cmp-hard'), document.querySelector('#cmp-hard-n'));
    let ne = 0, nh = 0, c = 0;
    for (let p = 0; p < D2.M.P; p++) for (let t = 0; t < D2.M.T; t++) {
      const E = lineup(D2, q, S.m, p, t, 'easy', S.n), H = lineup(D2, q, S.m, p, t, 'hard', S.n);
      if (!E.some((x) => x.heard) || !H.some((x) => x.heard)) continue;
      c++; if (E[0].heard) ne++; if (H[0].heard) nh++;
    }
    document.querySelector('#cmp-all').textContent = `All ${c} windows at lineup size ${S.n}: heard clip ranked first ${(100 * ne / c).toFixed(1)}% of the time against random clips, ${(100 * nh / c).toFixed(1)}% against loudness-matched clips (chance ${(100 / S.n).toFixed(1)}%).`;
  }
  (async () => {
    try {
      D2 = await loadDemo('data');
      const upd = () => {
        S.m = document.querySelector('#cmp-m').value; S.p = +document.querySelector('#cmp-p').value; S.t = +document.querySelector('#cmp-t').value; S.n = +document.querySelector('#cmp-s').value;
        document.querySelector('#cmp-pv').textContent = S.p + 1; document.querySelector('#cmp-tv').textContent = S.t + 1; document.querySelector('#cmp-sv').textContent = S.n; draw2();
      };
      ['#cmp-m', '#cmp-p', '#cmp-t', '#cmp-s'].forEach((s) => document.querySelector(s).addEventListener('input', upd));
      upd();
    } catch (err) { document.querySelector('#cmp-all').textContent = 'Scores could not be loaded (serve this folder over HTTP).'; }
  })();
}
