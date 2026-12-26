import {createIntake} from './intake.mjs';
import {makeLeadDigest,prepareLeads} from './leads.mjs';

console.log('Помощник по заявкам');
const intake=createIntake();
let turn=intake.start();
for(const text of ['Нужен лендинг для кофейни','Меню и форма заявки','Без срока']){
 turn=intake.send(turn,text);
 console.log('Клиент:',text);
 console.log('Помощник:',turn.reply);
}
console.log('Пример сметы:',new Intl.NumberFormat('ru-RU').format(turn.estimate.total),turn.estimate.currency);

const example={
 url:'https://example.com/orders/coffee-website',
 published:new Date().toISOString().slice(0,10),
 title:'Пример заказа на сайт кофейни',
 summary:'Лендинг с меню и контактами.',
 reply:'Могу сделать лендинг с меню. Подскажите, кто будет обновлять цены?'
};
const leads=prepareLeads([example,{...example,url:example.url+'?utm_source=demo'}]);
console.log('\nДемонстрационная подборка');
console.log(makeLeadDigest(leads));
