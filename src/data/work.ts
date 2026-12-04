import { getCollection, type CollectionEntry } from 'astro:content';

export type WorkItem = CollectionEntry<'papers'>['data'] & { id: string };

export async function getWork(): Promise<WorkItem[]> {
  const papers = await getCollection('papers', ({ data }) => import.meta.env.DEV || !data.draft);
  return papers.map(({ id, data }) => ({ ...data, id }))
    .sort((a, b) => b.year.localeCompare(a.year) || a.title.localeCompare(b.title));
}

export function workPath(entry: WorkItem) {
  return `/work/${entry.id}/`;
}
