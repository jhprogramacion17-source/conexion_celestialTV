/**
 * @file build.js
 * @description Build determinista con Cache Busting automático por hash de contenido (SHA-256).
 * Versiona CSS (y sus dependencias url()), módulos ES de JS (estáticos y dinámicos),
 * y datos JSON, actualizando automáticamente las referencias en los HTML.
 *
 * Uso: npm run build
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const BUILD_DIR = path.join(ROOT_DIR, 'assets', 'build');
const BUILD_URL_PREFIX = '/assets/build';
const HASH_LENGTH = 10;

const CSS_ENTRIES = ['css/main.css', 'css/components.css', 'css/pages.css'];
const JS_ENTRY = 'js/main.js';
const JSON_ENTRIES = ['assets/data/versiculos.json'];
const HTML_FILES = [
  'index.html',
  'pages/donaciones.html',
  'pages/esperanza.html',
  'pages/gratitud.html',
  'pages/privacidad.html',
  'pages/programas.html',
  'pages/terminos.html',
  'pages/testimonios.html'
];

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function contentHash(bufferOrString) {
  return crypto.createHash('sha256').update(bufferOrString).digest('hex').slice(0, HASH_LENGTH);
}

function withHashInName(relPath, hash) {
  const posixRel = toPosix(relPath);
  const ext = path.posix.extname(posixRel);
  const base = posixRel.slice(0, -ext.length);
  return `${base}.${hash}${ext}`;
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function writeHashedFile(outputRelPath, content) {
  const absOut = path.join(BUILD_DIR, outputRelPath);
  ensureDir(absOut);
  fs.writeFileSync(absOut, content);
  return `${BUILD_URL_PREFIX}/${toPosix(outputRelPath)}`;
}

/**
 * Copia y versiona un archivo estático (imagen, fuente, JSON) en assets/build/<subDir>/...
 */
function buildStaticAsset(srcRelPath, targetSubDir, manifest) {
  const normalizedSrc = toPosix(srcRelPath).replace(/^\/+/, '');
  if (manifest.has(normalizedSrc)) return manifest.get(normalizedSrc);

  const absSrc = path.join(ROOT_DIR, normalizedSrc);
  if (!fs.existsSync(absSrc)) {
    throw new Error(`Recurso referenciado no encontrado: ${normalizedSrc}`);
  }

  const buffer = fs.readFileSync(absSrc);
  const hash = contentHash(buffer);

  // Quitar prefijo assets/ para evitar /assets/build/assets/...
  const stripped = normalizedSrc.replace(/^assets\//, '');
  const outRel = targetSubDir
    ? `${targetSubDir}/${withHashInName(path.posix.basename(stripped), hash)}`
    : withHashInName(stripped, hash);

  const publicUrl = writeHashedFile(outRel, buffer);
  manifest.set(normalizedSrc, publicUrl);
  return publicUrl;
}

/**
 * Procesa un archivo CSS: versiona sus dependencias url(...) y genera el CSS con hash.
 */
function buildCssFile(cssRelPath, manifest) {
  const absCss = path.join(ROOT_DIR, cssRelPath);
  let cssContent = fs.readFileSync(absCss, 'utf8');
  const cssDir = path.dirname(absCss);

  cssContent = cssContent.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (fullMatch, quote, rawUrl) => {
    const trimmed = rawUrl.trim();
    if (
      !trimmed ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('#')
    ) {
      return fullMatch;
    }

    const [urlWithoutQuery] = trimmed.split(/[?#]/);
    const resolvedAsset = urlWithoutQuery.startsWith('/')
      ? path.join(ROOT_DIR, urlWithoutQuery.slice(1))
      : path.resolve(cssDir, urlWithoutQuery);

    const srcRel = toPosix(path.relative(ROOT_DIR, resolvedAsset));
    const hashedUrl = buildStaticAsset(srcRel, null, manifest);
    return `url(${quote || '"'}${hashedUrl}${quote || '"'})`;
  });

  const hash = contentHash(cssContent);
  const outRel = withHashInName(cssRelPath, hash);
  const publicUrl = writeHashedFile(outRel, cssContent);
  manifest.set(cssRelPath, publicUrl);
  return publicUrl;
}

/**
 * Construye recursivamente un módulo ES de JS y todas sus dependencias estáticas y dinámicas.
 * El hash del módulo padre depende del contenido ya transformado de sus hijos (hash en cascada).
 */
function buildJsModule(jsRelPath, manifest, dataMap, visiting = new Set()) {
  const normalized = toPosix(jsRelPath).replace(/^\/+/, '');
  if (manifest.has(normalized)) return manifest.get(normalized);
  if (visiting.has(normalized)) {
    throw new Error(`Dependencia circular detectada en JS: ${normalized}`);
  }

  visiting.add(normalized);
  const absPath = path.join(ROOT_DIR, normalized);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Módulo JS no encontrado: ${normalized}`);
  }

  let code = fs.readFileSync(absPath, 'utf8');
  const moduleDir = path.posix.dirname(normalized);

  // Reemplazar referencias a JSON versionados (ej. /assets/data/versiculos.json)
  for (const [srcJson, hashedJsonUrl] of dataMap.entries()) {
    const srcJsonUrl = `/${srcJson}`;
    if (code.includes(srcJsonUrl)) {
      code = code.split(srcJsonUrl).join(hashedJsonUrl);
    }
  }

  const resolveAndRewriteSpecifier = (specifier) => {
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
      return specifier;
    }
    const targetRel = path.posix.normalize(path.posix.join(moduleDir, specifier));
    const targetPublicUrl = buildJsModule(targetRel, manifest, dataMap, visiting);

    // Calcular ruta relativa desde el directorio de salida del módulo actual
    const currentOutDir = `${BUILD_URL_PREFIX}/${moduleDir}`;
    let relFromCurrent = path.posix.relative(currentOutDir, targetPublicUrl);
    if (!relFromCurrent.startsWith('.')) {
      relFromCurrent = `./${relFromCurrent}`;
    }
    return relFromCurrent;
  };

  // 1. Imports / exports estáticos: import ... from '...' | export ... from '...'
  code = code.replace(
    /(\b(?:import|export)\b[\s\S]*?\bfrom\s*)(['"])([^'"]+)\2/g,
    (match, prefix, quote, specifier) => `${prefix}${quote}${resolveAndRewriteSpecifier(specifier)}${quote}`
  );

  // 2. Side-effect imports: import '...'
  code = code.replace(
    /(^|\n)([ \t]*import\s*)(['"])([^'"]+)\3/g,
    (match, leading, prefix, quote, specifier) =>
      `${leading}${prefix}${quote}${resolveAndRewriteSpecifier(specifier)}${quote}`
  );

  // 3. Dynamic imports: import('...')
  code = code.replace(
    /(\bimport\s*\(\s*)(['"])([^'"]+)\2(\s*\))/g,
    (match, prefix, quote, specifier, suffix) =>
      `${prefix}${quote}${resolveAndRewriteSpecifier(specifier)}${quote}${suffix}`
  );

  visiting.delete(normalized);

  const hash = contentHash(code);
  const outRel = withHashInName(normalized, hash);
  const publicUrl = writeHashedFile(outRel, code);
  manifest.set(normalized, publicUrl);
  return publicUrl;
}

function updateHtmlFiles(cssUrls, jsEntryUrl) {
  let updatedCount = 0;

  for (const htmlRel of HTML_FILES) {
    const absHtml = path.join(ROOT_DIR, htmlRel);
    const original = fs.readFileSync(absHtml, 'utf8');
    let updated = original;

    for (const cssRel of CSS_ENTRIES) {
      const baseName = path.posix.basename(cssRel, '.css');
      const hashedCssUrl = cssUrls.get(cssRel);
      const cssPattern = new RegExp(
        `href="(?:/css/${baseName}\\.css|${BUILD_URL_PREFIX}/css/${baseName}\\.[0-9a-f]+\\.css)"`,
        'g'
      );
      updated = updated.replace(cssPattern, `href="${hashedCssUrl}"`);
    }

    const jsPattern = new RegExp(
      `src="(?:/js/main\\.js|${BUILD_URL_PREFIX}/js/main\\.[0-9a-f]+\\.js)"`,
      'g'
    );
    updated = updated.replace(jsPattern, `src="${jsEntryUrl}"`);

    if (updated !== original) {
      fs.writeFileSync(absHtml, updated, 'utf8');
      updatedCount += 1;
    }
  }

  return updatedCount;
}

export function runBuild() {
  // Limpiar artefactos anteriores para evitar archivos huérfanos con hashes viejos
  fs.rmSync(BUILD_DIR, { recursive: true, force: true });
  fs.mkdirSync(BUILD_DIR, { recursive: true });

  const manifest = new Map();
  const dataMap = new Map();

  // 1. Versionar JSON
  for (const jsonRel of JSON_ENTRIES) {
    const hashedJsonUrl = buildStaticAsset(jsonRel, null, manifest);
    dataMap.set(jsonRel, hashedJsonUrl);
  }

  // 2. Versionar CSS y sus dependencias (imágenes/fuentes en url())
  const cssUrls = new Map();
  for (const cssRel of CSS_ENTRIES) {
    cssUrls.set(cssRel, buildCssFile(cssRel, manifest));
  }

  // 3. Versionar JS ES Modules (estáticos + dinámicos)
  const jsEntryUrl = buildJsModule(JS_ENTRY, manifest, dataMap);

  // 4. Actualizar referencias en los 8 HTML
  const updatedHtmlCount = updateHtmlFiles(cssUrls, jsEntryUrl);

  // 5. Escribir manifest.json determinista (sin timestamps)
  const sortedManifest = Object.fromEntries(
    [...manifest.entries()].sort(([a], [b]) => a.localeCompare(b))
  );
  fs.writeFileSync(
    path.join(BUILD_DIR, 'manifest.json'),
    JSON.stringify(sortedManifest, null, 2) + '\n',
    'utf8'
  );

  console.log(`✓ Build completado: ${manifest.size} recursos versionados en assets/build/`);
  console.log(`✓ HTML actualizados: ${updatedHtmlCount}/${HTML_FILES.length}`);
  console.log(`✓ Entrada JS: ${jsEntryUrl}`);

  return sortedManifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runBuild();
}
