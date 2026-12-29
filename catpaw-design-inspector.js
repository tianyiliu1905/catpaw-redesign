(() => {
  const measures = window.CatPawMeasurements;
  const main = document.querySelector('#catalog-content');
  const toggle = document.querySelector('.dev-toggle');
  const template = document.querySelector('#dev-inspector-template').content;
  const guides = template.querySelector('.dev-guides');
  const inspector = template.querySelector('.dev-inspector');
  const empty = template.querySelector('.dev-empty');
  const properties = inspector.querySelector('.dev-properties');
  const stepper = inspector.querySelector('.dev-stepper');
  const previous = stepper.querySelector('.dev-prev');
  const next = stepper.querySelector('.dev-next');
  const candidates = new Map();
  const resizeObserver = new ResizeObserver(scheduleMeasurement);
  let selected = null;
  let enabled = false;
  let frame = 0;
  let lastReport = '';

  const blockSelector = '[data-topic], .panel, .example';
  const number = value => String(Number(value.toFixed(2)));
  const px = value => number(value) + 'px';

  function paddingText([top, right, bottom, left]) {
    if (top === bottom && right === left) {
      return top === right ? px(top) : '上下 ' + px(top) + ' · 左右 ' + px(right);
    }
    return '上 ' + px(top) + ' · 右 ' + px(right) + ' · 下 ' + px(bottom) + ' · 左 ' + px(left);
  }

  function renderMeasurements() {
    frame = 0;
    if (!selected) return;
    const topic = selected.closest(blockSelector);
    const box = selected.getBoundingClientRect();
    const card = topic.getBoundingClientRect();
    const data = measures.read(selected);
    const {width, height, padding} = data;
    Object.assign(guides.style, {
      left: box.left - card.left - topic.clientLeft + topic.scrollLeft + 'px',
      top: box.top - card.top - topic.clientTop + topic.scrollTop + 'px',
      width: width + 'px',
      height: height + 'px',
      borderRadius: data.radius
    });
    ['top', 'right', 'bottom', 'left'].forEach((side, index) => {
      guides.style.setProperty('--pad-' + side, padding[index] + 'px');
    });
    guides.classList.toggle('is-small', width < 68);
    guides.classList.toggle('is-edge', Math.min(card.right, document.documentElement.clientWidth) - box.right < 62);
    guides.querySelector('.dev-width span').textContent = px(width);
    guides.querySelector('.dev-height span').textContent = px(height);

    const rows = [
      ['宽 × 高', number(width) + ' × ' + px(height)],
      ['内边距', paddingText(padding)],
      ...data.spacing.map(entry => [entry.label, entry.value])
    ];
    if (data.fontSize) {
      rows.push(['字号 / 行高', data.fontSize + ' / ' + data.lineHeight], ['字重', data.fontWeight]);
    }
    rows.push(['圆角', data.radius]);
    const report = JSON.stringify(rows);
    if (report === lastReport) return;
    lastReport = report;
    properties.replaceChildren(...rows.map(([label, value]) => {
      const cell = document.createElement('div');
      const term = document.createElement('dt');
      const definition = document.createElement('dd');
      term.textContent = label;
      definition.textContent = value;
      cell.append(term, definition);
      return cell;
    }));
  }

  function scheduleMeasurement() {
    if (selected && !frame) frame = requestAnimationFrame(renderMeasurements);
  }

  function select(element) {
    const topic = element.closest(blockSelector);
    const list = candidates.get(topic);
    const index = list.indexOf(element);
    if (selected?.closest(blockSelector) !== topic) {
      selected?.closest(blockSelector).removeAttribute('data-inspecting');
      topic.setAttribute('data-inspecting', '');
      topic.append(guides, inspector);
    }
    selected = element;
    inspector.querySelector('.dev-title').textContent = '研发标注 · ' + measures.name(element);
    stepper.hidden = list.length < 2;
    stepper.querySelector('.dev-count').textContent = (index + 1) + ' / ' + list.length;
    previous.disabled = index === 0;
    next.disabled = index === list.length - 1;
    resizeObserver.disconnect();
    resizeObserver.observe(topic);
    resizeObserver.observe(element);
    resizeObserver.observe(element.parentElement);
    scheduleMeasurement();
  }

  function clearSelection() {
    resizeObserver.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    selected?.closest(blockSelector).removeAttribute('data-inspecting');
    selected = null;
    guides.remove();
    inspector.remove();
    empty.remove();
    candidates.clear();
  }

  function inspectPage() {
    clearSelection();
    if (!enabled) return;
    const section = main.querySelector(':scope > section:not([hidden])');
    if (!section) return;
    for (const topic of section.querySelectorAll(':is([data-topic], .panel, .example):not([hidden])')) {
      const list = measures.targets(topic);
      if (list.length) candidates.set(topic, list);
    }
    const elements = [...candidates.values()].flat();
    if (!elements.length) {
      section.append(empty);
      return;
    }
    const headerBottom = document.querySelector('.catalog-header').getBoundingClientRect().bottom;
    const firstInView = elements.find(element => {
      const box = element.getBoundingClientRect();
      return box.top >= headerBottom && box.top < window.innerHeight;
    });
    select(firstInView || elements[0]);
  }

  function hitTarget(origin) {
    if (!enabled || inspector.contains(origin)) return null;
    const list = candidates.get(origin.closest(blockSelector));
    if (!list) return null;
    const control = origin.closest('label')?.control;
    if (control && list.includes(control)) return control;
    // Start at the pointer so nested items can be measured separately from their container.
    for (let node = origin; node && node !== main; node = node.parentElement) {
      if (list.includes(node)) return node;
    }
    return null;
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', String(enabled));
    inspectPage();
  });
  main.addEventListener('catalogchange', inspectPage);
  main.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const element = hitTarget(event.target);
    if (element && element !== selected) select(element);
  }, true);
  main.addEventListener('focusin', event => {
    const element = hitTarget(event.target);
    if (element && element !== selected) select(element);
  });
  main.addEventListener('click', event => {
    const element = hitTarget(event.target);
    if (!element) return;
    event.preventDefault();
    event.stopPropagation();
    if (element !== selected) select(element);
  }, true);
  stepper.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const list = candidates.get(selected.closest(blockSelector));
    select(list[list.indexOf(selected) + (button === next ? 1 : -1)]);
    if (button.disabled) (button === next ? previous : next).focus({preventScroll: true});
  });
  window.addEventListener('resize', scheduleMeasurement);
  main.addEventListener('scroll', scheduleMeasurement, true);
  document.fonts?.ready.then(scheduleMeasurement);
  toggle.hidden = false;
})();
