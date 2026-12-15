import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { redes, resumenHTML } from '../dist/resumenes.js';
import { ICONS } from '../dist/core.js';

const dist = new URL('../dist/',import.meta.url);
const json = path => JSON.parse(readFileSync(new URL(path,dist),'utf8'));

test('Cada tema de Redes tiene una ficha breve con dos gráficos y dos preguntas',()=>{
  const topics = json('bank.json').topics.filter(t=>t.course==='redes');
  assert.equal(topics.length,10);
  for (const {id,number} of topics) {
    const tema = json('temas/'+id+'.json');
    const r = redes[number];
    assert.equal(tema.number,number);
    assert.ok(r);
    assert.equal(r.quiz.length,2);
    for(const [question,a,b,answer,why] of r.quiz){
      assert.ok(question && a && b && a!==b && why && [0,1].includes(answer));
    }
    const html = resumenHTML(tema,id,{rich:String,esc:String,ICONS});
    assert.doesNotMatch(html,/undefined/);
    const images = [...html.matchAll(/<img src="([^"]+)" data-inline-svg alt="[^"]+"/g)];
    assert.equal(images.length,2);
    for (const [,src] of images) assert.ok(existsSync(new URL(src,dist)),src);
    assert.ok(html.replace(/<[^>]+>/g,' ').split(/\s+/).length < 350);
    assert.ok(html.includes('href="#/tema/'+id+'"'));
  }
});
