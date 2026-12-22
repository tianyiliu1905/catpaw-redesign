/* Independent, in-memory conversation branches for the CatPaw design demo. */
(function (root) {
  'use strict';
  // Existing outline glyph from icon-preview.html / branch (24 × 24).
  const branchGlyph = '<path d="M6 3v12M18 9a9 9 0 0 1-9 9"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/>';
  const branchIcon = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${branchGlyph}</svg>`;

  function createMessageStore() {
    let sequence = 0;
    const records = new Map();
    return {
      register(record) {
        const id = `msg-${++sequence}`;
        records.set(id, {
          ...record,
          attachments: (record.attachments || []).map(entry => ({ ...entry })),
          references: (record.references || []).map(reference => ({ ...reference })),
          skills: record.skills ? [...record.skills] : undefined,
          knowledge: record.knowledge ? [...record.knowledge] : undefined,
          connectors: record.connectors ? [...record.connectors] : undefined,
        });
        return id;
      },
      get(id) { return records.get(id); },
      remove(id) { return records.delete(id); },
    };
  }

  function isCompletedReply(reply, stageDone) {
    if (!reply?.matches('.assistant-message')) return false;
    if (reply.dataset.forkComplete !== undefined) return reply.dataset.forkComplete === 'true';
    if (reply.querySelector('.conversation-stage-demo.is-paused, [data-browser-stage]:not([data-browser-stage="done"]), [data-recovery-stage]:not([data-recovery-stage="done"]), [data-wvc-phase]:not([data-wvc-phase="3"]), .queue-demo-output:not(.is-complete), [data-execution-frame]:not([data-execution-frame="3"])')) return false;
    for (const stage of reply.querySelectorAll('.conversation-stage-demo')) {
      if (!stageDone(Number(stage.dataset.stageFrame))) return false;
    }
    if (reply.querySelector('.stage-thinking:not([data-global-state="done"]):not(.recovery-thinking), [data-tool-state="running"], [data-tool-state="waiting"]')) return false;
    const content = reply.querySelector('.assistant-content');
    return Boolean(content && Array.from(content.children).some(child => !child.matches('.conversation-message-meta, .conversation-activity, .background-work-group') && (child.textContent.trim() || child.querySelector('.conversation-artifact, img'))));
  }

  function copyMessageRecord(store, id) {
    const original = store?.get(id);
    if (!original) return null;
    return store.register({
      ...original,
      attachments: (original.attachments || []).map(entry => ({ ...entry })),
      references: (original.references || []).map(reference => ({ ...reference })),
    });
  }

  function sourceNotice(state, restoreAndOpen, openTrash) {
    if (state === 'archived') {
      return {
        icon: 'archive', message: '原对话已归档',
        actions: [{ label: '取消归档并打开', run: restoreAndOpen }],
      };
    }
    if (state === 'trashed') {
      return {
        icon: 'trash', message: '原对话已移入',
        link: { label: '回收站', run: openTrash },
        actions: [{ label: '恢复并打开', run: restoreAndOpen }],
      };
    }
    return { icon: 'error', message: '原对话已删除，无法打开' };
  }

  function createController({
    thread, store, stageDone, renderMeta,
    closeOtherMenus, getTask, getTitle, getSourceState, restoreSource, openTrash,
    createConversation, openConversation, scroll, composer, resolveArtifact, toast, cancelEdit,
  }) {
    const doc = thread.ownerDocument;
    let replySequence = 0, sourceSequence = 0, artifactSequence = 0;
    const sources = new Map(), artifacts = new Map(), replyOwners = new WeakMap();

    function close() {}
    function refreshSources() {
      thread.querySelectorAll('[data-fork-source]').forEach(divider => {
        const source = sources.get(divider.dataset.forkSource);
        if (source && getSourceState(source.task) !== 'deleted') {
          const link = divider.querySelector('[data-fork-return]'), title = getTitle(source.task);
          if (link.textContent !== title) link.textContent = title;
        }
      });
    }
    function refresh() {
      thread.querySelectorAll('.assistant-message').forEach(reply => {
        const owner = reply.parentElement;
        const nested = owner !== thread && owner.querySelectorAll(':scope > .assistant-message').length === 1;
        let ownerIds = replyOwners.get(getTask());
        if (!ownerIds && getTask()) { ownerIds = new Map(); replyOwners.set(getTask(), ownerIds); }
        const retainedId = nested && (owner.id ? ownerIds?.get(owner.id) : owner.dataset.forkReplyId);
        if (!reply.dataset.replyId) reply.dataset.replyId = retainedId || `reply-${++replySequence}`;
        if (nested) {
          owner.dataset.forkReplyId = reply.dataset.replyId;
          if (owner.id) ownerIds?.set(owner.id, reply.dataset.replyId);
        }
        const complete = isCompletedReply(reply, stageDone);
        const content = reply.querySelector('.assistant-content');
        if (complete && content && !content.querySelector(':scope > .conversation-message-meta')) content.insertAdjacentHTML('beforeend', renderMeta());
        const meta = content?.querySelector(':scope > .conversation-message-meta');
        let button = meta?.querySelector('[data-message-action="fork"]');
        if (complete && meta && !button) {
          button = doc.createElement('button');
          button.type = 'button';
          button.dataset.messageAction = 'fork';
          button.dataset.tooltip = '分支到新对话';
          button.setAttribute('aria-label', '分支到新对话');
          button.innerHTML = branchIcon;
          meta.insertBefore(button, meta.querySelector('.et-usage, .et-points, time'));
        }
        if (button && button.hidden === complete) button.hidden = !complete;
      });
      refreshSources();
    }
    function dividerFor(task, reply) {
      const id = `fork-source-${++sourceSequence}`;
      sources.set(id, { task, replyId: reply.dataset.replyId });
      const divider = doc.createElement('div');
      divider.className = 'conversation-fork-source';
      divider.dataset.forkSource = id;
      divider.setAttribute('role', 'group');
      divider.setAttribute('aria-label', '分支来源');
      divider.innerHTML = `${branchIcon}<span>接续自</span><button type="button" data-fork-return></button>`;
      divider.querySelector('button').textContent = getTitle(task);
      return divider;
    }
    function snapshot(reply) {
      const clone = doc.createElement('div');
      const resourceList = [];
      // A completed reply can be inside a background-followup wrapper. A range
      // retains the exact prefix even when the selected reply is not a direct child.
      const range = doc.createRange();
      range.setStart(thread, 0);
      range.setEndAfter(reply);
      clone.appendChild(range.cloneContents());
      clone.querySelectorAll('.user-message[data-message-id]').forEach(message => {
        const id = copyMessageRecord(store, message.dataset.messageId);
        if (id) message.dataset.messageId = id;
      });
      clone.querySelectorAll('.assistant-message').forEach(message => {
        message.dataset.forkComplete = String(isCompletedReply(message, stageDone));
        message.dataset.replyId = `reply-${++replySequence}`;
        if (message.parentElement !== clone && message.parentElement.querySelectorAll(':scope > .assistant-message').length === 1) message.parentElement.dataset.forkReplyId = message.dataset.replyId;
        message.dataset.forkHistory = 'true';
      });
      const originals = thread.querySelectorAll('.conversation-artifact');
      // Match by clone order, including cards in collapsed artifact groups.
      const originalCards = Array.from(originals).filter(card => {
        const owner = card.closest('.assistant-message');
        return owner && (owner === reply || Boolean(owner.compareDocumentPosition(reply) & 4));
      });
      clone.querySelectorAll('.conversation-artifact').forEach((card, index) => {
        const target = resolveArtifact(originalCards[index]);
        if (!target) return;
        const key = `fork-artifact-${++artifactSequence}`;
        artifacts.set(key, { node: target.node, chain: [...target.chain] });
        card.dataset.forkArtifact = key;
        resourceList.push(target);
      });
      clone.querySelectorAll('.background-work-group:not(.is-complete), [data-stage-sort], [data-stage-undo], [data-recovery-action], [data-browser-step], [data-wvc-replay], [data-wvc-investigation-confirm]').forEach(control => control.remove());
      clone.querySelectorAll('.is-entering').forEach(node => node.classList.remove('is-entering'));
      clone.appendChild(dividerFor(getTask(), reply));
      return { html: clone.innerHTML, artifacts: resourceList };
    }
    function fork(reply) {
      if (!thread.contains(reply) || !isCompletedReply(reply, stageDone)) return false;
      close();
      cancelEdit?.();
      refresh();
      const origin = getTask();
      const branch = createConversation(origin, snapshot(reply));
      openConversation(branch);
      requestAnimationFrame(() => {
        scroll.scrollTop = scroll.scrollHeight;
        composer.focus({ preventScroll: true });
      });
      return true;
    }
    function openSource({ task, replyId }) {
      openConversation(task);
      requestAnimationFrame(() => {
        if (getTask() !== task) return;
        const target = thread.querySelector(`[data-reply-id="${replyId}"]`);
        if (!target) return;
        scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
        target.querySelector('[data-message-action="fork"]')?.focus({ preventScroll: true });
      });
    }

    function returnToSource(divider) {
      const source = sources.get(divider.dataset.forkSource);
      const state = source ? getSourceState(source.task) : 'deleted';
      if (state === 'active') {
        openSource(source);
        return;
      }
      function noticeFor(status) {
        function restoreAndOpen() {
          if (restoreSource(source.task, status) || getSourceState(source.task) === 'active') {
            openSource(source);
          } else {
            return noticeFor(getSourceState(source.task));
          }
        }
        return { ...sourceNotice(status, restoreAndOpen, openTrash), key: divider.dataset.forkSource };
      }
      toast.show(noticeFor(state));
    }
    thread.addEventListener('click', event => {
      const source = event.target.closest('[data-fork-return]');
      if (source) { returnToSource(source.closest('[data-fork-source]')); return; }
      const button = event.target.closest('[data-message-action="fork"]');
      if (!button || button.hidden) return;
      event.stopPropagation();
      const reply = button.closest('.assistant-message');
      if (!isCompletedReply(reply, stageDone)) return;
      closeOtherMenus?.();
      fork(reply);
    });
    new MutationObserver(refresh).observe(thread, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-stage-frame', 'data-global-state', 'data-recovery-stage', 'data-browser-stage', 'data-wvc-phase', 'data-execution-frame', 'class'],
    });
    refresh();
    return {
      close, refresh, refreshSources,
      artifactTarget: card => artifacts.get(card?.dataset.forkArtifact),
      preserveSourcesAfter(node) {
        const dividers = [];
        for (let next = node.nextElementSibling; next; next = next.nextElementSibling) {
          if (next.matches('.conversation-fork-source')) dividers.push(next.cloneNode(true));
        }
        return dividers;
      },
    };
  }
  const api = { branchGlyph, branchIcon, createMessageStore, isCompletedReply, copyMessageRecord, sourceNotice, createController };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CatPawConversationFork = api;
})(typeof window !== 'undefined' ? window : globalThis);
