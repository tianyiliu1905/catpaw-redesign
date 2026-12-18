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
    {
      id: 'soft-edge',
      name: '软边',
      defaultGranularity: 'char',
      tag: '长文 · 总结 · 翻译',
      foot: '前端彩色渐变从珊瑚、紫过渡到蓝再回到正文色；默认渐变宽 18 个字符，着色 85%，色相跨度 140°。'
    },
    {
      id: 'blur-in',
      name: '模糊淡入',
      defaultGranularity: 'word',
      tag: '默认 · 日常对话',
      foot: '在落点处由模糊变清晰并淡入，400 毫秒内完成，模糊在前 60% 时间里先消失；安静的通用默认效果。'
    },
    {
      id: 'rise',
      name: '上浮',
      defaultGranularity: 'phrase',
      tag: '标题 · 短回复 · 推荐问题',
      foot: '默认按短语出现，整段短语上浮 2px 并淡入、去掉轻微模糊，用时 500 毫秒；适合短回复与标题。'
    }
  ];

  const GRANULARITY_LABELS = {
    auto: '按推荐',
    char: '字符',
    word: '词',
    phrase: '短语'
  };

  const state = {
    granularity: 'auto', // 'auto' | 'char' | 'word' | 'phrase'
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

  const PHRASE_PUNCT = /^[，。、；：！？,.;:!?]$/;
  const TRAILING_PUNCT = /^[，。、；：！？）》」』”’.,;:!?)\]"']$/;
  const LATIN_WORD = /^[A-Za-z0-9'_/-]+$/;
  const HAN_CHAR = /^\p{Script=Han}$/u;

  function tokenize(text, mode) {
    const chars = splitGraphemes(text);
    if (mode === 'char') {
      return chars.map((ch, idx) => ({ text: ch, start: idx, end: idx + 1 }));
    }

    if (mode === 'word') {
      const units = [];
      let i = 0;
      while (i < chars.length) {
        const start = i;
        let chunk = chars[i++];
        if (LATIN_WORD.test(chunk)) {
          while (i < chars.length && LATIN_WORD.test(chars[i])) chunk += chars[i++];
          while (i < chars.length && TRAILING_PUNCT.test(chars[i])) chunk += chars[i++];
          if (i < chars.length && chars[i] === ' ') chunk += chars[i++];
        } else if (HAN_CHAR.test(chunk)) {
          // Chinese has no space-delimited words: emit per character with trailing punctuation attached.
          while (i < chars.length && TRAILING_PUNCT.test(chars[i])) chunk += chars[i++];
        } else if (chunk === ' ') {
          while (i < chars.length && chars[i] === ' ') chunk += chars[i++];
        } else {
          while (i < chars.length && TRAILING_PUNCT.test(chars[i])) chunk += chars[i++];
        }
        units.push({ text: chunk, start, end: i });
      }
      return units;
    }

    // mode === 'phrase': accumulate until clause/sentence punctuation
    const phrases = [];
    let start = 0;
    let buf = '';
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      buf += ch;
      if (PHRASE_PUNCT.test(ch)) {
        // Pull along any immediate closing quote or space
        while (i + 1 < chars.length && (chars[i + 1] === ' ' || /^[”’」』)）]$/.test(chars[i + 1]))) {
          buf += chars[++i];
        }
        phrases.push({ text: buf, start, end: i + 1 });
        start = i + 1;
        buf = '';
      }
    }
    if (buf) phrases.push({ text: buf, start, end: chars.length });
    return phrases;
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

  // --- Rose Curve (玫瑰线) for Thinking state ---
  function createRoseController(svgPath) {
    let phase = 0;
    const SAMPLES_COUNT = 120;
    const CX = 12;
    const CY = 12;
    const R = 8.4;

    function draw(t) {
      // Polar rose curve r = cos(2 * theta + phi) with gentle aspect breathing
      // Creates the crisp organic rose-knot loop shown in the waiting state.
      let d = '';
      const rot = t * 0.9;
      const k = 2;
      const morph = 0.22 * Math.sin(t * 1.4);
      for (let i = 0; i <= SAMPLES_COUNT; i++) {
        const theta = (i / SAMPLES_COUNT) * Math.PI * 2;
        const r = R * Math.cos(k * theta + morph);
        const x0 = r * Math.cos(theta);
        const y0 = r * Math.sin(theta) * 0.56;
        const x = CX + x0 * Math.cos(rot) - y0 * Math.sin(rot);
        const y = CY + x0 * Math.sin(rot) + y0 * Math.cos(rot);
        d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
      }
      d += 'Z';
      svgPath.setAttribute('d', d);
    }

    draw(0.42);
    return {
      tick(dt) {
        if (reduced.matches) return;
        phase += dt;
        draw(phase);
      }
    };
  }

  // --- Build DOM ---
  function renderShell() {
    host.innerHTML = `
      <p class="cm-header-lead">流式文字从三个维度控制：<strong>节奏</strong>（缓冲区平稳释放）、<strong>粒度</strong>（字符 / 词 / 短语）与<strong>入场效果</strong>；出字前以玫瑰线图形和扫光「思考中」标签提示等待。</p>
      <div class="cm-toolbar" role="toolbar" aria-label="对话动画控制">
        <div class="cm-controls-left">
          <div class="cm-control-group">
            <span>粒度</span>
            <div class="cm-segmented" data-group="granularity">
              ${Object.entries(GRANULARITY_LABELS).map(([key, label]) =>
                `<button type="button" data-granularity="${key}" aria-pressed="${state.granularity === key}">${label}</button>`
              ).join('')}
            </div>
          </div>
        </div>
        <div class="cm-controls-right">
          <button type="button" class="cm-btn" data-cm-action="toggle-pause">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>
            <span>暂停</span>
          </button>
          <button type="button" class="cm-btn" data-cm-action="replay-all">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
            <span>全部重播</span>
          </button>
        </div>
      </div>

      <div class="cm-rhythm-note">
        <span><strong>缓冲节奏：</strong>落后已到达内容约 0.4 秒</span>
        <span>默认 110 字符/秒</span>
        <span>突发输出适度加速</span>
        <span>流结束后约 0.3 秒内收尾</span>
      </div>

      <div class="cm-list">
        <section class="cm-card" data-effect="waiting">
          <div class="cm-card-head">
            <h4 class="cm-card-title">等待思考 <span class="cm-card-tag">出字前</span></h4>
          </div>
          <div class="cm-stage">
            <div class="cm-thinking">
              <svg class="cm-rose" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path data-rose-path d=""/>
              </svg>
              <span class="cm-thinking-label">思考中</span>
            </div>
          </div>
          <div class="cm-card-foot">非普通旋转圈：采用小型玫瑰线图形，配合「思考中」标签上的亮带扫过。</div>
        </section>

        ${EFFECTS.map(eff => `
          <section class="cm-card" data-effect="${eff.id}">
            <div class="cm-card-head">
              <h4 class="cm-card-title">${eff.name} <span class="cm-card-tag" data-gran-badge="${eff.id}"></span></h4>
              <button type="button" class="cm-card-replay" data-replay="${eff.id}">重播</button>
            </div>
            <div class="cm-stage" data-stage="${eff.id}"></div>
            <div class="cm-card-foot">${eff.foot}</div>
          </section>
        `).join('')}
      </div>

      <details class="flow-guide">
        <summary>粒度与节奏规范</summary>
        <dl>
          <dt>三档粒度</dt>
          <dd><strong>字符</strong>逐字符释放；<strong>词</strong>在中文无空格分词时按单字出现，并将后续标点跟随前一个字；<strong>短语</strong>等待至下一个逗号、句号等标点到齐后整句一起出现。大段突发输出时可将粒度控制到段。</dd>
          <dt>缓冲节奏</dt>
          <dd>模型输出先进入缓冲区，再以平稳速度放出，大约落后已到达内容 <strong>0.4 秒</strong>，默认速度 <strong>110 字符/秒</strong>。模型一块吐出大量文字时略微加快，避免整块蹦出；流结束后剩余内容在约 <strong>0.3 秒</strong>内显示完毕。</dd>
          <dt>快慢调节</dt>
          <dd>模型输出快时加大粒度（词 → 短语），输出慢时使用逐字符，兼顾跟读体验与响应感。</dd>
        </dl>
      </details>

      <details class="flow-guide" open>
        <summary>场景选用建议</summary>
        <table class="cm-spec-table">
          <thead>
            <tr><th>使用场景</th><th>推荐粒度</th><th>推荐效果</th><th>说明</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>代码、数据、智能体步骤、工具输出</td>
              <td><code>字符</code></td>
              <td><code>模糊淡入</code></td>
              <td>不要按短语，因为逗号和句号会出现在数字、代码和网址中。</td>
            </tr>
            <tr>
              <td>日常对话</td>
              <td><code>词</code></td>
              <td><code>模糊淡入</code></td>
              <td>方便边出边读，安静自然。</td>
            </tr>
            <tr>
              <td>长文、总结、翻译</td>
              <td><code>短语</code></td>
              <td><code>模糊淡入</code> / <code>软边</code></td>
              <td>一句到齐再出现，不易误读，阅读更正式。</td>
            </tr>
            <tr>
              <td>标题、短回复、推荐问题</td>
              <td><code>短语</code></td>
              <td><code>上浮</code></td>
              <td>整段短语轻上浮 2px，节奏利落。</td>
            </tr>
            <tr>
              <td>拿不准时（默认）</td>
              <td><code>字符</code></td>
              <td><code>模糊淡入</code></td>
              <td>稳妥的兜底组合。</td>
            </tr>
          </tbody>
        </table>
      </details>
    `;
  }

  renderShell();

  const rose = createRoseController(host.querySelector('[data-rose-path]'));
  const controllers = new Map();

  function effectiveGranularity(effect) {
    return state.granularity === 'auto' ? effect.defaultGranularity : state.granularity;
  }

  function syncBadges() {
    for (const eff of EFFECTS) {
      const badge = host.querySelector(`[data-gran-badge="${eff.id}"]`);
      if (!badge) continue;
      const g = effectiveGranularity(eff);
      const gLabel = GRANULARITY_LABELS[g];
      badge.textContent = `${gLabel} · ${eff.tag}`;
    }
  }

  for (const eff of EFFECTS) {
    const stageEl = host.querySelector(`[data-stage="${eff.id}"]`);
    const getText = () => SAMPLE_TEXT;
    const getGran = () => effectiveGranularity(eff);
    let ctrl;
    if (eff.id === 'soft-edge') ctrl = createSoftEdgeController(stageEl, getText, getGran);
    else ctrl = createUnitEntranceController(stageEl, getText, getGran, eff.id);
    controllers.set(eff.id, ctrl);
  }
  syncBadges();

  function rebuildAll() {
    syncBadges();
    for (const ctrl of controllers.values()) ctrl.rebuild();
  }

  function syncPauseButton() {
    const btn = host.querySelector('[data-cm-action="toggle-pause"]');
    host.classList.toggle('cm-paused', state.paused);
    btn.innerHTML = state.paused
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg><span>继续</span>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg><span>暂停</span>';
  }

  host.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;

    if (btn.dataset.granularity) {
      state.granularity = btn.dataset.granularity;
      host.querySelectorAll('[data-granularity]').forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.granularity === state.granularity))
      );
      if (state.paused) {
        state.paused = false;
        syncPauseButton();
      }
      rebuildAll();
      return;
    }

    if (btn.dataset.replay) {
      const ctrl = controllers.get(btn.dataset.replay);
      if (ctrl) {
        if (state.paused) {
          state.paused = false;
          syncPauseButton();
        }
        ctrl.replay();
      }
      return;
    }

    if (btn.dataset.cmAction === 'replay-all') {
      if (state.paused) {
        state.paused = false;
        syncPauseButton();
      }
      rebuildAll();
      return;
    }

    if (btn.dataset.cmAction === 'toggle-pause') {
      state.paused = !state.paused;
      syncPauseButton();
    }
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
      rose.tick(dt);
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
