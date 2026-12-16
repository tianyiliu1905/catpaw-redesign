(() => {
  const chatIcon = document.createElement('template');
  chatIcon.innerHTML = '<span class="sidebar-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.5c0 4.4-3.9 8-8.7 8a9.6 9.6 0 0 1-3.5-.7l-4.5 1.1 1.1-4.1a7.4 7.4 0 0 1-1.6-4.3c0-4.4 3.8-8 8.5-8s8.7 3.6 8.7 8Z"/></svg></span>';

  function formatDate(date, today) {
    const currentDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const updatedDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const daysAgo = (currentDay - updatedDay) / 86400000;
    if (daysAgo === 0) return '今天';
    if (daysAgo === 1) return '昨天';
    const monthDay = (date.getMonth() + 1) + '月' + date.getDate() + '日';
    return date.getFullYear() === today.getFullYear() ? monthDay : date.getFullYear() + '年' + monthDay;
  }

  function literalPattern(query) {
    if (!query) return null;
    return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
  }

  function findPreview(conversation, pattern) {
    const messages = conversation.messages;
    if (pattern) {
      for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        const position = message.search(pattern);
        if (position === -1) continue;
        // Keep the matched words in view even in a narrow result row.
        return position > 10 ? '…' + message.slice(position - 8) : message;
      }
      if (conversation.title.search(pattern) === -1) return null;
    }
    return messages[messages.length - 1] || '暂无消息预览';
  }

  function span(className, text, pattern) {
    const node = document.createElement('span');
    node.className = className;
    let offset = 0;
    if (pattern) {
      for (const match of text.matchAll(pattern)) {
        const bold = document.createElement('strong');
        bold.textContent = match[0];
        node.append(text.slice(offset, match.index), bold);
        offset = match.index + match[0].length;
      }
    }
    node.append(text.slice(offset));
    return node;
  }

  function bind({getConversations, openConversation, getFiles, openFile, onHighlight}) {
    const triggers = [...document.querySelectorAll('#searchSidebar, [data-conversation-search-trigger]')];
    const panel = document.getElementById('sidebarSearchPanel');
    const input = document.getElementById('sidebarSearchInput');
    const list = document.getElementById('sidebarSearchResults');
    const status = document.getElementById('sidebarSearchStatus');
    const closeButton = document.getElementById('sidebarSearchClose');
    let conversations = [];
    let files = [];
    let options = [];
    let activeIndex = -1;
    let opener;
    let scrollTimer;
    let lastScrollTop = 0;

    function clearScrollState() {
      clearTimeout(scrollTimer);
      list.classList.remove('is-scrolling');
      lastScrollTop = list.scrollTop;
    }

    list.addEventListener('scroll', () => {
      if (!panel.open || list.scrollTop === lastScrollTop) return;
      lastScrollTop = list.scrollTop;
      list.classList.add('is-scrolling');
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => list.classList.remove('is-scrolling'), 650);
    }, {passive: true});

    function select(index, scroll = false) {
      if (index === activeIndex) return;
      options[activeIndex]?.setAttribute('aria-selected', 'false');
      activeIndex = index;
      const row = options[index];
      if (row) {
        row.setAttribute('aria-selected', 'true');
        input.setAttribute('aria-activedescendant', row.id);
        if (scroll) row.scrollIntoView({block: 'nearest'});
      } else {
        input.removeAttribute('aria-activedescendant');
      }
      onHighlight?.(row?._searchTask || null);
    }

    function group(id, title) {
      const container = document.createElement('div');
      container.className = 'sidebar-search-group';
      container.setAttribute('role', 'group');
      const heading = document.createElement('h3');
      heading.className = 'sidebar-search-group-title';
      heading.id = 'sidebar-search-group-' + id;
      heading.textContent = title;
      container.setAttribute('aria-labelledby', heading.id);
      container.append(heading);
      return container;
    }

    function option(onOpen) {
      const row = document.createElement('button');
      row.type = 'button';
      row.tabIndex = -1;
      row.id = 'sidebar-search-option-' + options.length;
      row.dataset.index = String(options.length);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.addEventListener('click', () => {
        select(Number(row.dataset.index));
        onOpen();
      });
      options.push(row);
      return row;
    }

    function result(item, snippet, icon, today, titlePattern, onOpen) {
      const row = option(onOpen);
      row.className = 'sidebar-search-result';
      const copy = document.createElement('span');
      copy.className = 'sidebar-search-copy';
      copy.append(span('sidebar-search-name', item.title, titlePattern));
      if (snippet) copy.append(snippet);
      row.append(icon, copy);
      if (item.updatedAt) {
        const date = new Date(item.updatedAt);
        const label = document.createElement('time');
        label.className = 'sidebar-search-date';
        label.dateTime = date.toISOString();
        label.textContent = formatDate(date, today);
        row.append(label);
      }
      return row;
    }

    function render(nextIndex, scrollTop = 0) {
      const query = input.value.trim();
      const recent = !query;
      list.classList.toggle('shows-recents', recent);
      list.setAttribute('aria-label', recent ? '最近对话和文件' : '搜索结果');
      const filePattern = literalPattern(query);
      const conversationPattern = literalPattern(query.replace(/\s+/g, ' '));
      const today = new Date();
      const fragment = document.createDocumentFragment();
      options = [];
      const chats = group('conversations', recent ? '最近对话' : '对话');
      let chatCount = 0;
      const recentConversations = recent ? conversations.filter(c => c.updatedAt).slice(0, 4) : conversations;
      for (const conversation of recentConversations) {
        const preview = recent ? '' : findPreview(conversation, conversationPattern);
        if (preview === null) continue;
        chatCount++;
        const snippet = recent ? null : span('sidebar-search-snippet', preview, conversationPattern);
        const row = result(conversation, snippet, chatIcon.content.cloneNode(true), today, conversationPattern, () => {
          close();
          openConversation(conversation.task);
        });
        row._searchTask = conversation.task;
        chats.append(row);
      }
      if (chatCount) fragment.append(chats);

      const documents = group('files', recent ? '最近文件' : '文件');
      const fileMatches = recent ? files.slice(0, 5) : files.filter(file => file.title.search(filePattern) !== -1);
      for (const file of fileMatches) {
        const icon = span('sidebar-search-icon', '');
        icon.setAttribute('aria-hidden', 'true');
        const image = document.createElement('img');
        image.alt = '';
        image.src = file.iconSrc;
        icon.append(image);
        const path = recent ? null : span('sidebar-search-snippet', file.location);
        documents.append(result(file, path, icon, today, filePattern, () => openFileResult(file)));
      }
      if (fileMatches.length) fragment.append(documents);
      list.replaceChildren(fragment);
      list.scrollTop = scrollTop;
      clearScrollState();
      activeIndex = -1;
      input.removeAttribute('aria-activedescendant');
      onHighlight?.(null);
      select(Math.min(nextIndex ?? (recent ? -1 : 0), options.length - 1));
      delete status.dataset.notice;
      if (recent) {
        status.textContent = (chatCount || fileMatches.length)
          ? '最近对话 ' + chatCount + ' 条，最近文件 ' + fileMatches.length + ' 个'
          : '暂无最近对话或文件';
      } else {
        status.textContent = options.length ? '找到 ' + chatCount + ' 个对话，' + fileMatches.length + ' 个文件' : '未找到相关对话或文件';
      }
    }

    function close() {
      clearScrollState();
      onHighlight?.(null);
      panel.close();
      for (const button of triggers) button.setAttribute('aria-expanded', 'false');
      const visible = button => button.getClientRects().length && getComputedStyle(button).visibility === 'visible';
      (visible(opener) ? opener : triggers.find(visible))?.focus({preventScroll: true});
    }

    function showPanel() {
      for (const button of triggers) button.setAttribute('aria-expanded', 'true');
      panel.showModal();
      input.focus({preventScroll: true});
    }

    function refreshFiles() {
      files = getFiles().sort((a, b) => b.updatedAt - a.updatedAt);
    }

    function openFileResult(file) {
      const scrollTop = list.scrollTop;
      const selected = activeIndex;
      close();
      const opened = openFile(file, () => {
        showPanel();
        list.scrollTop = scrollTop;
        clearScrollState();
      });
      if (!opened) {
        refreshFiles();
        showPanel();
        render(selected, scrollTop);
        status.dataset.notice = '';
        status.textContent = '文件已删除或无法访问，请选择其他结果或更换关键词。';
      }
    }

    function open(event) {
      opener = event.currentTarget;
      conversations = getConversations().map(conversation => ({
        ...conversation,
        messages: conversation.messages.map(message => message.trim().replace(/\s+/g, ' '))
      })).sort((a, b) => b.updatedAt - a.updatedAt);
      refreshFiles();
      input.value = '';
      showPanel();
      render(-1);
    }
    for (const button of triggers) button.addEventListener('click', open);
    input.addEventListener('input', () => render());
    document.getElementById('sidebarSearchClear').addEventListener('click', () => {
      input.value = '';
      render();
      input.focus({preventScroll: true});
    });
    input.addEventListener('keydown', event => {
      if (event.isComposing || event.keyCode === 229 || !options.length) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        options[activeIndex]?.click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const nextIndex = event.key === 'ArrowDown'
          ? (activeIndex + 1) % options.length
          : (activeIndex > 0 ? activeIndex : options.length) - 1;
        select(nextIndex, true);
      }
    });
    list.addEventListener('pointermove', event => {
      const row = event.target.closest('[role="option"]');
      if (row && event.pointerType === 'mouse') select(Number(row.dataset.index));
    });
    panel.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || activeIndex === -1) return;
      const rect = panel.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        select(-1);
      }
    });
    panel.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') select(-1);
    });
    closeButton.addEventListener('click', close);
    panel.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    });
    panel.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    panel.addEventListener('click', event => {
      if (event.target !== panel) return;
      const rect = panel.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
    });
  }

  window.CatPawConversationSearch = {bind};
})();
