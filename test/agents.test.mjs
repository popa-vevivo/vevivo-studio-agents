import assert from 'node:assert/strict';
import test from 'node:test';
import {createIntake,estimateProject} from '../src/intake.mjs';
import {describeLead,makeLeadDigest,normalizeSource,prepareLeads} from '../src/leads.mjs';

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

test('Early pricing and format questions do not become client requirements',()=>{
 const intake=createIntake({days:{landing:7}});
 const start=intake.send(intake.start(),'Сколько стоит лендинг?');
 assert.match(start.reply,/лендинг — от 400[\s\u00a0]000/);
 assert.equal(start.details.goal,'');
 const draft=intake.send(start,'Нужен сайт');
 const compare=intake.send(draft,'Чем отличаются лендинг и сайт-визитка?');
 assert.match(compare.reply,/одному предложению/);
 assert.equal(compare.details.kind,'');
 const choice=intake.send(compare,'Не лендинг, а сайт-визитка');
 assert.equal(choice.details.kind,'visit');
});

test('One detailed message can complete a brief and corrections change the estimate',()=>{
 const intake=createIntake();
 const completed=intake.send(intake.start(),'Нужен лендинг для кофейни: меню и форма заявки; бюджет до 600 000 сум; нужно до 15 января');
 assert.equal(completed.ready,true);
 assert.equal(completed.details.budget,'до 600 000 сум');
 assert.equal(completed.details.deadline,'до 15 января');
 assert.equal(completed.estimate.total,480000);
 const updated=intake.send(completed,'Уберите форму заявки');
 assert.match(updated.reply,/Обновил бриф/);
 assert.equal(updated.estimate.total,400000);
 const newFormat=intake.send(updated,'Вместо лендинга нужен многостраничный сайт');
 assert.equal(newFormat.details.kind,'multi');
 assert.equal(newFormat.details.stage,'pages');
 assert.equal(newFormat.estimate,null);
});

test('Missing details, a page range and an estimate question keep their own meanings',()=>{
 const intake=createIntake({days:{multi:14}});
 let draft=intake.send(intake.start(),'Нужен многостраничный сайт');
 draft=intake.send(draft,'5–7 страниц');
 assert.equal(draft.details.stage,'pages');
 assert.match(draft.reply,/укажи одно число/);
 draft=intake.send(draft,'шесть');
 assert.equal(draft.details.pages,6);
 draft=intake.send(draft,'Пока не знаю');
 assert.equal(draft.details.stage,'scope');
 draft=intake.send(draft,'Меню, отзывы и контакты');
 assert.equal(draft.details.stage,'deadline');
 const timing=intake.send(draft,'Как долго это делается?');
 assert.match(timing.reply,/14 дн/);
 assert.equal(timing.details.deadline,'');
});

test('A feature question is optional, and asking for a person creates a handoff',()=>{
 const intake=createIntake();
 const start=intake.send(intake.start(),'Нужен лендинг');
 const question=intake.send(start,'Можно добавить форму заявки?');
 assert.equal(question.details.stage,'scope');
 assert.equal(question.details.options.forms,undefined);
 const scope=intake.send(question,'Добавьте портфолио и контакты');
 assert.equal(scope.details.kind,'landing');
 assert.equal(scope.details.stage,'deadline');
 const required=intake.send(scope,'Онлайн-оплата и личный кабинет');
 assert.equal(required.details.assessment,true);
 const handoff=intake.send(required,'Можно с менеджером?');
 assert.equal(handoff.details.needsHuman,true);
 assert.match(handoff.reply,/специалистом/);
 assert.equal(intake.send(handoff,'Без срока').ready,true);
});

test('Lead preparation keeps actual client orders and identifies their different needs',()=>{
 const now=new Date('2026-12-27T10:00:00Z');
 const base={published:'2026-12-27',reply:'Расскажите об объёме.'};
 const prepared=prepareLeads([
  {...base,url:'https://t.me/s/example/100',title:'Доработка сайта: сломана форма',summary:'Срочно починить форму. Бюджет 120 000 сум.'},
  {...base,url:'https://t.me/example/100',title:'Тот же заказ',summary:'Та же публикация.'},
  {...base,url:'https://example.com/jobs/landing',title:'Нужен лендинг',summary:'Небольшой лендинг для пекарни.'},
  {...base,url:'https://example.com/jobs/shop',title:'Нужен интернет-магазин',summary:'Нужны корзина и оплата.'},
  {...base,url:'https://example.com/jobs/work',title:'Ищем разработчика в штат',summary:'Постоянная работа.'},
  {...base,url:'https://example.com/jobs/promotion',title:'Сделаю сайт под ключ',summary:'Предлагаю лендинги.'}
 ],{now});
 assert.equal(prepared.length,3);
 assert.equal(prepared[0].url,'https://t.me/example/100');
 const leadTypes=prepared.map(lead=>describeLead(lead));
 assert.deepEqual(leadTypes.map(lead=>lead.kind),['edit','landing','shop']);
 assert.equal(leadTypes[0].budget,'120 000 сум');
 assert.equal(leadTypes[0].urgent,true);
 assert.match(makeLeadDigest(prepared),/^Новые заказы\n\nДоработка сайта/);
});

test('Short yes/no answers follow the last concrete question',()=>{
 const assistant=createIntake();
 let draft=assistant.send(assistant.start(),'Лендинг для студии');
 draft=assistant.send(draft,'Можно добавить форму заявки?');
 assert.equal(draft.details.pending,'forms');
 assert.equal(draft.details.options.forms,undefined);
 draft=assistant.send(draft,'Да');
 assert.equal(draft.details.options.forms,true);
 assert.equal(draft.details.stage,'deadline');
 draft=assistant.send(draft,'Нет');
 assert.equal(draft.ready,true);
 assert.equal(draft.estimate.total,480000);
 let noExtras=assistant.send(assistant.start(),'Лендинг для студии');
 noExtras=assistant.send(noExtras,'нет');
 assert.equal(noExtras.details.scope,'Без дополнительных функций');
 assert.equal(assistant.send(noExtras,'Срок: до пятницы').details.deadline,'до пятницы');
});

test('Quantities in the scope are distinct from dates, and a shop requires a specialist estimate',()=>{
 const assistant=createIntake();
 const shop=assistant.send(assistant.start(),'Нужен интернет-магазин с онлайн-оплатой');
 assert.equal(shop.details.kind,'multi');
 assert.equal(shop.details.stage,'pages');
 let brief=assistant.send(assistant.start(),'Лендинг для кафе');
 brief=assistant.send(brief,'5 товаров, меню на русском и узбекском');
 assert.equal(brief.details.deadline,'');
 assert.equal(brief.details.options.lang,true);
 assert.equal(brief.details.stage,'deadline');
 assert.equal(assistant.send(brief,'15 января').estimate.total,500000);
});
