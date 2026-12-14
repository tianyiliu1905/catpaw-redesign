/* Shared Toast V2. Each item owns its countdown; queued items have no timer. */
(function (root) {
  'use strict';
  // A navigation link extends the reading time but does not add a dismiss button.
  function toastPolicy({icon, actions, link, persistent, close}) {
    if (icon === 'loading') return {duration:Infinity, close:false};
    if (persistent) return {duration:Infinity, close:!!close};
    const actionable = Boolean(actions?.length);
    return {
      duration:actions?.some(action => action.busy) ? Infinity : (actionable || link ? 10000 : 5000),
      close:actionable
    };
  }

  function createQueue(mount, clock = {now:()=>Date.now(), set:(fn,ms)=>setTimeout(fn,ms), clear:id=>clearTimeout(id)}) {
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
        list.splice(list.indexOf(item),1);
        view?.remove();
        if (waiting.length && visible.length < 3) waiting.shift().open();
      }
      const item = {update, close, pause, open() {
        visible.unshift(item);
        view = mount(item);
        view.render(item.options);
        resume();
      }};
      update(options);
      if (visible.length < 3) item.open();
      else waiting.push(item);
      return item;
    }
    return {show};
  }

  function element(tag, className, label) {
    const node = document.createElement(tag);
    node.className = className;
    if (label != null) node.textContent = label;
    if (tag === 'button') node.type = 'button';
    return node;
  }
  function icon(name) {
    const glyph = element('span','toast-glyph');
    glyph.dataset.icon = name;
    glyph.setAttribute('aria-hidden','true');
    return glyph;
  }
  function details(title, lines) {
    const dialog = element('dialog','file-details-dialog toast-details');
    dialog.setAttribute('aria-label',title);
    const done = element('button','ds-button primary','知道了');
    done.onclick = () => dialog.close();
    dialog.append(element('h2','',title), ...lines.map(line=>element('p','',line)), done);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    return new Promise(resolve => dialog.addEventListener('close',()=>resolve(),{once:true}));
  }

  function mount(host, item) {
    const el = element('div','catpaw-toast');
    el.setAttribute('role','group');
    host.prepend(el);
    let observer, current, refit;
    el.onmouseenter = () => item.pause('hover',true);
    el.onmouseleave = () => item.pause('hover',false);
    el.onfocusin = () => item.pause('focus',true);
    el.onfocusout = event => { if (!el.contains(event.relatedTarget)) item.pause('focus',false); };
    function render(options) {
      current = options;
      observer?.disconnect();
      refit = null;
      const body = element('div','toast-body');
      const copy = element('div','toast-message');
      copy.setAttribute('role','status');
      copy.setAttribute('aria-atomic','true');
      body.append(icon(options.icon || 'success'), copy);
      const actions = element('div','toast-actions');
      el.replaceChildren(body);
      const open = async (run) => {
        item.pause('details',true);
        try { await run(); } finally { item.pause('details',false); }
      };
      function link(config) {
        const a = element('a','toast-link',config.label);
        a.href = '#';
        a.onclick = event => { event.preventDefault(); open(config.run); };
        return a;
      }
      const text = options.message;
      copy.append(text);
      if (options.link) copy.append(link(options.link), options.after || '');
      for (const action of options.actions || []) {
        const btn = element('button','ds-button toast-action' + (action.outline ? '' : ' secondary'),action.label);
        function busy() {
          btn.disabled = true;
          btn.setAttribute('aria-busy','true');
          btn.replaceChildren(icon('loading-small'),action.loadingLabel || '处理中');
          refit?.();
        }
        if (action.busy) busy();
        btn.onclick = async () => {
          if (btn.disabled) return;
          if (action.inspect) return open(action.run);
          item.pause('running',true);
          btn.disabled = true;
          try {
            const result = action.run();
            if (result?.then && current === options) busy();
            const next = await result;
            if (current !== options) return;
            if (next === false) render(options);
            else if (next?.message) item.update(next);
            else item.close();
          } catch {
            if (current === options) item.update({...options, icon:'error', message:'操作失败，请重试。', link:null});
          } finally { item.pause('running',false); }
        };
        actions.append(btn);
      }
      if (toastPolicy(options).close) {
        const close = element('button','icon-btn toast-close');
        close.setAttribute('aria-label','关闭通知');
        close.append(icon('close'));
        close.onclick = item.close;
        actions.append(close);
      }
      if (actions.childElementCount) el.append(actions);
      if (el.matches(':hover')) item.pause('hover',true);
      // Keep the full text accessible even when three lines cannot fit.
      if (!options.link) {
        const full = [...text];
        let lastWidth;
        function fit() {
          if (!host.clientWidth || lastWidth === host.clientWidth) return;
          lastWidth = host.clientWidth;
          copy.textContent = text;
          const height = parseFloat(getComputedStyle(copy).lineHeight) * 3;
          if (copy.scrollHeight <= height) return;
          const more = link({label:'详情',run:()=>details('通知详情',[text])});
          const prefix = document.createTextNode('');
          copy.replaceChildren(prefix,more);
          let low = 0, high = full.length;
          while (low < high) {
            const mid = Math.ceil((low+high)/2);
            prefix.data = full.slice(0,mid).join('')+'…';
            if (copy.scrollHeight <= height) low = mid;
            else high = mid-1;
          }
          prefix.data = low ? full.slice(0,low).join('')+'…' : '';
        }
        refit = () => { lastWidth = null; fit(); };
        observer = new ResizeObserver(fit);
        observer.observe(host);
        fit();
      }
    }
    return {render,remove(){ current = null; observer?.disconnect(); el.remove(); }};
  }

  let queue;
  function show(options) {
    if (!queue) {
      const host = element('div','catpaw-toasts');
      (document.getElementById('window') || document.body).append(host);
      queue = createQueue(item=>mount(host,item));
    }
    return queue.show(options);
  }
  function feedback(message, icon = 'success') {
    return show({message,icon,key:message});
  }
  function removed(names, restore) {
    return show({message:names.length > 1 ? '已将 '+names.length+' 项移入' : '已移入',
      link:{label:'回收站',run:()=>details('本次移入回收站',names)},
      actions:[{label:'恢复',run:restore}]});
  }
  const api = {show,feedback,removed,details,createQueue,mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = {...api,toastPolicy};
  else root.CatPawToast = api;
})(typeof window === 'undefined' ? globalThis : window);
