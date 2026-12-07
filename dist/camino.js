// Camino de estudio entre asignaturas: página #/camino y bloque «Antes de este tema» en cada tema digital.
// Datos: dist/camino.json y el campo `camino` de cada tema (los genera scripts/build-temas.mjs desde content/camino.json).
let ctx = null, camino = null, dependents = new Map();
const SHORT = { sistemas: 'Sistemas', redes: 'Redes', forense: 'Forense', gobierno: 'Gobierno', ciberdelitos: 'Ciberdelitos' };
export function setupCamino(c) { ctx = c; }
export async function loadCamino(version) {
  try {
    const data = await fetch(`camino.json?v=${encodeURIComponent(version)}`, { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.json() : null);
    if (!Array.isArray(data?.etapas)) return;
    camino = data; dependents = new Map();
    for (const e of data.etapas) for (const t of e.temas) for (const n of t.antes || []) dependents.set(n, (dependents.get(n) || 0) + 1);
  } catch { camino = null; }
}
const tag = course => `<span class="cm-tag cm-${ctx.esc(course)}">${ctx.esc(SHORT[course] || course)}</span>`;
const ref = l => `${SHORT[l.course] || l.course} T${l.number}`;
const studied = (n, total) => ctx.studiedTotal(n, total);
const isDone = t => t.sections > 0 && studied(t.topic, t.sections) >= t.sections;
const allTemas = () => camino.etapas.flatMap(e => e.temas);
const byTopic = n => allTemas().find(t => t.topic === n);

// Desplazamiento lateral de cada nodo: una curva suave en zigzag, como un sendero.
const WAVE = [0, .55, .9, .55, 0, -.55, -.9, -.55];
const ICON = {
  done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5c2.7-1 5.3-1 8 .8 2.7-1.8 5.3-1.8 8-.8v13c-2.7-1-5.3-1-8 .8-2.7-1.8-5.3-1.8-8-.8zM12 6.3v13"/></svg>',
  chest: '<svg viewBox="0 0 48 48" aria-hidden="true"><path class="ch-lid" d="M7 20v-5a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v5z"/><path class="ch-box" d="M7 20h34v15a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4z"/><path class="ch-band" d="M7 20h34v4H7zM21 18h6v10h-6z"/><circle class="ch-lock" cx="24" cy="25" r="2"/></svg>',
  trophy: '<svg viewBox="0 0 48 48" aria-hidden="true"><path class="ch-lid" d="M15 7h18v11a9 9 0 0 1-18 0z"/><path class="ch-band" d="M15 10H9a6 6 0 0 0 6 8m18-8h6a6 6 0 0 1-6 8" fill="none" stroke-width="3"/><path class="ch-box" d="M21 27h6v6h-6zM15 34h18v6H15z"/></svg>'
};

function pathNode(t, i, nextTopic) {
  const { esc } = ctx; const done = studied(t.topic, t.sections); const full = done >= t.sections; const current = t.topic === nextTopic;
  const base = dependents.get(t.topic) || 0; const pct = t.sections ? Math.round(done / t.sections * 100) : 0;
  const state = full ? 'is-done' : current ? 'is-current' : done ? 'is-started' : 'is-todo';
  const x = WAVE[i % WAVE.length]; const side = x > 0 ? 'left' : 'right';
  const meta = full ? 'Estudiado' : done ? `${done}/${t.sections} apartados` : `${t.sections} apartados${t.minutes ? ` · ${t.minutes} min` : ''}`;
  const icon = full ? ICON.done : base >= 3 ? ICON.star : ICON.book;
  return `<li class="cp-step ${state} cm-${esc(t.course)}" style="--x:${x}"${current ? ' id="cp-current"' : ''}>
<a class="cp-node" href="#/tema/${t.topic}/estudio" style="--p:${pct}" aria-label="Paso ${t.pos}: ${esc(t.title)} (${esc(SHORT[t.course] || t.course)}, tema ${t.number}). ${meta}${current ? '. Siguiente en el camino' : ''}">
${current ? `<span class="cp-bubble" aria-hidden="true">${done ? 'SEGUIR' : 'EMPEZAR'}</span>` : ''}<span class="cp-ring" aria-hidden="true"></span><span class="cp-disc" aria-hidden="true">${icon}</span></a>
<div class="cp-label is-${side}" aria-hidden="true"><span class="cp-label-top">${tag(t.course)}<span class="cm-num">T${t.number}</span>${base >= 3 ? `<span class="cp-base" title="Lo necesitan ${base} temas">★ base de ${base}</span>` : ''}</span><b>${esc(t.title)}</b><small>${meta}</small></div></li>`;
}
function chest(e, i, d) {
  const full = d === e.temas.length; const x = WAVE[e.temas.length % WAVE.length];
  return `<li class="cp-step cp-chest${full ? ' is-open' : ''}" style="--x:${x}"><span class="cp-chest-icon" title="${full ? 'Etapa completada' : `Te faltan ${e.temas.length - d} temas para completar la etapa`}">${full ? ICON.trophy : ICON.chest}</span><span class="sr-only">${full ? `Etapa ${i + 1} completada` : `Etapa ${i + 1}: ${d} de ${e.temas.length} temas`}</span></li>`;
}

export function caminoPage() {
  const { esc, heading } = ctx;
  if (!camino) return `${heading('Camino de estudio', 'No se ha podido cargar el camino. Comprueba tu conexión y recarga la página.')}`;
  const list = allTemas(); const doneN = list.filter(isDone).length; const next = list.find(t => !isDone(t));
  const keys = [...dependents].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => ({ t: byTopic(n), c })).filter(x => x.t);
  const etapasDone = camino.etapas.filter(e => e.temas.every(isDone)).length;
  const nextBlock = next ? `<a class="cm-next" href="#/tema/${next.topic}/estudio"><span class="cm-next-label">Siguiente en el camino · paso ${next.pos} de ${camino.total}</span><span class="cm-next-title">${tag(next.course)} <b>${esc(next.title)}</b></span><span class="cm-next-go" aria-hidden="true">→</span></a>` : `<p class="cm-next is-finished">Has estudiado todos los temas del camino.</p>`;
  const stats = `<div class="cp-stats"><div><b>${doneN}</b><span>de ${camino.total} temas</span></div><div><b>${etapasDone}</b><span>de ${camino.etapas.length} etapas</span></div><div><b>${Math.round(doneN / camino.total * 100)}%</b><span>del camino</span></div></div><progress max="${camino.total}" value="${doneN}" aria-label="Temas estudiados del camino"></progress>`;
  const legend = `<ul class="cp-legend" aria-label="Asignaturas">${Object.keys(SHORT).map(c => `<li class="cm-${c}"><i></i>${SHORT[c]}</li>`).join('')}</ul>`;
  const path = camino.etapas.map((e, i) => {
    const d = e.temas.filter(isDone).length;
    return `<section class="cp-etapa" id="etapa-${esc(e.id)}" style="--h:${i}"><header class="cp-banner"><div><span class="cp-banner-n">ETAPA ${i + 1} · ${d}/${e.temas.length}</span><h2>${esc(e.titulo)}</h2><p>${esc(e.idea)}</p></div><span class="cp-banner-badge" aria-hidden="true">${d === e.temas.length ? ICON.done : i + 1}</span></header>
<ol class="cp-path">${e.temas.map((t, j) => pathNode(t, j, next?.topic)).join('')}${chest(e, i, d)}</ol></section>`;
  }).join('');
  return `<div class="cm-page cp-page">${heading('Camino de estudio', 'Un orden para recorrer las cinco asignaturas en el que cada tema se apoya en lo que ya has visto. Toca un nodo para abrir el tema.')}
<div class="cp-layout"><div class="cp-trail">${path}<p class="cp-end">${next ? 'Sigue avanzando: el trofeo final te espera.' : '¡Camino completado!'}</p></div>
<aside class="cp-side"><div class="cp-card">${stats}</div>${nextBlock}${next ? `<a class="cp-jump" href="#cp-current" data-cp-jump>Ir a mi posición en el camino ↓</a>` : ''}${legend}
<section class="cm-keys cp-card" aria-labelledby="cm-keys-title"><h2 id="cm-keys-title">★ Los temas que sostienen a otros</h2><p class="small">Cuántos temas te piden haberlos visto antes. Son los nodos con estrella.</p><ol>${keys.map(({ t, c }) => `<li><a href="#/tema/${t.topic}/estudio">${tag(t.course)}<span><b>${esc(t.title)}</b><small>Tema ${t.number} · lo necesitan ${c} temas</small></span></a></li>`).join('')}</ol></section>
<p class="local-note">Cada tema solo pide temas que van antes en el camino. El progreso es el de «He estudiado este apartado» de cada tema digital, guardado en este navegador.</p></aside></div></div>`;
}
// El enlace «Ir a mi posición» no puede usar el hash (lo usa el router): desplaza a mano.
if (typeof document !== 'undefined') document.addEventListener('click', ev => {
  const a = ev.target.closest?.('[data-cp-jump]'); if (!a) return; ev.preventDefault();
  document.getElementById('cp-current')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  document.querySelector('#cp-current .cp-node')?.focus({ preventScroll: true });
});

function linkItem(l, withStudy) {
  const { esc, sectionHref } = ctx; const p = ctx.temaProgress(l.topic);
  const seen = l.apartados.filter(a => p.studied[a.id]).length;
  return `<li class="cm-link"><div class="cm-link-head">${tag(l.course)}<a href="#/tema/${l.topic}/estudio"><b>Tema ${l.number}</b> · ${esc(l.title)}</a>${withStudy && seen === l.apartados.length ? '<span class="cm-ok">Ya lo has visto</span>' : ''}</div><p>${ctx.rich(l.por, 'inline')}</p><ul class="cm-apartados">${l.apartados.map(a => `<li><a href="${sectionHref(l.topic, a.id)}"${p.studied[a.id] ? ' class="is-studied"' : ''}><span aria-hidden="true">${p.studied[a.id] ? '✓' : '→'}</span>${esc(a.title)}${p.studied[a.id] ? '<span class="sr-only"> (estudiado)</span>' : ''}</a></li>`).join('')}</ul></li>`;
}
export function caminoBlock(t) {
  const c = t.camino; if (!c) return '';
  const { esc } = ctx; const antes = c.antes || [], conecta = c.conecta || [];
  const where = `<p class="cm-where">Paso <b>${c.pos}</b> de ${camino?.total || 50} del camino, etapa ${c.etapa}: ${esc(c.etapaTitulo)}. <a href="#/camino">Ver el camino completo</a></p>`;
  const main = antes.length
    ? `<h2 id="cm-antes-title">Antes de este tema</h2><p class="small cm-intro">Este tema da por sabido lo que se explica en estos apartados de otros temas. Si no los has visto, échales un vistazo primero.</p><ul class="cm-links">${antes.map(l => linkItem(l, true)).join('')}</ul>`
    : `<h2 id="cm-antes-title">Antes de este tema</h2><p class="small cm-intro">No necesitas nada previo: ${c.etapa === 1 ? 'es uno de los temas de cimientos del máster' : 'puedes empezar directamente'}.</p>`;
  const rel = conecta.length ? `<details class="cm-conecta"><summary>Relacionado en otros temas (${conecta.length})</summary><ul class="cm-links">${conecta.map(l => linkItem(l, false)).join('')}</ul></details>` : '';
  return `<section class="cm-antes" aria-labelledby="cm-antes-title">${where}${main}${rel}</section>`;
}
