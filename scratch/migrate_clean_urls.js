import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const DOMAIN = 'https://conexioncelestialtv.com';

const pages = [
  { file: 'index.html', route: '/' },
  { file: 'pages/testimonios.html', route: '/testimonios' },
  { file: 'pages/esperanza.html', route: '/esperanza' },
  { file: 'pages/programas.html', route: '/programas' },
  { file: 'pages/gratitud.html', route: '/gratitud' },
  { file: 'pages/donaciones.html', route: '/donaciones' },
  { file: 'pages/privacidad.html', route: '/privacidad' },
  { file: 'pages/terminos.html', route: '/terminos' }
];

const SLUGS = ['testimonios', 'esperanza', 'programas', 'gratitud', 'donaciones', 'privacidad', 'terminos'];

for (const { file, route } of pages) {
  const fullPath = path.join(rootDir, file);
  let html = fs.readFileSync(fullPath, 'utf8');

  // 1. Recursos estáticos a rutas absolutas desde raíz (/assets, /css, /js, /manifest.webmanifest)
  html = html.replace(/(?:\.\.\/|\.\/)(assets|css|js)\//g, '/$1/');
  html = html.replace(/(?:\.\.\/|\.\/)manifest\.webmanifest/g, '/manifest.webmanifest');

  // 2. Enlaces internos a páginas limpias
  html = html.replace(/href="(?:\.\.\/|\.\/)index\.html"/g, 'href="/"');
  for (const slug of SLUGS) {
    const slugRegex = new RegExp(`href="(?:\\./pages/|\\./)${slug}\\.html"`, 'g');
    html = html.replace(slugRegex, `href="/${slug}"`);
  }

  // 3. Open Graph: og:image y og:url
  html = html.replace(
    /https:\/\/TU-DOMINIO\.com\/assets\/img\/logos_iconos\/og-image\.jpg/g,
    `${DOMAIN}/assets/img/logos_iconos/og-image.jpg`
  );

  const canonicalUrl = `${DOMAIN}${route}`;
  if (/<meta\s+property="og:url"/i.test(html)) {
    html = html.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${canonicalUrl}" />`
    );
  } else {
    html = html.replace(
      /(<meta\s+property="og:type"[^>]*\/?>)/i,
      `$1\n  <meta property="og:url" content="${canonicalUrl}" />`
    );
  }

  // 4. Canonical
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${canonicalUrl}" />`
  );

  // 5. JSON-LD en index.html
  if (file === 'index.html') {
    html = html.replace(/"url":\s*"https:\/\/www\.conexioncelestialtv\.com"/g, `"url": "${DOMAIN}"`);
    html = html.replace(
      /"logo":\s*"https:\/\/www\.conexioncelestialtv\.com\/assets\/img\/logos_iconos\/icono-512\.png"/g,
      `"logo": "${DOMAIN}/assets/img/logos_iconos/icono-512.png"`
    );
  }

  // 6. Enlace WhatsApp de compartir campaña en gratitud.html
  if (file === 'pages/gratitud.html') {
    html = html.replace(
      /https%3A%2F%2Fconexion-celestialtv\.jhprogramacion17\.workers\.dev%2Fpages%2Fgratitud/g,
      encodeURIComponent(`${DOMAIN}/gratitud`)
    );
  }

  fs.writeFileSync(fullPath, html, 'utf8');
  console.log(`✓ Actualizado ${file} -> ${canonicalUrl}`);
}
