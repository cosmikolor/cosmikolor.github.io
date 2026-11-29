(function () {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  /* ---------- theme toggle ---------- */
  const toggle = document.querySelector('.theme-toggle');
  const isDark = () =>
    root.dataset.theme === 'dark' ||
    (!root.dataset.theme && window.matchMedia('(prefers-color-scheme: dark)').matches);
  toggle?.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  /* ---------- year ---------- */
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  /* ---------- nav ---------- */
  const nav = document.querySelector('.nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const links = [...document.querySelectorAll('.nav__links a[href^="#"]')];
  const sections = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if (hasIO) {
    const spy = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => spy.observe(s));
  }

  /* ---------- project cards: thumbnails in the hover panel ---------- */
  const galleryOf = card => [...card.querySelectorAll('.gallery li')].map(li => ({ src: li.dataset.src, cap: li.dataset.cap }));

  document.querySelectorAll('.card').forEach(card => {
    const detail = card.querySelector('.card__detail');
    const shots = galleryOf(card);
    if (!detail) return;
    const extra = shots.slice(1);
    if (extra.length) {
      const strip = document.createElement('div');
      strip.className = 'card__thumbs';
      extra.forEach(s => {
        const im = document.createElement('img');
        im.src = s.src; im.alt = ''; im.loading = 'lazy';
        strip.appendChild(im);
      });
      detail.appendChild(strip);
    }
    const cue = document.createElement('p');
    cue.className = 'card__cue';
    cue.textContent = shots.length > 1
      ? `Click for all ${shots.length} photos + captions ↗`
      : 'Click to expand ↗';
    detail.appendChild(cue);
  });

  /* ---------- full project view ---------- */
  const modal = document.querySelector('.modal');
  let lastCard = null;

  function openCard(card) {
    if (!modal || typeof modal.showModal !== 'function') return;
    lastCard = card;
    const meta = card.querySelector('.card__body .meta');
    modal.querySelector('.modal__meta').innerHTML = meta ? meta.innerHTML : '';
    modal.querySelector('.modal__title').textContent = card.querySelector('.card__title').textContent;

    const text = modal.querySelector('.modal__text');
    text.innerHTML = '';
    const summary = card.querySelector('.card__summary');
    if (summary) text.appendChild(summary.cloneNode(true));
    card.querySelectorAll('.card__detail > .points, .card__detail > .card__links, .card__detail > .card__fine')
      .forEach(n => text.appendChild(n.cloneNode(true)));
    const tags = card.querySelector('.tags');
    if (tags) text.appendChild(tags.cloneNode(true));

    const gal = modal.querySelector('.modal__gallery');
    gal.innerHTML = '';
    const shots = galleryOf(card);
    shots.forEach((s, i) => {
      const fig = document.createElement('figure');
      const im = document.createElement('img');
      im.src = s.src; im.alt = s.cap; im.loading = i ? 'lazy' : 'eager';
      const cap = document.createElement('figcaption');
      const num = document.createElement('b');
      num.textContent = `Fig. ${i + 1}/${shots.length}`;
      cap.append(num, document.createTextNode(s.cap));
      fig.append(im, cap);
      gal.appendChild(fig);
    });

    modal.querySelector('.modal__body').scrollTop = 0;
    modal.showModal();
    document.body.classList.add('modal-open');
  }

  if (modal) {
    modal.querySelector('.modal__close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); }); // backdrop
    modal.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      lastCard?.focus({ preventScroll: true });
    });
  }

  document.querySelectorAll('.card').forEach(card => {
    card.setAttribute('aria-haspopup', 'dialog');
    card.addEventListener('click', e => {
      if (e.target.closest('a')) return;           // let real links work
      openCard(card);
    });
    card.addEventListener('keydown', e => {
      if (e.target !== card) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(card); }
    });
  });

  /* ---------- carousel ---------- */
  document.querySelectorAll('.carousel').forEach(c => {
    const track = c.querySelector('.carousel__track');
    const [prev, next] = c.querySelectorAll('.carousel__btn');
    const step = () => {
      const card = track.querySelector('.card');
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
    };
    const update = () => {
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    track.addEventListener('keydown', e => {
      if (e.target !== track) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
    });
    update();
  });

  /* ---------- comic panels: show placeholder until images are added ---------- */
  document.querySelectorAll('.panel img').forEach(img => {
    const mark = () => img.closest('.panel').classList.add('is-missing');
    if (img.complete && img.naturalWidth === 0) mark();
    img.addEventListener('error', mark);
  });

  /* ---------- doodles: loopy lines + spirals ---------- */
  // A prolate cycloid laid along a gently bent baseline — reads like a hand-drawn loop-de-loop.
  function loopy(x0, y0, x1, y1, loops, r, bend) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    const tx = dx / L, ty = dy / L, nx = -ty, ny = tx;
    const steps = Math.round(loops * 56);
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const th = u * loops * Math.PI * 2;
      const rr = r * (1 + 0.18 * Math.sin(u * 9.1 + 1.3));
      const along = u * L - rr * Math.sin(th) * 1.15;
      const perp = rr * (Math.cos(th) - 1);
      const b = bend * Math.sin(Math.PI * (along / L));
      d += (i ? 'L' : 'M') + (x0 + tx * along + nx * (perp + b)).toFixed(1) + ' ' + (y0 + ty * along + ny * (perp + b)).toFixed(1);
    }
    return d;
  }
  function spiral(cx, cy, turns, r0, r1) {
    const steps = Math.round(turns * 60);
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, th = t * turns * Math.PI * 2;
      const r = r0 + (r1 - r0) * t + 4 * Math.sin(t * 23);
      d += (i ? 'L' : 'M') + (cx + r * Math.cos(th)).toFixed(1) + ' ' + (cy + r * Math.sin(th)).toFixed(1);
    }
    return d;
  }
  document.querySelectorAll('[data-loopy]').forEach(p => {
    const [x0, y0, x1, y1, loops, r, bend] = p.dataset.loopy.split(',').map(Number);
    p.setAttribute('d', loopy(x0, y0, x1, y1, loops, r, bend));
    p.setAttribute('pathLength', '1');
  });
  document.querySelectorAll('[data-spiral]').forEach(p => {
    const [cx, cy, turns, r0, r1] = p.dataset.spiral.split(',').map(Number);
    p.setAttribute('d', spiral(cx, cy, turns, r0, r1));
    p.setAttribute('pathLength', '1');
  });

  /* ---------- reveal + draw-in ---------- */
  const draws = document.querySelectorAll('.doodle, .note');
  const revealTargets = document.querySelectorAll('.cards > .card, .carousel, .strength, .about > *, .toolkit, .comics__copy, .panel, .contact__big, .contact__links');
  if (hasIO && !reduce) {
    const drawIO = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-drawn'); drawIO.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    draws.forEach(d => drawIO.observe(d));

    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach(t => { t.classList.add('reveal'); io.observe(t); });
  } else {
    draws.forEach(d => d.classList.add('is-drawn'));
  }
})();
