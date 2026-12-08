'use strict';
const $=id=>document.getElementById(id);
let items=[], note='', loading=null, ready=false;
function render(){
 const q=$('query').value.toLowerCase().trim(), s=$('source').value,c=$('category').value;
 const found=items.filter(x=>(!s||x.source===s)&&(!c||x.category===c)&&(!q||[x.title,x.summary,x.source].join(' ').toLowerCase().includes(q)));
 $('news').replaceChildren();
 for(const x of found){
  let url;try{url=new URL(x.url);if(url.protocol!=='https:')continue;}catch{continue;}
  const a=document.createElement('article'),m=document.createElement('div'),h=document.createElement('h3'),link=document.createElement('a'),p=document.createElement('p');
  m.className='meta';m.textContent=[x.source,x.category,x.date?new Date(x.date).toLocaleDateString('pt-BR',{timeZone:'UTC'}):'Sem data'].join(' · ');
  link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=x.title;h.append(link);p.textContent=x.summary;a.append(m,h,p);$('news').append(a);
 }
 $('status').textContent=(found.length ? found.length+' publicações. ' : 'Nenhuma publicação encontrada. ')+note;
}
$('filters').addEventListener('submit',e=>{e.preventDefault();if(ready)render();else load();});
for(const id of ['source','category'])$(id).addEventListener('change',()=>{if(ready)render();else load();});
function load(){if(loading)return loading;$('status').textContent='Carregando publicações…';loading=fetch('news.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{
 if(!Array.isArray(d.items))throw Error('Invalid data');
 items=d.items;ready=items.length>0;note=(d.updated?'Atualizado: '+new Date(d.updated).toLocaleString('pt-BR')+'. ':'')+(d.failed.length?'Fontes indisponíveis: '+d.failed.join(', ')+'.':'');
 render();
}).catch(()=>{$('status').textContent='Não foi possível carregar as publicações. Clique em Pesquisar para tentar novamente.';}).finally(()=>{loading=null;});return loading;}
load();
