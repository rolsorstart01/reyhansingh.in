/* Reyhan Singh — 2026 edition */
(() => {
  const doc = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Split headings into words for the reveal
  document.querySelectorAll('.split').forEach((el) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'SUP') {
          walk(child);
        }
      });
    };
    walk(el);
  });

  // Stagger strip cards
  document.querySelectorAll('.strip').forEach((s) => [...s.children].forEach((c, i) => c.style.setProperty('--i', i)));

  // Loader: count to 100, once per visit
  const loader = document.querySelector('.loader');
  const count = document.querySelector('.loader__count');
  const bar = document.querySelector('.loader__bar span');
  const reveal = () => {
    doc.classList.add('is-loaded');
    document.querySelectorAll('.top .split').forEach((el) => el.classList.add('is-in'));
  };
  const seen = sessionStorage.getItem('rs-seen');
  if (reduce || seen || !loader) {
    reveal();
  } else {
    sessionStorage.setItem('rs-seen', '1');
    const start = performance.now();
    const dur = 1100;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      count.textContent = Math.round(e * 100);
      bar.style.width = e * 100 + '%';
      if (p < 1) requestAnimationFrame(tick); else setTimeout(reveal, 150);
    };
    requestAnimationFrame(tick);
  }

  // Reveal headings further down on scroll
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { threshold: 0.2 }) : null;
  document.querySelectorAll('main .split').forEach((el) => (io ? io.observe(el) : el.classList.add('is-in')));

  // Live IST clock
  const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
  const clocks = document.querySelectorAll('.clock');
  const setTime = () => { const t = fmt.format(new Date()); clocks.forEach((c) => (c.textContent = t)); };
  setTime(); setInterval(setTime, 15000);
  document.querySelectorAll('.year').forEach((y) => (y.textContent = new Date().getFullYear()));

  // Work / Recognition toggle
  const tabs = document.querySelectorAll('.toggle__btn');
  tabs.forEach((tab) => tab.addEventListener('click', () => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on);
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }));

  // Strips: let a mouse wheel and click-and-drag move them sideways
  document.querySelectorAll('.strip').forEach((strip) => {
    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = strip.scrollWidth - strip.clientWidth;
      if (max <= 0) return;
      if ((e.deltaY < 0 && strip.scrollLeft <= 0) || (e.deltaY > 0 && strip.scrollLeft >= max - 1)) return;
      e.preventDefault();
      strip.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    }, { passive: false });
    let down = false, startX = 0, startLeft = 0, moved = false;
    strip.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startLeft = strip.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5) { moved = true; strip.classList.add('is-dragging'); }
      if (moved) strip.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', () => { down = false; strip.classList.remove('is-dragging'); });
    strip.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    strip.addEventListener('dragstart', (e) => e.preventDefault());
  });

  // Cursor-follow preview on the work index (mouse only)
  const preview = document.querySelector('.preview');
  if (preview && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
    const img = preview.querySelector('img');
    let x = 0, y = 0, cx = 0, cy = 0, raf = null;
    const loop = () => {
      cx += (x - cx) * 0.18; cy += (y - cy) * 0.18;
      preview.style.transform = `translate(${cx + 24}px, ${cy - 100}px) scale(${preview.classList.contains('is-on') ? 1 : 0.85})`;
      raf = requestAnimationFrame(loop);
    };
    document.querySelectorAll('.row__link[data-img]').forEach((link) => {
      link.addEventListener('mouseenter', (e) => {
        img.src = link.dataset.img; x = cx = e.clientX; y = cy = e.clientY;
        preview.classList.add('is-on'); if (!raf) loop();
      });
      link.addEventListener('mousemove', (e) => { x = e.clientX; y = e.clientY; });
      link.addEventListener('mouseleave', () => {
        preview.classList.remove('is-on');
        setTimeout(() => { if (!preview.classList.contains('is-on')) { cancelAnimationFrame(raf); raf = null; } }, 400);
      });
    });
  }
  // Phone dock: show after the first screen, mark the section in view
  const dock = document.querySelector('.dock');
  if (dock) {
    const top = document.querySelector('.top');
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
