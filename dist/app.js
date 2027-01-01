import { terminalHTML, isTerminal } from './terminal.js?v=2'; import { COMANDOS } from './comandos.js?v=2'; import { setupTutor } from './asistente.js?v=20'; import { infinitoShell, mountInfinito } from './infinito.js?v=15'; import { resumenHTML, conectarResumen, tieneResumen } from './resumenes.js?v=3'; import { examQA, DURATION, EXAM_SIZE, generateExam, gradeExam, remaining, formatTime, isValidSession, practiceBlocks, topicQuestions, baseQuestions, campusQuestions, extraBlocks, validPractice, swipeDirection, validateBank, validateTema, ICONS } from './core.js?v=20'; import { setupPracticas, loadPracticasIndex, practicasRoute, isPracticasPath, practicasCard, courseExamLink, simulacroExamLink } from './practicas.js?v=14'; import { setupReales, loadRealesIndex, realesRoute, isRealesPath, realesCourseLink, realesBanner, TAG_IA } from './reales.js?v=1'; import { setupSiglas, sgStart, sgEnd, sgApply, sgList } from './siglas.js?v=3'; import { setupCamino, loadCamino, caminoPage, caminoBlock } from './camino.js?v=4'; import { BIBLIOTECAS } from './bibliotecas.js?v=2'; import { examenesPage, examBanner, startCountdown } from './evaluacion.js?v=2';
const $ = s => document.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = n => n.toLocaleString('es-ES');
const PREFIX = 'bitacora-ciber:v1:';
const memory = new Map();
let storageFailed = false;
function warnStorage() {
  storageFailed = true;
  $('#notice').hidden = false;
  $('#notice').textContent = 'No se puede guardar el progreso en este navegador. Puedes continuar, pero se perderá al cerrar esta página.';
}
function read(key, fallback = null) {
  if (storageFailed && memory.has(key)) return memory.get(key);
  let raw;
  try { raw = localStorage.getItem(PREFIX + key); }
  catch { warnStorage(); return memory.get(key) ?? fallback; }
  if(!raw)return memory.get(key) ?? fallback;
  try { return JSON.parse(raw); }
  catch {
    $('#notice').hidden=false;
    $('#notice').textContent='Se han descartado datos guardados no válidos. Puedes continuar con una práctica nueva.';
    return memory.get(key) ?? fallback;
  }
}
function write(key, value) {
  memory.set(key, value);
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); }
  catch { warnStorage(); }
}
let bank, questionMap, practiceMap, temaIndex = new Map(), temaCache = new Map(), timer, session = null, reviewFilter = 'errors', reviewPage = 0;
const main = $('#main');
// Progreso de estudio del tema digital: apartados estudiados y último apartado visto (solo en este navegador).
const STUDY_SKIP = new Set(['resumen', 'glosario']);
const temaProgress = n => { const v = read('tema:' + n, null); const studied = {}; if (v && typeof v === 'object' && v.studied && typeof v.studied === 'object') for (const [k, x] of Object.entries(v.studied)) if (x === true) studied[k] = true; return { studied, last: v && typeof v.last === 'string' ? v.last : '' }; };
const saveTemaProgress = (n, p) => write('tema:' + n, { studied: p.studied, last: p.last, at: Date.now() });
function toggleStudied(n, id) { const p = temaProgress(n); if (p.studied[id]) delete p.studied[id]; else p.studied[id] = true; saveTemaProgress(n, p); return !!p.studied[id]; }
const studiedTotal = (n, max) => Math.min(max ?? Infinity, Object.keys(temaProgress(n).studied).filter(k => !STUDY_SKIP.has(k)).length);
const seenIds = () => { const ids = read('seen', []); return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []); };
const currentRoute = () => {
  const [path, query = ''] = (location.hash.slice(1) || '/temas').split('?');
  return { path, params: new URLSearchParams(query) };
};
function namedTopic(topic,title=topic?.title){
  if(!topic)return '';
  const subject=String(title||topic.title).replace(/^Tema\s+\d+\s*[.:–—-]?\s*/i,'').trim();
  return `Tema ${topic.number}. ${subject}`;
}
const topicTitle = n => namedTopic(bank.topics.find(t => t.id === n)) || `Tema ${n}`;
const courseTitle = id => bank.courses.find(c=>c.id===id)?.shortTitle || bank.courses.find(c=>c.id===id)?.title || id;
const topicInfo = n => bank.topics.find(t=>t.id===n);
const topicBadge = n => `<span class="topic-tag" aria-label="Tema ${topicInfo(n)?.number ?? n}">${String(topicInfo(n)?.number ?? n).padStart(2,'0')}</span>`;
const sourceLabel = kind => ({'campus-confirmed':'Confirmada en el campus','campus-reasoned':'Test del campus · clave razonada con el temario','temario-test':'Test del temario','practice':'Pregunta de práctica'}[kind] || 'Material de estudio');
function explanation(q){return `<aside class="answer-explanation"><h3>Por qué es correcta</h3><p>${esc(q.explanation)}</p><p class="source-note">${esc(q.fromClass?'Pregunta de clase':sourceLabel(q.source?.kind))} · ${esc(q.source?.title)}${q.source?.page?' · Página '+esc(q.source.page):''}</p></aside>`;}
const rich = (value, mode) => sgApply(esc(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`\n]+)`/g, '<code class="ic">$1</code>'), mode);
function loadTema(n){
  if(!temaIndex.has(n))return null;
  const cached=temaCache.get(n);if(cached)return cached;
  const entry={status:'loading',data:null};temaCache.set(n,entry);
  fetch(`temas/${n}.json?v=${encodeURIComponent(bank.version)}`,{signal:AbortSignal.timeout(15000)})
    .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();})
    .then(data=>{validateTema(data,bank);entry.status='ready';entry.data=data;})
    .catch(()=>{entry.status='error';})
    .finally(()=>{const {path}=currentRoute();if(path.startsWith(`/tema/${n}`)||path.startsWith(`/practica/${n}/`))render(false);});
  return entry;
}
const temaReady = n => { const e=loadTema(n); return e?.status==='ready'?e.data:null; };
const sectionHref = (n,id) => `#/tema/${n}/estudio?apartado=${encodeURIComponent(id)}`;
function pageLinks(topic,pages){
  if(!Array.isArray(pages)||!pages.length)return '';
  const label=pages.length>1&&pages[pages.length-1]!==pages[0]?`Páginas ${pages[0]}–${pages[pages.length-1]}`:`Página ${pages[0]}`;
  return `<span class="page-ref">${label} del temario</span>`;
}
// Esquemas con iconos de los temas (bloque «diagram»): todo el texto pasa por esc/rich y los iconos salen de una lista cerrada.
const dgIcon = name => `<svg class="dg-ico" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]||''}</svg>`;
const dgNode = (n, tone, tag = 'div', extra = '') => `<${tag} class="dg-node${n.tone || tone ? ` tone-${n.tone || tone}` : ''}${extra}"><span class="dg-icon">${dgIcon(n.icon)}</span><span class="dg-text"><b>${rich(n.title)}</b>${n.text ? `<small>${rich(n.text)}</small>` : ''}</span></${tag}>`;
const dgLine = (dir, label) => `<span class="dg-wire dg-wire-${dir}" aria-hidden="true"></span>${label ? `<span class="dg-wire-label">${rich(label)}</span>` : ''}`;
function diagramBlock(b){
  const cap = `<figcaption><b>${rich(b.title)}</b>${b.caption ? `<span>${rich(b.caption)}</span>` : ''}</figcaption>`;
  let body = '';
  if (b.kind === 'hub') {
    const dir = b.direction || 'in';
    const chips = b.hub.chips?.length ? `<ul class="dg-chips">${b.hub.chips.map(c => `<li>${dgIcon(c.icon)}<span>${rich(c.text)}</span></li>`).join('')}</ul>` : '';
    const row = `<div class="dg-hub-row"><div class="dg-center">${dgNode(b.hub, '', 'div', ' dg-solid')}${chips}</div><div class="dg-bus">${dgLine(dir, b.arrow)}</div><ul class="dg-members">${b.members.map(m => `<li>${dgNode(m, '')}</li>`).join('')}</ul></div>`;
    body = b.frame ? `<div class="dg-frame"><div class="dg-frame-head">${dgIcon(b.frame.icon)}<b>${rich(b.frame.title)}</b>${b.frame.text ? `<small>${rich(b.frame.text)}</small>` : ''}</div>${row}</div>` : row;
  } else if (b.kind === 'flow') {
    body = `<ol class="dg-flow">${b.items.map((n, i) => `<li>${dgNode(n, '')}</li>${i < b.items.length - 1 ? `<li class="dg-link">${dgLine('out', b.links?.[i])}</li>` : ''}`).join('')}</ol>`;
  } else if (b.kind === 'layers') {
    const nest = i => `<div class="dg-layer" style="--d:${i}">${dgNode(b.items[i], '', 'div', ' dg-plain')}${i < b.items.length - 1 ? nest(i + 1) : ''}</div>`;
    body = nest(0);
  } else if (b.kind === 'tree') {
    const tree = t => `<div class="dg-tree">${dgNode(t.question, '', 'div', ' dg-solid dg-q')}<ul class="dg-branches">${t.branches.map(br => `<li><span class="dg-branch-label">${rich(br.label)}</span>${br.tree ? tree(br.tree) : dgNode(br.result, '')}</li>`).join('')}</ul></div>`;
    body = tree(b);
  } else if (b.kind === 'matrix') {
    const toneText = t => b.legend?.find(l => l.tone === t)?.text || '';
    body = `<div class="dg-matrix-wrap"><table class="dg-matrix"><thead><tr><th scope="col" class="dg-mx-corner"><span>${rich(b.rows.label)} ↓</span><span>${rich(b.cols.label)} →</span></th>${b.cols.items.map(c => `<th scope="col">${rich(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.items.map((r, i) => `<tr><th scope="row">${rich(r)}</th>${b.cells[i].map((t, j) => `<td class="tone-${t}">${toneText(t) ? `<span class="sr-only">${rich(toneText(t))}</span>` : ''}${(b.marks || []).filter(m => m.row === i && m.col === j).map(m => `<span class="dg-mark">${rich(m.text)}</span>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${b.legend?.length ? `<ul class="dg-legend">${b.legend.map(l => `<li><i class="tone-${l.tone}" aria-hidden="true"></i>${rich(l.text)}</li>`).join('')}</ul>` : ''}`;
  } else if (b.kind === 'sequence') {
    // Diagrama de secuencia: actores arriba, líneas de vida verticales y mensajes numerados de uno a otro.
    const n = b.actors.length, x = i => `${(i + .5) / n * 100}%`;
    let k = 0;
    const row = s => {
      if (s.note !== undefined) return `<li class="dg-sq-note" style="--x:${x(s.at)}"><span>${rich(s.note)}</span></li>`;
      k++; const l = Math.min(s.from, s.to), r = Math.max(s.from, s.to), dir = s.to > s.from ? 'r' : 'l';
      const who = `${rich(b.actors[s.from].title)} → ${rich(b.actors[s.to].title)}`;
      return `<li class="dg-sq-msg dg-sq-${dir}${s.reply ? ' dg-sq-reply' : ''} tone-${s.tone || 'accent'}" style="--l:${x(l)};--w:${(r - l) / n * 100}%"><span class="dg-sq-num" aria-hidden="true">${k}</span><span class="dg-sq-label"><span class="sr-only">Paso ${k}, ${who}: </span><span class="dg-sq-txt">${rich(s.text)}</span></span><span class="dg-sq-arrow" aria-hidden="true"></span></li>`;
    };
    body = `<div class="dg-seq" style="--n:${n}">${b.actors.map((a, i) => `<span class="dg-sq-life" style="--x:${x(i)}" aria-hidden="true"></span>`).join('')}<ul class="dg-sq-actors">${b.actors.map(a => `<li>${dgNode(a, '', 'div', ' dg-solid')}</li>`).join('')}</ul><ol class="dg-sq-steps">${b.steps.map(row).join('')}</ol></div>`;
  } else {
    body = `<div class="dg-compare">${b.columns.map(c => `<section class="dg-col tone-${c.tone || 'accent'}">${dgNode(c, '', 'div', ' dg-plain')}<ul>${c.items.map(i => `<li>${rich(i)}</li>`).join('')}</ul></section>`).join('')}</div>`;
  }
  return `<figure class="tb-diagram dg-${b.kind}">${cap}<div class="dg-body">${body}</div></figure>`;
}
// «Laboratorio Python»: código con colores, salida real y nota de qué observar.
const PY_KW=new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const PY_BUILTIN=new Set('print len range bytes bytearray int str hex list dict set tuple sorted enumerate zip open isinstance sum min max any all format repr type map filter'.split(' '));
function pyHighlight(src){
  const re=/(#[^\n]*)|([rbfRBF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)/g;
  let out='',last=0,m;
  while((m=re.exec(src))){
    out+=esc(src.slice(last,m.index));last=re.lastIndex;
    const [t,com,str,num,id]=m;
    if(com)out+=`<span class="py-c">${esc(com)}</span>`;
    else if(str)out+=`<span class="py-s">${esc(str)}</span>`;
    else if(num)out+=`<span class="py-n">${esc(num)}</span>`;
    else if(PY_KW.has(id))out+=`<span class="py-k">${id}</span>`;
    else if(PY_BUILTIN.has(id))out+=`<span class="py-b">${id}</span>`;
    else if(/^[A-Z]/.test(id)&&src[re.lastIndex]==='(')out+=`<span class="py-t">${id}</span>`;
    else if(src[re.lastIndex]==='(')out+=`<span class="py-f">${id}</span>`;
    else out+=esc(t);
  }
  return out+esc(src.slice(last));
}
let libSeen=new Set(),cmdSeen=new Set();
function labModules(src){
  const mods=new Set();
  for(const m of src.matchAll(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w., ]+))/gm)){
    (m[1]?[m[1]]:m[2].split(',').map(x=>x.trim().split(/\s+/)[0])).forEach(x=>x&&mods.add(x.split('.')[0]));
  }
  return [...mods];
}
function labLibs(src){
  const mods=labModules(src);if(!mods.length)return '';
  const BIB=typeof BIBLIOTECAS==='undefined'?{}:BIBLIOTECAS;const fresh=mods.filter(m=>BIB[m]&&!libSeen.has(m));fresh.forEach(m=>libSeen.add(m));
  const chips=`<p class="lab-libs"><span>Usa</span>${mods.map(m=>`<code class="ic">${esc(m)}</code>`).join(' ')}</p>`;
  const expl=fresh.length?`<dl class="lab-libdef">${fresh.map(m=>`<div><dt><code class="ic">${esc(m)}</code></dt><dd>${rich(BIB[m],'inline')}</dd></div>`).join('')}</dl>`:'';
  return chips+expl;
}
// «Así cae en el test»: si son varias preguntas con su respuesta, una tarjeta por pregunta (pregunta en negrita y respuesta debajo).
const capFirst=t=>t.replace(/^((?:\*\*|«|¿)*)([a-záéíóúñ])/,(m,a,c)=>a+c.toUpperCase());
function examBlock(b,title){
  const qa=examQA(b.text);
  if(!qa)return `<aside class="tb tb-exam"><span class="tb-label">Así cae en el test</span>${title}<p>${rich(b.text,'inline')}</p></aside>`;
  const items=qa.pairs.map(p=>`<li><p class="qa-q">${rich(capFirst(p.q),'inline')}</p><p class="qa-a">${rich(capFirst(p.a),'inline')}</p></li>`).join('');
  return `<aside class="tb tb-exam tb-exam-qa"><span class="tb-label">Así cae en el test${qa.pairs.length>1?` · ${qa.pairs.length} preguntas`:''}</span>${title}${qa.intro?`<p class="qa-intro">${rich(qa.intro,'inline')}</p>`:''}<ol class="exam-qa">${items}</ol></aside>`;
}
function shHighlight(t){return t.split('\n').map(l=>/^\s*#/.test(l)?`<span class="sh-c">${esc(l)}</span>`:esc(l).replace(/(^|\s)(-[A-Za-z]|--[a-z-]+)(?=\s|$)/g,'$1<span class="sh-o">$2</span>')).join('\n')}
function labBlock(b){
  return `<figure class="tb-lab"><figcaption><span class="lab-badge">Laboratorio Python</span>${b.title?`<b>${rich(b.title)}</b>`:''}</figcaption>${labLibs(b.text)}<pre class="lab-code"><code>${pyHighlight(b.text)}</code></pre>${b.output?`<p class="lab-out-label">Salida al ejecutarlo</p><pre class="lab-out"><code>${esc(b.output)}</code></pre>`:''}${b.note?`<p class="lab-note"><span>Fíjate en</span>${rich(b.note,'inline')}</p>`:''}</figure>`;
}
function temaBlock(b){
  const title=b.title?`<h4>${rich(b.title)}</h4>`:'';
  switch(b.type){
    case 'p':return `${title}<p>${rich(b.text,'inline')}</p>`;
    case 'analogy':return `<aside class="tb tb-analogy"><span class="tb-label">Imagínalo así</span>${title}<p>${rich(b.text,'inline')}</p></aside>`;
    case 'term':return `<dl class="tb tb-term"><dt>${rich(b.term,'define')}</dt><dd>${rich(b.text,'inline')}</dd></dl>`;
    case 'list':return `<div class="tb-list">${title}<ul>${b.items.map(i=>`<li>${rich(i,'inline')}</li>`).join('')}</ul></div>`;
    case 'steps':return `<div class="tb-list">${title}<ol class="tb-steps">${b.items.map(i=>`<li>${rich(i,'inline')}</li>`).join('')}</ol></div>`;
    case 'table':return `<div class="tb-table">${title}<div class="table-wrap"><table><thead><tr>${b.head.map(h=>`<th scope="col">${rich(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r=>`<tr>${r.map((c,i)=>i===0?`<th scope="row">${rich(c)}</th>`:`<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    case 'example':return `<aside class="tb tb-example"><span class="tb-label">Ejemplo</span>${title}<p>${rich(b.text,'inline')}</p></aside>`;
    case 'exam':return examBlock(b,title);
    case 'code':return isTerminal(b)?terminalHTML(b,{dict:COMANDOS,seen:cmdSeen,md:x=>rich(x,'inline'),rich:x=>rich(x)}):b.lang==='python'?labBlock(b):b.lang==='tex'?texBlock(b):`<figure class="tb-code${b.note?' has-note':''}">${b.title?`<figcaption>${rich(b.title)}</figcaption>`:''}<pre><code>${b.lang==='bash'?shHighlight(b.text):esc(b.text)}</code></pre>${b.output?`<p class="lab-out-label">Salida</p><pre class="lab-out"><code>${esc(b.output)}</code></pre>`:''}${b.note?`<p class="lab-note cmd-note"><span>Ojo</span>${rich(b.note,'inline')}</p>`:''}</figure>`;
    case 'diagram':return diagramBlock(b);
    case 'figure':return `<figure class="tb-diagram tb-figure${b.credit?' tb-photo':''}"><figcaption><b>${rich(b.title)}</b>${b.caption?`<span>${rich(b.caption)}</span>`:''}</figcaption><div class="fig-body"><img src="${esc(b.src)}${bank?.version?`?v=${encodeURIComponent(bank.version)}`:''}" alt="${esc(b.alt)}" loading="lazy"${/\.svg$/.test(b.src)?' data-inline-svg':''}></div>${b.credit?`<p class="fig-credit">Foto: <a href="${esc(b.credit.url)}" target="_blank" rel="noopener">${esc(b.credit.author)}, Wikimedia Commons</a> · <a href="${esc(b.credit.licenseUrl)}" target="_blank" rel="noopener">${esc(b.credit.license)}</a></p>`:''}</figure>`;
    case 'widget':return `<figure class="tb-diagram tb-widget"><figcaption><b>${rich(b.title)}</b>${b.caption?`<span>${rich(b.caption)}</span>`:''}</figcaption><div class="lw" data-widget="${esc(b.name)}"><p class="lw-loading">Cargando la animación…</p></div></figure>`;
    case 'timeline':return timelineBlock(b);
    case 'key':return `<aside class="tb tb-key"><span class="tb-label">Idea clave</span><p>${rich(b.text,'inline')}</p></aside>`;
    default:return '';
  }
}
// Línea del tiempo: lista ordenada de hitos; horizontal si cabe (container query), vertical en móvil. Los grupos dan color + leyenda.
function timelineBlock(b){
  const gi=new Map((b.groups||[]).map((g,i)=>[g.id,i+1]));
  const legend=b.groups?`<ul class="tl-legend">${b.groups.map((g,i)=>`<li class="tl-g${i+1}"><i aria-hidden="true"></i>${rich(g.label)}</li>`).join('')}</ul>`:'';
  return `<figure class="tb-tl">${b.title?`<figcaption>${rich(b.title)}</figcaption>`:''}${legend}<ol class="tl">${b.items.map(i=>{const g=gi.get(i.group);const gl=g?b.groups[g-1].label:'';return `<li class="tl-item${g?` tl-g${g}`:''}"><span class="tl-dot" aria-hidden="true"></span><span class="tl-date">${esc(i.date)}</span><b class="tl-title">${rich(i.title)}</b>${gl?`<span class="sr-only"> (${esc(gl)})</span>`:''}${i.text?`<p>${rich(i.text,'inline')}</p>`:''}</li>`;}).join('')}</ol></figure>`;
}
// ◆ = materia de examen (temario original o remarcado en clase); el resto es contexto añadido.
let rbOn=false;
function rbBlock(b){if(!rbOn)return temaBlock(b);return b.rombo?`<div class="rb rb-on"><button type="button" class="rb-mark" data-action="rb-why" aria-label="Entra en el examen. Ver de dónde sale" title="${esc(b.rombo)}">◆</button>${temaBlock(b)}<p class="rb-why" hidden>◆ ${esc(b.rombo)}</p></div>`:`<div class="rb rb-ctx">${temaBlock(b)}</div>`}
function rbTopButton(show){
  let b=document.querySelector('.rb-topbtn');
  if(!b){const tools=document.querySelector('.topbar-tools');if(!tools){if(show)setTimeout(()=>rbTopButton(show),300);return;}
    b=document.createElement('button');b.type='button';b.className='rb-topbtn';b.dataset.action='rb-dim';
    b.innerHTML='<b aria-hidden="true">◆</b><span class="rb-toptxt">Atenuar contexto</span>';b.title='Atenuar lo que no lleva rombo (contexto añadido)';tools.prepend(b);}
  b.hidden=!show;b.setAttribute('aria-pressed',read('tema:rbDim',false)===true);
}
function rbLegend(t){
  let on=0,all=0;t.sections.forEach(s=>s.blocks.forEach(b=>{all++;if(b.rombo)on++;}));rbOn=on>0;setTimeout(()=>rbTopButton(rbOn));if(!rbOn)return '';
  const solo=read('tema:soloRombo',false)===true;
  return `<div class="rb-legend"><p><span class="rb-dot">◆</span> <b>Entra en el examen</b>: está en el temario original (Ideas clave) o el profesor lo remarcó en clase. Toca el rombo para ver de dónde sale. Lo que no lleva rombo es contexto añadido para entenderlo (analogías, ejemplos, laboratorios, trucos de test). Con el botón <b>◆ Atenuar contexto</b> de arriba puedes apagarlo un poco para ver de un vistazo lo que entra.</p><p class="small">${on} de ${all} bloques llevan rombo.</p><button type="button" class="btn secondary rb-toggle" data-action="rb-solo" aria-pressed="${solo}">${solo?'Ver también el contexto':'Ver solo lo que entra ◆'}</button></div>`;
}
function arguedOptions(q,arg,selected){
  return `<ol class="argued-options">${q.options.map(o=>{const ok=o.key===q.correct;return `<li class="${ok?'is-correct':'is-wrong'}${selected===o.key?' is-selected':''}"><span class="option-letter">${o.key.toUpperCase()}</span><div><p class="argued-option-text">${esc(o.text)} <strong class="answer-label">${ok?'✓ Correcta':'✕ Incorrecta'}${selected===o.key?' · Tu respuesta':''}</strong></p><p>${rich(arg.options[o.key])}</p></div></li>`;}).join('')}</ol>`;
}
// Preguntas del tema: se elige una opción y la respuesta se marca al instante (solo durante la visita).
const tqPicked=new Map();
const tqVerdict=(q,key)=>key===q.correct?'ok':'bad';
function tqResult(q,arg,key){
  const ok=key===q.correct;const right=q.options.find(o=>o.key===q.correct);
  return `<div class="tq-verdict ${ok?'is-ok':'is-bad'}"><b>${ok?'Correcto':'No es esa'}</b><span>${ok?'Esta es la opción correcta.':`La correcta es la ${q.correct.toUpperCase()}: ${esc(right?.text||'')}`}</span></div><div class="tq-why"><p>${rich(arg.options[key])}</p></div><details class="tq-answer"><summary>Ver el razonamiento completo</summary><p class="tq-reasoning">${rich(arg.reasoning)}</p>${arguedOptions(q,arg,key)}${arg.doubt?`<p class="tq-doubt"><b>Para revisar:</b> ${rich(arg.doubt)}</p>`:''}</details><button type="button" class="tq-retry" data-action="tq-retry" data-q="${esc(q.id)}">Volver a intentarlo</button>`;
}
function temaQuestion(q,arg){
  const kind=q.source?.kind==='campus-confirmed'?'<span class="tq-badge">Confirmada en el campus</span>':'';
  const picked=tqPicked.get(q.id);const done=picked?tqVerdict(q,picked):'';
  return `<details class="tq${done?` tq-${done}`:''}" id="pregunta-${esc(q.id)}" data-q="${esc(q.id)}"><summary><span class="tq-number">${q.order}</span><span class="tq-text">${esc(q.text)}</span><span class="tq-state" aria-hidden="true"></span><span class="sr-only tq-state-text">${done==='ok'?'Acertada':done==='bad'?'Fallada':'Sin responder'}</span></summary><div class="tq-body">${kind}<div class="tq-options" role="group" aria-label="Opciones de respuesta">${q.options.map(o=>`<button type="button" class="tq-opt${picked===o.key?' is-picked':''}${picked&&o.key===q.correct?' is-right':''}" data-action="tq-pick" data-q="${esc(q.id)}" data-key="${o.key}" aria-pressed="${picked===o.key?'true':'false'}"${picked?' disabled':''}><span class="option-letter">${o.key.toUpperCase()}</span><span>${esc(o.text)}</span></button>`).join('')}</div><div class="tq-result" aria-live="polite">${picked?tqResult(q,arg,picked):'<p class="tq-hint">Elige una opción y verás al instante si es correcta.</p>'}</div></div></details>`;
}
const tqCount=list=>{const tried=list.filter(q=>tqPicked.has(q.id));return tried.length?`${tried.filter(q=>tqVerdict(q,tqPicked.get(q.id))==='ok').length}/${list.length}`:String(list.length);};
function tqRefresh(id){
  const el=document.getElementById('pregunta-'+id);if(!el)return;
  const q=questionMap.get(id);const entry=temaCache.get(q.topic);const arg=entry?.data?.questions?.[id];if(!arg)return;
  const picked=tqPicked.get(id);const done=picked?tqVerdict(q,picked):'';
  el.classList.remove('tq-ok','tq-bad');if(done)el.classList.add('tq-'+done);
  el.querySelectorAll('.tq-opt').forEach(b=>{const k=b.dataset.key;b.classList.toggle('is-picked',picked===k);b.classList.toggle('is-right',!!picked&&k===q.correct);b.setAttribute('aria-pressed',String(picked===k));b.disabled=!!picked;});
  sgStart(entry.data.siglas,false);try{el.querySelector('.tq-result').innerHTML=picked?tqResult(q,arg,picked):'<p class="tq-hint">Elige una opción y verás al instante si es correcta.</p>';}finally{sgEnd();}
  if(picked&&entry.data.math)loadKatex()?.then(()=>window.bitTex(el.querySelector('.tq-result')));
  const txt=el.querySelector('.tq-state-text');if(txt)txt.textContent=done==='ok'?'Acertada':done==='bad'?'Fallada':'Sin responder';
  const panel=el.closest('.tema-section-questions');if(panel){const all=panel.querySelectorAll('.tq');const ok=panel.querySelectorAll('.tq-ok').length;const tried=panel.querySelectorAll('.tq-ok,.tq-bad').length;const txt2=tried?`${ok}/${all.length}`:String(all.length);const c=panel.querySelector('.tq-count');if(c)c.textContent=txt2;const c2=panel.closest('.tema-section')?.querySelector('.tq-show .tq-count');if(c2)c2.textContent=txt2;}
}
// «Actividades resueltas» (content/resueltas → dist/resueltas, scripts/build-resueltas.mjs): la actividad explicada
// paso a paso con los mismos bloques que los temas (figuras, comandos con su salida real, tablas…).
const resCache=new Map();
function loadRes(key,url){
  const cached=resCache.get(key);if(cached)return cached;
  const entry={status:'loading',data:null};resCache.set(key,entry);
  if(typeof fetch!=='function'){entry.status='error';return entry;}
  fetch(`${url}?v=${encodeURIComponent(bank.version)}`,{signal:AbortSignal.timeout(15000)})
    .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();})
    .then(data=>{entry.status='ready';entry.data=data;})
    .catch(()=>{entry.status='error';})
    .finally(()=>{const {path}=currentRoute();if(path==='/temas'||path==='/'||path.startsWith('/resuelta')||path.startsWith('/experiment')||path.startsWith('/especial')||path.startsWith('/lectura')||path==='/tfm'||path.startsWith('/asignatura')||/^\/tema\/\d+/.test(path))render(false);});
  return entry;
}
const resIndex=()=>{const e=loadRes('index','resueltas/index.json');return e.status==='ready'?e.data:[];};
function resueltasLink(filter){const list=resIndex().filter(filter);if(!list.length)return '';
  return `<section class="res-links" aria-label="Actividades resueltas"><h2>Actividades resueltas</h2><ul>${list.map(a=>`<li><a href="#/resuelta/${esc(a.id)}"><b>${esc(a.title)}</b><small>${esc(a.subtitle||'')}</small></a></li>`).join('')}</ul></section>`;}
function resueltasPage(course){
  const e=loadRes('index','resueltas/index.json');
  if(e.status==='loading')return `<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando actividades…</p></div>`;
  const list=(e.data||[]).filter(a=>!course||a.course===course);
  return `<a class="back-link" href="#/temas">← Asignaturas</a>${heading('Actividades resueltas','Las actividades de la asignatura explicadas paso a paso: comandos, salidas y por qué se hace así.')}${list.length?`<section class="res-list">${list.map(a=>`<a class="res-card" href="#/resuelta/${esc(a.id)}"><span class="res-kicker">${esc(courseTitle(a.course))}</span><b>${esc(a.title)}</b><small>${esc(a.subtitle||'')}</small><p>${rich(a.intro||'','inline')}</p></a>`).join('')}</section>`:'<p>Todavía no hay actividades resueltas.</p>'}`;
}
function resueltaPage(id){
  const e=loadRes(id,`resueltas/${id}.json`);
  const back=`<a class="back-link" href="#/resueltas">← Actividades resueltas</a>`;
  if(e.status==='loading')return `${back}<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando la actividad…</p></div>`;
  if(e.status==='error')return `${back}${heading('No se ha podido cargar la actividad.','Comprueba tu conexión y vuelve a intentarlo.')}`;
  const a=e.data;libSeen=new Set();cmdSeen=new Set();const href=s=>`#/resuelta/${esc(id)}?apartado=${encodeURIComponent(s)}`;
  const temaLink=a.topic&&topicInfo(a.topic)?`<a class="btn secondary" href="#/tema/${a.topic}/estudio">Repasar el tema: ${esc(topicTitle(a.topic).replace(/^Tema \d+\.\s*/,''))}</a>`:'';
  return `${back}<header class="tema-hero"><div class="tema-hero-main"><p class="tema-kicker">${esc(courseTitle(a.course))} · actividad resuelta</p><h1>${esc(a.title)}</h1><ul class="tema-facts"><li><b>${a.sections.length}</b> apartados</li><li>${esc(a.subtitle||'')}</li></ul><p class="tema-why">${rich(a.intro,'inline')}</p>${temaLink}</div></header>
<div class="tema-layout"><nav class="tema-index" aria-label="Apartados de la actividad"><details open><summary>Apartados</summary><ol>${a.sections.map((s,i)=>`<li><a href="${href(s.id)}"><span class="tema-index-number">${i+1}</span><span>${esc(s.title)}</span></a></li>`).join('')}</ol></details></nav>
<article class="tema-body">${a.sections.map((s,i)=>`<section class="tema-section" id="apartado-${esc(s.id)}" aria-labelledby="titulo-${esc(s.id)}"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">${i+1}</span><div><h2 id="titulo-${esc(s.id)}">${esc(s.title)}</h2></div></header>${s.blocks.map(temaBlock).join('')}</div></section>`).join('')}
<p class="local-note">Resolución propia comentada para estudiar. Las salidas son las del laboratorio en el que se probaron las reglas.</p></article></div>`;
}
// «Capítulos especiales» (content/especiales → dist/especiales, scripts/build-resueltas.mjs): temas extra que pide
// el estudiante para profundizar, con los mismos bloques que los temas digitales. Se enlazan desde su asignatura.
const espIndex=()=>{const e=loadRes('esp-index','especiales/index.json');return e.status==='ready'?e.data:[];};
function especialesLink(course){const list=espIndex().filter(a=>a.course===course);if(!list.length)return '';
  return `<section class="res-links esp-links" aria-label="Capítulos especiales"><h2>Capítulos especiales</h2><ul>${list.map(a=>`<li><a href="#/especial/${esc(a.id)}"><b>${esc(a.title)}</b><small>${esc(a.subtitle||'')}${a.minutes?` · ${a.minutes} min`:''}</small></a></li>`).join('')}</ul></section>`;}
function especialPage(id){
  const e=loadRes('esp-'+id,`especiales/${id}.json`);
  if(e.status==='loading')return `<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando el capítulo…</p></div>`;
  if(e.status==='error')return `<a class="back-link" href="#/temas">← Asignaturas</a>${heading('No se ha podido cargar el capítulo.','Comprueba tu conexión y vuelve a intentarlo.')}`;
  const a=e.data;libSeen=new Set();cmdSeen=new Set();const href=s=>`#/especial/${esc(id)}?apartado=${encodeURIComponent(s)}`;
  const back=`<a class="back-link" href="#/asignatura/${esc(a.course)}">← ${esc(courseTitle(a.course))}</a>`;
  const temaLink=a.topic&&topicInfo(a.topic)?`<a class="btn secondary" href="#/tema/${a.topic}/estudio">Tema relacionado: ${esc(topicTitle(a.topic).replace(/^Tema \d+\.\s*/,''))}</a>`:'';
  return `${back}<header class="tema-hero"><div class="tema-hero-main"><p class="tema-kicker">${esc(courseTitle(a.course))} · capítulo especial</p><h1>${esc(a.title)}</h1><ul class="tema-facts"><li><b>${a.sections.length}</b> apartados</li>${a.minutes?`<li><b>${a.minutes}</b> min de lectura</li>`:''}${a.subtitle?`<li>${esc(a.subtitle)}</li>`:''}</ul><p class="tema-why">${rich(a.intro,'inline')}</p>${temaLink}</div></header>
<div class="tema-layout"><nav class="tema-index" aria-label="Apartados del capítulo"><details open><summary>Apartados</summary><ol>${a.sections.map((s,i)=>`<li><a href="${href(s.id)}"><span class="tema-index-number">${i+1}</span><span>${esc(s.title)}</span></a></li>`).join('')}</ol></details></nav>
<article class="tema-body">${a.sections.map((s,i)=>`<section class="tema-section" id="apartado-${esc(s.id)}" aria-labelledby="titulo-${esc(s.id)}"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">${i+1}</span><div><h2 id="titulo-${esc(s.id)}">${esc(s.title)}</h2></div></header>${s.blocks.map(temaBlock).join('')}</div></section>`).join('')}
<p class="local-note">Capítulo extra para profundizar, fuera del temario oficial: no cae en el test tal cual, pero ayuda a entenderlo.</p></article></div>`;
}
// «Lecturas para profundizar» (content/lecturas → dist/lecturas, scripts/build-resueltas.mjs): índice de material
// que el estudiante pide para ir más allá (se enlaza desde el TFM). Cada lectura = explicación propia con
// animaciones (bloques «widget», montados por lecturas.js) + lista comentada de material externo para leer.
const lecIndex=()=>{const e=loadRes('lec-index','lecturas/index.json');return e.status==='ready'?e.data:[];};
const READ_KIND={libro:'Libro',articulo:'Artículo',paper:'Artículo científico',norma:'Estándar',web:'Web',video:'Vídeo',codigo:'Código'};
function lecturasCard(){
  const e=loadRes('lec-index','lecturas/index.json');
  const list=e.status==='ready'?e.data:[];
  const body=e.status==='loading'?'<p>Cargando…</p>':list.length?`<ul class="lec-list">${list.map(a=>`<li><a href="#/lectura/${esc(a.id)}"><span class="lec-area">${esc(a.area||'Lectura')}</span><b>${esc(a.title)}</b><small>${esc(a.subtitle||'')}</small><span class="lec-meta">${a.sections} apartados${a.minutes?` · ${a.minutes} min`:''}${a.readings?` · ${a.readings} lecturas recomendadas`:''} ›</span></a></li>`).join('')}</ul>`:'<p>Todavía no hay lecturas.</p>';
  return `<section class="tfm-card tfm-lecturas" aria-labelledby="tfm-lec-title"><h2 id="tfm-lec-title">Material para profundizar</h2><p class="tfm-note">Temas que quiero estudiar a fondo (posibles líneas del TFM): una explicación propia con animaciones y, al final, qué leer para seguir.</p>${body}</section>`;
}
function readingsBlock(list){
  if(!Array.isArray(list)||!list.length)return '';
  return `<section class="tema-section lec-reads" id="apartado-para-leer" aria-labelledby="titulo-para-leer"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">📚</span><div><h2 id="titulo-para-leer">Para seguir leyendo</h2></div></header><p>Ordenado de más fácil a más difícil. Lo marcado como <b>Empieza aquí</b> es lo primero que leería.</p><ol class="lec-read-list">${list.map(r=>`<li class="${r.start?'is-start':''}"><div class="lec-read-head"><span class="lec-kind">${esc(READ_KIND[r.kind]||r.kind||'')}</span>${r.start?'<span class="lec-start">Empieza aquí</span>':''}${r.level?`<span class="lec-level">${esc(r.level)}</span>`:''}</div><p class="lec-read-title">${/^https:\/\//.test(r.url||'')?`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)} ↗</a>`:esc(r.title)}</p>${r.author?`<p class="lec-author">${esc(r.author)}</p>`:''}<p>${rich(r.why,'inline')}</p></li>`).join('')}</ol></div></section>`;
}
function lecturaPage(id){
  const e=loadRes('lec-'+id,`lecturas/${id}.json`);
  if(e.status==='loading')return `<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando la lectura…</p></div>`;
  if(e.status==='error')return `<a class="back-link" href="#/tfm">← TFM</a>${heading('No se ha podido cargar la lectura.','Comprueba tu conexión y vuelve a intentarlo.')}`;
  const a=e.data;libSeen=new Set();cmdSeen=new Set();const href=s=>`#/lectura/${esc(id)}?apartado=${encodeURIComponent(s)}`;
  const nav=[...a.sections.map(s=>[s.id,s.title]),...(a.readings?.length?[['para-leer','Para seguir leyendo']]:[])];
  return `<a class="back-link" href="#/tfm">← TFM · Material para profundizar</a><header class="tema-hero" data-math><div class="tema-hero-main"><p class="tema-kicker">${esc(a.area||'Lectura')} · para profundizar</p><h1>${esc(a.title)}</h1><ul class="tema-facts"><li><b>${a.sections.length}</b> apartados</li>${a.minutes?`<li><b>${a.minutes}</b> min de lectura</li>`:''}${a.readings?.length?`<li><b>${a.readings.length}</b> lecturas recomendadas</li>`:''}${a.subtitle?`<li>${esc(a.subtitle)}</li>`:''}</ul><p class="tema-why">${rich(a.intro,'inline')}</p></div></header>
<div class="tema-layout" data-math><nav class="tema-index" aria-label="Apartados de la lectura"><details open><summary>Apartados</summary><ol>${nav.map(([sid,t],i)=>`<li><a href="${href(sid)}"><span class="tema-index-number">${i+1}</span><span>${esc(t)}</span></a></li>`).join('')}</ol></details></nav>
<article class="tema-body">${a.sections.map((s,i)=>`<section class="tema-section" id="apartado-${esc(s.id)}" aria-labelledby="titulo-${esc(s.id)}"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">${i+1}</span><div><h2 id="titulo-${esc(s.id)}">${esc(s.title)}</h2></div></header>${s.blocks.map(temaBlock).join('')}</div></section>`).join('')}${readingsBlock(a.readings)}
<p class="local-note">Material extra para profundizar, fuera del temario oficial: no cae en el examen.</p></article></div>`;
}
// Fórmulas en notación LaTeX ($…$ en línea, $$…$$ en bloque) dentro de [data-math], con KaTeX (versión fija, desde
// jsDelivr) que solo se descarga en las páginas que lo usan. lecturas.js llama a window.bitTex(el) tras cada cambio.
const KATEX='https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
let katexReady=null;
function loadKatex(){
  if(katexReady)return katexReady;
  const css=document.createElement('link');css.rel='stylesheet';css.href=KATEX+'katex.min.css';css.crossOrigin='anonymous';document.head.appendChild(css);
  const js=src=>new Promise((ok,ko)=>{const el=document.createElement('script');el.src=KATEX+src;el.crossOrigin='anonymous';el.onload=ok;el.onerror=ko;document.head.appendChild(el);});
  katexReady=js('katex.min.js').then(()=>js('contrib/auto-render.min.js')).catch(()=>{katexReady=null;});
  return katexReady;
}
const TEX_OPTS={delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false,ignoredClasses:['lw-canvas']};
window.bitTex=el=>{if(el&&window.renderMathInElement)window.renderMathInElement(el,TEX_OPTS);};
function renderMath(){
  const roots=document.querySelectorAll?.('[data-math]');if(!roots?.length)return;
  loadKatex()?.then(()=>roots.forEach(r=>{if(r.isConnected)window.bitTex(r);}));
}
let lecMod=null;
function mountWidgets(){
  if(!document.querySelector?.('[data-widget]:not([data-mounted])'))return;
  lecMod??=import('./lecturas.js?v=4').catch(()=>{lecMod=null;return null;});
  lecMod.then(m=>m?.mount(document));
}
// «Experimentos» (content/experimentos → dist/experimentos, scripts/build-resueltas.mjs): laboratorios guiados
// en tu propio ordenador, explicados desde cero, con los mismos bloques que los temas.
const expIndex=()=>{const e=loadRes('exp-index','experimentos/index.json');return e.status==='ready'?e.data:[];};
function experimentosPage(){
  const e=loadRes('exp-index','experimentos/index.json');
  if(e.status==='loading')return `<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando experimentos…</p></div>`;
  const list=e.data||[];
  return `<a class="back-link" href="#/temas">← Asignaturas</a>${heading('Experimentos','Laboratorios en tu propio ordenador, paso a paso y sin dar nada por sabido: montas, pruebas y entiendes por qué funciona.')}${list.length?`<section class="exp-list">${list.map((a,i)=>`<a class="res-card exp-card" href="#/experimento/${esc(a.id)}"><span class="res-kicker">Experimento ${i+1}${a.time?' · '+esc(a.time):''}</span><b>${esc(a.title)}</b><small>${esc(a.subtitle||'')}</small><p>${rich(a.intro||'','inline')}</p><span class="exp-meta">${a.sections} pasos ›</span></a>`).join('')}</section>`:'<p>Todavía no hay experimentos.</p>'}<p class="local-note">Todo se hace en tu ordenador, dentro de contenedores: no sale nada a internet ni tocas redes ajenas.</p>`;
}
function experimentoPage(id){
  const e=loadRes('exp-'+id,`experimentos/${id}.json`);const list=expIndex();
  const back=`<a class="back-link" href="#/experimentos">← Experimentos</a>`;
  if(e.status==='loading')return `${back}<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando el experimento…</p></div>`;
  if(e.status==='error')return `${back}${heading('No se ha podido cargar el experimento.','Comprueba tu conexión y vuelve a intentarlo.')}`;
  const a=e.data;libSeen=new Set();cmdSeen=new Set();const href=s=>`#/experimento/${esc(id)}?apartado=${encodeURIComponent(s)}`;
  const pos=list.findIndex(x=>x.id===id);const prev=pos>0?list[pos-1]:null,next=pos>=0&&pos<list.length-1?list[pos+1]:null;
  const pager=(prev||next)?`<nav class="exp-pager" aria-label="Otros experimentos">${prev?`<a class="btn secondary" href="#/experimento/${esc(prev.id)}">← ${esc(prev.title)}</a>`:'<span></span>'}${next?`<a class="btn" href="#/experimento/${esc(next.id)}">Siguiente: ${esc(next.title)} →</a>`:''}</nav>`:'';
  return `${back}<header class="tema-hero"><div class="tema-hero-main"><p class="tema-kicker">Experimento${pos>=0?' '+(pos+1):''}${a.time?' · '+esc(a.time):''}</p><h1>${esc(a.title)}</h1><ul class="tema-facts"><li><b>${a.sections.length}</b> pasos</li><li>${esc(a.subtitle||'')}</li></ul><p class="tema-why">${rich(a.intro,'inline')}</p></div></header>
<div class="tema-layout"><nav class="tema-index" aria-label="Pasos del experimento"><details open><summary>Pasos</summary><ol>${a.sections.map((s,i)=>`<li><a href="${href(s.id)}"><span class="tema-index-number">${i+1}</span><span>${esc(s.title)}</span></a></li>`).join('')}</ol></details></nav>
<article class="tema-body">${a.sections.map((s,i)=>`<section class="tema-section" id="apartado-${esc(s.id)}" aria-labelledby="titulo-${esc(s.id)}"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">${i+1}</span><div><h2 id="titulo-${esc(s.id)}">${esc(s.title)}</h2></div></header>${s.blocks.map(temaBlock).join('')}</div></section>`).join('')}
${pager}<p class="local-note">Las salidas que ves son las reales del laboratorio, copiadas tal cual al probar cada comando.</p></article></div>`;
}
// Bloque de fórmulas (code con lang:"tex"): LaTeX en modo display que KaTeX pinta si el tema lleva "math": true.
function texBlock(b){return `<figure class="tb-math">${b.title?`<figcaption>${rich(b.title)}</figcaption>`:''}<div class="tex-display">$$${esc(b.text)}$$</div>${b.note?`<p class="tex-note">${rich(b.note,'inline')}</p>`:''}</figure>`;}
function resumenPage(n){
  const topic=topicInfo(n);
  if(!tieneResumen(topic)||!temaIndex.has(n))return notFound();
  const entry=loadTema(n);
  if(entry.status!=='ready')return temaPage(n);
  sgStart(entry.data.siglas);
  try{return resumenHTML(entry.data,n,{rich,esc,ICONS});}
  finally{sgEnd();}
}
// Al final del tema: volver a la asignatura o pasar al tema anterior / siguiente (con su progreso).
function temaPager(topic){
  const list=bank.topics.filter(t=>t.course===topic.course&&temaIndex.has(t.id)).sort((a,b)=>a.number-b.number);
  const i=list.findIndex(t=>t.id===topic.id),prev=list[i-1],next=list[i+1];
  const state=t=>{const secs=temaIndex.get(t.id)?.sections||0,st=secs?studiedTotal(t.id,secs):0;return secs&&st>=secs?' · ✓ estudiado':st?` · ${st}/${secs}`:'';};
  const link=(t,dir)=>t?`<a class="tema-pager-link ${dir}" href="#/tema/${t.id}/estudio"><small>${dir==='prev'?'← Tema anterior':'Siguiente tema →'}${state(t)}</small><b>${esc(topicTitle(t.id))}</b></a>`:'<span></span>';
  return `<nav class="tema-pager" aria-label="Otros temas">${link(prev,'prev')}<a class="tema-pager-up" href="#/asignatura/${esc(topic.course)}">Todos los temas de ${esc(courseTitle(topic.course))}</a>${link(next,'next')}</nav>`;
}
function temaPage(n){
  const topic=topicInfo(n);if(!topic||!temaIndex.has(n))return notFound();
  const entry=loadTema(n);const back=`<a class="back-link" href="#/tema/${n}">← ${esc(topicTitle(n))}</a>`;
  if(entry.status==='loading')return `${back}<div class="loading"><span class="spinner" aria-hidden="true"></span><p>Cargando el tema digital…</p></div>`;
  if(entry.status==='error')return `${back}${heading('No se ha podido cargar el tema digital.','Comprueba tu conexión y vuelve a intentarlo.')}<button class="btn" data-action="tema-retry" data-topic="${n}">Volver a intentarlo</button>`;
  const t=entry.data;libSeen=new Set();cmdSeen=new Set();const qs=topicQuestions(bank.questions,n);
  const bySection=new Map(t.sections.map(s=>[s.id,[]]));qs.forEach(q=>bySection.get(t.questions[q.id].section)?.push(q));
  const intro=t.intro;const prog=temaProgress(n);const secIds=t.sections.filter(s=>!s.anexo).map(s=>s.id);const nAnexos=t.sections.length-secIds.length;const doneN=secIds.filter(i=>prog.studied[i]).length;const lastIdx=secIds.indexOf(prog.last);
  const progress=`<div class="tema-progress"><div class="tema-progress-row"><p class="tema-progress-text"><b>${doneN}</b> de ${secIds.length} apartados estudiados</p><button type="button" class="tema-all" data-action="tema-studied-all" data-topic="${n}">${doneN>=secIds.length?'Desmarcar todos':'Marcar todos como estudiados'}</button></div><progress max="${secIds.length}" value="${doneN}" aria-label="Apartados estudiados"></progress>${lastIdx>=0?`<a class="btn secondary tema-resume" href="${sectionHref(n,prog.last)}" data-resume="${esc(prog.last)}">Continuar donde lo dejaste · apartado ${lastIdx+1}</a>`:''}</div>`;
  const facts=[`<li><b>${secIds.length}</b> apartados</li>`,nAnexos?`<li><b>${nAnexos}</b> ${nAnexos===1?'anexo':'anexos'}</li>`:'',t.minutes?`<li><b>${t.minutes}</b> min de lectura</li>`:'',`<li><b>${qs.length}</b> preguntas argumentadas</li>`].join('');
  sgStart(t.siglas);try{
  return `<div class="tema-page"${t.math?' data-math':''}>${back}<header class="tema-hero"><div class="tema-hero-main"><p class="tema-kicker">${esc(courseTitle(topic.course))}, tema ${topic.number}<span class="sr-only">. Tema digital</span></p><h1>${esc(topicTitle(n).replace(/^Tema \d+\.\s*/,''))}</h1><ul class="tema-facts">${facts}</ul><p class="tema-why">${rich(intro.why,'inline')}</p>${progress}</div>${intro.before||intro.goals?`<div class="tema-intro">${intro.before?`<section class="tema-before"><h2>Antes de empezar</h2><ul>${intro.before.map(i=>`<li>${rich(i,'inline')}</li>`).join('')}</ul></section>`:''}${intro.goals?`<section class="tema-goals"><h2>Al terminar sabrás</h2><ul>${intro.goals.map(i=>`<li>${rich(i,'inline')}</li>`).join('')}</ul></section>`:''}</div>`:''}</header>
<div class="tema-prelude">${caminoBlock(t)}${clasesBlock(t)}</div>${resueltasLink(a=>a.topic===n)}<div class="tema-layout"><nav class="tema-index" aria-label="Apartados del tema"><a class="tema-index-back" href="#/asignatura/${esc(topic.course)}" title="Volver a los temas de ${esc(courseTitle(topic.course))}" aria-label="Volver a los temas de ${esc(courseTitle(topic.course))}">← Temas</a><details open><summary>Apartados</summary><ol>${t.sections.map((s,i)=>`<li data-section-li="${esc(s.id)}"${s.anexo?' class="is-anexo"':prog.studied[s.id]?' class="is-studied"':''}><a href="${sectionHref(n,s.id)}" data-section="${esc(s.id)}"><span class="tema-index-number">${s.anexo?'A':i+1}</span><span>${esc(s.title)}</span>${bySection.get(s.id).length?`<small>${bySection.get(s.id).length} preg.</small>`:''}<span class="tema-index-done" aria-hidden="true">✓</span></a></li>`).join('')}${t.summary?`<li><a href="${sectionHref(n,'resumen')}" data-section="resumen"><span class="tema-index-number">✓</span><span>Resumen</span></a></li>`:''}${t.glossary?`<li><a href="${sectionHref(n,'glosario')}" data-section="glosario"><span class="tema-index-number">Aa</span><span>Glosario</span></a></li>`:''}${t.siglas&&Object.keys(t.siglas).length?`<li><a href="${sectionHref(n,'siglas')}" data-section="siglas"><span class="tema-index-number">AB</span><span>Siglas</span></a></li>`:''}</ol></details><a class="btn secondary full" href="#/practica/${n}/0">Test completo de 30 →</a></nav>
<article class="tema-body">${rbLegend(t)}${t.sections.map((s,i)=>{const list=bySection.get(s.id);return `<section class="tema-section${s.anexo?' tema-anexo':''}" id="apartado-${esc(s.id)}" aria-labelledby="titulo-${esc(s.id)}"><div class="tema-section-content"><header class="tema-section-head"><span class="tema-section-number" aria-hidden="true">${s.anexo?'A':i+1}</span><div>${s.anexo?'<p class="tema-anexo-tag">Anexo · para profundizar, no cuenta para completar el tema</p>':''}<h2 id="titulo-${esc(s.id)}"><span class="sr-only">${s.anexo?'Anexo':`Apartado ${i+1}`}. </span>${sgApply(esc(s.title))}</h2><p class="tema-section-meta">${pageLinks(topic,s.pages)}${list.length?`<span>${list.length} ${list.length===1?'pregunta':'preguntas'} del test</span>`:''}</p></div></header>${s.blocks.map(rbBlock).join('')}<div class="studied-row">${list.length?`<button type="button" class="tq-show" data-action="tq-panel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>Mostrar preguntas <span class="tq-count">${tqCount(list)}</span></button>`:''}${s.anexo?'':`<button type="button" class="studied-toggle" data-action="tema-studied" data-topic="${n}" data-section="${esc(s.id)}" aria-pressed="${prog.studied[s.id]?'true':'false'}"><span class="studied-box" aria-hidden="true"></span>He estudiado este apartado</button>`}</div></div>${list.length?`<aside class="tema-section-questions" aria-label="Preguntas del apartado ${i+1}"><h3>Pon a prueba este apartado <span class="tq-count">${tqCount(list)}</span><button type="button" class="tq-hide" data-action="tq-panel" title="Ocultar las preguntas en todos los apartados"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>Ocultar</button></h3><p class="small">Elige una opción y comprueba al momento si aciertas.</p>${list.map(q=>temaQuestion(q,t.questions[q.id])).join('')}</aside>`:''}</section>`;}).join('')}
${t.summary?`<section class="tema-section tema-summary" id="apartado-resumen"><div class="tema-section-content"><h2>Resumen: lo que tienes que saber</h2><ul>${t.summary.map(i=>`<li>${rich(i,'inline')}</li>`).join('')}</ul></div></section>`:''}
${t.glossary?`<section class="tema-section tema-glossary-section" id="apartado-glosario"><div class="tema-section-content"><h2>Glosario</h2><dl class="tema-glossary">${t.glossary.map(g=>`<div><dt>${rich(g.term)}</dt><dd>${rich(g.text)}</dd></div>`).join('')}</dl></div></section>`:''}
${siglasSection(t)}
<p class="local-note">Explicación propia elaborada a partir del temario de la UNIR para estudiar desde cero. Ante cualquier duda manda el temario oficial.</p>${temaPager(topic)}</article></div></div>`;
  }finally{sgEnd();}
}
// «Siglas de este tema»: todas las siglas que salen en el tema, con su explicación (mapa preparado por build-temas).
function siglasSection(t){
  const list=sgList(t.siglas);if(!list.length)return '';
  return `<section class="tema-section tema-glossary-section tema-siglas" id="apartado-siglas"><div class="tema-section-content"><h2>Siglas de este tema</h2><p class="small">La primera vez que sale cada sigla se explica entre paréntesis; después, pasa el ratón o toca cualquier sigla subrayada para ver qué significa.</p><dl class="tema-glossary">${list.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></section>`;
}
// Clases grabadas del tema (content/clases-grabadas.json). El campus no da un enlace fijo a cada grabación
// (el vídeo va firmado con un token que caduca), así que cada clase abre la página «Clases» de la asignatura.
const clasesDate=f=>{const d=new Date(f+'T12:00:00');return isNaN(d)?'':d.toLocaleDateString('es-ES',{day:'numeric',month:'long'});};
function clasesBlock(t){
  const list=Array.isArray(t.clases)?t.clases:[];if(!list.length)return '';
  return `<section class="clases-tema" aria-labelledby="clases-tema-title"><div class="clases-head"><h2 id="clases-tema-title">${list.length===1?'Clase grabada de este tema':`${list.length} clases grabadas de este tema`}</h2><p class="small">Se abren en el campus (con tu sesión iniciada): busca la clase por su fecha y pulsa «Ver grabación».</p></div><ul class="clases-list">${list.map(c=>`<li><a class="clase" href="${esc(c.url)}" target="_blank" rel="noopener"><span class="clase-play" aria-hidden="true">▶</span><span class="clase-text"><b>${esc(c.titulo)}</b><small>${esc([clasesDate(c.fecha),c.minutos?`${c.minutos} min`:'',c.nota].filter(Boolean).join(', '))}</small></span><span class="clase-cta">Ver en el campus <span aria-hidden="true">↗</span><span class="sr-only"> (se abre en una pestaña nueva)</span></span></a></li>`).join('')}</ul></section>`;
}
function temaCard(topic){
  if(!temaIndex.has(topic.id))return '';
  const info=temaIndex.get(topic.id);
  const p=temaProgress(topic.id);const done=studiedTotal(topic.id,info.sections);const href=p.last?sectionHref(topic.id,p.last):`#/tema/${topic.id}/estudio`;
  return `<section class="tema-card" aria-labelledby="tema-card-title"><h2 id="tema-card-title">Tema digital</h2><p>Explicado paso a paso, con ejemplos, y con las ${topicQuestions(bank.questions,topic.id).length} preguntas del test respondidas y argumentadas opción por opción.</p><p class="material-meta">${info.sections} apartados${info.minutes?` · ${info.minutes} min de lectura`:''}${done?` · ${done} estudiados`:''}</p><a class="btn" href="${href}">${p.last||done?'Continuar el tema →':'Estudiar el tema →'}</a></section>`;
}
function temaFeedback(q,selected){
  if(!temaIndex.has(q.topic))return '';
  const t=temaReady(q.topic);if(!t)return `<p class="tema-feedback-loading small">Cargando la argumentación del tema digital…</p>`;
  const arg=t.questions[q.id];const section=t.sections.find(s=>s.id===arg.section);
  return `<details class="tema-feedback"${t.math?' data-math':''}><summary>Argumentación opción por opción</summary><p class="tq-reasoning">${rich(arg.reasoning)}</p>${arguedOptions(q,arg,selected)}${arg.doubt?`<p class="tq-doubt"><b>Para revisar:</b> ${rich(arg.doubt)}</p>`:''}</details><a class="tema-feedback-link" href="${sectionHref(q.topic,arg.section)}">Repasar en el tema digital: ${esc(section.title)} →</a>`;
}
function practiceIds(p){const params=currentRoute().params;return p.finishedAt&&params.get('repaso')==='1'&&params.get('filtro')==='errores'?p.ids.filter(id=>p.answers[id]!==questionMap.get(id).correct):p.ids;}
function blockLabel(b){return b===0?'Test completo':b===4?'Preguntas de clase':b===5?'Test del campus':b>=6?'Ampliación '+(b-5):'Test '+b;}
function eyebrow(text) { return `<p class="eyebrow">${text}</p>`; }
function heading(title, text, tag = 'TU CUADERNO DE NAVEGACIÓN') {
  return `<div class="page-heading"><h1>${title}</h1>${text ? `<p class="lead">${text}</p>` : ''}</div>`;
}
function questionImage(q) { return q.image ? `<figure class="question-image"><img src="${esc(q.image)}" width="600" height="360" loading="lazy" alt="Ilustración del enunciado. Consulta los detalles de la imagen para resolver la pregunta."><figcaption>Imagen original del banco de preguntas</figcaption></figure>` : ''; }
function optionsRead(q, selected, showCorrect = false) {
  return `<ol class="read-options">${q.options.map(o => `<li class="${showCorrect && o.key === q.correct ? 'correct' : ''} ${showCorrect && selected === o.key && selected !== q.correct ? 'incorrect' : ''}"><span class="option-letter">${o.key.toUpperCase()}</span><span>${esc(o.text)}${showCorrect && o.key === q.correct ? '<strong class="answer-label">Respuesta correcta</strong>' : ''}${showCorrect && selected === o.key ? '<strong class="answer-label">Tu respuesta</strong>' : ''}</span></li>`).join('')}</ol>`;
}
function activeSession() { return session && !session.finishedAt ? session : null; }
function getPractice(topic, block) {
  const blocks=practiceMap.get(topic)||[]; const ids=(block===0?baseQuestions(bank.questions,topic):block===5?(campusQuestions(bank,topic).length?campusQuestions(bank,topic):null):block>=1&&block<=4?blocks[block-1]:block>=6&&block<=10?extraBlocks(bank.questions,topic)[block-6]:null)?.map(q=>q.id);
  if(!ids)return null;
  const saved=read(`practice:${topic}:${block}`);
  return saved?.topic===topic&&saved?.block===block&&validPractice(saved,ids,questionMap) ? saved : {topic,block,ids,index:0,answers:{},checked:[],finishedAt:null};
}
function savePractice(p){write(`practice:${p.topic}:${p.block}`,p);}
function autoAdvanceEnabled(){return read('autoAdvance',false)===true;}
function autoAdvanceControl(){
  return `<label class="auto-advance" for="auto-advance"><span>Avance automático<small>Pasar a la siguiente al responder</small></span><span class="switch-toggle"><input id="auto-advance" type="checkbox" role="switch" ${autoAdvanceEnabled()?'checked':''}><span class="switch-track" aria-hidden="true"></span></span></label>`;
}
function swipeHint() { return '<p class="swipe-hint">← Desliza para cambiar de pregunta →<span class="sr-only">También puedes elegir el número de pregunta o usar las flechas del teclado fuera de las respuestas.</span></p>'; }
function questionButtons(index,total,lastAction='',lastLabel='') {
  const last=index===total-1;
  return `<div class="exam-pagination"><button class="btn secondary" data-action="question-step" data-direction="-1" ${index===0?'disabled':''}>← Anterior</button><button class="btn" data-action="${last&&lastAction?lastAction:'question-step'}" data-direction="1" ${last&&!lastAction?'disabled':''}>${last&&lastLabel?lastLabel:'Siguiente →'}</button></div>`;
}
function numberNavigation(index,total,kind) {
  return `<details class="number-navigation"><summary>Ir a pregunta <span>${index+1} / ${total}</span></summary><div class="question-dots">${Array.from({length:total},(_,i)=>`<button type="button" class="question-dot ${i===index?'current':''}" data-action="question-jump" data-index="${i}" aria-label="Ir a pregunta ${i+1}" ${i===index?'aria-current="step"':''}>${i+1}</button>`).join('')}</div></details>`;
}
function practicePage(topic,block) {
  const p=getPractice(topic,block);if(!p)return notFound();
  const reviewing=currentRoute().params.get('repaso')==='1'&&!!p.finishedAt;
  const ids=practiceIds(p);p.index=Math.min(p.index,Math.max(0,ids.length-1));
  const count=Object.keys(p.answers).length;const score=p.ids.filter(id=>p.answers[id]===questionMap.get(id).correct).length;
  if(p.finishedAt&&!reviewing)return `<a class="back-link" href="#/tema/${topic}">← Tests del tema</a>${heading('Test terminado',`${esc(topicTitle(topic))} · ${blockLabel(block)}`)}<section class="practice-result"><span class="practice-score">${score}<small>/${p.ids.length}</small></span><h2>${score===p.ids.length?'Todo correcto':'Sigue aprendiendo'}</h2><p>${p.ids.length-count} en blanco · ${count-score} incorrectas</p><button class="btn full" data-action="practice-review" data-topic="${topic}" data-block="${block}">Repasar respuestas</button>${score<p.ids.length?`<button class="btn secondary full" data-action="practice-errors" data-topic="${topic}" data-block="${block}">Repasar errores y blancos (${p.ids.length-score})</button>`:''}<button class="btn secondary full" data-action="practice-reset" data-topic="${topic}" data-block="${block}">Repetir test</button><a class="btn text full" href="#/tema/${topic}">Volver a los tests</a></section>`;
  if(!ids.length)return `${heading('No hay errores que repasar','Todas las respuestas de este test son correctas.')}<a class="btn" href="#/practica/${topic}/${block}">Ver resultado</a>`;
  const q=questionMap.get(ids[p.index]);const checked=reviewing||p.checked.includes(q.id);const selected=p.answers[q.id];
  return `<a class="back-link" href="#/tema/${topic}">← Tests del tema</a><div class="practice-heading"><div><p class="eyebrow">${esc(courseTitle(q.course))} · TEMA ${topicInfo(topic).number} · ${blockLabel(block).toUpperCase()}</p><h1>Pregunta ${p.index+1}<span> / ${ids.length}</span></h1></div><span class="saved-label">${storageFailed?'Sin guardar':'Guardado'}</span></div><progress class="practice-progress" value="${reviewing?ids.length:count}" max="${reviewing?ids.length:p.ids.length}" aria-label="Preguntas respondidas"></progress>${reviewing?'':autoAdvanceControl()}<section class="question-panel practice-panel"><h2 class="exam-question">${esc(q.text)}</h2>${questionImage(q)}<fieldset class="answer-options"><legend class="sr-only">Elige una respuesta</legend>${q.options.map(o=>`<label class="answer-option ${selected===o.key?'selected':''} ${checked&&q.correct===o.key?'is-correct':''} ${checked&&selected===o.key&&selected!==q.correct?'is-incorrect':''}"><input type="radio" name="practice-answer" value="${o.key}" ${reviewing?'disabled':''} ${selected===o.key?'checked':''}><span class="option-letter">${o.key.toUpperCase()}</span><span>${esc(o.text)}${checked&&q.correct===o.key?'<strong class="answer-label">✓ Respuesta correcta</strong>':''}${checked&&selected===o.key&&selected!==q.correct?'<strong class="answer-label">✕ Tu respuesta</strong>':''}</span></label>`).join('')}</fieldset>${checked?`<p class="practice-feedback ${selected===q.correct?'right':'wrong'}" role="status">${selected===q.correct?'✓ Correcto':selected?'La respuesta correcta es '+q.correct.toUpperCase()+'.':'Sin responder. La respuesta correcta es '+q.correct.toUpperCase()+'.'}</p>${explanation(q)}${temaFeedback(q,selected)}`:`<button class="btn secondary full check-answer" data-action="practice-check" ${selected?'':'disabled'}>Comprobar respuesta</button>`}${questionButtons(p.index,ids.length,'practice-finish',reviewing?'Ver resultado':'Terminar test')}${swipeHint()}${numberNavigation(p.index,ids.length,'practice')}</section><p class="local-note">${reviewing?'Revisión del test terminado.':'Respuestas y posición guardadas en este navegador.'}</p>`;
}
// Progreso de estudio para la portada: un tema cuenta como estudiado cuando todos sus apartados están marcados.
function studyStats(){
  const per=bank.courses.map(c=>{const topics=bank.topics.filter(t=>t.course===c.id&&temaIndex.get(t.id)?.sections).sort((a,b)=>a.number-b.number).map(t=>{const secs=temaIndex.get(t.id).sections,st=studiedTotal(t.id,secs);return {t,secs,st,full:st>=secs};});return {c,topics,done:topics.filter(x=>x.full).length};});
  const all=per.flatMap(x=>x.topics);
  return {per,total:all.length,done:all.filter(x=>x.full).length,secs:all.reduce((n,x)=>n+x.secs,0),st:all.reduce((n,x)=>n+x.st,0)};
}
function studyBadge(){
  const s=studyStats();if(!s.total)return '';const full=s.done>=s.total;
  return `<span class="study-badge${s.done?' is-on':''}${full?' is-max':''}" title="${s.st} de ${s.secs} apartados marcados"><span aria-hidden="true">${full?'🏆':'✓'}</span><b>${s.done}/${s.total}</b> temas estudiados</span>`;
}
// Temas de una asignatura en la portada: completo (todos los apartados marcados), empezado o sin tocar.
function courseStudyDots(id){
  const topics=bank.topics.filter(t=>t.course===id&&temaIndex.get(t.id)?.sections).sort((a,b)=>a.number-b.number);if(!topics.length)return '';
  const rows=topics.map(t=>{const secs=temaIndex.get(t.id).sections,st=studiedTotal(t.id,secs);return {t,secs,st,full:st>=secs};});
  const full=rows.filter(r=>r.full).length,part=rows.filter(r=>r.st&&!r.full).length;
  const label=full||part?`<b>${full}/${rows.length}</b> estudiados${part?` · ${part} a medias`:''}`:'Aún sin temas estudiados';
  return `<div class="study-dots"><span class="study-dots-label${full?' is-on':''}">${label}</span><span class="study-dots-row" aria-hidden="true">${rows.map(r=>`<span class="study-dot${r.full?' is-full':r.st?' is-part':''}" title="Tema ${r.t.number} · ${esc(String(topicTitle(r.t.id)).replace(/^Tema\s+\d+\s*[.:–—-]?\s*/i,''))} · ${r.full?'estudiado':r.st?`${r.st} de ${r.secs} apartados`:'sin empezar'}"${r.st&&!r.full?` style="--p:${Math.round(r.st/r.secs*100)}%"`:''}>${r.full?'✓':r.t.number}</span>`).join('')}</span><span class="sr-only">${rows.filter(r=>r.full).map(r=>'Tema '+r.t.number).join(', ')||''}</span></div>`;
}
function home() {
  const active=activeSession();
  return `${heading('Asignaturas','Tu máster, una pregunta cada vez.')}${examBanner()}<div class="progress-summary"><span><b>${number(bank.questions.length)}</b> preguntas con explicación</span>${studyBadge()}<span>${bank.courses.length} asignaturas</span></div>${active?`<a class="resume-link" href="#/examen"><span><b>Simulacro en curso</b><small>${Object.keys(active.answers).length} de ${active.ids.length} respondidas · El reloj sigue corriendo</small></span><span aria-hidden="true">→</span></a>`:''}<section class="topic-list" aria-label="Asignaturas">${bank.courses.map((c,i)=>{const topics=bank.topics.filter(t=>t.course===c.id);const done=topics.reduce((n,t)=>n+practiceMap.get(t.id).filter((_,j)=>getPractice(t.id,j+1).finishedAt).length,0);return `<a class="topic-card" href="#/asignatura/${esc(c.id)}"><span class="unit-number">${String(i+1).padStart(2,'0')}</span><div><h2>${esc(c.shortTitle||c.title)}</h2><p>${topics.length} temas · ${number(bank.questions.filter(q=>q.course===c.id).length)} preguntas${done?' · '+done+' tests terminados':''}</p>${courseStudyDots(c.id)}</div><span class="row-arrow" aria-hidden="true">›</span></a>`;}).join('')}<a class="topic-card exp-topic" href="#/experimentos"><span class="unit-number">${String(bank.courses.length+1).padStart(2,'0')}</span><div><h2>Experimentos</h2><p>Laboratorios guiados en tu ordenador${expIndex().length?' · '+expIndex().length+' experimentos':''}</p></div><span class="row-arrow" aria-hidden="true">›</span></a></section><p class="local-note">30 preguntas base por tema y hasta 50 de ampliación. Tu progreso se guarda solo en este navegador.</p><a class="rules-link" href="#/reglas">Cómo estudiar y procedencia de las preguntas ↗</a>`;
}
function coursePage(id){
  const course=bank.courses.find(c=>c.id===id);if(!course)return notFound();
  const topics=bank.topics.filter(t=>t.course===id).sort((a,b)=>a.number-b.number);
  return `<a class="back-link" href="#/temas">← Asignaturas</a>${heading(esc(course.shortTitle||course.title),'30 preguntas base y 50 de ampliación por tema · Explicaciones y fuente al comprobar')}${id==='redes'?'<a class="inf-entry" href="guia-redes.html"><span><b>Resumen de examen de Redes</b><small>Los 10 temas · Caso del pago duplicado · Exportar a PDF</small></span><span class="row-arrow">→</span></a>':''}${realesCourseLink(id)}${resueltasLink(a=>a.course===id)}${especialesLink(id)}<a class="inf-entry" href="#/asignatura/${esc(id)}/infinito"><span class="inf-entry-ico" aria-hidden="true">∞</span><span><b>Test infinito con Claude</b><small>Elige temas o «Todo lo estudiado» · tipo test, redactar, casos y detecta el error${id==='sistemas'?', más análisis de código':''}</small></span><span class="row-arrow" aria-hidden="true">›</span></a><section class="topic-list" aria-label="Temas de la asignatura">${topics.map(t=>{const done=practiceMap.get(t.id).filter((_,i)=>getPractice(t.id,i+1).finishedAt).length;const extraN=(practiceMap.get(t.id)[3]||[]).length;const ampN=extraBlocks(bank.questions,t.id).flat().length;const secs=temaIndex.get(t.id)?.sections||0,stud=secs?studiedTotal(t.id,secs):0,full=secs>0&&stud>=secs;const repaso=tieneResumen(t)&&secs;return `${repaso?'<div class="rp-unit">':''}<a class="topic-card${full?' is-complete':''}" href="#/tema/${t.id}"><span class="unit-number">${full?'<span aria-hidden="true">✓</span>':String(t.number).padStart(2,'0')}</span><div><h2>${esc(topicTitle(t.id))}${full?'<span class="sr-only"> (completado)</span>':''}</h2><p>${secs?`<span class="tema-pill">Tema digital${full?' · Completado ✓':stud?` · ${stud}/${secs}`:''}</span> `:''}3 tests de 10 · Test completo de 30${extraN?' · +'+extraN+' de clase':''}${ampN?' · +'+ampN+' de ampliación':''}${done?' · '+done+' terminados':''}</p></div><span class="row-arrow" aria-hidden="true">›</span></a>${repaso?`<a class="rp-link" href="#/tema/${t.id}/resumen" aria-label="Resumen gráfico del tema ${t.number}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 10 5-10 5L2 8z" fill="currentColor" fill-opacity=".2"/><path d="m2 12 10 5 10-5M2 16l10 5 10-5"/></svg>Resumen gráfico</a></div>`:''}`;}).join('')}</section><a class="btn secondary full course-sim" href="#/simulacro?asignatura=${esc(id)}">Simulacro de esta asignatura →</a>${courseExamLink(id)}`;
}
function topicPage(n,params){
  const topic=topicInfo(n);if(!topic)return notFound();
  const blocks=practiceMap.get(n);const completed=blocks.slice(0,3).filter((_,i)=>getPractice(n,i+1).finishedAt).length;
  const row=(qs,b)=>{const p=getPractice(n,b);const count=Object.keys(p.answers).length;const correct=p.ids.filter(id=>p.answers[id]===questionMap.get(id).correct).length;return `<a class="test-row" href="#/practica/${n}/${b}"><span class="test-number">${b===0?'30':b===4?'+':b===5?'U':b>=6?'A'+(b-5):b}</span><div><h2>${blockLabel(b)}</h2><p>${p.finishedAt?`${correct}/${qs.length} aciertos · Terminado`:count?`${count}/${qs.length} respondidas · Continuar`:qs.length+' preguntas'}</p></div><span class="test-state">${p.finishedAt?'✓':count?'Continuar':'›'}</span></a>`;};
  return `<a class="back-link" href="#/asignatura/${esc(topic.course)}">← Temas de ${esc(courseTitle(topic.course))}</a>${heading(esc(topicTitle(n)),`${number(bank.questions.filter(q=>q.topic===n).length)} preguntas con explicación`)}<div class="topic-columns"><div class="topic-study">${temaCard(topic)}<button type="button" class="tu-entry" data-open-test>Practicar con Claude</button><a class="tu-entry" href="#/asignatura/${esc(topic.course)}/infinito?tema=${n}">Test infinito (este tema u otros, tipo test y de redactar) →</a>${practicasCard(topic)}</div><div class="topic-tests"><div class="progress-summary"><span>${completed} de 3 bloques terminados</span><span>Avance guardado</span></div><section class="test-list" aria-label="Tests del tema">${blocks.slice(0,3).map((qs,i)=>row(qs,i+1)).join('')}${row(baseQuestions(bank.questions,n),0)}${blocks[3]?row(blocks[3],4):''}${campusQuestions(bank,n).length?row(campusQuestions(bank,n),5):''}${extraBlocks(bank.questions,n).map((qs,i)=>row(qs,i+6)).join('')}</section><p class="local-note">El test completo contiene las mismas 30 preguntas de los tres bloques, con progreso independiente.${blocks[3]?' «Preguntas de clase» reúne lo que los profesores remarcaron en clase como importante o trampa de examen.':''}${campusQuestions(bank,n).length?' «Test del campus» reproduce las preguntas del test del tema en el campus, en su orden; las que no estaban en el banco llevan una clave razonada con el temario.':''}${extraBlocks(bank.questions,n).length?' «Ampliación» son tests de 10 preguntas nuevas del temario para seguir practicando, con la misma explicación opción por opción.':''} Pulsa «Comprobar respuesta» para entender cada solución.</p></div></div>`;
}
function distributionTable(result){
  if(!result)return '';
  return `<div class="table-wrap"><table><caption class="sr-only">Resultado por tema</caption><thead><tr><th scope="col">Tema</th><th scope="col">Aciertos</th><th scope="col">Blancos</th></tr></thead><tbody>${result.byTopic.map(row=>`<tr><th scope="row">${esc(courseTitle(topicInfo(row.topic).course))} · ${esc(topicTitle(row.topic))}</th><td>${row.correct}/${row.total}</td><td>${row.blank}</td></tr>`).join('')}</tbody></table></div>`;
}
function setup(){
 const active=activeSession();const selected=currentRoute().params.get('asignatura')||read('simulationCourse','');
 return `${heading('Simulacro','30 preguntas mezcladas para comprobar lo aprendido.')}${realesBanner()}${simulacroExamLink()} ${active?`<aside class="resume-panel"><strong>Simulacro en curso</strong><p>${Object.keys(active.answers).length} de ${active.ids.length} respondidas. El reloj sigue corriendo.</p><a class="btn" href="#/examen">Continuar simulacro →</a></aside>`:''}<section class="exam-brief"><p class="xr-tagline">${TAG_IA} Test rápido de 30 preguntas</p><form id="simulation-settings" novalidate><label class="field-label" for="simulation-course">Asignatura</label><select id="simulation-course" name="course"><option value="">Todas las asignaturas</option>${bank.courses.map(c=>`<option value="${esc(c.id)}" ${c.id===selected?'selected':''}>${esc(c.shortTitle||c.title)}</option>`).join('')}</select><div class="exam-numbers"><div><b>30</b><span>preguntas</span></div><div><b>45</b><span>minutos de práctica</span></div></div><h2>Practica sin pistas</h2><p class="brief-text">Responde, cambia tu elección o marca las preguntas que quieras revisar. Las explicaciones aparecen al entregar.</p><p class="small">Es una práctica personal: no reproduce un examen oficial ni establece la nota del campus. Sin penalización por error. La duración de 45 minutos es orientativa.</p><p class="small">El reloj no se pausa. Si cierras o recargas, se pierde el intento. Solo se guarda el resultado final.</p><button type="button" class="btn full start-exam" data-action="start">${active?'Empezar otro simulacro':'Empezar simulacro'} →</button><p class="small start-note">${active?'Se entregará el actual antes de empezar otro.':'El tiempo empieza al pulsar.'}</p></form></section>`;
}
function renderExam() {
  session = activeSession();
  if (!session) { main.innerHTML = `${heading('No hay un simulacro en marcha.','Al recargar o cerrar se descarta el intento. Puedes iniciar otro o consultar los resultados ya entregados.')}<a class="btn" href="#/simulacro">Preparar simulacro →</a>`; return; }
  if (remaining(session.deadline) === 0) { finish(true); return; }
  const q=questionMap.get(session.ids[session.index]); const answered=Object.keys(session.answers).length;
  main.innerHTML = `<div class="exam-top"><div><p class="eyebrow">SIMULACRO DE PRÁCTICA · EN CURSO</p><p class="exam-position">Pregunta <b>${session.index+1}</b> de ${session.ids.length}</p></div><div class="clock-box"><span>Tiempo restante</span><strong id="clock" role="timer" aria-label="Tiempo restante">${formatTime(remaining(session.deadline))}</strong></div><button class="btn secondary" data-action="submit">Entregar simulacro</button></div>${autoAdvanceControl()}<div class="exam-layout"><section class="question-panel"><div class="question-meta">${topicBadge(q.topic)}<span>${esc(topicTitle(q.topic))}</span></div><h1 class="exam-question">${esc(q.text)}</h1>${questionImage(q)}<fieldset class="answer-options"><legend class="sr-only">Elige una respuesta</legend>${q.options.map(o=>`<label class="answer-option ${session.answers[q.id]===o.key?'selected':''}"><input type="radio" name="answer" value="${o.key}" ${session.answers[q.id]===o.key?'checked':''}><span class="option-letter">${o.key.toUpperCase()}</span><span>${esc(o.text)}</span></label>`).join('')}</fieldset><div class="question-tools"><button class="btn text" data-action="flag" aria-pressed="${session.flags.includes(q.id)}">${session.flags.includes(q.id)?'⚑ Marcada para revisar':'⚐ Marcar para revisar'}</button><button class="btn text" data-action="clear-answer" ${session.answers[q.id]?'':'disabled'}>Borrar respuesta</button></div>${questionButtons(session.index,session.ids.length,'submit','Entregar simulacro')}${swipeHint()}</section><aside class="question-navigator" aria-label="Navegación de preguntas"><details class="navigator-disclosure"><summary>Hoja de respuestas <span>${answered}/${session.ids.length}</span></summary><p id="answered-count">${answered} respondidas · ${session.ids.length-answered} en blanco</p><div class="question-dots">${session.ids.map((id,i)=>`<button type="button" class="question-dot ${session.answers[id]?'answered':''} ${session.flags.includes(id)?'flagged':''} ${i===session.index?'current':''}" data-action="jump" data-index="${i}" aria-label="Pregunta ${i+1}, ${session.answers[id]?'respondida':'en blanco'}${session.flags.includes(id)?', marcada para revisar':''}" ${i===session.index?'aria-current="step"':''}>${i+1}${session.flags.includes(id)?'<span aria-hidden="true">•</span>':''}</button>`).join('')}</div><div class="navigator-key"><span><i class="key-answered"></i>Respondida</span><span><i></i>En blanco</span><span><b>•</b>Para revisar</span></div><p class="small">Este simulacro no guarda el avance. Al recargar se pierde. Las soluciones se ven al entregar.</p></details><a href="#/simulacro" class="back-link">Salir y continuar después</a></aside></div>`;
  tick();
  timer=setInterval(tick,1000);
}
function tick() {
  if(!session || session.finishedAt) return;
  const left=remaining(session.deadline);
  const clock=$('#clock'); if(clock) { clock.textContent=formatTime(left); clock.classList.toggle('time-low',left<5*60*1000); }
  if(left===0)finish(true);
}
function updateSession(change) {
  if(!session||session.finishedAt){render();return false;}
  if(remaining(session.deadline)===0){finish(true);return false;}
  change(session);return true;
}
function finish(expired=false) {
  const s=activeSession(); if(!s) return;
  if($('#dialog').open)$('#dialog').close();
  clearInterval(timer);
  s.finishedAt = Math.min(Date.now(),s.deadline);s.expired=expired;
  s.result=gradeExam(s.ids.map(id=>questionMap.get(id)),s.answers);
  write('session:'+s.id,s);
  session=null; location.hash='/resultado/'+s.id;
}
function startExam() {
  const course=$('#simulation-course')?.value||'';write('simulationCourse',course);const selected=generateExam(bank.questions,course);
  const now=Date.now();const id=crypto.randomUUID();
  session={id,ids:selected.map(q=>q.id),answers:{},flags:[],index:0,startedAt:now,deadline:now+DURATION,bankVersion:bank.version,course};
  location.hash='/examen';
}
const dateFormat = ms => new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Madrid'}).format(new Date(ms));
function resultsPage(id){
 const s=read('session:'+id);if(!isValidSession(s,questionMap)||!s.finishedAt)return notFound();
 const questions=s.ids.map(id=>questionMap.get(id));const r=gradeExam(questions,s.answers);const filtered=questions.filter(q=>reviewFilter==='all'||s.answers[q.id]!==q.correct);
 return `<a class="back-link" href="#/historial">← Mi bitácora</a>${heading('Tu resultado',dateFormat(s.startedAt)+' · '+(s.expired?'Tiempo agotado':'Simulacro entregado'))}<section class="practice-result simulation-result"><span class="practice-score">${r.correct}<small>/${r.total}</small></span><h2>${r.score.toLocaleString('es-ES',{maximumFractionDigits:1})} sobre 10 en esta práctica</h2><p>${r.wrong} incorrectas · ${r.blank} en blanco · ${formatTime(Math.min(DURATION,s.finishedAt-s.startedAt))}</p></section><details class="result-breakdown"><summary>Resultado por temas</summary>${distributionTable(r)}</details><div class="section-head"><div><h2>Repasar respuestas</h2></div><div class="segmented" aria-label="Filtrar revisión"><button class="${reviewFilter==='errors'?'active':''}" data-action="review-filter" data-filter="errors" aria-pressed="${reviewFilter==='errors'}">Errores y blancos (${r.errors})</button><button class="${reviewFilter==='all'?'active':''}" data-action="review-filter" data-filter="all" aria-pressed="${reviewFilter==='all'}">Todas (${r.total})</button></div></div>${filtered.length?filtered.slice(Math.min(reviewPage,filtered.length-1),Math.min(reviewPage,filtered.length-1)+1).map(q=>`<article class="study-question"><div class="question-meta"><span>Pregunta ${s.ids.indexOf(q.id)+1}</span>${topicBadge(q.topic)}<span>${esc(topicTitle(q.topic))}</span><strong>${s.answers[q.id]===q.correct?'✓ Correcta':s.answers[q.id]?'✕ Incorrecta':'— En blanco'}</strong></div><h2>${esc(q.text)}</h2>${optionsRead(q,s.answers[q.id],true)}${explanation(q)}</article>`).join(''):'<div class="empty-state"><h3>¡Todas correctas!</h3><p>No hay errores ni preguntas en blanco en este simulacro.</p></div>'}${filtered.length?`${questionButtons(Math.min(reviewPage,filtered.length-1),filtered.length)}${swipeHint()}${numberNavigation(Math.min(reviewPage,filtered.length-1),filtered.length,'review')}`:''}<div class="actions"><a class="btn" href="#/simulacro">Otro simulacro →</a><a class="btn secondary" href="#/temas">Volver a las asignaturas</a></div><p class="local-note">Resultado de práctica personal; no es una calificación del campus.</p>`;
}
function historyPage(){
 const keys=new Set([...memory.keys()]);try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(PREFIX+'session:'))keys.add(k.slice(PREFIX.length));}}catch{warnStorage();}
 const sessions=[...keys].filter(k=>k.startsWith('session:')).map(k=>read(k)).filter(s=>isValidSession(s,questionMap)&&s.finishedAt).sort((a,b)=>b.startedAt-a.startedAt);const active=activeSession();
 return `${heading('Mi bitácora','Tus simulacros entregados, guardados en este navegador.')}${active?'<a class="btn full" href="#/examen">Continuar simulacro en curso →</a>':''}${sessions.length?`<div class="history-list">${sessions.map(s=>{const r=gradeExam(s.ids.map(id=>questionMap.get(id)),s.answers);return `<a class="history-row" href="#/resultado/${esc(s.id)}"><div><h2>${s.course?esc(courseTitle(s.course)):'Todas las asignaturas'}</h2><p>${dateFormat(s.startedAt)}${s.expired?' · Tiempo agotado':''}</p></div><strong>${r.correct}<small>/${r.total}</small></strong><span aria-hidden="true">›</span></a>`;}).join('')}</div>`:'<div class="empty-state"><img src="assets/notebook.svg" width="68" height="68" alt=""><h2>Un lugar para tus avances.</h2><p>Al entregar un simulacro podrás consultar su resultado y entender tus errores.</p><a class="btn" href="#/simulacro">Preparar un simulacro →</a></div>'}<p class="local-note">Solo se guarda en este navegador. Los tests de cada tema conservan su progreso en la pantalla del tema. Borrar los datos del navegador elimina todo el progreso. No se sincroniza entre dispositivos.</p>`;
}
function rulesPage(){
 const counts=bank.questions.reduce((m,q)=>(m[q.source.kind]=(m[q.source.kind]||0)+1,m),{});
 return `${heading('Cómo estudiar y fuentes','Preguntas para practicar y entender lo que respondes.')}<section class="prose"><h2>Un tema, treinta preguntas</h2><p>Elige una asignatura y un tema. Puedes practicar en tres bloques de diez o hacer las treinta seguidas. El test completo contiene las mismas preguntas de los bloques y conserva su propio progreso.</p><h2>Comprende cada respuesta</h2><p>Selecciona una opción y pulsa «Comprobar respuesta». Verás la solución y su explicación. El avance automático empieza desactivado para que puedas leer la retroalimentación. Si lo activas, pasarás al elegir una respuesta nueva.</p><h2>Procedencia</h2><ul>${['campus-confirmed','temario-test','practice'].map(k=>`<li><b>${esc(sourceLabel(k))}:</b> ${number(counts[k]||0)} preguntas.</li>`).join('')}</ul><p>Las preguntas confirmadas en el campus incorporan una corrección observada. Las del test del temario proceden del material docente. Las de práctica son ejercicios añadidos a partir del tema. Una referencia al temario no convierte una pregunta en un examen oficial.</p><h2>Exámenes reales y simulacros</h2><p>Los exámenes reales son de otros años y los han compartido estudiantes en Internet; aquí están escritos con otras palabras y resueltos con el temario. Los simulacros los genera la app con preguntas creadas en su mayoría con IA. Cada página lleva una etiqueta que lo indica.</p><p>Treinta preguntas distintas, de una asignatura o de todas, en cuarenta y cinco minutos orientativos. Sin penalización por error ni umbral oficial de aprobado. Las explicaciones se muestran al entregar. La nota expresa únicamente los aciertos de esta práctica.</p><h2>Tu progreso</h2><p>Los tests guardan respuestas, explicaciones comprobadas y posición en este navegador. Los simulacros solo guardan el resultado final; cerrar o recargar descarta el intento en curso. Si el navegador impide guardar, aparecerá un aviso y podrás continuar en memoria.</p><h2>Uso del material</h2><p>Cuaderno de estudio personal, sin conexión al campus, sin cuentas ni seguimiento. Los contenidos jurídicos se estudian en el contexto del material docente citado; revisa las fuentes oficiales cuando necesites comprobar la normativa vigente.</p></section>`;
}
function tfmPage(){
 const checks=read('tfm:checks',{})||{};
 const items=[['idea','Tengo una idea de tema (libre, temática general o reto) y sé dónde está la innovación'],['guia','He leído el Reglamento y la Guía del TFE (tipos de trabajo)'],['modal','He decidido si lo hago individual o en grupo (2–3 personas)'],['grupo','Si es grupal: portavoz elegido y compromiso firmado por todos'],['tipo','He elegido la tipología de trabajo y la línea de trabajo'],['form','He rellenado título provisional y descripción en «Gestión de trabajo final»'],['enviar','He pulsado ENVIAR (el borrador no cuenta) antes del 9 de diciembre']];
 const done=items.filter(([k])=>checks[k]).length;
 const card=(t,body,cls='')=>`<section class="tfm-card ${cls}"><h2>${t}</h2>${body}</section>`;
 const facts=[['9 dic','Fecha límite de la propuesta (pulsar Enviar)'],['1.ª–2.ª semana','del 2.º cuatrimestre sabrás quién es tu director'],['1 semana','Predepósito: una semana antes del depósito'],['30–90 días','De depósito a defensa, online ante tribunal'],['15 / 30 min','Defensa individual / grupal'],['5 / 10','Nota mínima para aprobar (la pone el tribunal)']];
 return `${heading('TFM · Trabajo Fin de Estudios','Todo lo que sabemos del TFE: fechas, requisitos, fases y defensa.','TU MÁSTER')}
<div class="tfm-facts">${facts.map(([b,t])=>`<div><b>${b}</b><span>${t}</span></div>`).join('')}</div>
<div class="tfm-grid">
${lecturasCard()}
${card('Qué es el TFE','<p>TFE = Trabajo Fin de Estudios = TFM (Trabajo Fin de Máster). Son sinónimos: los verás mezclados en la documentación.</p><ul><li>Trabajo <b>científico</b> dentro de la temática del máster (ciberseguridad) con una <b>contribución innovadora</b>.</li><li>Demuestra que sabes investigar y trabajar de forma autónoma.</li><li>El <b>autor eres tú</b> (los derechos de autor son tuyos de entrada, no hay que registrarlos). El director guía, aconseja y ayuda a acotar el alcance, pero no es coautor.</li><li>Directores: doctores con experiencia investigadora y académica. Trabajan contigo desde el 2.º cuatrimestre.</li></ul>')}
${card('Modalidades','<ul><li><b>Individual.</b></li><li><b>Grupal:</b> ideal 3 personas (también 2). Grupos voluntarios y libres: foros, WhatsApp, etc. Se elabora y <b>se defiende entre todos</b>.</li><li>Extensión: el grupal es ~<b>50 % más largo</b> que el individual (ejemplo: 50 págs. mínimo → 75). Comprueba las cifras reales en la Guía.</li><li>Un <b>portavoz</b> rellena la solicitud y sube el compromiso de TFM grupal firmado por todos; los demás entran y pulsan «Aceptar grupo».</li><li>Los grupos tienen más alcance y más valor en el portfolio/entrevistas.</li></ul>')}
${card('Las 3 fases','<ol class="tfm-steps"><li><b>Fase 1 · Propuesta</b><span>1.er cuatrimestre. Formulario de solicitud antes del 9 de diciembre.</span></li><li><b>Fase 2 · Elaboración</b><span>2.º cuatrimestre con director. Entregas incrementales y predepósito.</span></li><li><b>Fase 3 · Depósito y defensa</b><span>Depósito en la herramienta y defensa 30–90 días después.</span></li></ol>')}
${card('Fase 1 · La propuesta','<ul><li>Dónde: aula → <b>Gestión de trabajo final</b> → «Acceso a mi solicitud».</li><li><b>Imprescindible:</b> sin solicitud inicial, la herramienta de depósito no te deja depositar.</li><li>Se puede guardar en borrador y volver, pero hay que pulsar <b>Enviar</b> antes del límite.</li><li>Campos: datos personales (país, para el huso horario), <b>título provisional</b> (puede cambiar), líneas de trabajo (puedes marcar varias), <b>tipología</b> (la de la Guía: piloto experimental, desarrollo de software, de metodologías…), descripción (por qué y qué aportas), individual/grupal, director preferido (opcional, no vinculante), concurso Tech for Good y si continúas con un director anterior.</li><li><b>No hay aprobación ni rechazo.</b> Solo se comprueba que encaje con el máster. El enfoque se afina con el director.</li><li>Puedes cambiar de tema después, con el visto bueno del director. El tiempo es justo: mejor elegir bien ya.</li></ul>')}
${card('Elegir tema','<ul><li><b>Libre:</b> cualquier tema relacionado con los contenidos del máster.</li><li><b>Temáticas generales</b> (PDF en el foro): ideas abiertas, individuales o grupales; hay que concretarlas. De una idea pueden salir dos trabajos distintos.</li><li><b>Retos de coordinación académica</b> (PDF en el foro): <b>solo grupales</b>, con alcance ya marcado.</li><li>Los PDF son una ayuda, no una obligación.</li><li>¿Dudas con la tipología? Elige la que más encaje: la Guía y la memoria describen la estructura de cada una.</li></ul>')}
${card('Requisito clave: innovación','<p><b>No vale solo aplicar una normativa.</b></p><ul><li>❌ «Aplicar la ISO 27001 en mi empresa»: no aporta nada nuevo.</li><li>✅ «Adaptar la ISO 27001 al sector textil»: qué se reduce, qué se detalla, cómo plasmar los requisitos en ese sector, y evaluarlo luego en mi empresa.</li></ul><p class="tfm-note">La parte innovadora se afina en el estado del arte (fase 2), pero conviene tener una idea desde ahora. Se trabaja con el director.</p>','tfm-accent')}
${card('Fase 2 · Elaboración','<ul><li>El director lo asigna coordinación académica según tu propuesta. Lo sabrás en la <b>1.ª–2.ª semana del 2.º cuatrimestre</b>, en Gestión de trabajo final.</li><li><b>Entregas incrementales:</b> 1.ª ≈ capítulos 1 y 2 (introducción y estado del arte, ~30 % del trabajo); 2.ª ≈ capítulos 3, 4 y 5; y el <b>predepósito</b>.</li><li><b>Predepósito:</b> una semana antes del depósito, con el trabajo ya terminado. El director dice si está <b>apto</b> para defender.</li><li><b>No pares entre entregas:</b> tras la 1.ª quedan ~70 % del trabajo. El único momento en que cabe «esperaba tu respuesta» es el predepósito.</li></ul>')}
${card('Fase 3 · Depósito y defensa','<ul><li>Se deposita en Gestión de trabajo final (herramienta cerrada, requiere solicitud inicial).</li><li>Defensa entre <b>30 y 90 días</b> después, <b>online</b>, ante una comisión evaluadora.</li><li><b>Individual:</b> 15 min máx. <b>Grupal:</b> 30 min (2 personas → 15 c/u; 3 → 10 c/u). Después, preguntas del tribunal.</li><li>Se valora la capacidad de síntesis. PowerPoint <b>no obligatorio</b>: vale cualquier apoyo (demo, aplicación). Pon título y autores.</li><li><b>Nota:</b> la pone el tribunal, no el director. Aprobado: <b>5 sobre 10</b>.</li></ul>')}
${card('Concurso Tech for Good','<ul><li>TFE con <b>impacto social</b> ligado a los ODS, agrupados en <b>10 bloques</b> tecnológicos de la Escuela SID.</li><li><b>Solo grupal.</b> Sin trabajo extra: es el mismo TFM orientado a un reto. Se marca en la solicitud (antes del 9 dic).</li><li>Solo se añade un <b>vídeo</b> explicando el impacto y la valoración del concurso.</li><li>Premios (para <b>cada integrante</b>): 1.º portátil, 2.º tablet, 3.º smartwatch.</li><li>No se hacen dos TFM: el tuyo se ajusta a un bloque.</li></ul>')}
${card('Los 10 bloques y ejemplos de ciberseguridad','<ul class="tfm-tight"><li><b>Tecnología y ciencia para la equidad:</b> portal seguro con autenticación robusta a servicios sociales.</li><li><b>Ciudades que piensan:</b> seguridad de infraestructuras críticas urbanas (transporte, energía).</li><li><b>Educación sin barreras:</b> acceso seguro e integridad de la información.</li><li><b>Salud y bienestar:</b> acceso a datos en arquitecturas distribuidas seguras.</li><li><b>Industria con propósito:</b> intercambio de datos cifrado y trazabilidad.</li><li><b>Gobernanza inteligente:</b> voto electrónico seguro, blockchain, doble firma.</li><li><b>Logística solidaria:</b> gestión segura de ayudas en emergencias.</li><li><b>Agroalimentación conectada:</b> comunicación segura productor–distribuidor.</li><li><b>Planeta y energías sostenibles:</b> integridad de los datos de medición.</li><li><b>Trabajo seguro y bienestar laboral:</b> control de acceso y comunicaciones seguras.</li></ul><p class="tfm-note">Nombres tomados de una transcripción: verifica los exactos en el PDF del foro.</p>')}
${card('Documentos del aula','<p>Aula → Gestión de trabajo final → Fase 1.</p><ul><li><b>Reglamento</b> y <b>Guía del TFE</b> (tipos de trabajo): léelos al menos una vez.</li><li><b>Rúbrica</b>: cómo te van a evaluar.</li><li><b>Plantilla</b> de la memoria (fase 2).</li><li>PDF de <b>temáticas generales</b> y de <b>retos de coordinación</b> (foros).</li><li><b>Compromiso de TFM grupal</b> (descargar y firmar entre todos).</li><li>Foro nuevo para <b>buscar compañeros</b> de TFM grupal.</li></ul>')}
${card('Pendiente de verificar',`<ul><li>El <b>año</b> de la fecha límite del 9 de diciembre (por contexto, 2026).</li><li>Extensiones mínimas y máximas exactas de la memoria.</li><li>Fechas y número exacto de las entregas de la fase 2.</li><li>Composición del tribunal (la transcripción es confusa: ¿presidente y secretario?).</li><li>Ponderación y criterios de la rúbrica.</li></ul><p class="tfm-note">Fuente: sesión informativa del TFE (transcripción automática) con Noelia Calvar (coordinación de TFM) y Fidel Paniagua Díez (coordinador académico). Puede contener errores.</p>`)}
</div>
<section class="tfm-checklist" aria-labelledby="tfm-check-title"><div class="tfm-check-head"><h2 id="tfm-check-title">Checklist de la propuesta</h2><span>${done}/${items.length}</span></div><progress class="practice-progress" value="${done}" max="${items.length}" aria-label="Pasos completados"></progress><ul>${items.map(([k,t])=>`<li><label><input type="checkbox" data-action="tfm-check" data-key="${k}" ${checks[k]?'checked':''}><span>${t}</span></label></li>`).join('')}</ul><p class="local-note">Se guarda solo en este navegador.</p></section>`;
}
function notFound() { return `${heading('No encontramos esa página.','La página o el simulacro ya no está disponible en este navegador.')}<a class="btn" href="#/temas">Volver a las asignaturas</a>`; }
function render(focus=true) {
  if(!bank)return;
  cancelQuestionTransition();
  clearInterval(timer);timer=null;
  const {path,params}=currentRoute();
  const nav=path.startsWith('/tema')||path.startsWith('/resuelta')||path.startsWith('/experiment')||path.startsWith('/especial')||path.startsWith('/asignatura')||path.startsWith('/practica')||path.startsWith('/redaccion')?'temas':path.startsWith('/simulacro')||path==='/examen'||path.startsWith('/examen-real')?'simulacro':path.startsWith('/historial')||path.startsWith('/resultado')?'historial':path==='/tfm'||path.startsWith('/lectura')?'tfm':path==='/camino'?'camino':path==='/examenes'||isRealesPath(path)?'examenes':'';
  document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  const wide=/^\/tema\/\d+\/estudio$/.test(path)||/^\/asignatura\/[a-z0-9-]+\/infinito$/.test(path)||/^\/(resuelta|experimento|especial|lectura)\/[a-z0-9-]+$/.test(path)||path==='/tfm'||path==='/camino'||path==='/examenes'||isRealesPath(path);
  main.className=path==='/examen'?'exam-main':wide?'wide-main':'';
  document.body.classList.toggle('route-wide',wide);
  document.body.classList.toggle('hide-questions',read('tema:hideQ',false)===true);
  document.body.classList.toggle('solo-rombo',read('tema:soloRombo',false)===true);
  document.body.classList.toggle('rb-dim',read('tema:rbDim',false)===true);
  rbTopButton(false);
  document.body.classList.toggle('in-exam',path==='/examen'||path==='/examen-real/en-curso');
  if(path==='/examen')renderExam();
  else if(path==='/temas'||path==='/')main.innerHTML=home();
  else if(/^\/asignatura\/[a-z0-9-]+$/.test(path))main.innerHTML=coursePage(path.split('/')[2]);
  else if(/^\/asignatura\/[a-z0-9-]+\/infinito$/.test(path)){
    const course=bank.courses.find(c=>c.id===path.split('/')[2]);
    if(!course)main.innerHTML=notFound();
    else{
      const pre=Number(params.get('tema'))||null;
      if(pre)history.replaceState(null,'','#'+path);
      main.innerHTML=infinitoShell(course);
      mountInfinito(main.querySelector('.inf'),{course,topics:bank.topics.filter(t=>t.course===course.id).sort((a,b)=>a.number-b.number),questions:bank.questions.filter(q=>q.course===course.id),read,write,esc,studied:n=>temaProgress(n).studied,sectionsCount:n=>temaIndex.get(n)?.sections||0,hasTema:n=>temaIndex.has(n),version:bank.version,topicTitle,sectionHref,preselect:pre});
    }
  }
  else if(/^\/tema\/\d+\/infinito$/.test(path)){
    location.replace('#/tema/'+path.split('/')[2]+'/estudio');
    document.dispatchEvent(new Event('open-tutor'));
    return;
  }
  else if(/^\/tema\/\d+\/resumen$/.test(path)){
    main.innerHTML=resumenPage(Number(path.split('/')[2]));
    const root=main.querySelector('.repaso');
    if(root)conectarResumen(root);
  }
  else if(/^\/tema\/\d+\/estudio$/.test(path))main.innerHTML=temaPage(Number(path.split('/')[2]));
  else if(/^\/tema\/\d+$/.test(path))main.innerHTML=topicPage(Number(path.split('/')[2]),params);
  else if(/^\/practica\/\d+\/\d+$/.test(path))main.innerHTML=practicePage(Number(path.split('/')[2]),Number(path.split('/')[3]));
  else if(path==='/simulacro')main.innerHTML=setup();
  else if(path==='/historial')main.innerHTML=historyPage();
  else if(path.startsWith('/resultado/'))main.innerHTML=resultsPage(path.split('/')[2]);
  else if(path==='/tfm')main.innerHTML=tfmPage();
  else if(path==='/camino')main.innerHTML=caminoPage();
  else if(path==='/examenes'){main.innerHTML=examenesPage();startCountdown();}
  else if(path==='/reglas')main.innerHTML=rulesPage();
  else if(path==='/resueltas')main.innerHTML=resueltasPage(params.get('asignatura'));
  else if(/^\/resuelta\/[a-z0-9-]+$/.test(path))main.innerHTML=resueltaPage(path.split('/')[2]);
  else if(/^\/especial\/[a-z0-9-]+$/.test(path))main.innerHTML=especialPage(path.split('/')[2]);
  else if(/^\/lectura\/[a-z0-9-]+$/.test(path))main.innerHTML=lecturaPage(path.split('/')[2]);
  else if(path==='/experimentos')main.innerHTML=experimentosPage();
  else if(/^\/experimento\/[a-z0-9-]+$/.test(path))main.innerHTML=experimentoPage(path.split('/')[2]);
  else if(isRealesPath(path))main.innerHTML=realesRoute(path,params)??notFound();
  else if(isPracticasPath(path))main.innerHTML=practicasRoute(path,params)??notFound();
  else main.innerHTML=notFound();
  document.title=(main.querySelector('h1')?.innerText.replace(/\s+/g,' ')||'Estudiar')+' · Bitácora Ciber';
  if(focus){main.style?.removeProperty('min-height');window.scrollTo(0,0);main.focus({preventScroll:true});}
  const target=params.get('apartado');if(wide&&target)scrollToSection(target,false);
  markCurrentSection();
  inlineFigures();
  mountWidgets();
  renderMath();
}
// Las figuras SVG propias se insertan en línea para que usen las fuentes y colores de la app.
const figureCache=new Map();
function inlineFigures(){
  document.querySelectorAll?.('img[data-inline-svg]').forEach(img=>{
    const src=img.getAttribute('src');if(!figureCache.has(src))figureCache.set(src,fetch(src).then(r=>r.ok?r.text():Promise.reject()).catch(()=>{figureCache.delete(src);return null;}));
    figureCache.get(src).then(svg=>{if(!svg||!img.isConnected||!/^\s*<svg[\s>]/.test(svg))return;const box=document.createElement('div');box.innerHTML=svg;const el=box.firstElementChild;el.setAttribute('role','img');el.setAttribute('aria-label',img.alt);img.replaceWith(el);});
  });
}
function markCurrentSection(save=false){
  const index=document.querySelector?.('.tema-index');if(!index)return;
  const sections=[...document.querySelectorAll('.tema-section[id^="apartado-"]')];if(!sections.length)return;
  const line=innerHeight*.3;let current=sections[0];let reached=false;
  for(const s of sections){if(s.getBoundingClientRect().top<=line){current=s;reached=true;}else break;}
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-2){current=sections[sections.length-1];reached=true;}
  const id=current.id.slice(9);const link=index.querySelector(`a[data-section="${CSS.escape(id)}"]`);
  if(!link||link.getAttribute('aria-current'))return;
  index.querySelectorAll('a[aria-current]').forEach(a=>a.removeAttribute('aria-current'));link.setAttribute('aria-current','location');
  if(save&&reached&&!STUDY_SKIP.has(id)){const m=currentRoute().path.match(/^\/tema\/(\d+)\/estudio$/);if(m){const p=temaProgress(Number(m[1]));if(p.last!==id){p.last=id;saveTemaProgress(Number(m[1]),p);}}}
  if(index.scrollHeight>index.clientHeight){const top=link.offsetTop-index.offsetTop,bottom=top+link.offsetHeight;if(top<index.scrollTop+40||bottom>index.scrollTop+index.clientHeight-40)index.scrollTo({top:top-index.clientHeight/3});}
}
let sectionFrame=0;
window.addEventListener('scroll',()=>{if(!sectionFrame)sectionFrame=requestAnimationFrame(()=>{sectionFrame=0;markCurrentSection(true);});},{passive:true});
function scrollToSection(id,smooth=true){
  const el=document.getElementById?.('apartado-'+id);if(!el)return;
  el.scrollIntoView({behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto',block:'start'});
  el.querySelector('h2')?.setAttribute('tabindex','-1');el.querySelector('h2')?.focus({preventScroll:true});
}
let dialogAction, dialogTrigger;
function ask(title,description,confirmLabel,action,cancelLabel='Seguir con el simulacro') {
  dialogTrigger=document.activeElement;dialogAction=action;
  $('#dialog-title').textContent=title;$('#dialog-description').textContent=description;
  $('#dialog-confirm').textContent=confirmLabel;$('#dialog-cancel').textContent=cancelLabel;
  $('#dialog').showModal();$('#dialog-cancel').focus();
}
$('#dialog-cancel').addEventListener('click',()=>$('#dialog').close());
$('#dialog-confirm').addEventListener('click',()=>{const action=dialogAction;$('#dialog').close();action?.();});
$('#dialog').addEventListener('close',()=>{if(dialogTrigger?.isConnected)dialogTrigger.focus();});
document.addEventListener('change',e=>{
  if(questionTransition)return;
  if(e.target.id==='simulation-course'){write('simulationCourse',e.target.value);return;}
  if(e.target.id==='auto-advance'){write('autoAdvance',e.target.checked);return;}
  if(e.target.name==='practice-answer'){
    const [, ,t,b]=currentRoute().path.split('/');const p=getPractice(Number(t),Number(b));
    if(!p||p.finishedAt)return;
    const id=p.ids[p.index],selected=e.target.value;
    const advance=autoAdvanceEnabled()&&!Object.hasOwn(p.answers,id)&&p.index<p.ids.length-1;
    p.answers[id]=selected;p.checked=p.checked.filter(x=>x!==id);
    if(advance)p.index++;
    savePractice(p);
    if(advance)transitionQuestion(1,()=>render(false),()=>focusCurrentQuestion('practice'));
    else {render(false);document.querySelector(`input[name="practice-answer"][value="${selected}"]`)?.focus({preventScroll:true});}
  }
  if(e.target.name==='answer') {
    const selected=e.target.value;
    let advance=false;
    if(updateSession(s=>{
      const id=s.ids[s.index];advance=autoAdvanceEnabled()&&!Object.hasOwn(s.answers,id)&&s.index<s.ids.length-1;
      s.answers[id]=selected;if(advance)s.index++;
    })) {
      if(advance)transitionQuestion(1,()=>renderExamSafely(),()=>focusCurrentQuestion('exam'));
      else {renderExamSafely();document.querySelector(`input[name="answer"][value="${selected}"]`)?.focus({preventScroll:true});}
    }
  }
});
function navigationContext() {
  const {path,params}=currentRoute();
  if(/^\/practica\/\d+\/\d+$/.test(path)) {
    const [, ,t,b]=path.split('/');const p=getPractice(Number(t),Number(b));
    return p&&(!p.finishedAt||params.get('repaso')==='1')?{kind:'practice',index:Math.min(p.index,practiceIds(p).length-1),total:practiceIds(p).length,practice:p}:null;
  }
  if(path==='/examen'&&activeSession())return {kind:'exam',index:session.index,total:session.ids.length};
  if(path.startsWith('/resultado/')) {
    const s=read('session:'+path.split('/')[2]);if(!isValidSession(s,questionMap)||!s.finishedAt)return null;
    const total=s.ids.filter(id=>reviewFilter==='all'||s.answers[id]!==questionMap.get(id).correct).length;
    return total?{kind:'review',index:Math.min(reviewPage,total-1),total}:null;
  }
  return null;
}
const QUESTION_MOTION={exit:180,enter:240};
let questionTransition=null;
function cancelQuestionTransition() {
  const tx=questionTransition;if(!tx)return;
  questionTransition=null;tx.cancelled=true;tx.animation?.cancel();main.inert=false;
}
function focusCurrentQuestion(kind) {
  const question=$('.exam-question,.study-question h2');question?.setAttribute('tabindex','-1');question?.focus({preventScroll:true});
}
function retainQuestionScroll(commit,position={x:window.scrollX||0,y:window.scrollY||0}) {
  const {x,y}=position;
  // Keep enough document height when the next question is shorter, otherwise
  // the browser clamps the scroll before we can restore the previous position.
  if(y>0)main.style.minHeight=`max(calc(100dvh - 61px), ${Math.ceil(y+window.innerHeight-main.offsetTop)}px)`;
  else main.style?.removeProperty('min-height');
  commit();window.scrollTo(x,y);
}
function transitionQuestion(direction,commit,after) {
  if(questionTransition)return false;
  const outgoing=$('.question-panel,.study-question');
  if(!outgoing?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){retainQuestionScroll(commit);after?.();return true;}
  const tx={hash:location.hash,cancelled:false,animation:null,scroll:{x:window.scrollX||0,y:window.scrollY||0}};
  const offset=Math.min(outgoing.clientWidth*.65,260);
  questionTransition=tx;main.inert=true;
  (async()=>{
    try {
      tx.animation=outgoing.animate([
        {transform:getComputedStyle(outgoing).transform,opacity:1},
        {transform:`translateX(${-direction*offset}px)`,opacity:0}
      ],{duration:QUESTION_MOTION.exit,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
      await tx.animation.finished;
      if(tx.cancelled||location.hash!==tx.hash)return;
      // Release the outgoing animation before rendering so route-level cancellation
      // cannot cancel this intentional commit. Answers have already been saved.
      questionTransition=null;main.inert=false;retainQuestionScroll(commit,tx.scroll);
      if(tx.cancelled||location.hash!==tx.hash)return;
      const incoming=$('.question-panel,.study-question');if(!incoming)return;
      questionTransition=tx;main.inert=true;
      tx.animation=incoming.animate([
        {transform:`translateX(${direction*offset}px)`,opacity:0},
        {transform:'translateX(0)',opacity:1}
      ],{duration:QUESTION_MOTION.enter,easing:'cubic-bezier(.16,1,.3,1)'});
      await tx.animation.finished;
    } catch { /* A route change or expired exam may cancel the animation. */ }
    finally {
      if(questionTransition===tx){questionTransition=null;main.inert=false;if(!tx.cancelled&&location.hash===tx.hash)after?.();}
    }
  })();
  return true;
}
function navigateQuestion(value,absolute=false) {
  const ctx=navigationContext();if(!ctx||$('#dialog').open||questionTransition)return false;
  const next=Math.max(0,Math.min(ctx.total-1,absolute?value:ctx.index+value));if(next===ctx.index)return false;
  if(ctx.kind==='practice'){ctx.practice.index=next;savePractice(ctx.practice);}
  if(ctx.kind==='exam'&&!updateSession(s=>{s.index=next;}))return false;
  if(ctx.kind==='review')reviewPage=next;
  return transitionQuestion(Math.sign(next-ctx.index),()=>{if(ctx.kind==='exam')renderExamSafely();else render(false);},()=>focusCurrentQuestion(ctx.kind));
}
let drag=null,suppressClickUntil=0;
document.addEventListener('pointerdown',()=>{suppressClickUntil=0;},true);
function resetDrag() {
  if(drag?.panel){drag.panel.style.removeProperty('transform');drag.panel.classList.remove('swiping');}
  drag=null;
}
main.addEventListener('pointerdown',e=>{
  resetDrag();if(questionTransition||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0)||!navigationContext()||$('#dialog').open)return;
  if(e.target.closest('button,a,summary,.number-navigation,.question-navigator,.segmented,.actions,table'))return;
  // Leave the screen edge available for the browser's own back gesture.
  if(e.clientX<20||e.clientX>innerWidth-20)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,horizontal:false,ctx:navigationContext(),panel:main.querySelector('.question-panel,.study-question')};
},{passive:true});
main.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.horizontal){
    if(Math.abs(dy)>18&&Math.abs(dy)>Math.abs(dx)*1.3){resetDrag();return;}
    if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.25)return;
    drag.horizontal=true;try{main.setPointerCapture(e.pointerId);}catch{}drag.panel?.classList.add('swiping');
  }
  e.preventDefault();
  if(drag.panel)drag.panel.style.transform=`translateX(${Math.max(-35,Math.min(35,dx*.18))}px)`;
},{passive:false});
main.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const current=navigationContext();
  const same=current&&current.kind===drag.ctx.kind&&current.index===drag.ctx.index;
  const direction=drag.horizontal&&same?swipeDirection(e.clientX-drag.x,e.clientY-drag.y):0;
  if(drag.horizontal){e.preventDefault();suppressClickUntil=performance.now()+400;}
  resetDrag();if(main.hasPointerCapture(e.pointerId))main.releasePointerCapture(e.pointerId);
  if(direction)navigateQuestion(direction);
},{passive:false});
main.addEventListener('pointercancel',resetDrag);
main.addEventListener('lostpointercapture',e=>{
  // Touch starts with implicit capture on the touched child. Moving capture to
  // main releases that child and bubbles this event: it must not cancel the drag.
  if(e.target===main&&drag?.id===e.pointerId&&!main.hasPointerCapture(e.pointerId))resetDrag();
});
document.addEventListener('click',e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('input,button,a,select,textarea,summary,[contenteditable="true"]'))return;
  const direction=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(direction&&navigateQuestion(direction))e.preventDefault();
});
function renderExamSafely(){clearInterval(timer);renderExam();}
document.addEventListener('click',e=>{
  if(e.target.closest('.skip')){e.preventDefault();main.focus();return;}
  const sectionLink=e.target.closest('.tema-index a[data-section], a[data-resume]');
  if(sectionLink){e.preventDefault();history.replaceState(null,'',sectionLink.getAttribute('href'));scrollToSection(sectionLink.dataset.section||sectionLink.dataset.resume);if(matchMedia('(max-width: 1023px)').matches)sectionLink.closest('details')?.removeAttribute('open');return;}
  const button=e.target.closest('[data-action]');if(!button||button.disabled)return;
  const a=button.dataset.action;
  if(a==='tq-pick'){const id=button.dataset.q;if(!tqPicked.has(id)){tqPicked.set(id,button.dataset.key);tqRefresh(id);}return;}
  if(a==='tq-retry'){const id=button.dataset.q;tqPicked.delete(id);tqRefresh(id);return;}
  if(a==='rb-why'){const w=button.parentElement.querySelector(':scope > .rb-why');if(w)w.hidden=!w.hidden;return;}
  if(a==='rb-dim'){const on=read('tema:rbDim',false)!==true;write('tema:rbDim',on);document.body.classList.toggle('rb-dim',on);button.setAttribute('aria-pressed',on);return;}
  if(a==='rb-solo'){const solo=read('tema:soloRombo',false)!==true;write('tema:soloRombo',solo);document.body.classList.toggle('solo-rombo',solo);document.querySelectorAll('.rb-toggle').forEach(x=>{x.setAttribute('aria-pressed',solo);x.textContent=solo?'Ver también el contexto':'Ver solo lo que entra ◆';});return;}
  if(a==='tq-panel'){
    // Oculta o muestra los paneles de preguntas de todos los apartados, conservando el apartado que se está leyendo.
    const sec=button.closest('.tema-section');const top=sec?.getBoundingClientRect().top;
    const hide=!document.body.classList.contains('hide-questions');write('tema:hideQ',hide);
    document.body.classList.toggle('hide-questions',hide);
    if(sec)window.scrollBy(0,sec.getBoundingClientRect().top-top);
    (hide?sec?.querySelector('.tq-show'):sec?.querySelector('.tq-hide'))?.focus({preventScroll:true});
    return;
  }
  if(a==='tema-studied'||a==='tema-studied-all'){const n=Number(button.dataset.topic),toggles=[...document.querySelectorAll('.studied-toggle')];
    const mark=(b,on)=>{b.setAttribute('aria-pressed',String(on));document.querySelector(`.tema-index li[data-section-li="${CSS.escape(b.dataset.section)}"]`)?.classList.toggle('is-studied',on);};
    if(a==='tema-studied')mark(button,toggleStudied(n,button.dataset.section));
    else{const on=toggles.some(b=>b.getAttribute('aria-pressed')!=='true');const p=temaProgress(n);for(const b of toggles){if(on)p.studied[b.dataset.section]=true;else delete p.studied[b.dataset.section];mark(b,on);}saveTemaProgress(n,p);}
    const total=toggles.length,done=toggles.filter(b=>b.getAttribute('aria-pressed')==='true').length;const text=document.querySelector('.tema-progress-text');if(text)text.innerHTML=`<b>${done}</b> de ${total} apartados estudiados`;const bar=document.querySelector('.tema-progress progress');if(bar)bar.value=done;const all=document.querySelector('.tema-all');if(all)all.textContent=done>=total?'Desmarcar todos':'Marcar todos como estudiados';return;}
  if(a==='tfm-check'){const c={...(read('tfm:checks',{})||{})};c[button.dataset.key]=button.checked;write('tfm:checks',c);render(false);return;}
  if(a.startsWith('practice-')){
    const parts=currentRoute().path.split('/');const t=Number(button.dataset.topic||parts[2]),b=Number(button.dataset.block||parts[3]);const p=getPractice(t,b);if(!p)return;
    if(a==='practice-check'){if(p.finishedAt)return;const id=p.ids[p.index];if(!p.answers[id])return;p.checked=[...new Set([...p.checked,id])];const seen=seenIds();seen.add(id);write('seen',[...seen]);savePractice(p);render(false);}
      if(a==='practice-finish'){if(p.finishedAt){location.hash=`/practica/${t}/${b}`;return;}ask('¿Terminar este test?',`Quedan ${p.ids.length-Object.keys(p.answers).length} preguntas en blanco. Tus respuestas y el resultado se guardarán.`, 'Terminar test',()=>{p.finishedAt=Date.now();p.checked=[...p.ids];savePractice(p);render();},'Seguir con el test');}
    if(a==='practice-errors'){p.checked=[...p.ids];p.index=0;savePractice(p);location.hash=`/practica/${t}/${b}?repaso=1&filtro=errores`;}
    if(a==='practice-review'){p.checked=[...p.ids];p.index=0;savePractice(p);location.hash=`/practica/${t}/${b}?repaso=1`;}
    if(a==='practice-reset'){ask('¿Repetir el test?',`Se borrarán las respuestas guardadas de ${blockLabel(b).toLowerCase()} de este tema.`, 'Repetir test',()=>{p.answers={};p.checked=[];p.index=0;p.finishedAt=null;savePractice(p);render();},'Cancelar');}
  }
  if(a==='start'){
    if(activeSession())ask('¿Empezar otro simulacro?','El simulacro actual se corregirá con las respuestas guardadas y quedará en tu bitácora. Después empezará uno nuevo de 45 minutos de práctica.','Entregar y empezar otro',()=>{finish(false);startExam();},'Continuar el actual');
    else startExam();
  }
  if(a==='submit'){
    const s=activeSession();if(!s)return;
    ask('¿Entregar el simulacro?',`Tienes ${s.ids.length-Object.keys(s.answers).length} preguntas en blanco. Al entregar se cerrarán las respuestas y podrás ver la corrección.`,'Entregar simulacro',()=>finish(false));
  }
  if(a==='question-step')navigateQuestion(Number(button.dataset.direction));
  if(a==='jump'||a==='question-jump')navigateQuestion(Number(button.dataset.index),true);
  if(a==='flag'){
    if(updateSession(s=>{const id=s.ids[s.index];s.flags=s.flags.includes(id)?s.flags.filter(x=>x!==id):[...s.flags,id];})){renderExamSafely();$('[data-action="flag"]').focus({preventScroll:true});}
  }
  if(a==='clear-answer'){
    if(updateSession(s=>{delete s.answers[s.ids[s.index]];})){renderExamSafely();$('.answer-option input')?.focus({preventScroll:true});}
  }
  if(a==='review-filter'){reviewPage=0;reviewFilter=button.dataset.filter;const y=window.scrollY;render(false);window.scrollTo(0,y);$(`[data-filter="${reviewFilter}"]`)?.focus({preventScroll:true});}
  if(a==='reload')location.reload();
  if(a==='tema-retry'){temaCache.delete(Number(button.dataset.topic));render();}
});
window.addEventListener('hashchange',()=>render());
window.addEventListener('storage',e=>{const path=currentRoute().path;if(e.key?.startsWith(PREFIX)&&(path.startsWith('/practica/')||(e.key===PREFIX+'autoAdvance'&&path==='/examen')))render(false);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&currentRoute().path==='/examen')render(false);});
setupSiglas();
setupCamino({esc,rich,heading,sectionHref,temaProgress,studiedTotal});
const practicasCtx={get bank(){return bank;},get questionMap(){return questionMap;},read,write,esc,rich,heading,topicTitle,topicInfo,courseTitle,notFound,render,ask,sectionHref};
setupPracticas(practicasCtx);setupReales(practicasCtx);
async function init() {
  try {
    const response=await fetch('bank.json?v=31',{signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.json();
    validateBank(data);
    try{const idx=await fetch(`temas/index.json?v=${encodeURIComponent(data.version)}`,{signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null);if(Array.isArray(idx?.temas))temaIndex=new Map(idx.temas.filter(t=>Number.isInteger(t.topic)).map(t=>[t.topic,t]));}catch{temaIndex=new Map();}
    bank=data;questionMap=new Map(bank.questions.map(q=>[q.id,q]));practiceMap=new Map(bank.topics.map(t=>[t.id,practiceBlocks(bank.questions,t.id)]));
    setupTutor(n=>{
      const topic=topicInfo(n);
      return topic?{topic,course:courseTitle(topic.course),courseId:topic.course,topics:bank.topics.filter(t=>t.course===topic.course).sort((a,b)=>a.number-b.number),questions:bank.questions.filter(q=>q.course===topic.course),studied:t=>temaProgress(t).studied,loadTema:t=>temaIndex.has(t)?fetch(`temas/${t}.json?v=${encodeURIComponent(bank.version)}`).then(r=>r.ok?r.json():null):Promise.resolve(null),read,write,esc}:null;
    });
    await Promise.all([loadPracticasIndex(),loadRealesIndex(),loadCamino(data.version)]);
    const saved=activeSession();if(saved&&remaining(saved.deadline)===0){finish(true);return;}
    render(false);
  } catch {
    document.title='No se pudieron cargar las preguntas · Bitácora Ciber';
    main.innerHTML='<div class="empty-state"><h1>No se han podido cargar las preguntas.</h1><p>Comprueba tu conexión y vuelve a intentarlo. Tu progreso guardado sigue en este navegador.</p><button class="btn" data-action="reload">Volver a cargar</button></div>';
  }
}
init();
