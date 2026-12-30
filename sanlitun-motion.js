// Shared by the expert-team conversation and the design-system walkthrough.
window.CatPawLineMotion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active;

  function controls() {
    return '<span class="slt-motion-choice"><span>文字动效</span><span>逐字上浮</span></span>';
  }

  // A Range uses the browser's own line breaks, including Chinese punctuation,
  // mixed Latin text and inline links. Keep the shared inline ancestors as well.
  function splitLines(paragraph) {
    const walker = document.createTreeWalker(paragraph,NodeFilter.SHOW_TEXT);
    const glyph = document.createRange();
    const lines = [];
    const tolerance = (parseFloat(getComputedStyle(paragraph).lineHeight) || 20) / 2;
    let top;
    let count = 0;
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      let offset = 0;
      for (const char of text.data) {
        glyph.setStart(text,offset);
        offset += char.length;
        glyph.setEnd(text,offset);
        const box = glyph.getBoundingClientRect();
        if (top === undefined || box.height && box.top > top + tolerance) {
          top = box.top;
          lines.push({range:glyph.cloneRange(),end:0});
        }
        const line = lines.at(-1);
        line.range.setEnd(text,offset);
        count += char.length;
        line.end = count;
      }
    }
    return lines.map(({range,end},index) => {
      let fragment = range.cloneContents();
      let parent = range.commonAncestorContainer;
      if (parent.nodeType === Node.TEXT_NODE) parent = parent.parentElement;
      while (parent !== paragraph) {
        const wrapper = parent.cloneNode(false);
        wrapper.append(fragment);
        fragment = wrapper;
        parent = parent.parentElement;
      }
      const line = document.createElement('span');
      line.className = 'slt-visual-line';
      line.append(fragment);
      const start = index ? lines[index - 1].end : 0;
      return {line,end,units:wrapUnits(line,start)};
    });
  }

  const graphemes = new Intl.Segmenter('zh', {granularity:'grapheme'});
  const wordPart = /^(?:\p{Script=Latin}\p{Mark}*|\p{Number})$/u;

  // Keep an English word or number together; each Han character, punctuation
  // mark or emoji cluster occupies one beat. Spaces keep their native width.
  function wrapUnits(line,offset) {
    const walker = document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    const units = [];
    for (const text of texts) {
      const fragment = document.createDocumentFragment();
      let word = '';
      function appendUnit(value) {
        offset += value.length;
        const ink = document.createElement('span');
        ink.className = 'slt-ink-unit';
        ink.textContent = value;
        fragment.append(ink);
        units.push({ink,end:offset});
      }
      for (const {segment} of graphemes.segment(text.data)) {
        if (wordPart.test(segment)) {
          word += segment;
          continue;
        }
        if (word) appendUnit(word);
        word = '';
        if (/^\s+$/u.test(segment)) {
          offset += segment.length;
          fragment.append(segment);
        } else appendUnit(segment);
      }
      if (word) appendUnit(word);
      text.replaceWith(fragment);
    }
    return units;
  }

  function syncOverflow(log) {
    if (!log) return;
    log.classList.toggle('is-overflow-top', log.scrollHeight > log.clientHeight + 2 && log.scrollTop > 2);
  }
  const glideStates = new WeakMap();
  function stopGlide(log) {
    const st = glideStates.get(log);
    if (!st) return;
    cancelAnimationFrame(st.frame);
    st.frame = 0;
  }
  function bindLog(log) {
    if (!log || log.dataset.sltScrollBound) return;
    log.dataset.sltScrollBound = '1';
    log.addEventListener('wheel', (e) => {
      if (e.deltaY < 0) stopGlide(log);
    }, {passive: true});
    log.addEventListener('touchstart', () => stopGlide(log), {passive: true});
    log.addEventListener('pointerdown', () => stopGlide(log), {passive: true});
    log.addEventListener('scroll', () => syncOverflow(log), {passive: true});
  }
  function followLog(log, force = false) {
    if (!log) return;
    bindLog(log);
    stopGlide(log);
    if (log.scrollHeight <= log.clientHeight + 2) {
      log.scrollTop = 0;
    } else if (force || log.scrollHeight - log.clientHeight - log.scrollTop <= 64) {
      log.scrollTop = log.scrollHeight;
    }
    syncOverflow(log);
  }
  // Smooth damped chase matching Motion Lab's damped-follow scroll for streaming paragraphs.
  function glideLog(log, force = false) {
    if (!log) return;
    bindLog(log);
    if (reduced.matches) return followLog(log, force);
    const maxScroll = Math.max(0, log.scrollHeight - log.clientHeight);
    if (maxScroll <= 1) {
      log.scrollTop = 0;
      syncOverflow(log);
      return;
    }
    if (!force && maxScroll - log.scrollTop > 88) return;
    let st = glideStates.get(log);
    if (!st) {
      st = { frame: 0, pos: log.scrollTop, last: 0 };
      glideStates.set(log, st);
    }
    st.pos = log.scrollTop;
    if (st.frame) return;
    st.last = performance.now();
    function step(now) {
      if (!log.isConnected) { st.frame = 0; return; }
      const dt = Math.min(0.05, Math.max(0, (now - st.last) / 1000));
      st.last = now;
      if (active?.paused) {
        st.frame = requestAnimationFrame(step);
        return;
      }
      const target = Math.max(0, log.scrollHeight - log.clientHeight);
      const factor = 1 - Math.exp(-10 * dt);
      st.pos += (target - st.pos) * factor;
      if (Math.abs(target - st.pos) < 0.4) {
        log.scrollTop = target;
        syncOverflow(log);
        st.frame = 0;
        return;
      }
      log.scrollTop = st.pos;
      syncOverflow(log);
      st.frame = requestAnimationFrame(step);
    }
    st.frame = requestAnimationFrame(step);
  }

  function smoothScrollLog(run, log, duration = 260) {
    if (!log) return Promise.resolve();
    bindLog(log);
    stopGlide(log);
    const target = Math.max(0, log.scrollHeight - log.clientHeight);
    const start = log.scrollTop;
    const delta = target - start;
    if (delta <= 1 || reduced.matches) {
      log.scrollTop = target;
      syncOverflow(log);
      return Promise.resolve();
    }
    return new Promise(resolve => {
      let frame;
      let elapsed = 0;
      let last = 0;
      function done() {
        cancelAnimationFrame(frame);
        log.scrollTop = target;
        syncOverflow(log);
        run.cancelScroll = null;
        resolve();
      }
      run.cancelScroll = done;
      function step(now) {
        if (active !== run || !log.isConnected) return done();
        if (run.paused) {
          last = 0;
          frame = requestAnimationFrame(step);
          return;
        }
        if (last) elapsed += Math.min(48, now - last);
        last = now;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        log.scrollTop = start + delta * eased;
        syncOverflow(log);
        if (t >= 1) return done();
        frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
    });
  }

  function finish() {
    if (!active) return;
    const run = active;
    active = null;
    run.resumeWait?.();
    run.cancelScroll?.();
    run.animation?.cancel();
    run.cancelParagraph?.();
    run.settle?.();
    const logs = new Set();
    for (const node of run.nodes) {
      node.style.opacity = '';
      node.classList.remove('slt-motion-pending','slt-motion-paused');
      const log = node.closest?.('.slt-reply.slt-log');
      if (log) logs.add(log);
    }
    for (const log of logs) followLog(log, true);
  }
  function pause() {
    if (!active || active.paused) return;
    active.paused = true;
    for (const node of active.nodes) node.classList.add('slt-motion-paused');
    if (active.animation?.playState === 'running') active.animation.pause();
    active.pauseParagraph?.();
  }
  function resume() {
    if (!active?.paused) return;
    active.paused = false;
    for (const node of active.nodes) node.classList.remove('slt-motion-paused');
    if (active.animation?.playState === 'paused') active.animation.play();
    active.resumeParagraph?.();
    active.resumeWait?.();
    active.resumeWait = null;
  }
  function waitForResume(run) {
    if (!run.paused || active !== run) return Promise.resolve();
    return new Promise(resolve => { run.resumeWait = resolve; });
  }
  reduced.addEventListener('change',() => active?.animation?.finish());

  async function enter(run,element) {
    const isTool = element.matches?.('.slt-record, .et-recruited');
    if (isTool) {
      // Motion Lab · Task list · C · Focus slide (slower, gentler glide)
      const from = {opacity:0, transform:'translateX(-18px)'};
      const to = {opacity:1, transform:'translateX(0)'};
      const frames = element.dataset.sltRunning
        ? [{...from, easing:'cubic-bezier(.22,.68,.3,1)'}, {...to, offset:.62}, to]
        : [from, to];
      const animation = element.animate(frames,
        {duration:element.dataset.sltRunning ? 1350 : 820, easing:'cubic-bezier(.22,.68,.3,1)'});
      run.animation = animation;
      try { await animation.finished; } catch { /* Replaying cancels the current entrance. */ }
      return;
    }
    const from = {opacity:0, transform:'translateY(6px)'};
    const to = {opacity:1, transform:'translateY(0)'};
    const animation = element.animate([from, to],
      {duration:240, easing:'cubic-bezier(.23,1,.32,1)'});
    run.animation = animation;
    try { await animation.finished; } catch { /* Replaying cancels the current entrance. */ }
  }

  function paragraph(run,node,pinToBottom = false) {
    const original = Array.from(node.childNodes);
    const beat = 22;
    const entrance = 115;
    return new Promise(resolve => {
      let frame;
      let lines, width, lineIndex, unitIndex;
      let offset = 0;
      let nextBeat = 0;
      let lastReveal = 0;
      let growAnim = null;
      function restore() {
        cancelAnimationFrame(frame);
        growAnim?.cancel();
        growAnim = null;
        node.classList.remove('slt-motion-paused');
        node.replaceChildren(...original);
        glideLog(node.closest('.slt-reply.slt-log'));
        run.cancelParagraph = null;
        run.pauseParagraph = null;
        run.resumeParagraph = null;
        resolve();
      }
      run.cancelParagraph = restore;
      run.pauseParagraph = () => {
        cancelAnimationFrame(frame);
        if (growAnim?.playState === 'running') growAnim.pause();
        node.classList.add('slt-motion-paused');
      };
      run.resumeParagraph = () => {
        node.classList.remove('slt-motion-paused');
        if (growAnim?.playState === 'paused') growAnim.play();
        nextBeat = performance.now() + beat;
        lastReveal = performance.now();
        frame = requestAnimationFrame(tick);
      };
      function measure(currentWidth) {
        width = currentWidth;
        node.replaceChildren(...original);
        lines = splitLines(node);
        node.replaceChildren();
        lineIndex = 0;
        unitIndex = 0;
        for (const line of lines) {
          if (line.end > offset) break;
          for (const {ink} of line.units) ink.classList.add('slt-readable');
          node.append(line.line);
          lineIndex++;
        }
        const current = lines[lineIndex];
        while (current && current.units[unitIndex]?.end <= offset) {
          current.units[unitIndex++].ink.classList.add('slt-readable');
        }
      }
      function tick(now) {
        if (reduced.matches || !node.isConnected) return restore();
        const currentWidth = node.getBoundingClientRect().width;
        if (width !== currentWidth) measure(currentWidth);
        if (now >= nextBeat) {
          const line = lines[lineIndex];
          if (!line) {
            if (now - lastReveal >= entrance) return restore();
          } else {
            if (!line.line.parentNode) {
              const log = node.closest('.slt-reply.slt-log');
              const prevHeight = node.getBoundingClientRect().height;
              const isFirstLine = lineIndex === 0;
              growAnim?.cancel();
              node.append(line.line);
              const nextHeight = node.getBoundingClientRect().height;
              const capped = log && log.scrollHeight > log.clientHeight + 2;
              if (!capped && nextHeight > prevHeight + 0.5) {
                const gap = isFirstLine && log ? (parseFloat(getComputedStyle(log).rowGap) || 8) : 0;
                growAnim = node.animate(
                  [
                    { height: `${prevHeight}px`, marginTop: `${-gap}px` },
                    { height: `${nextHeight}px`, marginTop: '0px' }
                  ],
                  { duration: 200, easing: 'cubic-bezier(.22,.68,.3,1)' }
                );
              } else if (log) {
                glideLog(log, pinToBottom && isFirstLine);
              }
            }
            const unit = line.units[unitIndex++];
            if (unit) {
              unit.ink.classList.add('slt-arriving');
              offset = unit.end;
            }
            if (unitIndex >= line.units.length) {
              offset = line.end;
              lineIndex++;
              unitIndex = 0;
            }
            lastReveal = now;
            nextBeat = Math.max(nextBeat + beat,now);
          }
        }
        frame = requestAnimationFrame(tick);
      }
      tick(performance.now());
    });
  }

  async function play(items) {
    finish();
    const nodes = [...items];
    if (!nodes.length) return true;
    const run = {nodes};
    active = run;
    for (const node of nodes) {
      node.classList.add('slt-motion-pending');
      bindLog(node.closest?.('.slt-reply.slt-log'));
    }
    try {
      for (const node of nodes) {
        await waitForResume(run);
        if (active !== run || !node.isConnected) break;
        const log = node.closest?.('.slt-reply.slt-log');
        const pin = log ? log.scrollHeight - log.clientHeight - log.scrollTop <= 64 : false;
        const isTool = node.matches?.('.slt-record, .et-recruited');
        if (isTool && log && pin && !reduced.matches) {
          node.style.opacity = '0';
          node.classList.remove('slt-motion-pending');
          const needsScroll = log.scrollHeight > log.clientHeight + 2;
          if (needsScroll) {
            // Once capped at max-height, smoothly scroll earlier rows upward first.
            await smoothScrollLog(run, log, 260);
          } else {
            // Before hitting max-height, smoothly open the slot so the global status below glides down first.
            const targetHeight = node.getBoundingClientRect().height;
            if (targetHeight > 0) {
              const gap = parseFloat(getComputedStyle(log).rowGap) || 8;
              const openAnim = node.animate(
                [
                  { height: '0px', marginTop: `${-gap}px`, overflow: 'hidden', opacity: 0 },
                  { height: `${targetHeight}px`, marginTop: '0px', overflow: 'hidden', opacity: 0 }
                ],
                { duration: 220, easing: 'cubic-bezier(.22,.68,.3,1)' }
              );
              run.animation = openAnim;
              try { await openAnim.finished; } catch {}
            }
          }
          node.style.opacity = '';
          if (active !== run || !node.isConnected) break;
        } else {
          node.classList.remove('slt-motion-pending');
          const isStreamingParagraph = !reduced.matches && !node.dataset.sltRunning && node.matches('p');
          if (log && !isStreamingParagraph) glideLog(log, pin);
        }
        if (!node.getClientRects().length) continue;
        if (node.dataset.sltRunning) {
          const label = node.querySelector(':scope > summary .slt-label');
          const done = label.textContent;
          label.textContent = node.dataset.sltRunning;
          node.dataset.toolState = 'running';
          run.settle = () => {
            label.textContent = done;
            node.dataset.toolState = 'done';
            if (!reduced.matches) {
              label.animate([{opacity:.25},{opacity:1}],{duration:220,easing:'ease-out'});
            }
          };
          if (reduced.matches) {
            // Keep the running state legible without moving text.
            run.animation=node.animate([{opacity:1},{opacity:1}],{duration:650});
            try {await run.animation.finished;} catch {}
          } else await enter(run,node);
          if (active !== run) return false;
          run.settle();
          run.settle = null;
        } else if (!reduced.matches) {
          if (node.matches('p')) await paragraph(run,node,pin);
          else await enter(run,node);
        }
      }
      await waitForResume(run);
      return active === run;
    } finally {
      if (active === run) finish();
    }
  }
  function replyItems(root) {
    return root.querySelectorAll('.stage-acknowledgement > p, .slt-reply.slt-log > *, .slt-body > p, .slt-artifacts, .stage-thinking:not(.et-live-status), .conversation-message-meta, .flow-meta');
  }
  return {controls,play,finish,pause,resume,replyItems};
})();
