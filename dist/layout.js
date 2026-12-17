// Controles de diseño en escritorio (≥1024 px), en la barra superior:
// · botón ☰ que colapsa el menú lateral a una columna de iconos;
// · «Índice» con tres modos para el índice de apartados: lateral, arriba (barra fina) u oculto.
// Se guarda en localStorage («ui:layout») y se aplica con body.nav-collapsed y body[data-idx].
const KEY = 'ui:layout';
const DEF = { nav: 'open', idx: 'side' };
const body = document.body;

function load() {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; }
}
let state = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

const ICONS = {
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>',
  side: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 8h4M6 12h4M6 16h4M13 4v16"/></svg>',
  top: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 6.5h2M10 6.5h2M14 6.5h2"/></svg>',
  off: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M4 4l16 16"/></svg>',
};
const MODES = [['side', 'Índice lateral'], ['top', 'Índice arriba'], ['off', 'Ocultar índice']];

const inner = document.querySelector('.topbar-inner');
const navBtn = document.createElement('button');
navBtn.type = 'button';
navBtn.className = 'lay-nav-btn';
navBtn.innerHTML = ICONS.menu;
const idxCtl = document.createElement('div');
idxCtl.className = 'lay-idx';
idxCtl.setAttribute('role', 'group');
idxCtl.setAttribute('aria-label', 'Posición del índice de apartados');
idxCtl.innerHTML = `<span class="lay-idx-label" aria-hidden="true">Índice</span>${MODES.map(([m, label]) =>
  `<button type="button" data-idx="${m}" title="${label}" aria-label="${label}">${ICONS[m]}</button>`).join('')}`;

if (inner) {
  inner.prepend(navBtn);
  // Junto al menú «Apariencia» (theme.js crea .topbar-tools antes de que cargue este módulo).
  const tools = inner.querySelector('.topbar-tools');
  if (tools) tools.prepend(idxCtl); else inner.append(idxCtl);
}

function apply() {
  const collapsed = state.nav === 'collapsed';
  body.classList.toggle('nav-collapsed', collapsed);
  navBtn.setAttribute('aria-pressed', String(collapsed));
  const label = collapsed ? "Expandir menú lateral" : "Colapsar menú lateral";
  navBtn.title = label; navBtn.setAttribute("aria-label", label);
  body.dataset.idx = state.idx;
  idxCtl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.idx === state.idx)));
}

navBtn.addEventListener('click', () => { state.nav = state.nav === 'collapsed' ? 'open' : 'collapsed'; save(); apply(); });
idxCtl.addEventListener('click', e => {
  const b = e.target.closest('button[data-idx]');
  if (!b) return;
  state.idx = b.dataset.idx; save(); apply(); followCurrent();
});

// Con el menú colapsado solo se ven los iconos: el nombre va en el tooltip.
const titleNav = () => document.querySelectorAll('.bottom-nav a, .bottom-nav .ai-launch').forEach(a => { if (!a.title) a.title = a.textContent.trim(); });
titleNav();
addEventListener('load', titleNav);

// El control «Índice» solo aparece en páginas que tienen índice de apartados.
// En modo «arriba» cada enlace lleva su título como tooltip (solo se ve el número).
const main = document.getElementById('main');
function scan() {
  const index = document.querySelector('.tema-index');
  body.classList.toggle('has-tema-index', !!index);
  index?.querySelectorAll('a:not([title])').forEach(a => {
    const t = a.querySelector('span:nth-child(2)');
    if (t) a.title = t.textContent.trim();
  });
}
if (main) new MutationObserver(scan).observe(main, { childList: true });
scan();

// En la barra superior el apartado actual se mantiene a la vista desplazando la barra en horizontal.
let frame = 0;
function followCurrent() {
  if (state.idx !== 'top') return;
  const ol = document.querySelector('.tema-index ol');
  const cur = ol?.querySelector('a[aria-current]');
  if (!ol || !cur) return;
  const li = cur.parentElement;
  const left = li.offsetLeft - ol.offsetLeft, right = left + li.offsetWidth;
  if (left < ol.scrollLeft + 24 || right > ol.scrollLeft + ol.clientWidth - 24)
    ol.scrollTo({ left: left - ol.clientWidth / 3 });
}
// Si la barra no cabe, la rueda del ratón la desplaza en horizontal (no tiene barra de desplazamiento visible).
document.addEventListener('wheel', e => {
  if (state.idx !== 'top' || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  const ol = e.target.closest?.('.tema-index ol');
  if (!ol || ol.scrollWidth <= ol.clientWidth) return;
  const max = ol.scrollWidth - ol.clientWidth;
  if ((e.deltaY < 0 && ol.scrollLeft <= 0) || (e.deltaY > 0 && ol.scrollLeft >= max)) return;
  e.preventDefault(); ol.scrollLeft += e.deltaY;
}, { passive: false });
addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; followCurrent(); }); }, { passive: true });

apply();

// ── Ancho del texto ajustable arrastrando ─────────────────────────────────────
// Dos asas en los bordes de la columna de texto de los temas (.tema-section-content). Arrastrar
// una estrecha o ensancha el texto por los dos lados a la vez (queda centrado en su columna; la de
// preguntas, si está visible, no se toca). Doble clic: ancho completo. Flechas: 40 px por lado.
// Se guarda en ui:layout.readW.
const MIN_W = 520;
const desktop = matchMedia('(min-width: 1024px)');
const grips = ['left', 'right'].map(side => {
  const g = document.createElement('div');
  g.className = `lay-grip lay-grip-${side}`;
  g.setAttribute('role', 'separator');
  g.setAttribute('aria-orientation', 'vertical');
  g.setAttribute('aria-label', 'Ancho del texto');
  g.tabIndex = 0;
  g.title = 'Arrastra para ajustar el ancho del texto · doble clic: ancho completo';
  g.hidden = true;
  document.body.append(g);
  return g;
});
const article = () => document.querySelector('.tema-layout > .tema-body');
// La columna de texto visible ahora mismo en pantalla (o la primera).
function textCol() {
  const cols = [...document.querySelectorAll('.tema-body .tema-section-content')];
  return cols.find(c => { const r = c.getBoundingClientRect(); return r.bottom > innerHeight * 0.3 && r.top < innerHeight * 0.7; }) || cols[0] || null;
}
// Ancho disponible para el texto: el de su celda de la rejilla (sin la columna de preguntas).
function maxW(col) {
  const cell = col.parentElement;
  const q = cell.querySelector(':scope > .tema-section-questions');
  const side = q && getComputedStyle(q).display !== 'none' && getComputedStyle(cell).gridTemplateColumns.split(' ').length > 1;
  const cs = getComputedStyle(cell);
  return cell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (side ? q.getBoundingClientRect().width + parseFloat(cs.columnGap || 0) : 0);
}

function applyWidth() {
  const w = state.readW;
  if (w) document.documentElement.style.setProperty('--read-w', `${w}px`);
  else document.documentElement.style.removeProperty('--read-w');
  document.body.classList.toggle('read-narrow', !!w);
  placeGrips();
}
function setWidth(w, save = false) {
  const col = textCol();
  const limit = col ? maxW(col) : Infinity;
  state.readW = !w || w >= limit - 8 ? null : Math.max(MIN_W, Math.round(w));
  if (save) saveState();
  applyWidth();
}
function saveState() { save(); }

let gripFrame = 0;
function placeGrips() {
  const a = desktop.matches && article() ? textCol() : null;
  if (!a) { grips.forEach(g => g.hidden = true); return; }
  const r = a.getBoundingClientRect(), art = article().getBoundingClientRect();
  const top = Math.max(art.top, 0), bottom = Math.min(art.bottom, innerHeight);
  if (bottom - top < 80) { grips.forEach(g => g.hidden = true); return; }
  const y = top + (bottom - top) * 0.3; // por encima de la pestaña de Claude, que va centrada a la derecha
  grips[0].style.left = `${r.left - 14}px`;
  grips[1].style.left = `${r.right + 2}px`;
  grips.forEach(g => { g.hidden = false; g.style.top = `${y}px`; g.setAttribute('aria-valuenow', String(Math.round(r.width))); });
}
const queueGrips = () => { if (!gripFrame) gripFrame = requestAnimationFrame(() => { gripFrame = 0; placeGrips(); }); };
addEventListener('scroll', queueGrips, { passive: true });
addEventListener('resize', queueGrips);
desktop.addEventListener('change', queueGrips);
new ResizeObserver(queueGrips).observe(document.body);
if (main) new MutationObserver(queueGrips).observe(main, { childList: true });

grips.forEach(g => {
  g.addEventListener('pointerdown', e => {
    const a = textCol(); if (!a) return;
    e.preventDefault();
    g.setPointerCapture(e.pointerId);
    body.classList.add('lay-dragging');
    const r = a.getBoundingClientRect();
    const center = r.left + r.width / 2;
    const move = ev => setWidth(2 * Math.abs(ev.clientX - center));
    const up = () => {
      g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      body.classList.remove('lay-dragging'); saveState();
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
  g.addEventListener('dblclick', () => setWidth(null, true));
  g.addEventListener('keydown', e => {
    const a = textCol(); if (!a) return;
    const cur = a.getBoundingClientRect().width;
    const out = g.classList.contains('lay-grip-left') ? e.key === 'ArrowLeft' : e.key === 'ArrowRight';
    const inn = g.classList.contains('lay-grip-left') ? e.key === 'ArrowRight' : e.key === 'ArrowLeft';
    if (out || inn) { e.preventDefault(); setWidth(cur + (out ? 80 : -80), true); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setWidth(e.key === 'End' ? null : MIN_W, true); }
  });
});
applyWidth();
