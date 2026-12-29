import { SIZE, cleanApp, cleanPack, check, MAX_BODY } from './model.mjs';
import { presets, sampleCount, sampleId, sampleArt } from './presets.mjs';

const sourceCache = new WeakMap();
const thumbnails = new WeakMap();
let connection;
export const defaults = () => ({ scale: 100, radius: 24, color: 'transparent' });
export const newIcon = app => ({ ...cleanApp(app), ...defaults(), source: null });

export function newProject(example) {
  return {
    schema: 1, name:'文和图标包', packageId:'io.local.iconpack.p' + crypto.randomUUID().slice(0,10).replace('-',''),
    version:'1.0.0', code:1, icons: example ? presets.slice(0,sampleCount).map(newIcon) : []
  };
}

function square(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

function letterIcon(label) {
  const canvas = square(SIZE);
  const ctx = canvas.getContext('2d');
  const fill = ctx.createLinearGradient(0,0,SIZE,SIZE);
  fill.addColorStop(0, '#61a2ff');
  fill.addColorStop(1, '#4945db');
  ctx.fillStyle = fill;
  ctx.fillRect(0,0,SIZE,SIZE);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 242px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Array.from(label)[0], SIZE/2, SIZE/2 + 8);
  return canvas;
}

async function decode(url) {
  const image = new Image();
  image.src = url;
  try { await image.decode(); }
  catch { throw new Error('图片无法解码，请换一张 PNG、JPG 或 WebP 图片'); }
  return image;
}

export async function prepare(icon) {
  const data = icon.source || sampleArt[sampleId(icon.pkg)];
  const image = data ? await decode(data) : letterIcon(icon.label);
  check(image.width <= 864 && image.height <= 864, '项目中的图片尺寸异常');
  sourceCache.set(icon, image);
  thumbnails.delete(icon);
}

export async function replacePicture(icon, file) {
  check(['image/jpeg','image/png','image/webp'].includes(file.type), '只支持 PNG、JPG 和 WebP 格式');
  check(file.size <= 20 * 1024 ** 2, '单张图片不能大于 20 MB');
  const url = URL.createObjectURL(file);
  try {
    const image = await decode(url);
    check(image.width * image.height <= 40000000, '图片过大，请先缩小到 4000 万像素以内');
    // Keep a square transparent canvas so that zooming and round corners are independent.
    const canvas = square(SIZE * 2);
    const ctx = canvas.getContext('2d');
    const scale = canvas.width / Math.max(image.width, image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    // Use the saved PNG for the live preview too. Canvas-to-canvas resampling
    // otherwise differs slightly from resampling a reloaded image in Edge.
    const data = canvas.toDataURL('image/png');
    const saved = await decode(data);
    icon.source = data;
    sourceCache.set(icon, saved);
    thumbnails.delete(icon);
  } finally { URL.revokeObjectURL(url); }
}

export function renderIcon(icon, force = false) {
  if (!force && thumbnails.has(icon)) return thumbnails.get(icon);
  const ctx = square(SIZE).getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.beginPath();
  ctx.roundRect(0,0,SIZE,SIZE, SIZE * icon.radius/100);
  ctx.clip();
  ctx.fillStyle = icon.color;
  ctx.fillRect(0,0,SIZE,SIZE);
  const w = SIZE * icon.scale/100;
  const start = (SIZE - w)/2;
  ctx.drawImage(sourceCache.get(icon),start,start,w,w);
  const png = ctx.canvas.toDataURL();
  thumbnails.set(icon, png);
  return png;
}

export async function loadProject(input) {
  check(input?.schema === 1, '请选择文和工坊导出的 .iconpack.json 文件');
  const pack = cleanPack(input);
  for (const [i, item] of input.icons.entries()) {
    check(Number.isInteger(item.scale) && item.scale >= 35 && item.scale <= 180 &&
      Number.isInteger(item.radius) && item.radius >= 0 && item.radius <= 50 &&
      typeof item.color === 'string' && /^(transparent|#[a-fA-F0-9]{6})$/.test(item.color),
      '项目中的图标样式无效');
    check(item.source === null || (typeof item.source === 'string' &&
      item.source.length < 4500000 && item.source.startsWith('data:image/png;base64,iVBORw0KGgo')),
      '项目中含无效图片');
    Object.assign(pack.icons[i], { scale:item.scale, radius:item.radius, color:item.color, source:item.source });
    await prepare(pack.icons[i]);
  }
  return { schema:1, ...pack };
}

export function sizeCheck(text) {
  check(new Blob([text]).size <= MAX_BODY, '项目超过 80 MB，请减少图标或简化图片后再试');
  return text;
}

export async function storage(project) {
  connection ??= new Promise((resolve,reject) => {
    const request = indexedDB.open('ColorIconStudio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('draft');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const db = await connection;
  return new Promise((resolve,reject) => {
    const tx = db.transaction('draft', project ? 'readwrite' : 'readonly');
    const store = tx.objectStore('draft');
    const request = project ? store.put(project, 'active') : store.get('active');
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
