/* Hugo Muñoz · Chofer Privado — comportamiento del sitio (sin dependencias) */
(() => {
  'use strict';

  const doc = document.documentElement;
  const lang = (doc.lang || 'es').slice(0, 2);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } },
  };

  /* Vista previa abriendo el archivo directamente (file://): enlaces a carpetas → index.html */
  if (location.protocol === 'file:') {
    document.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (/^(https?:|mailto:|tel:|#|\/\/)/i.test(href)) return;
      const [path, hash] = href.split('#');
      if (path === '' || path.endsWith('/')) a.setAttribute('href', `${path || './'}index.html${hash ? `#${hash}` : ''}`);
    });
  }

  /* Cabecera: fondo al hacer scroll */
  const header = document.querySelector('.site-header');
  const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Menú móvil */
  const menuBtn = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');
  const setMenu = (open) => {
    if (!menuBtn) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? menuBtn.dataset.labelClose : menuBtn.dataset.labelOpen);
    document.body.classList.toggle('menu-open', open);
  };
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
    });
    window.matchMedia('(min-width: 1100px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  /* Enlace activo del menú según la sección visible */
  const navLinks = nav ? [...nav.querySelectorAll('a[href^="#"]')] : [];
  if (navLinks.length && 'IntersectionObserver' in window) {
    const byId = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
    // Se observan todas las secciones: si la visible no está en el menú, no se marca ninguna.
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const link = byId.get(en.target.id);
        navLinks.forEach((l) => { if (l !== link) l.removeAttribute('aria-current'); });
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section').forEach((s) => spy.observe(s));
  }

  /* Videos de fondo: se cargan al acercarse, se pausan fuera de pantalla */
  const videos = [...document.querySelectorAll('video[data-wide]')];
  const allowVideo = !reduceMotion && !saveData;
  let paused = store.get('bgVideoPaused') === '1';
  const pageLoaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));

  const pickSrc = (v) => {
    const tall = window.innerWidth / Math.max(window.innerHeight, 1) <= 0.8;
    if (tall && v.dataset.tall) return v.dataset.tall;
    const px = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2);
    return px > 1400 && v.dataset.wideHd ? v.dataset.wideHd : v.dataset.wide;
  };
  const play = (v) => {
    if (!allowVideo || paused || !v.isVisible) return;
    pageLoaded.then(() => {
      if (paused || !v.isVisible) return;
      const src = pickSrc(v);
      if (v.dataset.current !== src) {
        v.dataset.current = src;
        v.classList.remove('is-playing');
        v.src = src;
      }
      v.muted = true;
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* ahorro de batería: se queda la imagen */ });
    });
  };
  videos.forEach((v) => v.addEventListener('playing', () => v.classList.add('is-playing')));

  if (allowVideo && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const v = en.target;
        v.isVisible = en.isIntersecting;
        if (en.isIntersecting) play(v); else if (!v.paused) v.pause();
      });
    }, { rootMargin: '250px 0px' });
    videos.forEach((v) => io.observe(v));

    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => videos.forEach((v) => { if (v.dataset.current && pickSrc(v) !== v.dataset.current) play(v); }), 400);
    });
    document.addEventListener('visibilitychange', () => {
      videos.forEach((v) => { if (document.hidden) v.pause(); else play(v); });
    });
  }

  document.querySelectorAll('.video-toggle').forEach((btn) => {
    if (!allowVideo) { btn.hidden = true; return; }
    const sync = () => { btn.setAttribute('aria-pressed', String(paused)); btn.classList.toggle('is-paused', paused); };
    btn.addEventListener('click', () => {
      paused = !paused;
      store.set('bgVideoPaused', paused ? '1' : '0');
      videos.forEach((v) => (paused ? v.pause() : play(v)));
      document.querySelectorAll('.video-toggle').forEach((b) => { b.setAttribute('aria-pressed', String(paused)); b.classList.toggle('is-paused', paused); });
    });
    sync();
  });

  /* Aparición suave de los bloques */
  const reveals = document.querySelectorAll('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const ro = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); ro.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    reveals.forEach((el) => ro.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* Idioma: recordar la elección y mantener la sección (#ancla) al cambiar */
  document.querySelectorAll('[data-lang-switch]').forEach((a) => {
    a.addEventListener('click', () => {
      store.set('lang', a.dataset.langSwitch);
      let map = {};
      try { map = JSON.parse(a.dataset.hashMap || '{}'); } catch (e) { /* sin mapa */ }
      const h = decodeURIComponent(location.hash.slice(1));
      if (h && map[h]) a.setAttribute('href', `${a.getAttribute('href').split('#')[0]}#${map[h]}`);
    });
  });
  const banner = document.querySelector('.lang-suggest');
  if (banner) {
    const pref = store.get('lang');
    const other = banner.dataset.lang;
    const browser = ((navigator.languages && navigator.languages[0]) || navigator.language || '').slice(0, 2).toLowerCase();
    const wantsOther = pref ? pref === other : (lang === 'es' ? browser && browser !== 'es' : browser === 'es');
    if (wantsOther) setTimeout(() => { banner.hidden = false; }, 1200);
    banner.querySelector('[data-dismiss]').addEventListener('click', () => { banner.hidden = true; store.set('lang', lang); });
  }

  /* Lugares: filtrar por tipo (termas, saltos, lagos, ríos, volcanes) */
  const placeFilter = document.querySelector('[data-place-filter]');
  if (placeFilter) {
    const chips = placeFilter.querySelectorAll('[data-filter]');
    const groups = document.querySelectorAll('[data-place-group]');
    const list = document.querySelector('.place-groups');
    const show = (f) => {
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === f)));
      groups.forEach((g) => {
        g.hidden = f !== 'all' && g.dataset.placeGroup !== f;
        if (!g.hidden) g.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'));
      });
    };
    // Si se llega a un enlace (#saltos…) que quedó oculto por el filtro, se vuelve a mostrar todo.
    window.addEventListener('hashchange', () => {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      const group = target && target.closest('[data-place-group]');
      if (group && group.hidden) {
        show('all');
        placeFilter.querySelector('.place-filter__chips').scrollLeft = 0;
        target.scrollIntoView();
      }
    });
    chips.forEach((chip) => chip.addEventListener('click', () => {
      show(chip.dataset.filter);
      const row = chip.parentElement;
      const shift = chip.getBoundingClientRect().left - row.getBoundingClientRect().left;
      row.scrollTo({ left: row.scrollLeft + shift - (row.clientWidth - chip.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
      // La barra es "pegajosa": se mide dónde queda pegada, no dónde está ahora
      // (al ocultar grupos la lista se acorta y la barra puede quedar fuera de la pantalla).
      const barBottom = (parseFloat(getComputedStyle(placeFilter).top) || 0) + placeFilter.offsetHeight;
      const top = list.getBoundingClientRect().top;
      if (top < barBottom) {
        window.scrollTo({ top: window.scrollY + top - barBottom - 18, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }));
  }

  /* Formulario → mensaje de WhatsApp listo para enviar */
  const form = document.getElementById('quote-form');
  if (form) {
    const date = form.querySelector('[name="date"]');
    if (date) {
      const t = new Date();
      t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
      date.min = t.toISOString().slice(0, 10);
    }
    const err = form.querySelector('.form-error');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const val = (k) => String(data.get(k) || '').trim();
      const missing = ['service', 'date', 'pax', 'name'].filter((k) => !val(k));
      form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
      if (missing.length) {
        missing.forEach((k) => form.querySelector(`[name="${k}"]`).setAttribute('aria-invalid', 'true'));
        err.hidden = false;
        form.querySelector(`[name="${missing[0]}"]`).focus();
        return;
      }
      err.hidden = true;
      let labels = {};
      try { labels = JSON.parse(form.dataset.labels); } catch (e2) { /* etiquetas por defecto */ }
      let when = val('date');
      const d = new Date(`${when}T12:00:00`);
      if (!Number.isNaN(d.getTime())) {
        when = d.toLocaleDateString(lang === 'es' ? 'es-CL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      }
      const lines = [form.dataset.intro, ''];
      const add = (k, v) => { if (v) lines.push(`• ${labels[k] || k}: ${v}`); };
      add('service', val('service'));
      add('date', when);
      add('time', val('time'));
      add('pax', val('pax'));
      add('from', val('from'));
      add('to', val('to'));
      add('luggage', val('luggage'));
      add('flight', val('flight').toUpperCase());
      add('language', val('language'));
      add('name', val('name'));
      add('notes', val('notes'));
      const url = `https://wa.me/${form.dataset.wa}?text=${encodeURIComponent(lines.join('\n'))}`;
      const w = window.open(url, '_blank');
      if (w) w.opener = null; else window.location.href = url;
    });
    form.addEventListener('input', (e) => {
      if (e.target.hasAttribute('aria-invalid') && String(e.target.value).trim()) e.target.removeAttribute('aria-invalid');
    });
  }
})();
