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
