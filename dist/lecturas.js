// Widgets interactivos de las «Lecturas para profundizar» (TFM). Se cargan solo en /lectura/<id>.
// Cada bloque {"type":"widget","name":"…"} se pinta como <div data-widget="…"> y aquí se monta.
// Todo funciona sin red ni librerías: canvas 2D + BigInt.

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const pal = () => ({
  fg: css('--color-text') || '#1d2b33', mu: css('--color-muted') || '#66757d', pr: css('--color-primary') || '#103f4f',
  se: css('--color-secondary') || '#1b7f79', bad: css('--color-danger') || '#b23b3b', ok: css('--color-success') || '#2f8a4c',
  warn: css('--color-warning') || '#c98a12', bd: css('--color-border') || '#d6dde0', bg: css('--color-surface') || '#fff',
});
const FONT = () => getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (root, s) => root.querySelector(s);
const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mod = (a, m) => ((a % m) + m) % m;
const inv = (a, m) => { // inverso modular (números pequeños)
  a = mod(a, m); let [r0, r1, t0, t1] = [m, a, 0, 1];
  while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; }
  return r0 === 1 ? mod(t0, m) : null;
};

// Lienzo que se adapta al ancho, a la densidad de píxeles y al tema claro/oscuro.
const redrawers = new Set();
let themeObs = null;
function stage(host, ratio, draw, maxH = 460) {
  const c = document.createElement('canvas');
  c.className = 'lw-canvas';
  host.appendChild(c);
  const ctx = c.getContext('2d');
  const st = { c, ctx, w: 0, h: 0, draw };
  st.fit = () => {
    const w = Math.max(240, host.clientWidth);
    const h = Math.round(Math.min(w * ratio, maxH));
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    c.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    st.w = w; st.h = h;
  };
  st.redraw = () => { if (!c.isConnected) { redrawers.delete(st.redraw); return; } st.fit(); st.draw(st); };
  redrawers.add(st.redraw);
  if (typeof ResizeObserver === 'function') {
    let last = 0;
    new ResizeObserver(() => { const w = host.clientWidth; if (Math.abs(w - last) > 1) { last = w; st.redraw(); } }).observe(host);
  }
  if (!themeObs && typeof MutationObserver === 'function') {
    themeObs = new MutationObserver(() => redrawers.forEach(f => f()));
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-contrast', 'style'] });
  }
  st.fit();
  return st;
}
function text(ctx, s, x, y, { color, size = 13, weight = 400, align = 'center', base = 'middle' } = {}) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${FONT()}`; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
function dot(ctx, x, y, r, fill, stroke) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function line(ctx, x1, y1, x2, y2, color, width = 2, dash = []) {
  ctx.beginPath(); ctx.setLineDash(dash); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.setLineDash([]);
}
function animate(ms, step, done) { // step(t) con t de 0 a 1
  if (REDUCED) { // «Reducir movimiento»: sin transiciones suaves, pero sí paso a paso (si no, parece que no hace nada)
    const frames = Math.max(2, Math.round(ms / 650)); let i = 0;
    step(0);
    const id = setInterval(() => { i++; step(Math.min(1, i / frames)); if (i >= frames) { clearInterval(id); done?.(); } }, 650);
    return () => clearInterval(id);
  }
  let start = null, id = 0, alive = true;
  const tick = now => { if (!alive) return; start ??= now; const t = Math.min(1, (now - start) / ms); step(t); if (t < 1) id = requestAnimationFrame(tick); else done?.(); };
  id = requestAnimationFrame(tick);
  return () => { alive = false; cancelAnimationFrame(id); };
}

// Curva sobre los reales dibujada como contorno de F(x,y) = y² − x³ − a·x − b (marching squares).
function drawRealCurve(ctx, view, a, b, color, width = 2.5) {
  const { x0, x1, y0, y1, W, H } = view;
  const step = 3, cols = Math.ceil(W / step) + 1, rows = Math.ceil(H / step) + 1;
  const F = new Float64Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = x0 + (i * step / W) * (x1 - x0), y = y1 - (j * step / H) * (y1 - y0);
    F[j * cols + i] = y * y - x * x * x - a * x - b;
  }
  ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
  const lerp = (fa, fb) => fa / (fa - fb);
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const f00 = F[j * cols + i], f10 = F[j * cols + i + 1], f01 = F[(j + 1) * cols + i], f11 = F[(j + 1) * cols + i + 1];
    const px = i * step, py = j * step, e = [];
    if ((f00 > 0) !== (f10 > 0)) e.push([px + step * lerp(f00, f10), py]);
    if ((f10 > 0) !== (f11 > 0)) e.push([px + step, py + step * lerp(f10, f11)]);
    if ((f01 > 0) !== (f11 > 0)) e.push([px + step * lerp(f01, f11), py + step]);
    if ((f00 > 0) !== (f01 > 0)) e.push([px, py + step * lerp(f00, f01)]);
    if (e.length >= 2) { ctx.moveTo(e[0][0], e[0][1]); ctx.lineTo(e[1][0], e[1][1]); }
    if (e.length === 4) { ctx.moveTo(e[2][0], e[2][1]); ctx.lineTo(e[3][0], e[3][1]); }
  }
  ctx.stroke();
}
function axes(ctx, view, P) {
  const { X, Y, W, H } = view;
  line(ctx, 0, Y(0), W, Y(0), P.bd, 1.2); line(ctx, X(0), 0, X(0), H, P.bd, 1.2);
  text(ctx, 'x', W - 10, Y(0) - 10, { color: P.mu, size: 12 });
  text(ctx, 'y', X(0) + 10, 10, { color: P.mu, size: 12 });
}
function makeView(st, x0, x1, y0, y1) {
  const W = st.w, H = st.h;
  return { x0, x1, y0, y1, W, H, X: x => (x - x0) / (x1 - x0) * W, Y: y => (y1 - y) / (y1 - y0) * H, ix: px => x0 + px / W * (x1 - x0), iy: py => y1 - py / H * (y1 - y0) };
}

// ───────────────────────── 1. Aritmética modular en un reloj
function modReloj(host) {
  host.innerHTML = `<div class="lw-controls">
    <label>Módulo $p$ <select data-k="p"><option>7</option><option selected>12</option><option>13</option><option>17</option></select></label>
    <label>$a$ <input data-k="a" type="number" value="9" min="0" max="99"></label>
    <label>$b$ <input data-k="b" type="number" value="5" min="0" max="99"></label>
    <span class="lw-seg" role="group" aria-label="Operación"><button type="button" data-op="+" aria-pressed="true">a + b</button><button type="button" data-op="×" aria-pressed="false">a × b</button><button type="button" data-op="inv" aria-pressed="false">inverso de a</button></span>
  </div>`;
  const out = document.createElement('p'); out.className = 'lw-out';
  let op = '+', path = [], shown = 0, cancel = () => {};
  const st = stage(host, 0.62, draw, 380);
  host.appendChild(out);
  const val = k => Math.max(0, Math.min(99, parseInt($(host, `[data-k="${k}"]`).value, 10) || 0));
  function draw(st) {
    const { ctx, w, h } = st, P = pal(); ctx.clearRect(0, 0, w, h);
    const p = Number($(host, '[data-k="p"]').value), cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 34;
    const pos = i => [cx + R * Math.sin(2 * Math.PI * i / p), cy - R * Math.cos(2 * Math.PI * i / p)];
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = P.bd; ctx.lineWidth = 2; ctx.stroke();
    // recorrido hecho hasta ahora
    const done = Math.floor(shown), frac = shown - done;
    ctx.strokeStyle = P.se; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let s = 0; s < Math.min(done, path.length - 1); s++) arcStep(path[s], path[s + 1], 1);
    if (done < path.length - 1 && frac > 0) arcStep(path[done], path[done + 1], frac);
    function arcStep(from, to, f) {
      let d = mod(to - from, p) || p;
      const a0 = 2 * Math.PI * from / p - Math.PI / 2, a1 = a0 + 2 * Math.PI * d / p * f;
      ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
    }
    for (let i = 0; i < p; i++) {
      const [x, y] = pos(i), end = path.length && i === path[path.length - 1] && shown >= path.length - 1, start = path.length && i === path[0];
      dot(ctx, x, y, end ? 15 : 12, end ? P.se : P.bg, end ? P.se : start ? P.pr : P.bd);
      text(ctx, String(i), x, y + 0.5, { color: end ? '#fff' : P.fg, size: 13, weight: end || start ? 700 : 500 });
    }
    text(ctx, `mod ${p}`, cx, cy, { color: P.mu, size: 15, weight: 600 });
  }
  function run() {
    cancel();
    const p = Number($(host, '[data-k="p"]').value), a = val('a'), b = val('b');
    let msg;
    if (op === '+') {
      const n = b <= 2 * p ? b : (b % p) + p; // las vueltas completas de más no cambian el resultado
      path = [mod(a, p)]; for (let i = 0; i < n; i++) path.push(mod(path[path.length - 1] + 1, p));
      msg = `$${a} + ${b} = ${a + b}$, y ${a + b} entre ${p} da de resto <b>${mod(a + b, p)}</b>. Por eso $${a} + ${b} \\equiv ${mod(a + b, p)} \\pmod{${p}}$: avanzas ${b} pasos y, al pasar por ${p}, la cuenta vuelve a empezar en 0${n < b ? ' (las vueltas completas de más no cambian nada)' : ''}.`;
    } else if (op === '×') {
      path = [0]; for (let i = 0; i < Math.min(b, 30); i++) path.push(mod(path[path.length - 1] + a, p));
      msg = `$${a} \\times ${b}$ es sumar ${a} un total de ${b} veces: $${a * b}$, que módulo ${p} queda en <b>${mod(a * b, p)}</b>.`;
    } else {
      const x = inv(a, p);
      if (!mod(a, p)) { path = [0]; msg = `El 0 no tiene inverso: $0 \\times x = 0$, nunca 1.`; }
      else if (x === null) { path = [0]; for (let i = 1; i < p; i++) path.push(mod(a * i, p)); msg = `${a} no tiene inverso módulo ${p}: comparten un divisor y ningún múltiplo cae en el 1. Por eso en criptografía se usa un <b>$p$ primo</b>: así todo número salvo el 0 tiene inverso.`; }
      else { path = [0]; for (let i = 1; i <= x; i++) path.push(mod(a * i, p)); msg = `Saltando de ${mod(a, p)} en ${mod(a, p)}, a los <b>${x}</b> saltos caes en el 1: $${a} \\times ${x} = ${a * x} \\equiv 1 \\pmod{${p}}$. Así que $${a}^{-1} = ${x}$. «Dividir entre ${a}» es multiplicar por ${x}.`; }
    }
    out.innerHTML = msg;
    shown = 0;
    const steps = path.length - 1;
    cancel = animate(Math.min(400 * steps, 6000), t => { shown = t * steps; st.redraw(); });
  }
  host.addEventListener('change', run);
  host.addEventListener('input', e => { if (e.target.type === 'number') run(); });
  host.querySelectorAll('[data-op]').forEach(bt => bt.addEventListener('click', () => {
    op = bt.dataset.op; host.querySelectorAll('[data-op]').forEach(x => x.setAttribute('aria-pressed', String(x === bt))); run();
  }));
  run();
}

// ───────────────────────── 2. La forma de la curva según a y b
function ecReal(host) {
  host.innerHTML = `<div class="lw-controls">
    <label class="lw-range">$a =$ <output data-o="a">0</output><input data-k="a" type="range" min="-5" max="5" step="0.1" value="0"></label>
    <label class="lw-range">$b =$ <output data-o="b">7</output><input data-k="b" type="range" min="-5" max="8" step="0.1" value="7"></label>
    <span class="lw-seg"><button type="button" data-pre="0,7">Bitcoin: a=0, b=7</button><button type="button" data-pre="-3,1">Dos trozos</button><button type="button" data-pre="-3,2">Singular</button></span>
  </div>`;
  const out = document.createElement('p'); out.className = 'lw-out';
  const st = stage(host, 0.6, draw, 420);
  host.appendChild(out);
  const get = k => Number($(host, `[data-k="${k}"]`).value);
  function draw(st) {
    const { ctx, w, h } = st, P = pal(), a = get('a'), b = get('b');
    ctx.clearRect(0, 0, w, h);
    const v = makeView(st, -4, 4, -9, 9);
    axes(ctx, v, P);
    const disc = 4 * a ** 3 + 27 * b ** 2, sing = Math.abs(disc) < 0.05;
    drawRealCurve(ctx, v, a, b, sing ? P.bad : P.se, 3);
    $(host, '[data-o="a"]').textContent = a.toFixed(1); $(host, '[data-o="b"]').textContent = b.toFixed(1);
    out.innerHTML = `$y^2 = x^3 ${a < 0 ? '-' : '+'} ${Math.abs(a).toFixed(1)}\\,x ${b < 0 ? '-' : '+'} ${Math.abs(b).toFixed(1)}$ · $4a^3 + 27b^2 = ${disc.toFixed(2)}$ → ` +
      (sing ? `<b class="lw-bad">vale 0: curva «singular»</b>, con un pico o un lazo donde la tangente no está definida. No sirve para criptografía.`
        : `distinto de 0: curva válida. Fíjate en que siempre es <b>simétrica respecto al eje $x$</b>: si $(x, y)$ está en la curva, $(x, -y)$ también.`);
  }
  host.addEventListener('input', () => st.redraw());
  host.querySelectorAll('[data-pre]').forEach(bt => bt.addEventListener('click', () => {
    const [a, b] = bt.dataset.pre.split(',');
    $(host, '[data-k="a"]').value = a; $(host, '[data-k="b"]').value = b; st.redraw();
  }));
  st.redraw();
}

// ───────────────────────── 3. Sumar puntos: cuerda y tangente (y² = x³ + 7 sobre los reales)
function ecSuma(host) {
  host.innerHTML = `<div class="lw-controls">
    <span class="lw-hint">Arrastra $P$ y $Q$ por la curva.</span>
    <label class="lw-check"><input type="checkbox" data-k="dbl"> Doblar ($Q = P$): tangente</label>
    <button type="button" class="lw-btn" data-act="play">▶ Ver la suma paso a paso</button>
  </div>`;
  const out = document.createElement('p'); out.className = 'lw-out';
  const pt = y => ({ x: Math.cbrt(y * y - 7), y });
  let yP = -2.2, yQ = 3.6, phase = 4, cancel = () => {};
  const st = stage(host, 0.66, draw, 460);
  host.appendChild(out);
  let v;
  function geometry() {
    const P = pt(yP), dbl = $(host, '[data-k="dbl"]').checked, Q = dbl ? P : pt(yQ);
    let lam, vertical = false;
    if (dbl) { if (Math.abs(P.y) < 1e-9) vertical = true; else lam = 3 * P.x * P.x / (2 * P.y); }
    else if (Math.abs(Q.x - P.x) < 1e-9) vertical = true;
    else lam = (Q.y - P.y) / (Q.x - P.x);
    if (vertical) return { P, Q, dbl, vertical };
    const x3 = lam * lam - P.x - Q.x, y3 = lam * (P.x - x3) - P.y;
    return { P, Q, dbl, lam, R: { x: x3, y: y3 }, mR: { x: x3, y: -y3 } };
  }
  function draw(st) {
    const { ctx, w, h } = st, C = pal(); ctx.clearRect(0, 0, w, h);
    v = makeView(st, -3, 6, -13, 13);
    axes(ctx, v, C);
    drawRealCurve(ctx, v, 0, 7, C.se, 3);
    const g = geometry(), { X, Y } = v;
    if (g.vertical) {
      line(ctx, X(g.P.x), 0, X(g.P.x), h, C.bad, 2, [6, 5]);
    } else {
      const f = x => g.P.y + g.lam * (x - g.P.x);
      const t1 = Math.min(1, phase), xa = v.x0, xb = v.x1;
      const xs = xa + (xb - xa) * 0, xe = xa + (xb - xa) * t1;
      if (phase > 0) line(ctx, X(xs), Y(f(xs)), X(xe), Y(f(xe)), C.pr, 2);
      if (phase >= 1) {
        dot(ctx, X(g.mR.x), Y(g.mR.y), 6, C.bg, C.mu);
        text(ctx, '−R', X(g.mR.x) - 12, Y(g.mR.y) - 14, { color: C.mu, size: 13, weight: 700, align: 'right' });
      }
      if (phase > 1) {
        const t = Math.min(1, phase - 1), yy = g.mR.y + (g.R.y - g.mR.y) * t;
        line(ctx, X(g.R.x), Y(g.mR.y), X(g.R.x), Y(yy), C.bad, 2, [5, 4]);
      }
      if (phase >= 2.999) {
        dot(ctx, X(g.R.x), Y(g.R.y), 8, C.bad);
        text(ctx, g.dbl ? 'R = 2P' : 'R = P + Q', X(g.R.x) - 14, Y(g.R.y) + 4, { color: C.bad, size: 14, weight: 700, align: 'right' });
      }
    }
    dot(ctx, X(g.P.x), Y(g.P.y), 9, C.pr);
    text(ctx, 'P', X(g.P.x) - 16, Y(g.P.y) - 12, { color: C.pr, size: 15, weight: 700 });
    if (!g.dbl) { dot(ctx, X(g.Q.x), Y(g.Q.y), 9, C.warn); text(ctx, 'Q', X(g.Q.x) - 16, Y(g.Q.y) - 12, { color: C.warn, size: 15, weight: 700 }); }
    const f2 = n => (Math.round(n * 100) / 100).toFixed(2), fp = n => n < 0 ? `(${f2(n)})` : f2(n);
    out.innerHTML = g.vertical
      ? `La recta es <b>vertical</b>: no corta la curva en un tercer punto. Por convenio, el resultado es $\\mathcal{O}$, el «punto en el infinito», que hace de cero: $P + (-P) = \\mathcal{O}$.`
      : `$P = (${f2(g.P.x)}, ${f2(g.P.y)})$${g.dbl ? '' : ` · $Q = (${f2(g.Q.x)}, ${f2(g.Q.y)})$`} · pendiente $\\lambda = ${f2(g.lam)}$ → ` +
        `$${g.dbl ? '2P' : 'P + Q'} = \\mathbf{(${f2(g.R.x)},\\ ${f2(g.R.y)})}$. Comprueba: $x_3 = \\lambda^2 - x_1 - x_2 = ${f2(g.lam ** 2)} - ${fp(g.P.x)} - ${fp(g.Q.x)} = ${f2(g.R.x)}$.`;
  }
  function play() {
    cancel(); phase = 0;
    cancel = animate(2600, t => { phase = t * 3; st.redraw(); });
  }
  let drag = null;
  const pick = e => { const r = st.c.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; };
  st.c.addEventListener('pointerdown', e => {
    const { px, py } = pick(e), g = geometry();
    const d = p => Math.hypot(v.X(p.x) - px, v.Y(p.y) - py);
    drag = g.dbl || d(g.P) <= d(g.Q) ? 'P' : 'Q';
    st.c.setPointerCapture(e.pointerId); move(e);
  });
  const move = e => {
    if (!drag) return;
    const y = Math.max(-12.5, Math.min(12.5, v.iy(pick(e).py)));
    if (drag === 'P') yP = y; else yQ = y;
    cancel(); phase = 4; st.redraw();
  };
  st.c.addEventListener('pointermove', move);
  st.c.addEventListener('pointerup', () => { drag = null; });
  st.c.style.touchAction = 'none';
  $(host, '[data-k="dbl"]').addEventListener('change', () => { cancel(); phase = 4; st.redraw(); });
  $(host, '[data-act="play"]').addEventListener('click', play);
  st.redraw();
}

// ───────────────────────── Curva y² = x³ + 7 sobre F_p (números pequeños)
function smallCurve(p) {
  const pts = [];
  for (let x = 0; x < p; x++) for (let y = 0; y < p; y++) if (mod(y * y - x * x * x - 7, p) === 0) pts.push([x, y]);
  const add = (A, B) => {
    if (!A) return B; if (!B) return A;
    if (A[0] === B[0] && mod(A[1] + B[1], p) === 0) return null;
    const lam = A[0] === B[0] && A[1] === B[1] ? mod(3 * A[0] * A[0] * inv(2 * A[1], p), p) : mod((B[1] - A[1]) * inv(B[0] - A[0], p), p);
    const x = mod(lam * lam - A[0] - B[0], p);
    return [x, mod(lam * (A[0] - x) - A[1], p)];
  };
  const mul = (k, A) => { let R = null; for (const bit of k.toString(2)) { R = add(R, R); if (bit === '1') R = add(R, A); } return R; };
  const order = A => { let k = 1, R = A; while (R) { R = add(R, A); k++; } return k; };
  const N = pts.length + 1;
  let G = pts[0], best = 0;
  for (const q of pts) { const o = order(q); if (o > best) { best = o; G = q; if (o === N) break; } }
  return { p, pts, add, mul, N, G, n: best };
}

// ───────────────────────── 4. La misma curva con números enteros módulo p
function ecFinita(host) {
  host.innerHTML = `<div class="lw-controls">
    <label>$p$ <select data-k="p"><option>17</option><option>43</option><option selected>97</option><option>127</option></select></label>
    <label class="lw-range lw-grow">$k =$ <output data-o="k">1</output><input data-k="k" type="range" min="1" max="79" value="1"></label>
    <button type="button" class="lw-btn" data-act="play">▶ Recorrer $k\\cdot G$</button>
  </div>`;
  const out = document.createElement('p'); out.className = 'lw-out';
  let E = smallCurve(97), cancel = () => {}, trail = 1;
  const st = stage(host, 0.78, draw, 560);
  host.appendChild(out);
  const kIn = $(host, '[data-k="k"]');
  function draw(st) {
    const { ctx, w, h } = st, C = pal(); ctx.clearRect(0, 0, w, h);
    const p = E.p, m = 26, side = Math.min(w - 2 * m, h - 2 * m), ox = (w - side) / 2, oy = (h + side) / 2;
    const X = x => ox + (x + 0.5) / p * side, Y = y => oy - (y + 0.5) / p * side;
    ctx.strokeStyle = C.bd; ctx.lineWidth = 1; ctx.strokeRect(ox, oy - side, side, side);
    line(ctx, ox, Y((p - 1) / 2), ox + side, Y((p - 1) / 2), C.bd, 1, [4, 5]);
    text(ctx, '0', ox - 8, oy + 10, { color: C.mu, size: 11 });
    text(ctx, String(p - 1), ox + side, oy + 12, { color: C.mu, size: 11 });
    text(ctx, String(p - 1), ox - 12, oy - side + 4, { color: C.mu, size: 11 });
    text(ctx, 'x →', ox + side / 2, oy + 14, { color: C.mu, size: 11 });
    const r = Math.max(2.2, Math.min(5, side / p / 2.6));
    for (const [x, y] of E.pts) dot(ctx, X(x), Y(y), r, C.mu);
    const k = Number(kIn.value);
    let prev = null, R = null;
    for (let i = 1; i <= k; i++) {
      R = E.add(R, E.G);
      if (R && prev && i > k - trail) line(ctx, X(prev[0]), Y(prev[1]), X(R[0]), Y(R[1]), C.se, 1.6);
      prev = R;
    }
    dot(ctx, X(E.G[0]), Y(E.G[1]), r + 3.5, C.pr);
    text(ctx, 'G', X(E.G[0]) + 12, Y(E.G[1]) - 10, { color: C.pr, size: 13, weight: 700 });
    if (R) { dot(ctx, X(R[0]), Y(R[1]), r + 5, C.bad); text(ctx, `${k}G`, X(R[0]) + 14, Y(R[1]) + 14, { color: C.bad, size: 13, weight: 700, align: 'left' }); }
    $(host, '[data-o="k"]').textContent = k;
    const cyc = E.n === E.N ? `G recorre los ${E.N} puntos (contando $\\mathcal{O}$) antes de repetirse` : `G vuelve a $\\mathcal{O}$ tras ${E.n} pasos (el grupo tiene ${E.N} puntos)`;
    out.innerHTML = `$y^2 \\equiv x^3 + 7 \\pmod{${p}}$: <b>${E.pts.length} puntos</b> + $\\mathcal{O}$. $G = (${E.G[0]}, ${E.G[1]})$ · ` +
      (R ? `$${k}\\cdot G = \\mathbf{(${R[0]},\\ ${R[1]})}$` : `$${k}\\cdot G = \\mathcal{O}$: el ciclo vuelve a empezar`) + ` · ${cyc}. La línea discontinua marca la simetría: $(x, y)$ y $(x, p - y)$.`;
  }
  function setP() { cancel(); E = smallCurve(Number($(host, '[data-k="p"]').value)); kIn.max = String(E.n); kIn.value = '1'; trail = 1; st.redraw(); }
  $(host, '[data-k="p"]').addEventListener('change', setP);
  kIn.addEventListener('input', () => { cancel(); trail = 5; st.redraw(); });
  $(host, '[data-act="play"]').addEventListener('click', () => {
    cancel(); const n = E.n;
    cancel = animate(Math.min(n * 260, 16000), t => { const k = Math.max(1, Math.round(t * n)); trail = 6; kIn.value = String(k); st.redraw(); });
  });
  setP();
}

// ───────────────────────── 5. secp256k1 de verdad: de la clave privada a la pública (BigInt)
const SP = 2n ** 256n - 2n ** 32n - 977n;
const SN = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
const SG = [0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n, 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n];
const bmod = (a, m) => ((a % m) + m) % m;
function binv(a, m) { let [r0, r1, t0, t1] = [m, bmod(a, m), 0n, 1n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [t0, t1] = [t1, t0 - q * t1]; } return bmod(t0, m); }
function badd(A, B) {
  if (!A) return B; if (!B) return A;
  if (A[0] === B[0] && bmod(A[1] + B[1], SP) === 0n) return null;
  const lam = A[0] === B[0] ? bmod(3n * A[0] * A[0] * binv(2n * A[1], SP), SP) : bmod((B[1] - A[1]) * binv(B[0] - A[0], SP), SP);
  const x = bmod(lam * lam - A[0] - B[0], SP);
  return [x, bmod(lam * (A[0] - x) - A[1], SP)];
}
const hex = (n, len = 64) => n.toString(16).padStart(len, '0');
const group = s => s.replace(/(.{8})/g, '$1 ').trim();
function ecClave(host) {
  host.innerHTML = `<div class="lw-controls lw-col">
    <label class="lw-wide">Clave privada $d$ (decimal o 0x…) <input data-k="d" type="text" inputmode="text" spellcheck="false" autocomplete="off" value="1"></label>
    <span class="lw-seg"><button type="button" data-d="1">d = 1</button><button type="button" data-d="2">d = 2</button><button type="button" data-d="23">d = 23</button><button type="button" data-d="rnd">🎲 Aleatoria</button></span>
  </div><div class="lw-bits" aria-label="Bits de la clave y operaciones"></div><div class="lw-res"></div>`;
  const bitsBox = $(host, '.lw-bits'), res = $(host, '.lw-res'), input = $(host, '[data-k="d"]');
  function run() {
    let d;
    try { const s = input.value.trim().replace(/\s/g, ''); d = BigInt(s); } catch { res.innerHTML = '<p class="lw-out lw-bad">Escribe un número entero (por ejemplo 12345 o 0x1f).</p>'; bitsBox.innerHTML = ''; return; }
    if (d < 1n || d >= SN) { res.innerHTML = '<p class="lw-out lw-bad">d tiene que estar entre 1 y n − 1 (n ≈ 1,16 · 10⁷⁷).</p>'; bitsBox.innerHTML = ''; return; }
    const bits = d.toString(2);
    const t0 = performance.now();
    let R = SG, dbl = 0, add = 0;
    for (const b of bits.slice(1)) { R = badd(R, R); dbl++; if (b === '1') { R = badd(R, SG); add++; } }
    const ms = performance.now() - t0;
    const shown = bits.length > 48 ? bits.slice(0, 24) + '…' + bits.slice(-24) : bits;
    bitsBox.innerHTML = `<p class="lw-mini">d en binario (${bits.length} bits): cada <b>1</b> = doblar y sumar G · cada <b>0</b> = solo doblar</p><p class="lw-bitrow">${[...shown].map(c => c === '…' ? '<span class="lw-gap">…</span>' : `<span class="lw-bit b${c}">${c}</span>`).join('')}</p>`;
    const comp = (R[1] % 2n === 0n ? '02' : '03') + hex(R[0]);
    res.innerHTML = `<dl class="lw-kv">
      <div><dt>d (hex)</dt><dd><code>${group(hex(d))}</code></dd></div>
      <div><dt>Q = d·G · x</dt><dd><code>${group(hex(R[0]))}</code></dd></div>
      <div><dt>Q = d·G · y</dt><dd><code>${group(hex(R[1]))}</code></dd></div>
      <div><dt>Clave pública comprimida</dt><dd><code>${group(comp)}</code></dd></div>
    </dl><p class="lw-out">Hecho con <b>${dbl} dobles y ${add} sumas</b> en ${ms < 1 ? 'menos de 1' : Math.round(ms)} ms. Sumar G de uno en uno exigiría d − 1 ≈ <b>${d > 10n ** 12n ? '10^' + (d.toString().length - 1) : (d - 1n).toString()}</b> sumas. Ir al revés (de Q a d) no tiene atajo conocido: ese es el <b>problema del logaritmo discreto</b>.</p>
    <p class="lw-mini">⚠ Solo para aprender: no guardes dinero con una clave generada en una web.</p>`;
  }
  input.addEventListener('change', run);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  host.querySelectorAll('[data-d]').forEach(bt => bt.addEventListener('click', () => {
    if (bt.dataset.d === 'rnd') {
      const a = new Uint8Array(32); crypto.getRandomValues(a);
      let d = BigInt('0x' + [...a].map(b => b.toString(16).padStart(2, '0')).join(''));
      d = d % (SN - 1n) + 1n; input.value = '0x' + hex(d);
    } else input.value = bt.dataset.d;
    run();
  }));
  run();
}

// ───────────────────────── 6. ECDSA de juguete (F_97, n = 79) y el fallo de repetir el nonce
async function hashN(msg, n) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(msg));
    let z = 0n; for (const b of new Uint8Array(buf)) z = (z << 8n) | BigInt(b);
    return Number(z % BigInt(n));
  } catch { let z = 0; for (const ch of msg) z = (z * 31 + ch.codePointAt(0)) % n; return z; }
}
function ecdsaJuguete(host) {
  const E = smallCurve(97), n = E.n, G = E.G; // n = 79, primo
  host.innerHTML = `<div class="lw-controls">
    <label class="lw-range">clave privada $d =$ <output data-o="d">23</output><input data-k="d" type="range" min="1" max="${n - 1}" value="23"></label>
    <label class="lw-range">nonce $k =$ <output data-o="k">11</output><input data-k="k" type="range" min="1" max="${n - 1}" value="11"></label>
  </div><div class="lw-controls">
    <label class="lw-wide">Mensaje 1 <input data-k="m1" type="text" value="Pago 1 BTC a Ana"></label>
    <label class="lw-wide">Mensaje 2 <input data-k="m2" type="text" value="Pago 2 BTC a Luis"></label>
    <label class="lw-check"><input type="checkbox" data-k="same"> Error: firmar los dos con el <b>mismo</b> k</label>
  </div><div class="lw-two"><div class="lw-plot"></div><div class="lw-steps"></div></div>`;
  const plot = $(host, '.lw-plot'), steps = $(host, '.lw-steps');
  let marks = {};
  const st = stage(plot, 1, draw, 360);
  function draw(st) {
    const { ctx, w, h } = st, C = pal(); ctx.clearRect(0, 0, w, h);
    const p = 97, m = 14, side = Math.min(w, h) - 2 * m, ox = (w - side) / 2, oy = (h + side) / 2;
    const X = x => ox + (x + 0.5) / p * side, Y = y => oy - (y + 0.5) / p * side;
    ctx.strokeStyle = C.bd; ctx.strokeRect(ox, oy - side, side, side);
    for (const [x, y] of E.pts) dot(ctx, X(x), Y(y), 2.4, C.bd);
    const lab = [['G', marks.G, C.pr], ['Q', marks.Q, C.ok], ['R', marks.R, C.bad]];
    for (const [l, q, col] of lab) if (q) { dot(ctx, X(q[0]), Y(q[1]), 6.5, col); text(ctx, l, X(q[0]) + 11, Y(q[1]) - 9, { color: col, size: 13, weight: 700 }); }
  }
  const val = k => Number($(host, `[data-k="${k}"]`).value);
  const sign = (z, d, k) => { const R = E.mul(k, G); const r = R[0] % n; const s = mod(inv(k, n) * (z + r * d), n); return { R, r, s }; };
  async function run() {
    const d = val('d'), k1 = val('k'), same = $(host, '[data-k="same"]').checked;
    $(host, '[data-o="d"]').textContent = d; $(host, '[data-o="k"]').textContent = k1;
    let k2 = same ? k1 : mod(k1 * 5 + 17, n) || 1; if (!same && k2 === k1) k2 = mod(k1 + 1, n) || 1;
    const z1 = await hashN($(host, '[data-k="m1"]').value, n), z2 = await hashN($(host, '[data-k="m2"]').value, n);
    const Q = E.mul(d, G), f1 = sign(z1, d, k1), f2 = sign(z2, d, k2);
    marks = { G, Q, R: f1.R }; st.redraw();
    const P = q => `(${q[0]}, ${q[1]})`;
    let html = `<ol class="lw-ol">
      <li><b>Claves.</b> $d = ${d}$ (secreta) → $Q = d\\cdot G = ${P(Q)}$ (pública).</li>
      <li><b>Resumen del mensaje 1.</b> $z_1 = \\mathrm{hash}(m_1) \\bmod ${n} = ${z1}$ (con SHA-256).</li>
      <li><b>Firmar.</b> $R = k\\cdot G = ${k1}\\cdot G = ${P(f1.R)}$ → $r = ${f1.R[0]} \\bmod ${n} = ${f1.r}$; $s = k^{-1}(z + r\\,d) \\bmod ${n} = ${inv(k1, n)}\\cdot(${z1} + ${f1.r}\\cdot ${d}) \\bmod ${n} = ${f1.s}$. Firma: $\\mathbf{(r, s) = (${f1.r},\\ ${f1.s})}$.</li>`;
    if (!f1.r || !f1.s) html += `<li class="lw-bad">$r$ o $s$ ha salido 0: con esa $k$ no vale. En la práctica se elige otra $k$.</li></ol>`;
    else {
      const w = inv(f1.s, n), u1 = mod(z1 * w, n), u2 = mod(f1.r * w, n), Xp = E.add(E.mul(u1, G), E.mul(u2, Q));
      const okv = Xp && Xp[0] % n === f1.r;
      html += `<li><b>Verificar</b> (solo con $Q$, sin $d$): $w = s^{-1} = ${w}$; $u_1 = z\\,w = ${u1}$; $u_2 = r\\,w = ${u2}$; $u_1 G + u_2 Q = ${Xp ? P(Xp) : '\\mathcal{O}'}$ → $x \\bmod ${n} = ${Xp ? Xp[0] % n : '-'}$ ${okv ? '$= r$ ✅ firma válida' : '$\\neq r$ ❌'}</li>`;
      html += `<li><b>Firma 2</b> (mensaje 2, $z_2 = ${z2}$, $k = ${k2}$): $(r, s) = (${f2.r}, ${f2.s})$.</li></ol>`;
      if (same) {
        if (mod(f1.s - f2.s, n) === 0) html += `<p class="lw-out">Los dos resúmenes coinciden módulo ${n} (pasa con números tan pequeños): cambia un mensaje.</p>`;
        else {
          const kk = mod((z1 - z2) * inv(f1.s - f2.s, n), n), dd = mod((f1.s * kk - z1) * inv(f1.r, n), n);
          html += `<div class="lw-alert"><b>Ataque:</b> las dos firmas tienen la misma $r$ (${f1.r}) → el atacante sabe que se repitió $k$.<br>$k = \\dfrac{z_1 - z_2}{s_1 - s_2} = \\dfrac{${z1} - ${z2}}{${f1.s} - ${f2.s}} \\bmod ${n} = ${kk}$<br>$d = \\dfrac{s_1 k - z_1}{r} = \\dfrac{${f1.s}\\cdot ${kk} - ${z1}}{${f1.r}} \\bmod ${n} = ${dd}$ ${dd === d ? '→ ¡es la clave privada! 🔓' : ''}</div>`;
        }
      } else html += `<p class="lw-out">Las dos $r$ son distintas (${f1.r} y ${f2.r}): con nonces distintos, las cuentas del ataque no dan nada útil. Marca la casilla para ver qué pasa si se repite $k$.</p>`;
    }
    steps.innerHTML = html;
  }
  host.addEventListener('input', run);
  host.addEventListener('change', run);
  run();
}

// Las fórmulas ($…$) de los textos de cada widget se pasan por KaTeX (window.bitTex, de app.js) cada vez que cambian.
function texWatch(el) {
  const run = () => { window.bitTex?.(el); };
  run();
  if (typeof MutationObserver !== 'function') return;
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (el.isConnected) run(); }); })
    .observe(el, { childList: true, subtree: true });
}
const WIDGETS = { 'mod-reloj': modReloj, 'ec-real': ecReal, 'ec-suma': ecSuma, 'ec-finita': ecFinita, 'ec-clave': ecClave, 'ecdsa-juguete': ecdsaJuguete };
export const WIDGET_NAMES = Object.keys(WIDGETS);
export function mount(root = document) {
  root.querySelectorAll('[data-widget]:not([data-mounted])').forEach(el => {
    el.dataset.mounted = '1';
    const f = WIDGETS[el.dataset.widget];
    if (!f) { el.innerHTML = '<p class="lw-out">Widget no disponible.</p>'; return; }
    try { f(el); texWatch(el); } catch (err) { console.error(err); el.innerHTML = `<p class="lw-out lw-bad">No se ha podido cargar la animación: ${escH(err.message)}</p>`; }
  });
}
