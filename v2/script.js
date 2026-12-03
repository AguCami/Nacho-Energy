(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Scroll: nav material + barra de progreso + manifiesto (un solo rAF) ---------- */
  const nav = $('#nav');
  const bar = $('#progressBar');
  const statement = $('.statement');
  const words = $$('.statement-text span');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    nav.classList.toggle('scrolled', scrollY > 24);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    const r = statement.getBoundingClientRect();
    const p = Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.25), 0), 1);
    const n = Math.round(p * words.length * 1.15);
    words.forEach((w, i) => w.classList.toggle('lit', reduce || i < n));
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- Wayfinding: link activo según la sección visible ---------- */
  const links = $$('.nav-links a[href^="#"]:not(.nav-cta-mobile)');
  const sectionIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => {
        if (a.getAttribute('href') === '#' + e.target.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => { const s = $(a.getAttribute('href')); if (s) sectionIO.observe(s); });

  /* ---------- Menú mobile (hoja anclada al botón) ---------- */
  const menuBtn = $('#menuBtn');
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $('#navLinks').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  document.addEventListener('pointerdown', (e) => { if (nav.classList.contains('open') && !nav.contains(e.target)) setMenu(false); });

  /* ---------- Reveals: una entrada por contenedor, una sola vez ---------- */
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      revealIO.unobserve(e.target);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal, .reveal-group, .clip-reveal').forEach((el) => revealIO.observe(el));

  /* ---------- Contadores (el HTML ya trae el valor final: sin JS o con reduced motion, se ve bien) ---------- */
  if (!reduce) {
    const countIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target, target = +el.dataset.count, t0 = performance.now(), dur = 1300;
        const step = (t) => {
          const p = Math.min((t - t0) / dur, 1);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 4)));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        countIO.unobserve(el);
      });
    }, { threshold: 0.6 });
    $$('[data-count]').forEach((el) => { el.textContent = '0'; countIO.observe(el); });
  }

  /* ---------- Video ---------- */
  const frame = $('#videoFrame');
  const video = $('#mainVideo');
  $('#playBtn').addEventListener('click', () => { video.controls = true; video.play(); });
  video.addEventListener('play', () => frame.classList.add('playing'));
  video.addEventListener('pause', () => frame.classList.remove('playing'));

  /* Pausar el video del hero cuando no se ve (batería + CPU) */
  const heroVideo = $('.hero-video');
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !reduce) heroVideo.play().catch(() => {});
    else heroVideo.pause();
  }).observe(heroVideo);
  if (reduce) heroVideo.removeAttribute('autoplay'), heroVideo.pause();

  /* ---------- Sabores: tabs accesibles + clip-path + swipe ---------- */
  const section = $('#sabores');
  const tabs = $$('[role="tab"]', section);
  const panels = $$('[role="tabpanel"]', section);
  const tabsActive = $('#tabsActive');
  const wrap = $('.tabs-wrap', section);
  let current = 0;

  const placeClip = () => {
    const t = tabs[current];
    tabsActive.style.setProperty('--clip-l', t.offsetLeft + 'px');
    tabsActive.style.setProperty('--clip-r', (wrap.offsetWidth - t.offsetLeft - t.offsetWidth) + 'px');
  };
  const select = (i, focus = false) => {
    i = (i + tabs.length) % tabs.length;
    if (i === current && !focus) return;
    current = i;
    tabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      panels[k].toggleAttribute('data-active', on);
      panels[k].inert = !on;
    });
    section.style.setProperty('--c1', tabs[i].dataset.c);
    placeClip();
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const map = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 };
      if (e.key in map) { e.preventDefault(); select(map[e.key], true); }
    });
  });
  placeClip();
  addEventListener('resize', placeClip);
  document.fonts?.ready.then(placeClip);

  /* Swipe: 1:1 con el dedo, rubber-band en los bordes, proyección de momentum al soltar (apple-design) */
  const panelsEl = $('.panels', section);
  const project = (v, d = 0.998) => (v / 1000) * d / (1 - d);
  const rubber = (x, dim, c = 0.55) => (x * dim * c) / (dim + c * Math.abs(x));
  let drag = null;
  panelsEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (drag) return; // ignorar un segundo dedo
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, locked: false, hist: [] };
  });
  panelsEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.locked) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // es scroll vertical
      if (Math.abs(dx) < 10) return;                                                  // histéresis
      drag.locked = true;
      panelsEl.setPointerCapture(e.pointerId);
      drag.panel = panels[current];
      drag.panel.style.transition = 'none';
    }
    const w = panelsEl.offsetWidth;
    const atEdge = (dx > 0 && current === 0) || (dx < 0 && current === tabs.length - 1);
    drag.dx = dx;
    const shown = atEdge ? rubber(dx, w) : dx * 0.6;
    if (!reduce) drag.panel.style.transform = `translateX(${shown}px) rotate(${shown / w * 3}deg)`;
    drag.hist.push({ x: e.clientX, t: e.timeStamp });
    if (drag.hist.length > 5) drag.hist.shift();
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.locked) return;
    const h = d.hist, a = h[0], b = h[h.length - 1];
    const v = h.length > 1 && b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0; // px/s
    const landing = d.dx + project(v);
    d.panel.style.transition = '';
    d.panel.style.transform = '';
    const w = panelsEl.offsetWidth;
    if (landing < -w * 0.3 && current < tabs.length - 1) select(current + 1);
    else if (landing > w * 0.3 && current > 0) select(current - 1);
  };
  panelsEl.addEventListener('pointerup', endDrag);
  panelsEl.addEventListener('pointercancel', endDrag);

  /* ---------- Hero: inclinación con spring críticamente amortiguado (decorativo, solo mouse) ---------- */
  if (finePointer && !reduce) {
    const stage = $('#heroStage'), card = $('#heroFrame');
    // response 0.45s, damping ratio 1.0 → sin rebote
    const response = 0.45, zeta = 1;
    const k = Math.pow((2 * Math.PI) / response, 2), c = (4 * Math.PI * zeta) / response;
    const s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    let raf = 0, last = 0;
    const tick = (t) => {
      const dt = Math.min((t - (last || t)) / 1000, 1 / 30); last = t;
      for (const ax of ['x', 'y']) {
        const v = 'v' + ax, tgt = 't' + ax;
        s[v] += (-k * (s[ax] - s[tgt]) - c * s[v]) * dt;
        s[ax] += s[v] * dt;
      }
      card.style.transform = `rotateY(${s.x * 8}deg) rotateX(${-s.y * 6}deg)`;
      const settled = Math.abs(s.x - s.tx) < 1e-3 && Math.abs(s.y - s.ty) < 1e-3 && Math.abs(s.vx) + Math.abs(s.vy) < 1e-3;
      raf = settled ? 0 : requestAnimationFrame(tick);
      if (!raf) last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    card.addEventListener('animationend', () => {
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        s.tx = (e.clientX - r.left) / r.width - 0.5;
        s.ty = (e.clientY - r.top) / r.height - 0.5;
        kick();
      });
      stage.addEventListener('pointerleave', () => { s.tx = 0; s.ty = 0; kick(); });
    }, { once: true });
  }

  /* ---------- Formulario: validación inline + estados del botón (blur cross-fade) ---------- */
  const form = $('#signup');
  const input = $('#email');
  const msg = $('#formMsg');
  const btn = $('#submitBtn');
  const state = $('.btn-state', btn);
  const views = {
    idle: state.innerHTML,
    loading: '<span class="spinner" aria-hidden="true"></span><span>Enviando</span>',
    done: '<svg width="20" height="20" aria-hidden="true"><use href="#i-check" /></svg><span>¡Estás adentro!</span>',
  };
  const swap = (name) => new Promise((res) => {
    if (reduce) { state.innerHTML = views[name]; return res(); }
    state.classList.add('swapping');
    setTimeout(() => { state.innerHTML = views[name]; state.classList.remove('swapping'); res(); }, 140);
  });
  const validate = () => {
    const ok = input.validity.valid;
    form.classList.toggle('invalid', !ok);
    input.setAttribute('aria-invalid', !ok);
    msg.textContent = ok ? '' : input.validity.valueMissing ? 'Escribí tu email para sumarte.' : 'Ese email no parece válido. Revisalo.';
    return ok;
  };
  input.addEventListener('blur', () => { if (input.value) validate(); });
  input.addEventListener('input', () => { if (form.classList.contains('invalid')) validate(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) { input.focus(); return; }
    btn.disabled = true;
    await swap('loading');
    await new Promise((r) => setTimeout(r, 900)); // demo sin backend
    await swap('done');
    msg.textContent = 'Listo. Te avisamos antes que a nadie.';
    form.reset();
    setTimeout(async () => { await swap('idle'); btn.disabled = false; }, 3200);
  });
})();
