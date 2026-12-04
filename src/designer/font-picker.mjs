import { fontCatalog, fontGroups, fonts, findFont, fontChoice } from './fonts.mjs';
import { ensureFont } from './font-loader.mjs';

export function createFontField(doc, { id, label, value, inheritedFamily, sampleText, onChange }) {
  const make = (tag, className = '', text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const wrapper = make('div', 'field font-field');
  const caption = make('label', 'field-label', label); caption.htmlFor = id;
  const select = make('select'); select.id = id;
  const inherited = findFont(inheritedFamily);
  const inheritedName = inherited?.name || inheritedFamily?.split(',')[0].replaceAll(/['"]/g, '').trim() || 'Site font';
  const original = make('option', '', `Default (${inheritedName})`); original.value = ''; select.append(original);
  for (const group of fontGroups) {
    const candidates = fontCatalog.filter(font => font.category === group.id);
    const options = make('optgroup'); options.label = `${group.label} · ${candidates.length}`;
    for (const font of candidates) {
      const option = make('option', '', font.name); option.value = font.id; option.title = font.description; options.append(option);
    }
    select.append(options);
  }
  const choice = fontChoice(value);
  if (choice && !fontCatalog.some(font => font.id === choice)) {
    const previousName = findFont(choice)?.name || 'Arial';
    const previous = make('option', '', `${previousName} (previous selection)`);
    previous.value = choice;
    select.append(previous);
  }
  select.value = choice;
  const specimen = make('div', 'font-specimen');
  const name = make('p', 'font-specimen-name');
  const words = sampleText?.trim().replace(/\s+/g, ' ') || 'Selected work';
  const excerpt = words.length > 72 ? words.slice(0, 71).trimEnd() + '…' : words;
  const sample = make('p', 'font-specimen-text', excerpt);
  const glyphs = make('p', 'font-specimen-glyphs', 'Aa Bb Cc · 0123456789');
  const note = make('p', 'font-note');
  const status = make('p', 'font-load-status'); status.setAttribute('role', 'status');
  const retry = make('button', 'text-button font-retry', 'Try loading again'); retry.type = 'button'; retry.hidden = true;
  const credit = make('a', 'font-specimen-credit');
  credit.target = '_blank';
  credit.rel = 'noopener noreferrer';
  specimen.append(name, sample, glyphs, credit);
  wrapper.append(caption, select, specimen, note, status, retry);
  let generation = 0;
  async function update() {
    const current = ++generation;
    const font = findFont(select.value || inheritedFamily);
    const stack = fonts[select.value] || inheritedFamily;
    name.textContent = font?.name || (select.value === 'sans' ? 'Arial' : inheritedName);
    credit.hidden = !font?.designer;
    if (font?.designer) {
      credit.textContent = font.designer;
      credit.href = 'https://fonts.google.com/specimen/' + encodeURIComponent(font.name).replaceAll('%20', '+');
      credit.setAttribute('aria-label', `View ${font.name} by ${font.designer} on Google Fonts`);
    }
    sample.style.fontFamily = stack || 'inherit'; glyphs.style.fontFamily = stack || 'inherit';
    note.textContent = font ? `${font.description}${font.weights.length === 1 ? ' Regular weight only.' : ''}` : 'Uses the font already set on this element.';
    status.textContent = font ? 'Loading font…' : ''; retry.hidden = true;
    const loaded = await ensureFont(doc, font?.id, { retry: true });
    if (current !== generation || !wrapper.isConnected) return;
    status.textContent = loaded ? '' : 'Font unavailable. Showing a fallback; check your connection.';
    retry.hidden = loaded;
  }
  select.onchange = () => { update(); onChange(select.value); };
  retry.onclick = update;
  // Let the caller attach the field before reporting the load result.
  queueMicrotask(update);
  return wrapper;
}
