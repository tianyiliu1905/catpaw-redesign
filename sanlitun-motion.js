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

  function finish() {
    if (!active) return;
    const run = active;
    active = null;
    run.resumeWait?.();
    run.animation?.cancel();
    run.cancelParagraph?.();
    run.settle?.();
    for (const node of run.nodes) node.classList.remove('slt-motion-pending','slt-motion-paused');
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
    const from = {opacity:0};
    const to = {opacity:1};
    const frames = element.dataset.sltRunning ? [from,{...to,offset:.2},to] : [from,to];
    const animation = element.animate(frames,
      {duration:element.dataset.sltRunning?760:150, easing:'cubic-bezier(.23,1,.32,1)'});
    run.animation = animation;
    try { await animation.finished; } catch { /* Replaying cancels the current entrance. */ }
  }

  function paragraph(run,node) {
    const original = Array.from(node.childNodes);
    const beat = 22;
    const entrance = 115;
    return new Promise(resolve => {
      let frame;
      let lines, width, lineIndex, unitIndex;
      let offset = 0;
      let nextBeat = 0;
      let lastReveal = 0;
      function restore() {
        cancelAnimationFrame(frame);
        node.classList.remove('slt-motion-paused');
        node.replaceChildren(...original);
        run.cancelParagraph = null;
        run.pauseParagraph = null;
        run.resumeParagraph = null;
        resolve();
      }
      run.cancelParagraph = restore;
      run.pauseParagraph = () => {
        cancelAnimationFrame(frame);
        node.classList.add('slt-motion-paused');
      };
      run.resumeParagraph = () => {
        node.classList.remove('slt-motion-paused');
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
            if (!line.line.parentNode) node.append(line.line);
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
    for (const node of nodes) node.classList.add('slt-motion-pending');
    try {
      for (const node of nodes) {
        await waitForResume(run);
        if (active !== run || !node.isConnected) break;
        node.classList.remove('slt-motion-pending');
        if (!node.getClientRects().length) continue;
        if (node.dataset.sltRunning) {
          const label = node.querySelector(':scope > summary .slt-label');
          const done = label.textContent;
          label.textContent = node.dataset.sltRunning;
          node.dataset.toolState = 'running';
          run.settle = () => {label.textContent=done; node.dataset.toolState='done';};
          if (reduced.matches) {
            // Keep the running state legible without moving text.
            run.animation=node.animate([{opacity:1},{opacity:1}],{duration:650});
            try {await run.animation.finished;} catch {}
          } else await enter(run,node);
          if (active !== run) return false;
          run.settle();
          run.settle = null;
        } else if (!reduced.matches) {
          if (node.matches('p')) await paragraph(run,node);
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
    return root.querySelectorAll('.stage-acknowledgement > p, .slt-reply.slt-log > *, .slt-body > p, .slt-artifacts, .stage-thinking, .conversation-message-meta, .flow-meta');
  }
  return {controls,play,finish,pause,resume,replyItems};
})();
