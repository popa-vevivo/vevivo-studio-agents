// Normalize verified source links before handing a lead digest to the studio.
export function normalizeSource(value){
 if(typeof value!=='string')return null;
 try{
  const url=new URL(value);
  const publicDomain=/^[a-z][a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)&&!/\.(?:local|internal)$/i.test(url.hostname);
  if(url.protocol!=='https:'||!publicDomain||url.username||url.password||url.port||url.pathname==='/'||url.href.length>650)return null;
  url.hash='';
  for(const key of [...url.searchParams.keys()]){
   if(/^utm_|^(?:gclid|fbclid|ref)$/i.test(key))url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
 }catch{return null;}
}

function boundedText(value,limit){
 return typeof value==='string'?value.trim().slice(0,limit):'';
}

export function prepareLeads(candidates,{seenUrls=[],now=new Date()}={}){
 if(!Array.isArray(candidates)||candidates.length>8)throw new RangeError('Send at most eight candidates per batch');
 const latest=now.toISOString().slice(0,10);
 const earliest=new Date(now.getTime()-7*86400000).toISOString().slice(0,10);
 const seen=new Set([...seenUrls].map(normalizeSource).filter(Boolean));
 const leads=[];

 for(const candidate of candidates){
  const url=normalizeSource(candidate?.url);
  const published=boundedText(candidate?.published,20);
  const title=boundedText(candidate?.title,160);
  const summary=boundedText(candidate?.summary,470);
  const reply=boundedText(candidate?.reply,750);
  if(!url||seen.has(url)||!title||!summary||!reply)continue;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(published)||published<earliest||published>latest)continue;
  const date=new Date(published);
  if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==published)continue;
  leads.push({url,published,title,summary,reply});
  seen.add(url);
 }

 return leads;
}

export function makeLeadDigest(leads){
 if(!leads.length)return '';
 return 'Новые заказы\n\n'+leads.slice(0,3).map(({title,url,reply})=>title+'\n'+url+'\nОтклик: '+reply.slice(0,420)).join('\n\n');
}
