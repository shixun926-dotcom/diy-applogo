import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, readdirSync } from 'node:fs';
import { join, delimiter } from 'node:path';
import { check, parseComponents } from '../web/model.mjs';

const exec = promisify(execFile);
const win = process.platform === 'win32';
const binary = name => win ? name + '.exe' : name;
const env = process.env;

function findSdk() {
  const roots = [
    env.ANDROID_HOME, env.ANDROID_SDK_ROOT,
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Android', 'Sdk'),
    win && 'D:\\ProgramData\\toolchain\\android-sdk',
    env.HOME && join(env.HOME, 'Android', 'Sdk'),
    env.HOME && join(env.HOME, 'Library', 'Android', 'sdk')
  ].filter(Boolean);
  for (const root of roots) {
    const jar = join(root, 'platforms', 'android-36', 'android.jar');
    const builds = join(root, 'build-tools');
    if (!existsSync(jar) || !existsSync(builds)) continue;
    const versions = readdirSync(builds).filter(v => /^\d+\.\d+\.\d+$/.test(v) && parseInt(v) >= 35);
    versions.sort((a,b) => b.localeCompare(a, 'en', { numeric: true }));
    for (const version of versions) {
      const dir = join(builds, version);
      const files = {
        aapt: join(dir, binary('aapt')), aapt2: join(dir, binary('aapt2')),
        align: join(dir, binary('zipalign')), signer: join(dir, 'lib', 'apksigner.jar'),
        d8: join(dir, 'lib', 'd8.jar')
      };
      if (Object.values(files).every(f => existsSync(f))) {
        const adb = join(root, 'platform-tools', binary('adb'));
        return { ...files, jar, version, adb: existsSync(adb) ? adb : null };
      }
    }
  }
}

function findJdk() {
  const dirs = [env.JAVA_HOME && join(env.JAVA_HOME, 'bin'), ...(env.PATH || '').split(delimiter)].filter(Boolean);
  for (const dir of dirs) {
    const entries = ['java', 'javac', 'keytool'].map(name => join(dir, binary(name)));
    if (entries.every(f => existsSync(f))) {
      const [java, javac, keytool] = entries;
      return { java, javac, keytool };
    }
  }
}

export async function execute(step, program, args, cwd, options = {}) {
  try {
    const { stdout } = await exec(program, args, {
      cwd, timeout: 90000, maxBuffer: 4 * 1024 * 1024, windowsHide: true, ...options
    });
    return stdout;
  } catch (error) {
    const detail = error.killed ? '执行超时' : (error.stderr || error.stdout || error.code || '执行失败');
    throw new Error(step + '失败，' + String(detail).trim().slice(-1100));
  }
}

export async function detectTools() {
  const sdk = findSdk();
  const jdk = findJdk();
  check(sdk, '需要 Android SDK Platform 36 和 Build Tools 35+，请设置 ANDROID_HOME 后重启');
  check(jdk, '需要 JDK 17 或更高版本，请设置 JAVA_HOME 后重启');
  const version = await execute('检查 JDK', jdk.javac, ['-version']);
  check(Number(version.match(/javac (\d+)/)?.[1]) >= 17, '需要 JDK 17 或更高版本');
  await execute('检查 AAPT2', sdk.aapt2, ['version']);
  return { ...jdk, ...sdk };
}

export async function phoneApps(tools) {
  check(tools.adb, '请先安装 Android SDK Platform Tools');
  const list = await execute('连接手机', tools.adb, ['devices'], undefined, { timeout: 15000 });
  const devices = list.split(/\r?\n/).filter(line => /\sdevice\s*$/.test(line));
  check(devices.length <= 1, '检测到多台设备，请只保留一台已授权的手机');
  check(devices.length === 1, list.includes('unauthorized') ? '请在手机上确认这台电脑的 USB 调试授权后重试' :
    '未检测到已授权的手机，请检查数据线及 USB 调试连接');
  const raw = await execute('读取启动入口', tools.adb, [
    'shell', 'cmd', 'package', 'query-activities', '--brief', '--components', '--user', 'current',
    '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER'
  ], undefined, { timeout: 20000 });
  const apps = parseComponents(raw);
  check(apps.length, '没有读取到应用，请确认手机支持通过 ADB 查询启动入口');
  return apps;
}
