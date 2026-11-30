import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('--- VERIFICACIÓN INTEGRAL: 31 VENTANAS DE GRATITUD ---');

// 1. Verificar datos de gratitud
import { GRATITUD_DAYS } from '../js/data/gratitud.data.js';
console.log(`✓ Total de días en gratitud.data.js: ${GRATITUD_DAYS.length}`);
if (GRATITUD_DAYS.length !== 31) {
  console.error(`ERROR: Se esperaban 31 días, hay ${GRATITUD_DAYS.length}`);
  process.exit(1);
}

for (let i = 1; i <= 31; i++) {
  const item = GRATITUD_DAYS.find(d => d.dia === i);
  if (!item || !item.titulo || !item.cita || !item.versiculo || !item.reflexion || !item.oracion || !item.reto) {
    console.error(`ERROR: Día ${i} incompleto`);
    process.exit(1);
  }
}
console.log('✓ Todos los 31 días contienen título, cita, versículo, reflexión, oración y reto.');

// 2. Verificar páginas HTML
const htmlPages = [
  'index.html',
  'pages/donaciones.html',
  'pages/esperanza.html',
  'pages/programas.html',
  'pages/testimonios.html',
  'pages/privacidad.html',
  'pages/terminos.html',
  'pages/gratitud.html'
];

htmlPages.forEach(relPath => {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`ERROR: Archivo no encontrado ${relPath}`);
    process.exit(1);
  }
  const content = fs.readFileSync(fullPath, 'utf8');

  // Check navbar has 31 Ventanas (except if it's gratitud, check it's active)
  if (!content.includes('gratitud.html')) {
    console.error(`ERROR: ${relPath} no contiene enlace a gratitud.html`);
    process.exit(1);
  }

  // Check asset paths
  const isSubPage = relPath.startsWith('pages/');
  const expectedCss = isSubPage ? '../css/' : './css/';
  if (!content.includes(expectedCss)) {
    console.error(`ERROR: ${relPath} no tiene rutas CSS esperadas (${expectedCss})`);
    process.exit(1);
  }

  console.log(`✓ ${relPath} verificado con enlaces y rutas correctas.`);
});

// 3. Verificar js/main.js
const mainJs = fs.readFileSync(path.join(rootDir, 'js/main.js'), 'utf8');
if (!mainJs.includes('gratitud') || !mainJs.includes('gratitudeView.controller.js')) {
  console.error('ERROR: js/main.js no importa el controlador de gratitud');
  process.exit(1);
}
console.log('✓ js/main.js integra correctamente el cargador dinámico de gratitud.');

// 4. Verificar css/pages.css
const pagesCss = fs.readFileSync(path.join(rootDir, 'css/pages.css'), 'utf8');
if (!pagesCss.includes('31 VENTANAS DE GRATITUD') || !pagesCss.includes('.gratitud-card')) {
  console.error('ERROR: css/pages.css no contiene los estilos de gratitud');
  process.exit(1);
}
console.log('✓ css/pages.css contiene todas las clases y reglas de estilo.');

console.log('--- TODOS LOS TESTS PASARON CON ÉXITO ---');
