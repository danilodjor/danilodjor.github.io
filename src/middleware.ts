import { defineMiddleware } from 'astro:middleware';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { transformHTML } from './designer/render.mjs';
import { validateDesign } from './designer/model.mjs';

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.includes('text/html') || context.url.pathname.startsWith('/designer')) return response;
  const design = validateDesign(JSON.parse(await readFile(resolve('src/data/design.json'), 'utf8')));
  const body = transformHTML(await response.text(), design, context.url.pathname, {
    canvas: import.meta.env.DEV && !!context.locals.designCanvas,
    annotate: import.meta.env.DEV,
  });
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
});
