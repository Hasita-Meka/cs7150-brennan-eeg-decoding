// README viewer for the story page: lazy-loads the plain-text guides.
const $ = (s, r = document) => r.querySelector(s);
function mk(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
  kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
}
const GUIDES = [
  ['project-README.md', 'Project README (overview)'],
  ['reproduction-README.md', 'reproduction/README.md'],
  ['ablations-README.md', 'ablations/README.md'],
  ['extension-README.md', 'extension/README.md'],
  ['demo-README.md', 'demo/README.md (data format and API)'],
  ['ablations-RESULTS.md', 'ablations/RESULTS.md'],
  ['extension-RESULTS.md', 'extension/RESULTS.md'],
  ['extension-PREDICTIONS.md', 'extension/PREDICTIONS.md (committed decision rule)'],
];


function initGuides() {
  const box = $('#guide-list');
  GUIDES.forEach(([file, title]) => {
    const pre = mk('pre', { style: 'white-space:pre-wrap;font:14px/1.5 var(--mono);margin:0;overflow-x:auto' }, 'Loading…');
    const d = mk('details', {}, mk('summary', { text: title }), mk('p', { class: 'small' }, mk('a', { href: `guides/${file}`, text: 'Open the file in its own tab' })), pre);
    let done = false;
    d.addEventListener('toggle', async () => {
      if (!d.open || done) return; done = true;
      try { pre.textContent = await (await fetch(`guides/${file}`)).text(); } catch { pre.textContent = 'Could not load this file (open the page over HTTP).'; }
    });
    box.append(d);
  });
}
initGuides();
