/* Interactive streaming text entrance (4 effects) x long-form scroll mode (4 strategies) for Motion Lab. */
(() => {
  const host = document.getElementById('conversation-motion-host');
  if (!host) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const graphemeSegmenter = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('zh', { granularity: 'grapheme' })
    : null;

  const USER_PROMPT = '帮我梳理一份面向三里屯新茶饮首店的开业前 30 天增长与复购落地方案，包含定位、动线、私域和首月复盘指标。';

  const ARTICLE_BLOCKS = [
    {
      tag: 'h3',
      text: '一、首店定位与避战策略'
    },
    {
      tag: 'p',
      text: '三里屯商圈五百米内茶饮密度极高，直接做低价券会迅速拉低客单并透支首月口碑。建议把首店切入点收窄为「晚间微醺果茶与轻烘焙」，错开午后高频奶茶厮杀时段，先拿下晚间逛街与加班后的增量需求。'
    },
    {
      tag: 'h3',
      text: '二、前 14 天到店动线与转化设计'
    },
    {
      tag: 'ul',
      items: [
        '门头试饮位前移 1.5 米，用两款高辨识度果茶做 3 秒试饮，把路过人群的停留率拉升到 18% 以上。',
        '点单屏默认展示三款招牌组合，减少新客决策耗时，把高峰期出杯等待控制在 4 分钟以内。',
        '取杯台旁边设置立式杯套打卡位，扫码即可领取第二杯半价次卡，而不是当场立减，把优惠留给二次到店。'
      ]
    },
    {
      tag: 'h3',
      text: '三、私域承接与 7 日复购节奏'
    },
    {
      tag: 'p',
      text: '首杯核销后不要立刻群发促销，按消费时段做三次轻触达即可：第 2 天下午推送新品原料短图文，第 5 天傍晚发放限店可用小料券，第 10 天针对未复购人群提醒次卡即将过期。'
    },
    {
      tag: 'pre',
      text: '首月核心追踪口径\n- 日均有效出杯：320 杯以上\n- 7 日复购率：>= 24%\n- 次卡核销率：>= 38%\n- 晚间时段（18:00-22:00）营收占比：>= 42%'
    },
    {
      tag: 'h3',
      text: '四、第 21 至 30 天复盘与扩量动作'
    },
    {
      tag: 'p',
      text: '满三周后按小时拆解排队流失与复购商品排行，淘汰点单占比低于 4% 的长尾 SKU，把原料备货与排班集中到前三款爆品。同时筛选复购三次以上的核心用户组建 50 人品鉴群，在次月上新前完成口味盲测与口碑预热。'
    }
  ];

  function splitGraphemes(text) {
    if (graphemeSegmenter) {
      return Array.from(graphemeSegmenter.segment(text), s => s.segment);
    }
    return Array.from(text);
  }

  // Flatten structured article into a sequence of grapheme units with block/item coordinates.
  const FLAT_UNITS = [];
  ARTICLE_BLOCKS.forEach((block, blockIdx) => {
    if (block.tag === 'ul') {
      block.items.forEach((itemText, itemIdx) => {
        for (const ch of splitGraphemes(itemText)) {
          FLAT_UNITS.push({ blockIdx, itemIdx, ch });
        }
      });
    } else {
      for (const ch of splitGraphemes(block.text)) {
        FLAT_UNITS.push({ blockIdx, itemIdx: -1, ch });
      }
    }
  });
  const TOTAL_CHARS = FLAT_UNITS.length;

  const EFFECTS = [
    { id: 'rise', name: '逐字模糊上浮' },
    { id: 'demo-ink-rise', name: '逐字清晰上浮（Demo 应用版）' },
    { id: 'blur-in', name: '模糊淡入' },
    { id: 'soft-edge', name: '软边' }
  ];

  const SCROLL_MODES = {
    'camera-glide': { label: '整屏平滑推进', jumpLabel: '回到底部' },
    damped: { label: '底部阻尼跟随', jumpLabel: '回到底部' },
    'step-line': { label: '逐行缓动步进', jumpLabel: '回到底部' },
    raw: { label: '原生硬吸附', jumpLabel: '回到底部' }
  };

  const scrollSelect = document.querySelector('[data-cm-scroll-mode]');

  const state = {
    paused: false,
    visible: true,
    scrollMode: scrollSelect ? scrollSelect.value : 'damped'
  };

  host.classList.add('cm-host');
  host.dataset.scrollMode = state.scrollMode;

  // --- Shared Streaming Rhythm (matches Demo Ink Rise 16ms/char beat so A/B/C/D stay in sync) ---
  function createRhythmSim(totalChars) {
    const CPS = 1 / 0.016;
    const HOLD_TIME = 3.0;

    let released = 0;
    let holdElapsed = 0;

    return {
      reset() {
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

        released = Math.min(totalChars, released + CPS * dt);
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
    return [43, 43, 43];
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

  const NO_LINE_START_RE = /^[，。！？、；：）》」』】”’.,!?;:\)\]%％]$/;
  const NO_LINE_END_RE = /^[（《「『【“‘(\[]$/;
  const WORD_JOIN_RE = /^[0-9A-Za-z.%+\-/:>=<]$/;

  // Append an animated inline-block character while respecting CJK kinsoku
  // (forbid closing punctuation at line start, opening punctuation at line end,
  // and splitting numbers/Latin tokens across lines).
  function appendAnimatedChar(hostEl, span, ch) {
    const prev = hostEl.lastChild;
    const prevCh = prev && prev.nodeType === 1 ? (prev.dataset.lastCh || prev.textContent.slice(-1)) : '';
    const shouldBindPrev = prev && prev.nodeType === 1 && (
      NO_LINE_START_RE.test(ch) ||
      NO_LINE_END_RE.test(prevCh) ||
      (WORD_JOIN_RE.test(ch) && WORD_JOIN_RE.test(prevCh))
    );

    if (shouldBindPrev) {
      if (prev.classList.contains('cm-keep')) {
        prev.append(span);
        prev.dataset.lastCh = ch;
        return;
      }
      const keep = document.createElement('span');
      keep.className = 'cm-keep';
      keep.dataset.lastCh = ch;
      hostEl.replaceChild(keep, prev);
      keep.append(prev, span);
      return;
    }

    span.dataset.lastCh = ch;
    hostEl.append(span);
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  // --- Shared Structured Article Builder ---
  // Lazily creates h3 / p / ul>li / pre elements as characters arrive so scrollHeight grows naturally.
  function createArticleHost(stageEl) {
    const articleEl = document.createElement('div');
    articleEl.className = 'cm-stream-article';
    stageEl.replaceChildren(articleEl);

    const blockEls = new Map();
    const listItemEls = new Map();

    return {
      reset() {
        articleEl.replaceChildren();
        blockEls.clear();
        listItemEls.clear();
      },
      getTarget(blockIdx, itemIdx) {
        const def = ARTICLE_BLOCKS[blockIdx];
        if (def.tag === 'ul') {
          let ul = blockEls.get(blockIdx);
          if (!ul) {
            ul = document.createElement('ul');
            blockEls.set(blockIdx, ul);
            articleEl.append(ul);
          }
          const key = `${blockIdx}:${itemIdx}`;
          let li = listItemEls.get(key);
          if (!li) {
            li = document.createElement('li');
            listItemEls.set(key, li);
            ul.append(li);
          }
          return li;
        }
        let el = blockEls.get(blockIdx);
        if (!el) {
          el = document.createElement(def.tag);
          blockEls.set(blockIdx, el);
          articleEl.append(el);
        }
        return el;
      },
      renderAllStatic() {
        this.reset();
        ARTICLE_BLOCKS.forEach((def, blockIdx) => {
          if (def.tag === 'ul') {
            def.items.forEach((itemText, itemIdx) => {
              this.getTarget(blockIdx, itemIdx).textContent = itemText;
            });
          } else {
            this.getTarget(blockIdx, -1).textContent = def.text;
          }
        });
      }
    };
  }

  // --- Per-card Scroll Controller (supports independent scroll mode + manual wheel interrupt) ---
  function createScrollController(cardEl, onLocalModeChange) {
    const wrap = cardEl.querySelector('.cm-viewport-wrap');
    const viewport = cardEl.querySelector('.cm-scroll-viewport');
    const threadEl = cardEl.querySelector('.cm-thread');
    const jumpBtn = cardEl.querySelector('.cm-jump-btn');
    const jumpLabelEl = jumpBtn.querySelector('span');
    const modeSelect = cardEl.querySelector('.cm-scroll-mode-select');
    const statePill = cardEl.querySelector('.cm-scroll-state');
    const stateLabel = cardEl.querySelector('.cm-scroll-state-label');

    const ctrl = {
      scrollMode: state.scrollMode,
      following: true,
      done: false,
      programmaticUntil: 0,
      userInteractUntil: 0,
      scrollFloat: 0,
      cameraVel: 0,
      lastScrollHeight: 0,
      avgLineHeight: 24,
      avgLinePeriod: 0.42,
      sinceLastGrow: 0,
      stepAnim: null,
      hideBarTimer: 0
    };

    cardEl.dataset.cardScrollMode = ctrl.scrollMode;

    modeSelect.addEventListener('change', () => {
      ctrl.scrollMode = modeSelect.value;
      cardEl.dataset.cardScrollMode = ctrl.scrollMode;
      onLocalModeChange?.();
    });

    function clearCameraTransform() {
      if (threadEl.style.transform) {
        threadEl.style.transform = '';
      }
    }

    function showScrollbarBriefly() {
      viewport.classList.add('is-scrolling');
      clearTimeout(ctrl.hideBarTimer);
      ctrl.hideBarTimer = setTimeout(() => {
        viewport.classList.remove('is-scrolling');
      }, 650);
    }

    function setStatus(statusKey, text) {
      statePill.dataset.state = statusKey;
      stateLabel.textContent = text;
    }

    function distanceToBottom() {
      return Math.max(0, viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop);
    }

    function setScrollTopProgrammatic(nextTop) {
      ctrl.programmaticUntil = performance.now() + 100;
      viewport.scrollTop = nextTop;
    }

    function updateOverflowIndicators() {
      const topHidden = viewport.scrollTop > 6;
      const bottomHidden = distanceToBottom() > 12;
      wrap.classList.toggle('has-overflow-top', topHidden);
      wrap.classList.toggle('has-overflow-bottom', bottomHidden);
      jumpBtn.classList.toggle('is-visible', !ctrl.following && bottomHidden);
    }

    function markUserInteract() {
      ctrl.userInteractUntil = performance.now() + 450;
      showScrollbarBriefly();
    }

    viewport.addEventListener('wheel', (e) => {
      markUserInteract();
      if (e.deltaY < 0 && ctrl.following) {
        ctrl.following = false;
        ctrl.stepAnim = null;
        ctrl.cameraVel = 0;
        clearCameraTransform();
        setStatus('detached', '已暂停跟随');
        updateOverflowIndicators();
      }
    }, { passive: true });

    viewport.addEventListener('touchstart', markUserInteract, { passive: true });
    viewport.addEventListener('pointerdown', markUserInteract, { passive: true });
    viewport.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'PageUp', 'Home', ' '].includes(e.key)) {
        markUserInteract();
      }
    });

    viewport.addEventListener('scroll', () => {
      const now = performance.now();
      const isUserScroll = now < ctrl.userInteractUntil;
      if (!isUserScroll && now < ctrl.programmaticUntil) {
        updateOverflowIndicators();
        return;
      }
      if (isUserScroll) {
        showScrollbarBriefly();
        const dist = distanceToBottom();
        if (dist > 28) {
          if (ctrl.following) {
            ctrl.following = false;
            ctrl.stepAnim = null;
            ctrl.cameraVel = 0;
            clearCameraTransform();
            setStatus('detached', '已暂停跟随');
          }
        } else if (dist <= 8 && !ctrl.done) {
          if (!ctrl.following && state.scrollMode !== 'anchor-top') {
            ctrl.following = true;
            ctrl.scrollFloat = viewport.scrollTop;
            setStatus('following', '跟随底部');
          }
        }
      }
      updateOverflowIndicators();
    }, { passive: true });

    jumpBtn.addEventListener('click', () => {
      ctrl.following = true;
      ctrl.stepAnim = null;
      ctrl.scrollFloat = viewport.scrollTop;
      const target = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
      if (reduced.matches) {
        setScrollTopProgrammatic(target);
        ctrl.scrollFloat = target;
      } else {
        ctrl.stepAnim = {
          from: viewport.scrollTop,
          to: target,
          elapsed: 0,
          duration: 0.28
        };
      }
      setStatus(ctrl.done ? 'done' : 'following', ctrl.done ? '输出完成' : '跟随底部');
      updateOverflowIndicators();
    });

    return {
      setMode(nextMode) {
        ctrl.scrollMode = nextMode;
        modeSelect.value = nextMode;
        cardEl.dataset.cardScrollMode = nextMode;
      },
      reset() {
        const modeInfo = SCROLL_MODES[ctrl.scrollMode] || SCROLL_MODES.damped;
        modeSelect.value = ctrl.scrollMode;
        cardEl.dataset.cardScrollMode = ctrl.scrollMode;
        jumpLabelEl.textContent = modeInfo.jumpLabel;
        ctrl.done = false;
        ctrl.following = true;
        ctrl.scrollFloat = 0;
        ctrl.cameraVel = 0;
        ctrl.lastScrollHeight = 0;
        ctrl.avgLineHeight = 24;
        ctrl.avgLinePeriod = 0.42;
        ctrl.sinceLastGrow = 0;
        ctrl.stepAnim = null;
        clearCameraTransform();
        setScrollTopProgrammatic(0);
        setStatus('following', '跟随底部');
        updateOverflowIndicators();
      },
      markDone() {
        if (ctrl.done) return;
        ctrl.done = true;
        if (ctrl.following) {
          setStatus('done', '输出完成');
        }
      },
      step(dt) {
        const maxScroll = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
        const deltaH = viewport.scrollHeight - ctrl.lastScrollHeight;
        const heightGrew = deltaH > 1;
        if (heightGrew) {
          if (ctrl.lastScrollHeight > 0 && ctrl.sinceLastGrow > 0.05 && ctrl.sinceLastGrow < 2.0) {
            ctrl.avgLinePeriod = lerp(ctrl.avgLinePeriod, ctrl.sinceLastGrow, 0.35);
          }
          if (ctrl.lastScrollHeight > 0 && deltaH >= 16 && deltaH <= 72) {
            ctrl.avgLineHeight = lerp(ctrl.avgLineHeight, deltaH, 0.35);
          }
          ctrl.sinceLastGrow = 0;
        } else if (!ctrl.done && !state.paused) {
          ctrl.sinceLastGrow += dt;
        }
        ctrl.lastScrollHeight = viewport.scrollHeight;

        if (ctrl.stepAnim) {
          clearCameraTransform();
          if (ctrl.following) {
            ctrl.stepAnim.to = maxScroll;
          }
          ctrl.stepAnim.elapsed += dt;
          const p = Math.min(1, ctrl.stepAnim.elapsed / ctrl.stepAnim.duration);
          const nextTop = ctrl.stepAnim.from + (ctrl.stepAnim.to - ctrl.stepAnim.from) * easeOutCubic(p);
          setScrollTopProgrammatic(nextTop);
          ctrl.scrollFloat = nextTop;
          ctrl.cameraVel = 0;
          if (p >= 1) {
            ctrl.stepAnim = null;
          }
          updateOverflowIndicators();
          return;
        }

        if (!ctrl.following) {
          clearCameraTransform();
          updateOverflowIndicators();
          return;
        }

        if (maxScroll <= 0) {
          ctrl.scrollFloat = 0;
          ctrl.cameraVel = 0;
          clearCameraTransform();
          updateOverflowIndicators();
          return;
        }

        const mode = ctrl.scrollMode;
        if (mode === 'raw' || reduced.matches) {
          clearCameraTransform();
          if (heightGrew || Math.abs(viewport.scrollTop - maxScroll) > 1) {
            setScrollTopProgrammatic(maxScroll);
            ctrl.scrollFloat = maxScroll;
          }
        } else if (mode === 'camera-glide') {
          // Whole-viewport continuous camera pan:
          // Critically damped spring toward exact maxScroll (never overshoots or predicts past bottom)
          // + subpixel GPU translate3d to eliminate integer scrollTop stepping.
          const targetY = maxScroll;
          const omega = 7.5;
          const exp = Math.exp(-omega * dt);
          const change = ctrl.scrollFloat - targetY;
          const temp = (ctrl.cameraVel + omega * change) * dt;
          ctrl.cameraVel = (ctrl.cameraVel - omega * temp) * exp;
          ctrl.scrollFloat = targetY + (change + temp) * exp;

          // Clamp strictly to [0, maxScroll] so the viewport never overshoots or bounces back at the end.
          if (ctrl.scrollFloat > maxScroll) {
            ctrl.scrollFloat = maxScroll;
            ctrl.cameraVel = 0;
          }
          if (Math.abs(maxScroll - ctrl.scrollFloat) < 0.15 && Math.abs(ctrl.cameraVel) < 1) {
            ctrl.scrollFloat = maxScroll;
            ctrl.cameraVel = 0;
          }

          const clampedScroll = Math.max(0, Math.min(maxScroll, Math.floor(ctrl.scrollFloat)));
          const subpixelOffset = Math.max(0, ctrl.scrollFloat - clampedScroll);
          setScrollTopProgrammatic(clampedScroll);
          if (subpixelOffset > 0.01) {
            threadEl.style.transform = `translate3d(0, ${(-subpixelOffset).toFixed(3)}px, 0)`;
          } else {
            clearCameraTransform();
          }
        } else if (mode === 'damped') {
          clearCameraTransform();
          const factor = 1 - Math.exp(-9.5 * dt);
          ctrl.scrollFloat += (maxScroll - ctrl.scrollFloat) * factor;
          if (Math.abs(maxScroll - ctrl.scrollFloat) < 0.35) {
            ctrl.scrollFloat = maxScroll;
          }
          setScrollTopProgrammatic(ctrl.scrollFloat);
        } else if (mode === 'step-line') {
          clearCameraTransform();
          if (heightGrew && maxScroll > viewport.scrollTop + 1) {
            ctrl.stepAnim = {
              from: viewport.scrollTop,
              to: maxScroll,
              elapsed: 0,
              duration: 0.22
            };
          }
        }

        updateOverflowIndicators();
      }
    };
  }

  // --- Effect Renderers ---
  // 1. Soft Edge: appends spans progressively so scrollHeight grows naturally, while sweeping color on the leading 18 chars.
  function createSoftEdgeController(stageEl, scrollCtrl) {
    const WIDTH = 18;
    const TINT = 0.85;
    const HUE_SPAN = 140;

    let article = null;
    let spans = [];
    let sim = null;
    let emitted = 0;
    let head = 0;

    function build() {
      article = createArticleHost(stageEl);
      spans = [];
      sim = createRhythmSim(TOTAL_CHARS);
      emitted = 0;
      head = 0;
      scrollCtrl.reset();
      if (reduced.matches) {
        article.renderAllStatic();
        scrollCtrl.markDone();
      }
    }

    function appendNextSpan() {
      const unit = FLAT_UNITS[emitted];
      const hostEl = article.getTarget(unit.blockIdx, unit.itemIdx);
      const s = document.createElement('span');
      s.className = 'cm-se-char';
      s.textContent = unit.ch;
      s.style.opacity = '0';
      hostEl.append(s);
      spans.push(s);
      emitted++;
    }

    function paint(revealChars) {
      const ink = getInkRgb();
      const dark = document.documentElement.dataset.theme === 'dark';
      const lightness = dark ? 0.68 : 0.54;

      const targetAppend = Math.min(TOTAL_CHARS, Math.ceil(revealChars));
      while (emitted < targetAppend) {
        appendNextSpan();
      }

      head += (revealChars - head) * 0.28;
      if (revealChars === 0) head = 0;
      if (revealChars >= TOTAL_CHARS && Math.abs(head - (TOTAL_CHARS + WIDTH)) < 0.2) {
        head = TOTAL_CHARS + WIDTH;
      }

      const activeHead = revealChars >= TOTAL_CHARS ? head + 0.35 : head;
      const startIdx = Math.max(0, Math.floor(activeHead - WIDTH - 6));

      for (let i = startIdx; i < spans.length; i++) {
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
        const d = dist / WIDTH;
        const hue = 368 - d * HUE_SPAN;
        const [cr, cg, cb] = hslToRgb(hue, 0.72, lightness);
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
      tick(dt) {
        if (reduced.matches) return;
        const res = sim.step(dt);
        if (res.restarted) {
          build();
          return;
        }
        paint(res.done ? TOTAL_CHARS + WIDTH : res.released);
        if (res.done) scrollCtrl.markDone();
      }
    };
  }

  // 2. Blur-in & Rise controllers
  function createUnitEntranceController(stageEl, scrollCtrl, mode) {
    let article = null;
    let sim = null;
    let emitted = 0;

    function build() {
      article = createArticleHost(stageEl);
      sim = createRhythmSim(TOTAL_CHARS);
      emitted = 0;
      scrollCtrl.reset();
      if (reduced.matches) {
        article.renderAllStatic();
        scrollCtrl.markDone();
      }
    }

    function appendUnit(unit) {
      const hostEl = article.getTarget(unit.blockIdx, unit.itemIdx);
      if (mode === 'blur-in') {
        if (unit.ch === '\n') {
          hostEl.append('\n');
          return;
        }
        const span = document.createElement('span');
        span.className = 'cm-blur-unit';
        span.textContent = unit.ch;
        hostEl.append(span);
        return;
      }

      if (/^\s+$/.test(unit.ch)) {
        hostEl.append(unit.ch);
      } else {
        const span = document.createElement('span');
        span.className = 'cm-rise-block';
        span.textContent = unit.ch;
        appendAnimatedChar(hostEl, span, unit.ch);
      }
    }

    build();
    return {
      rebuild: build,
      tick(dt) {
        if (reduced.matches) return;
        const res = sim.step(dt);
        if (res.restarted) {
          build();
          return;
        }
        while (emitted < TOTAL_CHARS && emitted + 1 <= res.released) {
          appendUnit(FLAT_UNITS[emitted++]);
        }
        if (res.done) {
          while (emitted < TOTAL_CHARS) {
            appendUnit(FLAT_UNITS[emitted++]);
          }
          scrollCtrl.markDone();
        }
      }
    };
  }

  // 3. Demo Ink Rise controller (22ms beat, 115ms translateY(3px) rise)
  function createDemoInkRiseController(stageEl, scrollCtrl) {
    const BEAT = 0.016;
    const HOLD = 3.0;
    let article = null;
    let emitted = 0;
    let acc = 0;
    let hold = 0;

    function build() {
      article = createArticleHost(stageEl);
      emitted = 0;
      acc = 0;
      hold = 0;
      scrollCtrl.reset();
      if (reduced.matches) {
        article.renderAllStatic();
        scrollCtrl.markDone();
      }
    }

    build();
    return {
      rebuild: build,
      tick(dt) {
        if (reduced.matches) return;
        if (emitted >= TOTAL_CHARS) {
          scrollCtrl.markDone();
          hold += dt;
          if (hold >= HOLD) {
            build();
          }
          return;
        }
        acc += dt;
        while (acc >= BEAT && emitted < TOTAL_CHARS) {
          acc -= BEAT;
          const unit = FLAT_UNITS[emitted++];
          const hostEl = article.getTarget(unit.blockIdx, unit.itemIdx);
          if (/^\s+$/.test(unit.ch)) {
            hostEl.append(unit.ch);
          } else {
            const span = document.createElement('span');
            span.className = 'cm-demo-ink';
            span.textContent = unit.ch;
            appendAnimatedChar(hostEl, span, unit.ch);
          }
        }
      }
    };
  }

  // --- Build DOM ---
  const LETTERS = ['A', 'B', 'C', 'D'];
  function createArrowDownSvg() {
    return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M4.5 9.25 8 12.75l3.5-3.5"/></svg>';
  }

  function renderScrollModeOptions(selectedKey) {
    return Object.entries(SCROLL_MODES).map(([key, info]) =>
      `<option value="${key}"${key === selectedKey ? ' selected' : ''}>${info.label}</option>`
    ).join('');
  }

  function renderShell() {
    const modeInfo = SCROLL_MODES[state.scrollMode] || SCROLL_MODES.damped;
    host.innerHTML = EFFECTS.map((eff, idx) => `
      <section class="comparison" data-effect="${eff.id}" data-card-scroll-mode="${state.scrollMode}">
        <div class="conversation">
          <div class="cm-card-topbar">
            <select class="cm-scroll-mode-select" aria-label="${eff.name} 滚动方式">
              ${renderScrollModeOptions(state.scrollMode)}
            </select>
            <span class="cm-scroll-state" data-state="following">
              <span class="cm-scroll-dot" aria-hidden="true"></span>
              <span class="cm-scroll-state-label">跟随底部</span>
            </span>
          </div>
          <div class="cm-viewport-wrap">
            <div class="cm-edge-fade cm-edge-fade--top" aria-hidden="true"></div>
            <div class="cm-scroll-viewport" tabindex="0" aria-label="${eff.name} 内容区">
              <div class="cm-thread">
                <div class="cm-user-prompt">${USER_PROMPT}</div>
                <div class="cm-stage" data-stage="${eff.id}"></div>
              </div>
            </div>
            <div class="cm-edge-fade cm-edge-fade--bottom" aria-hidden="true"></div>
            <button type="button" class="cm-jump-btn">
              ${createArrowDownSvg()}
              <span>${modeInfo.jumpLabel}</span>
            </button>
          </div>
        </div>
        <h2 class="case-caption">${LETTERS[idx]} ${eff.name}</h2>
      </section>
    `).join('');
  }

  renderShell();

  const textControllers = new Map();
  const scrollControllers = new Map();

  for (const eff of EFFECTS) {
    const cardEl = host.querySelector(`[data-effect="${eff.id}"]`);
    const stageEl = cardEl.querySelector(`[data-stage="${eff.id}"]`);
    const scrollCtrl = createScrollController(cardEl, () => {
      textControllers.get(eff.id)?.rebuild();
    });
    scrollControllers.set(eff.id, scrollCtrl);

    let ctrl;
    if (eff.id === 'demo-ink-rise') ctrl = createDemoInkRiseController(stageEl, scrollCtrl);
    else if (eff.id === 'soft-edge') ctrl = createSoftEdgeController(stageEl, scrollCtrl);
    else ctrl = createUnitEntranceController(stageEl, scrollCtrl, eff.id);
    textControllers.set(eff.id, ctrl);
  }

  function rebuildAll() {
    for (const ctrl of textControllers.values()) ctrl.rebuild();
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

  scrollSelect?.addEventListener('change', () => {
    state.scrollMode = scrollSelect.value;
    host.dataset.scrollMode = state.scrollMode;
    for (const sCtrl of scrollControllers.values()) sCtrl.setMode(state.scrollMode);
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

    const active = state.visible && host.getClientRects().length > 0 && !document.hidden;
    if (active) {
      if (!state.paused) {
        for (const ctrl of textControllers.values()) ctrl.tick(dt);
      }
      for (const sCtrl of scrollControllers.values()) sCtrl.step(dt);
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
