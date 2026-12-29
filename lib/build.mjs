import { randomBytes, randomUUID } from 'node:crypto';
import { access, mkdir, mkdtemp, readFile, rename, rm, writeFile, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, cleanPack, SIZE } from '../web/model.mjs';
import { execute } from './android.mjs';

const android = fileURLToPath(new URL('../android/', import.meta.url));
const header = 'data:image/png;base64,';
const signature = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const trailer = Buffer.from('0000000049454e44ae426082', 'hex');

function png(value) {
  check(typeof value === 'string' && value.startsWith(header) && value.length < 1500000, '需要 PNG 图标');
  const image = Buffer.from(value.slice(header.length), 'base64');
  check(image.length >= 64 && image.subarray(0, 16).equals(signature) &&
    image.readUInt32BE(16) === SIZE && image.readUInt32BE(20) === SIZE &&
    image.subarray(-12).equals(trailer), '图标必须为完整的 ' + SIZE + ' × ' + SIZE + ' PNG');
  return image;
}

const xml = str => str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'", '&apos;');
const xmlStart = '<?xml version="1.0" encoding="utf-8"?>\n';
const resources = lines => xmlStart + '<resources>\n' + lines.join('\n') + '\n</resources>\n';

export function mappings(icons, { pad = 0, themeSlots = 0 } = {}) {
  const iconName = i => 'icon_' + (pad > 0 ? String(i).padStart(pad, '0') : i);
  const filter = [], drawable = ['  <version>1</version>', '  <category title="文和图库" />'], labels = [], array = [];
  icons.forEach(({ activities, pkg, label }, i) => {
    const name = iconName(i);
    for (const activity of activities) {
      filter.push(`  <item component="ComponentInfo{${pkg}/${activity}}" drawable="${name}" />`);
    }
    drawable.push(`  <item drawable="${name}" />`);
    labels.push(label);
    array.push(`    <item>${name}</item>`);
  });
  const arrayBlocks = [
    '  <string-array name="icon_pack" translatable="false">', ...array, '  </string-array>',
    '  <string-array name="all" translatable="false">', ...array, '  </string-array>',
    '  <string-array name="icon_filters" translatable="false">', '    <item>all</item>', '  </string-array>'
  ];
  if (themeSlots > 0) {
    // OplusLauncher caches array/theme_iconpack once per package name for the process lifetime,
    // then dynamically resolves each slot against current Resources and skips absent IDs.
    const slots = Array.from({ length: themeSlots }, (_, i) => `    <item>${iconName(i)}</item>`);
    arrayBlocks.unshift('  <string-array name="theme_iconpack" translatable="false">', ...slots, '  </string-array>');
  }
  return {
    appfilter: resources(filter), drawable: resources(drawable), labels: labels.join('\n'),
    arrays: resources(arrayBlocks)
  };
}

export function manifest(pack) {
  const themeActions = [
    'org.adw.ActivityStarter.THEMES', 'org.adw.launcher.THEMES',
    'org.adw.launcher.icons.ACTION_PICK_ICON', 'net.oneplus.launcher.icons.ACTION_PICK_ICON',
    'com.oneplus.launcher.THEME', 'com.anddoes.launcher.THEME', 'com.teslacoilsw.launcher.THEME',
    'com.gau.go.launcherex.theme', 'ginlemon.smartlauncher.THEMES', 'ch.deletescape.lawnchair.ICONPACK',
    'com.dlto.atom.launcher.THEME', 'com.lge.launcher2.THEME', 'com.sonymobile.home.ICON_PACK',
    'com.phonemetra.turbo.launcher.THEMES', 'com.phonemetra.turbo.launcher.icons.ACTION_PICK_ICON',
    'com.gridappsinc.launcher.theme.apk_action'
  ];
  const filters = [
    `      <intent-filter>
        <action android:name="android.intent.action.MAIN"/>
        <category android:name="android.intent.category.LAUNCHER"/>
      </intent-filter>`,
    `      <intent-filter>
        <action android:name="com.novalauncher.THEME"/>
        <category android:name="android.intent.category.DEFAULT"/>
        <category android:name="com.novalauncher.category.CUSTOM_ICON_PICKER"/>
      </intent-filter>`,
    ...themeActions.map(action => `      <intent-filter>
        <action android:name="${action}"/>
        <category android:name="android.intent.category.DEFAULT"/>
      </intent-filter>`)
  ];
  for (const category of ['com.anddoes.launcher.THEME', 'com.teslacoilsw.launcher.THEME',
    'com.fede.launcher.THEME_ICONPACK', 'com.gau.go.launcherex.theme',
    'com.novalauncher.THEME', 'org.adw.launcher.THEMES']) {
    filters.push(`      <intent-filter>
        <action android:name="android.intent.action.MAIN"/>
        <category android:name="${category}"/>
        <category android:name="android.intent.category.DEFAULT"/>
      </intent-filter>`);
  }
  return xmlStart + `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${pack.packageId}" android:versionCode="${pack.code}" android:versionName="${pack.version}">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="36"/>
  <application android:label="@string/app_name" android:icon="@drawable/pack_logo"
      android:theme="@android:style/Theme.Material.Light.NoActionBar" android:allowBackup="false">
    <activity android:name="studio.icons.PackActivity" android:exported="true">
${filters.join('\n')}
    </activity>
  </application>
</manifest>`;
}

async function writeResources(dir, pack, images) {
  for (const sub of ['assets', 'res/drawable-nodpi', 'res/xml', 'res/values']) {
    await mkdir(join(dir, sub), { recursive:true });
  }
  const put = (path, body) => writeFile(join(dir, path), body);
  const map = mappings(pack.icons);
  await put('AndroidManifest.xml', manifest(pack));
  await put('assets/labels.txt', map.labels);
  await put('res/values/arrays.xml', map.arrays);
  // AAPT parses an additional string-escape layer after XML decoding.
  const label = xml(pack.name.replaceAll('\\', '\\\\').replaceAll('"', '\\"'));
  await put('res/values/strings.xml', resources([
    `  <string name="app_name" formatted="false">"${label}"</string>`,
    `  <string name="theme_title" formatted="false">"${label}"</string>`
  ]));
  await copyFile(join(android, 'pack_logo.png'), join(dir, 'res/drawable-nodpi/pack_logo.png'));
  for (const folder of ['res/xml', 'assets']) {
    await put(folder + '/appfilter.xml', map.appfilter);
    await put(folder + '/drawable.xml', map.drawable);
  }
  for (const [index, image] of images.entries()) await put('res/drawable-nodpi/icon_' + index + '.png', image);
}

export async function signingKey(root, dir, tools) {
  const signing = join(root, 'signing');
  const store = join(signing, 'pack.p12');
  try {
    await access(signing);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const temp = join(dir, 'new-key');
    await mkdir(temp, { mode: 0o700 });
    const password = randomBytes(32).toString('hex');
    await writeFile(join(temp, 'password'), password, { mode: 0o600 });
    await execute('生成本地签名', tools.keytool, [
      '-genkeypair', '-alias', 'iconpack', '-storetype', 'PKCS12', '-keystore', 'pack.p12',
      '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-dname', 'CN=Wenhe Studio',
      '-storepass:env', 'PACK_STORE_PASS', '-noprompt'
    ], temp, { env: { ...process.env, PACK_STORE_PASS: password } });
    // Install both files together. Never replace an existing key.
    await rename(temp, signing);
  }
  try {
    await access(store);
    const password = (await readFile(join(signing, 'password'), 'utf8')).trim();
    check(password, '签名密码缺失');
    return { store, password };
  } catch {
    throw new Error('本机签名文件不完整，请从备份恢复 .local/signing 文件夹');
  }
}

export async function buildApk(data, tools, base) {
  const pack = cleanPack(data);
  check(pack.icons.length > 0, '请先添加应用');
  const images = data.icons.map(item => png(item.png));
  const local = resolve(base, '.local'), output = resolve(base, 'output');
  await mkdir(local, { recursive: true, mode: 0o700 });
  await mkdir(output, { recursive: true });
  const dir = await mkdtemp(join(local, 'build-'));
  const run = (step, program, args, options) => execute(step, program, args, dir, options);
  try {
    await writeResources(dir, pack, images);
    await run('编译图标', tools.aapt2, ['compile', '--dir', 'res', '-o', 'res.zip']);
    await run('链接资源', tools.aapt2, ['link', '-o', 'raw.apk', '-I', tools.jar,
      '--manifest', 'AndroidManifest.xml', '-A', 'assets', 'res.zip']);
    await run('编译图标包页面', tools.javac, ['-encoding', 'UTF-8', '--release', '8', '-classpath',
      tools.jar, '-d', '.', join(android, 'PackActivity.java')]);
    await run('生成 DEX', tools.java, ['-cp', tools.d8, 'com.android.tools.r8.D8', '--min-api', '26',
      '--lib', tools.jar, '--output', '.', 'studio/icons/PackActivity.class']);
    await run('合并 DEX', tools.aapt, ['add', 'raw.apk', 'classes.dex']);
    await run('对齐 APK', tools.align, ['-f', '4', 'raw.apk', 'aligned.apk']);
    const { store, password } = await signingKey(local, dir, tools);
    await run('签名 APK', tools.java, ['-jar', tools.signer, 'sign', '--ks', store,
      '--ks-key-alias', 'iconpack', '--ks-pass', 'env:PACK_STORE_PASS', '--v4-signing-enabled', 'false',
      '--out', 'signed.apk', 'aligned.apk'], { env: { ...process.env, PACK_STORE_PASS: password } });
    await run('校验对齐', tools.align, ['-c', '4', 'signed.apk']);
    await run('校验签名', tools.java, ['-jar', tools.signer, 'verify', '--verbose', 'signed.apk']);
    const name = pack.packageId + '-v' + pack.code + '-' + randomUUID().slice(0,8) + '.apk';
    const path = join(output, name);
    await rename(join(dir, 'signed.apk'), path);
    return { path, name };
  } finally {
    await rm(dir, { recursive:true, force:true, maxRetries:3 });
  }
}
