import { $, el, glyph, action, dialog, errorText, close } from './ui.mjs';
import { cleanPack, cleanSettings, cleanApp, check, matchComponents } from './model.mjs';
import { presets, sampleId, sampleArt } from './presets.mjs';

export function settings(project, commit) {
  dialog('打包设置', `
    <label class="field">图标包名称<input id="title" maxlength="32"></label>
    <label class="field">图标包包名<input id="id" spellcheck="false"></label>
    <small>与目标应用的包名分开。覆盖安装时请保持包名和签名不变。</small>
    <div class="pair">
      <label class="field">版本名称<input id="ver" maxlength="32"></label>
      <label class="field">版本号<input type="number" min="1" id="code"></label>
    </div>
    <small>每次生成成功后，版本号会自动加 1。</small>
    <p class="info">ColorOS 16.0.1+ · Android 16 (API 36)<br>图标输出为 432 × 432 PNG，使用本机密钥签名。</p>`);
  $('title').value = project.name;
  $('id').value = project.packageId;
  $('ver').value = project.version;
  $('code').value = project.code;
  action('取消');
  action('保存设置', () => {
    const config = cleanSettings({name:$('title').value,packageId:$('id').value.trim(),
      version:$('ver').value.trim(),code:Number($('code').value)});
    cleanPack({...project,...config});
    commit(config);
    close();
  },'primary');
}

let deviceApps = [];
async function fromPhone() {
  const res = await fetch('/api/apps', {method:'POST', headers:{'Content-Type':'application/json'},body:'{}'});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data.map(app => {
    const known = presets.find(p => p.pkg === app.pkg);
    return { ...app, label: known?.label || app.pkg.split('.').pop().slice(0,48) };
  });
}

export function matchDevice(project, commit) {
  dialog('匹配手机应用', `<p>连接一台已授权 USB 调试的手机。工具会读取当前用户的桌面启动入口，按包名检查当前项目。</p>
    <p class="info">确认后只补充缺少的入口，保留原来的映射和图标。不会安装应用或修改手机设置。</p>`);
  action('取消');
  const scan = action('读取手机应用', async () => {
    scan.textContent = '正在读取…';
    try {
      const apps = await fromPhone();
      if (!scan.isConnected || !$('modal').open) return;
      const { updates, skipped } = matchComponents(project, apps);
      dialog('匹配结果','<p id="summary"></p><div id="matches"></div><small id="skipped"></small>');
      $('summary').textContent = '共检查 ' + project.icons.length + ' 个图标，可为 ' + updates.length + ' 个应用补充入口。';
      for (const {icon, missing} of updates) {
        const line = el('div','info',icon.label);
        line.append(el('small','',missing.join('、')));
        $('matches').append(line);
      }
      if (skipped.length) $('skipped').textContent = '未找到对应包名或同一包名有多个图标，已跳过 ' + skipped.join('、');
      action(updates.length ? '取消' : '完成');
      if (updates.length) action('补充启动入口', () => {
        for (const {icon, missing} of updates) icon.activities.push(...missing);
        commit();
        close();
      },'primary');
    } finally { scan.textContent = '读取手机应用'; }
  }, 'primary');
}

export function manual(commit, current) {
  dialog(current ? '编辑应用映射' : '手动添加应用', `
    <label class="field">应用名称<input id="label" placeholder="例如 微信" maxlength="48"></label>
    <label class="field">应用包名<input id="app-pkg" placeholder="com.tencent.mm" spellcheck="false"></label>
    <label class="field">启动 Activity<textarea id="activities" rows="3" placeholder="com.tencent.mm.ui.LauncherUI" spellcheck="false"></textarea></label>
    <small>每行一个启动入口，可写完整类名或 .ui.LauncherUI。应用名称只用于图标包内识别。</small>
    <div class="info">预设与手机不一致时，可用已授权 USB 调试的手机读取当前包名的启动入口。
    <button id="resolve" class="btn small">${glyph('phone')}从手机读取</button></div>`);
  if (current) {
    $('label').value = current.label;
    $('app-pkg').value = current.pkg;
    $('activities').value = current.activities.join('\n');
  }
  $('resolve').onclick = async e => {
    const button = e.currentTarget;
    const pkg = $('app-pkg').value.trim();
    errorText();
    button.disabled = true;
    try {
      check(pkg, '请先填写应用包名');
      const item = (await fromPhone()).find(app => app.pkg === pkg);
      if (!button.isConnected || !$('modal').open) return;
      check(pkg === $('app-pkg').value.trim(), '包名已变化，请重新读取');
      check(item, '没有找到对应包名的桌面入口');
      $('activities').value = item.activities.join('\n');
      if (!$('label').value) $('label').value = item.label;
      button.textContent = '已读取 ' + item.activities.length + ' 个入口';
    } catch (err) { if (button.isConnected) errorText(err.message); }
    finally { button.disabled = false; }
  };
  action('取消');
  action(current ? '保存' : '添加应用', async () => {
    const item = cleanApp({ label:$('label').value, pkg:$('app-pkg').value.trim(),
      activities:$('activities').value.split('\n').map(s=>s.trim()).filter(Boolean) });
    await commit([item]);
    close();
  },'primary');
}

export function picker(project, commit) {
  dialog('添加应用', `
    <div class="tabs"><button class="active" id="local">常用应用</button><button id="device">从手机读取</button><button id="manual">手动填写</button></div>
    <div id="connect" hidden><p>连接一台已授权 USB 调试的手机。只查询当前用户的桌面启动入口，结果仅在本机显示。</p>
      <button class="btn small" id="scan">${glyph('phone')}读取手机应用</button></div>
    <label class="search">${glyph('search')}<input type="search" id="filter" placeholder="搜索名称或包名"></label>
    <div id="choices"></div>
    <small>可多选。没有内置图标的应用会先使用首字图标，可在编辑区替换。</small>`);
  let phone = false;
  const selected = new Map();
  const choices = $('choices');
  const existing = new Set(project.icons.map(icon => icon.pkg));
  action('取消');
  const submit = action('添加应用', async () => {
    await commit([...selected.values()]);
    close();
  },'primary');
  function update() {
    submit.disabled = selected.size === 0;
    submit.textContent = '添加应用' + (selected.size ? ' (' + selected.size + ')' : '');
  }
  function show() {
    choices.replaceChildren();
    const query = $('filter').value.trim().toLowerCase();
    const list = phone ? deviceApps : presets;
    for (const app of list) {
      if (!(app.label + ' ' + app.pkg).toLowerCase().includes(query)) continue;
      const label = el('label','choice');
      const id = sampleId(app.pkg);
      const image = id < 0 ? el('span','letter',Array.from(app.label)[0]) : el('img');
      if (id >= 0) { image.src = sampleArt[id]; image.alt = ''; }
      const lines = el('div', '', app.label);
      lines.append(el('small','',app.pkg));
      const input = el('input');
      input.type = 'checkbox';
      input.disabled = existing.has(app.pkg);
      input.checked = input.disabled || selected.has(app.pkg);
      input.onchange = () => {
        if (input.checked) selected.set(app.pkg,app); else selected.delete(app.pkg);
        update();
      };
      label.append(image, lines, el('span','spacer'),input);
      choices.append(label);
    }
    if (!choices.children.length) choices.append(el('div','empty',phone && !list.length ? '请先读取手机应用' : '没有找到应用，可切换到手动填写'));
    choices.scrollTop = 0;
    update();
  }
  function tab(isPhone) {
    phone = isPhone;
    selected.clear();
    errorText();
    $('filter').value = '';
    $('connect').hidden = !phone;
    $('local').classList.toggle('active', !phone);
    $('device').classList.toggle('active', phone);
    show();
  }
  $('manual').onclick = () => manual(commit);
  $('local').onclick = () => tab(false);
  $('device').onclick = () => tab(true);
  $('filter').oninput = show;
  $('scan').onclick = async e => {
    const button = e.currentTarget;
    button.disabled = true;
    errorText();
    button.textContent = '正在读取…';
    try {
      deviceApps = await fromPhone();
      if (choices.isConnected && phone) { selected.clear(); show(); }
    } catch (err) { if (choices.isConnected && phone) errorText(err.message); }
    finally {
      button.disabled = false;
      button.textContent = '重新读取';
    }
  };
  show();
}

export function help() {
  dialog('使用指南', `
    <h3>1　选择需要更换图标的应用</h3><p>初始项目包含 8 个可编辑示例。只想换个别应用时，请从「项目」新建空白项目，再添加应用。预设可能随版本变化，点击编辑区的包名可修改启动入口。</p>
    <h3>2　编辑并保存</h3><p>点击应用后上传图片，或直接把图片拖到对应图标上。调整缩放、圆角和背景。底色会出现在图片的透明区域或缩小后的留白处。重置会恢复默认图案及样式。</p>
    <h3>3　生成并安装 APK</h3><p>检查打包设置，生成后将 APK 传到手机，按系统提示安装。长按桌面空白处进入「图标」，或在设置中搜索「图标」，选择图标包并应用。</p>
    <h3>4　如果没有替换</h3><p>请先确认系统桌面支持第三方图标包。可在「项目 → 匹配手机应用」批量补充启动入口，再次打包。也可以长按应用图标查看是否支持单独编辑。动态时钟、日历和主题遮罩可能由系统接管。</p>
    <p class="info">仅调整桌面图标。预览中的壁纸、时钟和底栏不打包。草稿只保存在当前浏览器，可从「项目」导出备份。覆盖安装请一并保管本机 .local/signing 文件夹，勿分享私钥。</p>`);
  action('知道了',close,'primary');
}
