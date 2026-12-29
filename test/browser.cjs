// Optional end-to-end check. Start the server first and make Playwright available to Node.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {readFile, mkdtemp, rm} = require('node:fs/promises');
const {join} = require('node:path');
const {tmpdir} = require('node:os');

(async () => {
  const browser = await chromium.launch({channel:process.env.BROWSER || 'msedge'});
  const dir = await mkdtemp(join(tmpdir(), 'icon-ui-'));
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: {width:1366,height:860} });
    page.setDefaultTimeout(8000);
    page.on('pageerror', e=>errors.push(e.message));
    const click = selector => page.click(selector);
    const confirm = () => click('#actions button:last-child');
    const count = async n => { await page.waitForFunction(n => document.querySelectorAll('#grid .tile').length === n,n); };
    await page.goto('http://127.0.0.1:' + (process.env.PORT || '4176'));
    await page.waitForSelector('#status.ready');
    await count(8);
    await click('#settings');
    await page.fill('#id','io.local.iconpack.sample');
    await page.fill('#title','文和示例');
    await confirm();
    await click('#project');
    const sampleDownload = page.waitForEvent('download');
    await click('#save');
    const sample = await sampleDownload;
    await sample.saveAs(join(dir,'sample.json'));
    await click('#add');
    await page.fill('#filter','Chrome');
    await click('.choice');
    await confirm();
    await count(9);
    await page.waitForSelector('#pages button');
    assert.equal(await page.textContent('#appname'),'Chrome');
    await click('#mapping');
    await page.fill('#activities','.Main\ncom.example.StartAlias');
    await confirm();
    await click('#upload');
    const image = await page.locator('.phone').screenshot();
    await page.setInputFiles('#picture',{ name:'测试.png',mimeType:'image/png',buffer:image });
    await page.waitForSelector('#toast');
    await click('#colors button:nth-child(4)');
    await page.locator('#scale').press('ArrowLeft');
    await page.locator('#radius').press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#saved').innerText.includes('已自动保存'));
    const src = await page.getAttribute('.tile.selected img','src');
    await page.reload();
    await count(9);
    await page.fill('#search','chrome');
    await count(1);
    await click('.tile');
    assert.equal(await page.inputValue('#scale'),'99');
    assert.equal(await page.inputValue('#radius'),'25');
    assert.ok(await page.getAttribute('.tile.selected img','src') === src, 'Image changed after reloading the draft');
    await click('#mapping');
    assert.equal(await page.inputValue('#activities'),'com.android.chrome.Main\ncom.example.StartAlias');
    await click('#close');
    await click('#reset');
    await confirm();
    assert.ok(await page.getAttribute('.tile.selected img','src') !== src, 'Reset did not restore the image');
    await click('#remove');
    await confirm();
    await count(8);
    await click('#project');
    await click('#new');
    await confirm();
    await count(0);
    assert(await page.isDisabled('#build'));
    await click('#add');
    await click('#manual');
    await page.fill('#app-pkg','com.example.sample');
    await page.fill('#label','示例');
    await page.fill('#activities','.DemoActivity');
    await confirm();
    await count(1);
    await page.setInputFiles('#open-project',join(dir,'sample.json'));
    await confirm();
    await count(8);
    // Test UI-side phone matching without connecting to a real phone.
    await page.route('**/api/apps',route => route.fulfill({json:[
      {pkg:'com.tencent.mm', activities:['com.tencent.mm.ui.LauncherUI','com.tencent.mm.TestAlias']}
    ]}));
    await click('#project');
    await click('#match');
    await confirm();
    await page.waitForSelector('#matches .info');
    await confirm();
    await click('#mapping');
    assert.equal(await page.inputValue('#activities'),'com.tencent.mm.ui.LauncherUI\ncom.tencent.mm.TestAlias');
    await click('#close');
    await page.setInputFiles('#open-project',join(dir,'sample.json'));
    await confirm();
    console.log('Editor, upload, reload, project import and export passed');
    if (process.env.BUILD_SAMPLE) {
      await click('#build');
      await page.waitForSelector('#filename, #reason',{timeout:135000});
      if (await page.locator('#reason').count()) throw Error(await page.textContent('#reason'));
      const name = await page.textContent('#filename');
      const apkDownload = page.waitForEvent('download');
      await confirm();
      const apk = await apkDownload;
      assert.deepEqual(await readFile(await apk.path()), await readFile(join('output',name)));
      console.log('APK verified',name);
      await click('#close');
      await click('#settings');
      assert.equal(await page.inputValue('#code'),'2');
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
    await rm(dir,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
