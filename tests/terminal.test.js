import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseTerminal, commandsOf, terminalHTML, isTerminal, plain } from '../dist/terminal.js';
import { COMANDOS } from '../dist/comandos.js';

test('terminal lines: prompts are commands, the rest after a prompt is output', () => {
  const rows = parseTerminal('$ sha256sum a.dd\n3b7f  a.dd\n# comentario\n\nC:\\> ipconfig /all');
  assert.deepEqual(rows.map(r => r.t), ['cmd', 'out', 'com', 'blank', 'cmd']);
  assert.equal(rows[0].prompt, '$ ');
  assert.equal(rows[4].prompt, 'C:\\> ');
});

test('terminal blocks without prompts get a virtual one and keep line continuations', () => {
  const rows = parseTerminal('iptables -A INPUT \\\n  -p tcp -j ACCEPT\n# nota', 'bash');
  assert.deepEqual(rows.map(r => [r.t, r.prompt ?? null]), [['cmd', '$ '], ['cmd', ''], ['com', null]]);
  assert.equal(parseTerminal('ipconfig /all', 'cmd')[0].prompt, 'C:\\> ');
  assert.equal(parseTerminal('forense-unir:~# lsblk\nNAME')[1].t, 'out');
  assert.equal(parseTerminal('analista@mac ~ % diskutil list\n/dev/disk5')[1].t, 'out');
});

test('commands are found after pipes, sudo and paths, but not in redirection targets', () => {
  assert.deepEqual(commandsOf("sudo dd if=/dev/sdb bs=4M | sha256sum > copia.txt"), ['sudo', 'dd', 'sha256sum']);
  assert.deepEqual(commandsOf('sudo -s'), ['sudo']);
  assert.deepEqual(commandsOf("find . -printf '%h | %f' | sort -nr"), ['find', 'sort']);
  assert.deepEqual(commandsOf('/usr/bin/shasum -a 256 x && ./lab.sh arrancar'), ['shasum', 'lab.sh']);
  assert.deepEqual(commandsOf('date /t & time /t', 'cmd'), ['date', 'time']);
  assert.deepEqual(commandsOf('winpmem_mini_x64.exe E:\\ram.raw', 'cmd'), ['winpmem_mini_x64']);
});

test('terminal HTML explains each command once per page and its options on demand', () => {
  const seen = new Set();
  const b = { type: 'code', lang: 'bash', title: 'Copia', text: 'dd if=/dev/sdb of=x.dd bs=4M', output: '1+0 records in', note: 'Ojo' };
  const first = terminalHTML(b, { dict: COMANDOS, seen });
  assert.match(first, /class="term has-note"/);
  assert.match(first, /<span class="t-ps">\$ <\/span><abbr class="sg t-cmd"[^>]*data-sg="dd"/);
  assert.match(first, /data-sg="dd if="/);
  assert.match(first, /<span class="t-out">1\+0 records in<\/span>/);
  assert.match(first, /class="cmd-def"/);
  const again = terminalHTML(b, { dict: COMANDOS, seen });
  assert.doesNotMatch(again, /class="cmd-def"/);
  assert.match(again, /data-sg="dd"/);
  assert.equal(plain('**negrita**, *cursiva* y `a*b`'), 'negrita, cursiva y «a*b»');
  assert.equal(isTerminal({ type: 'code', lang: 'bash', text: '#!/bin/sh\necho' }), false);
});

test('every command used in the content has an explanation in comandos.js', () => {
  const root = new URL('../content/', import.meta.url).pathname; const missing = new Set();
  const walk = o => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (isTerminal(o)) for (const r of parseTerminal(o.text, o.lang)) if (r.t === 'cmd' && r.prompt) for (const c of commandsOf(r.cmd, o.lang)) if (!COMANDOS[c]) missing.add(c);
    Object.values(o).forEach(walk);
  };
  const rec = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) rec(p); else if (p.endsWith('.json')) walk(JSON.parse(fs.readFileSync(p, 'utf8'))); });
  rec(root);
  assert.deepEqual([...missing], [], `Añade a dist/comandos.js: ${[...missing].join(', ')}`);
  for (const [k, e] of Object.entries(COMANDOS)) assert.ok(typeof e.t === 'string' && e.t.length > 10, `explicación de ${k}`);
});

test('exam blocks split into one card per question when they list «question» → answer', async () => {
  const { examQA } = await import('../dist/core.js');
  const qa = examQA('Asocia. «¿A?» → uno. «Trampa» no. «B» o «C» → dos.');
  assert.deepEqual(qa, { intro: 'Asocia.', pairs: [{ q: '¿A?', a: 'uno. «Trampa» no.' }, { q: '«B» o «C»', a: 'dos.' }] });
  assert.deepEqual(examQA('Preguntas probables: **¿Qué?** Esto. **¿Y?** Aquello.'), { intro: '', pairs: [{ q: '¿Qué?', a: 'Esto.' }, { q: '¿Y?', a: 'Aquello.' }] });
  assert.equal(examQA('Memoriza **24 → 72 → 1 mes**.'), null);
});
