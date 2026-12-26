import {buildIndex} from './search.js';
const $ = id => document.getElementById(id);
let search, active, sample;
function showError(message='') {
  $('error').textContent = message;
  $('error').hidden = !message;
}
function select(hit) {
  active = hit;
  for (const node of $('list').children) node.setAttribute('aria-pressed',String(node.dataset.key === hit?.id));
  $('title').textContent = hit?.title || 'Insufficient evidence';
  $('body').textContent = hit?.body || 'Try a more specific symptom, change the service filter or load additional records.';
  $('ref').textContent = hit?.id || '';
  document.querySelector('.extract .line').hidden = !hit;
  $('terms').hidden = !hit;
  $('terms').replaceChildren();
  for (const term of hit?.matches || []) {
    const tag = document.createElement('span');
    tag.textContent = term;
    $('terms').append(tag);
  }
  $('copy').hidden = !hit;
  $('copy').textContent = 'Copy with source ID';
  $('text').hidden = true;
}
function run() {
  if (!search) return;
  showError();
  let evidence=[];
  try { evidence=search($('query').value,{service:$('service').value || undefined}).evidence; }
  catch (err) { showError(err.message); }
  $('count').textContent = evidence.length + ' found';
  $('list').replaceChildren();
  for (const hit of evidence) {
    const button=document.createElement('button'), ref=document.createElement('small');
    ref.textContent=hit.id + ' / ' + hit.service;
    button.dataset.key=hit.id;
    button.append(ref,hit.title);
    button.addEventListener('click',()=>select(hit));
    $('list').append(button);
  }
  select(evidence[0]);
}
function load(rows, isSample) {
  const next = buildIndex(rows);
  const services = [...new Set(rows.map(row=>row.service.trim()))].sort();
  search=next;
  $('service').replaceChildren(new Option('All services',''),...services.map(s=>new Option(s,s)));
  $('source').textContent=(isSample?'Sample data':'Local file')+' · '+rows.length+' records · '+services.length+' services';
  $('restore').hidden=isSample || !sample;
  $('results').hidden=false;
  $('results').setAttribute('aria-busy','false');
  run();
}
document.querySelector('form').onsubmit=event=>{event.preventDefault();run();};
$('service').onchange=run;
for (const b of document.querySelectorAll('[data-query]')) b.onclick=()=>{
  $('query').value=b.dataset.query;
  $('service').value='';
  run();
};
$('load').onclick=()=>$('file').click();
$('restore').onclick=()=>load(sample,true);
$('file').onchange=async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if (!file) return;
  try {
    if (file.size>5_000_000) throw new Error('File exceeds 5 MB.');
    load(JSON.parse(await file.text()),false);
  } catch (err) {
    showError((err instanceof SyntaxError ? 'Invalid JSON.' : err.message)+' The current index is unchanged.');
  }
};
$('copy').onclick=async()=>{
  const quote='['+active.id+'] '+active.title+'\n'+active.body;
  try { await navigator.clipboard.writeText(quote); $('copy').textContent='Copied'; }
  catch { $('text').hidden=false;$('text').value=quote;$('text').select(); }
};
try {
  sample=await (await fetch('./records.json')).json();
  if (!search) load(sample,true);
  else $('restore').hidden=false;
} catch {
  if (!search) {
    $('results').setAttribute('aria-busy','false');
    $('results').hidden=true;
    $('source').textContent='No records loaded';
    showError('Unable to load sample records. Open a JSON file or serve this folder over HTTP.');
  }
}
