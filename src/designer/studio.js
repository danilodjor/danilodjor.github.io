import { emptyDesign, palette, fonts, scopeFor, writableScope, isShared, isPaperTeaser, isPublicationResource, normalizePath, validateDesign, safeHref, themeCSS, orderedChildren, workSectionMoves } from './model.mjs';
import { workSections } from '../data/work-sections.mjs';
import { findFont, fontIdsForPage } from './fonts.mjs';
import { ensurePageFonts } from './font-loader.mjs';
import { createFontField } from './font-picker.mjs';

const $ = id => document.getElementById(id);
const frame = $('canvas');
const copy = value => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let design = emptyDesign(), saved = emptyDesign(), revision = '', ready = false, saving = false;
let path = '/', selected = null, preview = false, doc = null, themeStyle = null;
let nodes = new Map(), undoStack = [], redoStack = [], expanded = new Set(['main', 'intro', 'selected-work', 'recent-notes']);
let lastEdit = '', lastEditTime = 0, dragging = null, recovery = null, draftKey = 'danilo-design-draft';
const blankInspector = $('inspector-content').innerHTML;
const pendingTeasers = new Set();
const dirty = () => !equal(design, saved);
const settings = id => scopeFor(design, path, id).elements[id] || {};
const editableText = node => !['IMG', 'SVG', 'HR', 'INPUT', 'VIDEO', 'AUDIO', 'IFRAME'].includes(node.tagName) && [...node.children].every(child => child.tagName === 'BR');
const nodeText = node => [...node.childNodes].map(child => child.nodeName === 'BR' ? '\n' : child.textContent).join('');
const tagNames = { MAIN: 'Page content', HEADER: 'Header', FOOTER: 'Footer', NAV: 'Navigation', SECTION: 'Section', ARTICLE: 'Article', DIV: 'Group', UL: 'List', OL: 'List' };
const labelFor = node => node.dataset.designLabel || (editableText(node) ? node.textContent.trim().replace(/\s+/g, ' ').slice(0, 65) : tagNames[node.tagName]) || node.tagName.toLowerCase();
const directChildren = node => [...node.children].filter(child => child.dataset.designId);

function message(text = '') { $('message').hidden = !text; $('message').textContent = text; }
function updateStatus() {
  $('save-status').textContent = pendingTeasers.size ? 'Preparing image…' : saving ? 'Saving…' : dirty() ? 'Unsaved changes' : 'All changes saved';
  $('save').disabled = !ready || saving || pendingTeasers.size > 0 || !dirty();
  $('save').textContent = saving ? 'Saving…' : 'Save changes';
  $('undo').disabled = !undoStack.length;
  $('redo').disabled = !redoStack.length;
}
function storeDraft() {
  try {
    if (dirty()) localStorage.setItem(draftKey, JSON.stringify({ design, revision, time: Date.now() }));
    else localStorage.removeItem(draftKey);
  } catch { /* Saving to the project remains available if browser storage is disabled. */ }
}
function change(mutator, key = '', refreshInspector = false) {
  if (!ready) return;
  const before = copy(design);
  mutator(design);
  if (equal(before, design)) return;
  if (!key || key !== lastEdit || Date.now() - lastEditTime > 700) {
    undoStack.push(before);
    if (undoStack.length > 100) undoStack.shift();
  }
  lastEdit = key; lastEditTime = Date.now(); redoStack = [];
  paint(); renderLayers(); updateStatus(); storeDraft();
  if (refreshInspector) renderInspector();
  else if ($('reset-element') && selected) $('reset-element').disabled = !Object.keys(settings(selected)).length && !scopeFor(design, path, selected).orders[selected];
}
function setProperty(key, value) {
  const id = selected;
  if (!id) return;
  change(state => {
    const item = writableScope(state, path, id).elements[id] ??= {};
    if (value === undefined) delete item[key]; else item[key] = value;
  }, `${id}:${key}`);
}
function setStyle(property, value) {
  const id = selected;
  if (!id) return;
  change(state => {
    const item = writableScope(state, path, id).elements[id] ??= {};
    item.styles ??= {};
    if (!value) delete item.styles[property]; else item.styles[property] = value;
  }, `${id}:${property}`);
}
function restoreOriginals() {
  for (const { node, children, style, href } of nodes.values()) {
    node.replaceChildren(...children);
    if (style === null) node.removeAttribute('style'); else node.setAttribute('style', style);
    if (href === null) node.removeAttribute('href'); else node.setAttribute('href', href);
    node.removeAttribute('data-design-deleted');
  }
}
function paint() {
  if (!doc) return;
  restoreOriginals();
  for (const [id, listId] of workSectionMoves(design, path)) {
    const entry = nodes.get(id)?.node, list = nodes.get(listId)?.node;
    if (entry && list && entry.parentElement !== list) list.append(entry);
  }
  themeStyle.textContent = themeCSS(design.theme);
  ensurePageFonts(doc, fontIdsForPage(design, path));
  for (const [id, { node, textEditable, originalSrc, originalAlt }] of nodes) {
    const item = settings(id);
    if (isPaperTeaser(id)) {
      const src = item.src || originalSrc;
      if (node.getAttribute('src') !== src) node.setAttribute('src', src);
      node.alt = item.src ? item.alt || '' : originalAlt || '';
    }
    for (const [property, value] of Object.entries(item.styles || {})) node.style.setProperty(property, value, 'important');
    if (item.styles?.['border-width']) node.style.setProperty('border-style', 'solid', 'important');
    if (item.text !== undefined && textEditable) {
      const lines = node.tagName === 'CODE' ? [item.text] : item.text.split('\n');
      node.replaceChildren(...lines.flatMap((line, index) => index ? [doc.createElement('br'), doc.createTextNode(line)] : [doc.createTextNode(line)]));
    }
    if (item.href !== undefined && node.tagName === 'A') {
      if (item.href) node.setAttribute('href', item.href);
      else node.removeAttribute('href');
    }
    if (item.hidden && id !== 'main') { node.style.setProperty('display', 'none', 'important'); node.dataset.designDeleted = ''; }
    const order = scopeFor(design, path, id).orders[id];
    if (order) node.replaceChildren(...orderedChildren([...node.childNodes], order, child => child.dataset?.designId));
  }
  doc.documentElement.dataset.designMode = preview ? 'preview' : 'edit';
  markSelection();
}
function markSelection() {
  for (const [id, { node }] of nodes) node.toggleAttribute('data-design-selected', id === selected);
  $('selection-caption').textContent = selected && nodes.has(selected) ? labelFor(nodes.get(selected).node) : 'Click an element to start editing';
}
function select(id, scroll = false) {
  if (!nodes.has(id)) return;
  selected = id;
  let parent = nodes.get(id).node.parentElement;
  while (parent?.dataset.designId) { expanded.add(parent.dataset.designId); parent = parent.parentElement; }
  markSelection(); renderLayers(); renderInspector();
  if (scroll) nodes.get(id).node.scrollIntoView({ block: 'center', behavior: 'instant' });
}
function attachCanvas() {
  if (frame.contentWindow.location.protocol === 'about:' || !ready) return;
  const nextDoc = frame.contentDocument;
  if (!nextDoc.querySelector('main[data-design-id]')) { message('The page preview could not load. Check that the development server is running, then choose the page again.'); return; }
  doc = nextDoc;
  nodes = new Map();
  for (const node of doc.querySelectorAll('[data-design-id]')) {
    nodes.set(node.dataset.designId, { node, children: [...node.childNodes], style: node.getAttribute('style'), href: node.getAttribute('href'), originalSrc: node.getAttribute('src'), originalAlt: node.getAttribute('alt'), textEditable: editableText(node) });
  }
  themeStyle = doc.createElement('style');
  doc.head.append(themeStyle);
  const interactionStyle = doc.createElement('style');
  interactionStyle.textContent = 'html[data-design-mode="edit"] [data-design-id]{cursor:default!important}html[data-design-mode="edit"] [data-design-hover]:not([data-design-selected]){outline:1px dashed #478063!important;outline-offset:3px}html[data-design-mode="edit"] [data-design-selected]{outline:2px solid #387654!important;outline-offset:4px}';
  doc.head.append(interactionStyle);
  doc.addEventListener('click', event => {
    if (preview) {
      const link = event.target.closest('a');
      if (link) {
        const url = new URL(link.href, location.href);
        if (url.origin === location.origin && [...$('page').options].some(option => option.value === normalizePath(url.pathname))) {
          event.preventDefault(); navigate(normalizePath(url.pathname));
        } else if (!link.getAttribute('href')?.startsWith('#')) {
          event.preventDefault(); message('External and download links are disabled inside the studio preview.');
        }
      }
      return;
    }
    event.preventDefault(); event.stopPropagation();
    const node = event.target.closest('[data-design-id]');
    if (node) select(node.dataset.designId);
  }, true);
  doc.addEventListener('dblclick', event => { if (!preview && event.target.closest('[data-design-id]')) $('element-text')?.focus(); });
  doc.addEventListener('mouseover', event => {
    doc.querySelectorAll('[data-design-hover]').forEach(node => node.removeAttribute('data-design-hover'));
    if (!preview) event.target.closest('[data-design-id]')?.setAttribute('data-design-hover', '');
  });
  doc.addEventListener('mouseleave', () => doc.querySelectorAll('[data-design-hover]').forEach(node => node.removeAttribute('data-design-hover')));
  doc.addEventListener('keydown', shortcuts);
  if (selected && !nodes.has(selected)) selected = null;
  paint(); renderLayers(); renderInspector();
}
frame.addEventListener('load', attachCanvas);
function navigate(value) {
  path = normalizePath(value); selected = null; doc = null; nodes = new Map();
  $('page').value = path; $('canvas-path').textContent = path;
  $('inspector-content').innerHTML = blankInspector;
  $('layers').textContent = 'Loading page…';
  frame.src = `${path}?design-canvas=1`;
  const url = new URL(location.href); url.searchParams.set('page', path); history.replaceState(null, '', url);
}

function renderLayers() {
  if (!doc) return;
  const root = $('layers'); const scroll = $('elements-panel').scrollTop;
  root.replaceChildren();
  function append(node, parent) {
    const id = node.dataset.designId;
    const group = document.createElement('div'); group.className = 'layer-group';
    const line = document.createElement('div'); line.className = `layer-line${id === selected ? ' selected' : ''}${settings(id).hidden ? ' deleted' : ''}`;
    line.dataset.layerId = id;
    const children = directChildren(node);
    const toggle = document.createElement('button'); toggle.className = 'layer-toggle';
    toggle.textContent = children.length ? (expanded.has(id) ? '⌄' : '›') : '·';
    toggle.disabled = !children.length; toggle.tabIndex = children.length ? 0 : -1;
    toggle.setAttribute('aria-label', `${expanded.has(id) ? 'Collapse' : 'Expand'} ${labelFor(node)}`);
    if (children.length) toggle.setAttribute('aria-expanded', String(expanded.has(id)));
    toggle.onclick = () => { if (expanded.has(id)) expanded.delete(id); else expanded.add(id); renderLayers(); };
    const button = document.createElement('button'); button.className = 'layer-button';
    button.setAttribute('aria-pressed', String(id === selected));
    const badge = document.createElement('span'); badge.className = 'layer-tag'; badge.textContent = node.tagName.match(/^H\d$/) ? node.tagName : children.length ? '▤' : node.tagName === 'A' ? '↗' : 'T';
    const name = document.createElement('span'); name.className = 'layer-name'; name.textContent = labelFor(node);
    button.title = labelFor(node); button.append(badge, name); button.onclick = () => select(id, true);
    line.append(toggle, button);
    if (settings(id).hidden) { const tag = document.createElement('span'); tag.className = 'layer-deleted'; tag.textContent = 'deleted'; line.append(tag); }
    const parentId = node.parentElement?.dataset.designId;
    line.draggable = !!parentId;
    line.ondragstart = event => { dragging = id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); };
    line.ondragover = event => { if (dragging && dragging !== id && nodes.get(dragging)?.node.parentElement === node.parentElement) { event.preventDefault(); line.classList.add('drag-over'); } };
    line.ondragleave = () => line.classList.remove('drag-over');
    line.ondragend = () => { dragging = null; document.querySelectorAll('.drag-over').forEach(row => row.classList.remove('drag-over')); };
    line.ondrop = event => {
      event.preventDefault(); line.classList.remove('drag-over');
      if (!dragging || dragging === id || nodes.get(dragging)?.node.parentElement !== node.parentElement) return;
      const order = directChildren(node.parentElement).map(child => child.dataset.designId).filter(child => child !== dragging);
      order.splice(order.indexOf(id), 0, dragging);
      change(state => { writableScope(state, path, parentId).orders[parentId] = order; }, '', true);
      dragging = null;
    };
    group.append(line);
    if (children.length && expanded.has(id)) { const branch = document.createElement('div'); branch.className = 'layer-children'; children.forEach(child => append(child, branch)); group.append(branch); }
    parent.append(group);
  }
  for (const { node } of nodes.values()) if (!node.parentElement?.dataset.designId) append(node, root);
  $('elements-panel').scrollTop = scroll;
}

function element(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }
function field(label, control) { const wrapper = element('label', 'field'); wrapper.append(element('span', 'field-label', label), control); return wrapper; }
function section(title) { const box = element('section', 'inspector-section'); box.append(element('h3', '', title)); return box; }
function numberField(label, value, min, max, callback, step = 1, unit = 'px') {
  const input = element('input'); input.type = 'number'; input.min = min; input.max = max; input.step = step; input.value = value ?? '';
  input.addEventListener('input', () => { if (input.value === '') callback(undefined); else if (input.checkValidity()) callback(Number(input.value)); });
  input.addEventListener('change', () => input.reportValidity());
  const wrap = element('div', 'input-unit'); wrap.append(input); if (unit) wrap.append(element('span', '', unit));
  return field(label, wrap);
}
function selectField(label, value, choices, callback) {
  const input = element('select');
  for (const [key, name] of Object.entries(choices)) { const option = element('option', '', name); option.value = key; input.append(option); }
  input.value = value; input.onchange = () => callback(input.value);
  return field(label, input);
}
function hexColor(value) {
  if (/^#[\da-f]{6}$/i.test(value)) return value;
  const nums = value?.match(/[\d.]+/g);
  if (!nums || nums.length < 3 || (nums.length === 4 && Number(nums[3]) === 0)) return 'transparent';
  return '#' + nums.slice(0, 3).map(n => Math.round(Number(n)).toString(16).padStart(2, '0')).join('');
}
function colorField(label, value, callback, allowTransparent = true) {
  const row = element('div', 'color-inputs');
  const picker = element('input'); picker.type = 'color'; picker.value = value === 'transparent' ? '#ffffff' : value; picker.setAttribute('aria-label', `${label} picker`);
  const text = element('input'); text.type = 'text'; text.value = value; text.setAttribute('aria-label', `${label} hex value`); text.spellcheck = false;
  picker.oninput = () => { text.value = picker.value; callback(picker.value); };
  text.onchange = () => {
    let val = text.value.trim(); if (/^[\da-f]{6}$/i.test(val)) val = '#' + val;
    if (/^#[\da-f]{6}$/i.test(val) || (allowTransparent && val === 'transparent')) { text.setCustomValidity(''); text.value = val; picker.value = val === 'transparent' ? '#ffffff' : val; callback(val); }
    else { text.setCustomValidity('Use a six-digit hex color' + (allowTransparent ? ' or transparent.' : '.')); text.reportValidity(); }
  };
  text.oninput = () => text.setCustomValidity('');
  row.append(picker, text); return field(label, row);
}
function move(direction) {
  const node = nodes.get(selected)?.node, parent = node?.parentElement;
  const parentId = parent?.dataset.designId;
  if (!parentId) return;
  const order = directChildren(parent).map(child => child.dataset.designId); const index = order.indexOf(selected), target = index + direction;
  if (target < 0 || target >= order.length) return;
  [order[index], order[target]] = [order[target], order[index]];
  change(state => { writableScope(state, path, parentId).orders[parentId] = order; }, '', true);
}
function toggleDeleted() {
  if (!selected || selected === 'main') return;
  const hidden = !settings(selected).hidden;
  change(state => { (writableScope(state, path, selected).elements[selected] ??= {}).hidden = hidden; }, '', true);
}
function setElementFont(value) {
  const id = selected;
  if (!id) return;
  const font = findFont(value);
  change(state => {
    const item = writableScope(state, path, id).elements[id] ??= {};
    item.styles ??= {};
    if (value) item.styles['font-family'] = fonts[value]; else delete item.styles['font-family'];
    // Display faces with just one cut should preview in their actual weight.
    if (font?.weights.length === 1) item.styles['font-weight'] = String(font.weights[0]);
  }, '', true);
  $('element-font')?.focus({ preventScroll: true });
}
function inheritedFont(node) {
  const current = node.getAttribute('style');
  const original = doc.createElement('span');
  original.setAttribute('style', nodes.get(node.dataset.designId).style || '');
  node.style.removeProperty('font-family');
  if (original.style.fontFamily) node.style.setProperty('font-family', original.style.fontFamily, original.style.getPropertyPriority('font-family'));
  const family = frame.contentWindow.getComputedStyle(node).fontFamily;
  if (current === null) node.removeAttribute('style'); else node.setAttribute('style', current);
  return family;
}
function teaserControls(id, item) {
  const box = section('Paper teaser');
  const picker = element('input');
  picker.type = 'file';
  picker.accept = 'image/png,image/jpeg,image/webp';
  picker.disabled = pendingTeasers.has(id);
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    pendingTeasers.add(id);
    picker.disabled = true;
    updateStatus();
    try {
      const response = await fetch('/__designer/teasers', { method: 'POST', body: file });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load the image.');
      change(state => { (state.shared.elements[id] ??= {}).src = result.src; });
      message();
    } catch (error) { message(error.message); }
    finally {
      pendingTeasers.delete(id);
      updateStatus();
      if (selected === id) renderInspector();
    }
  };
  box.append(field(item.src ? 'Replace image' : 'Choose image', picker));
  if (item.src) {
    const alt = element('input');
    alt.type = 'text'; alt.maxLength = 500; alt.value = item.alt || '';
    alt.oninput = () => setProperty('alt', alt.value);
    const remove = element('button', 'subtle', 'Clear image');
    remove.onclick = () => change(state => {
      delete state.shared.elements[id].src;
      delete state.shared.elements[id].alt;
    }, '', true);
    box.append(field('Alt text', alt), remove);
  }
  return box;
}
function renderInspector() {
  const root = $('inspector-content');
  if (!selected || !nodes.has(selected)) { root.innerHTML = blankInspector; return; }
  const { node, textEditable } = nodes.get(selected), item = settings(selected), computed = frame.contentWindow.getComputedStyle(node);
  root.replaceChildren();
  const heading = element('div', 'inspector-heading');
  heading.append(element('p', 'eyebrow', `${node.tagName.toLowerCase()} · ${isShared(selected) ? 'All pages' : 'This page'}`), element('h2', '', labelFor(node)), element('p', '', item.hidden ? 'Deleted from the page. Restore it below.' : 'Changes appear instantly in the preview.'));
  root.append(heading);
  if (isPaperTeaser(selected)) root.append(teaserControls(selected, item));
  if (node.matches('.work-item') && node.parentElement.dataset.workSection) {
    const content = section('Work entry');
    content.append(selectField('Work section', node.parentElement.dataset.workSection, workSections, value => {
      setProperty('workSection', value);
      select(selected, true);
    }));
    root.append(content);
  }
  const parentId = node.parentElement?.dataset.designId;
  if (parentId) { const parent = element('button', 'text-button', `Select parent: ${labelFor(node.parentElement)}`); parent.style.marginTop = '12px'; parent.style.fontSize = '12px'; parent.onclick = () => select(parentId); heading.append(parent); }
  if (textEditable || node.tagName === 'A') {
    const content = section('Content');
    if (textEditable) {
      const input = element('textarea'); input.id = 'element-text'; input.maxLength = 20000; input.value = nodeText(node);
      input.oninput = () => setProperty('text', input.value); content.append(field('Text', input));
    }
    if (node.tagName === 'A') {
      const input = element('input'); input.type = 'text'; input.value = node.getAttribute('href') || ''; input.placeholder = 'https://… or /work/';
      input.onchange = () => {
        const url = input.value.trim();
        if (safeHref(url) || (url === '' && isPublicationResource(selected))) {
          input.setCustomValidity(''); setProperty('href', url);
        } else {
          input.setCustomValidity('Use https://, http://, mailto:, tel:, /page/, or #anchor.'); input.reportValidity();
        }
      };
      input.oninput = () => input.setCustomValidity(''); content.append(field('Link destination', input));
    }
    root.append(content);
  }
  const typography = section('Typography');
  const row = element('div', 'field-row');
  const activeFont = findFont(computed.fontFamily);
  const weightNames = { '400': 'Regular', '500': 'Medium', '600': 'Semibold', '700': 'Bold' };
  const weights = { '': 'Default', ...Object.fromEntries((activeFont?.weights || [400, 500, 600, 700]).map(weight => [String(weight), weightNames[weight]])) };
  const previousWeight = item.styles?.['font-weight'];
  if (previousWeight && !Object.hasOwn(weights, previousWeight)) weights[previousWeight] = `${weightNames[previousWeight]} (simulated)`;
  row.append(numberField('Size', parseFloat(computed.fontSize), 8, 160, value => setStyle('font-size', value === undefined ? null : `${value}px`), .5), selectField('Weight', previousWeight || '', weights, value => setStyle('font-weight', value)));
  typography.append(createFontField(document, { id: 'element-font', label: 'Font', value: item.styles?.['font-family'], inheritedFamily: inheritedFont(node), sampleText: node.textContent, onChange: setElementFont }), row, colorField('Text color', hexColor(computed.color), value => setStyle('color', value)), selectField('Alignment', item.styles?.['text-align'] || '', { '': 'Default', left: 'Left', center: 'Center', right: 'Right' }, value => setStyle('text-align', value)), numberField('Line height', item.styles?.['line-height'] || '', 1, 3, value => setStyle('line-height', value === undefined ? null : String(value)), .1, '×'));
  root.append(typography);
  const appearance = section('Appearance');
  appearance.append(colorField('Background', hexColor(computed.backgroundColor), value => setStyle('background-color', value)), colorField('Border / divider', hexColor(computed.borderTopColor), value => setStyle('border-color', value)));
  const border = element('div', 'field-row');
  border.append(numberField('Border width', item.styles?.['border-width'] ? parseFloat(item.styles['border-width']) : '', 0, 12, value => setStyle('border-width', value === undefined ? null : `${value}px`)), numberField('Corner radius', parseFloat(computed.borderRadius) || 0, 0, 100, value => setStyle('border-radius', value === undefined ? null : `${value}px`)));
  appearance.append(border); root.append(appearance);
  const spacing = section('Spacing');
  for (const [label, props] of [['Padding', ['padding-top', 'padding-bottom', 'padding-left', 'padding-right']], ['Margin', ['margin-top', 'margin-bottom']]]) {
    for (let i = 0; i < props.length; i += 2) {
      const fields = element('div', 'field-row');
      for (const property of props.slice(i, i + 2)) fields.append(numberField(`${label} ${property.split('-')[1]}`, parseFloat(computed.getPropertyValue(property)) || 0, 0, 160, value => setStyle(property, value === undefined ? null : `${value}px`)));
      spacing.append(fields);
    }
  }
  root.append(spacing);
  const arrange = section('Arrange');
  const buttons = element('div', 'element-actions');
  const siblings = parentId ? directChildren(node.parentElement) : [], index = siblings.indexOf(node);
  for (const [label, direction] of [['Earlier', -1], ['Later', 1]]) { const button = element('button', '', label); button.disabled = !parentId || (direction === -1 ? index <= 0 : index >= siblings.length - 1); button.onclick = () => move(direction); buttons.append(button); }
  arrange.append(buttons, element('p', 'small', 'Moves within the same group. Select a parent to move a whole section.'));
  if (selected !== 'main') { const remove = element('button', `full ${item.hidden ? 'restore' : 'danger'}`, item.hidden ? 'Restore element' : 'Delete element'); remove.onclick = toggleDeleted; arrange.append(remove); }
  const reset = element('button', 'subtle full', 'Reset this element'); reset.id = 'reset-element'; reset.style.marginTop = '10px'; reset.disabled = !Object.keys(item).length && !scopeFor(design, path, selected).orders[selected];
  reset.onclick = () => change(state => { const scope = writableScope(state, path, selected); delete scope.elements[selected]; delete scope.orders[selected]; }, '', true);
  arrange.append(reset); root.append(arrange);
}
function renderTheme() {
  const root = $('theme-fields'); root.replaceChildren();
  const labels = { paper: 'Page background', ink: 'Primary text', muted: 'Secondary text', forest: 'Links & accents', line: 'Dividers' };
  const set = (key, value) => change(state => { if (value === undefined || value === '') delete state.theme[key]; else state.theme[key] = value; }, `theme:${key}`, true);
  for (const [key, fallback] of Object.entries(palette)) root.append(colorField(labels[key], design.theme[key] || fallback, value => set(key, value), false));
  root.append(createFontField(document, { id: 'body-font', label: 'Body font', value: design.theme.font, inheritedFamily: fonts['chivo-mono'], sampleText: doc?.querySelector('main p')?.textContent, onChange: value => set('font', value) }), numberField('Content width', design.theme.width || 760, 480, 1200, value => set('width', value), 10));
  root.append(element('p', 'small', 'Individual element settings take priority over site style. Reset an element to let it inherit the site style again.'));
}

async function save() {
  if (!ready || saving || pendingTeasers.size || !dirty()) return;
  saving = true; updateStatus(); message();
  const snapshot = copy(design);
  try {
    const response = await fetch('/__designer/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design: snapshot, revision }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not save.');
    revision = result.revision; saved = copy(snapshot); storeDraft();
  } catch (error) { message(`${error.message} Your unsaved edits are still here. You can export a backup.`); }
  finally { saving = false; updateStatus(); }
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(copy(design)); design = undoStack.pop(); lastEdit = '';
  paint(); renderLayers(); renderInspector(); renderTheme(); updateStatus(); storeDraft();
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(copy(design)); design = redoStack.pop(); lastEdit = '';
  paint(); renderLayers(); renderInspector(); renderTheme(); updateStatus(); storeDraft();
}
function shortcuts(event) {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); save(); }
  else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && !typing) { event.preventDefault(); event.shiftKey ? redo() : undo(); }
  else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y' && !typing) { event.preventDefault(); redo(); }
  else if (event.key === 'Delete' && !typing && !preview && selected) { event.preventDefault(); if (!settings(selected).hidden) toggleDeleted(); }
  else if (event.key === 'Escape' && !typing && !$('help-dialog').open) { selected = null; markSelection(); renderLayers(); renderInspector(); }
}
document.addEventListener('keydown', shortcuts);
window.addEventListener('beforeunload', event => { if (dirty() || pendingTeasers.size) { event.preventDefault(); event.returnValue = ''; } });
$('page').onchange = () => navigate($('page').value);
$('undo').onclick = undo; $('redo').onclick = redo; $('save').onclick = save;
$('preview').onclick = () => { preview = !preview; $('preview').textContent = preview ? 'Back to editing' : 'Preview'; $('canvas-mode').textContent = preview ? 'Preview · page links are active' : 'Editing · links select elements'; paint(); };
for (const button of document.querySelectorAll('[data-device]')) button.onclick = () => {
  if (button.tagName !== 'BUTTON') return;
  $('canvas-shell').dataset.device = button.dataset.device;
  document.querySelectorAll('button[data-device]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
};
function switchTab(theme) {
  $('theme-panel').hidden = !theme; $('elements-panel').hidden = theme;
  $('theme-tab').setAttribute('aria-selected', String(theme)); $('elements-tab').setAttribute('aria-selected', String(!theme));
  $('theme-tab').tabIndex = theme ? 0 : -1; $('elements-tab').tabIndex = theme ? -1 : 0;
  if (theme) renderTheme();
}
$('theme-tab').onclick = () => switchTab(true); $('elements-tab').onclick = () => switchTab(false);
document.querySelector('[role=tablist]').onkeydown = event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); const theme = $('theme-tab').getAttribute('aria-selected') !== 'true'; switchTab(theme); $(theme ? 'theme-tab' : 'elements-tab').focus(); } };
$('reset-theme').onclick = () => { change(state => { state.theme = {}; }, '', true); renderTheme(); };
$('help-button').onclick = () => $('help-dialog').showModal(); $('close-help').onclick = () => $('help-dialog').close();
$('export').onclick = () => {
  if (!ready) return;
  const blob = new Blob([JSON.stringify(design, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const link = element('a'); link.href = url; link.download = `website-design-${new Date().toISOString().slice(0, 10)}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('import').onclick = () => { if (ready) $('import-file').click(); };
$('import-file').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > 750000) throw new Error('The design file is too large.');
    const imported = validateDesign(JSON.parse(await file.text()));
    change(state => { Object.assign(state, imported); }, '', true); renderTheme(); message('Design imported into your draft. Review it, then save. Undo restores the previous design.');
  } catch (error) { message(`Could not import: ${error.message}`); }
  event.target.value = '';
};
$('recover').onclick = () => {
  if (!recovery) return;
  change(state => { Object.assign(state, recovery.design); }, '', true); renderTheme(); $('draft-notice').hidden = true; recovery = null; message('Draft restored. Review your changes, then save.');
};
$('dismiss-draft').onclick = () => { $('draft-notice').hidden = true; recovery = null; storeDraft(); };

async function start() {
  try {
    const response = await fetch('/__designer/state');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load design.');
    design = validateDesign(result.design); saved = copy(design); revision = result.revision; ready = true;
    draftKey = `website-design-draft:${result.project || location.origin}`;
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
      if (draft && !equal(draft.design, design)) { recovery = { ...draft, design: validateDesign(draft.design) }; $('draft-notice').hidden = false; }
    } catch { /* Invalid or unavailable drafts must not prevent project editing. */ }
    const requested = normalizePath(new URL(location.href).searchParams.get('page') || '/');
    const exists = [...$('page').options].some(option => option.value === requested);
    navigate(exists ? requested : '/'); renderTheme(); updateStatus();
  } catch (error) { message(`Could not connect to the local editor: ${error.message}. Run npm run dev and open /designer/.`); $('save-status').textContent = 'Disconnected'; }
}
start();
