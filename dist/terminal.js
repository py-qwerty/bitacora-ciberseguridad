// Terminal emulada para los bloques de órdenes (code con lang 'bash' o 'cmd').
// Fondo negro, órdenes en blanco, salida en ámbar, comentarios en gris y el prompt en verde.
// Cada orden (y sus opciones más importantes) se puede expandir como una sigla: pasando el ratón,
// con el teclado o tocándola. La primera vez que aparece en la página, además, se explica debajo.
// El glosario está en comandos.js; tests/terminal.test.js comprueba que no falte ninguna orden.

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Prompts reconocidos al principio de una línea.
const PROMPT = /^(\$ |[\w.-]+@[\w.-]+:[^\s]*[#$] |[\w.-]+:[^\s]*# |[\w.-]+@[\w.-]+ [^\s]+ % |(?:PS )?[A-Za-z]:\\[^>\n]*> )/;
// Palabras que no son la orden en sí: se salta a la siguiente.
const PREFIX = new Set(['sudo', 'time', 'nohup', 'exec']);

// Trocea una orden en piezas: espacios, palabras (respetando comillas), operadores y comentario final.
export function lex(line) {
  const out = []; let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (/\s/.test(c)) { let j = i; while (j < line.length && /\s/.test(line[j])) j++; out.push({ k: 'ws', v: line.slice(i, j) }); i = j; continue; }
    if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) { out.push({ k: 'com', v: line.slice(i) }); break; }
    const op = line.slice(i).match(/^(\|\||&&|\||;|&|2>&1|2>|>>|>|<)/);
    if (op) { out.push({ k: 'op', v: op[1] }); i += op[1].length; continue; }
    let j = i, q = null;
    while (j < line.length) {
      const d = line[j];
      if (q) { if (d === q) q = null; j++; continue; }
      if (d === '"' || d === "'") { q = d; j++; continue; }
      if (/\s/.test(d) || /^(\|\||&&|\||;|&|>|<)/.test(line.slice(j))) break;
      j++;
    }
    out.push({ k: 'w', v: line.slice(i, j) }); i = j;
  }
  return out;
}

// Clasifica las líneas del bloque. Si el bloque no trae ningún prompt, cada línea es una orden
// y se le pone uno «virtual». Si lo trae, las líneas sin prompt son la salida de la orden anterior.
export function parseTerminal(text, lang = 'bash') {
  const lines = String(text).replace(/\s+$/, '').split('\n');
  const hasPrompt = lines.some(l => PROMPT.test(l));
  const virtual = lang === 'cmd' ? 'C:\\> ' : '$ ';
  const res = []; let cont = false;
  for (const raw of lines) {
    const m = raw.match(PROMPT);
    if (cont) { res.push({ t: 'cmd', prompt: '', cmd: raw }); cont = /\\\s*$/.test(raw); continue; }
    if (m) { const cmd = raw.slice(m[1].length); res.push({ t: 'cmd', prompt: m[1], cmd }); cont = /\\\s*$/.test(cmd); continue; }
    if (!raw.trim()) { res.push({ t: 'blank' }); continue; }
    if (/^\s*#/.test(raw)) { res.push({ t: 'com', text: raw }); continue; }
    if (hasPrompt) { res.push({ t: 'out', text: raw }); continue; }
    res.push({ t: 'cmd', prompt: virtual, cmd: raw }); cont = /\\\s*$/.test(raw);
  }
  return res;
}

// Nombre con el que se busca una orden en el glosario.
const keyOf = (w, lang) => {
  let k = w.replace(/^["']|["']$/g, '');
  if (lang === 'cmd') k = k.toLowerCase().replace(/\.exe$/, '');
  if (k.includes('/')) k = k.replace(/^.*\//, ''); // /usr/bin/shasum → shasum; ./lab.sh → lab.sh
  return k;
};

// Recorre las piezas de una orden y dice qué papel tiene cada palabra:
// 'cmd' (la orden), 'pre' (sudo, time…), 'popt' (opción de sudo), 'var' (VAR=valor), 'file' (destino de > o <) o 'arg'.
// cb(pieza, papel, orden_actual).
function roles(toks, lang, cb) {
  let state = 'start', cur = null;
  for (const t of toks) {
    if (t.k !== 'w') {
      if (t.k === 'op') state = /^(2>|>>|>|<)$/.test(t.v) ? 'file' : t.v === '2>&1' ? state : 'start';
      cb(t, t.k, cur); continue;
    }
    if (state === 'file') { cb(t, 'file', cur); state = 'args'; continue; }
    if (state === 'start' || state === 'pre') {
      if (/^[A-Za-z_]\w*=/.test(t.v) && lang !== 'cmd') { cb(t, 'var', cur); continue; }
      if (state === 'pre' && /^-/.test(t.v)) { cb(t, 'popt', cur); continue; }
      const k = keyOf(t.v, lang);
      if (lang !== 'cmd' && PREFIX.has(k)) { cur = k; cb(t, 'pre', k); state = 'pre'; continue; }
      cur = k; cb(t, 'cmd', k); state = 'args'; continue;
    }
    cb(t, 'arg', cur);
  }
}

// Órdenes de una línea (también sudo y compañía), para el glosario y los tests.
export function commandsOf(cmd, lang = 'bash') {
  const found = [];
  roles(lex(cmd), lang, (t, r, k) => { if (r === 'cmd' || r === 'pre') found.push(k); });
  return found;
}

// Busca la explicación de una opción: «-L», «--dport», «if=» (en dd), o la subórden («compose»).
function optTip(entry, w) {
  if (!entry || !entry.o) return null;
  if (entry.o[w]) return [w, entry.o[w]];
  const eq = w.match(/^(-{0,2}[\w.-]+=)/); if (eq && entry.o[eq[1]]) return [eq[1], entry.o[eq[1]]];
  const lw = w.toLowerCase(); if (entry.o[lw]) return [lw, entry.o[lw]];
  return null;
}

// El globo es texto plano: `código` pasa a «código» y se quitan los asteriscos de **negrita** y *cursiva*.
export const plain = s => String(s).split(/(`[^`]+`)/).map((p, i) => i % 2 ? `«${p.slice(1, -1)}»` : p.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*\s][^*]*?)\*/g, '$1')).join('');
const tipTag = (label, tip, inner, cls) => `<abbr class="sg ${cls}" tabindex="0" data-sg="${esc(label)}" data-tip="${esc(plain(tip))}">${inner}</abbr>`;

function renderCmd(cmd, lang, dict, seen, fresh) {
  let html = '';
  roles(lex(cmd), lang, (t, r, k) => {
    const v = esc(t.v), e = k ? dict[k] : null;
    if (r === 'ws') { html += v; return; }
    if (r === 'com') { html += `<span class="t-com">${v}</span>`; return; }
    if (r === 'op') { html += `<span class="t-op">${v}</span>`; return; }
    if (r === 'cmd' || r === 'pre') {
      if (e) { if (!seen.has(k)) { seen.add(k); fresh.push(k); } html += tipTag(k, e.t, v, 't-cmd'); }
      else html += `<span class="t-cmd">${v}</span>`;
      return;
    }
    if (r === 'arg' || r === 'popt') { const o = optTip(e, t.v); html += o ? tipTag(`${k} ${o[0]}`, o[1], v, 't-opt') : v; return; }
    html += v;
  });
  return html;
}

// Pinta el bloque completo. `seen` guarda las órdenes ya explicadas en la página; `md` convierte
// el texto de la explicación (con **negritas** y `código`) a HTML.
export function terminalHTML(b, { dict = {}, seen = new Set(), md = esc, rich = esc } = {}) {
  const lang = b.lang === 'cmd' ? 'cmd' : 'bash';
  const fresh = []; const rows = parseTerminal(b.text, lang).map(r => {
    if (r.t === 'blank') return '';
    if (r.t === 'com') return `<span class="t-com">${esc(r.text)}</span>`;
    if (r.t === 'out') return `<span class="t-out">${esc(r.text)}</span>`;
    return `${r.prompt ? `<span class="t-ps">${esc(r.prompt)}</span>` : ''}${renderCmd(r.cmd, lang, dict, seen, fresh)}`;
  });
  const out = b.output ? String(b.output).replace(/\s+$/, '').split('\n').map(l => `<span class="t-out">${esc(l)}</span>`) : [];
  const shell = lang === 'cmd' ? 'Símbolo del sistema' : 'Terminal';
  const defs = fresh.length ? `<dl class="cmd-def"><p class="cmd-def-h">Órdenes nuevas <span>· pasa el ratón o pulsa sobre cualquier orden subrayada para recordarlo</span></p>${fresh.map(k => `<div><dt><code class="ic">${esc(k)}</code></dt><dd>${md(dict[k].t)}</dd></div>`).join('')}</dl>` : '';
  return `<figure class="term${b.note ? ' has-note' : ''}"><figcaption class="term-bar"><span class="term-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="term-title">${b.title ? rich(b.title) : shell}</span></figcaption>`
    + `<pre class="term-body" tabindex="0" aria-label="${esc(shell)}${b.title ? ': ' + esc(String(b.title).replace(/[*`]/g, '')) : ''}"><code>${rows.concat(out).join('\n')}</code></pre>`
    + `${b.note ? `<p class="lab-note cmd-note term-note"><span>Ojo</span>${md(b.note)}</p>` : ''}</figure>${defs}`;
}

export const isTerminal = b => b && b.type === 'code' && (b.lang === 'bash' || b.lang === 'cmd') && !/^#!/.test(b.text);
