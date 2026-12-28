/**
 * GitHub Pages 데모 빌드: dist/ 폴더에 정적 사이트 + 브라우저용 가짜 API(demo-api.js)를 만듭니다.
 * 사용: npm run build:demo
 */
const fs = require('fs');
const path = require('path');
const { CONTENT_SCHEMA, buildSeed } = require('../seed');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), dist, { recursive: true, filter: (s) => !s.includes(`${path.sep}uploads${path.sep}`) });
fs.cpSync(path.join(root, 'admin'), path.join(dist, 'admin'), { recursive: true });
fs.copyFileSync(path.join(root, 'demo', 'demo-api.js'), path.join(dist, 'js', 'demo-api.js'));

const seed = buildSeed(() => '');
seed._schema = CONTENT_SCHEMA;
seed._version = String(Date.now()); // 새 배포 시 데모 데이터 갱신
seed.snsAccounts = [];
seed.snsPosts = [];
seed._snsChannels = require('../sns').CHANNELS; // 데모도 서버와 같은 채널·썸네일 크기 목록을 씀
// 데모용 일반 관리자 (권한 체험용)
seed.admins.push({ id: 'adm_demo_mgr', username: 'manager', password: '', name: '상담팀 김매니저', role: 'staff', perms: ['inquiries', 'customers', 'funerals', 'posts'], active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
seed.activity = [];
fs.writeFileSync(path.join(dist, 'demo-seed.json'), JSON.stringify(seed));

// Demo is intentionally noindex until real public content and domain are approved.
const { makeRenderer } = require('../geo-render');
const baseUrl = process.env.GEO_BASE_URL || 'https://euneun0503.github.io/3promise-renewal/';
const geo = makeRenderer(seed, { demo: true, baseUrl, indexable: process.env.GEO_INDEXABLE === 'true' });
const read = f => fs.readFileSync(path.join(dist, f), 'utf8');
const templates = { home: read('index.html'), page: read('page.html'), board: read('board.html') };
const generated = ['index.html'];
fs.writeFileSync(path.join(dist, 'index.html'), geo.doc(templates.home, geo.homeData()));
for (const [data, template] of [
  ...geo.pages.map(p => [geo.pageData(p), templates.page]),
  ...geo.boards.map(b => [geo.boardData(b), templates.board]),
  ...geo.posts.map(p => [geo.postData(p, geo.boards.find(b => b.id === p.boardId)), templates.board])
]) {
  fs.writeFileSync(path.join(dist, data.url), geo.doc(template, data));
  generated.push(data.url);
}
for (const f of ['page.html', 'board.html', 'join.html', 'admin/index.html']) {
  const file = path.join(dist, f);
  fs.writeFileSync(file, fs.readFileSync(file,'utf8').replace('</head>', '<meta name="robots" content="noindex,follow">\n</head>'));
}
fs.writeFileSync(path.join(dist,'sitemap.xml'), geo.sitemap());
fs.writeFileSync(path.join(dist,'robots.txt'), geo.robots());
const V = seed._version;
// 새 배포 감지: 브라우저가 예전 화면(HTML)을 들고 있으면 최신 판으로 한 번 다시 불러옴
fs.writeFileSync(path.join(dist, 'version.json'), JSON.stringify({ v: V }));
const updater = (pre) => `<script>(function(){var V=${JSON.stringify(V)};try{fetch(${JSON.stringify(pre)}+"version.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){if(!j||!j.v||j.v===V)return;var k="v_reload_"+j.v;if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1");var u=new URL(location.href);u.searchParams.set("_v",j.v);location.replace(u.href)}).catch(function(){})}catch(e){}})();</script>`;
const inject = (file, src) => {
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/(src|href)="((?!https?:)[^"]+\.(js|css))"/g, `$1="$2?v=${V}"`); // 배포마다 캐시 갱신
  html = html.replace('<head>', `<head>\n${updater(src.startsWith('../') ? '../' : '')}\n<script src="${src}?v=${V}"></script>`);
  fs.writeFileSync(file, html);
};
for (const f of [...generated, 'board.html', 'page.html', 'join.html', 'cert.html', 'partner.html']) inject(path.join(dist, f), 'js/demo-api.js');
inject(path.join(dist, 'admin', 'index.html'), '../js/demo-api.js');
// Preserve previously circulated bare-slug links. A base element keeps all
// assets and internal navigation rooted at this project, not the alias folder.
for (const p of geo.pages) {
  const dir=path.join(dist,p.slug);
  if(fs.existsSync(dir)) continue;
  fs.mkdirSync(dir,{recursive:true});
  const original=fs.readFileSync(path.join(dist,'page-'+p.slug+'.html'),'utf8');
  const projectPath=new URL(baseUrl).pathname.replace(/\/?$/,'/');
  const html=original.replace('<head>',()=>'<head>\n<base href="'+projectPath.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'">').replace(/<meta name="robots" content="[^"]*">/,'<meta name="robots" content="noindex,follow">');
  fs.writeFileSync(path.join(dir,'index.html'),html);
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('데모 빌드 완료 → dist/');
