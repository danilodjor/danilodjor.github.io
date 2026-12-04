import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site as profile } from '../data/site';

const xmlEscape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export const GET: APIRoute = async ({ site }) => {
  const base = site!;
  const posts = (await getCollection('blog', ({ data }) => !data.draft))
    .sort((a,b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
  const items = posts.map(p => {
    const url = new URL(`/notes/${p.id}/`, base).toString();
    return `<item><title>${xmlEscape(p.data.title)}</title><link>${url}</link><guid>${url}</guid><description>${xmlEscape(p.data.description)}</description><pubDate>${p.data.pubDate.toUTCString()}</pubDate></item>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${xmlEscape(profile.name)} — Notes</title><link>${base.toString()}</link><description>Thoughts on artificial intelligence, research, and technology.</description><language>en</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
