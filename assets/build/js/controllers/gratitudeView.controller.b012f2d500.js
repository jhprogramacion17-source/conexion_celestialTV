/**
 * @file gratitudeView.controller.js
 * @description Controlador para la página "31 Ventanas de Gratitud".
 * Configura la campaña de diciembre (1 al 31 de diciembre de 2026), cuenta regresiva previa,
 * desbloqueo progresivo diario, consulta libre al finalizar el mes, filtros y modal accesible.
 */

import { GRATITUD_DAYS } from '../data/gratitud.data.8c3553c91b.js';

const STORAGE_KEY = 'cc_gratitud_completados';
export const DIARY_STORAGE_KEY = 'conexionCelestialDiarioGratitud';

export function buildDiaryExportText(days, diary = {}) {
  let content = 'MI DIARIO DE GRATITUD\nCONEXIÓN CELESTIAL TV\n\n';
  for (const item of days) {
    const entry = diary[item.dia];
    content += `DÍA ${item.dia} — ${item.titulo}\n`;
    content += `Agradezco a Dios por: ${entry?.agradezco || 'Sin registro'}\n`;
    content += `¿Qué aprendí de Dios?: ${entry?.aprendi || 'Sin registro'}\n`;
    if (entry?.fecha) {
      content += `Guardado el: ${entry.fecha}\n`;
    }
    content += '\n';
  }
  return content;
}

export const CAMPAIGN_START = new Date(2026, 11, 1, 0, 0, 0, 0); // 1 de diciembre de 2026 (hora local)
export const CAMPAIGN_END = new Date(2027, 0, 1, 0, 0, 0, 0);   // 1 de enero de 2027 (hora local)
export const ENABLE_DATE_LOCK = true; // Bloqueo por fechas de campaña de diciembre activo

export const CAMPAIGN_SHARE_DATA = {
  title: '31 Ventanas de Gratitud',
  text: 'Te invito a vivir 31 días para recordar, agradecer y confiar en Dios. ¡Abramos juntos cada ventana de gratitud!',
  url: 'https://conexioncelestialtv.com/gratitud'
};

export function getWhatsAppCampaignUrl() {
  const message = `*${CAMPAIGN_SHARE_DATA.title}*\n\n${CAMPAIGN_SHARE_DATA.text}\n\n${CAMPAIGN_SHARE_DATA.url}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Calcula el estado actual de la campaña según la fecha proporcionada.
 * @param {Date} [now]
 * @param {{ enableDateLock?: boolean }} [options]
 * @returns {{ phase: 'pre' | 'active' | 'post', todayDay: number | null, maxUnlockedDay: number, countdown: { days: number, hours: number, minutes: number, seconds: number, totalMs: number } | null }}
 */
export function getCampaignState(now = new Date(), { enableDateLock = ENABLE_DATE_LOCK } = {}) {
  const timestamp = now.getTime();
  const startMs = CAMPAIGN_START.getTime();
  const endMs = CAMPAIGN_END.getTime();

  if (timestamp < startMs) {
    const diffMs = Math.max(0, startMs - timestamp);
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
    const seconds = Math.floor((diffMs / 1000) % 60);

    return {
      phase: 'pre',
      todayDay: null,
      maxUnlockedDay: enableDateLock ? 0 : GRATITUD_DAYS.length,
      countdown: { days, hours, minutes, seconds, totalMs: diffMs }
    };
  }

  if (timestamp < endMs) {
    const dayOfMonth = now.getDate(); // 1..31 en diciembre de 2026
    return {
      phase: 'active',
      todayDay: dayOfMonth,
      maxUnlockedDay: enableDateLock ? dayOfMonth : GRATITUD_DAYS.length,
      countdown: null
    };
  }

  return {
    phase: 'post',
    todayDay: null,
    maxUnlockedDay: GRATITUD_DAYS.length,
    countdown: null
  };
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

export class GratitudeController {
  constructor({ nowProvider = () => new Date(), enableDateLock = ENABLE_DATE_LOCK } = {}) {
    this.days = GRATITUD_DAYS;
    this.nowProvider = nowProvider;
    this.enableDateLock = enableDateLock;
    this.completedDays = this.loadCompletedDays();
    this.currentFilter = 'todas';
    this.activeDay = null;
    this.lastFocusedElement = null;
    this.tickerId = null;
    this.noticeTimerId = null;
    this.lastPhase = null;
    this.lastTodayDay = null;

    // Elementos del DOM
    this.grid = document.getElementById('gratitud-grid');
    this.campaignBanner = document.getElementById('gratitud-campaign-banner');
    this.noticeEl = document.getElementById('gratitud-notice');
    this.progressBar = document.getElementById('gratitud-progress-bar');
    this.progressText = document.getElementById('gratitud-progress-text');
    this.progressBadge = document.getElementById('gratitud-progress-badge');
    this.btnToday = document.getElementById('btn-ventana-hoy');
    this.btnTodayText = document.getElementById('btn-ventana-hoy-text');
    this.btnReset = document.getElementById('btn-reiniciar-progreso');
    this.btnShareJourney = document.getElementById('shareGratitude');

    // Modal
    this.modal = document.getElementById('gratitud-modal');
    this.modalBody = this.modal?.querySelector('.gratitud-modal-body') || null;
    this.modalClose = document.getElementById('modal-gratitud-close');
    this.modalDia = document.getElementById('modal-gratitud-dia');
    this.modalCategoria = document.getElementById('modal-gratitud-categoria');
    this.modalCita = document.getElementById('modal-gratitud-cita');
    this.modalVersiculo = document.getElementById('modal-gratitud-versiculo');
    this.modalReflexion = document.getElementById('modal-gratitud-reflexion');
    this.modalOracion = document.getElementById('modal-gratitud-oracion');
    this.modalReto = document.getElementById('modal-gratitud-reto');
    this.modalToggleBtn = document.getElementById('modal-gratitud-toggle-btn');
    this.modalShareWa = document.getElementById('modal-gratitud-share-wa');
    this.modalCopyBtn = document.getElementById('modal-gratitud-copy-btn');
    this.modalPrev = document.getElementById('modal-gratitud-prev');
    this.modalNext = document.getElementById('modal-gratitud-next');

    // Mi Diario de Gratitud
    this.diaryDayTag = document.getElementById('diario-dia-tag');
    this.diaryThanksLabel = document.getElementById('label-diario-agradezco');
    this.diaryLearnedLabel = document.getElementById('label-diario-aprendi');
    this.diaryThanks = document.getElementById('agradezco');
    this.diaryLearned = document.getElementById('aprendi');
    this.diaryStatus = document.getElementById('estadoDiario');
    this.diarySaveBtn = document.getElementById('guardarDiario');
    this.diaryDownloadBtn = document.getElementById('descargarDiario');
  }

  init() {
    if (this.btnShareJourney) {
      this.btnShareJourney.href = getWhatsAppCampaignUrl();
    }
    this.bindEvents();
    this.refreshState();
    this.startTicker();
  }

  destroy() {
    if (this.tickerId) {
      clearInterval(this.tickerId);
      this.tickerId = null;
    }
    if (this.noticeTimerId) {
      clearTimeout(this.noticeTimerId);
      this.noticeTimerId = null;
    }
  }

  getState() {
    return getCampaignState(this.nowProvider(), { enableDateLock: this.enableDateLock });
  }

  isDayUnlocked(diaNumber, state = this.getState()) {
    return diaNumber >= 1 && diaNumber <= state.maxUnlockedDay;
  }

  refreshState() {
    const state = this.getState();
    this.lastPhase = state.phase;
    this.lastTodayDay = state.todayDay;
    this.updateCampaignUI(state);
    this.updateProgressUI(state);
    this.renderGrid(state);
  }

  startTicker() {
    if (this.tickerId) clearInterval(this.tickerId);
    this.tickerId = setInterval(() => {
      const state = this.getState();
      if (state.phase !== this.lastPhase || state.todayDay !== this.lastTodayDay) {
        this.refreshState();
        return;
      }
      if (state.phase === 'pre' && state.countdown) {
        this.updateCountdownValues(state.countdown);
      }
    }, 1000);
  }

  // ─── Almacenamiento Local ────────────────────────────────────────────────
  loadCompletedDays() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return new Set(parsed.map(Number));
        }
      }
    } catch {
      // Ignorar fallos de cuota o modo incógnito
    }
    return new Set();
  }

  saveCompletedDays() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.completedDays)));
    } catch {
      // Manejar error silenciosamente
    }
  }

  toggleDayCompleted(diaNumber) {
    const state = this.getState();
    if (!this.isDayUnlocked(diaNumber, state)) return;

    if (this.completedDays.has(diaNumber)) {
      this.completedDays.delete(diaNumber);
    } else {
      this.completedDays.add(diaNumber);
    }
    this.saveCompletedDays();
    this.updateProgressUI(state);
    this.renderGrid(state);
    this.updateModalState();
  }

  resetAllProgress() {
    if (window.confirm('¿Deseas reiniciar el progreso de tus 31 ventanas de gratitud para comenzar un nuevo mes?')) {
      this.completedDays.clear();
      this.saveCompletedDays();
      const state = this.getState();
      this.updateProgressUI(state);
      this.renderGrid(state);
      if (this.activeDay) {
        this.updateModalState();
      }
    }
  }

  // ─── Banner de Campaña y Botón Principal ─────────────────────────────────
  updateCampaignUI(state = this.getState()) {
    if (this.btnToday) {
      if (state.phase === 'pre') {
        const label = this.enableDateLock ? 'Comienza el 1 de diciembre' : 'Probar desde el Día 1';
        if (this.btnTodayText) {
          this.btnTodayText.textContent = label;
        } else {
          this.btnToday.textContent = label;
        }
        this.btnToday.setAttribute('aria-label', label);
      } else if (state.phase === 'active') {
        const label = `Abrir Ventana de Hoy (Día ${state.todayDay})`;
        if (this.btnTodayText) {
          this.btnTodayText.textContent = label;
        } else {
          this.btnToday.textContent = label;
        }
        this.btnToday.setAttribute('aria-label', label);
      } else {
        const label = 'Consultar las 31 Reflexiones';
        if (this.btnTodayText) {
          this.btnTodayText.textContent = label;
        } else {
          this.btnToday.textContent = label;
        }
        this.btnToday.setAttribute('aria-label', label);
      }
    }

    if (!this.campaignBanner) return;

    if (state.phase === 'pre' && state.countdown) {
      const { days, hours, minutes, seconds } = state.countdown;
      const eyebrow = this.enableDateLock
        ? 'Cuenta Regresiva · Inicio 1 de Diciembre'
        : 'Modo Pruebas Activo · 31 Ventanas Desbloqueadas';
      const desc = this.enableDateLock
        ? 'Nuestra campaña comienza este <strong>1 de diciembre de 2026</strong>. Cada día se abrirá una nueva ventana con su versículo, reflexión, oración y reto práctico.'
        : 'El bloqueo por fecha está desactivado temporalmente para pruebas. Ya puedes abrir, probar el diario y revisar cualquiera de las 31 ventanas antes del <strong>1 de diciembre</strong>.';

      this.campaignBanner.className = 'gratitud-campaign-banner gratitud-campaign-banner--pre';
      this.campaignBanner.innerHTML = `
        <div class="gratitud-campaign-banner__copy">
          <span class="gratitud-campaign-banner__eyebrow">${eyebrow}</span>
          <h3 class="gratitud-campaign-banner__title">¡Bienvenidos a las 31 Ventanas de Gratitud!</h3>
          <p class="gratitud-campaign-banner__desc">${desc}</p>
        </div>
        <div class="gratitud-countdown" role="timer" aria-label="Tiempo restante para el 1 de diciembre">
          <div class="gratitud-countdown__item">
            <span class="gratitud-countdown__num" data-cd="days">${pad2(days)}</span>
            <span class="gratitud-countdown__label">Días</span>
          </div>
          <div class="gratitud-countdown__item">
            <span class="gratitud-countdown__num" data-cd="hours">${pad2(hours)}</span>
            <span class="gratitud-countdown__label">Horas</span>
          </div>
          <div class="gratitud-countdown__item">
            <span class="gratitud-countdown__num" data-cd="minutes">${pad2(minutes)}</span>
            <span class="gratitud-countdown__label">Min</span>
          </div>
          <div class="gratitud-countdown__item">
            <span class="gratitud-countdown__num" data-cd="seconds">${pad2(seconds)}</span>
            <span class="gratitud-countdown__label">Seg</span>
          </div>
        </div>
      `;
    } else if (state.phase === 'active') {
      this.campaignBanner.className = 'gratitud-campaign-banner gratitud-campaign-banner--active';
      this.campaignBanner.innerHTML = `
        <div class="gratitud-campaign-banner__copy">
          <span class="gratitud-campaign-banner__eyebrow">Campaña Activa · ${state.todayDay} de Diciembre</span>
          <h3 class="gratitud-campaign-banner__title">Ventana del Día ${state.todayDay} disponible</h3>
          <p class="gratitud-campaign-banner__desc">
            Ya puedes abrir las ventanas del 1 al ${state.todayDay} de diciembre. Las ventanas siguientes se irán habilitando cada nuevo día del mes.
          </p>
        </div>
      `;
    } else {
      this.campaignBanner.className = 'gratitud-campaign-banner gratitud-campaign-banner--post';
      this.campaignBanner.innerHTML = `
        <div class="gratitud-campaign-banner__copy">
          <span class="gratitud-campaign-banner__eyebrow">Archivo Devocional · 31 Días Completos</span>
          <h3 class="gratitud-campaign-banner__title">Todas las 31 reflexiones están disponibles</h3>
          <p class="gratitud-campaign-banner__desc">
            La campaña de diciembre ha concluido, pero puedes consultar libremente cualquiera de las 31 ventanas de gratitud en todo momento.
          </p>
        </div>
      `;
    }
  }

  updateCountdownValues(countdown) {
    if (!this.campaignBanner) return;
    const daysEl = this.campaignBanner.querySelector('[data-cd="days"]');
    const hoursEl = this.campaignBanner.querySelector('[data-cd="hours"]');
    const minsEl = this.campaignBanner.querySelector('[data-cd="minutes"]');
    const secsEl = this.campaignBanner.querySelector('[data-cd="seconds"]');
    if (daysEl) daysEl.textContent = pad2(countdown.days);
    if (hoursEl) hoursEl.textContent = pad2(countdown.hours);
    if (minsEl) minsEl.textContent = pad2(countdown.minutes);
    if (secsEl) secsEl.textContent = pad2(countdown.seconds);
  }

  showLockedNotice(diaNumber) {
    if (!this.noticeEl) return;
    const state = this.getState();
    const extra = state.phase === 'pre'
      ? ' La campaña comienza este 1 de diciembre.'
      : '';
    this.noticeEl.textContent = `La ventana del Día ${diaNumber} se habilitará el ${diaNumber} de diciembre.${extra}`;
    this.noticeEl.removeAttribute('hidden');

    if (this.noticeTimerId) clearTimeout(this.noticeTimerId);
    this.noticeTimerId = setTimeout(() => {
      if (this.noticeEl) this.noticeEl.setAttribute('hidden', '');
    }, 4500);
  }

  // ─── Progreso y UI ───────────────────────────────────────────────────────
  updateProgressUI(state = this.getState()) {
    const total = this.days.length;
    const completed = Array.from(this.completedDays).filter((d) => this.isDayUnlocked(d, state)).length;
    const percent = Math.round((completed / total) * 100);

    if (this.progressBar) {
      this.progressBar.style.width = `${percent}%`;
      this.progressBar.setAttribute('aria-valuenow', String(percent));
    }
    if (this.progressText) {
      this.progressText.textContent = (state.phase === 'pre' && this.enableDateLock)
        ? `0 de ${total} ventanas abiertas (inicia el 1 de diciembre)`
        : `${completed} de ${total} ventanas abiertas (${percent}%)`;
    }
    if (this.progressBadge) {
      if (completed === total) {
        this.progressBadge.textContent = '¡Mes Completo!';
        this.progressBadge.classList.add('badge--complete');
      } else {
        this.progressBadge.textContent = `${percent}%`;
        this.progressBadge.classList.remove('badge--complete');
      }
    }
  }

  // ─── Renderizado de Tarjetas ─────────────────────────────────────────────
  renderGrid(state = this.getState()) {
    if (!this.grid) return;

    const filtered = this.days.filter((item) => {
      const unlocked = this.isDayUnlocked(item.dia, state);
      const isDone = unlocked && this.completedDays.has(item.dia);
      if (this.currentFilter === 'abiertas') return isDone;
      if (this.currentFilter === 'pendientes') return !isDone;
      return true;
    });

    if (filtered.length === 0) {
      const emptyMsg = state.phase === 'pre' && this.currentFilter === 'abiertas'
        ? 'Aún no hay ventanas abiertas. ¡Comenzamos este 1 de diciembre!'
        : 'No hay ventanas en esta categoría actualmente.';
      this.grid.innerHTML = `
        <div class="gratitud-empty" role="status">
          <p>${emptyMsg}</p>
        </div>
      `;
      return;
    }

    const diary = this.loadDiary();

    this.grid.innerHTML = filtered.map((item) => {
      const isUnlocked = this.isDayUnlocked(item.dia, state);
      const isToday = state.phase === 'active' && item.dia === state.todayDay;
      const isCompleted = isUnlocked && this.completedDays.has(item.dia);
      const hasNote = isUnlocked && this.hasDiaryEntry(item.dia, diary);

      let cardClasses = 'gratitud-card';
      if (isCompleted) cardClasses += ' gratitud-card--completada';
      if (isToday) cardClasses += ' gratitud-card--hoy';
      if (!isUnlocked) cardClasses += ' gratitud-card--bloqueada';

      let statusBadges = '';
      if (isToday) {
        statusBadges += '<span class="gratitud-badge gratitud-badge--hoy" aria-label="Ventana de hoy">Hoy</span>';
      }
      if (!isUnlocked) {
        statusBadges += `<span class="gratitud-badge gratitud-badge--locked" aria-label="Disponible el ${item.dia} de diciembre">${item.dia} dic</span>`;
      } else if (isCompleted) {
        statusBadges += '<span class="gratitud-badge gratitud-badge--done" title="Completada" aria-label="Completada">✓ Abierta</span>';
      } else {
        statusBadges += '<span class="gratitud-badge gratitud-badge--open">Abrir</span>';
      }
      if (hasNote) {
        statusBadges += '<span class="gratitud-badge gratitud-badge--diary" title="Tienes notas guardadas en tu diario" aria-label="Con nota en el diario">✎ Diario</span>';
      }

      const actionLabel = isUnlocked
        ? 'Ver devocional &rarr;'
        : `Disponible el ${item.dia} dic`;

      const ariaDesc = !isUnlocked
        ? `Día ${item.dia}: ${item.titulo}. Disponible el ${item.dia} de diciembre.`
        : `Día ${item.dia}: ${item.titulo}. ${isCompleted ? 'Ventana abierta' : 'Ventana disponible'}`;

      return `
        <article class="${cardClasses}" data-dia="${item.dia}" tabindex="0" role="button" ${isUnlocked ? 'aria-haspopup="dialog"' : 'aria-disabled="true"'} aria-label="${ariaDesc}">
          <div class="gratitud-card__header">
            <span class="gratitud-card__number">${item.dia}</span>
            <div class="gratitud-card__badges">
              ${statusBadges}
            </div>
          </div>
          <div class="gratitud-card__body">
            <span class="gratitud-card__cat">${item.categoria}</span>
            <h3 class="gratitud-card__title">${item.titulo}</h3>
            <p class="gratitud-card__cita">${item.cita}</p>
          </div>
          <div class="gratitud-card__footer">
            <span class="gratitud-card__action">${actionLabel}</span>
          </div>
        </article>
      `;
    }).join('');

    // Accesibilidad y clics en tarjetas
    this.grid.querySelectorAll('.gratitud-card').forEach((card) => {
      const diaNum = Number(card.getAttribute('data-dia'));
      const handleActivate = () => {
        if (!this.isDayUnlocked(diaNum)) {
          this.showLockedNotice(diaNum);
          return;
        }
        this.openModal(diaNum, card);
      };

      card.addEventListener('click', handleActivate);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivate();
        }
      });
    });
  }

  // ─── Modal Devocional ────────────────────────────────────────────────────
  openModal(diaNumber, triggerElement = null) {
    const state = this.getState();
    if (!this.isDayUnlocked(diaNumber, state)) {
      this.showLockedNotice(diaNumber);
      return;
    }

    const data = this.days.find((d) => d.dia === diaNumber);
    if (!data || !this.modal) return;

    this.activeDay = diaNumber;
    if (triggerElement) {
      this.lastFocusedElement = triggerElement;
    }

    // Llenar contenido
    if (this.modalDia) this.modalDia.textContent = `Día ${data.dia} · ${data.titulo}`;
    if (this.modalCategoria) this.modalCategoria.textContent = data.categoria;
    if (this.modalCita) this.modalCita.textContent = data.cita;
    if (this.modalVersiculo) this.modalVersiculo.textContent = `«${data.versiculo}»`;
    if (this.modalReflexion) this.modalReflexion.textContent = data.reflexion;
    if (this.modalOracion) this.modalOracion.textContent = data.oracion;
    if (this.modalReto) this.modalReto.textContent = data.reto;

    this.updateModalState();
    this.loadDiaryForDay(diaNumber);

    // Configurar enlace de compartir en WhatsApp
    if (this.modalShareWa) {
      const shareText = `*31 Ventanas de Gratitud — Día ${data.dia}: ${data.titulo}*\n\n"${data.versiculo}" — ${data.cita}\n\n*Reflexión:* ${data.reflexion}\n\nDescubre más en Conexión Celestial TV`;
      this.modalShareWa.href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    }

    // Configurar botones anterior / siguiente según días desbloqueados
    if (this.modalPrev) {
      this.modalPrev.disabled = diaNumber <= 1;
    }
    if (this.modalNext) {
      this.modalNext.disabled = diaNumber >= state.maxUnlockedDay;
    }

    // Mostrar modal y reiniciar scroll al inicio
    this.modal.removeAttribute('hidden');
    this.modal.classList.add('modal--open');
    document.body.style.overflow = 'hidden';
    if (this.modalBody) {
      this.modalBody.scrollTop = 0;
    }

    if (this.modalClose) {
      this.modalClose.focus();
    }
  }

  updateModalState() {
    if (!this.activeDay || !this.modalToggleBtn) return;
    const isCompleted = this.completedDays.has(this.activeDay);
    if (isCompleted) {
      this.modalToggleBtn.textContent = '✓ Ventana completada (clic para desmarcar)';
      this.modalToggleBtn.classList.add('btn-toggle--done');
    } else {
      this.modalToggleBtn.textContent = 'Marcar día como completado';
      this.modalToggleBtn.classList.remove('btn-toggle--done');
    }
  }

  closeModal() {
    if (!this.modal) return;
    this.modal.setAttribute('hidden', '');
    this.modal.classList.remove('modal--open');
    document.body.style.overflow = '';
    this.activeDay = null;

    if (this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
      this.lastFocusedElement.focus();
    }
  }

  copyDevotional() {
    if (!this.activeDay) return;
    const data = this.days.find((d) => d.dia === this.activeDay);
    if (!data) return;

    const fullText = `31 Ventanas de Gratitud — Día ${data.dia}: ${data.titulo}\n\n"${data.versiculo}" — ${data.cita}\n\nReflexión: ${data.reflexion}\n\nOración: ${data.oracion}\n\nReto del Día: ${data.reto}\n\nConexión Celestial TV`;

    navigator.clipboard.writeText(fullText).then(() => {
      if (this.modalCopyBtn) {
        const originalText = this.modalCopyBtn.textContent;
        this.modalCopyBtn.textContent = '¡Copiado!';
        this.modalCopyBtn.classList.add('btn--copied');
        setTimeout(() => {
          this.modalCopyBtn.textContent = originalText;
          this.modalCopyBtn.classList.remove('btn--copied');
        }, 2200);
      }
    }).catch(() => {
      // Fallback si no hay soporte de portapapeles
    });
  }

  // ─── Mi Diario de Gratitud ───────────────────────────────────────────────
  loadDiary() {
    try {
      const raw = localStorage.getItem(DIARY_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  hasDiaryEntry(diaNumber, diary = this.loadDiary()) {
    const entry = diary[diaNumber];
    if (!entry) return false;
    return Boolean(entry.agradezco?.trim() || entry.aprendi?.trim());
  }

  loadDiaryForDay(diaNumber) {
    const diary = this.loadDiary();
    const registro = diary[diaNumber] || {};
    const dayData = this.days.find((d) => d.dia === diaNumber);

    if (this.diaryDayTag) {
      this.diaryDayTag.textContent = `Día ${diaNumber}`;
    }
    if (this.diaryThanksLabel) {
      this.diaryThanksLabel.textContent = dayData?.preguntaAgradezco || 'Hoy quiero agradecer a Dios por...';
    }
    if (this.diaryLearnedLabel) {
      this.diaryLearnedLabel.textContent = dayData?.preguntaAprendi || '¿Qué aprendí hoy de Dios?';
    }
    if (this.diaryThanks) {
      this.diaryThanks.value = registro.agradezco || '';
    }
    if (this.diaryLearned) {
      this.diaryLearned.value = registro.aprendi || '';
    }
    if (this.diaryStatus) {
      this.diaryStatus.textContent = registro.fecha
        ? `Registro guardado el ${registro.fecha}`
        : 'Todavía no has escrito en este día.';
    }
  }

  saveDiaryForActiveDay() {
    if (!this.activeDay) return;

    const agradezco = this.diaryThanks?.value || '';
    const aprendi = this.diaryLearned?.value || '';
    const hasContent = Boolean(agradezco.trim() || aprendi.trim());

    try {
      const diary = this.loadDiary();
      const hadPrevious = this.hasDiaryEntry(this.activeDay, diary);

      if (!hasContent) {
        if (hadPrevious) {
          delete diary[this.activeDay];
          localStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(diary));
          if (this.diaryStatus) {
            this.diaryStatus.textContent = 'Registro del día eliminado.';
          }
          this.renderGrid();
        } else if (this.diaryStatus) {
          this.diaryStatus.textContent = 'Escribe tu motivo de gratitud o lo que aprendiste antes de guardar.';
        }
        return;
      }

      diary[this.activeDay] = {
        agradezco,
        aprendi,
        fecha: new Date().toLocaleString('es-CO')
      };

      localStorage.setItem(DIARY_STORAGE_KEY, JSON.stringify(diary));
      if (this.diaryStatus) {
        this.diaryStatus.textContent = '¡Tu reflexión quedó guardada en este dispositivo!';
      }
      this.renderGrid();
    } catch {
      if (this.diaryStatus) {
        this.diaryStatus.textContent = 'No se pudo guardar. Revisa el espacio disponible del navegador.';
      }
    }
  }

  downloadDiary() {
    const content = buildDiaryExportText(this.days, this.loadDiary());
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Mi_Diario_de_Gratitud.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  // ─── Listeners de Eventos ────────────────────────────────────────────────
  bindEvents() {
    // Botón principal según fase de la campaña
    if (this.btnToday) {
      this.btnToday.addEventListener('click', (e) => {
        e.preventDefault();
        const state = this.getState();

        if (state.phase === 'pre') {
          if (!this.enableDateLock) {
            this.openModal(1, this.btnToday);
            return;
          }
          this.showLockedNotice(1);
          if (this.campaignBanner && typeof this.campaignBanner.scrollIntoView === 'function') {
            this.campaignBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }

        if (state.phase === 'active' && state.todayDay) {
          this.openModal(state.todayDay, this.btnToday);
          return;
        }

        // Fase 'post': consultar cualquiera de las 31 reflexiones comenzando por el Día 1
        this.openModal(1, this.btnToday);
      });
    }

    // Botón reiniciar progreso
    if (this.btnReset) {
      this.btnReset.addEventListener('click', () => {
        this.resetAllProgress();
      });
    }

    // Filtros
    const filterButtons = document.querySelectorAll('.gratitud-filter-btn');
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterButtons.forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        this.currentFilter = btn.getAttribute('data-filter') || 'todas';
        this.renderGrid();
      });
    });

    // Modal cerrar
    if (this.modalClose) {
      this.modalClose.addEventListener('click', () => this.closeModal());
    }
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.closeModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal && !this.modal.hasAttribute('hidden')) {
        this.closeModal();
      }
    });

    // Toggle completado en modal
    if (this.modalToggleBtn) {
      this.modalToggleBtn.addEventListener('click', () => {
        if (this.activeDay) {
          this.toggleDayCompleted(this.activeDay);
        }
      });
    }

    // Copiar devocional
    if (this.modalCopyBtn) {
      this.modalCopyBtn.addEventListener('click', () => this.copyDevotional());
    }

    // Mi Diario de Gratitud: guardar y descargar
    if (this.diarySaveBtn) {
      this.diarySaveBtn.addEventListener('click', () => this.saveDiaryForActiveDay());
    }
    if (this.diaryDownloadBtn) {
      this.diaryDownloadBtn.addEventListener('click', () => this.downloadDiary());
    }

    // Anterior / Siguiente en modal
    if (this.modalPrev) {
      this.modalPrev.addEventListener('click', () => {
        if (this.activeDay && this.activeDay > 1) {
          this.openModal(this.activeDay - 1);
        }
      });
    }
    if (this.modalNext) {
      this.modalNext.addEventListener('click', () => {
        const state = this.getState();
        if (this.activeDay && this.activeDay < state.maxUnlockedDay) {
          this.openModal(this.activeDay + 1);
        }
      });
    }
  }
}

export function initGratitudeView(options) {
  const controller = new GratitudeController(options);
  controller.init();
  return controller;
}
