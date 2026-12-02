/**
 * @file dev-server.js
 * @description Servidor de desarrollo local con soporte de Clean URLs (emula .htaccess de Hostinger/LiteSpeed).
 * Uso: npm run dev
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const HOST = '127.0.0.1';
const PREFERRED_PORT = Number(process.env.PORT) || 5500;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const BLOCKED_PREFIXES = ['/.git', '/scripts', '/scratch', '/_originales', '/node_modules'];
const BLOCKED_FILES = ['/package.json', '/package-lock.json', '/ejemplo de nueva pagina.html'];

function isSafeSubpath(resolvedPath) {
  const rel = path.relative(ROOT_DIR, resolvedPath);
  return !rel.startsWith('..') && !path.isAbsolute(rel);
}

function sendRedirect(res, location) {
  res.writeHead(301, { Location: location });
  res.end();
}

const HASHED_ASSET_RE = /\.[0-9a-f]{8,}\.(css|js|mjs|json|avif|webp|jpe?g|png|svg|ico|woff2)$/i;

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = HASHED_ASSET_RE.test(filePath)
    ? 'public, max-age=31536000, immutable'
    : 'no-cache, must-revalidate';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl
  });
  fs.createReadStream(filePath).pipe(res);
}

export function handleRequest(req, res) {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || HOST}`);
  const pathname = decodeURIComponent(reqUrl.pathname);
  const search = reqUrl.search || '';

  // Bloquear rutas internas igual que .htaccess
  if (
    BLOCKED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    BLOCKED_FILES.includes(pathname)
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  // Redirecciones 301 equivalentes a .htaccess
  if (/^\/index\.html$/i.test(pathname)) {
    return sendRedirect(res, `/${search}`);
  }

  if (/^\/(?:pages\/)?31-ventanas-de-gratitud(?:\.html)?\/?$/i.test(pathname)) {
    return sendRedirect(res, `/gratitud${search}`);
  }

  const pagesHtmlMatch = pathname.match(/^\/pages\/([a-z0-9-]+)\.html\/?$/i);
  if (pagesHtmlMatch) {
    const slug = pagesHtmlMatch[1];
    if (fs.existsSync(path.join(ROOT_DIR, 'pages', `${slug}.html`))) {
      return sendRedirect(res, `/${slug}${search}`);
    }
  }

  const pagesCleanMatch = pathname.match(/^\/pages\/([a-z0-9-]+)\/?$/i);
  if (pagesCleanMatch) {
    const slug = pagesCleanMatch[1];
    if (fs.existsSync(path.join(ROOT_DIR, 'pages', `${slug}.html`))) {
      return sendRedirect(res, `/${slug}${search}`);
    }
  }

  const rootHtmlMatch = pathname.match(/^\/([a-z0-9-]+)\.html$/i);
  if (rootHtmlMatch) {
    const slug = rootHtmlMatch[1];
    if (fs.existsSync(path.join(ROOT_DIR, 'pages', `${slug}.html`))) {
      return sendRedirect(res, `/${slug}${search}`);
    }
  }

  const trailingSlashMatch = pathname.match(/^\/([a-z0-9-]+)\/$/i);
  if (trailingSlashMatch) {
    const slug = trailingSlashMatch[1];
    if (fs.existsSync(path.join(ROOT_DIR, 'pages', `${slug}.html`))) {
      return sendRedirect(res, `/${slug}${search}`);
    }
  }

  // Raíz -> index.html
  if (pathname === '/') {
    return sendFile(res, path.join(ROOT_DIR, 'index.html'));
  }

  // Archivo estático real (/css/*, /js/*, /assets/*, /manifest.webmanifest, etc.)
  const candidatePath = path.resolve(ROOT_DIR, pathname.slice(1));
  if (isSafeSubpath(candidatePath) && fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
    return sendFile(res, candidatePath);
  }

  // Reescritura interna de Clean URL: /<slug> -> pages/<slug>.html
  const cleanMatch = pathname.match(/^\/([a-z0-9-]+)$/i);
  if (cleanMatch) {
    const pagePath = path.join(ROOT_DIR, 'pages', `${cleanMatch[1]}.html`);
    if (fs.existsSync(pagePath) && fs.statSync(pagePath).isFile()) {
      return sendFile(res, pagePath);
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`404 Not Found: ${pathname}`);
}

export function startServer(port = PREFERRED_PORT) {
  const server = http.createServer(handleRequest);

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && !process.env.PORT && port === 5500) {
      console.log('El puerto 5500 está ocupado (ej. Live Server). Iniciando en puerto alternativo 3000...');
      startServer(3000);
      return;
    }
    console.error('Error iniciando servidor local:', err.message);
    process.exit(1);
  });

  server.listen(port, HOST, () => {
    const actualPort = typeof server.address() === 'object' && server.address() ? server.address().port : port;
    console.log(`\nConexión Celestial TV (Clean URLs) corriendo en: http://${HOST}:${actualPort}`);
    console.log('Rutas disponibles: /, /testimonios, /esperanza, /programas, /gratitud, /donaciones, /privacidad, /terminos\n');
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
