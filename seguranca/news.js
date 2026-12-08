'use strict';
const $=id=>document.getElementById(id);
let items=[], note='';
function render(){
 const q=$('query').value.toLowerCase().trim(), s=$('source').value,c=$('category').value;
 const found=items.filter(x=>(!s||x.source===s)&&(!c||x.category===c)&&[x.title,x.summary,x.source].join(' ').toLowerCase().includes(q));
 $('news').replaceChildren();
 for(const x of found){
  let url;try{url=new URL(x.url);if(url.protocol!=='https:')continue;}catch{continue;}
  const a=document.createElement('article'),m=document.createElement('div'),h=document.createElement('h3'),link=document.createElement('a'),p=document.createElement('p');
  m.className='meta';m.textContent=[x.source,x.category,x.date?new Date(x.date).toLocaleDateString('pt-BR',{timeZone:'UTC'}):'Sem data'].join(' · ');
  link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=x.title;h.append(link);p.textContent=x.summary;a.append(m,h,p);$('news').append(a);
 }
 $('status').textContent=found.length+' publicações. '+note;
}
for(const id of ['query','source','category'])$(id).addEventListener('input',render);
fetch('news.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
 items=d.items;note=(d.updated?'Atualizado: '+new Date(d.updated).toLocaleString('pt-BR')+'. ':'')+(d.failed.length?'Fontes indisponíveis: '+d.failed.join(', ')+'.':'');
 for(const field of ['source','category'])for(const v of [...new Set(items.map(x=>x[field]))].sort()){const o=document.createElement('option');o.value=v;o.textContent=v;$(field).append(o);}render();
}).catch(()=>{$('status').textContent='Não foi possível carregar as publicações.'});
