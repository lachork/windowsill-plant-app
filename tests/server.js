// Tiny static server for the tests (dev-only). Usage: node tests/server.js [port] [root folder]
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[3] || path.join(__dirname, '..')), port = Number(process.argv[2] || 8765);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.svg': 'image/svg+xml' };
http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  const f = path.join(root, path.normalize(u));
  if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, buf) => { if (e) { r.writeHead(404); return r.end('not found'); }
    r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(buf); });
}).listen(port, () => console.log('serving on ' + port));
