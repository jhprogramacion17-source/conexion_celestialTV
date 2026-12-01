import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GRATITUD_DAYS } from '../js/data/gratitud.data.js';
import { getCampaignState, GratitudeController, CAMPAIGN_SHARE_DATA, getWhatsAppCampaignUrl } from '../js/controllers/gratitudeView.controller.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('--- VERIFICACIÓN INTEGRAL: 31 VENTANAS DE GRATITUD ---');

// 1. Verificar datos de gratitud
assert.equal(GRATITUD_DAYS.length, 31, 'Debe haber exactamente 31 días');
for (let i = 1; i <= 31; i++) {
  const item = GRATITUD_DAYS.find(d => d.dia === i);
  assert.ok(item && item.titulo && item.cita && item.versiculo && item.reflexion && item.oracion && item.reto, `Día ${i} completo`);
}
console.log('✓ Todos los 31 días completos en gratitud.data.js.');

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
  assert.ok(content.includes('gratitud.html'), `${relPath} enlaza gratitud.html`);
}
console.log('✓ Todas las páginas HTML incluyen la ruta a gratitud.html.');

const pagesCss = fs.readFileSync(path.join(rootDir, 'css/pages.css'), 'utf8');
assert.ok(pagesCss.includes('.gratitud-campaign-banner'), 'CSS incluye banner de campaña');
assert.ok(pagesCss.includes('.gratitud-card--bloqueada'), 'CSS incluye tarjetas bloqueadas');
assert.ok(pagesCss.includes('overflow-y: auto') && pagesCss.includes('flex-shrink: 0'), 'CSS asegura scroll completo del modal sin comprimir el reto');
console.log('✓ css/pages.css verificado.');

// 3. Pruebas unitarias de lógica de fechas (local time)
const nov30 = new Date(2026, 10, 30, 20, 17, 58, 0);
const stateNov30 = getCampaignState(nov30);
assert.equal(stateNov30.phase, 'pre');
assert.equal(stateNov30.todayDay, null);
assert.equal(stateNov30.maxUnlockedDay, 0);
assert.deepEqual(
  { days: stateNov30.countdown.days, hours: stateNov30.countdown.hours, minutes: stateNov30.countdown.minutes, seconds: stateNov30.countdown.seconds },
  { days: 0, hours: 3, minutes: 42, seconds: 2 }
);
console.log('✓ 30 nov 2026: phase=pre, todayDay=null, maxUnlockedDay=0, cuenta regresiva exacta.');

const dec1 = new Date(2026, 11, 1, 0, 0, 0, 0);
const stateDec1 = getCampaignState(dec1);
assert.equal(stateDec1.phase, 'active');
assert.equal(stateDec1.todayDay, 1);
assert.equal(stateDec1.maxUnlockedDay, 1);
console.log('✓ 1 dic 2026: phase=active, todayDay=1, maxUnlockedDay=1.');

const dec30 = new Date(2026, 11, 30, 14, 0, 0, 0);
const stateDec30 = getCampaignState(dec30);
assert.equal(stateDec30.phase, 'active');
assert.equal(stateDec30.todayDay, 30);
assert.equal(stateDec30.maxUnlockedDay, 30);
console.log('✓ 30 dic 2026: phase=active, todayDay=30, maxUnlockedDay=30.');

const jan1 = new Date(2027, 0, 1, 0, 0, 0, 0);
const stateJan1 = getCampaignState(jan1);
assert.equal(stateJan1.phase, 'post');
assert.equal(stateJan1.todayDay, null);
assert.equal(stateJan1.maxUnlockedDay, 31);
console.log('✓ 1 ene 2027: phase=post, todayDay=null, maxUnlockedDay=31 (consulta libre).');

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
  'modal-gratitud-next': createMockElement('modal-gratitud-next')
};
elements['gratitud-modal'].setAttribute('hidden', '');
elements['gratitud-notice'].setAttribute('hidden', '');
const modalBodyMock = createMockElement('modal-body');
elements['gratitud-modal'].querySelector = (sel) => sel === '.gratitud-modal-body' ? modalBodyMock : null;

globalThis.document = {
  getElementById: (id) => elements[id] || null,
  querySelectorAll: () => [],
  addEventListener: () => { },
  body: { style: {} }
};
globalThis.localStorage = {
  _data: {},
  getItem(k) { return this._data[k] ?? null; },
  setItem(k, v) { this._data[k] = String(v); }
};
globalThis.window = { confirm: () => true };

// Simular 30 de noviembre
let simulatedNow = new Date(2026, 10, 30, 20, 17, 58, 0);
const ctrl = new GratitudeController({ nowProvider: () => simulatedNow });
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
  'Sal al atardecer o mira al cielo y dile a Jesús: "Señor, anhelo tu regreso en gloria y majestad".',
  'El reto práctico del día 30 aparece completo'
);
assert.equal(modalBodyMock.scrollTop, 0, 'El cuerpo del modal reinicia su scroll al abrir');
ctrl.closeModal();
console.log('✓ Simulación DOM 30 dic 2026 y reto completo verificados.');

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

console.log('--- TODOS LOS TESTS PASARON CON ÉXITO ---');
