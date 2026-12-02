import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { handleRequest } from '../scripts/dev-server.js';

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

// 1. Clean URLs -> 200 OK
for (const route of ['/', '/testimonios', '/esperanza', '/programas', '/gratitud', '/donaciones', '/privacidad', '/terminos']) {
  const res = await dispatch(route);
  assert.equal(res.status, 200, `${route} debe responder 200`);
  assert.ok(res.headers['content-type']?.includes('text/html'), `${route} Content-Type text/html`);
  assert.ok(res.body.includes('<!DOCTYPE html>') || res.body.includes('<!doctype html>'), `${route} devuelve HTML`);
}

// 2. Recursos estáticos -> 200 OK
const assetChecks = [
  ['/css/main.css', 'text/css'],
  ['/js/main.js', 'application/javascript'],
  ['/assets/data/versiculos.json', 'application/json'],
  ['/manifest.webmanifest', 'application/manifest+json']
];
for (const [assetPath, expectedMime] of assetChecks) {
  const res = await dispatch(assetPath);
  assert.equal(res.status, 200, `${assetPath} debe responder 200`);
  assert.ok(res.headers['content-type']?.includes(expectedMime), `${assetPath} Content-Type ${expectedMime}`);
}

// 3. Redirecciones 301 conservando query strings
const redirectChecks = [
  ['/index.html', '/'],
  ['/pages/testimonios.html?ref=menu', '/testimonios?ref=menu'],
  ['/pages/esperanza', '/esperanza'],
  ['/programas.html?dia=sabado', '/programas?dia=sabado'],
  ['/gratitud/', '/gratitud'],
  ['/pages/31-ventanas-de-gratitud.html', '/gratitud']
];
for (const [fromPath, expectedLocation] of redirectChecks) {
  const res = await dispatch(fromPath);
  assert.equal(res.status, 301, `${fromPath} debe devolver 301`);
  assert.equal(res.headers['location'], expectedLocation, `${fromPath} redirige a ${expectedLocation}`);
}

// 4. 404 y 403
const notFoundRes = await dispatch('/ruta-que-no-existe');
assert.equal(notFoundRes.status, 404);

const forbiddenRes = await dispatch('/package.json');
assert.equal(forbiddenRes.status, 403);

console.log('✓ Todas las pruebas de scripts/dev-server.js (200, 301+QSA, MIME, 403, 404) pasaron correctamente.');
