// «Señalar en el texto»: herramienta (tool use) que Claude decide usar dentro de un bucle agéntico (ReAct).
// Claude razona, llama a `senalar_en_texto` cuando le ayuda a explicar; el navegador ejecuta la herramienta
// (busca la cita en la página, la subraya) y le devuelve el resultado; si la cita no existe, Claude lo ve
// y puede corregirla. En el chat cada señal es un botón numerado que lleva a la frase y muestra la nota.
// Sin servidor: todo ocurre en el navegador. El subrayado usa la API CSS Custom Highlight, que no
// modifica el HTML del tema (si el navegador no la tiene, se enmarca el bloque entero).

export const SENALAR_TOOL = {
  name: 'senalar_en_texto',
  description: `Subraya una frase de la página que el alumno tiene abierta (el <temario>) y le pone al lado una nota tuya. En el chat aparece un botón numerado en el punto de tu explicación donde llamas a la herramienta; al pulsarlo, la página baja hasta esa frase.
Cuándo usarla: cuando localizar el sitio exacto del tema ayuda a entender o a estudiar: la definición de lo que pregunta, lo que el tema marca como examen o trampa, dónde el tema matiza o contradice lo que el alumno cree, el paso concreto de un esquema o tabla, o cuando pide «señálamelo», «¿dónde lo dice?», «márcame lo importante».
Cuándo NO usarla: dudas generales o de conocimiento que no está en la página, saludos, preguntas sobre ti, cuando ya lo has señalado antes en la conversación, o para adornar. Normalmente 0 a 3 por respuesta; más solo si el alumno pide marcar varias cosas.
Llámala en el momento de tu explicación en que mencionas esa idea (el botón aparece ahí). Si devuelve error, la cita no estaba literal: corrígela copiándola exacta del temario o sigue sin señalar.`,
  input_schema: {
    type: 'object',
    properties: {
      cita: { type: 'string', description: 'Fragmento copiado LITERALMENTE del temario, de 3 a 20 palabras seguidas, sin «...» ni cambios. Para un esquema o figura, su título o un texto que aparezca dentro.' },
      nota: { type: 'string', description: 'Qué debe mirar el alumno ahí, en una frase corta (máximo ~20 palabras). Ej.: «Esta es la definición que piden en el test».' }
    },
    required: ['cita']
  }
};
export const SENALAR_PROMPT = `Tienes una herramienta, senalar_en_texto, para subrayar frases del temario en la página del alumno. Decide tú si te ayuda a explicar (lee su descripción): no la uses por usarla. Después de usarla, sigue con tu explicación con normalidad; no repitas la cita entera en el texto.`;

// Ejecuta la herramienta en el navegador. Devuelve el resultado para Claude y la marca para el chat.
export function runSenalar(input) {
  const quote = String(input?.cita || '').trim().replace(/^["«“]|["»”]$/g, '');
  const note = String(input?.nota || '').trim().slice(0, 240);
  if (quote.split(/\s+/).length < 2) return { error: true, content: 'La cita es demasiado corta: copia de 3 a 20 palabras seguidas del temario.' };
  const hit = locate(quote);
  if (!hit) return { error: true, content: `No encuentro «${quote}» en la página abierta. Copia el fragmento exacto del <temario> (sin parafrasear ni «...») y vuelve a llamar, o continúa sin señalar.` };
  const found = hit.range.toString().replace(/\s+/g, ' ').trim();
  const sec = (hit.range.startContainer.parentElement?.closest('section')?.querySelector('h2')?.textContent || '').trim();
  const marker = `[[${(hit.partial ? found : quote).replace(/[\[\]|\n]/g, ' ')}${note ? '|' + note.replace(/[\[\]|\n]/g, ' ') : ''}]]`;
  return { content: `Señalado${hit.partial ? ' (coincidencia parcial; se ha subrayado: «' + found.slice(0, 200) + '»)' : ''}${sec ? ` en el apartado «${sec}»` : ''}. El alumno ya ve el botón; continúa tu explicación.`, marker };
}

const PIN_RE = /\[\[([^\[\]|\n]{2,400}?)(?:\|([^\[\]\n]{0,300}?))?\]\]/g;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pins = new Map();   // id → { quote, note, n }
let seq = 0, bubble = null, hooks = {};
const supportsHL = () => typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';

export function initSenalar(h) {
  hooks = h || {};
  document.addEventListener('click', e => {
    const b = e.target.closest('.ai-pin');
    if (b) { e.preventDefault(); goTo(b); return; }
    // Pulsar fuera (en la página, no en el chat ni en la nota) quita todos los subrayados.
    if (!e.target.closest('.ai-pin-note, .ai-panel')) { closeNote(); clearSoft(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeNote(); clearSoft(); } });
  addEventListener('hashchange', () => { closeNote(); clearSoft(); });
  addEventListener('resize', closeNote);
}

// Convierte el texto de Claude en HTML con botones. `render` es el markdown del chat.
// Mientras se escribe la respuesta (streaming) se oculta una marca que aún no se ha cerrado.
// Aplica fn solo fuera de los bloques de código: en Mermaid, [[texto]] es sintaxis, no una señal.
export const outsideCode = (text, fn) => String(text).split(/(```[\s\S]*?(?:```|$))/).map((t, i) => i % 2 ? t : fn(t)).join('');
export function withPins(text, render, streaming = false) {
  let src = String(text ?? '');
  if (streaming) src = src.replace(/\[\[[^\]]*\]?$/, '');
  const found = [];
  src = outsideCode(src, part => part.replace(PIN_RE, (_, quote, note) => {
    const id = 'p' + (++seq);
    found.push(id);
    pins.set(id, { quote: quote.trim().replace(/^["«“]|["»”]$/g, ''), note: (note || '').trim(), n: found.length });
    return `\u0001${found.length - 1}\u0001`;
  }));
  const html = render(src);
  return html.replace(/\u0001(\d+)\u0001/g, (_, i) => {
    const p = pins.get(found[i]);
    return `<button type="button" class="ai-pin" data-pin="${found[i]}" title="Ver en el texto: «${esc(p.quote.slice(0, 120))}»" aria-label="Señal ${p.n}: ver en el texto">${p.n}</button>`;
  });
}

// ---------- Buscar la cita en la página ----------
// Se compara solo con letras y números (sin espacios ni signos), en minúsculas: así da igual que Claude
// cambie una coma, unas comillas o que el texto esté partido en varias etiquetas.
const keep = ch => /[\p{L}\p{N}]/u.test(ch);
function norm(s) { let o = ''; for (const ch of String(s).toLowerCase()) if (keep(ch)) o += ch; return o; }

function textIndex(root) {
  const nodes = [], map = []; let flat = '';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => {
      const p = n.parentElement;
      if (!p || p.closest('script,style,.ai-dock,.ai-panel,.ai-pin-note,.sg-tip,.sr-only')) return NodeFilter.FILTER_REJECT;
      return n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const v = n.nodeValue.toLowerCase();
    // Recorrer por unidades de código para que los desplazamientos valgan para Range.
    for (let i = 0; i < v.length; i++) {
      const cp = v.codePointAt(i), ch = String.fromCodePoint(cp);
      if (keep(ch)) { flat += ch; for (let k = 0; k < ch.length; k++) map.push([n, i]); }
      if (cp > 0xffff) i++;
    }
    nodes.push(n);
  }
  return { flat, map };
}

function rangeFor(idx, start, len) {
  const [n1, o1] = idx.map[start], [n2, o2] = idx.map[start + len - 1];
  const r = document.createRange();
  r.setStart(n1, o1);
  const ch = String.fromCodePoint(n2.nodeValue.codePointAt(o2));
  r.setEnd(n2, o2 + ch.length);
  return r;
}

function locate(quote) {
  const main = document.querySelector('main');
  if (!main) return null;
  const roots = [...main.querySelectorAll('.tema-section-content')];
  const scopes = roots.length ? [roots, [main]] : [[main]];
  // Candidatos: la cita entera; si falla, cada trozo separado por «…», y luego prefijos/sufijos de palabras.
  const words = quote.split(/\s+/).filter(Boolean);
  const cands = [quote, ...quote.split(/\.\.\.|…/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 3).sort((a, b) => b.length - a.length)];
  for (let k = words.length - 1; k >= 4; k--) { cands.push(words.slice(0, k).join(' ')); cands.push(words.slice(-k).join(' ')); }
  for (const roots of scopes) {
    const idxs = roots.map(textIndex);
    for (const c of cands) {
      const q = norm(c);
      if (q.length < 6) continue;
      for (const idx of idxs) {
        const at = idx.flat.indexOf(q);
        if (at >= 0) return { range: rangeFor(idx, at, q.length), partial: c !== quote };
      }
    }
  }
  return null;
}

// ---------- Subrayar y anotar ----------
function setHL(name, ranges) {
  if (!supportsHL()) return;
  if (!ranges.length) CSS.highlights.delete(name);
  else CSS.highlights.set(name, new Highlight(...ranges));
}
let softEls = [];
function clearSoft() {
  setHL('ai-pin-soft', []); setHL('ai-pin', []);
  softEls.forEach(e => e.classList.remove('ai-pin-figure', 'ai-pin-figure-soft')); softEls = [];
}

const figureOf = range => {
  const el = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  return el?.closest('figure, svg, .dg, [class^="dg-"], [class*=" dg-"], .fig-body, pre, table');
};
const blockOf = range => {
  const el = range.startContainer.parentElement;
  return el?.closest('p, li, td, th, dd, blockquote, figcaption, pre, h2, h3, h4, figure, .tema-section-content > div') || el;
};
function openAncestors(node) {
  for (let d = (node.nodeType === 1 ? node : node.parentElement)?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
}

// Subrayado suave de todas las señales de la última respuesta (si es de esta página).
export function softMark(ids) {
  clearSoft();
  const ranges = [];
  for (const id of ids) {
    const p = pins.get(id); if (!p) continue;
    const hit = locate(p.quote);
    const btn = document.querySelector(`.ai-pin[data-pin="${id}"]`);
    btn?.classList.toggle('is-miss', !hit);
    if (!hit) { if (btn) btn.title = 'No encuentro esta cita en la página abierta'; continue; }
    const fig = figureOf(hit.range);
    if (fig && fig.closest('svg, figure, .fig-body')) { fig.classList.add('ai-pin-figure-soft'); softEls.push(fig); }
    else ranges.push(hit.range);
  }
  setHL('ai-pin-soft', ranges);
}
export function pinIdsIn(el) { return [...el.querySelectorAll('.ai-pin')].map(b => b.dataset.pin); }

function closeNote() { bubble?.remove(); bubble = null; setHL('ai-pin', []); document.querySelectorAll('.ai-pin-figure').forEach(e => e.classList.remove('ai-pin-figure')); document.querySelectorAll('.ai-pin.is-active').forEach(b => b.classList.remove('is-active')); }

// Autoscroll: cuando Claude acaba de señalar, la página va sola a la frase (como si se pulsara el botón).
// En móvil no se cierra el chat a mitad de respuesta: la página se coloca detrás y al cerrar el chat ya está ahí.
export function autoFocusPin(id) {
  const btn = document.querySelector(`.ai-pin[data-pin="${id}"]`);
  if (btn) goTo(btn, true);
}

function goTo(btn, auto = false) {
  const p = pins.get(btn.dataset.pin);
  if (!p) return;
  const hit = locate(p.quote);
  if (!hit) {
    btn.classList.add('is-miss');
    btn.title = 'No encuentro esta cita en la página abierta (puede ser de otro tema)';
    if (!auto) hooks.toast?.('No encuentro esa cita en la página que tienes abierta.');
    return;
  }
  closeNote();
  btn.classList.add('is-active');
  openAncestors(hit.range.startContainer);
  if (!auto && !hooks.isDesktop?.()) hooks.closeChat?.();   // en móvil el chat tapa la página
  const fig = figureOf(hit.range);
  const target = fig && fig.closest('svg, figure, .fig-body') ? fig : null;
  if (target) target.classList.add('ai-pin-figure');
  else if (supportsHL()) setHL('ai-pin', [hit.range]);
  else blockOf(hit.range)?.classList.add('ai-pin-figure');
  const anchor = target || blockOf(hit.range);
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  (anchor || hit.range.startContainer.parentElement).scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
  // La nota se coloca cuando el desplazamiento ha terminado.
  setTimeout(() => showNote(p, hit, target), smooth ? 450 : 30);
}

function showNote(p, hit, target) {
  const rects = target ? [target.getBoundingClientRect()] : [...hit.range.getClientRects()].filter(r => r.width && r.height);
  if (!rects.length) return;
  const last = rects[rects.length - 1], first = rects[0];
  bubble = document.createElement('div');
  bubble.className = 'ai-pin-note';
  bubble.setAttribute('role', 'note');
  bubble.innerHTML = `<span class="ai-pin-num">${p.n}</span><div>${p.note ? `<p>${esc(p.note)}</p>` : '<p>Aquí lo dice el tema.</p>'}${hit.partial ? '<small>Coincidencia parcial: la cita no estaba literal.</small>' : ''}</div>${hooks.isDesktop?.() ? '' : '<button type="button" class="ai-pin-back">Volver al chat</button>'}<button type="button" class="ai-pin-x" aria-label="Cerrar la nota">×</button>`;
  document.body.append(bubble);
  bubble.querySelector('.ai-pin-x').addEventListener('click', closeNote);
  bubble.querySelector('.ai-pin-back')?.addEventListener('click', () => { closeNote(); hooks.openChat?.(); });
  const w = bubble.offsetWidth, h = bubble.offsetHeight;
  let top = last.bottom + 8, left = Math.min(Math.max(8, first.left), innerWidth - w - 8);
  if (top + h > innerHeight - 70) top = Math.max(8, first.top - h - 8);
  bubble.style.top = Math.round(top + scrollY) + 'px';
  bubble.style.left = Math.round(left + scrollX) + 'px';
}
