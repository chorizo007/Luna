/* ============================================
   Luna — carga dinámica + interacciones
   - Lista fotos del repo (GitHub API) → pinta
     marcos iPhone 13 con lazy loading
   - Cache de lista en sessionStorage (5 min)
   - Lightbox con teclado (← → Esc) y focus trap
   - Accesibilidad: roles ARIA, prefers-reduced-motion
   ============================================ */

(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -------- Config por defecto / override desde <meta> o data-* -------- */
  const metaRepo = document.querySelector('meta[name="gallery-repo"]');
  const metaPath = document.querySelector('meta[name="gallery-path"]');
  const meta = {
    repo: (metaRepo && metaRepo.content) || (document.getElementById('gallery')?.dataset.photosRepo) || 'chorizo007/Luna',
    path: (metaPath && metaPath.content) || (document.getElementById('gallery')?.dataset.photosPath) || 'photos',
  };
  if (!/^[^/]+\/[^/]+$/.test(meta.repo)) {
    console.warn('[luna] meta repo inválido, usando chorizo007/Luna');
    meta.repo = 'chorizo007/Luna';
  }
  const [owner, repo] = meta.repo.split('/');

  /* -------- Constantes --------
     Nota: HEIC/HEIF excluidos — sólo Safari/iOS los renderiza en <img>;
     Chrome/Firefox mostrarían imagen rota. Convierte antes de subir. */
  const IMAGE_RE = /\.(jpe?g|png|webp|gif|avif)$/i;
  const CACHE_KEY  = `luna-gallery:${owner}/${repo}:${meta.path}`;
  const CACHE_TTL  = 5 * 60 * 1000;
  const API_URL    = `https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(meta.path)}`;

  /* -------- Estado módulo -------- */
  let photos = [];
  let phones = [];
  let scrollObserver = null;
  let currentIndex = -1;
  let lastFocused  = null;

  /* -------- Cache de sesión (5 min) -------- */
  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj.ts !== 'number' || !Array.isArray(obj.data)) return null;
      if (Date.now() - obj.ts > CACHE_TTL) return null;
      return obj.data;
    } catch { return null; }
  }
  function writeCache(data) {
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data })); }
    catch { /* sessionStorage puede estar bloqueado — seguimos sin caché */ }
  }

  /* -------- Petición a la API -------- */
  async function fetchPhotosFromAPI() {
    const res = await fetch(API_URL, {
      headers: { 'Accept': 'application/vnd.github+json' },
      cache: 'no-store',
    });

    if (res.status === 404) return null; // carpeta no existe (o repo privado)
    if (res.status === 403) throw new Error('GitHub API: límite de peticiones alcanzado (espera unos minutos).');
    if (!res.ok) throw new Error(`GitHub API respondió con ${res.status}.`);

    const json = await res.json();
    if (!Array.isArray(json)) return null; // hay un archivo `photos`, no una carpeta

    return json
      .filter((f) => f && f.type === 'file' && IMAGE_RE.test(f.name) && f.download_url)
      .map((f) => ({ name: f.name, url: f.download_url, size: f.size || 0 }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  }

  /* -------- Galería (render skeleton / empty / error) -------- */
  const gallery = document.getElementById('gallery');

  function clearGallery() {
    while (gallery.firstChild) gallery.removeChild(gallery.firstChild);
  }

  function renderState({ title, message, variant }) {
    clearGallery();
    gallery.classList.remove('is-loading');
    gallery.removeAttribute('aria-busy');
    const wrap = document.createElement('div');
    wrap.className = `gallery__state${variant === 'error' ? ' gallery__state--error' : ''}`;
    wrap.innerHTML = `
      <p class="gallery__state-title">${escapeHTML(title)}</p>
      <p class="gallery__state-text">${message}</p>
    `;
    gallery.appendChild(wrap);
  }

  function renderEmpty() {
    renderState({
      title: 'Aún no hay recuerdos 💗',
      message: `Sube tus fotos a la carpeta <code>photos/</code> del repositorio <code>${escapeHTML(meta.repo)}</code> y aparecerán aquí solas.`,
    });
  }

  function renderError(err) {
    const isPrivate = /404/.test(String(err));
    const msg = isPrivate
      ? `La carpeta <code>photos/</code> no existe o el repo <code>${escapeHTML(meta.repo)}</code> es privado. Asegúrate de crearla y de que el repo sea público.`
      : `Detalle: <code>${escapeHTML(String(err && err.message || err))}</code><br>Si persiste, revisa la consola.`;
    renderState({
      title: 'No pudimos cargar las fotos 🌧️',
      message: msg,
      variant: 'error',
    });
  }

  /* -------- Construir un <figure class="phone"> -------- */
  function buildPhone(item, index) {
    const fig = document.createElement('figure');
    fig.className = 'phone';
    fig.dataset.index = String(index);
    fig.setAttribute('role', 'button');
    fig.setAttribute('tabindex', '0');
    const altText = item.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    fig.setAttribute('aria-label', `Abrir recuerdo: ${altText}`);

    const frame = document.createElement('div');
    frame.className = 'phone__frame';

    const img = document.createElement('img');
    img.className = 'phone__img';
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = item.url;
    img.addEventListener('error', () => {
      img.style.background = 'var(--bg-gradient)';
    });
    frame.appendChild(img);

    const notch = document.createElement('div');
    notch.className = 'phone__notch';
    notch.setAttribute('aria-hidden', 'true');
    frame.appendChild(notch);

    const indicator = document.createElement('div');
    indicator.className = 'phone__indicator';
    indicator.setAttribute('aria-hidden', 'true');
    frame.appendChild(indicator);

    fig.appendChild(frame);
    return fig;
  }

  function renderGallery(items) {
    // Si llega un refresh en background mientras el lightbox está abierto, lo cerramos.
    if (isOpen()) close();
    photos = items;

    clearGallery();
    gallery.classList.remove('is-loading');
    gallery.removeAttribute('aria-busy');

    if (!items || items.length === 0) {
      renderEmpty();
      phones = [];
      return;
    }

    const frag = document.createDocumentFragment();
    items.forEach((p, i) => frag.appendChild(buildPhone(p, i)));
    gallery.appendChild(frag);

    phones = Array.from(gallery.querySelectorAll('.phone'));
    bindEvents();
    revealOnScroll();
  }

  /* -------- Reveal escalonado -------- */
  function revealOnScroll() {
    // Desconecta siempre cualquier observer anterior para evitar memory leak
    if (scrollObserver) { scrollObserver.disconnect(); scrollObserver = null; }

    if (reducedMotion || !('IntersectionObserver' in window) || phones.length === 0) {
      phones.forEach((p) => p.classList.add('is-visible'));
      return;
    }
    scrollObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const i = phones.indexOf(entry.target);
          const stagger = Math.min(i, 8) * 100;
          entry.target.style.transitionDelay = `${stagger}ms`;
          entry.target.classList.add('is-visible');
          scrollObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    phones.forEach((p) => scrollObserver.observe(p));
  }

  /* -------- Lightbox -------- */
  const lightbox        = document.getElementById('lightbox');
  const lightboxImage   = document.getElementById('lightboxImage');
  const closeBtn        = lightbox.querySelector('.lightbox__close');
  const prevBtn         = lightbox.querySelector('.lightbox__nav--prev');
  const nextBtn         = lightbox.querySelector('.lightbox__nav--next');
  const stage           = lightbox.querySelector('.lightbox__stage');

  const isOpen = () => lightbox.classList.contains('is-open');

  function open(idx) {
    if (!phones[idx] || !photos[idx]) return;
    currentIndex = idx;
    lastFocused = document.activeElement;

    // JSON.stringify escapa caracteres peligrosos en la URL (comillas, etc.)
    lightboxImage.style.backgroundImage = `url(${JSON.stringify(photos[idx].url)})`;

    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('has-lightbox');

    setTimeout(() => closeBtn.focus({ preventScroll: true }), 60);
  }
  function close() {
    if (!isOpen()) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('has-lightbox');
    lightboxImage.style.backgroundImage = '';
    if (lastFocused && typeof lastFocused.focus === 'function') {
      try { lastFocused.focus({ preventScroll: true }); } catch { lastFocused.focus(); }
    }
  }
  function next() { if (!isOpen() || phones.length === 0) return; open((currentIndex + 1) % phones.length); }
  function prev() { if (!isOpen() || phones.length === 0) return; open((currentIndex - 1 + phones.length) % phones.length); }

  function bindEvents() {
    phones.forEach((p, i) => {
      p.addEventListener('click', () => open(i));
      p.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); }
      });
    });
  }

  closeBtn.addEventListener('click', close);
  prevBtn .addEventListener('click', prev);
  nextBtn .addEventListener('click', next);

  lightbox.addEventListener('click', (e) => {
    if (stage.contains(e.target)) return;
    close();
  });

  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;

    if (e.key === 'Escape')     { e.preventDefault(); close(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); next();  return; }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); prev();  return; }

    if (e.key === 'Tab') {
      // Focus trap dentro del lightbox
      const focusables = Array.from(lightbox.querySelectorAll('button'));
      if (focusables.length === 0) { e.preventDefault(); return; }
      const first = focusables[0];
      const last  = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* ---------- Utilidad ---------- */
  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;'
    }[ch]));
  }

  function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i].url !== b[i].url || a[i].name !== b[i].name) return false;
    return true;
  }

  /* ---------- Bootstrap ---------- */
  async function init() {
    const cached = readCache();
    if (cached) {
      renderGallery(cached);
      // Refresco silencioso en background
      fetchPhotosFromAPI()
        .then((fresh) => {
          if (fresh && !arraysEqual(fresh, photos)) {
            writeCache(fresh);
            renderGallery(fresh);
          }
        })
        .catch(() => { /* ya mostramos la versión cacheada */ });
      return;
    }

    try {
      const fresh = await fetchPhotosFromAPI();
      if (fresh === null) {
        renderEmpty();
        return;
      }
      writeCache(fresh);
      renderGallery(fresh);
    } catch (err) {
      console.error('[luna]', err);
      renderError(err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
