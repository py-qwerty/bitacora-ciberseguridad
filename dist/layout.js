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
addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; followCurrent(); }); }, { passive: true });

apply();
