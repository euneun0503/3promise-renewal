'use strict';
const GEOCore = require('./admin/geo-core');
// Public HTML from the same CMS data as the JavaScript client. No private records.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js = v => JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const plain = v => String(v ?? '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<\/?(?:p|div|h[1-6]|li|tr|br|section)\b[^>]*>/gi,'\n').replace(/<\/?(?:td|th)\b[^>]*>/gi,' | ').replace(/<[^>]*>/g,'').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/[ \t]+/g,' ').replace(/\n\s*\n/g,'\n').trim();
const para = v => String(v ?? '').split(/\n+/).filter(x=>x.trim()).map(x=>'<p>'+esc(x)+'</p>').join('');
const money = v => Number(v||0).toLocaleString('ko-KR')+'원';
const arr = v => Array.isArray(v)?v:[];
const vis = v => arr(v).filter(x=>x.visible===true);
const sorted = v => [...v].sort((a,b)=>(a.order??0)-(b.order??0));
const slugOK = s => typeof s==='string' && /^[a-zA-Z0-9_-]+$/.test(s);
const list = (xs, fn) => '<ul>'+xs.map(x=>'<li>'+fn(x)+'</li>').join('')+'</ul>';
const section = (id,title,body) => '<section class="geo-block" id="'+esc(id)+'"><h2>'+esc(title)+'</h2>'+body+'</section>';
const href = (url,label) => '<a href="'+esc(url)+'">'+esc(label)+'</a>';
const safeBase = url => {try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';u.search='';u.hash='';return u.href.replace(/\/+$/,'')+'/';}catch{return '';}};
const tel = n => href('tel:'+String(n||'').replace(/[^0-9+]/g,''),n);
const css = '<style>.geo-fallback{max-width:1100px;margin:auto;padding:24px 20px;color:#222;background:#fff;line-height:1.75;overflow-wrap:anywhere}.geo-fallback h1,.geo-fallback h2,.geo-fallback h3{color:#222;margin:0 0 12px}.geo-fallback h1{font-size:clamp(26px,4vw,42px)}.geo-fallback h2{font-size:25px}.geo-fallback h3{font-size:19px}.geo-fallback p{margin:8px 0}.geo-fallback ul{padding-left:24px;list-style:disc}.geo-fallback a{color:#765631;text-decoration:underline}.geo-fallback nav{display:flex;flex-wrap:wrap;gap:12px}.geo-fallback .geo-block{padding:24px 0;border-bottom:1px solid #ddd}.geo-fallback table{width:100%;border-collapse:collapse}.geo-fallback th,.geo-fallback td{border:1px solid #ddd;padding:8px;text-align:left}.geo-scroll{overflow-x:auto}.geo-fallback article{margin:12px 0}body[data-home] #hero:has(.geo-fallback){height:auto;min-height:0}</style>';
const wrap = h => '<div class="geo-fallback">'+h+'</div>';
const norm = s => plain(s).replace(/\s+/g,' ').trim();
function makeRenderer(db,opts={}) {
  const s=db.settings||{}, c=db.content||{}, demo=!!opts.demo;
  const base=safeBase(opts.baseUrl||s.siteUrl), indexable=!!base&&(!demo||opts.indexable===true);
  const sections=vis(db.mainSections), shown=k=>sections.some(x=>x.key===k);
  const pages=vis(db.pages).filter(x=>slugOK(x.slug));
  const boards=vis(db.boards).filter(x=>slugOK(x.slug));
  const posts=vis(db.posts).filter(x=>slugOK(x.id)&&boards.some(b=>b.id===x.boardId));
  const products=sorted(vis(db.products)), faqs=sorted(vis(db.faqs)), extras=sorted(arr(db.extras).filter(x=>x.visible!==false));
  const home='index.html', pageURL=p=>demo?'page-'+p.slug+'.html':'page.html?p='+encodeURIComponent(p.slug);
  const boardURL=b=>demo?'board-'+b.slug+'.html':'board.html?b='+encodeURIComponent(b.slug);
  const postURL=(p,b)=>demo?'post-'+p.id+'.html':'board.html?b='+encodeURIComponent(b.slug)+'&id='+encodeURIComponent(p.id);
  const abs=u=>base?new URL(u,base).href:undefined;
  // 공유 미리보기(카톡·문자·SNS): 이미지는 지금 접속한 주소 기준으로 (도메인 옮기기 전에도 그림이 보이게)
  const imgBase=safeBase(opts.imageBase)||base;
  const shareImg=()=>{const u=s.ogImage||'/img/site/og_image.jpg';try{return imgBase?new URL(u,imgBase).href:(/^https?:/.test(u)?u:'');}catch{return '';}};
  const postList=b=>posts.filter(p=>p.boardId===b.id).sort((a,z)=>Number(!!z.isNotice)-Number(!!a.isNotice)||String(z.createdAt||'').localeCompare(String(a.createdAt||'')));
  const name=s.siteName||'3일의약속';
  const org={'@type':'Organization','@id':abs('#organization'),name,legalName:s.company||undefined,url:base||undefined,telephone:s.phoneConsult||undefined,email:s.email||undefined,address:s.address?{'@type':'PostalAddress',streetAddress:s.address,addressCountry:'KR'}:undefined};
  const nav=wrap('<nav aria-label="주요 메뉴">'+[href(home,'홈'),...sorted(vis(db.menus)).map(m=>{
    if(m.type==='section')return href(home+'#'+encodeURIComponent(m.target),m.label);
    if(m.type==='page'){const p=pages.find(x=>x.slug===m.target);return p?href(pageURL(p),m.label):'';}
    if(m.type==='board'){const b=boards.find(x=>x.slug===m.target);return b?href(boardURL(b),m.label):'';}
    return '';
  }).filter(Boolean)].join(' ')+'</nav>');
  const footer=wrap('<p>'+esc(name)+' · '+esc(s.company)+'</p><p>'+esc(s.address)+' · 사업자등록번호 '+esc(s.bizNo)+'</p><p>장례 상담 '+tel(s.phoneConsult)+' · 긴급 장례접수 '+tel(s.phoneEmergency)+'</p><nav>'+pages.filter(p=>['privacy','terms'].includes(p.slug)).map(p=>href(pageURL(p),p.title)).join(' ')+'</nav>');
  const cards=xs=>arr(xs).map(x=>'<article><h3>'+esc(x.title)+'</h3>'+para(x.desc)+'</article>').join('');
  const basic=k=>c[k]||{};
  const table=(heads,rows)=>'<div class="geo-scroll"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const homeSections={
    promise:()=>section('promise',basic('promise').title,cards(basic('promise').items)),
    intro:()=>section('intro',basic('intro').title,para(basic('intro').desc)+list(arr(basic('intro').stats),x=>esc(x.num)+' '+esc(x.label))),
    products:()=>section('products',basic('products').title,para(basic('products').desc)+products.map(p=>'<article><h3>'+esc(p.name)+'</h3><p>'+esc(p.subtitle)+' · '+esc(money(p.price))+'</p>'+para(p.summary)+list(arr(p.highlights),esc)+table(['구분','항목','내용'],arr(p.items).map(x=>[x.category,x.name,x.detail]))+'</article>').join('')+para(basic('products').note)+(extras.length?'<h3 id="extras">'+esc(basic('products').extrasTitle)+'</h3>'+table(['구분','품목','단위','정찰가'],extras.map(x=>[x.category,x.name,x.unit,money(x.price)])):'') ),
    included:()=>section('included',basic('included').title,cards(basic('included').items)),
    process:()=>section('process',basic('process').title,'<ol>'+arr(basic('process').steps).map(x=>'<li><h3>'+esc(x.title)+'</h3>'+para(x.desc)+'</li>').join('')+'</ol>'),
    services:()=>section('services',basic('services').title,arr(basic('services').cards).map(x=>{const p=pages.find(p=>x.link==='page.html?p='+p.slug);return '<article><h3>'+esc(x.title)+'</h3>'+para(x.desc)+list(String(x.bullets||'').split('\n').filter(Boolean),esc)+(p?href(pageURL(p),'자세히 보기'):'')+'</article>';}).join('')),
    reviews:()=>{const r=vis(db.reviews).filter(x=>!/\[샘플\]|샘플 후기|실제 고객 후기로 교체/.test((x.title||'')+' '+(x.content||'')));return r.length?section('reviews',basic('reviews').title,cards(r.map(x=>({title:x.title,desc:x.content})))):'';},
    board:()=>section('board','장례 정보 및 공지',boards.filter(b=>b.showOnMain).map(b=>'<h3>'+href(boardURL(b),b.name)+'</h3>'+list(postList(b).slice(0,4),p=>href(postURL(p,b),p.title))).join('')),
    faq:()=>section('faq',basic('faq').title,faqs.map(f=>'<article><h3>'+esc(f.question)+'</h3>'+para(f.answer)+'</article>').join('')),
    contact:()=>section('contact',basic('contact').title,para(basic('contact').desc)+'<p>24시간 장례접수 '+tel(s.phoneEmergency)+' · 장례상담 '+tel(s.phoneConsult)+'</p>'),
    middleBanner:()=>{const day=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);const b=sorted(arr(db.banners)).find(b=>b.position==='middle'&&b.active&&(!b.startDate||b.startDate<=day)&&(!b.endDate||b.endDate>=day));return b?section('middle-banner',b.title,para(b.subtitle)):'';}
  };
  const desc=s.seoDescription||norm(basic('intro').desc).slice(0,155);
  function doc(template,d) {
    const meta=GEOCore.override(db,d.key||'home');
    d={...d,title:meta.title||d.title,description:meta.description||d.description};
    const url=abs(d.url), indexed=indexable&&d.indexable!==false;
    const graph={'@context':'https://schema.org','@graph':[org,{'@type':'WebSite',name,url:base||undefined},{'@type':d.article?'Article':'WebPage',name:d.title,description:d.description,url,...(d.article?{headline:d.heading}:{}),publisher:{'@id':abs('#organization')}},...(d.extra||[])]};
    const tags='<meta name="robots" content="'+(indexed?'index,follow':'noindex,follow')+'">\n'+(url?'<link rel="canonical" href="'+esc(url)+'">\n':'')+'<meta property="og:title" content="'+esc(d.ogTitle||d.title)+'">\n<meta property="og:description" content="'+esc(d.ogDescription||d.description)+'">\n'+(url?'<meta property="og:url" content="'+esc(url)+'">\n':'')+'<meta property="og:type" content="'+(d.article?'article':'website')+'">\n'+'<meta property="og:site_name" content="'+esc(s.siteName||'3일의약속')+'">\n<meta property="og:locale" content="ko_KR">\n'+(shareImg()?'<meta property="og:image" content="'+esc(shareImg())+'">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="'+esc(shareImg())+'">\n':'')+'<meta name="twitter:title" content="'+esc(d.ogTitle||d.title)+'">\n<meta name="twitter:description" content="'+esc(d.ogDescription||d.description)+'">\n'+'<script type="application/ld+json">'+js(graph)+'</script>\n'+css;
    let out=template.replace(/<title>[\s\S]*?<\/title>/,()=>'<title>'+esc(d.title)+'</title>').replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="'+esc(d.description)+'">').replace('</head>',()=>tags+'\n</head>').replace(/(<header\b[^>]*id="header"[^>]*>)[\s\S]*?<\/header>/,(_,a)=>a+nav+'</header>').replace(/(<footer\b[^>]*id="footer"[^>]*>)[\s\S]*?<\/footer>/,(_,a)=>a+footer+'</footer>');
    if(d.home)out=out.replace('<section class="hero" id="hero"></section>',()=>'<section class="hero" id="hero">'+wrap('<h1>'+esc(s.seoTitle||name+' 후불제상조')+'</h1>'+para(desc))+'</section>').replace('<div id="sections"></div>',()=>'<div id="sections">'+wrap(d.body)+'</div>');
    else out=out.replace('<main id="main"></main>',()=>'<main id="main">'+wrap(d.body)+'</main>');
    out=out.replace(/<body\b[^>]*>/,m=>m.slice(0,-1)+' data-geo-rendered="1" '+(d.attrs||'')+'>');
    return out;
  }
  const homeData=()=>({key:'home',home:true,url:home,title:s.seoTitle||name+' 후불제상조',description:desc,ogTitle:s.ogTitle||'',ogDescription:s.ogDescription||'',body:sections.map(x=>homeSections[x.key]?.()||'').join(''),extra:[
    ...(shown('products')?products.map(p=>({'@type':'Service',name:p.name,description:p.summary||p.subtitle,provider:{'@id':abs('#organization')},offers:{'@type':'Offer',price:Number(p.price),priceCurrency:'KRW',url:abs(home+'#products')}})):[]),
    ...(shown('faq')&&faqs.length?[{'@type':'FAQPage',mainEntity:faqs.map(f=>({'@type':'Question',name:f.question,acceptedAnswer:{'@type':'Answer',text:f.answer}}))}]:[])
  ]});
  const pageData=p=>({key:'page:'+p.slug,url:pageURL(p),title:p.title+' | '+name,description:norm(p.subtitle||p.content).slice(0,155),body:'<h1>'+esc(p.title)+'</h1>'+para(p.subtitle)+para(plain(p.content))+(p.hideCta?'':'<p>'+href(home+'#contact','상담 신청')+'</p>'),indexable:!['privacy','terms'].includes(p.slug)||!/교체해 주세요|입력해 주세요/.test(plain(p.content)),attrs:demo?'data-geo-page="'+esc(p.slug)+'"':''});
  const boardData=(b,q='',page=1)=>{const all=postList(b).filter(p=>!q||(p.title||'').includes(q)||plain(p.content).includes(q));const per=Math.max(1,Number(b.perPage)||10);const items=demo?all:all.slice((page-1)*per,page*per);const url=boardURL(b);const links=demo?'':Array.from({length:Math.ceil(all.length/per)},(_,i)=>href(url+'&page='+(i+1)+(q?'&q='+encodeURIComponent(q):''),String(i+1))).join(' ');return {key:'board:'+b.slug,url,title:b.name+' | '+name,description:b.description||b.name,body:'<h1>'+esc(b.name)+'</h1>'+para(b.description)+list(items,p=>href(postURL(p,b),p.title))+'<nav>'+links+'</nav>',indexable:!q&&page===1,attrs:demo?'data-geo-board="'+esc(b.slug)+'"':''};};
  const postData=(p,b)=>({key:'post:'+p.id,url:postURL(p,b),title:p.title+' | '+name,heading:p.title,description:norm(p.content).slice(0,155),article:true,body:'<article><h1>'+esc(p.title)+'</h1>'+para(plain(p.content))+'</article><p>'+href(boardURL(b),'목록으로')+'</p>',attrs:demo?'data-geo-board="'+esc(b.slug)+'" data-geo-post="'+esc(p.id)+'"':''});
  const entries=()=>[homeData(),...pages.map(pageData),...boards.map(b=>boardData(b)),...posts.map(p=>postData(p,boards.find(b=>b.id===p.boardId)))];
  return {doc,homeData,pageData,boardData,postData,entries,pages,boards,posts,base,indexable,sitemap:()=> '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+(indexable?entries().filter(x=>x.indexable!==false).map(x=>'<url><loc>'+esc(abs(x.url))+'</loc></url>').join(''):'')+'</urlset>\n',robots:()=> 'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/admin/\n'+(indexable?'Sitemap: '+abs('sitemap.xml')+'\n':'')};
}
module.exports={makeRenderer};
