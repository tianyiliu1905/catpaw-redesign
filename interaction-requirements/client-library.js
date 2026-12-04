(() => {
  const chapters = {
    personal: {
      frames: [
        ['quick', '从快速访问找资料', '切换最近浏览、收到的分享或收藏，通过「全部空间」筛选文件。'],
        ['outputs', '找到云端产物', '在「我的产物」打开「云端」，找到《午市出餐复盘.md》及其来源对话。'],
        ['conversation', '跳转到来源对话', '点击「复盘周五午市出餐超时」，查看生成这份复盘时的提问和回答。'],
        ['personal', '按来源整理个人资料', '在「个人空间」按来源筛选。来自对话的文件可以跳转到原对话，个人上传的文件显示「—」。']
      ]
    },
    team: {
      frames: [
        ['team', '进入团队资料库', '打开「烤棠总部资料库」，默认展示原始资料及每份文件的更新人、修改时间和大小。'],
        ['select', '选择待上传的资料', '点击「上传」中的「上传文件」，在模拟弹窗勾选接待指引和登记模板。'],
        ['progress', '查看传输进度', '开始上传后，右下角面板逐项显示进度和结果。这里演示文件传输，安全审核另由后台处理。'],
        ['knowledge', '阅读更新后的 AI 知识', '在「AI 知识」的主题目录中选择「周末午市接待指引」，查看正文和文末的来源资料。'],
        ['source', '核对知识来源', '点击来源文件《周末午市接待指引.md》，打开只读原文，对照主题中的内容。'],
        ['role', '查看只读成员的界面', '切换到「门店培训与服务」，标题旁显示「仅查看」，成员可以浏览资料和 AI 知识。']
      ]
    }
  };
  const chapterButtons = document.querySelectorAll('[data-chapter]');
  const dialog = document.querySelector('#frame-dialog');
  const zoom = document.querySelector('#zoom-frame');
  const params = new URLSearchParams(location.search);
  const context = new URLSearchParams(location.hash.slice(1));
  const readParam = key => context.get(key) ?? params.get(key);
  let chapter = readParam('chapter') === 'team' ? 'team' : 'personal';
  let trigger;

  function openFrame(button, title, note) {
    trigger = button;
    const thumb = button.querySelector('img');
    const full = document.querySelector('#full-frame');
    full.src = thumb.src;
    full.alt = thumb.alt;
    document.querySelector('#frame-title').textContent = title;
    document.querySelector('#frame-note').textContent = note;
    dialog.removeAttribute('data-zoom');
    zoom.textContent = '放大';
    zoom.setAttribute('aria-pressed', 'false');
    dialog.showModal();
  }

  for (const [key, content] of Object.entries(chapters)) {
    const list = document.getElementById(key + '-frames');
    content.frames.forEach(([file, title, note], index) => {
      const item = document.createElement('li');
      item.innerHTML = '<figure><button type="button" class="frame-thumb" aria-haspopup="dialog"><img width="2416" height="1588"></button><figcaption><div class="frame-title"><span class="frame-number" aria-hidden="true"></span><h3></h3></div><p></p></figcaption></figure>';
      const img = item.querySelector('img');
      img.src = 'library-frames/' + file + '.webp';
      img.alt = title;
      const button = item.querySelector('button');
      button.setAttribute('aria-label', '放大设计稿：' + title);
      button.addEventListener('click', () => openFrame(button, title, note));
      item.querySelector('.frame-number').textContent = String(index + 1).padStart(2, '0');
      item.querySelector('h3').textContent = title;
      item.querySelector('p').textContent = note;
      list.append(item);
    });
  }
  zoom.addEventListener('click', () => {
    const enlarged = dialog.toggleAttribute('data-zoom');
    zoom.textContent = enlarged ? '适应窗口' : '放大';
    zoom.setAttribute('aria-pressed', String(enlarged));
  });
  document.querySelector('#close-frame').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => trigger?.focus({ preventScroll: true }));

  function updateUrl() {
    const url = new URL(location.href);
    // Local file URLs allow same-document hash updates. Retain the list's search and title.
    const useHash = url.protocol === 'file:';
    const fields = useHash ? new URLSearchParams(url.hash.slice(1)) : url.searchParams;
    fields.delete('view');
    fields.set('chapter', chapter);
    if (useHash) url.hash = fields.toString();
    history.replaceState(null, '', url);
  }

  function render() {
    for (const button of chapterButtons) {
      if (button.dataset.chapter === chapter) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function scrollToChapter(focus) {
    const target = document.getElementById(chapter);
    if (focus) target.querySelector('h2').focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }
  for (const button of chapterButtons) {
    button.addEventListener('click', () => {
      chapter = button.dataset.chapter;
      render();
      updateUrl();
      scrollToChapter(true);
    });
  }
  // The sticky chapter links follow the reader through the continuous gallery.
  const teamSection = document.getElementById('team');
  const bar = document.querySelector('.review-bar');
  let pendingScroll = false;
  window.addEventListener('scroll', () => {
    if (pendingScroll) return;
    pendingScroll = true;
    requestAnimationFrame(() => {
      pendingScroll = false;
      const visible = teamSection.getBoundingClientRect().top <= bar.offsetHeight + 2 ? 'team' : 'personal';
      if (visible !== chapter) { chapter = visible; render(); updateUrl(); }
    });
  }, { passive: true });
  render();
  if (chapter === 'team') scrollToChapter(false);
})();
