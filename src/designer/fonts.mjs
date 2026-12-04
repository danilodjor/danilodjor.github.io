// A mix of dependable text faces and more expressive display faces.
// Google Fonts CSS API: https://developers.google.com/fonts/docs/css2
export const fontGroups = [
  { id: 'sans', label: 'Sans-serif' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Monospace' },
];
const fallbacks = { sans: 'Arial, Helvetica, sans-serif', serif: 'Georgia, serif', mono: 'Menlo, monospace' };
// Credits and available cuts follow each family's METADATA.pb in google/fonts.
const regular = [400];
const regularBold = [400, 700];
const entries = [
  ['Fahkwang', 'sans', 'Cadson Demak', 'Wide bowls and fine strokes echo old Thai newspaper headlines. Try it on your name.'],
  ['Schibsted Grotesk', 'sans', 'Bakken & Bæck, Henrik Kongsvoll', 'Open counters keep a long project title legible even in a tightly packed index.'],
  ['Ysabeau', 'sans', 'Christian Thalmann', 'Garamond proportions give a sans-serif paragraph the rhythm of a printed book.'],
  ['Archivo Narrow', 'sans', 'Omnibus-Type', 'Narrow capitals fit a substantial research title on one line.'],
  ['Familjen Grotesk', 'sans', 'Familjen STHLM AB', 'Look at the joins in the lowercase letters. They give a short heading a hand-cut edge.'],
  ['Commissioner', 'sans', 'Kostas Bartsokas', 'Broad, open lowercase forms give a dense abstract some breathing room.'],
  ['Barlow Condensed', 'sans', 'Jeremy Tribby', 'Tall, economical letters suit project indexes and stacked headings.'],
  ['Syne', 'sans', 'Bonjour Monde, Lucas Descroix, George Triantafyllakos', 'Use a heavier weight on a short title to bring out its broad, poster-like silhouette.'],
  ['Unbounded', 'sans', 'NaN', 'The unusually wide letters can fill a masthead with just a few words.'],
  ['Darker Grotesque', 'sans', 'Gabriel Lam, ViệtAnh Nguyễn', 'A low lowercase silhouette leaves space above the letters. Give it room in a title.'],
  ['Dela Gothic One', 'sans', 'artakana', 'Heavy, almost rectangular strokes turn a two-word heading into a block of ink.', regular],
  ['Hanken Grotesk', 'sans', 'Alfredo Marco Pradil, Hanken Design Co.', 'Compact and open at small sizes. A quiet partner for a more elaborate title.'],

  ['Castoro', 'serif', 'Tiro Typeworks', 'Deep serifs and measured spacing give a research note the texture of a book page.'],
  ['Piazzolla', 'serif', 'Juan Pablo del Peral, HT Fonts', 'Angular curves and a dark stroke give an essay title the bite of engraved lettering.'],
  ['Spectral', 'serif', 'Production Type', 'Crisp wedges and open counters hold up in a full paragraph on screen.'],
  ['Baskervville', 'serif', 'ANRT', 'Fine hairlines and a poised capital B suit a byline or an essay opening.'],
  ['Cormorant Infant', 'serif', 'Christian Thalmann', 'Single-storey forms soften the sharp contrast. Enlarge a name to see the difference.'],
  ['Young Serif', 'serif', 'Bastien Sozeau', 'The round bowls of b and d carry plenty of ink. Try a short section heading.', regular],
  ['Gloock', 'serif', 'Duarte Pinto', 'Broad dark strokes meet very fine hairlines. Use it large enough to see both.', regular],
  ['STIX Two Text', 'serif', 'Tiro Typeworks', 'Compact proportions suit an abstract, a bibliography, or a page of technical prose.'],
  ['Alegreya', 'serif', 'Juan Pablo del Peral, HT Fonts', 'A calligraphic stroke gives successive lines of an essay a gentle forward rhythm.'],
  ['Newsreader', 'serif', 'Production Type', 'Wide lowercase counters keep a reading column open at modest screen sizes.'],
  ['Bodoni Moda', 'serif', 'Owen Earl', 'An upright spine and hairline serifs make a name or single word feel like a masthead.'],
  ['Fraunces', 'serif', 'Undercase Type', 'Soft, swelling strokes give project titles the warmth of old display lettering.'],

  ['Chivo Mono', 'mono', 'Omnibus-Type', 'The site’s body face. Its even spacing keeps dates aligned and contrasts with serif paper titles.'],
  ['Fragment Mono', 'mono', 'Wei Huang, URW Design Studio', 'A fixed-width reworking of Nimbus Sans. Try dates for the precision of a Swiss index.', regular],
  ['Xanh Mono', 'mono', 'Yellow Type, Lâm Bảo, Duy Dao', 'Fine serifs inside a fixed grid give a caption the character of a little literary journal.', regular],
  ['Space Mono', 'mono', 'Colophon Foundry', 'Circular bowls and abrupt joins give short labels a distinctly mechanical rhythm.', regularBold],
  ['Courier Prime', 'mono', 'Alan Dague-Greene', 'A screenplay face with broad counters. Try it on a field note or a quoted passage.', regularBold],
  ['Victor Mono', 'mono', 'Rune Bjørnerås', 'Narrow forms and tall ascenders leave room for long identifiers in a code sample.'],
  ['IBM Plex Mono', 'mono', 'Mike Abbink, Bold Monday', 'Rounded details inside a regular grid work well for figure labels and measurements.'],
  ['Overpass Mono', 'mono', 'Delve Withrington, Dave Bailey, Thomas Jockin', 'Road-sign proportions give short navigation labels a practical, legible shape.'],
  ['DM Mono', 'mono', 'Colophon Foundry', 'Soft curves sit inside even columns. Try it for dates alongside a sharp serif title.', [400, 500]],
  ['Cutive Mono', 'mono', 'Vernon Adams', 'Fine, typewritten strokes give a short annotation the lightness of a pencil note.', regular],
  ['Major Mono Display', 'mono', 'Emre Parlak', 'Type the same word in upper and lowercase to switch between two sets of display capitals.', regular],
  ['Martian Mono', 'mono', 'Roman Shamin, Evil Martians', 'Broad, square glyphs hold their shape in a short instrument label or a row of numbers.'],
  ['Anonymous Pro', 'mono', 'Mark Simonson', 'Distinct shapes for I, l and 1 make it a good choice for compact technical annotations.', regularBold],
];

function makeFont([name, category, designer, description, weights = [400, 500, 600, 700]]) {
  return {
    id: name.toLowerCase().replaceAll(' ', '-'), name, category, designer, description, weights,
    stack: `'${name}', ${fallbacks[category]}`,
  };
}
export const fontCatalog = entries.map(makeFont);

// Retired choices still render in existing designs and can be restored from backups.
const retired = {
  sans: ['Inter', 'DM Sans', 'Manrope', 'Plus Jakarta Sans', 'Work Sans', 'IBM Plex Sans', 'Space Grotesk', 'Outfit', 'Sora', 'Urbanist', 'Bricolage Grotesque'],
  serif: ['Source Serif 4', 'Lora', 'Literata', 'Crimson Pro', 'Cormorant Garamond', 'EB Garamond', 'Playfair Display', 'Vollkorn', 'Instrument Serif'],
  mono: ['JetBrains Mono', 'Fira Code', 'Source Code Pro', 'Roboto Mono', 'Inconsolata', 'Red Hat Mono', 'Azeret Mono', 'Geist Mono', 'Syne Mono'],
};
const singleCut = new Set(['Instrument Serif', 'Syne Mono']);
const knownFonts = [...fontCatalog];
for (const [category, names] of Object.entries(retired)) {
  for (const name of names) {
    knownFonts.push(makeFont([name, category, '', 'Previously available in the font library.', singleCut.has(name) ? regular : undefined]));
  }
}
const legacyFonts = { serif: "'Source Serif 4', Georgia, serif", sans: 'Arial, Helvetica, sans-serif', mono: "'Chivo Mono', Menlo, monospace" };
// Keep saved designs and old exported backups valid without changing their appearance.
export const fonts = { ...Object.fromEntries(knownFonts.map(font => [font.id, font.stack])), ...legacyFonts };
export const defaultFontIds = ['source-serif-4', 'chivo-mono'];
export function findFont(value) {
  if (typeof value !== 'string' || !value) return undefined;
  const stack = Object.hasOwn(fonts, value) ? fonts[value] : value;
  const family = stack.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
  return knownFonts.find(font => font.stack === stack || font.name.toLowerCase() === family.toLowerCase());
}
export function fontChoice(value) {
  if (!value) return '';
  return findFont(value)?.id || (value === 'sans' || value === legacyFonts.sans ? 'sans' : '');
}
export function fontStylesheetURL(values) {
  const selected = [...new Map(values.map(findFont).filter(Boolean).map(font => [font.id, font])).values()];
  if (!selected.length) return '';
  const families = selected.sort((a, b) => a.name.localeCompare(b.name, 'en')).map(font =>
    `family=${encodeURIComponent(font.name).replaceAll('%20', '+')}:wght@${font.weights.join(';')}`);
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}
export function fontIdsForPage(design, path) {
  const ids = new Set(defaultFontIds);
  const add = value => { const font = findFont(value); if (font) ids.add(font.id); };
  add(design.theme.font);
  const page = path === '/' ? '/' : `/${path.split('/').filter(Boolean).join('/')}/`;
  for (const scope of [design.shared, design.pages[page]]) {
    for (const item of Object.values(scope?.elements || {})) if (!item.hidden) add(item.styles?.['font-family']);
  }
  return [...ids];
}
