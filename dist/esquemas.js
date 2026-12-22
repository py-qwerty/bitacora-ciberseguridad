// Esquemas dentro de las respuestas de Claude: <ai-fig kind="mermaid|html"><pre><code>fuente</code></pre></ai-fig>.
// Lo escribe md() (asistente.js) y se dibuja solo al entrar en la página; si algo falla, queda el código.
// Seguridad: la API key está en localStorage, así que nada de lo que genera Claude se ejecuta en esta página.
// - HTML: iframe con sandbox sin allow-same-origin (origen propio, no ve la app ni la key) y CSP sin red.
// - Mermaid: la librería corre en otro iframe igual de aislado y devuelve un SVG, que se muestra como <img>.
const MERMAID_URL = 'https://cdn.jsdelivr.net/npm/mermaid@13.0.0/dist/mermaid.min.js';
const MERMAID_SRI = 'sha256-v4VTMtkJyKXsmUwXPgEhEN6gCf8fxdVizXNqdtSXG8U=';
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'">`;

function colors() {
  const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(`--color-${n}`).trim();
  return { fondo: v('surface'), texto: v('text'), suave: v('muted'), borde: v('border'), acento: v('secondary'), tinte: v('tint'), aviso: v('warning'), peligro: v('danger'), exito: v('success'), dark: document.documentElement.dataset.theme === 'dark' };
}

function frame(html, title) {
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts');
  f.referrerPolicy = 'no-referrer';
  f.title = title;
  f.srcdoc = html;
  return f;
}

// ---------- Mermaid ----------
const WORKER = `<!doctype html><meta charset="utf-8">${CSP}<body><script>
addEventListener('message', async e => {
  const m = e.data;
  if (m.lib) { const s = document.createElement('script'); s.textContent = m.lib; document.head.append(s); parent.postMessage({ ready: !!window.mermaid }, '*'); return; }
  try {
    mermaid.initialize(m.config);
    const out = await mermaid.render('g' + m.id, m.code);
    const box = document.createElement('div'); box.innerHTML = out.svg;
    const svg = box.querySelector('svg'), vb = svg.viewBox.baseVal;
    svg.setAttribute('width', Math.ceil(vb.width)); svg.setAttribute('height', Math.ceil(vb.height)); svg.style.maxWidth = '';
    parent.postMessage({ id: m.id, svg: new XMLSerializer().serializeToString(svg), w: Math.ceil(vb.width), h: Math.ceil(vb.height) }, '*');
  } catch (err) { parent.postMessage({ id: m.id, error: String(err && err.message || err) }, '*'); }
});
<\/script>`;
let worker = null, seq = 0;
const waiting = new Map();
function getWorker() {
  worker ||= (async () => {
    const res = await fetch(MERMAID_URL, { integrity: MERMAID_SRI, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error('No se ha podido descargar Mermaid.');
    const lib = await res.text();
    const f = frame(WORKER, '');
    f.className = 'ai-fig-worker'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    const loaded = new Promise(r => f.addEventListener('load', r, { once: true }));
    document.body.append(f);
    await loaded;
    await new Promise((ok, ko) => {
      addEventListener('message', e => {
        if (e.source !== f.contentWindow) return;
        if ('ready' in e.data) { if (e.data.ready) ok(); else ko(new Error('Mermaid no ha arrancado.')); return; }
        const w = waiting.get(e.data.id); if (!w) return;
        waiting.delete(e.data.id);
        if (e.data.error) w.ko(new Error(e.data.error)); else w.ok(e.data);
      });
      f.contentWindow.postMessage({ lib }, '*');
    });
    return f;
  })().catch(e => { worker = null; throw e; });
  return worker;
}
const drawn = new Map();      // tema + código → { src, w, h }: las repeticiones salen al instante
const keyOf = code => document.documentElement.dataset.theme + '\n' + code;
async function drawMermaid(code) {
  const key = keyOf(code), c = colors();
  const f = await getWorker();
  const id = ++seq;
  const config = {
    startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true, htmlLabels: false, flowchart: { htmlLabels: false }, fontFamily: FONT, theme: 'base',
    themeVariables: { darkMode: c.dark, fontFamily: FONT, fontSize: '15px', background: c.fondo, primaryColor: c.tinte, primaryTextColor: c.texto, primaryBorderColor: c.acento, secondaryColor: c.fondo, tertiaryColor: c.fondo, lineColor: c.suave, textColor: c.texto, noteBkgColor: c.tinte, noteTextColor: c.texto, noteBorderColor: c.borde, edgeLabelBackground: c.fondo, clusterBkg: c.fondo, clusterBorder: c.borde }
  };
  const r = await new Promise((ok, ko) => {
    waiting.set(id, { ok, ko });
    setTimeout(() => { if (waiting.delete(id)) ko(new Error('El esquema tarda demasiado.')); }, 15000);
    f.contentWindow.postMessage({ id, code, config }, '*');
  });
  const pic = { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg), w: r.w, h: r.h };
  drawn.set(key, pic);
  return pic;
}
function picture(p) {
  const img = new Image(p.w, p.h);
  img.src = p.src; img.alt = 'Esquema dibujado por Claude';
  return img;
}

// ---------- HTML ----------
const heights = new Map();
function htmlFrame(code, onHeight) {
  const c = colors();
  const vars = ['fondo', 'texto', 'suave', 'borde', 'acento', 'tinte', 'aviso', 'peligro', 'exito'].map(k => `--${k}:${c[k]}`).join(';');
  const f = frame(`<!doctype html><html lang="es"><meta charset="utf-8">${CSP}<meta name="viewport" content="width=device-width">
<style>:root{${vars};color-scheme:${c.dark ? 'dark' : 'light'}}*{box-sizing:border-box}body{margin:0;padding:12px;background:var(--fondo);color:var(--texto);font:14px/1.5 ${FONT};overflow-wrap:anywhere}table{border-collapse:collapse;width:100%}th,td{border:1px solid var(--borde);padding:6px 8px;text-align:left;vertical-align:top}th{background:var(--tinte)}</style>
<script>addEventListener('load',()=>{const s=()=>parent.postMessage({alto:Math.ceil(document.body.getBoundingClientRect().height)},'*');new ResizeObserver(s).observe(document.body);s()})<\/script>
${code}`, 'Esquema interactivo de Claude');
  if (onHeight) {
    const on = e => {
      if (!f.isConnected) { removeEventListener('message', on); return; }
      if (e.source === f.contentWindow && Number.isFinite(e.data?.alto)) onHeight(Math.min(640, Math.max(48, e.data.alto)));
    };
    addEventListener('message', on);
  }
  return f;
}

// ---------- Ampliar ----------
function enlarge(node) {
  const d = document.createElement('dialog');
  d.className = 'ai-fig-big';
  d.setAttribute('aria-label', 'Esquema ampliado');
  d.innerHTML = '<button type="button" aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  d.append(node);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('button')) d.close(); });
  d.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation(); });   // que Esc no cierre también el chat
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

class AiFig extends (globalThis.HTMLElement || class {}) {
  connectedCallback() {
    this.code ??= this.querySelector('code')?.textContent || '';
    this.fallback ??= this.innerHTML;
    this.draw();
  }
  disconnectedCallback() { clearTimeout(this.timer); }
  draw() {
    clearTimeout(this.timer);
    const html = this.getAttribute('kind') === 'html';
    const ready = !html && drawn.get(keyOf(this.code));
    if (ready) { this.show(picture(ready), () => picture(ready)); return; }
    this.innerHTML = '<p class="ai-fig-wait">Dibujando el esquema…</p>';
    if (html) this.style.minHeight = (heights.get(this.code) || 48) + 'px';
    // Mientras Claude escribe, el mensaje se repinta en cada trozo: se espera a que pare un momento.
    this.timer = setTimeout(async () => {
      if (html) {
        const f = htmlFrame(this.code, h => { heights.set(this.code, h); f.style.height = h + 'px'; this.style.minHeight = ''; });
        f.style.height = (heights.get(this.code) || 48) + 'px';
        this.show(f, () => htmlFrame(this.code));
        return;
      }
      const theme = document.documentElement.dataset.theme;
      try {
        const p = await drawMermaid(this.code);
        if (this.isConnected && theme === document.documentElement.dataset.theme) this.show(picture(p), () => picture(p));
      } catch (e) {
        console.warn('Esquema:', e.message);
        this.innerHTML = `<p class="ai-fig-wait">No se ha podido dibujar el esquema. Este es su código:</p>${this.fallback}`;
      }
    }, 200);
  }
  show(node, copy) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ai-fig-zoom'; b.title = 'Ampliar el esquema'; b.setAttribute('aria-label', 'Ampliar el esquema');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>';
    b.addEventListener('click', () => enlarge(copy()));
    if (node.tagName === 'IMG') node.addEventListener('click', () => enlarge(copy()));
    this.replaceChildren(node, b);
  }
}
if (globalThis.customElements && !customElements.get('ai-fig')) {
  customElements.define('ai-fig', AiFig);
  // Al cambiar entre claro y oscuro se redibujan con los colores nuevos.
  new MutationObserver(() => document.querySelectorAll('ai-fig').forEach(f => f.draw())).observe(document.documentElement, { attributeFilter: ['data-theme'] });
}

export const ESQUEMAS_PROMPT = `Puedes dibujar en el chat. Hazlo cuando un esquema se entienda mejor que el texto (un flujo, un intercambio de mensajes, una jerarquía, una comparación) o cuando el alumno lo pida; no lo uses por adornar.
- Bloque \`\`\`mermaid: para flujos, secuencias, árboles y estados. El chat es estrecho: usa flowchart TD (vertical), 10 nodos como mucho y textos cortos. Pon siempre las etiquetas entre comillas dobles, por ejemplo A["Cliente (navegador)"] -->|"1. Petición"| B["Servidor"]. No pongas colores ni estilos.
- Bloque \`\`\`html-vivo: HTML que se muestra ya funcionando, para tablas comparativas, simulaciones o esquemas que Mermaid no sabe hacer. Con el CSS y el JavaScript dentro, sin recursos externos ni conexión, y que quepa en 320 px de ancho. Usa los colores var(--fondo), var(--texto), var(--suave), var(--borde), var(--acento), var(--tinte), var(--aviso), var(--peligro) y var(--exito).
- Bloque \`\`\`html normal: solo para enseñar código HTML como ejemplo; no se ejecuta.
Explica siempre también con palabras lo que muestra el esquema.`;
