// Exámenes reales de otros años: lista, examen resuelto y datos para hacerlos con reloj.
// El motor del examen (reloj, corrección, nota) es el de practicas.js, que importa de aquí los datos.
let ctx, exams = [], cache = new Map();
const esc = v => ctx.esc(v);
const rich = v => ctx.rich(v);
const pts = n => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const TAG_REAL = '<span class="xr-tag is-real">Examen real</span>';
export const TAG_IA = '<span class="xr-tag is-ia">Generado con IA</span>';

export function setupReales(c) {
  ctx = c;
  if (typeof document === 'undefined') return;
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-action^="xr-"]'); if (b) click(b); });
}
export async function loadRealesIndex() {
  try {
    const idx = await fetch(`examenes-reales/index.json?v=${version()}`, { signal: AbortSignal.timeout(15000) }).then(r => r.ok ? r.json() : null);
    if (Array.isArray(idx?.exams)) exams = idx.exams;
  } catch { exams = []; }
}
const version = () => encodeURIComponent(ctx.bank.version) + '-2';
export const realInfo = id => exams.find(e => e.id === id) || null;
export const isRealesPath = path => path === '/examenes-reales' || path.startsWith('/examenes-reales/');

// Datos completos de una asignatura: { status, data, promise }.
export function realCourse(course) {
  const hit = cache.get(course); if (hit) return hit;
  const entry = { status: 'loading', data: null, promise: null }; cache.set(course, entry);
  entry.promise = fetch(`examenes-reales/${course}.json?v=${version()}`, { signal: AbortSignal.timeout(15000) })
    .then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
    .then(d => { entry.status = 'ready'; entry.data = d; })
    .catch(() => { entry.status = 'error'; });
  return entry;
}
export const forgetReal = course => cache.delete(course);
// Un examen con sus preguntas ya resueltas, a partir de los datos de la asignatura.
export function realExam(data, id) {
  const e = data?.exams.find(x => x.id === id); if (!e) return null;
  return { ...e, course: data.course, qs: e.test.map(t => data.test[t]), items: e.open.map(o => ({ ...data.open[o], points: e.openPoints })) };
}
export const isRight = (q, key) => !!key && (key === q.correct || !!q.alt?.includes(key));

// ---------- Texto de las respuestas ----------
export const codeHtml = text => `<figure class="tb-code xr-code"><pre tabindex="0"><code>${esc(text)}</code></pre></figure>`;
export function blocksHtml(blocks) {
  return blocks.map(b => {
    if (typeof b === 'string') return `<p>${rich(b)}</p>`;
    if (b.type === 'list') { const t = b.ordered ? 'ol' : 'ul'; return `<${t}>${b.items.map(x => `<li>${rich(x)}</li>`).join('')}</${t}>`; }
    if (b.type === 'code') return codeHtml(b.text);
    return `<div class="table-wrap xr-table" tabindex="0"><table><thead><tr>${b.head.map(h => `<th scope="col">${rich(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${rich(c)}</td>` : `<th scope="row">${rich(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }).join('');
}
const topicLinks = ids => '<span>' + ids.map(n => `<a href="#/tema/${n}">Tema ${ctx.topicInfo(n).number}</a>`).join(' · ') + '</span>';
const seenBadge = (n, total) => n > 1 && total > 1 ? `<span class="xr-seen">Ha salido en ${n} exámenes</span>` : '';

// ---------- Enlaces desde otras páginas ----------
export function realesCourseLink(course) {
  const n = exams.filter(e => e.course === course).length; if (!n) return '';
  return `<a class="inf-entry xr-entry" href="#/examenes-reales?asignatura=${esc(course)}"><span><b>${n === 1 ? 'Examen real' : `${n} exámenes reales`} de otros años</b><small>${n === 1 ? 'Resuelto y explicado' : 'Resueltos y explicados'} · También puedes hacerlo${n === 1 ? '' : 's'} con reloj</small></span><span class="row-arrow" aria-hidden="true">›</span></a>`;
}
export function realesBanner() {
  if (!exams.length) return '';
  return `<a class="resume-link xr-banner" href="#/examenes-reales"><span>${TAG_REAL}<b>Exámenes de otros años</b><small>${exams.length} exámenes de las cinco asignaturas, resueltos y para hacer con reloj</small></span><span aria-hidden="true">→</span></a>`;
}

// ---------- Rutas ----------
export function realesRoute(path, params) {
  if (!exams.length) return `<div class="empty-state"><h1>No se han podido cargar los exámenes reales.</h1><p>Comprueba tu conexión y vuelve a intentarlo.</p><button class="btn" data-action="xr-reload">Volver a cargar</button></div>`;
  if (path === '/examenes-reales') return listPage(params.get('asignatura'));
  const info = realInfo(path.split('/')[2]); return info ? examPage(info) : null;
}
function waiting(course) {
  const e = realCourse(course);
  if (e.status === 'loading') e.promise.finally(() => { if (location.hash.startsWith('#/examenes-reales')) ctx.render(false); });
  return e;
}
const attempts = id => (ctx.read('realExam:list', []) || []).filter(x => x?.real === id);
const sizeText = e => `${e.test} de test${e.open ? ` · ${e.open} de desarrollo` : ''}`;
function missingText(e) {
  const m = [e.missingTest ? plural(e.missingTest, 'pregunta de test', 'preguntas de test') : '', e.missingOpen ? plural(e.missingOpen, 'desarrollo', 'desarrollos') : ''].filter(Boolean);
  return m.length ? `Incompleto: no se ${e.missingTest + e.missingOpen === 1 ? 've' : 'ven'} ${m.join(' ni ')}` : '';
}
function listPage(course) {
  const courses = ctx.bank.courses.filter(c => exams.some(e => e.course === c.id));
  if (!courses.some(c => c.id === course)) course = null;
  const shown = course ? courses.filter(c => c.id === course) : courses;
  const section = c => {
    const list = exams.filter(e => e.course === c.id); const entry = waiting(c.id); const d = entry.data;
    const top = d ? [...Object.values(d.open).map(o => ({ t: o.title, n: o.seen })), ...Object.values(d.test).map(q => ({ t: q.text, n: q.seen, test: true }))].filter(x => x.n > 1).sort((a, b) => b.n - a.n || (a.test ? 1 : 0) - (b.test ? 1 : 0)) : [];
    const opens = top.filter(x => !x.test).slice(0, 6), tests = top.filter(x => x.test).slice(0, 8);
    const rep = (title, xs) => xs.length ? `<h4>${title}</h4><ul class="xr-rep">${xs.map(x => `<li><b>${x.n}×</b><span>${rich(x.t)}</span></li>`).join('')}</ul>` : '';
    return `<section class="xr-course" aria-labelledby="xr-${c.id}"><h2 id="xr-${c.id}" class="rd-h2">${esc(c.shortTitle || c.title)}</h2><div class="xr-cols"><div class="test-list">${list.map(e => { const a = attempts(e.id); const last = a[a.length - 1]; return `<a class="test-row" href="#/examenes-reales/${e.id}"><span class="test-number" aria-hidden="true">${(e.title.match(/modelo ([A-F])$/) || [])[1] || '·'}</span><div><h3>${esc(e.title)}</h3><p>${sizeText(e)}${missingText(e) ? ` · ${missingText(e)}` : ''}</p></div><span class="test-state">${last?.score !== undefined ? `${pts(last.score)}/${pts(last.max || 10)}` : '›'}</span></a>`; }).join('')}</div>
<div class="xr-pattern">${d ? `<h3>Qué se repite</h3><ul>${d.pattern.map(p => `<li>${rich(p)}</li>`).join('')}</ul>${rep('Desarrollos que han salido más de una vez', opens)}${rep('Preguntas de test más repetidas', tests)}` : entry.status === 'error' ? '<p>No se ha podido cargar el detalle.</p>' : '<p>Cargando…</p>'}</div></div></section>`;
  };
  return `<a class="back-link" href="#/examenes">← Exámenes</a>${ctx.heading('Exámenes reales', 'Exámenes de otros años, resueltos. Puedes leerlos o hacerlos con reloj.')}
<p class="xr-intro">${TAG_REAL} Las preguntas son las de exámenes que otros estudiantes han compartido en Internet, escritas aquí con otras palabras. No es una publicación oficial y las respuestas no son la plantilla del profesorado: donde hay una duda, se avisa. Para practicar con preguntas nuevas están los <a href="#/examen-real">simulacros generados por la app</a>.</p>
<nav class="xr-filter" aria-label="Asignatura"><a href="#/examenes-reales" ${course ? '' : 'aria-current="true"'}>Todas</a>${courses.map(c => `<a href="#/examenes-reales?asignatura=${c.id}" ${c.id === course ? 'aria-current="true"' : ''}>${esc(c.shortTitle || c.title)}</a>`).join('')}</nav>
${shown.map(section).join('')}`;
}

function examPage(info) {
  const entry = waiting(info.course);
  if (entry.status === 'loading') return '<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando el examen…</p></div>';
  const e = realExam(entry.data, info.id);
  if (!e) return `<div class="empty-state"><h1>No se ha podido cargar el examen.</h1><p>Comprueba tu conexión y vuelve a intentarlo.</p><button class="btn" data-action="xr-retry" data-course="${esc(info.course)}">Volver a cargar</button></div>`;
  const hidden = ctx.read('reales:hide', false) === true; const total = entry.data.exams.length; const a = attempts(e.id).slice(-4).reverse();
  const test = e.qs.map((q, i) => `<article class="xr-q"><h3><span class="rd-qn">${i + 1}</span><span>${rich(q.text)}</span></h3><ul class="read-options">${q.options.map(o => `<li class="${isRight(q, o.key) ? 'correct' : ''}"><span class="option-letter">${o.key.toUpperCase()}</span><span>${rich(o.text)}${isRight(q, o.key) ? '<strong class="answer-label">✓ Correcta</strong>' : ''}</span></li>`).join('')}</ul><button type="button" class="btn text xr-show" data-action="xr-show">Ver la respuesta</button><div class="xr-why"><p>${rich(q.explanation)}</p>${q.doubt ? `<p class="xr-doubt"><b>Nota.</b> ${rich(q.doubt)}</p>` : ''}</div><p class="xr-meta">${topicLinks([q.topic])}${seenBadge(q.seen, total)}</p></article>`).join('');
  const part = (q, i, many) => `${many ? `<h4 class="rd-label"><span class="rd-qn is-sub">${'abcdef'[i]}</span>${rich(q.prompt)}</h4>` : ''}<button type="button" class="btn text xr-show" data-action="xr-show">Ver la respuesta</button><div class="xr-why xr-answer"><div class="xr-blocks">${blocksHtml(q.blocks)}</div><div class="xr-keys"><b>Para puntuar</b><ul>${q.keyPoints.map(k => `<li>${rich(k)}</li>`).join('')}</ul></div></div>`;
  const open = e.items.map((o, i) => `<article class="xr-q xr-open"><h3><span class="rd-qn">${i + 1}</span><span>${rich(o.prompt)}</span></h3>${o.code ? codeHtml(o.code) : ''}${(o.questions || [o]).map((q, j) => `<div class="xr-part">${part(q, j, !!o.questions)}</div>`).join('')}${o.note ? `<p class="xr-doubt"><b>Nota.</b> ${rich(o.note)}</p>` : ''}<p class="xr-meta"><span>${pts(e.openPoints)} puntos</span>${topicLinks(o.topics)}${seenBadge(o.seen, total)}</p></article>`).join('');
  return `<a class="back-link" href="#/examenes-reales?asignatura=${esc(e.course)}">← Exámenes reales de ${esc(ctx.courseTitle(e.course))}</a>${ctx.heading(esc(e.title), esc(ctx.courseTitle(e.course)))}
<section class="xr-head"><div><p>${TAG_REAL} Test: ${e.qs.length + e.missingTest} preguntas de ${pts(e.testPoints)} puntos. Desarrollo: ${e.items.length + e.missingOpen} preguntas de ${pts(e.openPoints)} puntos. Los fallos no restan.</p>${missingText(info) ? `<p><b>${missingText(info)}</b> en la copia encontrada.</p>` : ''}${e.note ? `<p>${rich(e.note)}</p>` : ''}</div>
<div class="xr-actions"><button class="btn" data-action="rd-exam-start" data-course="${esc(e.course)}" data-real="${esc(e.id)}">Hacer este examen (${e.minutes} min) →</button><button class="btn secondary" data-action="xr-hide" aria-pressed="${hidden}">${hidden ? 'Mostrar las respuestas' : 'Ocultar las respuestas'}</button></div></section>
${a.length ? `<p class="xr-tries">Tus intentos: ${a.map(x => `<a href="#/examen-real/resultado/${esc(x.id)}">${new Date(x.startedAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}${x.score !== undefined ? ` · ${pts(x.score)}/${pts(x.max || 10)}` : ''}</a>`).join(' ')}</p>` : ''}
<div class="xr-exam ${hidden ? 'is-hidden' : ''} ${e.items.length ? '' : 'only-test'}"><section aria-labelledby="xr-test"><h2 id="xr-test" class="rd-h2">Test</h2><div class="xr-tests">${test}</div></section>${open ? `<section aria-labelledby="xr-open"><h2 id="xr-open" class="rd-h2">Desarrollo</h2>${open}</section>` : ''}</div>`;
}

function click(b) {
  const a = b.dataset.action;
  if (a === 'xr-reload') loadRealesIndex().then(() => ctx.render());
  if (a === 'xr-retry') { forgetReal(b.dataset.course); ctx.render(); }
  if (a === 'xr-hide') { const y = scrollY; ctx.write('reales:hide', ctx.read('reales:hide', false) !== true); ctx.render(false); scrollTo(0, y); document.querySelector('[data-action="xr-hide"]')?.focus({ preventScroll: true }); }
  if (a === 'xr-show') { const box = b.closest('.xr-part, .xr-q'); box.classList.add('is-open'); b.remove(); }
}
