import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const bank = read('dist/bank.json');
const materials = read('content/materials.json');

test('topics take their titles from content/materials.json and ship no PDFs', () => {
  assert.equal(materials.length, 50);
  for (const topic of bank.topics) {
    const source = materials.find(m => m.course === topic.course && m.number === topic.number);
    assert.ok(source, `Missing material ${topic.course}/${topic.number}`);
    assert.equal(topic.title, source.title);
    assert.equal(topic.material, undefined);
  }
  assert.equal(existsSync(new URL('dist/materials/', root)), false);
});

test('each subject contains exactly the numbered topics one to ten in order', () => {
  for (const course of bank.courses) {
    assert.deepEqual(bank.topics.filter(t => t.course === course.id).map(t => t.number), [1,2,3,4,5,6,7,8,9,10]);
  }
});
