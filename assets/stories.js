// The homepage story player. Every swipe's cards sit in one sideways track, newest
// swipe first, so the last card of one swipe leads straight into the next one's
// cover, like stories. This adds: progress segments for the swipe on screen, tap
// zones (left third back, the rest forward), arrows and arrow keys, the tray of
// rings that jumps between swipes and remembers which ones you have finished, and
// list rows that play a swipe here instead of opening its page.
(() => {
  const player = document.getElementById('player');
  if (!player) return;
  const track = player.querySelector('.story-track');
  const slides = [...track.querySelectorAll(':scope > .slide')];
  if (!slides.length) return;

  const last = slides.length - 1;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const make = (tag, props = {}, html = '') => {
    const el = Object.assign(document.createElement(tag), props);
    if (html) el.innerHTML = html;
    return el;
  };

  // Where each swipe starts in the track, and how many cards it has
  const decks = [];
  slides.forEach((slide, i) => {
    const slug = slide.dataset.deck;
    if (!decks.length || decks[decks.length - 1].slug !== slug) decks.push({ slug, start: i, count: 0 });
    decks[decks.length - 1].count++;
  });
  const deckAt = i => decks.findLast(d => d.start <= i);
  const rings = new Map([...document.querySelectorAll('.ring[data-deck]')].map(r => [r.dataset.deck, r]));
  const tray = document.getElementById('tray');

  // Swipes you have read to the end, so their rings go grey
  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem('swipes-seen') || '[]')); } catch (e) {}
  const markSeen = slug => {
    if (seen.has(slug)) return;
    seen.add(slug);
    rings.get(slug)?.classList.add('is-seen');
    try { localStorage.setItem('swipes-seen', JSON.stringify([...seen])); } catch (e) {}
  };
  seen.forEach(slug => rings.get(slug)?.classList.add('is-seen'));

  // Chrome laid over the top of the card, plus arrows and a live region
  const bar = make('div', { className: 'story-bar' });
  const segs = make('div', { className: 'segs', ariaHidden: 'true' });
  const meta = make('div', { className: 'story-meta' });
  const metaText = make('span', { ariaHidden: 'true' });
  const open = make('a', { className: 'story-open', textContent: 'open ↗' });
  meta.append(metaText, open);
  bar.append(segs, meta);
  const prev = make('button', { className: 'arrow arrow--prev', type: 'button', ariaLabel: 'Previous card' }, '&lsaquo;');
  const next = make('button', { className: 'arrow arrow--next', type: 'button', ariaLabel: 'Next card' }, '&rsaquo;');
  const status = make('div', { className: 'sr-only' });
  status.setAttribute('aria-live', 'polite');
  player.append(bar, prev, next, status);

  async function copy(button, text) {
    button.dataset.label ||= button.textContent;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
    button.textContent = status.textContent = ok ? 'copied' : 'copy blocked';
    clearTimeout(button.timer);
    button.timer = setTimeout(() => { button.textContent = button.dataset.label; }, 1500);
  }
  track.querySelectorAll('pre').forEach(pre => {
    const button = make('button', { className: 'copy-code', type: 'button', textContent: '$ copy' });
    button.addEventListener('click', () => copy(button, pre.innerText));
    (pre.closest('.highlighter-rouge') || pre).after(button);
  });

  let index = 0;
  let target = 0;
  let current = null;
  let settleTimer;
  let drag = null;
  let dragged = false;  // a mouse drag just ended, so its click is not a tap

  const stride = () => (slides[1] ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth);
  function go(i, instant) {
    const to = clamp(i, 0, last);
    const far = Math.abs(to - index) > 1;
    target = to;
    track.scrollTo({ left: to * stride(), behavior: instant || far || calm.matches ? 'instant' : 'smooth' });
  }
  const goDeck = slug => {
    const d = decks.find(x => x.slug === slug);
    if (d) go(d.start, true);
  };

  function showDeck(d) {
    current = d;
    segs.replaceChildren(...Array.from({ length: d.count }, () => make('span', {}, '<i></i>')));
    const ring = rings.get(d.slug);
    metaText.textContent = ring?.dataset.meta || '';
    open.href = ring?.href || '#';
    open.setAttribute('aria-label', `Open “${ring?.querySelector('.ring-title')?.textContent || 'this swipe'}” on its own page`);
    rings.forEach((r, slug) => r.toggleAttribute('aria-current', slug === d.slug));
    if (ring && tray) {
      const li = ring.parentElement;
      const left = li.offsetLeft - (tray.clientWidth - li.offsetWidth) / 2;
      tray.scrollTo({ left, behavior: calm.matches ? 'instant' : 'smooth' });
    }
  }

  // Segments fill in step with the finger
  function paint() {
    const position = track.scrollLeft / stride();
    index = clamp(Math.round(position), 0, last);
    const d = deckAt(index);
    if (d !== current) showDeck(d);
    [...segs.children].forEach((seg, k) => {
      seg.style.setProperty('--fill', clamp(position - (d.start + k) + 1, 0, 1).toFixed(3));
    });
    if (index === d.start + d.count - 1) markSeen(d.slug);
    for (const [button, off] of [[prev, index === 0], [next, index === last]]) {
      if (off && document.activeElement === button) track.focus({ preventScroll: true });
      button.disabled = off;
    }
  }
  function settle() {
    if (drag) return;
    track.classList.remove('is-dragging');
    target = index;
    const d = deckAt(index);
    status.textContent = slides[index].getAttribute('aria-label') || `Card ${index - d.start + 1} of ${d.count}`;
  }
  track.addEventListener('scroll', () => {
    paint();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 140);
  }, { passive: true });

  prev.addEventListener('click', () => go(target - 1));
  next.addEventListener('click', () => go(target + 1));

  // Tap zones, like stories: left third goes back, the rest goes forward.
  // Links, buttons, code and selected text are left alone.
  track.addEventListener('click', e => {
    const button = e.target.closest('[data-go], [data-copy-link]');
    if (button) {
      if (button.dataset.go === 'next') go(target + 1);
      else if ('copyLink' in button.dataset) copy(button, button.dataset.copyLink);
      return;
    }
    if (dragged) { dragged = false; return; }
    if (e.target.closest('a, button, pre, code, input, textarea')) return;
    if (String(getSelection?.() || '').length) return;
    const box = track.getBoundingClientRect();
    go(target + (e.clientX - box.left < box.width * 0.3 ? -1 : 1));
  });

  // Touch and trackpads scroll natively. A mouse needs drag support.
  track.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button, a, pre')) return;
    drag = { x: e.clientX, left: track.scrollLeft, from: index, lastX: e.clientX, lastT: e.timeStamp, speed: 0, moved: false };
    dragged = false;
  });
  track.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < 5) return;
      drag.moved = true;
      track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');  // turns snapping off
      getSelection?.()?.removeAllRanges();
    }
    e.preventDefault();
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.speed = (e.clientX - drag.lastX) / dt;
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    track.scrollLeft = drag.left - dx;
  });
  const endDrag = e => {
    if (!drag) return;
    const { moved, x, from, speed, lastT } = drag;
    drag = null;
    if (!moved) return;
    dragged = true;
    setTimeout(() => { dragged = false; }, 0);  // the click, if any, fires before this
    const dx = e.clientX - x;
    const flick = e.timeStamp - lastT < 80 && Math.abs(speed) > 0.4 && Math.sign(speed) === Math.sign(dx);
    const far = Math.abs(dx) > track.clientWidth * 0.25;
    index = from;
    go(flick || far ? from - Math.sign(dx) : from);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 140);
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);
  window.addEventListener('pointerup', endDrag);

  // Rings and list rows play the swipe here instead of opening its page
  const swipes = document.getElementById('swipes');
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-deck]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!decks.some(d => d.slug === link.dataset.deck)) return;  // older than the player holds: open its page
    e.preventDefault();
    goDeck(link.dataset.deck);
    if (!link.closest('#swipes')) swipes.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    track.focus({ preventScroll: true });
  });

  // Arrow keys work while the player is on screen
  let onScreen = false;
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }, { threshold: 0.5 }).observe(track);
  document.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (!onScreen && !player.contains(document.activeElement)) return;
    e.preventDefault();
    go(target + (e.key === 'ArrowRight' ? 1 : -1));
  });

  // Stay on the same card when the window resizes or the phone rotates
  let width = 0;
  new ResizeObserver(() => {
    if (width && width !== track.clientWidth) track.scrollTo({ left: target * stride(), behavior: 'instant' });
    width = track.clientWidth;
    paint();
  }).observe(track);

  // /#tokens-not-words opens that swipe
  const fromHash = decodeURIComponent(location.hash.slice(1));
  if (decks.some(d => d.slug === fromHash)) {
    goDeck(fromHash);
    swipes.scrollIntoView({ block: 'start' });
  }

  player.classList.add('is-ready');
  paint();
})();
