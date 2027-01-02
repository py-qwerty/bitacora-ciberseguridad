// Menú «Apariencia» (arriba a la derecha): tamaño de letra, tema y contraste.
// Guarda en localStorage («ui:appearance»); el script inline del <head> lo aplica antes de pintar.
const KEY = 'ui:appearance';
const SIZES = [0.9, 1, 1.1, 1.2, 1.3, 1.45, 1.6];
const DEF = { size: 1, theme: 'system', contrast: 'normal', read: 'normal', align: 'center' };
const root = document.documentElement;
const media = matchMedia('(prefers-color-scheme: dark)');

function load() {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; }
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

let state = load();

function apply() {
  const dark = state.theme === 'dark' || (state.theme === 'system' && media.matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  if (state.contrast === 'high') root.dataset.contrast = 'high'; else delete root.dataset.contrast;
  if (state.read === 'easy') root.dataset.read = 'easy'; else delete root.dataset.read;
  root.dataset.align = ['left', 'full'].includes(state.align) ? state.align : 'center';
  root.style.setProperty('--fs', String(state.size));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#12232a' : '#103f4f';
  render();
}

function set(patch) { state = { ...state, ...patch }; save(state); apply(); }

const pct = (v) => `${Math.round(v * 100)} %`;
const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg>';

function seg(name, value, options) {
  return `<div class="appear-seg" role="group">${options.map(([v, label]) =>
    `<button type="button" data-${name}="${v}" aria-pressed="${value === v}">${label}</button>`).join('')}</div>`;
}

let wrap, btn, panel;

function render() {
  if (!panel) return;
  const i = SIZES.indexOf(state.size);
  panel.innerHTML = `
    <h2 id="appear-title">Apariencia</h2>
    <div class="appear-row">
      <div class="appear-label"><span id="appear-size-l">Tamaño de letra</span><output>${pct(state.size)}</output></div>
      <div class="appear-size">
        <button type="button" data-step="-1" aria-label="Letra más pequeña" ${i <= 0 ? 'disabled' : ''}>A</button>
        <input type="range" min="0" max="${SIZES.length - 1}" step="1" value="${Math.max(0, i)}" aria-labelledby="appear-size-l" aria-valuetext="${pct(state.size)}">
        <button type="button" data-step="1" aria-label="Letra más grande" ${i >= SIZES.length - 1 ? 'disabled' : ''}>A</button>
      </div>
    </div>
    <div class="appear-row">
      <div class="appear-label"><span>Tema</span></div>
      ${seg('theme', state.theme, [['light', 'Claro'], ['dark', 'Oscuro'], ['system', 'Sistema']])}
    </div>
    <div class="appear-row">
      <div class="appear-label"><span>Contraste</span></div>
      ${seg('contrast', state.contrast, [['normal', 'Normal'], ['high', 'Alto']])}
    </div>
    <div class="appear-row">
      <div class="appear-label"><span>Lectura</span></div>
      ${seg('read', state.read, [['normal', 'Normal'], ['easy', 'Fácil · dislexia']])}
      <p class="appear-hint">Letra más grande, más espacio entre letras y líneas, líneas más cortas y fondo crema.</p>
    </div>
    <div class="appear-row appear-align">
      <div class="appear-label"><span>Posición del texto</span></div>
      ${seg('align', state.align, [['left', 'Izquierda'], ['center', 'Centrado'], ['full', 'Todo el ancho']])}
      <p class="appear-hint">Izquierda y Centrado usan líneas cortas, más cómodas de leer. Todo el ancho llena el espacio libre.</p>
    </div>
    <button type="button" class="appear-reset" data-reset>Restablecer</button>`;
}

function open(v) {
  panel.hidden = !v;
  btn.setAttribute('aria-expanded', String(v));
  if (v) panel.querySelector('input,button')?.focus();
}

function mount() {
  const inner = document.querySelector('.topbar-inner');
  if (!inner || inner.querySelector('.appear')) return;
  const label = inner.querySelector('.local-label');
  const tools = document.createElement('div');
  tools.className = 'topbar-tools';
  if (label) tools.append(label);
  wrap = document.createElement('div');
  wrap.className = 'appear';
  wrap.innerHTML = `<button type="button" class="appear-btn" aria-expanded="false" aria-controls="appear-panel" aria-haspopup="dialog">
      <span class="aa" aria-hidden="true">Aa</span>${icon}<span class="appear-txt">Apariencia</span></button>
    <div class="appear-panel" id="appear-panel" role="dialog" aria-labelledby="appear-title" hidden></div>`;
  tools.append(wrap);
  inner.append(tools);
  btn = wrap.querySelector('.appear-btn');
  panel = wrap.querySelector('.appear-panel');
  btn.setAttribute('aria-label', 'Apariencia: tamaño de letra, tema, contraste, lectura fácil y posición del texto');

  btn.addEventListener('click', () => open(panel.hidden));
  panel.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.step) {
      const i = Math.max(0, SIZES.indexOf(state.size)) + Number(t.dataset.step);
      if (SIZES[i]) set({ size: SIZES[i] });
      panel.querySelector(`[data-step="${t.dataset.step}"]:not(:disabled)`)?.focus() || panel.querySelector('input')?.focus();
    } else if (t.dataset.theme) { set({ theme: t.dataset.theme }); panel.querySelector(`[data-theme="${t.dataset.theme}"]`)?.focus(); }
    else if (t.dataset.contrast) { set({ contrast: t.dataset.contrast }); panel.querySelector(`[data-contrast="${t.dataset.contrast}"]`)?.focus(); }
    else if (t.dataset.read) { set({ read: t.dataset.read }); panel.querySelector(`[data-read="${t.dataset.read}"]`)?.focus(); }
    else if (t.dataset.align) { set({ align: t.dataset.align }); panel.querySelector(`[data-align="${t.dataset.align}"]`)?.focus(); }
    else if ('reset' in t.dataset) { set({ ...DEF }); panel.querySelector('[data-reset]')?.focus(); }
  });
  panel.addEventListener('input', (e) => {
    if (e.target.type !== 'range') return;
    set({ size: SIZES[Number(e.target.value)] });
    panel.querySelector('input[type=range]')?.focus();
  });
  document.addEventListener('click', (e) => { if (!panel.hidden && !e.composedPath().includes(wrap)) open(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); } });
  render();
}

// La barra superior cambia de alto con el tamaño de letra: el panel de Claude y el
// menú lateral se colocan justo debajo leyendo --topbar-h.
const bar = document.querySelector('.topbar');
if (bar) new ResizeObserver(() => root.style.setProperty('--topbar-h', `${Math.round(bar.getBoundingClientRect().height)}px`)).observe(bar);

media.addEventListener('change', () => { if (state.theme === 'system') apply(); });
mount();
apply();
