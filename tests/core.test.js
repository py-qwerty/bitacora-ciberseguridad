import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ICONS,shuffle,signature,generateExam,gradeExam,remaining,formatTime,practiceBlocks,topicQuestions,validPractice,isValidSession,swipeDirection,validateBank,validateTema,validTimeline,DURATION} from '../dist/core.js';
export function fixture(){
 const courses=[{id:'sistemas',title:'Sistemas',shortTitle:'Sistemas'},{id:'redes',title:'Redes',shortTitle:'Redes'}];
 const topics=[{id:11,course:'sistemas',number:1,title:'Windows Server'},{id:12,course:'sistemas',number:2,title:'Linux'},{id:21,course:'redes',number:1,title:'Redes'}];
 const questions=topics.flatMap(t=>Array.from({length:30},(_,i)=>({id:`${t.course}-${t.number}-${i}`,course:t.course,topic:t.id,test:'Tema '+t.number,order:i+1,text:`Caso ${t.id}/${i}: ¿qué acción es correcta?`,options:['a','b','c','d'].map(key=>({key,text:'Opción '+key})),correct:'abcd'[i%4],explanation:'Explicación del concepto y su aplicación.',difficulty:'media',source:{kind:'practice',title:t.title,page:5}})));
 return {version:'test',courses,topics,questions};
}
const bank=fixture(), map=new Map(bank.questions.map(q=>[q.id,q]));
const session=()=>({id:'sample',ids:bank.questions.slice(0,30).map(q=>q.id),index:0,answers:{},flags:[],startedAt:10,deadline:10+DURATION});
test('shuffle produces a new permutation without mutating the bank',()=>{const a=[1,2,3,4];const b=shuffle(a,()=>0);assert.deepEqual(a,[1,2,3,4]);assert.deepEqual([...b].sort(),a);assert.notDeepEqual(a,b);});
test('bank validation accepts non-sequential global topic IDs and 30 per topic',()=>assert.equal(validateBank(bank),true));
test('bank validation rejects empty feedback, bad answer and incomplete topics',()=>{
 for(const mutate of [d=>d.questions[0].explanation='',d=>d.questions[0].correct='z',d=>d.questions.pop(),d=>d.questions[0].source.kind='official',d=>d.questions[0].options.reverse()]){const d=structuredClone(bank);mutate(d);assert.throws(()=>validateBank(d));}
});
test('three practice blocks cover all 30 without repeating or reordering options',()=>{const blocks=practiceBlocks(bank.questions,11);assert.equal(blocks.length,3);assert.ok(blocks.every(b=>b.length===10));assert.equal(new Set(blocks.flat().map(q=>q.id)).size,30);assert.equal(blocks[1][0].order,11);assert.deepEqual(blocks[0][0].options.map(o=>o.key),['a','b','c','d']);});
test('complete30 uses the same source-ordered questions as the blocks',()=>assert.deepEqual(topicQuestions(bank.questions,11),practiceBlocks(bank.questions,11).flat()));
test('simulation filters subject, samples 30 unique signatures, leaves source order intact',()=>{for(let i=0;i<100;i++){const qs=generateExam(bank.questions,'sistemas');assert.equal(qs.length,30);assert.ok(qs.every(q=>q.course==='sistemas'));assert.equal(new Set(qs.map(signature)).size,30);assert.ok(qs.every(q=>q.options.map(o=>o.key).join('')==='abcd'));}});
test('simulation handles duplicate source questions and insufficient unique pool',()=>{const pool=bank.questions.slice(0,30);assert.equal(generateExam([...pool,pool[0]],'sistemas').length,30);assert.throws(()=>generateExam([...pool.slice(0,29),pool[0]],'sistemas'));assert.throws(()=>generateExam(bank.questions,'missing'));});
test('grading separates wrong and blank and groups actual global topic IDs',()=>{const qs=[bank.questions[0],bank.questions[1],bank.questions[30]];const r=gradeExam(qs,{[qs[0].id]:qs[0].correct,[qs[1].id]:'a'});assert.equal(r.correct,1);assert.equal(r.wrong,1);assert.equal(r.blank,1);assert.equal(r.errors,2);assert.equal(r.total,3);assert.deepEqual(r.byTopic.map(t=>t.topic),[11,12]);assert.equal(Object.hasOwn(r,'passed'),false);});
test('practice validation supports 10 and30 and rejects malformed/stale stored progress',()=>{for(const len of [10,30]){const ids=bank.questions.slice(0,len).map(q=>q.id);const p={ids,index:len-1,answers:{[ids[0]]:'a'},checked:[ids[0]],finishedAt:null};assert.equal(validPractice(p,ids,map),true);for(const change of [{index:len},{answers:{foreign:'a'}},{checked:['foreign']},{answers:[]},{ids:ids.slice(1)}])assert.equal(validPractice({...p,...change},ids,map),false);}});
test('simulation validation rejects corrupt IDs, answer keys, flags and deadline',()=>{const s=session();assert.equal(isValidSession(s,map),true);for(const change of [{ids:[...s.ids.slice(1),s.ids[1]]},{answers:{[s.ids[0]]:'z'}},{flags:['foreign']},{index:30},{deadline:NaN},{startedAt:Infinity},{answers:[]},{deadline:Number.MAX_VALUE},{finishedAt:9}])assert.equal(isValidSession({...s,...change},map),false);});
test('deadline and time formatting do not allow negative remaining time',()=>{assert.equal(remaining(10,20),0);assert.equal(remaining(2000,1000),1000);assert.equal(formatTime(1),'00:01');assert.equal(formatTime(-1),'00:00');assert.equal(formatTime(DURATION),'45:00');});
test('inherited swipe respects horizontal threshold and vertical scroll',()=>{assert.equal(swipeDirection(-44,3),1);assert.equal(swipeDirection(44,3),-1);assert.equal(swipeDirection(43,0),0);assert.equal(swipeDirection(50,80),0);});
test('production bank has complete coverage and explanations',t=>{let d;try{d=JSON.parse(readFileSync(new URL('../dist/bank.json',import.meta.url),'utf8'));}catch(e){if(e.code==='ENOENT'){t.skip('Content bank is being assembled separately');return;}throw e;}assert.equal(validateBank(d),true);assert.equal(d.courses.length,5);assert.equal(d.topics.length,50);assert.equal(d.questions.filter(q=>!q.fromClass&&!q.fromCampus&&!q.fromExtra).length,1500);});

function tema(){return {course:'sistemas',number:1,title:'Windows Server',intro:{why:'Porque sí.'},sections:[{id:'uno',title:'Uno',pages:[3],blocks:[{type:'p',text:'Texto'},{type:'table',head:['A','B'],rows:[['1','2']]}]}],questions:Object.fromEntries(bank.questions.filter(q=>q.topic===11).map(q=>[q.id,{section:'uno',reasoning:'Porque.',options:{a:'1',b:'2',c:'3',d:'4'}}]))};}
test('digital topic validation requires the topic questions argued per option',()=>{
 assert.equal(validateTema(tema(),bank).id,11);
 for(const mutate of [t=>t.number=9,t=>delete t.questions[Object.keys(t.questions)[0]],t=>t.questions.extra={},t=>Object.values(t.questions)[0].section='nada',t=>delete Object.values(t.questions)[0].options.d,t=>t.sections[0].blocks[0].type='video',t=>t.sections[0].blocks[0].text='  ',t=>t.sections[0].blocks[1].rows=[['1']],t=>t.sections.push({...t.sections[0]}),t=>t.sections[0].id='Mal Id',t=>Object.values(t.questions)[0].doubt='']){const t=tema();mutate(t);assert.throws(()=>validateTema(t,bank));}
});
test('diagram blocks are validated: closed icon list, shapes and sizes',()=>{
 const node=(icon='server',title='Pieza')=>({icon,title});
 const ok=[{type:'diagram',kind:'hub',title:'T',hub:{...node(),chips:[{icon:'key',text:'c'}]},members:[node('user')],direction:'in',arrow:'a',frame:node('building')},{type:'diagram',kind:'flow',title:'T',items:[node(),node('user')],links:['x']},{type:'diagram',kind:'layers',title:'T',items:[node(),node('user')]},{type:'diagram',kind:'compare',title:'T',columns:[{...node('check'),tone:'good',items:['a']},{...node('x'),tone:'bad',items:['b']}]}];
 for(const b of ok){const t=tema();t.sections[0].blocks.push(JSON.parse(JSON.stringify(b)));assert.equal(validateTema(t,bank).id,11);}
 const breaks=[b=>b.kind='otro',b=>delete b.title,b=>{b.items=[node()]},b=>{b.items[0].icon='icono-que-no-existe'},b=>{b.items[0].tone='rojo'},b=>{b.links=['a','b']},b=>{b.items[1].text=' '}];
 for(const m of breaks){const t=tema();const b=JSON.parse(JSON.stringify(ok[1]));m(b);t.sections[0].blocks.push(b);assert.throws(()=>validateTema(t,bank));}
 const t=tema();const h=JSON.parse(JSON.stringify(ok[0]));h.members=[];t.sections[0].blocks.push(h);assert.throws(()=>validateTema(t,bank));
 assert.ok(ICONS.server&&ICONS['server-2']);
});
test('decision trees and matrices are validated: branches, depth, axes and cells',()=>{
 const node=(icon='server',title='Pieza')=>({icon,title});
 const leaf=(l,i='check')=>({label:l,result:node(i)});
 const tree={type:'diagram',kind:'tree',title:'¿Aplica?',question:node('help-circle','¿Sector público?'),branches:[leaf('Sí'),{label:'No',tree:{question:node('help-circle','¿Proveedor?'),branches:[leaf('Sí'),leaf('No','x')]}}]};
 const matrix={type:'diagram',kind:'matrix',title:'Riesgo',rows:{label:'Probabilidad',items:['Alta','Baja']},cols:{label:'Impacto',items:['Bajo','Alto']},cells:[['warn','bad'],['good','warn']],marks:[{row:0,col:1,text:'R1'}],legend:[{tone:'bad',text:'Tratar ya'}]};
 for(const b of [tree,matrix]){const t=tema();t.sections[0].blocks.push(JSON.parse(JSON.stringify(b)));assert.equal(validateTema(t,bank).id,11);}
 const tb=[b=>{b.branches=[leaf('Sí')]},b=>{b.branches[0].tree=b.branches[1].tree},b=>{delete b.branches[0].label},b=>{b.branches[1].tree.branches[0]={label:'x',tree:{question:node(),branches:[{label:'a',tree:{question:node(),branches:[leaf('a'),leaf('b')]}},leaf('c')]}}}];
 for(const m of tb){const t=tema();const b=JSON.parse(JSON.stringify(tree));m(b);t.sections[0].blocks.push(b);assert.throws(()=>validateTema(t,bank));}
 const mb=[b=>{b.cells=[['warn','bad']]},b=>{b.cells[0][0]='rojo'},b=>{b.marks[0].row=5},b=>{b.rows.items=['Solo']},b=>{b.legend[0].tone='azul'}];
 for(const m of mb){const t=tema();const b=JSON.parse(JSON.stringify(matrix));m(b);t.sections[0].blocks.push(b);assert.throws(()=>validateTema(t,bank));}
});
test('sequence diagrams are validated: actors, messages and notes',()=>{
 const node=(icon='server',title='Pieza')=>({icon,title});
 const seq={type:'diagram',kind:'sequence',title:'HTTP',actors:[node('device-desktop','Navegador'),node('server','Servidor')],steps:[{from:0,to:1,text:'Pide la página'},{from:1,to:0,text:'Aquí la tienes',reply:true,tone:'good'},{note:'Se pinta la web',at:0}]};
 const t0=tema();t0.sections[0].blocks.push(JSON.parse(JSON.stringify(seq)));assert.equal(validateTema(t0,bank).id,11);
 const sb=[b=>{b.actors=[node()]},b=>{b.steps[0].to=0},b=>{b.steps[0].to=2},b=>{b.steps[0].text=' '},b=>{b.steps[1].tone='azul'},b=>{b.steps[2].at=5},b=>{b.steps=[{note:'a',at:0},{note:'b',at:1}]},b=>{b.steps[1].reply='sí'}];
 for(const m of sb){const t=tema();const b=JSON.parse(JSON.stringify(seq));m(b);t.sections[0].blocks.push(b);assert.throws(()=>validateTema(t,bank));}
});

test('timeline blocks need dated, titled items and groups that exist', () => {
  const ok = {type:'timeline', items:[{date:'1995', title:'A'}, {date:'1999', title:'B', text:'x'}]};
  assert.equal(validTimeline(ok), true);
  assert.equal(validTimeline({...ok, items:[{date:'1995', title:'A'}]}), false, 'al menos dos hitos');
  assert.equal(validTimeline({...ok, items:[{date:'', title:'A'}, {date:'1999', title:'B'}]}), false, 'fecha obligatoria');
  const g = {type:'timeline', groups:[{id:'ue', label:'UE'}], items:[{date:'1', title:'A', group:'ue'}, {date:'2', title:'B', group:'ue'}]};
  assert.equal(validTimeline(g), true);
  assert.equal(validTimeline({...g, items:[{date:'1', title:'A', group:'ue'}, {date:'2', title:'B', group:'es'}]}), false, 'grupo inexistente');
  assert.equal(validTimeline({...ok, items:[{date:'1', title:'A', group:'ue'}, {date:'2', title:'B'}]}), false, 'grupo sin leyenda');
});
