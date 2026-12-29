export const SIZE = 432;
export const MAX_ICONS = 200;
export const MAX_BODY = 80 * 1024 * 1024;
export const MAX_CODE = 2100000000;

const packagePattern = /^[a-zA-Z][\w]*(?:\.[a-zA-Z][\w]*)+$/;
const classPattern = /^[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)+$/;
const namePattern = /^[^\x00-\x1f\x7f\ufffe\uffff\ud800-\udfff]+$/u;

export function check(test, message) {
  if (!test) throw new Error(message);
}

export function cleanName(value, field, max = 32) {
  check(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max &&
    namePattern.test(value), field + '应为 1 到 ' + max + ' 个字符，不能含有控制字符');
  return value.trim();
}

export function cleanPackage(value) {
  check(typeof value === 'string' && value.length <= 180 && packagePattern.test(value),
    '请填写有效的 Android 包名，例如 com.example.app');
  return value;
}

export function cleanSettings(input) {
  const name = cleanName(input.name, '图标包名称');
  const packageId = cleanPackage(input.packageId);
  check(!/^(android|com\.android)(\.|$)/.test(packageId), '请避开系统保留的图标包包名');
  check(typeof input.version === 'string' && /^[\w][\w.+-]{0,31}$/.test(input.version),
    '版本名称应为 1 到 32 位字母、数字、点号、加号、短横线或下划线');
  check(Number.isSafeInteger(input.code) && input.code >= 1 && input.code <= MAX_CODE,
    '版本号应为 1 到 ' + MAX_CODE + ' 的整数');
  return { name, packageId, version: input.version, code: input.code };
}

export function cleanApp(app) {
  const label = cleanName(app.label, '应用名称', 48);
  const pkg = cleanPackage(app.pkg);
  check(Array.isArray(app.activities) && app.activities.length > 0 && app.activities.length <= 32,
    label + ' 需要 1 到 32 个启动 Activity');
  const activities = app.activities.map(value => {
    check(typeof value === 'string', '启动 Activity 格式不正确');
    let name = value.trim();
    if (name.startsWith(pkg + '/')) name = name.slice(pkg.length + 1);
    if (name.startsWith('.')) name = pkg + name;
    else if (!name.includes('.')) name = pkg + '.' + name;
    check(name.length <= 420 && classPattern.test(name), label + ' 的启动 Activity 格式不正确');
    return name;
  });
  return { label, pkg, activities: [...new Set(activities)] };
}

export function cleanPack(data) {
  const settings = cleanSettings(data);
  check(Array.isArray(data.icons) && data.icons.length <= MAX_ICONS, '最多可添加 ' + MAX_ICONS + ' 个图标');
  const used = new Set();
  const icons = data.icons.map(item => {
    const app = cleanApp(item);
    check(app.pkg !== settings.packageId, '图标包包名不能与目标应用相同');
    for (const activity of app.activities) {
      const key = app.pkg + '/' + activity;
      check(!used.has(key), '重复的启动入口 ' + key);
      used.add(key);
    }
    return app;
  });
  return { ...settings, icons };
}

export function parseComponents(raw) {
  const apps = new Map();
  for (const line of raw.split(/\r?\n/)) {
    const pair = line.trim().split('/');
    if (pair.length !== 2 || !packagePattern.test(pair[0])) continue;
    const [pkg, entry] = pair;
    const name = entry.startsWith('.') ? pkg + entry : entry;
    if (!classPattern.test(name)) continue;
    if (!apps.has(pkg)) apps.set(pkg, new Set());
    apps.get(pkg).add(name);
  }
  return [...apps].map(([pkg, entries]) => ({ pkg, activities: [...entries] }));
}

// Retain aliases for older versions. With multiple icons for the same package
// there is no unambiguous destination, so leave those for manual editing.
export function matchComponents(project, device) {
  const lookup = new Map(device.map(app => [app.pkg, app.activities]));
  const counts = new Map();
  for (const { pkg } of project.icons) counts.set(pkg, (counts.get(pkg) || 0) + 1);
  const updates = [], skipped = [];
  const icons = project.icons.map(icon => {
    const entries = lookup.get(icon.pkg);
    if (!entries || counts.get(icon.pkg) !== 1) {
      skipped.push(icon.label);
      return icon;
    }
    const missing = entries.filter(name => !icon.activities.includes(name));
    if (missing.length) updates.push({icon, missing});
    return {...icon, activities:[...icon.activities, ...missing]};
  });
  cleanPack({...project, icons});
  return {updates, skipped};
}
