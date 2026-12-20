// Optional loopback preview of design artifacts only. No application modules.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const port = Number(process.argv[2] || 5187);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a port from 1024 to 65535.');
const allowed = new Map([
  ['/', ['index.html', 'text/html']], ['/index.html', ['index.html', 'text/html']],
  ['/prototype.css', ['prototype.css', 'text/css']], ['/prototype.js', ['prototype.js', 'text/javascript']],
  ['/assets/evlite-mark.svg', ['assets/evlite-mark.svg', 'image/svg+xml']],
  ['/assets/vehicle.png', ['assets/vehicle.png', 'image/png']],
]);
allowed.set('/assets/InterVariable.woff2', ['assets/InterVariable.woff2', 'font/woff2']);
const server = http.createServer((req, res) => {
  const entry = allowed.get(new URL(req.url, 'http://localhost').pathname);
  if (!entry || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': entry[1], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(path.join(__dirname, entry[0])).pipe(res);
});
server.on('error', e => { console.error(`Prototype preview could not start (${e.code}).`); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`Gate 2B standalone preview: http://127.0.0.1:${port}/`));
