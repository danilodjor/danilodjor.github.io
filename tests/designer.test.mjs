import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Readable } from 'node:stream';
import { emptyDesign, validateDesign, safeHref } from '../src/designer/model.mjs';
import { transformHTML } from '../src/designer/render.mjs';
import designer from '../src/designer/integration.mjs';
import sharp from 'sharp';

const html = '<!doctype html><html><head><title>Site</title></head><body><header data-design-id="header"><a href="/"><span>Name</span></a></header><main><section data-design-id="intro"><h1>About</h1><p>First &amp; second<br>Next line</p><a href="/about/">More</a></section><section data-design-id="work"><h2>Work</h2><div><p>A</p><p>B</p></div></section></main><footer data-design-id="footer"><p>Footer</p></footer><script>const example = "<b>preserve</b>";</script></body></html>';
const scope = () => ({ elements: {}, orders: {} });

test('publication pages retain multiline BibTeX and support adding and clearing resource URLs', () => {
  const path = '/work/example/';
  const source = '<main><pre><code data-design-id="citation">Old</code></pre><a data-design-id="publication-resource/arxiv">arXiv</a><a data-design-id="publication-resource/github" href="https://github.com/example/repo">GitHub</a></main>';
  const design = emptyDesign();
  design.pages[path] = { elements: {
    citation: { text: '@misc{example,\n  title = {A & B}\n}' },
    'publication-resource/arxiv': { href: 'https://arxiv.org/abs/2409.01082' },
    'publication-resource/github': { href: '' },
  }, orders: {} };
  const result = transformHTML(source, validateDesign(design), path);
  assert.ok(result.includes('<code>@misc{example,\n  title = {A &amp; B}\n}</code>'));
  assert.ok(result.includes('<a href="https://arxiv.org/abs/2409.01082">arXiv</a><a>GitHub</a>'));
  design.pages[path].elements['publication-resource/arxiv'].href = 'javascript:void(0)';
  assert.throws(() => validateDesign(design));
});

test('moving a work entry keeps its contents and applies the destination list order', () => {
  const page = '<main><div data-design-id="work-list/talks"><article data-design-id="work-panel">Panel</article></div><div data-design-id="work-list/other"><article data-design-id="work-demo"><h3>Demo</h3><img data-design-id="paper-teaser/demo" alt=""></article></div></main>';
  const design = emptyDesign();
  const teaser = '/paper-teasers/' + 'a'.repeat(64) + '.webp';
  design.shared.elements['paper-teaser/demo'] = { src: teaser };
  design.pages['/work/'] = {
    elements: { 'work-demo': { workSection: 'talks' }, 'work-demo/h3:0': { text: 'Updated title' } },
    orders: { 'work-list/talks': ['work-demo', 'work-panel'] },
  };
  const saved = validateDesign(design);
  const result = transformHTML(page, saved, '/work/');
  assert.ok(result.includes(`<div><article><h3>Updated title</h3><img alt="" src="${teaser}"></article><article>Panel</article></div><div></div>`));
  const canvas = transformHTML(page, saved, '/work/', { canvas: true, annotate: true });
  assert.match(canvas, /work-list\/other"><article data-design-id="work-demo"/);
  assert.match(transformHTML(page, saved, '/'), /<div><article>Panel<\/article><\/div><div><article><h3>Demo/);
  design.pages['/work/'].elements['work-demo'].workSection = 'unknown';
  assert.throws(() => validateDesign(design));
});

test('annotates stable identities before reordering and leaves the original canvas intact', () => {
  const design = emptyDesign(); design.pages['/'] = scope();
  design.pages['/'].elements['intro/h1:0'] = { text: 'Changed' };
  design.pages['/'].orders.main = ['work', 'intro'];
  const canvas = transformHTML(html, design, '/', { annotate: true, canvas: true });
  assert.match(canvas, /data-design-id="intro\/h1:0">About/);
  assert.ok(canvas.indexOf('>About<') < canvas.indexOf('>Work<'));
  const applied = transformHTML(html, design, '/', { annotate: true });
  assert.match(applied, /data-design-id="intro\/h1:0">Changed/);
  assert.ok(applied.indexOf('>Work<') < applied.indexOf('>Changed<'));
});

test('renders theme, styles, text, links, deletion, and sibling order into static HTML', () => {
  const design = emptyDesign(); design.theme = { paper: '#112233', width: 900, font: 'sans' };
  design.pages['/'] = {
    elements: {
      'intro/h1:0': { text: 'My research', styles: { color: '#334455', 'font-size': '32px', 'border-width': '2px' } },
      'intro/p:0': { text: 'One\nTwo' },
      'intro/a:0': { href: 'https://example.com/?a=1&b=2' },
      'work/div:0/p:0': { hidden: true },
    },
    orders: { main: ['work', 'intro'] },
  };
  const output = transformHTML(html, validateDesign(design), '/');
  assert.match(output, /--paper:#112233/); assert.match(output, /max-width:900px/);
  assert.match(output, /font-size:32px !important/); assert.match(output, /border-style:solid !important/);
  assert.match(output, /One<br>Two/); assert.match(output, /href="https:\/\/example.com\/\?a=1&b=2"/);
  assert.doesNotMatch(output, />A<|data-design-id|data-design-label/);
  assert.match(output, />B</); assert.ok(output.indexOf('>Work<') < output.indexOf('>My research<'));
  assert.match(output, /const example = "<b>preserve<\/b>";/);
});

test('shared header changes apply everywhere while page edits remain scoped', () => {
  const design = emptyDesign();
  design.shared.elements['header/a:0/span:0'] = { text: 'New name' };
  design.pages['/'] = { elements: { 'intro/h1:0': { text: 'Home only' } }, orders: {} };
  const home = transformHTML(html, design, '/');
  const about = transformHTML(html, design, '/about/');
  assert.match(home, /Home only/); assert.match(home, /New name/);
  assert.match(about, /New name/); assert.match(about, />About</); assert.doesNotMatch(about, /Home only/);
});

test('deletion is reversible and restoring an empty design preserves source content', () => {
  const design = emptyDesign(); design.pages['/'] = { elements: { intro: { hidden: true } }, orders: {} };
  assert.doesNotMatch(transformHTML(html, design, '/'), />About</);
  design.pages['/'].elements.intro.hidden = false;
  assert.match(transformHTML(html, design, '/'), />About</);
  assert.match(transformHTML(html, emptyDesign(), '/'), /First &amp; second<br>Next line/);
});

test('reordering ignores foreign/missing children and keeps new siblings', () => {
  const design = emptyDesign(); design.pages['/'] = { elements: {}, orders: { main: ['work', 'header', 'does-not-exist'], 'work/div:0': ['work/div:0/p:1'] } };
  const output = transformHTML(html, design, '/');
  assert.ok(output.indexOf('>Work<') < output.indexOf('>About<'));
  assert.ok(output.indexOf('>B<') < output.indexOf('>A<'));
  assert.equal((output.match(/<header/g) || []).length, 1);
  assert.equal((output.match(/>About</g) || []).length, 1);
});

test('text edits escape HTML and never replace nested links', () => {
  const design = emptyDesign(); design.pages['/'] = { elements: { 'intro/h1:0': { text: '<img src=x onerror=alert(1)> & test' }, intro: { text: 'Do not replace children' } }, orders: {} };
  const output = transformHTML(html, validateDesign(design), '/');
  assert.match(output, /&lt;img src=x onerror=alert\(1\)&gt; &amp; test/);
  assert.doesNotMatch(output, /<img|Do not replace children/);
  assert.match(output, /href="\/about\/"/);
});

test('rejects executable links, unsafe styles, invalid sizes, and prototype keys', () => {
  for (const href of ['javascript:alert(1)', 'data:text/html,x', '//example.com', '/\\evil', '#a" onclick="x']) assert.equal(safeHref(href), false);
  for (const href of ['https://example.com', 'mailto:hello@example.com', '/about/', '#intro', 'tel:+410000']) assert.equal(safeHref(href), true);
  for (const item of [{ href: 'javascript:alert(1)' }, { styles: { position: 'fixed' } }, { styles: { 'font-size': '1000px' } }, { styles: { color: 'red;display:none' } }]) {
    const design = emptyDesign(); design.pages['/'] = { elements: { intro: item }, orders: {} };
    assert.throws(() => validateDesign(design));
  }
  const malicious = JSON.parse('{"version":1,"theme":{},"shared":{"elements":{"__proto__":{"text":"bad"}},"orders":{}},"pages":{}}');
  assert.throws(() => validateDesign(malicious));
  const design = emptyDesign(); design.pages['/'] = { elements: { main: { hidden: true } }, orders: {} };
  assert.throws(() => validateDesign(design));
});

test('studio route is registered only for the development server', () => {
  for (const command of ['dev', 'build', 'preview', 'sync']) {
    const routes = [];
    designer().hooks['astro:config:setup']({ command, injectRoute: route => routes.push(route) });
    assert.equal(routes.length, command === 'dev' ? 1 : 0);
  }
});

test('local API saves atomically, reloads edits, rejects stale concurrent saves and bad requests', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'design-api-'));
  const file = pathToFileURL(join(directory, 'design.json'));
  try {
    await writeFile(file, JSON.stringify(emptyDesign()));
    let handler, canvasHandler, imageHandler;
    const { hooks } = designer({ file });
    hooks['astro:server:setup']({ server: { watcher: { unwatch() {} }, middlewares: { use(route, fn) {
      if (typeof route === 'function') canvasHandler = route;
      else if (route === '/paper-teasers') imageHandler = fn;
      else { assert.equal(route, '/__designer'); handler = fn; }
    } } } });
    const canvasRequest = { url: '/?design-canvas=1', [Symbol.for('astro.locals')]: { existing: true } };
    canvasHandler(canvasRequest, {}, () => {});
    assert.deepEqual(canvasRequest[Symbol.for('astro.locals')], { existing: true, designCanvas: true });
    function request(method, payload, overrides = {}, url = '/state') {
      return new Promise(resolve => {
        const req = Readable.from(payload ? [typeof payload === 'string' || Buffer.isBuffer(payload) ? payload : JSON.stringify(payload)] : []);
        req.url = url;
        req.method = method; req.headers = { host: 'localhost:4321', 'content-type': 'application/json', origin: 'http://localhost:4321', ...overrides };
        const res = { headersSent: false, writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true; }, end(body) { resolve({ status: this.status, body: JSON.parse(body), headers: this.headers }); } };
        handler(req, res);
      });
    }
    const initial = await request('GET'); assert.equal(initial.status, 200);
    const design = emptyDesign(); design.theme.paper = '#112233';
    const first = await request('PUT', { design, revision: initial.body.revision }); assert.equal(first.status, 200);
    assert.equal(JSON.parse(await readFile(file, 'utf8')).theme.paper, '#112233');
    assert.equal((await request('GET')).body.design.theme.paper, '#112233');
    assert.equal((await request('PUT', { design, revision: initial.body.revision })).status, 409);
    const next = structuredClone(design); next.theme.paper = '#334455';
    const concurrent = await Promise.all([request('PUT', { design: next, revision: first.body.revision }), request('PUT', { design: next, revision: first.body.revision })]);
    assert.deepEqual(concurrent.map(result => result.status).sort(), [200, 409]);
    assert.equal((await request('PUT', { design }, { origin: 'https://other.example' })).status, 403);
    assert.equal((await request('GET', null, { host: 'evil.example' })).status, 403);
    assert.equal((await request('PUT', '{invalid json')).status, 400);
    assert.equal((await request('PUT', { design }, { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await request('POST')).status, 405);
    assert.equal(JSON.parse(await readFile(file, 'utf8')).theme.paper, '#334455');

    const png = await sharp({ create: { width: 1600, height: 400, channels: 3, background: 'white' } }).png().toBuffer();
    const upload = await request('POST', png, { 'content-type': 'image/png' }, '/teasers');
    assert.equal(upload.status, 201);
    const { src } = upload.body;
    assert.match(src, /^\/paper-teasers\/[a-f0-9]{64}\.webp$/);
    let previewBytes;
    await imageHandler({ url: src.slice('/paper-teasers'.length) }, { writeHead(status) { assert.equal(status, 200); }, end(data) { previewBytes = data; } });
    const { width, height, format } = await sharp(previewBytes).metadata();
    assert.deepEqual([width, height, format], [1200, 300, 'webp']);
    assert.equal((await request('POST', png, { origin: 'https://other.example', 'content-type': 'image/png' }, '/teasers')).status, 403);
    const { body: current } = await request('GET');
    const paper = 'paper-teaser/navigation';
    current.design.shared.elements[paper] = { src, alt: 'Route "A" & B' };
    assert.equal((await request('PUT', current)).status, 200);
    const saved = (await request('GET')).body.design;
    const page = `<main><img data-design-id="${paper}" src="/empty.svg" alt=""><img data-design-id="paper-teaser/other" src="/empty.svg" alt=""></main>`;
    for (const path of ['/', '/work/']) {
      const output = transformHTML(page, saved, path);
      assert.ok(output.includes(`src="${src}" alt="Route &quot;A&quot; &amp; B"`));
      assert.ok(output.includes('src="/empty.svg" alt=""'));
    }
    const dir = new URL('./dist/', file);
    await hooks['astro:build:done']({ dir });
    assert.deepEqual(await readFile(new URL(src.slice(1), dir)), previewBytes);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
