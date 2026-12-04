import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse, walkSync } from 'ultrahtml';
import { fontCatalog, fontGroups, fonts, findFont, fontChoice, fontStylesheetURL, fontIdsForPage } from '../src/designer/fonts.mjs';
import { emptyDesign, validateDesign, themeCSS } from '../src/designer/model.mjs';
import { transformHTML } from '../src/designer/render.mjs';
import { ensureFont, ensurePageFonts } from '../src/designer/font-loader.mjs';
import { createFontField } from '../src/designer/font-picker.mjs';

test('offers unique named faces in each category, including the site’s Chivo Mono', () => {
  const groupSizes = { sans: 12, serif: 12, mono: 13 };
  assert.equal(new Set(fontCatalog.map(font => font.id)).size, fontCatalog.length);
  assert.equal(new Set(fontCatalog.map(font => font.name)).size, fontCatalog.length);
  for (const group of fontGroups) assert.equal(fontCatalog.filter(font => font.category === group.id).length, groupSizes[group.id]);
  for (const font of fontCatalog) {
    assert.ok(font.description.length > 20);
    assert.ok(font.designer);
    assert.ok(font.stack.startsWith(`'${font.name}',`));
    assert.ok(font.weights.includes(400));
  }
  for (const name of ['Fahkwang', 'Ysabeau', 'Castoro', 'Piazzolla', 'Fragment Mono', 'Xanh Mono', 'Chivo Mono']) {
    assert.ok(fontCatalog.some(font => font.name === name));
  }
});

test('every named font survives validation, JSON export, and reimport for both selectors', () => {
  for (const font of fontCatalog) {
    const design = emptyDesign();
    design.theme.font = font.id;
    design.pages['/'] = { elements: { 'intro/p:0': { styles: { 'font-family': font.stack } } }, orders: {} };
    assert.deepEqual(validateDesign(JSON.parse(JSON.stringify(design))), design);
    const css = themeCSS(design.theme);
    assert.ok(css.includes(`--body-font:${font.stack};`));
    assert.doesNotMatch(css, /--serif:/);
  }
});

test('existing saved designs and all legacy font choices retain their original appearance', async () => {
  const saved = JSON.parse(await readFile(new URL('../src/data/design.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateDesign(saved), saved);
  for (const key of ['serif', 'sans', 'mono']) {
    const design = emptyDesign(); design.theme.font = key;
    design.shared.elements.header = { styles: { 'font-family': fonts[key] } };
    assert.deepEqual(validateDesign(design), design);
    assert.ok(themeCSS(design.theme).includes(fonts[key]));
  }
  assert.equal(fontChoice('serif'), 'source-serif-4');
  assert.equal(fontChoice(fonts.mono), 'chivo-mono');
  assert.equal(fontChoice('sans'), 'sans');
  assert.equal(findFont('"Chivo Mono", Menlo, monospace').id, 'chivo-mono');
  const invalid = emptyDesign(); invalid.theme.font = 'Unknown Font'; assert.throws(() => validateDesign(invalid));
  invalid.theme = {}; invalid.shared.elements.header = { styles: { 'font-family': "Inter'; color:red" } };
  assert.throws(() => validateDesign(invalid));
});

test('font stylesheet URLs deduplicate choices and request only supported weights', () => {
  const url = new URL(fontStylesheetURL(['inter', fonts.inter, 'instrument-serif', 'syne-mono', 'sans', 'not-a-font']));
  assert.equal(url.origin, 'https://fonts.googleapis.com');
  assert.equal(url.searchParams.get('display'), 'swap');
  assert.deepEqual(url.searchParams.getAll('family'), ['Instrument Serif:wght@400', 'Inter:wght@400;500;600;700', 'Syne Mono:wght@400']);
  assert.equal(fontStylesheetURL(['sans', 'not-a-font']), '');
});

test('published pages load body, shared, and page fonts, excluding fonts from other pages', () => {
  const design = emptyDesign(); design.theme.font = 'newsreader';
  design.shared.elements['header/span:0'] = { styles: { 'font-family': fonts['syne'] } };
  design.pages['/'] = { elements: { 'intro/p:0': { styles: { 'font-family': fonts['martian-mono'] } } }, orders: {} };
  design.pages['/about/'] = { elements: { 'intro/p:0': { styles: { 'font-family': fonts['outfit'] } } }, orders: {} };
  assert.ok(fontIdsForPage(design, '/about').includes('outfit'));
  const html = '<html><head><link data-site-fonts rel="stylesheet" href="old-fonts.css"></head><body><header data-design-id="header"><span>Name</span></header><main><section data-design-id="intro"><p>Introduction</p></section></main></body></html>';
  const output = transformHTML(html, design, '/');
  const links = [];
  walkSync(parse(output), node => { if (node.name === 'link' && Object.hasOwn(node.attributes, 'data-site-fonts')) links.push(node); });
  assert.equal(links.length, 1);
  const families = new URL(links[0].attributes.href).searchParams.getAll('family');
  for (const name of ['Source Serif 4', 'Chivo Mono', 'Newsreader', 'Syne', 'Martian Mono']) assert.ok(families.some(family => family.startsWith(`${name}:`)));
  assert.equal(families.length, 5);
  assert.ok(!output.includes('Outfit'));
  assert.ok(output.includes("font-family:'Martian Mono', Menlo, monospace !important"));
  const canvas = transformHTML(html, design, '/', { canvas: true, annotate: true });
  assert.ok(canvas.includes('old-fonts.css'));
  assert.ok(!canvas.includes('Martian Mono'));
  const reset = transformHTML(html, emptyDesign(), '/');
  assert.ok(!reset.includes('Martian+Mono'));
});

// Test the browser helpers without a live browser or a network dependency.
class TestElement {
  constructor(tag, owner) { this.tagName = tag.toUpperCase(); this.ownerDocument = owner; this.children = []; this.dataset = {}; this.style = {}; this.attributes = {}; this.isConnected = true; this.hidden = false; this.value = ''; this.textContent = ''; }
  append(...children) { this.children.push(...children); for (const child of children) child.parent = this; }
  setAttribute(key, value) { this.attributes[key] = value; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.isConnected = false; }
}
function documentFixture(mode = 'success') {
  const doc = { mode, requested: [], baseFonts: '', createElement(tag) { return new TestElement(tag, doc); }, querySelector() { return doc.baseFonts ? { dataset: { fontIds: doc.baseFonts } } : null; } };
  doc.head = new TestElement('head', doc);
  doc.fonts = { async load(spec) { doc.requested.push(spec); if (doc.mode === 'font-error') throw new Error('offline'); return [{}]; } };
  doc.head.append = link => {
    TestElement.prototype.append.call(doc.head, link);
    if (doc.mode !== 'timeout') queueMicrotask(() => doc.mode === 'css-error' ? link.onerror?.() : link.onload?.());
  };
  return doc;
}
const flush = () => new Promise(resolve => setImmediate(resolve));

test('preview loading is deduplicated per document and retries failed requests', async () => {
  const doc = documentFixture();
  const first = ensureFont(doc, 'fraunces');
  assert.equal(first, ensureFont(doc, 'fraunces'));
  assert.equal(await first, true); assert.equal(doc.head.children.length, 1);
  assert.equal(await ensureFont(doc, 'fraunces'), true); assert.equal(doc.head.children.length, 1);
  const iframe = documentFixture(); iframe.baseFonts = 'source-serif-4 chivo-mono';
  await ensurePageFonts(iframe, ['source-serif-4', 'chivo-mono', 'fraunces']);
  assert.equal(iframe.head.children.length, 1); assert.equal(iframe.head.children[0].dataset.designerFont, 'fraunces');
  for (const failure of ['css-error', 'font-error']) {
    const offline = documentFixture(failure);
    assert.equal(await ensureFont(offline, 'syne'), false);
    assert.equal(offline.head.children.length, 0);
    offline.mode = 'success';
    assert.equal(await ensureFont(offline, 'syne', { retry: true }), true);
  }
  assert.equal(await ensureFont(documentFixture('timeout'), 'inter', { timeout: 5 }), false);
});

test('font picker shows named, grouped choices and previews the chosen font', async () => {
  const doc = documentFixture(); let chosen;
  const field = createFontField(doc, { id: 'font', label: 'Font', value: fonts.mono, inheritedFamily: fonts.serif, sampleText: 'Notes from Zürich', onChange: value => { chosen = value; } });
  const select = field.children[1];
  assert.equal(select.value, 'chivo-mono');
  assert.equal(field.children[0].htmlFor, 'font');
  const groups = select.children.filter(node => node.tagName === 'OPTGROUP');
  assert.equal(groups.length, 3);
  assert.deepEqual(groups.map(group => group.children.length), [12, 12, 13]);
  assert.ok(groups[2].children.some(option => option.value === 'chivo-mono' && option.textContent === 'Chivo Mono'));
  assert.ok(!select.children.some(option => option.value === 'chivo-mono'));
  assert.ok(groups.every(group => group.children.every(option => option.value !== 'inter')));
  await flush();
  select.value = 'xanh-mono'; select.onchange(); await flush();
  assert.equal(chosen, 'xanh-mono');
  assert.equal(field.children[2].children[0].textContent, 'Xanh Mono');
  assert.equal(field.children[2].children[1].style.fontFamily, fonts['xanh-mono']);
  assert.equal(field.children[2].children[1].textContent, 'Notes from Zürich');
  assert.equal(field.children[2].children[3].href, 'https://fonts.google.com/specimen/Xanh+Mono');
  assert.ok(field.children[3].textContent.includes('Regular weight only.'));
  select.value = ''; select.onchange(); await flush();
  assert.equal(chosen, ''); assert.equal(field.children[2].children[0].textContent, 'Source Serif 4');
  const legacy = createFontField(doc, { id: 'legacy', label: 'Body font', value: 'sans', inheritedFamily: fonts.serif, onChange() {} });
  await flush();
  assert.equal(legacy.children[1].value, 'sans');
  assert.ok(legacy.children[1].children.some(option => option.textContent === 'Arial (previous selection)'));
});

test('failed specimen loads show an actionable retry and clear it when recovered', async () => {
  const doc = documentFixture('css-error');
  const field = createFontField(doc, { id: 'font', label: 'Font', value: 'inter', inheritedFamily: fonts.serif, onChange() {} });
  await flush();
  const status = field.children[4], retry = field.children[5];
  assert.ok(status.textContent.includes('Font unavailable')); assert.equal(retry.hidden, false);
  doc.mode = 'success'; retry.onclick(); await flush();
  assert.equal(status.textContent, ''); assert.equal(retry.hidden, true);
});
