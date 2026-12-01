/**
 * @file main.js
 * @description Inicializador general. Detecta la ruta activa y carga el módulo correspondiente.
 */

// ─── Navbar: scroll effect ───────────────────────────────────────────────────
function initNavbar() {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;

  const toggleBtn = document.getElementById('nav-toggle');
  const navMenu = document.getElementById('nav-menu');

  // Efecto scroll
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('navbar--scrolled', window.scrollY > 40);
  }, { passive: true });

  // Menú hamburguesa
  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener('click', () => {
      const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', String(!expanded));
      navMenu.classList.toggle('nav-menu--open');
      toggleBtn.classList.toggle('nav-toggle--open');
    });

    // Cerrar al hacer click en link
    navMenu.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('nav-menu--open');
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.classList.remove('nav-toggle--open');
      });
    });
  }

  // Marcar link activo
  const currentPath = window.location.pathname;
  const pageName = currentPath.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach((link) => {
    const href = link.getAttribute('href') || '';
    const linkPage = href.split('/').pop();
    if (linkPage === pageName || ((pageName === '' || pageName === 'index.html') && linkPage === 'index.html')) {
      link.classList.add('nav-link--active');
      link.setAttribute('aria-current', 'page');
    }
  });
}

// ─── Animaciones de entrada con IntersectionObserver ─────────────────────────
function initScrollAnimations() {
  const elements = document.querySelectorAll('[data-animate]');
  if (!elements.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    elements.forEach((el) => el.classList.add('animated'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animated');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -50px 0px' });

  elements.forEach((el) => observer.observe(el));
}

// ─── Inicialización por página ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initNavbar();
  initScrollAnimations();

  const path = window.location.pathname;

  // Página principal (index.html)
  if (!path.includes('/pages/')) {
    const { initSchedule } = await import('./schedule.js');
    initSchedule();
  }

  // Página de Testimonios
  if (path.includes('testimonios')) {
    const { initTestimonyForm } = await import('./controllers/testimonyForm.controller.js');
    initTestimonyForm();
  }

  // Página de Esperanza
  if (path.includes('esperanza')) {
    const { initVerseView } = await import('./controllers/verseView.controller.js');
    await initVerseView();
  }

  // Página de Programas
  if (path.includes('programas')) {
    const { initProgramsView } = await import('./controllers/programsView.controller.js');
    initProgramsView();
  }

  // Página de 31 Ventanas de Gratitud
  if (path.includes('gratitud')) {
    const { initGratitudeView } = await import('./controllers/gratitudeView.controller.js');
    initGratitudeView();
  }
});
