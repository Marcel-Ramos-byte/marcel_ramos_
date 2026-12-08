'use strict';
const $=id=>document.getElementById(id);
const domains={"Daily Launch":["dailylaunch.org"],"PortSwigger":["portswigger.net"],"Project Zero":["projectzero.google","googleprojectzero.blogspot.com"],"Trail of Bits":["blog.trailofbits.com"],"Kali Linux":["www.kali.org"],"watchTowr Labs":["labs.watchtowr.com"],"Assetnote / Searchlight Cyber":["www.slcyber.io"]};
function safeLink(x){try{const u=new URL(x.url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&Object.hasOwn(domains,x.source)&&domains[x.source].includes(u.hostname)?u:null;}catch{return null;}}
let items=[], note='', loading=null, ready=false, allDays=true;
function dayOf(value){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(value);const get=t=>parts.find(p=>p.type===t).value;return get('year')+'-'+get('month')+'-'+get('day');}
const today=()=>dayOf(new Date());
$('day').value=today();
let month=today().slice(0,7);
function calendar(){
 const [y,m]=month.split('-').map(Number), first=new Date(Date.UTC(y,m-1,1)), count=new Date(Date.UTC(y,m,0)).getUTCDate();
 $('monthLabel').textContent=first.toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'});
 $('monthNext').disabled=month>=today().slice(0,7);
 const days=new Map();for(const x of items){const d=x.day||(x.date?dayOf(new Date(x.date)):'');days.set(d,(days.get(d)||0)+1);}
 const grid=$('calendarGrid');grid.replaceChildren();
 for(const name of ['D','S','T','Q','Q','S','S']){const e=document.createElement('span');e.textContent=name;grid.append(e);}
 for(let i=0;i<first.getUTCDay();i++)grid.append(document.createElement('span'));
 for(let i=1;i<=count;i++){const d=month+'-'+String(i).padStart(2,'0'),b=document.createElement('button'),n=days.get(d)||0;b.type='button';b.textContent=i;b.disabled=d>today();b.setAttribute('aria-label',d.split('-').reverse().join('/')+' — '+n+' publicações');b.setAttribute('aria-pressed',String(!allDays&&d===$('day').value));if(n)b.classList.add('has-news');b.onclick=()=>{$('day').value=d;allDays=false;toggleCalendar(false);render();};grid.append(b);}
}
function toggleCalendar(open){$('calendarPanel').hidden=!open;$('calendarToggle').setAttribute('aria-expanded',String(open));if(open){month=$('day').value.slice(0,7);calendar();}}
$('calendarToggle').onclick=()=>toggleCalendar($('calendarPanel').hidden);
function moveMonth(delta){const [y,m]=month.split('-').map(Number);month=new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);calendar();}
$('monthPrev').onclick=()=>moveMonth(-1);
$('monthNext').onclick=()=>moveMonth(1);
$('calendarPanel').addEventListener('keydown',e=>{if(e.key==='Escape'){toggleCalendar(false);$('calendarToggle').focus();}});
function changeDay(delta){const d=new Date(($('day').value||today())+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);$('day').value=d.toISOString().slice(0,10);allDays=false;render();}
$('prev').onclick=()=>changeDay(-1);
$('next').onclick=()=>changeDay(1);
$('today').onclick=()=>{$('day').value=today();allDays=false;render();};
$('day').onchange=()=>{allDays=false;render();};
$('allDays').onclick=()=>{allDays=true;render();};
function render(){
 $('calendarToggle').textContent=$('day').value.split('-').reverse().join('/');
 if(!$('calendarPanel').hidden)calendar();
 $('allDays').setAttribute('aria-pressed',String(allDays));
 $('today').setAttribute('aria-pressed',String(!allDays&&$('day').value===today()));
 $('next').disabled=$('day').value>=today();
 if(!ready)return;
 const q=$('query').value.toLowerCase().trim(), s=$('source').value,c=$('category').value;
 const found=items.filter(x=>(allDays||(x.day||(x.date?dayOf(new Date(x.date)):''))===$('day').value)&&(!s||x.source===s)&&(!c||x.category===c)&&(!q||[x.title,x.summary,x.source].join(' ').toLowerCase().includes(q)));
 $('news').replaceChildren();
 for(const x of found){
  const url=safeLink(x);if(!url)continue;
  const a=document.createElement('article'),m=document.createElement('div'),h=document.createElement('h3'),link=document.createElement('a'),p=document.createElement('p');
  m.className='meta';m.textContent=[x.source,x.category,x.date?new Date(x.date).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem data'].join(' · ');
  link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=x.title;link.title='Destino: '+url.hostname;h.append(link);p.textContent=x.summary;const dest=document.createElement('div');dest.className='meta';dest.textContent='Destino: '+url.hostname;a.append(m,h,p,dest);$('news').append(a);
 }
 $('status').textContent=(found.length ? found.length+' publicações. ' : (allDays?'Nenhuma publicação encontrada. ':'Nenhuma publicação nesta data. Selecione Todo o histórico para consultar outros dias. '))+(' Total no histórico: '+items.length+'. '+(allDays?'Pesquisa em todas as datas. ':'Pesquisa na data selecionada. '))+note;
}
$('filters').addEventListener('submit',e=>{e.preventDefault();if(ready&&items.length)render();else load();});
for(const id of ['source','category'])$(id).addEventListener('change',()=>{if(ready)render();else load();});
function load(){if(loading)return loading;$('status').textContent='Carregando publicações…';loading=fetch('news.json?v=6',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
 if(!Array.isArray(d.items)||!d.items.length)throw Error('Invalid data');
 items=d.items.filter(x=>safeLink(x));ready=true;note=(d.updated?'Atualizado: '+new Date(d.updated).toLocaleString('pt-BR')+'. ':'')+(d.failed.length?'Fontes indisponíveis: '+d.failed.join(', ')+'.':'');
 render();
}).catch(()=>{$('status').textContent='Não foi possível carregar as publicações. Clique em Pesquisar para tentar novamente.';}).finally(()=>{loading=null;});return loading;}
load();
