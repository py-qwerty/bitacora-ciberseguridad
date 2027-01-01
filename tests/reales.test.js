import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateReales, publishReales } from '../scripts/build-examenes-reales.mjs';
import { setupReales, realExam, isRight, blocksHtml, codeHtml } from '../dist/reales.js';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const bank = json('dist/bank.json');
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
setupReales({ bank, esc, rich: v => esc(v).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') });
const all = bank.courses.map(c => publishReales(validateReales(json(`content/examenes-reales/${c.id}.json`)), bank, ['x']));

test('every course has solved real exams and published data is up to date', () => {
  assert.equal(all.reduce((n, d) => n + d.exams.length, 0), 30);
  for (const d of all) assert.deepEqual(json(`dist/examenes-reales/${d.course}.json`), { ...JSON.parse(JSON.stringify(d)), pattern: json('content/examenes-reales/patrones.json')[d.course] });
});
test('complete exams are worth 10 points and incomplete ones say what is missing', () => {
  for (const d of all) for (const e of d.exams) {
    const x = realExam(d, e.id); const max = x.qs.length * e.testPoints + x.items.reduce((s, i) => s + i.points, 0);
    const missing = e.missingTest * e.testPoints + e.missingOpen * e.openPoints;
    if (e.id === 'ciberdelitos-2022-07-b') assert.equal(x.qs.length, 9); // una pregunta estaba repetida en el original
    else assert.ok(Math.abs(max + missing - 10) < 1e-9, `${e.id}: ${max} + ${missing}`);
  }
});
test('alternative answers also count', () => {
  const q = { correct: 'b', alt: ['d'] };
  assert.deepEqual(['a', 'b', 'd', undefined].map(k => isRight(q, k)), [false, true, true, false]);
});
test('attack examples are always escaped', () => {
  const evil = '<script>alert(1)</script>';
  const html = blocksHtml([evil, { type: 'list', items: [evil] }, { type: 'code', text: evil }, { type: 'table', head: [evil], rows: [[evil]] }]) + codeHtml(evil);
  assert.doesNotMatch(html, /<script/); assert.equal(html.match(/&lt;script&gt;/g).length, 6);
});
test('real exams carry no personal data or external links to the source', () => {
  for (const d of all) assert.doesNotMatch(JSON.stringify(d), /studocu|wuolah|docsity|\/Users\/|@gmail|@unir|comunidadunir|\b\d{8}[A-Z]\b/i);
});
