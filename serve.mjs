// A tiny static server for trying the game on a phone on the same Wi-Fi.
// No dependencies. Files are never cached, so a reload always gets the latest.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 5173;
// Keep in step with funkymonkey_served_paths in the homelab Ansible repository, which serves the live site.
const served = ['index.html', 'manifest.webmanifest', 'favicon.svg', 'sw.js', 'src', 'assets'];
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
};

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[/\\]+/, '') || 'index.html';
  const allowed = !path.startsWith('..') && served.includes(path.split(sep)[0]);
  try {
    if (!allowed) throw new Error('not served');
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Funky Monkey on this computer:  http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`On a phone on the same Wi-Fi:   http://${a.address}:${port}`);
  }
});
