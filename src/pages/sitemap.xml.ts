import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getWork, workPath } from '../data/work';
export const GET: APIRoute = async ({ site }) => {
  const base = site!;
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  const work = (await getWork()).filter(entry => !entry.draft);
  const paths = ['/', '/work/', ...work.map(workPath), '/notes/', '/now/', ...posts.map(p => `/notes/${p.id}/`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${new URL(path, base).toString()}</loc></url>`).join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
