// Turns the cards of a swipe page into a carousel. The cards are already in the
// HTML and scroll sideways on their own; this adds progress bars, arrows, mouse
// drag, arrow keys, "copy" on code blocks, and the cover/takeaway buttons.
(() => {
  const page = document.getElementById('deck');
  if (!page) return;
  const deck = page.querySelector('.deck');
  const stage = page.querySelector('.stage');
  const slides = [...deck.querySelectorAll(':scope > .slide')];
  if (slides.length < 2) return;

  const last = slides.length - 1;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const pad = n => String(n).padStart(2, '0');
  const make = (tag, props = {}, html = '') => {
    const el = Object.assign(document.createElement(tag), props);
    if (html) el.innerHTML = html;
    return el;
  };

  const status = make('div', { className: 'sr-only' });
  status.setAttribute('aria-live', 'polite');
  const row = make('div', { className: 'progress-row' });
  const progress = make('div', { className: 'progress' });
  const counter = make('span', { className: 'counter', ariaHidden: 'true' });
  const prev = make('button', { className: 'arrow arrow--prev', type: 'button', ariaLabel: 'Previous card' }, '&lsaquo;');
  const next = make('button', { className: 'arrow arrow--next', type: 'button', ariaLabel: 'Next card' }, '&rsaquo;');
  row.append(progress, counter);
  stage.before(row);
  stage.append(prev, next);
  stage.after(status);

  async function copy(button, text) {
    button.dataset.label ||= button.textContent;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
    button.textContent = status.textContent = ok ? 'copied' : 'copy blocked';
    clearTimeout(button.timer);
    button.timer = setTimeout(() => { button.textContent = button.dataset.label; }, 1500);
  }

  page.querySelectorAll('.slide pre').forEach(pre => {
    const button = make('button', { className: 'copy-code', type: 'button', textContent: '$ copy' });
    button.addEventListener('click', () => copy(button, pre.innerText));
    (pre.closest('.highlighter-rouge') || pre).after(button);
  });

  const bars = slides.map((_, i) => {
    const bar = make('button', { type: 'button', ariaLabel: `Go to card ${i + 1}` }, '<span><i></i></span>');
    bar.addEventListener('click', () => go(i));
    progress.append(bar);
    return bar;
  });

  let index = 0;   // card nearest the viewport
  let target = 0;  // card we are heading to, so quick key presses add up
  let settleTimer;
  let drag = null;

  const stride = () => slides[1].offsetLeft - slides[0].offsetLeft;
  function go(i) {
    target = clamp(i, 0, last);
    deck.scrollTo({ left: target * stride(), behavior: calm.matches ? 'auto' : 'smooth' });
  }

  // Bars fill in step with the finger, not after it
  function paint() {
    const position = deck.scrollLeft / stride();
    index = clamp(Math.round(position), 0, last);
    bars.forEach((bar, i) => {
      bar.style.setProperty('--fill', clamp(position - i + 1, 0, 1).toFixed(3));
      bar.toggleAttribute('aria-current', i === index);
    });
    counter.textContent = `${pad(index + 1)}/${pad(slides.length)}`;
    for (const [button, off] of [[prev, index === 0], [next, index === last]]) {
      if (off && document.activeElement === button) deck.focus({ preventScroll: true });
      button.disabled = off;
    }
  }
  function settle() {
    if (drag) return;
    deck.classList.remove('is-dragging');
    target = index;
    status.textContent = `Card ${index + 1} of ${slides.length}`;
  }
  deck.addEventListener('scroll', () => {
    paint();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 140);
  }, { passive: true });

  prev.addEventListener('click', () => go(target - 1));
  next.addEventListener('click', () => go(target + 1));
  page.addEventListener('click', e => {
    const button = e.target.closest('[data-go], [data-copy-link]');
    if (!button) return;
    if (button.dataset.go === 'next') go(target + 1);
    else if (button.dataset.go === 'first') { go(0); deck.focus({ preventScroll: true }); }
    else copy(button, button.dataset.copyLink || location.href.split('#')[0]);
  });

  // Touch and trackpads scroll natively. A mouse needs drag support.
  deck.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button, a, pre')) return;
    drag = { x: e.clientX, left: deck.scrollLeft, from: index, lastX: e.clientX, lastT: e.timeStamp, speed: 0, moved: false };
  });
  deck.addEventListener('mousedown', e => {
    if (!drag) return;
    e.preventDefault();  // no text selection while dragging
    deck.focus({ preventScroll: true });
  });
  deck.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 5) return;
      drag.moved = true;
      deck.setPointerCapture(e.pointerId);
      deck.classList.add('is-dragging');  // turns snapping off
    }
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.speed = (e.clientX - drag.lastX) / dt;
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    deck.scrollLeft = drag.left - dx;
  });
  const endDrag = e => {
    if (!drag) return;
    const { moved, x, from, speed, lastT } = drag;
    drag = null;
    if (!moved) return;
    const dx = e.clientX - x;
    const flick = e.timeStamp - lastT < 80 && Math.abs(speed) > 0.4 && Math.sign(speed) === Math.sign(dx);
    const far = Math.abs(dx) > deck.clientWidth * 0.25;
    go(flick || far ? from - Math.sign(dx) : from);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 140);
  };
  deck.addEventListener('pointerup', endDrag);
  deck.addEventListener('pointercancel', endDrag);
  window.addEventListener('pointerup', endDrag);

  document.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    go(target + (e.key === 'ArrowRight' ? 1 : -1));
  });

  // Stay on the same card when the window resizes or the phone rotates
  let width = 0;
  new ResizeObserver(() => {
    if (width && width !== deck.clientWidth) deck.scrollTo({ left: target * stride(), behavior: 'instant' });
    width = deck.clientWidth;
    paint();
  }).observe(deck);

  page.classList.add('is-ready');
  paint();
})();
