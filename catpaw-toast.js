/* Shared floating Toast controller backed by visual_design's .ds-toast styles. */
(function (root) {
  'use strict';

  const ICON_PATHS = {
    success: './assets/toast/success.svg',
    error: './assets/toast/error.svg',
    warning: './assets/toast/warning.svg',
    info: './assets/toast/info.svg',
    loading: './assets/toast/loading.svg',
    'loading-small': './assets/toast/loading-sm.svg',
    archive: './assets/toast/archive.svg',
    trash: './assets/toast/trash.svg',
    offline: './assets/toast/offline.svg',
    close: './assets/toast/close.svg',
  };
  const DARK_INK_ICONS = new Set(['archive', 'trash', 'offline']);

  function toastPolicy({ icon, actions, persistent, close }) {
    if (icon === 'loading') return { duration: Infinity, close: false };
    if (persistent) return { duration: Infinity, close: !!close };
    const actionable = Boolean(actions?.length);
    return {
      duration: actions?.some(action => action.busy) ? Infinity : (actionable ? 6000 : 3000),
      close: close ?? actionable,
    };
  }

  function createQueue(mount, clock = { now: () => Date.now(), set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) }) {
    const visible = [], waiting = [];
    function show(options) {
      const existing = options.key && [...visible, ...waiting].find(item => item.options.key === options.key);
      if (existing) { existing.update(options); return existing; }
      let timer, start, remaining, view, closed = false;
      const pauses = new Set();
      function stop() {
        if (timer == null) return;
        clock.clear(timer);
        remaining = Math.max(0, remaining - (clock.now() - start));
        timer = null;
      }
      function resume() {
        if (closed || !view || remaining === Infinity || pauses.size || timer != null) return;
        start = clock.now();
        timer = clock.set(close, remaining);
      }
      function pause(reason, value) {
        if (value) { pauses.add(reason); stop(); }
        else { pauses.delete(reason); resume(); }
      }
      function update(next) {
        if (closed) return;
        stop();
        item.options = next;
        remaining = toastPolicy(next).duration;
        if (view) {
          pauses.clear();
          view.render(next);
          resume();
        }
      }
      function close() {
        if (closed) return;
        closed = true;
        stop();
        const list = view ? visible : waiting;
        const idx = list.indexOf(item);
        if (idx !== -1) list.splice(idx, 1);
        view?.remove();
        if (waiting.length && visible.length < 3) waiting.shift().open();
      }
      const item = {
        update, close, pause,
        open() {
          visible.unshift(item);
          view = mount(item);
          view.render(item.options);
          resume();
        },
      };
      update(options);
      if (visible.length < 3) item.open();
      else waiting.push(item);
      return item;
    }
    return { show };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
  }

  function renderIcon(name) {
    const key = ICON_PATHS[name] ? name : 'info';
    const classes = ['ds-toast-icon'];
    if (key === 'loading') classes.push('is-spinning');
    if (DARK_INK_ICONS.has(key)) classes.push('is-dark-ink');
    const wrap = el('span', classes.join(' '));
    wrap.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = ICON_PATHS[key];
    img.alt = '';
    img.width = 18;
    img.height = 18;
    wrap.append(img);
    return wrap;
  }

  function mount(host, item) {
    const toastEl = el('div', 'ds-toast');
    toastEl.setAttribute('role', 'group');
    host.prepend(toastEl);

    function render(options) {
      const content = el('div', 'ds-toast-content');
      const message = el('p', 'ds-toast-message');
      message.setAttribute('role', 'status');
      message.setAttribute('aria-atomic', 'true');
      message.append(options.message || '');
      if (options.link) {
        const link = el('a', 'ds-toast-link', options.link.label);
        link.href = '#';
        link.onclick = event => {
          event.preventDefault();
          options.link.run?.();
        };
        message.append(link, options.after || '');
      }
      content.append(renderIcon(options.icon || 'success'), message);

      const { close: dismissible } = toastPolicy(options);
      const hasActions = Boolean(options.actions?.length);
      toastEl.replaceChildren(content);

      if (hasActions || dismissible) {
        const actionsWrap = el('div', 'ds-toast-actions');
        if (hasActions) {
          const buttonsWrap = el('div', 'ds-toast-buttons');
          for (const action of options.actions) {
            const btn = el('button', 'ds-toast-btn' + (action.outline ? ' ds-toast-btn-outline' : ''), action.label);
            if (action.busy) {
              btn.disabled = true;
              btn.classList.add('is-loading');
              btn.setAttribute('aria-busy', 'true');
              const spinner = el('span', 'ds-toast-btn-spinner');
              const img = document.createElement('img');
              img.src = ICON_PATHS['loading-small'];
              img.alt = '';
              img.width = 14;
              img.height = 14;
              spinner.append(img);
              btn.replaceChildren(spinner, action.loadingLabel || action.label);
            }
            btn.onclick = () => {
              if (btn.disabled) return;
              const result = action.run?.();
              if (result && typeof result === 'object' && 'message' in result) {
                item.update(result);
              } else if (result !== false) {
                item.close();
              }
            };
            buttonsWrap.append(btn);
          }
          actionsWrap.append(buttonsWrap);
        }
        if (dismissible) {
          const closeBtn = el('button', 'ds-toast-close');
          closeBtn.setAttribute('aria-label', '关闭');
          const img = document.createElement('img');
          img.src = ICON_PATHS.close;
          img.alt = '';
          img.width = 16;
          img.height = 16;
          closeBtn.append(img);
          closeBtn.onclick = () => item.close();
          actionsWrap.append(closeBtn);
        }
        toastEl.append(actionsWrap);
      }
    }

    toastEl.addEventListener('pointerenter', () => item.pause('hover', true));
    toastEl.addEventListener('pointerleave', () => item.pause('hover', false));
    toastEl.addEventListener('focusin', () => item.pause('focus', true));
    toastEl.addEventListener('focusout', event => {
      if (!toastEl.contains(event.relatedTarget)) item.pause('focus', false);
    });

    return {
      render,
      remove() { toastEl.remove(); },
    };
  }

  let stack = null;
  let queue = null;
  function ensureQueue() {
    if (queue) return queue;
    stack = el('div', 'ds-toast-stack');
    document.body.append(stack);
    queue = createQueue(item => mount(stack, item));
    return queue;
  }

  function show(options) {
    return ensureQueue().show(options);
  }

  function feedback(message, icon = 'success') {
    return show({ message, icon });
  }

  const api = { show, feedback, createQueue, mount, toastPolicy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CatPawToast = api;
})(typeof window === 'undefined' ? globalThis : window);
