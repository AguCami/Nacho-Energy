(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Nav background on scroll */
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Video fallbacks: si no existe assets/video.mp4, se muestran los fondos animados */
  const heroVideo = document.querySelector('.hero-video');
  const frame = document.getElementById('videoFrame');
  const mainVideo = document.getElementById('mainVideo');
  const markMissing = (v, el) => v.querySelector('source').addEventListener('error', () => el.classList.add('missing'));
  markMissing(heroVideo, heroVideo);
  markMissing(mainVideo, frame);

  const playBtn = document.getElementById('playBtn');
  playBtn.addEventListener('click', () => { mainVideo.play(); });
  mainVideo.addEventListener('play', () => frame.classList.add('playing'));
  mainVideo.addEventListener('pause', () => frame.classList.remove('playing'));

  /* Reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 0.08}s`;
    io.observe(el);
  });

  /* Count-up stats */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target, target = +el.dataset.count, dur = 1600, t0 = performance.now();
      const step = (t) => {
        const p = Math.min((t - t0) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      countIO.unobserve(el);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('[data-count]').forEach((el) => countIO.observe(el));

  /* Statement words light up with scroll */
  const words = [...document.querySelectorAll('.statement-text span')];
  const statement = document.querySelector('.statement');
  const lightWords = () => {
    const r = statement.getBoundingClientRect();
    const p = Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3), 0), 1);
    const n = Math.round(p * words.length * 1.2);
    words.forEach((w, i) => w.classList.toggle('lit', i < n));
  };
  addEventListener('scroll', lightWords, { passive: true });
  lightWords();

  if (reduce) return;

  /* Cursor glow */
  const glow = document.querySelector('.cursor-glow');
  addEventListener('pointermove', (e) => {
    glow.style.left = e.clientX + 'px';
    glow.style.top = e.clientY + 'px';
  });

  /* Can follows the mouse */
  const can = document.getElementById('can');
  addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    can.style.transform = `rotateY(${x * 40}deg) rotateX(${-y * 20}deg) rotateZ(${x * 6}deg)`;
  });

  /* Tilt cards */
  document.querySelectorAll('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 14}deg) rotateX(${(0.5 - y) * 14}deg)`;
      card.style.setProperty('--mx', x * 100 + '%');
      card.style.setProperty('--my', y * 100 + '%');
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  /* Electric sparks canvas */
  const c = document.getElementById('sparks'), ctx = c.getContext('2d');
  let W, H, parts = [];
  const resize = () => { W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; };
  resize(); addEventListener('resize', resize);
  const colors = ['#c6ff00', '#00e5ff', '#ff2d75'];
  const spawn = (x, y, burst) => {
    for (let i = 0; i < (burst ? 26 : 1); i++) {
      const a = Math.random() * Math.PI * 2, s = (burst ? 2 + Math.random() * 6 : 0.3 + Math.random()) * devicePixelRatio;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (burst ? 0 : 0.6), life: 1, c: colors[(Math.random() * 3) | 0], r: (burst ? 2 : 1.4) * devicePixelRatio });
    }
  };
  addEventListener('pointerdown', (e) => spawn(e.clientX * devicePixelRatio, e.clientY * devicePixelRatio, true));
  const loop = () => {
    ctx.clearRect(0, 0, W, H);
    if (parts.length < 60 && Math.random() < 0.5) spawn(Math.random() * W, H + 10, false);
    parts = parts.filter((p) => p.life > 0 && p.y > -20);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.02; p.life -= 0.006 + (p.r > 2 ? 0.02 : 0);
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(loop);
  };
  loop();
})();

/* Signup form (demo, sin backend) */
document.getElementById('signup').addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = document.getElementById('formMsg');
  msg.textContent = '⚡ ¡Listo! Estás adentro. Te avisamos antes que a nadie.';
  e.target.reset();
});
