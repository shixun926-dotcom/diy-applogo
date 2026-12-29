import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { join } from 'node:path';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { buildApk, mappings } from '../lib/build.mjs';
import { detectTools, execute } from '../lib/android.mjs';
import { cleanPack, parseComponents, matchComponents, SIZE } from '../web/model.mjs';

function flatPNG() {
  function uint(i) {
    const n = Buffer.alloc(4);
    n.writeUInt32BE(i);
    return n;
  }
  function chunk(id, data) {
    const body = Buffer.concat([Buffer.from(id), data]);
    return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
  }
  const row = Buffer.alloc(1 + SIZE * 3, 200);
  row[0] = 0;
  const bytes = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([uint(SIZE), uint(SIZE), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(Buffer.concat(Array(SIZE).fill(row)))),
    chunk('IEND', Buffer.alloc(0))
  ]);
  return 'data:image/png;base64,' + bytes.toString('base64');
}

const item = { label:'示例应用', pkg:'example.test', activities:['.Main', 'example.test/other.Start$Alias'], png: flatPNG() };
const pack = { name:'图标 & "Colors" 100%', version:'1.0', code:1, packageId:'io.studio.test', icons:[item] };

test('normalize components and reject repeated or unsafe values', () => {
  const result = cleanPack(pack);
  assert.deepEqual(result.icons[0].activities, ['example.test.Main', 'other.Start$Alias']);
  assert.match(mappings(result.icons).appfilter, /ComponentInfo\{example.test\/other.Start\$Alias\}/);
  assert.throws(() => cleanPack({...pack, icons:[item, item]}), /重复/);
  assert.throws(() => cleanPack({...pack, packageId: '../file'}), /包名/);
  assert.throws(() => cleanPack({...pack, icons:[{ ...item, activities:['.Bad"'] }]}), /Activity/);
  assert.throws(() => cleanPack({...pack, packageId:item.pkg}), /目标应用/);
  assert.throws(() => cleanPack({...pack, code:1.2}), /版本号/);
});

test('parse adb launcher aliases', () => {
  assert.deepEqual(parseComponents('2 activities:\r\n  example.test/.Main\r\nexample.test/other.Start$Alias\nexample.test/.Main\n'), [
    {pkg:item.pkg, activities:['example.test.Main', 'other.Start$Alias']}
  ]);
});

test('device matching preserves old aliases and skips ambiguous mappings', () => {
  const current = cleanPack(pack);
  const device = parseComponents('example.test/.Main\nexample.test/.Extra');
  const {updates} = matchComponents(current, device);
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0].missing, ['example.test.Extra']);
  assert.equal(current.icons[0].activities.length, 2);
  current.icons.push({...item, activities:['example.test.Other']});
  assert.equal(matchComponents(current, device).updates.length, 0);
  assert.equal(matchComponents(current, []).skipped.length, 2);
});

test('sign a real APK twice, verify package, alignment, files and key reuse', async t => {
  const tools = await detectTools();
  const dir = await mkdtemp(join(process.cwd(), '.test-'));
  t.after(() => rm(dir, { recursive:true, force:true }));
  await assert.rejects(buildApk({...pack, icons:[{...item, png:'invalid'}]}, tools, dir), /PNG/);
  const first = await buildApk(pack, tools, dir);
  const key = join(dir, '.local', 'signing', 'pack.p12');
  const cert = await readFile(key);
  const info = await execute('dump', tools.aapt2, ['dump', 'badging', first.path]);
  assert.match(info, /package: name='io.studio.test'/);
  assert.match(info, /targetSdkVersion:'36'/);
  assert.match(info, /studio.icons.PackActivity/);
  assert.doesNotMatch(info, /uses-permission:/);
  const entries = await execute('list', tools.aapt, ['list', first.path]);
  for (const file of ['classes.dex','assets/appfilter.xml','assets/drawable.xml','res/xml/appfilter.xml','res/xml/drawable.xml','icon_0.png']) {
    assert.ok(entries.includes(file), file);
  }
  const second = await buildApk({...pack, code:2}, tools, dir);
  assert.deepEqual(await readFile(key), cert);
  assert.notEqual(first.name, second.name);
  assert.deepEqual(await readdir(join(dir, '.local')), ['signing']);
});
