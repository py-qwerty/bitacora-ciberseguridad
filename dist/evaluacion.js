// «Exámenes»: cómo se evalúa cada asignatura, fechas de examen, actividades pendientes,
// cuenta atrás hasta el primer examen y un calendario que tacha los días que van pasando.
// Fuentes: página «Exámenes» del campus (inscripción), calendario académico 2026-27 (PER 16673),
// «Actividades y test» de cada asignatura y lo dicho en clase (transcripciones). Revisado el 15/12/2026.

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rich = v => esc(v).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

// Hora peninsular en febrero = CET (UTC+1).
const at = (d, h) => new Date(`${d}T${h}:00+01:00`);

export const EXAMS = [
  { course: 'redes', title: 'Seguridad en redes y Análisis Inteligente de Amenazas', short: 'Redes', date: '2027-02-05', time: '19:00' },
  { course: 'forense', title: 'Informática forense y Respuesta ante incidentes', short: 'Forense', date: '2027-02-06', time: '19:00' },
  { course: 'sistemas', title: 'Seguridad en sistemas, aplicaciones y el big data', short: 'Sistemas', date: '2027-02-07', time: '11:30' },
  { course: 'gobierno', title: 'Gobierno de la ciberseguridad y Análisis de riesgos', short: 'Gobierno', date: '2027-02-09', time: '19:00' },
  { course: 'ciberdelitos', title: 'Ciberdelitos y Regulación de la Ciberseguridad', short: 'Ciberdelitos', date: '2027-02-10', time: '16:30' },
].map(e => ({ ...e, start: at(e.date, e.time) }));

// La cuenta atrás empieza el día en que se pidió (15/12/2026): cada día que pasa se tacha.
const COUNT_FROM = '2026-12-15';
const REPASO = [['2026-12-21', '2027-01-03'], ['2027-01-25', '2027-01-31']];
const INSCRIPCION_HASTA = '2027-01-18';

const DETAIL = {
  redes: {
    teacher: 'Santiago I. de Diego',
    exam: [
      '**Test: 10 preguntas = 4 puntos.** Los fallos **no restan**.',
      '**Preguntas abiertas = 6 puntos**: 3 cortas de 2 puntos o 2 más largas de 3 (cambia cada año).',
      'Entran **los temas y lo explicado en clase**, aunque no esté en el temario (por ejemplo, strongSwan, clase 10/12).',
      'Sin calculadora: Diffie-Hellman se pregunta con números pequeños. Las reglas de iptables, sencillas y con más manga ancha que en la actividad.',
    ],
    tips: ['La clase 16 (semana del 4 de enero) es de recomendaciones para el examen: no te la pierdas.', 'Lo más importante de IPsec: qué protege cada modo (túnel o transporte) con AH y con ESP.'],
    acts: [
      { name: 'Actividad 1 (individual): Mecanismos de defensa en redes', pts: 5, due: '2026-11-02' },
      { name: 'Actividad 2 (individual): Sistema de detección de intrusos', pts: 5, due: '2026-11-23' },
      { name: 'Actividad 3 (grupal): Protocolos de seguridad en capa de enlace, red y transporte', pts: 3.5, due: '2027-01-18' },
    ],
  },
  forense: {
    teacher: 'Juan José Delgado',
    exam: [
      '**Test** de los temas y un **ejercicio teórico-práctico** abierto, sin una única respuesta correcta (por ejemplo: un equipo apagado, una adquisición en un CPD o un móvil).',
      'Hay que saber **escribir tal cual el esquema del proceso forense** (clase 05/11).',
      'La nota máxima es para quien menciona la **cadena de custodia** (acordonar, fotografiar, documentar…).',
      'Lo que más valora: responder **qué ha ocurrido, cómo y quién**. El Código Penal no entra.',
    ],
    tips: ['El profesor no ha dicho cuántas preguntas tiene el test ni cuánto vale cada parte.'],
    acts: [
      { name: 'Actividad 1: Adquisición de evidencias digitales', pts: 5, due: '2026-10-26' },
      { name: 'Actividad 2 (grupal): Fuga de información', pts: 3.5, due: null, note: 'Nueva fecha: 2 semanas desde que asignen los grupos (clase 11/12).' },
      { name: 'Actividad 3: Análisis de un dispositivo móvil', pts: 5, due: '2027-01-11' },
    ],
  },
  sistemas: {
    teacher: 'Juan Ramón Bermejo',
    exam: [
      '**Test: 10 preguntas de 4 opciones** (0,4 cada una = 4 puntos). Los fallos **no restan**.',
      '**2 preguntas abiertas de 3 puntos.** La 1.ª es **siempre código Java vulnerable** de los ejemplos del tema 6: nombrar y explicar la vulnerabilidad, señalar la línea **SOURCE** y la **SINK** y completar el código que falta.',
      'La 2.ª puede ser: cómo harías el análisis de seguridad de una aplicación web (SAST, DAST, IAST, SCA), requisitos de control de acceso, WAF, RASP o las GPO del CCN.',
      'Entran **solo las «Ideas clave»**; el «A fondo» no entra.',
    ],
    tips: ['Hay un examen de ejemplo en la Documentación del campus (EXAMEN-EJEMPLO.pdf).', 'Online solo se permite Draw.io para dibujar; en presencial, papel y bolígrafo.'],
    acts: [
      { name: 'Actividad 1: Configuración de seguridad en Windows', pts: 5, due: '2026-10-19' },
      { name: 'Actividad 2: Análisis de vulnerabilidades CVE', pts: 5, due: '2026-11-16' },
      { name: 'Actividad 3 (grupal): Test de penetración a una aplicación web', pts: 3.5, due: '2027-01-11' },
    ],
  },
  gobierno: {
    teacher: 'Juan (gobierno) y Cristina Merino (riesgos)',
    exam: [
      '**Test: 10 preguntas de 4 opciones = 4 puntos**: 5 de gobierno y 5 de análisis de riesgos.',
      '**¿Restan los fallos?** En clase (10/11) se dijo que sí; la diapositiva oficial de repaso dice que no. Pregúntalo en el foro antes del examen.',
      '**2 preguntas de desarrollo de 3 puntos**: una de gobierno (temas 1 a 4) y otra de análisis de riesgos. El tema 5 (certificaciones) solo cae en el test.',
      'No vale repetir definiciones de memoria: se valora haber entendido el concepto y darle contexto.',
    ],
    tips: ['Cristina: la ISO 31000 (tema 7) es la base. Pregunta típica: las 3 partes de la norma y sus 8 principios.', 'Con un 4 en el examen no se aprueba, aunque la media con las actividades dé más.'],
    acts: [
      { name: 'Actividad 1 (individual): Preauditoría de SGSI (ISO 27001/2)', pts: 5, due: '2026-10-19' },
      { name: 'Actividad 2 (grupal): Elaboración de una norma de seguridad', pts: 3.5, due: '2026-11-16' },
      { name: 'Actividad 3 (individual): Análisis de riesgos de una empresa ficticia', pts: 5, due: '2027-01-04' },
    ],
  },
  ciberdelitos: {
    teacher: 'María Loza (regulación) y Facundo Gallo (ciberdelitos)',
    exam: [
      '**Test: 10 preguntas de los 10 temas = 4 puntos.** Los fallos **no restan**.',
      '**2 casos prácticos cortos**: uno de regulación (temas 1 a 5) y otro de ciberdelitos (temas 6 a 10). Hay que razonar y fundamentar, no contestar con una línea.',
      '**Nunca piden números de artículo** ni nombres exactos de leyes.',
    ],
    tips: ['Entra seguro: a quién aplica cada norma y los sectores de NIS2, los principios del ENS aplicados a un caso, las comunicaciones comerciales y «las personas firman, las empresas sellan».', 'Facundo (09/12): el pharming «casi siempre cae» y el whaling (timo del CEO) «puede caer».', 'El Código Penal y el Convenio de Budapest son cultura general.'],
    acts: [
      { name: 'Actividad 1 (grupal): Evaluación de impacto en protección de datos (EIPD)', pts: 3.5, due: '2026-12-11' },
      { name: 'Actividad 2 (individual): OSINT, información en fuentes abiertas', pts: 5, due: '2026-12-16' },
      { name: 'Actividad 3 (individual): Vectores de ataque', pts: 5, due: '2027-01-04' },
    ],
  },
};

const DAY = 86400000;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const longDate = s => { const d = parse(s); return `${WD[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };
const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
const pts = n => String(n).replace('.', ',');
const tag = (course, label) => `<span class="cm-tag cm-${esc(course)}">${esc(label)}</span>`;

export const firstExam = (now = new Date()) => EXAMS.find(e => e.start > now) || null;

function parts(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return { d: Math.floor(m / 1440), h: Math.floor(m / 60) % 24, m: m % 60 };
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Tarjeta pequeña para la portada.
export function examBanner(now = new Date()) {
  const e = firstExam(now);
  if (!e) return '';
  const days = daysBetween(ymd(now), e.date);
  return `<a class="ev-banner" href="#/examenes"><span class="ev-banner-n">${days}</span><span><b>${days === 1 ? 'día' : 'días'} para el primer examen</b><small>${esc(e.short)} · ${longDate(e.date)} a las ${e.time}</small></span><span aria-hidden="true">→</span></a>`;
}

function countdown(now) {
  const e = firstExam(now);
  if (!e) return `<section class="ev-count"><p class="ev-count-title">Ya han pasado los exámenes de la convocatoria ordinaria.</p></section>`;
  const p = parts(e.start - now);
  const unit = (n, label) => `<div class="ev-unit"><b>${n}</b><span>${label}</span></div>`;
  return `<section class="ev-count" aria-label="Cuenta atrás">
    <p class="ev-count-title">Primer examen: ${tag(e.course, e.short)} <span>${longDate(e.date)} · ${e.time} (hora peninsular)</span></p>
    <div class="ev-units" data-countdown="${e.start.getTime()}" role="timer" aria-live="off">${unit(p.d, p.d === 1 ? 'día' : 'días')}${unit(p.h, p.h === 1 ? 'hora' : 'horas')}${unit(p.m, p.m === 1 ? 'minuto' : 'minutos')}</div>
  </section>`;
}

function events() {
  const map = new Map();
  const add = (d, ev) => { if (!map.has(d)) map.set(d, []); map.get(d).push(ev); };
  for (const e of EXAMS) add(e.date, { kind: 'exam', course: e.course, label: `Examen de ${e.short} · ${e.time}` });
  for (const [c, x] of Object.entries(DETAIL)) for (const a of x.acts) if (a.due) add(a.due, { kind: 'act', course: c, label: `Entrega: ${a.name.split(':')[0]} de ${EXAMS.find(e => e.course === c).short}` });
  add(INSCRIPCION_HASTA, { kind: 'info', label: 'Último día para cambiar la inscripción al examen' });
  return map;
}
const inRepaso = d => REPASO.some(([a, b]) => d >= a && d <= b);

function calendar(now) {
  const today = ymd(now);
  const last = EXAMS.at(-1).date;
  const ev = events();
  const total = daysBetween(COUNT_FROM, EXAMS[0].date);
  const crossed = Math.max(0, Math.min(total, daysBetween(COUNT_FROM, today)));
  const months = [];
  for (let d = parse(COUNT_FROM); d <= parse(last); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(new Date(d.getFullYear(), d.getMonth(), 1));
  const month = m => {
    const lead = (m.getDay() + 6) % 7; // lunes primero
    const n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let cells = '<span class="ev-wd">L</span><span class="ev-wd">M</span><span class="ev-wd">X</span><span class="ev-wd">J</span><span class="ev-wd">V</span><span class="ev-wd">S</span><span class="ev-wd">D</span>';
    cells += '<span></span>'.repeat(lead);
    for (let i = 1; i <= n; i++) {
      const s = ymd(new Date(m.getFullYear(), m.getMonth(), i));
      const list = ev.get(s) || [];
      const exam = list.find(x => x.kind === 'exam');
      const cls = ['ev-day'];
      if (s < COUNT_FROM || s > last) cls.push('is-out');
      else if (s < today) cls.push('is-past');
      if (s === today) cls.push('is-today');
      if (inRepaso(s)) cls.push('is-repaso');
      if (exam) cls.push('is-exam', `cm-${exam.course}`);
      const dots = list.filter(x => x.kind !== 'exam').map(x => `<i class="ev-dot ${x.kind === 'act' ? `cm-${x.course}` : 'is-info'}"></i>`).join('');
      const title = [s === today ? 'Hoy' : '', ...list.map(x => x.label), inRepaso(s) ? 'Semana de repaso (sin clases)' : ''].filter(Boolean).join(' · ');
      cells += `<span class="${cls.join(' ')}"${title ? ` title="${esc(title)}"` : ''}><span class="ev-num">${i}</span>${exam ? `<small>${esc(EXAMS.find(e => e.course === exam.course).short)}</small>` : ''}${dots ? `<span class="ev-dots">${dots}</span>` : ''}</span>`;
    }
    return `<div class="ev-month"><h3>${MONTHS[m.getMonth()]} ${m.getFullYear()}</h3><div class="ev-grid">${cells}</div></div>`;
  };
  const upcoming = [...ev.entries()].filter(([d]) => d >= today).sort(([a], [b]) => a.localeCompare(b)).slice(0, 8)
    .map(([d, list]) => list.map(x => `<li><span class="ev-when">${shortDate(d)}</span>${x.course ? tag(x.course, EXAMS.find(e => e.course === x.course).short) : ''}<span>${esc(x.label.replace(/ de (Redes|Forense|Sistemas|Gobierno|Ciberdelitos)$/, ''))}</span><span class="ev-in">${d === today ? 'hoy' : `en ${plural(daysBetween(today, d), 'día', 'días')}`}</span></li>`).join('')).join('');
  return `<section class="ev-cal" aria-label="Calendario hasta los exámenes">
    <div class="ev-cal-head"><h2>Días tachados</h2><p><b>${crossed}</b> de ${total} días hasta el primer examen</p></div>
    <progress max="${total}" value="${crossed}" aria-label="Días tachados hasta el primer examen"></progress>
    <div class="ev-months">${months.map(month).join('')}</div>
    <div class="ev-legend"><span><i class="ev-key is-past"></i>Día pasado</span><span><i class="ev-key is-today"></i>Hoy</span><span><i class="ev-key is-repaso"></i>Repaso (sin clases)</span><span><i class="ev-dot cm-redes"></i>Entrega de actividad</span><span><i class="ev-dot is-info"></i>Trámite</span></div>
    ${upcoming ? `<h3 class="ev-next-title">Lo próximo</h3><ul class="ev-next">${upcoming}</ul>` : ''}
  </section>`;
}

function examTable(now) {
  const today = ymd(now);
  return `<div class="ev-table" role="table" aria-label="Fechas de examen">${EXAMS.map(e => {
    const left = daysBetween(today, e.date);
    return `<div class="ev-row" role="row"><span role="cell">${tag(e.course, e.short)}</span><span role="cell" class="ev-row-date"><b>${longDate(e.date)}</b> · ${e.time}</span><span role="cell" class="ev-row-left">${left > 0 ? `en ${plural(left, 'día', 'días')}` : left === 0 ? 'hoy' : 'hecho'}</span></div>`;
  }).join('')}</div>`;
}

function courseCard(e, now) {
  const x = DETAIL[e.course];
  const today = ymd(now);
  const acts = x.acts.map(a => {
    const state = !a.due ? 'por confirmar' : a.due < today ? 'plazo cerrado' : a.due === today ? 'hoy' : `en ${plural(daysBetween(today, a.due), 'día', 'días')}`;
    return `<li class="${a.due && a.due < today ? 'is-closed' : ''}"><span class="ev-act-name">${esc(a.name)}</span><span class="ev-act-pts">${pts(a.pts)} p.</span><span class="ev-act-due">${a.due ? shortDate(a.due) : '—'} <small>${state}</small></span>${a.note ? `<small class="ev-act-note">${esc(a.note)}</small>` : ''}</li>`;
  }).join('');
  return `<article class="ev-course" id="ev-${e.course}">
    <header><p class="ev-course-date">${tag(e.course, e.short)} <b>${longDate(e.date)}</b> · ${e.time} · 90 min</p><h2>${esc(e.title)}</h2><p class="ev-teacher">${esc(x.teacher)}</p></header>
    <h3>Cómo es el examen</h3><ul class="ev-list">${x.exam.map(l => `<li>${rich(l)}</li>`).join('')}</ul>
    <h3>Consejos del profesor</h3><ul class="ev-list ev-tips">${x.tips.map(l => `<li>${rich(l)}</li>`).join('')}</ul>
    <h3>Evaluación continua</h3><ul class="ev-acts">${acts}<li class="ev-acts-extra"><span class="ev-act-name">Test de cada tema (10) y asistencia a 2 clases en directo</span><span class="ev-act-pts">1 + 0,5 p.</span><span class="ev-act-due">7 feb <small>cierre de los test</small></span></li></ul>
    <p class="ev-links"><a href="#/examenes-reales?asignatura=${e.course}">Exámenes reales de otros años →</a><a href="#/examen-real?asignatura=${e.course}">Simulacro generado con IA →</a></p>
  </article>`;
}

export function examenesPage(now = new Date()) {
  return `<div class="page-heading"><h1>Exámenes</h1><p class="lead">Cuándo es cada examen, cómo se evalúa cada asignatura y cuánto queda. Datos del campus y de lo dicho en clase, revisados el 15 de diciembre de 2026.</p></div>
  <div class="ev-top">${countdown(now)}${examTable(now)}</div>
  ${calendar(now)}
  <section class="ev-general">
    <h2>Lo que vale para todas las asignaturas</h2>
    <ul class="ev-list">
      <li>Nota final = <b>examen 60 %</b> + <b>evaluación continua 40 %</b>. Hay que <b>aprobar el examen</b> (un 5 sobre 10): sin eso no se hace media.</li>
      <li>La evaluación continua se puntúa sobre 10, pero las actividades suman 15: <b>3 actividades</b> (5 + 5 + 3,5), <b>test de cada tema</b> (0,1 × 10 = 1) y <b>asistencia a 2 clases en directo</b> (0,25 cada una). Puedes elegir cuáles hacer hasta llegar a 10.</li>
      <li>Las entregas fuera de plazo <b>no se corrigen</b> salvo causa justificada.</li>
      <li>Examen de <b>90 minutos</b>, online (vigilado con cámara, sin móvil ni IA) o presencial; el modelo es el mismo. El enlace se activa en el campus 5 minutos antes de la hora.</li>
      <li>Puedes cambiar la inscripción al examen hasta el <b>18 de enero de 2027</b>. Semanas sin clases (repaso): del 21 de diciembre al 3 de enero y del 25 al 31 de enero.</li>
      <li>Convocatoria extraordinaria: del <b>9 al 11 de julio de 2027</b> (día exacto por confirmar).</li>
    </ul>
  </section>
  <div class="ev-courses">${EXAMS.map(e => courseCard(e, now)).join('')}</div>
  <p class="ev-source">Fuentes: página «Exámenes» del campus (inscripción), calendario académico 2026-2027, «Actividades y test» de cada asignatura y las clases grabadas. Las fechas pueden cambiar: compruébalas en el campus.</p>`;
}

// Actualiza la cuenta atrás cada 30 s mientras la página esté abierta.
let ticker = null;
export function startCountdown() {
  clearInterval(ticker);
  const el = document.querySelector('[data-countdown]');
  if (!el) return;
  const target = Number(el.dataset.countdown);
  ticker = setInterval(() => {
    const node = document.querySelector('[data-countdown]');
    if (!node) { clearInterval(ticker); return; }
    const p = parts(target - Date.now());
    const b = node.querySelectorAll('b'), s = node.querySelectorAll('span');
    [[p.d, 'día', 'días'], [p.h, 'hora', 'horas'], [p.m, 'minuto', 'minutos']].forEach(([n, one, many], i) => { b[i].textContent = n; s[i].textContent = n === 1 ? one : many; });
  }, 30000);
}
