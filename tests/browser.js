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
        assert.ok(download && download.endsWith('.pptx'),'brochure href');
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
      assert.deepEqual(errors,[],'browser errors at '+viewport.width);
      await page.close();
    }
    const nojs=await browser.newPage({javaScriptEnabled:false});
    for(const file of ['index.html','page-jangji.html','page-corporate.html','board-guide.html','jangji/','corporate/']){
      const res=await nojs.goto(base+file);
      assert.equal(res.status(),200,file);
      assert.ok((await nojs.locator('main').innerText()).trim().length>20,file);
    }
    await nojs.close();
    console.log('Desktop/mobile menu navigation and no-JS GEO browser checks passed');
  }catch(e){console.error(e);process.exitCode=1;}
  finally{if(browser)await browser.close();server.close();}
});
