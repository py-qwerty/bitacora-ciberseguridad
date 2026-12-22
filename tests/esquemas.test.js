import test from 'node:test';
import assert from 'node:assert/strict';
import { md } from '../dist/asistente.js';
import { withPins, outsideCode } from '../dist/senalar.js';

test('los bloques mermaid y html-vivo cerrados se convierten en esquemas, con la fuente escapada', () => {
  assert.equal(md('Hola\n```mermaid\nA["x"] --> B\n```\nfin'), '<p>Hola</p><ai-fig kind="mermaid"><pre><code>A[&quot;x&quot;] --&gt; B</code></pre></ai-fig><p>fin</p>');
  const html = md('```html-vivo\n<img src=x onerror=alert(1)>\n```');
  assert.match(html, /<ai-fig kind="html">/);
  assert.doesNotMatch(html, /<img/);
});
test('el html de ejemplo no se ejecuta: se queda como código', () => {
  assert.equal(md('```html\n<b>x</b>\n```'), '<pre><code>&lt;b&gt;x&lt;/b&gt;</code></pre>');
});
test('un esquema a medio escribir espera; si la respuesta se cortó, se ve el código', () => {
  assert.match(md('```mermaid\nA -->', true), /Preparando el esquema/);
  assert.equal(md('```mermaid\nA -->'), '<pre><code>A --&gt;</code></pre>');
});
test('las señales [[…]] no tocan el código de los esquemas', () => {
  const out = withPins('Mira [[una cita]]\n```mermaid\nA[[Subrutina]] --> B\n```', md);
  assert.equal(out.match(/class="ai-pin"/g).length, 1);
  assert.match(out, /A\[\[Subrutina\]\]/);
  assert.equal(outsideCode('a ```a``` a', t => t.replaceAll('a', 'b')), 'b ```a``` b');
});
test('en streaming nunca se ve el código de un esquema a medio escribir', () => {
  const full = 'Mira:\n\n```mermaid\nflowchart TD\nA --> B\n```\n\nY:\n```html-vivo\n<p>x</p>\n```\nfin';
  for (let i = 1; i <= full.length; i++) assert.doesNotMatch(md(full.slice(0, i), true).replace(/<ai-fig.*?<\/ai-fig>/gs, ''), /<pre>|```/, full.slice(0, i));
});
