import { mountTutor } from './tutor.js?v=6';
let topicContext;
export function setupTutor(provider){
  topicContext=provider;
  document.dispatchEvent(new Event('tutor-ready'));
}
// Chat «Pregunta a Claude»: dudas de estudio desde cualquier página.
// - En escritorio vive en la parte de abajo del menú izquierdo (se abre como columna derecha: su borde
//   se arrastra para ensancharla y el botón de ampliar la lleva a todo el espacio de contenido).
// - En móvil es un botón más del menú inferior que abre una hoja a pantalla casi completa.
// - Al subrayar texto de la página aparece «Preguntar a Claude», que lo adjunta como cita.
// Usa la misma API key de Console que el corrector (guardada solo en este navegador) y
// habla directamente con la API de Anthropic, sin servidor intermedio.
import { hasKey, maskedKey, saveSettings, clearKey, verifyKey, client, upgradeModel } from './corrector.js?v=4';
import { outsideCode, SENALAR_TOOL, SENALAR_PROMPT, runSenalar, withPins, softMark, pinIdsIn, initSenalar, autoFocusPin } from './senalar.js?v=4';
import { ESQUEMAS_PROMPT } from './esquemas.js?v=1';

const CHAT = 'bitacora-ciber:v1:ai:chat';
const OPEN = 'bitacora-ciber:v1:ai:open';
const WIDTH = 'bitacora-ciber:v1:ai:width';
const MAX_SAVED = 40;
// El chat tiene su propio modelo (independiente del corrector). Haiku por defecto: rápido y barato para dudas.
const CHAT_MODEL = 'bitacora-ciber:v1:ai:chat-model';
export const CHAT_MODELS = [
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 · rápido y el más barato' },
  { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6 · equilibrado' },
  { id: 'claude-opus-5-6', label: 'Claude Opus 5.6 · el más preciso y caro' }
];
const safeGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const safeSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* sin almacenamiento */ } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SYSTEM = `Eres el tutor de un alumno principiante de un máster universitario de ciberseguridad en España (UNIR). El alumno estudia desde una web propia con temas, tests y casos prácticos, y te pregunta dudas mientras estudia.
Cómo responder:
- En español claro y cercano, en segunda persona. Explica desde cero: el alumno no tiene base técnica previa, así que define cada término técnico la primera vez que lo uses.
- Ve al grano: primero la respuesta directa en 1 o 2 frases, después la explicación y, si ayuda, un ejemplo cotidiano o un mini ejemplo práctico.
- Si te pasa un fragmento subrayado, céntrate en explicar ese fragmento y relaciónalo con lo que pregunta.
- Si la duda es de examen (tipo test o pregunta de desarrollo), explica por qué la opción correcta lo es y por qué las demás no.
- Si algo depende de la versión (por ejemplo de Windows Server) o no estás seguro, dilo.
- Formato: párrafos cortos, listas cuando enumeres, **negrita** para las ideas clave y \`código\` para comandos o nombres exactos. Sin tablas de Markdown ni encabezados grandes.

${ESQUEMAS_PROMPT}`;

let msgs = load();
let quote = null;           // { text, origin }
let busy = null;            // stream en curso
let dock, log, form, input, quoteBox, setupBox, sendBtn, selBtn, useReading, readingLabel;

function load() {
  try { const v = JSON.parse(safeGet(CHAT) || '[]'); return Array.isArray(v) ? v.filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string') : []; }
  catch { return []; }
}
export const chatModel = () => CHAT_MODELS.some(m => m.id === upgradeModel(safeGet(CHAT_MODEL))) ? upgradeModel(safeGet(CHAT_MODEL)) : CHAT_MODELS[0].id;
const save = () => safeSet(CHAT, msgs.length ? JSON.stringify(msgs.slice(-MAX_SAVED)) : '');

// Markdown mínimo y seguro (se escapa todo antes de dar formato).
// Los bloques ```mermaid y ```html-vivo se convierten en <ai-fig>, que se dibuja solo (esquemas.js).
const FIGS = { mermaid: 'mermaid', 'html-vivo': 'html' };
export function md(src, streaming = false) {
  if (streaming) src = String(src).replace(/(^|\n)`{1,3}[\w-]*$/, '$1');   // la línea ```lenguaje aún se está escribiendo
  const split = String(src).split(/```([a-zA-Z0-9-]*)\n?/);   // texto, lenguaje, código, '', texto…
  const parts = split.filter((_, i) => i % 2 === 0);
  return parts.map((chunk, i) => {
    if (i % 2) {
      const code = `<pre><code>${esc(chunk.replace(/\n$/, ''))}</code></pre>`, fig = FIGS[split[2 * i - 1].toLowerCase()];
      if (!fig) return code;
      if (i < parts.length - 1) return `<ai-fig kind="${fig}">${code}</ai-fig>`;
      return streaming ? '<p class="ai-fig-wait">Preparando el esquema…</p>' : code;   // bloque sin cerrar
    }
    const inline = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
    const out = []; let list = null;
    const close = () => { if (list) { out.push(`<${list.tag}>${list.items.map(x => `<li>${x}</li>`).join('')}</${list.tag}>`); list = null; } };
    let para = [];
    const flush = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
    for (const line of chunk.split('\n')) {
      const ul = line.match(/^\s*[-*•]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/), h = line.match(/^#{1,6}\s+(.*)/);
      if (ul || ol) { flush(); const tag = ul ? 'ul' : 'ol'; if (list?.tag !== tag) { close(); list = { tag, items: [] }; } list.items.push(inline((ul || ol)[1])); }
      else if (h) { flush(); close(); out.push(`<p><b>${inline(h[1])}</b></p>`); }
      else if (!line.trim()) { flush(); close(); }
      else { close(); para.push(line); }
    }
    flush(); close();
    return out.join('');
  }).join('');
}

const TYPING = '<span class="ai-typing" aria-label="Claude está escribiendo"><i></i><i></i><i></i></span>';
function botHTML(m, streaming = false) {
  const html = withPins(m.text, t => md(t, streaming), streaming);
  const wait = m.acting ? '<span class="ai-pin-wait">Señalando en el texto…</span>' : '';
  return (html || (wait ? '' : TYPING)) + wait;
}
// Subrayado suave de las señales de la última respuesta, si es de la página abierta.
function markLast() {
  const lastBot = [...msgs].reverse().find(m => m.role === 'assistant');
  const el = [...log.querySelectorAll('.ai-msg.is-bot')].pop();
  if (lastBot && el && lastBot.page === pageTitle()) softMark(pinIdsIn(el)); else softMark([]);
}

function bubble(m) {
  if (m.role === 'user') {
    const q = m.quote ? `<blockquote><span>${esc(m.quote.origin || 'Texto subrayado')}</span>${esc(m.quote.text)}</blockquote>` : (m.ctx ? `<small class="ai-ctx-tag">Leyendo: ${esc(m.ctx.heading)}</small>` : '');
    return `<div class="ai-msg is-user">${q}${m.text ? `<p>${esc(m.text)}</p>` : ''}</div>`;
  }
  return `<div class="ai-msg is-bot${m.error ? ' is-error' : ''}">${botHTML(m)}</div>`;
}

function renderLog(mode = 'bottom') {
  if (!msgs.length) {
    log.innerHTML = `<div class="ai-empty"><p><b>¿Tienes una duda?</b></p><p>Escríbela aquí o <b>subraya</b> un trozo de la página y pulsa «Preguntar a Claude».</p><p class="ai-model-note">Puedes cambiar de modelo abajo, junto al cuadro de texto: Haiku es el más rápido y barato; Opus, el más preciso.</p></div>`;
    return;
  }
  // mode: 'bottom' (abrir el chat), 'question' (al enviar: la pregunta arriba y la respuesta debajo), 'keep' (no mover).
  const keep = log.scrollTop;
  log.innerHTML = msgs.map(bubble).join('');
  if (mode === 'keep') { log.scrollTop = keep; return; }
  if (mode === 'question') {
    const q = [...log.querySelectorAll('.ai-msg:not(.is-bot)')].pop();
    if (q) { log.scrollTop = Math.max(0, q.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop - 8); return; }
  }
  log.scrollTop = log.scrollHeight;
}

function renderSetup(open) {
  const need = !hasKey();
  setupBox.hidden = !(need || open);
  form.hidden = need;
  if (setupBox.hidden) return;
  setupBox.innerHTML = `<form class="ai-setup-form"><p>${need ? 'Para chatear, pega tu <b>API key de Console</b>' : `Conectado con <code>${esc(maskedKey())}</code>. Puedes cambiar la key o el modelo`} (empieza por <code>sk-ant-</code>; se crea en platform.claude.com → API keys). Se guarda <b>solo en este navegador</b> y cada mensaje se cobra en tu cuenta de Console.</p>
<label>API key<input type="password" name="key" autocomplete="off" spellcheck="false" placeholder="${need ? 'sk-ant-api03-…' : 'Déjalo vacío para mantener la actual'}"></label>
<label>Modelo del chat<select name="model">${CHAT_MODELS.map(m => `<option value="${m.id}"${m.id === chatModel() ? ' selected' : ''}>${esc(m.label)}</option>`).join('')}</select></label>
<p class="ai-setup-msg" role="status"></p>
<div class="ai-setup-actions"><button type="submit" class="btn">Guardar</button>${need ? '' : '<button type="button" class="btn secondary" data-ai="forget">Borrar key</button><button type="button" class="btn text" data-ai="close-setup">Cerrar</button>'}</div></form>`;
}

function renderQuote() {
  quoteBox.hidden = !quote;
  if (quote) quoteBox.innerHTML = `<div><span>${esc(quote.origin || 'Texto subrayado')}</span><p>${esc(quote.text)}</p></div><button type="button" data-ai="drop-quote" aria-label="Quitar el texto subrayado">×</button>`;
}

// Abierto: en escritorio ocupa la columna derecha (en lugar de las preguntas); en móvil, una hoja.
function setOpen(open) {
  if (!open) setMax(false);
  keepPlace(() => {
    dock.dataset.open = open ? 'true' : 'false';
    document.querySelectorAll('.ai-launch,.ai-edge').forEach(b => b.setAttribute('aria-expanded', String(open)));
    document.body.classList.toggle('ai-open', open);
  });
  if (isDesktop()) safeSet(OPEN, open ? '1' : '');
  if (open) { log.scrollTop = log.scrollHeight; }
}
// Mantener a la vista lo que se estaba leyendo: al cambiar la columna cambia el alto de la página.
function keepPlace(change) {
  const main = document.querySelector('main');
  const mr = main?.getBoundingClientRect();
  const anchor = isDesktop() && mr ? document.elementFromPoint(mr.left + Math.min(mr.width / 2, 360), innerHeight * 0.35) : null;
  const before = anchor?.closest('main') ? anchor.getBoundingClientRect().top : null;
  change();
  if (before !== null && anchor.isConnected) scrollBy(0, anchor.getBoundingClientRect().top - before);
}
// Ampliado: el chat ocupa todo el espacio de contenido (en móvil, la pantalla entera). No se guarda.
const isMax = () => document.body.classList.contains('ai-max');
function setMax(max) {
  document.body.classList.toggle('ai-max', max);
  const b = document.querySelector('[data-ai="max"]');
  if (!b) return;
  const label = max ? 'Reducir el chat' : 'Ampliar el chat';
  b.setAttribute('aria-pressed', String(max)); b.title = label; b.setAttribute('aria-label', label);
}
// Ancho de la columna en escritorio (px). El CSS lo limita para que el tema siempre quepa; null = el de siempre.
function setWidth(px) {
  keepPlace(() => {
    if (px) document.body.style.setProperty('--ai-w', `${Math.round(px)}px`);
    else document.body.style.removeProperty('--ai-w');
  });
  dispatchEvent(new Event('resize'));   // recoloca las asas del ancho del texto (layout.js)
}
function initGrip(panel) {
  const grip = panel.querySelector('.ai-grip');
  const width = () => panel.getBoundingClientRect().width;
  const store = () => safeSet(WIDTH, String(Math.round(width())));
  const saved = Number(safeGet(WIDTH));
  if (saved > 0) setWidth(saved);
  grip.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    document.body.classList.add('lay-dragging');
    const right = panel.getBoundingClientRect().right, offset = e.clientX - panel.getBoundingClientRect().left;
    let moved = false;
    const move = ev => { moved = true; setWidth(Math.max(1, right - ev.clientX + offset)); };
    const end = () => {
      grip.removeEventListener('pointermove', move); grip.removeEventListener('lostpointercapture', end);
      document.body.classList.remove('lay-dragging');
      if (moved) store();
    };
    grip.addEventListener('pointermove', move); grip.addEventListener('lostpointercapture', end);
  });
  grip.addEventListener('dblclick', () => { setWidth(null); safeSet(WIDTH, ''); });
  grip.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); setWidth(width() + (e.key === 'ArrowLeft' ? 40 : -40)); store();
  });
}
const isDesktop = () => matchMedia('(min-width:1024px)').matches;

function pageTitle() { return (document.querySelector('main h1')?.textContent || document.title).trim(); }

// Temario: el texto del tema abierto (sin las preguntas laterales). Si no es un tema, la página entera.
function temario() {
  const main = document.querySelector('main');
  if (!main) return '';
  const parts = [...main.querySelectorAll('.tema-section-content')].map(e => e.innerText.trim()).filter(Boolean);
  return (parts.length ? parts.join('\n\n') : main.innerText.trim()).replace(/\n{3,}/g, '\n\n').slice(0, 120000);
}

// Párrafo que se está leyendo: el bloque de texto que cruza la línea de lectura (35 % de la pantalla).
const READABLE = 'main p, main li, main blockquote, main dd, main td, main figcaption, main pre, main h2, main h3';
function reading() {
  const main = document.querySelector('main');
  if (!main) return null;
  const line = innerHeight * 0.35;
  let best = null, dist = Infinity;
  for (const el of main.querySelectorAll(READABLE)) {
    if (el.closest('.tema-section-questions,.ai-dock,nav,header.tema-section-head') || el.querySelector('p,li')) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom < 60 || r.top > innerHeight || !r.height) continue;
    const d = r.top <= line && r.bottom >= line ? 0 : Math.min(Math.abs(r.top - line), Math.abs(r.bottom - line));
    if (d < dist) { dist = d; best = el; }
  }
  if (!best) return null;
  const sec = best.closest('section');
  const heading = (sec?.querySelector('h2') || document.querySelector('main h1'))?.textContent.trim() || '';
  // El párrafo y sus vecinos inmediatos, para que la idea no quede cortada.
  const pick = [best.previousElementSibling, best, best.nextElementSibling].filter(e => e && e.matches?.(READABLE.replaceAll('main ', '')) && e.innerText.trim());
  const text = pick.map(e => e.innerText.trim()).join('\n').slice(0, 3000);
  return text ? { heading, text } : null;
}

function apiMessages(skip) {
  return msgs.filter(m => m !== skip && (m.role === 'user' || (!m.error && m.text))).map(m => {
    if (m.role === 'assistant') return { role: 'assistant', content: outsideCode(m.text, t => t.replace(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, '(señalado en el texto: «$1»)')) };
    const bits = [];
    if (m.page) bits.push(`<pagina>${m.page}</pagina>`);
    if (m.ctx) bits.push(`<parrafo_que_estoy_leyendo apartado="${esc(m.ctx.heading)}">\n${m.ctx.text}\n</parrafo_que_estoy_leyendo>`);
    if (m.quote) bits.push(`<texto_subrayado origen="${esc(m.quote.origin || '')}">\n${m.quote.text}\n</texto_subrayado>`);
    bits.push(m.text || 'Explícame el texto subrayado.');
    return { role: 'user', content: bits.join('\n\n') };
  });
}

export function friendly(Anthropic, e) {
  if (e?.name === 'AbortError' || e instanceof Anthropic.APIUserAbortError) return null;
  if (e instanceof Anthropic.AuthenticationError) return 'La API key no es válida o se ha revocado. Cámbiala con el botón de ajustes (⚙).';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Esa API key no tiene permiso para usar este modelo. Prueba con el otro en ajustes (⚙).';
  if (e instanceof Anthropic.RateLimitError) return 'Has hecho demasiadas peticiones seguidas o se ha alcanzado tu límite. Espera un minuto.';
  if (e instanceof Anthropic.BadRequestError) return /credit|balance/i.test(e.message) ? 'Tu cuenta de Console no tiene saldo. Añade crédito en platform.claude.com → Billing.' : 'Claude no ha aceptado la petición: ' + e.message;
  if (e instanceof Anthropic.APIConnectionError) return 'No se ha podido conectar con Claude. Revisa tu conexión.';
  if (e instanceof Anthropic.APIError) return `Error de la API de Claude (${e.status ?? 'sin código'}). Vuelve a intentarlo en un rato.`;
  return e?.message || 'Ha fallado algo inesperado.';
}

function systemBlocks() {
  const t = temario();
  const blocks = [{ type: 'text', text: SYSTEM }];
  // El temario va en su propio bloque con caché: mientras sigas en el mismo tema, las preguntas siguientes lo leen de caché (mucho más barato).
  if (t) blocks.push({ type: 'text', text: SENALAR_PROMPT });
  if (t) blocks.push({ type: 'text', text: `Este es el contenido de la página que el alumno tiene abierta («${pageTitle()}»). Úsalo como fuente principal y cítalo por apartado cuando ayude; si la duda va más allá, complétalo con tu conocimiento y dilo.\n<temario>\n${t}\n</temario>`, cache_control: { type: 'ephemeral' } });
  return blocks;
}

// Bucle agéntico (ReAct): Claude responde en streaming y, si decide usar una herramienta, la web la ejecuta
// en el navegador, le devuelve el resultado y Claude continúa. Máximo MAX_STEPS vueltas por pregunta.
const MAX_STEPS = 6;
async function send(text) {
  if (busy || (!text && !quote)) return;
  const ctx = useReading.checked ? reading() : null;
  msgs.push({ role: 'user', text, quote: quote || undefined, ctx: ctx || undefined, page: pageTitle() });
  quote = null; renderQuote();
  const reply = { role: 'assistant', text: '', page: pageTitle() };
  msgs.push(reply);
  renderLog('question');
  setBusy(true);
  let Anthropic;
  let pending = false;
  const paint = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; const last = log.lastElementChild; if (last) { const top = log.scrollTop; last.innerHTML = botHTML(reply, true); log.scrollTop = top; } }); };
  try {
    const c = await client(); Anthropic = c.Anthropic;
    const history = apiMessages(reply).slice(-30);
    while (history.length && history[0].role !== 'user') history.shift();
    const system = systemBlocks();
    const tools = system.length > 1 ? [SENALAR_TOOL] : undefined;   // solo si hay un tema/página que señalar
    for (let step = 0; step < MAX_STEPS; step++) {
      busy = await c.api.messages.create({ model: chatModel(), max_tokens: 8000, system, messages: history, stream: true, ...(tools ? { tools, tool_choice: { type: 'auto' } } : {}) });
      const content = [];            // bloques de esta vuelta, para devolverlos a la API
      let stop = null;
      for await (const ev of busy) {
        if (ev.type === 'content_block_start') {
          const b = ev.content_block;
          content[ev.index] = b.type === 'tool_use' ? { type: 'tool_use', id: b.id, name: b.name, input: {}, json: '' } : { type: 'text', text: '' };
          if (b.type === 'tool_use') { reply.acting = true; paint(); }
        } else if (ev.type === 'content_block_delta') {
          const b = content[ev.index];
          if (ev.delta?.type === 'text_delta') { b.text += ev.delta.text; reply.text += ev.delta.text; paint(); }
          else if (ev.delta?.type === 'input_json_delta') b.json += ev.delta.partial_json;
        } else if (ev.type === 'content_block_stop') {
          const b = content[ev.index];
          if (b?.type === 'tool_use') { try { b.input = b.json ? JSON.parse(b.json) : {}; } catch { b.input = {}; } }
        } else if (ev.type === 'message_delta' && ev.delta?.stop_reason) stop = ev.delta.stop_reason;
      }
      if (stop === 'refusal') { reply.text ||= 'Claude no ha querido responder a esto. Prueba a reformular la pregunta.'; break; }
      const calls = content.filter(b => b?.type === 'tool_use');
      if (stop !== 'tool_use' || !calls.length) break;
      // Actuar: ejecutar cada herramienta y devolver la observación a Claude.
      history.push({ role: 'assistant', content: content.filter(Boolean).filter(b => b.type !== 'text' || b.text).map(b => b.type === 'tool_use' ? { type: 'tool_use', id: b.id, name: b.name, input: b.input } : { type: 'text', text: b.text }) });
      const results = calls.map(b => {
        const r = b.name === SENALAR_TOOL.name ? runSenalar(b.input) : { error: true, content: `Herramienta desconocida: ${b.name}` };
        if (r.marker) reply.text += (reply.text && !/\s$/.test(reply.text) ? ' ' : '') + r.marker + ' ';
        return { type: 'tool_result', tool_use_id: b.id, content: r.content, ...(r.error ? { is_error: true } : {}) };
      });
      history.push({ role: 'user', content: results });
      reply.acting = false; paint();
      requestAnimationFrame(() => { markLast(); const el = [...log.querySelectorAll('.ai-msg.is-bot')].pop(); const ids = el ? pinIdsIn(el) : []; if (results.some(r => !r.is_error) && ids.length && !isMax()) autoFocusPin(ids[ids.length - 1]); });
    }
  } catch (e) {
    const msg = Anthropic ? friendly(Anthropic, e) : (e?.message || 'No se ha podido cargar Claude.');
    if (msg) { if (!reply.text) { reply.text = msg; reply.error = true; } else reply.text += `\n\n*(Respuesta cortada: ${msg})*`; }
    else if (!reply.text) reply.text = '*(Detenido)*';
    if (!hasKey()) renderSetup(true);
  } finally {
    reply.acting = false;
    busy = null; setBusy(false); save(); renderLog('keep'); markLast();
  }
}

function setBusy(on) {
  sendBtn.title = on ? 'Parar' : 'Enviar';
  sendBtn.classList.toggle('is-stop', on);
  sendBtn.setAttribute('aria-label', on ? 'Parar la respuesta' : 'Enviar la pregunta');
}

// ---------- Subrayar para preguntar ----------
function selectionInfo() {
  const sel = getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const text = sel.toString().replace(/\s+\n/g, '\n').trim();
  if (text.length < 2) return null;
  const node = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
  if (!node || !node.closest('main') || node.closest('input,textarea,.ai-dock,.ai-panel')) return null;
  const scope = node.closest('.tema-section-questions .tq, .tema-section, section, article, details') || document.querySelector('main');
  const head = scope?.querySelector(':scope > summary, h2, h3, summary') || document.querySelector('main h1');
  const page = document.querySelector('main h1')?.textContent?.trim();
  const origin = [page, head && head.textContent.trim() !== page ? head.textContent.trim() : ''].filter(Boolean).join(' › ').slice(0, 160);
  return { text: text.slice(0, 4000), origin, rect: sel.getRangeAt(0).getBoundingClientRect() };
}
let selTimer;
function onSelection() {
  clearTimeout(selTimer);
  selTimer = setTimeout(() => {
    const info = selectionInfo();
    if (!info) { selBtn.hidden = true; return; }
    selBtn.hidden = false;
    const w = selBtn.offsetWidth, touch = matchMedia('(pointer:coarse)').matches;
    const x = Math.min(innerWidth - w - 8, Math.max(8, info.rect.left + info.rect.width / 2 - w / 2));
    let y = touch ? info.rect.bottom + 14 : info.rect.top - selBtn.offsetHeight - 8;
    if (y < 70) y = info.rect.bottom + 10;
    if (y > innerHeight - 60) y = Math.max(70, info.rect.top - selBtn.offsetHeight - 8);
    selBtn.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }, 160);
}
function askSelection() {
  const info = selectionInfo();
  selBtn.hidden = true;
  if (!info) return;
  document.dispatchEvent(new Event('claude-ask'));
  quote = { text: info.text, origin: info.origin };
  getSelection()?.removeAllRanges();
  renderQuote();
  setOpen(true);
  renderSetup(false);
  input.focus();
}

// ---------- Montaje ----------
export function initAsistente() {
  const nav = document.querySelector('.bottom-nav');
  if (!nav || document.querySelector('.ai-dock')) return;
  dock = document.createElement('section');
  dock.className = 'ai-dock';
  dock.setAttribute('aria-label', 'Pregunta a Claude');
  dock.dataset.open = 'false';
  dock.innerHTML = `<button type="button" class="ai-launch" aria-expanded="false" aria-controls="ai-panel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/></svg><span>Claude</span></button>
<div class="ai-panel" id="ai-panel">
  <div class="ai-grip" role="separator" aria-orientation="vertical" aria-label="Ancho del chat" tabindex="0" title="Arrastra para cambiar el ancho del chat · doble clic: ancho normal"></div>
  <header class="ai-head"><h2>Claude</h2>
    <div class="tu-modes"><button type="button" data-ai="ask" aria-pressed="true">Ask</button><button type="button" data-ai="test" aria-pressed="false" title="Test infinito del tema" hidden>Test ∞</button></div>
    <div class="ai-tools"><button type="button" data-ai="new" title="Nueva conversación" aria-label="Nueva conversación"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" data-ai="settings" title="API key y modelo" aria-label="API key y modelo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg></button><button type="button" data-ai="max" aria-pressed="false" title="Ampliar el chat" aria-label="Ampliar el chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ai-ico-grow" d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/><path class="ai-ico-shrink" d="M19 11h-6V5M13 11l7-7M5 13h6v6M11 13l-7 7"/></svg></button><button type="button" data-ai="close" title="Replegar el chat" aria-label="Replegar el chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ai-ico-desk" d="M9 6l6 6-6 6"/><path class="ai-ico-mob" d="M6 6l12 12M18 6 6 18"/></svg></button></div></header>
  <div class="ai-log" aria-live="polite"></div>
  <div class="ai-setup" hidden></div>
  <form class="ai-form"><div class="ai-quote" hidden></div><label class="sr-only" for="ai-input">Tu pregunta</label><div class="ai-box"><textarea id="ai-input" rows="2" placeholder="Escribe tu duda…"></textarea><div class="ai-box-bar"><button type="submit" class="ai-send" aria-label="Enviar la pregunta" title="Enviar"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ai-ico-send" d="M20 5v6a3 3 0 0 1-3 3H5M9 10l-4 4 4 4"/><rect class="ai-ico-stop" x="7" y="7" width="10" height="10" rx="2"/></svg></button></div></div><div class="ai-opts"><label class="ai-reading"><input type="checkbox" class="sr-only" checked aria-label="Incluir lo que estoy leyendo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/></svg><span class="ai-reading-on">Lo que estoy leyendo</span><span class="ai-reading-off">Añadir lo que leo</span><svg class="ai-reading-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></label><label class="ai-model-pick" title="Modelo del chat"><span class="sr-only">Modelo del chat</span><select></select><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></label></div></form>
</div>`;
  nav.append(dock);
  // El panel vive en <body> (el menú inferior usa transform, que atraparía un panel fijo).
  const panel = dock.querySelector('.ai-panel');
  document.body.append(panel);
  const edge = document.createElement('button');
  edge.type = 'button'; edge.className = 'ai-edge'; edge.setAttribute('aria-controls', 'ai-panel'); edge.setAttribute('aria-expanded', 'false');
  edge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/></svg><span>Claude</span>';
  edge.title = 'Abrir el chat con Claude';
  document.body.append(edge);
  log = panel.querySelector('.ai-log'); form = panel.querySelector('.ai-form'); input = panel.querySelector('textarea');
  quoteBox = panel.querySelector('.ai-quote'); useReading = panel.querySelector('.ai-reading input'); readingLabel = panel.querySelector('.ai-reading-on'); setupBox = panel.querySelector('.ai-setup'); sendBtn = panel.querySelector('.ai-send');

  selBtn = document.createElement('button');
  selBtn.type = 'button'; selBtn.className = 'ai-ask-sel'; selBtn.hidden = true;
  selBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>Preguntar a Claude';
  selBtn.addEventListener('mousedown', e => e.preventDefault());
  selBtn.addEventListener('click', askSelection);
  document.body.append(selBtn);
  document.addEventListener('selectionchange', onSelection);
  let rTimer;
  const updateReading = () => { clearTimeout(rTimer); rTimer = setTimeout(() => { const r = reading(); readingLabel.textContent = (r && (r.heading || pageTitle())) || 'Lo que estoy leyendo'; readingLabel.parentElement.title = 'Incluir en la pregunta lo que estoy leyendo' + (r ? `: ${r.text.slice(0, 300)}` : ''); }, 250); };
  addEventListener('scroll', () => { if (!selBtn.hidden) onSelection(); updateReading(); }, { passive: true });
  new MutationObserver(updateReading).observe(document.querySelector('main') || document.body, { childList: true });
  addEventListener('hashchange', () => { selBtn.hidden = true; });

  // Dos hilos independientes dentro del mismo panel. Cambiar de modo no navega.
  const askButton=panel.querySelector('[data-ai="ask"]');
  const testButton=panel.querySelector('[data-ai="test"]');
  const isTest=()=>panel.dataset.mode==='test';
  let context=null, tutor=null;
  function showMode(test){
    test=Boolean(test&&context);
    panel.dataset.mode=test?'test':'ask';
    askButton.setAttribute('aria-pressed',String(!test));
    testButton.setAttribute('aria-pressed',String(test));
    if(test&&!tutor){
      const root=document.createElement('div');
      root.className='tu-thread';
      panel.insertBefore(root,setupBox);
      tutor=mountTutor(root,{...context,md,chatModel,friendly,settings:()=>renderSetup(true)});
    }
    if(test)tutor.show();
    else log.scrollTop=log.scrollHeight;
  }
  function updateTopic(){
    const match=location.hash.match(/^#\/(?:tema|practica)\/(\d+)(?:[/?]|$)/);
    const id=match?Number(match[1]):null;
    const next=id&&topicContext?topicContext(id):null;
    // Dentro de la misma asignatura el Test ∞ sigue (con sus temas elegidos); solo cambia «este tema».
    if(context&&next&&context.courseId===next.courseId){context=next;tutor?.setTopic(next.topic);}
    else if(context){tutor?.destroy();tutor=null;context=null;}
    if(next&&!context)context=next;
    testButton.hidden=!context;
    if(!context)showMode(false);
  }
  const focusMode=()=>{
    if(!setupBox.hidden)setupBox.querySelector('input')?.focus({preventScroll:true});
    else if(isTest())tutor.focus();
    else input.focus({preventScroll:true});
  };
  function openTest(){
    updateTopic();
    if(!context)return;
    setOpen(true);showMode(true);renderSetup(false);tutor.show();
  }
  addEventListener('hashchange',updateTopic);
  document.addEventListener('tutor-ready',updateTopic);
  document.addEventListener('open-tutor',openTest);
  document.addEventListener('click',e=>{if(e.target.closest('[data-open-test]'))openTest();});
  document.addEventListener('claude-ask',()=>showMode(false));
  // Otras páginas (Test infinito) piden abrir los ajustes de la API key.
  document.addEventListener('claude-settings',()=>{setOpen(true);showMode(false);renderSetup(true);focusMode();});
  updateTopic();
  const toggle = () => {
    setOpen(dock.dataset.open !== 'true');
    if(dock.dataset.open==='true'){if(isTest())tutor.show();focusMode();}
  };
  dock.querySelector('.ai-launch').addEventListener('click', toggle);
  edge.addEventListener('click', toggle);
  panel.addEventListener('click', e => {
    const a = e.target.closest('[data-ai]')?.dataset.ai;
    if (a === 'close') setOpen(false);
    else if (a === 'max') setMax(!isMax());
    else if (a==='ask'||a==='test'){showMode(a==='test');renderSetup(false);focusMode();}
    else if (a==='new'&&isTest())tutor.reset();
    else if (a === 'new') { if (busy) busy.controller.abort(); msgs = []; save(); renderLog(); softMark([]); input.focus(); }
    else if (a === 'settings') renderSetup(setupBox.hidden);
    else if (a === 'close-setup') renderSetup(false);
    else if (a === 'drop-quote') { quote = null; renderQuote(); input.focus(); }
    else if (a === 'forget') { clearKey(); renderSetup(true); }
  });
  initGrip(panel);
  // Ampliado tapa la página: se reduce al ir a una señal del texto o al cambiar de página.
  panel.addEventListener('click', e => { if (isMax() && e.target.closest('.ai-pin')) setMax(false); }, true);
  addEventListener('hashchange', () => setMax(false));
  panel.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.target === form) {
      if (busy) { busy.controller.abort(); return; }
      const t = input.value.trim(); if (!t && !quote) return;
      input.value = ''; autosize(); send(t); return;
    }
    const f = e.target, say = (t, bad) => { const p = f.querySelector('.ai-setup-msg'); p.textContent = t; p.classList.toggle('is-bad', !!bad); };
    try { saveSettings(f.key.value); safeSet(CHAT_MODEL, f.model.value); } catch (err) { say(err.message, true); return; }
    if (!hasKey()) { say('Pega la API key para continuar.', true); return; }
    say('Comprobando la key…');
    try { await verifyKey(); renderSetup(false); renderLog(); focusMode(); document.dispatchEvent(new Event('claude-key')); }
    catch (err) { say(err.message, true); form.hidden = !hasKey(); }
  });
  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 160) + 'px'; };
  input.addEventListener('input', autosize);
  panel.addEventListener('click', e => { if (e.target.matches('.ai-box,.ai-box-bar')) e.target.closest('.ai-box').querySelector('textarea').focus(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || dock.dataset.open !== 'true') return; if (isMax()) setMax(false); else if (!isDesktop()) setOpen(false); });

  const pick = panel.querySelector('.ai-model-pick select');
  const fillPick = () => { pick.innerHTML = CHAT_MODELS.map(m => `<option value="${m.id}"${m.id === chatModel() ? ' selected' : ''}>${esc(m.label.split(' · ')[0].replace('Claude ', ''))}</option>`).join(''); };
  fillPick();
  pick.addEventListener('change', () => { safeSet(CHAT_MODEL, pick.value); const s = setupBox.querySelector('select[name=model]'); if (s) s.value = pick.value; });
  panel.addEventListener('change', e => { if (e.target.matches('.ai-setup select[name=model]')) { safeSet(CHAT_MODEL, e.target.value); fillPick(); } });
  initSenalar({ isDesktop, closeChat: () => setOpen(false), openChat: () => setOpen(true) });
  if (isDesktop() && safeGet(OPEN) === '1') setOpen(true);
  renderLog(); renderSetup(false); renderQuote();
}
