(() => {
  const words = [
    { text: '请帮我', at: 0.72 },
    { text: '整理', at: 1.23 },
    { text: '这周的', at: 1.78 },
    { text: '门店', at: 2.35 },
    { text: '履约', at: 2.87 },
    { text: '异常。', at: 3.48 },
  ];
  const duration = 4.65;
  const flightDuration = 0.58;
  const alphabet = '.:+=*#%@';
  const transcript = words.map(word => word.text).join('');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const play = document.querySelector('#voice-play');
  const replay = document.querySelector('#voice-replay');
  const speed = document.querySelector('#voice-speed');
  const announcement = document.querySelector('#voice-announcement');
  const mask = document.createElement('canvas');
  const maskContext = mask.getContext('2d', { willReadFrequently: true });

  const clamp = value => Math.min(1, Math.max(0, value));

  function noise(seed) {
    const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return value - Math.floor(value);
  }

  let elapsed = 0;
  let playing = false;
  let frame = 0;
  let previousTime = 0;

  const cases = [...document.querySelectorAll('[data-voice-style]')].map(card => {
    const preview = card.querySelector('.voice-preview');
    const transcriptBox = card.querySelector('.voice-transcript');
    const spans = words.map(word => {
      const span = document.createElement('span');
      span.textContent = word.text;
      transcriptBox.append(span);
      return span;
    });
    const canvas = preview.querySelector('canvas');
    return {
      ascii: card.dataset.voiceStyle === 'ascii',
      preview, canvas, spans,
      context: canvas.getContext('2d'),
      state: preview.querySelector('.voice-state'),
      clock: preview.querySelector('time'),
      width: 0, height: 0, targets: [],
    };
  });

  // Sample the real text silhouette so the flying marks land inside the glyphs.
  function wordTargets(span, canvasRect) {
    const rect = span.getBoundingClientRect();
    const style = getComputedStyle(span);
    mask.width = Math.max(1, Math.ceil(rect.width));
    mask.height = Math.max(1, Math.ceil(rect.height));
    if (!maskContext) return [];

    maskContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    maskContext.textBaseline = 'middle';
    maskContext.fillText(span.textContent, 0, mask.height / 2);
    const pixels = maskContext.getImageData(0, 0, mask.width, mask.height).data;
    const points = [];
    for (let y = 1; y < mask.height; y += 3) {
      for (let x = 1; x < mask.width; x += 3) {
        if (pixels[(y * mask.width + x) * 4 + 3] > 100) {
          points.push({ x: rect.left - canvasRect.left + x, y: rect.top - canvasRect.top + y });
        }
      }
    }
    return points;
  }

  function resize(item) {
    const { canvas, context, spans } = item;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    item.width = rect.width;
    item.height = rect.height;
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    item.targets = spans.map(span => wordTargets(span, rect));
  }

  function amplitude(time) {
    const swell = Math.max(...words.map(({ at }) => {
      const delta = (time - (at - 0.10)) / 0.16;
      return Math.exp(-delta * delta);
    }));
    return (0.18 + 0.78 * swell) * clamp((duration - time) / 0.62) * clamp(time / 0.24);
  }

  function drawBand(item, time) {
    const { context, ascii, width, height } = item;
    const activity = amplitude(time);
    if (activity <= 0) return;
    const step = ascii ? 7 : 5;
    const count = Math.floor(width * 0.85 / step);
    const left = (width - count * step) / 2;
    context.font = '9px ui-monospace, Menlo, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = ascii ? '#315b46' : '#267a53';

    for (let column = 0; column < count; column++) {
      const position = column / Math.max(1, count - 1);
      const envelope = Math.sin(Math.PI * position) ** 1.75;
      const ripple = 0.66 + 0.24 * Math.sin(position * 18 - time * 8) +
        0.14 * Math.sin(position * 35 + time * 10);
      const crest = envelope * (9 + 53 * activity * ripple);
      for (let row = 0; row * step < crest; row++) {
        const seed = column * 13 + row * 73;
        const x = left + column * step;
        const y = height - 3 - row * step;
        const fade = clamp((crest - row * step) / 12);
        const shimmer = 0.69 + 0.31 * Math.sin(time * 12 + seed);
        context.globalAlpha = fade * envelope * clamp(activity * 2.4) * shimmer;
        if (ascii) {
          const glyph = Math.floor(noise(seed + Math.floor(time * 11)) * alphabet.length);
          context.fillText(alphabet[glyph], x, y);
        } else {
          context.beginPath();
          context.arc(x, y, 0.7 + noise(seed) * (0.65 + activity), 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  }

  function drawFlight(item, points, index, progress) {
    const { context, width, height, ascii } = item;
    const count = Math.min(points.length, 54);
    const drift = Math.sin(progress * Math.PI);
    context.fillStyle = ascii ? '#315b46' : '#267a53';
    context.font = '6px ui-monospace, Menlo, monospace';
    for (let i = 0; i < count; i++) {
      const seed = index * 127 + i;
      const p = clamp((progress - noise(seed + 5) * 0.14) / 0.86);
      if (!p) continue;
      const point = points[Math.floor(i * points.length / count)];
      const eased = 1 - (1 - p) ** 3;
      const startX = width * (0.33 + noise(seed + 9) * 0.34);
      const startY = height - 7 - noise(seed + 13) * 23;
      const x = startX + (point.x - startX) * eased + (noise(seed + 23) - 0.5) * 39 * drift;
      const y = startY + (point.y - startY) * eased;
      context.globalAlpha = (0.38 + noise(seed + 18) * 0.40) * clamp((1 - p) / 0.24);
      if (ascii) {
        context.fillText(alphabet[seed % alphabet.length], x, y);
      } else {
        context.beginPath();
        context.arc(x, y, 0.75 + noise(seed) * 0.85, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function render() {
    const status = elapsed >= duration ? '转写完成'
      : playing ? '正在听…'
      : elapsed > 0 ? '已暂停' : '模拟语音输入';
    const time = `0:${String(Math.floor(elapsed)).padStart(2, '0')}`;
    for (const item of cases) {
      if (item.state.textContent !== status) item.state.textContent = status;
      if (item.clock.textContent !== time) item.clock.textContent = time;
      const { context } = item;
      context?.clearRect(0, 0, item.width, item.height);
      if (context && !reduceMotion.matches) drawBand(item, elapsed);
      words.forEach((word, index) => {
        const progress = clamp((elapsed - word.at) / flightDuration);
        if (context && !reduceMotion.matches && progress > 0 && progress < 1) {
          drawFlight(item, item.targets[index] || [], index, progress);
        }
        const opacity = reduceMotion.matches ? Number(elapsed >= word.at) : clamp((progress - 0.73) / 0.27);
        item.spans[index].style.opacity = opacity;
      });
      if (context) context.globalAlpha = 1;
    }
  }

  function updatePlay() {
    play.textContent = playing ? '暂停' : elapsed > 0 && elapsed < duration ? '继续' : '播放';
  }

  function tick(now) {
    if (previousTime) elapsed = Math.min(duration, elapsed + (now - previousTime) * Number(speed.value) / 1000);
    previousTime = now;
    if (elapsed >= duration) {
      playing = false;
      announcement.textContent = `转写完成。${transcript}`;
      updatePlay();
    }
    render();
    if (playing) frame = requestAnimationFrame(tick);
  }

  function start(fromBeginning = false) {
    cancelAnimationFrame(frame);
    if (fromBeginning || elapsed >= duration) elapsed = 0;
    announcement.textContent = '';
    previousTime = 0;
    playing = true;
    updatePlay();
    render();
    frame = requestAnimationFrame(tick);
  }

  play.addEventListener('click', () => {
    if (!playing) {
      start();
      return;
    }
    playing = false;
    cancelAnimationFrame(frame);
    updatePlay();
    render();
  });
  replay.addEventListener('click', () => start(true));
  reduceMotion.addEventListener('change', render);
  const observer = new ResizeObserver(() => {
    cases.forEach(resize);
    render();
  });
  for (const item of cases) observer.observe(item.preview);
  render();
})();
