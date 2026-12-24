/* Reyhan Singh — 2026 edition, motion pass */
(() => {
  const doc = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const wide = () => window.innerWidth > 720;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerpF = (f, dt) => 1 - Math.pow(1 - f, dt / 16.67);

  /* ---------- Word split for masked reveals ---------- */
  const split = (el) => {
    let i = 0;
    const wrap = () => {
      const w = document.createElement('span'); w.className = 'w';
      const inner = document.createElement('span');
      inner.style.setProperty('--i', i++);
      w.appendChild(inner);
      return [w, inner];
    };
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const [w, inner] = wrap(); inner.textContent = part; frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName === 'SUP') {
          const [w, inner] = wrap(); child.replaceWith(w); inner.appendChild(child);
        } else if (child.nodeType === 1) {
          walk(child);
        }
      });
    };
    walk(el);
    el.style.setProperty('--n', i);
  };
  document.querySelectorAll('.split').forEach(split);

  /* ---------- Info grid: line-by-line reveal ---------- */
  document.querySelectorAll('.top .col').forEach((col, c) => {
    let i = 0;
    col.querySelectorAll(':scope > :not(ul), li').forEach((el) => {
      el.classList.add('rl'); el.style.setProperty('--c', c); el.style.setProperty('--i', i++);
    });
  });

  /* ---------- Loader: rolling counter, every visit ---------- */
  const loader = document.querySelector('.loader');
  let loaded = false;
  const onLoaded = [];
  const reveal = () => {
    if (loaded) return;
    loaded = true;
    doc.classList.add('is-loaded', 'is-intro');
    setTimeout(() => doc.classList.remove('is-intro'), 2600);
    doc.classList.remove('is-locked');
    onLoaded.forEach((fn) => fn());
  };

  if (reduce || !loader) {
    setTimeout(reveal, 0);
  } else {
    doc.classList.add('is-locked');
    const rolls = [...loader.querySelectorAll('.roll')];
    const bar = loader.querySelector('.loader__bar span');
    const setNum = (n) => {
      const s = String(n).padStart(3, ' ');
      rolls.forEach((r, k) => {
        const ch = s[k];
        r.classList.toggle('is-blank', ch === ' ');
        r.firstElementChild.style.transform = `translateY(${ch === ' ' ? 0 : -Number(ch) * 10}%)`;
      });
    };
    let repeat = false;
    try { repeat = !!sessionStorage.getItem('rs-seen'); sessionStorage.setItem('rs-seen', '1'); } catch (e) {}
    const minDur = repeat ? 750 : 1500;
    let pageReady = document.readyState === 'complete';
    window.addEventListener('load', () => { pageReady = true; });
    setTimeout(() => { pageReady = true; }, 4000);
    const start = performance.now();
    let shown = 0, lastStep = 0;
    const tick = (t) => {
      const timeP = clamp((t - start) / minDur);
      const eased = 1 - Math.pow(1 - timeP, 2.2);
      const goal = pageReady ? eased : Math.min(eased, 0.88);
      if (t - lastStep > (repeat ? 90 : 150) || goal === 1) {
        lastStep = t;
        const next = Math.round(goal * 100);
        if (next !== shown) { shown = next; setNum(shown); }
      }
      bar.style.transform = `scaleX(${goal})`;
      if (goal < 1) requestAnimationFrame(tick);
      else setTimeout(() => { loader.classList.add('is-out'); reveal(); }, repeat ? 150 : 380);
    };
    setNum(0);
    requestAnimationFrame(tick);
  }

  /* ---------- Smooth wheel scrolling (mouse and trackpad on computers) ---------- */
  const smooth = fine && !reduce;
  let target = window.scrollY, current = window.scrollY, animating = false, lastSet = current;
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
  if (smooth) {
    doc.classList.add('has-smooth');
    window.addEventListener('wheel', (e) => {
      if (e.defaultPrevented || e.ctrlKey || doc.classList.contains('is-locked')) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      if (!animating) target = current = window.scrollY;
      target = clamp(target + e.deltaY * unit, 0, maxScroll());
      animating = true;
    }, { passive: false });
    window.addEventListener('scroll', () => {
      if (Math.abs(window.scrollY - lastSet) > 3) { target = current = lastSet = window.scrollY; animating = false; }
    }, { passive: true });
  }
  const scrollToY = (y) => {
    if (smooth) { if (!animating) target = current = window.scrollY; target = clamp(y, 0, maxScroll()); animating = true; }
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('skip') || e.defaultPrevented) return;
    const id = a.getAttribute('href').slice(1);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    scrollToY(el.getBoundingClientRect().top + window.scrollY);
    history.pushState(null, '', '#' + id);
  });

  /* ---------- Pinned hero: statements take turns, then the page slides over it ---------- */
  const hero = document.querySelector('.hero');
  const top = document.querySelector('.top');
  const steps = [...document.querySelectorAll('[data-step]')];
  const lineFill = document.querySelector('.scroll-line i');
  let pin = false, heroTop = 0, statLen = 1, coverLen = 1, step = -1;
  const setStep = (n) => {
    if (n === step) return;
    step = n;
    steps.forEach((el, k) => {
      el.classList.toggle('is-in', k === n);
      el.classList.toggle('is-out', k < n);
      el.setAttribute('aria-hidden', k === n ? 'false' : 'true');
    });
  };
  const measurePin = () => {
    const was = pin;
    pin = !reduce && wide() && !!hero;
    doc.classList.toggle('pin', pin);
    if (!pin) {
      if (top) { top.style.transform = ''; top.style.opacity = ''; }
      steps.forEach((el, k) => { el.removeAttribute('aria-hidden'); if (loaded) { el.classList.toggle('is-in', k === 0); el.classList.remove('is-out'); } });
      step = -1;
      return;
    }
    if (!was) step = -1;
    const vh = window.innerHeight;
    heroTop = hero.getBoundingClientRect().top + window.scrollY;
    coverLen = vh;
    statLen = Math.max(1, hero.offsetHeight - vh - coverLen);
  };
  const updatePin = (y) => {
    const p = clamp((y - heroTop) / statLen);
    if (lineFill) lineFill.style.transform = `scaleX(${p})`;
    if (loaded) setStep(p < 0.34 ? 0 : p < 0.72 ? 1 : 2);
    const c = clamp((y - heroTop - statLen) / coverLen);
    top.style.transform = c > 0 ? `scale(${1 - 0.06 * c}) translateY(${-4 * c}vh)` : '';
    top.style.opacity = c > 0 ? String(1 - 0.75 * c) : '';
  };
  onLoaded.push(() => { if (!pin && steps[0]) steps[0].classList.add('is-in'); });

  /* ---------- Self-moving card strips ---------- */
  const marquees = [];
  const makeMarquee = (strip) => {
    const track = document.createElement('div');
    track.className = 'strip__track';
    const originals = [...strip.children];
    originals.forEach((c, i) => { c.style.setProperty('--i', i); track.appendChild(c); });
    strip.appendChild(track);
    strip.classList.add('is-marquee');
    let setW = 0, x = 0, hover = false, focused = false, fling = 0, drag = null, moved = false;
    const m = { strip, measured: false };
    m.measure = () => {
      track.querySelectorAll('[data-clone]').forEach((n) => n.remove());
      if (strip.hidden) { m.measured = false; return; }
      const first = originals[0], last = originals[originals.length - 1];
      const gap = parseFloat(getComputedStyle(track).columnGap) || 16;
      setW = last.offsetLeft + last.offsetWidth + gap - first.offsetLeft;
      if (setW <= gap) { m.measured = false; return; }
      const copies = Math.ceil(strip.clientWidth / setW) + 1;
      for (let k = 0; k < copies; k++) {
        originals.forEach((c, i) => {
          const n = c.cloneNode(true);
          n.setAttribute('data-clone', ''); n.setAttribute('aria-hidden', 'true'); n.setAttribute('tabindex', '-1');
          n.inert = true;
          n.style.setProperty('--i', Math.min(i + (k + 1) * originals.length, 10));
          track.appendChild(n);
        });
      }
      m.measured = true;
    };
    m.update = (dt, vel) => {
      if (strip.hidden || !m.measured) return;
      if (!drag && !focused) {
        const base = hover ? 0.012 : 0.045;
        x += base * dt + vel * 0.35 + fling;
        fling *= Math.pow(0.94, dt / 16.67);
        if (Math.abs(fling) < 0.01) fling = 0;
      }
      x = ((x % setW) + setW) % setW;
      track.style.transform = `translate3d(${-x}px,0,0)`;
    };
    m.reset = () => { x = 0; fling = 0; };
    strip.addEventListener('mouseenter', () => { hover = true; });
    strip.addEventListener('mouseleave', () => { hover = false; });
    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); x += e.deltaX;
    }, { passive: false });
    strip.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { sx: e.clientX, sy: e.clientY, x0: x, lx: e.clientX, lt: performance.now(), v: 0, id: e.pointerId };
      moved = false; fling = 0;
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx;
      if (!moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - drag.sy)) { moved = true; strip.classList.add('is-dragging'); }
      if (moved) {
        const now = performance.now();
        drag.v = (drag.lx - e.clientX) / Math.max(1, now - drag.lt) * 16.67;
        drag.lx = e.clientX; drag.lt = now;
        x = drag.x0 - dx;
      }
    });
    const end = () => { if (!drag) return; if (moved) fling = clamp(drag.v, -60, 60); drag = null; strip.classList.remove('is-dragging'); };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    strip.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    strip.addEventListener('dragstart', (e) => e.preventDefault());
    strip.addEventListener('focusin', (e) => {
      const card = e.target.closest('.card');
      if (!card) return;
      focused = true; x = Math.max(0, card.offsetLeft - parseFloat(getComputedStyle(strip).paddingLeft));
      strip.scrollLeft = 0;
    });
    strip.addEventListener('focusout', () => { focused = false; });
    strip.addEventListener('scroll', () => { strip.scrollLeft = 0; });
    marquees.push(m);
  };

  // Plain strips (reduced motion): wheel and drag move them sideways
  const plainStrip = (strip) => {
    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = strip.scrollWidth - strip.clientWidth;
      if (max <= 0) return;
      if ((e.deltaY < 0 && strip.scrollLeft <= 0) || (e.deltaY > 0 && strip.scrollLeft >= max - 1)) return;
      e.preventDefault();
      strip.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    }, { passive: false });
  };

  const strips = [...document.querySelectorAll('.strip')];
  strips.forEach((s) => [...s.children].forEach((c, i) => c.style.setProperty('--i', i)));
  if (reduce) strips.forEach(plainStrip); else strips.forEach(makeMarquee);
  const firstStrip = strips.find((s) => !s.hidden);
  onLoaded.push(() => { if (firstStrip) firstStrip.classList.add('is-shown'); });

  /* ---------- Work / Products / Recognition toggle ---------- */
  const toggle = document.querySelector('.toggle');
  const tabs = [...document.querySelectorAll('.toggle__btn')];
  const ind = document.querySelector('.toggle__ind');
  const spots = [...document.querySelectorAll('[data-spot]')];
  const placeInd = () => {
    const on = tabs.find((t) => t.classList.contains('is-on'));
    if (!ind || !on) return;
    ind.style.width = on.offsetWidth + 'px';
    ind.style.transform = `translateX(${on.offsetLeft}px)`;
  };
  if (toggle && ind) toggle.classList.add('has-ind');
  let switching = null;
  const select = (tab) => {
    if (tab.classList.contains('is-on')) return;
    const next = document.getElementById(tab.getAttribute('aria-controls'));
    tabs.forEach((t) => { const on = t === tab; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    placeInd();
    const key = tab.dataset.key;
    doc.classList.toggle('is-spot', key !== 'work');
    spots.forEach((s) => { const on = s.dataset.spot === key; s.classList.toggle('is-out', !on && s.classList.contains('is-in')); s.classList.toggle('is-in', on); });
    clearTimeout(switching);
    strips.forEach((s) => s.classList.remove('is-shown'));
    const swap = () => {
      strips.forEach((s) => { s.hidden = s !== next; });
      const m = marquees.find((q) => q.strip === next);
      if (m) { m.reset(); m.measure(); }
      requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add('is-shown')));
    };
    if (reduce) swap(); else switching = setTimeout(swap, 420);
  };
  tabs.forEach((tab, k) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = tabs[(k + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      n.focus(); select(n);
    });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && doc.classList.contains('is-spot')) select(tabs[0]); });

  /* ---------- Reveals further down ---------- */
  const revealEls = document.querySelectorAll('.section__head, .group__head, .row, .about__cols > p, .award, .contact > :not(.split), .foot > *');
  revealEls.forEach((el) => el.classList.add('rv'));
  document.querySelectorAll('.section__head, .group__head, .row').forEach((el) => el.classList.add('ln'));
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.filter((en) => en.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
        .forEach((en, k) => { en.target.style.setProperty('--d', `${k * 90}ms`); en.target.classList.add('is-in'); io.unobserve(en.target); });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
    const io2 = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io2.unobserve(en.target); } });
    }, { threshold: 0.25 });
    document.querySelectorAll('main .split').forEach((el) => io2.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
    document.querySelectorAll('main .split').forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Live IST clock ---------- */
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
  const clocks = document.querySelectorAll('.clock');
  const setTime = () => { const t = fmt.format(new Date()); clocks.forEach((c) => (c.textContent = t)); };
  setTime(); setInterval(setTime, 15000);
  document.querySelectorAll('.year').forEach((y) => (y.textContent = new Date().getFullYear()));

  /* ---------- Cursor ring and labels (mouse only) ---------- */
  const cursor = document.querySelector('.cursor');
  const cursorText = cursor && cursor.querySelector('.cursor__text');
  const useCursor = !!cursor && fine && !reduce;
  let mx = -100, my = -100, cx = -100, cy = -100;
  if (useCursor) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!cursor.classList.contains('is-on')) { cx = mx; cy = my; cursor.classList.add('is-on'); }
    }, { passive: true });
    document.addEventListener('mouseleave', () => cursor.classList.remove('is-on'));
    document.addEventListener('mouseover', (e) => {
      const card = e.target.closest('.card');
      const strip = e.target.closest('.strip');
      const link = e.target.closest('a, button');
      let label = '';
      if (card) label = card.dataset.cursor || 'Visit ↗';
      else if (strip) label = 'Drag';
      cursor.classList.toggle('is-label', !!label);
      cursor.classList.toggle('is-link', !label && !!link);
      if (label) cursorText.textContent = label;
    });
    document.addEventListener('pointerdown', () => cursor.classList.add('is-down'));
    document.addEventListener('pointerup', () => cursor.classList.remove('is-down'));
  }

  /* ---------- Hover preview on the work index (mouse only) ---------- */
  const preview = document.querySelector('.preview');
  const usePreview = !!preview && fine && !reduce;
  let px = 0, py = 0, pcx = 0, pcy = 0, pOn = false;
  if (usePreview) {
    const img = preview.querySelector('img');
    document.querySelectorAll('.row__link[data-img]').forEach((link) => {
      link.addEventListener('mouseenter', (e) => {
        if (img.getAttribute('src') !== link.dataset.img) img.src = link.dataset.img;
        if (!preview.classList.contains('is-on')) { px = pcx = e.clientX; py = pcy = e.clientY; }
        pOn = true; preview.classList.add('is-on');
      });
      link.addEventListener('mousemove', (e) => { px = e.clientX; py = e.clientY; });
      link.addEventListener('mouseleave', () => { pOn = false; preview.classList.remove('is-on'); });
    });
  }

  /* ---------- Contact block grows in as it arrives ---------- */
  const contact = document.querySelector('.contact');
  let contactTop = 0;
  const measureContact = () => { if (contact) { contact.style.transform = ''; contactTop = contact.getBoundingClientRect().top + window.scrollY; } };

  /* ---------- One frame loop for everything that moves ---------- */
  let last = performance.now(), prevY = window.scrollY, vel = 0;
  const frame = (t) => {
    const dt = Math.min(64, Math.max(1, t - last)); last = t;
    if (smooth && animating) {
      current += (target - current) * lerpF(0.11, dt);
      if (Math.abs(target - current) < 0.4) { current = target; animating = false; }
      lastSet = current;
      window.scrollTo(0, current);
    }
    const y = smooth && animating ? current : window.scrollY;
    vel += ((y - prevY) - vel) * 0.2; prevY = y;
    const vh = window.innerHeight;
    if (pin) updatePin(y);
    if (loaded && (!hero || y < hero.offsetHeight)) marquees.forEach((m) => m.update(dt, clamp(vel, -40, 40)));
    if (contact) {
      const k = clamp((vh - (contactTop - y)) / (vh * 0.85));
      contact.style.transform = `scale(${0.93 + 0.07 * k})`;
    }
    if (useCursor) {
      cx += (mx - cx) * lerpF(0.22, dt); cy += (my - cy) * lerpF(0.22, dt);
      cursor.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    }
    if (usePreview && preview.classList.contains('is-on')) {
      const ox = px - pcx;
      pcx += ox * lerpF(0.16, dt); pcy += (py - pcy) * lerpF(0.16, dt);
      preview.style.transform = `translate3d(${pcx + 28}px,${pcy - 110}px,0) rotate(${clamp(ox * 0.06, -8, 8)}deg)`;
    }
    requestAnimationFrame(frame);
  };

  const measureAll = () => {
    measurePin();
    marquees.forEach((m) => m.measure());
    measureContact();
    placeInd();
    if (pin) updatePin(window.scrollY);
  };
  measureAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
  window.addEventListener('load', measureAll);
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(measureAll, 150); });
  if (!reduce) requestAnimationFrame(frame);

  /* ---------- Phone dock: show after the first screen, mark the section in view ---------- */
  const dock = document.querySelector('.dock');
  if (dock) {
    const onScroll = () => {
      const past = window.scrollY > (top ? top.offsetHeight * 0.6 : 400);
      const nearEnd = window.innerHeight + window.scrollY > document.body.scrollHeight - 40;
      dock.classList.toggle('is-on', past && !nearEnd);
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if ('IntersectionObserver' in window) {
      const links = dock.querySelectorAll('.dock__link');
      const watch = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) links.forEach((l) => l.classList.toggle('is-here', l.getAttribute('href') === '#' + en.target.id));
        });
      }, { rootMargin: '-45% 0px -45% 0px' });
      ['work', 'about', 'recognition', 'contact'].forEach((id) => { const el = document.getElementById(id); if (el) watch.observe(el); });
    }
  }
})();
