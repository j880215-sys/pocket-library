// 在自己電腦上試看：node serve.mjs，再打開 http://localhost:4173/pocket-library/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'docs');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
http.createServer((q, s) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!u.startsWith('/pocket-library/')) return s.writeHead(302, { location: '/pocket-library/' }).end();
  let f = path.join(DIR, u.slice('/pocket-library/'.length));
  if (!f.startsWith(DIR)) return s.writeHead(403).end();
  if (f.endsWith(path.sep) || f === DIR) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => (e ? s.writeHead(404).end('not found') : s.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b)));
}).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173/pocket-library/'));
