import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emptyState,buildPool,pickNext,record,sectionText,sanitize,validQuestion,isCodeSource,gradedPoints,validCode,FIXED,FORMATS} from '../dist/infinito.js';

const bank=JSON.parse(readFileSync(new URL('../dist/bank.json',import.meta.url)));
const tema=n=>JSON.parse(readFileSync(new URL(`../dist/temas/${n}.json`,import.meta.url)));
const courseTopics=c=>bank.topics.filter(t=>t.course===c).map(t=>t.id);

test('El pool junta preguntas del banco y apartados sin pregunta, y respeta «solo lo estudiado»',()=>{
  const topics=courseTopics('redes').slice(0,3);
  const temas=new Map(topics.map(t=>[t,tema(t)]));
  const questions=bank.questions.filter(q=>q.course==='redes');
  const all=buildPool({topics,onlyStudied:false,questions,temas,studied:()=>({})});
  assert.ok(all.length>=questions.filter(q=>topics.includes(q.topic)).length*0.9);
  assert.ok(all.every(p=>topics.includes(p.topic)&&p.section));
  assert.equal(buildPool({topics,onlyStudied:true,questions,temas,studied:()=>({})}).length,0);
  const first=temas.get(topics[0]).sections[0].id;
  const only=buildPool({topics,onlyStudied:true,questions,temas,studied:t=>t===topics[0]?{[first]:true}:{}});
  assert.ok(only.length>0&&only.every(p=>p.topic===topics[0]&&p.section===first));
});

test('pickNext recorre todas las fuentes antes de repetir y alterna los formatos elegidos',()=>{
  const topics=courseTopics('gobierno').slice(0,2);
  const temas=new Map(topics.map(t=>[t,tema(t)]));
  const pool=buildPool({topics,onlyStudied:false,questions:bank.questions,temas,studied:()=>({})});
  let s={...emptyState(),topics,formats:['test','caso']};
  const seen=new Set(),formats=new Set();
  for(let i=0;i<pool.length;i++){const r=pickNext(s,pool);s={...r.state,current:{src:r.pick.src}};seen.add(r.pick.src.id);formats.add(r.pick.format);assert.ok(r.pick.pos>=0&&r.pick.pos<4);}
  assert.equal(seen.size,pool.length);
  assert.deepEqual([...formats].sort(),['caso','test']);
});

test('Lo suspendido vuelve como repaso a las tres preguntas y cada diez hay balance',()=>{
  const pool=[1,2,3,4,5,6].map(i=>({id:'q'+i,topic:i<4?31:32,section:'x'}));
  let s=emptyState();s.formats=['redactar'];
  const r0=pickNext(s,pool);s=r0.state;
  const failed=r0.pick.src.id;
  let out=record(s,{src:r0.pick.src,q:{tipo:'redactar'}},2);s=out.state;
  assert.deepEqual(s.review,[{id:failed,at:4}]);
  let reports=0,back=false;
  for(let i=0;i<19;i++){
    const r=pickNext({...s,current:null},pool);s=r.state;
    if(r.pick.review&&r.pick.src.id===failed)back=true;
    out=record(s,{src:r.pick.src,q:{tipo:'test'}},i%2?10:0);s=out.state;
    if(out.report){reports++;assert.ok(out.report.avg>=0&&out.report.avg<=10);}
  }
  assert.ok(back);
  assert.equal(reports,2);
  assert.equal(s.count,20);
});

test('El texto del apartado sale limpio y la validación exige 4 opciones o puntos clave',()=>{
  const t=tema(1);const txt=sectionText(t,t.sections[1].id);
  assert.ok(txt.length>200&&txt.length<=3500&&!txt.includes('**'));
  assert.ok(validQuestion({enunciado:'¿?',opciones:['a','b','c','d'],correcta:2,explicacion:'x',puntosClave:[]},'test'));
  assert.ok(!validQuestion({enunciado:'¿?',opciones:['a','b','c'],correcta:2,explicacion:'x',puntosClave:[]},'test'));
  assert.ok(!validQuestion({enunciado:'¿?',opciones:[],correcta:-1,explicacion:'x',puntosClave:[]},'caso'));
  assert.equal(FORMATS.length,5);
  const s=sanitize({topics:[1,999],formats:['nada'],onlyStudied:true},[1,2]);
  assert.deepEqual(s.topics,[1]);assert.equal(s.formats.length,5);assert.equal(s.onlyStudied,true);
});

test('«Analiza el código» solo sale de apartados de inyecciones y los ejercicios fijos apuntan a apartados que existen',()=>{
  const topics=courseTopics('sistemas');
  const temas=new Map(topics.map(t=>[t,tema(t)]));
  const pool=buildPool({topics,onlyStudied:false,questions:bank.questions.filter(q=>q.course==='sistemas'),temas,studied:()=>({})});
  let s={...emptyState(),topics,formats:['codigo','redactar']};
  for(let i=0;i<40;i++){const r=pickNext(s,pool);s={...r.state,current:{src:r.pick.src}};if(r.pick.format==='codigo')assert.ok(isCodeSource(r.pick.src));}
  assert.equal(pickNext({...emptyState(),formats:['codigo']},pool.filter(p=>!isCodeSource(p))).pick,null);
  for(const f of FIXED){assert.ok(validQuestion(f.q,'codigo'));for(const id of f.sections)assert.ok(pool.some(p=>p.section===id&&isCodeSource(p)),id);}
});

test('La corrección distingue bien, en parte y falta, y sigue leyendo las antiguas',()=>{
  const keys=['a','b','c'];
  assert.deepEqual(gradedPoints(keys,[{estado:'bien',detalle:''},{estado:'parcial',detalle:'Falta x'},{estado:'raro'}]).map(p=>p.estado),['bien','parcial','falta']);
  assert.deepEqual(gradedPoints(keys,undefined,[true,false,true]).map(p=>p.estado),['bien','falta','bien']);
});

test('El código de «Analiza el código» es Java de 10 a 15 líneas numeradas',()=>{
  const code=(lang,n)=>'x\n\n```'+lang+'\n'+Array.from({length:n},(_,i)=>`${i+1}  a();`).join('\n')+'\n```';
  assert.ok(validCode(code('java',10))&&validCode(code('java',15)));
  assert.ok(!validCode(code('java',9))&&!validCode(code('java',16))&&!validCode(code('python',12)));
  assert.equal(FIXED.length,4);
  for(const f of FIXED)assert.ok(validCode(f.q.enunciado));
});
