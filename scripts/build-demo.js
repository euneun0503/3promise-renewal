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
// 데모용 일반 관리자 (권한 체험용)
seed.admins.push({ id: 'adm_demo_mgr', username: 'manager', password: '', name: '상담팀 김매니저', role: 'staff', perms: ['inquiries', 'customers', 'funerals', 'posts'], active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
seed.activity = [];
fs.writeFileSync(path.join(dist, 'demo-seed.json'), JSON.stringify(seed));

const V = seed._version;
const inject = (file, src) => {
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/(src|href)="([^"]+\.(js|css))"/g, `$1="$2?v=${V}"`); // 배포마다 캐시 갱신
  html = html.replace('<head>', `<head>\n<script src="${src}?v=${V}"></script>`);
  fs.writeFileSync(file, html);
};
// AI 검색 최적화(GEO): 테스트 사이트에도 메타태그·JSON-LD·본문·llms.txt·robots.txt·sitemap.xml
const GEO = require('../admin/geo-core.js');
const DEMO_ORIGIN = 'https://euneun0503.github.io/3promise-renewal';
const geoDb = { ...seed, settings: { ...seed.settings, siteUrl: DEMO_ORIGIN } };
for (const f of ['index', 'board', 'page']) {
  const file = path.join(dist, f + '.html');
  fs.writeFileSync(file, GEO.inject(fs.readFileSync(file, 'utf8'), geoDb, DEMO_ORIGIN, f === 'index' ? { kind: 'home' } : { kind: 'none' }, '/3promise-renewal'));
}
fs.writeFileSync(path.join(dist, 'robots.txt'), GEO.robots(geoDb, DEMO_ORIGIN));
fs.writeFileSync(path.join(dist, 'sitemap.xml'), GEO.sitemap(geoDb, DEMO_ORIGIN));
fs.writeFileSync(path.join(dist, 'llms.txt'), GEO.llms(geoDb, DEMO_ORIGIN));
fs.writeFileSync(path.join(dist, 'llms-full.txt'), GEO.llms(geoDb, DEMO_ORIGIN, true));
for (const f of ['index.html', 'board.html', 'page.html']) inject(path.join(dist, f), 'js/demo-api.js');
inject(path.join(dist, 'admin', 'index.html'), '../js/demo-api.js');
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('데모 빌드 완료 → dist/');
