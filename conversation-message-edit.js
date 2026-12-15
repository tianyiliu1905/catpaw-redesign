/* History-message editing for the local CatPaw demo; no generation or file rollback. */
(function (root) {
  'use strict';
  const normalize = value => String(value ?? '').replace(/\r\n?/g, '\n');
  function createMessageStore() {
    let sequence = 0;
    const records = new Map();
    return {
      register(message) {
        const id = `message-${++sequence}`;
        records.set(id, {...message, rawText:normalize(message.rawText ?? message.text),
          attachments:[...(message.attachments || [])], references:[...(message.references || [])],
          skills:[...(message.skills || [])], knowledge:[...(message.knowledge || [])], connectors:[...(message.connectors || [])]});
        return id;
      },
      get:id => records.get(id),
      remove:id => records.delete(id),
    };
  }
  function canSend(original, value) {
    const text = normalize(value);
    return text !== original.rawText && Boolean(text.trim() || original.attachments?.length || original.references?.length);
  }
  function editPayload(original, value) {
    const rawText = normalize(value);
    const text = [rawText, ...(original.knowledge || []).map(name => `知识库:${name}`),
      ...(original.skills || []).map(name => `skill:${name}`), ...(original.connectors || []).map(name => `MCP:${name}`)]
      .filter(Boolean).join(' ');
    return {...original, text, rawText, attachments:[...(original.attachments || [])], references:[...(original.references || [])]};
  }

  function createController({thread, scroll, readMessage, getRestriction, onSend, onFeedback, onStart=()=>{}}) {
    let active = null;
    const doc = thread.ownerDocument;
    function preserveTop(node, action) {
      const top = node.getBoundingClientRect().top;
      action();
      scroll.scrollTop += node.getBoundingClientRect().top - top;
    }
    function resize() {
      if (!active) return;
      const {input} = active;
      const style = doc.defaultView.getComputedStyle(input);
      const line = parseFloat(style.lineHeight);
      const inset = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      input.style.height = 'auto';
      input.style.height = `${Math.max(3 * line + inset, Math.min(input.scrollHeight, 10 * line + inset))}px`;
      input.classList.toggle('is-overflowing', input.scrollHeight > input.clientHeight);
    }
    function update() {
      if (!active) return;
      active.send.disabled = !canSend(active.original, active.input.value) || Boolean(getRestriction());
      resize();
    }
    function cancel(restoreFocus = true) {
      if (!active) return;
      const previous = active;
      active = null;
      preserveTop(previous.node, () => {
        previous.form.remove();
        previous.hiddenText?.classList.remove('message-edit-hidden');
        previous.node.classList.remove('is-editing');
      });
      if (restoreFocus && previous.trigger.isConnected) previous.trigger.focus({preventScroll:true});
    }
    function submit() {
      if (!active || !canSend(active.original, active.input.value)) return false;
      const reason = getRestriction();
      if (reason) { refreshAvailability(); return false; }
      const previous = active;
      if (onSend(previous.node, editPayload(previous.original, previous.input.value)) === false) return false;
      active = null;
      previous.form.remove();
      previous.hiddenText?.classList.remove('message-edit-hidden');
      previous.node.classList.remove('is-editing');
      refreshAvailability();
      return true;
    }
    function start(node, trigger) {
      const reason = getRestriction();
      if (reason) { refreshAvailability(); return false; }
      const original = readMessage(node);
      if (!original) { onFeedback('暂时无法读取这条消息，请重新打开对话后再试。'); return false; }
      cancel(false);
      onStart();
      const body = node.querySelector('.conversation-message-body');
      const bubble = body.querySelector('.message-bubble');
      const annotated = bubble?.classList.contains('sent-annotation-bubble');
      const hiddenText = annotated ? bubble.querySelector('.sent-annotation-prose') : bubble;
      const form = doc.createElement('form');
      form.className = 'conversation-message-editor';
      form.setAttribute('aria-label', '编辑历史消息');
      const hintId = `${node.dataset.messageId}-edit-hint`;
      const fullHint = '发送后将从此处重新开始对话，当前消息之后的对话记录将被移除，暂无法恢复。已有文件和产物不会回滚。';
      // Existing info glyph: icon-preview.html / info, 24-grid outline.
      form.innerHTML = `<textarea class="message-edit-input" rows="3" aria-label="编辑消息内容" aria-describedby="${hintId}" spellcheck="false"></textarea>
        <div class="message-edit-footer"><p class="message-edit-hint"><span class="message-edit-info" tabindex="0" role="img" aria-label="${fullHint}" data-tooltip="${fullHint}" data-tooltip-placement="top"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span><span class="message-edit-hint-copy">发送后将从此处重新开始，后续对话无法恢复</span></p>
        <div class="message-edit-actions"><button type="button" class="ds-button" data-edit-cancel>取消</button><button type="submit" class="ds-button primary" data-edit-send disabled>发送</button></div></div>
        <p id="${hintId}" class="message-edit-description">${fullHint}</p>`;
      const input = form.querySelector('textarea');
      const send = form.querySelector('[data-edit-send]');
      input.value = original.rawText;
      active = {node, trigger, original, form, input, send, hiddenText};
      preserveTop(node, () => {
        node.classList.add('is-editing');
        hiddenText?.classList.add('message-edit-hidden');
        if (annotated) bubble.insertAdjacentElement('afterend', form);
        else body.insertBefore(form, bubble || body.firstChild);
        update();
      });
      form.addEventListener('submit', event => {event.preventDefault();submit();});
      send.addEventListener('click', event => {event.preventDefault();submit();});
      form.querySelector('[data-edit-cancel]').addEventListener('click', () => cancel());
      input.addEventListener('input', update);
      input.addEventListener('compositionend', update);
      input.addEventListener('keydown', event => {
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key === 'Escape') {event.preventDefault();event.stopPropagation();cancel();}
        else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {event.preventDefault();submit();}
      });
      input.addEventListener('scroll', () => {
        input.classList.add('is-scrolling');
        clearTimeout(form.scrollTimer);
        form.scrollTimer = setTimeout(() => input.classList.remove('is-scrolling'), 180);
      }, {passive:true});
      input.focus({preventScroll:true});
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollTop = 0;
      return true;
    }
    function refreshAvailability() {
      const reason = getRestriction();
      thread.querySelectorAll('[data-message-action="edit"]').forEach(button => {
        button.hidden = Boolean(reason);
        button.removeAttribute('aria-disabled');
        if (button.title !== '编辑') button.title = '编辑';
        button.dataset.tooltip = '编辑';
      });
      if (active) active.send.disabled = Boolean(reason) || !canSend(active.original, active.input.value);
    }
    function handleOutsideInteraction(event) {
      if (!active || active.form.contains(event.target)) return;
      if (normalize(active.input.value) === active.original.rawText) {
        if (event.type === 'click') cancel(false);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    }
    doc.addEventListener('pointerdown', handleOutsideInteraction, true);
    doc.addEventListener('click', handleOutsideInteraction, true);

    thread.addEventListener('click', event => {
      const trigger = event.target.closest('[data-message-action="edit"]');
      if (trigger && thread.contains(trigger)) start(trigger.closest('.user-message'), trigger);
    });
    thread.addEventListener('pointerover', refreshAvailability);
    thread.addEventListener('focusin', refreshAvailability);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(thread);
    if (typeof MutationObserver !== 'undefined') new MutationObserver(refreshAvailability).observe(thread,
      {childList:true, subtree:true, attributes:true, attributeFilter:['data-stage-frame','data-global-state','data-recovery-stage','data-wvc-phase','data-browser-stage','data-execution-frame']});
    return {cancel, refreshAvailability, get editing(){return Boolean(active);}};
  }
  const api = {createMessageStore, canSend, editPayload, createController};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CatPawMessageEdit = api;
})(typeof window !== 'undefined' ? window : globalThis);
