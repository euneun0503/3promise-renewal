/* GEO editorial planner. Only explicit page metadata is published; target phrases stay private. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GEOCore=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const arr=x=>Array.isArray(x)?x:[];
const visible=x=>arr(x).filter(x=>x&&x.visible===true);
const str=(x,n=200)=>String(x??'').trim().slice(0,n);
const norm=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu,'');
const plain=x=>String(x??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim();
const keyOK=k=>/^(home|section:[a-zA-Z0-9_-]+|(?:page|board|post):[a-zA-Z0-9_-]+)$/.test(k);
const defaults=[
 ['후불제 상조','후불제 상조란 무엇인가요?','home'],
 ['후불제 상조 추천','후불제 상조를 선택할 때 무엇을 확인해야 하나요?','section:promise'],
 ['후불제 상조 비용','후불제 상조 상품별 비용과 추가 비용은 얼마인가요?','section:products'],
 ['가입비 없는 상조','가입비와 선납금 없이 장례를 치를 수 있나요?','section:faq'],
 ['장례 절차','가족이 사망하면 가장 먼저 무엇을 해야 하나요?','section:process'],
 ['가족장 비용','가족장 상품의 가격과 구성은 무엇인가요?','section:products'],
 ['기업 장례복지','임직원 장례 지원 서비스는 어떻게 이용하나요?','page:corporate'],
 ['장지 서비스','봉안당과 수목장은 어떻게 다른가요?','page:jangji']
].map(([keyword,question,target],i)=>({id:'goal_'+(i+1),keyword,question,target}));
function clean(input){
 const cfg=input&&typeof input==='object'?input:{};
 const targets=[], ids=new Set(), keys=new Set();
 for(const x of arr(cfg.targets).slice(0,100)){
  if(!x||typeof x!=='object')continue;
  const keyword=str(x.keyword,100),question=str(x.question,300),target=str(x.target,150);
  if(!keyword||!keyOK(target))continue;
  const k=norm(keyword)+'|'+target;if(keys.has(k))continue;keys.add(k);
  let id=str(x.id,80);if(!/^[a-zA-Z0-9_-]+$/.test(id)||ids.has(id))id='goal_'+(targets.length+1)+'_'+keyword.length;
  while(ids.has(id))id+='x';ids.add(id);
  targets.push({id,keyword,question,target});
 }
 const meta={};
 if(cfg.meta&&typeof cfg.meta==='object')for(const [key,v] of Object.entries(cfg.meta).slice(0,300)){
  if(!keyOK(key)||key.startsWith('section:')||!v||typeof v!=='object')continue;
  const title=str(v.title,120),description=str(v.description,300);
  if(title||description)meta[key]={title,description};
 }
 return {targets,meta};
}
function config(db){return clean(db.geoConfig??{targets:defaults,meta:{}});}
function override(db,key){return config(db).meta[key]||{};}
function candidates(db){
 const s=db.settings||{},c=db.content||{},name=s.siteName||'3일의약속';
 const sections=visible(db.mainSections);
 const textParts=x=>{if(!x)return '';if(typeof x==='string')return plain(x);if(Array.isArray(x))return x.map(textParts).join(' ');if(typeof x==='object')return Object.entries(x).filter(([k])=>['title','subtitle','desc','description','summary','note','name','detail','category','question','answer','num','label','items','steps','stats','cards','bullets','highlights','price','unit','extrasTitle'].includes(k)).map(([,v])=>textParts(v)).join(' ');return typeof x==='number'?String(x):'';};
 const pieces=sections.map(sec=>{
  let body=textParts(c[sec.key]);
  if(sec.key==='products')body+=' '+textParts(visible(db.products))+' '+textParts(arr(db.extras).filter(x=>x.visible!==false));
  if(sec.key==='faq')body+=' '+textParts(visible(db.faqs));
  if(sec.key==='board')body+=' '+visible(db.boards).filter(b=>b.showOnMain).map(b=>b.name+' '+visible(db.posts).filter(p=>p.boardId===b.id).map(p=>p.title).join(' ')).join(' ');
  return {key:'section:'+sec.key,label:sec.label||sec.key,title:s.seoTitle||name,description:s.seoDescription||'',body,edit:sec.key==='products'?'products':sec.key==='faq'?'faqs':'content',url:'index.html#'+encodeURIComponent(sec.key),isSection:true};
 });
 const home={key:'home',label:'메인 홈페이지',title:s.seoTitle||name,description:s.seoDescription||'',body:pieces.map(p=>p.body).join(' '),edit:'content',url:'index.html'};
 const pages=visible(db.pages).filter(p=>keyOK('page:'+p.slug)).map(p=>({key:'page:'+p.slug,label:p.title,title:p.title+' | '+name,description:p.subtitle||plain(p.content).slice(0,155),body:[p.title,p.subtitle,plain(p.content)].join(' '),edit:'pages',url:'page.html?p='+encodeURIComponent(p.slug)}));
 const boards=visible(db.boards).filter(b=>keyOK('board:'+b.slug));
 const boardRows=boards.map(b=>({key:'board:'+b.slug,label:b.name,title:b.name+' | '+name,description:b.description||b.name,body:b.description+' '+visible(db.posts).filter(p=>p.boardId===b.id).map(p=>p.title).join(' '),edit:'boards',url:'board.html?b='+encodeURIComponent(b.slug)}));
 const posts=visible(db.posts).filter(p=>keyOK('post:'+p.id)&&boards.some(b=>b.id===p.boardId)).map(p=>({key:'post:'+p.id,label:p.title,title:p.title+' | '+name,description:plain(p.content).slice(0,155),body:p.title+' '+plain(p.content),edit:'posts',url:'board.html?b='+encodeURIComponent(boards.find(b=>b.id===p.boardId).slug)+'&id='+encodeURIComponent(p.id)}));
 return [home,...pieces,...pages,...boardRows,...posts];
}
function report(db,input){
 const cfg=input===undefined?config(db):clean(input), rows=candidates(db);
 const by=new Map(rows.map(r=>[r.key,r]));
 const pages=rows.map(r=>{const m=cfg.meta[r.isSection?'home':r.key]||{};return {...r,title:m.title||r.title,description:m.description||r.description};});
 const found=new Map(pages.map(r=>[r.key,r]));
 const targets=cfg.targets.map(t=>{
  const p=found.get(t.target), k=norm(t.keyword), q=norm(t.question);
  if(!p)return {...t,status:'대상 없음',suggestion:'공개된 페이지 또는 메인 섹션을 다시 연결하세요.'};
  const titleMatch=!!k&&norm(p.title).includes(k), descriptionMatch=!!k&&norm(p.description).includes(k), bodyMatch=!!k&&norm(p.body).includes(k), questionMatch=!!q&&norm(p.body).includes(q);
  const status=bodyMatch?'본문 문구 확인':'본문 보완 검토';
  const suggestions=[];
  if(!bodyMatch)suggestions.push('실제 서비스 정보로 검색 의도에 답하는 설명이나 FAQ를 보완하세요. 동일 문구가 없다는 이유만으로 관련성이 낮다고 단정하지 않습니다.');
  if(!p.isSection&&!titleMatch&&!descriptionMatch)suggestions.push('페이지 주제와 맞는 경우에만 제목 또는 설명을 자연스럽게 수정하세요.');
  if(t.question&&!questionMatch)suggestions.push('등록한 질문에 본문이 실제로 답하는지 검토하세요.');
  if(!suggestions.length)suggestions.push('문구 존재가 확인되었습니다. 사실·가격·출처·최신성과 답변 품질을 검토하세요.');
  return {...t,label:p.label,titleMatch,descriptionMatch,bodyMatch,questionMatch,status,suggestion:suggestions.join(' '),edit:p.edit};
 });
 return {config:cfg,pages:pages.map(({body,...p})=>({...p,bodyLength:plain(body).length})),targets};
}
return {config,clean,override,report};
});
