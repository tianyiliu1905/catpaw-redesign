/* The editor shown inside the workbench when a gallery card is opened. */
(function (root) {
  'use strict';

  const drawings = {
    page: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 9h18M7 6h.01M10 6h.01"/>',
    data: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M3 14h18"/>',
    stats: '<path d="M4 19V5M4 19h17M8 15l4-4 3 2 5-7"/>',
    refresh: '<g transform="translate(0 -.5)"><path d="M20.5 10a9 9 0 1 0 .5 4M20.5 5.5V10H16"/></g>',
    desktop: '<rect x="3" y="3" width="18" height="14" rx="3"/><path d="M12 17v4m-5 0h10"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="4"/><path d="M11 18h2"/>',
    selectElement: '<path d="M3 8V5a2 2 0 0 1 2-2h3m6 0h3a2 2 0 0 1 2 2v1M3 14v3a2 2 0 0 0 2 2h2"/><path d="m10 10 11 4.5-5 1.4-1.5 5.1Z"/>',
    messages: '<path d="M11 15H7l-4 3V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v4"/><path d="M13 9h7a2 2 0 0 1 2 2v10l-4-2h-5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g>',
    external: '<path d="M13 4h7v7m0-7L10 14M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>',
  };

  function icon(name) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + drawings[name] + '</svg>';
  }

  function tool(action, label, image, pressed) {
    const state = pressed === undefined ? '' : ' aria-pressed="' + pressed + '"';
    return '<button type="button" data-tool="' + action + '" title="' + label + '" aria-label="' + label + '"' + state + '>' + icon(image) + '</button>';
  }

  // Starter sites use trusted templates in the workbench document. Save only
  // their edited text nodes so a site can never inject markup into the shell.
  function visitStarterText(screen, visit) {
    const article = screen.querySelector(':scope > article');
    if (!article) return;
    const walker = article.ownerDocument.createTreeWalker(article, NodeFilter.SHOW_TEXT);
    let index = 0;
    while (walker.nextNode()) visit(walker.currentNode, index++);
  }

  function saveStarterText(item, screen, textNode) {
    visitStarterText(screen, (node, index) => {
      if (node === textNode) item.textEdits = { ...item.textEdits, [index]: node.data };
    });
  }

  function createSitePreview(item) {
    const source = root.CatPawNoCodePage?.initial.find(site => site.image === item.image);
    const thumbnail = item.thumbnail || 'assets/nocode-page/' + (source?.image || '68077.png');
    const hasHtml = typeof item.html === 'string';
    const isClaura = !hasHtml && source?.image === '68077.png';
    const isFitness = !hasHtml && source?.image === 'eadf3.png';
    const sectionPath = isClaura ? '/#cases' : isFitness ? '/#about' : '';

    function showPage(screen) {
      screen.classList.remove('is-empty', 'is-cover');
      screen.replaceChildren();
      if (hasHtml) {
        const frame = document.createElement('iframe');
        frame.title = item.name + '网站预览';
        frame.setAttribute('sandbox', 'allow-same-origin');
        frame.srcdoc = item.html;
        screen.append(frame);
      } else if (isClaura) {
        // Reflow the starter site's own copy and artwork for a narrow canvas.
        screen.innerHTML = `<article class="nocode-claura" lang="en">
          <header><strong>Claura</strong><button type="button" data-tool="section">Case studies <span aria-hidden="true">↗</span></button></header>
          <div class="nocode-claura-hero">
            <div class="nocode-claura-copy"><small>Case studies</small>
            <h2>Real businesses,<br><em>real results.</em></h2>
            <p>See how we’ve helped companies automate their most time-consuming workflows and deliver measurable impact in weeks, not months.</p></div>
            <div class="nocode-claura-flower" role="img" aria-label="Orange flower"></div>
          </div>
          <section class="nocode-claura-cases" data-site-section><h3>Case studies</h3>
            <div class="nocode-claura-case"><span>Ecommerce</span></div>
            <div class="nocode-claura-case"><span>Food &amp; Beverage</span></div>
          </section></article>`;
      } else if (isFitness) {
        screen.innerHTML = `<article class="nocode-fitness" lang="en">
          <header class="nocode-fitness-hero">
            <h2>Strengthen Body<br><em>Clear Mind, Lift Spirit</em></h2>
            <p>The Path to Wellness Starts with Movement</p>
            <button type="button" data-tool="section">Launch Your Fitness Now <span aria-hidden="true">↗</span></button>
          </header>
          <div class="nocode-fitness-hills" role="img" aria-label="Runners crossing a sunlit hill"></div>
          <div class="nocode-fitness-footer">
            <section data-site-section><h3>Rise, Run, Thrive</h3>
              <div class="nocode-fitness-links"><div><strong>About</strong><p>Fitness Tips<br>Outdoor Gear<br>Community Events<br>Contact Us</p></div>
              <div><strong>Our socials</strong><p>Facebook<br>LinkedIn<br>YouTube<br>Instagram</p></div></div>
            </section>
          </div>
        </article>`;
      } else {
        const image = document.createElement('img');
        image.className = 'nocode-editor-cover';
        image.alt = item.name + '网站预览';
        image.src = thumbnail;
        screen.classList.add('is-cover');
        screen.append(image);
      }
      if (!hasHtml && item.textEdits) {
        visitStarterText(screen, (node, index) => {
          if (typeof item.textEdits[index] === 'string') node.data = item.textEdits[index];
        });
      }
      screen.scrollTop = 0;
    }

    return { sectionPath, showPage };
  }

  function standalonePreviewUrl(item, route) {
    const url = new URL('nocode-preview.html', document.baseURI);
    url.searchParams.set('name', item.name);
    if (typeof item.html === 'string') {
      // A file: preview can have a different storage origin from the editor.
      // Send the imported document in the fragment, which stays in the browser.
      const bytes = new TextEncoder().encode(item.html);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 32768) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
      }
      url.hash = 'html=' + btoa(binary);
    } else {
      url.searchParams.set('image', item.image);
      url.hash = item.textEdits
        ? new URLSearchParams({ copy: JSON.stringify(item.textEdits), section: route.slice(1) }).toString()
        : route.slice(1);
    }
    return url;
  }

  function renderStandalone(screen) {
    const url = new URL(location.href);
    const item = { name: url.searchParams.get('name') || '网站预览', image: url.searchParams.get('image') };
    if (url.hash.startsWith('#html=')) {
      const bytes = Uint8Array.from(atob(url.hash.slice(6)), char => char.charCodeAt(0));
      item.html = new TextDecoder().decode(bytes);
      url.hash = '';
      // Keep refresh working even in browsers that restrict file: storage.
      try { history.replaceState({ html: item.html }, '', url); } catch (_) { /* Keep the original fragment. */ }
    } else if (url.hash.startsWith('#copy=')) {
      const params = new URLSearchParams(url.hash.slice(1));
      try {
        item.textEdits = JSON.parse(params.get('copy'));
        url.hash = params.get('section') || '';
        history.replaceState({ textEdits: item.textEdits }, '', url);
      } catch (_) { /* Keep the original fragment if history is unavailable. */ }
    } else if (typeof history.state?.html === 'string') {
      item.html = history.state.html;
    } else if (history.state?.textEdits) {
      item.textEdits = history.state.textEdits;
    }
    document.title = item.name;
    const { sectionPath, showPage } = createSitePreview(item);
    showPage(screen);
    const section = screen.querySelector('[data-site-section]');
    if (section) {
      section.id = sectionPath.slice(2);
      screen.querySelector('[data-tool="section"]').onclick = () => {
        location.hash = section.id;
        if (item.textEdits) {
          try { history.replaceState({ textEdits: item.textEdits }, ''); } catch (_) { /* File history can be restricted. */ }
        }
        section.scrollIntoView();
      };
      if (url.hash === '#' + section.id) section.scrollIntoView();
    }
  }

  let nextEditorId = 0;

  function mount(container, item, { onAnnotate, onCancelAnnotation, onResetAnnotation = onCancelAnnotation, onViewChange }) {
    const editor = document.createElement('section');
    editor.className = 'nocode-editor';
    editor.setAttribute('aria-label', '网站编辑器');
    const { sectionPath, showPage } = createSitePreview(item);
    const editorId = 'nocode-editor-' + ++nextEditorId;
    editor.innerHTML = `
      <div class="nocode-editor-toolbar" role="toolbar" aria-label="网站工具">
        <div class="nocode-editor-modes" role="group" aria-label="视图">
          ${tool('page', '网站预览', 'page', true)}
          ${tool('data', '数据表', 'data', false)}
          ${tool('stats', '访问统计', 'stats', false)}
        </div>
        <div class="nocode-preview-controls" role="group" aria-label="预览控制">
          ${tool('refresh', '刷新', 'refresh')}
          ${tool('device', '手机预览', 'desktop', false)}
          <label class="nocode-editor-route">
            <select aria-label="预览页面">
              <button type="button"><selectedcontent></selectedcontent></button>
              <option value="/">/</option>${sectionPath ? '<option>' + sectionPath + '</option>' : ''}
            </select>${icon('chevron')}
          </label>
        </div>
        <div class="nocode-editor-end-actions">
          <div class="nocode-editor-interaction-modes" role="group" aria-label="交互模式">
            <button type="button" disabled aria-label="选择元素" aria-pressed="false">${icon('selectElement')}</button>
            <button type="button" disabled aria-label="对话" aria-pressed="true">${icon('messages')}</button>
          </div>
          <button type="button" class="ds-button preview-annotation" data-tool="annotate" data-reference-crop="批注" aria-pressed="false" title="批注">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" filter="url(#artifact-action-icon-hover-color)"><image href="assets/figma-window-pointer.svg" width="24" height="24"/></svg>
            <span class="file-ppt-action-label">批注</span>
          </button>
          <div class="nocode-editor-deploy-group">
            <button type="button" class="nocode-editor-deploy" data-tool="deploy" title="部署" aria-label="部署" aria-controls="${editorId}-popup" aria-expanded="false"><img class="ic artifact-share-icon" src="assets/artifact-share-figma.svg" alt=""><span>部署</span></button>
            <div class="nocode-editor-popup" id="${editorId}-popup" hidden><strong>部署网站</strong><p role="status">当前版本仅供本地预览。</p></div>
          </div>
          <div class="file-actions nocode-editor-actions">
            <button class="file-actions-trigger" type="button" data-tool="more" title="更多操作" aria-label="更多操作" aria-haspopup="menu" aria-controls="${editorId}-menu" aria-expanded="false">${icon('more')}</button>
            <div class="compact-action-menu nocode-editor-menu" id="${editorId}-menu" role="menu" aria-label="网站操作" hidden>
              <button class="row-menu-item" type="button" role="menuitem" tabindex="-1" data-tool="open-browser">${icon('external')}浏览器打开</button>
            </div>
          </div>
        </div>
      </div>
      <div class="nocode-editor-body">
        <div class="nocode-editor-screen" aria-label="网站预览区域"></div>
      </div>`;
    container.replaceChildren(editor);

    const screen = editor.querySelector('.nocode-editor-screen');
    const route = editor.querySelector('select');
    const popup = editor.querySelector('.nocode-editor-popup');
    const deviceButton = editor.querySelector('[data-tool="device"]');
    const deployButton = editor.querySelector('[data-tool="deploy"]');
    const actions = editor.querySelector('.nocode-editor-actions');
    const moreButton = actions.querySelector('[data-tool="more"]');
    const menu = actions.querySelector('[role="menu"]');
    const menuItems = Array.from(menu.querySelectorAll('.row-menu-item'));
    deviceButton.title = '切换为手机预览';
    function openBrowserPreview() {
      root.open(standalonePreviewUrl(item, route.value), '_blank', 'noopener');
    }
    function switchView(view) {
      editor.querySelectorAll('.nocode-editor-modes button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.tool === view));
      });
      if (view === 'page') {
        onResetAnnotation(screen);
        showPage(screen);
        if (route.value === sectionPath) scrollToSection();
      } else {
        onCancelAnnotation(screen);
        screen.classList.add('is-empty');
        screen.classList.remove('is-cover');
        screen.innerHTML = icon(view) + '<p>' + (view === 'data' ? '暂无数据表' : '暂无访问数据') + '</p>';
      }
      onViewChange?.();
    }

    function scrollToSection() {
      const section = screen.querySelector('[data-site-section]');
      if (section) screen.scrollTop += section.getBoundingClientRect().top - screen.getBoundingClientRect().top;
    }

    function setDeployOpen(open) {
      popup.hidden = !open;
      deployButton.setAttribute('aria-expanded', String(open));
    }

    function setMenuOpen(open) {
      menu.hidden = !open;
      actions.classList.toggle('open', open);
      moreButton.setAttribute('aria-expanded', String(open));
      if (open) {
        setDeployOpen(false);
        menuItems[0].focus();
      }
    }

    route.onchange = () => switchView('page');
    editor.addEventListener('click', event => {
      const button = event.target.closest('[data-tool]');
      if (!button) return;
      const action = button.dataset.tool;
      if (action === 'more') {
        setMenuOpen(menu.hidden);
        return;
      }
      if (!menu.hidden) setMenuOpen(false);
      setDeployOpen(action === 'deploy' && popup.hidden);
      if (action === 'open-browser') {
        moreButton.focus();
        openBrowserPreview();
      }
      if (['page', 'stats', 'data'].includes(action)) switchView(action);
      if (action === 'refresh') {
        const selectedView = editor.querySelector('.nocode-editor-modes [aria-pressed="true"]');
        switchView(selectedView.dataset.tool);
      }
      if (action === 'annotate') {
        if (screen.classList.contains('is-empty')) switchView('page');
        onAnnotate(button, screen);
      }
      if (action === 'section') { route.value = sectionPath; scrollToSection(); }
      if (action === 'device') {
        onResetAnnotation(screen);
        const mobile = editor.classList.toggle('is-mobile');
        button.setAttribute('aria-pressed', String(mobile));
        button.innerHTML = icon(mobile ? 'phone' : 'desktop');
        button.title = mobile ? '切换为桌面预览' : '切换为手机预览';
      }
    });
    function dismissPopup(event) {
      if (!popup.hidden && !popup.contains(event.target) && !deployButton.contains(event.target)) setDeployOpen(false);
      if (!menu.hidden && !actions.contains(event.target)) setMenuOpen(false);
    }
    actions.addEventListener('focusout', event => {
      if (!menu.hidden && event.relatedTarget && !actions.contains(event.relatedTarget)) setMenuOpen(false);
    });
    actions.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !menu.hidden) {
        setMenuOpen(false);
        moreButton.focus();
        return;
      }
      if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpen(false);
        moreButton.focus();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const current = menuItems.indexOf(event.target);
      event.preventDefault();
      if (menu.hidden) setMenuOpen(true);
      let index = 0;
      if (event.key === 'End') index = menuItems.length - 1;
      if (event.key === 'ArrowUp') index = current < 0 ? menuItems.length - 1 : (current - 1 + menuItems.length) % menuItems.length;
      if (event.key === 'ArrowDown') index = (current + 1) % menuItems.length;
      menuItems[index].focus();
    });
    editor.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!popup.hidden) {
        setDeployOpen(false);
        deployButton.focus();
        event.stopPropagation();
      }
    });
    document.addEventListener('pointerdown', dismissPopup);
    showPage(screen);
    return () => {
      onCancelAnnotation(screen);
      document.removeEventListener('pointerdown', dismissPopup);
      editor.remove();
    };
  }

  root.CatPawNoCodeEditor = { mount, renderStandalone, saveStarterText };
})(globalThis);
