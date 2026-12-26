// Conversational intake extracted from the Vevivo Studio workflow.
const optionsByService={
 visit:['lang','forms','cms','hosting'],
 landing:['lang','forms','hosting'],
 multi:['lang','forms','cms','hosting'],
 edit:['lang','forms','cms']
};

export const examplePrices=Object.freeze({
 visit:300000,landing:400000,multi:650000,edit:90000,
 page:70000,forms:80000,lang:100000,cms:150000,hosting:70000
});

function newDraft(){
 return {goal:'',kind:'',pages:1,scope:'',deadline:'',additional:[],stage:'goal'};
}

const trainingPhrases={
 visit:['сайт визитка портфолио','визитка для специалиста','profile portfolio brochure personal website','portfolio vizitka shaxsiy sayt'],
 landing:['лендинг одностраничник промостраница','посадочная страница одного продукта','landing page one page promotion','lending bir sahifali reklama sayti'],
 multi:['многостраничник многостраничный корпоративный каталог','корпоративный сайт с разделами','multipage corporate catalog website several pages multi page','kop sahifali korporativ katalog sayti'],
 edit:['правки изменить исправить редизайн доработать существующий','обновить старый сайт поправить кнопку','fix update redesign repair existing site','mavjud saytni tuzatish tahrirlash yangilash']
};
const genericSiteWords=new Set(['сайт','сайта','сайты','site','sites','website','websites','sayt','sayti','saytni']);
function wordsIn(value){
 return (value.toLowerCase().normalize('NFKD').replace(/\p{M}|[’‘ʻʼ']/gu,'').match(/[\p{L}\p{N}]+/gu)||[]).filter(word=>word.length>=3&&!genericSiteWords.has(word));
}
function textFeatures(value){
 return new Set(wordsIn(value).flatMap(word=>word.length<5?[word]:[word,word.slice(0,5)]));
}
const serviceFeatures=Object.fromEntries(Object.entries(trainingPhrases).map(([kind,examples])=>[kind,textFeatures(examples.join(' '))]));
function classifyService(text,kinds){
 const words=textFeatures(text);
 const scores=kinds.map(kind=>[kind,[...words].filter(word=>
  serviceFeatures[kind].has(word)&&Object.values(serviceFeatures).filter(features=>features.has(word)).length===1
 ).length]).sort((a,b)=>b[1]-a[1]);
 return scores[0]?.[1]&&scores[0][1]!==scores[1]?.[1]?scores[0][0]:'';
}
const messages={
 ru:{
  kinds:{visit:'сайт-визитка',landing:'лендинг',multi:'многостраничный сайт',edit:'правки существующего сайта'},
  none:'Все форматы сейчас недоступны. Свяжитесь со студией через раздел контактов.',
  choose:'Какой формат вам нужен? Напишите один из вариантов:',
  pages:'Сколько страниц нужно? Напишите число от 2 до 100.',
  scope:'Какие разделы и функции нужны? Например, меню, контакты и форма заявки. Если дополнительных функций нет, так и напишите.',
  deadline:'К какому сроку нужен проект? Если конкретного срока нет, напишите «без срока».',
  ready:'Бриф собран. Специалист подтвердит сумму и срок. Можно добавить детали следующим сообщением.',
  extra:'Дополнение к ТЗ сохранено.',restart:'Новый проект',goal:'Расскажите, для чего нужен сайт и какой формат вы хотите.'
 },
 en:{
  kinds:{visit:'portfolio site',landing:'landing page',multi:'multi-page website',edit:'changes to an existing site'},
  none:'Website services are currently unavailable. Please use the studio contact page.',
  choose:'Which kind of site do you need? Choose one:',
  pages:'How many pages do you need? Enter a number from 2 to 100.',
  scope:'Which sections and features do you need? For example, menu, contacts and an enquiry form. Say “no extras” if nothing else is needed.',
  deadline:'When do you need the site? You can say “no deadline”.',
  ready:'Your brief is ready. A team member will confirm the total and timing. You can send further details here.',
  extra:'Your additional details are saved.',restart:'New project',goal:'Tell us what the site is for and what type of site you need.'
 },
 uz:{
  kinds:{visit:'vizitka sayti',landing:'lending',multi:'ko‘p sahifali sayt',edit:'mavjud saytni tahrirlash'},
  none:'Xizmatlar vaqtincha mavjud emas. Aloqa bo‘limi orqali studiyaga yozing.',
  choose:'Sizga qanday sayt kerak? Variantlardan birini yozing:',
  pages:'Nechta sahifa kerak? 2 dan 100 gacha son yozing.',
  scope:'Qaysi bo‘lim va funksiyalar kerak? Masalan, menyu, aloqa va ariza shakli. Qo‘shimcha kerak bo‘lmasa, shuni yozing.',
  deadline:'Sayt qachon kerak? Aniq sana bo‘lmasa, “muddat yo‘q” deb yozing.',
  ready:'Texnik topshiriq tayyor. Yakuniy narx va muddatni mutaxassis tasdiqlaydi. Qo‘shimcha ma’lumot yuborishingiz mumkin.',
  extra:'Qo‘shimcha ma’lumot saqlandi.',restart:'Yangi loyiha',goal:'Sayt nima uchun kerakligini va kerakli formatni yozing.'
 }
};
const optionPatterns={
 lang:/многоязыч|второ[йм] язык|дополнительн\S* язык|multilingual|second language|additional language|ikki til|qo.s(h)?imcha til/i,
 forms:/форм[ауые] заяв|форм[ауые] обратн|форма обратной связи|contact form|enquiry form|booking form|ariza shakli|bog.lanish shakli/i,
 cms:/админк|управлени\S* контент|\bcms\b|admin panel|boshqaruv paneli/i,
 hosting:/хостинг|\bhosting\b|\bxosting\b/i
};
function advanceDraft(previous,message,locale,config){
 const prompts=messages[locale];
 const kinds=Object.keys(trainingPhrases).filter(kind=>!config.disabledServices.includes(kind));
 const initial=newDraft();
 let details=previous?.details?{...previous.details}:initial;
 if(!kinds.length)return {details,reply:prompts.none};
 const answer=message.trim().toLowerCase();
 if(answer===prompts.restart.toLowerCase())return {details:initial,reply:prompts.goal};
 switch(details.stage){
  case 'goal':
   details.goal=message;
   details.kind=classifyService(message,kinds);
   details.stage=details.kind?(details.kind==='multi'?'pages':'scope'):'kind';
   break;
  case 'kind':{
   details.kind=classifyService(message,kinds);
   if(details.kind)details.stage=details.kind==='multi'?'pages':'scope';
   break;
  }
  case 'pages':{
   const match=message.match(/^\s*(\d{1,3})(?:\s+[^\d]+)?\s*$/u);
   const count=Number(match?.[1]);
   if(Number.isInteger(count)&&count>=2&&count<=100){details.pages=count;details.stage='scope';}
   break;
  }
  case 'scope':
   details.scope=message;details.stage='deadline';
   break;
  case 'deadline':
   details.deadline=message.slice(0,100);details.stage='ready';
   break;
  case 'ready':
   details.additional=[...details.additional,message].slice(-3);
   return {details,reply:prompts.extra};
 }
 const reply=details.stage==='kind'?prompts.choose+' '+kinds.map(kind=>prompts.kinds[kind]).join(', ')+'.':prompts[details.stage];
 return {details,reply};
}
function optionMention(description,pattern){
 const match=pattern.exec(description);
 if(!match)return null;
 const before=description.slice(0,match.index).split(/[.,;!?]/).at(-1);
 const after=description.slice(match.index+match[0].length).split(/[.,;!?]/)[0];
 return !/(?:без|не нужны?|не нужна|не нужен|no|without|don't need)(?:\s+[^\s]+){0,2}\s*$/iu.test(before)&&
  !/^\s*(?:не нужны?|не нужна|не нужен|isn't needed|kerak emas|yo[‘'ʻ]?q)/iu.test(after);
}

function estimateOptions(details,config){
 return (optionsByService[details.kind]||[]).filter(option=>{
  if(config.disabledExtras.includes(option))return false;
  const pattern=optionPatterns[option];
  return optionMention(details.scope,pattern)??optionMention(details.goal,pattern)??false;
 });
}

export function estimateProject(details,prices=examplePrices,options=[]){
 if(!Object.hasOwn(optionsByService,details.kind)||!Array.isArray(options))return null;
 const singlePage=details.kind!=='multi';
 const min=singlePage?1:2,max=singlePage?1:100;
 if(!Number.isInteger(details.pages)||details.pages<min||details.pages>max)return null;
 const extras=[...new Set(options)];
 if(extras.some(option=>!optionsByService[details.kind].includes(option)))return null;
 const count=details.pages-min;
 const items=[{key:details.kind,amount:prices[details.kind]}];
 if(count)items.push({key:'page',amount:count*prices.page});
 for(const option of extras)items.push({key:option,amount:prices[option]});
 if(items.some(item=>!Number.isSafeInteger(item.amount)||item.amount<0))return null;
 const total=items.reduce((sum,item)=>sum+item.amount,0);
 return Number.isSafeInteger(total)?{currency:'UZS',total,items}:null;
}

export function createIntake({locale='ru',prices=examplePrices,disabledServices=[],disabledExtras=[]}={}){
 const language=String(locale).split('-')[0].toLowerCase();
 const activeLocale=Object.hasOwn(messages,language)?language:'ru';
 const config={disabledServices:[...disabledServices],disabledExtras:[...disabledExtras]};
 const priceList={...prices};

 return {
  start:()=>({details:newDraft(),reply:messages[activeLocale].goal,estimate:null}),
  send(previous,text){
   if(typeof text!=='string'||!text.trim()||text.length>1600)throw new RangeError('Enter a message of up to 1600 characters');
   const {details,reply}=advanceDraft(previous,text.trim(),activeLocale,config);
   const ready=details.stage==='ready';
   const estimate=ready?estimateProject(details,priceList,estimateOptions(details,config)):null;
   return {details,reply,estimate,ready};
  }
 };
}
