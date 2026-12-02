/**
 * @file whatsapp.service.js
 * @description Construcción segura y envío de mensajes a WhatsApp API.
 */
import { CONFIG } from '../config/constants.417c5c74e2.js';
import { buildSafeWhatsAppURL } from '../utils/sanitizer.ba9772b26b.js';

/**
 * Formatea y envía un testimonio por WhatsApp.
 * @param {Object} data - Datos del formulario de testimonio.
 */
export function sendTestimony(data) {
  const { nombre, edad, pais, ciudad, testimonio } = data;

  const paisLinea = pais ? `*País:* ${pais}\n` : '';
  const ciudadLinea = ciudad ? `*Ciudad:* ${ciudad}\n` : '';

  const mensaje =
    `*TESTIMONIO DE FE — Conexión Celestial TV*\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `*Nombre:* ${nombre}\n` +
    `*Edad:* ${edad} años\n` +
    paisLinea +
    ciudadLinea +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `*Testimonio:*\n${testimonio}\n` +
    `━━━━━━━━━━━━━━━━━━━━━━\n` +
    `_Enviado desde Conexión Celestial TV_`;

  const url = buildSafeWhatsAppURL(CONFIG.WHATSAPP_API_URL, CONFIG.WHATSAPP_NUMBER, mensaje);
  window.open(url, '_blank', 'noopener,noreferrer');
}
