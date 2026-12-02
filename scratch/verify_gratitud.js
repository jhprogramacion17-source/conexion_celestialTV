import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GRATITUD_DAYS } from '../js/data/gratitud.data.js';
import {
  getCampaignState,
  GratitudeController,
  CAMPAIGN_SHARE_DATA,
  getWhatsAppCampaignUrl,
  DIARY_STORAGE_KEY,
  buildDiaryExportText,
  ENABLE_DATE_LOCK
} from '../js/controllers/gratitudeView.controller.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('--- VERIFICACIÓN INTEGRAL: 31 VENTANAS DE GRATITUD ---');

// 0. Verificar respaldo previo
for (const backupFile of ['gratitud.data.js', 'gratitud.html', 'gratitudeView.controller.js']) {
  assert.ok(fs.existsSync(path.join(rootDir, '_originales/gratitud_v1', backupFile)), `Respaldo existe: ${backupFile}`);
}
console.log('✓ Respaldo en _originales/gratitud_v1/ verificado.');

// 1. Verificar datos de gratitud y programación temática exacta
const expectedCalendar = [
  [1, 'Gracias por el regalo de la vida', 'Lamentaciones 3:22-23'],
  [2, 'Gracias por quienes caminaron conmigo', 'Eclesiastés 4:9-10'],
  [3, 'Gracias por mi hogar', 'Josué 24:15'],
  [4, 'Gracias por el cuidado de Dios', 'Salmo 121:5-8'],
  [5, 'Gracias por las pequeñas bendiciones', 'Salmo 103:2'],
  [6, 'Gracias por la salud y la fortaleza', 'Isaías 40:29'],
  [7, 'Gracias por el alimento de cada día', 'Mateo 6:11'],
  [8, 'Gracias por las nuevas oportunidades', 'Isaías 43:19'],
  [9, 'Gracias por las puertas que se cerraron', 'Romanos 8:28'],
  [10, 'Gracias por las lecciones difíciles', 'Santiago 1:2-4'],
  [11, 'Gracias por el perdón que restaura', '1 Juan 1:9'],
  [12, 'Gracias por mi familia', 'Salmo 127:3'],
  [13, 'Gracias por la amistad sincera', 'Proverbios 17:17'],
  [14, 'Gracias por la belleza de la creación', 'Salmo 19:1'],
  [15, 'Gracias porque Dios provee', 'Filipenses 4:19'],
  [16, 'Gracias porque puedo hablar contigo, Señor', 'Jeremías 33:3'],
  [17, 'Gracias por tu Palabra que me guía', 'Salmo 119:105'],
  [18, 'Gracias por las nuevas oportunidades de comenzar', '2 Corintios 5:17'],
  [19, 'Gracias por las fuerzas en medio de la prueba', 'Filipenses 4:13'],
  [20, 'Gracias por mi familia de la fe', 'Hebreos 10:24-25'],
  [21, 'Gracias por la oportunidad de servir', 'Gálatas 5:13'],
  [22, 'Gracias por los sueños que puedo poner en tus manos', 'Proverbios 16:3'],
  [23, 'Gracias por escuchar mis oraciones', '1 Juan 5:14'],
  [24, 'Gracias por la paz que viene de ti', 'Juan 14:27'],
  [25, 'Gracias por el regalo de Jesús', 'Lucas 2:10-11'],
  [26, 'Gracias por tu amor incondicional', 'Romanos 8:38-39'],
  [27, 'Gracias por el regalo de la salvación', 'Efesios 2:8-9'],
  [28, 'Gracias porque puedo vivir por fe', 'Hebreos 11:1'],
  [29, 'Gracias por tu fidelidad durante este año', 'Salmo 89:1'],
  [30, 'Gracias por la bendita esperanza de tu regreso', 'Juan 14:1-3'],
  [31, 'Gracias por un nuevo comienzo contigo', 'Filipenses 3:13-14']
];

assert.equal(GRATITUD_DAYS.length, 31, 'Debe haber exactamente 31 días');
for (const [dia, titulo, cita] of expectedCalendar) {
  const item = GRATITUD_DAYS.find(d => d.dia === dia);
  assert.ok(item, `Debe existir el día ${dia}`);
  assert.equal(item.titulo, titulo, `Título día ${dia}`);
  assert.equal(item.cita, cita, `Cita día ${dia}`);
  assert.ok(item.categoria && item.versiculo && item.reflexion && item.oracion && item.reto, `Campos devocionales completos día ${dia}`);
  assert.ok(item.preguntaAgradezco && item.preguntaAprendi, `Preguntas del diario completas día ${dia}`);
}
console.log('✓ Los 31 días cumplen títulos, citas, reflexiones, oraciones, retos y preguntas del diario.');

// 2. Verificar páginas HTML y CSS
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

for (const relPath of htmlPages) {
  const fullPath = path.join(rootDir, relPath);
  assert.ok(fs.existsSync(fullPath), `${relPath} existe`);
  const content = fs.readFileSync(fullPath, 'utf8');
  assert.ok(content.includes('href="/gratitud"'), `${relPath} enlaza /gratitud`);
}
console.log('✓ Todas las páginas HTML incluyen la ruta limpia /gratitud.');

const pagesCss = fs.readFileSync(path.join(rootDir, 'css/pages.css'), 'utf8');
assert.ok(pagesCss.includes('.gratitud-campaign-banner'), 'CSS incluye banner de campaña');
assert.ok(pagesCss.includes('.gratitud-card--bloqueada'), 'CSS incluye tarjetas bloqueadas');
assert.ok(pagesCss.includes('overflow-y: auto') && pagesCss.includes('flex-shrink: 0'), 'CSS asegura scroll completo del modal sin comprimir el reto');
console.log('✓ css/pages.css verificado.');

// 3. Pruebas unitarias de lógica de fechas (local time) con bloqueo activado
const nov30 = new Date(2026, 10, 30, 20, 17, 58, 0);
const stateNov30 = getCampaignState(nov30, { enableDateLock: true });
assert.equal(stateNov30.phase, 'pre');
assert.equal(stateNov30.todayDay, null);
assert.equal(stateNov30.maxUnlockedDay, 0);
assert.deepEqual(
  { days: stateNov30.countdown.days, hours: stateNov30.countdown.hours, minutes: stateNov30.countdown.minutes, seconds: stateNov30.countdown.seconds },
  { days: 0, hours: 3, minutes: 42, seconds: 2 }
);
console.log('✓ 30 nov 2026 (bloqueo activo): phase=pre, todayDay=null, maxUnlockedDay=0, cuenta regresiva exacta.');

const dec1 = new Date(2026, 11, 1, 0, 0, 0, 0);
const stateDec1 = getCampaignState(dec1, { enableDateLock: true });
assert.equal(stateDec1.phase, 'active');
assert.equal(stateDec1.todayDay, 1);
assert.equal(stateDec1.maxUnlockedDay, 1);
console.log('✓ 1 dic 2026 (bloqueo activo): phase=active, todayDay=1, maxUnlockedDay=1.');

const dec30 = new Date(2026, 11, 30, 14, 0, 0, 0);
const stateDec30 = getCampaignState(dec30, { enableDateLock: true });
assert.equal(stateDec30.phase, 'active');
assert.equal(stateDec30.todayDay, 30);
assert.equal(stateDec30.maxUnlockedDay, 30);
console.log('✓ 30 dic 2026 (bloqueo activo): phase=active, todayDay=30, maxUnlockedDay=30.');

const jan1 = new Date(2027, 0, 1, 0, 0, 0, 0);
const stateJan1 = getCampaignState(jan1, { enableDateLock: true });
assert.equal(stateJan1.phase, 'post');
assert.equal(stateJan1.todayDay, null);
assert.equal(stateJan1.maxUnlockedDay, 31);
console.log('✓ 1 ene 2027 (bloqueo activo): phase=post, todayDay=null, maxUnlockedDay=31 (consulta libre).');

// Confirmar que la bandera de producción está activa (ENABLE_DATE_LOCK === true)
assert.equal(ENABLE_DATE_LOCK, true, 'El bloqueo por fechas de diciembre debe estar activo');
const stateNov30Default = getCampaignState(nov30);
assert.equal(stateNov30Default.phase, 'pre');
assert.equal(stateNov30Default.todayDay, null, 'No marca día 30 como HOY antes de diciembre');
assert.equal(stateNov30Default.maxUnlockedDay, 0, 'Ninguna ventana desbloqueada antes del 1 de diciembre');
console.log('✓ Configuración por defecto (ENABLE_DATE_LOCK=true) verificada.');

// 4. Simulación ligera de DOM para verificar comportamiento interactivo del controlador
function createMockElement(id = '') {
  const attrs = new Map();
  const classes = new Set();
  const listeners = new Map();
  return {
    id,
    innerHTML: '',
    textContent: '',
    href: '',
    disabled: false,
    scrollTop: 99,
    style: {},
    className: '',
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, force) => {
        if (force === true) classes.add(c);
        else if (force === false) classes.delete(c);
        else if (classes.has(c)) classes.delete(c);
        else classes.add(c);
      },
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    removeAttribute: (k) => attrs.delete(k),
    hasAttribute: (k) => attrs.has(k),
    addEventListener: (evt, fn) => {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
    },
    dispatch: (evt) => (listeners.get(evt) || []).forEach(fn => fn({ preventDefault() { }, target: null })),
    focus: () => { },
    scrollIntoView: () => { },
    querySelector: () => null,
    querySelectorAll: () => []
  };
}

const elements = {
  'gratitud-grid': createMockElement('gratitud-grid'),
  'gratitud-campaign-banner': createMockElement('gratitud-campaign-banner'),
  'gratitud-notice': createMockElement('gratitud-notice'),
  'gratitud-progress-bar': createMockElement('gratitud-progress-bar'),
  'gratitud-progress-text': createMockElement('gratitud-progress-text'),
  'gratitud-progress-badge': createMockElement('gratitud-progress-badge'),
  'btn-ventana-hoy': createMockElement('btn-ventana-hoy'),
  'btn-ventana-hoy-text': createMockElement('btn-ventana-hoy-text'),
  'btn-reiniciar-progreso': createMockElement('btn-reiniciar-progreso'),
  'shareGratitude': createMockElement('shareGratitude'),
  'gratitud-modal': createMockElement('gratitud-modal'),
  'modal-gratitud-close': createMockElement('modal-gratitud-close'),
  'modal-gratitud-dia': createMockElement('modal-gratitud-dia'),
  'modal-gratitud-categoria': createMockElement('modal-gratitud-categoria'),
  'modal-gratitud-cita': createMockElement('modal-gratitud-cita'),
  'modal-gratitud-versiculo': createMockElement('modal-gratitud-versiculo'),
  'modal-gratitud-reflexion': createMockElement('modal-gratitud-reflexion'),
  'modal-gratitud-oracion': createMockElement('modal-gratitud-oracion'),
  'modal-gratitud-reto': createMockElement('modal-gratitud-reto'),
  'modal-gratitud-toggle-btn': createMockElement('modal-gratitud-toggle-btn'),
  'modal-gratitud-share-wa': createMockElement('modal-gratitud-share-wa'),
  'modal-gratitud-copy-btn': createMockElement('modal-gratitud-copy-btn'),
  'modal-gratitud-prev': createMockElement('modal-gratitud-prev'),
  'modal-gratitud-next': createMockElement('modal-gratitud-next'),
  'diario-dia-tag': createMockElement('diario-dia-tag'),
  'label-diario-agradezco': createMockElement('label-diario-agradezco'),
  'label-diario-aprendi': createMockElement('label-diario-aprendi'),
  'agradezco': { ...createMockElement('agradezco'), value: '' },
  'aprendi': { ...createMockElement('aprendi'), value: '' },
  'estadoDiario': createMockElement('estadoDiario'),
  'guardarDiario': createMockElement('guardarDiario'),
  'descargarDiario': createMockElement('descargarDiario')
};
elements['gratitud-modal'].setAttribute('hidden', '');
elements['gratitud-notice'].setAttribute('hidden', '');
const modalBodyMock = createMockElement('modal-body');
elements['gratitud-modal'].querySelector = (sel) => sel === '.gratitud-modal-body' ? modalBodyMock : null;

let clickedDownloadLink = null;
globalThis.document = {
  getElementById: (id) => elements[id] || null,
  querySelectorAll: () => [],
  addEventListener: () => { },
  createElement: () => ({
    href: '',
    download: '',
    click() { clickedDownloadLink = { href: this.href, download: this.download }; }
  }),
  body: { style: {} }
};
globalThis.localStorage = {
  _data: {},
  getItem(k) { return this._data[k] ?? null; },
  setItem(k, v) { this._data[k] = String(v); }
};
globalThis.window = { confirm: () => true };

// Simular 30 de noviembre con bloqueo activado
let simulatedNow = new Date(2026, 10, 30, 20, 17, 58, 0);
const ctrl = new GratitudeController({ nowProvider: () => simulatedNow, enableDateLock: true });
ctrl.init();

assert.ok(!elements['gratitud-grid'].innerHTML.includes('gratitud-card--hoy'), 'El 30 de nov NO debe marcar ningún día como HOY');
assert.ok(elements['gratitud-campaign-banner'].innerHTML.includes('Cuenta Regresiva'), 'El 30 de nov debe mostrar cuenta regresiva');
ctrl.openModal(1);
assert.ok(elements['gratitud-modal'].hasAttribute('hidden'), 'El 30 de nov NO debe abrir el día 1');
assert.ok(!elements['gratitud-notice'].hasAttribute('hidden'), 'Al intentar abrir día 1 en nov 30 debe mostrar aviso');
ctrl.openModal(30);
assert.ok(elements['gratitud-modal'].hasAttribute('hidden'), 'El 30 de nov NO debe abrir el día 30');
console.log('✓ Simulación DOM 30 nov 2026 verificada.');

// Transición a 1 de diciembre
simulatedNow = new Date(2026, 11, 1, 0, 0, 1, 0);
ctrl.refreshState();
assert.ok(elements['gratitud-grid'].innerHTML.includes('data-dia="1"') && elements['gratitud-grid'].innerHTML.includes('gratitud-card--hoy'), 'El 1 de dic marca día 1 como HOY');
assert.ok(!elements['gratitud-grid'].innerHTML.includes('class="gratitud-card gratitud-card--hoy" data-dia="30"'), 'El 1 de dic no marca día 30 como HOY');
ctrl.openModal(1);
assert.ok(!elements['gratitud-modal'].hasAttribute('hidden'), 'El 1 de dic SÍ abre el día 1');
assert.equal(elements['modal-gratitud-next'].disabled, true, 'El 1 de dic el botón Siguiente está deshabilitado');
ctrl.closeModal();
ctrl.openModal(2);
assert.ok(elements['gratitud-modal'].hasAttribute('hidden'), 'El 1 de dic NO abre el día 2');
console.log('✓ Simulación DOM 1 dic 2026 verificada.');

// Simular 30 de diciembre (y comprobar reto completo del día 30)
simulatedNow = new Date(2026, 11, 30, 10, 0, 0, 0);
ctrl.refreshState();
ctrl.openModal(30);
assert.ok(!elements['gratitud-modal'].hasAttribute('hidden'), 'El 30 de dic SÍ abre el día 30');
assert.equal(
  elements['modal-gratitud-reto'].textContent,
  'Sal al atardecer o mira al cielo y dile a Jesús: "Señor, anhelo tu regreso y pongo mi esperanza en tu promesa".',
  'El reto práctico del día 30 aparece completo'
);
assert.equal(modalBodyMock.scrollTop, 0, 'El cuerpo del modal reinicia su scroll al abrir');
ctrl.closeModal();
console.log('✓ Simulación DOM 30 dic 2026 y reto completo verificados.');

// Verificar apertura de todas las 31 ventanas en fin de mes (31 de diciembre)
simulatedNow = new Date(2026, 11, 31, 18, 0, 0, 0);
ctrl.refreshState();
for (const [dia, titulo, cita] of expectedCalendar) {
  ctrl.openModal(dia);
  assert.ok(!elements['gratitud-modal'].hasAttribute('hidden'), `Ventana ${dia} debe abrirse`);
  assert.equal(elements['modal-gratitud-dia'].textContent, `Día ${dia} · ${titulo}`);
  assert.equal(elements['modal-gratitud-cita'].textContent, cita);
  const dayData = GRATITUD_DAYS.find(d => d.dia === dia);
  assert.equal(elements['label-diario-agradezco'].textContent, dayData.preguntaAgradezco);
  assert.equal(elements['label-diario-aprendi'].textContent, dayData.preguntaAprendi);
  ctrl.closeModal();
}
console.log('✓ Apertura verificada de las 31 ventanas (día, título, cita y preguntas del diario).');

// Simular fin de mes (1 de enero de 2027)
simulatedNow = new Date(2027, 0, 1, 9, 0, 0, 0);
ctrl.refreshState();
assert.ok(!elements['gratitud-grid'].innerHTML.includes('gratitud-card--hoy'), 'En post-campaña ningún día tiene etiqueta HOY');
assert.ok(!elements['gratitud-grid'].innerHTML.includes('gratitud-card--bloqueada'), 'En post-campaña ninguna de las 31 tarjetas está bloqueada');
ctrl.openModal(31);
assert.ok(!elements['gratitud-modal'].hasAttribute('hidden'), 'En post-campaña se puede abrir hasta el día 31');
ctrl.destroy();
console.log('✓ Simulación DOM post-campaña (enero 2027) verificada.');

// 5. Verificar HTML y enlace WhatsApp del botón compartir
const gratitudHtml = fs.readFileSync(path.join(rootDir, 'pages/gratitud.html'), 'utf8');
const expectedWaUrl = getWhatsAppCampaignUrl();
assert.ok(expectedWaUrl.startsWith('https://wa.me/?text='), 'URL de WhatsApp válida');
assert.ok(expectedWaUrl.includes(encodeURIComponent(CAMPAIGN_SHARE_DATA.url)), 'Incluye URL de la campaña');
assert.ok(expectedWaUrl.includes(encodeURIComponent(CAMPAIGN_SHARE_DATA.text)), 'Incluye texto de invitación');
assert.ok(gratitudHtml.includes('id="shareGratitude"'), 'pages/gratitud.html incluye #shareGratitude');
assert.ok(gratitudHtml.includes('COMPARTIR MI CAMINO DE GRATITUD'), 'pages/gratitud.html incluye texto del botón compartir');
assert.ok(gratitudHtml.includes(`href="${expectedWaUrl}"`), 'El botón #shareGratitude enlaza directamente a WhatsApp con el mensaje prellenado');
assert.equal(elements['shareGratitude'].href, expectedWaUrl, 'El controlador mantiene sincronizado el href de WhatsApp');
assert.ok(gratitudHtml.includes('class="btn btn-primary" id="btn-ventana-hoy"'), 'Botón del hero usa clase oficial btn-primary');
console.log('✓ Enlace WhatsApp de #shareGratitude verificado en HTML y controlador.');

// 6. Verificar Mi Diario de Gratitud dentro del modal
const posChallenge = gratitudHtml.indexOf('class="gratitud-section-block gratitud-challenge-box"');
const posDiary = gratitudHtml.indexOf('id="mi-diario"');
const posActions = gratitudHtml.indexOf('class="gratitud-modal-actions"');
assert.ok(posChallenge !== -1 && posDiary > posChallenge && posActions > posDiary, 'Mi Diario se ubica después del reto práctico y antes de las acciones del modal');
assert.ok(gratitudHtml.includes('id="guardarDiario"') && gratitudHtml.includes('GUARDAR EN MI DIARIO'), 'Botón guardar diario presente');
assert.ok(gratitudHtml.includes('id="descargarDiario"') && gratitudHtml.includes('DESCARGAR MI DIARIO'), 'Botón descargar diario presente');

// Simular 15 de diciembre y probar guardar/cargar/descargar en el diario
simulatedNow = new Date(2026, 11, 15, 10, 0, 0, 0);
ctrl.refreshState();
ctrl.openModal(5);
assert.equal(elements['diario-dia-tag'].textContent, 'Día 5');
assert.equal(elements['estadoDiario'].textContent, 'Todavía no has escrito en este día.');

// Intentar guardar vacío
elements['agradezco'].value = '   ';
elements['aprendi'].value = '';
ctrl.saveDiaryForActiveDay();
assert.equal(elements['estadoDiario'].textContent, 'Escribe tu motivo de gratitud o lo que aprendiste antes de guardar.');

// Guardar reflexión del día 5
elements['agradezco'].value = 'Por la salud de mi familia';
elements['aprendi'].value = 'Que Dios siempre provee a tiempo';
ctrl.saveDiaryForActiveDay();
assert.equal(elements['estadoDiario'].textContent, '¡Tu reflexión quedó guardada en este dispositivo!');

const savedDiary = JSON.parse(globalThis.localStorage.getItem(DIARY_STORAGE_KEY));
assert.equal(savedDiary['5'].agradezco, 'Por la salud de mi familia');
assert.equal(savedDiary['5'].aprendi, 'Que Dios siempre provee a tiempo');
assert.ok(elements['gratitud-grid'].innerHTML.includes('✎ Diario'), 'El calendario muestra el badge ✎ Diario al guardar');

// Cambiar al día 6 y volver al día 5
ctrl.openModal(6);
assert.equal(elements['diario-dia-tag'].textContent, 'Día 6');
assert.equal(elements['agradezco'].value, '');
ctrl.openModal(5);
assert.equal(elements['agradezco'].value, 'Por la salud de mi familia');
assert.ok(elements['estadoDiario'].textContent.startsWith('Registro guardado el '));

// Probar exportación y descarga del diario
const exportTxt = buildDiaryExportText(GRATITUD_DAYS, savedDiary);
assert.ok(exportTxt.includes('MI DIARIO DE GRATITUD'));
assert.ok(exportTxt.includes('DÍA 5 — Gracias por las pequeñas bendiciones'));
assert.ok(exportTxt.includes('Por la salud de mi familia'));
assert.ok(exportTxt.includes('DÍA 1 — Gracias por el regalo de la vida\nAgradezco a Dios por: Sin registro'));

const origCreateObjectURL = URL.createObjectURL;
const origRevokeObjectURL = URL.revokeObjectURL;
let revokedUrl = null;
URL.createObjectURL = () => 'blob:mock-diary';
URL.revokeObjectURL = (u) => { revokedUrl = u; };
ctrl.downloadDiary();
assert.deepEqual(clickedDownloadLink, { href: 'blob:mock-diary', download: 'Mi_Diario_de_Gratitud.txt' });
assert.equal(revokedUrl, 'blob:mock-diary');
URL.createObjectURL = origCreateObjectURL;
URL.revokeObjectURL = origRevokeObjectURL;
ctrl.destroy();
console.log('✓ Mi Diario de Gratitud (UI, localStorage, cambio de día, badge y descarga TXT) verificado.');

// 7. Verificar modo por defecto (ENABLE_DATE_LOCK = true) el 30 de noviembre
const prodCtrl = new GratitudeController({ nowProvider: () => new Date(2026, 10, 30, 21, 54, 0, 0) });
prodCtrl.init();
assert.ok(!elements['gratitud-grid'].innerHTML.includes('gratitud-card--hoy'), 'No marca día 30 como HOY antes de diciembre');
assert.ok(elements['gratitud-grid'].innerHTML.includes('gratitud-card--bloqueada'), 'Las tarjetas futuras están bloqueadas por defecto');
elements['gratitud-modal'].setAttribute('hidden', '');
prodCtrl.openModal(1);
assert.ok(elements['gratitud-modal'].hasAttribute('hidden'), 'Día 1 permanece bloqueado el 30 de noviembre');
prodCtrl.openModal(30);
assert.ok(elements['gratitud-modal'].hasAttribute('hidden'), 'Día 30 permanece bloqueado el 30 de noviembre');
prodCtrl.destroy();
console.log('✓ Simulación DOM por defecto (restricciones activas) verificada.');

console.log('--- TODOS LOS TESTS PASARON CON ÉXITO ---');
