import { findFont, fontStylesheetURL } from './fonts.mjs';

const documents = new WeakMap();
// Cache each family in each document. Undo and page editing do not reload it.
export function ensureFont(doc, value, { retry = false, timeout = 15000 } = {}) {
  const font = findFont(value);
  if (!font) return Promise.resolve(true); // An inherited system font, such as Arial.
  let cache = documents.get(doc);
  if (!cache) { cache = new Map(); documents.set(doc, cache); }
  const existing = cache.get(font.id);
  if (existing && !(retry && existing.failed)) return existing.promise;
  const entry = { failed: false, promise: null };
  entry.promise = new Promise(resolve => {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = fontStylesheetURL([font.id]);
    link.dataset.designerFont = font.id;
    let settled = false;
    const finish = success => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      link.onload = null; link.onerror = null;
      entry.failed = !success;
      if (!success) link.remove();
      resolve(success);
    };
    const timer = setTimeout(() => finish(false), timeout);
    link.onerror = () => finish(false);
    link.onload = async () => {
      try {
        const faces = await doc.fonts.load(`400 20px "${font.name}"`);
        finish(faces.length > 0);
      } catch { finish(false); }
    };
    doc.head.append(link);
  });
  cache.set(font.id, entry);
  return entry.promise;
}

export function ensurePageFonts(doc, ids) {
  // The original page already loads these families through its stylesheet.
  const base = new Set((doc.querySelector('[data-site-fonts]')?.dataset.fontIds || '').split(' '));
  return Promise.all(ids.filter(id => !base.has(id)).map(id => ensureFont(doc, id, { retry: true })));
}
