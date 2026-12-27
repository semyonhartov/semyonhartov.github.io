// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const CALENDAR_DIST = fileURLToPath(new URL('./calendar-app/dist', import.meta.url));
const CALENDAR_DIST_PREFIX = CALENDAR_DIST.endsWith(path.sep)
  ? CALENDAR_DIST
  : `${CALENDAR_DIST}${path.sep}`;

/** @type {Record<string, string>} */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

/** @param {string} filePath */
function isRegularFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

/**
 * Mounts the built TrackAdvent Vite app at /trackadvent/ during `astro dev`
 * so navigating to http://localhost:4321/trackadvent works without copying
 * calendar-app/dist into public/ or affecting CI build order.
 * @returns {import('vite').Plugin}
 */
function trackadventDevPlugin() {
  return {
    name: 'trackadvent-dev-mount',
    configureServer(server) {
      /** @type {import('vite').Connect.NextHandleFunction} */
      const handle = (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next();
          return;
        }

        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname === '/trackadvent') {
          res.statusCode = 302;
          res.setHeader('Location', `/trackadvent/${url.search}`);
          res.end();
          return;
        }

        if (!url.pathname.startsWith('/trackadvent/')) {
          next();
          return;
        }

        let relPath;
        try {
          relPath = decodeURIComponent(url.pathname.slice('/trackadvent/'.length));
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Bad Request');
          return;
        }

        if (relPath.includes('\0') || relPath.includes('\\')) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Forbidden');
          return;
        }

        const requested = relPath === '' ? 'index.html' : relPath;
        const candidate = path.resolve(CALENDAR_DIST, requested);
        if (candidate !== CALENDAR_DIST && !candidate.startsWith(CALENDAR_DIST_PREFIX)) {
          res.statusCode = 403;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Forbidden');
          return;
        }

        let filePath = candidate;
        if (!isRegularFile(filePath)) {
          if (relPath !== '' && (path.extname(relPath) !== '' || relPath.startsWith('assets/'))) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Not Found');
            return;
          }
          filePath = path.join(CALENDAR_DIST, 'index.html');
        }

        if (!isRegularFile(filePath)) {
          res.statusCode = 503;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(
            '<!doctype html><meta charset="utf-8"><title>TrackAdvent не собран</title>' +
              '<body style="font-family:system-ui,sans-serif;padding:2rem;line-height:1.5">' +
              '<h1>TrackAdvent ещё не собран</h1>' +
              '<p>Выполните <code>cd calendar-app &amp;&amp; npm run build</code>, чтобы открыть приложение на <code>/trackadvent/</code>, ' +
              'или запустите <code>cd calendar-app &amp;&amp; npm run dev</code> (обычно <code>http://localhost:5173/trackadvent/</code>).</p>' +
              '</body>'
          );
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        res.statusCode = 200;
        res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(fs.readFileSync(filePath));
      };

      // Register in post-hook via stack.unshift so /trackadvent/ runs before
      // Astro's trailingSlashMiddleware (which unshifts itself in its post-hook).
      return () => {
        server.middlewares.stack.unshift({ route: '', handle });
      };
    },
  };
}

export default defineConfig({
  site: 'https://hartov.ru',
  trailingSlash: 'never',
  integrations: [
    sitemap({
      customPages: ['https://hartov.ru/trackadvent/'],
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    plugins: [trackadventDevPlugin()],
  },
});
