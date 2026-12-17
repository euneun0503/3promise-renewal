/* 자동 점검: 서버를 띄우고 주요 API를 호출합니다. (GitHub Actions에서 실행) */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
process.env.PORT = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '3p-'));
// 테스트용 데이터 폴더를 따로 쓰도록 작업 디렉터리 복사 없이 db 백업/복원
const dbFile = path.join(__dirname, '..', 'data', 'db.json');
const had = fs.existsSync(dbFile) && fs.copyFileSync(dbFile, path.join(tmp, 'db.json')) === undefined;
if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
const app = require('../server');
const srv = app.listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}`;
  let cookie = '';
  const call = async (p, opt = {}) => {
    const r = await fetch(base + p, { ...opt, headers: { 'Content-Type': 'application/json', cookie, ...(opt.headers || {}) } });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  try {
    const site = await call('/api/site');
    assert.equal(site.status, 200); assert.ok(site.body.products.length >= 4); assert.ok(site.body.menus.length > 0);
    assert.equal((await call('/api/boards/notice')).status, 200);
    assert.equal((await call('/api/pages/privacy')).status, 200);
    const inq = await call('/api/inquiries', { method: 'POST', body: JSON.stringify({ name: '테스트', phone: '010-1234-5678', agree: true }) });
    assert.ok(inq.body.ok);
    assert.equal((await call('/api/admin/dashboard')).status, 401);
    assert.equal((await call('/api/admin/geo')).status, 401);
    assert.equal((await call('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin1234' }) })).status, 200);
    for (const col of ['banners', 'popups', 'products', 'menus', 'boards', 'posts', 'pages', 'inquiries', 'customers', 'funerals']) assert.equal((await call('/api/admin/' + col)).status, 200, col);
    assert.equal((await call('/api/admin/dashboard')).status, 200);
    assert.equal((await call('/api/admin/retention')).status, 200);
    const geo=await call('/api/admin/geo');assert.equal(geo.status,200);assert.ok(geo.body.targets.length);
    const settings=await call('/api/admin/geo',{method:'PUT',body:JSON.stringify({targets:[{id:'goal_test',keyword:'PRIVATE_GEO_TEST',question:'PRIVATE_QUESTION_TEST',target:'home'}],meta:{'page:jangji':{title:'장지 안내 검증',description:'장지 비교 안내'}}})});
    assert.equal(settings.status,200);assert.equal(settings.body.targets[0].bodyMatch,false);
    const html=await (await fetch(base+'/page.html?p=jangji')).text();assert.match(html,/<title>장지 안내 검증<\/title>/);assert.match(html,/data-geo-rendered="1"/);
    const publicHome=await (await fetch(base+'/')).text();assert.doesNotMatch(publicHome,/PRIVATE_GEO_TEST|PRIVATE_QUESTION_TEST/);
    const siteAfter=await call('/api/site');assert.doesNotMatch(JSON.stringify(siteAfter.body),/PRIVATE_GEO_TEST|PRIVATE_QUESTION_TEST/);
    const acc = await call('/api/admin/sns/accounts', { method: 'POST', body: JSON.stringify({ channel: 'naverblog', accountName: 't', password: 'secret' }) });
    assert.equal(acc.body.passwordSet, true); assert.equal(acc.body.password, undefined);
    const raw = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    const post = await call('/api/admin/posts', { method: 'POST', body: JSON.stringify({ title: 'x', content: '<p onclick="a()">hi</p><script>alert(1)</script>', boardId: 'brd_notice', visible: true }) });
    assert.ok(!/script|onclick/.test(post.body.content), 'sanitize');
    console.log('✅ 모든 점검 통과');
    process.exitCode = 0;
  } catch (e) { console.error('❌ 실패:', e.message); process.exitCode = 1; }
  finally {
    srv.close();
    setTimeout(() => { fs.rmSync(dbFile, { force: true }); if (had) fs.copyFileSync(path.join(tmp, 'db.json'), dbFile); process.exit(); }, 1200);
  }
});
