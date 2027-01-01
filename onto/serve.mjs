// Local preview only: node serve.mjs
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const root = import.meta.dirname, types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg' };
http.createServer(async (q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root + path.sep)) return r.writeHead(403).end();
  try { const b = await readFile(p); r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(process.env.PORT || 5600, '127.0.0.1');
