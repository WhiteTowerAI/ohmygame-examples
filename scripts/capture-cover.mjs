// Captures an example's cover from the game itself: builds nothing, serves the
// example's dist/ folder, opens it with `?cover`, waits for the game to mark
// <html data-cover-ready="true"> and saves a 1280x720 WebP to the path that
// catalog.json lists as its cover.
//
//   cd scripts && npm install && npx playwright install chromium
//   (cd web-game/<id> && npm ci && npm run build)
//   node scripts/capture-cover.mjs <id>
//
// Each game decides what `?cover` shows; see the Cover section of its AGENTS.md.
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import playwright from 'playwright';

const { chromium } = playwright;

const root = path.resolve(import.meta.dirname, '..');
const id = process.argv[2];
const catalog = JSON.parse(readFileSync(path.join(root, 'catalog.json'), 'utf8'));
const example = catalog.examples.find((entry) => entry.id === id);
if (!example) {
  console.error(`Usage: node scripts/capture-cover.mjs <id>\nKnown ids: ${catalog.examples.map((entry) => entry.id).join(', ')}`);
  process.exit(1);
}
const site = existsSync(path.join(root, example.path, 'package.json'))
  ? path.join(root, example.path, 'dist')
  : path.join(root, example.path);
if (!existsSync(path.join(site, 'index.html'))) {
  console.error(`${path.relative(root, site)}/index.html not found. Run npm ci && npm run build in ${example.path} first.`);
  process.exit(1);
}

const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
};
const server = createServer((request, response) => {
  let file = path.join(site, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (!file.startsWith(site)) file = site;
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

// The new headless mode keeps the GPU, which WebGL games need to look right.
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('pageerror', (error) => console.error(`Page error: ${error.message}`));
  await page.goto(`http://127.0.0.1:${port}/?cover&lang=en`);
  await page.waitForFunction(() => document.documentElement.dataset.coverReady === 'true', null, { timeout: 180_000 });
  const png = await page.screenshot({ type: 'png' });
  const webp = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.86).split(',')[1];
  }, `data:image/png;base64,${png.toString('base64')}`);
  const output = path.join(root, example.cover);
  writeFileSync(output, Buffer.from(webp, 'base64'));
  console.log(`Wrote ${path.relative(root, output)} (${Math.round(statSync(output).size / 1024)} KB)`);
} finally {
  await browser.close();
  server.close();
}
