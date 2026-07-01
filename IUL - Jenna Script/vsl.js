/* ============================================================
   IUL VSL transport — auto-advance with manual override
   ============================================================ */
(function () {
  const deck = document.querySelector('deck-stage');
  if (!deck) return;

  const NS = 'iul_vsl::' + (location.pathname.split('/').pop() || 'deck');
  const LS_SLIDE = NS + '::slide';
  const LS_PLAY  = NS + '::playing';

  // Build transport chrome
  const prog = document.createElement('div');
  prog.id = 'vsl-progress';
  document.body.appendChild(prog);

  const bar = document.createElement('div');
  bar.id = 'vsl-bar';
  bar.innerHTML = `
    <button id="vsl-play" aria-label="Play / pause"></button>
    <button id="vsl-restart" aria-label="Restart"><svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg></button>
    <span class="lbl"><b id="vsl-idx">1</b> / <span id="vsl-tot">1</span></span>`;
  document.body.appendChild(bar);

  const PLAY_ICON  = '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>';
  const PAUSE_ICON = '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';

  const playBtn = bar.querySelector('#vsl-play');
  const idxEl = bar.querySelector('#vsl-idx');
  const totEl = bar.querySelector('#vsl-tot');

  let slides = [];
  let playing = localStorage.getItem(LS_PLAY) !== '0'; // default: playing (VSL)
  let timer = null, raf = null, segStart = 0, segDur = 0;

  function setIcon() { playBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON; }

  function durFor(i) {
    const s = slides[i];
    const d = s && parseInt(s.getAttribute('data-dur'), 10);
    return (d && d > 0) ? d : 7000;
  }

  function clearTimers() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  }

  function tickProgress() {
    const elapsed = performance.now() - segStart;
    const pct = Math.min(100, (elapsed / segDur) * 100);
    prog.style.width = pct + '%';
    if (pct < 100 && playing) raf = requestAnimationFrame(tickProgress);
  }

  function startSegment(i) {
    clearTimers();
    const last = i >= slides.length - 1;
    segDur = durFor(i);
    segStart = performance.now();
    prog.style.width = '0%';
    if (!playing) return;
    if (last) {            // reached the end — stop
      setPlaying(false);
      prog.style.width = '100%';
      return;
    }
    raf = requestAnimationFrame(tickProgress);
    timer = setTimeout(() => { deck.goTo(currentIndex() + 1); }, segDur);
  }

  function currentIndex() {
    const idx = slides.findIndex(s => s.hasAttribute('data-deck-active'));
    return idx < 0 ? 0 : idx;
  }

  function setPlaying(v) {
    playing = v;
    localStorage.setItem(LS_PLAY, v ? '1' : '0');
    setIcon();
    if (v) startSegment(currentIndex());
    else clearTimers();
  }

  playBtn.addEventListener('click', () => setPlaying(!playing));
  bar.querySelector('#vsl-restart').addEventListener('click', () => {
    deck.goTo(0);
    setPlaying(true);
  });

  let animTimer = null;
  function replayEntrance(slide) {
    if (!slide) return;
    slides.forEach(s => s.removeAttribute('data-anim-in'));
    // force reflow so re-adding the attribute restarts the keyframes
    void slide.offsetWidth;
    slide.setAttribute('data-anim-in', '');
    if (animTimer) clearTimeout(animTimer);
    // strip the attribute once entrances finish so the resting (visible)
    // state is what any screenshot / print / PPTX capture reads
    animTimer = setTimeout(() => slide.removeAttribute('data-anim-in'), 3200);
  }

  deck.addEventListener('slidechange', (e) => {
    const i = e.detail.index;
    idxEl.textContent = i + 1;
    localStorage.setItem(LS_SLIDE, i);
    replayEntrance(e.detail.slide || slides[i]);
    startSegment(i);
  });

  // init once slides exist
  function init() {
    slides = Array.from(deck.querySelectorAll(':scope > section'));
    if (!slides.length) { requestAnimationFrame(init); return; }
    totEl.textContent = slides.length;
    setIcon();
    // restore last position
    const saved = parseInt(localStorage.getItem(LS_SLIDE), 10);
    if (saved > 0 && saved < slides.length) {
      requestAnimationFrame(() => deck.goTo(saved));
    } else {
      replayEntrance(slides[0]);
      startSegment(0);
    }
  }

  if (deck.querySelector(':scope > section')) init();
  else requestAnimationFrame(init);
})();
