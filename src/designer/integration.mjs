import { access, readFile, writeFile, rename, mkdir, copyFile, rm } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isTeaserSource, validateDesign } from './model.mjs';
import sharp from 'sharp';

export default function designer({ file = new URL('../data/design.json', import.meta.url) } = {}) {
  const revision = text => createHash('sha256').update(text).digest('hex');
  let queue = Promise.resolve();
  const teaserDirectory = new URL('./teasers/', file);
  const teaserFile = src => new URL(src.slice('/paper-teasers/'.length), teaserDirectory);
  return {
    name: 'local-design-studio',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const design = validateDesign(JSON.parse(await readFile(file, 'utf8')));
        const images = new Set(Object.values(design.shared.elements).filter(item => item.src && !item.hidden).map(item => item.src));
        if (!images.size) return;
        await mkdir(new URL('paper-teasers/', dir), { recursive: true });
        for (const src of images) await copyFile(teaserFile(src), new URL(src.slice(1), dir));
      },
      'astro:config:setup': ({ command, injectRoute }) => {
        if (command === 'dev') injectRoute({ pattern: '/designer', entrypoint: fileURLToPath(new URL('./Studio.astro', import.meta.url)) });
      },
      'astro:server:setup': ({ server }) => {
        // Static Astro pages strip query parameters before rendering. Preserve the
        // canvas flag in request locals before Astro creates its render context.
        server.middlewares.use((req, _res, next) => {
          const key = Symbol.for('astro.locals');
          req[key] = { ...req[key], designCanvas: new URL(req.url || '/', 'http://localhost').searchParams.has('design-canvas') };
          next();
        });
        // Saving the design must not reload the studio and discard its undo history.
        server.watcher.unwatch(fileURLToPath(file));
        server.watcher.unwatch(fileURLToPath(teaserDirectory));
        server.middlewares.use('/paper-teasers', async (req, res, next) => {
          const src = '/paper-teasers' + (req.url || '').split('?')[0];
          if (!isTeaserSource(src)) return next();
          try {
            const image = await readFile(teaserFile(src));
            res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' });
            res.end(image);
          } catch { res.writeHead(404); res.end(); }
        });
        server.middlewares.use('/__designer', (req, res) => {
          const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
          const handle = async () => {
            const host = req.headers.host || '';
            if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return send(403, { error: 'Open the studio on localhost.' });
            const remote = req.socket?.remoteAddress;
            if (remote && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) return send(403, { error: 'The editor only accepts local connections.' });
            if (req.headers.origin && req.headers.origin !== `http://${host}`) return send(403, { error: 'Origin not allowed.' });
            const route = (req.url || '').split('?')[0];
            if (route === '/teasers') {
              if (req.method !== 'POST') return send(405, { error: 'Method not allowed.' });
              if (!['image/png', 'image/jpeg', 'image/webp'].includes(req.headers['content-type'])) return send(415, { error: 'Choose a PNG, JPEG, or WebP image.' });
              const chunks = [];
              let bytes = 0;
              for await (const chunk of req) {
                bytes += chunk.length;
                if (bytes > 16 * 1024 * 1024) return send(413, { error: 'Choose an image smaller than 16 MB.' });
                chunks.push(chunk);
              }
              const image = sharp(Buffer.concat(chunks), { limitInputPixels: 50000000 });
              if (!['png', 'jpeg', 'webp'].includes((await image.metadata()).format)) return send(415, { error: 'Choose a PNG, JPEG, or WebP image.' });
              const data = await image.rotate().resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 90 }).toBuffer();
              const src = `/paper-teasers/${revision(data)}.webp`;
              await mkdir(teaserDirectory, { recursive: true });
              const temp = new URL(`.${randomUUID()}.tmp`, teaserDirectory);
              try {
                await writeFile(temp, data);
                await rename(temp, teaserFile(src));
              } finally { await rm(temp, { force: true }); }
              return send(201, { src });
            }
            if (route !== '/state') return send(404, { error: 'Unknown editor route.' });
            if (req.method === 'GET') {
              const raw = await readFile(file, 'utf8');
              return send(200, { design: validateDesign(JSON.parse(raw)), revision: revision(raw), project: revision(fileURLToPath(file)).slice(0, 16) });
            }
            if (req.method !== 'PUT') return send(405, { error: 'Method not allowed.' });
            if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Expected JSON.' });
            let body = '';
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 800000) return send(413, { error: 'Design file is too large.' });
            }
            const payload = JSON.parse(body);
            const design = validateDesign(payload.design);
            const save = async () => {
              const current = await readFile(file, 'utf8');
              if (revision(current) !== payload.revision) return send(409, { error: 'The design changed in another window. Export your draft as a backup, then reload before saving.' });
              for (const item of Object.values(design.shared.elements)) {
                if (item.src) {
                  try { await access(teaserFile(item.src)); }
                  catch { return send(400, { error: 'A teaser image file is missing. Choose the image again before saving.' }); }
                }
              }
              const raw = JSON.stringify(design, null, 2) + '\n';
              const temp = new URL('./design.json.tmp', file);
              await writeFile(temp, raw, 'utf8');
              await rename(temp, file);
              send(200, { design, revision: revision(raw) });
            };
            queue = queue.catch(() => {}).then(save);
            await queue;
          };
          handle().catch(error => { if (!res.headersSent) send(400, { error: error.message || 'Could not save the design.' }); });
        });
      },
    },
  };
}
