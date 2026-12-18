// Pomodoro flotante: vive fuera del router, así sigue corriendo al cambiar de página.
// El estado guarda marcas de tiempo absolutas, por lo que sobrevive a recargas y pestañas en segundo plano.
const KEY = 'bitacora-ciber:v1:pomodoro';
const MODES = {
  focus: { label: 'Concentración', short: 'Foco', color: 'var(--color-primary)' },
  short: { label: 'Descanso corto', short: 'Pausa', color: 'var(--color-secondary)' },
  long: { label: 'Descanso largo', short: 'Descanso', color: 'var(--color-success)' }
};
const DEFAULTS = { focus: 25, short: 5, long: 15, every: 4 };
const clamp = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const today = () => new Date().toLocaleDateString('sv-SE');
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

let st = load();
function load() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const cfg = {
    focus: clamp(raw.cfg?.focus, 1, 120, DEFAULTS.focus), short: clamp(raw.cfg?.short, 1, 60, DEFAULTS.short),
    long: clamp(raw.cfg?.long, 1, 90, DEFAULTS.long), every: clamp(raw.cfg?.every, 2, 8, DEFAULTS.every),
    sound: raw.cfg?.sound !== false, autoNext: raw.cfg?.autoNext === true,
    // Anti-distracción: solo actúa durante una fase de Foco.
    guardPause: raw.cfg?.guardPause !== false, guardBeep: raw.cfg?.guardBeep !== false, guardCount: raw.cfg?.guardCount !== false,
    autoStart: raw.cfg?.autoStart !== false, idleStop: raw.cfg?.idleStop !== false
  };
  const mode = MODES[raw.mode] ? raw.mode : 'focus';
  const total = cfg[mode] * 60000;
  return {
    cfg, mode, cycle: clamp(raw.cycle, 0, 99, 0),
    endsAt: Number.isFinite(raw.endsAt) ? raw.endsAt : null,
    left: Number.isFinite(raw.left) ? Math.min(total, Math.max(0, raw.left)) : total,
    day: raw.day === today() ? raw.day : today(), done: raw.day === today() ? clamp(raw.done, 0, 999, 0) : 0,
    minutes: raw.day === today() ? clamp(raw.minutes, 0, 99999, 0) : 0, open: false,
    awayMs: raw.day === today() ? clamp(raw.awayMs, 0, 864e5, 0) : 0,
    awayN: raw.day === today() ? clamp(raw.awayN, 0, 9999, 0) : 0,
    autoPaused: raw.autoPaused === true && !Number.isFinite(raw.endsAt) && raw.mode === 'focus'
  };
}
const save = () => { try { const { open, ...s } = st; localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const total = () => st.cfg[st.mode] * 60000;
const running = () => st.endsAt !== null;
const remaining = () => running() ? Math.max(0, st.endsAt - Date.now()) : st.left;

let audio;
function beep() {
  if (!st.cfg.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    [0, .22, .44].forEach((t, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
      o.type = 'sine'; o.frequency.value = i === 2 ? 880 : 660;
      g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.22, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + .2);
      o.connect(g).connect(audio.destination); o.start(at); o.stop(at + .22);
    });
  } catch {}
}
// Pitido de aviso mientras estás fuera: un buffer en bucle dentro del propio AudioContext,
// así no depende de setInterval (que el navegador frena en pestañas ocultas).
let alarm;
function alarmOn() {
  if (alarm) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.();
    const sr = audio.sampleRate, len = Math.round(sr * 2.5), buf = audio.createBuffer(1, len, sr), d = buf.getChannelData(0);
    // Dos tonos cortos (880 → 660 Hz) y silencio hasta completar 2,5 s.
    [[0, 880], [.18, 660]].forEach(([t0, f]) => {
      const a = Math.round(t0 * sr), n = Math.round(.14 * sr);
      for (let i = 0; i < n; i++) { const env = Math.min(1, i / 300, (n - i) / 300); d[a + i] = .28 * env * Math.sin(2 * Math.PI * f * i / sr); }
    });
    const src = audio.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(audio.destination); src.start(); alarm = src;
  } catch {}
}
function alarmOff() { try { alarm?.stop(); } catch {} alarm = null; }

function notify(title, body) {
  try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body, icon: 'assets/notebook.svg' }); } catch {}
}

function setMode(mode) { presentSince = null; st.autoPaused = false; st.mode = mode; st.endsAt = null; st.left = total(); save(); paint(); }
function start() {
  if (running()) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch {}
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch {}
  st.endsAt = Date.now() + (st.left > 0 ? st.left : total()); save(); paint();
}
function pause() { if (!running()) return; presentSince = null; st.left = remaining(); st.endsAt = null; st.autoPaused = false; save(); paint(); }
function reset() { presentSince = null; st.autoPaused = false; st.endsAt = null; st.left = total(); save(); paint(); }
function complete() {
  const wasFocus = st.mode === 'focus';
  if (st.day !== today()) { st.day = today(); st.done = 0; st.minutes = 0; st.awayMs = 0; st.awayN = 0; }
  if (wasFocus) { st.done++; st.minutes += st.cfg.focus; st.cycle++; }
  st.mode = wasFocus ? (st.cycle % st.cfg.every === 0 ? 'long' : 'short') : 'focus';
  st.endsAt = null; st.left = total();
  beep();
  notify(wasFocus ? '¡Pomodoro completado!' : 'Descanso terminado', wasFocus ? `Toca ${MODES[st.mode].label.toLowerCase()} (${st.cfg[st.mode]} min).` : 'Vuelve a concentrarte.');
  if (st.cfg.autoNext) { st.endsAt = Date.now() + st.left; }
  save(); paint(); announce(wasFocus ? `Pomodoro completado. ${MODES[st.mode].label}.` : 'Descanso terminado. Hora de concentrarse.');
}
function skip() { presentSince = null; st.autoPaused = false; st.endsAt = null; if (st.mode === 'focus') { st.mode = 'short'; } else st.mode = 'focus'; st.left = total(); save(); paint(); }

// ── Anti-distracción ───────────────────────────────────────────────
// «Fuera» = pestaña oculta (otra pestaña, ventana minimizada) o ventana sin foco (otra app).
// Solo cuenta durante el Foco: en los descansos puedes salir sin que pase nada.
let awaySince = null, awayTimer = null, toastTimer = null;
const isAway = () => document.hidden || !document.hasFocus();
const guardActive = () => st.mode === 'focus' && (running() || st.autoPaused);
const fmtDur = ms => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h} h ${m} min` : m ? `${m} min${r ? ` ${r} s` : ''}` : `${r} s`; };
function leave() {
  if (awaySince !== null || !guardActive()) return;
  awaySince = Date.now();
  if (st.cfg.guardPause && running()) { st.left = remaining(); st.endsAt = null; st.autoPaused = true; save(); }
  if (st.cfg.guardBeep) alarmOn();
  paint();
}
function comeBack() {
  if (awaySince === null) return;
  const ms = Date.now() - awaySince; awaySince = null; lastActivity = Date.now();
  alarmOff();
  if (st.day !== today()) { st.day = today(); st.done = 0; st.minutes = 0; st.awayMs = 0; st.awayN = 0; }
  if (st.cfg.guardCount) { st.awayMs += ms; st.awayN++; }
  let resumed = false;
  if (st.autoPaused) { st.autoPaused = false; st.endsAt = Date.now() + (st.left > 0 ? st.left : total()); resumed = true; }
  save(); paint();
  toast(`Has estado fuera ${fmtDur(ms)}${resumed ? ' · pomodoro reanudado' : ''}`);
}
// Al salir esperamos un instante (evita falsos positivos al abrir un diálogo del sistema);
// al volver se reacciona al momento.
function checkAway() {
  clearTimeout(awayTimer);
  if (isAway()) awayTimer = setTimeout(() => { if (isAway()) leave(); }, document.hidden ? 0 : 1200);
  else comeBack();
}
// Arranque automático: si llevas AUTO_MS seguidos dentro de la app sin pomodoro en marcha,
// arranca la fase que toque (Foco, o el descanso pendiente). Pausar a mano da otro minuto de margen.
const AUTO_MS = 60000;
let presentSince = null;
function autoStartCheck() {
  if (!st.cfg.autoStart || running() || st.autoPaused || isAway() || Date.now() - lastActivity >= 60000) { presentSince = null; return; }
  presentSince ??= Date.now();
  if (Date.now() - presentSince < AUTO_MS) return;
  presentSince = null;
  const resuming = st.left > 0 && st.left < total();
  st.endsAt = Date.now() + (st.left > 0 ? st.left : total()); save(); paint();
  toast(`Llevas 1 min en la app: ${resuming ? 'reanudo' : 'empiezo'} ${st.mode === 'focus' ? 'el Foco' : `el ${MODES[st.mode].label.toLowerCase()}`}`);
}

// Inactividad: si durante el Foco pasan IDLE_MS sin mover el ratón, hacer scroll, tocar ni teclear,
// se para solo y se devuelven esos minutos al reloj (no cuentan como estudio).
const IDLE_MS = 10 * 60000;
let lastActivity = Date.now(), idleStopped = null;
function activity() {
  lastActivity = Date.now();
  if (idleStopped !== null) {
    const ms = Date.now() - idleStopped.since; idleStopped = null;
    toast(`Pomodoro parado: estuviste ${fmtDur(ms)} sin mover el ratón ni hacer scroll. Esos minutos no cuentan.`);
  }
}
function idleCheck() {
  if (!st.cfg.idleStop || !running() || st.mode !== 'focus') return;
  const idle = Date.now() - lastActivity;
  if (idle < IDLE_MS) return;
  st.left = Math.min(total(), remaining() + idle); st.endsAt = null; st.autoPaused = false;
  idleStopped = { since: lastActivity }; presentSince = null;
  save(); paint(); announce('Pomodoro parado por inactividad.');
}

function toast(text) {
  const t = root?.querySelector('.pomo-toast'); if (!t) return;
  t.textContent = text; t.hidden = false; announce(text);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 7000);
}

let root, live;
function announce(t) { if (live) { live.textContent = ''; setTimeout(() => live.textContent = t, 50); } }

const R = 52, C = 2 * Math.PI * R;
function build() {
  root = document.createElement('div');
  root.className = 'pomo';
  root.innerHTML = `
  <p class="pomo-toast" role="status" hidden></p>
  <div class="pomo-bar">
    <button type="button" class="pomo-quick" data-act="toggle" hidden></button>
    <button type="button" class="pomo-fab" aria-expanded="false" aria-controls="pomo-panel" aria-label="Pomodoro">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5v3"/></svg>
      <span class="pomo-fab-time" hidden></span>
    </button>
  </div>
  <section id="pomo-panel" class="pomo-panel" role="dialog" aria-label="Temporizador Pomodoro" hidden>
    <header class="pomo-head"><h2>Pomodoro</h2><span class="pomo-count" title="Pomodoros completados hoy"></span>
      <button type="button" class="pomo-icon" data-act="settings" aria-label="Ajustes" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg></button>
      <button type="button" class="pomo-icon" data-act="close" aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="pomo-tabs" role="tablist" aria-label="Modo">
      ${Object.entries(MODES).map(([k, m]) => `<button type="button" role="tab" data-mode="${k}">${m.short}</button>`).join('')}
    </div>
    <div class="pomo-dial">
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="pomo-track" cx="60" cy="60" r="${R}"/><circle class="pomo-arc" cx="60" cy="60" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0" transform="rotate(-90 60 60)"/></svg>
      <div class="pomo-readout"><output class="pomo-time" role="timer" aria-live="off"></output><span class="pomo-label"></span></div>
    </div>
    <div class="pomo-dots" aria-hidden="true"></div>
    <div class="pomo-actions">
      <button type="button" class="pomo-icon" data-act="reset" aria-label="Reiniciar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/></svg></button>
      <button type="button" class="pomo-main" data-act="toggle"></button>
      <button type="button" class="pomo-icon" data-act="skip" aria-label="Saltar a la siguiente fase"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5l9 7-9 7zM18 5v14"/></svg></button>
    </div>
    <p class="pomo-stats"></p>
    <p class="pomo-away" hidden></p>
    <form class="pomo-settings" hidden>
      <label>Foco (min)<input type="number" name="focus" min="1" max="120" inputmode="numeric"></label>
      <label>Pausa corta<input type="number" name="short" min="1" max="60" inputmode="numeric"></label>
      <label>Pausa larga<input type="number" name="long" min="1" max="90" inputmode="numeric"></label>
      <label>Larga cada<input type="number" name="every" min="2" max="8" inputmode="numeric"></label>
      <label class="pomo-check"><input type="checkbox" name="sound"> Sonido al terminar</label>
      <label class="pomo-check"><input type="checkbox" name="autoNext"> Iniciar la siguiente fase sola</label>
      <fieldset class="pomo-guard"><legend>Anti-distracción (durante el Foco)</legend>
        <label class="pomo-check"><input type="checkbox" name="guardPause"> Pausar si salgo de la pestaña y reanudar al volver</label>
        <label class="pomo-check"><input type="checkbox" name="guardBeep"> Pitar mientras estoy fuera</label>
        <label class="pomo-check"><input type="checkbox" name="guardCount"> Contar el tiempo que paso fuera</label>
        <label class="pomo-check"><input type="checkbox" name="idleStop"> Parar si paso 10 min sin mover el ratón ni hacer scroll</label>
        <label class="pomo-check"><input type="checkbox" name="autoStart"> Empezar solo si llevo 1 min en la app sin pomodoro</label>
      </fieldset>
    </form>
    <span class="sr-only" role="status" aria-live="polite" id="pomo-live"></span>
  </section>`;
  document.body.append(root);
  live = root.querySelector('#pomo-live');
  const $ = s => root.querySelector(s);

  $('.pomo-fab').addEventListener('click', () => toggleOpen());
  root.addEventListener('click', e => {
    const b = e.target.closest('button[data-act],button[data-mode]'); if (!b || !root.contains(b)) return;
    if (b.dataset.mode) return setMode(b.dataset.mode);
    ({ toggle: () => running() ? pause() : start(), reset, skip, close: () => toggleOpen(false),
      settings: () => { const f = $('.pomo-settings'); f.hidden = !f.hidden; b.setAttribute('aria-pressed', String(!f.hidden)); } })[b.dataset.act]?.();
  });
  const form = $('.pomo-settings');
  form.addEventListener('change', () => {
    const d = new FormData(form), c = st.cfg;
    c.focus = clamp(d.get('focus'), 1, 120, c.focus); c.short = clamp(d.get('short'), 1, 60, c.short);
    c.long = clamp(d.get('long'), 1, 90, c.long); c.every = clamp(d.get('every'), 2, 8, c.every);
    c.sound = form.sound.checked; c.autoNext = form.autoNext.checked;
    c.guardPause = form.guardPause.checked; c.guardBeep = form.guardBeep.checked; c.guardCount = form.guardCount.checked; c.autoStart = form.autoStart.checked; c.idleStop = form.idleStop.checked;
    if (!c.guardPause && st.autoPaused) st.autoPaused = false;
    if (!running()) st.left = total();
    fillForm(); save(); paint();
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && st.open) { toggleOpen(false); $('.pomo-fab').focus(); } });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase() === 'p') toggleOpen();
  });
  document.addEventListener('click', e => { if (st.open && e.target.isConnected && !root.contains(e.target)) toggleOpen(false); });
  addEventListener('storage', e => { if (e.key === KEY) { const o = st.open; st = load(); st.open = o; paint(); } });
  document.addEventListener('visibilitychange', () => { checkAway(); tick(); });
  addEventListener('blur', checkAway); addEventListener('focus', checkAway); addEventListener('pageshow', checkAway);
  // Tras recargar, el navegador exige un gesto para poder sonar: lo desbloqueamos al primer clic/tecla.
  const unlock = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch {} };
  ['pointermove', 'pointerdown', 'wheel', 'scroll', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, activity, { capture: true, passive: true }));
  addEventListener('pointerdown', unlock, { capture: true }); addEventListener('keydown', unlock, { capture: true });
  fillForm();
}
function fillForm() {
  const f = root.querySelector('.pomo-settings'), c = st.cfg;
  ['focus', 'short', 'long', 'every'].forEach(k => { if (document.activeElement !== f[k]) f[k].value = c[k]; });
  f.sound.checked = c.sound; f.autoNext.checked = c.autoNext;
  f.guardPause.checked = c.guardPause; f.guardBeep.checked = c.guardBeep; f.guardCount.checked = c.guardCount; f.autoStart.checked = c.autoStart; f.idleStop.checked = c.idleStop;
}
function toggleOpen(v = !st.open) {
  st.open = v;
  root.querySelector('#pomo-panel').hidden = !v;
  root.querySelector('.pomo-fab').setAttribute('aria-expanded', String(v));
  root.classList.toggle('is-open', v);
}

const TITLE_PREFIX = /^(?:⚠ )?\d{1,}:\d{2} · [^—]+— /;
const fmtClock = ms => { const s = Math.floor(ms / 1000); return `⚠ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function paint() {
  if (!root) return;
  const $ = s => root.querySelector(s), rem = remaining(), frac = total() ? rem / total() : 0, m = MODES[st.mode];
  root.dataset.mode = st.mode; root.dataset.running = running();
  $('.pomo-time').textContent = fmt(rem);
  $('.pomo-label').textContent = m.label;
  $('.pomo-arc').style.strokeDashoffset = String(C * (1 - frac));
  $('.pomo-main').textContent = running() ? 'Pausar' : (rem < total() ? 'Reanudar' : 'Empezar');
  root.dataset.away = String(awaySince !== null);
  root.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === st.mode; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  const inCycle = st.cycle % st.cfg.every;
  $('.pomo-dots').innerHTML = Array.from({ length: st.cfg.every }, (_, i) => `<i class="${i < inCycle ? 'on' : ''}${i === inCycle && st.mode === 'focus' ? ' now' : ''}"></i>`).join('');
  $('.pomo-count').textContent = `${st.done} hoy`;
  $('.pomo-stats').textContent = st.done ? `Hoy: ${st.done} ${st.done === 1 ? 'pomodoro' : 'pomodoros'} · ${st.minutes >= 60 ? `${Math.floor(st.minutes / 60)} h ${st.minutes % 60} min` : `${st.minutes} min`} de foco` : 'Aún no has completado ningún pomodoro hoy.';
  const aw = $('.pomo-away');
  aw.hidden = !st.cfg.guardCount || !st.awayN;
  aw.textContent = `Hoy fuera de la app: ${fmtDur(st.awayMs)} en ${st.awayN} ${st.awayN === 1 ? 'salida' : 'salidas'}`;
  const pill = $('.pomo-fab-time'), paused = !running() && rem < total();
  pill.hidden = !running() && !paused; pill.textContent = fmt(rem);
  const quick = $('.pomo-quick');
  quick.hidden = !running() && !paused;
  quick.setAttribute('aria-label', running() ? 'Pausar el pomodoro' : 'Reanudar el pomodoro');
  quick.title = running() ? 'Pausar' : 'Reanudar';
  quick.innerHTML = running()
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5l10 6.5-10 6.5z"/></svg>';
  const base = document.title.replace(TITLE_PREFIX, '');
  document.title = awaySince !== null ? `${fmtClock(Date.now() - awaySince)} · Fuera — ${base}`
    : running() ? `${fmt(rem)} · ${m.short} — ${base}` : base;
}
function tick() {
  // Si el Foco termina o se reinicia estando fuera, deja de pitar (guarda el tiempo contado hasta ahí).
  if (awaySince !== null && !guardActive()) {
    if (st.cfg.guardCount) { st.awayMs += Date.now() - awaySince; st.awayN++; }
    awaySince = null; alarmOff(); save();
  }
  idleCheck();
  if (running() && Date.now() >= st.endsAt) complete();
  else if (running() || awaySince !== null || root?.classList.contains('is-open')) paint();
  autoStartCheck();
}

export function initPomodoro() {
  if (root) return;
  build(); paint();
  if (running() && Date.now() >= st.endsAt) complete();
  setInterval(tick, 500);
  checkAway();
}
