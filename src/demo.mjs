import {createIntake} from './intake.mjs';
import {prepareLeads} from './leads.mjs';

const intake = createIntake({locale: 'en'});
let conversation = intake.start();

console.log('Client intake');
for (const message of [
  'I need a landing page for a coffee shop.',
  'A menu and a contact form.',
  'No deadline.',
]) {
  conversation = intake.send(conversation, message);
  console.log('Client:', message);
  console.log('Assistant:', conversation.reply);
}

const example = {
  url: 'https://example.com/orders/coffee-website',
  published: new Date().toISOString().slice(0, 10),
  title: 'Landing page for a coffee shop',
  summary: 'A small website with a menu and contact information.',
  reply: 'I can build the landing page. Who will update the menu and prices?',
};
const candidates = [example, {...example, url: example.url + '?utm_source=demo'}];
const leads = prepareLeads(candidates);

console.log(`\nLead preparation: ${candidates.length} URLs → ${leads.length} unique listing`);
for (const {title, url, reply} of leads) {
  console.log(title);
  console.log(url);
  console.log('Draft reply:', reply);
}
