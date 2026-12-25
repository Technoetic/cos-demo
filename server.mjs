import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
export function serve(folder, req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const filename = path.join(folder, name);
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  if (!/^[\w./-]+$/.test(name) || name.includes('..') || !fs.statSync(filename, { throwIfNoEntry: false })?.isFile()) {
    return res.writeHead(404, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' }).end('Not found');
  }
  const bytes = fs.readFileSync(filename);
  const etag = '"' + createHash('sha256').update(bytes).digest('hex').slice(0, 24) + '"';
  const headers = {
    'Content-Type': mime[path.extname(name)] ?? 'application/octet-stream',
    'Cache-Control': name.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    ETag: etag
  };
  if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
  res.writeHead(200, headers).end(bytes);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4317);
  createServer((req, res) => serve('dist', req, res)).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
