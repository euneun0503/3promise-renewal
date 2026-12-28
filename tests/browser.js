/* Browser smoke test: run against built GitHub Pages files under the real project path. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const { chromium } = require('playwright');
const { buildSeed } = require('../seed');
const prefix='/3promise-renewal';
const app=express();
app.use(prefix,express.static(path.join(__dirname,'../dist')));
const server=app.listen(0,'127.0.0.1',async()=>{
  let browser;
  try {
    const base='http://127.0.0.1:'+server.address().port+prefix+'/';
    browser=await chromium.launch({headless:true});
    const seed=buildSeed(()=> '');
    const menus=seed.menus.filter(m=>m.visible&&['page','board'].includes(m.type));
    for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
      const page=await browser.newPage({viewport});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const home=await page.goto(base,{waitUntil:'domcontentloaded'});
      assert.equal(home.status(),200);
      await page.locator('#header .gnb').waitFor({state:'attached'});
      await page.locator('#sections .sec').first().waitFor({state:'attached'});
      assert.ok(await page.locator('#hero h1').count());
      for(const m of menus){
        const selector=viewport.width<768?'nav.mnav a':'#header .gnb a';
        const link=page.locator(selector).filter({hasText:m.label}).first();
        await link.waitFor({state:'attached'});
        const expected=(m.type==='page'?'page.html?p=':'board.html?b=')+encodeURIComponent(m.target);
        assert.equal(await link.getAttribute('href'),expected,m.label+' '+viewport.width);
        const response=await page.request.get(new URL(expected,base).href);
        assert.equal(response.status(),200,m.label);
      }
      // Click the actual dynamically rendered menu link, then inspect the rendered page.
      const navigate=async(target,title)=>{
        const selector=viewport.width<768?'nav.mnav a':'#header .gnb a';
        const href='page.html?p='+target;
        const link=page.locator(selector+'[href="'+href+'"]').first();
        await link.waitFor({state:'attached'});
        await Promise.all([page.waitForURL('**/'+href),link.evaluate(a=>a.click())]);
        await page.locator('#main .prose').waitFor({state:'attached'});
        assert.equal((await page.locator('#main h1').first().textContent()).trim(),title);
      };
      await navigate('jangji',seed.pages.find(p=>p.slug==='jangji').title);
      await navigate('corporate',seed.pages.find(p=>p.slug==='corporate').title);
      const downloadButtons=page.locator('#main a[download]');
      assert.ok(await downloadButtons.count()>=3,'corporate brochure links');
      for(const link of await downloadButtons.all()){
        assert.equal((await link.textContent()).trim(),'소개서 다운받기');
        const download=await link.getAttribute('href');
        assert.ok(download && download.endsWith('.pdf'),'brochure href (홈페이지는 PDF)');
        assert.ok(!(await link.getAttribute('download')||'').endsWith('.pptx'),'PPT 노출 안 함');
        assert.equal(await link.getAttribute('download'),'임직원 기업 복지 서비스_3일의약속_1668-0331.pdf','파일 이름');
        const file=await page.request.get(new URL(download,page.url()).href);
        assert.equal(file.status(),200,'brochure file');
      }
      for(const m of menus){
        const url=(m.type==='page'?'page.html?p=':'board.html?b=')+encodeURIComponent(m.target);
        const res=await page.goto(base+url,{waitUntil:'domcontentloaded'});
        assert.equal(res.status(),200,m.label);
        await page.locator('#main .content-area').waitFor({state:'attached'});
      }
      for(const slug of ['jangji','corporate']){
        const res=await page.goto(base+slug,{waitUntil:'domcontentloaded'});
        assert.equal(res.status(),200,slug+' legacy route');
        await page.locator('#main .prose').waitFor({state:'attached'});
        assert.equal((await page.locator('#main h1').first().textContent()).trim(),seed.pages.find(p=>p.slug===slug).title);
      }
      // 회사소개: CEO 인사말 → BI 탭
      await page.goto(base+'page.html?p=about',{waitUntil:'domcontentloaded'});
      await page.locator('.ceo-photo img').waitFor();
      const ph=await page.locator('.ceo-photo img').evaluate(i=>({w:i.clientWidth,h:i.clientHeight,nw:i.naturalWidth,nh:i.naturalHeight}));
      assert.ok(Math.abs(ph.w/ph.h-ph.nw/ph.nh)<0.02,'CEO 사진 비율 유지 '+viewport.width);
      if(viewport.width<768) assert.ok(ph.w<=220,'모바일 CEO 사진 작게');
      await page.click('[data-ab-tab="bi"]');
      await page.locator('[data-ab-panel="bi"] .bi-color').first().waitFor();
      assert.equal(await page.locator('[data-ab-panel="ceo"]').isHidden(),true,'탭 전환');
      // 헬스플러스 멤버십 · 상품 4종
      await page.goto(base+'page.html?p=membership',{waitUntil:'domcontentloaded'});
      await page.locator('.mem-guide article').nth(3).waitFor({state:'attached'});
      await page.goto(base,{waitUntil:'domcontentloaded'});
      await page.locator('#products .prod').nth(3).waitFor({state:'attached'});
      assert.equal(await page.locator('#products .prod').count(),4,'상품 4종');
      // 회원가입 (데모: 실제 결제 없이 완료)
      await page.goto(base+'join.html',{waitUntil:'domcontentloaded'});
      await page.locator('#joinForm').waitFor();
      await page.click('.join-submit');
      await page.locator('.toast').first().waitFor();
      await page.check('#agAll');
      await page.fill('input[name=name]','홍길동'); await page.fill('input[name=phone]','01012345678'); await page.fill('input[name=birth]','19600101');
      await page.check('input[name=gender][value="남"]'); await page.fill('input[name=email]','a@b.co'); await page.fill('input[name=address]','서울 중구 세종대로 1');
      assert.equal(await page.inputValue('input[name=phone]'),'010-1234-5678','휴대폰 자동 하이픈');
      page.once('dialog',d=>d.accept());
      await page.click('.join-submit');
      await page.locator('.join-result.ok').waitFor();
      assert.match(await page.locator('.join-result h2').innerText(),/회원가입 처리가 완료/);
      const jw=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(jw<=0,'가입 화면 가로 넘침 없음 '+viewport.width);
      assert.deepEqual(errors,[],'browser errors at '+viewport.width);
      await page.close();
    }
    const nojs=await browser.newPage({javaScriptEnabled:false});
    for(const file of ['index.html','page-jangji.html','page-corporate.html','page-about.html','page-membership.html','board-guide.html','jangji/','corporate/']){
      const res=await nojs.goto(base+file);
      assert.equal(res.status(),200,file);
      assert.ok((await nojs.locator('main').innerText()).trim().length>20,file);
    }
    await nojs.close();
    console.log('Desktop/mobile menu navigation and no-JS GEO browser checks passed');
  }catch(e){console.error(e);process.exitCode=1;}
  finally{if(browser)await browser.close();server.close();}
});
