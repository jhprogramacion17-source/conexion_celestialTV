import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { handleRequest } from '../scripts/dev-server.js';
import { runBuild } from '../scripts/build.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function dispatch(urlPath) {
  return new Promise((resolve) => {
    const chunks = [];
    const res = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        callback();
      }
    });
    res.statusCode = 200;
    res.headers = {};
    res.writeHead = (code, headers = {}) => {
      res.statusCode = code;
      for (const [k, v] of Object.entries(headers)) {
        res.headers[k.toLowerCase()] = v;
      }
    };
    const origEnd = res.end.bind(res);
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      origEnd();
    };
    res.on('finish', () => {
      resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8')
      });
    });

    handleRequest({ url: urlPath, headers: { host: '127.0.0.1:5500' } }, res);
  });
}

console.log('--- VERIFICACIÓN DE CACHÉ HTTP Y CACHE BUSTING ---');

// 1. Verificar .htaccess
const htaccess = fs.readFileSync(path.join(ROOT_DIR, '.htaccess'), 'utf8');
assert.ok(htaccess.includes('ExpiresDefault "access plus 0 seconds"'), '.htaccess debe usar ExpiresDefault 0s');
assert.ok(!htaccess.includes('max-age=2592000'), '.htaccess no debe cachear CSS/JS 30 días');
assert.ok(
  htaccess.includes('<FilesMatch "\\.(css|js|mjs|avif|webp|jpe?g|png|svg|ico|woff2)$">\n    Header set Cache-Control "no-cache, must-revalidate"') ||
  htaccess.includes('<FilesMatch "\\.(css|js|mjs|avif|webp|jpe?g|png|svg|ico|woff2)$">\r\n    Header set Cache-Control "no-cache, must-revalidate"'),
  '.htaccess debe revalidar recursos sin versionar'
);
assert.ok(
  htaccess.includes('<FilesMatch "\\.[0-9a-f]{8,}\\.(css|js|mjs|json|avif|webp|jpe?g|png|svg|ico|woff2)$">'),
  '.htaccess debe aplicar caché immutable únicamente a recursos con hash de contenido'
);
console.log('✓ .htaccess verificado (revalidación sin versionado + immutable solo para hashes).');

// 2. Verificar manifest y existencia de archivos generados
const manifestPath = path.join(ROOT_DIR, 'assets', 'build', 'manifest.json');
assert.ok(fs.existsSync(manifestPath), 'assets/build/manifest.json debe existir');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

for (const [src, hashedUrl] of Object.entries(manifest)) {
  assert.match(hashedUrl, /\.[0-9a-f]{10}\.[a-z0-9]+$/i, `${src} debe tener hash de 10 hex en ${hashedUrl}`);
  const diskFile = path.join(ROOT_DIR, hashedUrl.slice(1));
  assert.ok(fs.existsSync(diskFile), `Archivo versionado debe existir en disco: ${hashedUrl}`);
}
console.log(`✓ Manifest verificado: ${Object.keys(manifest).length} archivos versionados existen en disco.`);

// 3. Verificar HTMLs apuntan a CSS y JS versionados
const htmlFiles = [
  'index.html',
  'pages/donaciones.html',
  'pages/esperanza.html',
  'pages/gratitud.html',
  'pages/privacidad.html',
  'pages/programas.html',
  'pages/terminos.html',
  'pages/testimonios.html'
];

for (const htmlRel of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT_DIR, htmlRel), 'utf8');
  assert.ok(html.includes(`href="${manifest['css/main.css']}"`), `${htmlRel} usa main.css versionado`);
  assert.ok(html.includes(`href="${manifest['css/components.css']}"`), `${htmlRel} usa components.css versionado`);
  assert.ok(html.includes(`href="${manifest['css/pages.css']}"`), `${htmlRel} usa pages.css versionado`);
  assert.ok(html.includes(`src="${manifest['js/main.js']}"`), `${htmlRel} usa main.js versionado`);
  assert.ok(!html.includes('href="/css/'), `${htmlRel} no debe tener CSS sin versionar`);
  assert.ok(!html.includes('src="/js/main.js"'), `${htmlRel} no debe tener JS sin versionar`);
}
console.log('✓ Todos los 8 HTML apuntan a CSS y JS con hash de contenido.');

// 4. Verificar dependencias CSS y JS (estáticas + dinámicas + JSON)
const builtPagesCss = fs.readFileSync(path.join(ROOT_DIR, manifest['css/pages.css'].slice(1)), 'utf8');
assert.ok(
  builtPagesCss.includes(manifest['assets/img/fondos/fondo_cielo_sereno.webp']),
  'pages.<hash>.css debe referenciar fondo_cielo_sereno.<hash>.webp'
);

const builtConstantsJs = fs.readFileSync(path.join(ROOT_DIR, manifest['js/config/constants.js'].slice(1)), 'utf8');
assert.ok(
  builtConstantsJs.includes(manifest['assets/data/versiculos.json']),
  'constants.<hash>.js debe referenciar versiculos.<hash>.json'
);
assert.ok(!builtConstantsJs.includes('/assets/data/versiculos.json'), 'constants.<hash>.js no debe mantener JSON sin versionar');

// Verificar que ningún módulo JS en assets/build/js/ tenga imports relativos sin hash
for (const [src, hashedUrl] of Object.entries(manifest)) {
  if (!src.endsWith('.js')) continue;
  const absOut = path.join(ROOT_DIR, hashedUrl.slice(1));
  const code = fs.readFileSync(absOut, 'utf8');
  const importMatches = [...code.matchAll(/(?:from\s*|import\s*\(\s*)(['"])(\.\.?\/[^'"]+)\1/g)];
  for (const m of importMatches) {
    const spec = m[2];
    assert.match(spec, /\.[0-9a-f]{10}\.js$/, `${hashedUrl}: import debe estar versionado -> ${spec}`);
    const resolved = path.resolve(path.dirname(absOut), spec);
    assert.ok(fs.existsSync(resolved), `${hashedUrl}: target de import no existe -> ${spec}`);
  }
}
console.log('✓ Dependencias CSS, JSON y módulos ES (estáticos y dinámicos) verificados.');

// 5. Verificar cabeceras HTTP simuladas en dev-server.js
const unversionedChecks = [
  '/',
  '/gratitud',
  '/css/main.css',
  '/js/main.js',
  '/assets/data/versiculos.json',
  '/assets/img/logos_iconos/logo-emblema.webp'
];
for (const urlPath of unversionedChecks) {
  const res = await dispatch(urlPath);
  assert.equal(res.status, 200, `${urlPath} -> 200`);
  assert.equal(res.headers['cache-control'], 'no-cache, must-revalidate', `${urlPath} debe revalidar`);
}

for (const hashedUrl of [
  manifest['css/main.css'],
  manifest['js/main.js'],
  manifest['assets/data/versiculos.json'],
  manifest['assets/img/fondos/fondo_cielo_sereno.webp']
]) {
  const res = await dispatch(hashedUrl);
  assert.equal(res.status, 200, `${hashedUrl} -> 200`);
  assert.equal(res.headers['cache-control'], 'public, max-age=31536000, immutable', `${hashedUrl} debe ser immutable`);
}
console.log('✓ Cabeceras Cache-Control verificadas en dev-server.js.');

// 6. Verificar integridad de localStorage (no modificado ni eliminado)
const gratitudeCtrl = fs.readFileSync(
  path.join(ROOT_DIR, 'js', 'controllers', 'gratitudeView.controller.js'),
  'utf8'
);
assert.ok(gratitudeCtrl.includes('localStorage.getItem('), 'gratitudeView.controller.js conserva lectura de localStorage');
assert.ok(gratitudeCtrl.includes('localStorage.setItem('), 'gratitudeView.controller.js conserva escritura de localStorage');
assert.ok(!gratitudeCtrl.includes('localStorage.clear('), 'gratitudeView.controller.js no limpia localStorage');

// 7. Verificar determinismo del build (segunda ejecución produce exactamente el mismo manifest)
const secondManifest = runBuild();
assert.deepEqual(secondManifest, manifest, 'runBuild() debe ser 100% determinista e idempotente');
console.log('✓ Determinismo e idempotencia del build verificados.');
console.log('--- VERIFICACIÓN DE CACHÉ COMPLETADA AL 100% ---');
