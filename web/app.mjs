import { $, el, glyph, dialog, close, action, confirmAction, notice, download } from './ui.mjs';
import { MAX_BODY, MAX_CODE, check, cleanPack } from './model.mjs';
import { defaults, newIcon, newProject, prepare, replacePicture, renderIcon, loadProject, storage, sizeCheck } from './project.mjs';
import { dock } from './presets.mjs';
import { settings, picker, manual, matchDevice, help } from './forms.mjs';

let project, selected, page = 0, status, lastWrite = 0;
const current = () => project.icons[selected];
const pageSize = 8;
const bgColors = ['transparent','#ffffff','#1e2330','#4c79fc','#37ce88','#ffaf44','#ac7cfc'];
const colorNames = ['透明','白色','黑色','蓝色','绿色','橙色','紫色'];

async function save() {
  const version = ++lastWrite;
  $('saved').textContent = '正在保存…';
  try {
    await storage(project);
    if (version === lastWrite) $('saved').innerHTML = glyph('success') + '已自动保存';
  } catch {
    if (version === lastWrite) $('saved').textContent = '自动保存失败，请导出项目';
  }
}
function changed() {
  save();
}

function refreshGrid() {
  $('count').textContent = project.icons.length;
  const grid = $('grid');
  const top = grid.scrollTop;
  grid.replaceChildren();
  const query = $('search').value.toLowerCase().trim();
  project.icons.forEach((icon, index) => {
    if (!(icon.label + ' ' + icon.pkg).toLowerCase().includes(query)) return;
    const tile = el('button','tile');
    tile.dataset.index = index;
    tile.title = icon.label + ' · ' + icon.pkg;
    const img = el('img');
    img.alt = '';
    img.draggable = false;
    img.src = renderIcon(icon);
    tile.innerHTML = glyph('check');
    tile.append(img, el('span','',icon.label));
    tile.onclick = () => select(index);
    drop(tile, () => index);
    grid.append(tile);
  });
  if (!grid.children.length) {
    const empty = el('div','empty', query ? '没有找到匹配的应用' : '还没有图标，先添加要自定义的应用');
    const button = el('button','btn small secondary',query ? '清空搜索' : '添加应用');
    button.onclick = () => {
      if (query) { $('search').value = ''; refreshGrid(); }
      else $('add').click();
    };
    empty.append(button);
    grid.append(empty);
  }
  grid.scrollTop = top;
  highlight();
}

function highlight() {
  for (const tile of $('grid').querySelectorAll('.tile')) {
    const on = Number(tile.dataset.index) === selected;
    tile.classList.toggle('selected',on);
    tile.setAttribute('aria-pressed', String(on));
  }
}

function showHome() {
  $('home').replaceChildren();
  const start = page * pageSize;
  project.icons.slice(start, start+pageSize).forEach((icon, i) => {
    const button = el('button','app');
    const img = el('img');
    img.alt = '';
    img.src = renderIcon(icon);
    button.append(img, el('span','',icon.label));
    button.title = icon.label;
    button.onclick = () => {
      $('search').value = '';
      refreshGrid();
      select(start+i, true);
    };
    $('home').append(button);
  });
  const pages = Math.ceil(project.icons.length / pageSize);
  $('pages').replaceChildren();
  if (pages <= 1) $('pages').append(el('i'));
  else {
    for (const direction of [-1,1]) {
      const btn = el('button');
      btn.title = direction === 1 ? '下一页' : '上一页';
      btn.innerHTML = glyph(direction === 1 ? 'right' : 'left');
      btn.onclick = () => { page = (page+direction+pages) % pages; showHome(); };
      $('pages').append(btn);
      if (direction < 0) $('pages').append(el('span','',`${page+1} / ${pages}`));
    }
  }
}

function controls() {
  const icon = current();
  $('noedit').hidden = !!icon;
  $('editpanel').hidden = !icon;
  if (!icon) return;
  $('appname').textContent = icon.label;
  $('pkg').textContent = icon.pkg;
  for (const name of ['scale','radius']) {
    const field = $(name);
    field.value = icon[name];
    field.nextElementSibling.textContent = icon[name] + '%';
    field.style.setProperty('--fill', (icon[name]-Number(field.min))/(Number(field.max)-Number(field.min))*100 + '%');
  }
  const custom = !bgColors.includes(icon.color);
  [...$('colors').children].forEach((button,i) => {
    const active = (i === bgColors.length && custom) || bgColors[i] === icon.color;
    button.classList.toggle('active', active);
    if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed',String(active));
  });
  $('custom').parentElement.style.backgroundColor = custom ? icon.color : '';
  if (custom) $('custom').value = icon.color;
}

function select(index, scroll = false) {
  selected = index;
  page = Math.max(0, Math.floor(index / pageSize));
  highlight();
  showHome();
  controls();
  if (scroll) {
    const item = $('grid').querySelector('.selected');
    if (item) $('grid').scrollTop += item.getBoundingClientRect().top - $('grid').getBoundingClientRect().top;
  }
}
function showProject() {
  $('name').textContent = project.name;
  $('version').textContent = 'v' + project.version;
  $('build').disabled = !project.icons.length;
  $('match').disabled = !project.icons.length;
}

function refresh(index) {
  showProject();
  $('search').value = '';
  refreshGrid();
  select(index, true);
}

function adjust(props) {
  const icon = current();
  if (!icon) return;
  Object.assign(icon, props);
  const png = renderIcon(icon, true);
  const tile = $('grid').querySelector('.selected img');
  if (tile) tile.src = png;
  if (Math.floor(selected/pageSize) !== page) { page = Math.floor(selected/pageSize); showHome(); }
  else $('home').children[selected % pageSize].firstChild.src = png;
  controls();
}

for (const name of ['scale','radius']) {
  $(name).oninput = () => adjust({[name]:Number($(name).value)});
  $(name).onchange = changed;
}
bgColors.forEach((color,i) => {
  const btn = el('button','swatch' + (i === 0 ? ' clear' : ''));
  if (i) btn.style.backgroundColor = color;
  btn.title = colorNames[i];
  btn.setAttribute('aria-label',btn.title);
  btn.onclick = () => { adjust({color}); changed(); };
  $('colors').append(btn);
});
const custom = el('label','swatch custom');
custom.title = '自定义颜色';
custom.innerHTML = glyph('plus') + '<input type="color" aria-label="自定义颜色" id="custom" value="#e677a2">';
$('colors').append(custom);
$('custom').oninput = () => adjust({color:$('custom').value});
$('custom').onchange = changed;

async function upload(file,index) {
  if (!file || !project.icons[index]) return;
  const icon = project.icons[index];
  try {
    await replacePicture(icon,file);
    const actual = project.icons.indexOf(icon);
    if (actual < 0) return;
    select(actual);
    adjust({});
    changed();
    notice('已替换「' + icon.label + '」的图标');
  } catch (err) { notice(err.message); }
}

function drop(node, getIndex) {
  node.ondragover = e => {e.preventDefault();node.classList.add('drag');};
  node.ondragleave = e => {if (!node.contains(e.relatedTarget)) node.classList.remove('drag');};
  node.ondrop = e => {
    e.preventDefault();
    node.classList.remove('drag');
    if (e.dataTransfer.files.length !== 1) return notice('请每次拖入一张图片');
    upload(e.dataTransfer.files[0],getIndex());
  };
}
window.addEventListener('dragover',e => e.preventDefault());
window.addEventListener('drop',e => e.preventDefault());
drop($('upload'), () => selected);
$('upload').onclick = () => $('picture').click();
$('picture').onchange = e => {
  upload(e.target.files[0],selected);
  e.target.value = '';
};
$('search').oninput = refreshGrid;
$('wall').onclick = () => {
  const screen = $('screen');
  screen.dataset.wall = (Number(screen.dataset.wall || 0)+1)%4;
};
for (const url of dock) {
  const img = el('img');
  img.src = url;
  img.alt = '';
  $('dock').append(img);
}
function time() {
  const now = new Date();
  $('clock-small').textContent = $('clock').textContent = now.toTimeString().slice(0,5);
  $('date').textContent = `${now.getMonth()+1}月${now.getDate()}日　星期${'日一二三四五六'[now.getDay()]}`;
}
time();
setInterval(time, 15000);

$('add').onclick = () => picker(project, async apps => {
  const icons = apps.map(newIcon);
  cleanPack({...project,icons:[...project.icons,...icons]});
  await Promise.all(icons.map(prepare));
  const index = project.icons.length;
  project.icons.push(...icons);
  refresh(index);
  changed();
});
$('mapping').onclick = () => manual(async ([app]) => {
  const next = {...current(), ...app};
  const icons = project.icons.slice();
  icons[selected] = next;
  cleanPack({...project,icons});
  await prepare(next);
  project.icons = icons;
  refresh(selected);
  changed();
}, current());
$('remove').onclick = () => confirmAction('移除应用', '从图标包中移除「' + current().label + '」及其自定义图标？',
  '移除', () => {
    project.icons.splice(selected,1);
    refresh(Math.min(selected,project.icons.length-1));
    changed();
  },true);
$('reset').onclick = () => confirmAction('重置图标', '恢复「' + current().label + '」的默认图案和样式？已上传的图片将被移除。',
  '重置', async () => {
    const next = {...current(), ...defaults(), source:null};
    await prepare(next);
    project.icons[selected] = next;
    refresh(selected);
    changed();
  });
$('rename').onclick = $('settings').onclick = () => settings(project, config => {
  Object.assign(project,config); showProject(); changed();
});
$('help').onclick = help;

function menu(open) {
  $('menu').hidden = !open;
  $('project').setAttribute('aria-expanded',String(open));
}
$('project').onclick = () => menu($('menu').hidden);
document.addEventListener('click',e => { if (!$('project').contains(e.target)) menu(false); });
document.addEventListener('keydown',e => { if (e.key === 'Escape') menu(false); });

function switchProject(next) {
  confirmAction('切换项目', '将用「' + next.name + '」替换当前草稿。需要保留当前内容时，请先从「项目」导出文件。','继续', () => {
    project = next;
    refresh(0);
    changed();
  });
}
$('new').onclick = () => switchProject(newProject(false));
$('match').onclick = () => matchDevice(project, changed);
$('sample').onclick = async () => switchProject(await loadProject(newProject(true)));
$('save').onclick = () => {
  const data = JSON.stringify(project);
  download(new Blob([data], {type:'application/json'}),project.packageId + '.iconpack.json');
};
$('import').onclick = () => $('open-project').click();
$('open-project').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    check(file.size <= 256*1024*1024, '项目文件过大');
    switchProject(await loadProject(JSON.parse(await file.text())));
  } catch (err) { notice(err instanceof SyntaxError ? '项目文件不是有效的 JSON' : err.message); }
};

async function environment() {
  try {
    status = await (await fetch('/api/status')).json();
    check(status.studio, '服务异常');
  } catch { status = {error:'无法连接本机服务，请重新运行 start.cmd'}; }
  $('status').classList.toggle('ready',!status.error);
  $('status').lastElementChild.textContent = status.error ? '打包环境异常' : '打包环境就绪';
}
$('status').onclick = () => {
  dialog('本机打包环境','<p id="detail"></p><p class="info">图片由浏览器在本机处理，打包时只发送给本机服务。生成的 APK 会保存在项目目录的 output 文件夹。</p>');
  $('detail').textContent = status?.error || `Android SDK 36 · Build Tools ${status?.sdk} · ADB ${status?.adb ? '已安装' : '未安装'}`;
  action('知道了',close,'primary');
};

$('build').onclick = async () => {
  dialog('正在生成 APK', '<div class="center"><div class="spinner"></div><p>正在编译图标、签名并校验安装包…</p><small>首次打包可能需要几十秒，请保持页面打开。</small></div>',true);
  try {
    await environment();
    check(!status.error,status.error);
    const config = cleanPack(project);
    const icons = config.icons.map((item,i) => ({...item,png:renderIcon(project.icons[i])}));
    const res = await fetch('/api/build', {method:'POST',headers:{'Content-Type':'application/json'},
      body:sizeCheck(JSON.stringify({...config, icons}))});
    if (!res.ok) throw new Error((await res.json()).error);
    const apk = await res.blob();
    const filename = res.headers.get('Content-Disposition').split('"')[1];
    if (project.code < MAX_CODE) { project.code++; changed(); }
    dialog('已生成 APK', `<div class="center">${glyph('success')}<h2 id="success-name"></h2><small id="success-info"></small></div>
      <p>安装包已保存到项目目录的 <b>output</b> 文件夹。把 APK 传到手机安装后，长按桌面空白处，进入「图标」并选择该图标包。</p>
      <small id="filename"></small>`);
    $('filename').textContent = filename;
    $('success-name').textContent = config.name;
    $('success-info').textContent = `${icons.length} 枚图标 · ${Math.ceil(apk.size/1024)} KB · 签名校验通过`;
    action('完成');
    action('下载 APK', () => download(apk, filename),'primary');
  } catch (err) {
    dialog('生成失败','<p id="reason"></p>');
    $('reason').textContent = err.message === 'Failed to fetch' ? '本机服务连接中断，请检查 start.cmd 是否仍在运行。' : err.message;
    action('关闭');
    action('重试', () => $('build').click(),'primary');
  }
};

async function init() {
  document.querySelector('main').inert = true;
  menu(false);
  $('project').disabled = true;
  environment();
  try {
    const draft = await storage();
    if (draft) project = await loadProject(draft);
    else project = await loadProject(newProject(true));
    $('saved').innerHTML = glyph('success') + (draft ? '已自动保存' : '示例项目');
  } catch {
    project = await loadProject(newProject(true));
    $('saved').textContent = '草稿读取失败，已载入示例';
  }
  refresh(0);
  document.querySelector('main').inert = false;
  $('project').disabled = false;
}
init().catch(err => notice(err.message));
