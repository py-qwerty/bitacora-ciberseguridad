import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advance,emptySession,nextSource,turnSchema} from '../dist/tutor.js';

const bank=JSON.parse(readFileSync(new URL('../dist/bank.json',import.meta.url)));
const pool=bank.questions.filter(q=>q.topic===11);
const step=(s,mode='answer',questions=pool,extra={})=>advance(s,mode,'texto',
  {question:'Pregunta '+s.count,feedback:'Explicación',doubt:false,revisit:false,
    ...(s.batch.length===9?{score:8,summary:'Cómo mejorar'}:{}),...extra},nextSource(s,questions));

test('Las 50 sesiones superan el banco de su tema y solo evalúan al completar diez respuestas',()=>{
  assert.equal(bank.topics.length,50);
  assert.ok(!turnSchema(false).properties.score);
  assert.ok(turnSchema(true).properties.score);
  for(const t of bank.topics){
    const qs=bank.questions.filter(q=>q.topic===t.id);
    let s=step(emptySession(),'start',qs);
    for(let i=1;i<=200;i++){
      s=step(s,'answer',qs);
      assert.ok(qs.some(q=>q.id===s.source));
      assert.equal(s.count,i);
      assert.equal(s.batch.length,i%10);
      assert.equal(Boolean(s.history.at(-1).report),i%10===0);
    }
    assert.equal(s.history.length,12);
    assert.deepEqual(s.history.at(-1).report,{score:8,summary:'Cómo mejorar'});
  }
});
test('Las dudas y pistas aplazan el balance y no alteran las nueve respuestas previas',()=>{
  let s=step(emptySession(),'start');
  for(let i=0;i<9;i++)s=step(s);
  const help=step(step(s,'hint'),'answer',pool,{doubt:true,score:0,question:'',summary:''});
  assert.equal(help.question,s.question);
  assert.equal(help.count,9);
  assert.equal(help.cursor,s.cursor);
  assert.deepEqual(help.batch,s.batch);
  assert.ok(!help.history.at(-1).report);
  assert.equal(step(help).history.at(-1).report.score,8);
  for(const score of [11,-1,NaN,'10'])assert.throws(()=>step(s,'answer',pool,{score}));
  assert.throws(()=>step(s,'answer',pool,{summary:''}));
  assert.equal(s.count,9);
});
test('Pasar programa un repaso después de dos preguntas intermedias',()=>{
  const s=step(emptySession(),'start');
  const skipped=step(s,'pass');
  assert.equal(skipped.count,1);
  assert.notEqual(skipped.source,s.source);
  const again=step(step(skipped));
  assert.equal(again.source,s.source);
  assert.deepEqual(again.review,[]);
});
test('El Test ∞ del chat junta varios temas y «solo lo estudiado» filtra por apartado',async()=>{
  const {selectPool}=await import('../dist/tutor.js');
  const qs=bank.questions.filter(q=>q.course==='redes');
  const two=selectPool({questions:qs,sel:{topics:[11,12],onlyStudied:false},studied:()=>({}),temas:new Map()});
  assert.ok(two.length>60&&two.every(q=>q.topic===11||q.topic===12));
  const t11=JSON.parse(readFileSync(new URL('../dist/temas/11.json',import.meta.url)));
  const sec=Object.values(t11.questions)[0].section;
  const only=selectPool({questions:qs,sel:{topics:[11,12],onlyStudied:true},studied:t=>t===11?{[sec]:true}:{},temas:new Map([[11,t11]])});
  assert.ok(only.length>0&&only.every(q=>q.topic===11&&t11.questions[q.id].section===sec));
});
