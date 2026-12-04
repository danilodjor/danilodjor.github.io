// Shared by the studio, development API, and static HTML renderer.
import { fonts } from './fonts.mjs';
import { workSections } from '../data/work-sections.mjs';
export { fonts } from './fonts.mjs';
export const emptyDesign = () => ({ version: 1, theme: {}, shared: { elements: {}, orders: {} }, pages: {} });
export const palette = { paper: '#fafaf8', ink: '#252725', muted: '#666963', forest: '#294b3f', line: '#e5e3de' };
export const normalizePath = path => path === '/' ? '/' : `/${path.split('/').filter(Boolean).join('/')}/`;
export const isPaperTeaser = id => id.startsWith('paper-teaser/');
export const isPublicationResource = id => /^publication-resource\/(project|github|arxiv)$/.test(id);
export const isTeaserSource = value => typeof value === 'string' && /^\/paper-teasers\/[a-f0-9]{64}\.webp$/.test(value);
export const isShared = id => id === 'header' || id.startsWith('header/') || id === 'footer' || id.startsWith('footer/') || isPaperTeaser(id);
export const scopeFor = (design, path, id) => isShared(id) ? design.shared : (design.pages[normalizePath(path)] || { elements: {}, orders: {} });
export function workSectionMoves(design, path) {
  if (normalizePath(path) !== '/work/') return [];
  return Object.entries(design.pages['/work/']?.elements || {})
    .filter(([, item]) => item.workSection)
    .map(([id, item]) => [id, `work-list/${item.workSection}`]);
}
export function writableScope(design, path, id) {
  return isShared(id) ? design.shared : (design.pages[normalizePath(path)] ??= { elements: {}, orders: {} });
}
export const safeHref = value => /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(value) && !/[\s<>"'\\\x00-\x1f]/.test(value);
const color = value => typeof value === 'string' && /^(#[\da-f]{6}|transparent)$/i.test(value);
const px = (value, min, max) => typeof value === 'string' && /^\d+(\.\d+)?px$/.test(value) && parseFloat(value) >= min && parseFloat(value) <= max;
const styles = {
  color, 'background-color': color, 'border-color': color,
  'font-size': v => px(v, 8, 160), 'font-weight': v => ['400', '500', '600', '700'].includes(v),
  'font-family': v => Object.values(fonts).includes(v), 'text-align': v => ['left', 'center', 'right'].includes(v),
  'line-height': v => typeof v === 'string' && Number(v) >= 1 && Number(v) <= 3,
  'padding-top': v => px(v, 0, 160), 'padding-bottom': v => px(v, 0, 160),
  'padding-left': v => px(v, 0, 160), 'padding-right': v => px(v, 0, 160),
  'margin-top': v => px(v, 0, 160), 'margin-bottom': v => px(v, 0, 160),
  'border-radius': v => px(v, 0, 100), 'border-width': v => px(v, 0, 12),
};
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const validId = id => /^[a-zA-Z0-9_./:-]{1,260}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);
export function validateDesign(value) {
  const fail = message => { throw new Error(message); };
  if (!record(value) || value.version !== 1 || !record(value.theme) || !record(value.pages) || !record(value.shared)) fail('Invalid design file. Expected version 1.');
  if (JSON.stringify(value).length > 750000) fail('Design file is too large.');
  const clean = emptyDesign();
  for (const [key, v] of Object.entries(value.theme)) {
    if (Object.hasOwn(palette, key) && color(v) && v !== 'transparent') clean.theme[key] = v;
    else if (key === 'font' && Object.hasOwn(fonts, v)) clean.theme[key] = v;
    else if (key === 'width' && Number.isInteger(v) && v >= 480 && v <= 1200) clean.theme[key] = v;
    else fail(`Invalid theme setting: ${key}`);
  }
  function scope(input) {
    if (!record(input) || !record(input.elements) || !record(input.orders)) fail('Invalid element settings.');
    const output = { elements: {}, orders: {} };
    for (const [id, item] of Object.entries(input.elements)) {
      if (!validId(id) || !record(item)) fail('Invalid element.');
      const result = {};
      for (const [key, v] of Object.entries(item)) {
        if (key === 'styles' && record(v)) {
          result.styles = {};
          for (const [property, setting] of Object.entries(v)) {
            if (!Object.hasOwn(styles, property) || !styles[property](setting)) fail(`Invalid style: ${property}`);
            result.styles[property] = setting;
          }
        } else if (key === 'hidden' && typeof v === 'boolean' && id !== 'main') result.hidden = v;
        else if (key === 'text' && typeof v === 'string' && v.length <= 20000) result.text = v;
        else if (key === 'href' && typeof v === 'string' && (safeHref(v) || (v === '' && isPublicationResource(id)))) result.href = v;
        else if (key === 'workSection' && /^work-[^/]+$/.test(id) && typeof v === 'string' && Object.hasOwn(workSections, v)) result.workSection = v;
        else if (key === 'src' && isPaperTeaser(id) && isTeaserSource(v)) result.src = v;
        else if (key === 'alt' && isPaperTeaser(id) && typeof v === 'string' && v.length <= 500) result.alt = v;
        else fail(`Invalid element setting: ${key}`);
      }
      output.elements[id] = result;
    }
    for (const [id, children] of Object.entries(input.orders)) {
      if (!validId(id) || !Array.isArray(children) || children.length > 1000 || !children.every(c => typeof c === 'string' && validId(c)) || new Set(children).size !== children.length) fail('Invalid element order.');
      output.orders[id] = children;
    }
    return output;
  }
  clean.shared = scope(value.shared);
  for (const [path, entry] of Object.entries(value.pages)) {
    if (!path.startsWith('/') || path.length > 600 || /[?#<>\\]/.test(path)) fail('Invalid page path.');
    clean.pages[normalizePath(path)] = scope(entry);
  }
  return clean;
}
export function themeCSS(theme) {
  const vars = Object.keys(palette).filter(key => theme[key]).map(key => `--${key}:${theme[key]};`).join('');
  return `:root{${vars}${theme.muted ? `--detail:${theme.muted};--quote:${theme.muted};` : ''}${theme.font ? `--body-font:${fonts[theme.font]};` : ''}}${theme.width ? `.page-width{max-width:${theme.width}px}` : ''}`;
}
// Reorder only known siblings. Never move a node to a different parent.
export function orderedChildren(children, order, getId) {
  const available = new Map(children.map(child => [getId(child), child]).filter(([id]) => id));
  const arranged = [...order.filter(id => available.has(id)).map(id => available.get(id)), ...children.filter(child => getId(child) && !order.includes(getId(child)))];
  let index = 0;
  return children.map(child => getId(child) ? arranged[index++] : child);
}
