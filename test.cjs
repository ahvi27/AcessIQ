const {chromium}=require('playwright-core'), assert=require('node:assert/strict');
const fs=require('node:fs');
async function test(){
  await assert.rejects(require('./worker.cjs')('http://127.0.0.1/'),/blocked/);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try{
    const url='http://127.0.0.1:8080';
    const page=await browser.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',console.error);
    page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
    const email='test'+Date.now()+'@example.org';
    async function sign(p,mail,pw,register){
      await p.goto(url);
      if(register)await p.click('[data-op=join]');
      await p.fill('[name=email]',mail);
      await p.fill('[name=password]',pw);
      await p.click('form button:first-of-type');
      await p.waitForSelector('#target');
    }
    const api=async(p,op,data={})=>p.request.post(url+'/api/'+op,{headers:{'X-Audit':'1'},data});
    await sign(page,email,'SamplePass1234',true);
    await page.click('[data-id=folder]');
    await page.setInputFiles('#folder',require('path').resolve('examples/shop'));
    await page.click('#batch');
    await page.waitForSelector('text=2 of 2 pages audited');
    await page.locator('.item').filter({hasText:'help.jsp'}).locator('button').click();
    await page.waitForSelector('article');
    assert(await page.evaluate(()=>report.issues.some(i=>i.id==='color-contrast')));
    console.log('PASS folder, batch, JSP and CSS');
    await page.click('[data-op=home]');await page.waitForSelector('#target');
    const bad='<!doctype html><html lang="en"><title>Test</title><main><h1>Test</h1><button></button><script>document.querySelector("button").innerText="Bad"</script></main></html>'+' '.repeat(17000);
    for(const kind of ['file','paste']){
      await page.click('[data-op=mode][data-id='+kind+']');
      if(kind==='file')await page.setInputFiles('#upload',{name:'example.html',mimeType:'text/html',buffer:Buffer.from(bad)});
      else await page.fill('#source',bad);
      await page.click('#auditCode');await page.waitForSelector('article');
      assert(await page.evaluate(()=>report.issues.some(i=>i.id==='button-name')));
      await page.click('[data-op=again]');await page.waitForSelector('#source');
      assert.equal(await page.inputValue('#source'),bad);
      await page.fill('#source',bad.replace('<button></button>','<button>Save</button>'));
      await page.click('#auditCode');await page.waitForSelector('.comparison');
      assert(await page.evaluate(()=>!report.issues.some(i=>i.id==='button-name')));
      console.log('PASS',kind,'edited rescan');
      await page.click('[data-op=home]');await page.waitForSelector('#target');
    }
    await page.click('[data-op=demo]');
    await page.waitForSelector('article');
    await page.click("[data-op=again]");await page.waitForSelector(".comparison");
    assert.equal(await page.locator('article').count(),6);
    assert(await page.locator('.pin').count()>=4);
    await page.locator('.screen img').evaluate(async el=>{await el.decode();if(el.naturalWidth!==1280)throw Error('Missing snapshot')});
    await page.selectOption('#vision','grayscale(1)');
    assert.equal(await page.locator('.screen img').evaluate(el=>getComputedStyle(el).filter),'grayscale(1)');
    await page.locator('.pin').first().click();await page.waitForSelector('article:focus');
    await page.locator('[data-op=fix]').first().click();
    await page.waitForSelector('text=5 open rules');
    if(process.env.TEST_MOCK_AI){
      await page.locator('[data-op=ask]').first().click();
      await page.waitForSelector('pre:has-text("Mock suggestion")');
      assert.equal(await page.locator('pre button').count(),0);
    }
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('[data-op=download]')]);
    assert.match(fs.readFileSync(await download.path(),'utf8'),/Marked fixed/);
    await page.setViewportSize({width:375,height:800});
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    await page.reload();await page.click('[data-op=open]');
    await page.waitForSelector('text=5 open rules');
    const {id}=(await (await api(page,'home')).json()).audits[0];
    const other=await browser.newPage();
    await sign(other,'other'+email,'SamplePass1234',true);
    assert.equal((await api(other,'report',{id})).status(),400);
    assert.equal(await (await api(other,'delete',{id})).json(),0);
    assert.equal((await api(other,'users')).ok(),false);
    assert.equal((await api(page,'report',{id})).status(),200);
    if(process.env.ADMIN_EMAIL){
      const admin=await browser.newPage();
      await sign(admin,process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD,false);
      await admin.click('[data-op=users]');
      await admin.locator('[data-op=toggle][data-id="'+email+'"]').click();
      await admin.waitForSelector('[data-op=toggle][data-id="'+email+'"]:has-text("Enable")');
      assert.equal((await api(page,'home')).status(),401);
      await api(admin,'toggle',{email});
    }
    console.log('PASS: URL guard, signup, demo, workflow, download, mobile width, persistence, account isolation and configured admin checks');
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
