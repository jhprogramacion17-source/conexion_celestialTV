/**
 * @file main.js
 * @description Inicializador general. Detecta la ruta activa y carga el módulo correspondiente.
 */

function normalizeRoutePath(pathname) {
  let clean = (pathname || '/')
    .split('#')[0]
    .split('?')[0]
    .replace(/^\/pages(?=\/)/i, '')
    .replace(/\/index\.html$/i, '')
    .replace(/\.html$/i, '')
    .replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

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

  // Marcar link activo (compatible con Clean URLs y rutas tradicionales)
  const currentRoute = normalizeRoutePath(window.location.pathname);
  document.querySelectorAll('.nav-link').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (href.startsWith('http') || href.startsWith('#')) return;
    const linkRoute = normalizeRoutePath(new URL(href, window.location.origin).pathname);
    if (linkRoute === currentRoute) {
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

  const route = normalizeRoutePath(window.location.pathname);

  // Página principal (/)
  if (route === '/') {
    const { initSchedule } = await import('./schedule.695c0ff080.js');
    initSchedule();
  }

  // Página de Testimonios
  if (route.includes('testimonios')) {
    const { initTestimonyForm } = await import('./controllers/testimonyForm.controller.1da6eb4e26.js');
    initTestimonyForm();
  }

  // Página de Esperanza
  if (route.includes('esperanza')) {
    const { initVerseView } = await import('./controllers/verseView.controller.7c31ee14d0.js');
    await initVerseView();
  }

  // Página de Programas
  if (route.includes('programas')) {
    const { initProgramsView } = await import('./controllers/programsView.controller.7a8962975b.js');
    initProgramsView();
  }

  // Página de 31 Ventanas de Gratitud
  if (route.includes('gratitud')) {
    const { initGratitudeView } = await import('./controllers/gratitudeView.controller.b012f2d500.js');
    initGratitudeView();
  }
});
