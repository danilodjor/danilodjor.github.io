import { parse, renderSync, ELEMENT_NODE } from 'ultrahtml';
import { scopeFor, themeCSS, orderedChildren, workSectionMoves } from './model.mjs';
import { fontIdsForPage, fontStylesheetURL } from './fonts.mjs';

const excluded = new Set(['script', 'style', 'link', 'meta', 'br', 'path', 'defs', 'noscript', 'template']);
const escapeText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function transformHTML(html, design, path, { canvas = false, annotate = false } = {}) {
  const tree = parse(html);
  const nodes = new Map();
  let head;
  function visit(node, parentId = null) {
    if (node.type !== ELEMENT_NODE) { node.children?.forEach(child => visit(child, parentId)); return; }
    if (node.name === 'head') head = node;
    if (excluded.has(node.name) || node.attributes['data-designer-ignore'] !== undefined) return;
    let id = null;
    if (node.name === 'header' && node.attributes['data-design-id'] === 'header') id = 'header';
    else if (node.name === 'main') id = 'main';
    else if (node.name === 'footer' && node.attributes['data-design-id'] === 'footer') id = 'footer';
    else if (parentId) {
      const siblings = node.parent.children.filter(sibling => sibling.type === ELEMENT_NODE && sibling.name === node.name);
      id = node.attributes['data-design-id'] || `${parentId}/${node.name}:${siblings.indexOf(node)}`;
    }
    if (id) { node.attributes['data-design-id'] = id; nodes.set(id, node); }
    node.children?.forEach(child => visit(child, id));
  }
  visit(tree);
  if (!canvas) {
    if (head) {
      head.children.push(...parse(`<style data-design-theme>${themeCSS(design.theme)}</style>`).children);
      const fontIds = fontIdsForPage(design, path);
      let link = head.children.find(node => node.name === 'link' && Object.hasOwn(node.attributes, 'data-site-fonts'));
      if (!link) { link = parse('<link rel="stylesheet" data-site-fonts>').children[0]; head.children.push(link); }
      link.attributes.href = fontStylesheetURL(fontIds);
      link.attributes['data-font-ids'] = fontIds.join(' ');
    }
    for (const [id, listId] of workSectionMoves(design, path)) {
      const entry = nodes.get(id), list = nodes.get(listId);
      if (!entry || !list || entry.parent === list) continue;
      entry.parent.children = entry.parent.children.filter(child => child !== entry);
      entry.parent = list;
      list.children.push(entry);
    }
    for (const [id, node] of nodes) {
      const scope = scopeFor(design, path, id);
      const settings = scope.elements[id];
      if (settings) {
        if (settings.hidden && id !== 'main') { node.parent.children = node.parent.children.filter(child => child !== node); continue; }
        if (node.name === 'img' && settings.src) {
          node.attributes.src = settings.src;
          node.attributes.alt = escapeText(settings.alt || '').replaceAll('"', '&quot;');
        }
        if (settings.styles) node.attributes.style = `${node.attributes.style || ''};${Object.entries(settings.styles).map(([key, value]) => `${key}:${value} !important`).join(';')}`;
        if (settings.styles?.['border-width']) node.attributes.style += ';border-style:solid !important';
        if (settings.text !== undefined && node.children.every(child => child.type !== ELEMENT_NODE || child.name === 'br')) {
          const text = escapeText(settings.text);
          node.children = parse(node.name === 'code' ? text : text.replaceAll('\n', '<br>')).children;
        }
        if (settings.href !== undefined && node.name === 'a') {
          if (settings.href) node.attributes.href = settings.href;
          else delete node.attributes.href;
        }
      }
      if (scope.orders[id]) node.children = orderedChildren(node.children, scope.orders[id], child => child.attributes?.['data-design-id']);
    }
  }
  if (!annotate) for (const node of nodes.values()) { delete node.attributes['data-design-id']; delete node.attributes['data-design-label']; }
  return renderSync(tree);
}
