// Exámenes reales de otros años: valida los datos y los publica para la web.
// Fuente: content/examenes-reales/<asignatura>.json + patrones.json  →  dist/examenes-reales/<asignatura>.json + index.json
// Uso: node scripts/build-examenes-reales.mjs
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(root, 'content/examenes-reales');
const KEYS = 'abcd';
const isText = v => typeof v === 'string' && v.trim().length > 0;

// Respuesta en texto plano, para copiarla o corregirla con IA.
export const plainBlock = b => typeof b === 'string' ? b : b.type === 'list' ? b.items.map((x, i) => `${b.ordered ? i + 1 + '.' : '-'} ${x}`).join('\n') : b.type === 'code' ? b.text : [b.head, ...b.rows].map(r => r.join(' | ')).join('\n');

export function validateReales(d) {
  const fail = msg => { throw Error(`examenes-reales/${d.course}: ${msg}`); };
  const block = (b, where) => {
    if (isText(b)) return;
    if (b?.type === 'list' && b.items?.length && b.items.every(isText)) return;
    if (b?.type === 'code' && isText(b.text)) return;
    if (b?.type === 'table' && b.head?.length && b.rows?.length && b.rows.every(r => r.length === b.head.length)) return;
    fail(`${where}: bloque no válido ${JSON.stringify(b).slice(0, 80)}`);
  };
  for (const [id, q] of Object.entries(d.test)) {
    if (!/^[a-z0-9-]+$/.test(id)) fail(`id de test «${id}»`);
    if (!isText(q.text) || !isText(q.why)) fail(`${id}: falta enunciado o explicación`);
    if (![2, 4].includes(q.options?.length) || new Set(q.options).size !== q.options.length) fail(`${id}: opciones`);
    for (const i of [q.correct, ...(q.alt || [])]) if (!Number.isInteger(i) || !q.options[i]) fail(`${id}: respuesta correcta`);
    if (!Number.isInteger(q.topic) || q.topic < 1 || q.topic > 10) fail(`${id}: tema`);
  }
  for (const [id, q] of Object.entries(d.open)) {
    if (!/^[a-z0-9-]+$/.test(id)) fail(`id de desarrollo «${id}»`);
    if (!isText(q.prompt) || !q.topics?.length || !q.parts?.length) fail(`${id}: incompleta`);
    q.parts.forEach((p, i) => {
      if (q.parts.length > 1 && !isText(p.prompt)) fail(`${id}: apartado ${i + 1} sin enunciado`);
      if (!p.keyPoints?.length || !p.keyPoints.every(isText) || !p.blocks?.length) fail(`${id}: apartado ${i + 1} sin solución`);
      p.blocks.forEach(b => block(b, id));
    });
  }
  const used = new Set(), ids = new Set();
  for (const e of d.exams) {
    if (!e.id.startsWith(d.course + '-') || !/^[a-z0-9-]+$/.test(e.id) || ids.has(e.id)) fail(`id de examen «${e.id}»`);
    ids.add(e.id);
    if (!isText(e.title) || !(e.minutes > 0) || !(e.testPoints > 0) || !(e.openPoints > 0)) fail(`${e.id}: datos del examen`);
    for (const t of e.test) { if (!d.test[t]) fail(`${e.id}: test inexistente ${t}`); used.add(t); }
    for (const o of e.open) { if (!d.open[o]) fail(`${e.id}: desarrollo inexistente ${o}`); used.add('o:' + o); }
  }
  for (const id of Object.keys(d.test)) if (!used.has(id)) fail(`pregunta sin examen ${id}`);
  for (const id of Object.keys(d.open)) if (!used.has('o:' + id)) fail(`desarrollo sin examen ${id}`);
  return d;
}

export function publishReales(d, bank, pattern) {
  const topic = n => bank.topics.find(t => t.course === d.course && t.number === n).id;
  const count = (kind, id) => d.exams.filter(e => e[kind].includes(id)).length;
  const test = Object.fromEntries(Object.entries(d.test).map(([id, q]) => [id, {
    id, topic: topic(q.topic), text: q.text, options: q.options.map((text, i) => ({ key: KEYS[i], text })), correct: KEYS[q.correct],
    ...(q.alt ? { alt: q.alt.map(i => KEYS[i]) } : {}), explanation: q.why, ...(q.doubt ? { doubt: q.doubt } : {}), seen: count('test', id),
  }]));
  const open = Object.fromEntries(Object.entries(d.open).map(([id, q]) => {
    const parts = q.parts.map(p => ({ ...(p.prompt ? { prompt: p.prompt } : {}), keyPoints: p.keyPoints, blocks: p.blocks, model: p.blocks.map(plainBlock) }));
    return [id, { id, title: q.title, prompt: q.prompt, topics: q.topics.map(topic), ...(q.code ? { code: q.code } : {}), ...(q.note ? { note: q.note } : {}), seen: count('open', id), ...(parts.length > 1 ? { questions: parts } : parts[0]) , ...(parts.length > 1 ? {} : { prompt: q.prompt }) }];
  }));
  return { course: d.course, note: d.note, pattern, test, open, exams: d.exams };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bank = JSON.parse(await readFile(path.join(root, 'dist/bank.json'), 'utf8'));
  const patterns = JSON.parse(await readFile(path.join(src, 'patrones.json'), 'utf8'));
  const out = path.join(root, 'dist/examenes-reales');
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const exams = [];
  for (const { id } of bank.courses) {
    const d = validateReales(JSON.parse(await readFile(path.join(src, `${id}.json`), 'utf8')));
    if (d.course !== id || !patterns[id]?.length) throw Error(`examenes-reales/${id}: asignatura o patrón`);
    await writeFile(path.join(out, `${id}.json`), JSON.stringify(publishReales(d, bank, patterns[id])) + '\n');
    for (const e of d.exams) exams.push({ id: e.id, course: id, title: e.title, test: e.test.length, open: e.open.length, missingTest: e.missingTest, missingOpen: e.missingOpen, minutes: e.minutes });
  }
  await writeFile(path.join(out, 'index.json'), JSON.stringify({ exams }) + '\n');
  console.log(`${exams.length} exámenes reales publicados`);
}
