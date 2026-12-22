/* Interactive streaming text & waiting motion specimens for CatPaw Design System. */
(() => {
  const host = document.getElementById('conversation-motion-host');
  if (!host) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const graphemeSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('zh', { granularity: 'grapheme' })
    : null;

  const SAMPLE_TEXT = '三里屯客群偏年轻，但五百米内同业态竞争非常密集，盲目跟进低价套餐很难跑出复购。建议先收窄首店定位，避开正面价格战，再结合周末与晚间客流时段安排体验活动，用稳定口碑带动自然转化。';

  const EFFECTS = [
    { id: 'demo-ink-rise', name: 'Demo 实际效果（逐字上浮）' },
    { id: 'soft-edge', name: '软边' },
    { id: 'blur-in', name: '模糊淡入' },
    { id: 'rise', name: '上浮' }
  ];

  const state = {
    paused: false,
    visible: true
  };

  // --- Tokenization ---
  function splitGraphemes(text) {
    if (graphemeSegmenter) {
      return Array.from(graphemeSegmenter.segment(text), s => s.segment);
    }
    return Array.from(text);
  }

  function tokenize(text) {
    const chars = splitGraphemes(text);
    return chars.map((ch, idx) => ({ text: ch, start: idx, end: idx + 1 }));
  }

  // --- Buffered Streaming Rhythm Simulator ---
  // Models LLM chunks entering a buffer, released smoothly ~0.4s behind at ~110 chars/s,
  // speeding up slightly on bursts, and draining in ~0.3s after stream end.
  function createRhythmSim(totalChars) {
    const BASE_CPS = 110;
    const TARGET_LAG = 0.4; // seconds
    const DRAIN_TIME = 0.3; // seconds
    const HOLD_TIME = 2.2;  // seconds before auto-loop

    // Pre-generate deterministic bursty LLM arrival schedule
    const arrivals = [];
    let t = 0;
    let arrived = 0;
    let seed = 17;
    while (arrived < totalChars) {
      seed = (seed * 16807) % 2147483647;
      const r1 = (seed % 1000) / 1000;
      seed = (seed * 16807) % 2147483647;
      const r2 = (seed % 1000) / 1000;
      // Occasional larger burst to demonstrate buffer smoothing
      const chunk = r1 > 0.78 ? Math.floor(14 + r2 * 18) : Math.floor(3 + r2 * 7);
      const gap = 0.045 + r2 * 0.065;
      t += gap;
      arrived = Math.min(totalChars, arrived + chunk);
      arrivals.push({ time: t, count: arrived });
    }
    const streamEnd = t;

    let elapsed = 0;
    let released = 0;
    let holdElapsed = 0;

    return {
      reset() {
        elapsed = 0;
        released = 0;
        holdElapsed = 0;
      },
      step(dt) {
        if (released >= totalChars) {
          holdElapsed += dt;
          if (holdElapsed >= HOLD_TIME) {
            this.reset();
            return { released: 0, done: false, restarted: true };
          }
          return { released: totalChars, done: true, restarted: false };
        }

        elapsed += dt;
        // How many chars have arrived from the simulated model by `elapsed`
        let available = 0;
        for (let i = 0; i < arrivals.length; i++) {
          if (arrivals[i].time <= elapsed) available = arrivals[i].count;
          else break;
        }

        const streamDone = elapsed >= streamEnd;
        const backlog = Math.max(0, available - released);

        if (streamDone) {
          // Drain remaining buffer smoothly within ~0.3s
          const drainRate = Math.max(BASE_CPS, (totalChars - released) / Math.max(0.08, DRAIN_TIME - Math.max(0, elapsed - streamEnd) * 0.5));
          released = Math.min(totalChars, released + drainRate * dt);
        } else {
          // Stay ~0.4s behind arrived content, accelerating gently if backlog grows
          const targetBehind = BASE_CPS * TARGET_LAG;
          if (backlog > 0) {
            const excess = Math.max(0, backlog - targetBehind);
            const speed = BASE_CPS + excess * 1.4;
            const maxRelease = Math.max(0, available - Math.min(available, targetBehind * 0.35));
            released = Math.min(available, Math.max(released, Math.min(maxRelease, released + speed * dt)));
            if (elapsed > TARGET_LAG && released < available) {
              released = Math.min(available, released + speed * dt * 0.65);
            }
          }
        }

        return { released, done: released >= totalChars, restarted: false };
      }
    };
  }

  // --- Color Helpers for Soft Edge ---
  function getInkRgb() {
    const style = getComputedStyle(document.documentElement);
    const dark = document.documentElement.dataset.theme === 'dark';
    if (dark) return [242, 243, 245];
    const ink = style.getPropertyValue('--ink').trim();
    if (ink.startsWith('#') && (ink.length === 7 || ink.length === 4)) {
      if (ink.length === 4) {
        return [parseInt(ink[1] + ink[1], 16), parseInt(ink[2] + ink[2], 16), parseInt(ink[3] + ink[3], 16)];
      }
      return [parseInt(ink.slice(1, 3), 16), parseInt(ink.slice(3, 5), 16), parseInt(ink.slice(5, 7), 16)];
    }
    return [23, 25, 28];
  }

  function hslToRgb(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (hue < 60) [r, g, b] = [c, x, 0];
    else if (hue < 120) [r, g, b] = [x, c, 0];
    else if (hue < 180) [r, g, b] = [0, c, x];
    else if (hue < 240) [r, g, b] = [0, x, c];
    else if (hue < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // --- Effect Renderers ---
  function createSoftEdgeController(stageEl, getText, getGranularity) {
    const WIDTH = 18;
    const TINT = 0.85;
    const HUE_SPAN = 140; // coral (~368/8) -> purple (~295) -> blue (~228)

    let chars = [];
    let units = [];
    let spans = [];
    let sim = null;
    let head = 0;

    function build() {
      const text = getText();
      chars = splitGraphemes(text);
      units = tokenize(text, getGranularity());
      sim = createRhythmSim(chars.length);
      head = 0;

      const p = document.createElement('p');
      p.className = 'cm-stream-text';
      spans = chars.map(ch => {
        const s = document.createElement('span');
        s.className = 'cm-se-char';
        s.textContent = ch;
        s.style.opacity = reduced.matches ? '1' : '0';
        p.append(s);
        return s;
      });
      stageEl.replaceChildren(p);
    }

    function paint(revealChars) {
      const ink = getInkRgb();
      const dark = document.documentElement.dataset.theme === 'dark';
      const lightness = dark ? 0.68 : 0.54;

      // Snap reveal head to completed unit boundaries for word/phrase granularity
      let visibleLimit = revealChars;
      const gran = getGranularity();
      if (gran !== 'char') {
        let snapped = 0;
        for (const u of units) {
          if (u.end <= revealChars) snapped = u.end;
          else break;
        }
        visibleLimit = snapped;
      }

      // Smoothly advance visual head for liquid gradient edge
      head += (visibleLimit - head) * 0.28;
      if (visibleLimit === 0) head = 0;
      if (visibleLimit >= chars.length && Math.abs(head - (chars.length + WIDTH)) < 0.2) {
        head = chars.length + WIDTH;
      }

      const activeHead = visibleLimit >= chars.length ? head + 0.35 : head;

      for (let i = 0; i < spans.length; i++) {
        const s = spans[i];
        const dist = activeHead - i;
        if (dist <= 0) {
          s.style.opacity = '0';
          continue;
        }
        if (dist >= WIDTH) {
          s.style.opacity = '1';
          s.style.color = '';
          continue;
        }
        // d goes 0 (very tip, coral) -> 1 (settled edge, blue -> ink)
        const d = dist / WIDTH;
        // Hue sweeps 140 deg: tip = 368 (coral) -> middle = 298 (purple) -> settled = 228 (blue)
        const hue = 368 - d * HUE_SPAN;
        const [cr, cg, cb] = hslToRgb(hue, 0.72, lightness);
        // Tint fades smoothly back to ink as d -> 1
        const colorMix = Math.pow(1 - d, 0.75) * TINT;
        const r = Math.round(lerp(ink[0], cr, colorMix));
        const g = Math.round(lerp(ink[1], cg, colorMix));
        const b = Math.round(lerp(ink[2], cb, colorMix));
        const alpha = Math.min(1, Math.pow(d, 0.65) * 1.18);
        s.style.color = `rgb(${r} ${g} ${b})`;
        s.style.opacity = alpha.toFixed(3);
      }
    }

    build();
    return {
      rebuild: build,
      replay() {
        build();
      },
      tick(dt) {
        if (reduced.matches) {
          for (const s of spans) { s.style.opacity = '1'; s.style.color = ''; }
          return;
        }
        const res = sim.step(dt);
        if (res.restarted) head = 0;
        paint(res.done ? chars.length + WIDTH : res.released);
      }
    };
  }

  function createUnitEntranceController(stageEl, getText, getGranularity, mode) {
    // mode: 'blur-in' | 'rise'
    let chars = [];
    let units = [];
    let sim = null;
    let pEl = null;
    let emitted = 0;

    function build() {
      const text = getText();
      chars = splitGraphemes(text);
      units = tokenize(text, getGranularity());
      sim = createRhythmSim(chars.length);
      emitted = 0;
      pEl = document.createElement('p');
      pEl.className = 'cm-stream-text';
      if (reduced.matches) pEl.textContent = text;
      stageEl.replaceChildren(pEl);
    }

    function appendUnit(unitText) {
      if (mode === 'blur-in') {
        const span = document.createElement('span');
        span.className = 'cm-blur-unit';
        span.textContent = unitText;
        pEl.append(span);
        return;
      }

      // Rise: wrap words/chars inside the arriving phrase as inline-block pieces
      // so the entire phrase rises 2px simultaneously while preserving natural line wrapping.
      const pieces = unitText.match(/\S+|\s+/g) || [unitText];
      const frag = document.createDocumentFragment();
      for (const piece of pieces) {
        if (/^\s+$/.test(piece)) {
          frag.append(piece);
        } else {
          const span = document.createElement('span');
          span.className = 'cm-rise-block';
          span.textContent = piece;
          frag.append(span);
        }
      }
      pEl.append(frag);
    }

    build();
    return {
      rebuild: build,
      replay: build,
      tick(dt) {
        if (reduced.matches) return;
        const res = sim.step(dt);
        if (res.restarted) {
          emitted = 0;
          pEl.replaceChildren();
        }
        while (emitted < units.length && units[emitted].end <= res.released) {
          appendUnit(units[emitted].text);
          emitted++;
        }
        if (res.done && emitted < units.length) {
          while (emitted < units.length) {
            appendUnit(units[emitted].text);
            emitted++;
          }
        }
      }
    };
  }

  // Exact replay of the live demo's sanlitun-motion.js (22ms beat, 115ms translateY(3px) rise).
  function createDemoInkRiseController(stageEl, getText) {
    const BEAT = 0.022;
    const HOLD = 1.6;
    let units = [];
    let pEl = null;
    let emitted = 0;
    let acc = 0;
    let hold = 0;

    function build() {
      const text = getText();
      units = splitGraphemes(text);
      emitted = 0;
      acc = 0;
      hold = 0;
      pEl = document.createElement('p');
      pEl.className = 'cm-stream-text';
      if (reduced.matches) pEl.textContent = text;
      stageEl.replaceChildren(pEl);
    }

    build();
    return {
      rebuild: build,
      replay: build,
      tick(dt) {
        if (reduced.matches) return;
        if (emitted >= units.length) {
          hold += dt;
          if (hold >= HOLD) {
            emitted = 0;
            acc = 0;
            hold = 0;
            pEl.replaceChildren();
          }
          return;
        }
        acc += dt;
        while (acc >= BEAT && emitted < units.length) {
          acc -= BEAT;
          const ch = units[emitted++];
          if (/^\s+$/.test(ch)) {
            pEl.append(ch);
          } else {
            const span = document.createElement('span');
            span.className = 'cm-demo-ink';
            span.textContent = ch;
            pEl.append(span);
          }
        }
      }
    };
  }

  // --- Build DOM ---
  const LETTERS = ['A', 'B', 'C', 'D'];
  function renderShell() {
    host.innerHTML = EFFECTS.map((eff, idx) => `
      <section class="comparison" data-effect="${eff.id}">
        <div class="conversation">
          <div class="cm-stage" data-stage="${eff.id}"></div>
        </div>
        <h2 class="case-caption">${LETTERS[idx]} · ${eff.name}</h2>
      </section>
    `).join('');
  }

  renderShell();

  const controllers = new Map();

  function effectiveGranularity() {
    return 'char';
  }

  for (const eff of EFFECTS) {
    const stageEl = host.querySelector(`[data-stage="${eff.id}"]`);
    const getText = () => SAMPLE_TEXT;
    const getGran = () => effectiveGranularity(eff);
    let ctrl;
    if (eff.id === 'demo-ink-rise') ctrl = createDemoInkRiseController(stageEl, getText);
    else if (eff.id === 'soft-edge') ctrl = createSoftEdgeController(stageEl, getText, getGran);
    else ctrl = createUnitEntranceController(stageEl, getText, getGran, eff.id);
    controllers.set(eff.id, ctrl);
  }

  function rebuildAll() {
    for (const ctrl of controllers.values()) ctrl.rebuild();
  }

  const pauseBtn = document.querySelector('[data-cm-action="toggle-pause"]');
  const replayAllBtn = document.querySelector('[data-cm-action="replay-all"]');

  function syncPauseButton() {
    host.classList.toggle('cm-paused', state.paused);
    if (pauseBtn) pauseBtn.textContent = state.paused ? '继续' : '暂停';
  }

  pauseBtn?.addEventListener('click', () => {
    state.paused = !state.paused;
    syncPauseButton();
  });

  replayAllBtn?.addEventListener('click', () => {
    if (state.paused) {
      state.paused = false;
      syncPauseButton();
    }
    rebuildAll();
  });

  // Pause animation loop when offscreen or hidden in another catalog tab
  const observer = new IntersectionObserver(([entry]) => {
    state.visible = entry.isIntersecting;
  }, { threshold: 0.01 });
  observer.observe(host);

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    if (!state.paused && state.visible && host.getClientRects().length > 0 && !document.hidden) {
      for (const ctrl of controllers.values()) ctrl.tick(dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  document.querySelector('main')?.addEventListener('catalogchange', () => {
    if (host.getClientRects().length > 0) {
      lastTime = performance.now();
    }
  });
})();
