import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('--- VERIFICACIÓN INTEGRAL DE CLEAN URLs (HOSTINGER / LITESPEED) ---');

// 1. Verificar .htaccess y despliegue
const htaccessPath = path.join(rootDir, '.htaccess');
assert.ok(fs.existsSync(htaccessPath), '.htaccess debe existir en la raíz');
const htaccess = fs.readFileSync(htaccessPath, 'utf8');
assert.ok(htaccess.includes('RewriteEngine On'), '.htaccess activa mod_rewrite');
assert.ok(htaccess.includes('RewriteBase /'), '.htaccess define RewriteBase /');
assert.ok(htaccess.includes('%{THE_REQUEST}'), '.htaccess usa %{THE_REQUEST} para evitar bucles 301');
assert.ok(htaccess.includes('R=301,QSA,L'), '.htaccess usa R=301 y conserva query strings (QSA)');
assert.ok(htaccess.includes('RewriteRule ^([a-z0-9-]+)/?$ pages/$1.html [QSA,L]'), '.htaccess reescribe internamente /ruta -> pages/ruta.html');
assert.ok(htaccess.includes('X-Content-Type-Options'), '.htaccess incluye cabeceras de seguridad');
assert.ok(htaccess.includes('ExpiresActive On'), '.htaccess incluye reglas de caché');

const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
assert.ok(!gitignore.split(/\r?\n/).some((line) => line.trim() === '.htaccess'), '.gitignore no excluye .htaccess');
console.log('✓ .htaccess verificado (mod_rewrite, anti-bucles THE_REQUEST, 301 QSA, seguridad y caché) y no ignorado por Git.');

// 2. Verificar páginas HTML, canonical, OG y existencia de todos los recursos referenciados
const expectedRoutes = [
  { file: 'index.html', route: '/' },
  { file: 'pages/donaciones.html', route: '/donaciones' },
  { file: 'pages/esperanza.html', route: '/esperanza' },
  { file: 'pages/gratitud.html', route: '/gratitud' },
  { file: 'pages/programas.html', route: '/programas' },
  { file: 'pages/testimonios.html', route: '/testimonios' },
  { file: 'pages/privacidad.html', route: '/privacidad' },
  { file: 'pages/terminos.html', route: '/terminos' }
];

const expectedDomain = 'https://conexioncelestialtv.com';

for (const { file, route } of expectedRoutes) {
  const fullPath = path.join(rootDir, file);
  assert.ok(fs.existsSync(fullPath), `${file} existe`);
  const html = fs.readFileSync(fullPath, 'utf8');

  const expectedCanonical = `${expectedDomain}${route}`;
  assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}"`), `${file} tiene canonical=${expectedCanonical}`);
  assert.ok(html.includes(`<meta property="og:url" content="${expectedCanonical}"`), `${file} tiene og:url=${expectedCanonical}`);
  assert.ok(html.includes(`<meta property="og:image" content="${expectedDomain}/assets/img/logos_iconos/og-image.jpg"`), `${file} tiene og:image de producción`);
  assert.ok(!html.includes('TU-DOMINIO.com'), `${file} sin marcador TU-DOMINIO.com`);

  // Verificar que todas las rutas locales href/src/srcset/imagesrcset existan en disco o sean clean URLs válidas
  const attrMatches = [...html.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)].map((m) => m[1]);
  for (const urlPath of attrMatches) {
    if (urlPath === '/') {
      assert.ok(fs.existsSync(path.join(rootDir, 'index.html')), 'Ruta / existe en index.html');
    } else if (urlPath.startsWith('/assets/') || urlPath.startsWith('/css/') || urlPath.startsWith('/js/') || urlPath === '/manifest.webmanifest') {
      const diskPath = path.join(rootDir, urlPath.slice(1));
      assert.ok(fs.existsSync(diskPath), `${file}: recurso local no encontrado en disco -> ${urlPath}`);
    } else {
      const slug = urlPath.replace(/^\//, '');
      const targetHtml = path.join(rootDir, 'pages', `${slug}.html`);
      assert.ok(fs.existsSync(targetHtml), `${file}: enlace interno ${urlPath} no corresponde a pages/${slug}.html`);
    }
  }

  const srcsetMatches = [...html.matchAll(/(?:srcset|imagesrcset)="([^"]+)"/g)];
  for (const m of srcsetMatches) {
    const candidates = m[1].split(',').map((s) => s.trim().split(/\s+/)[0]);
    for (const candidate of candidates) {
      assert.ok(candidate.startsWith('/assets/'), `${file}: srcset debe iniciar con /assets/ -> ${candidate}`);
      assert.ok(fs.existsSync(path.join(rootDir, candidate.slice(1))), `${file}: imagen srcset faltante -> ${candidate}`);
    }
  }
}
console.log('✓ Todos los 8 HTML tienen canonical, og:url, og:image correctos y 100% de sus recursos y enlaces existen en disco.');

// 3. Verificar manifest.webmanifest, sitemap.xml y robots.txt
const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.start_url, '/', 'manifest start_url debe ser /');
for (const icon of manifest.icons) {
  assert.ok(icon.src.startsWith('/assets/'), `Icono manifest usa ruta absoluta: ${icon.src}`);
  assert.ok(fs.existsSync(path.join(rootDir, icon.src.slice(1))), `Icono manifest existe: ${icon.src}`);
}

const sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
for (const { route } of expectedRoutes) {
  assert.ok(sitemap.includes(`<loc>${expectedDomain}${route}</loc>`), `sitemap.xml incluye ${expectedDomain}${route}`);
}
assert.ok(!sitemap.includes('.html') && !sitemap.includes('/pages/'), 'sitemap.xml no expone .html ni /pages/');

const robots = fs.readFileSync(path.join(rootDir, 'robots.txt'), 'utf8');
assert.ok(robots.includes(`Sitemap: ${expectedDomain}/sitemap.xml`), 'robots.txt declara el sitemap de producción');
console.log('✓ manifest.webmanifest, sitemap.xml y robots.txt verificados.');

// 4. Verificar rutas en CSS y JS
const pagesCss = fs.readFileSync(path.join(rootDir, 'css/pages.css'), 'utf8');
assert.ok(pagesCss.includes('../assets/img/fondos/fondo_cielo_sereno.webp'));
assert.ok(fs.existsSync(path.join(rootDir, 'assets/img/fondos/fondo_cielo_sereno.webp')));

const versiculos = JSON.parse(fs.readFileSync(path.join(rootDir, 'assets/data/versiculos.json'), 'utf8'));
for (const v of versiculos.versiculos.slice(0, 15)) {
  assert.ok(fs.existsSync(path.join(rootDir, v.imagenUrl)), `Imagen versículo existe: ${v.imagenUrl}`);
}
console.log('✓ Rutas en CSS y versiculos.json verificadas.');

console.log('--- CLEAN URLS VERIFICADAS AL 100% ---');
