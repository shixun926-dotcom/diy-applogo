import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApk } from './lib/build.mjs';
import { detectTools, phoneApps } from './lib/android.mjs';
import { MAX_BODY, check } from './web/model.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.PORT || 4176);
const origin = 'http://' + host + ':' + port;
const ready = detectTools().catch(error => ({ error: error.message }));
let busy = false;
const mime = { html: 'text/html', css: 'text/css', mjs: 'text/javascript', svg: 'image/svg+xml', png: 'image/png' };

async function readBody(req) {
  const parts = [];
  let size = 0;
  for await (const bytes of req) {
    size += bytes.length;
    check(size <= MAX_BODY, '请求超过 80 MB，请减少图标数量');
    parts.push(bytes);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  try {
    if (req.headers.host !== host + ':' + port || (req.headers.origin && req.headers.origin !== origin)) {
      return json(403, {error: '仅允许本机同源访问'});
    }
    const path = req.url.split('?')[0];
    if (req.method === 'GET') {
      if (path === '/api/status') {
        const tools = await ready;
        return json(200, { studio: true, error: tools.error, sdk: tools.version, adb: !!tools.adb });
      }
      const file = path === '/' ? 'index.html' : path.slice(1);
      if (/^[a-z0-9-]+\.(html|mjs|css|svg|png)$/.test(file)) {
        const bytes = await readFile(join(root, 'web', file));
        const ext = file.split('.').pop();
        res.writeHead(200, { 'Content-Type': mime[ext] + (ext === 'png' ? '' : '; charset=utf-8') });
        return res.end(bytes);
      }
    }
    if (req.method !== 'POST' || !['/api/build', '/api/apps'].includes(path)) {
      return json(404, { error:'找不到资源' });
    }
    if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
      return json(403, { error:'需要在工具页面内操作' });
    }
    const tools = await ready;
    check(!tools.error, tools.error);
    if (path === '/api/apps') return json(200, await phoneApps(tools));
    if (busy) return json(409, { error:'正在生成另一个图标包，请稍后重试' });
    busy = true;
    try {
      const apk = await buildApk(await readBody(req), tools, root);
      const bytes = await readFile(apk.path);
      res.writeHead(200, { 'Content-Type':'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="' + apk.name + '"', 'Content-Length': bytes.length });
      res.end(bytes);
    } finally {
      busy = false;
    }
  } catch (err) {
    json(err.code === 'ENOENT' ? 404 : 400, {error: err.message});
  }
});

function openPage() {
  console.log('文和工坊  ' + origin + '\n按 Ctrl+C 停止本地服务');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', origin], { windowsHide:true });
  }
}
server.on('error', async err => {
  if (err.code === 'EADDRINUSE') {
    const status = await fetch(origin + '/api/status', { signal: AbortSignal.timeout(2500) })
      .then(r => r.json()).catch(() => null);
    if (status?.studio) return openPage();
  }
  console.error(err.message);
  process.exitCode = 1;
});
server.listen(port, host, openPage);
