import { mkdir, readFile, writeFile, copyFile, mkdtemp, readdir, rm, rename, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectTools, execute } from '../lib/android.mjs';
import { manifest, mappings, signingKey } from '../lib/build.mjs';
import { cleanApp } from '../web/model.mjs';
import { presets, sampleCount } from '../web/presets.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const mobile = join(root,'mobile');
const local = join(root,'.local');
const vendor = join(mobile,'vendor','apksig-8.13.1.jar');
const tools = await detectTools();
const max = 128;
const logo = join(root,'android','pack_logo.png');
const viewer = join(root,'android','PackActivity.java');
const out = join(root,'output');
await mkdir(local,{recursive:true});
await mkdir(out,{recursive:true});
const work = await mkdtemp(join(local,'mobile-'));
const run = (name, exe, args, cwd=work, opts) => execute(name,exe,args,cwd,opts);
const src = async name => (await readdir(join(mobile,name))).filter(f=>f.endsWith('.java')).map(f=>join(mobile,name,f));
const javac = async (folder, sources, cp) => {
  await mkdir(folder,{recursive:true});
  await run('编译 Java',tools.javac,['--release','8','-encoding','UTF-8','-cp',cp.join(delimiter),'-d',folder,...sources]);
};
async function dex(folder, files, api) {
  await run('生成 DEX',tools.java,['-cp',tools.d8,'com.android.tools.r8.D8','--min-api',String(api),
    '--lib',tools.jar,'--output',folder,...files],work,{timeout:150000});
}
const exists = path => access(path).then(()=>true,()=>false);

async function templates() {
  const hash = createHash('sha256').update(tools.version);
  for (const file of [fileURLToPath(import.meta.url),viewer,logo,join(root,'lib','build.mjs')]) hash.update(await readFile(file));
  const cache = join(local,'album-' + hash.digest('hex').slice(0,12));
  if (await exists(cache)) return cache;
  const assets = join(work,'templates');
  await mkdir(assets);
  const classes = join(work,'viewer');
  await javac(classes,[viewer],[tools.jar]);
  await dex(classes,[join(classes,'studio','icons','PackActivity.class')],26);
  await copyFile(join(classes,'classes.dex'),join(assets,'viewer.bin'));
  await copyFile(logo,join(assets,'logo.bin'));
  await writeFile(join(work,'album.xml'),manifest({
    packageId:'app.wenhe.album',name:'文和相册',version:'1.0.0000',code:0x36412e5a
  }));
  // AAPT2 compiles one table per count so no empty cells end up in ColorOS's icon picker.
  // Use a 1x1 placeholder for pack_logo.png inside each template; PackWriter injects logo.bin once at build time.
  const blank = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  let cursor = 0;
  async function worker() {
    while (cursor<max) {
      const n = ++cursor;
      const d = join(work,'n'+n);
      for (const name of ['assets','res/values','res/drawable-nodpi','res/drawable-xxhdpi','res/xml']) await mkdir(join(d,name),{recursive:true});
      const map = mappings(Array.from({length:n},(_,i)=>({pkg:'app.wenhe.icon'+i,
        activities:['app.wenhe.icon'+i+'.Main'],label:'Photo'})), { pad: 3, themeSlots: max });
      await writeFile(join(d,'res/drawable-nodpi/pack_logo.png'),blank);
      await writeFile(join(d,'res/values/strings.xml'),
        '<resources><string name="app_name">文和相册</string><string name="theme_title">文和相册</string></resources>');
      await writeFile(join(d,'res/values/arrays.xml'),map.arrays);
      for (const name of ['drawable','appfilter']) for (const folder of ['assets','res/xml']) {
        await writeFile(join(d,folder,name+'.xml'),map[name]);
      }
      for (let i=0;i<n;i++) await writeFile(join(d,'res/drawable-xxhdpi/icon_'+String(i).padStart(3,'0')+'.png'),blank);
      await run('编译图标模板',tools.aapt2,['compile','--dir','res','--no-crunch','-o','resources.zip'],d);
      await run('生成图标模板',tools.aapt2,['link','-I',tools.jar,'--manifest',join(work,'album.xml'),
        '-A','assets','-o',join(assets,n+'.bin'),'resources.zip'],d);
    }
  }
  await Promise.all(Array.from({length:8},worker));
  await rename(assets,cache);
  return cache;
}

async function build(assets, key) {
  for (const sub of ['res/drawable-nodpi','res/values','res/xml','studio-assets']) {
    await mkdir(join(work,sub),{recursive:true});
  }
  await copyFile(logo,join(work,'res/drawable-nodpi/pack_logo.png'));
  await copyFile(join(mobile,'styles.xml'),join(work,'res/values/styles.xml'));
  await writeFile(join(work,'res/values/strings.xml'),
    '<resources><string name="app_name">文和图标包</string><string name="theme_title">文和图标包</string></resources>');
  const starterIcons = presets.slice(0, sampleCount).map(cleanApp);
  const starterMap = mappings(starterIcons);
  await writeFile(join(work,'res/values/arrays.xml'),starterMap.arrays);
  for (const name of ['drawable','appfilter']) {
    await writeFile(join(work,'res/xml',name+'.xml'),starterMap[name]);
    await writeFile(join(work,'studio-assets',name+'.xml'),starterMap[name]);
  }
  for (let i=0; i<starterIcons.length; i++) {
    await copyFile(join(mobile,'builtin','icon_'+i+'.png'),join(work,'res/drawable-nodpi','icon_'+i+'.png'));
  }
  for (const entry of await readdir(assets)) {
    await copyFile(join(assets,entry),join(work,'studio-assets',entry));
  }
  await copyFile(join(mobile,'vendor','NOTICE.txt'),join(work,'NOTICE.txt'));
  await run('编译资源',tools.aapt2,['compile','--dir','res','--no-crunch','-o','res.zip']);
  await run('链接资源',tools.aapt2,['link','-o','raw.apk','-I',tools.jar,
    '--manifest',join(mobile,'AndroidManifest.xml'),'-A',join(work,'studio-assets'),'res.zip']);
  const classes = join(work,'classes');
  await javac(classes,[...await src('core'),...await src('app')],[tools.jar,vendor]);
  const dir = join(classes,'studio/photo');
  const files = (await readdir(dir)).filter(n=>n.endsWith('.class')).map(n=>join(dir,n));
  await dex(work,[...files,vendor],33);
  await run('加入代码',tools.aapt,['add','raw.apk','classes.dex','NOTICE.txt']);
  await run('对齐',tools.align,['-f','4','raw.apk','aligned.apk']);
  await run('签名',tools.java,['-jar',tools.signer,'sign','--ks',key.store,'--ks-key-alias','iconpack',
    '--ks-pass','env:PACK_STORE_PASS','--v4-signing-enabled','false','--out','studio.apk','aligned.apk'],
    work,{env:{...process.env,PACK_STORE_PASS:key.password}});
  const studioApk = join(work,'studio.apk');
  const studioInfo = await inspect(studioApk,'app.iconforge.studio');
  const studioManifest = await run('检查主包清单',tools.aapt2,['dump','xmltree',studioApk,'--file','AndroidManifest.xml']);
  const studioFilter = await run('检查主包映射',tools.aapt2,['dump','xmltree',studioApk,'--file','res/xml/appfilter.xml']);
  const studioDrawables = await run('检查主包列表',tools.aapt2,['dump','xmltree',studioApk,'--file','res/xml/drawable.xml']);
  const studioEntries = await run('检查主包文件',tools.aapt,['list',studioApk]);
  for (const required of ['org.adw.launcher.THEMES','com.anddoes.launcher.THEME','com.novalauncher.THEME','net.oneplus.launcher.icons.ACTION_PICK_ICON']) {
    if (!studioManifest.includes(required)) throw Error('主包缺少图标包声明: '+required);
  }
  if (!studioInfo.includes("application-label:'文和图标包'") ||
      !studioEntries.includes('res/drawable-nodpi-v4/pack_logo.png') ||
      !studioEntries.includes('assets/'+max+'.bin') ||
      !studioEntries.includes('assets/logo.bin') ||
      !studioFilter.includes('ComponentInfo{com.tencent.mm/com.tencent.mm.ui.LauncherUI}') ||
      !studioDrawables.includes('E: category') ||
      studioDrawables.split('E: item').length !== starterIcons.length + 1) {
    throw Error('主包内置图标资源校验失败');
  }
  const result = join(out,'文和图标包.apk');
  await copyFile(studioApk,result);
  console.log(result);
}
async function inspect(path, id) {
  await run('检查对齐',tools.align,['-c','4',path]);
  const sig = await run('检查签名',tools.java,['-jar',tools.signer,'verify','--verbose',path]);
  const info = await run('检查软件包',tools.aapt2,['dump','badging',path]);
  if (!info.includes("name='"+id+"'") || !info.includes("targetSdkVersion:'36'") || !/v[23] scheme .*: true/.test(sig))
    throw Error('APK 验证失败\n'+info.slice(0,450)+'\n'+sig);
  return info;
}
async function test(assets,key) {
  const dir = join(work,'test');
  await javac(dir,[...await src('core'),...await src('test')],[vendor]);
  await run('测试手机打包逻辑',tools.java,['-cp',[dir,vendor].join(delimiter),'studio.photo.PackTest',
    assets,key.store],work,{env:{...process.env,PACK_STORE_PASS:key.password}});
  for (const n of [1,3,12,max]) {
    const apk = join(work,'album'+n+'.apk');
    const info = await inspect(apk,'app.wenhe.album');
    const xml = await run('检查入口映射',tools.aapt2,['dump','xmltree',apk,'--file','res/xml/appfilter.xml']);
    const list = await run('检查图标清单',tools.aapt2,['dump','xmltree',apk,'--file','res/xml/drawable.xml']);
    const resDump = await run('检查资源表',tools.aapt2,['dump','resources',apk]);
    const entries = await run('检查文件列表',tools.aapt,['list',apk]);
    const verName = '1.0.' + String(n+1).padStart(4,'0');
    if (!info.includes("versionCode='"+(n+1)+"'") || !info.includes("versionName='"+verName+"'") ||
        !info.includes("application-label:'文和相册'") ||
        !entries.includes('res/drawable-xxhdpi-v4/icon_000.png') ||
        !resDump.includes('array/theme_iconpack') || !resDump.includes('icon_127') ||
        !xml.includes('com.tencent.mm/com.tencent.mm.ui.LauncherUI') ||
        !xml.includes('drawable="icon_000"') ||
        xml.includes('app.iconforge.album/app.iconforge.album.Photo') ||
        (n > 1 && !xml.includes('app.wenhe.icon1/app.wenhe.icon1.Main')) ||
        xml.split('E: item').length!==n+1 || !list.includes('E: category') || list.split('E: item').length!==n+1) throw Error('模板验证失败 '+n);
    console.log('通过 '+n+' 个图标的 APK 签名、版本('+verName+')、128槽位缓存保护、映射及对齐检查');
  }
}
try {
  const assets = await templates();
  const key = await signingKey(local,work,tools);
  if (process.argv.includes('--test') || process.argv.includes('--test-only')) await test(assets,key);
  if (!process.argv.includes('--test-only')) await build(assets,key);
} finally {
  await rm(work,{recursive:true,force:true,maxRetries:3});
}
