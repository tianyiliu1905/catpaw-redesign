(() => {
  "use strict";

  const alignmentLabels = ['左上', '上中', '右上', '左中', '居中', '右中', '左下', '下中', '右下'];
  const sizeLabels = [['fixed', '固定'], ['auto', '自适应'], ['fill', '充满']];
  const icons = {
    left: '<path d="M3 4h11M3 8h7M3 12h11"/>',
    center: '<path d="M2.5 4h11M4.5 8h7M2.5 12h11"/>',
    right: '<path d="M2 4h11M6 8h7M2 12h11"/>',
    justify: '<path d="M2.5 4h11M2.5 8h11M2.5 12h11"/>',
    width: '<path d="M1.5 3v10m13-10v10M4 8h8m-6-2L4 8l2 2m4-4 2 2-2 2"/>',
    height: '<path d="M3 1.5h10m-10 13h10M8 4v8m-2-6 2-2 2 2m-4 4 2 2 2-2"/>',
    horizontal: '<path d="M1.5 4v8m13-8v8M5 3h6v10H5z"/>',
    vertical: '<path d="M4 1.5h8m-8 13h8M3 5h10v6H3z"/>',
    tag: '<path d="m6 2-2 12m8-12-2 12M2 6h12M1.5 10H14"/>',
    chevron: '<path d="m3 5.5 5 5 5-5"/>',
    close: '<path d="m4 4 8 8m0-8-8 8"/>',
    check: '<path d="m2.5 8 3.5 3.5 7.5-8"/>'
  };

  function icon(name) {
    return `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  }

  function row(label, content, className = '') {
    return `<div class="property-inspector-row"><span class="property-inspector-label${label ? '' : ' property-inspector-spacer'}">${label}</span><div class="property-inspector-fields ${className}">${content}</div></div>`;
  }

  function section(title, contents) {
    return `<section class="property-inspector-section"><h3 class="property-inspector-heading">${title}</h3>${contents}</section>`;
  }

  function segments(name, label, options) {
    const buttons = options.map(([value, title, display]) =>
      `<button type="button" data-prop="${name}" data-value="${value}" aria-label="${title}" title="${title}" aria-pressed="false">${display || title}</button>`
    );
    return `<div class="property-inspector-segments" role="group" aria-label="${label}">${buttons.join('')}</div>`;
  }

  function field(name, label, {prefix = '', type = 'number', min = '', max = ''} = {}) {
    const limits = `min="${min}" max="${max}" step="any"`;
    return `<label class="property-inspector-control">${prefix ? `<span class="property-inspector-prefix" aria-hidden="true">${prefix}</span>` : ''}<input type="${type}" data-prop="${name}" aria-label="${label}" title="${label}" ${type === 'number' ? limits : ''}></label>`;
  }

  function select(name, label, choices) {
    const options = choices.map(([value, text]) => `<option value="${value}">${text}</option>`);
    return `<label class="property-inspector-control"><select data-prop="${name}" aria-label="${label}" title="${label}">${options.join('')}</select></label>`;
  }

  function color(name, label) {
    return `<div class="property-inspector-control property-inspector-color"><input type="color" data-swatch="${name}" aria-label="选择${label}" title="选择${label}"><input type="text" data-prop="${name}" aria-label="${label}" title="${label}" spellcheck="false"></div>`;
  }

  function dimension(name, label) {
    return row(label, segments(`${name}Mode`, `${label}模式`, sizeLabels)
      + field(name, `${label}（px）`, {prefix: icon(name), min: 0}), 'property-inspector-dimensions');
  }

  function spacing(name, label, min = '') {
    return row(label, field(`${name}X`, `水平${label}（px）`, {prefix: icon('horizontal'), min})
      + field(`${name}Y`, `垂直${label}（px）`, {prefix: icon('vertical'), min}));
  }

  function panelMarkup() {
    const size = dimension('width', '宽度') + dimension('height', '高度') + spacing('margin', '外边距') + spacing('padding', '内边距', 0);
    const cells = alignmentLabels.map((label, index) =>
      `<button type="button" class="property-inspector-align-cell" data-prop="alignment" data-value="${index}" title="${label}" aria-label="${label}" aria-pressed="false"><span></span></button>`
    );
    const layout = row('布局与方向', segments('layout', '布局与方向', [['none', '无'], ['row', '横排'], ['column', '竖排']]))
      + row('', field('gap', '元素间距（px）', {prefix: '↔', min: 0}))
      + row('', `<div class="property-inspector-alignment" role="group" aria-label="布局对齐">${cells.join('')}</div>`);
    const textAlign = segments('textAlign', '文本对齐', [
      ['left', '左对齐', icon('left')], ['center', '居中对齐', icon('center')], ['right', '右对齐', icon('right')], ['justify', '两端对齐', icon('justify')]
    ]);
    const decoration = segments('decoration', '文本修饰', [
      ['clear', '无修饰', '—'], ['underline', '下划线', '<u>U</u>'], ['line-through', '删除线', '<s>S</s>'], ['italic', '斜体', '<i>I</i>'], ['bold', '加粗', '<b>B</b>']
    ]);
    const contents = row('填充文本', field('text', '填充文本', {type: 'text'}))
      + row('文本颜色', color('color', '文本颜色'))
      + row('字体', select('fontFamily', '字体', [['system-ui, sans-serif', 'UI Sans Serif'], ['Georgia, serif', 'Serif'], ['ui-monospace, monospace', 'Monospace']]))
      + row('字号与字重', field('fontSize', '字号（px）', {prefix: 'Aa', min: 0}) + select('fontWeight', '字重', [
        ['100', 'Thin'], ['200', 'Extra Light'], ['300', 'Light'], ['400', 'Normal'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['800', 'Extra Bold'], ['900', 'Black']
      ]))
      + row('对齐与修饰', textAlign + decoration, 'is-stacked')
      + row('填充颜色', color('backgroundColor', '填充颜色'))
      + row('边框', color('borderColor', '边框颜色') + field('borderWidth', '边框宽度（px）', {prefix: '☰', min: 0}))
      + row('圆角与透明度', field('radius', '圆角（px）', {prefix: '◰', min: 0}) + field('opacity', '透明度（%）', {prefix: '%', min: 0, max: 100}));
    return `<div class="property-inspector-body">
      <span class="property-inspector-tag">${icon('tag')}<span data-element-tag></span></span>
      ${section('尺寸', size)}${section('布局', layout)}${section('内容与样式', contents)}
      <details class="property-inspector-advanced"><summary>高级${icon('chevron')}</summary>${row('TailwindCSS', '<code data-utilities></code>')}</details>
    </div><footer class="property-inspector-footer"><button type="button" data-action="cancel">${icon('close')}取消</button><button type="button" data-action="apply" disabled>${icon('check')}应用</button></footer>`;
  }

  function numberValue(value) {
    const number = parseFloat(value);
    return Number.isFinite(number) ? String(Math.round(number * 100) / 100) : '';
  }

  function allEqual(values) {
    return values.every(value => value === values[0]) ? values[0] : '';
  }

  function dimensionMode(element, name) {
    const specified = element.style[name] || element.computedStyleMap?.().get(name)?.toString() || '';
    if (specified === '100%') return 'fill';
    if (/^(auto|fit-content|max-content|min-content)$/.test(specified)) return 'auto';
    return 'fixed';
  }

  function editableText(element, selectedText) {
    if (selectedText?.nodeType === 3 && element.contains(selectedText)) return selectedText;
    const text = Array.from(element.childNodes).filter(node => node.nodeType === 3 && node.nodeValue.trim());
    if (text.length === 1) return text[0];
    if (!element.children.length && !/^(img|input|textarea|select|iframe|br|hr|canvas|video|audio|svg|path|image)$/i.test(element.localName)) {
      return element.firstChild?.nodeType === 3 ? element.firstChild : element;
    }
    return null;
  }

  function readableColor(value) {
    const match = /^rgb\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)\s*\)$/.exec(value);
    if (match) return '#' + match.slice(1).map(n => Math.round(Number(n)).toString(16).padStart(2, '0')).join('');
    return value === 'rgba(0, 0, 0, 0)' ? 'transparent' : value;
  }

  function flexPosition(value) {
    if (value === 'center') return 1;
    if (value === 'flex-end' || value === 'end' || value === 'right') return 2;
    if (value === 'flex-start' || value === 'start' || value === 'normal' || value === 'left') return 0;
    return -1;
  }

  function readProperties(element, textTarget) {
    const style = element.ownerDocument.defaultView.getComputedStyle(element);
    const bounds = element.getBoundingClientRect();
    const isFlex = style.display.includes('flex');
    const vertical = style.flexDirection.startsWith('column');
    const main = flexPosition(style.justifyContent);
    const cross = flexPosition(style.alignItems);
    const alignment = main < 0 || cross < 0 ? '' : String(vertical ? main * 3 + cross : cross * 3 + main);
    let textAlign = style.textAlign;
    if (textAlign === 'start') textAlign = style.direction === 'rtl' ? 'right' : 'left';
    if (textAlign === 'end') textAlign = style.direction === 'rtl' ? 'left' : 'right';
    const paired = (first, second) => allEqual([style[first], style[second]]);
    const pixel = value => /^-?[\d.]+px$/.test(value) ? numberValue(value) : '';
    return {
      widthMode: dimensionMode(element, 'width'),
      heightMode: dimensionMode(element, 'height'),
      width: pixel(style.width) || numberValue(bounds.width),
      height: pixel(style.height) || numberValue(bounds.height),
      marginX: pixel(paired('marginLeft', 'marginRight')),
      marginY: pixel(paired('marginTop', 'marginBottom')),
      paddingX: pixel(paired('paddingLeft', 'paddingRight')),
      paddingY: pixel(paired('paddingTop', 'paddingBottom')),
      layout: isFlex ? (vertical ? 'column' : 'row') : 'none',
      gap: style.gap === 'normal' ? '0' : pixel(paired('rowGap', 'columnGap')),
      alignment: isFlex ? alignment : '',
      text: textTarget ? textTarget.textContent : '',
      color: readableColor(style.color),
      fontFamily: style.fontFamily,
      fontSize: pixel(style.fontSize),
      fontWeight: style.fontWeight,
      textAlign,
      textDecoration: style.textDecorationLine || 'none',
      fontStyle: style.fontStyle,
      backgroundColor: readableColor(style.backgroundColor),
      borderColor: readableColor(allEqual(['Top', 'Right', 'Bottom', 'Left'].map(side => style[`border${side}Color`]))),
      borderWidth: pixel(allEqual(['Top', 'Right', 'Bottom', 'Left'].map(side => style[`border${side}Width`]))),
      radius: pixel(allEqual(['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map(corner => style[`border${corner}Radius`]))),
      opacity: numberValue(Number(style.opacity) * 100)
    };
  }

  function writeChanges(element, textTarget, original, draft, displayed) {
    // Plan the CSS declarations first. Applying one can change the computed
    // starting value of another, particularly for flex layout and dimensions.
    const style = {};
    const changed = key => original[key] !== draft[key] || displayed[key] !== draft[key];
    const computed = element.ownerDocument.defaultView.getComputedStyle(element);
    for (const name of ['width', 'height']) {
      const mode = draft[`${name}Mode`];
      if (changed(`${name}Mode`) || (mode === 'fixed' && changed(name))) {
        // Inline text needs a box before a fixed or filled dimension can take effect.
        if (mode !== 'auto' && computed.display === 'inline' && draft.layout === 'none') style.display = 'inline-block';
        style[name] = mode === 'fixed' ? `${draft[name]}px` : mode === 'fill' ? '100%' : 'auto';
      }
    }
    for (const prop of ['padding', 'margin']) {
      for (const [axis, sides] of [['X', ['Left', 'Right']], ['Y', ['Top', 'Bottom']]]) {
        const key = `${prop}${axis}`;
        if (changed(key)) sides.forEach(side => { style[`${prop}${side}`] = `${draft[key]}px`; });
      }
    }
    if (changed('layout')) {
      if (draft.layout === 'none') {
        style.display = 'block';
      } else {
        style.display = computed.display.startsWith('inline') ? 'inline-flex' : 'flex';
        style.flexDirection = draft.layout;
      }
    }
    if (draft.layout !== 'none') {
      if (changed('gap')) style.gap = `${draft.gap}px`;
      if (draft.alignment !== '' && (changed('alignment') || changed('layout'))) {
        const positions = ['flex-start', 'center', 'flex-end'];
        const column = Number(draft.alignment) % 3;
        const row = Math.floor(Number(draft.alignment) / 3);
        style.justifyContent = positions[draft.layout === 'column' ? row : column];
        style.alignItems = positions[draft.layout === 'column' ? column : row];
      }
    }
    for (const key of ['color', 'fontFamily', 'fontWeight', 'textAlign', 'fontStyle', 'backgroundColor', 'borderColor']) {
      if (changed(key)) style[key] = draft[key];
    }
    if (changed('textDecoration')) style.textDecorationLine = draft.textDecoration;
    if (changed('fontSize')) style.fontSize = `${draft.fontSize}px`;
    if (changed('borderWidth')) {
      if (Number(draft.borderWidth) > 0 && ['Top', 'Right', 'Bottom', 'Left'].every(side => computed[`border${side}Style`] === 'none')) {
        style.borderStyle = 'solid';
      }
      style.borderWidth = `${draft.borderWidth}px`;
    }
    if (changed('radius')) style.borderRadius = `${draft.radius}px`;
    if (changed('opacity')) style.opacity = String(Number(draft.opacity) / 100);

    const edits = [];
    for (const [name, value] of Object.entries(style)) {
      const property = name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
      let from = element.style[name];
      if (!from && (name === 'width' || name === 'height')) {
        // The resolved pixel length can be identical for fixed, auto and 100%.
        from = element.computedStyleMap?.().get(name)?.toString();
      }
      from ||= computed[name] || '';
      const isColor = name === 'color' || name.endsWith('Color');
      if (isColor) from = readableColor(from);
      if (from !== value || displayed !== original) edits.push({property, from, to:value});
    }
    if (changed('text') && textTarget && element.contains(textTarget) && (textTarget.nodeType === 3 || !element.children.length)) {
      const from = textTarget.textContent;
      if (from !== draft.text || displayed !== original) edits.push({property:'textContent', from, to:draft.text});
      textTarget.textContent = draft.text;
    }
    Object.assign(element.style, style);
    return edits;
  }

  function utilityText(values) {
    const arbitrary = (utility, value) => `${utility}-[${String(value).replace(/\s+/g, '_')}]`;
    const pixels = (utility, number) => arbitrary(utility, `${number}px`);
    const size = (utility, key) => {
      if (values[`${key}Mode`] === 'auto') return `${utility}-auto`;
      if (values[`${key}Mode`] === 'fill') return `${utility}-full`;
      return pixels(utility, values[key]);
    };
    const tokens = [size('w', 'width'), size('h', 'height')];
    for (const [key, utility] of [['marginX', 'mx'], ['marginY', 'my'], ['paddingX', 'px'], ['paddingY', 'py']]) {
      if (values[key] !== '') tokens.push(pixels(utility, values[key]));
    }
    if (values.layout !== 'none') {
      tokens.push('flex', values.layout === 'column' ? 'flex-col' : 'flex-row');
      if (values.gap !== '') tokens.push(pixels('gap', values.gap));
      if (values.alignment !== '') {
        const col = Number(values.alignment) % 3;
        const row = Math.floor(Number(values.alignment) / 3);
        const positions = ['start', 'center', 'end'];
        tokens.push(`justify-${positions[values.layout === 'column' ? row : col]}`, `items-${positions[values.layout === 'column' ? col : row]}`);
      }
    }
    if (values.color) tokens.push(arbitrary('text', values.color));
    if (values.fontSize) tokens.push(pixels('text', values.fontSize));
    if (values.fontFamily) tokens.push(arbitrary('font', values.fontFamily.replace(/"/g, "'")));
    if (values.fontWeight) tokens.push(arbitrary('font', values.fontWeight));
    if (values.textAlign) tokens.push(`text-${values.textAlign}`);
    if (values.textDecoration !== 'none') tokens.push(values.textDecoration);
    if (values.fontStyle === 'italic') tokens.push('italic');
    if (values.backgroundColor) tokens.push(arbitrary('bg', values.backgroundColor));
    if (values.borderColor) tokens.push(arbitrary('border', values.borderColor));
    if (values.borderWidth !== '') tokens.push(pixels('border', values.borderWidth));
    if (values.radius !== '') tokens.push(pixels('rounded', values.radius));
    tokens.push(arbitrary('opacity', Number(values.opacity) / 100));
    return tokens.join(' ');
  }

  function create(panel, callbacks = {}) {
    panel.innerHTML = panelMarkup();
    panel.hidden = true;
    const body = panel.querySelector('.property-inspector-body');
    const controls = Array.from(panel.querySelectorAll('input[data-prop], select[data-prop]'));
    const buttons = Array.from(panel.querySelectorAll('button[data-prop]'));
    const swatches = Array.from(panel.querySelectorAll('[data-swatch]'));
    const applyButton = panel.querySelector('[data-action="apply"]');
    const utilities = panel.querySelector('[data-utilities]');
    const colorContext = panel.ownerDocument.createElement('canvas').getContext('2d');
    let element = null;
    let textTarget = null;
    let original = null;
    let rendered = null;
    let draft = null;
    let lastScrollTop = 0;
    let scrollbarTimer;

    function hideScrollbar() {
      body.classList.remove('is-scrolling');
    }

    body.addEventListener('scroll', () => {
      if (panel.hidden || body.scrollTop === lastScrollTop) return;
      lastScrollTop = body.scrollTop;
      body.classList.add('is-scrolling');
      clearTimeout(scrollbarTimer);
      scrollbarTimer = setTimeout(hideScrollbar, 180);
    }, {passive:true});

    function isPressed(name, value) {
      if (name !== 'decoration') return draft[name] === value;
      if (value === 'italic') return draft.fontStyle === 'italic';
      if (value === 'bold') return Number(draft.fontWeight) >= 700;
      if (value === 'clear') return draft.textDecoration === 'none' && draft.fontStyle === 'normal' && Number(draft.fontWeight) < 700;
      return draft.textDecoration.split(' ').includes(value);
    }

    function setDecoration(value) {
      if (value === 'bold') {
        draft.fontWeight = isPressed('decoration', value) ? '400' : '700';
      } else if (value === 'italic') {
        draft.fontStyle = isPressed('decoration', value) ? 'normal' : 'italic';
      } else if (value === 'clear') {
        draft.fontStyle = 'normal';
        if (Number(draft.fontWeight) >= 700) draft.fontWeight = '400';
        draft.textDecoration = 'none';
      } else {
        const lines = new Set(draft.textDecoration.split(' ').filter(line => line && line !== 'none'));
        if (lines.has(value)) lines.delete(value);
        else lines.add(value);
        draft.textDecoration = Array.from(lines).join(' ') || 'none';
      }
    }

    function hasChange(key) {
      if ((key === 'width' || key === 'height') && draft[`${key}Mode`] !== 'fixed') return false;
      if ((key === 'gap' || key === 'alignment') && draft.layout === 'none') return false;
      if (key === 'text' && !textTarget) return false;
      return original[key] !== draft[key];
    }

    function sync(origin = null) {
      let valid = true;
      controls.forEach(control => {
        const name = control.dataset.prop;
        const value = draft[name];
        if (control !== origin && control.value !== value) control.value = value;
        if (name === 'width' || name === 'height') control.disabled = draft[`${name}Mode`] !== 'fixed';
        if (name === 'gap') control.disabled = draft.layout === 'none';
        if (name === 'text') control.disabled = !textTarget;
        let error = '';
        if (!control.disabled && original[name] !== value) {
          if (control.type === 'number' && value === '') error = '请输入数值';
          if (['color', 'backgroundColor', 'borderColor'].includes(name) && !CSS.supports('color', value)) error = '请输入有效的颜色';
        }
        control.setCustomValidity(error);
        if (!control.disabled && !control.validity.valid) valid = false;
        control.setAttribute('aria-invalid', String(!control.disabled && !control.validity.valid));
      });
      swatches.forEach(swatch => {
        const color = draft[swatch.dataset.swatch];
        if (colorContext && CSS.supports('color', color)) {
          colorContext.fillStyle = '#000000';
          colorContext.fillStyle = color;
          const resolved = readableColor(colorContext.fillStyle);
          swatch.dataset.transparent = String(resolved === 'transparent');
          const rgb = /^rgba\(([\d.]+),\s*([\d.]+),\s*([\d.]+),/.exec(resolved);
          if (rgb) swatch.value = readableColor(`rgb(${rgb.slice(1).join(', ')})`);
          else if (/^#[0-9a-f]{6}$/i.test(resolved)) swatch.value = resolved;
        }
      });
      buttons.forEach(button => {
        const {prop, value} = button.dataset;
        button.setAttribute('aria-pressed', String(isPressed(prop, value)));
        if (prop === 'alignment') button.disabled = draft.layout === 'none';
      });
      applyButton.disabled = !valid || !Object.keys(original).some(hasChange);
      utilities.textContent = utilityText(draft);
    }

    function open(target, selectedText = null, savedChanges = {}, config = {}) {
      if (!target?.style) return;
      const supported = config.supportedProperties;
      panel.querySelectorAll('.property-inspector-control, .property-inspector-segments, .property-inspector-alignment').forEach(group => {
        group.hidden = Boolean(supported && !Array.from(group.querySelectorAll('[data-prop]')).some(control => supported.includes(control.dataset.prop)));
      });
      panel.querySelectorAll('.property-inspector-row').forEach(row => {
        row.hidden = Boolean(supported && !Array.from(row.querySelectorAll('[data-prop]')).some(control => supported.includes(control.dataset.prop)));
      });
      panel.querySelectorAll('.property-inspector-section').forEach(section => {
        section.hidden = !Array.from(section.querySelectorAll('.property-inspector-row')).some(row => !row.hidden);
      });
      panel.querySelector('.property-inspector-advanced').hidden = Boolean(supported);
      buttons.forEach(button => {
        button.hidden = Boolean(config.excludedValues?.[button.dataset.prop]?.includes(button.dataset.value));
      });
      element = target;
      textTarget = editableText(element, selectedText);
      rendered = readProperties(element, textTarget);
      original = Object.keys(savedChanges).length ? {...rendered} : rendered;
      for (const [key, change] of Object.entries(savedChanges)) {
        if (Object.hasOwn(original, key)) original[key] = change.to;
      }
      draft = {...original};
      panel.querySelector('[data-element-tag]').textContent = config.elementTag || element.localName;
      controls.forEach(control => {
        const value = draft[control.dataset.prop];
        if (control.tagName === 'SELECT') {
          control.querySelector('option[data-current]')?.remove();
          if (value && !Array.from(control.options).some(option => option.value === value)) {
            const option = panel.ownerDocument.createElement('option');
            option.dataset.current = '';
            option.value = value;
            option.textContent = value;
            control.prepend(option);
          }
        } else if (control.type === 'number') {
          control.placeholder = value === '' ? '混合' : '';
        }
      });
      panel.querySelector('.property-inspector-advanced').open = false;
      panel.hidden = false;
      body.scrollTop = 0;
      lastScrollTop = body.scrollTop;
      hideScrollbar();
      sync();
    }

    function close() {
      panel.hidden = true;
      element = null;
      textTarget = null;
      draft = null;
      original = null;
      rendered = null;
    }

    function finish(apply) {
      if (!element || (apply && applyButton.disabled)) return;
      const target = element;
      if (!apply) {
        close();
        callbacks.onCancel?.(target);
        return;
      }
      const changes = {};
      for (const key of Object.keys(original).filter(hasChange)) {
        changes[key] = {from: original[key], to: draft[key]};
      }
      const propertyEdits = writeChanges(target, textTarget, rendered, draft, original);
      close();
      callbacks.onApply?.(target, changes, propertyEdits);
    }

    function handleInput(event) {
      const control = event.target;
      const key = control.dataset.swatch || control.dataset.prop;
      if (!draft || !key || !control.matches('input, select')) return;
      draft[key] = control.value;
      sync(control);
    }

    panel.addEventListener('input', handleInput);
    panel.addEventListener('change', handleInput);
    panel.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !draft || button.disabled) return;
      const {action, prop, value} = button.dataset;
      if (action) {
        finish(action === 'apply');
      } else if (prop) {
        if (prop === 'decoration') setDecoration(value);
        else draft[prop] = value;
        sync();
      }
    });
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape' && draft && !event.defaultPrevented) {
        event.stopPropagation();
        event.preventDefault();
        finish(false);
      }
    });
    return {open, close};
  }

  globalThis.ArtifactProperties = {create};
})();
