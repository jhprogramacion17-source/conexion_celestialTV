/**
 * @file gratitudeView.controller.js
 * @description Controlador para la página "31 Ventanas de Gratitud".
 * Maneja el estado en localStorage, filtros, progreso, modal accesible y navegación entre días.
 */

import { GRATITUD_DAYS } from '../data/gratitud.data.js';

const STORAGE_KEY = 'cc_gratitud_completados';

class GratitudeController {
  constructor() {
    this.days = GRATITUD_DAYS;
    this.completedDays = this.loadCompletedDays();
    this.currentFilter = 'todas';
    this.todayDay = new Date().getDate(); // 1 a 31
    this.activeDay = null;
    this.lastFocusedElement = null;

    // Elementos del DOM
    this.grid = document.getElementById('gratitud-grid');
    this.progressBar = document.getElementById('gratitud-progress-bar');
    this.progressText = document.getElementById('gratitud-progress-text');
    this.progressBadge = document.getElementById('gratitud-progress-badge');
    this.btnToday = document.getElementById('btn-ventana-hoy');
    this.btnReset = document.getElementById('btn-reiniciar-progreso');

    // Modal
    this.modal = document.getElementById('gratitud-modal');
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
  }

  init() {
    this.bindEvents();
    this.updateProgressUI();
    this.renderGrid();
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
    if (this.completedDays.has(diaNumber)) {
      this.completedDays.delete(diaNumber);
    } else {
      this.completedDays.add(diaNumber);
    }
    this.saveCompletedDays();
    this.updateProgressUI();
    this.renderGrid();
    this.updateModalState();
  }

  resetAllProgress() {
    if (window.confirm('¿Deseas reiniciar el progreso de tus 31 ventanas de gratitud para comenzar un nuevo mes?')) {
      this.completedDays.clear();
      this.saveCompletedDays();
      this.updateProgressUI();
      this.renderGrid();
      if (this.activeDay) {
        this.updateModalState();
      }
    }
  }

  // ─── Progreso y UI ───────────────────────────────────────────────────────
  updateProgressUI() {
    const total = this.days.length;
    const completed = this.completedDays.size;
    const percent = Math.round((completed / total) * 100);

    if (this.progressBar) {
      this.progressBar.style.width = `${percent}%`;
      this.progressBar.setAttribute('aria-valuenow', String(percent));
    }
    if (this.progressText) {
      this.progressText.textContent = `${completed} de ${total} ventanas abiertas (${percent}%)`;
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
  renderGrid() {
    if (!this.grid) return;

    const filtered = this.days.filter((item) => {
      const isDone = this.completedDays.has(item.dia);
      if (this.currentFilter === 'abiertas') return isDone;
      if (this.currentFilter === 'pendientes') return !isDone;
      return true;
    });

    if (filtered.length === 0) {
      this.grid.innerHTML = `
        <div class="gratitud-empty" role="status">
          <p>No hay ventanas en esta categoría actualmente.</p>
        </div>
      `;
      return;
    }

    this.grid.innerHTML = filtered.map((item) => {
      const isCompleted = this.completedDays.has(item.dia);
      const isToday = item.dia === this.todayDay;

      let cardClasses = 'gratitud-card';
      if (isCompleted) cardClasses += ' gratitud-card--completada';
      if (isToday) cardClasses += ' gratitud-card--hoy';

      return `
        <article class="${cardClasses}" data-dia="${item.dia}" tabindex="0" role="button" aria-haspopup="dialog" aria-label="Día ${item.dia}: ${item.titulo}. ${isCompleted ? 'Ventana abierta' : 'Ventana pendiente'}">
          <div class="gratitud-card__header">
            <span class="gratitud-card__number">${item.dia}</span>
            <div class="gratitud-card__badges">
              ${isToday ? '<span class="gratitud-badge gratitud-badge--hoy" aria-label="Ventana de hoy">Hoy</span>' : ''}
              ${isCompleted ? '<span class="gratitud-badge gratitud-badge--done" title="Completada" aria-label="Completada">✓ Abierta</span>' : '<span class="gratitud-badge gratitud-badge--open">Abrir</span>'}
            </div>
          </div>
          <div class="gratitud-card__body">
            <span class="gratitud-card__cat">${item.categoria}</span>
            <h3 class="gratitud-card__title">${item.titulo}</h3>
            <p class="gratitud-card__cita">${item.cita}</p>
          </div>
          <div class="gratitud-card__footer">
            <span class="gratitud-card__action">Ver devocional &rarr;</span>
          </div>
        </article>
      `;
    }).join('');

    // Accesibilidad y clics en tarjetas
    this.grid.querySelectorAll('.gratitud-card').forEach((card) => {
      const diaNum = Number(card.getAttribute('data-dia'));
      card.addEventListener('click', () => {
        this.openModal(diaNum, card);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.openModal(diaNum, card);
        }
      });
    });
  }

  // ─── Modal Devocional ────────────────────────────────────────────────────
  openModal(diaNumber, triggerElement = null) {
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

    // Configurar enlace de compartir en WhatsApp
    if (this.modalShareWa) {
      const shareText = `*31 Ventanas de Gratitud — Día ${data.dia}: ${data.titulo}*\n\n"${data.versiculo}" — ${data.cita}\n\n*Reflexión:* ${data.reflexion}\n\nDescubre más en Conexión Celestial TV`;
      this.modalShareWa.href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    }

    // Configurar botones anterior / siguiente
    if (this.modalPrev) {
      this.modalPrev.disabled = diaNumber <= 1;
    }
    if (this.modalNext) {
      this.modalNext.disabled = diaNumber >= this.days.length;
    }

    // Mostrar modal
    this.modal.removeAttribute('hidden');
    this.modal.classList.add('modal--open');
    document.body.style.overflow = 'hidden';

    // Foco en botón de cerrar o primer interactivo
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

  // ─── Listeners de Eventos ────────────────────────────────────────────────
  bindEvents() {
    // Botón de ventana de hoy
    if (this.btnToday) {
      this.btnToday.addEventListener('click', (e) => {
        e.preventDefault();
        // Si el día está dentro de 1 a 31
        const targetDay = (this.todayDay >= 1 && this.todayDay <= 31) ? this.todayDay : 1;
        this.openModal(targetDay, this.btnToday);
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
        if (this.activeDay && this.activeDay < this.days.length) {
          this.openModal(this.activeDay + 1);
        }
      });
    }
  }
}

export function initGratitudeView() {
  const controller = new GratitudeController();
  controller.init();
}
