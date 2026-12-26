import assert from 'node:assert/strict';
import test from 'node:test';
import {createIntake,estimateProject} from '../src/intake.mjs';
import {makeLeadDigest,normalizeSource,prepareLeads} from '../src/leads.mjs';

test('Russian intake resumes from a serialized state and uses the price list',()=>{
 const intake=createIntake();
 const start=intake.send(intake.start(),'Нужен лендинг для кофейни');
 assert.match(start.reply,/Какие разделы/);
 const transferred=JSON.parse(JSON.stringify(start));
 const scope=intake.send(transferred,'Меню и форма заявки');
 assert.equal(start.details.stage,'scope');
 assert.equal(scope.details.stage,'deadline');
 const complete=intake.send(scope,'Без срока');
 assert.equal(complete.ready,true);
 assert.equal(complete.estimate.total,480000);
 assert.deepEqual(complete.estimate.items.map(item=>item.key),['landing','forms']);
 const extra=intake.send(complete,'Добавьте адрес');
 assert.deepEqual(extra.details.additional,['Добавьте адрес']);
 const restart=intake.send(extra,'Новый проект');
 assert.equal(restart.details.stage,'goal');
 assert.equal(restart.estimate,null);
});

test('English and Uzbek intake detect scope and validate page counts',()=>{
 const en=createIntake({locale:'en-GB'});
 const start=en.send(en.start(),'multi-page website');
 assert.equal(start.details.kind,'multi');
 assert.equal(en.send(start,'101').details.stage,'pages');
 const scope=en.send(en.send(start,'4 pages'),'No extras');
 assert.equal(en.send(scope,'No deadline').estimate.total,790000);
 const uz=createIntake({locale:'uz'});
 assert.equal(uz.send(uz.start(),'Ko‘p sahifali sayt kerak').details.kind,'multi');
});

test('Explicit exclusions override the earlier scope and unknown prices are rejected',()=>{
 const intake=createIntake();
 let state=intake.send(intake.start(),'Нужен лендинг, нужна форма заявки');
 state=intake.send(state,'Меню, без формы заявки');
 state=intake.send(state,'Две недели');
 assert.equal(state.estimate.total,400000);
 assert.equal(estimateProject({kind:'landing',pages:2}),null);
 assert.equal(estimateProject({kind:'landing',pages:1},{}),null);
});

test('Lead intake rejects duplicates, invalid URLs, and dates beyond the window',()=>{
 const now=new Date('2026-12-27T10:00:00Z');
 const base={url:'https://example.com/jobs/one?ref=app',published:'2026-12-27',title:'Лендинг',summary:'Кофейня',reply:'Обсудим проект.'};
 const leads=prepareLeads([base,
  {...base,url:'https://example.com/jobs/one#post'},
  {...base,url:'https://example.com/jobs/old',published:'2026-12-19'},
  {...base,url:'https://example.com/jobs/future',published:'2026-12-28'},
  {...base,url:'https://localhost.local/jobs/one'},
  {...base,url:'https://example.com/'}
 ],{now});
 assert.deepEqual(leads,[{...base,url:'https://example.com/jobs/one'}]);
 assert.deepEqual(prepareLeads([base],{now,seenUrls:[leads[0].url]}),[]);
 assert.equal(normalizeSource('javascript:alert(1)'),null);
 assert.match(makeLeadDigest(leads),/Отклик: Обсудим проект\./);
 assert.equal(makeLeadDigest([]),'');
});

test('Input limits keep messages and lead batches bounded',()=>{
 const intake=createIntake();
 assert.throws(()=>intake.send(intake.start(),' '.repeat(20)),RangeError);
 assert.throws(()=>prepareLeads(Array(9).fill({})),RangeError);
});
