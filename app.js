/* ============================================================
   CatPaw Desktop — 交互
   ============================================================ */
(function () {
  'use strict';
  let artifactSelection;
  const annotationMarkers = window.ArtifactAnnotationMarkers.create();
  // Summary rendering runs during sidebar initialization, before conversation setup.
  let activeConversationTask = null;
  const strategyScene = new URLSearchParams(window.location.search).get('strategyScene');
  let strategyDemoActive = false;

  const themeButtons = document.querySelectorAll('[data-set-theme]');
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.setTheme === theme)));
    try { localStorage.setItem('catpaw-theme', theme); } catch (_) { /* Keep switching without storage. */ }
  }
  const initialTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  themeButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.setTheme === initialTheme));
    button.addEventListener('click', () => setTheme(button.dataset.setTheme));
  });

  /* ---------- 1. 侧边栏折叠 / 展开 ---------- */
  const win = document.getElementById('window');

  // body 下的 fixed 菜单不受应用窗口 overflow 裁切，定位时必须使用白色窗口而非浏览器视口。
  function menuBounds() {
    const rect = win.getBoundingClientRect();
    // 为菜单阴影预留空间，避免菜单本体在窗口内而阴影仍渗入外层灰区。
    const inset = 32;
    return {
      left: rect.left + inset,
      top: rect.top + inset,
      right: rect.right - inset,
      bottom: rect.bottom - inset,
    };
  }

  function placeWindowMenu(menu, x, below, above) {
    const bounds = menuBounds();
    menu.style.maxWidth = `${Math.max(0, bounds.right - bounds.left)}px`;
    menu.style.maxHeight = `${Math.max(0, bounds.bottom - bounds.top)}px`;
    menu.style.overflow = 'auto';
    const rect = menu.getBoundingClientRect();
    const left = Math.max(bounds.left, Math.min(x, bounds.right - rect.width));
    const top = below + rect.height <= bounds.bottom ? below : above - rect.height;
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(Math.max(bounds.top, Math.min(top, bounds.bottom - rect.height)))}px`;
  }

  const collapseBtn = document.getElementById('toggleSidebar');
  const expandBtn = document.getElementById('expandSidebar');
  const conversationExpandBtn = document.getElementById('expandSidebarFromConversation');
  const sidebarResizer = document.getElementById('sidebarResizer');
  const SIDEBAR_COLLAPSE_THRESHOLD = 156;
  let projectSidebarCollapsed = false;
  let preferredSidebarWidth = null;
  let sidebarResizePointer = null;
  let sidebarCollapseReady = false;
  let adaptiveLayoutReady = false;

  function sidebarBounds() {
    const available = win.clientWidth;
    const mainContent = document.getElementById('content');
    const rightWidth = mainContent.classList.contains('wb-open') && !mainContent.classList.contains('wb-expanded') &&
      !mainContent.classList.contains('wb-auto-collapsed')
      ? parseFloat(mainContent.style.getPropertyValue('--user-panel-w')) || 0 : 0;
    return { min: 188, max: Math.max(188, Math.min(480, available - rightWidth - 320)) };
  }

  function syncSidebarWidth() {
    if (win.classList.contains('collapsed')) return;
    const bounds = sidebarBounds();
    const defaultWidth = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w'));
    const width = Math.round(Math.min(bounds.max, Math.max(bounds.min, preferredSidebarWidth ?? defaultWidth)));
    win.style.setProperty('--user-sidebar-w', `${width}px`);
    sidebarResizer.setAttribute('aria-valuemin', '0');
    sidebarResizer.setAttribute('aria-valuemax', String(bounds.max));
    sidebarResizer.setAttribute('aria-valuenow', String(width));
  }

  // Reveal labels just after the panel starts opening, with a small stagger.
  // Keep the motion on the text so icons and row hit areas stay steady.
  const sidebarTextMotions = new Map();
  function cancelSidebarTextMotion() {
    for (const animation of sidebarTextMotions.values()) animation.cancel();
    sidebarTextMotions.clear();
  }

  function revealSidebarText(sidebar = document.getElementById('sidebar'), selector) {
    cancelSidebarTextMotion();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = sidebar.getBoundingClientRect();
    const labels = Array.from(sidebar.querySelectorAll(selector ||
      '.project-title, .sidebar-pinned .nav-item > span, .sidebar-scroll .section-toggle > span, ' +
      '.sidebar-scroll .task-name, .sidebar-scroll .group-name, .sidebar-scroll .expand-btn, ' +
      '.scheduled-sidebar-pinned .nav-item > span, .scheduled-sidebar-title, .scheduled-sidebar-schedule'
    )).filter((label) => {
      const rect = label.getBoundingClientRect();
      return rect.height > 0 && rect.bottom > bounds.top && rect.top < bounds.bottom &&
        !label.closest('.group.folded .group-body');
    });
    labels.forEach((label, index) => {
      if (typeof label.animate !== 'function') return;
      const animation = label.animate([
        {opacity:0, transform:'translateX(-8px)', filter:'blur(2px)'},
        {opacity:1, transform:'translateX(0)', filter:'blur(0px)'}
      ], {
        duration:340, delay:80 + Math.min(index * 14, 180),
        easing:'cubic-bezier(.22,.68,0,1)', fill:'backwards'
      });
      sidebarTextMotions.set(label, animation);
      const release = () => {
        if (sidebarTextMotions.get(label) === animation) sidebarTextMotions.delete(label);
      };
      animation.onfinish = release;
      animation.oncancel = release;
    });
  }

  function renderSidebarCollapsed(collapsed) {
    if (collapsed) cancelSidebarTextMotion();
    win.classList.toggle('collapsed', collapsed);
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    collapseBtn.title = collapsed ? '展开侧边栏' : '折叠侧边栏';
    collapseBtn.setAttribute('aria-label', collapseBtn.title);
    expandBtn.setAttribute('aria-expanded', String(!collapsed));
    conversationExpandBtn.setAttribute('aria-expanded', String(!collapsed));
  }

  function setCollapsed(collapsed) {
    const wasCollapsed = win.classList.contains('collapsed');
    const site = adaptiveLayoutReady && siteWorkspaceForSidebar();
    if (site) site.sidebarCollapsed = collapsed;
    else projectSidebarCollapsed = collapsed;
    renderSidebarCollapsed(collapsed);
    if (adaptiveLayoutReady) syncAdaptiveLayout();
    else if (!collapsed) syncSidebarWidth();
    if (wasCollapsed && !collapsed) revealSidebarText();
  }

  function finishSidebarResize(event) {
    if (sidebarResizePointer === null || (event && event.pointerId !== sidebarResizePointer)) return;
    const pointerId = sidebarResizePointer;
    sidebarResizePointer = null;
    const collapse = event?.type === 'pointerup' && sidebarCollapseReady &&
      preferredSidebarWidth !== null && preferredSidebarWidth < SIDEBAR_COLLAPSE_THRESHOLD;
    sidebarCollapseReady = false;
    if (sidebarResizer.hasPointerCapture?.(pointerId)) sidebarResizer.releasePointerCapture(pointerId);
    win.classList.remove('is-resizing');
    document.body.classList.remove('is-resizing-panels');
    if (collapse) {
      preferredSidebarWidth = null;
      requestAnimationFrame(() => setCollapsed(true));
    } else {
      preferredSidebarWidth = Math.max(sidebarBounds().min, preferredSidebarWidth ?? sidebarBounds().min);
      syncAdaptiveLayout();
    }
  }

  sidebarResizer.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || win.classList.contains('collapsed') || win.classList.contains('sidebar-auto-collapsed')) return;
    event.preventDefault();
    // 只有从最小宽度开始的下一次拖拽，才能越过断点收起侧边栏。
    sidebarCollapseReady = Number(sidebarResizer.getAttribute('aria-valuenow')) <= sidebarBounds().min;
    sidebarResizePointer = event.pointerId;
    sidebarResizer.setPointerCapture(event.pointerId);
    win.classList.add('is-resizing');
    document.body.classList.add('is-resizing-panels');
  });
  sidebarResizer.addEventListener('pointermove', (event) => {
    if (sidebarResizePointer !== event.pointerId) return;
    const width = event.clientX - win.getBoundingClientRect().left;
    const bounds = sidebarBounds();
    preferredSidebarWidth = Math.min(bounds.max, Math.max(sidebarCollapseReady ? 0 : bounds.min, width));
    win.style.setProperty('--user-sidebar-w', `${preferredSidebarWidth}px`);
    sidebarResizer.setAttribute('aria-valuenow', String(Math.round(preferredSidebarWidth)));
  });
  sidebarResizer.addEventListener('pointerup', finishSidebarResize);
  sidebarResizer.addEventListener('pointercancel', finishSidebarResize);
  sidebarResizer.addEventListener('lostpointercapture', finishSidebarResize);
  sidebarResizer.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const bounds = sidebarBounds();
    if (event.key === 'Home' || (event.key === 'ArrowLeft' && Number(sidebarResizer.getAttribute('aria-valuenow')) <= bounds.min)) {
      preferredSidebarWidth = null;
      setCollapsed(true);
      (document.getElementById('conversationPage').hidden ? expandBtn : conversationExpandBtn).focus();
      return;
    }
    const current = Number(sidebarResizer.getAttribute('aria-valuenow'));
    preferredSidebarWidth = event.key === 'End' ? bounds.max : Math.min(bounds.max, Math.max(bounds.min, current + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 32 : 16)));
    syncAdaptiveLayout();
  });
  const sidebarLayoutObserver = new ResizeObserver(() => {
    if (adaptiveLayoutReady) syncAdaptiveLayout();
  });
  sidebarLayoutObserver.observe(win);

  collapseBtn.addEventListener('click', () => setCollapsed(!win.classList.contains('collapsed')));
  expandBtn.addEventListener('click', () => setCollapsed(false));
  conversationExpandBtn.addEventListener('click', () => setCollapsed(false));

  // ⌘/Ctrl + B 切换
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      if (win.classList.contains('site-rail-only')) return;
      setCollapsed(!win.classList.contains('collapsed'));
    }
  });

  setCollapsed(false);

  /* ---------- 1.5 拍平后的任务 / 文件夹列表 ---------- */
  const TASK_LIMIT = 6;   // 任务区默认最多展示的条数

  const looseTasksEl  = document.getElementById('looseTasks');
  const expandTasksBtn = looseTasksEl.querySelector('[data-expand-tasks]');
  const looseTasks = Array.from(looseTasksEl.children).filter((item) => item.matches('.task'));
  const looseTasksInner = document.createElement('div');
  looseTasksInner.className = 'loose-tasks-inner';
  while (looseTasksEl.firstChild) looseTasksInner.appendChild(looseTasksEl.firstChild);
  looseTasksEl.appendChild(looseTasksInner);
  const groups     = Array.from(document.querySelectorAll('[data-group]'));
  const labelTasks   = document.getElementById('labelTasks');
  const labelFolders = document.getElementById('labelFolders');
  const toggleTasksSection = document.getElementById('toggleTasksSection');
  const toggleFoldersSection = document.getElementById('toggleFoldersSection');
  const folderGroupsEl = document.getElementById('folderGroups');
  const folderStorageEmpty = document.getElementById('folderStorageEmpty');
const folderStoragePicker = document.getElementById('folderStoragePicker');
const folderStorageBtn = document.getElementById('folderStorageBtn');
const folderStorageLabel = document.getElementById('folderStorageLabel');
const folderStorageMenu = document.getElementById('folderStorageMenu');
const folderStorageOptions = Array.from(folderStorageMenu.querySelectorAll('[data-folder-storage]'));
let folderStorage = 'cloud';

function setFolderStorageOpen(open) {
folderStorageMenu.hidden = !open;
folderStorageBtn.setAttribute('aria-expanded', String(open));
}

function syncFolderStorage() {
folderStorageLabel.textContent = folderStorage === 'local' ? '本地' : '云端';
folderStorageBtn.setAttribute('aria-label', `文件夹位置：${folderStorageLabel.textContent}`);
folderStorageOptions.forEach((button) => button.setAttribute('aria-checked', String(button.dataset.folderStorage === folderStorage)));
folderGroupsEl.classList.toggle('storage-hidden', folderStorage === 'local');
folderStorageEmpty.hidden = folderStorage !== 'local' || toggleFoldersSection.getAttribute('aria-expanded') !== 'true';
requestAnimationFrame(refreshClipped);
}
folderStorageBtn.addEventListener('click', (event) => {
event.stopPropagation();
const opening = folderStorageMenu.hidden;
setFolderOpen(false);
setBranchOpen(false);
closeAccessMenus();
setFolderStorageOpen(opening);
});
folderStorageMenu.addEventListener('click', (event) => {
const option = event.target.closest('[data-folder-storage]');
if (!option) return;
folderStorage = option.dataset.folderStorage;
syncFolderStorage();
setFolderStorageOpen(false);
folderStorageBtn.focus();
});
document.addEventListener('click', (event) => {
if (!folderStoragePicker.contains(event.target)) setFolderStorageOpen(false);
});
document.addEventListener('keydown', (event) => {
if (event.key !== 'Escape' || folderStorageMenu.hidden) return;
setFolderStorageOpen(false);
folderStorageBtn.focus();
});

  const sectionMotions = new WeakMap();
  function setSectionExpanded(button, content, expanded) {
    const fromHeight = content.hidden ? 0 : content.getBoundingClientRect().height;
    sectionMotions.get(content)?.cancel();
    sectionMotions.delete(content);
    button.setAttribute('aria-expanded', String(expanded));
    content.inert = !expanded;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof content.animate !== 'function') {
      content.hidden = !expanded;
      requestAnimationFrame(refreshClipped);
      return;
    }
    content.hidden = false;
    const targetHeight = expanded ? content.getBoundingClientRect().height : 0;
    const animation = content.animate([
      {height:`${fromHeight}px`,opacity:fromHeight ? 1 : 0,overflow:'hidden'},
      {height:`${targetHeight}px`,opacity:expanded ? 1 : 0,overflow:'hidden'}
    ],{duration:360,easing:'cubic-bezier(.22,.68,0,1)'});
    sectionMotions.set(content,animation);
    animation.onfinish = () => {
      if (sectionMotions.get(content) !== animation) return;
      sectionMotions.delete(content);
      content.hidden = !expanded;
      requestAnimationFrame(refreshClipped);
    };
  }

  toggleTasksSection.addEventListener('click', () => {
    const expanded = toggleTasksSection.getAttribute('aria-expanded') !== 'true';
    toggleTasksSection.setAttribute('aria-expanded', String(expanded));
    looseTasksEl.classList.toggle('folded', !expanded);
    looseTasksEl.inert = !expanded;
    requestAnimationFrame(refreshClipped);
  });
  toggleFoldersSection.addEventListener('click', () => {
    setSectionExpanded(toggleFoldersSection, folderGroupsEl, toggleFoldersSection.getAttribute('aria-expanded') !== 'true');
    syncFolderStorage();
  });
  syncFolderStorage();

  let tasksExpanded = false;   // 任务区是否已展开全部

  /* 所有原场景任务按 DOM 顺序进入同一列表，超出上限的部分统一折叠。 */
  function renderTasks() {
    looseTasks.forEach((task, index) => {
      task.hidden = !tasksExpanded && index >= TASK_LIMIT;
    });

    const shown = looseTasks.length;
    const overflow = Math.max(0, shown - TASK_LIMIT);
    expandTasksBtn.hidden = overflow === 0;
    // 标题展示任务总数，子智能体只在对应对话中展示。
    labelTasks.textContent = `置顶 (${shown})`;
    // 按钮只表达展开状态；剩余数量不在操作文案中重复展示。
    expandTasksBtn.textContent = tasksExpanded ? '收起' : '展开';

    toggleTasksSection.parentElement.hidden = shown === 0;
  }

  expandTasksBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tasksExpanded = !tasksExpanded;
    renderTasks();
    refreshClipped();
  });

/* 原场景文件夹全部进入同一列表，并沿用各自的折叠交互。 */
function renderGroups() {
  groups.forEach((group) => {
    group.hidden = false;
  });
  toggleFoldersSection.parentElement.hidden = groups.length === 0;
}

  /* ---------- 1.7 文件夹数据源 ----------
     侧边栏分组、归属选择器共用同一份数据，避免两处文案各写各的。
     default 为兜底文件夹：不归属任何场景，任何场景下都可选，且不可删除。 */
  /* repo 字段标记该文件夹关联了代码仓库，其 branches 决定分支选择器是否出现。
     分支能力跟着「文件夹有没有仓库」走，而非跟着场景走：
     开发场景下也可能存在纯文档文件夹，那里不该出现分支。 */
  /* path 是该文件夹在磁盘上的真实位置，目前仅作为数据留存。
     files 是其内容，type 决定宫格里画哪种缩略图。

     type 为 folder 的项可再带 files，构成下一层。
     结构是递归的：渲染时只看「当前节点的 files」，
     因此嵌多少层都由同一套代码处理，不需要为深度做特例。
     不带 files 的文件夹视为空目录。

     带 preview 的项可在面板内就地打开（决策 2）。preview.kind 决定用哪个
     渲染器，其余字段是该渲染器的输入：
       markdown → text（原文，前端现渲染）
       image    → art （内联 SVG，不引用外部图片）
       html     → html（完整文档，塞进 iframe 的 srcdoc）
     三者都是纯字符串，不发任何请求——脱离本机、双击打开也能显示。
     没有 preview 的项保持只读占位，点开给一句说明而非空白。 */

  /* -- 示例产物 --
     全部内联成字符串或结构，不落成独立文件。这样整个原型只有
     index.html / styles.css / app.js 三个文件，打包发给别人
     或直接双击打开都能完整显示：没有 fetch，就没有
     file:// 协议下的跨域限制，也不会出现「少带了一个资源」。 */

  // 文档：用得上标题、列表、引用、代码、分隔线，覆盖渲染器的各条分支
  const DEMO_MD = [
    '# 门店履约异常｜排查记录',
    '',
    '> 2026-09-21 下午，上海虹桥店。本文由 CatPaw 自动整理自当次对话。',
    '',
    '## 结论',
    '',
    '异常集中在 **17:00–19:00** 的晚高峰，与运力缺口高度重合，',
    '并非系统故障。建议优先补运力，而不是改派单策略。',
    '',
    '## 关键发现',
    '',
    '- 超时订单 **128** 单，占当日总量的 6.2%',
    '- 其中 83% 集中在晚高峰两小时内',
    '- 同商圈另外两家门店同期未出现同等幅度的波动',
    '- 渠道侧数据在 13:45 之后未再更新，需人工复核',
    '',
    '## 下一步',
    '',
    '1. 晚高峰时段前置增配 2 名骑手',
    '2. 对超时订单做一次逐单归因，确认无系统性派单偏差',
    '3. 与渠道方确认数据延迟原因',
    '',
    '---',
    '',
    '核对口径时可直接跑这段：',
    '',
    '```',
    'SELECT store_id, COUNT(*) AS late_cnt',
    'FROM   fulfillment_order',
    'WHERE  biz_date = \'2026-07-27\'',
    '  AND  delivered_at > promised_at',
    'GROUP  BY store_id',
    'ORDER  BY late_cnt DESC;',
    '```',
    '',
    '相关明细见 `门店履约异常明细.xlsx`。',
  ].join('\n');

  /* 图片：画一张「截图」而不是放真实位图。
     位图要么外链、要么内嵌一长串 base64，前者破坏离线可分发，
     后者会让源码里多出几十 KB 不可读的字符。
     SVG 是文本，可读、可改、体积小，且缩放到任何尺寸都清晰。 */
  const DEMO_PNG =
    `<svg viewBox="0 0 640 400" xmlns="http://www.w3.org/2000/svg" role="img"` +
    ` aria-label="应用界面截图">` +
    `<defs><linearGradient id="shotSky" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#eaf2fb"/><stop offset="1" stop-color="#f4eef8"/>` +
    `</linearGradient></defs>` +
    `<rect width="640" height="400" fill="url(#shotSky)"/>` +
    // 窗口外壳：三颗灯 + 标题栏，一眼读出「这是一张软件截图」
    `<rect x="40" y="36" width="560" height="328" rx="10" fill="#fff"` +
    ` stroke="#dfe4ec" stroke-width="1.5"/>` +
    `<path d="M40 46a10 10 0 0 1 10-10h540a10 10 0 0 1 10 10v26H40z" fill="#f2f5f9"/>` +
    `<circle cx="62" cy="54" r="5" fill="#f4bcbc"/>` +
    `<circle cx="80" cy="54" r="5" fill="#f6dfb0"/>` +
    `<circle cx="98" cy="54" r="5" fill="#bfe3c4"/>` +
    // 左侧栏
    `<rect x="40" y="72" width="132" height="292" fill="#fafbfd"/>` +
    [96, 124, 152, 180].map((y, i) =>
      `<rect x="58" y="${y}" width="${[84, 68, 76, 58][i]}" height="8" rx="4"` +
      ` fill="${i === 0 ? '#9db7dd' : '#dde3ec'}"/>`
    ).join('') +
    // 主区标题与两张指标卡
    `<rect x="196" y="98" width="150" height="12" rx="6" fill="#9aa5b6"/>` +
    `<rect x="196" y="128" width="170" height="74" rx="8" fill="#f7f9fc" stroke="#e5eaf2"/>` +
    `<rect x="382" y="128" width="170" height="74" rx="8" fill="#f7f9fc" stroke="#e5eaf2"/>` +
    `<rect x="216" y="150" width="62" height="10" rx="5" fill="#c2cbd8"/>` +
    `<rect x="216" y="170" width="92" height="16" rx="6" fill="#5b93e0"/>` +
    `<rect x="402" y="150" width="62" height="10" rx="5" fill="#c2cbd8"/>` +
    `<rect x="402" y="170" width="76" height="16" rx="6" fill="#8fb8ea"/>` +
    // 折线区：给这张「截图」一个内容焦点
    `<rect x="196" y="218" width="356" height="122" rx="8" fill="#f7f9fc" stroke="#e5eaf2"/>` +
    `<path d="M220 318l56-34 48 18 56-52 52 28 46-40" fill="none" stroke="#3b82e0"` +
    ` stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`;

  /* 网页：一份完整的独立文档，含 <style>，不引用任何外部资源。
     它会被整段塞进 iframe 的 srcdoc，因此必须自带样式，
     宿主页面的 CSS 进不去 iframe。 */
  const DEMO_HTML = [
    '<!DOCTYPE html>',
    '<html lang="zh-CN"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>门店履约异常看板</title>',
    '<style>',
    '*{box-sizing:border-box;margin:0;padding:0}',
    'body{font:14px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;',
    '  color:#1d1d1f;background:#f5f7fa;padding:18px}',
    'h1{font-size:16px;letter-spacing:-.2px}',
    '.sub{color:#86868b;font-size:12px;margin:4px 0 16px}',
    '.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px}',
    '.kpi{background:#fff;border:1px solid #e6e9ef;border-radius:9px;padding:12px}',
    '.kpi .k{font-size:12px;color:#86868b}',
    '.kpi .v{font-size:16px;font-weight:600;margin-top:4px;letter-spacing:-.4px}',
    '.kpi .d{font-size:12px;margin-top:2px}',
    '.up{color:#d1483f}.down{color:#1a7f44}',
    '.card{background:#fff;border:1px solid #e6e9ef;border-radius:9px;padding:12px}',
    '.card h2{font-size:14px;margin-bottom:12px}',
    '.bars{display:flex;align-items:flex-end;gap:10px;height:120px}',
    '.bar{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end}',
    '.bar i{display:block;width:100%;border-radius:4px 4px 0 0;background:#cfe0f6}',
    '.bar.peak i{background:#3b82e0}',
    '.bar span{font-size:12px;color:#86868b}',
    'table{width:100%;border-collapse:collapse;margin-top:12px}',
    'th,td{text-align:left;padding:8px;border-bottom:1px solid #eef1f5;font-size:12px}',
    'th{color:#86868b;font-weight:500;font-size:12px}',
    'td.num{text-align:right;font-variant-numeric:tabular-nums}',
    '.tag{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px}',
    '.tag.bad{background:#fdeceb;color:#d1483f}',
    '.tag.ok{background:#e8f6ed;color:#1a7f44}',
    'footer{margin-top:12px;color:#a1a1a6;font-size:12px}',
    '</style></head><body>',
    '<h1>门店履约异常看板</h1>',
    '<p class="sub">上海虹桥店 · 业务日 2026-07-27 · 数据截至 13:45</p>',
    '<div class="kpis">',
    '  <div class="kpi"><div class="k">超时订单</div><div class="v">128</div>',
    '    <div class="d up">较昨日 +32</div></div>',
    '  <div class="kpi"><div class="k">履约准时率</div><div class="v">93.8%</div>',
    '    <div class="d up">较昨日 -1.6pt</div></div>',
    '  <div class="kpi"><div class="k">平均送达</div><div class="v">34<small>min</small></div>',
    '    <div class="d down">较昨日 -2min</div></div>',
    '</div>',
    '<div class="card">',
    '  <h2>分时段超时单量</h2>',
    '  <div class="bars">',
    // 柱高直接写成百分比：这份文档要能独立打开，不该依赖 JS 现算
    '    <div class="bar"><i style="height:18%"></i><span>11时</span></div>',
    '    <div class="bar"><i style="height:26%"></i><span>13时</span></div>',
    '    <div class="bar"><i style="height:22%"></i><span>15时</span></div>',
    '    <div class="bar peak"><i style="height:86%"></i><span>17时</span></div>',
    '    <div class="bar peak"><i style="height:100%"></i><span>18时</span></div>',
    '    <div class="bar"><i style="height:40%"></i><span>20时</span></div>',
    '  </div>',
    '  <table>',
    '    <thead><tr><th>时段</th><th class="num">超时单</th><th class="num">占比</th><th>判定</th></tr></thead>',
    '    <tbody>',
    '      <tr><td>17:00–18:00</td><td class="num">41</td><td class="num">32.0%</td>',
    '        <td><span class="tag bad">运力缺口</span></td></tr>',
    '      <tr><td>18:00–19:00</td><td class="num">65</td><td class="num">50.8%</td>',
    '        <td><span class="tag bad">运力缺口</span></td></tr>',
    '      <tr><td>其余时段</td><td class="num">22</td><td class="num">17.2%</td>',
    '        <td><span class="tag ok">正常波动</span></td></tr>',
    '    </tbody>',
    '  </table>',
    '</div>',
    '<footer>由 CatPaw 生成 · 该页面为静态产物，可离线打开</footer>',
    '</body></html>',
  ].join('\n');

  const overviewFolderId = 'summary-scenes';
  const overviewFile = {
    name: '湖滨店周末营业时间.docx',
    type: 'word',
    artifact: true,
    sizeBytes: 18600,
    preview: {
      kind: 'word',
      title: '湖滨店周末营业时间',
      sections: [
        { heading: '营业时间', paragraphs: ['周六 09:00–21:00，周日 09:00–21:00。'] },
        { heading: '核对口径', paragraphs: ['以门店管理后台为准。每个工作日核对当周周末的营业安排，有变化时更新到店提醒。'] },
      ],
    },
  };
  const overviewFiles = [
    overviewFile,
    {
      name: '湖滨店营业时间核对表.xlsx',
      type: 'excel',
      artifact: true,
      preview: {
        kind: 'excel',
        sheets: [{
          name: '周末核对',
          columns: ['日期', '后台营业时间', '到店提醒', '核对结果'],
          rows: [
            ['周六', '09:00–21:00', '09:00–21:00', '一致'],
            ['周日', '09:00–21:00', '09:00–21:00', '一致'],
          ],
        }],
      },
    },
    ...[
      ['周末到店提醒文案', '提醒内容', '湖滨店周六、周日 09:00–21:00 营业。'],
      ['营业时间核对清单', '核对步骤', '在门店管理后台分别确认周六和周日的营业时间，再与当前到店提醒对照。'],
      ['周末复核记录', '复核结果', '后台与现有提醒一致，本次无需更新。'],
      ['营业时间变更处理说明', '更新步骤', '发现变更时，记录受影响的日期与新时段，同步更新营业时间文档和到店提醒。'],
    ].map(([title, heading, text]) => ({
      name: `${title}.docx`,
      type: 'word',
      artifact: true,
      preview: { kind: 'word', title, sections: [{ heading, paragraphs: [text] }] },
    })),
  ];
  const FOLDERS = [
    {
      id: 'default', name: '默认文件夹', scope: null, isDefault: true, device: 'local',
      path: '~/CatPaw/默认文件夹',
      files: [
        ...window.ArtifactEditingDemo.files(),
        { name: '门店履约分析.docx', type: 'word', artifact: true, sizeBytes: 23900, preview: {
          kind: 'word', title: '门店履约分析', sections: [
            { heading: '一、分析概览', paragraphs: ['本报告汇总门店履约异常情况，聚焦晚高峰时段的超时订单与运力匹配问题。以下为可编辑的演示数据。', '观察周期：2026 年 9 月 21 日；分析范围：上海虹桥店及周边商圈。'] },
            { heading: '二、核心发现', paragraphs: ['当日超时订单 128 单，占订单总量的 6.2%。其中 83% 集中于 17:00–19:00，峰值时段骑手供给不足。', '同商圈另外两家门店没有出现相同幅度波动，初步排除平台级派单异常。'] },
            { heading: '三、行动建议', paragraphs: ['晚高峰前置增配 2 名骑手，连续观察 7 天的超时率与单均配送时长。', '逐单核对异常订单，并与渠道方确认 13:45 后的数据延迟原因。'] },
          ],
        } },
        { name: '门店履约异常明细.xlsx', type: 'excel', artifact: true, sizeBytes: 18600, preview: {
          kind: 'excel', sheets: [
            { name: '异常明细', columns: ['日期', '门店', '时段', '订单量', '超时单', '超时率', '主要原因'], rows: [
              ['09-21', '上海虹桥店', '11:00–13:00', '318', '11', '', '午间集中下单'],
              ['09-21', '上海虹桥店', '17:00–19:00', '452', '106', '', '晚高峰运力不足'],
              ['09-21', '上海虹桥店', '19:00–21:00', '281', '11', '', '个别订单延迟'],
              ['09-21', '静安寺店', '17:00–19:00', '306', '13', '', '天气影响'],
              ['09-21', '徐家汇店', '17:00–19:00', '295', '9', '', '正常波动'],
            ] },
            { name: '行动跟踪', columns: ['事项', '负责人', '截止日期', '状态', '备注'], rows: [
              ['晚高峰增配骑手', '配送运营', '09-22', '进行中', '计划增配 2 人'],
              ['超时订单逐单复核', '门店经理', '09-23', '待开始', '优先核对高峰时段'],
              ['核查渠道数据延迟', '数据团队', '09-24', '已完成', '确认上游延迟'],
            ] },
          ],
        } },
        {
          name: '门店履约异常看板.html', type: 'html', artifact: true,
          preview: { kind: 'html', html: DEMO_HTML },
        },
        {
          name: '履约异常趋势.png', type: 'png', artifact: true, sizeBytes: 184000,
          preview: { kind: 'image', art: DEMO_PNG },
        },
        {
          name: '导出门店履约明细.py', type: 'code',
          preview: { kind: 'code', text: '# 门店履约明细导出脚本（预览示例）\nfrom pathlib import Path\nimport pandas as pd\n\ndef export_details(source, destination):\n    orders = pd.read_csv(source)\n    orders = orders.drop_duplicates(subset=["订单编号"])\n    orders["待核实"] = orders[["到店时间", "出餐时间"]].isna().any(axis=1)\n    details = orders.sort_values(["门店", "订单编号"])\n    output = Path(destination)\n    output.parent.mkdir(parents=True, exist_ok=True)\n    details.to_excel(output, index=False)\n    return output\n\nif __name__ == "__main__":\n    export_details("data/本周订单.csv", "output/门店履约明细.xlsx")\n' },
        },
        {
          name: '履约异常监测.py', type: 'code',
          preview: { kind: 'code', text: '# 后台监测示例，原型不会启动此脚本。\n# 每 5 分钟读取新增订单，复用已确认的异常规则。\n# 缺失时间戳单独标记；不自动归责或发送通知。\nimport time\n\ndef check_new_orders():\n    # 实际接入时：读取新增记录、按订单 ID 去重、生成待核实清单。\n    print("演示：核对新增履约异常，等待人工确认")\n\nif __name__ == "__main__":\n    while True:\n        check_new_orders()\n        time.sleep(300)\n' },
        },
        {
          name: '系统文件示例', type: 'folder', system: true,
          files: [
            { name: 'README.md', type: 'code', preview: { kind: 'markdown', text: DEMO_MD } },
            { name: 'index.html', type: 'code', preview: { kind: 'html', html: DEMO_HTML } },
            { name: 'styles.css', type: 'code' },
            { name: 'app.js', type: 'code' },
            { name: 'component.jsx', type: 'code' },
            { name: 'main.ts', type: 'code' },
            { name: 'App.tsx', type: 'code' },
            { name: 'Component.vue', type: 'code' },
            { name: 'Widget.svelte', type: 'code' },
            { name: 'config.json', type: 'code' },
            { name: 'layout.xml', type: 'code' },
            { name: 'pipeline.yaml', type: 'code' },
            { name: 'settings.toml', type: 'code' },
            { name: 'runtime.ini', type: 'code' },
            { name: '.env', type: 'code' },
            { name: '.gitignore', type: 'code' },
            { name: 'Dockerfile', type: 'code' },
            { name: 'query.sql', type: 'code' },
            { name: 'schema.graphql', type: 'code' },
            { name: 'analysis.py', type: 'code' },
            { name: 'Service.java', type: 'code' },
            { name: 'Main.kt', type: 'code' },
            { name: 'server.go', type: 'code' },
            { name: 'lib.rs', type: 'code' },
            { name: 'index.php', type: 'code' },
            { name: 'task.rb', type: 'code' },
            { name: 'View.swift', type: 'code' },
            { name: 'main.c', type: 'code' },
            { name: 'engine.cpp', type: 'code' },
            { name: 'types.h', type: 'code' },
            { name: 'Program.cs', type: 'code' },
            { name: 'deploy.sh', type: 'code' },
            { name: 'logo.svg', type: 'code' },
            { name: 'notes.txt', type: 'code' },
          ],
        },
      ],
    },
    {
      id: 'retail', name: '服务零售', scope: 'office', device: 'local',
      path: '~/CatPaw/服务零售',
      files: [
        { name: 'AI 工具约束配置报告.docx', type: 'word', artifact: true, sizeBytes: 21500, preview: {
          kind: 'word', title: 'AI 工具约束配置报告', sections: [
            { heading: '配置概览', paragraphs: ['已梳理 AI 工具的权限边界、文件访问范围与执行约束。'] },
            { heading: '校验结果', paragraphs: ['配置项检查完成，关键约束均已生效。'] },
          ],
        } },
        { name: 'nocode生成效果文件备份',    type: 'folder' },
        { name: 'CONTEXT-PROMPT.md',        type: 'doc' },
        { name: '医药代表备案推文-产品推广优化稿.docx', type: 'doc' },
        { name: 'case_100.csv',             type: 'sheet' },
        { name: '下载',                      type: 'folder' },
        { name: 'TSStubbingSessions',       type: 'folder' },
        { name: '门店履约异常明细.xlsx',      type: 'sheet' },
        { name: '封面图-终稿.png',           type: 'image' },
      ],
    },
    { id: 'expert-team', name: '专家团', scope: 'office', device: 'cloud', path: '~/CatPaw/专家团', files: [] },
    { id: 'background-work', name: '子智能体和后台进程', scope: 'office', device: 'cloud', path: '~/CatPaw/子智能体和后台进程', files: [] },
    { id: 'chat-components', name: '对话内组件', scope: 'office', device: 'cloud', path: '~/CatPaw/对话内组件', files: [] },
    { id: overviewFolderId, name: '摘要场景', scope: 'office', device: 'cloud', path: '云电脑/摘要场景', files: overviewFiles },
    { id: 'visual-cases', name: '可视化', scope: 'office', device: 'remote-mbp', path: '~/CatPaw/可视化', files: [] },
    { id: 'exception-cases', name: '异常处理', scope: 'office', device: 'remote-offline', path: '~/CatPaw/异常处理', files: [] },
    {
      id: 'reports', name: '经营月报', scope: 'office', device: 'local',
      path: '~/CatPaw/经营月报',
      files: [
        { name: '2026-Q1',                  type: 'folder' },
        { name: '三月份核心指标归因.docx',    type: 'doc' },
        { name: '区域对比明细.xlsx',          type: 'sheet' },
        { name: '人效对比图.png',            type: 'image' },
      ],
    },
  ];

  const backgroundReportNames = ['门店履约分析.docx', '门店履约异常明细.xlsx'];
  FOLDERS.find(folder => folder.id === 'background-work').files = structuredClone(
    FOLDERS.find(folder => folder.isDefault).files.filter(file => backgroundReportNames.includes(file.name))
  );
  const chatComponentArtifactNames = [
    '门店履约异常看板.html',
    '季度经营复盘.pptx',
    '季度经营复盘说明.docx',
    '季度经营数据.xlsx',
    '门店履约分析.docx',
    '履约异常趋势.png',
  ];
  FOLDERS.find(folder => folder.id === 'chat-components').files = [
    ...structuredClone(
      FOLDERS.find(folder => folder.isDefault).files.filter(file => chatComponentArtifactNames.includes(file.name))
    ),
    {
      name: 'catpaw-desktop-deploy-playbook.md',
      type: 'code',
      artifact: false,
      sizeBytes: 2840,
      preview: {
        kind: 'markdown',
        text: [
          '# CatPaw 电脑端 Demo 自动同步发布流程',
          '',
          '## 1. 检查远端更新',
          '- 检查 `git@github.com:tianyiliu1905/catpaw-redesign.git` 的 `visual_design` 分支最新提交。',
          '- 对比 `catpaw-desktop-last-deployed.json` 中记录的已发布提交号。',
          '- 如果没有新提交，直接汇报「已是最新，未发布」，不重复触发构建。',
          '',
          '## 2. 执行同步发布',
          '- 拉取最新提交并校验静态资源与入口文件完整。',
          '- 触发发布流水线并等待站点生效。',
          '- 发布完成后更新 `catpaw-desktop-last-deployed.json`，汇报提交短哈希与访问地址。',
        ].join('\n'),
      },
    },
  ];

  const SIDEBAR_DEVICES = [
    { id: 'local', label: '本机', kind: 'laptop', online: true },
    { id: 'cloud', label: '云电脑', kind: 'cloud', online: true },
    { id: 'remote-mbp', label: 'MBP-JYD7H6THQ9', fullName: 'MBP-JYD7H6THQ9-1950.local', kind: 'laptop', online: true },
    { id: 'remote-offline', label: 'L-82249', fullName: 'L-82249-1832', kind: 'laptop', online: false, lastSeen: '今天 11:20' },
  ];

  function renderFolderGlyph(deviceId, online = true, cls = 'ic') {
    if (deviceId === 'cloud') {
      return `<svg viewBox="0 0 18 18" class="${cls}" style="stroke-width:1.125" fill="none" aria-hidden="true"><path d="M7.3125 15.75C4.94247 15.75 3.75745 15.75 2.9062 15.1812C2.53768 14.935 2.22128 14.6186 1.97504 14.25C1.40625 13.3988 1.40625 12.2138 1.40625 9.84375V8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0937 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875V9.98438" stroke-linecap="round" stroke="currentColor"/><path d="M10.7719 15.8345C10.1156 15.8345 9 15.5392 9 14.3579C9 12.9798 10.3781 12.6845 10.7719 12.6845C10.9688 11.9954 11.3625 10.9126 12.9375 10.9126C14.3156 10.9126 14.9063 11.7001 15.1031 12.3892C15.1031 12.3892 16.875 12.586 16.875 14.2595C16.875 15.4407 15.8906 15.8345 15.1031 15.8345H12.5438H10.7719Z" stroke-linejoin="round" stroke="currentColor"/></svg>`;
    }
    if (deviceId && deviceId !== 'local') {
      const accent = online ? 'var(--brand-green)' : 'var(--text-4)';
      return `<svg viewBox="0 0 18 18" class="${cls}" style="stroke-width:1.125" fill="none" aria-hidden="true"><path d="M16.5938 8.71875V7.92621C16.5938 6.93332 16.5938 6.43687 16.4398 6.04238C16.2111 5.45643 15.7477 4.99294 15.1617 4.76428C14.7672 4.61034 14.2708 4.61034 13.2779 4.61034H12.0937C11.0495 4.61034 10.0846 4.05325 9.5625 3.14892C9.04039 2.24459 8.07548 1.6875 7.03125 1.6875H6.04219C4.86906 1.6875 4.2825 1.6875 3.80506 1.83176C2.72355 2.15854 1.87729 3.0048 1.55051 4.08631C1.40625 4.56375 1.40625 5.15031 1.40625 6.32344V8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97465 15.75 8.15739 15.75C8.25415 15.75 8.34766 15.75 8.4375 15.75" stroke-linecap="round" stroke="currentColor"/><path d="M10.6875 10.125H15.1875C15.4982 10.125 15.75 10.3768 15.75 10.6875V13.5C15.75 13.8107 15.4982 14.0625 15.1875 14.0625H10.6875C10.3768 14.0625 10.125 13.8107 10.125 13.5V10.6875C10.125 10.3768 10.3768 10.125 10.6875 10.125Z" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M10.6875 15.75H15.1875" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>`;
    }
    return `<svg viewBox="0 0 18 18" class="${cls}" style="stroke-width:1.125" fill="none" aria-hidden="true"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938" stroke="currentColor"/></svg>`;
  }

  /* 拍平后展示全部文件夹，默认文件夹仍恒在首位。 */
  function foldersForScope(scope) {
    if (scope === 'all') return FOLDERS.slice();
    return FOLDERS.filter((f) => f.isDefault || f.scope === scope);
  }

  /* ---------- 1.75 摘要文件列表 ----------
     浮窗展示的始终是输入框下方选中的归属文件夹，不再是写死的工程目录。
     「我把任务存到哪」与「摘要里看到什么」因此指向同一个对象。 */
  const fileGrid = document.getElementById('fileGrid');
  const workbenchLandingRecentList = document.getElementById('workbenchLandingRecentList');
const MAX_RECENT_FILES = 12;

  /* 最近文件记录供右文件面板和添加文件菜单使用。 */
  function seedRecentFiles() {
    const entries = [];
    const visit = (nodes, chain) => {
      (nodes || []).forEach((node) => {
        const nextChain = chain.concat(node);
        if (node.type === 'folder') visit(node.files, nextChain);
        else entries.push({ node, chain: nextChain, opened: '刚刚' });
      });
    };
    FOLDERS.forEach((folder) => visit(folder.files, [folder]));
    return entries.slice(0, MAX_RECENT_FILES);
  }

  let recentOpenedFiles = seedRecentFiles();

  /* 缩略图按类型绘制。不画品牌化的「Word / Excel」标志，
     因为文件可能来自任何工具；改用「纸张 + 内容骨架」这一层抽象，
     让人先认出「这是一篇文档 / 一张表 / 一段代码」，再去读文件名。

     渐变在宫格顶部只定义一次。若写进每个缩略图内部，
     一屏几十个元素就会出现几十个同名 id——HTML 不允许 id 重复。 */
  const GRADIENT_DEFS =
    `<svg class="f-defs" aria-hidden="true">` +
    `<linearGradient id="fgFolder" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#8fd0f7"/><stop offset="1" stop-color="#3c9ae8"/>` +
    `</linearGradient>` +
    `<linearGradient id="fgImage" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#cfe3f5"/><stop offset="1" stop-color="#eadcf0"/>` +
    `</linearGradient>` +
    `</svg>`;

  const THUMBS = {
    /* PPT 与其他办公文件共用纸张图示，不在概览中绘制封面缩略图。 */
    ppt: () => productFile('P', '#e76f3c', '<rect x="10" y="20" width="27" height="17" rx="1"/><path d="M15 42h17"/>'),
    word: () => productFile('W', '#3478d4', '<path d="M11 20h24M11 25h24M11 30h17"/>'),
    excel: () => productFile('X', '#2d9b62', '<path d="M11 19h24v16H11zM11 24h24M11 29h24M19 19v16M27 19v16"/>'),
    html: () => productFile('HTML', '#e76f3c', '<path d="m17 22-5 5 5 5M29 22l5 5-5 5M26 18l-6 18"/>'),
    png: () =>
      `<svg class="f-img" viewBox="0 0 56 44" aria-hidden="true">` +
      `<rect width="56" height="44" rx="4" fill="url(#fgImage)"/>` +
      `<circle cx="42" cy="12" r="5" fill="#fff" opacity=".75"/>` +
      `<path d="M0 44l17-17 11 11 9-8 19 14z" fill="#93b8d8" opacity=".85"/>` +
      `<rect x="4" y="4" width="20" height="10" rx="3" fill="#fff" opacity=".9"/>` +
      `<text x="14" y="11.5" text-anchor="middle" font-size="7" font-weight="700" fill="#667085">PNG</text>` +
      `</svg>`,

    folder: () =>
      `<svg class="f-folder" viewBox="0 0 58 46" aria-hidden="true">` +
      // 后层：露出顶部一条，做出「一沓」的厚度
      `<path d="M2 8a4 4 0 0 1 4-4h14l5 5h27a4 4 0 0 1 4 4v5H2z" fill="#6fbdf0"/>` +
      // 前层：主体
      `<rect x="2" y="11" width="54" height="33" rx="4" fill="url(#fgFolder)"/>` +
      `</svg>`,

    doc: () =>
      page(
        // 首行加深当标题，其余是正文；每三行短一截，模拟段落收尾
        `<rect class="f-line accent" x="8" y="14" width="22" height="2.4" rx="1.2"/>` +
        [20, 25, 30, 35, 40, 45].map((y, i) =>
          `<rect class="f-line" x="8" y="${y}" width="${i % 3 === 2 ? 20 : 30}" height="1.8" rx=".9"/>`
        ).join('')
      ),

    sheet: () =>
      page(
        `<rect class="f-cell head" x="8" y="14" width="30" height="6" rx="1"/>` +
        [22, 30, 38, 46].map((y) =>
          `<rect class="f-cell" x="8" y="${y}" width="30" height="6" rx="1"/>`
        ).join('') +
        // 两道白缝把色带切成三列，否则只会被读成堆叠的段落
        `<rect x="17.5" y="14" width="1.2" height="38" fill="#fff"/>` +
        `<rect x="27.5" y="14" width="1.2" height="38" fill="#fff"/>`
      ),

    code: () =>
      page(
        // 缩进错落是代码区别于正文的唯一线索，行宽必须不齐
        [[8, 14, 14], [12, 19, 18], [12, 24, 12], [8, 29, 20], [12, 34, 16], [8, 39, 10]]
          .map(([x, y, w], i) =>
            `<rect class="f-code${i % 3 === 0 ? ' accent' : ''}" x="${x}" y="${y}" width="${w}" height="2.2" rx="1.1"/>`
          ).join('')
      ),

    image: () =>
      `<svg class="f-img" viewBox="0 0 56 44" aria-hidden="true">` +
      `<rect width="56" height="44" rx="3" fill="url(#fgImage)"/>` +
      // 远山 + 太阳：比相机图标更接近「一张真实缩略图」的样子
      `<circle cx="42" cy="12" r="5" fill="#fff" opacity=".75"/>` +
      `<path d="M0 44l17-17 11 11 9-8 19 14z" fill="#93b8d8" opacity=".85"/>` +
      `</svg>`,
  };

  function productFile(label, color, inner) {
    return `<svg class="f-product" viewBox="0 0 46 58" aria-hidden="true">` +
      `<path d="M2 4a3 3 0 0 1 3-3h22l17 16.5V54a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill="#fff" stroke="#dcdce2"/>` +
      `<path d="M27 1l17 16.5H30a3 3 0 0 1-3-3z" fill="#ececed"/>` +
      `<rect x="6" y="8" width="${label.length > 2 ? 21 : 15}" height="8" rx="2" fill="${color}"/>` +
      `<text x="${label.length > 2 ? 16.5 : 13.5}" y="14" text-anchor="middle" font-size="5.8" font-weight="700" fill="#fff">${label}</text>` +
      `<g fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner}</g>` +
      `</svg>`;
  }

  /* 所有纸张类共用同一张页面底板，只有内部骨架不同。
     右上角切角是「纸」的通用符号，缺了它就只是个白方块。 */
  function page(inner) {
    return (
      `<svg class="f-page" viewBox="0 0 46 58" aria-hidden="true">` +
      `<path d="M2 4a3 3 0 0 1 3-3h22l17 16.5V54a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z"` +
      ` fill="#fff" stroke="#dcdce2" stroke-width="1"/>` +
      // 折角：用比页面略深的灰填充，做出翻起的一角
      `<path d="M27 1l17 16.5H30a3 3 0 0 1-3-3z" fill="#ececed"/>` +
      inner +
      `</svg>`
    );
  }

  /* 摘要只展示当前归属文件夹的首层产物；路径数组继续用于把点击条目
     交给工具工作区时保留完整来源链。 */
  let filePath = [];

  function currentNode() {
    return filePath[filePath.length - 1] || null;
  }

  function rememberRecentFile(node, chain) {
    if (!node || node.type === 'folder') return;
    recentOpenedFiles = recentOpenedFiles.filter((entry) => entry.node !== node);
    recentOpenedFiles.unshift({ node, chain: chain.slice(), opened: '刚刚' });
recentOpenedFiles = recentOpenedFiles.slice(0, MAX_RECENT_FILES);
renderWorkbenchLandingRecents();
  }

  function renderWorkbenchLandingRecents() {
    const entries = recentOpenedFiles.slice(0, 8);
    workbenchLandingRecentList.innerHTML = entries.length ? entries.map((entry, index) =>
      `<button class="workbench-landing-file" type="button" data-landing-recent="${index}" title="${esc(entry.node.name)}">` +
      `<span class="workbench-landing-file-icon">${summaryArtifactIcon(artifactType(entry.node))}</span>` +
      `<span class="workbench-landing-file-name">${esc(entry.node.name)}</span></button>`
    ).join('') : '<p class="workbench-landing-empty">还没有打开过文件</p>';
  }

  function artifactType(node) {
    const name = String(node?.name || '').toLowerCase();
    if (/\.pptx?$/.test(name)) return 'ppt';
    if (/\.docx?$/.test(name)) return 'word';
    if (/\.xlsx?$/.test(name)) return 'excel';
    if (/\.html?$/.test(name)) return 'html';
    if (/\.png$/.test(name)) return 'png';
    return null;
  }

function isArtifactNode(node) {
return Boolean(artifactType(node));
}

function summaryArtifactIcon(type) {
const icon = { word: 'doc', png: 'image' }[type] || type || 'doc';
return `<img src="assets/artifact-${icon}.svg" alt="" aria-hidden="true">`;
}

  function renderFileGrid(folder) {
    const files = (folder.files || [])
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => isArtifactNode(f));
    const summaryArtifactsMore = document.getElementById('summaryArtifactsMore');
    if (summaryArtifactsMore) {
      summaryArtifactsMore.hidden = files.length <= 5;
      if (summaryArtifactsMore.hidden) {
        fileGrid.dataset.expanded = 'false';
        summaryArtifactsMore.setAttribute('aria-expanded', 'false');
        summaryArtifactsMore.textContent = '查看全部';
      }
    }
    if (!files.length) {
      fileGrid.innerHTML = '';
      return;
    }

    // 保留文件夹中的原顺序，同时携带原下标供摘要操作回查同一节点。
fileGrid.innerHTML = files
.map(({ f, i }) => {
const type = artifactType(f);
const thumb = summaryArtifactIcon(type);
        return (
          `<div class="summary-file-row" data-file-index="${i}">` +
          `<button class="fitem" type="button" data-file-type="${type}" title="${esc(f.name)}">` +
          `<span class="fthumb">${thumb}</span><span class="fname">${esc(f.name)}</span></button>` +
          `<button class="summary-file-more" type="button" aria-label="更多操作：${esc(f.name)}" aria-haspopup="menu" title="更多操作">` +
          `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g></svg></button></div>`
        );
      })
      .join('');
  }

  /* -- 预览 --
     三种渲染器共用同一个容器，由 preview.kind 分派。
     容器与宫格互斥：同一时刻面板里只有一样东西，
     不做「左边列表右边预览」的双栏——460px 宽分成两半后两边都不好用。

     所有内容都是本地字符串，没有一次网络请求。
     这是「打包发给别人也能正常显示」的前提：一旦改成 fetch 外部文件，
     file:// 协议下会被同源策略拦掉，对方双击打开只会看到空白。 */

  /* 文本插进 HTML 前一律先过这里。
     示例数据是我们自己写的，但渲染器不该对输入做这种假设——
     将来接上真实文件后，文件名与正文都来自外部。 */
  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* 极简 Markdown → HTML。
     只认这份原型用得上的语法：标题、列表、引用、代码块、行内强调、分隔线。
     不引第三方库是刻意的：引一个就意味着多一个外部文件，
     整份原型也就不再是「三个文件、双击即开」。

     逐行扫描而非一次性正则替换：列表与代码块是跨行的结构，
     需要记住「上一行属于哪个块」，单行正则表达不了这种状态。 */
  function renderMarkdown(src) {
    const lines = String(src).split('\n');
    const out = [];
    let listType = null;    // 当前是否在 ul / ol 里
    let inCode = false;     // 当前是否在 ``` 围栏内
    let codeBuf = [];

    // 行内标记在最后统一处理：强调与代码片段不跨行，无需状态
    const inline = (t) =>
      esc(t)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+?)`/g, '<code>$1</code>');

    const closeList = () => {
      if (listType) { out.push(`</${listType}>`); listType = null; }
    };
    const openList = (type) => {
      if (listType !== type) { closeList(); out.push(`<${type}>`); listType = type; }
    };

    lines.forEach((raw) => {
      const line = raw.replace(/\s+$/, '');

      // 代码围栏优先：栏内的 # 与 - 是代码，不是标题和列表
      if (/^```/.test(line)) {
        if (inCode) {
          out.push(`<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          closeList();
          inCode = true;
        }
        return;
      }
      if (inCode) { codeBuf.push(raw); return; }

      if (!line) { closeList(); return; }

      if (/^---+$/.test(line)) { closeList(); out.push('<hr>'); return; }

      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        closeList();
        const lv = h[1].length;
        out.push(`<h${lv}>${inline(h[2])}</h${lv}>`);
        return;
      }

      if (/^>\s?/.test(line)) {
        closeList();
        out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
        return;
      }

      const ul = line.match(/^[-*]\s+(.*)$/);
      if (ul) { openList('ul'); out.push(`<li>${inline(ul[1])}</li>`); return; }

      const ol = line.match(/^\d+\.\s+(.*)$/);
      if (ol) { openList('ol'); out.push(`<li>${inline(ol[1])}</li>`); return; }

      closeList();
      out.push(`<p>${inline(line)}</p>`);
    });

    // 文档可能以未闭合的列表或围栏结尾，收尾时补上
    closeList();
    if (inCode && codeBuf.length) {
      out.push(`<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`);
    }
    return out.join('\n');
  }

  function spreadsheetCell(sheet, row, column) {
    if (sheet.name === '异常明细' && column === 5) {
      const orders = Number(sheet.rows[row]?.[3]) || 0;
      const late = Number(sheet.rows[row]?.[4]) || 0;
      return orders ? `${(late / orders * 100).toFixed(1)}%` : '—';
    }
    return String(sheet.rows[row]?.[column] ?? '');
  }

  function renderWordPreview(preview, item) {
    const zoom = item.officeZoom || 100;
    const toolsOpen = Boolean(item.wordToolsExpanded);
    const editing = Boolean(item.wordEditing);
    const sections = preview.sections.map((section, sectionIndex) => `
      <section class="word-section" id="word-section-${sectionIndex}">
        <h2>${esc(section.heading)}</h2>
        ${section.paragraphs.map((text, paragraphIndex) => `<p contenteditable="${!preview.referenceDemo || editing ? 'true' : 'false'}" ${!preview.referenceDemo || editing ? 'role="textbox" aria-multiline="true"' : ''}
          aria-label="${esc(section.heading)}第 ${paragraphIndex + 1} 段" data-word-section="${sectionIndex}" data-word-paragraph="${paragraphIndex}" spellcheck="false">${esc(text)}</p>`).join('')}
      </section>`).join('');
    return `<div class="pv-office pv-word" aria-label="文档演示预览">
      <div class="office-toolbar word-toolbar"><div class="word-toolbar-controls" role="toolbar" aria-label="文档编辑工具"><button type="button" data-word-action="undo" aria-label="撤销" title="撤销"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m8 7-4 3 4 3M4 10h10a5.5 5.5 0 1 1-1 10.9"/></svg></button><button type="button" data-word-action="redo" aria-label="重做" title="重做"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m16 7 4 3-4 3M20 10H10a5.5 5.5 0 1 0 1 10.9"/></svg></button><button type="button" class="word-tools-toggle" data-word-action="toggle-tools" aria-label="${toolsOpen ? '收起' : '展开'}编辑工具" title="${toolsOpen ? '收起' : '展开'}编辑工具" aria-expanded="${toolsOpen}" aria-controls="word-edit-drawer"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M8 7.5V5.8a2.3 2.3 0 0 1 2.3-2.3h3.4A2.3 2.3 0 0 1 16 5.8v1.7"/><rect x="3" y="7.5" width="18" height="13.5" rx="2.6"/><path d="M3 13h6.5m5 0H21"/><rect x="9.5" y="11.7" width="5" height="2.8" rx=".8"/></svg></button></div><div class="word-edit-drawer" id="word-edit-drawer" ${toolsOpen ? '' : 'hidden'} role="toolbar" aria-label="文档文字工具"><button type="button" data-word-action="edit" aria-pressed="${editing}">${editing ? '完成编辑' : '编辑文字'}</button><button type="button" data-word-action="bold" aria-label="加粗" title="加粗"><strong>B</strong></button><button type="button" data-word-action="italic" aria-label="斜体" title="斜体"><em>I</em></button><button type="button" data-word-action="underline" aria-label="下划线" title="下划线"><u>U</u></button><span class="office-status" aria-live="polite">${item.officeEdited ? '已编辑 · 当前会话' : '已保存'}</span></div><div class="office-zoom"><button type="button" data-office-zoom="-10" aria-label="缩小文档"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button><span>${zoom}%</span><button type="button" data-office-zoom="10" aria-label="放大文档"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button></div></div>
      <div class="word-layout"><div class="word-canvas"><article class="word-page" style="--office-zoom:${zoom / 100}"><h1>${esc(preview.title)}</h1><div class="word-subtitle">${esc(preview.subtitle || '上海虹桥店 · 2026 年 9 月 21 日')}</div><hr>${sections}<footer>由 CatPaw 生成 · 演示文档</footer></article></div></div>
    </div>`;
  }

  function renderExcelPreview(preview, item) {
    const sheetIndex = Math.min(item.officeSheet || 0, preview.sheets.length - 1);
    const sheet = preview.sheets[sheetIndex];
    const query = (item.officeFilter || '').toLocaleLowerCase();
    const rows = sheet.rows.map((row, rowIndex) => ({ row, rowIndex }))
      .filter(({ row, rowIndex }) => !query || sheet.columns.some((_, columnIndex) => spreadsheetCell(sheet, rowIndex, columnIndex).toLocaleLowerCase().includes(query)));
    const letters = sheet.columns.map((_, index) => String.fromCharCode(65 + index));
    return `<div class="pv-office pv-excel" aria-label="表格演示预览">
      <div class="office-toolbar">${preview.referenceDemo ? '<span>拖动选择单元格区域，添加到对话</span>' : '<span>开始</span><span>插入</span><span>数据</span><span>公式</span>'}<span class="office-status" aria-live="polite">${item.officeEdited ? '已编辑 · 当前会话' : '已保存'}</span></div>
      <div class="excel-actions"><label>查找 <input type="search" data-excel-filter placeholder="筛选当前工作表" value="${esc(item.officeFilter || '').replace(/"/g, '&quot;')}"></label>${preview.referenceDemo ? '' : '<button type="button" data-excel-add>＋ 添加一行</button>'}<span>${rows.length} / ${sheet.rows.length} 行</span></div>
      <div class="excel-formula"><span data-excel-address>选择单元格</span><span class="excel-fx">ƒx</span><output data-excel-value>选中单元格后显示内容</output></div>
      <div class="excel-scroll"><table class="excel-grid"><thead><tr><th class="excel-corner"></th>${letters.map(letter => `<th>${letter}</th>`).join('')}</tr><tr><th class="excel-row-number">${preview.referenceDemo ? '1' : '#'}</th>${sheet.columns.map(name => `<th class="excel-column-name">${esc(name)}</th>`).join('')}</tr></thead><tbody>${rows.map(({ row, rowIndex }) => `<tr><th class="excel-row-number">${rowIndex + (preview.referenceDemo ? 2 : 1)}</th>${row.map((_, columnIndex) => `<td tabindex="0" data-excel-row="${rowIndex}" data-excel-column="${columnIndex}" data-excel-address="${letters[columnIndex]}${rowIndex + (preview.referenceDemo ? 2 : 1)}" title="${preview.referenceDemo ? '选择后添加到对话' : columnIndex === 5 && sheet.name === '异常明细' ? '根据超时单 ÷ 订单量自动计算' : '双击编辑'}">${esc(spreadsheetCell(sheet, rowIndex, columnIndex))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="excel-tabs" role="tablist" aria-label="工作表">${preview.sheets.map((entry, index) => `<button type="button" role="tab" data-excel-sheet="${index}" aria-selected="${index === sheetIndex}" class="${index === sheetIndex ? 'active' : ''}">${esc(entry.name)}</button>`).join('')}</div>
    </div>`;
  }

  const PREVIEWS = {
    word: (preview, item) => renderWordPreview(preview, item),
    excel: (preview, item) => renderExcelPreview(preview, item),
    /* PPT：参考桌面演示文稿编辑器，直接展示可辨认的编辑态，而不是文件占位。 */
    ppt: (preview,item) => preview.referenceDemo ? window.ArtifactEditingDemo.renderPpt(preview,item) : `<div class="pv-ppt" aria-label="季度经营复盘演示文稿预览">
      <nav class="ppt-ribbon" aria-label="演示文稿工具栏">
        <span>开始</span><span>插入</span><span>设计</span><span>切换</span><span>动画</span><span>放映</span><span>审阅</span><span>视图</span>
        <b>格式</b>
      </nav>
      <div class="ppt-editor">
        <aside class="ppt-slides" aria-label="幻灯片缩略图">
          <button class="ppt-thumb active"><i>1</i><span class="ppt-thumb-cover"><b>季度经营复盘</b><small>2026 Q3</small></span></button>
          <button class="ppt-thumb"><i>2</i><span><b>核心经营指标</b><small class="ppt-mini-kpis">18.4%　92.6%</small></span></button>
          <button class="ppt-thumb"><i>3</i><span><b>区域业绩表现</b><small class="ppt-mini-chart"></small></span></button>
          <button class="ppt-thumb"><i>4</i><span><b>门店优秀案例</b><small class="ppt-mini-cards"></small></span></button>
          <button class="ppt-thumb"><i>5</i><span><b>下一步行动</b><small>聚焦增长 · 提升履约</small></span></button>
        </aside>
        <main class="ppt-workspace">
          <div class="ppt-formatbar"><b>AI 排版</b><span>B</span><i>I</i><u>U</u><span>24</span><span>思源黑体</span><span>↕</span><span>≡</span><span>•••</span></div>
          <article class="ppt-slide">
            <div class="ppt-cover-visual"><span class="ppt-screen"></span><span class="ppt-keyboard"></span></div>
            <div class="ppt-title-selection"><i></i><i></i><i></i><i></i><h1>季度经营复盘<br><strong>稳增长 · 提效率</strong></h1></div>
            <p>服务零售事业部　·　2026 Q3</p>
            <small>CATPAW GENERATED</small>
          </article>
          <div class="ppt-notes"><b>备注</b><span>本季度核心指标保持稳健增长，履约效率和门店经营质量持续改善。</span></div>
        </main>
      </div>
    </div>`,

    /* 文档：渲染成排版后的富文本，而不是显示源码。
       用户要的是「这篇文档写了什么」，不是「它的标记长什么样」。 */
    markdown: (p) => `<article class="md">${renderMarkdown(p.text)}</article>`,

    /* 图片：居中、留出周边留白，并压在浅色棋盘格上。
       棋盘格是图像工具里表达「这块是透明的」的通用符号，
       顺带也把图片的边界从白色面板里划了出来。 */
    image: (p) => `<div class="pv-image">${p.art}</div>`,

    /* 网页：srcdoc 而非 src。
       src 要指向一个真实 URL，在 file:// 下会撞上同源策略；
       srcdoc 是把整份文档作为字符串交给 iframe，不涉及任何请求，
       因此本地双击打开也能正常渲染。

       sandbox 留空值：默认即禁用脚本、表单与顶层跳转。
       预览是「看一眼产物」，不该让这份文档反过来操纵宿主页面。 */
    html: (p) =>
      `<div class="reference-html"><iframe class="pv-frame" sandbox="allow-same-origin" srcdoc="${esc(p.html).replace(/"/g, '&quot;')}"` +
      ` title="网页预览"></iframe></div>`,
  };

  /* 没有 preview 数据的文件：给一句说明，而不是留白。
     空白会被读成「加载失败」，而这里的事实是「这类文件还没接渲染器」。 */
  function previewFallback(node) {
    return (
      `<div class="pv-empty">` +
      `<svg viewBox="0 0 24 24" class="pv-empty-ic">` +
      `<path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/>` +
      `<path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/></svg>` +
      `<p class="pv-empty-title">${esc(node.name)}</p>` +
      `<p class="pv-empty-desc">这类文件的预览还没接上，可先在系统中打开</p>` +
      `</div>`
    );
  }

// Read the current conversation's actual calls, including completed call history.
function renderSummaryAgents() {
  const section = document.getElementById('summaryAgentsSection');
  const list = document.getElementById('summaryAgentsList');
  if (!section || !list) return;
  const active = document.querySelector('.main')?.classList.contains('conversation-open');
  const thread = document.getElementById('conversationThread');
  const agents = new Map();
  if (active && thread) {
    thread.querySelectorAll('.stage-delegation-node').forEach(node => {
      const title = node.querySelector('.stage-delegation-title')?.textContent;
      if (!title) return;
      const paused = node.closest('.conversation-stage-demo')?.dataset.pausedAt;
      const state = node.dataset.state;
      agents.set(title, {title, avatarIndex:Number(node.dataset.delegationIndex ?? node.querySelector('details')?.dataset.delegationIndex ?? 0), detail:node.querySelector('.stage-agent-open')?.dataset.agentDetail || node.querySelector('details > p')?.textContent || '',
        status:state === 'done' ? '已完成' : paused ? '已暂停' : state === 'running' ? '执行中' : '等待中'});
    });
    thread.querySelectorAll('.conversation-subagent').forEach(node => {
      const title = node.querySelector('.conversation-activity-detail')?.textContent;
      if (title) agents.set(title, {title, detail:'', status:node.querySelector('.is-done') ? '已完成' : '执行中'});
    });
  }
  const backgroundAgents = active ? document.querySelectorAll('.background-agent-capsule[data-background-kind="agent"]') : [];
  for (const [avatarIndex, backgroundAgent] of [...backgroundAgents].entries()) {
    const {summaryAgent:title, agentDetail:detail, agentStatus:status} = backgroundAgent.dataset;
    agents.set(title, {title, detail, status, avatarIndex});
  }
  section.hidden = true;
  if (list.innerHTML !== '') list.innerHTML = '';
  const child = document.getElementById('subagentConversationPage') || document.querySelector('.subagent-workspace-pane.active .subagent-conversation-page');
  if (child) {
    const agent = agents.get(child.dataset.agentTitle);
    if (agent) {
      child.dataset.agentStatus = agent.status;
      child.querySelector('[data-agent-live-status]').textContent = agent.status;
      child.querySelector('[data-agent-live-copy]').textContent = subagentStatusCopy(agent.status);
    }
  }
}

function demoAgentAvatarSrc(index = 0) {
  const selected = ['07.svg', '09.svg', '11.svg', '14-purple.svg', '15.svg', '19-link.svg', '20-warning.svg'];
  const avatar = selected[((index % selected.length) + selected.length) % selected.length];
  return `assets/subagent-soft-geometric/${avatar}?v=20261229-vivid`;
}

const SUBAGENT_STATUS_META = {
  unstart:    { label: '未开始',   terminal: false, copy: '已创建子任务，等待开始执行。' },
  running:    { label: '执行中',   terminal: false, copy: '正在处理这项任务，完成后将结果交回主 Agent。' },
  cancelling: { label: '取消中',   terminal: false, copy: '正在停止当前子任务并清理中间状态。' },
  pause:      { label: '等待用户处理', terminal: false, copy: '任务已暂停，正在等待你确认或补充信息后继续处理。' },
  completed:  { label: '已完成',   terminal: true,  copy: '子任务已完成，结果已交回主 Agent 汇总。' },
  failed:     { label: '执行失败', terminal: true,  copy: '执行过程中遇到异常，未能完成当前子任务。' },
  canceled:   { label: '已取消',   terminal: true,  copy: '该子任务已被取消，未生成最终汇总结果。' },
  archived:   { label: '已归档',   terminal: true,  copy: '子任务已归档，记录仍可随时回看。' }
};
function subagentStatusCopy(status) {
  if (SUBAGENT_STATUS_META[status]) return SUBAGENT_STATUS_META[status].copy;
  return status === '已完成' || status === '执行完成' ? SUBAGENT_STATUS_META.completed.copy :
    status === '未开始' || status === '等待中' ? SUBAGENT_STATUS_META.unstart.copy :
    status === '取消中' ? SUBAGENT_STATUS_META.cancelling.copy :
    status === '等待用户处理' || status === '等待处理' || status === '已暂停' ? SUBAGENT_STATUS_META.pause.copy :
    status === '执行失败' ? SUBAGENT_STATUS_META.failed.copy :
    status === '已取消' ? SUBAGENT_STATUS_META.canceled.copy :
    status === '已归档' ? SUBAGENT_STATUS_META.archived.copy : SUBAGENT_STATUS_META.running.copy;
}
function closeSubagentConversation() {
  const child = document.getElementById('subagentConversationPage');
  if (!child) return;
  child.remove();
  const parent = document.getElementById('conversationPage');
  parent.inert = false;
  parent.removeAttribute('aria-hidden');
  document.getElementById('conversationPrompt')?.focus({preventScroll:true});
}
function openSubagentConversation(button, workspaceHost = null, returnToParent = closeSubagentConversation) {
  if (!workspaceHost && window.openSubagentWorkspace) return window.openSubagentWorkspace(button);
  if (!workspaceHost) closeSubagentConversation();
  const title = button.dataset.summaryAgent;
  const detail = button.dataset.agentDetail || title;
  const status = button.dataset.agentStatus;
  const child = document.createElement('section');
  if (!workspaceHost) child.id = 'subagentConversationPage';
  child.className = 'conversation-page subagent-conversation-page';
  child.dataset.agentTitle = title;
  child.dataset.agentStatus = status;
  child.setAttribute('aria-label', `子智能体对话：${title}`);
  child.innerHTML = `${workspaceHost ? '' : `<header class="conversation-task-bar"><button class="subagent-back" type="button"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 5-7 7 7 7M3 12h18"/></svg>返回主对话</button><span class="subagent-page-title">${esc(title)}</span></header>`}
    <div class="conversation-scroll-area"><div class="conversation-scroll"><div class="conversation-thread">
      <div class="conversation-message user-message"><div class="message-bubble">${esc(detail)}</div></div>
      <div class="conversation-message assistant-message"><div class="assistant-content">

        <article class="md conversation-reply"><p data-agent-live-copy>${subagentStatusCopy(status)}</p></article>
        <div class="stage-thinking"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong data-agent-live-status>${status}</strong></div></div>
      </div></div></div></div></div>
    <div class="conversation-composer-wrap">
      <div class="conversation-composer subagent-composer">
      <form class="subagent-composer-form">
        <div class="conversation-prompt-entry"><textarea rows="1" placeholder="继续对话" aria-label="给子智能体补充要求"></textarea></div>
        <div class="conversation-composer-actions"><button type="submit" class="subagent-send" aria-label="发送给子智能体" disabled><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></button></div>
      </form>
    </div><p class="ai-content-notice">内容由 AI 生成</p></div>`;
  const parent = document.getElementById('conversationPage');
  if (!workspaceHost) {
    parent.inert = true;
    parent.setAttribute('aria-hidden','true');
  }
  (workspaceHost || parent.parentElement).append(child);
  child.querySelector('.subagent-back')?.addEventListener('click', returnToParent);
  const form = child.querySelector('.subagent-composer-form');
  const prompt = form.querySelector('textarea');
  const send = form.querySelector('.subagent-send');
  prompt.addEventListener('input', () => {send.disabled = !prompt.value.trim();});
  prompt.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const message = prompt.value.trim();
    if (form.inert || !message) return;
    child.querySelector('.conversation-thread').insertAdjacentHTML('beforeend',
      `<div class="conversation-message user-message"><div class="message-bubble">${esc(message)}</div></div>`);
    prompt.value = '';
    send.disabled = true;
    const scroll = child.querySelector('.conversation-scroll');
    scroll.scrollTop = scroll.scrollHeight;
  });
  child.addEventListener('keydown', event => {if (event.key === 'Escape') {event.stopPropagation();returnToParent();}});
  setSummaryOpen(false);
  child.tabIndex = -1;
  (child.querySelector('.subagent-back') || child).focus({preventScroll:true});
}

let renderSummaryActivity = () => {};

function renderSummaryContents() {
renderSummaryAgents();
const hasActiveTask = document.querySelector('.main')?.classList.contains('conversation-open');
const processSection = document.getElementById('summaryProcessesSection');
const backgroundProcesses = hasActiveTask ? [...document.querySelectorAll('.background-agent-capsule[data-background-kind="process"]')] : [];
processSection.hidden = !hasActiveTask || (activeConversationTask !== conversationTask && !backgroundProcesses.length);
const processList = document.getElementById('summaryProcessesList');
processList.replaceChildren();
if (backgroundProcesses.length) {
 for (const backgroundProcess of backgroundProcesses) {
  const entry = document.createElement('div');
  entry.className = 'summary-process-entry';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'summary-agent-row summary-process-row';
  button.dataset.processTitle = backgroundProcess.dataset.backgroundTitle;
  button.innerHTML = '<svg viewBox="0 0 24 24" class="ic summary-process-icon" aria-hidden="true"><path d="M6.96967 7.46967C7.26256 7.17678 7.73744 7.17678 8.03033 7.46967L12.0303 11.4697C12.3232 11.7626 12.3232 12.2374 12.0303 12.5303L8.03033 16.5303C7.73744 16.8232 7.26256 16.8232 6.96967 16.5303C6.67678 16.2374 6.67678 15.7626 6.96967 15.4697L10.4393 12L6.96967 8.53033C6.67678 8.23744 6.67678 7.76256 6.96967 7.46967Z" fill="currentColor" stroke="none"/><path d="M11.5 15.25C11.0858 15.25 10.75 15.5858 10.75 16C10.75 16.4142 11.0858 16.75 11.5 16.75H16.5C16.9142 16.75 17.25 16.4142 17.25 16C17.25 15.5858 16.9142 15.25 16.5 15.25H11.5Z" fill="currentColor" stroke="none"/><path d="M8.367 1.25H15.633C16.7251 1.24999 17.5906 1.24999 18.2883 1.30699C19.0017 1.36527 19.6053 1.48688 20.1565 1.76772C21.0502 2.22312 21.7769 2.94978 22.2323 3.84355C22.5131 4.39472 22.6347 4.99834 22.693 5.71173C22.75 6.40935 22.75 7.27484 22.75 8.36698V15.633C22.75 16.7252 22.75 17.5906 22.693 18.2883C22.6347 19.0017 22.5131 19.6053 22.2323 20.1565C21.7769 21.0502 21.0502 21.7769 20.1565 22.2323C19.6053 22.5131 19.0017 22.6347 18.2883 22.693C17.5906 22.75 16.7252 22.75 15.633 22.75H8.36698C7.27484 22.75 6.40935 22.75 5.71173 22.693C4.99834 22.6347 4.39472 22.5131 3.84355 22.2323C2.94978 21.7769 2.22312 21.0502 1.76772 20.1565C1.48688 19.6053 1.36527 19.0017 1.30699 18.2883C1.24999 17.5906 1.24999 16.7252 1.25 15.633V8.367C1.24999 7.27486 1.24999 6.40935 1.30699 5.71173C1.36527 4.99834 1.48688 4.39472 1.76772 3.84355C2.22312 2.94978 2.94978 2.22312 3.84355 1.76772C4.39472 1.48688 4.99834 1.36527 5.71173 1.30699C6.40935 1.24999 7.27486 1.24999 8.367 1.25ZM5.83388 2.80201C5.21325 2.85271 4.829 2.94909 4.52453 3.10423C3.913 3.41582 3.41582 3.913 3.10423 4.52453C2.94909 4.829 2.85271 5.21325 2.80201 5.83388C2.75058 6.46327 2.75 7.26752 2.75 8.4V15.6C2.75 16.7325 2.75058 17.5367 2.80201 18.1661C2.85271 18.7867 2.94909 19.171 3.10423 19.4755C3.41582 20.087 3.913 20.5842 4.52453 20.8958C4.829 21.0509 5.21325 21.1473 5.83388 21.198C6.46327 21.2494 7.26752 21.25 8.4 21.25H15.6C16.7325 21.25 17.5367 21.2494 18.1661 21.198C18.7867 21.1473 19.171 21.0509 19.4755 20.8958C20.087 20.5842 20.5842 20.087 20.8958 19.4755C21.0509 19.171 21.1473 18.7867 21.198 18.1661C21.2494 17.5367 21.25 16.7325 21.25 15.6V8.4C21.25 7.26752 21.2494 6.46327 21.198 5.83388C21.1473 5.21325 21.0509 4.829 20.8958 4.52453C20.5842 3.913 20.087 3.41582 19.4755 3.10423C19.171 2.94909 18.7867 2.85271 18.1661 2.80201C17.5367 2.75058 16.7325 2.75 15.6 2.75H8.4C7.26752 2.75 6.46327 2.75058 5.83388 2.80201Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/></svg><span class="summary-agent-name">' + esc(backgroundProcess.dataset.backgroundTitle) + '</span>';
  button.addEventListener('click', () => {setSummaryOpen(false);backgroundProcess.click();});
  entry.append(button);
  if (backgroundProcess.dataset.agentStatus === '执行中') {
    const stop = document.createElement('button');
    stop.type = 'button';
    stop.className = 'summary-process-stop';
    stop.setAttribute('aria-label','终止：' + backgroundProcess.dataset.backgroundTitle);
    stop.innerHTML = '<span class="summary-process-stop-icon" aria-hidden="true"><img src="assets/process-stop-figma.svg" width="24" height="24" alt=""></span><span>终止</span>';
    stop.addEventListener('click', () => {
      const title = backgroundProcess.dataset.backgroundTitle;
      backgroundProcess.dispatchEvent(new Event('background-terminate'));
      [...processList.querySelectorAll('.summary-process-row')].find(row=>row.dataset.processTitle===title)?.focus({preventScroll:true});
    });
    entry.append(stop);
  }
  processList.append(entry);
 }
} else if (!processSection.hidden) {
  const folder = FOLDERS.find(entry => entry.id === conversationExamples.get(conversationTask).folderId);
  const script = folder?.files.find(node => node.name === '履约异常监测.py');
  if (script) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'summary-agent-row summary-process-row';
    button.innerHTML = `<svg viewBox="0 0 24 24" class="ic summary-process-icon" aria-hidden="true"><path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/><path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/></svg><span class="summary-agent-name">${esc(script.name)}</span>`;
    button.title = '查看监测脚本；缺失记录保留待核实，不自动归责或发送通知';
    button.addEventListener('click', () => openFileWorkspace(script, [folder, script], { path: null, previewMode: 'source' }));
    processList.append(button);
  }
}
processSection.querySelector('.summary-section-toggle span').textContent = `后台进程 (${processList.querySelectorAll('.summary-process-row').length})`;
const scheduled = hasActiveTask && scheduledRunTasks.has(activeConversationTask);
document.getElementById('scheduledSummary').hidden = !scheduled;
if (scheduled) {
  renderScheduledRunList();
}
const summaryArtifactsLabel = document.getElementById('summaryArtifactsLabel');
const summaryArtifactsCollapsedCount = document.getElementById('summaryArtifactsCollapsedCount');
if (summaryArtifactsLabel) summaryArtifactsLabel.textContent = scheduled ? '本次运行产物' : '当前任务产物';
else document.getElementById('summaryArtifactsTitle').textContent = scheduled ? '本次运行产物' : '当前任务产物';
const folder = currentNode();
if (!hasActiveTask) fileGrid.innerHTML = '<p class="summary-empty">无</p>';
else if (scheduled) renderFileGrid({ files: conversationExamples.get(activeConversationTask)?.fileNodes || [] });
else if (folder) renderFileGrid(folder);
else fileGrid.innerHTML = '<p class="summary-empty">无</p>';
const artifactCount = fileGrid.querySelectorAll('.summary-file-row').length;
if (summaryArtifactsCollapsedCount) summaryArtifactsCollapsedCount.textContent = artifactCount ? `（${artifactCount}）` : '';
else document.getElementById('summaryArtifactsTitle').textContent += ` (${artifactCount})`;
if (typeof renderSummaryActivity === 'function') renderSummaryActivity();
}

  /* 换了归属文件夹就是换了一棵树，层级栈必须重置到根。
     不重置的话，面板会停在上一个文件夹的子目录里，
     而那个节点已经不属于当前选中的树了。 */
  function resetFilePane() {
    const folder = FOLDERS.find((f) => f.id === folderByScope[currentScope]);
    if (!folder) return;
    filePath = [folder];
    renderSummaryContents();
  }

  /* ---------- 1.8 运行设备 & 归属文件夹选择器 ---------- */
  const devicePicker  = document.getElementById('devicePicker');
  const deviceBtn     = document.getElementById('deviceBtn');
  const deviceBtnIcon = document.getElementById('deviceBtnIcon');
  const deviceBtnName = document.getElementById('deviceBtnName');
  const deviceMenu    = document.getElementById('deviceMenu');
  const folderPicker  = document.getElementById('folderPicker');
  const folderBtn     = document.getElementById('folderBtn');
  const folderBtnName = document.getElementById('folderBtnName');
  const folderMenu    = document.getElementById('folderMenu');
  const composerAccessPicker = folderPicker?.closest('.composer-foot')?.querySelector('[data-access-picker]') || null;

  // 拍平后的通用列表共享一份设备与文件夹选择状态
  let activeComposerDeviceId = 'local';
  const folderByScope = { all: 'default' };

  function renderDeviceIconSvg(kind, cls = 'composer-device-svg') {
    return kind === 'cloud'
      ? `<svg viewBox="0 0 24 24" class="${cls}" fill="none" aria-hidden="true"><path d="M12.4762 4.75C9.7261 4.75 7.5119 6.95083 7.5119 9.64706C7.5119 10.1092 7.5766 10.5555 7.69729 10.9781C8.19449 11.1216 8.65991 11.3389 9.08045 11.6171C9.42592 11.8456 9.52072 12.3109 9.29219 12.6564C9.06366 13.0019 8.59835 13.0967 8.25288 12.8681C7.87207 12.6162 7.43917 12.4355 6.97329 12.3451C6.75148 12.3021 6.52165 12.2794 6.28571 12.2794C4.3246 12.2794 2.75 13.8482 2.75 15.7647C2.75 17.6812 4.3246 19.25 6.28571 19.25H16.2857C19.0358 19.25 21.25 17.0492 21.25 14.3529C21.25 12.2162 19.8607 10.3909 17.9124 9.72463C17.4038 9.55072 16.8568 9.45588 16.2857 9.45588C15.7031 9.45588 15.1455 9.55458 14.6283 9.73526C14.2372 9.87185 13.8095 9.66557 13.6729 9.27453C13.5363 8.88348 13.7426 8.45575 14.1336 8.31916C14.8079 8.08364 15.5326 7.95588 16.2857 7.95588C16.5812 7.95588 16.8723 7.97555 17.1577 8.01367C16.477 6.11631 14.6422 4.75 12.4762 4.75ZM18.8314 8.47127C18.2724 5.49369 15.6343 3.25 12.4762 3.25C8.91446 3.25 6.0119 6.10572 6.0119 9.64706C6.0119 10.0341 6.04673 10.4136 6.11351 10.7823C3.41987 10.8721 1.25 13.0605 1.25 15.7647C1.25 18.5264 3.51296 20.75 6.28571 20.75H16.2857C19.8474 20.75 22.75 17.8943 22.75 14.3529C22.75 11.7093 21.1313 9.44751 18.8314 8.47127Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>`
      : `<svg viewBox="0 0 24 24" class="${cls}" fill="none" aria-hidden="true"><rect x="3" y="4" width="18" height="14" rx="4.25" stroke-width="1.5" stroke="currentColor"/><path d="M17 20.2002C17.4418 20.2002 17.7998 20.5581 17.7998 21C17.7998 21.4418 17.4418 21.7998 17 21.7998H7C6.55815 21.7998 6.2002 21.4418 6.2002 21C6.2002 20.5581 6.55815 20.2002 7 20.2002H17Z" fill="currentColor"/></svg>`;
  }

  function setDeviceOpen(open) {
    if (!devicePicker || !deviceMenu || !deviceBtn) return;
    if (open) fitUpwardMenu(deviceMenu, deviceBtn);
    devicePicker.classList.toggle('open', open);
    deviceBtn.setAttribute('aria-expanded', String(open));
  }

  function renderDevicePicker() {
    if (!devicePicker || !deviceBtnName || !deviceMenu) return;
    const currentDevice = SIDEBAR_DEVICES.find((d) => d.id === activeComposerDeviceId) || SIDEBAR_DEVICES[0];
    deviceBtnName.textContent = currentDevice.label;
    if (deviceBtnIcon) {
      deviceBtnIcon.className = `composer-device-badge ${currentDevice.online ? 'is-online' : 'is-offline'}`;
      deviceBtnIcon.innerHTML = renderDeviceIconSvg(currentDevice.kind);
    }
    if (composerAccessPicker) composerAccessPicker.hidden = currentDevice.id === 'cloud';
    deviceMenu.innerHTML = SIDEBAR_DEVICES.map((device) => {
      const selected = device.id === currentDevice.id;
      const disabled = !device.online;
      return (
        `<button type="button" class="folder-opt device-opt${selected ? ' active' : ''}${disabled ? ' is-offline' : ''}"` +
        ` role="option" aria-selected="${selected}"${disabled ? ' disabled aria-disabled="true"' : ''}` +
        ` data-device-id="${device.id}">` +
        `<span class="composer-device-badge ${device.online ? 'is-online' : 'is-offline'}" aria-hidden="true">${renderDeviceIconSvg(device.kind)}</span>` +
        `<span class="folder-opt-name">${device.label}</span>` +
        (disabled
          ? `<span class="folder-opt-offline">离线</span>`
          : `<svg viewBox="0 0 24 24" class="ic tick"><path d="m5 12 4.5 4.5L19 7"/></svg>`) +
        `</button>`
      );
    }).join('');
  }

  function selectComposerDevice(deviceId) {
    const device = SIDEBAR_DEVICES.find((d) => d.id === deviceId && d.online);
    if (!device) return;
    activeComposerDeviceId = device.id;
    const scopeFolders = foldersForScope(currentScope).filter((f) => (f.device || 'local') === device.id && f.id !== 'retail');
    if (scopeFolders.length && !scopeFolders.some((f) => f.id === folderByScope[currentScope])) {
      folderByScope[currentScope] = scopeFolders[0].id;
    }
    renderDevicePicker();
    renderFolderPicker(currentScope);
    renderBranchPicker();
    resetFilePane();
    if (typeof renderToolTree === 'function') {
      toolTreeExpanded.clear();
      toolTreeExpanded.add('root');
      renderToolTree();
    }
    setDeviceOpen(false);
  }

  if (deviceBtn && deviceMenu) {
    deviceBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setFolderOpen(false);
      setBranchOpen(false);
      setFolderStorageOpen(false);
      setDeviceOpen(!devicePicker.classList.contains('open'));
    });
    deviceMenu.addEventListener('click', (e) => {
      const opt = e.target.closest('.device-opt');
      if (!opt || opt.disabled) return;
      e.stopPropagation();
      selectComposerDevice(opt.dataset.deviceId);
    });
    document.addEventListener('click', (e) => {
      if (!devicePicker.contains(e.target)) setDeviceOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setDeviceOpen(false);
    });
  }

  function fitUpwardMenu(menu, trigger) {
    const winTop = document.querySelector('.window')?.getBoundingClientRect().top ?? 0;
    const available = trigger.getBoundingClientRect().top - Math.max(0, winTop) - 16;
    menu.style.maxHeight = `${Math.max(140, Math.min(300, available))}px`;
  }

  function setFolderOpen(open) {
    if (open) fitUpwardMenu(folderMenu, folderBtn);
    folderPicker.classList.toggle('open', open);
    folderBtn.setAttribute('aria-expanded', String(open));
  }

  function selectFolder(id) {
    folderByScope[currentScope] = id;
    renderFolderPicker(currentScope);
    // 换了文件夹就换了仓库，分支控件需跟着重算显隐与选项
    renderBranchPicker();
    // 换了树，回到新树的根
    resetFilePane();
    if (typeof renderToolTree === 'function') {
      toolTreeExpanded.clear();
      toolTreeExpanded.add('root');
      renderToolTree();
    }
    setFolderOpen(false);
  }

  /* 重建选项列表并同步按钮文案；选中项失效时回落到默认文件夹。 */
  function renderFolderPicker(scope) {
    const list = foldersForScope(scope);
    const deviceFolders = list.filter((f) => (f.device || 'local') === activeComposerDeviceId && f.id !== 'retail');
    const visibleList = deviceFolders.length ? deviceFolders : list.filter((f) => f.id !== 'retail');
    let activeId = folderByScope[scope];
    if (!visibleList.some((f) => f.id === activeId)) {
      activeId = visibleList[0]?.id || 'default';
      folderByScope[scope] = activeId;
    }

    const activeFolder = visibleList.find((f) => f.id === activeId) || list[0];
    activeComposerDeviceId = activeFolder.device || 'local';
    renderDevicePicker();
    folderBtnName.textContent = activeFolder.name;
    const activeDevice = SIDEBAR_DEVICES.find((d) => d.id === activeComposerDeviceId) || SIDEBAR_DEVICES[0];
    const btnIcon = folderBtn.querySelector(':scope > svg:first-child');
    if (btnIcon) btnIcon.outerHTML = renderFolderGlyph(activeDevice.id, activeDevice.online, 'ic');

    const rowsHtml = visibleList.map((f) => (
      `<button class="folder-opt${f.id === activeId ? ' active' : ''}"` +
      ` role="option" aria-selected="${f.id === activeId}"` +
      ` data-folder-id="${f.id}">` +
      renderFolderGlyph(activeDevice.id, activeDevice.online, 'ic') +
      `<span class="folder-opt-name">${f.name}</span>` +
      `<svg viewBox="0 0 24 24" class="ic tick"><path d="m5 12 4.5 4.5L19 7"/></svg>` +
      `</button>`
    )).join('');

    folderMenu.innerHTML =
      rowsHtml +
      /* 列表之外的两个出口：
         「选择文件夹」通向系统目录，用于把外部已有目录纳入进来；
         「新建文件夹」就地造一个新的。
         两者都不是「选中某项」，故与上方列表用分隔线断开，且不参与选中态。
         具体交互后续再补。 */
      `<div class="folder-menu-foot">` +
      `<button type="button" class="folder-act" data-folder-act="create">` +
      `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M11.25 20C11.25 20.4142 11.5858 20.75 12 20.75C12.4142 20.75 12.75 20.4142 12.75 20V12.75H20C20.4142 12.75 20.75 12.4142 20.75 12C20.75 11.5858 20.4142 11.25 20 11.25H12.75V4C12.75 3.58579 12.4142 3.25 12 3.25C11.5858 3.25 11.25 3.58579 11.25 4V11.25H4C3.58579 11.25 3.25 11.5858 3.25 12C3.25 12.4142 3.58579 12.75 4 12.75H11.25V20Z" fill="currentColor" stroke="none"/></svg>` +
      `<span>新建项目</span>` +
      `</button>` +
      `</div>`;
  }

  folderBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setDeviceOpen(false);
    setBranchOpen(false);
    setFolderStorageOpen(false);
    setFolderOpen(!folderPicker.classList.contains('open'));
  });

  let folderMenuScrollTimer;
  folderMenu.addEventListener('scroll', () => {
    folderMenu.classList.add('is-scrolling');
    clearTimeout(folderMenuScrollTimer);
    folderMenuScrollTimer = setTimeout(() => folderMenu.classList.remove('is-scrolling'), 650);
  }, { passive: true });
  folderMenu.addEventListener('click', (e) => {
    const createBtn = e.target.closest('[data-folder-act="create"]');
    if (createBtn) {
      e.stopPropagation();
      setFolderOpen(false);
      if (typeof openCreateProjectDialog === 'function') {
        openCreateProjectDialog({ lockedDeviceId: activeComposerDeviceId, selectOnCreate: true });
      }
      return;
    }
    const opt = e.target.closest('.folder-opt');
    if (!opt || opt.disabled) return;
    e.stopPropagation();
    selectFolder(opt.dataset.folderId);
  });

  document.addEventListener('click', (e) => {
    if (!folderPicker.contains(e.target)) setFolderOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setFolderOpen(false);
  });

  /* ---------- 1.9 分支选择器 ----------
     只有关联了代码仓库的文件夹才有分支概念，因此这个控件随归属文件夹出现或消失。
     分支属于仓库而非场景，故按文件夹 id 记忆，切走再切回仍停在原分支。 */
  const branchPicker  = document.getElementById('branchPicker');
  const branchBtn     = document.getElementById('branchBtn');
  const branchBtnName = document.getElementById('branchBtnName');
  const branchMenu    = document.getElementById('branchMenu');

  const branchByFolder = {};   // { 文件夹 id: 分支名 }

  function setBranchOpen(open) {
    if (open) fitUpwardMenu(branchMenu, branchBtn);
    branchPicker.classList.toggle('open', open);
    branchBtn.setAttribute('aria-expanded', String(open));
  }

  function selectBranch(name) {
    branchByFolder[folderByScope[currentScope]] = name;
    renderBranchPicker();
    setBranchOpen(false);
  }

  /* 依据当前选中的文件夹决定显隐与选项 */
  function renderBranchPicker() {
    const folder = FOLDERS.find((f) => f.id === folderByScope[currentScope]);
    const branches = folder && folder.branches;

    // 没有仓库就整个控件收起，而不是留一个空的禁用按钮占位
    if (!branches || !branches.length) {
      branchPicker.hidden = true;
      setBranchOpen(false);
      return;
    }
    branchPicker.hidden = false;

    // 首次进入该文件夹时落在仓库的当前分支上
    let active = branchByFolder[folder.id];
    if (!branches.some((b) => b.name === active)) {
      active = (branches.find((b) => b.current) || branches[0]).name;
      branchByFolder[folder.id] = active;
    }

    branchBtnName.textContent = active;

    branchMenu.innerHTML =
      `<div class="branch-menu-head">${folder.repo}</div>` +
      branches
        .map((b) => {
          // current 标记仓库自身的默认分支，ahead 提示相对主干的领先提交数
          const meta = b.current
            ? '<span class="branch-meta">默认</span>'
            : b.ahead
            ? `<span class="branch-meta">+${b.ahead}</span>`
            : '';
          return (
            `<button class="branch-opt${b.name === active ? ' active' : ''}"` +
            ` role="option" aria-selected="${b.name === active}" data-branch="${b.name}">` +
            `<svg viewBox="0 0 24 24" class="ic"><path d="M6 3v12M18 9a9 9 0 0 1-9 9"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/></svg>` +
            `<span class="branch-opt-name">${b.name}</span>` +
            meta +
            `<svg viewBox="0 0 24 24" class="ic tick"><path d="m5 12 4.5 4.5L19 7"/></svg>` +
            `</button>`
          );
        })
        .join('');
  }

  branchBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setFolderOpen(false);
    setFolderStorageOpen(false);
    setBranchOpen(!branchPicker.classList.contains('open'));
  });

  branchMenu.addEventListener('click', (e) => {
    const opt = e.target.closest('.branch-opt');
    if (!opt) return;
    e.stopPropagation();
    selectBranch(opt.dataset.branch);
  });

  document.addEventListener('click', (e) => {
    if (!branchPicker.contains(e.target)) setBranchOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setBranchOpen(false);
  });

  // 场景筛选已移除；统一作用域用于共享文件夹选择状态。
  let currentScope = 'all';
  // 当前一级 Prompt 分类；切换分类时保留，让推荐案例继续围绕用户意图。
  let selectedPromptCategory = null;
  let caseThumbResizeObserver = null;

  function initializeFlatSidebar() {
    tasksExpanded = false;
    renderTasks();
    renderGroups();
    renderFolderPicker(currentScope);
    renderBranchPicker();
    resetFilePane();
    renderCases(currentScope);
    setFolderOpen(false);
    setBranchOpen(false);
    refreshClipped();
  }

  initializeFlatSidebar();

  /* ---------- 2. 分组折叠与文件夹操作 ---------- */
  function initSidebarGroup(group) {
    const head = group.querySelector('[data-toggle-group]');
    const body = group.querySelector('.group-body');
    const inner = document.createElement('div');
    inner.className = 'group-body-inner';
    while (body.firstChild) inner.appendChild(body.firstChild);
    body.appendChild(inner);
    head.setAttribute('aria-expanded', String(!group.classList.contains('folded')));
    head.addEventListener('click', () => {
      const folded = group.classList.toggle('folded');
      head.setAttribute('aria-expanded', String(!folded));
      updateToggleAllFolders();
      requestAnimationFrame(refreshClipped);
    });
  }
  groups.forEach(initSidebarGroup);

  const toggleAllFolders = document.getElementById('toggleAllFolders');
  const folderSortButton = document.getElementById('folderSortButton');
  const folderSortMenu = document.getElementById('folderSortMenu');
  let folderLayout = 'project';
  let folderOrder = 'updated';
  let showAllFolderTasks = true;
  const folderSequence = new Map(groups.map((group, index) => [group, index]));
  const folderUpdateSequence = new Map(groups.map((group, index) => [group, index]));

  const FOLDER_DEVICE_MAP = {
    'expert-team': 'cloud',
    'background-work': 'cloud',
    'chat-components': 'cloud',
    'reports': 'local',
    'retail': 'local',
    'visual-cases': 'remote-mbp',
    'exception-cases': 'remote-offline',
  };
  const deviceFoldedState = new Map();
  const DEVICE_ICONS = {
    cloud: '<span class="device-kind-badge" aria-hidden="true"><svg viewBox="0 0 24 24" class="device-kind-svg is-filled" fill="none"><path d="M12.4762 4.75C9.7261 4.75 7.5119 6.95083 7.5119 9.64706C7.5119 10.1092 7.5766 10.5555 7.69729 10.9781C8.19449 11.1216 8.65991 11.3389 9.08045 11.6171C9.42592 11.8456 9.52072 12.3109 9.29219 12.6564C9.06366 13.0019 8.59835 13.0967 8.25288 12.8681C7.87207 12.6162 7.43917 12.4355 6.97329 12.3451C6.75148 12.3021 6.52165 12.2794 6.28571 12.2794C4.3246 12.2794 2.75 13.8482 2.75 15.7647C2.75 17.6812 4.3246 19.25 6.28571 19.25H16.2857C19.0358 19.25 21.25 17.0492 21.25 14.3529C21.25 12.2162 19.8607 10.3909 17.9124 9.72463C17.4038 9.55072 16.8568 9.45588 16.2857 9.45588C15.7031 9.45588 15.1455 9.55458 14.6283 9.73526C14.2372 9.87185 13.8095 9.66557 13.6729 9.27453C13.5363 8.88348 13.7426 8.45575 14.1336 8.31916C14.8079 8.08364 15.5326 7.95588 16.2857 7.95588C16.5812 7.95588 16.8723 7.97555 17.1577 8.01367C16.477 6.11631 14.6422 4.75 12.4762 4.75ZM18.8314 8.47127C18.2724 5.49369 15.6343 3.25 12.4762 3.25C8.91446 3.25 6.0119 6.10572 6.0119 9.64706C6.0119 10.0341 6.04673 10.4136 6.11351 10.7823C3.41987 10.8721 1.25 13.0605 1.25 15.7647C1.25 18.5264 3.51296 20.75 6.28571 20.75H16.2857C19.8474 20.75 22.75 17.8943 22.75 14.3529C22.75 11.7093 21.1313 9.44751 18.8314 8.47127Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg></span>',
    laptop: '<span class="device-kind-badge" aria-hidden="true"><svg viewBox="0 0 24 24" class="device-kind-svg" fill="none"><rect x="3" y="4" width="18" height="14" rx="4.25" stroke-width="1.5" stroke="currentColor"/><path d="M17 20.2002C17.4418 20.2002 17.7998 20.5581 17.7998 21C17.7998 21.4418 17.4418 21.7998 17 21.7998H7C6.55815 21.7998 6.2002 21.4418 6.2002 21C6.2002 20.5581 6.55815 20.2002 7 20.2002H17Z" fill="currentColor"/></svg></span>',
  };

  function getGroupDeviceId(group) {
    if (group.dataset.device) return group.dataset.device;
    return FOLDER_DEVICE_MAP[group.dataset.folder] || 'cloud';
  }

  function updateToggleAllFolders() {
    const allFolded = groups.length > 0 && groups.every((group) => group.classList.contains('folded'));
    const label = allFolded ? '全部展开' : '全部收起';
    toggleAllFolders.title = label;
    toggleAllFolders.setAttribute('aria-label', label);
    toggleAllFolders.dataset.allFolded = String(allFolded);
  }
  toggleAllFolders.addEventListener('click', () => {
    if (folderLayout === 'time') { folderLayout = 'project'; applyFolderSort(); }
    const shouldFold = groups.some((group) => !group.classList.contains('folded'));
    if (folderLayout === 'device') {
      folderGroupsEl.querySelectorAll('.device-group').forEach((el) => {
        el.classList.remove('folded');
        deviceFoldedState.set(el.dataset.deviceId, false);
        el.querySelector('.device-group-toggle')?.setAttribute('aria-expanded', 'true');
      });
    }
    groups.forEach((group) => {
      group.classList.toggle('folded', shouldFold);
      group.querySelector('[data-toggle-group]')?.setAttribute('aria-expanded', String(!shouldFold));
    });
    updateToggleAllFolders();
    requestAnimationFrame(refreshClipped);
  });

  function closeFolderSort() {
    folderSortMenu.hidden = true;
    folderSortButton.setAttribute('aria-expanded', 'false');
  }
  folderSortButton.addEventListener('click', () => {
    const open = folderSortMenu.hidden;
    if (!open) { closeFolderSort(); return; }
    folderSortMenu.hidden = false;
    const button = folderSortButton.getBoundingClientRect();
    const menu = folderSortMenu.getBoundingClientRect();
    folderSortMenu.style.left = `${Math.max(8, Math.min(button.right - menu.width, window.innerWidth - menu.width - 8))}px`;
    folderSortMenu.style.top = `${button.bottom + menu.height + 8 <= window.innerHeight ? button.bottom + 5 : Math.max(8, button.top - menu.height - 5)}px`;
    folderSortButton.setAttribute('aria-expanded', 'true');
  });
  function applyFolderSort() {
    const createSidebarFolderBtn = document.getElementById('createSidebarFolder');
    if (createSidebarFolderBtn) createSidebarFolderBtn.hidden = false;
    folderGroupsEl.classList.toggle('time-list', folderLayout === 'time');
    folderGroupsEl.classList.toggle('device-list', folderLayout === 'device');
    folderGroupsEl.classList.toggle('show-all', showAllFolderTasks);
    if (labelFolders) labelFolders.textContent = folderLayout === 'time' ? '会话' : '项目';
    groups.sort((a, b) => folderOrder === 'created'
      ? folderSequence.get(b) - folderSequence.get(a)
      : folderUpdateSequence.get(a) - folderUpdateSequence.get(b));
    folderGroupsEl.querySelectorAll('.device-group').forEach((el) => el.remove());
    if (folderLayout === 'device') {
      const buckets = new Map(SIDEBAR_DEVICES.map((d) => [d.id, []]));
      groups.forEach((group) => {
        const id = getGroupDeviceId(group);
        if (!buckets.has(id)) buckets.set(id, []);
        buckets.get(id).push(group);
      });
      SIDEBAR_DEVICES.forEach((device) => {
        const deviceGroups = buckets.get(device.id) || [];
        if (!deviceGroups.length) return;
        const section = document.createElement('section');
        section.className = `device-group ${device.online ? 'is-online' : 'is-offline'}`;
        section.dataset.deviceId = device.id;
        if (deviceFoldedState.get(device.id)) section.classList.add('folded');
        const head = document.createElement('div');
        head.className = 'device-group-head';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'device-group-toggle';
        toggle.setAttribute('aria-expanded', String(!section.classList.contains('folded')));
        if (device.fullName) toggle.title = device.online ? `${device.fullName} · 在线` : `${device.fullName} · 离线（最后在线：${device.lastSeen}）`;
        else toggle.title = device.online ? `${device.label} · 在线` : `${device.label} · 离线（最后在线：${device.lastSeen || '未知'}）`;
        const nameHtml = `<span class="device-group-name">${device.label}</span>`;
        toggle.innerHTML = `${DEVICE_ICONS[device.kind] || DEVICE_ICONS.laptop}${nameHtml}<svg viewBox="0 0 24 24" class="ic device-chevron" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
        toggle.addEventListener('click', () => {
          const folded = section.classList.toggle('folded');
          deviceFoldedState.set(device.id, folded);
          toggle.setAttribute('aria-expanded', String(!folded));
          updateToggleAllFolders();
          requestAnimationFrame(refreshClipped);
        });
        head.appendChild(toggle);
        if (device.online) {
          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'device-group-add';
          addBtn.title = '新建项目';
          addBtn.setAttribute('aria-label', `在${device.label}新建项目`);
          addBtn.innerHTML = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><use href="#folder-plus-glyph"/></svg>';
          addBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openCreateProjectDialog({ lockedDeviceId: device.id });
          });
          head.appendChild(addBtn);
        }
        const body = document.createElement('div');
        body.className = 'device-group-body';
        const list = document.createElement('div');
        list.className = 'device-group-list';
        deviceGroups.forEach((group) => list.appendChild(group));
        body.appendChild(list);
        section.append(head, body);
        folderGroupsEl.appendChild(section);
      });
    } else {
      groups.forEach((group) => folderGroupsEl.appendChild(group));
    }
    // 时间列表脱离文件夹标题，按示例任务所显示的相对时间排序；无时间的任务保持原顺序。
    let taskIndex = 0;
    folderGroupsEl.querySelectorAll('.group .task').forEach((task) => {
      const time = task.querySelector('.task-time')?.textContent?.trim();
      const match = time?.match(/^(\d+)([hmd])$/);
      const minutes = match ? Number(match[1]) * ({ m: 1, h: 60, d: 1440 }[match[2]]) : null;
      task.style.order = folderLayout === 'time'
        ? String(folderOrder === 'created'
          ? -taskIndex++
          : minutes === null ? 100000 + taskIndex++ : minutes)
        : '';
    });
    folderSortMenu.querySelectorAll('[data-folder-layout]').forEach((item) => item.setAttribute('aria-checked', String(item.dataset.folderLayout === folderLayout)));
    folderSortMenu.querySelectorAll('[data-folder-order]').forEach((item) => item.setAttribute('aria-checked', String(item.dataset.folderOrder === folderOrder)));
    folderSortMenu.querySelector('[data-folder-show-all]').setAttribute('aria-checked', String(showAllFolderTasks));
    updateToggleAllFolders();
    requestAnimationFrame(refreshClipped);
  }
  folderSortMenu.addEventListener('click', (e) => {
    const option = e.target.closest('.folder-sort-option');
    if (!option) return;
    const prevLayout = folderLayout;
    if (option.dataset.folderLayout) folderLayout = option.dataset.folderLayout;
    if (option.dataset.folderOrder) folderOrder = option.dataset.folderOrder;
    if (option.hasAttribute('data-folder-show-all')) showAllFolderTasks = !showAllFolderTasks;
    if (folderLayout === 'device' && prevLayout !== 'device') {
      groups.forEach((group) => {
        group.classList.add('folded');
        group.querySelector('[data-toggle-group]')?.setAttribute('aria-expanded', 'false');
      });
    } else if (folderLayout === 'project' && prevLayout !== 'project') {
      groups.forEach((group) => {
        group.classList.remove('folded');
        group.querySelector('[data-toggle-group]')?.setAttribute('aria-expanded', 'true');
      });
    }
    applyFolderSort();
    closeFolderSort();
    folderSortButton.focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!folderSortMenu.contains(e.target) && e.target !== folderSortButton && !folderSortButton.contains(e.target)) closeFolderSort();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !folderSortMenu.hidden) { closeFolderSort(); folderSortButton.focus(); }
  });
  window.addEventListener('resize', closeFolderSort);
  window.addEventListener('scroll', closeFolderSort, true);

  if (folderLayout === 'device') {
    groups.forEach((group) => {
      group.classList.add('folded');
      group.querySelector('[data-toggle-group]')?.setAttribute('aria-expanded', 'false');
    });
  }
  updateToggleAllFolders();
  applyFolderSort();

  /* ---------- 2.5 项目悬浮详情卡 ---------- */
  const FOLDER_SOURCE_MAP = {
    'reports': '/Users/alix/Documents/CatPaw/经营月报',
    'retail': '/Users/alix/Documents/CatPaw/默认文件夹',
  };
  const projectHoverCard = document.createElement('div');
  projectHoverCard.className = 'project-hover-card';
  projectHoverCard.setAttribute('role', 'dialog');
  projectHoverCard.setAttribute('aria-label', '项目详情');
  projectHoverCard.hidden = true;
  document.body.appendChild(projectHoverCard);

  let hoverCardGroup = null;
  let hoverCardShowTimer = null;
  let hoverCardHideTimer = null;

  function hideProjectHoverCard() {
    clearTimeout(hoverCardShowTimer);
    clearTimeout(hoverCardHideTimer);
    hoverCardGroup = null;
    projectHoverCard.classList.remove('open');
    projectHoverCard.hidden = true;
  }

  function scheduleHideProjectHoverCard() {
    clearTimeout(hoverCardShowTimer);
    clearTimeout(hoverCardHideTimer);
    hoverCardHideTimer = setTimeout(hideProjectHoverCard, 130);
  }

  function renderProjectHoverCard(group) {
    const name = group.querySelector('[data-folder-name]')?.textContent?.trim() || '未命名项目';
    const taskCount = group.querySelectorAll('.task').length;
    const deviceId = getGroupDeviceId(group);
    const device = SIDEBAR_DEVICES.find((d) => d.id === deviceId) || SIDEBAR_DEVICES[0];
    const deviceLabel = device.fullName || device.label;
    const isCloud = device.id === 'cloud';
    const sourcePath = group.dataset.sourcePath ?? FOLDER_SOURCE_MAP[group.dataset.folder] ?? '';
    const displaySourcePath = sourcePath.replace(/^\/Users\/[^/]+\//, '~/');
    const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const isRemote = device.id !== 'cloud' && device.id !== 'local';
    const remoteAccent = device.online ? 'var(--brand-green)' : 'var(--text-4)';
    const folderSvg = isCloud
      ? '<svg viewBox="0 0 18 18" class="phc-icon" fill="none" aria-hidden="true"><path d="M7.3125 15.75C4.94247 15.75 3.75745 15.75 2.9062 15.1812C2.53768 14.935 2.22128 14.6186 1.97504 14.25C1.40625 13.3988 1.40625 12.2138 1.40625 9.84375V8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0937 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875V9.98438" stroke-width="1.125" stroke-linecap="round" stroke="currentColor"/><path d="M10.7719 15.8345C10.1156 15.8345 9 15.5392 9 14.3579C9 12.9798 10.3781 12.6845 10.7719 12.6845C10.9688 11.9954 11.3625 10.9126 12.9375 10.9126C14.3156 10.9126 14.9063 11.7001 15.1031 12.3892C15.1031 12.3892 16.875 12.586 16.875 14.2595C16.875 15.4407 15.8906 15.8345 15.1031 15.8345H12.5438H10.7719Z" stroke-width="1.125" stroke-linejoin="round" stroke="currentColor"/></svg>'
      : isRemote
        ? `<svg viewBox="0 0 18 18" class="phc-icon" fill="none" aria-hidden="true"><path d="M16.5938 8.71875V7.92621C16.5938 6.93332 16.5938 6.43687 16.4398 6.04238C16.2111 5.45643 15.7477 4.99294 15.1617 4.76428C14.7672 4.61034 14.2708 4.61034 13.2779 4.61034H12.0937C11.0495 4.61034 10.0846 4.05325 9.5625 3.14892C9.04039 2.24459 8.07548 1.6875 7.03125 1.6875H6.04219C4.86906 1.6875 4.2825 1.6875 3.80506 1.83176C2.72355 2.15854 1.87729 3.0048 1.55051 4.08631C1.40625 4.56375 1.40625 5.15031 1.40625 6.32344V8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97465 15.75 8.15739 15.75C8.25415 15.75 8.34766 15.75 8.4375 15.75" stroke-width="1.125" stroke-linecap="round" stroke="currentColor"/><path d="M10.6875 10.125H15.1875C15.4982 10.125 15.75 10.3768 15.75 10.6875V13.5C15.75 13.8107 15.4982 14.0625 15.1875 14.0625H10.6875C10.3768 14.0625 10.125 13.8107 10.125 13.5V10.6875C10.125 10.3768 10.3768 10.125 10.6875 10.125Z" stroke-width="1.125" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M10.6875 15.75H15.1875" stroke-width="1.125" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>`
        : '<svg viewBox="0 0 18 18" class="phc-icon" fill="none" aria-hidden="true"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938" stroke-width="1.125" stroke="currentColor"/></svg>';
    const plainFolderSvg = '<svg viewBox="0 0 18 18" class="phc-icon phc-icon-muted" fill="none" aria-hidden="true"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938" stroke-width="1.125" stroke="currentColor"/></svg>';
    const taskSvg = '<svg viewBox="0 0 24 24" class="phc-icon phc-icon-muted" fill="none" aria-hidden="true"><path d="M1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C9.9584 22.75 8.04768 22.1802 6.42072 21.1905L4.27015 21.9725C2.8736 22.4804 1.51963 21.1264 2.02746 19.7298L2.80949 17.5793C1.81985 15.9523 1.25 14.0416 1.25 12ZM12 2.75C6.89137 2.75 2.75 6.89137 2.75 12C2.75 13.7933 3.25957 15.4653 4.14147 16.8817C4.34132 17.2027 4.39535 17.6074 4.2592 17.9818L3.43715 20.2425C3.3646 20.442 3.55803 20.6354 3.75754 20.5628L6.01816 19.7408C6.39258 19.6047 6.79731 19.6587 7.11828 19.8585C8.53471 20.7404 10.2067 21.25 12 21.25C17.1086 21.25 21.25 17.1086 21.25 12C21.25 6.89137 17.1086 2.75 12 2.75Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>';
    const gearSvg = '<svg viewBox="0 0 24 24" class="ic phc-icon phc-icon-muted" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>';
    const deviceBadge = `<span class="phc-device-badge ${device.online ? 'is-online' : 'is-offline'}" aria-hidden="true">${device.kind === 'cloud'
      ? '<svg viewBox="0 0 24 24" class="phc-icon phc-icon-muted" fill="none"><path d="M12.4762 4.75C9.7261 4.75 7.5119 6.95083 7.5119 9.64706C7.5119 10.1092 7.5766 10.5555 7.69729 10.9781C8.19449 11.1216 8.65991 11.3389 9.08045 11.6171C9.42592 11.8456 9.52072 12.3109 9.29219 12.6564C9.06366 13.0019 8.59835 13.0967 8.25288 12.8681C7.87207 12.6162 7.43917 12.4355 6.97329 12.3451C6.75148 12.3021 6.52165 12.2794 6.28571 12.2794C4.3246 12.2794 2.75 13.8482 2.75 15.7647C2.75 17.6812 4.3246 19.25 6.28571 19.25H16.2857C19.0358 19.25 21.25 17.0492 21.25 14.3529C21.25 12.2162 19.8607 10.3909 17.9124 9.72463C17.4038 9.55072 16.8568 9.45588 16.2857 9.45588C15.7031 9.45588 15.1455 9.55458 14.6283 9.73526C14.2372 9.87185 13.8095 9.66557 13.6729 9.27453C13.5363 8.88348 13.7426 8.45575 14.1336 8.31916C14.8079 8.08364 15.5326 7.95588 16.2857 7.95588C16.5812 7.95588 16.8723 7.97555 17.1577 8.01367C16.477 6.11631 14.6422 4.75 12.4762 4.75ZM18.8314 8.47127C18.2724 5.49369 15.6343 3.25 12.4762 3.25C8.91446 3.25 6.0119 6.10572 6.0119 9.64706C6.0119 10.0341 6.04673 10.4136 6.11351 10.7823C3.41987 10.8721 1.25 13.0605 1.25 15.7647C1.25 18.5264 3.51296 20.75 6.28571 20.75H16.2857C19.8474 20.75 22.75 17.8943 22.75 14.3529C22.75 11.7093 21.1313 9.44751 18.8314 8.47127Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" class="phc-icon phc-icon-muted" fill="none"><rect x="3" y="4" width="18" height="14" rx="4.25" stroke-width="1.5" stroke="currentColor"/><path d="M17 20.2002C17.4418 20.2002 17.7998 20.5581 17.7998 21C17.7998 21.4418 17.4418 21.7998 17 21.7998H7C6.55815 21.7998 6.2002 21.4418 6.2002 21C6.2002 20.5581 6.55815 20.2002 7 20.2002H17Z" fill="currentColor"/></svg>'
    }</span>`;
    const sourceHtml = isCloud ? '' : `<div class="phc-section phc-source">${plainFolderSvg}<span class="phc-path${sourcePath ? '' : ' is-empty'}" title="${escapeHtml(sourcePath || '未设置源文件夹')}">${escapeHtml(displaySourcePath || '未设置源文件夹')}</span></div>`;
    projectHoverCard.innerHTML =
      `<div class="phc-section phc-meta">` +
        `<div class="phc-row phc-title-row">${folderSvg}<span class="phc-title" title="${escapeHtml(name)}">${escapeHtml(name)}</span></div>` +
        `<div class="phc-row">${taskSvg}<span>${taskCount} 个任务</span></div>` +
        `<div class="phc-row">${deviceBadge}<span class="phc-device" title="${escapeHtml(deviceLabel)}">${escapeHtml(deviceLabel)}</span>${device.online ? '' : '<span class="phc-status is-offline">离线</span>'}</div>` +
      `</div>` +
      sourceHtml +
      `<div class="phc-section phc-actions"><button type="button" class="phc-edit-btn" data-phc-edit>${gearSvg}<span>编辑项目</span></button></div>`;
  }

  function showProjectHoverCard(group, head) {
    if (!group || !head || folderLayout === 'time' || head.classList.contains('menu-open') || !folderSortMenu.hidden) return;
    hoverCardGroup = group;
    renderProjectHoverCard(group);
    projectHoverCard.hidden = false;
    const headRect = head.getBoundingClientRect();
    const sidebarEl = document.querySelector('.sidebar');
    const anchorRight = sidebarEl ? sidebarEl.getBoundingClientRect().right : headRect.right;
    const cardRect = projectHoverCard.getBoundingClientRect();
    const left = Math.min(anchorRight + 8, window.innerWidth - cardRect.width - 12);
    const top = Math.max(12, Math.min(headRect.top, window.innerHeight - cardRect.height - 12));
    projectHoverCard.style.left = `${left}px`;
    projectHoverCard.style.top = `${top}px`;
    requestAnimationFrame(() => {
      if (hoverCardGroup === group) projectHoverCard.classList.add('open');
    });
  }

  folderGroupsEl.addEventListener('mouseover', (e) => {
    const head = e.target.closest('.group-head');
    if (!head || !folderGroupsEl.contains(head)) return;
    if (e.relatedTarget && head.contains(e.relatedTarget)) return;
    const group = head.closest('.group');
    clearTimeout(hoverCardHideTimer);
    clearTimeout(hoverCardShowTimer);
    const delay = projectHoverCard.hidden ? 160 : 40;
    hoverCardShowTimer = setTimeout(() => showProjectHoverCard(group, head), delay);
  });
  folderGroupsEl.addEventListener('mouseout', (e) => {
    const head = e.target.closest('.group-head');
    if (!head || !folderGroupsEl.contains(head)) return;
    if (e.relatedTarget && (head.contains(e.relatedTarget) || projectHoverCard.contains(e.relatedTarget))) return;
    scheduleHideProjectHoverCard();
  });
  folderGroupsEl.addEventListener('pointerdown', hideProjectHoverCard);
  projectHoverCard.addEventListener('mouseenter', () => {
    clearTimeout(hoverCardHideTimer);
  });
  projectHoverCard.addEventListener('mouseleave', (e) => {
    if (e.relatedTarget && hoverCardGroup?.querySelector('.group-head')?.contains(e.relatedTarget)) return;
    scheduleHideProjectHoverCard();
  });
  const projectEditDialog = document.createElement('dialog');
  projectEditDialog.className = 'project-edit-dialog';
  projectEditDialog.setAttribute('aria-labelledby', 'projectEditDialogTitle');
  document.body.appendChild(projectEditDialog);

  let editingProjectGroup = null;
  let editingSourceFolders = [];

  function renderProjectEditSources() {
    const listEl = projectEditDialog.querySelector('[data-ped-sources]');
    if (!listEl) return;
    const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const folderIcon = '<svg viewBox="0 0 18 18" class="ped-row-icon" fill="none" aria-hidden="true"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938" stroke-width="1.125" stroke="currentColor"/></svg>';
    const folderPlusIcon = '<svg viewBox="0 0 24 24" class="ic ped-row-icon" aria-hidden="true"><use href="#folder-plus-glyph"/></svg>';
    const closeIcon = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const rows = editingSourceFolders.map((path, index) => {
      const display = path.split('/').filter(Boolean).pop() || path;
      return `<div class="ped-source-row">${folderIcon}<span class="ped-source-name" title="${escapeHtml(path)}">${escapeHtml(display)}</span><button type="button" class="ped-source-remove" data-ped-remove-source="${index}" aria-label="移除文件夹 ${escapeHtml(display)}" title="移除">${closeIcon}</button></div>`;
    }).join('');
    listEl.innerHTML = `${rows}<button type="button" class="ped-source-add" data-ped-add-source>${folderPlusIcon}<span>添加文件夹</span></button>`;
  }

  function openProjectEditDialog(group) {
    if (!group) return;
    editingProjectGroup = group;
    const currentName = group.querySelector('[data-folder-name]')?.textContent?.trim() || '';
    const deviceId = getGroupDeviceId(group);
    const isCloud = deviceId === 'cloud';
    const rawPath = group.dataset.sourcePath ?? FOLDER_SOURCE_MAP[group.dataset.folder] ?? '';
    editingSourceFolders = rawPath ? rawPath.split('\n').filter(Boolean) : [];
    const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const device = SIDEBAR_DEVICES.find((d) => d.id === deviceId) || SIDEBAR_DEVICES[0];
    const isRemote = deviceId !== 'cloud' && deviceId !== 'local';
    const remoteAccent = device.online ? 'var(--brand-green)' : 'var(--text-4)';
    const folderIcon = isCloud
      ? '<svg viewBox="0 0 18 18" class="ped-name-svg" fill="none" aria-hidden="true"><path d="M7.3125 15.75C4.94247 15.75 3.75745 15.75 2.9062 15.1812C2.53768 14.935 2.22128 14.6186 1.97504 14.25C1.40625 13.3988 1.40625 12.2138 1.40625 9.84375V8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0937 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875V9.98438" stroke-width="1.125" stroke-linecap="round" stroke="currentColor"/><path d="M10.7719 15.8345C10.1156 15.8345 9 15.5392 9 14.3579C9 12.9798 10.3781 12.6845 10.7719 12.6845C10.9688 11.9954 11.3625 10.9126 12.9375 10.9126C14.3156 10.9126 14.9063 11.7001 15.1031 12.3892C15.1031 12.3892 16.875 12.586 16.875 14.2595C16.875 15.4407 15.8906 15.8345 15.1031 15.8345H12.5438H10.7719Z" stroke-width="1.125" stroke-linejoin="round" stroke="currentColor"/></svg>'
      : isRemote
        ? `<svg viewBox="0 0 18 18" class="ped-name-svg" fill="none" aria-hidden="true"><path d="M16.5938 8.71875V7.92621C16.5938 6.93332 16.5938 6.43687 16.4398 6.04238C16.2111 5.45643 15.7477 4.99294 15.1617 4.76428C14.7672 4.61034 14.2708 4.61034 13.2779 4.61034H12.0937C11.0495 4.61034 10.0846 4.05325 9.5625 3.14892C9.04039 2.24459 8.07548 1.6875 7.03125 1.6875H6.04219C4.86906 1.6875 4.2825 1.6875 3.80506 1.83176C2.72355 2.15854 1.87729 3.0048 1.55051 4.08631C1.40625 4.56375 1.40625 5.15031 1.40625 6.32344V8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97465 15.75 8.15739 15.75C8.25415 15.75 8.34766 15.75 8.4375 15.75" stroke-width="1.125" stroke-linecap="round" stroke="currentColor"/><path d="M10.6875 10.125H15.1875C15.4982 10.125 15.75 10.3768 15.75 10.6875V13.5C15.75 13.8107 15.4982 14.0625 15.1875 14.0625H10.6875C10.3768 14.0625 10.125 13.8107 10.125 13.5V10.6875C10.125 10.3768 10.3768 10.125 10.6875 10.125Z" stroke-width="1.125" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M10.6875 15.75H15.1875" stroke-width="1.125" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></svg>`
        : '<svg viewBox="0 0 18 18" class="ped-name-svg" fill="none" aria-hidden="true"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938" stroke-width="1.125" stroke="currentColor"/></svg>';
    const closeIcon = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    projectEditDialog.innerHTML =
      `<form class="ped-form" method="dialog">` +
        `<header class="ped-header"><h2 id="projectEditDialogTitle">编辑项目</h2><button type="button" class="ped-close" data-ped-close aria-label="关闭">${closeIcon}</button></header>` +
        `<div class="ped-name-field"><span class="ped-name-icon" aria-hidden="true">${folderIcon}</span><input type="text" class="ped-name-input" data-ped-name value="${escapeHtml(currentName)}" placeholder="输入项目名称" required></div>` +
        (isCloud ? '' : `<div class="ped-source-section"><label class="ped-section-label">源文件夹</label><div class="ped-source-box" data-ped-sources></div></div>`) +
        `<footer class="ped-footer">` +
          `<button type="button" class="ds-button destructive ped-remove-btn" data-ped-delete>移除项目</button>` +
          `<div class="ped-footer-actions">` +
            `<button type="button" class="ds-button ghost" data-ped-close>取消</button>` +
            `<button type="submit" class="ds-button primary" data-ped-save>保存</button>` +
          `</div>` +
        `</footer>` +
      `</form>`;
    if (!isCloud) renderProjectEditSources();
    projectEditDialog.showModal();
    const input = projectEditDialog.querySelector('[data-ped-name]');
    if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  }

  projectEditDialog.addEventListener('click', (e) => {
    if (e.target === projectEditDialog || e.target.closest('[data-ped-close]')) {
      projectEditDialog.close();
      return;
    }
    const removeBtn = e.target.closest('[data-ped-remove-source]');
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.pedRemoveSource);
      if (!Number.isNaN(idx)) {
        editingSourceFolders.splice(idx, 1);
        renderProjectEditSources();
      }
      return;
    }
    if (e.target.closest('[data-ped-add-source]')) {
      const defaultPath = `/Users/alix/Documents/CatPaw/${editingProjectGroup?.querySelector('[data-folder-name]')?.textContent?.trim() || '新文件夹'}`;
      const nextPath = window.prompt('添加源文件夹路径', defaultPath)?.trim();
      if (nextPath && !editingSourceFolders.includes(nextPath)) {
        editingSourceFolders.push(nextPath);
        renderProjectEditSources();
      }
      return;
    }
    if (e.target.closest('[data-ped-delete]')) {
      if (editingProjectGroup) {
        const idx = groups.indexOf(editingProjectGroup);
        if (idx !== -1) groups.splice(idx, 1);
        editingProjectGroup.remove();
        editingProjectGroup = null;
        applyFolderSort();
      }
      projectEditDialog.close();
    }
  });
  projectEditDialog.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!editingProjectGroup) { projectEditDialog.close(); return; }
    const input = projectEditDialog.querySelector('[data-ped-name]');
    const nextName = input?.value?.trim();
    if (!nextName) { input?.focus(); return; }
    const nameEl = editingProjectGroup.querySelector('[data-folder-name]');
    if (nameEl) nameEl.textContent = nextName;
    if (getGroupDeviceId(editingProjectGroup) !== 'cloud') {
      editingProjectGroup.dataset.sourcePath = editingSourceFolders.join('\n');
    }
    projectEditDialog.close();
  });

  projectHoverCard.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-phc-edit]');
    if (!btn || !hoverCardGroup) return;
    const group = hoverCardGroup;
    hideProjectHoverCard();
    openProjectEditDialog(group);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !projectHoverCard.hidden) hideProjectHoverCard();
  });
  window.addEventListener('scroll', hideProjectHoverCard, true);
  window.addEventListener('resize', hideProjectHoverCard);

  /* ---------- 2.6 创建项目弹窗（支持设备可选态 / 设备锁定态） ---------- */
  const projectCreateDialog = document.createElement('dialog');
  projectCreateDialog.className = 'project-create-dialog';
  projectCreateDialog.setAttribute('aria-labelledby', 'projectCreateDialogTitle');
  document.body.appendChild(projectCreateDialog);

  let createProjectOptions = { lockedDeviceId: null, selectOnCreate: false };
  let createSelectedDeviceId = 'cloud';

  function createSidebarProject({ name, deviceId, sourcePath = '', selectOnCreate = false }) {
    const device = SIDEBAR_DEVICES.find((d) => d.id === deviceId) || SIDEBAR_DEVICES[0];
    const folderId = `custom-${Date.now()}`;
    const newGroup = document.createElement('section');
    newGroup.className = 'group folded';
    newGroup.setAttribute('data-group', '');
    newGroup.dataset.scope = 'office';
    newGroup.dataset.folder = folderId;
    newGroup.dataset.device = device.id;
    if (device.id !== 'cloud' && sourcePath) newGroup.dataset.sourcePath = sourcePath;
    const glyph = renderFolderGlyph(device.id, device.online, 'folder folder-closed');
    const openGlyph = device.id === 'local'
      ? '<svg viewBox="0 0 18 18" class="folder folder-open" fill="none" aria-hidden="true"><path d="M1.875 7.875V6.02626C1.875 5.13038 1.875 4.68244 1.95953 4.31189C2.24792 3.04764 3.23514 2.06042 4.49939 1.77203C4.86994 1.6875 5.31788 1.6875 6.21376 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0937 4.61034H13.0603C13.8182 4.61034 14.1971 4.61034 14.5063 4.7007C15.2431 4.91607 15.8193 5.49225 16.0346 6.22909C16.125 6.53824 16.125 6.91716 16.125 7.675V7.875H1.875Z" stroke-width="1.125" stroke="currentColor"/><path d="M6.15283 15.75H11.8472C13.708 15.75 14.6384 15.75 15.2728 15.1998C15.9072 14.6495 16.0388 13.7285 16.3019 11.8864L16.3858 11.2993C16.6134 9.70602 16.7272 8.90939 16.2787 8.3922C15.8301 7.875 15.0254 7.875 13.416 7.875H4.58403C2.97461 7.875 2.1699 7.875 1.72133 8.3922C1.27277 8.90939 1.38657 9.70602 1.61418 11.2993L1.69806 11.8864C1.96121 13.7285 2.09279 14.6495 2.72721 15.1998C3.36163 15.75 4.29203 15.75 6.15283 15.75Z" stroke-width="1.125" stroke="currentColor"/><path d="M7.3125 12.1875H10.5" stroke-width="1.125" stroke-linecap="round" stroke="currentColor"/></svg>'
      : renderFolderGlyph(device.id, device.online, 'folder folder-open');
    const escName = name.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    newGroup.innerHTML = `<div class="group-head"><button class="group-head-main" data-toggle-group>${openGlyph}${glyph}<span class="group-name" data-folder-name>${escName}</span></button><span class="row-acts">${makeAct('folder-new-task', '新建任务', PLUS_SVG)}${makeAct('folder-more', '更多', DOTS_SVG)}</span></div><div class="group-body"></div>`;
    initSidebarGroup(newGroup);
    const nextSeq = groups.length;
    groups.push(newGroup);
    folderSequence.set(newGroup, nextSeq);
    folderUpdateSequence.set(newGroup, nextSeq);
    FOLDERS.push({
      id: folderId,
      name,
      scope: 'office',
      device: device.id,
      path: device.id === 'cloud' ? `云电脑/${name}` : (sourcePath || `~/Documents/CatPaw/${name}`),
      files: [],
    });
    deviceFoldedState.set(device.id, false);
    applyFolderSort();
    if (selectOnCreate) {
      activeComposerDeviceId = device.id;
      folderByScope[currentScope] = folderId;
      renderDevicePicker();
      renderFolderPicker(currentScope);
      renderBranchPicker();
      resetFilePane();
    } else {
      renderFolderPicker(currentScope);
    }
  }

  const DEMO_SOURCE_FOLDERS = ['CatPaw-Confirmation-Design-Trial', 'review', 'design-assets', 'weekly-reports'];
  let createProjectFolders = [];

  function renderCreateProjectFolders() {
    const host = projectCreateDialog.querySelector('[data-pcd-folders-host]');
    if (!host) return;
    const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const plusSvg = '<svg viewBox="0 0 24 24" class="pcd-folder-plus-icon" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    const folderPath = '<path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938" stroke-width="1.25" stroke="currentColor"/>';
    const dropzoneFolderSvg = `<svg viewBox="0 0 18 18" class="pcd-folder-plus-icon" fill="none" aria-hidden="true">${folderPath}</svg>`;
    const folderSvg = `<svg viewBox="0 0 18 18" class="pcd-folder-row-icon" fill="none" aria-hidden="true">${folderPath}</svg>`;
    const removeSvg = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    if (!createProjectFolders.length) {
      host.innerHTML = `<button type="button" class="pcd-folder-dropzone" data-pcd-add-folder>${dropzoneFolderSvg}<span class="pcd-dropzone-label">${plusSvg}<span>添加文件夹</span></span></button>`;
      return;
    }
    const rows = createProjectFolders.map((folderName, index) => (
      `<div class="pcd-folder-row">` +
        folderSvg +
        `<span class="pcd-folder-row-name">${escapeHtml(folderName)}</span>` +
        (index === 0 ? `<span class="pcd-folder-primary-badge">主要</span>` : '') +
        `<button type="button" class="pcd-folder-remove" data-pcd-remove-folder="${index}" aria-label="移除 ${escapeHtml(folderName)}">${removeSvg}</button>` +
      `</div>`
    )).join('');
    host.innerHTML =
      `<div class="pcd-folder-list">` +
        rows +
        `<button type="button" class="pcd-folder-add-row" data-pcd-add-folder>${plusSvg}<span>添加文件夹</span></button>` +
      `</div>`;
  }

  function syncCreateProjectWorkdir() {
    const workdirSection = projectCreateDialog.querySelector('[data-pcd-workdir-section]');
    if (workdirSection) workdirSection.hidden = createSelectedDeviceId === 'cloud';
    const submitBtn = projectCreateDialog.querySelector('[data-pcd-submit]');
    const nameInput = projectCreateDialog.querySelector('[data-pcd-name]');
    if (submitBtn && nameInput) submitBtn.disabled = !nameInput.value.trim();
  }

  function openCreateProjectDialog(options = {}) {
    createProjectOptions = {
      lockedDeviceId: options.lockedDeviceId || null,
      selectOnCreate: Boolean(options.selectOnCreate),
    };
    createSelectedDeviceId = createProjectOptions.lockedDeviceId || 'cloud';
    createProjectFolders = [];
    const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const closeIcon = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const deviceSectionHtml = createProjectOptions.lockedDeviceId
      ? ''
      : `<div class="pcd-field"><label class="ped-section-label">在哪里执行任务？</label>` +
          `<div class="pcd-device-grid" role="radiogroup" aria-label="在哪里执行任务？">` +
            `<button type="button" class="pcd-device-card is-selected" role="radio" aria-checked="true" data-pcd-device="cloud">` +
              `<div class="pcd-card-head"><span class="composer-device-badge is-online" aria-hidden="true">${renderDeviceIconSvg('cloud')}</span><span class="pcd-radio" aria-hidden="true"></span></div>` +
              `<div class="pcd-card-title">云电脑</div>` +
              `<div class="pcd-card-desc">全天候运行，不占用本机</div>` +
              `<div class="pcd-card-foot">电脑关机也能继续运行</div>` +
            `</button>` +
            `<button type="button" class="pcd-device-card" role="radio" aria-checked="false" data-pcd-device="local">` +
              `<div class="pcd-card-head"><span class="composer-device-badge is-online" aria-hidden="true">${renderDeviceIconSvg('laptop')}</span><span class="pcd-radio" aria-hidden="true"></span></div>` +
              `<div class="pcd-card-title">我的电脑</div>` +
              `<div class="pcd-card-desc">在本机运行，处理本地文件</div>` +
              `<div class="pcd-card-foot">运行时需保持开机并联网</div>` +
            `</button>` +
          `</div>` +
        `</div>`;

    projectCreateDialog.innerHTML =
      `<form class="pcd-form" method="dialog">` +
        `<header class="ped-header"><h2 id="projectCreateDialogTitle">创建项目</h2><button type="button" class="ped-close" data-pcd-close aria-label="关闭">${closeIcon}</button></header>` +
        `<div class="pcd-field"><label class="ped-section-label" for="pcdNameInput">项目名称</label><input id="pcdNameInput" type="text" class="pcd-input" data-pcd-name placeholder="输入项目名称" maxlength="60" required></div>` +
        deviceSectionHtml +
        `<div class="pcd-field" data-pcd-workdir-section><label class="ped-section-label">源文件夹 <span class="pcd-optional">（可选）</span></label><div data-pcd-folders-host></div></div>` +
        `<footer class="pcd-footer"><button type="button" class="ds-button ghost" data-pcd-close>取消</button><button type="submit" class="ds-button primary" data-pcd-submit disabled>创建</button></footer>` +
      `</form>`;

    renderCreateProjectFolders();
    syncCreateProjectWorkdir();
    projectCreateDialog.showModal();
    projectCreateDialog.querySelector('[data-pcd-name]')?.focus();
  }

  projectCreateDialog.addEventListener('click', (e) => {
    if (e.target === projectCreateDialog || e.target.closest('[data-pcd-close]')) {
      projectCreateDialog.close();
      return;
    }
    const removeBtn = e.target.closest('[data-pcd-remove-folder]');
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.pcdRemoveFolder);
      if (Number.isInteger(idx) && idx >= 0 && idx < createProjectFolders.length) {
        createProjectFolders.splice(idx, 1);
        renderCreateProjectFolders();
      }
      return;
    }
    if (e.target.closest('[data-pcd-add-folder]')) {
      const next = DEMO_SOURCE_FOLDERS.find((name) => !createProjectFolders.includes(name))
        || `workspace-${createProjectFolders.length + 1}`;
      createProjectFolders.push(next);
      renderCreateProjectFolders();
      return;
    }
    const devBtn = e.target.closest('[data-pcd-device]');
    if (devBtn && !devBtn.disabled) {
      createSelectedDeviceId = devBtn.dataset.pcdDevice;
      projectCreateDialog.querySelectorAll('[data-pcd-device]').forEach((el) => {
        const active = el.dataset.pcdDevice === createSelectedDeviceId;
        el.classList.toggle('is-selected', active);
        el.setAttribute('aria-checked', String(active));
      });
      syncCreateProjectWorkdir();
    }
  });
  projectCreateDialog.addEventListener('input', (e) => {
    if (e.target.matches('[data-pcd-name]')) syncCreateProjectWorkdir();
  });
  projectCreateDialog.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameInput = projectCreateDialog.querySelector('[data-pcd-name]');
    const name = nameInput?.value?.trim();
    if (!name) { nameInput?.focus(); return; }
    const sourcePath = createSelectedDeviceId === 'cloud'
      ? ''
      : (createProjectFolders[0] ? `~/Documents/${createProjectFolders[0]}` : '');
    createSidebarProject({
      name,
      deviceId: createSelectedDeviceId,
      sourcePath,
      selectOnCreate: createProjectOptions.selectOnCreate,
    });
    projectCreateDialog.close();
  });

  const createSidebarFolderTrigger = document.getElementById('createSidebarFolder');
  if (createSidebarFolderTrigger) {
    createSidebarFolderTrigger.addEventListener('click', () => {
      openCreateProjectDialog();
    });
  }

  /* ---------- 3. 展开显示 / 收起 ----------
     附加任务自身也采用网格轨道动画；收起时内容不会先消失再留下空白。 */
  document.querySelectorAll('[data-expand]').forEach((btn) => {
    const wrap = btn.parentElement.querySelector('[data-more]');
    if (!wrap) return;
    const inner = document.createElement('div');
    inner.className = 'more-wrap-inner';
    while (wrap.firstChild) inner.appendChild(wrap.firstChild);
    wrap.appendChild(inner);
    btn.setAttribute('aria-expanded', String(!wrap.classList.contains('hidden')));

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const hidden = wrap.classList.toggle('hidden');
      btn.textContent = hidden ? '展开' : '收起';
      btn.setAttribute('aria-expanded', String(!hidden));
      requestAnimationFrame(refreshClipped);
    });
  });

  /* ---------- 3.5 任务名溢出检测 ----------
     只给真正被裁切的文本加右侧渐隐；未溢出的保持完整收尾。
     容差 1px 用于规避亚像素导致的误判。 */
  function refreshClipped() {
    document.querySelectorAll('.task-name, .group-name, .device-group-name').forEach((el) => {
      el.classList.toggle('is-clipped', el.scrollWidth - el.clientWidth > 1);
    });
  }

  // 字体异步加载完成后宽度会变，需重算
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(refreshClipped);
  }
  window.addEventListener('resize', refreshClipped);

  /* ---------- 3.6 行内悬停操作 ----------
     任务 hover → 三点；文件夹 hover → 新建任务 + 三点。
     显隐与位置全交给 CSS，这里只负责注入结构与接管点击。

     任务是 <a>，HTML 不允许在链接里再嵌按钮，因此操作用
     span[role=button] 而非 <button>，避免落到非法的嵌套结构上。 */
  const DOTS_SVG =
    '<svg viewBox="0 0 24 24" class="ic dots"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g></svg>';
  const PLUS_SVG =
    '<svg viewBox="0 0 24 24" class="ic"><path d="M12 5v14M5 12h14"/></svg>';

  function makeAct(action, label, svg) {
    return (
      `<span class="row-act" role="button" tabindex="0"` +
      ` data-act="${action}" title="${label}" aria-label="${label}">${svg}</span>`
    );
  }

  function attachTaskActions(task) {
    const acts = document.createElement('span');
    acts.className = 'row-acts';
    acts.innerHTML = makeAct('task-more', '更多', DOTS_SVG);
    task.appendChild(acts);
  }
  document.querySelectorAll('.task').forEach(attachTaskActions);

  /* 文件夹：「更多」在右，「新建任务」在其左。
     高频动作靠近内容、低频的管理动作压在最外侧边缘。 */
  document.querySelectorAll('.group-head').forEach((head) => {
    const acts = document.createElement('span');
    acts.className = 'row-acts';
    acts.innerHTML =
      makeAct('folder-new-task', '新建任务', PLUS_SVG) +
      makeAct('folder-more', '更多', DOTS_SVG);
    head.appendChild(acts);
  });

  /* -- 三点菜单 --
     挂在 <body> 下并用 fixed 定位，而不是塞进任务行里。
     侧边栏的滚动容器设了 overflow，菜单若是行的子节点，
     超出容器的部分会被直接裁掉——列表底部那几行的菜单将只剩上半截。

     普通任务沿用通用菜单，定时任务使用专属菜单；左侧只建一个菜单实例，
     menuRow 记录当前作用的任务。 */
  const TASK_MENU = [
    { act: 'pin', label: '置顶',
      svg: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>' },
    { act: 'rename', label: '重命名',
      svg: '<path d="M5 21h14M6 14l9.5-9.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/>' },
    { act: 'copy-directory', label: '复制工作目录', divider: true,
      svg: '<g transform="scale(1.3333)" style="stroke-width:1.125"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938"/></g>' },
    { act: 'copy-id', label: '复制会话 ID',
      svg: '<path d="M3 15.5V5.8A2.8 2.8 0 0 1 5.8 3h8.4A2.8 2.8 0 0 1 17 5.8V6M3 15.5A2.5 2.5 0 0 0 5.5 18H8"/><rect x="8" y="9" width="13" height="12" rx="3"/>' },
    { act: 'delete', label: '删除', divider: true, danger: true,
      svg: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' },
  ];
  const ARCHIVE_TASK_ACTION = {
    act: 'archive', label: '归档',
    svg: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  };
  function conversationMenuItems(task) {
    return conversationExamples.has(task) && !scheduledRunTasks.has(task)
      ? [...TASK_MENU.slice(0, -1), ARCHIVE_TASK_ACTION, TASK_MENU.at(-1)]
      : TASK_MENU;
  }
  const SCHEDULED_TASK_MENU = [
    TASK_MENU[0],
    { act: 'edit-scheduled', label: '编辑定时任务', svg: TASK_MENU[1].svg },
    TASK_MENU[4],
  ];
  const FOLDER_MENU = [
    { act: 'folder-pin', label: '置顶项目', svg: TASK_MENU[0].svg },
    { act: 'folder-rename', label: '重命名', svg: TASK_MENU[1].svg },
    { act: 'folder-batch', label: '批量操作', danger: true, svg: TASK_MENU[4].svg },
    { act: 'folder-remove', label: '移除工作项目',
      svg: '<path d="M3 9V7.5A3.5 3.5 0 0 1 6.5 4h2.6a1.5 1.5 0 0 1 1.1.5l1.6 1.8h5.7A3.5 3.5 0 0 1 21 9.8v6.7a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 16.5Z"/><path d="m10 11 4 4m0-4-4 4"/>' },
  ];
  const folderHomes = new WeakMap();
  const taskHomes = new WeakMap();
  const taskIds = new WeakMap();
  let nextTaskId = 1;
  document.querySelectorAll('.task').forEach((task) => {
    if (!taskHomes.has(task)) taskHomes.set(task, { parent: task.parentElement, next: task.nextSibling });
    taskIds.set(task, task.id === 'demoConversationTask' ? 'demo-conversation-store-fulfillment' : `demo-conversation-${nextTaskId++}`);
  });

  function renderTaskMenu(items, attribute) {
    return items.map(({ act, label, svg, divider, danger }) =>
      `<button type="button" role="menuitem" class="row-menu-item${danger ? ' danger' : ''}" ${attribute}="${act}"${divider ? ' data-divider' : ''}>` +
      `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true">${svg}</svg><span>${label}</span></button>`
    ).join('');
  }

  const rowMenu = document.createElement('div');
  rowMenu.className = 'row-menu';
  rowMenu.setAttribute('role', 'menu');
  rowMenu.hidden = true;
  rowMenu.innerHTML = renderTaskMenu(TASK_MENU, 'data-menu-act');
  document.body.appendChild(rowMenu);

  // 菜单当前作用于哪一行。关掉时置空，避免拿着一个已失效的引用
  let menuRow = null;

  function closeRowMenu() {
    if (rowMenu.hidden) return;
    rowMenu.classList.remove('open');
    rowMenu.hidden = true;
    // 触发行的驻留高亮跟着撤掉
    if (menuRow) menuRow.classList.remove('menu-open');
    menuRow = null;
  }

  /* 菜单锚在三点按钮下方，右缘对齐按钮右缘。
     先放出来再量：hidden 的元素量不到尺寸，拿到的会是 0，
     贴边判断因此永远不成立。量完再放开 visibility，不会看到中间态。 */
  function openRowMenu(actBtn, row) {
    menuRow = row;
    row.classList.add('menu-open');

    const isFolder = row.classList.contains('group-head');
    if (isFolder) {
      hideProjectHoverCard();
      const group = row.closest('.group');
      rowMenu.innerHTML = renderTaskMenu(FOLDER_MENU, 'data-menu-act');
      rowMenu.querySelector('[data-menu-act="folder-pin"] span').textContent =
        group?.dataset.pinned === 'true' ? '取消置顶项目' : '置顶项目';
    } else {
      rowMenu.innerHTML = renderTaskMenu(row.dataset.taskType === 'scheduled' ? SCHEDULED_TASK_MENU : conversationMenuItems(row), 'data-menu-act');
      rowMenu.querySelector('[data-menu-act="pin"] span').textContent = row.dataset.pinned === 'true' ? '取消置顶' : '置顶';
    }
    rowMenu.hidden = false;
    rowMenu.style.visibility = 'hidden';
    rowMenu.style.left = '0px';
    rowMenu.style.top  = '0px';
    /* 入场动画的 scale(.97) 也会作用在测量结果上——量到的宽高比实际
       小 3%，右对齐会因此偏出几个像素。测量期间先抹平，量完再交还给 CSS。 */
    rowMenu.style.transform = 'none';

    const btn = actBtn.getBoundingClientRect();
    const menu = rowMenu.getBoundingClientRect();
    const bounds = menuBounds();
    // 默认与按钮右缘对齐；若超出白色窗口左边界，改为左对齐。
    const left = btn.right - menu.width < bounds.left ? btn.left : btn.right - menu.width;
    placeWindowMenu(rowMenu, left, btn.bottom + 4, btn.top - 4);
    // 把 transform 交还给 CSS，菜单回到起始的收拢态
    rowMenu.style.transform = '';
    rowMenu.style.visibility = '';
    // 下一帧再加 open：起止状态落在同一帧的话过渡不会发生
    requestAnimationFrame(() => rowMenu.classList.add('open'));
  }

  function runFolderMenuAction(action, head) {
    const group = head?.closest('.group');
    if (!group) return;
    const nameEl = group.querySelector('[data-folder-name]');
    const currentName = nameEl?.textContent?.trim() || '未命名项目';
    if (action === 'folder-pin') {
      const parent = group.parentElement;
      if (!parent) return;
      const pinned = group.dataset.pinned !== 'true';
      group.dataset.pinned = pinned ? 'true' : 'false';
      if (pinned) {
        if (!folderHomes.has(group)) folderHomes.set(group, { parent, next: group.nextSibling });
        parent.insertBefore(group, parent.firstChild);
      } else {
        const home = folderHomes.get(group);
        if (home && home.parent === parent) {
          parent.insertBefore(group, home.next && home.next.parentElement === parent ? home.next : null);
        }
      }
      return;
    }
    if (action === 'folder-rename') {
      const nextName = window.prompt('重命名项目', currentName)?.trim();
      if (nextName && nameEl) nameEl.textContent = nextName;
      return;
    }
    if (action === 'folder-batch') {
      console.log('[CatPaw] 项目批量操作：', currentName);
      return;
    }
    if (action === 'folder-remove') {
      if (window.confirm(`移除工作项目「${currentName}」？`)) {
        group.remove();
      }
    }
  }

  /* 统一在容器上接管：操作按钮位于任务链接与文件夹折叠区之内，
     必须拦住冒泡，否则点三点会顺带触发「打开任务 / 折叠文件夹」。 */
  function handleRowAct(e) {
    const act = e.target.closest('.row-act');
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();

    const row = act.closest('.task, .group-head');

    if (act.dataset.act === 'task-more' || act.dataset.act === 'folder-more') {
      // 再点一次已展开的那行即收起，与绝大多数菜单的行为一致
      if (menuRow === row) { closeRowMenu(); return; }
      closeRowMenu();
      openRowMenu(act, row);
      return;
    }

    closeRowMenu();
    const name = row
      ? (row.querySelector('.task-name, .group-name') || {}).textContent
      : '';
    console.log('[CatPaw] 行内操作：', act.dataset.act, '→', name);
  }

  rowMenu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-menu-act]');
    if (!item || !menuRow) return;
    const target = menuRow;
    closeRowMenu();
    if (target.classList.contains('group-head')) {
      runFolderMenuAction(item.dataset.menuAct, target);
      return;
    }
    void runTaskMenuAction(item.dataset.menuAct, target);
  });

  /* 点别处关闭。走捕获阶段：handleRowAct 会 stopPropagation，
     冒泡阶段的监听收不到那次点击，从一行切到另一行时旧菜单就关不掉。 */
  document.addEventListener('mousedown', (e) => {
    if (rowMenu.contains(e.target) || e.target.closest('.row-act')) return;
    closeRowMenu();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeRowMenu();
  });

  /* 菜单是 fixed 定位的，一滚动就会脱离它所属的那一行。
     与其追着重算位置，不如直接关掉——滚动本身就意味着离开了当前上下文。
     捕获阶段监听，否则滚的是侧边栏内部容器时收不到事件。 */
  window.addEventListener('scroll', closeRowMenu, true);
  window.addEventListener('resize', closeRowMenu);

  const sidebarEl = document.getElementById('sidebar');

  sidebarEl.addEventListener('click', handleRowAct);

  // span[role=button] 不自带键盘语义，需显式补 Enter / Space
  sidebarEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (!e.target.closest('.row-act')) return;
    handleRowAct(e);
  });

  /* 两处输入框分别维护访问模式；安全屋仅用于主页创建任务。 */
  const accessPickers = Array.from(document.querySelectorAll('[data-access-picker]'));
  const safeHouseToggle = document.getElementById('safeHouseToggle');
  const homeComposerFoot = safeHouseToggle.closest('.composer-foot');

  function closeAccessMenus(except = null) {
    accessPickers.forEach((picker) => {
      if (picker === except) return;
      picker.querySelector('.access-menu').hidden = true;
      picker.querySelector('.foot-item').setAttribute('aria-expanded', 'false');
    });
  }

  function selectAccessMode(picker, option, pageName, restoreFocus = true) {
    const trigger = picker.querySelector('.foot-item');
    const menu = picker.querySelector('.access-menu');
    picker.querySelector('[data-access-label]').textContent = option.textContent;
    trigger.setAttribute('aria-label', `${pageName}访问模式：${option.textContent}`);
    menu.querySelectorAll('[data-access-mode]').forEach((item) => {
      item.setAttribute('aria-checked', String(item.dataset.accessMode === option.dataset.accessMode));
    });
    closeAccessMenus();
    if (restoreFocus) trigger.focus();
  }

  accessPickers.forEach((picker) => {
    const trigger = picker.querySelector('.foot-item');
    const menu = picker.querySelector('.access-menu');
    const pageName = picker.closest('.conversation-page') ? '对话' : '主页';
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      const opening = menu.hidden;
      closeAccessMenus();
      if (opening) {
        setDeviceOpen(false);
        setFolderOpen(false);
        setBranchOpen(false);
        setFolderStorageOpen(false);
        menu.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
    menu.addEventListener('click', (event) => {
      const option = event.target.closest('[data-access-mode]');
      if (!option) return;
      selectAccessMode(picker, option, pageName);
    });
  });

const safeHouseCard = document.getElementById('composerCard');
const safeHouseSweep = safeHouseCard.querySelector('.safe-house-sweep');
const safeHouseSweepPath = safeHouseSweep.querySelector('path');
// 将 540px 的扫光分成短弧段，使透明度渐变能跟着圆角一起转弯。
const safeHouseSweepSegments = Array.from({ length: 45 }, (_, index) => {
  const segment = index ? safeHouseSweepPath.cloneNode() : safeHouseSweepPath;
  segment.style.setProperty('--safe-house-sweep-segment-length', index === 44 ? '12px' : '12.75px');
  segment.style.setProperty('--safe-house-sweep-segment-position', `${index * 12}px`);
  segment.style.opacity = String(Math.sin(Math.PI * index / 44) ** 1.4);
  if (index) safeHouseSweep.append(segment);
  return segment;
});
function syncSafeHouseSweepPath() {
const { width, height } = safeHouseSweep.getBoundingClientRect();
if (!width || !height) return;
const radius = Math.min(parseFloat(getComputedStyle(safeHouseCard).borderTopLeftRadius) || 0, width / 2 - 1, height / 2 - 1);
const arcRadius = Math.max(0, radius - 1);
const x = width - 1;
const y = height - radius;
// 从白卡左下圆角与绿色工具条左边缘相接处起步，尺寸变化时保持对齐。
const cardRect = safeHouseCard.getBoundingClientRect();
const footRect = homeComposerFoot.getBoundingClientRect();
const arcStartX = Math.max(1, Math.min(radius, footRect.left - cardRect.left));
const arcStartY = y + Math.sqrt(Math.max(0, arcRadius ** 2 - (radius - arcStartX) ** 2));
// 右下圆角与工具条右边缘相接处，与左侧起点对称。
const arcEndX = Math.max(width - radius, Math.min(x, footRect.right - cardRect.left));
const arcEndY = y + Math.sqrt(Math.max(0, arcRadius ** 2 - (arcEndX - (width - radius)) ** 2));
safeHouseSweep.setAttribute('viewBox', `0 0 ${width} ${height}`);
const path = `M ${arcStartX} ${arcStartY} A ${arcRadius} ${arcRadius} 0 0 1 1 ${y} V ${radius} A ${arcRadius} ${arcRadius} 0 0 1 ${radius} 1 H ${width - radius} A ${arcRadius} ${arcRadius} 0 0 1 ${x} ${radius} V ${y} A ${arcRadius} ${arcRadius} 0 0 1 ${arcEndX} ${arcEndY}`;
safeHouseSweepSegments.forEach(segment => segment.setAttribute('d', path));
safeHouseSweep.style.setProperty('--safe-house-sweep-distance', `${safeHouseSweepPath.getTotalLength()}px`);
}
new ResizeObserver(syncSafeHouseSweepPath).observe(safeHouseCard);

function toggleSafeHouse() {
const active = safeHouseToggle.getAttribute('aria-pressed') !== 'true';
if (active) syncSafeHouseSweepPath();
safeHouseToggle.setAttribute('aria-pressed', String(active));
homeComposerFoot.classList.toggle('safe-house-active', active);
homeComposerFoot.closest('.composer').classList.toggle('safe-house-active', active);
closeAccessMenus();
}
safeHouseToggle.addEventListener('click', toggleSafeHouse);

  const footMore = homeComposerFoot.querySelector('.composer-foot-more');
  const footMoreTrigger = footMore.querySelector('.composer-foot-more-trigger');
  const footMoreMenu = footMore.querySelector('.composer-foot-more-menu');
  const homeAccessPicker = homeComposerFoot.querySelector('[data-access-picker]');
  function syncFootMore() {
    const mode = homeAccessPicker.querySelector('[data-access-mode][aria-checked="true"]').dataset.accessMode;
    footMoreMenu.querySelectorAll('[data-foot-access-mode]').forEach((item) => {
      item.setAttribute('aria-checked', String(item.dataset.footAccessMode === mode));
    });
    footMoreMenu.querySelector('[data-foot-safe-house]').setAttribute('aria-checked', safeHouseToggle.getAttribute('aria-pressed'));
  }
  function closeFootMore(restoreFocus = false) {
    if (footMoreMenu.hidden) return;
    footMoreMenu.hidden = true;
    footMoreTrigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && getComputedStyle(footMore).display !== 'none') footMoreTrigger.focus();
  }
  footMoreTrigger.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!footMoreMenu.hidden) { closeFootMore(); return; }
    closeAccessMenus();
    setFolderOpen(false);
    setBranchOpen(false);
    syncFootMore();
    footMoreMenu.hidden = false;
    footMoreTrigger.setAttribute('aria-expanded', 'true');
    footMoreMenu.querySelector('button').focus();
  });
  footMoreMenu.addEventListener('click', (event) => {
    const mode = event.target.closest('[data-foot-access-mode]');
    const safeHouse = event.target.closest('[data-foot-safe-house]');
    if (!mode && !safeHouse) return;
    event.stopPropagation();
    if (mode) selectAccessMode(homeAccessPicker, homeAccessPicker.querySelector(`[data-access-mode="${mode.dataset.footAccessMode}"]`), '主页', false);
    else toggleSafeHouse();
    syncFootMore();
    closeFootMore(true);
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-access-picker]')) closeAccessMenus();
    if (!footMore.contains(event.target)) closeFootMore();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeAccessMenus();
    if (!footMoreMenu.hidden) { event.preventDefault(); closeFootMore(true); }
  });
  new ResizeObserver(() => {
    if (getComputedStyle(footMore).display === 'none') closeFootMore();
  }).observe(homeComposerFoot.closest('.main'));

  /* ---------- 4. 输入框：自适应高度 + 焦点态 + 发送态 ---------- */
  const prompt = document.getElementById('prompt');
  const card = document.getElementById('composerCard');
  const sendBtn = document.getElementById('sendBtn');
  const promptChip = document.getElementById('promptChip');
  const promptChipText = document.getElementById('promptChipText');
  const promptChipClear = document.getElementById('promptChipClear');
  const promptChipSourceIcon = document.getElementById('promptChipSourceIcon');
  const homeGoalTag = document.getElementById('homeGoalTag');
  const homeGoalSummary = card.querySelector('.composer-goal-summary');
  const hero = document.querySelector('.hero');
  const greeting = document.getElementById('homeGreeting');
  const greetingMascot = greeting.querySelector('.greeting-mascot');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mascotHoverEffects = ['shake', 'rainbow'];
  let nextMascotHoverIndex = 0;
  greetingMascot.addEventListener('mouseenter', () => {
    greetingMascot.dataset.hoverEffect = mascotHoverEffects[nextMascotHoverIndex];
    nextMascotHoverIndex = (nextMascotHoverIndex + 1) % mascotHoverEffects.length;
  });
  greetingMascot.addEventListener('mouseleave', () => {
    delete greetingMascot.dataset.hoverEffect;
  });
  const promptHint = document.getElementById('promptHint');
  const hintExamples = ['帮我做一份报告…', '帮我做一个演示文稿…', '帮我整理表格数据…', '帮我搭建一个网站…'];
  let hintIndex = 0;
  let hintInterval = null;
  let hintTransition = null;
  let promptGuide = '';
  let siteComposer;
  const greetingTitle = greeting.querySelector('.greeting-title');
  const greetingBubble = greeting.querySelector('.greeting-bubble');
  // 正常布局最窄文字区约 261px；22px 字号、-0.5px 字距下，12 个全角字约 258.5px。
  // 问候文案连同标点最多 12 字，保留原字号与固定中心，不做动态缩放。
  const greetingMessages = {
    develop: ['想做网站还是应用？', '有什么想做出来的小想法？', '准备给谁使用？', '想解决什么问题？'],
    analyze: ['想从数据里发现什么？', '有哪个指标让你在意？', '数据里最关心什么？', '看整体，还是找原因？'],
    create: ['海报、PPT 还是文案？', '这次想做一份什么作品？', '有主题或参考吗？', '想把什么想法表达出来？'],
    research: ['有什么想了解的？', '查资料，还是解答问题？', '说说你的问题吧。', '有什么需要弄明白的？'],
    apps: ['想做什么样的 App？', '这个应用准备给谁用？', '最想要什么功能？', '想让应用帮你做什么？'],
    websites: ['想拥有一个怎样的网站？', '这个网站准备展示什么？', '有喜欢的网站风格吗？', '网站主要用来做什么？'],
    slides: ['这份汇报想讲什么？', '这次汇报的重点是什么？', '先说说主题也可以。', '这份汇报准备给谁听？'],
  };
  const defaultGreetingMessages = [
    '今天想做点什么？',
    '说说今天想完成的事吧。',
    '有什么想法？我在听。',
    '从一个小想法开始也可以。',
    '有什么工作想一起理理？',
    '先说个大致方向吧。',
    '有什么事卡住了吗？',
    '把手头的事说给我听听吧。',
  ];
  const lastGreetingByContext = new Map();
  let selectedPromptGreeting = null;
  let currentGreetingMessage = '';
  let currentGreetingContext = '';
  function stopGreetingTyping() {
    greetingBubble.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
  }

  function showGreetingBubble(category = selectedPromptCategory) {
    const context = selectedPromptGreeting ? `prompt:${selectedPromptGreeting}` : greetingMessages[category] ? category : 'default';
    // 同一次聚焦期间保持稳定；重新进入时再抽取，并避开上一次的问候。
    if (!greetingBubble.hidden && currentGreetingMessage && context === currentGreetingContext) return;
    const messages = selectedPromptGreeting ? [selectedPromptGreeting] : greetingMessages[category] || defaultGreetingMessages;
    const alternatives = messages.filter(message => message !== lastGreetingByContext.get(context));
    const candidates = alternatives.length ? alternatives : messages;
    const message = candidates[Math.floor(Math.random() * candidates.length)];
    lastGreetingByContext.set(context, message);
    currentGreetingContext = context;
    hero.classList.add('is-engaged');
    greetingTitle.hidden = true;
    greetingBubble.hidden = false;
    if (message === currentGreetingMessage) return;
    currentGreetingMessage = message;
    greetingBubble.setAttribute('aria-label', message);
    if (reducedMotion.matches) {
      greetingBubble.textContent = message;
      return;
    }
    const segmenter = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
      : null;
    const characters = segmenter
      ? Array.from(segmenter.segment(message), ({ segment }) => segment)
      : Array.from(message);
    // 长句也在接近同一时间内写完，避免逐字动画拖成明显的等待。
    const characterInterval = Math.min(52, 560 / Math.max(1, characters.length - 1));
    const fragment = document.createDocumentFragment();
    characters.forEach((character, index) => {
      const span = document.createElement('span');
      span.className = 'greeting-ink-char';
      span.textContent = character;
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--ink-delay', `${Math.round(index * characterInterval)}ms`);
      fragment.appendChild(span);
    });
    greetingBubble.replaceChildren(fragment);
  }

  function stopPromptHint() {
    clearInterval(hintInterval);
    clearTimeout(hintTransition);
    hintInterval = null;
    promptHint.classList.remove('is-changing');
    hero.classList.remove('is-awaiting-input');
  }

  function startPromptHint() {
    if (hero.classList.contains('is-engaged') || prompt.value) return;
    hero.classList.add('is-awaiting-input');
    if (hintInterval || reducedMotion.matches) return;
    hintInterval = setInterval(() => {
      if (document.hidden) return;
      promptHint.classList.add('is-changing');
      hintTransition = setTimeout(() => {
        hintIndex = (hintIndex + 1) % hintExamples.length;
        promptHint.textContent = hintExamples[hintIndex];
        promptHint.classList.remove('is-changing');
      }, 220);
    }, 3400);
  }

  prompt.addEventListener('focus', () => {
    stopPromptHint();
    showGreetingBubble();
  });
  function restoreHomeGreeting() {
    if (selectedPromptCategory || !hero.classList.contains('is-engaged')) return;
    stopGreetingTyping();
    currentGreetingMessage = '';
    hero.classList.remove('is-engaged');
    greetingTitle.hidden = false;
    greetingBubble.hidden = true;
    greetingBubble.textContent = '';
    if (document.activeElement === prompt) prompt.blur();
    startPromptHint();
  }
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('.composer')) restoreHomeGreeting();
  });
  document.addEventListener('focusin', (event) => {
    if (!event.target.closest('.composer')) restoreHomeGreeting();
  });
  reducedMotion.addEventListener('change', () => {
    stopPromptHint();
    startPromptHint();
    if (reducedMotion.matches && !greetingBubble.hidden) {
      stopGreetingTyping();
      greetingBubble.textContent = currentGreetingMessage;
    }
  });
  startPromptHint();

  function autoResize() {
    prompt.style.height = 'auto';
    prompt.style.height = Math.min(prompt.scrollHeight, 200) + 'px';
  }

  function canSubmitSiteDraft() {
    return Boolean(prompt.value.trim() || (homeGoalTag.hidden && (siteComposer?.references.length ||
      selectedLibraryFiles.get(prompt).length || selectedSkills.get(prompt).length || prompt.knowledgeBases?.length)));
  }

  function refreshSendState() {
    if (siteComposer?.item) {
      sendBtn.disabled = !canSubmitSiteDraft();
      if (!fullscreenChat.hidden && !fullscreenSiteInput.hidden) {
        if (fullscreenSiteInput.value !== prompt.value) fullscreenSiteInput.value = prompt.value;
        fullscreenSiteInput.placeholder = homeGoalTag.hidden ? '针对当前网站提出修改要求' : prompt.placeholder;
        refreshFullscreenInput();
      }
      return;
    }
    sendBtn.disabled = prompt.value.trim().length === 0 && (homeGoalTag.hidden ? !promptGuide && !selectedLibraryFiles?.get(prompt)?.length && !selectedSkills?.get(prompt)?.length && !prompt.knowledgeBases?.length : true);
  }

function setPromptGuide(text = '', label = text, iconMarkup = '') {
if (text && !homeGoalTag.hidden) setGoalMode(prompt, false);
promptGuide = text;
    promptChipText.textContent = label;
    promptChipSourceIcon.innerHTML = iconMarkup;
    promptChip.hidden = !text || !homeGoalTag.hidden;
    syncComposerTags(prompt);
    autoResize();
    refreshSendState();
  }

  prompt.addEventListener('input', () => {
    stopPromptHint();
    autoResize();
    refreshSendState();
  });

  // Enter 发送，Shift+Enter 换行
  prompt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  });

  sendBtn.addEventListener('click', submit);

  function submitPrototypeRequest({ site, text, files = [], references = [] }) {
    const context = site ? `编辑网站「${site.name}」` : '';
    console.log('[CatPaw] 提交需求：', [context, text].filter(Boolean).join(' '), files, ...references);
  }

  function submit() {
    const text = prompt.value.trim();
    const site = siteComposer?.item;
    const siteReferences = siteComposer?.references || [];
    if (site && !canSubmitSiteDraft()) return;
    if (!text && !siteReferences.length && (!promptGuide || !homeGoalTag.hidden) && !selectedLibraryFiles.get(prompt).length && !selectedSkills.get(prompt).length && !prompt.knowledgeBases?.length) return;
    if (!homeGoalTag.hidden) {
      if (!text) return;
      updateGoal(prompt, text);
      setGoalMode(prompt, false);
    }
    const skillReferences = selectedSkills.get(prompt).map(name => `skill:${name}`).join(' ');
    const knowledgeReferences = (prompt.knowledgeBases || []).map(name => `知识库:${name}`).join(' ');
    const connectorReferences = [...selectedConnectors.get(prompt)].map(name => `MCP:${name}`).join(' ');
    if (scheduledPageMode && !scheduledPage.hidden) {
      setScheduledEditing(true, 'create');
      const fileNames = selectedLibraryFiles.get(prompt).map(entry => entry.node.name);
      scheduledEditForm.elements.namedItem('prompt').value = [
        promptGuide + text, knowledgeReferences, skillReferences, connectorReferences, ...fileNames,
      ].filter(Boolean).join('\n');
      updateScheduledFieldCounts();
      return;
    }
    const siteExpert = site && expertSelections.get(null);
    const requestText = [promptGuide + text, knowledgeReferences, skillReferences, connectorReferences, siteExpert ? `@专家:${siteExpert}` : ''].filter(Boolean).join(' ');
    const attachments = selectedLibraryFiles.get(prompt).slice();
    const fromExpandedSite = site && !fullscreenChat.hidden && !fullscreenSiteInput.hidden;
    const siteMessage = site && (siteReferences.length || fromExpandedSite)
      ? {text:requestText, rawText:text, attachments, references:siteReferences.slice()} : null;
    if (!siteMessage) submitPrototypeRequest({
      site, text:requestText, files:attachments.map(entry => entry.node.name), references:siteReferences,
    });
    prompt.value = '';
    if (siteReferences.length) siteComposer.clearReferences();
    clearSkillTags(prompt);
    clearLibraryFileCards(prompt);
    setPromptGuide('');
    autoResize();
    refreshSendState();
    if (siteMessage) {
      const task = siteConversationTask(site);
      if (conversationPage.hidden || activeConversationTask !== task) {
        setConversationOpen(true, task, {keepFilePreview:true});
      }
      deliverConversationMessage(siteMessage);
      if (!fromExpandedSite) conversationPrompt.focus({preventScroll:true});
    }
  }

  /* 点击主区空白处聚焦输入框 */
  card.addEventListener('click', (e) => {
    if (e.target === card) prompt.focus();
  });

  /* ---------- 5. 两级 Prompt 推荐 ---------- */
  const primaryPrompts = document.getElementById('primaryPrompts');
  const primaryPromptButtons = Array.from(primaryPrompts.querySelectorAll('[data-prompt-category]'));
  const secondaryPrompts = document.getElementById('secondaryPrompts');
  const casesEl = document.getElementById('cases');

  function updatePromptScrollEdges(row) {
    const maxScroll = row.scrollWidth - row.clientWidth;
    row.classList.toggle('can-scroll-left', row.scrollLeft > 1);
    row.classList.toggle('can-scroll-right', maxScroll > 1 && row.scrollLeft < maxScroll - 1);
  }

  [primaryPrompts, secondaryPrompts].forEach((row) => {
    row.addEventListener('scroll', () => updatePromptScrollEdges(row), { passive: true });
    row.addEventListener('wheel', (event) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const maxScroll = row.scrollWidth - row.clientWidth;
      if (maxScroll <= 1 || (delta < 0 && row.scrollLeft <= 0) ||
          (delta > 0 && row.scrollLeft >= maxScroll - 1)) return;
      event.preventDefault();
      row.scrollBy({ left: delta, behavior: 'smooth' });
    }, { passive: false });
    row.addEventListener('focusin', (event) => {
      if (event.target.matches('button')) event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  });
  const promptRowsResizeObserver = new ResizeObserver(() => {
    updatePromptScrollEdges(primaryPrompts);
    updatePromptScrollEdges(secondaryPrompts);
  });
  promptRowsResizeObserver.observe(primaryPrompts);
  promptRowsResizeObserver.observe(secondaryPrompts);
  requestAnimationFrame(() => updatePromptScrollEdges(primaryPrompts));
  let promptTransitionTimer = null;
  let caseTransitionTimer = null;
  let heroLayoutAnimation = null;
  let heroChildAnimations = [];

  function animateHeroReflow(update) {
    // The centered hero changes height when prompt suggestions replace the cards.
    // Track its children too: on narrow layouts the greeting itself grows.
    const movingChildren = [greeting, hero.querySelector('.composer'), document.getElementById('promptRecommendations')];
    const previousTop = hero.getBoundingClientRect().top;
    const previousChildOffsets = movingChildren.map(child => child.getBoundingClientRect().top - previousTop);
    heroLayoutAnimation?.cancel();
    heroChildAnimations.forEach(animation => animation.cancel());
    heroChildAnimations = [];
    update();
    if (reducedMotion.matches || strategyScene) return;
    const nextTop = hero.getBoundingClientRect().top;
    const nextChildOffsets = movingChildren.map(child => child.getBoundingClientRect().top - nextTop);
    const timing = { duration: 360, easing: 'cubic-bezier(.22,.68,0,1)' };
    const offset = previousTop - nextTop;
    if (Math.abs(offset) >= 1) {
      const restingTransform = getComputedStyle(hero).transform;
      heroLayoutAnimation = hero.animate([
        { transform: `translateY(${offset}px) ${restingTransform === 'none' ? '' : restingTransform}` },
        { transform: restingTransform },
      ], timing);
    }
    movingChildren.forEach((child, index) => {
      const childOffset = previousChildOffsets[index] - nextChildOffsets[index];
      if (Math.abs(childOffset) < 1) return;
      const restingTransform = getComputedStyle(child).transform;
      heroChildAnimations.push(child.animate([
        { transform: `translateY(${childOffset}px) ${restingTransform === 'none' ? '' : restingTransform}` },
        { transform: restingTransform },
      ], timing));
    });
  }

  function promptCategoryData() {
    const pptScenarios = [
      { label: '财报解读', title: '泡泡玛特业绩分析', theme: 'finance', greeting: '财报里的信息有点多？', prompt: '解读泡泡玛特财报，制作一份业绩分析 PPT，数据图表为主、克制专业风。' },
      { label: '工作总结', title: '季度工作总结汇报', theme: 'summary', greeting: '这个季度辛苦啦。', prompt: '季度工作总结汇报 PPT，简约商务风，含业绩回顾、亮点、不足、下季计划。' },
      { label: '新品发布会', title: '新产品发布会演示', theme: 'launch', greeting: '新品有哪些亮点？', prompt: '新产品发布会演示 PPT，科技感暗调，含痛点、产品亮点、演示、发售信息。' },
      { label: '培训课件', title: '新员工入职培训', theme: 'onboarding', greeting: '给新人准备份指南吧。', prompt: '新员工入职培训课件 PPT，清爽分模块、多图示少文字，含文化、制度、流程。' },
    ];
    const websiteScenarios = [
      { label: '企业咨询服务官网', theme: 'corporate', greeting: '想展示企业的哪些优势？', prompt: '创建一个企业网站，风格要大气、商务、专业。设计一个完整的企业网站首页，包括导航栏、hero 区域、服务介绍、公司优势、客户评价等部分。' },
      { label: '潮流服饰商店', theme: 'shop', greeting: '复古波普风很有趣呀。', prompt: '设计一个复古波普艺术风格的电商网页，背景使用鲜艳的橙色和粉色撞色，融入漫画风格的圆点图案和手绘插图。商品展示区以波普画框形式呈现，按钮带有手写字体和跳跃动画。整体风格活泼有趣，适合潮流服饰或艺术品销售。' },
      { label: '电商运营后台', theme: 'commerce', greeting: '日常运营有哪些忙碌的事？', prompt: '设计一个现代化电商运营后台，背景为纯白，顶部导航使用渐变主题色（#4F46E5 → #2563EB）。订单处理采用卡片流设计，商品管理支持拖拽排序。数据分析区使用动态仪表盘，支持多维度筛选。整体风格简洁高效。' },
      { label: '话题社区', theme: 'community', greeting: '想让大家在这里聊些什么？', prompt: '参考微博的能力和布局生成一个暗黑色调的话题社区。' },
    ];
    const appScenarios = [
      { label: '训练计划与打卡', theme: 'fitness', greeting: '做个健身打卡应用吧。', prompt: '设计并开发一个健身打卡 App，动感高对比配色，含训练计划、打卡日历、数据统计、成就徽章。' },
      { label: '古籍阅读与摘记', theme: 'reading', greeting: '国风阅读很有韵味呀。', prompt: '设计并开发一个国风阅读 App，宣纸米底 + 水墨留白，含书架、翻页阅读器、书签笔记、书城推荐。' },
      { label: '露营装备租赁', theme: 'camping', greeting: '让露营准备更轻松吧。', prompt: '设计并开发一个露营装备租赁 App，户外大地色系，含装备浏览、租赁下单、取还日期、订单管理。' },
      { label: '宠物健康管理', theme: 'petcare', greeting: '毛孩子值得细心照顾呀。', prompt: '设计并开发一款宠物健康管理 App，温馨圆润的暖橙色系，含宠物档案、疫苗/驱虫提醒、健康日记、附近宠物服务。' },
    ];
    return {
      develop: {
        guide: '帮我做一个网站或应用：',
        tag: '网站和应用',
        secondary: [
          { label: '搭建网站', greeting: '聊聊你想做的网站吧。', prompt: '帮我搭建一个 [网站类型]，面向 [目标用户]，包含 [页面和核心功能]，风格为 [视觉风格]。' },
          { label: '制作网页应用', greeting: '有什么想变轻松的事？', prompt: '帮我做一个 [网页应用类型]，用于 [目标场景]，需要 [核心功能]。请先梳理方案，再完成可运行版本。' },
          { label: '开发手机应用', greeting: '想做什么样的应用？', prompt: '帮我设计并开发一个 [手机应用类型]，面向 [目标用户]，需要 [核心功能与页面]。' },
          { label: '优化现有网站或应用', greeting: '哪里用着不太顺心？', prompt: '检查 [网站或应用]，找出最影响体验或性能的问题，按优先级优化并验证。' },
        ],
        cases: [
          { kind: 'web', type: '网站开发', title: websiteScenarios[0].label, theme: websiteScenarios[0].theme, prompt: websiteScenarios[0].prompt },
          { kind: 'web', type: '网站开发', title: websiteScenarios[1].label, theme: websiteScenarios[1].theme, prompt: websiteScenarios[1].prompt },
          { kind: 'app', type: 'App 开发', title: appScenarios[0].label, theme: appScenarios[0].theme, prompt: appScenarios[0].prompt },
          { kind: 'app', type: 'App 开发', title: appScenarios[1].label, theme: appScenarios[1].theme, prompt: appScenarios[1].prompt },
        ],
      },
      analyze: {
        guide: '帮我分析数据：',
        tag: '分析数据',
        secondary: [
          { label: '找出指标变化原因', greeting: '有哪个指标让你在意？', prompt: '分析 [时间范围] 的 [核心指标] 为什么变化，对比相关维度，区分事实与推测，并给出可执行建议。' },
          { label: '做经营日报或周报', greeting: '日报还是周报？', prompt: '根据 [数据或报表] 生成一份 [日报或周报]，总结关键指标、异常变化、原因和下一步建议。' },
          { label: '整理并分析表格', greeting: '表格再多也可以慢慢理。', prompt: '整理我提供的表格，核对数据口径，分析 [关注的问题]，用清晰的表格和结论呈现。' },
          { label: '分析市场和竞品', greeting: '想了解哪个市场和竞品？', prompt: '调研 [行业或商圈] 的市场与竞品，标注信息来源，梳理趋势、机会和应对动作。' },
        ],
        cases: [caseData().office[0], caseData().office[1], caseData().office[3], caseData().dev[2]],
      },
      create: {
        guide: '帮我设计或创作：',
        tag: '设计与创作',
        secondary: [
          { label: '设计海报与图片', greeting: '有什么喜欢的主题和风格？', prompt: '为 [产品或活动] 设计一张海报，突出 [核心信息]，面向 [目标人群]，风格为 [视觉风格]。' },
          { label: '制作汇报 PPT', greeting: '一起把这次汇报准备好吧。', prompt: '根据 [主题或材料] 制作一份面向 [受众] 的 PPT，重点呈现 [关键信息]，做到结构清晰、图表易读。' },
          { label: '写活动文案', greeting: '想让大家记住什么？', prompt: '围绕 [活动或产品] 写 [渠道] 的推广文案，包含标题、卖点、正文和明确的行动引导。' },
          { label: '设计品牌视觉', greeting: '希望品牌给人什么感觉？', prompt: '为 [品牌或产品] 设计视觉方案，说明配色、字体、图形风格和适用场景。' },
        ],
        cases: [
          caseData().design[0],
          caseData().design[3],
          { kind: 'deck', type: 'PPT 制作', title: pptScenarios[1].title, theme: pptScenarios[1].theme, prompt: pptScenarios[1].prompt },
          caseData().design[1],
        ],
      },
      research: {
        guide: '帮我查找或解答：',
        tag: '查找与解答',
        secondary: [
          { label: '查资料并标来源', greeting: '想查些什么资料？', prompt: '查找 [主题] 的可靠资料，优先使用官方或一手来源，整理关键结论并附上来源链接。' },
          { label: '解答业务问题', greeting: '有什么还没想明白的？', prompt: '解释 [业务概念或问题]，结合我的场景给出易理解的说明和下一步建议。' },
          { label: '对比不同方案', greeting: '几个方案有点难选？', prompt: '对比 [方案 A] 和 [方案 B] 在成本、适用场景和风险上的差异，给出推荐及依据。' },
          { label: '读文档提炼重点', greeting: '文档太长没空细看？', prompt: '阅读我提供的 [文档或链接]，提炼要点、待确认事项和可执行的下一步。' },
        ],
        cases: [caseData().office[1], caseData().office[3], caseData().dev[3], caseData().design[1]],
      },
      apps: {
        guide: '帮我设计并开发 App：',
        tag: 'App 设计与开发',
        secondary: appScenarios,
        cases: appScenarios.map(({ label, theme, prompt }) => ({ kind: 'app', type: 'App 设计与开发', title: label, theme, prompt })),
      },
      websites: {
        guide: '帮我开发网站：',
        tag: '网站开发',
        secondary: websiteScenarios,
        cases: websiteScenarios.map(({ label, theme, prompt }) => ({ kind: 'web', type: '网站开发', title: label, theme, prompt })),
      },
      slides: {
        guide: '帮我制作 PPT：',
        tag: 'PPT 制作',
        secondary: pptScenarios,
        cases: pptScenarios.map(({ title, theme, prompt }) => ({ kind: 'deck', type: 'PPT 制作', title, theme, prompt })),
      },
    };
  }

  function renderSecondaryPrompts(category) {
    const data = promptCategoryData()[category];
    if (!data) {
      secondaryPrompts.hidden = true;
      secondaryPrompts.innerHTML = '';
      return;
    }
    secondaryPrompts.innerHTML = data.secondary.map((item, index) =>
      `<button class="secondary-prompt" type="button" data-secondary-index="${index}"` +
      ` style="animation-delay:${index * 55}ms">${esc(typeof item === 'string' ? item : item.label)}</button>`
    ).join('');
    secondaryPrompts.hidden = false;
    secondaryPrompts.scrollLeft = 0;
    requestAnimationFrame(() => updatePromptScrollEdges(secondaryPrompts));
  }

  function transitionCases() {
    clearTimeout(caseTransitionTimer);
    casesEl.classList.add('is-changing');
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180;
    caseTransitionTimer = setTimeout(() => {
      renderCases(currentScope);
      casesEl.classList.remove('is-changing');
    }, delay);
  }

  function setPromptCategory(category, focusPrompt = true) {
    clearTimeout(promptTransitionTimer);
    const isClearing = selectedPromptCategory === category;
    animateHeroReflow(() => {
      selectedPromptCategory = isClearing ? null : category;
      selectedPromptGreeting = null;

      primaryPromptButtons.forEach((button) => {
        const selected = button.dataset.promptCategory === selectedPromptCategory;
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
      });

      if (isClearing) {
        secondaryPrompts.hidden = true;
        secondaryPrompts.innerHTML = '';
        primaryPrompts.classList.remove('has-selection', 'is-transitioning');
        setPromptGuide('');
        showGreetingBubble(null);
        if (focusPrompt) prompt.focus();
      } else {
        stopPromptHint();
        showGreetingBubble(category);
        primaryPrompts.classList.add('is-transitioning');
        const delay = reducedMotion.matches ? 0 : 200;
        promptTransitionTimer = setTimeout(() => {
          animateHeroReflow(() => {
            primaryPrompts.classList.remove('is-transitioning');
            primaryPrompts.classList.add('has-selection');
            renderSecondaryPrompts(category);
          });
        }, delay);
        const data = promptCategoryData()[category];
        const sourceButton = primaryPromptButtons.find((button) => button.dataset.promptCategory === category);
        const sourceIcon = sourceButton?.querySelector('.prompt-category-icon')?.innerHTML || '';
        setPromptGuide(data.guide, data.tag, sourceIcon);
        if (focusPrompt) prompt.focus();
      }
      transitionCases();
    });
  }

  primaryPrompts.addEventListener('click', (event) => {
    const button = event.target.closest('[data-prompt-category]');
    if (button) setPromptCategory(button.dataset.promptCategory);
  });

  secondaryPrompts.addEventListener('click', (event) => {
    const button = event.target.closest('.secondary-prompt');
    if (!button || !selectedPromptCategory) return;
    const item = promptCategoryData()[selectedPromptCategory].secondary[Number(button.dataset.secondaryIndex)];
    // 一级分类保留为简短 Tag；带完整提示词的二级推荐填入提示词，其余沿用按钮文案。
    animateHeroReflow(() => {
      selectedPromptGreeting = typeof item === 'string' ? null : item.greeting || null;
      showGreetingBubble(selectedPromptCategory);
      prompt.value = typeof item === 'string' ? item : item.prompt;
      autoResize();
      refreshSendState();
      prompt.focus();
    });
    prompt.setSelectionRange(prompt.value.length, prompt.value.length);
  });

  promptChipClear.addEventListener('click', (event) => {
    event.stopPropagation();
    // 一级 Prompt 已整行退出后，通过清除输入区 Tag 返回默认推荐态。
    if (selectedPromptCategory) setPromptCategory(selectedPromptCategory);
    else {
      setPromptGuide('');
      prompt.focus();
    }
  });

  /* ---------- 5.2 案例 ----------
     解决的是「只给 prompt，产出得等」这件事：卡片上画的就是成品，
     点开直接看，中间没有生成过程。

     因此案例必须是预先备好的静态产物，而非现场跑一遍。
     点击后走工具台的文件面板（决策 2：文件就地预览，不跳浏览器）。

     默认内容跨原场景混合展示；选择一级 Prompt 后按意图切换案例。

     -- 为什么这两组数据写成函数而非 const --
     初始化路径会在本节定义之前调用 renderCases。
     const 不提升，彼时读它会落进暂时性死区并抛错，
     而这一抛会中断整个脚本——表现不是「案例区空白」，
     而是侧边栏行操作、标签条等后续模块全部不再初始化。
     函数声明整体提升，因此无论放在哪一节都能被提前调用。 */

  /* 旧版抽象缩略图保留作历史参考；当前案例统一使用下方有内容的示例产物。
     截图在小尺寸下会糊，且每换一个案例就得重新出图；
     这里的图形是矢量的，缩放到任何尺寸都清晰。

     每个缩略图撑满卡片的 16:10 画框，用 viewBox 统一坐标系，
     卡片宽度变化时内部元素等比缩放，不需要各自适配。 */
  function caseThumbs() {
   return {
    // 看板：左侧柱形 + 右侧折线，一眼是「一屏数据」
    dashboard: () =>
      `<svg class="cthumb-art" viewBox="0 0 160 100" aria-hidden="true">` +
      `<rect width="160" height="100" fill="#f7f7f8"/>` +
      // 顶部标题条与两张指标卡
      `<rect x="10" y="9" width="42" height="5" rx="2.5" fill="#c9c9ce"/>` +
      `<rect x="10" y="20" width="30" height="20" rx="3" fill="#fff" stroke="#e4e4e8"/>` +
      `<rect x="44" y="20" width="30" height="20" rx="3" fill="#fff" stroke="#e4e4e8"/>` +
      `<rect x="14" y="26" width="16" height="3" rx="1.5" fill="#8f8f96"/>` +
      `<rect x="48" y="26" width="16" height="3" rx="1.5" fill="#8f8f96"/>` +
      // 柱形图：灰阶为主，最高值用主题绿强调
      `<rect x="10" y="46" width="64" height="44" rx="3" fill="#fff" stroke="#e4e4e8"/>` +
      `<rect x="17" y="72" width="7" height="12" rx="1.5" fill="#d4d4d8"/>` +
      `<rect x="28" y="64" width="7" height="20" rx="1.5" fill="#b7b7bd"/>` +
      `<rect x="39" y="56" width="7" height="28" rx="1.5" fill="#4bcc7a"/>` +
      `<rect x="50" y="66" width="7" height="18" rx="1.5" fill="#d4d4d8"/>` +
      // 折线图
      `<rect x="80" y="20" width="70" height="70" rx="3" fill="#fff" stroke="#e4e4e8"/>` +
      `<path d="M88 74l14-12 12 7 14-20 14 9" fill="none" stroke="#4bcc7a" stroke-width="2.4"` +
      ` stroke-linecap="round" stroke-linejoin="round"/>` +
      `</svg>`,

    // 推文：一张竖排图文，顶部配图、下面是正文块
    article: () =>
      `<svg class="cthumb-art" viewBox="0 0 160 100" aria-hidden="true">` +
      `<rect width="160" height="100" fill="#f7f7f8"/>` +
      `<rect x="40" y="8" width="80" height="84" rx="4" fill="#fff" stroke="#e4e4e8"/>` +
      // 头图
      `<path d="M46 14h68v22H46z" fill="#e9e9ec"/>` +
      `<circle cx="104" cy="21" r="4" fill="#4bcc7a" opacity=".9"/>` +
      `<path d="M46 36l14-11 10 7 8-6 36 14z" fill="#bfc0c5" opacity=".9"/>` +
      // 标题与正文
      `<rect x="46" y="42" width="46" height="4" rx="2" fill="#85858c"/>` +
      [50, 57, 64, 71, 78].map((y, i) =>
        `<rect x="46" y="${y}" width="${i === 4 ? 40 : 68}" height="3" rx="1.5" fill="#d4d4d8"/>`
      ).join('') +
      `</svg>`,

    // 幻灯片：一张主页 + 后面叠两张，表达「一套」而非「一张」
    deck: () =>
      `<svg class="cthumb-art" viewBox="0 0 160 100" aria-hidden="true">` +
      `<rect width="160" height="100" fill="#f7f7f8"/>` +
      `<rect x="34" y="16" width="92" height="58" rx="4" fill="#ededf0" stroke="#e4e4e8"/>` +
      `<rect x="29" y="22" width="92" height="58" rx="4" fill="#f5f5f6" stroke="#e4e4e8"/>` +
      `<rect x="24" y="28" width="92" height="58" rx="4" fill="#fff" stroke="#dedee2"/>` +
      `<rect x="32" y="37" width="40" height="5" rx="2.5" fill="#85858c"/>` +
      `<rect x="32" y="47" width="58" height="3" rx="1.5" fill="#d4d4d8"/>` +
      `<rect x="32" y="54" width="50" height="3" rx="1.5" fill="#d4d4d8"/>` +
      `<rect x="32" y="64" width="18" height="14" rx="2" fill="#dedee2"/>` +
      `<rect x="54" y="64" width="18" height="14" rx="2" fill="#4bcc7a"/>` +
      `<rect x="76" y="64" width="18" height="14" rx="2" fill="#dedee2"/>` +
      `</svg>`,

    // 网页：带浏览器外壳，与「文档」区分开
    web: () =>
      `<svg class="cthumb-art" viewBox="0 0 160 100" aria-hidden="true">` +
      `<rect width="160" height="100" fill="#f7f7f8"/>` +
      `<rect x="18" y="14" width="124" height="72" rx="5" fill="#fff" stroke="#dedee2"/>` +
      `<path d="M18 19a5 5 0 0 1 5-5h114a5 5 0 0 1 5 5v7H18z" fill="#ededf0"/>` +
      `<circle cx="27" cy="20" r="2" fill="#c8c8cd"/>` +
      `<circle cx="34" cy="20" r="2" fill="#c8c8cd"/>` +
      `<circle cx="41" cy="20" r="2" fill="#4bcc7a"/>` +
      `<rect x="26" y="34" width="52" height="6" rx="3" fill="#85858c"/>` +
      `<rect x="26" y="46" width="72" height="3" rx="1.5" fill="#d4d4d8"/>` +
      `<rect x="26" y="53" width="60" height="3" rx="1.5" fill="#d4d4d8"/>` +
      `<rect x="26" y="64" width="28" height="10" rx="5" fill="#4bcc7a"/>` +
      `<rect x="104" y="34" width="30" height="40" rx="3" fill="#e7e7ea"/>` +
      `</svg>`,

    // 代码：编辑器窗口，左侧行号栏
    code: () =>
      `<svg class="cthumb-art" viewBox="0 0 160 100" aria-hidden="true">` +
      `<rect width="160" height="100" fill="#f7f7f8"/>` +
      `<rect x="18" y="14" width="124" height="72" rx="5" fill="#fff" stroke="#dedee2"/>` +
      `<path d="M18 19a5 5 0 0 1 5-5h114a5 5 0 0 1 5 5v6H18z" fill="#ededf0"/>` +
      `<rect x="18" y="25" width="14" height="61" fill="#f5f5f6"/>` +
      [33, 41, 49, 57, 65, 73].map((y, i) =>
        `<rect x="${38 + (i % 3) * 6}" y="${y}" width="${[46, 34, 54, 28, 42, 30][i]}"` +
        ` height="3" rx="1.5" fill="${i === 3 ? '#4bcc7a' : i % 3 === 0 ? '#8f8f96' : '#d4d4d8'}"/>`
      ).join('') +
      `</svg>`,

    // 视觉稿：画板上的构图，用色块而非线条
    visual: () =>
      `<svg class="cthumb-art" viewBox="0 0 160 100" aria-hidden="true">` +
      `<rect width="160" height="100" fill="#f7f7f8"/>` +
      `<rect x="30" y="12" width="100" height="76" rx="4" fill="#fff" stroke="#dedee2"/>` +
      `<circle cx="62" cy="40" r="16" fill="#dff3e6"/>` +
      `<rect x="74" y="30" width="44" height="20" rx="3" fill="#d7d7db"/>` +
      `<rect x="42" y="62" width="76" height="4" rx="2" fill="#4bcc7a"/>` +
      `<rect x="42" y="71" width="52" height="4" rx="2" fill="#d4d4d8"/>` +
      `</svg>`,
   };
  }

  /* 案例预览使用有内容的示例产物，而非抽象占位图。首页缩略图与详情共用同一份结构。 */
  function caseArtifact(item, thumbnail = false) {
    const title = esc(item.title);
    if (item.kind === 'dashboard') {
      const isLogistics = /配送|履约|站点/.test(item.title);
      const isRestaurant = !/投放|市场|用户复购|资料清理/.test(item.title) && /餐饮|门店/.test(item.title);
      const isUser = /用户复购/.test(item.title);
      const isArchive = /资料清理/.test(item.title);
      const rows = isLogistics
        ? [['北京 · 朝阳站', '248', '94.8%', '高峰运力不足', '高'], ['上海 · 静安站', '196', '96.2%', '商家出餐慢', '中'], ['广州 · 天河站', '182', '98.1%', '地址异常', '低'], ['成都 · 春熙站', '163', '95.4%', '天气影响', '高']]
        : isRestaurant
          ? [['北京 · 朝阳门店', '248', '104.8%', '高峰排队', '高'], ['上海 · 静安门店', '196', '96.2%', '备货延迟', '中'], ['广州 · 天河门店', '182', '108.1%', '无异常', '低'], ['成都 · 春熙门店', '163', '95.4%', '排班不足', '高']]
          : isUser
            ? [['北京 · 新客', '248', '28.4%', '首购流失', '高'], ['上海 · 老客', '196', '42.2%', '频次下降', '中'], ['广州 · 新客', '182', '36.1%', '无异常', '低'], ['成都 · 老客', '163', '29.4%', '券后流失', '高']]
            : isArchive
              ? [['餐饮调研报告', '248', '84.8%', '版本重复', '中'], ['物流时效资料', '196', '76.2%', '来源缺失', '高'], ['品类研究资料', '182', '98.1%', '无异常', '低'], ['区域市场简报', '163', '85.4%', '资料过期', '中']]
              : [['短视频投放', '248', '8.4%', '成本偏高', '高'], ['本地搜索', '196', '12.2%', '素材疲劳', '中'], ['社群活动', '182', '16.1%', '无异常', '低'], ['达人合作', '163', '9.4%', '核销偏低', '高']];
      const category = isLogistics ? '物流分析 / 配送履约' : isRestaurant ? '餐饮分析 / 门店经营' : isUser ? '数据分析 / 用户复购' : isArchive ? '市场研究 / 资料管理' : '市场分析 / 投放与转化';
      const dimension = isLogistics ? '配送站点' : isRestaurant ? '门店' : isUser ? '用户分层' : isArchive ? '资料类别' : '投放渠道';
      const volume = isLogistics ? '配送量' : isRestaurant ? '订单量' : isUser ? '用户数' : isArchive ? '文件数' : '线索量';
      const rate = isLogistics ? '准时率' : isRestaurant ? '达成率' : isUser ? '复购率' : isArchive ? '有效率' : '转化率';
      if (thumbnail) {
        const cells = row => row.map(value => `<td>${esc(value)}</td>`).join('');
        return `<div class="case-artifact artifact-workbook"><header>${title}</header><table><thead><tr><th></th>${['A','B','C','D','E'].map(col => `<th>${col}</th>`).join('')}</tr></thead><tbody>${[[dimension,volume,rate,'异常类型','级别'], ...rows].map((row,i) => `<tr><th>${i+1}</th>${cells(row)}</tr>`).join('')}</tbody></table></div>`;
      }
      return `<div class="case-artifact case-artifact-sheet"><div class="artifact-sheet-body"><div class="artifact-sheet-eyebrow">${category}</div><h3>${title}</h3><p>更新于 09:30 · ${isLogistics ? '全国 4 个站点' : isRestaurant ? '全国 4 家门店' : `4 个${dimension}`}</p><div class="artifact-metrics"><div><small>${isLogistics ? '配送订单量' : isRestaurant ? '门店订单量' : isUser ? '活跃用户数' : isArchive ? '资料总数' : '活动曝光量'}</small><strong>${isLogistics ? '12,486' : isRestaurant ? '8,624' : isUser ? '24,860' : isArchive ? '789' : '186,420'}</strong><em>↑ 8.2%</em></div><div><small>${isLogistics ? '准时送达率' : isRestaurant ? '营业额达成率' : isUser ? '30 日复购率' : isArchive ? '资料有效率' : '到店转化率'}</small><strong>${isLogistics ? '96.4%' : isRestaurant ? '108.6%' : isUser ? '38.2%' : isArchive ? '86.4%' : '12.8%'}</strong><em>↑ 1.3%</em></div><div><small>待处理异常</small><strong>${isLogistics ? '126' : isRestaurant ? '24' : isUser ? '18' : isArchive ? '42' : '38'}</strong><em class="alert">需关注</em></div></div><div class="artifact-chart"><div class="artifact-chart-heading">${isLogistics ? '各站点准时率趋势' : isRestaurant ? '各门店营收趋势' : isUser ? '分层用户复购趋势' : isArchive ? '资料有效率趋势' : '各渠道转化趋势'} <span>近 7 日</span></div><div class="artifact-bars">${[56,68,61,78,70,89,82,93,75,86,95,88].map((n,i) => `<i style="height:${n}%;${i > 8 ? 'background:#38a873' : ''}"></i>`).join('')}</div><div class="artifact-chart-axis">周一 <span>周三</span><span>周五</span><span>今日</span></div></div><div class="artifact-table-wrap"><div class="artifact-table-title">${isLogistics ? '配送站点异常明细' : isRestaurant ? '门店经营明细' : isUser ? '用户分层明细' : isArchive ? '资料清理明细' : '渠道投放明细'} <span>共 ${rows.length} 条</span></div><table><thead><tr><th>${dimension}</th><th>${volume}</th><th>${rate}</th><th>异常类型</th><th>级别</th></tr></thead><tbody>${rows.map(row => `<tr>${row.map((cell,i) => `<td${i === 4 ? ' class="artifact-level"' : ''}>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div>`;
    }
    if (item.kind === 'app' && item.theme) {
      const appPreviews = {
        fitness: `<div class="artifact-app-top"><small>周五 · 10 月 09 日</small><b>练好每一天 <span>◉</span></b></div><section class="artifact-app-hero"><small>今日训练计划　/　第 3 周</small><h3>继续突破<br>自己的纪录。</h3><p>全身力量 · 35 分钟 · 中级</p><strong>开始训练　↗</strong><span class="artifact-app-hero-mark">↗</span></section><section class="artifact-app-section"><h4>打卡日历 <small>本周已完成 4 天</small></h4><div class="artifact-app-calendar"><span>一<b>5</b></span><span>二<b>6</b></span><span>三<b>7</b></span><span>四<b>8</b></span><span>五<b>9</b></span><span>六<b>10</b></span><span>日<b>11</b></span></div></section><section class="artifact-app-section"><h4>训练数据 <small>查看统计 ↗</small></h4><div class="artifact-app-stats"><article><small>累计训练</small><strong>24<em>天</em></strong></article><article><small>本周时长</small><strong>168<em>分钟</em></strong></article></div><div class="artifact-app-note">✦　坚持达人徽章已解锁　<span>查看成就 ↗</span></div></section>`,
        reading: `<div class="artifact-app-top"><small>纸上有山河</small><b>墨间书屋 <span>☰</span></b></div><section class="artifact-app-hero"><small>正在读 · 第三卷</small><h3>读书如行远路，<br>亦见山河。</h3><p>给自己一段安静的阅读时光。</p><strong>继续阅读　→</strong><span class="artifact-app-hero-mark">山</span></section><section class="artifact-app-section"><h4>我的书架 <small>全部书籍 ↗</small></h4><div class="artifact-app-books"><article><b>山海经</b><small>已读 68%</small></article><article><b>人间词话</b><small>已读 32%</small></article><article><b>浮生六记</b><small>尚未阅读</small></article></div></section><section class="artifact-app-section"><h4>今日书摘 <small>笔记 12 则</small></h4><blockquote>“且将新火试新茶，诗酒趁年华。”<small>—— 苏轼 · 望江南</small></blockquote><div class="artifact-app-note">书城荐读　<span>翻开更多好书 ↗</span></div></section>`,
        camping: `<div class="artifact-app-top"><small>去野 · 租装备</small><b>出发去户外 <span>⌕</span></b></div><section class="artifact-app-hero"><small>本周精选 / 野趣计划</small><h3>带上热爱，<br>即刻出发。</h3><p>好装备轻松租，周末说走就走。</p><strong>探索装备　↗</strong><span class="artifact-app-hero-mark">▲</span></section><section class="artifact-app-section"><h4>选择取还日期 <small>修改日期 ↗</small></h4><div class="artifact-app-dates"><span>取件　<b>10月17日 · 周六</b></span><span>还件　<b>10月19日 · 周一</b></span></div></section><section class="artifact-app-section"><h4>人气装备 <small>查看全部 ↗</small></h4><div class="artifact-app-gear"><article><div>△</div><strong>山野双人帐</strong><small>¥ 68 / 天　·　可下单</small></article><article><div>☼</div><strong>露营氛围灯</strong><small>¥ 18 / 天　·　可下单</small></article></div><div class="artifact-app-note">我的租赁订单　<span>查看进度 ↗</span></div></section>`,
        petcare: `<div class="artifact-app-top"><small>陪伴每一个健康日常</small><b>早安，毛孩子 <span>♡</span></b></div><section class="artifact-app-hero"><small>宠物档案 / 2 岁 3 个月</small><h3>豆包今天<br>也要元气满满！</h3><p>金毛犬 · 最近体重 24.5 kg</p><strong>查看健康档案　↗</strong><span class="artifact-app-hero-mark">✿</span></section><section class="artifact-app-section"><h4>健康提醒 <small>全部提醒 ↗</small></h4><div class="artifact-app-reminders"><article><b>疫苗接种</b><span>10月15日 · 还有 6 天</span></article><article><b>体外驱虫</b><span>10月28日 · 还有 19 天</span></article></div></section><section class="artifact-app-section"><h4>健康日记 <small>记录今天 +</small></h4><div class="artifact-app-note">今天精神不错，饭也吃光啦！　<span>查看日记 ↗</span></div><h4>附近宠物服务</h4><div class="artifact-app-nearby">⌖　附近的宠物医院　<span>1.2 km ↗</span></div></section>`,
      };
      return `<div class="case-artifact case-artifact-app artifact-app-${item.theme}"><div class="artifact-app-scroll"${thumbnail ? '' : ' tabindex="0" aria-label="滚动查看 App 预览"'}><div class="artifact-app-phone"><div class="artifact-app-status">9:41 <span>●●● ▰</span></div>${appPreviews[item.theme]}<nav class="artifact-app-nav"><span>⌂<small>首页</small></span><span>▦<small>${item.theme === 'reading' ? '书城' : item.theme === 'camping' ? '分类' : '发现'}</small></span><span>◷<small>${item.theme === 'petcare' ? '日记' : '记录'}</small></span><span>◉<small>我的</small></span></nav></div></div></div>`;
    }
    if (item.kind === 'web' && item.theme) {
      const websitePreviews = {
        corporate: `<header class="artifact-site-nav"><strong>ATLAS<span> / GROUP</span></strong><span>首页　关于我们　服务领域　客户案例　联系我们</span><b>预约咨询 ↗</b></header><section class="artifact-site-hero"><small>ATLAS GROUP　/　SINCE 2008</small><h3>以专业洞见<br>驱动企业增长。</h3><p>连接战略、技术与执行，为每一次关键决策创造长期价值。</p><b>了解我们的服务　↗</b></section><section class="artifact-site-section"><small>OUR SERVICES / 服务领域</small><h4>面向未来的综合解决方案</h4><div class="artifact-site-grid"><article><span>01 /</span><h4>战略咨询</h4><p>从洞察到落地，明确增长方向。</p></article><article><span>02 /</span><h4>数字化转型</h4><p>让技术成为业务的核心竞争力。</p></article><article><span>03 /</span><h4>运营赋能</h4><p>以高效协同推动组织持续进化。</p></article></div></section><section class="artifact-site-proof"><strong>18 年</strong><strong>500+ 客户</strong><strong>30+ 行业</strong></section><section class="artifact-site-quote">“专业可靠的团队，让复杂挑战变成清晰可执行的路径。”<small>— 合作客户评价</small></section>`,
        shop: `<header class="artifact-pop-nav"><strong>POP! MART</strong><span>新鲜上架　 /　 街头服饰　 /　 艺术玩物</span><b>购物袋 (2)</b></header><section class="artifact-pop-hero"><small>NEW DROP!　 ✳　 2026 EDITION</small><h3>大胆一点，<br>好玩一点！</h3><p>穿上灵感，逛进色彩的世界。</p><b>立即开逛 ↗</b><span class="artifact-pop-sticker">WOW!</span></section><section class="artifact-pop-products"><h4>本周超人气 <span>✷ HAND PICKED</span></h4><div class="artifact-pop-grid"><article><div>✳</div><strong>涂鸦撞色 T 恤</strong><span>¥ 199</span></article><article><div>★</div><strong>复古波普帽</strong><span>¥ 129</span></article><article><div>✦</div><strong>画框帆布袋</strong><span>¥ 89</span></article></div></section>`,
        commerce: `<header class="artifact-admin-nav"><strong>✦　云选 · 运营中心</strong><span>总览　订单　商品　营销　数据分析</span><b>运营管理员　◉</b></header><div class="artifact-admin-layout"><aside><b>工作台</b><span>▦　数据总览</span><span>▤　订单处理</span><span>▧　商品管理</span><span>◫　营销中心</span><span>◷　客户管理</span></aside><main><small>工作台 / 数据总览</small><h3>运营总览 <span>近 7 天　⌄</span></h3><div class="artifact-admin-metrics"><article>成交金额<strong>¥ 328,490</strong><small>↗ 18.6%</small></article><article>待处理订单<strong>128</strong><small>今日新增 34</small></article><article>访客数<strong>25,680</strong><small>↗ 12.3%</small></article></div><div class="artifact-admin-panels"><section><h4>交易趋势　<small>渠道 ⌄　地区 ⌄</small></h4><div class="artifact-admin-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></section><section><h4>订单处理　<small>查看全部 ↗</small></h4><p>待付款　<span>36 单</span></p><p>待发货　<span>58 单</span></p><p>售后处理中　<span>12 单</span></p></section></div><section class="artifact-admin-products"><h4>商品管理　<small>拖拽调整排序　↕</small></h4><p>⠿　春季新品系列　<span>在售 · 1,204 件</span></p></section></main></div>`,
        community: `<div class="artifact-social-layout"><aside><strong>✳　热议</strong><span>⌂　首页</span><span>#　发现</span><span>♧　关注</span><span>✉　消息</span><b>＋ 发布动态</b></aside><main><header><strong>热门话题</strong><span>为你推荐　 /　 关注动态</span></header><div class="artifact-social-compose">分享你的新鲜事…… <b>发布 ↗</b></div><article><small>●　城市观察家　·　2 小时前</small><h4># 周末去哪里玩 #</h4><p>收集城市里值得一逛的小店和展览。你最想推荐哪一处？</p><footer>♡ 1.2k　↪ 268　◉ 83</footer></article><article><small>●　设计灵感站　·　4 小时前</small><h4># 今日灵感 #</h4><p>来分享一个最近让你眼前一亮的设计细节。</p><footer>♡ 896　↪ 154　◉ 47</footer></article></main><aside class="artifact-social-trending"><strong>正在热议</strong><p><b>01</b>　城市生活新提案 <small>248万讨论</small></p><p><b>02</b>　我的周末片单 <small>167万讨论</small></p><p><b>03</b>　创作者日常 <small>86万讨论</small></p></aside></div>`,
      };
      return `<div class="case-artifact case-artifact-web artifact-website artifact-website-${item.theme}"><div class="artifact-web-scroll" tabindex="0" aria-label="滚动查看网页预览">${websitePreviews[item.theme]}</div></div>`;
    }
    if (item.kind === 'web') {
      const festival = /美食节/.test(item.title);
      return `<div class="case-artifact case-artifact-web"><div class="artifact-web-scroll" tabindex="0" aria-label="滚动查看网页预览"><div class="artifact-web-header"><strong>${festival ? '城市美食节' : '餐饮消费观察'} <span>2026</span></strong><span>首页　 ${festival ? '活动日程　 合作商家' : '行业趋势　 品类洞察'}</span></div><div class="artifact-web-layout"><aside><b>${festival ? '活动导航' : '市场洞察'}</b><span class="selected">${festival ? '本周精选' : '消费概览'}</span><span>${festival ? '主题餐厅' : '热门品类'}</span><span>${festival ? '活动日程' : '价格带'}</span><span>${festival ? '合作商家' : '区域机会'}</span><b>更多内容</b><span>数据与说明</span></aside><main><span class="artifact-web-crumb">${festival ? '城市活动 / 餐饮生活' : '市场行业 / 餐饮消费'}</span><h3>${title}</h3><p>${festival ? '发现街区好味道，逛一场属于城市的美食节。' : '从价格带、品类与消费场景出发，观察本地餐饮的新变化。'}</p><h4>${festival ? '本周活动亮点' : '品类热度观察'}</h4><div class="artifact-web-demo"><span class="primary">${festival ? '查看活动日程' : '现制饮品 ↑ 18%'}</span><span>${festival ? '街区主题餐厅' : '快餐简餐 ↑ 12%'}</span></div><h4>${festival ? '逛吃路线' : '价格带变化'}</h4><p>${festival ? '从午间简餐到夜间小食，按街区和时间发现适合自己的餐饮活动。' : '高性价比套餐与特色单品同步增长，工作日午餐和周末聚餐呈现不同选择。'}</p><div class="artifact-web-demo muted"><span>${festival ? '午市 · 主题套餐' : '20–40 元 · 日常简餐'}</span><span>${festival ? '晚市 · 街区夜食' : '60–100 元 · 聚会餐饮'}</span></div><h4>${festival ? '合作商家' : '区域机会'}</h4><table><tr><th>城市</th><th>${festival ? '特色主题' : '热门场景'}</th><th>关注度</th></tr><tr><td>北京</td><td>${festival ? '胡同小馆' : '工作日午餐'}</td><td>较高</td></tr><tr><td>上海</td><td>${festival ? '创意融合菜' : '周末聚餐'}</td><td>上升</td></tr><tr><td>广州</td><td>${festival ? '岭南风味' : '下午茶'}</td><td>稳定</td></tr></table><h4>说明</h4><p>本页为交互示例，图表和数值均为演示数据，不代表真实市场结论。</p></main></div></div></div>`;
    }
    if (item.kind === 'visual') {
      const cover = caseCover(item);
      if (cover) return `<div class="case-artifact case-artifact-cover">${cover}</div>`;
      const festival = /美食节/.test(item.title);
      return `<div class="case-artifact case-artifact-visual"><div class="artifact-poster"><div class="artifact-poster-top"><span>${festival ? 'CITY FOOD FESTIVAL' : 'SEASONAL MENU'}</span><span>2026 / AUTUMN</span></div><div class="artifact-poster-orbit"><span></span></div><div class="artifact-poster-copy"><small>${festival ? '一城好味 · 限时开席' : '餐饮品牌秋季企划'}</small><h3>${festival ? '把城市，<br>吃个遍。' : '秋天的第一口<br>好味道。'}</h3><p>${festival ? '探索街区餐厅与城市限定菜单' : '当季新品 · 现在尝鲜'}</p><strong>${festival ? '查看活动 ↗' : '了解新品 ↗'}</strong></div><div class="artifact-poster-bottom">${festival ? 'TASTE THE CITY' : 'TASTE THE SEASON'} <span>01 — 04</span></div></div></div>`;
    }
    if (item.kind === 'deck') {
      const pptExamples = {
        finance: { eyebrow: 'FINANCIAL REVIEW / 01', subtitle: '从营收结构到增长质量', insight: '用图表读懂业绩', measures: ['营收趋势', '业务结构', '增长动因'], next: '值得关注的三个问题', steps: ['核心业务表现', '区域与渠道变化', '风险与后续展望'] },
        summary: { eyebrow: 'QUARTERLY REVIEW / 02', subtitle: '回顾成果，明确下一步', insight: '季度工作一览', measures: ['业绩回顾', '关键亮点', '改进空间'], next: '下季度行动计划', steps: ['聚焦重点目标', '补齐协作短板', '按阶段复盘成效'] },
        launch: { eyebrow: 'PRODUCT LAUNCH / 03', subtitle: '让下一次体验，领先一步', insight: '从痛点到产品亮点', measures: ['用户痛点', '产品亮点', '现场演示'], next: '发布与发售信息', steps: ['产品正式亮相', '体验与演示', '发售安排'] },
        onboarding: { eyebrow: 'WELCOME ABOARD / 04', subtitle: '从第一天，走进新的团队', insight: '入职学习地图', measures: ['团队文化', '基本制度', '协作流程'], next: '快速开启你的旅程', steps: ['认识团队与文化', '熟悉工作制度', '掌握日常流程'] },
      };
      const example = pptExamples[item.theme];
      if (example) {
        const slides = [
          `<div class="artifact-ppt-cover"><small>${example.eyebrow}</small><div class="artifact-ppt-cover-body"><span>CATPAW / PRESENTATION</span><h3>${title}</h3><p>${example.subtitle}</p></div><div class="artifact-ppt-cover-graphic" aria-hidden="true"><i></i><i></i><i></i></div><footer>演示示例 <span>01 / 03</span></footer></div>`,
          `<div class="artifact-ppt-detail"><small>${example.eyebrow}</small><h3>${example.insight}</h3><div class="artifact-ppt-visual"><div class="artifact-ppt-chart" aria-label="示意图表"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="artifact-ppt-metrics">${example.measures.map((label, index) => `<div><b>0${index + 1}</b><strong>${label}</strong><span>重点内容</span></div>`).join('')}</div></div><footer>结构示意 · 非实际数据 <span>02 / 03</span></footer></div>`,
          `<div class="artifact-ppt-detail artifact-ppt-outro"><small>${example.eyebrow}</small><h3>${example.next}</h3><div class="artifact-ppt-steps">${example.steps.map((step, index) => `<div><span>0${index + 1}</span><strong>${step}</strong><i aria-hidden="true"></i></div>`).join('')}</div><footer>演示示例 <span>03 / 03</span></footer></div>`,
        ];
        return `<div class="case-artifact case-artifact-deck artifact-ppt-${item.theme}"><div class="artifact-deck-pages"${thumbnail ? '' : ' tabindex="0" aria-label="滚动查看幻灯片"'}>${(thumbnail ? slides.slice(0, 1) : slides).map(slide => `<div class="artifact-slide">${slide}</div>`).join('')}</div></div>`;
      }
      const isDelivery = /配送/.test(item.title);
      const isMarket = /市场|饮品|拓展/.test(item.title);
      const metrics = isDelivery ? [['配送订单', '+18%'], ['准时送达', '96%'], ['超时占比', '4%']]
        : isMarket ? [['品类关注', '+18%'], ['新客占比', '34%'], ['复购意向', '42%']]
          : [['营收达成', '108%'], ['订单增长', '+18%'], ['复购提升', '+12%']];
      const actions = isDelivery ? ['优化高峰时段站点排班', '对异常订单做原因归类', '按城市复盘配送时效']
        : isMarket ? ['筛选值得验证的价格带', '走访重点城市和消费场景', '小范围测试新品与渠道组合']
          : ['优化高峰时段门店协同', '关注单店营收与成本变化', '跟踪客群反馈与复购变化'];
      const slides = [
        `<div class="artifact-slide-cover"><small>CATPAW / BUSINESS REVIEW</small><h3>${title}</h3><p>洞察趋势 · 识别机会 · 推动行动</p><span>2026 · 业务分析示例</span></div>`,
        `<div class="artifact-slide-analysis"><small>01 / KEY METRICS</small><h3>${isDelivery ? '配送高峰表现' : isMarket ? '市场趋势一览' : '门店经营表现'}</h3><div>${metrics.map(([label, value]) => `<span>${label}<strong>${value}</strong></span>`).join('')}</div><p>示例数据：对比不同区域与时段，识别重点业务机会。</p></div>`,
        `<div class="artifact-slide-plan"><small>02 / NEXT STEPS</small><h3>下一阶段行动</h3><p>${isDelivery ? '围绕物流履约持续改善' : isMarket ? '从市场观察走向小范围验证' : '围绕餐饮经营持续改善'}</p><ol>${actions.map(action => `<li>${action}</li>`).join('')}</ol></div>`,
      ];
      return `<div class="case-artifact case-artifact-deck"><div class="artifact-deck-pages"${thumbnail ? '' : ' tabindex="0" aria-label="滚动查看幻灯片"'}>${(thumbnail ? slides.slice(0, 1) : slides).map(slide => `<div class="artifact-slide">${slide}</div>`).join('')}</div></div>`;
    }
    if (item.kind === 'code') {
      return `<div class="case-artifact case-artifact-code"><div class="artifact-code-body"><div class="artifact-code-tree">▾ analytics<br>　▸ orders<br>　▸ reports<br>　<span>analyze.py</span></div><pre><code><span># ${title}</span>\nfrom collections import defaultdict\n\ndef analyze(orders):\n    by_station = defaultdict(list)\n    for order in orders:\n        key = order["station_id"]\n        by_station[key].append(order)\n\n    return {station: {\n        "orders": len(items),\n        "late_rate": sum(\n            item["is_late"] for item in items\n        ) / len(items),\n    } for station, items in by_station.items()}\n\n<span># 示例结构：实际分析需校验数据口径</span></code></pre></div></div>`;
    }
    const isPromo = /推文|推广/.test(item.title);
    const isLogistics = /配送|物流|签收/.test(item.title);
    const isArchive = /资料|归档/.test(item.title);
    return `<div class="case-artifact case-artifact-document"><div class="artifact-document-scroll" tabindex="0" aria-label="滚动查看文档预览"><article class="artifact-page"><div class="artifact-page-meta">${isPromo ? '餐饮品牌 / 推广内容' : isArchive ? '业务资料 / 归档目录' : isLogistics ? '物流服务 / 案例文档' : '市场行业 / 分析报告'}</div><h3>${title}</h3><p class="artifact-page-lead">${isPromo ? '从城市餐桌出发，发现值得尝试的好味道。' : isArchive ? '按城市、日期和业务环节归类材料，让信息更易查找。' : isLogistics ? '聚焦履约体验与站点协同，梳理可执行的改善路径。' : '从消费场景与品类变化出发，梳理市场信号与行动建议。'}</p><div class="artifact-page-rule"></div><h4>${isPromo ? '一、活动亮点' : isArchive ? '一、资料范围' : '一、背景与研究范围'}</h4><p>${isPromo ? '汇聚城市里的特色餐厅与当季菜单，在不同街区发现适合聚会、工作餐和周末休闲的餐饮选择。' : isArchive ? '汇总门店巡检、经营会议或市场调研的材料，核对版本、来源与时间，形成统一目录。' : isLogistics ? '围绕配送时效、运力供需与异常订单，按城市和时段梳理问题，明确关键指标口径。' : '围绕餐饮消费市场，观察价格带、热门品类与到店场景的变化，明确分析范围与数据口径。'}</p><h4>${isPromo ? '二、参与方式' : isArchive ? '二、归档清单' : '二、关键发现'}</h4><ol><li>${isPromo ? '选择感兴趣的街区与餐饮主题。' : isArchive ? '按城市与业务环节整理原始文件。' : '汇总可用数据与资料，校验来源和统计口径。'}</li><li>${isPromo ? '浏览参与商家、活动时段与菜单信息。' : isArchive ? '标记重复版本与缺失的附件。' : '识别高频变化、区域差异及其影响范围。'}</li><li>${isPromo ? '查看活动规则并按页面提示参与。' : isArchive ? '建立可检索目录和待补齐清单。' : '区分事实与推测，提出分阶段行动建议。'}</li></ol><div class="artifact-page-note">说明：这是页面示例，文中的趋势与数值需以实际调研数据为准。</div><h4>三、下一步建议</h4><p><strong>聚焦高价值场景</strong><br>按城市与消费时段筛选重点机会，结合真实反馈验证判断。</p><p><strong>建立复盘机制</strong><br>持续跟踪用户体验、订单变化与执行结果，定期调整策略。</p><div class="artifact-page-footer">CATPAW · 内容示例 <span>01 / 01</span></div></article></div></div>`;
  }

  /* 保留原场景案例池作为默认内容来源；未选择 Prompt 分类时展示不同类型的案例。
     prompt 会在详情弹窗中完整展示，并可通过「做同款」直接带回输入框。 */
  function caseData() {
   return {
    office: [
      { kind: 'dashboard', type: '物流数据看板', title: '同城配送履约异常看板', prompt: '汇总本月各配送站点的订单、准时率和超时原因，按城市、时段与异常等级制作明细看板，突出需要优先处理的站点。' },
      { kind: 'article', type: '分析报告', title: '餐饮趋势报告', prompt: '整理近期餐饮消费市场资料，分析价格带、品类和消费场景的变化，注明数据来源并给出餐饮品牌可执行的建议。' },
      { kind: 'deck', type: 'PPT 制作', title: '餐饮 Q1 经营复盘', prompt: '根据第一季度连锁餐饮经营数据制作管理层复盘，包含门店表现、营收与客单价变化、成本问题和下一季度行动计划。' },
      { kind: 'article', type: '用户洞察报告', title: '外卖用户反馈洞察报告', prompt: '整理近期外卖用户关于配送时效、餐品品质与售后的反馈，归纳高频问题并给出按影响程度排序的改进建议。' },
    ],
    dev: [
      { kind: 'web', type: '网页', title: '餐饮趋势洞察', prompt: '制作可滚动的餐饮消费趋势网页，呈现品类热度、价格带、消费场景与区域机会，并标明示例数据口径。' },
      { kind: 'code', type: '数据处理脚本', title: '配送异常订单归因脚本', prompt: '编写处理配送订单明细的脚本，按站点、时段与异常类型归因超时订单，输出可复核的汇总结果。' },
      { kind: 'dashboard', type: '物流监控看板', title: '即时配送站点健康度看板', prompt: '制作即时配送站点健康度看板，展示订单量、准时率、运力缺口和异常趋势，并支持按城市及时间筛选。' },
      { kind: 'code', type: '分析方案', title: '餐饮订单高峰预测方案', prompt: '分析餐饮订单高峰期的历史数据，给出节假日特征、需求预测、误差监测和运力调度的实现方案。' },
    ],
    design: [
      { kind: 'visual', type: '视觉设计', title: '城市美食节主视觉', prompt: '为城市美食节设计活动主视觉，突出本地餐饮特色与限时活动信息，适配横版活动页面。' },
      { kind: 'deck', type: 'PPT 制作', title: '餐饮品牌市场拓展提案', prompt: '制作餐饮品牌进入新城市的市场提案，梳理目标客群、竞品格局、品牌定位和渠道策略。' },
      { kind: 'web', type: '活动网页', title: '城市美食节活动页面', prompt: '设计可滚动的城市美食节活动网页，展示主题餐厅、活动日程、报名入口和合作商家信息。' },
      { kind: 'visual', type: '品牌视觉', title: '餐饮品牌秋季上新视觉', prompt: '为餐饮品牌设计秋季新品推广视觉，突出产品特色、季节氛围和清晰的购买行动入口。' },
    ],
   };
  }

  function visibleCaseData(scope) {
    const category = selectedPromptCategory && promptCategoryData()[selectedPromptCategory];
    if (category) return category.cases;
    const cases = caseData();
    return cases[scope] || [
      promptCategoryData().develop.cases[2],
      promptCategoryData().analyze.cases[0],
      promptCategoryData().create.cases[0],
      promptCategoryData().research.cases[0],
    ];
  }

  function caseCover(item) {
    const covers = {
      '企业咨询服务官网': ['corporate', '企业咨询服务官网', 'ink'],
      '潮流服饰商店': ['shop', '潮流服饰商店', 'ink'],
      '训练计划与打卡': ['fitness', '训练计划与打卡'],
      '古籍阅读与摘记': ['reading', '古籍阅读与摘记', 'ink'],
      '同城配送履约异常看板': ['dispatch', '履约监测'],
      '即时配送站点健康度看板': ['stations', '站点监测'],
      '餐饮趋势报告': ['trends', '餐饮观察'],
      '外卖用户反馈洞察报告': ['feedback', '用户反馈'],
      '城市美食节主视觉': ['festival', '城市<br>美食节', 'festival'],
      '餐饮品牌秋季上新视觉': ['autumn', '秋日新味', 'autumn'],
      '季度工作总结汇报': ['summary', '季度回顾', 'ink'],
      '餐饮品牌市场拓展提案': ['expansion', '城市拓展', 'shade'],
      '餐饮订单高峰预测方案': ['forecast', '高峰预测'],
    };
    const entry = covers[item.title];
    if (!entry) return '';
    const [key, label, tone] = entry;
    const src = window.CatPawCasePosters?.[key] || `assets/case-covers/${key}.jpg`;
    return `<span class="artifact-case-cover${tone ? ' ' + tone : ''}"><img src="${src}" alt=""><b>${label}</b></span>`;
  }

  function renderCaseThumbnail(item) {
    const cover = caseCover(item);
    if (item.kind === 'visual' && cover) return `<span class="cthumb" aria-hidden="true">${cover}</span>`;
    const kind = ['web', 'app', 'deck', 'article', 'dashboard', 'code', 'visual'].includes(item.kind) ? item.kind : 'article';
    let preview = caseArtifact(item, true);
    if (cover && kind === 'article') {
      const feedback = item.title === '外卖用户反馈洞察报告';
      preview = `<div class="case-artifact case-artifact-document"><article class="artifact-page"><div class="artifact-page-meta">${esc(item.type)}</div><h3>${esc(item.title)}</h3><div class="artifact-page-rule"></div><h4>${feedback ? '反馈主题' : '观察维度'}</h4><p>${feedback ? '配送时效、餐品品质与售后体验' : '消费场景、品类变化与价格带'}</p><div class="artifact-report-figure">${cover}</div></article></div>`;
    }
    if (cover && kind === 'deck') {
      preview = `<div class="case-artifact case-artifact-deck"><div class="artifact-deck-pages"><div class="artifact-slide">${cover}</div></div></div>`;
    }
    if (cover && kind === 'web') {
      preview = `<div class="case-artifact"><div class="artifact-browser-hero">${cover}</div></div>`;
    }
    if (cover && kind === 'app') {
      preview = `<div class="case-artifact case-artifact-app"><div class="artifact-app-phone"><div class="artifact-phone-hero">${cover}</div></div></div>`;
    }
    return `<span class="cthumb"><span class="case-mockup case-mockup-${kind}" aria-hidden="true"><span class="case-mockup-object">${preview}</span></span></span>`;
  }

  function renderCases(scope) {
    const casesEl = document.getElementById('cases');
    if (!casesEl) return;
    const iconByKind = {
      dashboard: 'excel', article: 'doc', deck: 'ppt',
      web: 'html', app: 'html', code: 'html', visual: 'image',
    };
    const list = visibleCaseData(scope);
    casesEl.innerHTML =
      `<div class="cases-row">` +
      list.map((c, i) =>
        `<button class="case" data-case-index="${i}" aria-label="查看案例：${c.title}"` +
        // 错峰入场：与导航项的场景切换动画同一手法
        ` style="animation-delay:${i * 70}ms">` +
        renderCaseThumbnail(c) +
        `<span class="cmeta">` +
        `<span class="ctype"><img src="assets/artifact-${iconByKind[c.kind] || 'doc'}.svg" alt="" aria-hidden="true">${c.type}</span>` +
        `<span class="ctitle">${c.title}</span>` +
        `</span>` +
        `</button>`
      ).join('') +
      `</div>`;
    casesEl.querySelectorAll('.cthumb').forEach(frame => {
      frame.style.setProperty('--artifact-scale', frame.clientWidth / 460);
      caseThumbResizeObserver?.observe(frame);
    });
  }

  caseThumbResizeObserver = new ResizeObserver(entries => {
    entries.forEach(({ target }) => {
      target.style.setProperty('--artifact-scale', target.clientWidth / 460);
    });
  });
  document.querySelectorAll('#cases .cthumb').forEach(frame => caseThumbResizeObserver.observe(frame));

  /* ---------- 5.5 右上角摘要浮窗与工具抽屉 ---------- */
  const content = document.getElementById('content');
  const workbench = document.getElementById('workbench');
  const conversationPage = document.getElementById('conversationPage');
  const outputToggle = document.getElementById('toggleOutputs');
  const scheduledPanelToggle = document.getElementById('toggleScheduledPanel');
  const summaryToggleSlot = document.querySelector('.summary-toggle-slot');
  const summaryPopover = document.getElementById('summaryPopover');
  const summaryArtifactsSection = document.getElementById('summaryArtifactsSection');
  const wbToggle = document.getElementById('toggleWorkbench');
  const wbExpandToggle = document.getElementById('toggleWorkbenchExpand');
  const fileTreeToggle = document.getElementById('toggleFileTree');
  const wbPanes = Array.from(workbench.querySelectorAll('.wb-pane'));
  const workbenchLanding = document.getElementById('workbenchLanding');
  const workbenchLandingRecentToggle = document.getElementById('workbenchLandingRecentToggle');
  const conversationPageHome = conversationPage.parentNode;
  const conversationPageNextSibling = conversationPage.nextSibling;
  const workspaceTabs = document.getElementById('workspaceTabs');
  const workspaceCreate = document.getElementById('workspaceCreate');
  const workspaceAdd = document.getElementById('workspaceAdd');
  const workspaceCreateMenu = document.getElementById('workspaceCreateMenu');
  const urlInput = document.getElementById('urlInput');
  const toolFileTree = document.getElementById('toolFileTree');
  const toolTreeSearch = document.getElementById('toolTreeSearch');
  const toolTreeSearchClear = document.getElementById('toolTreeSearchClear');
  const toolFileModeToggle = document.getElementById('toolFileModeToggle');
  const toolFileShare = document.getElementById('toolFileShare');
const toolFileEditSave = document.getElementById('toolFileEditSave');
const toolFileEditDiscard = document.getElementById('toolFileEditDiscard');
const fileCloseOverlay = document.getElementById('fileCloseOverlay');
const fileCloseDescription = document.getElementById('fileCloseDescription');
const fileCloseCancel = document.getElementById('fileCloseCancel');
const fileCloseDiscard = document.getElementById('fileCloseDiscard');
const fileCloseSave = document.getElementById('fileCloseSave');
  const toolFilePreviewTitle = document.getElementById('toolFilePreviewTitle');
  const toolFilePreviewBody = document.getElementById('toolFilePreviewBody');
  const toolFilePptActions = document.getElementById('toolFilePptActions');
  const toolFileHtmlCrop = document.getElementById('toolFileHtmlCrop');
  const toolFilePptCrop = document.getElementById('toolFilePptCrop');
  const toolFileWordActions = document.getElementById('toolFileWordActions');
  const toolFileWordComment = document.getElementById('toolFileWordComment');
const fileActions = document.getElementById('fileActions');
const fileActionsTrigger = document.getElementById('fileActionsTrigger');
const fileActionsMenu = document.getElementById('fileActionsMenu');
const fileDetailsDialog = document.getElementById('fileDetailsDialog');
const fileDetailsTitle = document.getElementById('fileDetailsTitle');
const fileDetailsContent = document.getElementById('fileDetailsContent');
  const fullscreenChat = document.getElementById('fullscreenChat');
  const fullscreenChatInput = document.getElementById('fullscreenChatInput');
  const fullscreenSiteInput = document.getElementById('fullscreenSiteInput');
  const fullscreenChatSend = document.getElementById('fullscreenChatSend');
  const fullscreenChatAttach = document.getElementById('fullscreenChatAttach');
  const fullscreenSiteSelections = document.getElementById('fullscreenSiteSelections');
  const siteSelectionSlots = new Map();
  let activeAddTrigger = null;
  const fullscreenAnnotationCount = document.getElementById('fullscreenAnnotationCount');
  const fullscreenAnnotationCountLabel = document.getElementById('fullscreenAnnotationCountLabel');
  const annotationCountWrap = fullscreenAnnotationCount.parentElement;
  const annotationSummary = annotationCountWrap.parentElement;
  let annotationDraftOwner = null;
  const annotationDetails = document.getElementById('fullscreenAnnotationDetails');
  let composerAnnotations = [];
  let annotationDetailsMarkup = '';
  let fullscreenComposerOwner = null;
  const artifactShareDialog = document.getElementById('artifactShareDialog');
  const toolFolderPicker = document.getElementById('toolFolderPicker');
  const toolFolderBtn = document.getElementById('toolFolderBtn');
  const toolFolderName = document.getElementById('toolFolderName');
  const toolFolderMenu = document.getElementById('toolFolderMenu');

  const CONVERSATION_TAB_ID = 'conversation';
  const siteConversationTasks = new Map();
  const websiteTabIcon = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-2.5 2.5-3.8 5.5-3.8 9s1.3 6.5 3.8 9c2.5-2.5 3.8-5.5 3.8-9S14.5 5.5 12 3Z"/>';
  const WORKSPACE_META = {
    nocode: { title: '编辑网站', icon: websiteTabIcon },
    subagent: { title: '子智能体', icon: '<g transform="scale(1.5)"><path d="M8 5.33333V2.66667H5.33333" stroke-width="1.12" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M4 5.33333H12C12.7364 5.33333 13.3333 5.93029 13.3333 6.66667V12C13.3333 12.7364 12.7364 13.3333 12 13.3333H4C3.26362 13.3333 2.66667 12.7364 2.66667 12V6.66667C2.66667 5.93029 3.26362 5.33333 4 5.33333Z" stroke-width="1.12" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M1.33333 9.33333H2.66667" stroke-width="1.12" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M13.3333 9.33333H14.6667" stroke-width="1.12" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M10 8.66667V10" stroke-width="1.12" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M6 8.66667V10" stroke-width="1.12" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/></g>' },
    conversation: {
      title: '对话',
      icon: '<path d="M12 3C7 3 3 6.8 3 11.5c0 1.5.42 2.92 1.15 4.15L3.57 19q-.27 1.55 1.16 1.13l3.97-.71c1.04.38 2.15.58 3.3.58 5 0 9-3.8 9-8.5S17 3 12 3Z"/>',
    },
    files: {
      title: '文件夹',
      icon: '<g transform="scale(1.3333)" style="stroke-width:1.125"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938"/></g>',
    },
    file: {
      title: '打开文件',
      icon: '<path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/><path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/>',
    },
    browser: {
      title: '新标签页',
      icon: websiteTabIcon,
    },
    terminal: {
      title: '终端',
      icon: '<path d="M6.96967 7.46967C7.26256 7.17678 7.73744 7.17678 8.03033 7.46967L12.0303 11.4697C12.3232 11.7626 12.3232 12.2374 12.0303 12.5303L8.03033 16.5303C7.73744 16.8232 7.26256 16.8232 6.96967 16.5303C6.67678 16.2374 6.67678 15.7626 6.96967 15.4697L10.4393 12L6.96967 8.53033C6.67678 8.23744 6.67678 7.76256 6.96967 7.46967Z" fill="currentColor" stroke="none"/><path d="M11.5 15.25C11.0858 15.25 10.75 15.5858 10.75 16C10.75 16.4142 11.0858 16.75 11.5 16.75H16.5C16.9142 16.75 17.25 16.4142 17.25 16C17.25 15.5858 16.9142 15.25 16.5 15.25H11.5Z" fill="currentColor" stroke="none"/><path d="M8.367 1.25H15.633C16.7251 1.24999 17.5906 1.24999 18.2883 1.30699C19.0017 1.36527 19.6053 1.48688 20.1565 1.76772C21.0502 2.22312 21.7769 2.94978 22.2323 3.84355C22.5131 4.39472 22.6347 4.99834 22.693 5.71173C22.75 6.40935 22.75 7.27484 22.75 8.36698V15.633C22.75 16.7252 22.75 17.5906 22.693 18.2883C22.6347 19.0017 22.5131 19.6053 22.2323 20.1565C21.7769 21.0502 21.0502 21.7769 20.1565 22.2323C19.6053 22.5131 19.0017 22.6347 18.2883 22.693C17.5906 22.75 16.7252 22.75 15.633 22.75H8.36698C7.27484 22.75 6.40935 22.75 5.71173 22.693C4.99834 22.6347 4.39472 22.5131 3.84355 22.2323C2.94978 21.7769 2.22312 21.0502 1.76772 20.1565C1.48688 19.6053 1.36527 19.0017 1.30699 18.2883C1.24999 17.5906 1.24999 16.7252 1.25 15.633V8.367C1.24999 7.27486 1.24999 6.40935 1.30699 5.71173C1.36527 4.99834 1.48688 4.39472 1.76772 3.84355C2.22312 2.94978 2.94978 2.22312 3.84355 1.76772C4.39472 1.48688 4.99834 1.36527 5.71173 1.30699C6.40935 1.24999 7.27486 1.24999 8.367 1.25ZM5.83388 2.80201C5.21325 2.85271 4.829 2.94909 4.52453 3.10423C3.913 3.41582 3.41582 3.913 3.10423 4.52453C2.94909 4.829 2.85271 5.21325 2.80201 5.83388C2.75058 6.46327 2.75 7.26752 2.75 8.4V15.6C2.75 16.7325 2.75058 17.5367 2.80201 18.1661C2.85271 18.7867 2.94909 19.171 3.10423 19.4755C3.41582 20.087 3.913 20.5842 4.52453 20.8958C4.829 21.0509 5.21325 21.1473 5.83388 21.198C6.46327 21.2494 7.26752 21.25 8.4 21.25H15.6C16.7325 21.25 17.5367 21.2494 18.1661 21.198C18.7867 21.1473 19.171 21.0509 19.4755 20.8958C20.087 20.5842 20.5842 20.087 20.8958 19.4755C21.0509 19.171 21.1473 18.7867 21.198 18.1661C21.2494 17.5367 21.25 16.7325 21.25 15.6V8.4C21.25 7.26752 21.2494 6.46327 21.198 5.83388C21.1473 5.21325 21.0509 4.829 20.8958 4.52453C20.5842 3.913 20.087 3.41582 19.4755 3.10423C19.171 2.94909 18.7867 2.85271 18.1661 2.80201C17.5367 2.75058 16.7325 2.75 15.6 2.75H8.4C7.26752 2.75 6.46327 2.75058 5.83388 2.80201Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/>',
    },
  };
  const WORKSPACE_CLOSE = '<svg viewBox="0 0 24 24" class="ic"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg>';
  const defaultTerminalMarkup = workbench.querySelector('[data-pane="terminal"] .term').innerHTML;
  let workspaceSeq = 0;
  let openWorkspaces = [{
    id: 'file-default',
    kind: 'file',
    implicit: true,
    title: '打开文件',
    node: null,
    chain: [],
    path: null,
    previewMode: 'source',
  }];
  let activeWorkspace = 'file-default';
  // 文件目录树由独立入口打开；工具面板默认只显示当前工作区。
  let fileTreeVisible = false;

  function syncFileTreeToggle() {
    const active = content.classList.contains('wb-open') &&
      !content.classList.contains('wb-auto-collapsed') &&
      (rightPanel === 'tree' || ((rightPanel === 'tools' || rightPanel === 'landing') && fileTreeVisible));
    const label = active ? '收起文件目录树' : '显示文件目录树';
    fileTreeToggle.setAttribute('aria-pressed', String(active));
    fileTreeToggle.dataset.tooltip = label;
    fileTreeToggle.setAttribute('aria-label', label);
  }

  function saveActiveWorkspaceState() {
    const item = openWorkspaces.find((workspace) => workspace.id === activeWorkspace);
    if (!item) return;
    if (item.kind === 'browser') {
      item.url = urlInput.value;
    }
  }

  let rightPanel = null;
  function syncSiteComposer() {
    if (!siteComposer) return;
    const workspace = openWorkspaces.find(item => item.id === activeWorkspace);
    if (rightPanel === 'tools' && workspace?.kind === 'nocode') {
      if (workspace.site !== siteComposer.item) siteComposer.open(workspace.site);
    } else if (siteComposer.item) {
      artifactSelection?.cancelSite();
      siteComposer.close();
    }
  }
let workbenchExpanded = false;
let fullscreenConversationActive = false;
let openingFileWorkspace = false;

  function siteWorkspaceForSidebar() {
    if (rightPanel !== 'tools' || fullscreenConversationActive) return null;
    return openWorkspaces.find(item => item.id === activeWorkspace && item.kind === 'nocode');
  }

  function sidebarCollapsedForWorkspace() {
    return siteWorkspaceForSidebar()?.sidebarCollapsed ?? projectSidebarCollapsed;
  }

  function webAnnotationOwner(workspace) {
    if (workspace?.kind === 'nocode') return workspace.pane.querySelector('.nocode-editor-screen:not(.is-empty)');
    if (workspace?.node?.preview?.kind === 'html' && workspace.previewMode !== 'source' && workspace.previewMode !== 'history') return workspace.node;
    if (workspace?.node?.preview?.kind === 'ppt') return workspace.node;
    return null;
  }

  let annotationMarkerFrame = 0;
  function syncAnnotationMarkers() {
    if (annotationMarkerFrame) return;
    annotationMarkerFrame = requestAnimationFrame(() => {
      annotationMarkerFrame = 0;
      updateAnnotationMarkers();
    });
  }

  function updateAnnotationMarkers() {
    const workspace = rightPanel === 'tools' && !fullscreenConversationActive &&
      openWorkspaces.find(item => item.id === activeWorkspace);
    let host, title, refs = [];
    if (workspace?.kind === 'nocode' && workspace.site === siteComposer?.item) {
      host = workspace.pane.querySelector('.nocode-editor-screen:not(.is-empty)');
      refs = siteComposer.references;
    } else if (workspace?.kind === 'file' && workspace.node?.preview?.kind === 'html') {
      host = toolFilePreviewBody.querySelector('.reference-html');
      title = toolFilePreviewTitle;
      const drafts = artifactSelection?.entries(taskForArtifact(workspace.chain) || activeConversationTask) || [];
      refs = drafts.filter(ref => ref.kind === 'html-title' || ref.kind === 'html-region');
    } else if (workspace?.kind === 'file' && workspace.node?.preview?.kind === 'ppt') {
      host = toolFilePreviewBody.querySelector('.reference-slide');
      const drafts = artifactSelection?.entries(taskForArtifact(workspace.chain) || activeConversationTask) || [];
      refs = drafts.filter(ref => ref.pptAnnotation && ref.node === workspace.node);
    }
    const editorId = artifactSelection?.updateEditorMarker(refs);
    const entries = refs.map((ref, index) => ({ref, number:index + 1}))
      .filter(({ref}) => ref.id !== editorId && (workspace.kind !== 'file' || ref.node === workspace.node) &&
        (!ref.pptAnnotation || (ref.slideId ? ref.slideId === workspace.node.preview.deck[workspace.referenceSlide || 0]?.id : ref.slide === (workspace.referenceSlide || 0))));
    annotationMarkers.update(host, entries, title);
  }

  function annotationTagContext() {
    if (!artifactSelection || content.hidden) return null;
    const fullscreen = !fullscreenChat.hidden;
    const site = siteComposer?.item;
    if (rightPanel === 'tools' && site && (fullscreen ? !fullscreenSiteInput.hidden : conversationPage.hidden && !content.classList.contains('wb-expanded'))) {
      const cards = document.getElementById(fullscreen ? 'fullscreenSiteReferences' : 'homeSiteReferences');
      return { composer: fullscreen ? fullscreenChat : card, references: siteComposer.references.filter(ref => ref.kind === 'site-region'), cards };
    }
    if (!fullscreen && (conversationPage.hidden || (content.classList.contains('wb-expanded') && !fullscreenConversationActive))) return null;
    const task = fullscreen ? taskForArtifact(currentFileWorkspace()?.chain) || activeConversationTask : activeConversationTask;
    const references = artifactSelection.entries(task).filter(isChatAnnotation);
    const cards = document.getElementById(fullscreen ? 'fullscreenReferences' : 'conversationReferences');
    return { composer: fullscreen ? fullscreenChat : cards.parentElement, references, cards };
  }

  function syncAnnotationTagMount(context) {
    const composer = context?.composer || fullscreenChat;
    const siteLabel = composer === card ? card.querySelector('.nocode-composer-label') : null;
    const parent = siteLabel?.parentElement || composer;
    const owner = context && (composer === fullscreenChat ? fullscreenComposerOwner : composer === card ? siteComposer.item.id : activeConversationTask);
    if (owner !== annotationDraftOwner || annotationSummary.parentElement !== parent) hideAnnotationDetails();
    annotationDraftOwner = owner;
    if (annotationSummary.parentElement === parent) return;
    if (siteLabel) siteLabel.after(annotationSummary);
    else if (composer === fullscreenChat) composer.prepend(annotationSummary);
    else composer.insertBefore(annotationSummary, context.cards);
  }

  function mountFullscreenSiteSelections(visible) {
    if (visible === Boolean(siteSelectionSlots.size)) return;
    if (visible) {
      // Move the real controls so their remove and switch actions always edit the same draft.
      for (const control of card.querySelectorAll('#homeGoalTag, #homeKnowledgeTags, #homeSkillTags, #homeFileCards, .expert-chip, #connectorTray, .composer-goal-summary')) {
        const slot = document.createComment('composer selection');
        control.before(slot);
        siteSelectionSlots.set(control, slot);
        if (control.matches('.expert-chip')) fullscreenChatAttach.after(control);
        else fullscreenSiteSelections.append(control);
      }
    } else {
      for (const [control, slot] of siteSelectionSlots) slot.replaceWith(control);
      siteSelectionSlots.clear();
      syncComposerTags(prompt);
    }
  }

  function syncFullscreenChat() {
    syncAnnotationMarkers();
    const item = openWorkspaces.find((workspace) => workspace.id === activeWorkspace);
    const expanded = rightPanel === 'tools' && content.classList.contains('wb-expanded') && !fullscreenConversationActive;
    const site = expanded && item?.kind === 'nocode' ? item.site : null;
    // A note staged in fullscreen belongs to this same site's composer after a resize.
    if (rightPanel === 'tools' && !content.classList.contains('wb-expanded') && item?.kind === 'nocode' &&
        !conversationPage.hidden && siteComposer?.item?.id === item.site.id && siteComposer.references.length) {
      setConversationOpen(false);
    }
    fullscreenChat.hidden = !(site || (expanded && item?.kind === 'file' && item.node));
    fullscreenChatInput.hidden = Boolean(site);
    fullscreenSiteInput.hidden = !site;
    mountFullscreenSiteSelections(Boolean(site));
    if (site) {
      fullscreenSiteInput.setAttribute('aria-label', '编辑网站：' + site.name);
      fullscreenSiteInput.placeholder = homeGoalTag.hidden ? '针对当前网站提出修改要求' : prompt.placeholder;
      if (fullscreenSiteInput.value !== prompt.value) fullscreenSiteInput.value = prompt.value;
    }
    const label = site ? '添加信息' : '引用当前文件';
    fullscreenChatAttach.title = label;
    fullscreenChatAttach.setAttribute('aria-label', label);
    const owner = fullscreenChat.hidden ? null : site || item.node;
    if (owner !== fullscreenComposerOwner) {
      if (activeAddTrigger === fullscreenChatAttach) closeAddMenu();
      fullscreenComposerOwner = owner;
      hideAnnotationDetails();
      if (owner && !site) artifactSelection?.renderDrafts();
    }
    if (site) {
      fullscreenChatAttach.setAttribute('aria-haspopup', 'menu');
      fullscreenChatAttach.setAttribute('aria-controls', 'composerAddMenu');
      if (!fullscreenChatAttach.hasAttribute('aria-expanded')) fullscreenChatAttach.setAttribute('aria-expanded', 'false');
    } else {
      fullscreenChatAttach.removeAttribute('aria-haspopup');
      fullscreenChatAttach.removeAttribute('aria-controls');
      fullscreenChatAttach.removeAttribute('aria-expanded');
    }
    if (fullscreenChat.hidden) refreshAnnotationTag();
    else refreshFullscreenInput();
  }

  let summaryRestoreFrame = 0;
  function waitForMainRestored() {
    if (content.classList.contains('wb-expanded') || rightPanel !== 'tools') return;
    const mainRight = document.querySelector('.main').getBoundingClientRect().right;
    const triggerRight = summaryToggleSlot.getBoundingClientRect().right;
    if (mainRight >= triggerRight + 15) {
      content.classList.remove('wb-restoring');
      syncSummaryTriggerPosition();
    } else {
      summaryRestoreFrame = requestAnimationFrame(waitForMainRestored);
    }
  }

  function setWorkbenchExpanded(expanded) {
    const canExpand = rightPanel === 'tools' && (openWorkspaces.length > 0 || !conversationPage.hidden);
    const wasExpanded = workbenchExpanded;
    workbenchExpanded = Boolean(expanded && canExpand);
    if (wasExpanded && !workbenchExpanded && content.classList.contains('wb-scheduled-overlay')) {
      content.classList.remove('wb-scheduled-overlay');
      setRightPanel('scheduled');
      return;
    }
    content.classList.toggle('wb-file-active', canExpand);
    syncAdaptiveLayout();
    if (wasExpanded && !workbenchExpanded && !openWorkspaces.length) setRightPanel('landing');
    requestAnimationFrame(syncSummaryTriggerPosition);
    requestAnimationFrame(syncResizeLayout);
  }

  function syncWorkbenchWidth() {
    const item = openWorkspaces.find((workspace) => workspace.id === activeWorkspace);
    content.classList.toggle('wb-file-workspace', rightPanel === 'tools' && ['file', 'browser', 'terminal', 'subagent', 'nocode'].includes(item?.kind) || rightPanel === 'landing' && fileTreeVisible);
    content.classList.toggle('wb-site-editor', rightPanel === 'tools' && item?.kind === 'nocode');
    requestAnimationFrame(syncResizeLayout);
  }

  /* 两级分栏只记录用户设置的像素宽度；布局变化时夹紧，不覆盖原始偏好。 */
  const panelResizer = document.getElementById('panelResizer');
  const treeResizer = document.getElementById('treeResizer');
  let preferredPanelWidths = { file: null, compact: null, landing: null, tree: null };
  let preferredTreeWidth = null;
  let activeResize = null;
  const PANEL_EXPAND_OVERDRAG = 32;

  function panelWidthKey() { return rightPanel === 'tree' || rightPanel === 'scheduled' ? 'tree' : content.classList.contains('wb-file-workspace') ? 'file' : rightPanel === 'landing' ? 'landing' : 'compact'; }
  function desiredPanelWidth(width, sidebarWidth) {
    const root = getComputedStyle(document.documentElement);
    const key = panelWidthKey();
    if (key === 'file' && content.classList.contains('wb-site-editor')) {
      return preferredPanelWidths.file ?? Math.max(360, (width - sidebarWidth) / 2);
    }
    return preferredPanelWidths[key] ?? (key === 'tree' ? parseFloat(root.getPropertyValue('--workbench-tree-only-w'))
      : key === 'landing' ? parseFloat(root.getPropertyValue('--workbench-landing-w'))
      : key === 'file' ? Math.min(parseFloat(root.getPropertyValue('--workbench-folder-w')), (width - sidebarWidth) * .62)
      : parseFloat(root.getPropertyValue('--workbench-w')));
  }
  function panelBounds() {
    const available = content.clientWidth;
    const mainMin = Math.min(320, available);
    const panelMin = Math.min(panelWidthKey() === 'tree' ? 180 : panelWidthKey() === 'file' ? 360 : 300, available - mainMin);
    return { min: panelMin, max: Math.max(panelMin, available - mainMin) };
  }
  function treeBounds(available = workbench.clientWidth) {
    const previewMin = Math.min(240, Math.floor(available * .52));
    const treeMin = Math.min(180, available - previewMin);
    return { min: treeMin, max: Math.max(treeMin, available - previewMin) };
  }
  function clampWidth(value, bounds) { return Math.round(Math.min(bounds.max, Math.max(bounds.min, value))); }

  // 文件预览先收窄到可用宽度；只有连最小宽度都放不下时才临时全屏。
  // 窗口变宽后恢复分栏，不改写用户手动放大和拖拽的偏好。
  function syncAdaptiveLayout() {
    if (!adaptiveLayoutReady) return;
    const collapsed = sidebarCollapsedForWorkspace();
    if (win.classList.contains('collapsed') !== collapsed) renderSidebarCollapsed(collapsed);
    const width = win.clientWidth;
    const mainMin = Math.min(320, width);
    const root = getComputedStyle(document.documentElement);
    const sidebarRailWidth = parseFloat(root.getPropertyValue('--sidebar-rail-w'));
    const sidebarDesired = collapsed ? sidebarRailWidth
      : Math.min(480, preferredSidebarWidth ?? parseFloat(root.getPropertyValue('--sidebar-w')));
    const panelOpen = content.classList.contains('wb-open');
    const panelDesired = panelOpen ? desiredPanelWidth(width, sidebarDesired) : 0;
    const filePanel = rightPanel === 'tools' && (openingFileWorkspace || content.classList.contains('wb-file-workspace'));
    const panelWidthForLayout = Math.min(panelDesired, panelWidthKey() === 'tree' ? 180 : filePanel ? 360 : 300);
    const wasFullPanel = content.classList.contains('wb-expanded');
    const fullPanel = panelOpen && (workbenchExpanded || width - sidebarDesired - panelWidthForLayout < mainMin);
    if (!fullPanel && content.classList.contains('wb-scheduled-overlay')) {
      content.classList.remove('wb-scheduled-overlay');
      queueMicrotask(() => {
        if (rightPanel === 'tools' && !content.classList.contains('wb-expanded')) setRightPanel('scheduled');
      });
    }
    if (fullPanel !== wasFullPanel && workbench.classList.contains('file-split')) keepWorkbenchVisibleDuringTransition();
    content.classList.toggle('wb-expanded', fullPanel);
    if (!fullPanel || rightPanel !== 'tools') fullscreenConversationActive = false;
    content.classList.toggle('wb-conversation-active', fullPanel && fullscreenConversationActive);
    if (fullPanel && rightPanel === 'tools' && !conversationPage.hidden) {
      if (conversationPage.parentNode !== workbench) workbench.append(conversationPage);
    } else if (conversationPage.parentNode !== conversationPageHome) {
      conversationPageHome.insertBefore(conversationPage, conversationPageNextSibling);
    }
    if (fullPanel !== wasFullPanel) {
      requestAnimationFrame(syncSummaryTriggerPosition);
      cancelAnimationFrame(summaryRestoreFrame);
      if (wasFullPanel && !fullPanel && rightPanel === 'tools') {
        content.classList.add('wb-restoring');
        summaryRestoreFrame = requestAnimationFrame(waitForMainRestored);
      } else content.classList.remove('wb-restoring');
      renderWorkspaceTabs();
      syncFullscreenChat();
    }
    const canExpand = rightPanel === 'tools' && (openWorkspaces.length > 0 || !conversationPage.hidden);
    wbExpandToggle.disabled = !canExpand;
    wbExpandToggle.setAttribute('aria-pressed', String(fullPanel));
    wbExpandToggle.title = workbenchExpanded ? '退出全屏工作区' : fullPanel ? '固定全屏工作区' : '放大工作区';
    wbExpandToggle.setAttribute('aria-label', wbExpandToggle.title);
    const availableRight = Math.max(0, width - sidebarDesired - mainMin);
    const rightCandidate = Math.min(panelDesired, availableRight);
    const leftCandidate = Math.min(sidebarDesired, Math.max(0, width - rightCandidate - mainMin));
    const fullscreenSite = fullPanel && content.classList.contains('wb-site-editor') && !fullscreenConversationActive;
    const expandedSidebarWidth = fullscreenSite ? sidebarRailWidth
      : width - sidebarDesired >= (panelWidthKey() === 'file' ? 360 : 300) ? sidebarDesired : 0;
    const leftWidth = fullPanel
      ? expandedSidebarWidth
      : leftCandidate >= 188 ? leftCandidate : 0;
    const rightWidth = fullPanel ? Math.max(0, width - leftWidth) : rightCandidate;
    if (!fullscreenSite && sidebarResizePointer === null && !win.classList.contains('collapsed')) {
      win.style.setProperty('--user-sidebar-w', `${Math.round(leftWidth)}px`);
      sidebarResizer.setAttribute('aria-valuenow', String(Math.round(leftWidth)));
    }
    if (panelOpen && !fullPanel) {
      const previewWidth = activeResize?.kind === 'panel' ? activeResize.previewWidth : null;
      content.style.setProperty('--user-panel-w', `${Math.round(previewWidth ?? rightWidth)}px`);
    } else if (!panelOpen) content.style.removeProperty('--user-panel-w');
    const leftHidden = sidebarResizePointer === null && !win.classList.contains('collapsed') && leftWidth === 0;
    content.classList.remove('wb-auto-collapsed');
    win.classList.toggle('site-rail-only', fullscreenSite);
    win.classList.toggle('sidebar-auto-collapsed', leftHidden);
    workbench.setAttribute('aria-hidden', String(!panelOpen));
    syncFileTreeToggle();
  }

  function syncResizeLayout() {
    syncAdaptiveLayout();
    const mobile = window.matchMedia('(max-width: 860px)').matches;
    const panelActive = content.classList.contains('wb-open') && !content.classList.contains('wb-expanded') && !content.classList.contains('wb-auto-collapsed');
    const bounds = panelBounds();
    const treeActive = content.classList.contains('wb-open') && workbench.classList.contains('file-split') && (rightPanel === 'tools' || rightPanel === 'landing');
    if (treeActive) {
      // 面板打开时用目标宽度计算目录树，不让它随网格过渡从 0 宽逐帧长出来。
      const targetWidth = content.classList.contains('wb-expanded') ? content.clientWidth
        : panelActive && activeResize?.kind !== 'panel'
          ? parseFloat(content.style.getPropertyValue('--user-panel-w'))
          : workbench.clientWidth;
      const treeLimits = treeBounds(targetWidth);
      const fallback = content.classList.contains('wb-expanded') && !mobile
        ? Math.min(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--workbench-folder-w')) * .4, content.clientWidth * .248)
        : targetWidth * .4;
      const treeWidth = clampWidth(preferredTreeWidth ?? fallback, treeLimits);
      workbench.style.setProperty('--user-tree-w', `${treeWidth}px`);
      // 目录树不随外层网格移动；面板到达目标宽度后一次性显示完整内容。
      workbench.classList.toggle('tree-revealed', activeResize?.kind === 'panel' ||
        workbench.clientWidth >= targetWidth - 1);
      treeResizer.setAttribute('aria-valuemin', String(treeLimits.min));
      treeResizer.setAttribute('aria-valuemax', String(treeLimits.max));
      treeResizer.setAttribute('aria-valuenow', String(treeWidth));
    } else {
      workbench.style.removeProperty('--user-tree-w');
      workbench.classList.remove('tree-revealed');
    }
    if (panelActive) {
      const panelWidth = Math.round(workbench.getBoundingClientRect().width);
      panelResizer.setAttribute('aria-valuemin', String(bounds.min));
      panelResizer.setAttribute('aria-valuemax', String(bounds.max));
      panelResizer.setAttribute('aria-valuenow', String(panelWidth));
    }
  }
  function endResize(event) {
    if (!activeResize) return;
    const { element, pointerId, expandOnRelease } = activeResize;
    activeResize = null;
    if (element.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId);
    content.classList.remove('is-resizing');
    workbench.classList.remove('is-resizing');
    document.body.classList.remove('is-resizing-panels');
    if (event?.type === 'pointerup' && expandOnRelease) {
      requestAnimationFrame(() => setWorkbenchExpanded(true));
    } else {
      syncResizeLayout();
    }
  }
  function setupResizer(element, kind) {
    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !content.classList.contains('wb-open') ||
          (kind === 'panel' && (content.classList.contains('wb-expanded') || content.classList.contains('wb-auto-collapsed'))) ||
          (kind === 'tree' && !workbench.classList.contains('file-split'))) return;
      event.preventDefault();
      endResize();
      const item = openWorkspaces.find((workspace) => workspace.id === activeWorkspace);
      const expandReady = kind === 'panel' && item?.kind === 'file' &&
        Math.round(workbench.getBoundingClientRect().width) >= panelBounds().max - 1;
      activeResize = { element, kind, pointerId: event.pointerId, expandReady };
      element.setPointerCapture(event.pointerId);
      content.classList.toggle('is-resizing', kind === 'panel');
      workbench.classList.toggle('is-resizing', kind === 'tree');
      document.body.classList.add('is-resizing-panels');
    });
    element.addEventListener('pointermove', (event) => {
      if (!activeResize || activeResize.element !== element || activeResize.pointerId !== event.pointerId) return;
      if (kind === 'panel') {
        const rawWidth = content.getBoundingClientRect().right - event.clientX;
        const bounds = panelBounds();
        // 首次到达最大宽度即吸附；只有从断点重新拖动，才允许越过它进入全屏。
        activeResize.previewWidth = Math.max(bounds.min, Math.min(activeResize.expandReady ? content.clientWidth : bounds.max, rawWidth));
        activeResize.expandOnRelease = activeResize.expandReady && rawWidth > bounds.max + PANEL_EXPAND_OVERDRAG;
        preferredPanelWidths[panelWidthKey()] = clampWidth(rawWidth, bounds);
      } else {
        preferredTreeWidth = clampWidth(workbench.getBoundingClientRect().right - event.clientX, treeBounds());
      }
      syncResizeLayout();
    });
    element.addEventListener('pointerup', endResize);
    element.addEventListener('pointercancel', endResize);
    element.addEventListener('lostpointercapture', endResize);
    element.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const bounds = kind === 'panel' ? panelBounds() : treeBounds();
      const current = kind === 'panel' ? workbench.getBoundingClientRect().width : document.querySelector('.wb-pane[data-pane="files"]').getBoundingClientRect().width;
      const target = event.key === 'Home' ? bounds.min : event.key === 'End' ? bounds.max : current + (event.key === 'ArrowLeft' ? 1 : -1) * (event.shiftKey ? 32 : 16);
      if (kind === 'panel') preferredPanelWidths[panelWidthKey()] = clampWidth(target, bounds);
      else preferredTreeWidth = clampWidth(target, bounds);
      syncResizeLayout();
    });
  }
  setupResizer(panelResizer, 'panel');
  setupResizer(treeResizer, 'tree');
  adaptiveLayoutReady = true;
  syncAdaptiveLayout();
  const layoutResizeObserver = new ResizeObserver(syncResizeLayout);
  layoutResizeObserver.observe(content);
  layoutResizeObserver.observe(workbench);
  window.addEventListener('resize', () => { endResize(); syncResizeLayout(); });

  function syncSummaryTriggerPosition() {
    const main = document.querySelector('.main');
    if (rightPanel && content.classList.contains('wb-expanded') && !conversationPage.hidden &&
        !content.classList.contains('wb-auto-collapsed')) {
      const triggerRect = outputToggle.getBoundingClientRect();
      const contentRect = content.getBoundingClientRect();
      const floatWidth = Math.min(parseFloat(getComputedStyle(summaryPopover).getPropertyValue('--summary-panel-width')), Math.max(0, contentRect.width - 32));
      const left = Math.max(contentRect.left + 16,
        Math.min(triggerRect.right - floatWidth, contentRect.right - floatWidth - 16));
      summaryPopover.style.setProperty('position', 'fixed', 'important');
      summaryPopover.style.setProperty('left', `${left}px`, 'important');
      summaryPopover.style.setProperty('top', `${triggerRect.bottom + 8}px`, 'important');
      summaryPopover.style.setProperty('right', 'auto', 'important');
      summaryPopover.style.setProperty('width', `${floatWidth}px`, 'important');
      return;
    }
    if (!rightPanel || !content.classList.contains('wb-open') ||
        content.classList.contains('wb-expanded') || content.classList.contains('wb-auto-collapsed') ||
        !main || !summaryToggleSlot) {
      summaryPopover.style.removeProperty('position');
      summaryPopover.style.removeProperty('left');
      summaryPopover.style.removeProperty('top');
      summaryPopover.style.removeProperty('right');
      summaryPopover.style.removeProperty('width');
      return;
    }

    const mainRect = main.getBoundingClientRect();
    const triggerRect = outputToggle.getBoundingClientRect();
    const floatWidth = Math.min(parseFloat(getComputedStyle(summaryPopover).getPropertyValue('--summary-panel-width')), Math.max(0, mainRect.width - 32));
    const minLeft = mainRect.left + 16;
    const maxLeft = Math.max(minLeft, mainRect.right - floatWidth - 16);
    const left = Math.min(maxLeft, Math.max(minLeft, triggerRect.right - floatWidth));
    const top = triggerRect.bottom + 8;

    // 所有右侧面板共用视口坐标，摘要跟随入口并保持在对话主区内。
    summaryPopover.style.setProperty('position', 'fixed', 'important');
    summaryPopover.style.setProperty('left', `${left}px`, 'important');
    summaryPopover.style.setProperty('top', `${top}px`, 'important');
    summaryPopover.style.setProperty('right', 'auto', 'important');
    summaryPopover.style.setProperty('width', `${floatWidth}px`, 'important');
  }

  let panelSwitchTimer;
  function keepWorkbenchVisibleDuringTransition() {
    content.classList.add('wb-panel-switch');
    clearTimeout(panelSwitchTimer);
    // 过渡结束后恢复首次打开时的防抖显示规则；无动画或减弱动态效果时也能清理。
    panelSwitchTimer = setTimeout(() => content.classList.remove('wb-panel-switch'), 500);
  }
  content.addEventListener('transitionend', (event) => {
    if (event.target !== content || event.propertyName !== 'grid-template-columns') return;
    clearTimeout(panelSwitchTimer);
    content.classList.remove('wb-panel-switch');
  });

  function setRightPanel(panel, { animateOpen = false } = {}) {
    syncAnnotationMarkers();
    const next = panel || null;
    if (next !== 'tools') content.classList.remove('wb-scheduled-overlay');
    const opening = Boolean(next) && (!content.classList.contains('wb-open') || content.classList.contains('wb-auto-collapsed'));
    if (next && rightPanel && next !== rightPanel && !opening) keepWorkbenchVisibleDuringTransition();
    if (!next) {
      clearTimeout(panelSwitchTimer);
      content.classList.remove('wb-panel-switch');
    }
    if (next === 'tools' && openWorkspaces.length === 0 && !workbenchExpanded) ensureDefaultFileWorkspace();
    if (rightPanel === 'tools' && next !== 'tools') artifactSelection?.cancel();
    rightPanel = next;
    syncSiteComposer();
    document.querySelectorAll('.artifact-version-tag').forEach(tag => tag.setAttribute('aria-expanded', String(next === 'tools' && currentFileWorkspace()?.previewMode === 'history')));
    syncScheduledPanelToggle();
    syncWorkbenchWidth();
    const instantFileOpen = opening && !animateOpen && content.classList.contains('wb-file-workspace');
    if (instantFileOpen) content.classList.add('wb-opening');
    const open = Boolean(next);
    content.classList.toggle('wb-open', open);
    workbench.dataset.panel = next || '';
    if (open && !workbenchExpanded && !sidebarCollapsedForWorkspace()) {
      const root = getComputedStyle(document.documentElement);
      const sidebarWidth = Math.min(480, preferredSidebarWidth ?? parseFloat(root.getPropertyValue('--sidebar-w')));
      const panelMin = panelWidthKey() === 'tree' ? 180 : panelWidthKey() === 'file' ? 360 : 300;
      if (win.clientWidth - sidebarWidth - panelMin < Math.min(320, win.clientWidth)) setCollapsed(true);
    }
    syncAdaptiveLayout();
    setWorkbenchExpanded(workbenchExpanded);
    workbench.setAttribute('aria-hidden', String(!open || content.classList.contains('wb-auto-collapsed')));
    wbToggle.setAttribute('aria-expanded', String(next === 'tools' || next === 'landing'));
    wbToggle.dataset.tooltip = next === 'tools' || next === 'landing' ? '收起工具' : '打开工具';
    wbToggle.setAttribute('aria-label', wbToggle.dataset.tooltip);
    syncFileTreeToggle();
    if (instantFileOpen) {
      syncResizeLayout();
      requestAnimationFrame(() => content.classList.remove('wb-opening'));
    }
    requestAnimationFrame(() => {
      syncResizeLayout();
      syncSummaryTriggerPosition();
      requestAnimationFrame(syncSummaryTriggerPosition);
    });
  }

  const summaryTriggerResizeObserver = new ResizeObserver(syncSummaryTriggerPosition);
  summaryTriggerResizeObserver.observe(content);
  summaryTriggerResizeObserver.observe(document.querySelector('.main'));
  window.addEventListener('resize', syncSummaryTriggerPosition);

  function setWorkbench(open) {
    if (!open) {
      if (rightPanel === 'tools') artifactSelection?.cancel();
      scheduledPanelToggle.setAttribute('aria-expanded', 'false');
      scheduledPanelToggle.classList.remove('active');
      clearTimeout(panelSwitchTimer);
      rightPanel = null;
      syncSiteComposer();
      document.querySelectorAll('.artifact-version-tag').forEach(tag => tag.setAttribute('aria-expanded', 'false'));
      content.classList.remove('wb-open', 'wb-file-workspace', 'wb-site-editor', 'wb-expanded', 'wb-file-active', 'wb-conversation-active', 'wb-panel-switch', 'wb-scheduled-overlay');
      if (conversationPage.parentNode !== conversationPageHome) conversationPageHome.insertBefore(conversationPage, conversationPageNextSibling);
      workbenchExpanded = false;
      fullscreenConversationActive = false;
      renderWorkspaceTabs();
      syncAdaptiveLayout();
      wbExpandToggle.disabled = true;
      wbExpandToggle.setAttribute('aria-pressed', 'false');
      wbExpandToggle.title = '放大工作区';
      wbExpandToggle.setAttribute('aria-label', wbExpandToggle.title);
      workbench.dataset.panel = '';
      workbench.setAttribute('aria-hidden', 'true');
      wbToggle.setAttribute('aria-expanded', 'false');
      wbToggle.dataset.tooltip = '打开工具';
      wbToggle.setAttribute('aria-label', wbToggle.dataset.tooltip);
      syncFileTreeToggle();
      syncFullscreenChat();
      syncSummaryTriggerPosition();
      requestAnimationFrame(syncResizeLayout);
      return;
    }
    if (rightPanel !== 'tools') setRightPanel('tools');
  }

  function renderWorkspaceTabs() {
    const conversationAvailable = rightPanel === 'tools' && content.classList.contains('wb-expanded') && !conversationPage.hidden;
    const tabs = conversationAvailable
      ? [{ id: CONVERSATION_TAB_ID, kind: 'conversation', title: '对话' }, ...openWorkspaces]
      : openWorkspaces;
    workspaceTabs.innerHTML = tabs.map((item) => {
      const meta = WORKSPACE_META[item.kind];
      const isConversation = item.id === CONVERSATION_TAB_ID;
      const selected = isConversation ? fullscreenConversationActive : !fullscreenConversationActive && item.id === activeWorkspace;
      return `<div class="workspace-tab${selected ? ' active' : ''}" role="tab" tabindex="0"` +
        ` data-workspace-tab="${item.id}" data-workspace-kind="${item.kind}"` +
        ` data-workspace-empty="${item.kind === 'file' && !item.node}"` +
        ` aria-selected="${selected}" title="${esc(item.title)}">` +
        (item.kind === 'subagent' && item.avatarSrc
          ? `<img class="workspace-tab-agent-avatar" src="${esc(item.avatarSrc)}" width="16" height="16" alt="" aria-hidden="true">`
          : item.kind === 'file' && item.node && fileExtension(item.node.name) === 'pdf'
          ? `<span class="workspace-tab-pdf-icon" aria-hidden="true">PDF</span>`
          : `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true">${meta.icon}</svg>`) +
        `<span class="workspace-tab-title">${esc(item.title)}${item.sourceDraft !== undefined && item.sourceDraft !== sourceForNode(item.node) ? ' •' : ''}</span>` +
        (isConversation ? '' : `<button class="workspace-tab-close" type="button" title="关闭" aria-label="关闭 ${esc(item.title)}">${WORKSPACE_CLOSE}</button>`) +
        `</div>`;
    }).join('');
  }

  function activateWorkspace(id, saveCurrent = true) {
    if (id === CONVERSATION_TAB_ID) {
      if (rightPanel !== 'tools' || !content.classList.contains('wb-expanded') || conversationPage.hidden) return;
      artifactSelection?.cancel();
      saveActiveWorkspaceState();
      fullscreenConversationActive = true;
      content.classList.add('wb-conversation-active');
      syncAdaptiveLayout();
      renderWorkspaceTabs();
      syncFullscreenChat();
      return;
    }
    const item = openWorkspaces.find((workspace) => workspace.id === id);
    if (!item) return;
    if (item.kind !== 'file') artifactSelection?.resetForPreview(webAnnotationOwner(item));
    if (saveCurrent) saveActiveWorkspaceState();
    setFileActionsMenu(false);
    if (content.classList.contains('wb-scheduled-overlay')) {
      content.classList.remove('wb-scheduled-overlay');
      syncScheduledPanelToggle();
    }
    fullscreenConversationActive = false;
    content.classList.remove('wb-conversation-active');
    activeWorkspace = id;
    if (item.kind === 'nocode' && !conversationPage.hidden && activeConversationTask?.dataset.nocodeSiteId !== item.site.id) setConversationOpen(false);
    syncSiteComposer();
    document.querySelectorAll('.artifact-version-tag').forEach(tag => tag.setAttribute('aria-expanded', String(isArtifactHistoryOpen())));
    if (item.kind === 'terminal') fileTreeVisible = false;
    renderWorkspaceTabs();
    workbench.classList.toggle('file-split', fileTreeVisible);
    workbench.classList.toggle('file-preview-only', !fileTreeVisible);
    syncWorkbenchWidth();
    setWorkbenchExpanded(workbenchExpanded);
    wbPanes.forEach((pane) => pane.classList.toggle('active', pane.dataset.pane === item.kind));
    workbench.querySelectorAll('.wb-pane[data-workspace-id]').forEach(pane => pane.classList.toggle('active', pane.dataset.workspaceId === id));
    if (item.kind === 'browser') {
      urlInput.value = item.url || '';
      if (!saveCurrent || document.activeElement === workspaceAdd || document.activeElement?.closest('.workspace-create-menu')) {
        requestAnimationFrame(() => urlInput.focus());
      }
    }
    if (item.kind === 'file') renderToolFileWorkspace(item);
    if (item.kind === 'terminal') renderProcessTerminal(item);
    syncFileTreeToggle();
    syncFullscreenChat();
    if (item.kind === 'nocode') reopenSiteConversation(item.site);
  }

  function makeFileWorkspace(overrides = {}) {
    workspaceSeq += 1;
    return {
      id: `file-${workspaceSeq}`,
      kind: 'file',
      title: '打开文件',
      node: null,
      chain: [],
      path: null,
      previewMode: 'source',
      ...overrides,
    };
  }

  function ensureDefaultFileWorkspace() {
    if (openWorkspaces.length > 0) return openWorkspaces[0];
    const item = makeFileWorkspace({ implicit: true });
    openWorkspaces.push(item);
    activeWorkspace = item.id;
    activateWorkspace(item.id, false);
    return item;
  }

  function createWorkspace(kind, { replaceImplicitFile = false } = {}) {
    if (!WORKSPACE_META[kind] || kind === 'files') return;
    if (replaceImplicitFile && openWorkspaces.length === 1) {
      const [onlyWorkspace] = openWorkspaces;
      if (onlyWorkspace.kind === 'file' && onlyWorkspace.implicit && !onlyWorkspace.node && onlyWorkspace.sourceDraft === undefined) {
        openWorkspaces = [];
        activeWorkspace = null;
      }
    }
    const sameKindCount = openWorkspaces.filter((item) => item.kind === kind).length;
    let title = WORKSPACE_META[kind].title;
    if (sameKindCount && kind !== 'file') title = `${title} ${sameKindCount + 1}`;
    let item;
    if (kind === 'file') {
      item = makeFileWorkspace();
    } else {
      workspaceSeq += 1;
      item = {
        id: `${kind}-${workspaceSeq}`,
        kind,
        title,
        url: kind === 'browser' ? '' : undefined,
      };
    }
    openWorkspaces.push(item);
    setWorkspaceCreate(false);
    activateWorkspace(item.id);
    if (kind === 'browser') urlInput.value = '';
  }

  let pendingCloseWorkspaceId = null;
  let closeDialogReturnFocus = null;

  function dismissFileCloseDialog(restoreFocus = true) {
    fileCloseOverlay.hidden = true;
    pendingCloseWorkspaceId = null;
    if (restoreFocus && closeDialogReturnFocus?.isConnected) closeDialogReturnFocus.focus();
    closeDialogReturnFocus = null;
  }

  function closeWorkspace(id, confirmed = false) {
    if (id === CONVERSATION_TAB_ID) return;
    const index = openWorkspaces.findIndex((item) => item.id === id);
    if (index === -1) return;
    const item = openWorkspaces[index];
    if (!confirmed && item.kind === 'file' && item.sourceDraft !== undefined) {
      pendingCloseWorkspaceId = id;
      closeDialogReturnFocus = document.activeElement;
      fileCloseDescription.textContent = `“${item.title}”正在编辑。关闭前要保存更改吗？`;
      fileCloseOverlay.hidden = false;
      fileCloseCancel.focus();
      return;
    }

    const closingActiveWorkspace = activeWorkspace === id;
    const restoreTabFocus = confirmed || (item.kind === 'nocode' && workspaceTabs.contains(document.activeElement));
    item.dispose?.();
    item.pane?.remove();
    openWorkspaces.splice(index, 1);

    // 关闭最后一张工具页签时退出工作区，回到原本的对话页（或首页）。
    if (openWorkspaces.length === 0) {
      activeWorkspace = null;
      fileTreeVisible = false;
      workbench.classList.remove('file-split', 'tree-revealed');
      workbench.classList.add('file-preview-only');
      setWorkbench(false);
      if (restoreTabFocus && item.kind === 'nocode') document.getElementById('nocodePageNav').focus({ preventScroll: true });
      return;
    }

    if (closingActiveWorkspace) {
      const nextWorkspace = openWorkspaces[Math.min(index, openWorkspaces.length - 1)];
      activeWorkspace = nextWorkspace.id;
      activateWorkspace(activeWorkspace, false);
    } else {
      renderWorkspaceTabs();
    }
    if (restoreTabFocus) workspaceTabs.querySelector(`[data-workspace-tab="${fullscreenConversationActive ? CONVERSATION_TAB_ID : activeWorkspace}"]`)?.focus();
  }

  fileCloseCancel.addEventListener('click', () => dismissFileCloseDialog());
  fileCloseDiscard.addEventListener('click', () => {
    const id = pendingCloseWorkspaceId;
    dismissFileCloseDialog(false);
    closeWorkspace(id, true);
  });
  fileCloseSave.addEventListener('click', () => {
    const id = pendingCloseWorkspaceId;
    const item = openWorkspaces.find((workspace) => workspace.id === id);
    if (!item || !saveFileDraft(item)) {
      dismissFileCloseDialog();
      return;
    }
    dismissFileCloseDialog(false);
    closeWorkspace(id, true);
  });
  fileCloseOverlay.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismissFileCloseDialog();
    } else if (event.key === 'Tab') {
      const buttons = [fileCloseCancel, fileCloseDiscard, fileCloseSave];
      const index = buttons.indexOf(document.activeElement);
      if (event.shiftKey && index <= 0) {
        event.preventDefault();
        fileCloseSave.focus();
      } else if (!event.shiftKey && index === buttons.length - 1) {
        event.preventDefault();
        fileCloseCancel.focus();
      }
    }
  });

  function setWorkspaceCreate(open) {
    workspaceCreate.classList.toggle('open', open);
    workspaceCreateMenu.hidden = !open;
    workspaceAdd.setAttribute('aria-expanded', String(open));
    if (open) requestAnimationFrame(() => workspaceCreateMenu.querySelector('.workspace-create-item').focus());
  }

  wbExpandToggle.addEventListener('click', () => setWorkbenchExpanded(!workbenchExpanded));
  function activeFullscreenInput() {
    return fullscreenSiteInput.hidden ? fullscreenChatInput : fullscreenSiteInput;
  }
  const annotationActions = [
    ['edit', '编辑批注', '<image href="assets/figma-queue-edit.svg" width="24" height="24" filter="url(#artifact-action-icon-color)"/>'],
    ['remove', '删除批注', '<image href="assets/figma-queue-delete.svg" width="24" height="24" filter="url(#artifact-action-icon-color)"/>'],
  ].map(([action, label, glyph]) =>
    `<button type="button" class="annotation-detail-action annotation-detail-${action}" data-detail-action="${action}" aria-label="${label}" title="${label}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${glyph}</svg></button>`
  ).join('');
  function annotationTargetLabel(ref) {
    if (ref.pptAnnotation) return `${ref.label} ${ref.targetKind === 'text' ? '所选文字' : ref.targetKind ? '所选元素' : '选择区域'}`;
    const nodeSelection = ref.kind === 'html-title' || ref.targetKind || ref.nodeName;
    const tag = nodeSelection && (ref.nodeName || ref.markerAnchor?.tag);
    return tag ? `<${tag}>` : nodeSelection ? ref.label || '所选节点' : '选择区域';
  }
  function renderAnnotationChanges(ref) {
    const edits = ref.propertyEdits ?? Object.entries(ref.propertyChanges || {}).map(([property, change]) => ({property, ...change}));
    return edits.map(({property, from, to}) =>
      `<li>${esc(property)}: ${esc(String(from ?? '') || '（空）')} → ${esc(String(to ?? '') || '（空）')}</li>`
    ).join('');
  }
  function renderAnnotationDetailContent(ref, targetMarkup) {
    const changes = renderAnnotationChanges(ref);
    return '<div class="annotation-detail-content">' + targetMarkup +
      (changes ? `<ul class="annotation-detail-edits">${changes}</ul>` : '') +
      (ref.comment ? `<p class="annotation-detail-note">${esc(ref.comment)}</p>` : '') +
      '</div>';
  }
  function renderAnnotationDetails() {
    const rows = composerAnnotations.map(ref => {
      const target = `<button type="button" class="annotation-detail-target" data-detail-action="locate" title="回到批注位置">${esc(annotationTargetLabel(ref))}</button>`;
      return `<li data-annotation-id="${esc(ref.id)}">${renderAnnotationDetailContent(ref, target)}<div class="annotation-detail-actions">${annotationActions}</div></li>`;
    });
    const markup = `<ol>${rows.join('')}</ol>`;
    if (annotationDetailsMarkup !== markup) {
      annotationDetails.innerHTML = markup;
      annotationDetailsMarkup = markup;
    }
  }
  function showAnnotationDetails() {
    if (fullscreenAnnotationCount.hidden || !composerAnnotations.length) return;
    renderAnnotationDetails();
    annotationDetails.hidden = false;
    fitAnnotationDetails();
    fullscreenAnnotationCount.setAttribute('aria-expanded', 'true');
    fullscreenAnnotationCount.setAttribute('aria-describedby', annotationDetails.id);
  }
  function fitAnnotationDetails() {
    if (annotationDetails.hidden) return;
    const composer = annotationTagContext()?.composer;
    const anchor = annotationDetails.offsetParent;
    if (!composer || !anchor) return;
    const composerTop = composer.getBoundingClientRect().top;
    const origin = anchor.getBoundingClientRect();
    const tag = fullscreenAnnotationCount.getBoundingClientRect();
    const inset = origin.top - composerTop;
    if (composer === card) {
      const tagLeft = tag.left - origin.left;
      annotationCountWrap.style.setProperty('--annotation-count-inset', `${tagLeft}px`);
    } else annotationCountWrap.style.removeProperty('--annotation-count-inset');
    const room = composerTop - content.getBoundingClientRect().top;
    annotationCountWrap.style.setProperty('--annotation-composer-inset', `${inset}px`);
    annotationDetails.style.setProperty('--annotation-details-room', `${room}px`);
  }
  function hideAnnotationDetails() {
    annotationDetails.hidden = true;
    annotationCountWrap.classList.remove('is-pinned');
    fullscreenAnnotationCount.setAttribute('aria-expanded', 'false');
    fullscreenAnnotationCount.removeAttribute('aria-describedby');
  }
  function refreshAnnotationTag() {
    const context = annotationTagContext();
    syncAnnotationTagMount(context);
    composerAnnotations = context?.references || [];
    const count = composerAnnotations.length;
    const label = count ? `${count}条批注` : '';
    if (fullscreenAnnotationCountLabel.textContent !== label) fullscreenAnnotationCountLabel.textContent = label;
    fullscreenAnnotationCount.hidden = !count;
    if (!count) hideAnnotationDetails();
    else if (!annotationDetails.hidden) renderAnnotationDetails();
  }
  function sizeFullscreenInput() {
    if (fullscreenChat.hidden) return;
    const input = activeFullscreenInput();
    // A selected expert uses the footer even when the draft fits on one line.
    fullscreenChat.classList.toggle('is-stacked', Boolean(fullscreenChat.querySelector(':scope > .expert-chip:not([hidden])')));
    input.style.height = 'auto';
    if (input.value && input.scrollHeight > input.clientHeight) {
      fullscreenChat.classList.add('is-stacked');
      input.style.height = input.scrollHeight + 'px';
    }
  }
  function refreshFullscreenInput() {
    const input = activeFullscreenInput();
    const website = input === fullscreenSiteInput;
    const file = website ? null : currentFileWorkspace();
    refreshAnnotationTag();
    sizeFullscreenInput();
    fullscreenChatSend.disabled = website ? !canSubmitSiteDraft()
      : !input.value.trim() && !artifactSelection?.entries(taskForArtifact(file?.chain) || activeConversationTask).length;
  }
  fullscreenAnnotationCount.addEventListener('click', () => {
    if (annotationCountWrap.classList.toggle('is-pinned')) showAnnotationDetails();
    else hideAnnotationDetails();
  });
  function updateDraftAnnotation(ref, updated) {
    const isSite = ref.kind === 'site-region';
    const references = isSite ? siteComposer.references : artifactSelection.entries(ref.task);
    const index = references.indexOf(ref);
    if (index === -1) return false;
    if (updated) Object.assign(ref, updated);
    else references.splice(index, 1);
    if (isSite) siteComposer.renderReferences();
    else artifactSelection.renderDrafts();
    return true;
  }

  function editDraftAnnotation(ref) {
    let siteContext;
    if (ref.kind === 'site-region') {
      const site = siteComposer.item;
      const pane = showSiteAnnotationPage(site);
      siteContext = siteAnnotationContext(site, pane.querySelector('[data-tool="annotate"]'), pane.querySelector('.nocode-editor-screen'));
    } else {
      if (currentFileWorkspace()?.node !== ref.node || rightPanel !== 'tools' || fullscreenConversationActive) {
        openArtifactPreview(ref.node, ref.chain);
      }
      const file = currentFileWorkspace();
      if (file.previewMode !== 'rendered') {
        file.previewMode = 'rendered';
        renderToolFileWorkspace(file);
      }
    }
    return artifactSelection.reopenAnnotation(ref, {
      siteContext,
      onSave:updateDraftAnnotation,
      onDelete:original => updateDraftAnnotation(original, null),
    });
  }
  annotationDetails.addEventListener('click', event => {
    const action = event.target.closest('[data-detail-action]');
    if (!action) return;
    const row = action.closest('[data-annotation-id]');
    const context = annotationTagContext();
    const ref = context?.references.find(entry => entry.id === row.dataset.annotationId);
    if (!ref) return;
    const kind = action.dataset.detailAction;
    if (kind === 'edit') {
      hideAnnotationDetails();
      editDraftAnnotation(ref);
      return;
    }
    const attr = kind === 'remove' ? 'data-artifact-reference-remove' : 'data-artifact-reference';
    const original = context?.cards?.querySelector(`[${attr}="${CSS.escape(ref.id)}"]`);
    if (!original) return;
    fullscreenAnnotationCount.focus({preventScroll:true});
    original.click();
    if (kind === 'locate') hideAnnotationDetails();
    else if (fullscreenAnnotationCount.hidden) context.composer.querySelector('textarea:not([hidden])')?.focus({preventScroll:true});
  });
  annotationCountWrap.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') showAnnotationDetails();
  });
  function trackDraftAnnotationPointer(event) {
    if (annotationDetails.hidden || event.pointerType === 'touch' || annotationCountWrap.classList.contains('is-pinned') ||
        fullscreenAnnotationCount.matches(':focus-visible') || annotationDetails.contains(document.activeElement)) return;
    const next = event.type === 'pointerleave' ? event.relatedTarget : event.target;
    if (next && annotationCountWrap.contains(next)) return;
    const tag = fullscreenAnnotationCount.getBoundingClientRect();
    const panel = annotationDetails.getBoundingClientRect();
    // The pointer can travel sideways over the actual input before it turns up to an action.
    if (next && event.clientY >= panel.bottom - 1 && event.clientY <= tag.bottom + 1 &&
        event.clientX >= Math.min(tag.left, panel.left) && event.clientX <= Math.max(tag.right, panel.right)) return;
    hideAnnotationDetails();
  }
  annotationCountWrap.addEventListener('pointerleave', trackDraftAnnotationPointer);
  document.addEventListener('pointermove', trackDraftAnnotationPointer, {capture:true, passive:true});
  document.documentElement.addEventListener('pointerleave', trackDraftAnnotationPointer);
  annotationCountWrap.addEventListener('focusin', showAnnotationDetails);
  annotationCountWrap.addEventListener('focusout', event => {
    if (!annotationCountWrap.contains(event.relatedTarget)) hideAnnotationDetails();
  });
  document.addEventListener('pointerdown', event => {
    if (!annotationDetails.hidden && !annotationCountWrap.contains(event.target)) hideAnnotationDetails();
  }, true);
  const annotationDetailsResize = new ResizeObserver(fitAnnotationDetails);
  annotationDetailsResize.observe(fullscreenChat);
  annotationDetailsResize.observe(document.getElementById('composerCard'));
  annotationDetailsResize.observe(document.getElementById('conversationComposer'));
  annotationDetailsResize.observe(content);
  for (const scroller of [annotationDetails, fullscreenSiteInput, fullscreenChatInput]) {
    let scrollTimer;
    scroller.addEventListener('scroll', () => {
      scroller.classList.add('is-scrolling');
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => scroller.classList.remove('is-scrolling'), 180);
    }, {passive:true});
  }
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || annotationDetails.hidden || event.isComposing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (annotationDetails.contains(document.activeElement)) fullscreenAnnotationCount.focus({preventScroll:true});
    hideAnnotationDetails();
  }, true);
  fullscreenChatInput.addEventListener('input', refreshFullscreenInput);
  fullscreenSiteInput.addEventListener('input', () => {
    prompt.value = fullscreenSiteInput.value;
    prompt.dispatchEvent(new Event('input', { bubbles: true }));
  });
  function sendFullscreenRequest() {
    if (fullscreenSiteInput.hidden) return sendFullscreenFileRequest();
    if (!canSubmitSiteDraft()) return;
    submit();
    fullscreenSiteInput.value = prompt.value;
    refreshFullscreenInput();
    if (!fullscreenChat.hidden && !fullscreenSiteInput.hidden) fullscreenSiteInput.focus({preventScroll:true});
  }
  fullscreenChat.addEventListener('keydown', (e) => {
    if (e.target !== activeFullscreenInput()) return;
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    sendFullscreenRequest();
  });
  fullscreenChatSend.addEventListener('click', sendFullscreenRequest);
  function referenceFullscreenFile() {
    const file = currentFileWorkspace()?.node;
    if (!file) return;
    fullscreenChatInput.value = `${fullscreenChatInput.value.trimEnd()}${fullscreenChatInput.value ? ' ' : ''}@${file.name} `;
    fullscreenChatInput.dispatchEvent(new Event('input', { bubbles: true }));
    fullscreenChatInput.focus();
  }
let summaryPopoverScrollTimer;
summaryPopover.addEventListener('scroll', () => {
  summaryPopover.classList.add('is-scrolling');
  clearTimeout(summaryPopoverScrollTimer);
  summaryPopoverScrollTimer = setTimeout(() => summaryPopover.classList.remove('is-scrolling'), 650);
}, { passive: true });
summaryPopover.addEventListener('click', event => {
  const toggle = event.target.closest('.summary-section-toggle');
  if (!toggle) return;
  const list = document.getElementById(toggle.getAttribute('aria-controls'));
  const expanded = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(expanded));
  list.hidden = !expanded;
});
function setSummaryOpen(open) {
  // 工具区已打开时先用当前左侧主区边界定位，再显示摘要浮窗，避免沿用旧的静态位置。
  syncSummaryTriggerPosition();
  summaryPopover.hidden = !open;
  content.classList.toggle('summary-open', open);
  outputToggle.setAttribute('aria-expanded', String(open));
  outputToggle.dataset.tooltip = open ? '收起摘要' : '查看摘要';
  outputToggle.classList.toggle('active', open);
  if (open) renderSummaryContents();
  else closeTreeContextMenu();
  requestAnimationFrame(syncSummaryTriggerPosition);
}
function isScheduledPanelOpen() {
  return rightPanel === 'scheduled' || content.classList.contains('wb-scheduled-overlay');
}
function syncScheduledPanelToggle() {
  const open = isScheduledPanelOpen();
  scheduledPanelToggle.setAttribute('aria-expanded', String(open));
  scheduledPanelToggle.classList.toggle('active', open);
}
function setScheduledPanelOpen(open) {
  if (conversationPage.hidden || !scheduledRunTasks.has(activeConversationTask)) return;
  // 放大的文件工作区保留所有文件页签，只切回对话页签显示定时任务侧栏。
  if (rightPanel === 'tools' && content.classList.contains('wb-expanded')) {
    content.classList.toggle('wb-scheduled-overlay', open);
    syncScheduledPanelToggle();
    if (open) {
      renderSummaryContents();
      activateWorkspace(CONVERSATION_TAB_ID);
    }
    return;
  }
  if (open) {
    renderSummaryContents();
    setRightPanel('scheduled');
  } else if (rightPanel === 'scheduled') setRightPanel(null);
}

  outputToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    setSummaryOpen(summaryPopover.hidden);
  });
  scheduledPanelToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    setScheduledPanelOpen(!isScheduledPanelOpen());
  });
  // 摘要可与首页、对话和右侧工作区并用，点击页面其他区域不改变其开关状态。
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !document.getElementById('scheduledMoreMenu').hidden) {
      setScheduledMoreOpen(false);
      scheduledMore.focus();
      return;
    }
    if (event.key !== 'Escape' || (summaryPopover.hidden && !isScheduledPanelOpen())) return;
    if (!summaryPopover.hidden) {
      setSummaryOpen(false);
      outputToggle.focus();
    } else {
      setScheduledPanelOpen(false);
      scheduledPanelToggle.focus();
    }
  });

  function toggleToolsPanel() {
    const panelVisible = content.classList.contains('wb-open') && !content.classList.contains('wb-auto-collapsed');
    if (panelVisible && (rightPanel === 'tools' || rightPanel === 'landing')) {
      // 只关闭工具内容；已打开的目录树仍以独立右栏保留。
      setRightPanel(fileTreeVisible ? 'tree' : null);
      return;
    }
    fileTreeVisible = panelVisible && rightPanel === 'tree';
    workbench.classList.toggle('file-split', fileTreeVisible);
    workbench.classList.toggle('file-preview-only', !fileTreeVisible);
    renderWorkbenchLandingRecents();
    setRightPanel('landing');
  }

  wbToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    toggleToolsPanel();
  });
  workbenchLanding.addEventListener('click', (event) => {
    const create = event.target.closest('[data-landing-create]');
    if (create) {
      if (create.dataset.landingCreate === 'file') {
        let emptyFile = openWorkspaces.find((item) => item.kind === 'file' && !item.node);
        fileTreeVisible = true;
        if (!emptyFile) {
          createWorkspace('file');
          emptyFile = currentFileWorkspace();
        }
        emptyFile.implicit = false;
        setRightPanel('tools');
        activateWorkspace(emptyFile.id);
      } else {
        setRightPanel('tools');
        createWorkspace(create.dataset.landingCreate, { replaceImplicitFile: true });
      }
      return;
    }
    const recent = event.target.closest('[data-landing-recent]');
    if (recent) {
      const entry = recentOpenedFiles[Number(recent.dataset.landingRecent)];
      if (entry) openArtifactPreview(entry.node, entry.chain);
    }
  });
  workbenchLandingRecentToggle.addEventListener('click', () => {
    const expanded = workbenchLandingRecentToggle.getAttribute('aria-expanded') !== 'true';
    workbenchLandingRecentToggle.setAttribute('aria-expanded', String(expanded));
    workbenchLandingRecentList.hidden = !expanded;
  });
  workspaceAdd.addEventListener('click', (e) => {
    e.stopPropagation();
    setWorkspaceCreate(!workspaceCreate.classList.contains('open'));
  });
  workspaceCreateMenu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-create-workspace]');
    if (item) createWorkspace(item.dataset.createWorkspace);
  });
  workspaceTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-workspace-tab]');
    if (!tab) return;
    const key = tab.dataset.workspaceTab;
    if (e.target.closest('.workspace-tab-close')) closeWorkspace(key);
    else activateWorkspace(key);
  });
  workspaceTabs.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.target.closest('.workspace-tab-close')) return;
    const tab = e.target.closest('[data-workspace-tab]');
    if (!tab) return;
    e.preventDefault();
    activateWorkspace(tab.dataset.workspaceTab);
  });
  document.addEventListener('click', (e) => {
    if (!workspaceCreate.contains(e.target)) setWorkspaceCreate(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setWorkspaceCreate(false);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      toggleToolsPanel();
    }
  });
  /* 工具文件夹只展示当前任务所在的根目录，顶部切换器与输入框下方的
     归属选择共享状态。代码文件使用编辑器社区常见的文件类型字形。 */
  const toolTreeExpanded = new Set(['root', 'root.5']);
  let activeFilePath = null;
  let toolTreeQuery = '';
  const TREE_ICONS = {
    folder: '<g transform="scale(1.3333)" style="stroke-width:1.125"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938"/></g>',
    file: '<path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/><path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/>',
  };

  function fileExtension(name) {
    const lower = String(name || '').toLowerCase();
    if (lower === 'dockerfile') return 'docker';
    if (lower === '.env' || lower === '.gitignore') return lower.slice(1);
    const match = lower.match(/\.([^.]+)$/);
    return match ? match[1] : 'file';
  }

  function treeIconForNode(node) {
    if (node.type === 'folder') return { kind: 'folder', icon: TREE_ICONS.folder, label: '' };
    const ext = fileExtension(node.name);
    const labels = {
      javascript: 'JS', typescript: 'TS', jsx: 'JS', tsx: 'TS',
      html: '<>', css: '#', scss: '#', less: '#',
      markdown: '↓', md: '↓', json: '{}', xml: '<>', yaml: 'Y', yml: 'Y',
      toml: 'T', ini: 'I', env: 'E', gitignore: 'G', docker: '◆',
      python: 'Py', py: 'Py', java: 'J', kt: 'K', go: 'Go', rs: 'Rs',
      php: 'php', rb: 'Rb', swift: 'S', c: 'C', h: 'H', cpp: 'C+', cs: 'C#',
      sql: 'DB', graphql: '◇', sh: '$_', bash: '$_', zsh: '$_',
      png: '▧', jpg: '▧', jpeg: '▧', gif: '▧', webp: '▧', svg: '◇',
      txt: 'T', doc: 'W', docx: 'W', pdf: 'PDF', file: '·',
    };
    return { kind: ext, icon: TREE_ICONS.file, label: labels[ext] || ext.slice(0, 3).toUpperCase() };
  }

  function activeToolFolder() {
    return FOLDERS.find((folder) => folder.id === folderByScope[currentScope]) || FOLDERS[0];
  }

  function treeNodeAtPath(path) {
    const indices = path === 'root' ? [] : path.replace(/^root\.?/, '').split('.').filter(Boolean).map(Number);
    const root = activeToolFolder();
    const chain = [root];
    let node = root;
    for (const index of indices) {
      node = (node.files || [])[index];
      if (!node) return null;
      chain.push(node);
    }
    return { node, chain };
  }

  function nodeMatchesTreeQuery(node) {
    if (!toolTreeQuery) return true;
    if (String(node.name || '').toLocaleLowerCase().includes(toolTreeQuery)) return true;
    return node.type === 'folder' && (node.files || []).some(nodeMatchesTreeQuery);
  }

  function renderToolTreeNodes(nodes, parentPath, depth) {
    return nodes.map((node, index) => ({ node, index }))
      .filter(({ node }) => nodeMatchesTreeQuery(node))
      .map(({ node, index }) => {
        const path = `${parentPath}.${index}`;
        const isFolder = node.type === 'folder';
        const expanded = isFolder && (Boolean(toolTreeQuery) || toolTreeExpanded.has(path));
        const children = isFolder && expanded
          ? `<div role="group">${renderToolTreeNodes(node.files || [], path, depth + 1)}</div>`
          : '';
        const icon = treeIconForNode(node);
        return `<div class="tool-tree-node">` +
          `<button type="button" role="treeitem" data-tree-path="${path}"` +
          ` data-tree-folder="${isFolder}" aria-expanded="${isFolder ? String(expanded) : ''}"` +
          ` class="tool-tree-row${!isFolder && `${activeToolFolder().id}:${path}` === activeFilePath ? ' selected' : ''}"` +
          ` style="--tree-depth:${depth}" title="${esc(node.name)}">` +
          `<svg viewBox="0 0 24 24" class="tool-tree-chevron${isFolder ? '' : ' blank'}"><path d="m9 6 6 6-6 6"/></svg>` +
          `<span class="tool-tree-file-icon" data-file-kind="${icon.kind}"><svg viewBox="0 0 24 24" class="tool-tree-icon">${icon.icon}</svg><i>${esc(icon.label)}</i></span>` +
          `<span>${esc(node.name)}</span>` +
          `</button>${children}</div>`;
      }).join('');
  }

  function renderToolFolderPicker() {
    const active = activeToolFolder();
    toolFolderName.textContent = active.name;
    toolFolderBtn.title = active.path;
    toolFolderMenu.innerHTML = FOLDERS.map((folder) =>
      `<button class="tool-folder-option${folder.id === active.id ? ' active' : ''}" type="button" role="option"` +
      ` aria-selected="${folder.id === active.id}" data-tool-folder-id="${folder.id}">` +
      `<svg viewBox="0 0 24 24" class="ic">${TREE_ICONS.folder}</svg>` +
      `<span><strong>${esc(folder.name)}</strong><small>${esc(folder.path)}</small></span>` +
      `</button>`
    ).join('');
  }

  function setToolFolderOpen(open) {
    toolFolderPicker.classList.toggle('open', open);
    toolFolderMenu.hidden = !open;
    toolFolderBtn.setAttribute('aria-expanded', String(open));
  }

function renderToolTree() {
const folder = activeToolFolder();
const expanded = Boolean(toolTreeQuery) || toolTreeExpanded.has('root');
const childrenHtml = expanded ? renderToolTreeNodes(folder.files || [], 'root', 1) : '';
const children = expanded && childrenHtml ? `<div role="group">${childrenHtml}</div>` : '';
const empty = toolTreeQuery && !childrenHtml
? `<div class="tool-tree-empty">没有匹配“${esc(toolTreeSearch.value.trim())}”的文件</div>`
: '';
toolFileTree.innerHTML = `<div class="tool-tree-node tool-tree-root">` +
`<button class="tool-tree-row" type="button" role="treeitem" data-tree-path="root"` +
` data-tree-folder="true" aria-expanded="${expanded}" style="--tree-depth:0" title="${esc(folder.path)}">` +
`<svg viewBox="0 0 24 24" class="tool-tree-chevron"><path d="m9 6 6 6-6 6"/></svg>` +
`<span class="tool-tree-file-icon" data-file-kind="folder"><svg viewBox="0 0 24 24" class="tool-tree-icon">${TREE_ICONS.folder}</svg></span>` +
`<span>${esc(folder.name)}</span>` +
`</button>${children}${empty}</div>`;
renderToolFolderPicker();
}

/* 文件树右键菜单挂到 body，避免被目录面板的 overflow 裁切。 */
const artifactShareIcon = toolFileShare.querySelector('.artifact-share-icon').outerHTML;
const TREE_CONTEXT_ITEMS = [
{ act: 'modify', label: '对话修改', svg: '<path d="M4 18.5V21h2.5L18.9 8.6a2.1 2.1 0 0 0-3-3L3.5 18Z"/><path d="m13.8 7.7 3 3"/>' },
{ act: 'share', label: '分享产物', icon: artifactShareIcon },
{ act: 'template', label: '存为模版', svg: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8"/>' },
{ act: 'chat', label: '添加到对话', svg: '<path d="M15.75 12C15.75 12.4142 15.4142 12.75 15 12.75H12.75V15C12.75 15.4142 12.4142 15.75 12 15.75C11.5858 15.75 11.25 15.4142 11.25 15V12.75H9C8.58579 12.75 8.25 12.4142 8.25 12C8.25 11.5858 8.58579 11.25 9 11.25H11.25V9C11.25 8.58579 11.5858 8.25 12 8.25C12.4142 8.25 12.75 8.58579 12.75 9V11.25H15C15.4142 11.25 15.75 11.5858 15.75 12Z" fill="currentColor" stroke="none"/><path d="M1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C9.9584 22.75 8.04768 22.1802 6.42072 21.1905L4.27015 21.9725C2.8736 22.4804 1.51963 21.1264 2.02746 19.7298L2.80949 17.5793C1.81985 15.9523 1.25 14.0416 1.25 12ZM12 2.75C6.89137 2.75 2.75 6.89137 2.75 12C2.75 13.7933 3.25957 15.4653 4.14147 16.8817C4.34132 17.2027 4.39535 17.6074 4.2592 17.9818L3.43715 20.2425C3.3646 20.442 3.55803 20.6354 3.75754 20.5628L6.01816 19.7408C6.39258 19.6047 6.79731 19.6587 7.11828 19.8585C8.53471 20.7404 10.2067 21.25 12 21.25C17.1086 21.25 21.25 17.1086 21.25 12C21.25 6.89137 17.1086 2.75 12 2.75Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/>' },
{ act: 'copy-path', label: '复制路径', divider: true, svg: '<path d="M3 15.5V5.8A2.8 2.8 0 0 1 5.8 3h8.4A2.8 2.8 0 0 1 17 5.8V6M3 15.5A2.5 2.5 0 0 0 5.5 18H8"/><rect x="8" y="9" width="13" height="12" rx="3"/>' },
{ act: 'copy-relative-path', label: '复制相对路径', svg: '<path d="M3 15.5V5.8A2.8 2.8 0 0 1 5.8 3h8.4A2.8 2.8 0 0 1 17 5.8V6M3 15.5A2.5 2.5 0 0 0 5.5 18H8"/><rect x="8" y="9" width="13" height="12" rx="3"/>' },
{ act: 'reveal', label: '在 Finder 中显示', svg: '<path d="M3 11.2V7.5A3.5 3.5 0 0 1 6.5 4h2.6a1.5 1.5 0 0 1 1.1.5l1.6 1.8h5.7A3.5 3.5 0 0 1 21 9.8v1.4"/><path d="M3.2 11.2h17.6c1.2 0 1.7.8 1.4 2l-.8 5c-.3 1.8-1.1 2.6-2.7 2.6H5.3c-1.6 0-2.4-.8-2.7-2.6l-.8-5c-.3-1.2.2-2 1.4-2Z"/><path d="M9.5 16h5"/>' },
{ act: 'rename', label: '重命名', divider: true, svg: '<path d="M5 21h14M6 14l9.5-9.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/>' },
{ act: 'delete', label: '删除', svg: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' },
];
const treeContextMenu = document.createElement('div');
treeContextMenu.className = 'row-menu tree-context-menu';
treeContextMenu.setAttribute('role', 'menu');
treeContextMenu.hidden = true;
treeContextMenu.innerHTML = TREE_CONTEXT_ITEMS.map((item) =>
`<button class="row-menu-item" type="button" role="menuitem" data-tree-context-act="${item.act}"${item.divider ? ' data-divider' : ''}>` +
(item.icon || `<svg viewBox="0 0 24 24" class="ic">${item.svg}</svg>`) +
`<span>${item.label}</span></button>`
).join('');
document.body.appendChild(treeContextMenu);

let treeContextTarget = null;
let treeContextRow = null;

function closeTreeContextMenu() {
if (treeContextMenu.hidden) return;
treeContextMenu.classList.remove('open');
treeContextMenu.hidden = true;
if (treeContextRow) treeContextRow.classList.remove('context-open');
treeContextTarget = null;
treeContextRow = null;
}

function openTreeContextMenu(event, row, target, path = null) {
closeTreeContextMenu();
closeRowMenu();
treeContextTarget = { ...target, path };
treeContextRow = row;
row.classList.add('context-open');

treeContextMenu.querySelectorAll('[data-tree-context-act="modify"], [data-tree-context-act="share"], [data-tree-context-act="template"]').forEach(button => {
  button.hidden = !isArtifactNode(target.node);
});
treeContextMenu.hidden = false;
treeContextMenu.style.visibility = 'hidden';
treeContextMenu.style.left = '0px';
treeContextMenu.style.top = '0px';
treeContextMenu.style.transform = 'none';
placeWindowMenu(treeContextMenu, event.clientX, event.clientY, event.above ?? event.clientY - 4);
treeContextMenu.style.transform = '';
treeContextMenu.style.visibility = '';
requestAnimationFrame(() => treeContextMenu.classList.add('open'));
}

function treeRelativePath(target) {
return target.chain.slice(1).map((item) => item.name).join('/');
}

async function copyTreePath(text) {
try {
await navigator.clipboard.writeText(text);
} catch (error) {
console.warn('[CatPaw] 无法复制文件路径：', error);
}
}

function appendFileToConversation(node) {
const value = `@${node.name} `;
let input = prompt;
if (!fullscreenChat.hidden) input = activeFullscreenInput();
else if (!conversationPage.hidden) input = conversationPrompt;
if (input === conversationPrompt) conversationFileMentions.add(value.trimEnd());
input.value = `${input.value}${input.value && !/\s$/.test(input.value) ? ' ' : ''}${value}`;
input.dispatchEvent(new Event('input', { bubbles: true }));
input.focus();
}

function sourceForNode(node) {
if (!node) return '';
const preview = node.preview;
    if (preview && preview.kind === 'html') return preview.html;
    if (preview && preview.kind === 'markdown') return preview.text;
    if (preview && preview.kind === 'code') return preview.text;
    if (preview && preview.kind === 'image') {
      return `<!-- ${node.name}\n二进制图片文件不提供文本源码预览。 -->`;
    }
    return `// ${node.name}\n// 当前原型未载入该文件的源码内容。`;
  }

  function renderSourcePreview(node) {
    const lines = sourceForNode(node).split('\n');
    return `<ol class="source-preview">${lines.map((line) => `<li><code>${esc(line) || ' '}</code></li>`).join('')}</ol>`;
  }

  const TOOL_FILE_EMPTY = `<div class="tool-file-preview-empty" role="status">
    <svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/><path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/></svg>
    <strong>尚未选择文件</strong>
    <span>从右侧文件夹中选择一个文件打开</span>
  </div>`;

  function currentFileWorkspace() {
    return openWorkspaces.find((workspace) => workspace.id === activeWorkspace && workspace.kind === 'file');
  }

  function savePreviewHtml(hit, preview) {
    const doc = hit.textNode.ownerDocument;
    if (doc !== hit.host.querySelector('iframe')?.contentDocument) return;
    // Keep the surrounding document, including its doctype and comments.
    const serializer = new XMLSerializer();
    preview.html = Array.from(doc.childNodes, node =>
      node === doc.documentElement ? node.outerHTML : serializer.serializeToString(node)
    ).join('');
  }

  function supportsRenderedPreview(node) {
    return node?.preview && (node.preview.kind === 'html' || node.preview.kind === 'markdown');
  }

  const OPEN_WITH_ICONS = {
    browser: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#edf5ff" stroke="#3180dd"/><path d="M12 2.5c3 3 4.4 6.1 4.4 9.5S15 18.5 12 21.5C9 18.5 7.6 15.4 7.6 12S9 5.5 12 2.5ZM2.5 12h19" fill="none" stroke="#3180dd" stroke-width="1.4"/></svg>',
    word: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#2b69c9"/><path d="M7 7.5 9.3 17h1.9l1.5-5.6 1.5 5.6h1.9L18 7.5h-2l-1 6-1.5-6h-1.7l-1.6 6-1.1-6Z" fill="#fff"/></svg>',
    excel: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#218354"/><path d="m7 7.5 3.1 4.4L6.8 17h2.5l2.1-3.5 2.2 3.5h2.6l-3.5-5.2 3.1-4.3h-2.5l-1.8 2.9-1.9-2.9Z" fill="#fff"/></svg>',
    powerpoint: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#d84a2f"/><path d="M7 7.5h4.2c2.5 0 4 1.3 4 3.5 0 2.3-1.7 3.7-4.2 3.7H9.2V17H7Zm2.2 1.8v3.6h1.7c1.3 0 2.1-.6 2.1-1.8s-.8-1.8-2.1-1.8Z" fill="#fff"/></svg>',
    ide: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#25262b"/><path d="m9.5 8-4 4 4 4M14.5 8l4 4-4 4" fill="none" stroke="#74d99f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    terminal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#202124"/><path d="m6.5 8.5 3.5 3.5-3.5 3.5M12 16h5.5" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    finder: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#66aaf4"/><path d="M12 2v20M8.2 8.2c.9-1.8 2.1-3.1 3.8-4.3M7.5 14.5c2.8 2.3 6.2 2.3 9 0" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><circle cx="8.1" cy="10.2" r=".8" fill="#173b75"/><circle cx="15.9" cy="10.2" r=".8" fill="#173b75"/></svg>',
    preview: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" fill="#557de8"/><path d="M6.5 15.5 10 12l2.5 2.5 2-2 3 3M15.5 8.5h.01" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  function openWithConfig(node) {
    const ext = fileExtension(node?.name || '');
    if (['html', 'htm'].includes(ext)) return { primary: 'browser', label: '浏览器', apps: [['ide', 'CatPaw IDE'], ['browser', 'Safari']] };
    if (['ppt', 'pptx'].includes(ext)) return { primary: 'powerpoint', label: 'PowerPoint', apps: [['preview', 'Keynote'], ['ide', 'CatPaw IDE']] };
    if (['doc', 'docx'].includes(ext)) return { primary: 'word', label: 'Word', apps: [['preview', 'Pages'], ['ide', 'CatPaw IDE']] };
    if (['xls', 'xlsx'].includes(ext)) return { primary: 'excel', label: 'Excel', apps: [['preview', 'Numbers'], ['ide', 'CatPaw IDE']] };
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'pdf'].includes(ext)) return { primary: 'preview', label: '预览', apps: [['ide', 'CatPaw IDE']] };
    return { primary: 'ide', label: 'CatPaw IDE', apps: [['terminal', 'Terminal']] };
  }

  const FILE_ACTION_ICONS = {
    preview: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 5.5 4-5.5 4V8Z"/>',
    chat: '<path d="M15.75 12C15.75 12.4142 15.4142 12.75 15 12.75H12.75V15C12.75 15.4142 12.4142 15.75 12 15.75C11.5858 15.75 11.25 15.4142 11.25 15V12.75H9C8.58579 12.75 8.25 12.4142 8.25 12C8.25 11.5858 8.58579 11.25 9 11.25H11.25V9C11.25 8.58579 11.5858 8.25 12 8.25C12.4142 8.25 12.75 8.58579 12.75 9V11.25H15C15.4142 11.25 15.75 11.5858 15.75 12Z" fill="currentColor" stroke="none"/><path d="M1.25 12C1.25 6.06294 6.06294 1.25 12 1.25C17.9371 1.25 22.75 6.06294 22.75 12C22.75 17.9371 17.9371 22.75 12 22.75C9.9584 22.75 8.04768 22.1802 6.42072 21.1905L4.27015 21.9725C2.8736 22.4804 1.51963 21.1264 2.02746 19.7298L2.80949 17.5793C1.81985 15.9523 1.25 14.0416 1.25 12ZM12 2.75C6.89137 2.75 2.75 6.89137 2.75 12C2.75 13.7933 3.25957 15.4653 4.14147 16.8817C4.34132 17.2027 4.39535 17.6074 4.2592 17.9818L3.43715 20.2425C3.3646 20.442 3.55803 20.6354 3.75754 20.5628L6.01816 19.7408C6.39258 19.6047 6.79731 19.6587 7.11828 19.8585C8.53471 20.7404 10.2067 21.25 12 21.25C17.1086 21.25 21.25 17.1086 21.25 12C21.25 6.89137 17.1086 2.75 12 2.75Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/>',
    reveal: '<g transform="scale(1.3333)" style="stroke-width:1.125"><path d="M1.40625 8.71875V9C1.40625 12.182 1.40625 13.773 2.39476 14.7615C3.38328 15.75 4.97427 15.75 8.15625 15.75H9.84375C13.0257 15.75 14.6167 15.75 15.6052 14.7615C16.5938 13.773 16.5938 12.182 16.5938 9V8.71875M1.40625 8.71875V6.32344C1.40625 5.15031 1.40625 4.56375 1.55051 4.08631C1.87729 3.0048 2.72355 2.15854 3.80506 1.83176C4.2825 1.6875 4.86906 1.6875 6.04219 1.6875H7.03125C8.07548 1.6875 9.04039 2.24459 9.5625 3.14892C10.0846 4.05325 11.0495 4.61034 12.0938 4.61034H13.2779C14.2708 4.61034 14.7672 4.61034 15.1617 4.76428C15.7477 4.99294 16.2111 5.45643 16.4398 6.04238C16.5938 6.43687 16.5938 6.93332 16.5938 7.92621V8.71875M1.40625 8.71875H16.5938"/></g>',
    default: '<path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/><path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/>',
    open: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 9h18"/>',
  };

  function renderFileActionsMenu(view = 'main') {
    const node = currentFileWorkspace()?.node;
    if (!node) return;
    const config = openWithConfig(node);
    if (view === 'apps') {
      fileActionsMenu.setAttribute('aria-label', '打开方式');
      fileActionsMenu.innerHTML = `<button class="file-actions-item" type="button" role="menuitem" data-file-action="back">` +
        `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><span class="file-actions-label">打开方式</span></button>` +
        config.apps.map(([icon, label]) => `<button class="file-actions-item" type="button" role="menuitem" data-file-app="${esc(label)}">` +
          `<span class="file-actions-app-icon">${OPEN_WITH_ICONS[icon]}</span><span class="file-actions-label">${esc(label)}</span></button>`).join('');
      return;
    }
    fileActionsMenu.setAttribute('aria-label', '文件操作');
    fileActionsMenu.innerHTML = [
      ...(node.preview?.kind === 'ppt' && node.preview.referenceDemo ? [['preview', '预览']] : []),
      ['chat', '添加到对话'],
      ['reveal', '在文件夹显示'],
      ['default', '默认打开方式', config.label],
      ['open', '打开方式', '›'],
    ].map(([action, label, detail]) => `<button class="file-actions-item" type="button" role="menuitem" data-file-action="${action}"${action === 'default' ? ' data-divider' : ''}>` +
      `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true">${FILE_ACTION_ICONS[action]}</svg>` +
      `<span class="file-actions-label">${label}</span>${detail ? `<span class="file-actions-detail">${esc(detail)}</span>` : ''}</button>`).join('');
  }

  function setFileActionsMenu(open) {
    fileActions.classList.toggle('open', open);
    fileActionsMenu.hidden = !open;
    fileActionsTrigger.setAttribute('aria-expanded', String(open));
    if (open) renderFileActionsMenu();
  }

  function renderToolFileWorkspace(item) {
    if (!item || item.kind !== 'file') return;
    artifactSelection?.resetForPreview(webAnnotationOwner(item));
    const historyMode = item.previewMode === 'history';
    const treeVisible = fileTreeVisible;
    const canToggleMode = supportsRenderedPreview(item.node);
    const hasVisualPreview = Boolean(item.node?.preview && PREVIEWS[item.node.preview.kind]);
    if (canToggleMode && !historyMode && item.previewMode !== 'source') item.previewMode = 'rendered';
    if (item.node?.preview?.kind === 'image' && item.previewMode !== 'artifact') item.previewMode = 'rendered';
    workbench.classList.toggle('file-split', treeVisible);
    workbench.classList.toggle('file-preview-only', !treeVisible);
    syncWorkbenchWidth();
    requestAnimationFrame(syncResizeLayout);
    syncFileTreeToggle();
    const editing = canToggleMode && item.previewMode === 'source';
    toolFileHtmlCrop.hidden = editing || item.node?.preview?.kind !== 'html';
    toolFileModeToggle.hidden = historyMode || !canToggleMode || editing;
    toolFileModeToggle.textContent = item.node?.preview?.kind === 'html' ? '编辑' : '编辑代码';
    toolFileEditSave.hidden = !editing;
    toolFileEditDiscard.hidden = !editing;
    toolFileEditSave.disabled = !editing;
    toolFilePptActions.hidden = editing || !(item.node?.preview?.referenceDemo && item.node.preview.kind === 'ppt' && hasVisualPreview);
    toolFileWordActions.hidden = editing || !(item.node?.preview?.referenceDemo && item.node.preview.kind === 'word' && hasVisualPreview);
    toolFileShare.hidden = editing || !isArtifactNode(item.node);
    setFileActionsMenu(false);
    activeFilePath = treeVisible ? item.path || null : null;
    const previewTitle = item.node ? item.node.name + (item.node.artifactVersion ? ` · 第 ${item.node.artifactVersion} 版` : '') : '选择文件';
    if (item.node?.preview?.kind === 'html') {
      // Keep edits to the annotated filename local to this rendered preview.
      const label = document.createElement('span');
      label.textContent = previewTitle;
      toolFilePreviewTitle.replaceChildren(label);
    } else toolFilePreviewTitle.textContent = previewTitle;
    const historyToggle = document.getElementById('toolFileHistoryToggle');
    historyToggle.hidden = item.node?.name !== '门店履约异常明细.xlsx';
    historyToggle.textContent = historyMode ? '返回文件预览' : '版本记录';
    historyToggle.setAttribute('aria-pressed', String(historyMode));
    document.querySelectorAll('.artifact-version-tag').forEach(tag => tag.setAttribute('aria-expanded', String(historyMode && rightPanel === 'tools')));
    fileActions.hidden = editing || !item.node;
    toolFilePreviewBody.classList.toggle('is-version-history', historyMode);
    if (historyMode) toolFilePreviewBody.innerHTML = renderArtifactHistory(item.historySelectedVersion);
    else if (!item.node) toolFilePreviewBody.innerHTML = TOOL_FILE_EMPTY;
    else if (hasVisualPreview && item.previewMode !== 'source') {
      toolFilePreviewBody.innerHTML = PREVIEWS[item.node.preview.kind](item.node.preview, item);
    } else if (item.previewMode === 'artifact') {
      toolFilePreviewBody.innerHTML = previewFallback(item.node);
    } else if (editing) {
      toolFilePreviewBody.innerHTML = '<textarea class="source-editor" aria-label="编辑文件源码" spellcheck="false"></textarea>';
      toolFilePreviewBody.querySelector('.source-editor').value = item.sourceDraft ?? sourceForNode(item.node);
    } else {
      toolFilePreviewBody.innerHTML = renderSourcePreview(item.node);
    }
    toolFilePreviewBody.scrollTop = 0;
    renderToolTree();
    syncAnnotationMarkers();
  }

  function openFileWorkspace(node, chain, options) {
    // 目录树、产物面板和对话产物共用同一组页签。同一个文件再次打开时
    // 激活已有页签；不同文件各占一张，并一直保留到用户手动关闭。
    let item = openWorkspaces.find((workspace) => workspace.kind === 'file' && workspace.node === node);
    if (!item) {
      item = openWorkspaces.find((workspace) => workspace.kind === 'file' && !workspace.node);
    }
    if (!item) {
      item = makeFileWorkspace();
      openWorkspaces.push(item);
    }

    item.node = node;
    item.chain = chain.slice();
    item.path = options.path;
    item.title = node.name;
    if (item.sourceDraft === undefined) item.previewMode = options.previewMode;
    rememberRecentFile(node, chain);

    if (rightPanel !== 'tools') {
      openingFileWorkspace = true;
      try { setRightPanel('tools'); }
      finally { openingFileWorkspace = false; }
    }
    activateWorkspace(item.id);
    return item;
  }

  function openToolFile(node, chain, path) {
    openFileWorkspace(node, chain, {
      path,
      previewMode: node?.preview ? 'rendered' : 'source',
    });
  }

  function renderProcessTerminal(item) {
    const terminal = workbench.querySelector('[data-pane="terminal"] .term');
    if (!item.backgroundProcess) { terminal.innerHTML = defaultTerminalMarkup; return; }
    const {title, status} = item.backgroundProcess;
    const output = title.includes('汇总') ? '正在汇总各区域履约指标…' : title.includes('缺失') ? '正在检查缺失时间戳和订单记录…' : '正在整理明细并写入导出文件…';
    terminal.innerHTML = `<span class="t-path">${esc(title)}</span>\n<span class="t-prompt">❯</span> 后台任务日志 · 演示\n\n<span class="t-ok">✓</span> 任务已启动\n<span class="t-ok">✓</span> 已载入本周门店履约数据\n\n${status === '已完成' ? '<span class="t-ok">✓ 处理完成，结果已交回当前对话。</span>' : status === '已终止' ? '任务已终止。' : esc(output)+'\n<span class="cursor"></span>'}`;
  }
  window.openBackgroundProcessWorkspace = (button) => {
    const title = button.dataset.backgroundTitle;
    let item = openWorkspaces.find(entry => entry.kind === 'terminal' && entry.owner === activeConversationTask && entry.backgroundProcess?.title === title);
    if (!item) {
      openWorkspaces = openWorkspaces.filter(entry => !(entry.kind === 'file' && entry.implicit && !entry.node));
      item = {id:`terminal-${++workspaceSeq}`, kind:'terminal', title, owner:activeConversationTask};
      openWorkspaces.push(item);
    }
    item.backgroundProcess = {title, status:button.dataset.agentStatus};
    fileTreeVisible = false;
    workbenchExpanded = false;
    if (rightPanel !== 'tools') {
      openingFileWorkspace = true;
      try { setRightPanel('tools'); } finally { openingFileWorkspace = false; }
    }
    activateWorkspace(item.id);
    setSummaryOpen(false);
  };

  window.openSubagentWorkspace = (button) => {
    const title = button.dataset.summaryAgent;
    const teamPath = button.dataset.etPath;
    const teamKey = teamPath === undefined ? undefined : button.dataset.etRound + '/' + teamPath;
    const mixedRound = [teamDemo.mixedReview,teamDemo.mixedProcessReview].find(round=>round.id === button.dataset.etRound);
    const mixedReview = Boolean(mixedRound);
    const overviewPartner = button.dataset.etRound === overviewPartnerRound.id;
    const owner = overviewPartner ? overviewTask : mixedReview ? (mixedRound === teamDemo.mixedProcessReview ? expertAgentProcessTask : expertAgentTask) : teamKey === undefined ? activeConversationTask : expertTeamTask;
    let item = openWorkspaces.find(entry => entry.kind === 'subagent' && entry.owner === owner && entry.title === title && entry.teamKey === teamKey);
    if (!item) {
      openWorkspaces = openWorkspaces.filter(entry => !(entry.kind === 'file' && entry.implicit && !entry.node));
      const pane = document.createElement('section');
      item = {id: `subagent-${++workspaceSeq}`, kind:'subagent', title, owner, pane, teamKey};
      pane.className = 'wb-pane subagent-workspace-pane';
      pane.dataset.pane = 'subagent';
      pane.dataset.workspaceId = item.id;
      workbench.append(pane);
      openWorkspaces.push(item);
      if (overviewPartner) {
        const idx = Number(teamPath);
        const status = button.dataset.status || '进行中';
        pane.innerHTML = teamDemo.panel(overviewPartnerRound, String(idx), status !== '已完成', null, status);
      } else if (teamKey !== undefined) {
        const round = mixedReview ? mixedRound : teamDemo.rounds[Number(button.dataset.etRound)];
        pane.innerHTML = teamDemo.panel(round,teamPath,mixedReview || (round === teamFlow.round && teamFlow.phase === 2),renderMessageMeta);
        pane.addEventListener('click', event => {
          const toggle = event.target.closest('[data-et-panel-toggle]');
          if (toggle) {
            const box = toggle.closest('[data-et-panel-disclosure]');
            const open = box.classList.toggle('is-open');
            toggle.setAttribute('aria-expanded', String(open));
            return;
          }
          const child = event.target.closest('[data-et-path], .slt-dispatch-mention, .slt-member-status-row');
          if (!child) return;
          if ((child.matches('.slt-dispatch-mention') || child.matches('.slt-member-status-row')) && !child.dataset.etPath) {
            const parentNode = teamPath.split('.').map(Number).reduce((p, i) => p?.children?.[i], round.root);
            const idx = (parentNode?.children || []).findIndex(c => c.name === child.dataset.summaryAgent);
            if (idx >= 0) {
              child.dataset.etRound = String(round.id);
              child.dataset.etPath = teamPath + '.' + idx;
            }
          }
          window.openSubagentWorkspace(child);
        });
      } else openSubagentConversation(button, pane, () => {
        if (activeConversationTask !== owner) setConversationOpen(true, owner);
        if (workbenchExpanded) activateWorkspace(CONVERSATION_TAB_ID);
        else conversationPrompt.focus({preventScroll:true});
      });
    }
    item.avatarSrc = button.querySelector('.background-subagent-avatar, .stage-agent-avatar')?.getAttribute('src') || button.dataset.agentAvatar || item.avatarSrc || demoAgentAvatarSrc(0);
    fileTreeVisible = false;
    if (rightPanel !== 'tools') {
      openingFileWorkspace = true;
      try { setRightPanel('tools'); } finally { openingFileWorkspace = false; }
    }
    activateWorkspace(item.id);
    setSummaryOpen(false);
  };

  function openArtifactPreview(node, chain, { fromConversation = false } = {}) {
    // 对话产物和摘要产物都是预览入口：先关闭共享目录树，再激活文件页签。
    if (fromConversation) workbenchExpanded = false;
    fileTreeVisible = false;
    openFileWorkspace(node, chain, {
      path: null,
      previewMode: 'artifact',
    });
  }

  document.addEventListener('slt-open-report', event => {
    const node = window.CatPawSanlitunFiles.find(file => file.name === event.detail.name);
    if (!node) return;
    const folder = FOLDERS.find(folder => folder.id === 'expert-team');
    openArtifactPreview(node, [folder, node], {fromConversation:true});
  });

  function taskForArtifact(chain) {
    const name = chain?.at(-1)?.name;
    return [...conversationExamples].find(([, example]) => example.folderId === chain?.[0]?.id && example.files.includes(name))?.[0] || null;
  }

  function ensureArtifactConversation(task) {
    if (!task || (!conversationPage.hidden && activeConversationTask === task)) return;
    const item = currentFileWorkspace();
    if (rightPanel === 'tools' && webAnnotationOwner(item)) {
      setConversationOpen(true, task, { keepFilePreview: true });
      return;
    }
    const expanded = workbenchExpanded;
    const scrollTop = toolFilePreviewBody.scrollTop;
    setConversationOpen(true, task);
    if (item?.node) openArtifactPreview(item.node,item.chain);
    if (expanded) setWorkbenchExpanded(true);
    toolFilePreviewBody.scrollTop = scrollTop;
  }

  function stageFileAnnotation(ref, focus = true) {
    if (!ref.task) {
      window.alert('此文件尚未关联到任务对话，批注已保留。');
      return false;
    }
    ensureArtifactConversation(ref.task);
    artifactSelection.restoreDraft([ref], ref.task);
    if (focus) (fullscreenChat.hidden ? conversationPrompt : fullscreenChatInput).focus({preventScroll:true});
    return true;
  }

  function sendFullscreenFileRequest() {
    const text = fullscreenChatInput.value.trim();
    const item = currentFileWorkspace();
    const task = taskForArtifact(item?.chain);
    const references = artifactSelection?.entries(task || activeConversationTask).slice() || [];
    if ((!text && !references.length) || !item?.node) return;
    if (!task) {
      window.alert('此文件尚未关联到示例任务，无法发送到任务对话。输入内容已保留。');
      return;
    }
    if (activeConversationTask !== task || conversationPage.hidden) {
      setConversationOpen(true, task, {keepFilePreview:true});
    }
    const reference = `@${item.node.name}`;
    const message = { text: text.startsWith(reference) ? text.slice(reference.length).trim() : text,
      attachments: references.length ? [] : [{ node: item.node, chain: item.chain }], references };
    beginConversationTurn(message);
    artifactSelection?.clear(task);
    fullscreenChatInput.value = '';
    fullscreenChatInput.dispatchEvent(new Event('input', { bubbles: true }));
    fullscreenChatInput.focus({preventScroll:true});
  }

  function modifyArtifact(node, chain) {
    const task = taskForArtifact(chain);
    if (!task) {
      window.alert('此文件尚未关联到示例任务，当前原型无法将修改要求发往对话。');
      return;
    }
    setSummaryOpen(false);
    setConversationOpen(true, task);
    openArtifactPreview(node, chain);
    if (content.classList.contains('wb-expanded')) {
      // 主动全屏阅读时保留原预览；先收起工具区，让对话输入可见。
      setWorkbench(false);
    } else {
      setWorkbenchExpanded(false);
    }
    conversationPrompt.value = `${conversationPrompt.value.trimEnd()}${conversationPrompt.value ? '\n' : ''}@${node.name} 请修改：`;
    resizeConversationPrompt();
    conversationPrompt.focus();
    conversationPrompt.setSelectionRange(conversationPrompt.value.length, conversationPrompt.value.length);
  }

  const artifactShareAccess = document.getElementById('artifactShareAccess');
  const artifactSharePeople = document.getElementById('artifactSharePeople');
  const artifactShareHome = document.getElementById('artifactShareHome');
  const artifactShareMembers = document.getElementById('artifactShareMembers');
  const artifactShareBack = document.getElementById('artifactShareBack');
  const artifactShareClose = document.getElementById('artifactShareClose');
  const artifactShareTitle = document.getElementById('artifactShareTitle');
  const artifactShareMemberCount = document.getElementById('artifactShareMemberCount');
  const artifactShareMemberList = document.getElementById('artifactShareMemberList');
  const artifactShareMemberFeedback = document.getElementById('artifactShareMemberFeedback');
  const artifactSharePermission = document.getElementById('artifactSharePermission');
  const artifactShareFeedback = document.getElementById('artifactShareFeedback');
  const exampleShareMembers = [
    { name: '李白', avatar: '李', color: 'blue' },
    { name: '王安石', avatar: '王', color: 'indigo' },
    { name: '柳宗元', avatar: '柳', color: 'pink' }
  ];
  let shareMembers = [];

  function renderShareMembers() {
    artifactShareMemberCount.textContent = `成员 · ${shareMembers.length}位`;
    artifactShareMemberList.innerHTML = shareMembers.map((member, index) =>
      `<li class="share-member-row"><span class="share-avatar ${member.color}" aria-hidden="true">${member.avatar}</span>` +
      `<span class="share-member-name">${member.name}</span>` +
      `<button class="share-member-remove" type="button" data-share-member-index="${index}" aria-label="移除${member.name}">` +
      `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6"/></svg></button></li>`
    ).join('');
    if (!shareMembers.length) artifactShareMemberList.innerHTML = '<li class="share-member-empty">暂无成员</li>';
    artifactSharePeople.innerHTML = shareMembers.slice(0, 2).map((member) =>
      `<span class="share-avatar ${member.color}" aria-hidden="true">${member.avatar}</span>`
    ).join('') + (shareMembers.length > 2 ? `<span class="share-avatar extra" aria-hidden="true">+${shareMembers.length - 2}</span>` : '') +
      `<span class="share-access-names">${shareMembers.length ? shareMembers.slice(0, 2).map((member) => member.name).join('、') + (shareMembers.length > 2 ? '等人' : '') : '暂无成员'}</span>`;
  }

  function setShareView(view) {
    const isMembers = view === 'members';
    artifactShareHome.hidden = isMembers;
    artifactShareMembers.hidden = !isMembers;
    artifactShareBack.hidden = !isMembers;
    artifactShareClose.hidden = isMembers;
    artifactShareTitle.textContent = isMembers ? '成员列表' : '分享';
    artifactShareAccess.setAttribute('aria-expanded', String(isMembers));
    (isMembers ? artifactShareBack : artifactShareAccess).focus({ preventScroll: true });
  }

  function shareArtifact(node) {
    document.getElementById('artifactShareFile').textContent = node.name;
    document.getElementById('artifactShareFileIcon').innerHTML = summaryArtifactIcon(artifactType(node));
    shareMembers = exampleShareMembers.map((member) => ({ ...member }));
    renderShareMembers();
    artifactSharePermission.value = 'view';
    artifactShareFeedback.hidden = true;
    artifactShareFeedback.textContent = '';
    artifactShareMemberFeedback.hidden = true;
    artifactShareMemberFeedback.textContent = '';
    artifactShareHome.hidden = false;
    artifactShareMembers.hidden = true;
    artifactShareBack.hidden = true;
    artifactShareClose.hidden = false;
    artifactShareTitle.textContent = '分享';
    artifactShareAccess.setAttribute('aria-expanded', 'false');
    artifactShareDialog.showModal();
  }
  toolFileShare.addEventListener('click', () => {
    const node = currentFileWorkspace()?.node;
    if (isArtifactNode(node)) shareArtifact(node);
  });
  artifactShareAccess.addEventListener('click', () => setShareView('members'));
  artifactShareBack.addEventListener('click', () => setShareView('home'));
  artifactShareMemberList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-share-member-index]');
    if (!button) return;
    const index = Number(button.dataset.shareMemberIndex);
    const [removed] = shareMembers.splice(index, 1);
    if (!removed) return;
    renderShareMembers();
    artifactShareMemberFeedback.textContent = `已从当前预览移除${removed.name}，实际访问权限未更改。`;
    artifactShareMemberFeedback.hidden = false;
    const nextButton = artifactShareMemberList.querySelectorAll('.share-member-remove')[Math.min(index, shareMembers.length - 1)];
    (nextButton || artifactShareBack).focus({ preventScroll: true });
  });
  function showShareFeedback(message) {
    artifactShareFeedback.textContent = message;
    artifactShareFeedback.hidden = false;
  }
  artifactSharePermission.addEventListener('change', () => {
    showShareFeedback(`已选择${artifactSharePermission.selectedOptions[0].textContent}（仅用于界面预览，实际权限未更改）。`);
  });
  artifactShareDialog.querySelectorAll('[data-share-channel]').forEach((button) => {
    button.addEventListener('click', () => showShareFeedback(`当前原型尚未接入${button.dataset.shareChannel}分享，未发送文件。`));
  });
  document.getElementById('artifactShareCopy').addEventListener('click', () => {
    showShareFeedback('当前原型尚未生成文件分享链接，未复制任何内容。');
  });
  artifactShareClose.addEventListener('click', () => artifactShareDialog.close());
  artifactShareDialog.addEventListener('click', (event) => {
    if (event.target === artifactShareDialog) artifactShareDialog.close();
  });
  let toolTreeScrollTimer;
  toolFileTree.addEventListener('scroll', () => {
    toolFileTree.classList.add('is-scrolling');
    clearTimeout(toolTreeScrollTimer);
    toolTreeScrollTimer = setTimeout(() => toolFileTree.classList.remove('is-scrolling'), 650);
  }, { passive: true });

  toolTreeSearch.addEventListener('input', () => {
    toolTreeQuery = toolTreeSearch.value.trim().toLocaleLowerCase();
    toolTreeSearchClear.hidden = !toolTreeQuery;
    renderToolTree();
  });

  toolTreeSearchClear.addEventListener('click', () => {
    toolTreeSearch.value = '';
    toolTreeQuery = '';
    toolTreeSearchClear.hidden = true;
    renderToolTree();
    toolTreeSearch.focus();
  });

  toolFileModeToggle.addEventListener('click', () => {
    const item = currentFileWorkspace();
    if (!item || !supportsRenderedPreview(item.node)) return;
    item.sourceDraft ??= sourceForNode(item.node);
    item.previewMode = 'source';
    renderToolFileWorkspace(item);
    toolFilePreviewBody.querySelector('.source-editor')?.focus();
  });


  toolFilePreviewBody.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-word-action="bold"],[data-word-action="italic"],[data-word-action="underline"],[data-word-action="undo"],[data-word-action="redo"]')) event.preventDefault();
  });

  toolFilePreviewBody.addEventListener('click', (event) => {
    const item = currentFileWorkspace();
    if (!item?.node?.preview) return;
    const wordAction = event.target.closest('[data-word-action]');
    if (wordAction) {
      const action = wordAction.dataset.wordAction;
      if (action === 'toggle-tools') {
        item.wordToolsExpanded = !item.wordToolsExpanded;
        const drawer = toolFilePreviewBody.querySelector('.word-edit-drawer');
        drawer.hidden = !item.wordToolsExpanded;
        wordAction.setAttribute('aria-expanded', String(item.wordToolsExpanded));
        wordAction.setAttribute('aria-label', `${item.wordToolsExpanded ? '收起' : '展开'}编辑工具`);
        wordAction.title = wordAction.getAttribute('aria-label');
      } else if (action === 'edit') {
        item.wordEditing = !item.wordEditing;
        wordAction.setAttribute('aria-pressed', String(item.wordEditing));
        wordAction.textContent = item.wordEditing ? '完成编辑' : '编辑文字';
        toolFilePreviewBody.querySelectorAll('[data-word-paragraph]').forEach(paragraph => {
          paragraph.contentEditable = String(item.wordEditing);
          if (item.wordEditing) { paragraph.setAttribute('role', 'textbox'); paragraph.setAttribute('aria-multiline', 'true'); }
          else { paragraph.removeAttribute('role'); paragraph.removeAttribute('aria-multiline'); }
        });
      } else if (item.wordEditing && ['undo', 'redo', 'bold', 'italic', 'underline'].includes(action)) {
        document.execCommand(action, false, null);
      }
      return;
    }
    const zoom = event.target.closest('[data-office-zoom]');
    if (zoom) {
      item.officeZoom = Math.min(140, Math.max(70, (item.officeZoom || 100) + Number(zoom.dataset.officeZoom)));
      toolFilePreviewBody.querySelector('.word-page').style.setProperty('--office-zoom', item.officeZoom / 100);
      toolFilePreviewBody.querySelector('.office-zoom span').textContent = `${item.officeZoom}%`;
    }
    const sheetButton = event.target.closest('[data-excel-sheet]');
    if (sheetButton) {
      item.officeSheet = Number(sheetButton.dataset.excelSheet);
      item.officeFilter = '';
      renderToolFileWorkspace(item);
    }
    if (event.target.matches('[data-excel-add]')) {
      const sheet = item.node.preview.sheets[item.officeSheet || 0];
      sheet.rows.push(sheet.columns.map(() => ''));
      item.officeFilter = '';
      item.officeEdited = true;
      renderToolFileWorkspace(item);
      toolFilePreviewBody.querySelector(`[data-excel-row="${sheet.rows.length - 1}"][data-excel-column="0"]`)?.focus();
    }
    const cell = event.target.closest('.excel-grid td[data-excel-address]');
    if (cell && !item.node.preview.referenceDemo) selectExcelCell(cell);
  });

  function selectExcelCell(cell) {
    toolFilePreviewBody.querySelector('.excel-grid td.selected')?.classList.remove('selected');
    cell.classList.add('selected');
    toolFilePreviewBody.querySelector('[data-excel-address]:not(td)').textContent = cell.dataset.excelAddress;
    toolFilePreviewBody.querySelector('[data-excel-value]').textContent = cell.textContent;
  }

  function editExcelCell(cell) {
    const item = currentFileWorkspace();
    if (item?.node?.preview?.referenceDemo) return;
    if (!item || cell.dataset.excelColumn === '5' && (item.officeSheet || 0) === 0) return;
    if (cell.querySelector('input')) return;
    selectExcelCell(cell);
    const sheet = item.node.preview.sheets[item.officeSheet || 0];
    const row = Number(cell.dataset.excelRow);
    const column = Number(cell.dataset.excelColumn);
    const input = document.createElement('input');
    input.className = 'excel-cell-input';
    input.value = sheet.rows[row][column];
    cell.textContent = '';
    cell.append(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (commit) => {
      if (done) return;
      done = true;
      if (commit && input.value !== sheet.rows[row][column]) {
        sheet.rows[row][column] = input.value;
        item.officeEdited = true;
      }
      renderToolFileWorkspace(item);
      const next = toolFilePreviewBody.querySelector(`[data-excel-row="${row}"][data-excel-column="${column}"]`);
      next?.focus();
      if (next) selectExcelCell(next);
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        finish(event.key === 'Enter');
      }
    });
    input.addEventListener('blur', () => finish(true));
  }

  toolFilePreviewBody.addEventListener('dblclick', (event) => {
    const cell = event.target.closest('.excel-grid td');
    if (cell) editExcelCell(cell);
  });
  toolFilePreviewBody.addEventListener('keydown', (event) => {
    if (event.target.matches('.excel-grid td') && (event.key === 'Enter' || event.key === 'F2')) {
      event.preventDefault();
      editExcelCell(event.target);
    }
  });

  toolFilePreviewBody.addEventListener('input', (event) => {
    if (event.target.matches('[data-excel-filter]')) {
      const item = currentFileWorkspace();
      item.officeFilter = event.target.value;
      const caret = event.target.selectionStart;
      renderToolFileWorkspace(item);
      const filter = toolFilePreviewBody.querySelector('[data-excel-filter]');
      filter.focus();
      filter.setSelectionRange(caret, caret);
      return;
    }
    const paragraph = event.target.closest('[data-word-paragraph]');
    if (paragraph) {
      const item = currentFileWorkspace();
      item.node.preview.sections[Number(paragraph.dataset.wordSection)].paragraphs[Number(paragraph.dataset.wordParagraph)] = paragraph.textContent;
      item.officeEdited = true;
      toolFilePreviewBody.querySelector('.office-status').textContent = '已编辑 · 当前会话';
      return;
    }
    if (!event.target.matches('.source-editor')) return;
    const item = currentFileWorkspace();
    if (!item) return;
    item.sourceDraft = event.target.value;
    renderWorkspaceTabs();
  });

  function saveFileDraft(item) {
    if (item?.sourceDraft === undefined || !supportsRenderedPreview(item.node)) return false;
    const preview = item.node.preview;
    if (preview.kind === 'html') preview.html = item.sourceDraft;
    else preview.text = item.sourceDraft;
    delete item.sourceDraft;
    item.previewMode = 'rendered';
    return true;
  }

  toolFileEditSave.addEventListener('click', () => {
    const item = currentFileWorkspace();
    if (!saveFileDraft(item)) return;
    renderWorkspaceTabs();
    renderToolFileWorkspace(item);
  });

  toolFileEditDiscard.addEventListener('click', () => {
    const item = currentFileWorkspace();
    if (!item || !supportsRenderedPreview(item.node)) return;
    delete item.sourceDraft;
    item.previewMode = 'rendered';
    renderWorkspaceTabs();
    renderToolFileWorkspace(item);
  });

  function currentFileAbsolutePath() {
    const item = currentFileWorkspace();
    if (!item?.node) return '';
    const folder = item.chain?.[0] || activeToolFolder();
    const relativePath = (item.chain || []).slice(1).map((node) => node.name).join('/') || item.node.name;
    return `${folder.path.replace(/\/$/, '')}/${relativePath}`;
  }

  function showFileDetails(title, body) {
    fileDetailsTitle.textContent = title;
    fileDetailsContent.innerHTML = body;
    fileDetailsDialog.showModal();
  }

  function pathForFile(folder, node, parent = 'root') {
    for (const [index, child] of (folder.files || []).entries()) {
      const path = `${parent}.${index}`;
      if (child === node) return path;
      const nested = pathForFile(child, node, path);
      if (nested) return nested;
    }
    return null;
  }

  function revealCurrentFile() {
    const item = currentFileWorkspace();
    if (!item?.node) return;
    const folder = item.chain?.[0] || activeToolFolder();
    const path = pathForFile(folder, item.node);
    if (!path) {
      showFileDetails('在文件夹显示', '<p>当前原型没有此文件对应的目录位置，暂时无法定位。</p>');
      return;
    }
    if (folder.id !== activeToolFolder().id) selectFolder(folder.id);
    // 展开文件所在的层级，并在右侧目录树中选中对应条目。
    const parts = path.split('.');
    for (let i = 1; i < parts.length; i += 1) toolTreeExpanded.add(parts.slice(0, i).join('.'));
    item.path = `${folder.id}:${path}`;
    fileTreeVisible = true;
    keepWorkbenchVisibleDuringTransition();
    renderToolFileWorkspace(item);
    requestAnimationFrame(() => toolFileTree.querySelector('.tool-tree-row.selected')?.scrollIntoView({ block: 'nearest' }));
  }

  function openCurrentFileWith(appName) {
    const item = currentFileWorkspace();
    if (!item?.node) return;
    showFileDetails('打开文件', `<p>将使用 ${esc(appName)} 打开「${esc(item.node.name)}」。</p><p>当前是交互原型，尚未连接本地应用，未实际打开文件。</p>`);
  }

  fileActionsTrigger.addEventListener('click', (event) => {
    event.stopPropagation();
    setFileActionsMenu(fileActionsMenu.hidden);
    if (!fileActionsMenu.hidden) fileActionsMenu.querySelector('[role="menuitem"]')?.focus();
  });
  fileActionsMenu.addEventListener('click', (event) => {
    const target = event.target.closest('[data-file-app], [data-file-action]');
    if (!target) return;
    event.stopPropagation();
    const item = currentFileWorkspace();
    if (!item?.node) return;
    const action = target.dataset.fileAction;
    if (action === 'open' || action === 'back') {
      renderFileActionsMenu(action === 'open' ? 'apps' : 'main');
      fileActionsMenu.querySelector('[role="menuitem"]')?.focus();
      return;
    }
    setFileActionsMenu(false);
    if (target.dataset.fileApp) openCurrentFileWith(target.dataset.fileApp);
    else if (action === 'preview') { fileActionsTrigger.focus({ preventScroll: true }); artifactSelection?.previewPpt(); }
    else if (action === 'chat') appendFileToConversation(item.node);
    else if (action === 'reveal') revealCurrentFile();
    else if (action === 'default') openCurrentFileWith(openWithConfig(item.node).label);
  });
  fileActionsMenu.addEventListener('keydown', (event) => {
    const items = Array.from(fileActionsMenu.querySelectorAll('[role="menuitem"]'));
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && fileActionsMenu.getAttribute('aria-label') === '打开方式') {
      event.preventDefault();
      renderFileActionsMenu();
      fileActionsMenu.querySelector('[data-file-action="open"]')?.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!fileActions.contains(event.target)) setFileActionsMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || fileActionsMenu.hidden) return;
    setFileActionsMenu(false);
    fileActionsTrigger.focus();
  });
  document.getElementById('fileDetailsClose').addEventListener('click', () => fileDetailsDialog.close());
  fileDetailsDialog.addEventListener('click', (event) => {
    if (event.target === fileDetailsDialog) fileDetailsDialog.close();
  });

toolFileTree.addEventListener('click', (e) => {
const row = e.target.closest('[data-tree-path]');
if (!row) return;
closeTreeContextMenu();
const path = row.dataset.treePath;
const target = treeNodeAtPath(path);
if (!target) return;
if (row.dataset.treeFolder === 'true') {
if (toolTreeExpanded.has(path)) toolTreeExpanded.delete(path);
else toolTreeExpanded.add(path);
renderToolTree();
return;
}
openToolFile(target.node, target.chain, `${activeToolFolder().id}:${path}`);
});

toolFileTree.addEventListener('contextmenu', (e) => {
const row = e.target.closest('[data-tree-path]');
if (!row || row.dataset.treeFolder === 'true') return;
const path = row.dataset.treePath;
const target = treeNodeAtPath(path);
if (!target) return;
e.preventDefault();
e.stopPropagation();
openTreeContextMenu(e, row, target, path);
});

treeContextMenu.addEventListener('click', async (e) => {
const item = e.target.closest('[data-tree-context-act]');
if (!item || !treeContextTarget) return;
const target = treeContextTarget;
const node = target.node;
const relativePath = treeRelativePath(target);
const absolutePath = `${target.chain[0].path.replace(/\/$/, '')}/${relativePath}`;
closeTreeContextMenu();

switch (item.dataset.treeContextAct) {
case 'modify':
modifyArtifact(node, target.chain);
break;
case 'share':
shareArtifact(node);
break;
case 'template':
createTemplateFromArtifact(node, target.chain);
break;
case 'chat':
appendFileToConversation(node);
break;
case 'copy-path':
await copyTreePath(absolutePath);
break;
case 'copy-relative-path':
await copyTreePath(relativePath);
break;
case 'reveal':
console.log('[CatPaw] 在 Finder 中显示：', absolutePath);
break;
case 'rename': {
const nextName = window.prompt('重命名文件', node.name)?.trim();
if (!nextName || nextName === node.name) break;
node.name = nextName;
openWorkspaces.forEach((workspace) => {
if (workspace.node === node) workspace.title = nextName;
});
renderWorkspaceTabs();
const active = currentFileWorkspace();
if (active) renderToolFileWorkspace(active);
else renderToolTree();
renderSummaryContents();
break;
}
case 'delete':
if (!window.confirm(`确定删除“${node.name}”吗？`)) break;
const parent = target.chain.at(-2);
const index = parent?.files?.indexOf(node) ?? -1;
if (index < 0) break;
parent.files.splice(index, 1);
recentOpenedFiles = recentOpenedFiles.filter((entry) => entry.node !== node);
openWorkspaces.forEach((workspace) => {
if (workspace.node !== node) return;
workspace.node = null;
workspace.chain = [];
workspace.path = null;
workspace.title = '打开文件';
workspace.previewMode = 'source';
});
renderWorkspaceTabs();
const active = currentFileWorkspace();
if (active) renderToolFileWorkspace(active);
else renderToolTree();
renderSummaryContents();
break;
default:
break;
}
});

document.addEventListener('mousedown', (e) => {
if (!treeContextMenu.contains(e.target)) closeTreeContextMenu();
}, true);
document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') closeTreeContextMenu();
});
window.addEventListener('scroll', closeTreeContextMenu, true);
window.addEventListener('resize', closeTreeContextMenu);

  toolFolderBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setToolFolderOpen(!toolFolderPicker.classList.contains('open'));
  });

  toolFolderMenu.addEventListener('click', (e) => {
    const option = e.target.closest('[data-tool-folder-id]');
    if (!option) return;
    selectFolder(option.dataset.toolFolderId);
    setToolFolderOpen(false);
  });

  document.addEventListener('click', (e) => {
    if (!toolFolderPicker.contains(e.target)) setToolFolderOpen(false);
  });

  fileTreeToggle.addEventListener('click', () => {
    const panelVisible = content.classList.contains('wb-open') && !content.classList.contains('wb-auto-collapsed');
    if (rightPanel === 'tree' && panelVisible) {
      setRightPanel(null);
      return;
    }
    if (rightPanel === 'landing' && panelVisible) {
      fileTreeVisible = !fileTreeVisible;
      if (fileTreeVisible) keepWorkbenchVisibleDuringTransition();
      workbench.classList.toggle('file-split', fileTreeVisible);
      workbench.classList.toggle('file-preview-only', !fileTreeVisible);
      syncWorkbenchWidth();
      syncResizeLayout();
      return;
    }
    if (rightPanel === 'tools' && panelVisible) {
      fileTreeVisible = !fileTreeVisible;
      if (fileTreeVisible) keepWorkbenchVisibleDuringTransition();
      if (currentFileWorkspace()) renderToolFileWorkspace(currentFileWorkspace());
      else {
        workbench.classList.toggle('file-split', fileTreeVisible);
        workbench.classList.toggle('file-preview-only', !fileTreeVisible);
        syncResizeLayout();
      }
      return;
    }
    // 未打开工具工作区时只呈现文件树，不附带页签或预览。
    renderToolTree();
    setRightPanel('tree');
  });

  renderToolTree();
  activateWorkspace('file-default', false);
  renderWorkbenchLandingRecents();

  /* ---------- 5.6 案例详情弹窗 ----------
     所有卡片共用一个 dialog：卡片只保存当前场景内的索引，打开时再从
     单一数据源读取标题、类型、Prompt 和视觉图，避免在 DOM 中复制长文本。 */
  const caseDialog = document.getElementById('caseDialog');
  const caseDialogClose = document.getElementById('caseDialogClose');
  const caseDialogVisual = document.getElementById('caseDialogVisual');
  const caseDialogType = document.getElementById('caseDialogType');
  const caseDialogTitle = document.getElementById('caseDialogTitle');
  const caseDialogPrompt = document.getElementById('caseDialogPrompt');
  const caseDialogPromptCopy = document.getElementById('caseDialogPromptCopy');
  const caseDialogSkill = document.getElementById('caseDialogSkill');
  const caseDialogSkillAction = document.getElementById('caseDialogSkillAction');
  const caseDialogSkillUse = document.getElementById('caseDialogSkillUse');
  const caseDialogArtifact = document.getElementById('caseDialogArtifact');
  const caseDialogArtifactIcon = document.getElementById('caseDialogArtifactIcon');
  const caseIconByKind = { dashboard: 'excel', article: 'doc', deck: 'ppt', web: 'html', app: 'html', code: 'html', visual: 'image' };
  const caseDialogDownload = document.getElementById('caseDialogDownload');
  const caseDialogAttach = document.getElementById('caseDialogAttach');
  const caseDialogPrimary = document.getElementById('caseDialogPrimary');
  const caseSkills = {
    dashboard: 'data-analysis', article: 'docx', deck: 'pptx',
    web: 'website-development', app: 'app-development', code: 'code-development', visual: 'visual-design',
  };
  let activeCase = null;
  let caseReturnFocus = null;
  let casePromptCopyTimer;

  caseDialogPromptCopy.addEventListener('click', async () => {
    if (!activeCase) return;
    try {
      await navigator.clipboard.writeText(caseDialogPrompt.textContent);
      caseDialogPromptCopy.title = '已复制';
      caseDialogPromptCopy.setAttribute('aria-label', 'Prompt 已复制');
    } catch (error) {
      caseDialogPromptCopy.title = '复制失败';
      caseDialogPromptCopy.setAttribute('aria-label', '复制失败，请重试');
    }
    clearTimeout(casePromptCopyTimer);
    casePromptCopyTimer = setTimeout(() => {
      caseDialogPromptCopy.title = '复制 Prompt';
      caseDialogPromptCopy.setAttribute('aria-label', '复制 Prompt');
    }, 2000);
  });

  function updateCaseSkillAction() {
    const skill = caseDialogSkill.textContent;
    const installed = installedAddItems.skill.includes(skill);
    caseDialogSkillAction.querySelector('path').setAttribute('d', installed ? 'm5 12 4.5 4.5L19 7' : 'M12 5v14M5 12h14');
    caseDialogSkillAction.disabled = installed;
    caseDialogSkillAction.title = installed ? '已安装' : '安装';
    caseDialogSkillAction.setAttribute('aria-label', installed ? `${skill}已安装` : `安装${skill}`);
  }

  caseDialogSkillAction.addEventListener('click', () => {
    const skill = caseDialogSkill.textContent;
    if (!activeCase || installedAddItems.skill.includes(skill)) return;
    installedAddItems.skill.push(skill);
    updateCaseSkillAction();
  });

  caseDialogSkillUse.addEventListener('click', () => {
    if (!activeCase) return;
    const skill = caseDialogSkill.textContent;
    if (!installedAddItems.skill.includes(skill)) installedAddItems.skill.push(skill);
    const input = conversationPage.hidden ? prompt : conversationPrompt;
    addSkillTag(input, skill);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    closeCaseDialog();
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  });

  function openCaseDialog(item, trigger) {
    if (!item) return;
    activeCase = item;
    if (!caseDialog.open) caseReturnFocus = trigger;
    caseDialogVisual.innerHTML = caseArtifact(item);
    caseDialogVisual.dataset.kind = item.kind;
    caseDialogType.textContent = item.type;
    caseDialogTitle.textContent = item.title;
    caseDialogSkill.textContent = caseSkills[item.kind] || 'content-creation';
    updateCaseSkillAction();
    caseDialogSkillUse.setAttribute('aria-label', `立即使用${caseDialogSkill.textContent}`);
    caseDialogPrompt.textContent = item.prompt;
    clearTimeout(casePromptCopyTimer);
    caseDialogPromptCopy.title = '复制 Prompt';
    caseDialogPromptCopy.setAttribute('aria-label', '复制 Prompt');
    caseDialogArtifact.textContent = item.title;
    caseDialogArtifactIcon.src = `assets/artifact-${caseIconByKind[item.kind] || 'doc'}.svg`;
    document.querySelectorAll('.case.is-selected').forEach(card => card.classList.remove('is-selected'));
    if (trigger?.classList.contains('case')) trigger.classList.add('is-selected');
    if (!caseDialog.open) caseDialog.showModal();
  }

  function closeCaseDialog() {
    if (!caseDialog.open) return;
    caseDialog.close();
  }

  document.addEventListener('click', (e) => {
    const caseCard = e.target.closest('.case');
    if (!caseCard) return;
    const item = visibleCaseData(currentScope)[Number(caseCard.dataset.caseIndex)];
    openCaseDialog(item, caseCard);
  });

  function casePreviewHtml(item) {
    const css = [...document.styleSheets].flatMap(sheet => {
      try { return [...sheet.cssRules].filter(rule => rule.selectorText === ':root' || /artifact-|case-artifact/.test(rule.cssText)).map(rule => rule.cssText); }
      catch (_) { return []; }
    }).join('\n');
    const markup = caseArtifact(item);
    return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(item.title)}</title><style>${css}\nbody{margin:0;padding:32px;background:#f6f6f8;font-family:Arial,sans-serif}.case-artifact{width:min(720px,100%);height:640px;margin:auto}</style><div id="preview">${markup}</div></html>`;
  }

  caseDialogDownload.addEventListener('click', () => {
    if (!activeCase) return;
    const url = URL.createObjectURL(new Blob([casePreviewHtml(activeCase)], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeCase.title.replace(/[\\/:*?"<>|]/g, '-')}-预览.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function attachCaseArtifact(item, input) {
    const entries = selectedLibraryFiles.get(input);
    const caseKey = `${item.kind}:${item.title}:${item.prompt}`;
    if (entries.some(entry => entry.caseKey === caseKey)) return;
    const node = {
      name: `${item.title.replace(/[\\/:*?"<>|]/g, '-')}-预览.html`,
      type: 'html',
      preview: { kind: 'html', html: casePreviewHtml(item) },
    };
    entries.push({ node, chain: [node], caseKey });
    renderLibraryFileCards(input);
  }

  caseDialogAttach.addEventListener('click', () => {
    if (!activeCase) return;
    const input = conversationPage.hidden ? prompt : conversationPrompt;
    attachCaseArtifact(activeCase, input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    closeCaseDialog();
    input.focus();
  });

  caseDialogClose.addEventListener('click', closeCaseDialog);
  caseDialog.addEventListener('click', (e) => {
    if (e.target === caseDialog) closeCaseDialog();
  });
  caseDialog.addEventListener('close', () => {
    document.querySelectorAll('.case.is-selected').forEach(card => card.classList.remove('is-selected'));
    if (caseReturnFocus && caseReturnFocus.isConnected) caseReturnFocus.focus();
    caseReturnFocus = null;
  });

  caseDialogPrimary.addEventListener('click', () => {
    if (!activeCase) return;
    const skill = caseDialogSkill.textContent;
    if (!installedAddItems.skill.includes(skill)) installedAddItems.skill.push(skill);
    setPromptGuide('');
    prompt.value = activeCase.prompt;
    clearSkillTags(prompt);
    clearConnectorTags(prompt);
    addSkillTag(prompt, skill);
    attachCaseArtifact(activeCase, prompt);
    prompt.dispatchEvent(new Event('input', { bubbles: true }));
    closeCaseDialog();
    requestAnimationFrame(() => {
      prompt.focus();
      prompt.setSelectionRange(prompt.value.length, prompt.value.length);
    });
  });

  /* 点击摘要中的产物后关闭浮窗，并复用工具工作区已有的文件预览。 */

  function openFileFromSummary(node, chain) {
    setSummaryOpen(false);
    openArtifactPreview(node, chain);
  }

  function handleSummaryFileClick(event) {
    const row = event.target.closest('.summary-file-row');
    if (!row || !fileGrid.contains(row)) return;
    const scheduled = !conversationPage.hidden && scheduledRunTasks.has(activeConversationTask);
    const example = scheduled ? conversationExamples.get(activeConversationTask) : null;
    const node = scheduled ? example?.fileNodes?.[Number(row.dataset.fileIndex)] : currentNode()?.files?.[Number(row.dataset.fileIndex)];
    const folder = scheduled ? FOLDERS.find(entry => entry.id === example.folderId) : null;
    const entry = node && { node, chain: scheduled ? [folder, node] : filePath.concat(node) };
    if (!entry?.node) return;
    const more = event.target.closest('.summary-file-more');
    if (more) {
      const rect = more.getBoundingClientRect();
      openTreeContextMenu({ clientX: rect.right, clientY: rect.bottom + 4, above: rect.top - 4 }, row, { node: entry.node, chain: entry.chain });
      return;
    }
    if (event.target.closest('.fitem')) openFileFromSummary(entry.node, entry.chain);
  }

  fileGrid.addEventListener('click', handleSummaryFileClick);

  /* ---------- 5.6 示例对话 ----------
     选中左侧指定任务后，首页让位给对应对话；对话和产物面板打开的文件
     统一进入右侧页签，并在本次对话中保留到用户手动关闭。 */
const mainView = document.querySelector('.main');
  const conversationThread = document.getElementById('conversationThread');
  const conversationScroll = document.getElementById('conversationScroll');
  const conversationTurnNav = document.getElementById('conversationTurnNav');
  const conversationPrompt = document.getElementById('conversationPrompt');
  const conversationGoalTag = document.getElementById('conversationGoalTag');
  const conversationComposer = document.getElementById('conversationComposer');
  // Follow growing replies and composer/queue resizing only while reading the latest content.
  // Observing geometry covers streaming, cards, files and expanded tool output alike.
  let conversationFollowLatest = true;
  let conversationFollowFrame = null;
  let anchoredConversationElement = null;
  const conversationPlanBottomGap = 32; // Plus the composer's 8px top padding.
  function currentConversationAnchor() {
    const waitingCard = conversationThread.lastElementChild?.querySelector('[data-browser-reply]:has(.stage-thinking[data-browser-stage="asking"]) .browser-takeover-card');
    return waitingCard || [...conversationThread.querySelectorAll('.conversation-stage-demo:not(.is-paused) > .stage-progress-footer:not([data-global-state="done"])')].at(-1) || null;
  }
  function conversationAnchorBoundary() {
    return conversationScroll.getBoundingClientRect().bottom - conversationPlanBottomGap;
  }
  let revealingTakeoverCard = null;
  function revealTakeoverCard(anchor) {
    conversationFollowLatest = true;
    if (reducedMotion.matches) {
      followConversationContent();
      return;
    }
    revealingTakeoverCard = anchor;
    const start = performance.now();
    const from = conversationScroll.scrollTop;
    function tick(now) {
      if (revealingTakeoverCard !== anchor) return;
      if (currentConversationAnchor() !== anchor) {
        revealingTakeoverCard = null;
        return;
      }
      const progress = Math.min(1, Math.max(0, (now - start) / 420));
      const target = conversationScroll.scrollTop + anchor.getBoundingClientRect().bottom - conversationAnchorBoundary();
      conversationScroll.scrollTop = from + Math.max(0, target - from) * (1 - (1 - progress) ** 3);
      if (progress < 1) requestAnimationFrame(tick);
      else {
        revealingTakeoverCard = null;
        anchoredConversationElement = anchor;
      }
    }
    requestAnimationFrame(tick);
  }
  function followConversationContent() {
    if (revealingTakeoverCard) return;
    const anchor = currentConversationAnchor();
    if (anchoredConversationElement !== anchor) anchoredConversationElement = null;
    if (!conversationFollowLatest) return;
    if (anchor) {
      const distance = anchor.getBoundingClientRect().bottom - conversationAnchorBoundary();
      if (distance >= 0 || anchoredConversationElement === anchor) {
        anchoredConversationElement = anchor;
        conversationScroll.scrollTop += distance;
      }
      return;
    }
    conversationScroll.scrollTop = conversationScroll.scrollHeight;
  }
  let conversationFollowSize = {height:conversationScroll.scrollHeight, viewport:conversationScroll.clientHeight};
  function scheduleConversationFollow() {
    if (conversationFollowFrame !== null) return;
    conversationFollowFrame = requestAnimationFrame(() => {
      conversationFollowFrame = null;
      const height = conversationScroll.scrollHeight;
      const viewport = conversationScroll.clientHeight;
      const needsFollow = height > conversationFollowSize.height || viewport < conversationFollowSize.viewport;
      conversationFollowSize = {height, viewport};
      if (!conversationFollowLatest || !viewport || (!needsFollow && !anchoredConversationElement)) return;
      followConversationContent();
    });
  }
  let lastConversationScrollTop = conversationScroll.scrollTop;
  conversationScroll.addEventListener('scroll', () => {
    const top = conversationScroll.scrollTop;
    const movedBack = top < lastConversationScrollTop - 1;
    lastConversationScrollTop = top;
    if (revealingTakeoverCard) return;
    const plan = currentConversationAnchor();
    const atPlan = plan && Math.abs(plan.getBoundingClientRect().bottom - conversationAnchorBoundary()) <= 4;
    if (atPlan || conversationScroll.scrollHeight - top - conversationScroll.clientHeight <= 4) conversationFollowLatest = true;
    else if (movedBack) conversationFollowLatest = false;
  }, { passive:true });
  // Cancel following before the next streaming frame when the reader scrolls back.
  conversationScroll.addEventListener('wheel', event => {
    if (event.deltaY) revealingTakeoverCard = null;
    if (event.deltaY < 0) conversationFollowLatest = false;
  }, { passive:true });
  let conversationTouchY = null;
  conversationScroll.addEventListener('touchstart', event => {
    revealingTakeoverCard = null;
    conversationTouchY = event.touches[0]?.clientY ?? null;
  }, { passive:true });
  conversationScroll.addEventListener('touchmove', event => {
    const y = event.touches[0]?.clientY;
    if (conversationTouchY !== null && y > conversationTouchY) conversationFollowLatest = false;
    conversationTouchY = y ?? null;
  }, { passive:true });
  const conversationFollowObserver = new ResizeObserver(scheduleConversationFollow);
  conversationFollowObserver.observe(conversationThread);
  conversationFollowObserver.observe(conversationScroll);
  conversationFollowObserver.observe(conversationComposer.closest('.conversation-composer-wrap'));
  const conversationSend = document.getElementById('conversationSend');
  const conversationTask = document.getElementById('demoConversationTask');
  const retailConversationTask = document.getElementById('retailFirstConversationTask');
  const scheduledReportTask = document.getElementById('scheduledReportTask');
  const conversationSubagents = [
    { work: '合并各门店履约明细', state: 'done', detail: '已按订单与门店归并明细，统一事件时间字段，供后续异常识别和核验使用。' },
    { work: '定位异常订单的集中时段', state: 'running', detail: '正在对照订单事件日志，定位超时与出餐延迟的集中时段；未核实的原因暂不写成结论。' },
    { work: '复核履约指标统计口径', state: 'running', detail: '正在核对订单去重、时间戳对齐及分时段阈值，确保看板与异常明细的统计口径一致。' },
  ];
  const artifactEditingTask = strategyScene
    ? document.getElementById('strategyArtifactEditingTask').content.firstElementChild.cloneNode(true)
    : null;
  const expertAgentTask = document.getElementById('expertAgentTask');
  const expertAgentProcessTask = document.getElementById('expertAgentProcessTask');
  const expertTeamTask = document.getElementById('expertTeamTask');
  const teamDemo = window.CatPawExpertTeam;
  const teamRecommendation = document.getElementById('expertTeamRecommendation');
  const teamFlow = {phase:1,round:null,picked:false,deadline:0,priorExpert:null,sentHTML:'',pausedAt:0,autoDeadline:0,autoRemaining:null};
  let teamClock = null;
  const supplierComparisonTask = document.getElementById('supplierComparisonTask');
  // Shared by the standalone queue conversation and the slide intervention demo.
  const interventionTask = document.getElementById('interventionTask');
  const recoveryTask = document.getElementById('recoveryTask');
  const retryRecoveryTask=document.getElementById('retryRecoveryTask');
  const failureRecoveryTask=document.getElementById('failureRecoveryTask');
  const artifactShowcaseTask = document.getElementById('artifactShowcaseTask');
  const scheduledCardTask = document.getElementById('scheduledCardTask');
  const browserControlTask=document.getElementById('browserControlTask');
  const browserTasks = new Set(document.querySelectorAll('[data-browser-presentation]'));
  const overviewTask = document.getElementById('summaryOverviewTask');
  const overviewScheduleKey = 'weekend-store-hours';
  const overviewGoal = '持续核对周末营业时间，及时更新到店提醒';
  const overviewPartners = [
    {
      name: '经营分析专家',
      task: '确认湖滨店周末营业时间的核对口径。',
      result: '已确认以门店管理后台为准，周六、周日分别核对。',
    },
    {
      ...teamDemo.choices[0].members[1],
      task: '对照门店后台和现有营业时间文档，核对周末两个时段。',
      result: '已确认周六、周日的营业时间均为 09:00–21:00。',
    },
  ];
  const overviewPartnerRound = { id: 'summary-partners', root: { children: overviewPartners } };
  const overviewPlan = [
    { title: '确认湖滨店和核对范围' },
    { title: '在门店后台核对周末营业时间' },
    { title: '确认到店提醒的更新时间' },
  ];
  const extraRecoveryCases = [
    {task:document.getElementById('systemRecoveryTask'), mode:'system', prompt:'整理本周门店经营数据，生成区域经营概况。'},
    {task:document.getElementById('authRecoveryTask'), mode:'auth', prompt:'读取门店巡检规范，结合本月问题更新标准作业流程。'},
    {task:document.getElementById('exhaustedRecoveryTask'), mode:'exhausted', prompt:'结合三月份销售、客流和营销数据，分析核心指标变化。'}
  ];
  const widgetCases = new Map(window.CatPawWidgetCases.cases.map(item => [document.getElementById('widgetCase-' + item.id), item]));
  const backgroundAgentTask = document.getElementById('backgroundAgentTask');
  // 回复结尾提示已停用：const backgroundAgentInlineTask = document.getElementById('backgroundAgentInlineTask');
  const backgroundProcessTask = document.getElementById('backgroundProcessTask');
  const backgroundMixedTask = document.getElementById('backgroundMixedTask');
  // 回复结尾提示已停用：const backgroundProcessInlineTask = document.getElementById('backgroundProcessInlineTask');
  // 正文链接方案已停用：const backgroundProcessTextTask = document.getElementById('backgroundProcessTextTask');
  const conversationExamples = new Map([
    [expertAgentProcessTask, {folderId:'expert-team', files:[], turns:[{
      prompt:'请专家和子智能体复核三里屯选址报告，同时在后台导出报告与数据明细。',
      replyHtml:`<div class="slt-reply"><div class="slt-log"><p>我将作为选址规划专家统筹本次三里屯选址报告复核，并同步安排后台导出完整报告与数据明细。</p>${window.CatPawSanlitun.assignTeamRecord([
        ['竞争格局专家','复核三里屯太古里周边同业态竞品的距离、数量和业态分布。'],
        ['客群研究专家','对照区域画像与点位到访画像，复核人群、消费和时段差异。'],
        ['竞品数据核对','对齐核心圈层竞品统计范围与距离分档口径。'],
        ['图表核对','核对报告图表与正文中的到访人群、周末客流及门店数据口径。']
      ])}<p>我把口径对齐要求同步发给竞争格局专家和竞品数据核对，确保导出明细与报告一致。</p>${window.CatPawSanlitun.sendMessageRecord([
        ['竞争格局专家','请优先确认 500 米内同业态门店口径，并将头部品牌列表同步给后台导出任务。'],
        ['竞品数据核对','设施统计 2,302 家与竞品名单 2,298 家需分别保留口径说明，避免图表与明细表冲突。']
      ])}${window.CatPawSanlitun.memberStatusRecord([
        { name: '竞争格局专家', state: 'running', detail: '正在核对 500 米内同业态门店口径并整理头部品牌列表。' },
        { name: '客群研究专家', state: 'running', detail: '正在对照区域画像与点位到访画像，复核人群、消费和时段差异。' },
        { name: '竞品数据核对', state: 'running', detail: '正在对齐核心圈层竞品统计范围与距离分档口径。' },
        { name: '图表核对', state: 'completed', detail: '已完成报告图表与正文数据口径核对。' }
      ])}<p>竞争格局专家和客群研究专家正在复核选址判断。子智能体同步核对竞品与图表数据，后台程序正在导出完整报告与明细。</p></div></div>`,
    }]}],
    [expertAgentTask, {folderId:expertAgentTask.closest('[data-folder]').dataset.folder, files:[], turns:[{
      prompt:'请专家和子智能体一起复核三里屯选址报告，重点看周边竞品和周末到访客群。',
      replyHtml:`<div class="slt-reply"><div class="slt-log"><p>我将作为选址规划专家统筹本次三里屯选址报告复核，重点核验周边竞品分布与周末到访客群。</p>${window.CatPawSanlitun.assignTeamRecord([
        ['竞争格局专家','核对三里屯太古里周边同业态竞品的距离、数量和业态分布。'],
        ['客群研究专家','对照区域画像与点位到访画像，复核周末与工作日客群差异。'],
        ['竞品数据核对','对齐核心圈层竞品统计范围与设施统计口径差异。'],
        ['图表核对','核对报告图表与正文中的到访人群、周末客流和周边门店数据。']
      ])}<p>我把复核重点发给客群研究专家和图表核对，便于交叉核验周末客流结论。</p>${window.CatPawSanlitun.sendMessageRecord([
        ['客群研究专家','请重点核实周末日均到访高出工作日 54% 的时间段分布，并补充 18–34 岁核心客群占比说明。'],
        ['图表核对','请对照客群研究专家的最新数据，复核评分卡、客群画像和夜间时段图表的数值标注。']
      ])}${window.CatPawSanlitun.memberStatusRecord([
        { name: '竞争格局专家', state: 'completed', detail: '周边同业态竞品的距离、数量和业态分布已核对完成。' },
        { name: '客群研究专家', state: 'running', detail: '正在核实周末与工作日客群差异及 18–34 岁核心客群占比。' },
        { name: '竞品数据核对', state: 'running', detail: '正在对齐核心圈层竞品统计范围与设施统计口径差异。' },
        { name: '图表核对', state: 'unstart', detail: '等待客群研究专家返回最新数据后开始核对图表标注。' }
      ])}<p>竞争格局专家和客群研究专家正在复核选址判断。竞品数据核对、图表核对两个子智能体同步检查统计范围和图表口径，供专家交叉验证。</p></div></div>`,
    }]}],
    [expertTeamTask, {folderId:expertTeamTask.closest('[data-folder]').dataset.folder, files:[], turns:[]}],
    [backgroundProcessTask, {folderId:backgroundProcessTask.closest('[data-folder]').dataset.folder,files:[],turns:[{prompt:'先整理本周门店履约概况，把完整明细导出为文件，导出可以在后台继续。',reply:''}]}],
    [backgroundMixedTask, {folderId:backgroundMixedTask.closest('[data-folder]').dataset.folder,files:[],turns:[{prompt:'先汇总本周门店履约概况，让一个子智能体交叉核查明细，同时在后台导出完整文件。',reply:''}]}],
    // 回复结尾提示已停用：[backgroundAgentInlineTask,{folderId:'default',files:[],turns:[{prompt:'先汇总本周门店履约情况，明细的交叉核查交给子智能体在后台继续。',reply:''}]}],
    [backgroundAgentTask, {folderId:backgroundAgentTask.closest('[data-folder]').dataset.folder,files:[],turns:[{prompt:'先汇总本周门店履约情况，明细的交叉核查交给子智能体在后台继续。',reply:''}]}],
    [artifactShowcaseTask, {
      folderId: 'chat-components',
      files: chatComponentArtifactNames,
      turns: [
        {
          minutesAgo: 26,
          prompt: '先帮我生成一份本周门店履约异常看板，方便我快速核对重点门店。',
          reply: '已生成门店履约异常看板，汇总整体异常分布、高优先级门店与跟进建议。点击卡片即可在右侧工作区预览。',
          files: ['门店履约异常看板.html'],
        },
        {
          minutesAgo: 12,
          prompt: '再把本季度经营复盘的演示稿、复盘说明、数据明细、分析文档和异常趋势图一并交付给我。',
          reply: '已整理好全部 5 份季度经营复盘产物，按交付组收拢展示，默认显示前 3 项，可展开查看完整清单。',
          files: ['季度经营复盘.pptx', '季度经营复盘说明.docx', '季度经营数据.xlsx', '门店履约分析.docx', '履约异常趋势.png'],
        },
      ],
    }],
    [scheduledCardTask, {
      folderId: 'chat-components',
      files: [],
      turns: [
        {
          minutesAgo: 8,
          prompt: '把这次 Desktop 发布的有效经验整理成发布流程记录，再帮我建一条定时任务，每天 19:00 检查 visual_design 是否有新提交，有更新再同步发布。',
          replyHtml: '<p>我已经把这次 Desktop 发布的有效经验整理成发布流程记录和一条建议的定时任务：每天 19:00 (Asia/Shanghai) 检查 <code>visual_design</code> 是否有新提交，只有在有新提交时才按 <button type="button" class="conversation-inline-file-link" data-open-chat-file="catpaw-desktop-deploy-playbook.md"><img src="assets/artifact-markdown.svg" alt="" aria-hidden="true"><span>desk_default_workspace/catpaw-desktop-deploy-playbook.md</span></button> 执行；如果没有更新，则直接汇报「已是最新，未发布」。同时已将核心经验写入长期记忆。</p>',
          scheduledCard: {
            taskKey: 'desktop-demo-sync',
            schedule: '每日 19:00',
            title: 'Catpaw 电脑端 Demo 同步发布',
            description: '先完整读取并严格按 /Users/alix/.catpaw/desk_default_workspace/catpaw-desktop-deploy-playbook.md 执行，检查 git@github.com:tianyiliu1905/catpaw-redesign.git 的 visual_design 最新代码，若相对 catpaw-desktop-last-deployed.json 有新提交则按流程完成发布并汇报结果；如果没有更新，则直接汇报「已是最新，未发布」。',
          },
          afterReply: '任务名称定为「Catpaw 电脑端 Demo 同步发布」。如果你希望调整执行时间，比如与手机端任务错开，或改成每周执行，告诉我即可调整。',
        },
      ],
    }],
    [overviewTask, {
      folderId: overviewFolderId,
      files: overviewFiles.map(file => file.name),
      turns: [
        { minutesAgo: 12, prompt: overviewGoal, isGoal: true, reply: '目标已设置。每个工作日核对一次，营业时间有变动时更新到店提醒。', files: [overviewFile.name] },
        { minutesAgo: 2, prompt: '打开门店管理后台，帮我复核湖滨店周末的营业时间。', reply: '' },
      ],
    }],
    ...[...browserTasks].filter(task => task !== overviewTask).map(task=>[task,{folderId:task.closest('[data-folder]')?.dataset.folder || 'default',files:[],turns:[
      {minutesAgo:38,prompt:'我在准备周末的到店提醒，需要跟门店确认哪些信息？',reply:'先确认门店名称和周六、周日各自的营业时间。如果有临时调整，再把调整日期写进提醒。'},
      {minutesAgo:24,prompt:'这次只看湖滨店，两天的时间分开核对。',reply:'好的，我会分别核对湖滨店周六和周日的记录。两天一致时，提醒里可以合并写成一句话。'},
      {minutesAgo:12,prompt:'营业时间以门店管理后台为准。',reply:'明白，以后台的门店详情为准；如果周末有单独排班，就采用当天的排班时间。'},
      {minutesAgo:6,prompt:'打开门店管理后台，帮我查一下湖滨店周末的营业时间。',reply:''}]}]),
    ...extraRecoveryCases.map(({task,prompt})=>[task,{folderId:task.closest('[data-folder]')?.dataset.folder || 'default',files:[],turns:[{prompt,reply:''}]}]),
    ...[...widgetCases].map(([task, item]) => [task, {folderId:task.closest('[data-folder]').dataset.folder, files:[], turns:[{prompt:item.prompt, reply:''}]}]),
    [retryRecoveryTask,{folderId:retryRecoveryTask.closest('[data-folder]').dataset.folder,files:[],turns:[{prompt:'对照供应商交付记录，帮我梳理供应链风险和应对预案。',reply:''}]}],
    [failureRecoveryTask,{folderId:failureRecoveryTask.closest('[data-folder]').dataset.folder,files:[],turns:[{prompt:'把季度经营复盘材料做成一段视频，介绍经营概况、区域差异和后续行动。',reply:''}]}],
    [recoveryTask, {
      folderId:recoveryTask.closest('[data-folder]').dataset.folder,files:[],
      turns:[{prompt:window.CatPawClarificationDemo.prompt,reply:''}],
    }],
    [interventionTask, {
      folderId:'default',files:[],
      turns:[{prompt:'帮我整理本季度经营复盘，先分析各区域表现，再给出后续行动建议。',reply:''}],
    }],
    ...(artifactEditingTask ? [[artifactEditingTask, {
      folderId:'default',
      turns:[{prompt:'把季度经营数据和复盘要点整理成汇报 PPT，附上复盘说明，方便我继续调整。',
        reply:'已整理好季度复盘初稿，按经营概况、区域表现和行动计划组织，共 5 页。华东区域履约率偏低，具体原因仍需核对。\n\n打开产物后，可以选择 PPT 页面或框选局部、划选文档文字，再点击「添加到对话」，围绕所选内容提出修改要求。'}],
      files:['季度经营复盘.pptx','季度经营复盘说明.docx'],
    }]] : []),
    [conversationTask, {
      folderId: 'default',
      goal: '基于订单履约事件日志建立可复算的异常识别流程：按订单 ID 去重，对齐接单、到店、出餐与交接时间戳；超时阈值按时段和门店配置，缺失时间戳单列待核验。输出异常明细时保留原始事件 ID、规则版本、优先级计算依据和责任方待确认标记，确保看板指标可追溯到明细。',
      turns: [
        {
          prompt: '帮我整理本周门店履约异常明细，并标出需要优先处理的问题。',
          reply: [
            '## 本周门店履约异常 · 初步汇总',
            '',
            '我先按异常类型和影响范围梳理了本周记录。**共 18 条异常**，其中 5 条建议优先核实；这个优先级不是只按出现次数排序，还考虑超时时长、受影响订单数和重复发生情况。',
            '',
            '### 异常分布',
            '',
            '- **配送超时（9 条）**：主要集中在晚高峰，需区分骑手到店晚和门店交接等待。',
            '- **商家出餐延迟（6 条）**：集中在订单量较高的门店，高峰期备餐排队值得进一步排查。',
            '- **其他原因（3 条）**：先保留原始记录，待补齐原因后再归类。',
            '',
            '### 建议的处理顺序',
            '',
            '1. 优先复核重复超时的门店，核对异常时间和交接记录。',
            '2. 对照配送到店时间与实际出餐时间，确认延误发生在哪个环节。',
            '3. 在明细表中标注负责人和跟进状态，再汇总到看板供后续追踪。',
            '',
            '> 目前的原因归属仍是初步判断，责任方需以订单记录和门店反馈核实为准。',
            '',
            '我会保留每条记录的 `异常时间`、`影响订单数` 和 `待核实原因`，方便你继续追问或调整优先级。',
          ].join('\n'),
        },
        {
          prompt: '基于订单履约事件日志建立可复算的异常识别流程：按订单 ID 去重，对齐接单、到店、出餐与交接时间戳；超时阈值按时段和门店配置，缺失时间戳单列待核验。输出异常明细时保留原始事件 ID、规则版本、优先级计算依据和责任方待确认标记，确保看板指标可追溯到明细。',
          isGoal: true,
          reply: '目标已设置。后续统计与产物将沿用这套事件口径；缺失字段不会被推断为确定的责任归属。',
        },
        {
          prompt: '先看看整体有多少条异常，主要集中在哪些环节？',
          reply: '本周共记录 18 条履约异常：配送超时 9 条、商家出餐延迟 6 条、其他原因 3 条。超时问题主要出现在晚高峰，出餐延迟则集中在订单量较高的门店。',
        },
        {
          prompt: '把需要优先处理的单独挑出来，别只按异常次数排序。',
          reply: '结合超时时长、受影响订单数和重复发生情况，筛出 5 条高优先级异常。其中 3 条与配送衔接有关，2 条与出餐延迟有关；其余 13 条可以纳入日常跟进。',
        },
        {
          prompt: '这 5 条能再区分一下原因和责任方吗？',
          reply: '可以。配送类问题中，2 条发生在骑手接单后到店阶段，1 条是门店交接等待过长；出餐类问题集中在高峰时段备餐排队。明细里会保留异常时间、门店、影响订单和待核实责任方，避免把尚未确认的原因写成定论。',
        },
        {
          prompt: '这是异常趋势截图，帮我核对晚高峰的变化。',
          attachments: ['履约异常趋势.png'],
          reply: '从截图看，17:00–19:00 的超时单量明显抬升。我会对照订单事件日志确认峰值和实际超时单量，不把截图中的视觉趋势直接当作统计结论。',
        },
        {
          prompt: '明细表和分析文档也发你了，结合两份材料给出处理建议。',
          attachments: ['门店履约异常明细.xlsx', '门店履约分析.docx'],
          reply: '收到两份文件。我会先核对明细表中的订单和时间戳，再对照分析文档中的结论；存在缺失记录的订单单独标记，不直接归责。',
        },
        {
          prompt: '给我一个门店侧能直接执行的处理顺序。',
          reply: '建议先联系涉及重复超时的门店核对交接记录，再与配送侧复盘晚高峰到店时间；随后排查两家出餐延迟门店的备餐排班。每项问题都可以在明细表中补充负责人和跟进状态。',
        },
        {
          prompt: strategyScene ? '好，做成看板、异常明细表和一份分析文档，我要方便继续跟进。' : '好，做成一个 HTML 看板，把异常和跟进建议放进去。',
          reply: strategyScene ? '已完成整理。本周共发现 18 条履约异常，其中 5 条需要优先处理，主要集中在配送超时和商家出餐延迟。看板展示整体分布，明细表列出优先级与跟进信息，分析文档汇总原因及处理建议。' : '已完成整理。本周共发现 18 条履约异常，其中 5 条需要优先处理，主要集中在配送超时和商家出餐延迟。HTML 看板汇总整体分布、优先跟进异常与处理建议。',
        },
        {
          prompt: '结合前面发的趋势图和异常明细文件，确认哪些门店需要优先跟进。',
          reply: '',
        },
      ],
      files: strategyScene ? ['门店履约异常看板.html', '门店履约异常明细.xlsx', '门店履约分析.docx'] : ['门店履约异常看板.html'],
    }],
    [retailConversationTask, {
      folderId: 'retail',
      prompt: '请配置并校验 AI 工具约束文件，整理成一份报告。',
      reply: '已完成 AI 工具约束文件的配置与校验，并生成配置报告。',
      files: ['AI 工具约束配置报告.docx'],
    }],
  ]);
  const scheduledRunSpecs = [
    { date: '2026-09-28 09:00', status: 'new', period: '9 月 21 日至 9 月 27 日', brief: '已完成本周门店履约数据汇总与异常复盘，形成下周跟进清单。', result: '履约数据汇总与异常复盘', risk: '晚高峰配送超时仍需观察', next: '逐单核对异常原因并更新看板', completed: 4, pending: 2, reply: '已生成本周工作周报。完成门店履约数据汇总、异常订单复盘与跟进清单整理；晚高峰配送超时仍需观察。下周将逐单核对异常原因并更新看板。' },
    { date: '2026-09-25 09:00', status: '', period: '9 月 18 日至 9 月 24 日', brief: '完成门店履约异常梳理和供应商报价对比，待核对晚高峰运力波动。', result: '履约异常梳理与供应商报价对比', risk: '晚高峰运力波动', next: '核对订单明细与责任方', completed: 3, pending: 2, reply: '已生成工作周报：完成门店履约异常梳理和供应商报价对比；风险是晚高峰运力波动，下周继续核对订单明细与责任方。' },
    { date: '2026-09-21 09:00', status: '', period: '9 月 14 日至 9 月 20 日', brief: '完成履约数据汇总和异常订单复盘，配送高峰超时问题仍需跟进。', result: '履约数据汇总与异常订单复盘', risk: '配送高峰超时', next: '核对异常原因并更新看板', completed: 3, pending: 1, reply: '已生成本周工作周报。主要成果是完成履约数据汇总、复盘异常订单并整理后续跟进清单；配送高峰的超时问题仍需持续观察。下周计划是核对异常原因并更新看板。' },
    { date: '2026-09-17 10:41', status: '', period: '9 月 10 日至 9 月 16 日', brief: '门店数据清洗和周报模板调整已完成，部分历史记录仍需补齐。', result: '门店数据清洗与周报模板调整', risk: '部分历史记录缺少时间戳', next: '补齐记录后复核异常比例', completed: 2, pending: 1, reply: '已汇总工作进度：门店数据清洗和周报模板调整已完成；部分历史记录缺少时间戳，建议下周补齐后再确认异常比例。' },
    { date: '2026-09-14 09:00', status: '', period: '9 月 7 日至 9 月 13 日', brief: '形成供应链风险预案初稿并整理门店巡检记录，待确认供应商交期。', result: '供应链预案与门店巡检记录', risk: '供应商交期尚未确认', next: '统一巡检字段并推进预案评审', completed: 2, pending: 2, reply: '本周完成供应链风险预案初稿与门店巡检记录整理。待跟进事项包括供应商交期确认和巡检表字段统一；下周继续推进预案评审。' },
    { date: '2026-09-07 09:00', status: '', period: '8 月 31 日至 9 月 6 日', brief: '完成任务范围确认和周报模板搭建，下一周开始按门店跟踪进度。', result: '任务范围确认与周报模板搭建', risk: '暂无阻塞风险', next: '按门店和项目跟踪进度', completed: 2, pending: 0, reply: '首期工作周报已生成：完成任务范围确认和周报模板搭建；暂无阻塞风险。下周开始按门店和项目跟踪进度。' },
  ];
  const scheduledRuns = scheduledRunSpecs.map((run, index) => {
    const day = run.date.slice(8, 10);
    const artifactName = `${run.date.slice(0, 4)}年${run.date.slice(5, 7)}月Week${Math.ceil(Number(day) / 7)}数据-${run.date.slice(5, 7)}${day}.xlsx`;
    const artifactNode = {
      name: artifactName, type: 'excel', artifact: true, sizeBytes: 12400,
      preview: { kind: 'excel', sheets: [
        { name: '工作概览', columns: ['统计周期', '主要成果', '完成事项', '待跟进事项'], rows: [[run.period, run.result, String(run.completed), String(run.pending)]] },
        { name: '风险与计划', columns: ['问题风险', '下周计划'], rows: [[run.risk, run.next]] },
      ] },
    };
    FOLDERS.find(folder => folder.id === 'default').files.push(artifactNode);
    const task = index === 2 ? scheduledReportTask : document.createElement('a');
    if (task !== scheduledReportTask) {
      const name = document.createElement('span');
      name.className = 'task-name';
      name.textContent = scheduledReportTask.querySelector('.task-name').textContent;
      task.append(name);
    }
    const time = `${run.date.slice(0, 10)}T${run.date.slice(11)}:00+08:00`;
    conversationExamples.set(task, {
      folderId: 'default',
      turns: [{
        prompt: `请生成${run.period}的工作周报，汇总工作进度、主要成果、问题风险和下周计划。`,
        reply: `${run.reply}\n\n已生成产物：${artifactName}。`,
        sentAt: time,
      }],
      files: [artifactName],
      fileNodes: [artifactNode],
    });
    return { ...run, task, artifactNode };
  });
  const scheduledRunTasks = new Set(scheduledRuns.map(run => run.task));
  const createdScheduledTasks = new Map();
  // 总览页的示例任务沿用现有定时任务数据结构，因此卡片、侧栏和对话指向同一任务。
  const scheduledPageSeedSpecs = [
    { key:'desktop-demo-sync', name:'Catpaw 电脑端 Demo 同步发布', schedule:'每日 19:00', folderId:'chat-components', description:'先完整读取并严格按 /Users/alix/.catpaw/desk_default_workspace/catpaw-desktop-deploy-playbook.md 执行，检查 git@github.com:tianyiliu1905/catpaw-redesign.git 的 visual_design 最新代码，若相对 catpaw-desktop-last-deployed.json 有新提交则按流程完成发布并汇报结果；如果没有更新，则直接汇报「已是最新，未发布」。', reply:'已检查 visual_design 分支最新提交：当前已是最新，未发布。', runDate:'10月22日 19:00', sentAt:'2026-10-22T19:00:00+08:00' },
    { name:'整理门店异常跟进日报', schedule:'工作日 19:00', description:'整理今天的工作日志、对话和产物，汇总已完成事项与明日待办，生成简洁的工作日报。', reply:'今天的工作日报已生成：已整理门店履约数据与异常跟进记录，明日继续核对晚高峰订单。', state:'running', runDate:'10月21日 19:00', sentAt:'2026-10-21T19:00:00+08:00' },
    { name:'提醒今日会议与待办', schedule:'每日 08:30', description:'每天早上汇总今日日程、临近截止的任务和需要提前准备的资料，给出一份简短提醒。', reply:'今日日程已整理：优先处理门店履约复盘、供应商报价确认与下午的项目沟通。', runDate:'10月22日 08:30', sentAt:'2026-10-22T08:30:00+08:00' },
    { name:'汇总供应链项目进展', schedule:'每周一 10:00', description:'每周汇总各项目的完成进度、阻塞问题与下一步行动，列出需要我确认的事项。', reply:'本周项目进展已整理：门店履约复盘进入核验阶段，供应链预案待评审。', state:'warning', runDate:'10月19日 10:00', sentAt:'2026-10-19T10:00:00+08:00' },
    { name:'提醒核对上月经营数据', schedule:'每月 1 日 09:00', description:'每月提醒我核对上月经营数据、待完成事项和本月关键节点。', reply:'月度经营提醒已准备，待启用后按月运行。', paused:true },
    { key: overviewScheduleKey, name: '复核周末营业时间', schedule: '工作日 16:00', folderId: overviewFolderId,
      description: '核对湖滨店周六和周日的营业时间。发现变化时更新营业时间文档和到店提醒。',
      reply: '已核对湖滨店周末的营业时间，当前到店提醒无需更新。' },
  ];
  const scheduledCardTasksByKey = new Map();
  scheduledPageSeedSpecs.forEach((spec) => {
    const task = document.createElement('a');
    task.className = 'task flush scheduled-page-seed';
    task.href = '#';
    task.dataset.taskType = 'scheduled';
    task.dataset.openConversation = '';
    task.innerHTML = '<span class="task-name"></span><span class="task-state"></span>';
    task.querySelector('.task-name').textContent = spec.name;
    looseTasksInner.append(task);
    taskHomes.set(task, { parent:task.parentElement, next:task.nextSibling });
    taskIds.set(task, `demo-scheduled-${nextTaskId++}`);
    createdScheduledTasks.set(task, {
      name:spec.name, description:spec.description, schedule:spec.schedule,
      folderId:spec.folderId || 'default', push:false, channels:[], paused:Boolean(spec.paused), demoState:spec.state || '', demoRunDate:spec.runDate || '',
    });
    if (spec.key) scheduledCardTasksByKey.set(spec.key, task);
    scheduledRunTasks.add(task);
    conversationExamples.set(task, {
      folderId:spec.folderId || 'default', turns:[{ prompt:spec.description, reply:spec.reply, sentAt:spec.sentAt }], files:[],
    });
  });
  const weeklyReportPrompt = '请以本周一至周日为统计周期，汇总与门店经营、履约、供应商协作相关的任务、对话和产物，生成工作周报。先按项目列出已完成事项、关键进展和结果，注明数据口径与来源；再整理未完成事项、异常订单、延期原因和责任人，区分已解决、待跟进与需要我确认的项目。对同比或环比变化给出解释，不要凭空补全缺失数据。提出下周三项优先行动，写明完成时间、依赖条件和风险应对。附上一页摘要，将明细整理为可查看的表格，保持表达简洁。';
  const legacyScheduledConfig = {
    description: weeklyReportPrompt,
    schedule: '每周一 09:00', folderId: 'default', push: false, channels: ['feishu'], feishuRecipients: ['yibao'],
  };
  let selectedScheduledTask = scheduledReportTask;
  renderToolTree();
  function scheduledRunLabel(dateText) {
    const runDate = new Date(`${dateText.replace(' ', 'T')}:00+08:00`);
    const now = new Date();
    const elapsedMinutes = Math.floor((now - runDate) / 60000);
    if (elapsedMinutes >= 0 && elapsedMinutes < 60) return `${Math.max(1, elapsedMinutes)}分钟前`;
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const runDay = new Date(runDate.getFullYear(), runDate.getMonth(), runDate.getDate());
    if (day - runDay === 86400000) return `昨天 ${dateText.slice(11)}`;
    return `${Number(dateText.slice(5, 7))}月${Number(dateText.slice(8, 10))}日 ${dateText.slice(11)}`;
  }
  function renderScheduledRunList() {
    const hasUnreadRun = scheduledRuns.some(run => run.status === 'new');
    const sidebarState = scheduledReportTask.querySelector('.task-state');
    let unreadDot = sidebarState.querySelector('.dot-new');
    if (hasUnreadRun && !unreadDot) {
      unreadDot = document.createElement('i');
      unreadDot.className = 'dot-new';
      unreadDot.setAttribute('role', 'img');
      unreadDot.setAttribute('aria-label', '新消息');
      unreadDot.title = '新消息';
      sidebarState.append(unreadDot);
    } else if (!hasUnreadRun) {
      unreadDot?.remove();
    }
    if (hasUnreadRun) scheduledReportTask.dataset.state = 'new';
    else delete scheduledReportTask.dataset.state;
    if (createdScheduledTasks.has(selectedScheduledTask)) {
      const runDate = createdScheduledTasks.get(selectedScheduledTask)?.demoRunDate;
      document.getElementById('scheduledRunList').innerHTML = runDate
        ? `<div class="scheduled-run is-current"><button class="scheduled-run-open" type="button" data-scheduled-demo-run aria-current="page"><span>${esc(runDate)}</span></button></div>`
        : '<p class="scheduled-run-empty">尚无运行记录</p>';
      return;
    }
    document.getElementById('scheduledRunList').innerHTML = scheduledRuns.map((run, index) =>
      `<div class="scheduled-run${activeConversationTask === run.task ? ' is-current' : ''}">` +
      `<button class="scheduled-run-open" type="button" data-scheduled-run="${index}"` +
      `${activeConversationTask === run.task ? ' aria-current="page"' : ''}>` +
      `<span>${esc(scheduledRunLabel(run.date))}</span>` +
      `<span class="scheduled-run-status" aria-hidden="true">${run.status === 'running' ? '<img class="is-loading" src="assets/scheduled-panel-loading.svg" alt="">' : run.status === 'new' ? '<img src="assets/scheduled-panel-status.svg" alt="">' : ''}</span></button>` +
      `<button class="scheduled-run-more" type="button" data-scheduled-run-more="${index}" title="更多操作" aria-label="${esc(scheduledRunLabel(run.date))}运行记录的更多操作">` +
      '<img src="assets/scheduled-panel-more.svg" alt="" width="16" height="16"></button></div>'
    ).join('');
  }
  document.getElementById('scheduledRunList').addEventListener('click', event => {
    if (event.target.closest('[data-scheduled-demo-run]')) {
      setConversationOpen(true, selectedScheduledTask);
      return;
    }
    const row = event.target.closest('[data-scheduled-run]');
    if (!row) return;
    const run = scheduledRuns[Number(row.dataset.scheduledRun)];
    selectedScheduledTask = scheduledReportTask;
    if (run) setConversationOpen(true, run.task);
  });
  const scheduledEdit = document.getElementById('scheduledEdit');
  const scheduledMore = document.getElementById('scheduledMore');
  const scheduledMoreMenu = document.getElementById('scheduledMoreMenu');
  const scheduledEnabled = document.getElementById('scheduledEnabled');
  function setScheduledMoreOpen(open) {
    scheduledMoreMenu.hidden = !open;
    scheduledMore.setAttribute('aria-expanded', String(open));
  }
  function runScheduledTaskNow(task) {
    const config = createdScheduledTasks.get(task) || legacyScheduledConfig;
    if (config.paused || config.terminated || config.demoState === 'running') return;
    const run = task === scheduledReportTask ? scheduledRuns[0] : null;
    config.demoState = 'running';
    if (run) run.status = 'running';
    setConversationOpen(true, run ? run.task : task);
    setScheduledPanelOpen(true);
    renderScheduledRunList();
    renderScheduledOverview();
    setTimeout(() => {
      if (!task.isConnected) return;
      config.demoState = '';
      const now = new Date();
      config.demoRunDate = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (run) run.status = activeConversationTask === run.task && !conversationPage.hidden ? '' : 'new';
      if (selectedScheduledTask === task) showScheduledTaskDetails(task);
      renderScheduledRunList();
      renderScheduledOverview();
    }, 900);
  }
  document.getElementById('scheduledRunNow').addEventListener('click', () => runScheduledTaskNow(selectedScheduledTask));
  scheduledMore.addEventListener('click', event => {
    event.stopPropagation();
    setScheduledMoreOpen(scheduledMoreMenu.hidden);
  });
  document.addEventListener('click', event => {
    if (!scheduledMoreMenu.hidden && !event.target.closest('#scheduledMoreMenu')) setScheduledMoreOpen(false);
  });
  const scheduledEditForm = document.getElementById('scheduledEditForm');
  const scheduledEditDrawer = document.getElementById('scheduledEditDrawer');
  const scheduledEditBackdrop = document.getElementById('scheduledEditBackdrop');
  const scheduledPushEnabled = document.getElementById('scheduledPushEnabled');
  const scheduledChannelSetup = document.getElementById('scheduledChannelSetup');
  const scheduledChannelManual = document.getElementById('scheduledChannelManual');
  const scheduledChannelQr = document.getElementById('scheduledChannelQr');
  const scheduledChannelFeedback = document.getElementById('scheduledChannelFeedback');
  const scheduledFeishuPanel = document.getElementById('scheduledChannelFeishu');
  const scheduledChannelBinding = document.getElementById('scheduledChannelBinding');
  const scheduledChannelMethods = document.getElementById('scheduledChannelMethods');
  const scheduledFeishuSearch = document.getElementById('scheduledFeishuSearch');
  const scheduledFeishuSelectedOnly = document.getElementById('scheduledFeishuSelectedOnly');
  const scheduledFeishuRecipientRows = Array.from(document.querySelectorAll('.scheduled-feishu-recipient'));
  const scheduledChannelNames = { feishu: '飞书', wecom: '企业微信', dingtalk: '钉钉' };
  const scheduledChannelOrder = Object.keys(scheduledChannelNames);
  const scheduledChannelInputs = Array.from(scheduledEditDrawer.querySelectorAll('[data-scheduled-channel]'));
  const scheduledChannelExpandButtons = Array.from(scheduledEditDrawer.querySelectorAll('[data-scheduled-expand]'));
  const scheduledChannelSelectionFeedback = document.getElementById('scheduledChannelSelectionFeedback');
  const scheduledConnections = new Map();
  const scheduledConnectionMethods = new Map([['feishu', 'qr'], ['wecom', 'qr'], ['dingtalk', 'qr']]);
  let selectedScheduledChannels = new Set(['feishu']);
  let expandedScheduledChannel = 'feishu';
  let selectedFeishuRecipients = new Set(['yibao']);
  let feishuConnected = true;
  let scheduledDrawerMode = 'edit';
  let scheduledEditReturnFocus = null;
  const scheduledDeviceSelect = scheduledEditForm.elements.namedItem('device');
  const scheduledProjectSelect = scheduledEditForm.elements.namedItem('project');
  function syncScheduledDeviceOptions(selectedDeviceId) {
    if (!scheduledDeviceSelect) return;
    scheduledDeviceSelect.innerHTML = SIDEBAR_DEVICES.map(device => {
      const label = device.online ? device.label : `${device.label}（离线）`;
      return `<option value="${esc(device.id)}"${device.online ? '' : ' disabled'}>${esc(label)}</option>`;
    }).join('');
    const fallback = SIDEBAR_DEVICES.find(d => d.online)?.id || 'local';
    const valid = SIDEBAR_DEVICES.some(d => d.id === selectedDeviceId && d.online);
    scheduledDeviceSelect.value = valid ? selectedDeviceId : fallback;
  }
  function syncScheduledProjectOptions(deviceId, preferredFolderId) {
    const deviceFolders = FOLDERS.filter(folder => (folder.device || 'local') === deviceId && folder.id !== 'retail');
    const list = deviceFolders.length ? deviceFolders : FOLDERS.filter(folder => folder.id !== 'retail');
    scheduledProjectSelect.innerHTML = list.map(folder => `<option value="${esc(folder.id)}">${esc(folder.name)}</option>`).join('');
    const nextId = list.some(folder => folder.id === preferredFolderId) ? preferredFolderId : (list[0]?.id || 'default');
    scheduledProjectSelect.value = nextId;
  }
  syncScheduledDeviceOptions('local');
  syncScheduledProjectOptions(scheduledDeviceSelect?.value || 'local', 'default');
  scheduledDeviceSelect?.addEventListener('change', () => {
    syncScheduledProjectOptions(scheduledDeviceSelect.value, scheduledProjectSelect.value);
  });
  function updateScheduledFieldCounts() {
    document.getElementById('scheduledNameCount').textContent = `${scheduledEditForm.elements.namedItem('name').value.length}/100`;
    document.getElementById('scheduledPromptCount').textContent = `${scheduledEditForm.elements.namedItem('prompt').value.length}/20000`;
    document.getElementById('scheduledDrawerSubmit').disabled = !scheduledEditForm.elements.namedItem('name').value.trim() || !scheduledEditForm.elements.namedItem('prompt').value.trim();
  }
  function updateScheduledCustomRows() {
    const repeat = scheduledEditForm.elements.namedItem('repeat').value;
    document.getElementById('scheduledCustomRows').hidden = repeat !== '自定义';
    const cadence = scheduledEditForm.elements.namedItem('cadence').value;
    document.getElementById('scheduledIntervalUnit').textContent = cadence === '每周' ? '周' : cadence === '每月' ? '个月' : '天';
  }
  function setScheduledConnectionMethod(method) {
    if (!scheduledChannelNames[expandedScheduledChannel]) return;
    scheduledConnectionMethods.set(expandedScheduledChannel, method);
    scheduledChannelQr.hidden = method !== 'qr';
    scheduledChannelManual.hidden = method !== 'manual';
    document.getElementById('scheduledQrFeedback').textContent = '';
    scheduledEditDrawer.querySelectorAll('[data-scheduled-method]').forEach(button =>
      button.setAttribute('aria-selected', String(button.dataset.scheduledMethod === method)));
  }
  function renderScheduledFeishuRecipients() {
    const query = scheduledFeishuSearch.value.trim().toLocaleLowerCase();
    let visible = 0;
    scheduledFeishuRecipientRows.forEach(row => {
      const selected = selectedFeishuRecipients.has(row.dataset.recipientId);
      row.querySelector('input').checked = selected;
      row.hidden = (scheduledFeishuSelectedOnly.checked && !selected) || !row.textContent.toLocaleLowerCase().includes(query);
      if (!row.hidden) visible++;
    });
    document.getElementById('scheduledFeishuSelectedCount').textContent = selectedFeishuRecipients.size;
    const empty = document.getElementById('scheduledFeishuEmpty');
    empty.textContent = scheduledFeishuSelectedOnly.checked && !selectedFeishuRecipients.size ? '还没有选择接收方' : '没有符合条件的接收方';
    empty.hidden = visible > 0;
  }
  function scheduledDeliverySummary(config) {
    if (!config.push) return '妙手内通知';
    const channels = (config.channels ?? [config.channel]).filter(channel => scheduledChannelNames[channel]);
    if (!channels.length) return '妙手内通知';
    const connectedChannels = new Set(config.connectedChannels || []);
    const labels = channels.map(channel => channel === 'feishu'
      ? `飞书 ${config.feishuRecipients?.length ?? 1} 个接收方`
      : `${scheduledChannelNames[channel]}${connectedChannels.has(channel) ? '已绑定' : '待绑定'}`);
    return `妙手内通知 · ${labels.join('、')}`;
  }
  function renderScheduledChannels() {
    scheduledChannelInputs.forEach(input => { input.checked = selectedScheduledChannels.has(input.dataset.scheduledChannel); });
    scheduledChannelExpandButtons.forEach(button => {
      const active = expandedScheduledChannel === button.dataset.scheduledExpand;
      button.setAttribute('aria-selected', String(active));
      button.setAttribute('tabindex', active ? '0' : '-1');
      button.setAttribute('aria-label', `查看${scheduledChannelNames[button.dataset.scheduledExpand]}设置`);
      button.setAttribute('aria-controls', button.dataset.scheduledExpand === 'feishu' && feishuConnected ? 'scheduledChannelFeishu' : 'scheduledChannelBinding');
    });
    scheduledFeishuPanel.hidden = expandedScheduledChannel !== 'feishu' || !feishuConnected;
    const bindingChannel = expandedScheduledChannel === 'feishu' && feishuConnected ? null : expandedScheduledChannel;
    scheduledChannelBinding.hidden = !bindingChannel;
    scheduledChannelMethods.hidden = !bindingChannel;
    if (bindingChannel) {
      const channelName = scheduledChannelNames[bindingChannel];
      scheduledChannelBinding.setAttribute('aria-label', `${channelName}绑定`);
      scheduledChannelMethods.setAttribute('aria-label', `${channelName}绑定方式`);
      document.getElementById('scheduledQrActivate').setAttribute('aria-label', `演示扫码绑定${channelName}`);
      document.getElementById('scheduledBotIdHelp').textContent = bindingChannel === 'wecom'
        ? '企微机器人的 Bot ID，在企微客户端工作台 → 智能机器人模块中查看'
        : `在${channelName}机器人设置中查看 Bot ID`;
      document.getElementById('scheduledBotHelp').textContent = `如何获取${channelName} Bot ID 和 Bot Secret？`;
      const connection = scheduledConnections.get(bindingChannel) || {};
      for (const key of ['botId', 'botSecret']) scheduledEditForm.elements.namedItem(key).value = connection[key] || '';
      scheduledChannelFeedback.textContent = '';
      document.getElementById('scheduledQrFeedback').textContent = '';
      setScheduledConnectionMethod(scheduledConnectionMethods.get(bindingChannel) || 'qr');
    }
  }
  function setScheduledChannels(channels) {
    selectedScheduledChannels = new Set(channels.filter(channel => scheduledChannelNames[channel]));
    expandedScheduledChannel = scheduledChannelOrder.find(channel => selectedScheduledChannels.has(channel)) || 'feishu';
    renderScheduledChannels();
  }
  const scheduledPromptDisplay = document.getElementById('scheduledPromptDisplay');
  const scheduledDescription = document.getElementById('scheduledDescription');
  const scheduledPromptToggle = document.getElementById('scheduledPromptToggle');
  function syncScheduledPromptToggle() {
    if (!scheduledPromptDisplay.getClientRects().length) return;
    // Measure the full text at the current panel width without painting an intermediate layout.
    scheduledPromptDisplay.classList.add('measuring');
    const fullHeight = scheduledDescription.scrollHeight;
    scheduledPromptDisplay.classList.remove('measuring');
    const lineHeight = parseFloat(getComputedStyle(scheduledDescription).lineHeight);
    const overflows = fullHeight > lineHeight * 4 + 1;
    if (!overflows) scheduledPromptDisplay.classList.remove('expanded');
    scheduledPromptToggle.hidden = !overflows;
    const expanded = scheduledPromptDisplay.classList.contains('expanded');
    scheduledPromptToggle.setAttribute('aria-expanded', String(expanded));
    scheduledPromptToggle.textContent = expanded ? '收起提示词' : '展开全部';
  }
  function setScheduledPrompt(description) {
    scheduledDescription.textContent = description;
    scheduledPromptDisplay.classList.remove('expanded');
    scheduledPromptToggle.setAttribute('aria-expanded', 'false');
    syncScheduledPromptToggle();
  }
  scheduledPromptToggle.addEventListener('click', () => {
    scheduledPromptDisplay.classList.toggle('expanded');
    syncScheduledPromptToggle();
  });
  let scheduledPromptWidth = 0;
  new ResizeObserver(entries => {
    const width = Math.round(entries[0].contentRect.width);
    if (width > 0 && width !== scheduledPromptWidth) {
      scheduledPromptWidth = width;
      syncScheduledPromptToggle();
    }
  }).observe(scheduledPromptDisplay);
  function showScheduledTaskDetails(task) {
    selectedScheduledTask = createdScheduledTasks.has(task) ? task : scheduledReportTask;
    const config = createdScheduledTasks.get(selectedScheduledTask);
    if (config) {
      document.getElementById('scheduledName').textContent = config.name;
      setScheduledPrompt(config.description);
      document.getElementById('scheduledTime').textContent = config.schedule;
      document.getElementById('scheduledProjectSummary').textContent = FOLDERS.find(folder => folder.id === config.folderId)?.name || '默认文件夹';
      document.getElementById('scheduledDeliverySummary').textContent = scheduledDeliverySummary(config);
    } else {
      document.getElementById('scheduledName').textContent = scheduledReportTask.querySelector('.task-name').textContent;
      setScheduledPrompt(legacyScheduledConfig.description);
      document.getElementById('scheduledTime').textContent = legacyScheduledConfig.schedule;
      document.getElementById('scheduledProjectSummary').textContent = FOLDERS.find(folder => folder.id === legacyScheduledConfig.folderId)?.name || '默认文件夹';
      document.getElementById('scheduledDeliverySummary').textContent = scheduledDeliverySummary(legacyScheduledConfig);
    }
    const state = config || legacyScheduledConfig;
    scheduledEnabled.setAttribute('aria-checked', String(!state.paused && !state.terminated));
    scheduledEnabled.textContent = state.paused ? '启用定时任务' : '停用定时任务';
    scheduledEnabled.disabled = Boolean(state.terminated);
    document.getElementById('scheduledRunNow').disabled = Boolean(state.paused || state.terminated || state.demoState === 'running');
    renderScheduledRunList();
  }
  function setScheduledEditing(editing, mode = 'edit') {
    scheduledEdit.setAttribute('aria-expanded', String(editing && mode === 'edit'));
    if (editing) {
      scheduledDrawerMode = mode;
      scheduledEditDrawer.dataset.mode = mode;
      scheduledEditReturnFocus = document.activeElement;
      const config = createdScheduledTasks.get(selectedScheduledTask);
      const creating = mode === 'create';
      document.getElementById('scheduledEditTitle').textContent = creating ? '创建定时任务' : '编辑定时任务';
      document.getElementById('scheduledDrawerIntro').textContent = creating ? '创建自动执行的定时任务，任务会在后台运行。' : '设置自动执行的定时任务，任务会在后台运行。';
      document.getElementById('scheduledDrawerSubmit').textContent = creating ? '创建' : '保存';
      scheduledEditForm.elements.namedItem('name').value = creating ? '' : config?.name || document.getElementById('scheduledName').textContent;
      scheduledEditForm.elements.namedItem('prompt').value = creating ? '' : config?.description || legacyScheduledConfig.description;
      const initialFolderId = creating ? 'default' : config?.folderId || conversationExamples.get(scheduledReportTask).folderId || 'default';
      const initialDeviceId = creating
        ? (activeComposerDeviceId || 'local')
        : (config?.deviceId || FOLDERS.find(folder => folder.id === initialFolderId)?.device || 'local');
      syncScheduledDeviceOptions(initialDeviceId);
      syncScheduledProjectOptions(scheduledDeviceSelect?.value || initialDeviceId, initialFolderId);
      const timeText = creating ? '每日 09:00' : config?.schedule || legacyScheduledConfig.schedule;
      scheduledEditForm.elements.namedItem('repeat').value = creating || timeText.startsWith('自定义') ? '自定义' : timeText.match(/每日|工作日|每周|每月/)?.[0] || '每日';
      scheduledEditForm.elements.namedItem('cadence').value = config?.cadence || '每天';
      scheduledEditForm.elements.namedItem('interval').value = config?.interval || '1';
      scheduledEditForm.elements.namedItem('time').value = timeText.match(/\d{2}:\d{2}/)?.[0] || '09:00';
      updateScheduledCustomRows();
      scheduledPushEnabled.checked = creating ? true : config?.push ?? legacyScheduledConfig.push;
      scheduledChannelSetup.hidden = !scheduledPushEnabled.checked;
      scheduledConnectionMethods.set('feishu', 'qr');
      scheduledConnectionMethods.set('wecom', 'qr');
      scheduledConnectionMethods.set('dingtalk', 'qr');
      selectedFeishuRecipients = new Set(creating ? [] : config?.feishuRecipients ?? legacyScheduledConfig.feishuRecipients);
      feishuConnected = !creating && (config?.feishuConnected ?? selectedFeishuRecipients.size > 0);
      scheduledFeishuSearch.value = '';
      scheduledFeishuSelectedOnly.checked = false;
      document.getElementById('scheduledFeishuFeedback').textContent = '';
      scheduledChannelSelectionFeedback.textContent = '';
      renderScheduledFeishuRecipients();
      const savedChannels = config?.channels ?? (config?.channel ? [config.channel] : legacyScheduledConfig.channels ?? [legacyScheduledConfig.channel]);
      setScheduledChannels(creating ? ['feishu'] : savedChannels);
      updateScheduledFieldCounts();
      scheduledEditDrawer.inert = false;
      scheduledEditDrawer.setAttribute('aria-hidden', 'false');
      scheduledEditBackdrop.hidden = false;
      resetScheduledDrawerScrollState();
      resetScheduledPromptScrollState();
      scheduledDrawerScroll.scrollTop = 0;
      requestAnimationFrame(() => {
        if (scheduledEditDrawer.inert) return;
        scheduledEditDrawer.classList.add('open');
        scheduledEditForm.elements.namedItem('name').focus({ preventScroll: true });
      });
    } else {
      resetScheduledDrawerScrollState();
      resetScheduledPromptScrollState();
      scheduledEditDrawer.classList.remove('open');
      scheduledEditDrawer.inert = true;
      scheduledEditDrawer.setAttribute('aria-hidden', 'true');
      scheduledEditBackdrop.hidden = true;
      if (scheduledEditReturnFocus?.isConnected) scheduledEditReturnFocus.focus({ preventScroll: true });
      scheduledEditReturnFocus = null;
    }
  }
  const scheduledDrawerScroll = scheduledEditDrawer.querySelector('.scheduled-drawer-scroll');
  const scheduledPromptTextarea = document.getElementById('scheduledEditPrompt');
  const bindScheduledScrollVisibility = element => {
    if (!element) return () => {};
    let timer;
    element.addEventListener('scroll', () => {
      if (!scheduledEditDrawer.classList.contains('open')) return;
      element.classList.add('is-scrolling');
      clearTimeout(timer);
      timer = setTimeout(() => element.classList.remove('is-scrolling'), 650);
    }, { passive: true });
    return () => {
      clearTimeout(timer);
      element.classList.remove('is-scrolling');
    };
  };
  const resetScheduledDrawerScrollState = bindScheduledScrollVisibility(scheduledDrawerScroll);
  const resetScheduledPromptScrollState = bindScheduledScrollVisibility(scheduledPromptTextarea);
  scheduledEdit.addEventListener('click', () => {
    setScheduledMoreOpen(false);
    setScheduledEditing(!scheduledEditDrawer.classList.contains('open'));
  });
  document.getElementById('scheduledEditClose').addEventListener('click', () => setScheduledEditing(false));
  document.getElementById('scheduledEditCancel').addEventListener('click', () => setScheduledEditing(false));
  scheduledEditBackdrop.addEventListener('click', () => setScheduledEditing(false));
  scheduledEditDrawer.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setScheduledEditing(false); return; }
    if (event.key !== 'Tab') return;
    const controls = Array.from(scheduledEditDrawer.querySelectorAll('button, input, select, textarea'))
      .filter(element => !element.disabled && element.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  scheduledEditForm.elements.namedItem('name').addEventListener('input', updateScheduledFieldCounts);
  scheduledEditForm.elements.namedItem('prompt').addEventListener('input', updateScheduledFieldCounts);
  scheduledEditForm.elements.namedItem('repeat').addEventListener('change', updateScheduledCustomRows);
  scheduledEditForm.elements.namedItem('cadence').addEventListener('change', updateScheduledCustomRows);
  document.getElementById('scheduledTemplateButton').addEventListener('click', () => {
    scheduledEditForm.elements.namedItem('name').value = '每周工作周报';
    scheduledEditForm.elements.namedItem('prompt').value = weeklyReportPrompt;
    scheduledEditForm.elements.namedItem('repeat').value = '每周';
    updateScheduledCustomRows();
    updateScheduledFieldCounts();
  });
  scheduledPushEnabled.addEventListener('change', () => { scheduledChannelSetup.hidden = !scheduledPushEnabled.checked; });
  scheduledChannelInputs.forEach(input => input.addEventListener('change', () => {
    const channel = input.dataset.scheduledChannel;
    if (input.checked) {
      selectedScheduledChannels.add(channel);
      expandedScheduledChannel = channel;
    } else {
      selectedScheduledChannels.delete(channel);
    }
    scheduledChannelSelectionFeedback.textContent = '';
    renderScheduledChannels();
  }));
  scheduledChannelExpandButtons.forEach(button => button.addEventListener('click', () => {
    expandedScheduledChannel = button.dataset.scheduledExpand;
    scheduledChannelSelectionFeedback.textContent = '';
    renderScheduledChannels();
  }));
  scheduledChannelExpandButtons.forEach((button, index) => button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const next = scheduledChannelExpandButtons[(index + (event.key === 'ArrowRight' ? 1 : -1) + scheduledChannelExpandButtons.length) % scheduledChannelExpandButtons.length];
    next.click();
    next.focus();
  }));
  document.getElementById('scheduledQrActivate').addEventListener('click', () => {
    if (!expandedScheduledChannel) return;
    if (expandedScheduledChannel === 'feishu') {
      feishuConnected = true;
      selectedFeishuRecipients.add('yibao');
      renderScheduledFeishuRecipients();
      renderScheduledChannels();
      document.getElementById('scheduledFeishuFeedback').textContent = '演示绑定成功，请选择接收方。';
      return;
    }
    const connection = scheduledConnections.get(expandedScheduledChannel) || {};
    scheduledConnections.set(expandedScheduledChannel, { ...connection, connected: true });
    document.getElementById('scheduledQrFeedback').textContent = '演示绑定成功。';
  });
  scheduledEditDrawer.querySelectorAll('[data-scheduled-method]').forEach(button =>
    button.addEventListener('click', () => setScheduledConnectionMethod(button.dataset.scheduledMethod)));
  scheduledFeishuSearch.addEventListener('input', renderScheduledFeishuRecipients);
  scheduledFeishuSearch.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); });
  scheduledFeishuSelectedOnly.addEventListener('change', renderScheduledFeishuRecipients);
  scheduledFeishuRecipientRows.forEach(row => row.querySelector('input').addEventListener('change', event => {
    if (event.currentTarget.checked) selectedFeishuRecipients.add(row.dataset.recipientId);
    else selectedFeishuRecipients.delete(row.dataset.recipientId);
    document.getElementById('scheduledFeishuFeedback').textContent = '';
    renderScheduledFeishuRecipients();
  }));
  document.getElementById('scheduledFeishuHelp').addEventListener('click', event => {
    event.preventDefault();
    document.getElementById('scheduledFeishuFeedback').textContent = '请先在飞书中添加接收方，再回到这里选择。此页面展示示例接收方。';
  });
  document.getElementById('scheduledBotHelp').addEventListener('click', event => {
    event.preventDefault();
    scheduledChannelFeedback.textContent = `请在${scheduledChannelNames[expandedScheduledChannel]}的机器人设置中获取 Bot ID 和 Bot Secret。此页面仅演示绑定流程。`;
  });
  for (const key of ['botId', 'botSecret']) {
    scheduledEditForm.elements.namedItem(key).addEventListener('input', () => {
      const draft = Object.fromEntries(['botId', 'botSecret'].map(field =>
        [field, scheduledEditForm.elements.namedItem(field).value]));
      if (expandedScheduledChannel) {
        const connection = scheduledConnections.get(expandedScheduledChannel) || {};
        scheduledConnections.set(expandedScheduledChannel, { ...connection, ...draft });
      }
      scheduledChannelFeedback.textContent = '';
    });
  }
  scheduledEditForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = scheduledEditForm.elements.namedItem('name').value.trim();
    const description = scheduledEditForm.elements.namedItem('prompt').value.trim();
    const time = scheduledEditForm.elements.namedItem('time').value;
    const repeat = scheduledEditForm.elements.namedItem('repeat').value;
    const cadence = scheduledEditForm.elements.namedItem('cadence').value;
    const interval = Math.max(1, Number(scheduledEditForm.elements.namedItem('interval').value) || 1);
    const schedule = repeat === '自定义' ? `自定义 · ${cadence}，每隔 ${interval}${cadence === '每周' ? '周' : cadence === '每月' ? '个月' : '天'} ${time}` : `${repeat} ${time}`;
    if (!name || !description || !time) return;
    if (scheduledPushEnabled.checked && !selectedScheduledChannels.size) {
      scheduledChannelSelectionFeedback.textContent = '请至少选择一个推送频道。';
      scheduledChannelInputs[0].focus();
      return;
    }
    if (scheduledPushEnabled.checked && selectedScheduledChannels.has('feishu') && !feishuConnected) {
      const method = scheduledConnectionMethods.get('feishu');
      const connection = scheduledConnections.get('feishu') || {};
      if (method === 'qr') {
        expandedScheduledChannel = 'feishu';
        renderScheduledChannels();
        document.getElementById('scheduledQrFeedback').textContent = '请先扫码绑定飞书。';
        document.getElementById('scheduledQrActivate').focus();
        return;
      }
      if (!connection.botId?.trim() || !connection.botSecret?.trim()) {
        expandedScheduledChannel = 'feishu';
        renderScheduledChannels();
        scheduledChannelFeedback.textContent = '请填写 Bot ID 和 Bot Secret。';
        scheduledEditForm.elements.namedItem(!connection.botId?.trim() ? 'botId' : 'botSecret').focus();
        return;
      }
      feishuConnected = true;
      selectedFeishuRecipients.add('yibao');
    }
    if (scheduledPushEnabled.checked && selectedScheduledChannels.has('feishu') && !selectedFeishuRecipients.size) {
      expandedScheduledChannel = 'feishu';
      renderScheduledChannels();
      document.getElementById('scheduledFeishuFeedback').textContent = '请至少选择一个飞书接收方。';
      return;
    }
    for (const channel of ['wecom', 'dingtalk']) {
      if (!scheduledPushEnabled.checked || !selectedScheduledChannels.has(channel)) continue;
      const connection = scheduledConnections.get(channel) || {};
      if (scheduledConnectionMethods.get(channel) === 'qr') {
        if (connection.connected) continue;
        expandedScheduledChannel = channel;
        renderScheduledChannels();
        document.getElementById('scheduledQrFeedback').textContent = `请先扫码绑定${scheduledChannelNames[channel]}。`;
        document.getElementById('scheduledQrActivate').focus();
        return;
      }
      if (!connection.botId?.trim() || !connection.botSecret?.trim()) {
        expandedScheduledChannel = channel;
        renderScheduledChannels();
        scheduledChannelFeedback.textContent = '请填写 Bot ID 和 Bot Secret。';
        scheduledEditForm.elements.namedItem(!connection.botId?.trim() ? 'botId' : 'botSecret').focus();
        return;
      }
    }
    const deliveryConfig = {
      push: scheduledPushEnabled.checked,
      channels: scheduledChannelOrder.filter(channel => selectedScheduledChannels.has(channel)),
      feishuRecipients: [...selectedFeishuRecipients],
      feishuConnected,
      connectedChannels: ['wecom', 'dingtalk'].filter(channel => {
        const connection = scheduledConnections.get(channel) || {};
        return selectedScheduledChannels.has(channel) && (connection.connected || (connection.botId?.trim() && connection.botSecret?.trim()));
      }),
    };
    if (scheduledDrawerMode === 'create') {
      const task = document.createElement('a');
      task.className = 'task flush';
      task.href = '#';
      task.dataset.taskType = 'scheduled';
      task.dataset.openConversation = '';
      task.innerHTML = `<span class="task-name"></span><span class="task-state" title="定时任务"><svg class="task-schedule-icon" viewBox="0 0 24 24" role="img" aria-label="定时任务"><path d="M8.13602 1.6026C8.35556 1.95386 8.24877 2.41657 7.89752 2.6361L3.8975 5.1361C3.54624 5.35563 3.08353 5.24885 2.864 4.8976C2.64447 4.54634 2.75125 4.08363 3.1025 3.8641L7.10253 1.3641C7.45378 1.14457 7.91649 1.25135 8.13602 1.6026ZM15.864 1.6026C16.0835 1.25135 16.5462 1.14457 16.8975 1.3641L20.8975 3.8641C21.2488 4.08363 21.3555 4.54635 21.136 4.8976C20.9165 5.24885 20.4538 5.35563 20.1025 5.1361L16.1025 2.6361C15.7512 2.41657 15.6445 1.95385 15.864 1.6026ZM12 4.7501C7.44365 4.7501 3.75 8.44375 3.75 13.0001C3.75 17.5564 7.44365 21.2501 12 21.2501C16.5563 21.2501 20.25 17.5564 20.25 13.0001C20.25 8.44375 16.5563 4.7501 12 4.7501ZM2.25 13.0001C2.25 7.61532 6.61522 3.2501 12 3.2501C17.3848 3.2501 21.75 7.61532 21.75 13.0001C21.75 18.3849 17.3848 22.7501 12 22.7501C6.61522 22.7501 2.25 18.3849 2.25 13.0001ZM12 8.2501C12.4142 8.2501 12.75 8.58589 12.75 9.0001V12.6894L15.0303 14.9698C15.3232 15.2627 15.3232 15.7375 15.0303 16.0304C14.7374 16.3233 14.2626 16.3233 13.9697 16.0304L11.4697 13.5304C11.329 13.3898 11.25 13.199 11.25 13.0001V9.0001C11.25 8.58589 11.5858 8.2501 12 8.2501Z" fill-rule="evenodd" clip-rule="evenodd"/></svg></span>`;
      attachTaskActions(task);
      task.querySelector('.task-name').textContent = name;
      scheduledReportTask.after(task);
      taskHomes.set(task, { parent: task.parentElement, next: task.nextSibling });
      taskIds.set(task, `demo-conversation-${nextTaskId++}`);
      const config = { name, description, schedule, cadence, interval, deviceId: scheduledDeviceSelect?.value || 'local', folderId: scheduledProjectSelect.value, ...deliveryConfig };
      createdScheduledTasks.set(task, config);
      scheduledRunTasks.add(task);
      conversationExamples.set(task, { folderId: config.folderId, turns: [{ sentAt:new Date().toISOString(), prompt: description, reply: '定时任务已创建。首次运行后，结果会显示在这条对话中。' }], files: [] });
      task.addEventListener('click', e => {
        if (e.target.closest('.row-acts, .row-act')) return;
        e.preventDefault();
        showScheduledTaskDetails(task);
        setConversationOpen(true, task);
      });
      setScheduledEditing(false);
      showScheduledTaskDetails(task);
      setConversationOpen(true, task);
      setScheduledPanelOpen(true);
      renderScheduledOverview();
      refreshClipped();
      return;
    }
    if (createdScheduledTasks.has(selectedScheduledTask)) {
      const config = { ...createdScheduledTasks.get(selectedScheduledTask), name, description, schedule, cadence, interval, deviceId: scheduledDeviceSelect?.value || 'local', folderId: scheduledProjectSelect.value, ...deliveryConfig };
      createdScheduledTasks.set(selectedScheduledTask, config);
      selectedScheduledTask.querySelector('.task-name').textContent = name;
      conversationExamples.get(selectedScheduledTask).folderId = config.folderId;
      showScheduledTaskDetails(selectedScheduledTask);
      if (activeConversationTask === selectedScheduledTask) updateConversationTaskTitle(selectedScheduledTask);
      syncConversationScheduledCards(selectedScheduledTask, config);
      setScheduledEditing(false);
      renderScheduledOverview();
      refreshClipped();
      return;
    }
    document.getElementById('scheduledName').textContent = name;
    setScheduledPrompt(description);
    document.getElementById('scheduledTime').textContent = schedule;
    Object.assign(legacyScheduledConfig, { description, schedule, deviceId: scheduledDeviceSelect?.value || 'local', folderId: scheduledProjectSelect.value, ...deliveryConfig });
    document.getElementById('scheduledProjectSummary').textContent = scheduledProjectSelect.selectedOptions[0]?.textContent || '默认文件夹';
    scheduledRuns.forEach(run => { run.task.querySelector('.task-name').textContent = name; });
    const previousFolder = FOLDERS.find(folder => folder.id === conversationExamples.get(scheduledReportTask).folderId);
    const nextFolder = FOLDERS.find(folder => folder.id === scheduledProjectSelect.value);
    if (previousFolder && nextFolder && previousFolder !== nextFolder) {
      previousFolder.files = previousFolder.files.filter(node => !scheduledRuns.some(run => run.artifactNode === node));
      scheduledRuns.forEach(run => nextFolder.files.push(run.artifactNode));
      renderToolTree();
    }
    scheduledRuns.forEach(run => { conversationExamples.get(run.task).folderId = scheduledProjectSelect.value; });
    document.getElementById('scheduledDeliverySummary').textContent = scheduledDeliverySummary(legacyScheduledConfig);
    if (scheduledRunTasks.has(activeConversationTask)) updateConversationTaskTitle(activeConversationTask);
    setScheduledEditing(false);
    renderScheduledOverview();
    refreshClipped();
  });
  scheduledEnabled.addEventListener('click', event => {
    const button = event.currentTarget;
    const enabled = button.getAttribute('aria-checked') !== 'true';
    const config = createdScheduledTasks.get(selectedScheduledTask) || legacyScheduledConfig;
    config.paused = !enabled;
    showScheduledTaskDetails(selectedScheduledTask);
    renderScheduledOverview();
    setScheduledMoreOpen(false);
  });
  // 示例轮次跨越数天；真实发送的时间在进入对话时记录，而不是入队时记录。
  const demoTurnMinutesAgo = [4320, 4260, 2880, 2820, 1440, 1380, 360, 180, 40, 4];
  const historyAnchor = new Date();
  function pastWorkdayTime(daysAgo, hour, minute) {
    const date = new Date(historyAnchor);
    date.setDate(date.getDate() - daysAgo);
    date.setHours(hour, minute, 0, 0);
    return date.getTime();
  }
  // Seed the undated examples once. Relative sidebar times and recorded messages take precedence.
  const sampleHistory = new Map([
    ['artifactShowcaseTask', pastWorkdayTime(0, 15, 10)],
    ['scheduledCardTask', pastWorkdayTime(0, 15, 30)],
    ['backgroundAgentTask', pastWorkdayTime(1, 10, 18)],
    ['backgroundProcessTask', pastWorkdayTime(3, 17, 12)],
    ['backgroundMixedTask', pastWorkdayTime(4, 15, 32)],
    ['interventionTask', pastWorkdayTime(2, 11, 7)],
    ['widgetCase-compare', pastWorkdayTime(3, 9, 45)],
    ['widgetCase-budget', pastWorkdayTime(5, 14, 20)],
    ['widgetCase-diagnose', pastWorkdayTime(6, 10, 35)],
    ['recoveryTask', pastWorkdayTime(2, 16, 50)],
    ['systemRecoveryTask', pastWorkdayTime(7, 11, 15)],
  ]);
  function initialConversationTime(task, turn, index) {
    if (turn?.sentAt) return Date.parse(turn.sentAt);
    const minutesAgo = turn?.minutesAgo ?? (task === conversationTask ? demoTurnMinutesAgo[index] : null);
    if (minutesAgo != null) return historyAnchor.getTime() - minutesAgo * 60000;
    const age = task.querySelector('.task-time')?.textContent.trim().match(/^(\d+)([mhd])$/);
    if (age) return historyAnchor.getTime() - Number(age[1]) * ({m: 1, h: 60, d: 1440}[age[2]]) * 60000;
    return sampleHistory.get(task.id) || 0;
  }
  const conversationThreads = new Map();
  const messageStore = window.CatPawConversationFork.createMessageStore();
  let messageFork = null;
  const forkComposerContexts = new Map();
  const conversationComposerDrafts = new Map();
  const startedConversationDemos = new Set();
  const conversationGoals = new Map([[overviewTask, overviewGoal]]);
  // Motion Lab / Text & tools / B · Slide up.
  const rollSnapshots = new WeakMap();
  let pendingToolRoll = null;
  const stepMotion = {
    exit(text, tool, textChanges, allowScene = false) {
      if (reducedMotion.matches || (strategyScene && !allowScene)) return null;
      if (tool) {
        const snapshot = (tool.querySelector(':scope > summary') || tool).cloneNode(true);
        if (tool.matches('.background-agent-choice-detail,.background-current-action')) rollSnapshots.set(tool, snapshot);
        else pendingToolRoll = snapshot;
      }
      if (textChanges) text?.animate([{opacity:1},{opacity:0}], {duration:220,easing:'cubic-bezier(.4,0,.6,1)'});
      // Old and new rows roll together, rather than waiting for the exit to finish.
      return {finished:Promise.resolve(),cancel() {}};
    },
    enter(text, tool, allowScene = false) {
      if (reducedMotion.matches || (strategyScene && !allowScene)) return;
      text?.animate([{opacity:0},{opacity:1}], {duration:220,delay:120,easing:'cubic-bezier(.22,.68,0,1)',fill:'backwards'});
      if (!tool) return;
      if (!tool.matches('.stage-tool-call,.background-agent-choice-detail,.background-current-action')) return;
      const isTask = tool.matches('.background-agent-choice-detail,.background-current-action');
      const old = isTask ? rollSnapshots.get(tool) : pendingToolRoll;
      if (isTask) rollSnapshots.delete(tool); else pendingToolRoll = null;
      const slot = tool.querySelector(':scope > summary') || tool;
      const label = slot.querySelector('.stage-tool-description') || slot;
      const content = label.textContent;
      const letters = [];
      label.replaceChildren();
      for (const word of content.split(/(\s+)/)) {
        if (!word) continue;
        if (/^\s+$/.test(word)) {label.append(document.createTextNode(word));continue;}
        const group = document.createElement('span');
        group.className = 'demo-roll-word';
        for (const character of Array.from(word)) {
          const letter = document.createElement('span');
          letter.className = 'demo-roll-letter';letter.textContent = character;
          group.append(letter);letters.push(letter);
        }
        label.append(group);
      }
      slot.classList.add('demo-roll-slot');
      const animations = [];
      const roll = (node, from, to, delay, duration, fade = false) => {
        const animation = node.animate([{transform:from,opacity:fade?0:1},{transform:to,opacity:1}], {duration,delay,easing:'cubic-bezier(.32,.72,0,1)',fill:'both'});
        animations.push(animation);
      };
      if (old) {
        const ghost = document.createElement('span');
        ghost.className = 'demo-roll-ghost';ghost.setAttribute('aria-hidden','true');ghost.inert = true;
        ghost.append(...old.childNodes);slot.append(ghost);
        roll(ghost,'translateY(0)','translateY(-100%)',120,420);
      }
      for (const icon of slot.querySelectorAll(':scope > .stage-tool-icon,:scope > svg')) roll(icon,'translateY(110%)','translateY(0)',120,420,true);
      const stagger = (index, gap, spread) => spread * (-Math.expm1(-index * gap / spread));
      letters.forEach((letter,i) => roll(letter,'translateY(110%)','translateY(0)',120+stagger(i,5,110),360+stagger(i,2,60),true));
      Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        slot.querySelector(':scope > .demo-roll-ghost')?.remove();
        label.replaceChildren(document.createTextNode(content));
        slot.classList.remove('demo-roll-slot');
        animations.forEach(animation => animation.cancel());
      });
    }
  };
  const browserControlDemo=window.createBrowserControlDemo({thread:conversationThread,onComplete:()=>browserQueues.get(activeConversationTask)?.dispatchPending(),syncProgress:syncStageDemoControls,preserveConversationScrollRange,renderStageAcknowledgement,replaceStageContent});
  const recoveryDemos=new Map([[recoveryTask,'supplement'],[retryRecoveryTask,'retry'],[failureRecoveryTask,'failure'],...extraRecoveryCases.map(({task,mode})=>[task,mode])].map(([task,mode])=>[task,(task===recoveryTask?window.CatPawClarificationDemo:window.CatPawRecoveryDemo).createController({
    intro: strategyScene==='2.3',
    renderPlan:state=>renderConversationPlan(clarificationPlan.map(title=>({title})),state.phase==='done'?1:0,state.open,false,state.phase!=='done','clarificationPlanBody'),
    renderExecution:renderClarificationExecution,
    async waitForRequestReady(){
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const panel=conversationThread.querySelector('.clarify-reply');
      const animations=panel?.getAnimations({subtree:true}).filter(animation=>animation.effect?.getTiming().iterations!==Infinity)||[];
      await Promise.allSettled(animations.map(animation=>animation.finished));
    },
    replaceExecution:(panel,markup,animate)=>replaceStageContent(panel,markup,animate),
    replaceReply(panel,markup){
      const template=document.createElement('template');template.innerHTML=markup;
      const next=template.content.firstElementChild;panel.dataset.recoveryStage=next.dataset.recoveryStage;panel.dataset.introStep=next.dataset.introStep;
      replaceStageContent(panel,next.innerHTML,false);
    },
    appendTurn(text,html){
      conversationThread.insertAdjacentHTML('beforeend',renderConversationTurnTime(new Date())+renderUserMessage(text,[])+`<div class="conversation-message assistant-message"><div class="assistant-content">${html}${renderMessageMeta('assistant')}</div></div>`);
      moveConversationProgressToLatestTurn();renderConversationTurnNav();
      requestAnimationFrame(()=>{conversationScroll.scrollTop=conversationScroll.scrollHeight;});
    },
    thread:conversationThread,mode,stepMotion,systemHost:['retry','exhausted','system'].includes(mode)?document.getElementById('recoverySystemHost'):null,actionHost:mode==='auth'?document.getElementById('recoveryActionHost'):null,host:document.getElementById('clarificationQuestionHost'),composer:conversationComposer,
    onChange:(phase,execution={})=>{
      if(mode==='auth'){
        const pending=['blocked','handoff','deferred'].includes(phase);
        if(pending)task.dataset.state='await';else delete task.dataset.state;
        task.querySelector('.task-state').innerHTML=pending?'<em class="tag-await">待授权</em>':'';
      }
      if(task===recoveryTask){
        const pending=['asking','closed'].includes(phase),running=phase==='reading'||execution.submitted&&!execution.complete;
        if(pending)task.dataset.state='await';else if(running)task.dataset.state='running';else delete task.dataset.state;
        task.querySelector('.task-state').innerHTML=pending?'<em class="tag-await">待确认</em>':running?'<i class="spinner" aria-label="执行中"></i>':'';
      }
      if(activeConversationTask===task)conversationThreads.set(task,conversationThread.innerHTML);
      scheduleConversationFollow();
    },
  })]));
  const recoverySceneTasks={'2.3':recoveryTask,'2.3-2':retryRecoveryTask,'2.3-3':document.getElementById('systemRecoveryTask'),'2.3-6':failureRecoveryTask};
  const supplierDemo = window.CatPawSupplierDemo.createController({
    container:conversationThread,
    isActive:() => activeConversationTask === supplierComparisonTask,
    appendTurn(text, html) {
      conversationThread.insertAdjacentHTML('beforeend', renderConversationTurnTime(new Date()) + renderUserMessage(text, []) +
        `<div class="conversation-message assistant-message"><div class="assistant-content">${html}${renderMessageMeta('assistant')}</div></div>`);
      moveConversationProgressToLatestTurn();
      renderConversationTurnNav();
      requestAnimationFrame(() => {
        const latest = conversationThread.querySelector('.assistant-message:last-child');
        if (latest) conversationScroll.scrollTop += latest.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top - 20;
      });
    },
    persist:() => {
      if (activeConversationTask === supplierComparisonTask) conversationThreads.set(supplierComparisonTask, conversationThread.innerHTML);
    },
  });
  function restoreQueuedMessage(message) {
    if(conversationPage.hidden || (activeConversationTask!==interventionTask && !(browserTasks.has(activeConversationTask) && browserControlDemo.acceptsQueuedMessages)))return false;
    const text=message.rawText??message.text;
    const existing=conversationPrompt.value.trim();
    conversationPrompt.value=[text,existing].filter(Boolean).join('\n\n');
    const files=selectedLibraryFiles.get(conversationPrompt);
    for(const entry of message.attachments||[])if(!files.some(file=>file.node===entry.node))files.push(entry);
    renderLibraryFileCards(conversationPrompt);
    for(const skill of message.skills||[])addSkillTag(conversationPrompt,skill);
    if (message.knowledge?.length) restoreKnowledgeSelection(conversationPrompt, message);
    artifactSelection?.restoreDraft(message.references||[]);
    resizeConversationPrompt();
    conversationComposerDrafts.set(activeConversationTask,conversationPrompt.value);
    conversationPrompt.focus({preventScroll:true});
    conversationPrompt.setSelectionRange(0,text.length);
    return true;
  }
  const queueIds={pip:'browserMessageQueue',summary:'browserSummaryQueue',prompt:'browserPromptQueue',overview:'browserOverviewQueue'};
  const browserQueues=new Map([...browserTasks].map(task=>[task,window.CatPawQueueDemo.createController({
    container:document.getElementById(queueIds[task.dataset.browserPresentation]),thread:conversationThread,
    onEdit:restoreQueuedMessage,onDispatch:beginConversationTurn,
  })]));
  const queueDemo = window.CatPawQueueDemo.createController({
    characterInterval:['2.2','2.2-2','2.2-3'].includes(strategyScene)?80:55,
    container:document.getElementById('conversationQueueGroup'),thread:conversationThread,
    onResume:message=>{
      conversationThread.insertAdjacentHTML('beforeend',
        (message?renderConversationTurnTime(new Date())+renderUserMessage(message.text,message.attachments,false,message.references):'')+
        `<div class="conversation-message assistant-message"><div class="assistant-content">${queueDemo.initial()}</div></div>`);
      moveConversationProgressToLatestTurn();
      renderConversationTurnNav();
      requestAnimationFrame(()=>{conversationScroll.scrollTop=conversationScroll.scrollHeight;});
    },
    onEdit:restoreQueuedMessage,
    onChange:()=>{
      if(activeConversationTask===interventionTask)conversationThreads.set(interventionTask,conversationThread.innerHTML);
      syncInterventionComposer();
    },
  });
  function syncInterventionComposer(){
    const executionVisible=!conversationPage.hidden&&conversationGoalTag.hidden;
    const isIntervention=activeConversationTask===interventionTask&&executionVisible;
    const panel=activeConversationTask===conversationTask&&executionVisible?conversationThread.querySelector('.conversation-stage-demo'):null;
    const paused=isIntervention?queueDemo.state.paused:Boolean(panel?.dataset.pausedAt);
    const running=isIntervention?queueDemo.state.running:Boolean(panel&&conversationStageFrames[Number(panel.dataset.stageFrame)]?.stage!=='done');
    const hasMessage=Boolean(conversationPrompt.value.trim()||selectedLibraryFiles.get(conversationPrompt)?.length||selectedSkills.get(conversationPrompt)?.length||conversationPrompt.knowledgeBases?.length||artifactSelection?.entries().length);
    const action=paused?(hasMessage?'resume':'continue'):running&&!hasMessage?'pause':'send';
    const label=action==='pause'?'暂停当前任务':action==='continue'?'继续当前任务':action==='resume'?'发送':isIntervention&&running?'加入队列':'发送';
    conversationSend.dataset.executionAction=action;
    conversationSend.title=label;
    conversationSend.setAttribute('aria-label',label);
    conversationSend.disabled=action==='send'&&(!hasMessage||(!conversationGoalTag.hidden&&!conversationPrompt.value.trim()));
    conversationSend.classList.toggle('is-pause',action==='pause');
    const icon=conversationSend.querySelector('.ic');
    const iconMarkup=action==='continue'
        ?'<path d="M7 5.5a1 1 0 0 1 1.5-.85l10.4 6.4a1.1 1.1 0 0 1 0 1.9l-10.4 6.4A1 1 0 0 1 7 18.5Z"/>'
        :'<path d="m5.5 11.5 6.5-6.5 6.5 6.5M12 5v14"/>';
    if(icon.innerHTML!==iconMarkup)icon.innerHTML=iconMarkup;
  }
  function handleConversationComposerAction(){
    syncInterventionComposer();
    const action=conversationSend.dataset.executionAction;
    if(action==='pause'||action==='continue'){
      if(activeConversationTask===interventionTask){
        if(action==='pause')queueDemo.pause();else queueDemo.resume();
      }else if(activeConversationTask===conversationTask){
        if(action==='pause')setConversationStagePaused(conversationThread.querySelector('.conversation-stage-demo'),true);
        else resumeConversationStageWithMessage();
      }
      return;
    }
    sendConversationMessage();
  }
  window.addEventListener('pagehide',()=>queueDemo.stop());

  const summaryArtifactsMoreBtn = document.getElementById('summaryArtifactsMore');
  if (summaryArtifactsMoreBtn) {
    summaryArtifactsMoreBtn.addEventListener('click', () => {
      const expanded = fileGrid.dataset.expanded !== 'true';
      fileGrid.dataset.expanded = String(expanded);
      summaryArtifactsMoreBtn.setAttribute('aria-expanded', String(expanded));
      summaryArtifactsMoreBtn.textContent = expanded ? '收起' : '查看全部';
    });
  }

  const summaryPartnersList = document.getElementById('summaryPartnersList');
  if (summaryPartnersList) {
    summaryPartnersList.addEventListener('click', event => {
      const button = event.target.closest('.summary-partner');
      if (button && window.openSubagentWorkspace) {
        setSummaryOpen(false);
        window.openSubagentWorkspace(button);
      }
    });
  }

  const summaryBrowserPreview = document.getElementById('summaryBrowserPreview');
  const summaryTodoList = document.getElementById('summaryTodoList');
  const summaryScheduleOpen = document.getElementById('summaryScheduleOpen');
  let activeSummaryScheduledTask = null;

  function findSummaryScheduledTask(task) {
    if (!task) return null;
    if (task === overviewTask) {
      const linked = scheduledCardTasksByKey.get(overviewScheduleKey);
      if (linked && createdScheduledTasks.has(linked)) return linked;
    }
    if (createdScheduledTasks.has(task)) return task;
    if (scheduledRunTasks.has(task)) {
      const run = scheduledRuns.find(entry => entry.task === task);
      if (run?.ownerTask && createdScheduledTasks.has(run.ownerTask)) return run.ownerTask;
    }
    const example = conversationExamples.get(task);
    const cardKey = example?.turns?.find(turn => turn.scheduledCard?.taskKey)?.scheduledCard?.taskKey
      || conversationThread.querySelector('[data-open-scheduled-card]')?.dataset.openScheduledCard;
    if (cardKey) {
      const linked = scheduledCardTasksByKey.get(cardKey);
      if (linked && createdScheduledTasks.has(linked)) return linked;
    }
    return null;
  }

  function renderSummaryPartnersForConversation(task) {
    const section = document.getElementById('summaryPartnersSection');
    if (!section || !summaryPartnersList) return;
    if (!task || conversationPage.hidden) {
      section.hidden = true;
      summaryPartnersList.innerHTML = '';
      return;
    }
    if (task === overviewTask) {
      const browser = browserControlDemo.summary;
      section.hidden = false;
      const html = overviewPartners.map((partner, index) => {
        const status = index === 0 || browser?.completedSteps === overviewPlan.length ? '已完成' : browser?.waiting ? '等待接管' : browser?.completedSteps ? '进行中' : '待开始';
        return `<button type="button" class="et-member summary-partner" data-summary-agent="${esc(partner.name)}" data-status="${esc(status)}" data-et-round="${overviewPartnerRound.id}" data-et-path="${index}">${teamDemo.avatar(partner)}<span class="summary-partner-name">${esc(partner.name)}</span><small class="summary-partner-status">${esc(status)}</small><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`;
      }).join('');
      if (summaryPartnersList.innerHTML !== html) summaryPartnersList.innerHTML = html;
      return;
    }
    const members = new Map();
    const collect = (node) => {
      const name = node.dataset.summaryAgent?.trim();
      if (!name || members.has(name)) return;
      const img = node.querySelector('img');
      const avatarSrc = node.dataset.agentAvatar || img?.getAttribute('src') || '';
      const inCompletedHistory = Boolean(node.closest('.slt-history'));
      const liveCapsule = document.querySelector(`.background-agent-capsule[data-summary-agent="${CSS.escape(name)}"]`);
      const status = inCompletedHistory
        ? '已完成'
        : liveCapsule?.dataset.agentStatus
          || node.querySelector('.et-member-status, .summary-partner-status')?.textContent.trim()
          || node.dataset.agentStatus
          || '执行中';
      members.set(name, {
        name,
        avatarSrc,
        status,
        detail: node.dataset.agentDetail || '',
        round: node.dataset.etRound || '',
        path: node.dataset.etPath || '',
      });
    };
    conversationThread.querySelectorAll('.et-member[data-summary-agent], .slt-dispatch-mention[data-summary-agent]').forEach(collect);
    document.querySelectorAll('.background-work-group .et-member[data-summary-agent]').forEach(collect);
    conversationThread.querySelectorAll('.stage-delegation-node').forEach((node, idx) => {
      const name = node.querySelector('.stage-delegation-title')?.textContent?.trim();
      if (!name || members.has(name)) return;
      const paused = node.closest('.conversation-stage-demo')?.dataset.pausedAt;
      const state = node.dataset.state;
      const avatarIndex = Number(node.dataset.delegationIndex ?? node.querySelector('details')?.dataset.delegationIndex ?? idx);
      members.set(name, {
        name,
        avatarSrc: demoAgentAvatarSrc(avatarIndex),
        status: state === 'done' ? '已完成' : paused ? '已暂停' : state === 'running' ? '执行中' : '等待中',
        detail: node.querySelector('.stage-agent-open')?.dataset.agentDetail || node.querySelector('details > p')?.textContent || '',
        round: '',
        path: '',
      });
    });
    conversationThread.querySelectorAll('.conversation-subagent').forEach((node, idx) => {
      const name = node.querySelector('.conversation-activity-detail')?.textContent?.trim();
      if (!name || members.has(name)) return;
      members.set(name, {
        name,
        avatarSrc: demoAgentAvatarSrc(idx),
        status: node.querySelector('.is-done') ? '已完成' : '执行中',
        detail: '',
        round: '',
        path: '',
      });
    });
    document.querySelectorAll('.background-agent-capsule[data-background-kind="agent"]').forEach((node, idx) => {
      const name = node.dataset.summaryAgent?.trim();
      if (!name || members.has(name)) return;
      const img = node.querySelector('img');
      members.set(name, {
        name,
        avatarSrc: node.dataset.agentAvatar || img?.getAttribute('src') || demoAgentAvatarSrc(idx),
        status: node.dataset.agentStatus || '执行中',
        detail: node.dataset.agentDetail || '',
        round: '',
        path: '',
      });
    });
    section.hidden = members.size === 0;
    if (!members.size) {
      summaryPartnersList.innerHTML = '';
      return;
    }
    const html = [...members.values()].map(member => {
      const avatar = member.avatarSrc
        ? `<img class="stage-agent-avatar" src="${esc(member.avatarSrc)}" alt="" aria-hidden="true">`
        : `<img class="stage-agent-avatar" src="${demoAgentAvatarSrc(0)}" alt="" aria-hidden="true">`;
      const attrs = [
        `data-summary-agent="${esc(member.name)}"`,
        `data-status="${esc(member.status)}"`,
        member.detail ? `data-agent-detail="${esc(member.detail)}"` : '',
        member.avatarSrc ? `data-agent-avatar="${esc(member.avatarSrc)}"` : '',
        member.round ? `data-et-round="${esc(member.round)}"` : '',
        member.path !== '' ? `data-et-path="${esc(member.path)}"` : '',
      ].filter(Boolean).join(' ');
      return `<button type="button" class="et-member summary-partner" ${attrs}>${avatar}<span class="summary-partner-name">${esc(member.name)}</span><small class="summary-partner-status">${esc(member.status)}</small><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`;
    }).join('');
    if (summaryPartnersList.innerHTML !== html) summaryPartnersList.innerHTML = html;
  }

  renderSummaryActivity = function () {
    const task = conversationPage.hidden ? null : activeConversationTask;

    // 1. 长期目标
    const goalSection = document.getElementById('summaryGoalSection');
    const goal = task ? conversationGoals.get(task) : null;
    if (goalSection) {
      goalSection.hidden = !goal;
      if (goal) {
        const goalText = document.getElementById('summaryGoalText');
        goalText.textContent = goal;
        goalText.title = goal;
      }
    }

    // 2. 定时任务
    const scheduleSection = document.getElementById('summaryScheduleSection');
    activeSummaryScheduledTask = findSummaryScheduledTask(task);
    const config = activeSummaryScheduledTask ? createdScheduledTasks.get(activeSummaryScheduledTask) : null;
    if (scheduleSection) {
      scheduleSection.hidden = !config;
      if (config) {
        const scheduleName = document.getElementById('summaryScheduleName');
        scheduleName.textContent = config.name;
        scheduleName.title = config.name;
        document.getElementById('summaryScheduleTime').textContent = `${config.schedule} ${config.paused ? '已暂停' : '已启用'}`;
      }
    }

    // 3. 任务进度
    const todoSection = document.getElementById('summaryTodoSection');
    const browser = task && browserTasks.has(task) ? browserControlDemo.summary : null;
    const frame = task === conversationTask
      ? conversationStageFrames[Number(conversationThread.querySelector('.conversation-stage-demo')?.dataset.stageFrame)]
      : null;
    let todoTitles = null;
    let todoCompleted = 0;
    let todoActiveState = 'current';
    if (browser) {
      todoTitles = task === overviewTask ? overviewPlan.map(step => step.title) : ['打开门店管理后台', '登录并进入湖滨店详情', '核对周末营业时间并回复'];
      todoCompleted = browser.completedSteps;
      todoActiveState = browser.waiting ? 'waiting' : 'current';
    } else if (frame) {
      todoTitles = conversationStagePlan.map(step => step.title);
      todoCompleted = completedStageCount(frame);
      todoActiveState = 'current';
    } else if (task) {
      const plans = conversationThread.querySelectorAll('.stage-plan');
      const latestPlan = plans.length ? plans[plans.length - 1] : null;
      const stepNodes = latestPlan ? [...latestPlan.querySelectorAll('.stage-plan-step')] : [];
      if (stepNodes.length) {
        todoTitles = stepNodes.map(node => node.querySelector('.stage-plan-title-text')?.textContent.trim() || node.textContent.trim());
        todoCompleted = stepNodes.filter(node => node.dataset.state === 'done').length;
        const activeNode = stepNodes.find(node => node.dataset.state !== 'done');
        todoActiveState = activeNode?.dataset.state || 'pending';
      }
    }
    if (todoSection && summaryTodoList) {
      todoSection.hidden = !todoTitles?.length;
      if (todoTitles?.length) {
        document.getElementById('summaryTodoTitle').textContent = `任务进度（${todoCompleted}/${todoTitles.length}）`;
        const statusLabels = { done: '已完成', current: '进行中', waiting: '等待接管', pending: '待开始' };
        const todoMarkup = todoTitles.map((title, index) => {
          const state = index < todoCompleted ? 'done' : index === todoCompleted ? todoActiveState : 'pending';
          return `<li class="stage-plan-step" data-state="${state}" aria-label="${esc(title)}，${statusLabels[state] || ''}"${state === 'current' ? ' aria-current="step"' : ''}><span class="stage-plan-number" aria-hidden="true"><span class="stage-plan-digit">${index + 1}</span></span><span class="stage-plan-title"><span class="stage-plan-title-text">${esc(title)}</span></span></li>`;
        }).join('');
        if (summaryTodoList.innerHTML !== todoMarkup) summaryTodoList.innerHTML = todoMarkup;
      }
    }

    // 4. 团队成员
    renderSummaryPartnersForConversation(task);

    // 5. 浏览器与电脑（暂不在摘要内展示）
    const opsSection = document.getElementById('summaryOperationsSection');
    if (opsSection) opsSection.hidden = true;
  }

  document.getElementById('summaryBrowserTab')?.addEventListener('click', () => browserControlDemo.viewTab());
  document.getElementById('summaryComputerView')?.addEventListener('click', () => browserControlDemo.viewComputer());
  summaryBrowserPreview?.addEventListener('click', () => browserControlDemo.viewComputer());
  summaryScheduleOpen?.addEventListener('click', () => {
    if (!activeSummaryScheduledTask) return;
    setSummaryOpen(false);
    selectedScheduledTask = activeSummaryScheduledTask;
    showScheduledTaskDetails(activeSummaryScheduledTask);
    setScheduledEditing(true, 'edit');
  });
  function updateSummaryArtifactBadge() {
    const scheduled = mainView.classList.contains('conversation-open') && scheduledRunTasks.has(activeConversationTask);
    content.classList.toggle('scheduled-conversation', scheduled);
    const count = conversationPage.hidden ? 0 : (conversationExamples.get(activeConversationTask)?.files.length || 0);
    outputToggle.setAttribute('aria-label', count ? `摘要，${count} 个产物` : '摘要');
    summaryPopover.setAttribute('aria-label', '摘要');
  }
  const conversationTaskTitle = document.getElementById('conversationTaskTitle');
  function updateConversationTaskTitle(task) {
    const name = task.querySelector('.task-name')?.textContent.trim() || '当前任务';
    const scheduledRun = scheduledRuns.find(run => run.task === task);
    conversationTaskTitle.textContent = scheduledRun ? `${name} ${scheduledRun.date}` : name;
  }
  const conversationTaskMore = document.getElementById('conversationTaskMore');
  const conversationTaskFeedback = document.getElementById('conversationTaskFeedback');
  // 预置进展只用于演示；阶段说明与执行状态分开，便于后续接入真实事件。
  let disclosureMode = 'work';
  try { disclosureMode = localStorage.getItem('catpaw-disclosure-mode') === 'development' ? 'development' : 'work'; } catch (_) { /* Preview may disallow storage. */ }
  const disclosureSettings = document.getElementById('disclosureSettings');
  const disclosureSettingsTrigger = document.querySelector('.settings-nav');
  disclosureSettings.querySelector(`[name="disclosureMode"][value="${disclosureMode}"]`).checked = true;
  disclosureSettingsTrigger.addEventListener('click', (event) => {
    event.preventDefault();
    disclosureSettings.showModal();
  });
  document.getElementById('disclosureSettingsClose').addEventListener('click', () => disclosureSettings.close());
  disclosureSettings.addEventListener('change', (event) => {
    if (event.target.name !== 'disclosureMode') return;
    disclosureMode = event.target.value === 'development' ? 'development' : 'work';
    try { localStorage.setItem('catpaw-disclosure-mode', disclosureMode); } catch (_) { /* Keep the current choice for this session. */ }
    const panel = conversationThread.querySelector('.conversation-stage-demo');
    if (panel) updateConversationStage(panel, Number(panel.dataset.stageFrame), panel.querySelector('.stage-plan-toggle')?.getAttribute('aria-expanded') === 'true');
  });
  disclosureSettings.addEventListener('close', () => disclosureSettingsTrigger.focus());
  const conversationStageFrames = [
    {
      acknowledgement: '明白，你希望结合趋势图和异常明细，找出需要优先跟进的门店，并明确处理顺序。我会整理优先级依据和跟进建议，缺失记录及责任归属会保留为待确认项。',
      stage: 'plan', planCompleted: 0, globalState: 'planning',
    },
    {
      stage: 'work', planCompleted: 0, globalState: 'reading',
      progress: '我会先读三份资料，再核对订单口径和时间字段。',
      tool: '读取文件', toolIcon: 'file', technical: '打开趋势图、门店履约异常明细.xlsx 和门店履约分析.docx，检查订单 ID、门店及时间字段。',
      detail: '正在读取三份资料并检查可用字段',
      call: { name: 'read_file', input: { files: ['趋势图.png', '门店履约异常明细.xlsx', '门店履约分析.docx'] } },
      completed: '已读取趋势图、异常明细和分析文档',
    },
    {
      stage: 'work', planCompleted: 0, globalState: 'analyzing',
      progress: '我会先读三份资料，再核对订单口径和时间字段。',
      tool: '表格分析', toolIcon: 'table', technical: '按订单 ID 去重，检查接单、到店、出餐和交接时间戳；缺失值不参与确定性归因。',
      detail: '正在核对订单和时间字段，标出缺失记录',
      call: { name: 'python', input: { code: 'df = pd.read_excel("门店履约异常明细.xlsx")\ndf = df.drop_duplicates(subset=["订单 ID"])\ntime_fields = ["接单时间", "到店时间", "出餐时间", "交接时间"]\nmissing_records = df[df[time_fields].isna().any(axis=1)]' } },
      completed: '已核对订单口径，并标出缺失时间戳',
    },
    {
      stage: 'work', planCompleted: 1, globalState: 'analyzing',
      progress: '先按门店汇总异常订单。',
      tool: '汇总门店数据', toolIcon: 'table',
      detail: '正在统计各门店的异常订单数',
      call: { name: 'python', input: { code: 'store_counts = df.groupby("门店")["订单 ID"].nunique()' } },
      completed: '已汇总各门店的异常订单数',
    },
    {
      stage: 'work', planCompleted: 1, globalState: 'analyzing',
      progress: '按超时时长、订单数和发生频次排优先级。',
      tool: '数据分析', toolIcon: 'chart', technical: '按超时时长、影响订单数和重复发生次数比较异常；缺失时间戳记录单独保留。',
      detail: '正在比较异常持续时间、影响范围和重复发生情况',
      call: { name: 'python', input: { code: 'priority = df.sort_values(\n    ["超时时长", "影响订单数", "重复发生次数"],\n    ascending=False\n).head(5)' } },
      completed: '已比较异常的影响范围和重复情况',
    },
    {
      stage: 'work', planCompleted: 1, globalState: 'checking',
      progress: '再对照分析文档，检查有无遗漏。',
      tool: '读取文档', toolIcon: 'document', technical: '读取门店履约分析.docx 的结论段，逐项对照异常明细中的门店、时段与订单数量。',
      detail: '正在把筛选结果与分析文档交叉核对',
      call: { name: 'read_file', input: { path: '门店履约分析.docx', section: '结论与建议' } },
      completed: '已对照分析文档复核优先级',
    },
    {
      stage: 'checkpoint', planCompleted: 2, globalState: 'summarizing',
      summary: '已筛出 5 条优先异常。',
    },
    {
      stage: 'work', planCompleted: 2, globalState: 'generating',
      progress: '我会列出处理顺序，标明哪些事项需要人工确认。',
      tool: '整理结果', toolIcon: 'list', technical: '汇总优先跟进的 5 条异常，列出门店侧处理顺序和待确认的责任归属。',
      detail: '正在整理 5 条优先异常和处理建议',
      call: { name: 'python', input: { code: 'recommendations = priority.copy()\nrecommendations["责任归属"] = "待人工确认"\nrecommendations.to_excel("门店履约异常明细.xlsx", index=False)' } },
      completed: '已整理 5 条优先异常和处理顺序',
    },
    {
      stage: 'work', planCompleted: 2, globalState: 'checking',
      progress: '逐条核对建议对应的订单记录。',
      tool: '结果检查', toolIcon: 'check', technical: '检查每条建议与异常明细的对应关系；保留待确认责任方和缺失时间戳。',
      detail: '正在复核建议与原始记录的对应关系',
      call: { name: 'python', input: { code: 'assert recommendations["订单 ID"].isin(df["订单 ID"]).all()\nassert recommendations["责任归属"].eq("待人工确认").all()\nassert len(recommendations) == 5' } },
      completed: '已复核建议依据和待确认事项',
    },
    {
      stage: 'checkpoint', planCompleted: 3, globalState: 'generating',
      summary: '5 条建议已复核，缺失时间和责任归属已标为待确认。',
    },
    {
      stage: 'done', planCompleted: 3, globalState: 'done',
      summary: '已整理 5 条优先异常及跟进建议，详见明细表。',
      caveat: '缺失时间戳与责任归属仍待人工核实。',
    },
  ];
  const conversationStagePlan = [
    { title: '核对资料口径' },
    { title: '比较门店跟进优先级' },
    { title: '整理处理建议与待人工确认事项' },
  ];
  const conversationStageDelegations = [
    { title: '核对超时时长', detail: '按门店汇总超时订单，找出持续时间最长的异常。' },
    { title: '评估影响范围', detail: '统计受影响的订单数，确认哪些门店需要优先处理。' },
    { title: '排查重复异常', detail: '核对同类问题是否反复出现，避免只看单次峰值。' },
    { title: '复核分析结论', detail: '将筛选结果与分析文档交叉核对，标出遗漏或矛盾。' },
  ];
  const conversationGlobalStates = {
    planning: '正在制定计划',
    thinking: '思考中', reading: '读取中', analyzing: '分析中',
    generating: '生成中', checking: '检查中', summarizing: '整理中', done: '已完成',
  };
  const stageFileIcon = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/><path class="tool-icon-read-line" d="M9 13h6"/><path class="tool-icon-read-line" d="M9 17h6"/>';
  const stageToolIcons = {
    subagent: '<rect x="3" y="8" width="18" height="12" rx="4"/><circle cx="12" cy="4" r="1.5"/><path d="M12 5.5V8"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="14" r="1.1"/><circle cx="15.5" cy="14" r="1.1"/></g>',
    agent: '<g fill="none" stroke="none"><path d="M12 4.3V2.5" stroke-width="1.5" stroke-linecap="round" stroke="currentColor"/><path d="M17.5 4C19.7091 4 21.5 5.79086 21.5 8V9C22.3284 9 23 9.67157 23 10.5V15.5C23 16.3284 22.3284 17 21.5 17C21.4718 17 21.4439 16.9967 21.416 16.9951C20.9418 19.8351 18.4746 22 15.5 22H8.5L8.19141 21.9922C5.356 21.8485 3.04167 19.7363 2.58398 16.9951C2.55614 16.9967 2.52823 17 2.5 17C1.67157 17 1 16.3284 1 15.5V10.5C1 9.67157 1.67157 9 2.5 9V8C2.5 5.79086 4.29086 4 6.5 4H17.5ZM6.5 5.5C5.11929 5.5 4 6.61929 4 8V16C4 18.4853 6.01472 20.5 8.5 20.5H15.5C17.9853 20.5 20 18.4853 20 16V8C20 6.61929 18.8807 5.5 17.5 5.5H6.5Z" fill="currentColor"/><path d="M14 16C13.5805 16.6007 12.8409 17 12 17C11.1591 17 10.4195 16.6007 10 16" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor"/><path d="M8.00127 13.3332C8.73727 13.3332 9.33457 12.7363 9.33457 11.9999C9.33457 11.2635 8.73727 10.6665 8.00127 10.6665C7.26527 10.6665 6.66797 11.2635 6.66797 11.9999C6.66797 12.7363 7.26527 13.3332 8.00127 13.3332Z" fill="currentColor"/><path d="M16.0013 13.3332C16.7373 13.3332 17.3346 12.7363 17.3346 11.9999C17.3346 11.2635 16.7373 10.6665 16.0013 10.6665C15.2653 10.6665 14.668 11.2635 14.668 11.9999C14.668 12.7363 15.2653 13.3332 16.0013 13.3332Z" fill="currentColor"/></g>',
    code: '<path class="tool-icon-bracket" d="m8 7-5 5 5 5"/><path class="tool-icon-bracket" d="m16 7 5 5-5 5"/><path d="m14 4-4 16"/>',
    file: stageFileIcon,
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M15 9v11"/><path class="tool-icon-table-row" d="M3 14h18"/>',
    chart: '<path d="M4 19V5M4 19h17"/><path class="tool-icon-trend" d="M8 15l4-4 3 2 5-7M17 6h3v3"/>',
    document: stageFileIcon,
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path class="tool-icon-list-check" d="m4 6 1 1 2-2"/><path class="tool-icon-list-check" d="m4 12 1 1 2-2"/><path class="tool-icon-list-check" d="m4 18 1 1 2-2"/>',
    check: '<circle cx="11" cy="11" r="7"/><path class="tool-icon-result-check" d="m8 11 2 2 4-4"/><path d="m16.3 16.3 4.7 4.7"/>',
  };

  function completedStageCount(frame) {
    return frame.planCompleted;
  }

  function renderStageCallDetails(frame, completed = false) {
    const input = frame.call.input;
    const code = typeof input.code === 'string' ? input.code : JSON.stringify(input, null, 2);
    const language = frame.call.name === 'python' ? 'Python' : frame.call.name;
    const operations = conversationStageFrames.includes(frame) ? {
      '读取文件': [['file', 'read_file("趋势图.png")'], ['file', 'read_file("门店履约异常明细.xlsx")'], ['file', 'read_file("门店履约分析.docx")']],
      '表格分析': [['terminal', 'pd.read_excel("门店履约异常明细.xlsx")'], ['terminal', 'df.drop_duplicates(subset=["订单 ID"])'], ['terminal', 'df[time_fields].isna().any(axis=1)']],
      '汇总门店数据': [['terminal', 'df.groupby("门店")'], ['terminal', 'store_groups["订单 ID"].nunique()']],
      '数据分析': [['terminal', 'df.sort_values(["超时时长", "影响订单数", "重复发生次数"], ascending=False)'], ['terminal', 'priority.head(5)']],
      '读取文档': [['file', 'read_file("门店履约分析.docx", section="结论与建议")']],
      '整理结果': [['terminal', 'recommendations = priority.copy()'], ['terminal', 'recommendations["责任归属"] = "待人工确认"'], ['terminal', 'recommendations.to_excel("门店履约异常明细.xlsx", index=False)']],
      '结果检查': [['terminal', 'recommendations["订单 ID"].isin(df["订单 ID"]).all()'], ['terminal', 'recommendations["责任归属"].eq("待人工确认").all()'], ['terminal', 'assert len(recommendations) == 5']]
    }[frame.tool] : null;
    const terminalIcon = '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3"/><path class="stage-terminal-cursor" d="M13 15h4"/>';
    const calls = operations ? `<ul class="stage-call-operations">${operations.map(([kind, operation]) => `<li><svg class="ic stage-call-operation-icon" viewBox="0 0 24 24" aria-hidden="true">${kind === 'terminal' ? terminalIcon : stageToolIcons.file}</svg><span title="${esc(operation)}">${esc(operation)}</span></li>`).join('')}</ul>` : '';
    return `<div class="stage-call-details">${calls}<div class="stage-tool-code-block"><span class="stage-tool-code-label">${esc(language)}</span><pre><code>${esc(code)}</code></pre>${completed ? `<div class="stage-tool-code-result">${esc(frame.completed)}</div>` : ''}</div></div>`;
  }

  function renderCompletedStageCall(event, index, development, isNew) {
    const icon = stageToolIcons[development && event.call.name === 'python' ? 'code' : event.toolIcon];
    return `<li class="stage-completed-item${isNew ? ' is-new' : ''}"><details class="stage-completed-call" data-stage-completed-call="${index}"><summary aria-label="${esc(event.completed)}，展开查看工具信息"><span class="stage-completed-icon" aria-hidden="true"><svg viewBox="0 0 24 24" class="ic">${icon}</svg></span><span class="stage-completed-text">${esc(event.completed)}</span><svg viewBox="0 0 24 24" class="ic stage-call-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>${renderStageCallDetails(event, true)}</details></li>`;
  }

  function renderCompletedAgentCall() {
    return `<li class="stage-completed-item"><details class="stage-completed-call" data-stage-completed-call="agents"><summary aria-label="已调取 4 个子智能体，展开查看任务"><span class="stage-completed-icon" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24">${stageToolIcons.subagent}</svg></span><span class="stage-completed-text">已调取 4 个子智能体，完成门店异常分析与复核</span><svg viewBox="0 0 24 24" class="ic stage-call-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="stage-call-details stage-agent-history">${renderStageDelegations(5, true)}</div></details></li>`;
  }

  function renderStageToolCall(frame, development, completed = false) {
    const name = development ? frame.call.name : frame.tool;
    const icon = stageToolIcons[development && frame.call.name === 'python' ? 'code' : frame.toolIcon];
    return `<details class="stage-tool-call" data-tool-state="${completed ? 'done' : 'running'}"${development ? ' open' : ''}><summary aria-label="${esc(development ? name : frame.detail)}，${completed ? '已完成' : '运行中'}，展开查看工具调用"><span class="stage-tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24" class="ic">${icon}</svg></span><span class="stage-tool-copy">${development ? `<strong>${esc(name)}</strong>` : ''}<span class="stage-tool-description">${esc(completed ? frame.completed : frame.detail)}</span></span><svg viewBox="0 0 24 24" class="ic stage-call-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary>${renderStageCallDetails(frame, completed)}</details>`;
  }

  function renderStageAcknowledgement(text) {
    const segmenter = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
      : null;
    const characters = segmenter
      ? Array.from(segmenter.segment(text), ({ segment }) => segment)
      : Array.from(text);
    const interval = Math.min(52, 560 / Math.max(1, characters.length - 1));
    return characters.map((character, index) => `<span class="stage-ink-fragment" style="--ink-delay:${120 + Math.round(index * interval)}ms">${esc(character)}</span>`).join('');
  }

  function renderStageDelegations(frameIndex, completed = false) {
    if (frameIndex !== 4 && frameIndex !== 5) return '';
    const reviewing = frameIndex === 5;
    const rows = conversationStageDelegations.map((task, index) => {
      const state = completed ? 'done' : reviewing ? (index < 3 ? 'done' : 'running') : (index < 3 ? 'running' : 'queued');
      const status = state === 'done' ? '已完成' : state === 'running' ? '执行中' : '等待中';
      return `<li class="stage-delegation-node" data-state="${state}" data-delegation-index="${index}" style="--stage-agent-color:${['var(--ds-link-3)','var(--ds-warning-3)','var(--ds-primary-3)','var(--ds-purple-3, #A37AFF)'][index] || 'var(--text-4)'}"><button type="button" class="stage-agent-open" data-summary-agent="${esc(task.title)}" data-agent-detail="${esc(task.detail)}" data-agent-status="${status}" aria-label="子智能体：${esc(task.title)}，${status}，打开右侧面板"><img class="stage-agent-avatar" src="${demoAgentAvatarSrc(index)}" width="24" height="24" alt="" aria-hidden="true"><span class="stage-delegation-title">${esc(task.title)}</span><img class="stage-agent-open-arrow" src="assets/arrow-up-right-figma.svg" width="16" height="16" alt="" aria-hidden="true"></button></li>`;
    }).join('');
    const tree = `<div class="stage-delegation-tree"><ol class="stage-delegation-list">${rows}</ol><svg class="stage-delegation-flow" aria-hidden="true" focusable="false"></svg></div>`;
    if (completed) return `<section class="stage-delegation" aria-label="已调取的子智能体">${tree}</section>`;
    return `<section class="stage-delegation" aria-label="子智能体任务分派"><p class="stage-delegation-heading"><span class="stage-delegation-icon" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24">${stageToolIcons.subagent}</svg></span><span>${reviewing ? '正在调取子智能体，汇总异常分析结果' : '正在调用子智能体，并行分析门店异常'}</span></p>${tree}</section>`;
  }

  const agentTransmissionStates = new WeakMap();
  let agentTransmissionSequence = 0;
  const agentTransmissionPacketGroups = 5;
  function syncAgentTransmissionPaths(panel) {
    if (!panel) return;
    panel.querySelectorAll('.stage-delegation-tree').forEach(tree => {
      const svg = tree.querySelector('.stage-delegation-flow');
      if (!svg) return;
      const paused = Boolean(tree.closest('.conversation-stage-demo')?.dataset.pausedAt);
      const running = paused || reducedMotion.matches ? [] : [...tree.querySelectorAll('.stage-delegation-node[data-state="running"]')];
      const old = agentTransmissionStates.get(tree);
      if (!running.length) {
        old?.cancel();
        agentTransmissionStates.delete(tree);
        svg.replaceChildren();
        tree.classList.remove('has-dispatch-flow');
        return;
      }
      const width = tree.clientWidth, height = tree.clientHeight;
      if (!width || !height) return;
      const section = tree.closest('.stage-delegation');
      const heading = section.querySelector('.stage-delegation-heading');
      const icon = heading?.querySelector('.stage-delegation-icon');
      const startY = icon ? heading.offsetTop + icon.offsetTop + icon.offsetHeight - tree.offsetTop : 0;
      const x = tree.querySelector('.stage-delegation-list').offsetLeft + .5;
      const allNodes = [...tree.querySelectorAll('.stage-delegation-node')];
      const allRoutes = allNodes.map(node => {
        const summary = node.querySelector('.stage-agent-open') || node.querySelector('summary');
        const endY = node.offsetTop + summary.offsetTop + summary.offsetHeight / 2;
        const avatar = node.querySelector('.stage-agent-avatar, .stage-agent-icon');
        const endX = avatar ? avatar.getBoundingClientRect().left - tree.getBoundingClientRect().left : x+9.5;
        return `M${x} ${startY}V${Math.max(startY,endY-8)}Q${x} ${endY} ${x+8} ${endY}H${endX}`;
      });
      const routes = running.map(node => allRoutes[allNodes.indexOf(node)]);
      const signature = JSON.stringify([width,height,x,startY,allRoutes,allNodes.map(node=>node.dataset.state)]);
      tree.classList.add('has-dispatch-flow');
      if (old?.signature === signature) {
        if (!old.animations.length) old.play();
        return;
      }
      // Details change geometry on every animation frame. Keep packets and clocks alive.
      if (old && old.nodes.length === running.length && old.nodes.every((node,index) => node === running[index])) {
        old.signature = signature;
        svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
        old.stem?.setAttribute('d',`M${x} ${startY}V0`);
        old.bases.forEach((item,index) => { item.path.setAttribute('d',allRoutes[index]); item.sync(); });
        old.packets.forEach(item => {
          item.route.setAttribute('d',routes[item.routeIndex]);
          item.length = item.route.getTotalLength();
        });
        cancelAnimationFrame(old.frame);
        old.draw();
        return;
      }
      old?.cancel();
      svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
      svg.replaceChildren();
      let stem = null;
      if (startY < 0) {
        stem = document.createElementNS('http://www.w3.org/2000/svg','path');
        stem.setAttribute('class','stage-delegation-stem');
        stem.setAttribute('d',`M${x} ${startY}V0`);
        svg.append(stem);
      }
      const ns = 'http://www.w3.org/2000/svg';
      const defs = document.createElementNS(ns,'defs');
      svg.append(defs);
      const bases = allRoutes.map((d,index) => {
        const node = allNodes[index];
        const path = document.createElementNS(ns,'path');
        path.setAttribute('d',d);
        path.setAttribute('class','stage-agent-base' + (node.dataset.state === 'queued' ? ' is-queued' : ''));
        const gradient = document.createElementNS(ns,'linearGradient');
        const id = `stage-agent-terminal-${++agentTransmissionSequence}`;
        gradient.setAttribute('id',id);
        gradient.setAttribute('gradientUnits','userSpaceOnUse');
        const color = node.dataset.state === 'queued' ? 'var(--text-4)' : node.style.getPropertyValue('--stage-agent-color') || 'var(--text-4)';
        for (const [offset,colorValue] of [[0,'var(--ds-border-2)'],[1,color]]) {
          const stop = document.createElementNS(ns,'stop');
          stop.setAttribute('offset',offset); stop.setAttribute('stop-color',colorValue); gradient.append(stop);
        }
        defs.append(gradient); path.style.stroke = `url(#${id})`; svg.append(path);
        const sync = () => {
          const end = path.getPointAtLength(path.getTotalLength());
          gradient.setAttribute('x1',end.x-12); gradient.setAttribute('x2',end.x);
          gradient.setAttribute('y1',end.y); gradient.setAttribute('y2',end.y);
        };
        sync(); return {path,sync};
      });
      const packets = routes.flatMap((d,routeIndex) => {
        const route = document.createElementNS(ns,'path');
        route.setAttribute('d',d);
        defs.append(route);
        const length = route.getTotalLength();
        return Array.from({length:agentTransmissionPacketGroups},(_,group) => {
          const gradient = document.createElementNS(ns,'linearGradient');
          const id = `stage-agent-tail-${++agentTransmissionSequence}`;
          gradient.setAttribute('id',id);
          gradient.setAttribute('gradientUnits','userSpaceOnUse');
          for (const [offset,opacity] of [[0,0],[.18,.35],[.4,.8],[.55,1],[1,1]]) {
            const stop = document.createElementNS(ns,'stop');
            stop.setAttribute('offset',offset);
            stop.setAttribute('stop-color','#000');
            stop.setAttribute('stop-opacity',opacity*.13);
            gradient.append(stop);
          }
          defs.append(gradient);
          const packet = document.createElementNS(ns,'path');
          packet.setAttribute('class','stage-agent-packet');
          packet.style.stroke = `url(#${id})`;
          svg.append(packet);
          return {packet,route,gradient,length,group,routeIndex};
        });
      });
      const state = {signature,nodes:running,packets,bases,stem,animations:[],frame:null,play:null,draw:null,resizeObserver:null,cancel(){
        this.animations.forEach(animation => animation.cancel());
        this.animations=[];
        cancelAnimationFrame(this.frame);
        this.resizeObserver?.disconnect();
      }};
      state.play = () => {
        if (!tree.isConnected || agentTransmissionStates.get(tree) !== state) return;
        const duration = Math.max(1100,Math.min(2600,(Math.max(...packets.map(item => item.length))+40)*14))*1.25;
        const epoch = document.timeline?.currentTime;
        state.animations = packets.map(({packet,group}) => {
          const animation = packet.animate([
            {opacity:0,offset:0},
            {opacity:1,offset:.06},
            {opacity:1,offset:.94},
            {opacity:0,offset:1}
          ],{duration,delay:group*duration/agentTransmissionPacketGroups,easing:'linear',iterations:Infinity});
          if (typeof epoch === 'number') animation.startTime = epoch;
          return animation;
        });
        const draw = () => {
          if (!tree.isConnected || agentTransmissionStates.get(tree) !== state) {state.cancel();return;}
          packets.forEach(({packet,route,gradient,length,group},index) => {
            const elapsed = (state.animations[index].currentTime || 0) - group*duration/agentTransmissionPacketGroups;
            const phase = (elapsed % duration)/duration;
            const travel = -2 + (length+60)*phase;
            const begin = Math.max(0,travel-28), end = Math.min(length,travel);
            if (elapsed < 0 || begin >= end) {packet.setAttribute('d','');return;}
            const points = [];
            for (let distance=begin;distance<end;distance+=.5) points.push(route.getPointAtLength(distance));
            points.push(route.getPointAtLength(end));
            const tail = points[0], head = points[points.length-1];
            gradient.setAttribute('x1',tail.x);gradient.setAttribute('y1',tail.y);
            gradient.setAttribute('x2',head.x);gradient.setAttribute('y2',head.y);
            packet.setAttribute('d',points.map((point,i)=>`${i?'L':'M'}${point.x} ${point.y}`).join(' '));
          });
          state.frame = requestAnimationFrame(draw);
        };
        state.draw = draw;
        state.frame = requestAnimationFrame(draw);
      };
      agentTransmissionStates.set(tree,state);
      state.play();
      if (typeof ResizeObserver !== 'undefined') {
        state.resizeObserver = new ResizeObserver(() => {
          if (!tree.isConnected) {state.cancel();agentTransmissionStates.delete(tree);return;}
          syncAgentTransmissionPaths(panel);
        });
        state.resizeObserver.observe(tree);
      }
    });
  }
  conversationThread.addEventListener('toggle',event => {
    if (event.target.closest('.stage-delegation')) requestAnimationFrame(() => syncAgentTransmissionPaths(conversationThread));
  },true);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => syncAgentTransmissionPaths(conversationThread)).observe(conversationThread);

  const stageResultHistory = [];
  let versionPreviewActive = false;
  function stageResultNode() {
    const example = conversationExamples.get(conversationTask);
    return FOLDERS.find(folder => folder.id === example.folderId).files.find(file => file.name === '门店履约异常明细.xlsx');
  }
  let earlierArtifactVersions = null;
  const artifactVersionPreviewNodes = new Map();
  function hasVersionDemoHistory() { return ['3.3','3.3-2'].includes(strategyScene); }
  function artifactVersionCopy(version) {
    const copies = hasVersionDemoHistory() ? [
      ['整理异常明细初稿','按日期、门店和时段汇总异常记录，先保留订单量与超时单，方便核对范围。'],
      ['补充超时率，标出优先核查对象','根据订单量与超时单补充超时率，帮助比较不同门店和时段的影响程度。'],
      ['补充原因线索与待核实事项','加入异常原因线索，统一标记为待核实；增加行动跟踪表，记录负责人、期限和状态。'],
      ['完善跟进建议，形成可交付版本','对齐统计口径，补齐 5 条异常的处理建议与行动跟踪，保留需人工核实的事项。'],
      ['按超时率排序，优先查看高影响异常','按超时率从高到低排列异常明细，优先查看影响最大的时段。原始记录与行动跟踪保持不变。']
    ] : [
      ['整理门店履约异常明细','汇总 5 条异常与处理顺序，单列缺失记录和待确认的责任归属。'],
      ['按超时率排序，优先查看高影响异常','按超时率从高到低排列异常明细，优先查看影响最大的时段。原始记录与行动跟踪保持不变。']
    ];
    const [title,summary] = copies[Math.min(version - 1,copies.length - 1)];
    return {version,title,summary};
  }
  function priorArtifactVersions() {
    if (!hasVersionDemoHistory()) return [];
    if (!earlierArtifactVersions) {
      const base = structuredClone(stageResultHistory[0] || stageResultNode().preview.sheets);
      const initial = structuredClone(base[0]);
      initial.columns = initial.columns.slice(0,5);
      initial.rows = initial.rows.map(row => row.slice(0,5));
      const rates = structuredClone(base[0]);
      rates.columns = rates.columns.slice(0,6);
      rates.rows = rates.rows.map(row => [...row.slice(0,5),`${(Number(row[4])/Number(row[3])*100).toFixed(1)}%`]);
      const causes = structuredClone(base);
      causes[0].rows = causes[0].rows.map(row => [...row.slice(0,5),`${(Number(row[4])/Number(row[3])*100).toFixed(1)}%`,`待核实：${row[6]}`]);
      earlierArtifactVersions = [[initial],[rates],causes];
    }
    return earlierArtifactVersions;
  }
  function stageArtifactVersion() { return priorArtifactVersions().length + stageResultHistory.length + 1; }
  function artifactVersionRecords() {
    return [...priorArtifactVersions(),...stageResultHistory,stageResultNode().preview.sheets].map((sheets,index) => ({...artifactVersionCopy(index+1),sheets}));
  }
  function renderEarlierTurnArtifacts(index) {
    if (!hasVersionDemoHistory()) return '';
    const version = ({0:1,3:2,4:3,8:4})[index];
    if (!version) return '';
    const files = conversationExamples.get(conversationTask).files;
    const name = '门店履约异常明细.xlsx';
    const cards = [renderConversationArtifact(name,files.indexOf(name),artifactVersionCopy(version))];
    if (index === 8) cards.push(...files.filter(file => file !== name).map(file => renderConversationArtifact(file,files.indexOf(file))));
    return `<div class="conversation-artifacts${cards.length === 1 ? ' is-single' : ''}" aria-label="第 ${version} 版产物">${renderArtifactCardList(cards)}</div>`;
  }
  function renderStageRevision(resultName, version) {
    const before=stageResultHistory[stageResultHistory.length-1][0].rows;
    const after=stageResultNode().preview.sheets[0].rows;
    const moved=after.filter((row,index)=>JSON.stringify(row)!==JSON.stringify(before[index])).length;
    const counts = `<span class="stage-revision-added">+${moved}</span><span class="stage-revision-removed">−${moved}</span>`;
    return `<section class="stage-revision" aria-label="产物修改总结">
      <div class="stage-revision-icon" aria-hidden="true"><img src="assets/figma-diff.svg" alt="" width="22" height="22"></div>
      <div class="stage-revision-info"><span>已编辑 1 个文件</span><small aria-label="调整 ${moved} 行顺序，新增和移除各 ${moved} 行">${counts}</small></div>
      <button type="button" data-stage-undo aria-label="撤回本轮修改">撤销</button>
      <details class="stage-revision-details"><summary>审核</summary>
        <div class="stage-revision-comparison"><p>版本 ${version} · 按超时率从高到低排序，调整 ${moved} 行顺序</p>
          <table><thead><tr><th>位置</th><th>修改前</th><th>修改后</th></tr></thead>
          <tbody>${after.map((row,index)=>`<tr><td>${index+1}</td><td>${esc(before[index].slice(0,3).join(' · '))}</td><td>${esc(row.slice(0,3).join(' · '))}</td></tr>`).join('')}</tbody></table>
        </div>
      </details>
      <div class="stage-revision-files"><div class="stage-revision-file"><span class="stage-revision-filename" title="${esc(resultName)}">${esc(resultName)}</span><span class="stage-revision-counts" aria-label="调整 ${moved} 行顺序">${counts}</span></div></div>
      <p class="stage-version-status" role="status" aria-live="polite"></p>
    </section>`;
  }
  function renderStageResultSummary(htmlOnly, rows = [
      ['已完成', '核对资料与统计口径，整理出 5 条优先跟进异常。'],
      ['交付内容', htmlOnly ? 'HTML 看板，包含异常分布、处理优先级与跟进建议。' : '异常明细表，包含异常记录、处理顺序与跟进建议。'],
      ['待确认', '缺失的时间戳与责任归属已单列，需人工核实。']
    ]) {
    return `<div class="stage-result-summary-wrap"><table class="stage-result-summary-table" aria-label="生成结果总结"><thead><tr><th scope="col">总结项</th><th scope="col">内容</th></tr></thead><tbody>${rows.map(([label, body]) => `<tr><th scope="row">${esc(label)}</th><td>${esc(body)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function renderStageResult(frame) {
    const example = conversationExamples.get(conversationTask);
    if (example.files.length === 1 && /\.html?$/i.test(example.files[0])) {
      const name = example.files[0];
      return `<div class="stage-result"><section class="stage-summary" aria-label="工作总结"><p>已完成门店履约异常核对，整理出 5 条优先跟进异常。</p>${renderStageResultSummary(true)}</section><section class="stage-output" aria-label="产物"><div class="conversation-artifacts is-single stage-result-artifacts" aria-label="本轮产物">${renderConversationArtifact(name, 0)}</div></section></div>`;
    }
    const resultName = '门店履约异常明细.xlsx';
    const version = stageArtifactVersion();
    const revision = artifactVersionCopy(version);
    const summary = renderStageResultSummary(false);
    const change = revision.summary;
    return `<div class="stage-result"><section class="stage-summary" aria-label="工作总结"><p>已完成门店履约异常核对，整理出 5 条优先跟进异常。</p>${summary}</section><section class="stage-output" aria-label="产物"><div class="conversation-artifacts is-single stage-result-artifacts" aria-label="本轮产物">${renderConversationArtifact(resultName, conversationExamples.get(conversationTask).files.indexOf(resultName), revision)}</div></section>${stageResultHistory.length?renderStageRevision(resultName,version):`<section class="stage-changes" aria-label="本轮变化"><p><strong>本轮变化</strong><span>版本 ${version}</span></p><p>${change}</p><div class="stage-version-actions">${!stageResultHistory.length ? '<button type="button" data-stage-sort>按超时率排序</button>' : '<button type="button" data-stage-undo>撤回本轮修改</button>'}</div><p class="stage-version-status" role="status" aria-live="polite"></p></section>`}</div>`;
  }
  function renderConversationPlan(planSteps, completedCount, planOpen, before=false, waiting=false, bodyId="stagePlanBody") {
    const plan = planSteps.map((step, index) => {
      const state = before ? (index === 0 ? 'current' : 'pending') : index < completedCount ? 'done' : index === completedCount ? (waiting ? 'waiting' : 'current') : 'pending';
      const label = state === 'done' ? '已完成' : state === 'current' ? '进行中' : state === 'waiting' ? '等待补充' : '待开始';
      const statusIcon = `<span class="stage-plan-digit">${String(index + 1).padStart(2,'0')}</span>`;
      return `<li class="stage-plan-step" style="--plan-index:${index}" data-state="${state}" aria-label="${esc(step.title)}，${label}"${state === 'current' ? ' aria-current="step"' : ''}><span class="stage-plan-number" aria-hidden="true">${statusIcon}</span><span class="stage-plan-title"><span class="stage-plan-title-text">${esc(step.title)}</span></span></li>`;
    }).join('');
    return `<div class="stage-plan stage-plan-cascade" data-collapsed="${!planOpen}" aria-label="Agent 的待办任务"><button class="stage-plan-toggle" type="button" aria-expanded="${planOpen}" aria-controls="${bodyId}"><svg viewBox="0 0 24 24" class="ic stage-plan-icon" aria-hidden="true">${stageToolIcons.list}</svg><strong>待办任务</strong><span>已完成 ${completedCount}/${planSteps.length}</span><svg viewBox="0 0 24 24" class="ic stage-plan-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="stage-plan-body" id="${bodyId}"${planOpen ? '' : ' inert'}><ol>${plan}</ol></div></div>`;
  }

  // A todo task owns a stable sequence of analysis and tool entries until the next task begins.
  function renderStageTaskGroup(frames, frameIndex, development, accumulate = false) {
    const frame = frames[frameIndex];
    let start = frameIndex;
    if (accumulate) start = 1;
    while (start > 1 && frames[start-1].stage === 'work' && frames[start-1].planCompleted === frame.planCompleted) start--;
    const analysis = [];
    const entries = [];
    let delegationIndex = null;
    for (let index=start; index<=frameIndex; index++) {
      const event = frames[index];
      if (event.stage === 'checkpoint') {
        entries.push(`<section class="stage-task-step stage-checkpoint" data-stage-entry="${index}"><p>${esc(event.summary)}</p></section>`);
        continue;
      }
      if (event.stage !== 'work') continue;
      const progress = event.progress || '';
      const repeated = analysis.some(previous => previous === progress || previous.startsWith(progress));
      if (progress && !repeated) analysis.push(progress);
      const delegated = index === 4 || index === 5;
      if (delegated) delegationIndex = index;
      const tool = (!delegated || development) && event.call
        ? renderStageToolCall(event, development, index < frameIndex).replace('class="stage-tool-call"', `class="stage-tool-call" data-stage-tool-index="${index}"`)
        : '';
      entries.push(`<div class="stage-task-step" data-stage-entry="${index}">${progress && !repeated ? `<p>${esc(progress)}</p>` : ''}${tool}</div>`);
      if (accumulate && delegated && index === Math.min(frameIndex, 5)) {
        entries.push(renderStageDelegations(index, frameIndex > 5));
        delegationIndex = null;
      }
    }

    return `<section class="stage-current" data-task-group="${accumulate ? 'round' : frame.planCompleted}" role="status" aria-live="polite" aria-atomic="false">${entries.join('')}${delegationIndex !== null ? renderStageDelegations(delegationIndex) : ''}</section>`;
  }

  function renderConversationStageBody(frameIndex, planOpen = frameIndex === 0, newCompletedIndex = -1, thinkingOpen = false, visibleFrames = null, scenario = null) {
    const { frames = conversationStageFrames, planSteps = conversationStagePlan } = scenario || {};
    const frame = frames[frameIndex];
    const before = frame.stage === 'plan';
    const done = frame.stage === 'done';
    const development = disclosureMode === 'development';
    const completedCount = completedStageCount(frame);
    const planMarkup = renderConversationPlan(planSteps, completedCount, planOpen, before);
    const completedEvents = before ? [] : frames.slice(1, frameIndex).filter((event,index) => event.call && (!visibleFrames || visibleFrames.includes(index+1)));
    const completedItems = completedEvents.map((event, index) => renderCompletedStageCall(event, index, development, index === newCompletedIndex) + (!scenario && !visibleFrames && event === conversationStageFrames[5] ? renderCompletedAgentCall() : '')).join('');
    const checkpointMarkup = frames.slice(0, frameIndex + 1)
      .filter(event => event.stage === 'checkpoint')
      .map(event => `<section class="stage-checkpoint" data-completed-group="${event.planCompleted}" aria-label="${esc(planSteps[event.planCompleted - 1].title)}的阶段总结"><p>${esc(event.summary)}</p></section>`).join('');
    const completedMarkup = completedEvents.length || done
      ? `<div class="stage-thinking-details" id="stageThinkingDetails"${thinkingOpen ? '' : ' inert'}><div class="stage-thinking-details-inner">${done ? planMarkup + checkpointMarkup : ''}<section class="stage-completed" aria-label="已完成的过程"><ol>${completedItems}</ol></section></div></div>`
      : '';
    const delegationStage = !scenario && !visibleFrames && (frameIndex === 4 || frameIndex === 5);
    const accumulate = !scenario && !visibleFrames && !strategyScene;
    const currentMarkup = accumulate && !before ? renderStageTaskGroup(frames, frameIndex, development, true) : frame.stage !== 'work' ? '' : !scenario && !visibleFrames ? renderStageTaskGroup(frames, frameIndex, development) : `<section class="stage-current" role="status" aria-live="polite" aria-atomic="true"><p>${esc(frame.progress)}</p>${delegationStage ? renderStageDelegations(frameIndex) : ''}${!delegationStage || development ? renderStageToolCall(frame, development) : ''}</section>`;
    const resultMarkup = done && !scenario ? renderStageResult(frame) : '';
    const thinkingStatus = `<span class="global-status-paw" aria-hidden="true"></span><strong class="stage-global-label" role="status" aria-live="polite" aria-atomic="true">${esc(conversationGlobalStates[frame.globalState])}</strong><span class="stage-elapsed" aria-label="任务累计用时">${scenario ? formatStageElapsed(scenario.elapsed) : "0秒"}</span>`;
    const thinkingMarkup = `<div class="stage-thinking stage-progress-footer" data-global-state="${esc(frame.globalState)}">${completedEvents.length
      ? `<button class="stage-thinking-status stage-thinking-toggle" type="button" aria-expanded="${thinkingOpen}" aria-controls="stageThinkingDetails">${thinkingStatus}<svg viewBox="0 0 24 24" class="ic stage-thinking-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`
      : `<div class="stage-thinking-status">${thinkingStatus}</div>`}${completedMarkup}</div>`;
    return (before || accumulate ? `<article class="md conversation-reply stage-acknowledgement"><p>${renderStageAcknowledgement(frames[0].acknowledgement)}</p></article>` : '') + (done ? '' : planMarkup) + (done || accumulate ? '' : checkpointMarkup) + currentMarkup + resultMarkup + thinkingMarkup;
  }

  const clarificationPlan = ['确认套餐上线要求', '整理双人套餐搭配', '撰写上架文案并复核'];
  function renderClarificationExecution(answers, frameIndex, state) {
    const values = {goal:answers[0] || '待确认', dishes:answers[1] || '待补充', price:answers[2] || '待确认'};
    const frames = [
      {stage:'plan',globalState:'planning',planCompleted:0,acknowledgement:'收到，我会沿用你确认的要求整理套餐搭配和上架文案；未补充的内容保留待确认。'},
      {stage:'work',globalState:'analyzing',planCompleted:1,progress:'已整理经营目标和已提供的条件，接下来准备双人套餐搭配。',tool:'整理套餐搭配',detail:'根据已确认要求整理双人套餐搭配',toolIcon:'list',call:{name:'draft_meal_plan',input:values},completed:'已整理双人套餐搭配建议'},
      {stage:'work',globalState:'generating',planCompleted:2,progress:'套餐搭配建议已整理，接下来撰写上架文案，并标出需要你核对的条件。',tool:'撰写上架文案',detail:'撰写上架文案并复核待确认项',toolIcon:'document',call:{name:'draft_listing_copy',input:values},completed:'已整理上架文案草稿与待确认项'},
      {stage:'done',globalState:'done',planCompleted:3}
    ];
    const result = frameIndex === 3 ? `<div class="stage-result"><section class="stage-summary"><p>已按确认的要求整理套餐搭配建议和上架文案草稿。${answers[1]&&answers[2]?'发布前请核对菜品份量、最终售价和使用规则。':'尚未补充的菜品或售价保留待确认。'}</p></section>
      <article class="md conversation-reply clarify-result"><h3>套餐搭配建议</h3><ul><li>经营目标：${esc(values.goal)}</li><li>可用菜品与限制：${esc(values.dishes)}</li><li>套餐售价：${esc(values.price)}</li></ul>
      <p>${answers[1]?'以你提供的菜品为范围，核对是否足够两人分享，并明确饮品、小食与主菜的份量。':'建议按双人主菜、分享小食与饮品组织搭配；具体菜品和份量需要补充后确定。'}</p>
      <h3>上架文案草稿</h3><p>双人共享，好好吃一餐。${answers[1]?'搭配范围：'+esc(answers[1])+'。':'具体菜品待确认。'}${answers[2]?'售价参考：'+esc(answers[2])+'，最终上架价格待核对。':'售价待确认。'}</p>
      <p>以上为待核对草稿，本次确认不会直接发布套餐。</p></article></div>` : '';
    return result + renderConversationStageBody(frameIndex, state.planOpen, -1, state.thinkingOpen, null,
      {frames,planSteps:clarificationPlan.map(title=>({title})),elapsed:Math.floor((Date.now()-state.startedAt)/1000)});
  }

  function renderWidgetStage(root, phase, description) {
    const { acknowledgement, task, tool, title, modules, plainText = false } = description;
    const planSteps = (plainText ? [task, '列明所需资料与核查方法'] : [task, '读取 Widget 生成规范', tool]).map(title => ({ title }));
    const frames = plainText ? [
      { stage:'plan', globalState:'planning', planCompleted:0, acknowledgement },
      { stage:'work', globalState:'generating', planCompleted:1, progress:'正在整理已选核查项，并列明所需资料和核查方法。' },
      { stage:'work', globalState:'generating', planCompleted:1, progress:'正在整理已选核查项，并列明所需资料和核查方法。' },
      { stage:'done', globalState:'done', planCompleted:2 },
    ] : [
      { stage:'plan', globalState:'planning', planCompleted:0, acknowledgement },
      { stage:'work', globalState:'reading', planCompleted:1, progress:'我会先读取生成规范，再' + tool + '。',
        tool:'读取生成规范', detail:'读取 Widget 生成规范', toolIcon:'file',
        call:{ name:'read_me', input:{ modules } }, completed:'已读取 Widget 生成规范' },
      { stage:'work', globalState:'generating', planCompleted:2, progress:'我会先读取生成规范，再' + tool + '。',
        tool:'生成 Widget', detail:tool, toolIcon:'chart',
        call:{ name:'show_widget', input:{ title } }, completed:'已' + tool },
      { stage:'done', globalState:'done', planCompleted:3 },
    ];
    const planOpen = phase === 0 || (phase < 3 && root.dataset.planExpanded === 'true');
    const thinkingOpen = phase !== 0 && root.querySelector('.stage-thinking-toggle')?.getAttribute('aria-expanded') === 'true';
    const elapsed = Math.floor((Date.now() - Number(root.dataset.startedAt)) / 1000);
    return renderConversationStageBody(phase, planOpen, -1, thinkingOpen, null, { frames, planSteps, elapsed });
  }

  function renderConversationStage(entering = false) {
    return `<section class="conversation-stage-demo${entering ? ' is-entering' : ''}" data-stage-frame="0" data-started-at="${Date.now()}" aria-label="对话进度演示">${renderConversationStageBody(0)}</section>`;
  }

  let stageAutoTimer = null;
  let stageAdvanceTimer = null;
  let stageClockTimer = null;
  function formatStageElapsed(seconds) {
    const minutes = Math.floor(seconds / 60);
    return minutes ? `${minutes}分${seconds % 60}秒` : `${seconds}秒`;
  }
  function updateStageClock(panel) {
    const elapsed = panel.querySelector('.stage-elapsed');
    if (!elapsed) return;
    const startedAt = Number(panel.dataset.startedAt) || Date.now();
    const endedAt = Number(panel.dataset.finishedAt) || Number(panel.dataset.pausedAt) || Date.now();
    const seconds = Math.max(0, Math.floor((endedAt - startedAt - Number(panel.dataset.pausedDuration||0)) / 1000));
    elapsed.textContent = formatStageElapsed(seconds);
    if(panel.dataset.newRoundThinking&&Number(panel.dataset.stageFrame)===0&&!panel.dataset.pausedAt){
      const state=seconds<2?'thinking':'planning';
      const label=panel.querySelector('.stage-global-label');
      if(label&&label.textContent!==conversationGlobalStates[state])label.textContent=conversationGlobalStates[state];
      const thinking=panel.querySelector('.stage-thinking');if(thinking)thinking.dataset.globalState=state;
    }
  }
  function syncStageClock() {
    clearInterval(stageClockTimer);
    stageClockTimer = null;
    if (strategyScene && !strategyDemoActive) return;
    const panel = conversationPage.hidden || activeConversationTask !== conversationTask
      ? null : conversationThread.querySelector('.conversation-stage-demo');
    if (!panel) return;
    updateStageClock(panel);
    if (panel.dataset.pausedAt || conversationStageFrames[Number(panel.dataset.stageFrame)]?.stage === 'done') return;
    stageClockTimer = setInterval(() => {
      if (panel.isConnected && !conversationPage.hidden && activeConversationTask === conversationTask) updateStageClock(panel);
      else syncStageClock();
    }, 1000);
  }
  function scheduleStageAutoAdvance(panel) {
    clearTimeout(stageAutoTimer);
    if (strategyScene) return; // The active slide owns the presentation timeline.
    if (!panel || panel.dataset.pausedAt || panel.classList.contains('is-entering') || conversationPage.hidden || activeConversationTask !== conversationTask) return;
    const frameIndex = Number(panel.dataset.stageFrame);
    if (frameIndex >= conversationStageFrames.length - 1) return;
    const duration = panel.dataset.autoRemaining!==undefined ? Number(panel.dataset.autoRemaining) : frameIndex === 0 ? 6000 : frameIndex === 4 ? 20000 : frameIndex === 5 ? 16000 : conversationStageFrames[frameIndex].stage === 'checkpoint' ? 3000 : 5000;
    delete panel.dataset.autoRemaining;
    const dueAt=String(Date.now()+duration);
    panel.dataset.autoDueAt=dueAt;
    stageAutoTimer = setTimeout(() => {
      if (panel.isConnected && panel.dataset.autoDueAt===dueAt && !panel.dataset.pausedAt && !conversationPage.hidden && activeConversationTask === conversationTask && Number(panel.dataset.stageFrame) === frameIndex) {
        delete panel.dataset.autoDueAt;
        advanceConversationStage(panel, frameIndex + 1);
      }
    }, duration);
  }

  function stageContentKey(node) {
    if (node.nodeType !== 1) return `node-${node.nodeType}`;
    return `${node.tagName}:${node.id || node.getAttribute('data-stage-entry') || node.getAttribute('data-completed-group') || node.classList[0] || ''}`;
  }

  function reconcileStageContent(parent, next) {
    let cursor = parent.firstChild;
    for (const incoming of [...next.childNodes]) {
      const key = stageContentKey(incoming);
      let existing = cursor;
      while (existing && stageContentKey(existing) !== key) existing = existing.nextSibling;
      if (!existing) {
        parent.insertBefore(incoming, cursor);
        continue;
      }
      if (existing !== cursor) parent.insertBefore(existing, cursor);
      if (incoming.nodeType === 1 && existing.getAttribute('class') === 'stage-delegation-flow') {
        // Keep generated paths and their live animation timeline during progress updates.
      } else if (incoming.nodeType === 1) {
        for (const attr of [...existing.attributes]) if (!incoming.hasAttribute(attr.name)) existing.removeAttribute(attr.name);
        for (const attr of [...incoming.attributes]) if (existing.getAttribute(attr.name) !== attr.value) existing.setAttribute(attr.name, attr.value);
        reconcileStageContent(existing, incoming);
      } else if (existing.nodeValue !== incoming.nodeValue) existing.nodeValue = incoming.nodeValue;
      cursor = existing.nextSibling;
    }
    while (cursor) {
      const nextSibling = cursor.nextSibling;
      cursor.remove();
      cursor = nextSibling;
    }
  }

  function replaceStageContent(panel, markup, allowMotion = true) {
    const animate = allowMotion && !reducedMotion.matches && !strategyScene && !panel.classList.contains('is-entering') && typeof panel.animate === 'function';
    const previousCurrent = panel.querySelector('.stage-current');
    const previousPlanStep = panel.querySelector('.stage-plan-cascade .stage-plan-step[data-state="current"]');
    const hadDelegation = Boolean(previousCurrent?.querySelector(':scope > .stage-delegation'));
    const previousProgress = previousCurrent?.querySelector(':scope > p')?.textContent;
    const previousTaskGroup = previousCurrent?.dataset?.taskGroup;
    const previousTaskEntries = new Set(previousCurrent ? [...previousCurrent.querySelectorAll(':scope > .stage-task-step')] : []);
    const previousCurrentHeight = animate ? previousCurrent?.getBoundingClientRect().height ?? 0 : 0;
    const oldHeight = animate ? panel.getBoundingClientRect().height : 0;
    panel.stageLayoutAnimation?.cancel();
    const positions = new Map([...panel.children].map(node => [stageContentKey(node), {top: node.getBoundingClientRect().top, text: node.textContent}]));
    const template = document.createElement('template');
    template.innerHTML = markup;
    // Measure the final plan size, rather than a partially collapsed CSS transition.
    if (animate) panel.classList.add('is-measuring-stage');
    reconcileStageContent(panel, template.content);
    syncAgentTransmissionPaths(panel);
    if (!animate) return;
    const duration = 420, easing = 'cubic-bezier(.22,.68,0,1)';
    const nextPlanStep = panel.querySelector('.stage-plan-cascade .stage-plan-step[data-state="current"]');
    if (nextPlanStep && nextPlanStep !== previousPlanStep) nextPlanStep.animate([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing});
    const current = panel.querySelector('.stage-current');
    const delegation = current?.querySelector('.stage-delegation');
    const delegationEntering = Boolean(delegation && !hadDelegation);
    const sameTaskGroup = previousTaskGroup !== undefined && current?.dataset.taskGroup === previousTaskGroup;
    // Measure the final layout before starting any animations, avoiding alternating reads and writes.
    const newHeight = panel.getBoundingClientRect().height;
    const currentHeight = delegationEntering ? current.getBoundingClientRect().height : 0;
    const movements = [...panel.children].map(node => {
      const previous = positions.get(stageContentKey(node));
      return {node,previous,delta:previous ? previous.top - node.getBoundingClientRect().top : 0};
    });
    panel.classList.remove('is-measuring-stage');
    if (sameTaskGroup) {
      for (const entry of current.querySelectorAll(':scope > .stage-task-step')) {
        if (!previousTaskEntries.has(entry)) stepMotion.enter(entry.querySelector(':scope > p'), null);
      }
      if (delegationEntering) delegation.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing});
      if (Math.abs(newHeight-oldHeight)>1) panel.stageLayoutAnimation=panel.animate([{height:`${oldHeight}px`,overflow:'clip'},{height:`${newHeight}px`,overflow:'clip'}],{duration,easing});
    } else if (delegationEntering) {
      current.animate([{height:`${previousCurrentHeight}px`,overflow:'clip'},{height:`${currentHeight}px`,overflow:'clip'}],{duration:420,easing});
      current.querySelector(':scope > p')?.animate(
        [{opacity:0,transform:'translateX(6px)'},{opacity:1,transform:'translateX(0)'}],
        {duration:220,easing}
      );
      delegation.animate(
        [{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:300,delay:70,easing,fill:'backwards'}
      );
    } else {
      const progress = current?.querySelector(':scope > p');
      const tool = current?.querySelector(':scope > .stage-tool-call');
      const newProgress = progress && progress.textContent !== previousProgress;
      if (tool) stepMotion.enter(newProgress ? progress : null, tool);
      if (Math.abs(newHeight - oldHeight) > 1) panel.stageLayoutAnimation = panel.animate([{height:`${oldHeight}px`,overflow:'clip'},{height:`${newHeight}px`,overflow:'clip'}], {duration,easing});
    }
    if (current?.dataset.taskGroup !== undefined && !sameTaskGroup) stepMotion.enter(null, current);
    const result = panel.querySelector('.stage-result');
    if (result && !positions.has(stageContentKey(result))) stepMotion.enter(null, result);
    for (const {node,previous,delta} of movements) {
      if (Math.abs(delta) > 1 && node !== anchoredConversationElement) node.animate([{transform:`translateY(${delta}px)`},{transform:'translateY(0)'}], {duration,easing});
      if (!((delegationEntering || sameTaskGroup || current?.dataset.taskGroup !== undefined) && node === current) && (!previous || previous.text !== node.textContent) && node.matches('.stage-checkpoint,.stage-current:not(:has(> .stage-tool-call))')) {
        node.animate([{opacity:0},{opacity:1}], {duration:320,easing});
      }
    }
  }

  function preserveConversationScrollRange() {
    if (conversationScroll.scrollTop <= 0) return;
    // Keep enough trailing space while a stage collapses so the browser cannot clamp scrollTop.
    const height = conversationThread.offsetHeight;
    if (height) conversationThread.style.minHeight = `${Math.max(height, parseFloat(conversationThread.style.minHeight) || 0)}px`;
  }

  function updateConversationStage(panel, frameIndex, planOpen = frameIndex === 0, thinkingOpen = panel.querySelector('.stage-thinking-toggle')?.getAttribute('aria-expanded') === 'true') {
    if(panel.dataset.pausedAt)return;
    if (panel.dataset.planExpanded !== undefined) planOpen = panel.dataset.planExpanded === 'true';
    const openToolCalls = [...panel.querySelectorAll('.stage-completed-call[open]')].map(item => item.dataset.stageCompletedCall);
    const openDelegations = [...panel.querySelectorAll('.stage-delegation-node details[open]')].map(item => item.dataset.delegationIndex);
    const openTaskTools = [...panel.querySelectorAll('.stage-tool-call[data-stage-tool-index][open]')].map(item => item.dataset.stageToolIndex);
    clearTimeout(stageAutoTimer);
    delete panel.dataset.autoDueAt;
    delete panel.dataset.autoRemaining;
    const followLatest = conversationFollowLatest;
    const previousScrollHeight = conversationScroll.scrollHeight;
    preserveConversationScrollRange();
    const previousEvents = conversationStageFrames.slice(1, Number(panel.dataset.stageFrame)).filter(event => event.call).length;
    const nextEvents = conversationStageFrames.slice(1, frameIndex).filter(event => event.call).length;
    if (frameIndex === 0 && Number(panel.dataset.stageFrame) === conversationStageFrames.length - 1) {
      panel.dataset.startedAt = String(Date.now());
      delete panel.dataset.finishedAt;
      delete panel.dataset.pausedDuration;
      delete panel.dataset.newRoundThinking;
      delete panel.dataset.acknowledgement;
      thinkingOpen = false;
      panel.classList.toggle('is-entering', !reducedMotion.matches);
    }
    if (conversationStageFrames[frameIndex].stage === 'done' && !panel.dataset.finishedAt) panel.dataset.finishedAt = String(Date.now());
    panel.dataset.stageFrame = String(frameIndex);
    panel.classList.toggle('is-advancing', false);
    panel.classList.toggle('is-tool-exiting', false);
    panel.classList.toggle('is-progress-exiting', false);
    panel.classList.toggle('is-result-exiting', false);
    panel.classList.toggle('is-task-exiting', false);
    replaceStageContent(panel, renderConversationStageBody(frameIndex, planOpen, nextEvents > previousEvents ? nextEvents - 1 : -1, thinkingOpen), frameIndex > 0);
    if (panel.dataset.acknowledgement) panel.querySelector('.stage-acknowledgement p').textContent = panel.dataset.acknowledgement;
    openDelegations.forEach(index => { const item = panel.querySelector(`.stage-delegation-node details[data-delegation-index="${index}"]`); if (item) item.open = true; });
    openTaskTools.forEach(index => { const item = panel.querySelector(`.stage-tool-call[data-stage-tool-index="${index}"]`); if (item) item.open = true; });
    openToolCalls.forEach(index => { const item = panel.querySelector(`.stage-completed-call[data-stage-completed-call="${index}"]`); if (item) item.open = true; });
    syncStageDemoControls();
    conversationThreads.set(conversationTask, conversationThread.innerHTML);
    if (conversationStageFrames[frameIndex].stage === 'done') renderConversationTurnNav();
    scheduleStageAutoAdvance(panel);
    if (followLatest) requestAnimationFrame(() => {
      if (panel.isConnected && Number(panel.dataset.stageFrame) === frameIndex && activeConversationTask === conversationTask &&
          (conversationScroll.scrollHeight > previousScrollHeight || currentConversationAnchor()?.getBoundingClientRect().bottom > conversationAnchorBoundary())) {
        followConversationContent();
      }
    });
  }

  function advanceConversationStage(panel, next, immediate = false) {
    if(panel.dataset.pausedAt)return;
    clearTimeout(stageAutoTimer);
    if (stageAdvanceTimer) return;
    if (panel.classList?.contains?.('conversation-stage-demo') && !strategyScene) {
      updateConversationStage(panel, next);
      return;
    }
    if (!immediate && Number(panel.dataset.stageFrame) === 0 && next === 1 && !reducedMotion.matches) {
      preserveConversationScrollRange();
      // Fade the introduction without shrinking the layout before the next content arrives.
      panel.classList.toggle('is-advancing', true);
      stageDemoAdvance.disabled = true;
      panel.dataset.pendingStageFrame=String(next);
      stageAdvanceTimer = setTimeout(() => {
        if(panel.dataset.pausedAt||panel.dataset.pendingStageFrame!==String(next))return;
        stageAdvanceTimer = null;
        delete panel.dataset.pendingStageFrame;
        stageDemoAdvance.disabled = false;
        if (panel.isConnected) updateConversationStage(panel, next);
      }, 140);
      return;
    }
    const currentFrame = Number(panel.dataset.stageFrame) > 0 ? conversationStageFrames[Number(panel.dataset.stageFrame)] : null;
    const nextFrame = Number(panel.dataset.stageFrame) > 0 ? conversationStageFrames[next] : null;
    const taskGroup = panel.querySelector('.stage-current[data-task-group]');
    if (taskGroup && currentFrame?.stage === 'work' && nextFrame?.stage === 'work' && currentFrame.planCompleted === nextFrame.planCompleted) {
      updateConversationStage(panel, next);
      return;
    }
    if (!immediate && taskGroup && !reducedMotion.matches && !strategyScene && nextFrame?.stage !== 'done') {
      preserveConversationScrollRange();
      panel.classList.toggle('is-task-exiting', true);
      stageDemoAdvance.disabled = true;
      panel.dataset.pendingStageFrame = String(next);
      stageAdvanceTimer = setTimeout(() => {
        if (panel.dataset.pausedAt || panel.dataset.pendingStageFrame !== String(next)) return;
        stageAdvanceTimer = null;
        delete panel.dataset.pendingStageFrame;
        stageDemoAdvance.disabled = false;
        if (panel.isConnected) updateConversationStage(panel, next);
      }, 260);
      return;
    }
    if (!immediate && Number(panel.dataset.stageFrame) > 0 && !reducedMotion.matches && !strategyScene && conversationStageFrames[next]?.stage === 'done' && panel.querySelector('.stage-current')) {
      preserveConversationScrollRange();
      panel.classList.toggle('is-result-exiting', true);
      stageDemoAdvance.disabled = true;
      panel.dataset.pendingStageFrame = String(next);
      stageAdvanceTimer = setTimeout(() => {
        if (panel.dataset.pausedAt || panel.dataset.pendingStageFrame !== String(next)) return;
        stageAdvanceTimer = null;
        delete panel.dataset.pendingStageFrame;
        stageDemoAdvance.disabled = false;
        if (panel.isConnected) updateConversationStage(panel, next);
      }, 260);
      return;
    }
    if (!immediate && Number(panel.dataset.stageFrame) > 0 && !reducedMotion.matches && panel.querySelector('.stage-current > .stage-tool-call')) {
      preserveConversationScrollRange();
      const current = conversationStageFrames[Number(panel.dataset.stageFrame)];
      const progressChanges = current.progress !== conversationStageFrames[next].progress;
      stepMotion.exit(panel.querySelector('.stage-current > p'), panel.querySelector('.stage-current > .stage-tool-call'), progressChanges);
      updateConversationStage(panel, next);
      return;
    }
    updateConversationStage(panel, next);
  }

  function previousConversationStage(panel) {
    if (!panel || panel.dataset.pausedAt) return false;
    const current = Number(panel.dataset.stageFrame);
    if (current <= 0) return false;
    clearTimeout(stageAutoTimer);
    clearTimeout(stageAdvanceTimer);
    stageAdvanceTimer = null;
    delete panel.dataset.pendingStageFrame;
    delete panel.dataset.finishedAt;
    panel.stageLayoutAnimation?.cancel();
    updateConversationStage(panel, current - 1);
    return true;
  }

  const stageDemoControls = document.getElementById('stageDemoControls');
  const stageDemoToggle = document.getElementById('stageDemoToggle');
  stageDemoToggle.addEventListener('click',()=>{
    const collapsed = stageDemoControls.classList.toggle('is-collapsed');
    document.getElementById('stageDemoBody').hidden = collapsed;
    document.getElementById('stageDemoTitle').hidden = collapsed;
    stageDemoToggle.setAttribute('aria-expanded',String(!collapsed));
    const label = collapsed ? '展开交互演示' : '收起交互演示';
    stageDemoToggle.setAttribute('aria-label',label);
    stageDemoToggle.title = label;
    stageDemoToggle.querySelector('.stage-demo-minimize-icon').hidden = collapsed;
    stageDemoToggle.querySelector('.stage-demo-expand-icon').hidden = !collapsed;
  });
  const stageDemoAdvance = document.getElementById('stageDemoAdvance');
  const stageDemoPrevious = document.getElementById('stageDemoPrevious');
  const advanceText = stageDemoAdvance.querySelector('.stage-demo-action-text');
  const pauseControl = stageDemoControls.querySelector('[data-team-pause]');
  const teamDemoStep = document.getElementById('teamDemoStep');
  const lineMotion = window.CatPawLineMotion;
  const teamMotionControls = document.getElementById('teamMotionControls');
  teamMotionControls.innerHTML = '<button type="button" data-slt-replay>重播文字</button>';
  pauseControl.addEventListener('click',()=>{
    setTeamPaused(!teamFlow.pausedAt);
  });
  function replayTeamMotion() {
    const round = teamFlow.round;
    if (!teamIsVisible() || !round || teamFlow.phase < 2) return;
    const turn = conversationThread.querySelector(`[data-et-turn="${round.id}"]`);
    if (!turn) return;
    if (round.followupTurn) return;
    const content = turn.querySelector('.assistant-content');
    const replayPhase = Math.min(teamFlow.phase,3);
    delete content.dataset.etPhase;
    setTeamPhase(replayPhase,Boolean(round.recruit));
    conversationFollowLatest = true;
    followConversationContent();
  }
  teamMotionControls.querySelector('[data-slt-replay]').addEventListener('click',replayTeamMotion);
  function syncStageDemoControls() {
    syncStageClock();
    teamMotionControls.hidden = !teamIsVisible();
    const teamPaused = Boolean(teamFlow.pausedAt);
    pauseControl.hidden = teamDemoStep.hidden = teamMotionControls.hidden;
    pauseControl.title = teamPaused ? '继续演示' : '暂停演示';
    pauseControl.setAttribute('aria-label',pauseControl.title);
    pauseControl.children[0].toggleAttribute('hidden',teamPaused);
    pauseControl.children[1].toggleAttribute('hidden',!teamPaused);
    pauseControl.disabled = teamFlow.phase === 4;
    teamMotionControls.querySelector('[data-slt-replay]').disabled = !teamIsVisible() || teamFlow.phase < 2 || teamFlow.round?.followupTurn || teamPaused;
    stageDemoControls.classList.toggle('et-stepper',teamIsVisible());
    const panel = conversationThread.querySelector('.conversation-stage-demo');
    syncAgentTransmissionPaths(panel);
    if(panel?.dataset.pausedAt)applyStagePausedView(panel,true);
    syncInterventionComposer();
    if (teamIsVisible()) {
      const phase = teamFlow.phase;
      stageDemoControls.hidden = false;
      stageDemoPrevious.disabled = phase === 1 || teamPaused;
      stageDemoAdvance.disabled = teamPaused;
      const phaseLabels = ['招募专家','执行任务','生成总结','回复完成'];
      teamDemoStep.querySelector('[data-demo-description]').textContent = phaseLabels[phase-1];
      teamDemoStep.querySelector('[data-demo-count]').textContent = `${phase}/${phaseLabels.length}`;
      stageDemoAdvance.title = ['招募专家团','查看总结','查看完整回复','重播演示'][phase-1];
      stageDemoAdvance.setAttribute('aria-label',stageDemoAdvance.title);
      stageDemoAdvance.children[0].toggleAttribute('hidden',phase === 4);
      stageDemoAdvance.children[1].toggleAttribute('hidden',phase !== 4);
      return;
    }
    stageDemoAdvance.removeAttribute('aria-label');
    stageDemoAdvance.title = '切换预置进展，仅用于交互演示';
    if (!conversationPage.hidden && browserTasks.has(activeConversationTask)) {
      const progress=browserControlDemo.progress;
      stageDemoControls.hidden=false;
      stageDemoPrevious.disabled=progress.first;
      stageDemoAdvance.disabled=false;
      advanceText.textContent=progress.label;
      return;
    }
    stageDemoControls.hidden = conversationPage.hidden || activeConversationTask !== conversationTask || !panel || panel.classList.contains('is-entering');
    if (stageDemoControls.hidden) return;
    stageDemoAdvance.disabled=Boolean(panel.dataset.pausedAt)||stageAdvanceTimer!==null;
    const index = Number(panel.dataset.stageFrame);
    stageDemoPrevious.disabled = index === 0 || Boolean(panel.dataset.pausedAt);
    const phase = index === 0 ? 1 : index < 4 ? 2 : index < 7 ? 3 : 4;
    const done = conversationStageFrames[index].stage === 'done';
    const agentActions = {3:'调取子智能体→',4:'子智能体汇总 →',5:'查看 Agent 结果 →',6:'整理处理建议 →'};
    const action = index === 0 ? '开始工作 →' : done ? '重播演示 ↺' : agentActions[index]
      || (index === conversationStageFrames.length - 2 ? '查看结果 →' : conversationStageFrames[index].stage === 'checkpoint' ? '继续下一阶段 →' : '演示下一步 →');
    advanceText.textContent = `${phase}/4 · ${action}`;
  }

  function applyStagePausedView(panel,paused){
    panel.classList.toggle('is-paused',paused);
    panel.querySelector('.stage-global-label').textContent=paused?'已暂停':conversationGlobalStates[conversationStageFrames[Number(panel.dataset.stageFrame)].globalState];
  }

  function setConversationStagePaused(panel,paused){
    if(!panel?.isConnected||activeConversationTask!==conversationTask||conversationPage.hidden||conversationStageFrames[Number(panel.dataset.stageFrame)].stage==='done')return false;
    if(paused===Boolean(panel.dataset.pausedAt))return false;
    if(paused){
      panel.dataset.pausedAt=String(Date.now());
      if(panel.dataset.autoDueAt)panel.dataset.autoRemaining=String(Math.max(0,Number(panel.dataset.autoDueAt)-Date.now()));
      delete panel.dataset.autoDueAt;
      clearTimeout(stageAutoTimer);stageAutoTimer=null;
      clearTimeout(stageAdvanceTimer);stageAdvanceTimer=null;
    }else{
      panel.dataset.pausedDuration=String(Number(panel.dataset.pausedDuration||0)+Date.now()-Number(panel.dataset.pausedAt));
      delete panel.dataset.pausedAt;
    }
    applyStagePausedView(panel,paused);
    syncStageDemoControls();
    if(!paused){
      if(panel.dataset.pendingStageFrame!==undefined){
        const next=Number(panel.dataset.pendingStageFrame);delete panel.dataset.pendingStageFrame;
        advanceConversationStage(panel,next,true);
      }else scheduleStageAutoAdvance(panel);
    }
    conversationThreads.set(conversationTask,conversationThread.innerHTML);
    return true;
  }

  function resumeConversationStageWithMessage(message){
    const panel=activeConversationTask===conversationTask?conversationThread.querySelector('.conversation-stage-demo'):null;
    if(!panel?.dataset.pausedAt)return false;
    panel.className='conversation-stage-history';
    panel.querySelector('.stage-global-label').textContent=message?'已调整':'已暂停';
    panel.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    panel.querySelectorAll('[aria-controls]').forEach(node=>node.removeAttribute('aria-controls'));
    const text=message?.rawText??message?.text;
    conversationThread.insertAdjacentHTML('beforeend',(message?renderConversationTurnTime(new Date())+renderUserMessage(message.text,message.attachments,false,message.references):'')+
      `<div class="conversation-message assistant-message"><div class="assistant-content">${renderConversationStage()}</div></div>`);
    const nextPanel=conversationThread.querySelector('.conversation-stage-demo');
    nextPanel.dataset.newRoundThinking='true';
    nextPanel.dataset.acknowledgement=message?(text?`明白，接下来按你的补充要求调整：${text}`:'明白，我会结合补充的资料调整后续工作。'):'我会沿用前面已核对的内容，接着梳理优先跟进的门店和后续建议。';
    nextPanel.querySelector('.stage-acknowledgement p').textContent=nextPanel.dataset.acknowledgement;
    syncStageDemoControls();scheduleStageAutoAdvance(nextPanel);
    moveConversationProgressToLatestTurn();renderConversationTurnNav();
    conversationThreads.set(conversationTask,conversationThread.innerHTML);
    requestAnimationFrame(()=>{conversationScroll.scrollTop=conversationScroll.scrollHeight;});
    return true;
  }

  stageDemoPrevious.addEventListener('click', () => {
    if (teamIsVisible()) return stepTeamTurn(-1);
    if(browserTasks.has(activeConversationTask))return browserControlDemo.step(-1);
    if (activeConversationTask !== conversationTask) return;
    previousConversationStage(conversationThread.querySelector('.conversation-stage-demo'));
  });
  stageDemoAdvance.addEventListener('click', () => {
    if (teamIsVisible()) return stepTeamTurn(1);
    if(browserTasks.has(activeConversationTask)){
      browserControlDemo.step(1);
      const anchor=currentConversationAnchor();
      if(anchor?.matches('.browser-takeover-card'))revealTakeoverCard(anchor);
      return;
    }
    const panel = conversationThread.querySelector('.conversation-stage-demo');
    if (!panel || activeConversationTask !== conversationTask) return;
    const next = (Number(panel.dataset.stageFrame) + 1) % conversationStageFrames.length;
    advanceConversationStage(panel, next);
  });
  document.addEventListener('click', event => {
    const sort = event.target.closest('[data-stage-sort]');
    const undo = event.target.closest('[data-stage-undo]');
    if (!sort && !undo) return;
    const panel = event.target.closest('.conversation-stage-demo');
    if (panel?.id !== 'strategyProcessPanel' && activeConversationTask !== conversationTask) return;
    if (!panel || conversationStageFrames[Number(panel.dataset.stageFrame)].stage !== 'done') return;
    const node = stageResultNode();
    if (sort) {
      stageResultHistory.push(structuredClone(node.preview.sheets));
      node.preview.sheets[0].rows.sort((a,b) => Number(b[4])/Number(b[3]) - Number(a[4])/Number(a[3]));
    } else if (stageResultHistory.length) {
      node.preview.sheets = stageResultHistory.pop();
    }
    const frame = conversationStageFrames[Number(panel.dataset.stageFrame)];
    panel.querySelector('.stage-result').outerHTML = renderStageResult(frame);
    panel.querySelector('.stage-version-status').textContent = sort ? '' : '已撤回本轮修改，恢复上一版明细。';
    renderConversationTurnNav();
    if (isArtifactHistoryOpen()) renderToolFileWorkspace(currentFileWorkspace());
    const item = currentFileWorkspace();
    if (item?.node === node) renderToolFileWorkspace(item);
    conversationThreads.set(conversationTask, conversationThread.innerHTML);
  });

  conversationThread.addEventListener('click', (event) => {
    const replay = event.target.closest('[data-wvc-replay]');
    if (!replay) return;
    const root = replay.closest('[data-wvc-reply]');
    window.CatPawWidgetCases.playReply(root, renderWidgetStage, {replay:true, stepMotion});
    root.scrollIntoView({ block:'nearest' });
  });

  conversationThread.addEventListener('click', (event) => {
    const toggle = event.target.closest('.stage-thinking-toggle');
    if (!toggle) return;
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.closest('.stage-thinking').querySelector('.stage-thinking-details').inert = !open;
    conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
  });
  const completedToolMotions = new WeakMap();
  function toggleCompletedToolDetails(details) {
    const previous = completedToolMotions.get(details);
    const opening = previous ? !previous.opening : !details.open;
    const fromHeight = details.getBoundingClientRect().height;
    const content = details.querySelector(':scope > .stage-call-details, :scope > p');
    const fromOpacity = content ? getComputedStyle(content).opacity : '1';
    const fromTransform = content ? getComputedStyle(content).transform : 'none';
    previous?.height.cancel();
    previous?.fade?.cancel();
    if (!opening) preserveConversationScrollRange();
    if (reducedMotion.matches || typeof details.animate !== 'function') {
      details.open = opening;
      completedToolMotions.delete(details);
      conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
      return;
    }
    details.open = true;
    const targetHeight = opening ? details.getBoundingClientRect().height : details.querySelector('summary').getBoundingClientRect().height;
    const options = {duration:360,easing:'cubic-bezier(.22,.68,0,1)'};
    const height = details.animate([{height:`${fromHeight}px`,overflow:'hidden'},{height:`${targetHeight}px`,overflow:'hidden'}],options);
    const fade = content?.animate([{opacity:previous?fromOpacity:opening?0:1,transform:previous?fromTransform:opening?'translateY(-4px)':'translateY(0)'},{opacity:opening?1:0,transform:opening?'translateY(0)':'translateY(-4px)'}],options);
    const motion = {opening,height,fade};
    completedToolMotions.set(details,motion);
    details.classList.toggle('is-closing',!opening);
    height.onfinish = () => {
      if (completedToolMotions.get(details) !== motion) return;
      details.open = opening;
      details.classList.remove('is-closing');
      completedToolMotions.delete(details);
      conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
    };
  }
  conversationThread.addEventListener('click', (event) => {
    const summary = event.target.closest('.stage-completed-call > summary, .stage-delegation-node details > summary');
    if (!summary) return;
    event.preventDefault();
    toggleCompletedToolDetails(summary.parentElement);
  });

  conversationThread.addEventListener('click', (event) => {
    const toggle = event.target.closest('.stage-plan-toggle');
    if (!toggle) return;
    const plan = toggle.closest('.stage-plan');
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    const panel = plan.closest('.conversation-stage-demo, .conversation-stage-history, [data-wvc-reply], .clarify-reply, .clarify-execution');
    if (panel) panel.dataset.planExpanded = String(open);
    toggle.setAttribute('aria-expanded', String(open));
    plan.dataset.collapsed = String(!open);
    plan.querySelector('.stage-plan-body').inert = !open;
    conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
  });
  conversationThread.addEventListener('animationend', (event) => {
    const browserIntro=event.target.closest('[data-browser-reply].is-entering');
    if(browserIntro && event.target.matches('.stage-plan-step:last-child')){
      browserIntro.classList.remove('is-entering');
      syncStageDemoControls();
      return;
    }
    if (!event.target.matches('.conversation-stage-demo.is-entering .stage-plan-step:last-child')) return;
    const panel = event.target.closest('.conversation-stage-demo');
    panel.classList.remove('is-entering');
    syncStageDemoControls();
    conversationThreads.set(conversationTask, conversationThread.innerHTML);
    scheduleStageAutoAdvance(panel);
  });

  const conversationProgressTasks = [
    { name: '汇总本周门店履约明细', state: 'done' },
    { name: '生成履约异常看板', state: 'done' },
    { name: '持续监测新增异常订单', state: 'running' },
  ];
  function renderConversationProgress() {
    const done = conversationProgressTasks.filter((item) => item.state === 'done').length;
    const items = conversationProgressTasks.map(({ name, state }) => {
      const icon = state === 'done'
        ? '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.2 12 2.6 2.6 5-5"/></svg>'
        : '<span class="spinner" aria-hidden="true"></span>';
      return `<div class="conversation-activity-link conversation-progress-item" data-task-state="${state}" aria-label="${esc(name)}，${state === 'done' ? '已完成' : '进行中'}"><span class="conversation-activity-icon">${icon}</span><span class="conversation-status-name">${esc(name)}</span></div>`;
    }).join('');
    return `<section class="conversation-progress" aria-label="任务进度"><button class="conversation-activity-link conversation-progress-toggle" type="button" aria-expanded="false" aria-controls="conversationProgressItems"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 6h2m3 0h11M4 12h2m3 0h11M4 18h2m3 0h11"/></svg><span>进度 ${done}/${conversationProgressTasks.length}</span><svg viewBox="0 0 24 24" class="ic conversation-progress-chevron" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button><div class="conversation-progress-items" id="conversationProgressItems" aria-hidden="true" inert><div class="conversation-progress-items-content">${items}</div></div></section>`;
  }
  function moveConversationProgressToLatestTurn() {
    const progress = conversationThread.querySelector('.conversation-progress');
    const content = conversationThread.querySelector('.assistant-message:last-child .assistant-content');
    if (progress && content) {
      const next = content.querySelector('.conversation-message-meta, .conversation-activity');
      if (next) next.before(progress);
      else content.append(progress);
    }
  }
  conversationThread.addEventListener('click', (event) => {
    const trigger = event.target.closest('.conversation-progress-toggle');
    if (!trigger || !conversationThread.contains(trigger)) return;
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', String(expanded));
    const items = trigger.nextElementSibling;
    items.inert = !expanded;
    items.setAttribute('aria-hidden', String(!expanded));
  });
  const conversationTaskMenu = document.createElement('div');
  conversationTaskMenu.id = 'conversationTaskMenu';
  conversationTaskMenu.className = 'row-menu';
  conversationTaskMenu.setAttribute('role', 'menu');
  conversationTaskMenu.hidden = true;
  conversationTaskMenu.innerHTML = renderTaskMenu(TASK_MENU, 'data-conversation-act');
  document.body.appendChild(conversationTaskMenu);
  let conversationFeedbackTimer;

  function closeConversationTaskMenu(restoreFocus = false) {
    if (conversationTaskMenu.hidden) return;
    conversationTaskMenu.hidden = true;
    conversationTaskMenu.classList.remove('open');
    conversationTaskMore.setAttribute('aria-expanded', 'false');
    if (restoreFocus && !conversationPage.hidden) conversationTaskMore.focus();
  }

  function showConversationFeedback(message) {
    conversationTaskFeedback.textContent = message;
    clearTimeout(conversationFeedbackTimer);
    conversationFeedbackTimer = setTimeout(() => { conversationTaskFeedback.textContent = ''; }, 2500);
  }

  conversationTaskMore.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!conversationTaskMenu.hidden) { closeConversationTaskMenu(); return; }
    closeRowMenu();
    const menuTask = scheduledRunTasks.has(activeConversationTask) && !createdScheduledTasks.has(activeConversationTask) ? scheduledReportTask : activeConversationTask;
    conversationTaskMenu.innerHTML = renderTaskMenu(conversationMenuItems(activeConversationTask), 'data-conversation-act');
    conversationTaskMenu.querySelector('[data-conversation-act="pin"] span').textContent = menuTask.dataset.pinned === 'true' ? '取消置顶' : '置顶';
    conversationTaskMenu.hidden = false;
    conversationTaskMenu.classList.add('open');
    conversationTaskMore.setAttribute('aria-expanded', 'true');
    const button = conversationTaskMore.getBoundingClientRect();
    placeWindowMenu(conversationTaskMenu, button.left, button.bottom + 4, button.top - 4);
    conversationTaskMenu.querySelector('button')?.focus();
  });

  const parkedConversations = new Map();
  const conversationStorageDialog = document.getElementById('conversationStorageDialog');
  const storageTitle = document.getElementById('conversationStorageTitle');
  const storageList = document.getElementById('conversationStorageList');
  let storageView;
  let storageReturnFocus;

  function sidebarConversationTask(task) {
    return scheduledRunTasks.has(task) && !createdScheduledTasks.has(task) ? scheduledReportTask : task;
  }

  function conversationSourceState(task) {
    const row = sidebarConversationTask(task);
    const parked = parkedConversations.get(row);
    if (parked) return parked.state;
    return conversationExamples.has(task) &&
      (row.isConnected || task.dataset.libraryConversation === 'true' || Boolean(task.dataset.nocodeSiteId))
      ? 'active' : 'deleted';
  }

  function restoreConversationTask(task, expectedState) {
    const row = sidebarConversationTask(task);
    const record = parkedConversations.get(row);
    if (record?.state !== expectedState) return false;
    parkedConversations.delete(row);
    record.restore();
    messageFork?.refreshSources();
    refreshClipped();
    refreshConversationStorage();
    return true;
  }

  function refreshConversationStorage() {
    if (!conversationStorageDialog?.open) return;
    const archived = storageView === 'archived';
    const records = [...parkedConversations].filter(([, record]) => record.state === storageView);
    storageTitle.textContent = archived ? '已归档的对话' : '回收站';
    storageList.replaceChildren();
    if (!records.length) {
      const empty = document.createElement('li');
      empty.className = 'conversation-storage-empty';
      empty.textContent = archived ? '暂无归档对话' : '回收站为空';
      storageList.append(empty);
      return;
    }
    for (const [row, record] of records) {
      const entry = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = row.querySelector('.task-name').textContent;
      const restore = document.createElement('button');
      restore.type = 'button';
      restore.className = 'ds-button secondary compact';
      restore.textContent = archived ? '取消归档' : '恢复';
      restore.onclick = () => {
        if (restoreConversationTask(row, storageView)) {
          document.getElementById('conversationStorageClose').focus();
        }
      };
      entry.append(name, restore);
      if (!archived) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'ds-button destructive compact';
        remove.textContent = '永久删除';
        remove.onclick = () => {
          if (parkedConversations.get(row) !== record ||
              !window.confirm(`永久删除“${name.textContent}”？此操作无法撤销。`)) return;
          parkedConversations.delete(row);
          conversationExamples.delete(record.task);
          conversationThreads.delete(record.task);
          conversationComposerDrafts.delete(record.task);
          forkComposerContexts.delete(record.task);
          conversationGoals.delete(record.task);
          if (activeConversationTask === record.task) activeConversationTask = null;
          refreshConversationStorage();
          document.getElementById('conversationStorageClose').focus();
        };
        entry.append(remove);
      }
      storageList.append(entry);
    }
  }

  function openConversationStorage(state) {
    if (!conversationStorageDialog) return Promise.resolve();
    storageView = state;
    storageReturnFocus = document.activeElement;
    conversationStorageDialog.showModal();
    refreshConversationStorage();
    return new Promise(resolve => conversationStorageDialog.addEventListener('close', resolve, { once: true }));
  }

  document.getElementById('conversationStorageClose')?.addEventListener('click', () => conversationStorageDialog?.close());
  conversationStorageDialog?.addEventListener('close', () => {
    if (storageReturnFocus?.isConnected) storageReturnFocus.focus({ preventScroll: true });
    storageReturnFocus = null;
  });
  disclosureSettings.querySelectorAll('[data-conversation-storage]').forEach(button => {
    button.onclick = () => openConversationStorage(button.dataset.conversationStorage);
  });

  function moveConversationTask(task, row, state, isCurrentConversation) {
    if (parkedConversations.has(row) || !row.parentNode) return;
    if (isCurrentConversation && !conversationPage.hidden) setConversationOpen(false);
    const { parentNode, nextSibling } = row;
    const index = looseTasks.indexOf(row);
    const scheduledConfig = createdScheduledTasks.get(task);
    const example = conversationExamples.get(task);
    if (scheduledConfig) {
      createdScheduledTasks.delete(task);
      scheduledRunTasks.delete(task);
      conversationExamples.delete(task);
    }
    parkedConversations.set(row, {
      task, state,
      restore() {
        if (scheduledConfig) {
          createdScheduledTasks.set(task, scheduledConfig);
          scheduledRunTasks.add(task);
          if (example) conversationExamples.set(task, example);
        }
        parentNode.insertBefore(row, nextSibling?.parentNode === parentNode ? nextSibling : null);
        if (index !== -1) {
          const nextIndex = looseTasks.indexOf(row.nextElementSibling);
          looseTasks.splice(nextIndex === -1 ? index : nextIndex, 0, row);
          renderTasks();
        }
      },
    });
    row.remove();
    if (index !== -1) {
      looseTasks.splice(index, 1);
      renderTasks();
    }
    refreshClipped();
    const restore = () => restoreConversationTask(row, state);
    if (state === 'archived') {
      window.CatPawToast.show({ icon: 'archive', message: '已归档', actions: [{ label: '取消归档', run: restore }] });
    } else {
      window.CatPawToast.show({
        icon: 'trash', message: '已移入',
        link: { label: '回收站', run: () => openConversationStorage('trashed') },
        actions: [{ label: '恢复', run: restore }],
      });
    }
  }

  async function runTaskMenuAction(action, task) {
    const scheduled = scheduledRunTasks.has(task);
    const container = scheduled && !createdScheduledTasks.has(task) ? scheduledReportTask : task;
    const nameEl = container.querySelector('.task-name');
    const isCurrentConversation = task === activeConversationTask || scheduled && !createdScheduledTasks.has(task) && scheduledRunTasks.has(activeConversationTask) && !createdScheduledTasks.has(activeConversationTask);
    if (action === 'pin') {
      const pinned = container.dataset.pinned !== 'true';
      container.dataset.pinned = String(pinned);
      if (pinned) container.parentElement.prepend(container);
      else {
        const home = taskHomes.get(container);
        home.parent.insertBefore(container, home.next?.parentNode === home.parent ? home.next : null);
      }
      if (isCurrentConversation && !conversationPage.hidden) showConversationFeedback(pinned ? '已置顶' : '已取消置顶');
    } else if (action === 'edit-scheduled' && scheduled) {
      setConversationOpen(true, container);
      setScheduledPanelOpen(true);
      container.querySelector('[data-act="task-more"]')?.focus({ preventScroll: true });
      setScheduledEditing(true);
    } else if (action === 'rename') {
      const name = window.prompt('重命名任务', nameEl.textContent)?.trim();
      if (name) {
        nameEl.textContent = name;
        if (scheduled && !createdScheduledTasks.has(task)) {
          scheduledRuns.forEach(run => { run.task.querySelector('.task-name').textContent = name; });
          document.getElementById('scheduledName').textContent = name;
        } else if (createdScheduledTasks.has(task)) {
          createdScheduledTasks.get(task).name = name;
          if (isCurrentConversation) document.getElementById('scheduledName').textContent = name;
        }
        if (isCurrentConversation) {
          if (scheduled) updateConversationTaskTitle(activeConversationTask);
          else conversationTaskTitle.textContent = name;
        }
        refreshClipped();
        messageFork?.refreshSources();
        if (isCurrentConversation && !conversationPage.hidden) showConversationFeedback('已重命名');
      }
    } else if (action === 'copy-directory' || action === 'copy-id') {
      const folderId = container.closest('[data-folder]')?.dataset.folder || 'default';
      const text = action === 'copy-id' ? taskIds.get(container) : FOLDERS.find((folder) => folder.id === folderId)?.path;
      try {
        await navigator.clipboard.writeText(text);
        if (isCurrentConversation && !conversationPage.hidden) showConversationFeedback(action === 'copy-id' ? '会话 ID 已复制' : '工作目录已复制');
      } catch (error) {
        if (isCurrentConversation && !conversationPage.hidden) showConversationFeedback('复制失败，请检查剪贴板权限');
      }
    } else if (action === 'archive') {
      moveConversationTask(task, container, 'archived', isCurrentConversation);
    } else if (action === 'delete' && window.confirm(`确定删除“${nameEl.textContent}”吗？`)) {
      moveConversationTask(task, container, 'trashed', isCurrentConversation);
    }
  }

  conversationTaskMenu.addEventListener('click', (event) => {
    const action = event.target.closest('[data-conversation-act]')?.dataset.conversationAct;
    if (!action) return;
    closeConversationTaskMenu();
    void runTaskMenuAction(action, activeConversationTask);
    if (!conversationPage.hidden) conversationTaskMore.focus();
  });

  document.addEventListener('pointerdown', (event) => {
    if (!conversationTaskMenu.contains(event.target) && !conversationTaskMore.contains(event.target)) closeConversationTaskMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeConversationTaskMenu(true);
  });
  window.addEventListener('resize', () => closeConversationTaskMenu());
  window.addEventListener('scroll', () => closeConversationTaskMenu(), true);
  const newTaskNav = document.getElementById('newTaskNav');

  const artifactIconByExtension = {
    doc: 'doc', docx: 'doc', xls: 'excel', xlsx: 'excel', csv: 'excel',
    html: 'html', htm: 'html', png: 'image', jpg: 'image', jpeg: 'image',
    gif: 'image', webp: 'image', svg: 'image', md: 'markdown', pdf: 'pdf', ppt: 'ppt', pptx: 'ppt',
  };

  function renderConversationSubagents() {
    return `<div class="conversation-subagents" aria-label="子智能体调取">` +
      `<button class="conversation-activity-link conversation-subagent-toggle" type="button" aria-expanded="false" aria-controls="conversationSubagentItems">` +
      `<img class="subagent-figma-icon" src="assets/subagent-tool-v2-figma.svg" width="16" height="16" alt="">` +
      `<span class="conversation-activity-label">正在调取子智能体</span>` +
      `<svg viewBox="0 0 24 24" class="ic conversation-subagent-chevron" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>` +
      `<div class="conversation-subagent-items" id="conversationSubagentItems" aria-hidden="true" inert><div class="conversation-subagent-items-content">` +
      conversationSubagents.map((agent, index) => {
        const done = agent.state === 'done';
        const icon = done
          ? '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.2 12 2.6 2.6 5-5"/></svg>'
          : '<span class="spinner" aria-hidden="true"></span>';
        const state = done ? '已完成' : '进行中';
        return `<button class="conversation-activity-link conversation-subagent" type="button" data-subagent-index="${index}" aria-expanded="false" aria-controls="conversationSubagentDetail-${index}" aria-label="${esc(agent.work)}，${state}，展开详情">` +
          `<span class="conversation-activity-icon${done ? ' is-done' : ''}" aria-hidden="true">${icon}</span>` +
          `<span class="conversation-activity-detail">${esc(agent.work)}</span>` +
          `<svg viewBox="0 0 24 24" class="ic conversation-subagent-detail-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>` +
          `<div class="conversation-subagent-detail" id="conversationSubagentDetail-${index}" aria-hidden="true" inert hidden>` +
          `<span class="conversation-status-state ${done ? 'is-done' : 'is-running'}">` +
          (done ? '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>已完成' : '<span class="spinner" aria-hidden="true"></span>正在调取子智能体') +
          `</span><p>${esc(agent.detail)}</p></div>`;
      }).join('') + `</div></div></div>`;
  }

  function conversationArtifactBlob(node) {
    const preview = node?.preview;
    if (preview?.kind === 'html' && typeof preview.html === 'string') {
      return new Blob([preview.html], { type: 'text/html;charset=utf-8' });
    }
    if (preview?.kind === 'markdown' && typeof preview.text === 'string') {
      return new Blob([preview.text], { type: 'text/markdown;charset=utf-8' });
    }
    return null;
  }

  function formatArtifactSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '';
    if (bytes < 1000) return `${bytes} B`;
    const units = ['K', 'M', 'G', 'T'];
    const unit = Math.min(Math.floor(Math.log10(bytes) / 3), units.length);
    const value = Number((bytes / 1000 ** unit).toFixed(1));
    return `${value} ${units[unit - 1]}`;
  }

  const artifactQuickActions = {
    download: {
      label: '下载',
      icon: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M11.25 13.3951V2.01293C11.25 1.59158 11.5858 1.25 12 1.25C12.4142 1.25 12.75 1.59158 12.75 2.01293V13.3951L16.4697 9.61139C16.7626 9.31345 17.2374 9.31345 17.5303 9.61139C17.8232 9.90933 17.8232 10.3924 17.5303 10.6903L12.5303 15.7765C12.3897 15.9196 12.1989 16 12 16C11.8011 16 11.6103 15.9196 11.4697 15.7765L6.46967 10.6903C6.17678 10.3924 6.17678 9.90933 6.46967 9.61139C6.76256 9.31345 7.23744 9.31345 7.53033 9.61139L11.25 13.3951Z" fill="currentColor" stroke="none"/><path d="M21.2116 18.2635C21.2494 17.7887 21.25 17.1789 21.25 16.3039V13.0197C21.25 12.5946 21.5858 12.25 22 12.25C22.4142 12.25 22.75 12.5946 22.75 13.0197V16.3369C22.75 17.1711 22.75 17.844 22.7066 18.3889C22.662 18.9499 22.5676 19.4426 22.3413 19.8986C21.9817 20.6228 21.4081 21.2116 20.7025 21.5805C20.2582 21.8128 19.7781 21.9097 19.2315 21.9555C18.7006 22 18.045 22 17.2321 22H6.76788C5.95505 22 5.29944 22 4.76853 21.9555C4.2219 21.9097 3.74175 21.8128 3.29753 21.5805C2.59193 21.2115 2.01825 20.6228 1.65873 19.8986C1.43238 19.4426 1.33803 18.9499 1.29336 18.3889C1.24999 17.844 1.24999 17.1712 1.25 16.3369V13.0197C1.25 12.5946 1.58579 12.25 2 12.25C2.41421 12.25 2.75 12.5946 2.75 13.0197V16.3039C2.75 17.1789 2.75058 17.7887 2.78838 18.2635C2.82546 18.7293 2.8946 18.997 2.99524 19.1997C3.21095 19.6341 3.55516 19.9874 3.97852 20.2089C4.17604 20.3121 4.4368 20.383 4.89068 20.4211C5.35331 20.4599 5.94755 20.4605 6.8 20.4605H17.2C18.0525 20.4605 18.6467 20.4599 19.1093 20.4211C19.5632 20.383 19.824 20.3121 20.0215 20.2089C20.4448 19.9875 20.789 19.6341 21.0048 19.1997C21.1054 18.997 21.1745 18.7293 21.2116 18.2635Z" fill="currentColor" stroke="none"/></svg>',
      run: downloadConversationArtifact,
    },
    share: {
      label: '分享',
      icon: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M10.1348 1.90034C10.5751 1.89664 10.9354 2.25011 10.9395 2.69038C10.9432 3.13083 10.5888 3.4912 10.1484 3.49507C8.55778 3.50856 7.39389 3.56042 6.49609 3.73628C5.62067 3.90778 5.05672 4.1864 4.62402 4.61909C4.11559 5.12752 3.81663 5.82055 3.6582 6.99897C3.49669 8.20035 3.49512 9.78233 3.49512 11.998C3.49512 14.2134 3.4967 15.7948 3.6582 16.996C3.81663 18.1745 4.1156 18.8675 4.62402 19.3759C5.13245 19.8844 5.8255 20.1833 7.00391 20.3417C8.20519 20.5032 9.78657 20.5048 12.002 20.5048C14.2176 20.5048 15.7995 20.5032 17.001 20.3417C18.1793 20.1833 18.8725 19.8844 19.3809 19.3759C19.8136 18.9433 20.0923 18.3792 20.2637 17.5039C20.4395 16.606 20.4914 15.4422 20.5049 13.8515C20.5087 13.4111 20.8691 13.0568 21.3096 13.0605C21.7498 13.0646 22.1033 13.4248 22.0996 13.8652C22.0861 15.4503 22.0368 16.7504 21.8291 17.8105C21.6171 18.8928 21.2306 19.782 20.5088 20.5039C19.6546 21.3581 18.5691 21.7406 17.2139 21.9228C15.8924 22.1005 14.2009 22.0996 12.0557 22.0996H11.9492C9.80403 22.0996 8.11254 22.1005 6.79102 21.9228C5.43576 21.7406 4.35031 21.3581 3.49609 20.5039C2.64189 19.6496 2.25938 18.5642 2.07715 17.2089C1.89948 15.8875 1.90038 14.1959 1.90039 12.0507V11.9443C1.90038 9.79908 1.89948 8.1076 2.07715 6.78608C2.25938 5.43084 2.64189 4.34537 3.49609 3.49116C4.21792 2.76934 5.10709 2.38288 6.18945 2.17085C7.24962 1.96318 8.54958 1.91378 10.1348 1.90034ZM16.0869 2.13374C16.3984 1.82226 16.9033 1.82231 17.2148 2.13374L21.8662 6.78511C22.1776 7.09662 22.1777 7.60157 21.8662 7.91304L17.2148 12.5644C16.9033 12.8755 16.3983 12.8757 16.0869 12.5644C15.7754 12.2529 15.7754 11.747 16.0869 11.4355L19.376 8.14643H13.8604C12.4526 8.14647 11.6249 8.83273 11.3379 9.12104L11.1592 9.30073L10.9814 9.47749C10.6931 9.76447 10.0068 10.5923 10.0068 11.9999V14.791C10.0067 15.2313 9.64942 15.5878 9.20898 15.5878C8.76869 15.5877 8.41131 15.2312 8.41113 14.791V11.9999C8.41113 10.026 9.3853 8.81549 9.85645 8.34663L10.207 7.99604C10.6759 7.5249 11.8865 6.55076 13.8604 6.55073H19.376L16.0869 3.26167C15.7756 2.95021 15.7756 2.44523 16.0869 2.13374Z" fill="currentColor" stroke="none"/></svg>',
      run: shareArtifact,
    },
  };

  function renderConversationArtifact(name, index, revision = null) {
      const extension = name.split('.').pop().toLowerCase();
      const icon = artifactIconByExtension[extension] || 'doc';
      const example = conversationExamples.get(activeConversationTask);
      const folder = FOLDERS.find(entry => entry.id === (example?.folderId || 'default'));
      const node = example?.fileNodes?.find(file => file.name === name) || folder?.files.find(file => file.name === name);
      const size = formatArtifactSize(node?.sizeBytes ?? conversationArtifactBlob(node)?.size);
      const metadata = size && (example?.showArtifactOpenButton
        ? `<small>${size}</small>`
        : `<small class="conversation-artifact-meta"><span>${size}</span><span aria-hidden="true">打开</span></small>`);
      const quickActions = Object.entries(artifactQuickActions).map(([action, { label, icon }]) =>
        `<button class="conversation-artifact-quick-action" type="button" data-artifact-quick-action="${action}" data-tooltip="${label}" data-tooltip-placement="top" aria-label="${label}：${esc(name)}">${icon}</button>`
      ).join('');
      const more = `<button class="conversation-artifact-more" type="button" aria-label="${esc(name)}的更多操作" aria-haspopup="menu" aria-expanded="false" aria-controls="conversationArtifactMenu">` +
        `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g></svg></button>`;
      const actionBar = `<div class="conversation-artifact-actions">${quickActions}${more}</div>`;
      if (revision && Number.isInteger(revision.version)) {
        renderConversationArtifact.versionSequence = (renderConversationArtifact.versionSequence || 0) + 1;
        const tipId = `artifact-version-summary-${renderConversationArtifact.versionSequence}`;
        return `<div class="conversation-artifact conversation-artifact-versioned" data-artifact-index="${index}">
          <button class="conversation-artifact-open conversation-artifact-icon-open" type="button" data-artifact-open aria-label="打开产物：${esc(name)}"><span class="conversation-artifact-icon"><img src="assets/artifact-${icon}.svg" alt="" aria-hidden="true"></span></button>
          <div class="conversation-artifact-info"><div class="conversation-artifact-title-row"><button class="conversation-artifact-title-open" type="button" data-artifact-open><strong>${esc(name)}</strong></button><span class="artifact-version-wrap"><button class="artifact-version-tag" type="button" data-artifact-version="${revision.version}" aria-controls="artifactHistoryPanel" aria-expanded="${isArtifactHistoryOpen()}" aria-label="第 ${revision.version} 版，打开版本记录" aria-describedby="${tipId}">第 ${revision.version} 版</button><span class="artifact-version-tooltip" id="${tipId}" role="tooltip"><span class="artifact-version-tooltip-label">第 ${revision.version} 版 · 修改摘要</span><strong>${esc(revision.title)}</strong><span>${esc(revision.summary)}</span></span></span></div>${size ? `<button class="conversation-artifact-subtitle-open" type="button" data-artifact-open aria-label="打开产物：${esc(name)}，${size}">${metadata}</button>` : ''}</div>
          ${actionBar}</div>`;
      }
      const actions = example?.showArtifactOpenButton
        ? `<button class="ds-button ghost compact icon-only" type="button" data-artifact-download aria-label="下载：${esc(name)}" title="下载">${artifactQuickActions.download.icon}</button>` +
          `<button class="ds-button compact conversation-artifact-open-action" type="button" data-artifact-open aria-label="打开：${esc(name)}">打开</button>`
        : actionBar;
      return `<div class="conversation-artifact" data-artifact-index="${index}">` +
        `<button class="conversation-artifact-open" type="button" data-artifact-open aria-label="打开产物：${esc(name)}">` +
        `<span class="conversation-artifact-icon"><img src="assets/artifact-${icon}.svg" alt="" aria-hidden="true"></span>` +
        `<span class="conversation-artifact-info"><strong>${esc(name)}</strong>${metadata}</span></button>` +
        `${actions}</div>`;
  }

  function renderArtifactHistory(selectedVersion = stageArtifactVersion()) {
    const snapshots = artifactVersionRecords();
    const currentVersion = snapshots.length;
    const selected = Math.min(currentVersion, Math.max(1, selectedVersion));
    return `<section class="artifact-history-panel" id="artifactHistoryPanel" aria-label="产物版本记录"><div class="artifact-history-heading"><h2>版本记录</h2><small>${currentVersion} 个版本</small></div>
      <div class="artifact-history-scroll"><ol class="artifact-history-timeline" aria-label="从最新到最早的版本记录">${snapshots.map(({sheets,version,title,summary}) => {
        const sheet = sheets[0];
        return `<li class="artifact-history-entry${version === selected ? ' is-selected' : ''}"${version === currentVersion ? ' aria-current="true"' : ''}><div class="artifact-history-version"><span>第 ${version} 版</span><small>${version === currentVersion ? '当前版本' : '历史版本'}</small></div><h3>${title}</h3><p>${summary}</p>
          <figure class="artifact-history-thumbnail" aria-label="第 ${version} 版表格缩略预览"><div class="artifact-history-sheet-head"><span>${esc(sheet.name)}</span><span>${sheet.rows.length} 条记录</span></div><div class="artifact-history-sheet"><table><thead><tr>${sheet.columns.slice(0,7).map(column => `<th scope="col">${esc(column)}</th>`).join('')}</tr></thead><tbody>${sheet.rows.slice(0,5).map(row => `<tr>${row.slice(0,7).map(value => `<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><figcaption>第 ${version} 版 · 表格预览</figcaption></figure></li>`;
      }).reverse().join('')}</ol></div></section>`;
  }
  function isArtifactHistoryOpen() {
    return rightPanel === 'tools' && currentFileWorkspace()?.previewMode === 'history';
  }
  function openArtifactHistory(version) {
    const node = stageResultNode();
    const folder = FOLDERS.find(entry => entry.id === conversationExamples.get(conversationTask).folderId);
    fileTreeVisible = false;
    workbenchExpanded = false;
    setSummaryOpen(false);
    const item = openFileWorkspace(node, [folder,node], {path:null,previewMode:'history'});
    item.previewMode = 'history';
    item.historySelectedVersion = version;
    renderToolFileWorkspace(item);
    document.getElementById('toolFileHistoryToggle').focus({preventScroll:true});
  }
  function closeArtifactHistory() {
    setWorkbench(false);
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.artifact-version-tag')?.focus({preventScroll:true})));
  }
  document.addEventListener('click', event => {
    const toggle = event.target.closest('#toolFileHistoryToggle');
    if (toggle) {
      const item = currentFileWorkspace();
      if (!item) return;
      item.previewMode = item.previewMode === 'history' ? 'rendered' : 'history';
      renderToolFileWorkspace(item);
      return;
    }
    const tag = event.target.closest('.artifact-version-tag');
    if (!tag) return;
    tag.closest('.artifact-version-wrap').classList.add('is-dismissed');
    openArtifactHistory(Number(tag.dataset.artifactVersion));
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (isArtifactHistoryOpen()) closeArtifactHistory();
    document.querySelectorAll('.artifact-version-wrap').forEach(wrap => {
      wrap.classList.add('is-dismissed');
      if (wrap.contains(document.activeElement)) document.activeElement.blur();
    });
  });
  document.addEventListener('pointerover', event => {
    const wrap = event.target.closest('.artifact-version-wrap');
    if (wrap && !wrap.contains(event.relatedTarget)) wrap.classList.remove('is-dismissed');
  });
  document.addEventListener('focusin', event => {
    event.target.closest('.artifact-version-wrap')?.classList.remove('is-dismissed');
  });

  function renderArtifactCardList(cards, { expanded = false } = {}) {
    if (cards.length < 2) return cards.join('');
    const limit = 3;
    const hasOverflow = cards.length > limit;
    return `<section class="artifact-card-list" aria-label="交付文件">
      <div class="artifact-card-group">
        ${cards.slice(0, limit).join('')}
        ${hasOverflow ? `<div class="artifact-list-overflow"${expanded ? '' : ' hidden'}>${cards.slice(limit).join('')}</div>` : ''}
        ${hasOverflow ? `<button class="artifact-list-expand" type="button" data-artifact-expand${expanded ? ' hidden' : ''}>展开所有产物(${cards.length})</button>` : ''}
      </div>
    </section>`;
  }

  conversationThread.addEventListener('click', event => {
    const button = event.target.closest('[data-artifact-expand]');
    if (!button) return;
    const overflow = button.closest('.artifact-card-group').querySelector('.artifact-list-overflow');
    overflow.hidden = false;
    button.hidden = true;
    if (event.detail === 0) overflow.querySelector('[data-artifact-open]').focus();
  });

  function renderConversationScheduledCard(card) {
    const linkedTask = card.taskKey ? scheduledCardTasksByKey.get(card.taskKey) : null;
    const config = linkedTask ? createdScheduledTasks.get(linkedTask) : null;
    const schedule = config?.schedule || card.schedule || '';
    const title = config?.name || card.title || '';
    const description = config?.description || card.description || '';
    return `<section class="conversation-scheduled-card" data-scheduled-card-key="${esc(card.taskKey || '')}" aria-label="定时任务：${esc(title)}">` +
      `<div class="conversation-scheduled-card-schedule">${esc(schedule)}</div>` +
      `<div class="conversation-scheduled-card-body">` +
      `<div class="conversation-scheduled-card-copy">` +
      `<h3 class="conversation-scheduled-card-title">${esc(title)}</h3>` +
      `<p class="conversation-scheduled-card-desc">${esc(description)}</p>` +
      `</div>` +
      `<button class="conversation-scheduled-card-open" type="button" data-open-scheduled-card="${esc(card.taskKey || '')}" aria-label="打开定时任务：${esc(title)}">打开</button>` +
      `</div>` +
      `</section>`;
  }

  function syncConversationScheduledCards(task, config) {
    let matchedKey = '';
    scheduledCardTasksByKey.forEach((entry, key) => {
      if (entry === task) matchedKey = key;
    });
    if (!matchedKey) return;
    conversationThread.querySelectorAll(`.conversation-scheduled-card[data-scheduled-card-key="${matchedKey}"]`).forEach((card) => {
      card.querySelector('.conversation-scheduled-card-schedule').textContent = config.schedule;
      card.querySelector('.conversation-scheduled-card-title').textContent = config.name;
      card.querySelector('.conversation-scheduled-card-desc').textContent = config.description;
      card.setAttribute('aria-label', `定时任务：${config.name}`);
      card.querySelector('.conversation-scheduled-card-open')?.setAttribute('aria-label', `打开定时任务：${config.name}`);
    });
    const example = conversationExamples.get(scheduledCardTask);
    const cardSpec = example?.turns?.[0]?.scheduledCard;
    if (cardSpec && cardSpec.taskKey === matchedKey) {
      cardSpec.schedule = config.schedule;
      cardSpec.title = config.name;
      cardSpec.description = config.description;
    }
    if (activeConversationTask !== scheduledCardTask && conversationThreads.has(scheduledCardTask)) {
      conversationThreads.delete(scheduledCardTask);
    }
  }

  function renderConversationArtifacts(task) {
    const example = conversationExamples.get(task);
    const conversationArtifacts = conversationThread.querySelector('#conversationArtifacts');
    if (!conversationArtifacts) return;
    conversationArtifacts.classList.toggle('is-single', example.files.length === 1);
    const cards = example.files.map((name, index) => renderConversationArtifact(name, index));
    conversationArtifacts.innerHTML = renderArtifactCardList(cards, {
      expanded: conversationArtifacts.querySelector('[data-artifact-expand]')?.hidden,
    });
  }

  const messageAttachments = new Map();
  let nextMessageAttachmentId = 0;
  let nextSentAnnotationId = 0;
  const localAttachmentUrls = new Set();
  window.addEventListener('pagehide', () => localAttachmentUrls.forEach(url => URL.revokeObjectURL(url)));

  function prepareLocalImage(entry) {
    const { node, localFile } = entry;
    if (!localFile || node.preview || !(localFile.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(node.name))) return;
    const url = URL.createObjectURL(localFile);
    localAttachmentUrls.add(url);
    node.preview = { kind: 'image', art: `<img src="${esc(url)}" alt="">` };
  }

  function renderSentAttachment(entry) {
    const { node } = entry;
    prepareLocalImage(entry);
    const id = String(++nextMessageAttachmentId);
    messageAttachments.set(id, entry);
    const image = node.preview?.kind === 'image';
    const name = esc(node.name);
    const nameAttr = name.replace(/"/g, '&quot;');
    if (image) return `<button class="conversation-sent-image" type="button" data-message-attachment="${id}" aria-label="预览图片：${nameAttr}" title="预览图片：${nameAttr}"><span class="conversation-sent-image-art" aria-hidden="true">${node.preview.art}</span><span class="conversation-sent-image-name">${name}</span></button>`;
    const extension = node.name.split('.').pop().toLowerCase();
    const icon = artifactIconByExtension[extension] || 'doc';
    return `<button class="conversation-sent-file" type="button" data-message-attachment="${id}" aria-label="预览文件：${nameAttr}" title="预览文件：${nameAttr}"><img src="assets/artifact-${icon}.svg" alt="" aria-hidden="true"><span class="conversation-sent-file-copy"><strong>${name}</strong><small>${entry.localFile ? '本地文件' : '资料库文件'} · 点击预览</small></span><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`;
  }

  function renderSentAnnotations(text, annotations, isGoal) {
    const prose = text?.trim() || '';
    const panelId = `sent-annotation-panel-${++nextSentAnnotationId}`;
    const images = annotations.map((ref, index) => {
      if (!ref.image) return '';
      return `<img src="${esc(ref.image).replace(/"/g, '&quot;')}" alt="第${index + 1}条批注截图">`;
    }).join('');
    const rows = annotations.map(ref => {
      const context = esc(annotationTargetLabel(ref));
      const target = ref.id && ref.kind !== 'site-region'
        ? `<button type="button" class="annotation-detail-target" data-artifact-reference="${esc(ref.id).replace(/"/g, '&quot;')}" title="回到批注位置">${context}</button>`
        : `<span class="annotation-detail-target">${context}</span>`;
      return `<li>${renderAnnotationDetailContent(ref, target)}</li>`;
    }).join('');
    const icon = fullscreenAnnotationCount.querySelector('svg').outerHTML;
    return (images ? `<div class="sent-annotation-images">${images}</div>` : '') +
      '<div class="message-bubble sent-annotation-bubble">' +
      `<div class="sent-annotation-details"><button type="button" class="sent-annotation-count" popovertarget="${panelId}" aria-controls="${panelId}">${icon}${annotations.length}条批注</button>` +
      `<div id="${panelId}" class="sent-annotation-panel" popover="auto" role="region" aria-label="批注详情"><ol>${rows}</ol></div></div>` +
      (prose ? `<p class="sent-annotation-prose">${esc(prose)}</p>` : '') +
      '</div>';
  }

  function renderUserMessage(text, attachments = [], isGoal = false, references = [], context = {}) {
    const messageId = typeof messageStore !== 'undefined'
      ? messageStore.register({ ...context, text: context.text ?? text, rawText: context.rawText ?? text, attachments, references, isGoal })
      : '';
    const annotations = references.filter(isChatAnnotation);
    const otherReferences = annotations.length ? references.filter(ref => !isChatAnnotation(ref)) : references;
    const messageContent = annotations.length ? renderSentAnnotations(text, annotations, false)
      : text ? `<div class="message-bubble">${esc(text)}</div>` : '';
    const goalBadge = isGoal ? conversationGoalLabel : '';
    const cards = attachments.length ? `<div class="conversation-sent-attachments">${attachments.map(renderSentAttachment).join('')}</div>` : '';
    const idAttr = messageId ? ` data-message-id="${messageId}"` : '';
    return `<div class="conversation-message user-message"${idAttr}><div class="conversation-message-body">${goalBadge}${artifactSelection?.renderSent(otherReferences) || ''}${messageContent}${cards}${renderMessageMeta('user')}</div></div>`;
  }

  function formatConversationTurnTime(date, now = new Date()) {
    const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const daysAgo = Math.round((today - day) / 86400000);
    const clock = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    if (daysAgo === 0) return clock;
    if (daysAgo > 0 && daysAgo < 7) return `${new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(date)} ${clock}`;
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${clock}`;
  }

  function renderConversationTurnTime(date) {
    return `<time class="conversation-turn-time" datetime="${date.toISOString()}" title="${date.toLocaleString('zh-CN')}">${formatConversationTurnTime(date)}</time>`;
  }

  function refreshConversationTurnTimes() {
    conversationThread.querySelectorAll('.conversation-turn-time').forEach(time => {
      time.textContent = formatConversationTurnTime(new Date(time.dateTime));
    });
  }

  let sentAnnotationPanel = null;
  let sentAnnotationPinned = false;
  let sentAnnotationFrame = 0;
  let sentAnnotationScrollTimer;
  const sentAnnotationResize = new ResizeObserver(scheduleSentAnnotationPosition);

  function closeSentAnnotation() {
    const panel = sentAnnotationPanel;
    sentAnnotationPanel = null;
    sentAnnotationPinned = false;
    sentAnnotationResize.disconnect();
    clearTimeout(sentAnnotationScrollTimer);
    cancelAnimationFrame(sentAnnotationFrame);
    sentAnnotationFrame = 0;
    panel?.classList.remove('is-scrolling');
    if (panel?.matches(':popover-open')) panel.hidePopover();
  }
  function scheduleSentAnnotationPosition() {
    if (!sentAnnotationPanel || sentAnnotationFrame) return;
    sentAnnotationFrame = requestAnimationFrame(() => {
      sentAnnotationFrame = 0;
      positionSentAnnotation();
    });
  }
  function positionSentAnnotation() {
    const panel = sentAnnotationPanel;
    if (!panel?.isConnected || !panel.matches(':popover-open')) return closeSentAnnotation();
    const trigger = panel.previousElementSibling;
    const anchor = trigger.getBoundingClientRect();
    const bubble = trigger.closest('.message-bubble').getBoundingClientRect();
    const scroll = conversationScroll.getBoundingClientRect();
    const left = Math.max(0,scroll.left) + 4, right = Math.min(innerWidth,scroll.right) - 4;
    const top = Math.max(0,scroll.top) + 4, bottom = Math.min(innerHeight,scroll.bottom) - 4;
    if (!anchor.width || anchor.bottom <= top || anchor.top >= bottom || right <= left) return closeSentAnnotation();
    let above = bubble.top - 4, below = bubble.bottom + 4;
    // A tall message can fill the entire chat. Its visible tag can still anchor the panel.
    if (Math.max(above - top, bottom - below) < 32) { above = anchor.top - 4; below = anchor.bottom + 4; }
    const roomAbove = above - top, roomBelow = bottom - below;
    panel.style.maxWidth = (right - left) + 'px';
    panel.style.setProperty('--sent-annotation-room', Math.max(1,roomAbove,roomBelow) + 'px');
    const size = panel.getBoundingClientRect();
    const useAbove = roomAbove >= size.height || roomAbove >= roomBelow;
    panel.style.left = Math.max(left,Math.min(anchor.left,right - size.width)) + 'px';
    panel.style.top = (useAbove ? above - size.height : below) + 'px';
  }
  function openSentAnnotation(trigger, pin = false) {
    const panel = trigger.nextElementSibling;
    if (!panel?.matches('.sent-annotation-panel')) return;
    if (sentAnnotationPanel !== panel || !panel.matches(':popover-open')) {
      closeSentAnnotation();
      sentAnnotationPanel = panel;
      panel.showPopover({source:trigger});
      sentAnnotationResize.observe(conversationScroll);
      sentAnnotationResize.observe(conversationThread);
      sentAnnotationResize.observe(trigger.closest('.message-bubble'));
      sentAnnotationResize.observe(panel);
    }
    if (pin) sentAnnotationPinned = true;
    positionSentAnnotation();
  }

  conversationThread.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch' || event.buttons || sentAnnotationPinned) return;
    const trigger = event.target.closest('.sent-annotation-count');
    if (trigger && !trigger.contains(event.relatedTarget)) openSentAnnotation(trigger);
  });
  conversationThread.addEventListener('focusin', event => {
    const trigger = event.target.closest('.sent-annotation-count');
    if (trigger?.matches(':focus-visible')) openSentAnnotation(trigger);
  });
  conversationThread.addEventListener('focusout', event => {
    const wrap = sentAnnotationPanel?.parentElement;
    if (wrap?.contains(event.target) && !wrap.contains(event.relatedTarget) &&
        (event.relatedTarget || !sentAnnotationPanel.matches(':hover'))) closeSentAnnotation();
  });
  conversationThread.addEventListener('click', event => {
    if (event.target.closest('.sent-annotation-panel [data-artifact-reference]')) closeSentAnnotation();
    const trigger = event.target.closest('.sent-annotation-count');
    if (!trigger) return;
    event.preventDefault(); // Handle pinning even when hover already opened the native popover.
    if (sentAnnotationPanel === trigger.nextElementSibling && sentAnnotationPinned) closeSentAnnotation();
    else openSentAnnotation(trigger,true);
  });
  conversationThread.addEventListener('toggle', event => {
    if (event.target === sentAnnotationPanel && !event.target.matches(':popover-open')) closeSentAnnotation();
  }, true);
  document.addEventListener('pointermove', event => {
    const panel = sentAnnotationPanel;
    if (!panel || sentAnnotationPinned || event.pointerType === 'touch') return;
    const trigger = panel.previousElementSibling;
    if (panel.contains(event.target) || trigger.contains(event.target) ||
        panel.contains(document.activeElement) || trigger.matches(':focus-visible')) return;
    const tag = trigger.getBoundingClientRect(), box = panel.getBoundingClientRect();
    const inGap = (event.clientY >= box.bottom - 1 && event.clientY <= tag.top + 1) ||
      (event.clientY >= tag.bottom - 1 && event.clientY <= box.top + 1);
    if (inGap && event.clientX >= Math.min(tag.left,box.left) && event.clientX <= Math.max(tag.right,box.right)) return;
    closeSentAnnotation();
  }, {passive:true});
  document.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' && event.target.matches?.('.sent-annotation-count')) {
      event.preventDefault();
      openSentAnnotation(event.target);
      if (!sentAnnotationPanel) return;
      sentAnnotationPanel.tabIndex = -1;
      (sentAnnotationPanel.querySelector('button') || sentAnnotationPanel).focus({preventScroll:true});
    } else if (event.key === 'Escape' && sentAnnotationPanel) {
      event.preventDefault();
      event.stopPropagation();
      if (sentAnnotationPanel.contains(document.activeElement)) sentAnnotationPanel.previousElementSibling.focus({preventScroll:true});
      closeSentAnnotation();
    }
  }, true);
  document.addEventListener('scroll', event => {
    if (!sentAnnotationPanel) return;
    if (event.target !== sentAnnotationPanel) {scheduleSentAnnotationPosition();return;}
    const panel = sentAnnotationPanel;
    panel.classList.add('is-scrolling');
    clearTimeout(sentAnnotationScrollTimer);
    sentAnnotationScrollTimer = setTimeout(() => panel.classList.remove('is-scrolling'),180);
  }, {capture:true,passive:true});
  window.addEventListener('resize', scheduleSentAnnotationPosition);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshConversationTurnTimes();
  });

  function conversationTurns() {
    return Array.from(conversationThread.querySelectorAll('.user-message')).filter(node=>!node.closest('[data-et-turn][hidden]'));
  }

  function updateConversationTurnNav(previewIndex = -1) {
    const turns = conversationTurns();
    if (turns.length < 2 || conversationTurnNav.hidden) return;
    const buttons = Array.from(conversationTurnNav.querySelectorAll('.conversation-turn'));
    const position = conversationScroll.getBoundingClientRect().top + conversationScroll.clientHeight * .32;
    let activeIndex = 0;
    turns.forEach((turn, index) => {
      if (turn.getBoundingClientRect().top <= position) activeIndex = index;
    });
    if (conversationScroll.scrollTop + conversationScroll.clientHeight >= conversationScroll.scrollHeight - 2) {
      activeIndex = turns.length - 1;
    }
    buttons.forEach((button, index) => {
      button.classList.toggle('is-completed', index < activeIndex);
      button.classList.toggle('is-active', index === activeIndex);
      button.classList.toggle('is-previewed', index === previewIndex);
      button.classList.toggle('is-preview-neighbor', Math.abs(index - previewIndex) === 1 && previewIndex >= 0);
      if (index === activeIndex) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }

  function renderConversationTurnNav() {
    const turns = conversationTurns();
    conversationTurnNav.hidden = turns.length < 2;
    conversationTurnNav.innerHTML = turns.length < 2 ? '' : turns.map((turn, index) => {
      const question = (turn.querySelector('.sent-annotation-prose') || turn.querySelector('.sent-annotation-count') || turn.querySelector('.message-bubble'))?.textContent.trim() || turn.querySelector('.artifact-reference-comment')?.textContent.trim() || turn.querySelector('.artifact-reference-copy strong')?.textContent.trim() || turn.querySelector('[data-message-attachment]')?.getAttribute('aria-label') || '对话';
      const response = turn.nextElementSibling?.querySelector('.assistant-content');
      const answer = (response?.querySelector('.stage-summary') || response?.querySelector('.conversation-reply') || response)?.textContent.trim() || '';
      const artifactPreviews = [...(response?.querySelectorAll('.conversation-artifact') || [])].map(card => {
        const name = card.querySelector('.conversation-artifact-title-open strong, .conversation-artifact-info > strong')?.textContent.trim();
        if (!name) return '';
        const version = card.querySelector('[data-artifact-version]')?.dataset.artifactVersion || card.dataset.artifactVersion || '1';
        const extension = name.split('.').pop().toLowerCase();
        const icon = artifactIconByExtension[extension] || 'doc';
        return `<span class="conversation-turn-artifact"><img src="assets/artifact-${icon}.svg" alt="" width="28" height="28"><span class="conversation-turn-artifact-name">${esc(name)}</span><span class="conversation-turn-artifact-version">第 ${esc(version)} 版</span></span>`;
      }).filter(Boolean);
      const artifacts = artifactPreviews[0] || '';
      return `<button class="conversation-turn" type="button" data-turn-index="${index}" aria-label="跳转到第 ${index + 1} 轮：${esc(question).replace(/"/g, '&quot;')}">` +
        `<span class="conversation-turn-preview${artifacts ? ' has-artifacts' : ''}" aria-hidden="true"><strong>${esc(question)}</strong>${answer ? `<span class="conversation-turn-answer">${esc(answer.slice(0, 90))}${answer.length > 90 ? '…' : ''}</span>` : ''}${artifacts ? `<span class="conversation-turn-artifacts">${artifacts}${artifactPreviews.length > 1 ? `<span class="conversation-turn-artifact-count">+${artifactPreviews.length - 1}</span>` : ''}</span>` : ''}</span></button>`;
    }).join('');
    updateConversationTurnNav();
  }

  let conversationScrollTimer;
  conversationScroll.addEventListener('scroll', () => {
    conversationScroll.classList.add('is-scrolling');
    clearTimeout(conversationScrollTimer);
    conversationScrollTimer = setTimeout(() => conversationScroll.classList.remove('is-scrolling'), 650);
    const hovered = conversationTurnNav.querySelector('.conversation-turn:hover, .conversation-turn:focus-visible');
    updateConversationTurnNav(hovered ? Number(hovered.dataset.turnIndex) : -1);
  }, { passive:true });
  conversationTurnNav.addEventListener('pointerover', (event) => {
    const button = event.target.closest('.conversation-turn');
    if (button) updateConversationTurnNav(Number(button.dataset.turnIndex));
  });
  conversationTurnNav.addEventListener('pointerleave', () => updateConversationTurnNav());
  conversationTurnNav.addEventListener('focusin', (event) => {
    const button = event.target.closest('.conversation-turn');
    if (button) updateConversationTurnNav(Number(button.dataset.turnIndex));
  });
  conversationTurnNav.addEventListener('focusout', () => requestAnimationFrame(() => {
    if (!conversationTurnNav.contains(document.activeElement)) updateConversationTurnNav();
  }));
  conversationTurnNav.addEventListener('click', (event) => {
    const button = event.target.closest('.conversation-turn');
    if (!button) return;
    const turn = conversationTurns()[Number(button.dataset.turnIndex)];
    if (turn) conversationScroll.scrollTo({
      top:conversationScroll.scrollTop + (turn.previousElementSibling?.matches('.conversation-turn-time') ? turn.previousElementSibling : turn).getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top - 16,
      behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });

  const conversationGoalLabel = '<span class="conversation-message-goal-label"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.7"/><path d="M12 2.2V6m0 12v3.8M2.2 12H6m12 0h3.8"/></svg>目标</span>';
  const messageCopyIcon = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M3 15.5V5.8A2.8 2.8 0 0 1 5.8 3h8.4A2.8 2.8 0 0 1 17 5.8V6M3 15.5A2.5 2.5 0 0 0 5.5 18H8"/><rect x="8" y="9" width="13" height="12" rx="3"/></svg>';
  const messageLikeIcon = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4.3 10h4.9l3.1-5.9a1.6 1.6 0 0 1 3 1v3.4h3.5a2.1 2.1 0 0 1 2 2.6l-1.6 7a2.5 2.5 0 0 1-2.4 1.9H4.3A1.3 1.3 0 0 1 3 18.7v-7.4A1.3 1.3 0 0 1 4.3 10ZM7 10v10"/></svg>';
  const messageDislikeIcon = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g transform="rotate(180 12 12)"><path d="M4.3 10h4.9l3.1-5.9a1.6 1.6 0 0 1 3 1v3.4h3.5a2.1 2.1 0 0 1 2 2.6l-1.6 7a2.5 2.5 0 0 1-2.4 1.9H4.3A1.3 1.3 0 0 1 3 18.7v-7.4A1.3 1.3 0 0 1 4.3 10ZM7 10v10"/></g></svg>';

  function mixedWorkPoints(round) {
    const participants = round.root.children;
    const billed = participants.filter(node => node.kind !== 'process' &&
      !participants.some(parent => parent.children?.includes(node)));
    return teamDemo.roundPoints({id:round.id,root:{...round.root,children:billed,sourceChildren:participants}}, {openAgentDetails:true,placement:'below'});
  }

  function renderMessageMeta(role, date = new Date(), extra = '') {
    const buttons = `<button type="button" data-message-action="copy" title="复制" aria-label="复制${role === 'user' ? '消息' : '回复'}">${messageCopyIcon}</button>` +
      (role === 'assistant' ? `<button type="button" data-message-action="like" title="赞" aria-label="赞" aria-pressed="false">${messageLikeIcon}</button>` +
      `<button type="button" data-message-action="dislike" title="踩" aria-label="踩" aria-pressed="false">${messageDislikeIcon}</button>` : '');
    const time = role === 'assistant' && date ? `<time class="conversation-reply-time" datetime="${date.toISOString()}" title="${date.toLocaleString('zh-CN')}">${formatConversationTurnTime(date)}</time>` : '';
    const settlement = role === 'assistant' && !extra && teamDemo?.roundPoints
      ? teamDemo.roundPoints({ id: 'main', root: { own: 1.87 } })
      : extra;
    return `<div class="conversation-message-meta">${buttons}${settlement}${time}</div>`;
  }

  conversationThread.addEventListener('click', event => {
    const button = event.target.closest('[data-message-attachment]');
    if (!button) return;
    const entry = messageAttachments.get(button.dataset.messageAttachment);
    if (entry) openArtifactPreview(entry.node, entry.chain);
  });

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-message-action]');
    if (!button || !(conversationThread.contains(button) || button.closest('.et-panel'))) return;
    const message = button.closest('.conversation-message');
    if (button.dataset.messageAction === 'copy') {
      const content = message.matches('.user-message') ? message.querySelector('.message-bubble') : message.querySelector('.assistant-content');
      const bubbleText = content?.matches('.sent-annotation-bubble') ? content.querySelector('.sent-annotation-prose') || content.querySelector('.sent-annotation-count') : content;
      const text = message.matches('.user-message')
        ? [bubbleText ? Array.from(bubbleText.childNodes).filter(node => !node.classList?.contains('conversation-message-goal-label')).map(node => node.textContent).join('').trim() : '',
          ...Array.from(message.querySelectorAll('.sent-annotation-panel .annotation-detail-note'), note => note.textContent)
            .filter(note => !bubbleText?.matches('.sent-annotation-prose') || note !== bubbleText.textContent),
          ...Array.from(message.querySelectorAll('[data-message-attachment]'), card => messageAttachments.get(card.dataset.messageAttachment)?.node.name).filter(Boolean),
          ...Array.from(message.querySelectorAll('.artifact-sent-references .artifact-reference-copy'), card => card.innerText.trim())].filter(Boolean).join('\n')
        : Array.from(content.children).filter(node => !node.matches('.conversation-message-meta, .conversation-artifacts, .conversation-subagents, .conversation-progress, .conversation-activity')).map(node => node.innerText.trim()).filter(Boolean).join('\n\n');
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        showConversationFeedback('已复制');
      } catch (error) {
        showConversationFeedback('复制失败，请检查剪贴板权限');
      }
      return;
    }
    if (button.dataset.messageAction !== 'like' && button.dataset.messageAction !== 'dislike') return;
    const wasPressed = button.getAttribute('aria-pressed') === 'true';
    message.querySelectorAll('[data-message-action="like"], [data-message-action="dislike"]').forEach(action => action.setAttribute('aria-pressed', 'false'));
    button.setAttribute('aria-pressed', String(!wasPressed));
  });

  messageFork = window.CatPawConversationFork.createController({
    thread: conversationThread, store: messageStore, scroll: conversationScroll, composer: conversationPrompt,
    stageDone: index => conversationStageFrames[index]?.stage === 'done',
    renderMeta: () => renderMessageMeta('assistant'),
    getTask: () => activeConversationTask, getTitle: task => task.querySelector('.task-name').textContent.trim(),
    getSourceState: conversationSourceState, restoreSource: restoreConversationTask,
    openTrash: () => openConversationStorage('trashed'),
    toast: window.CatPawToast,
    closeOtherMenus() { closeRowMenu(); closeConversationTaskMenu(); closeConversationArtifactMenu(); },
    openConversation(task) {
      conversationFollowLatest = false; anchoredConversationElement = null;
      setConversationOpen(true, task);
    },
    resolveArtifact(card) {
      if (!card) return null;
      const target = conversationArtifactTarget(card);
      const version = Number(card.querySelector('[data-artifact-version]')?.dataset.artifactVersion);
      if (target && hasVersionDemoHistory() && target.node === stageResultNode() && version && version < stageArtifactVersion()) {
        const record = artifactVersionRecords().find(entry => entry.version === version);
        if (record) {
          const node = { ...target.node, artifactVersion: version, preview: { ...target.node.preview, sheets: structuredClone(record.sheets) } };
          return { ...target, node, chain: [...target.chain.slice(0, -1), node] };
        }
      }
      return target;
    },
    createConversation(origin, snapshot) {
      const source = conversationExamples.get(origin), task = document.createElement('a');
      task.href = '#'; task.className = 'task flush'; task.dataset.conversationFork = 'true';
      task.innerHTML = '<span class="task-name"></span><span class="task-state"></span>';
      task.querySelector('.task-name').textContent = `(1)${origin.querySelector('.task-name').textContent.trim()}`;
      attachTaskActions(task); looseTasksInner.prepend(task);
      looseTasks.unshift(task); renderTasks();
      if (looseTasksEl.classList.contains('folded')) toggleTasksSection.click();
      taskHomes.set(task, { parent: task.parentElement, next: task.nextSibling });
      taskIds.set(task, `demo-conversation-fork-${nextTaskId++}`);
      const files = [...new Map(snapshot.artifacts.map(target => [target.node.name, target.node])).values()];
      conversationExamples.set(task, { folderId: source?.folderId || 'default', turns: [], files: files.map(node => node.name), fileNodes: files });
      conversationThreads.set(task, snapshot.html);
      const history = document.createElement('div'); history.innerHTML = snapshot.html;
      const goals = [...history.querySelectorAll('.user-message')].map(node => messageStore.get(node.dataset.messageId)).filter(message => message?.isGoal);
      conversationGoals.set(task, goals.at(-1)?.rawText ?? null);
      task.addEventListener('click', event => {
        if (event.target.closest('.row-acts')) return;
        event.preventDefault(); setConversationOpen(true, task);
      });
      refreshClipped(); return task;
    },
  });

  let backgroundAgentTimer;
  let backgroundTaskStepTimer;
  // Demo percentages persist across repaint; only the completion control reaches 100%.
  const backgroundAgentProgress = new Map();
  function updateBackgroundAgentProgress(node, value) {
    node.getAnimations?.({subtree:true}).forEach(animation => animation.cancel());
    node.dataset.progress = String(value);
    node.setAttribute('aria-label', `进度 ${value}%`);
    node.textContent = `${value}%`;
  }

  async function finishBackgroundCapsule(group) {
    if (!group || group.hidden || group.classList.contains('background-work-group-inline')) return;
    group.classList.add('is-complete');
    group.style.pointerEvents = 'none';
    group.querySelectorAll('.background-agent-disclosure').forEach(disclosure => {
      disclosure.classList.remove('is-open', 'is-closing');
      disclosure.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false');
      const popup = disclosure.querySelector('.background-agent-choices');
      if (popup) popup.inert = true;
    });
    const labels = [...group.querySelectorAll('.background-agent-capsule')]
      .filter(capsule => !capsule.hidden)
      .map(capsule => {
        const label = capsule.querySelector('.background-running-label');
        let status = label?.querySelector('.background-current-action');
        if (!status && label) {
          label.textContent = label.textContent.replace(/(?:后台)?运行中.*$/, '').trimEnd() + ' ';
          status = document.createElement('span');
          status.className = 'background-current-action';
          label.append(status);
        }
        return status;
      }).filter(Boolean);
    for (const status of labels) {
      status.textContent = '已完成';
      if (!reducedMotion.matches) status.animate([
        {opacity:0},
        {opacity:1}
      ], {duration:240,easing:'cubic-bezier(.23,1,.32,1)'});
    }
    if (reducedMotion.matches) return;
    await new Promise(resolve => setTimeout(resolve, 600));
    if (!group.isConnected) return;
    await group.animate([
      {opacity:1},
      {opacity:0}
    ], {duration:200,easing:'cubic-bezier(.23,1,.32,1)',fill:'forwards'}).finished.catch(() => {});
  }

  const backgroundAgentStarts = new Map();
  const backgroundDemoCounts = new Map();
  const backgroundDemoPartial = new Set();
  const backgroundDemoCompleted = new Map();
  const backgroundDemoFollowups = new Map();
  const backgroundDemoTerminated = new Map();
  const backgroundDemoScripts = new Map();
  const backgroundAgentItems = [
    ['交叉核查门店履约明细', '比对订单明细与门店记录，检查缺失时间戳和异常归属。'],
    ['核对超时时长', '核对到店和出餐时间戳，整理持续时间最长的异常。'],
    ['评估影响范围', '按门店统计受影响订单和履约差异。'],
    ['复核分析结论', '交叉核对分析结论与原始记录，保留待确认事项。'],
    ['整理跟进建议', '汇总优先处理事项，整理各门店的跟进建议。']
  ];
  const backgroundAgentBaseItems = backgroundAgentItems.slice();
  for (let i = 5; i < 50; i++) {
    const [title, detail] = backgroundAgentBaseItems[i % 5];
    const batch = Math.floor(i / 5) + 1;
    backgroundAgentItems.push([`${title} 门店组${batch}`, `门店组${batch}：${detail}`]);
  }
  const backgroundProcessItems = [
    ['导出门店履约明细', '导出门店履约明细.py'],
    ['汇总区域履约指标', '汇总区域履约指标.py'],
    ['检查缺失订单记录', '检查缺失订单记录.py']
  ];
  function setBackgroundDemoState(task, state) {
    if (state === 'running' || state === 'complete') backgroundDemoTerminated.delete(task);
    if (state === 'running') {
      backgroundDemoCompleted.delete(task);
      backgroundDemoFollowups.delete(task);
      return;
    }
    if (!backgroundDemoFollowups.has(task)) backgroundDemoFollowups.set(task, new Date());
    if (state === 'complete') {
      if (!backgroundDemoCompleted.has(task)) backgroundDemoCompleted.set(task, new Date());
    } else backgroundDemoCompleted.delete(task);
  }
  function terminateBackgroundDemoProcess(task, title) {
    if (backgroundDemoCompleted.has(task)) return false;
    let stopped = backgroundDemoTerminated.get(task);
    if (!stopped) {stopped = new Set();backgroundDemoTerminated.set(task, stopped);}
    if (stopped.has(title)) return false;
    stopped.add(title);
    return true;
  }
  function backgroundItemsForDisplay(task, items, removeTerminated = false) {
    if (!removeTerminated) return items;
    const stopped = backgroundDemoTerminated.get(task);
    return items.filter(([title]) => !stopped?.has(title));
  }
  function renderBackgroundFollowup(process, sentAt, workCompleted) {
    const prompt = process
      ? '先帮我写一段发给区域负责人的周报提醒，说明明细稍后补充。'
      : '先帮我拟一段发到门店群的提醒，请大家补齐异常订单的时间记录。';
    const reply = process
      ? '各位区域负责人，本周门店履约概况已整理完成，请先关注异常较集中的门店和时段。完整明细稍后补充，请提前核对缺失记录，并准备需要跟进的问题。'
      : '各位店长，请补齐本周异常订单的接单、到店、出餐和交接时间。无法确认的字段请注明原因，暂不判断责任归属，便于后续统一核查和跟进。';
    return renderConversationTurnTime(sentAt) + renderUserMessage(prompt) +
      `<div class="conversation-message assistant-message"><div class="assistant-content"><article class="md conversation-reply"><p>可以，下面这段可以直接使用：</p><p>${reply}</p></article>${workCompleted ? '' : '<div class="stage-thinking" data-global-state="done"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong>已完成</strong></div></div>'}</div></div>`;
  }
  function wireBackgroundDisclosure(disclosure, aggregate, popup) {
    let collapseTimer;
    const setExpanded = expanded => {
      clearTimeout(collapseTimer);
      aggregate.setAttribute('aria-expanded', String(expanded));
      popup.inert = !expanded;
      if (expanded) {
        disclosure.classList.remove('is-closing');
        disclosure.classList.add('is-open');
      } else if (disclosure.classList.contains('is-open') && !reducedMotion.matches) {
        // Fade the fixed-width list before narrowing the capsule, so rows never squeeze.
        disclosure.classList.add('is-closing');
        collapseTimer = setTimeout(() => {
          disclosure.classList.remove('is-open', 'is-closing');
        }, 160);
      } else {
        disclosure.classList.remove('is-open', 'is-closing');
      }
    };
    aggregate.addEventListener('click', () => {
      const expanded = aggregate.getAttribute('aria-expanded') !== 'true';
      setExpanded(expanded);
      if (expanded) popup.querySelector('button')?.focus({preventScroll:true});
    });
    disclosure.addEventListener('focusout', event => {
      if (!disclosure.contains(event.relatedTarget)) setExpanded(false);
    });
    disclosure.addEventListener('background-close', () => setExpanded(false));
    disclosure.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        setExpanded(false);
        aggregate.focus({preventScroll:true});
        event.preventDefault();
        event.stopPropagation();
      }
    });
    return setExpanded;
  }
  document.addEventListener('click', event => {
    document.querySelectorAll('.background-agent-disclosure.is-open').forEach(disclosure => {
      if (!disclosure.contains(event.target)) disclosure.dispatchEvent(new Event('background-close'));
    });
  });
  function mountWorkDisclosure(group,task,{kind,inline=false,partial=false,workCompleted=false,allStopped=false}) {
    const process = kind === 'process';
    const mixed = kind === 'mixed';
    const allWorkTypes = kind === 'expert-agent-process';
    const mixedExperts = kind === 'expert-agent' || allWorkTypes;
    const expert = kind === 'expert' || mixedExperts;
    const visibleCount = group.children.length;
    const runningSources = [...group.children].filter(source => source.dataset.agentStatus === '执行中');
    const runningCount = runningSources.length;
    const aggregate = group.firstElementChild.cloneNode(true);
    aggregate.hidden = false;
    for (const key of Object.keys(aggregate.dataset)) delete aggregate.dataset[key];
    aggregate.dataset.backgroundKind = kind;
    aggregate.classList.toggle('is-terminated',allStopped);
    if (!process) {
      const stack = document.createElement('span');
      stack.className = 'background-avatar-stack';
      stack.setAttribute('aria-hidden', 'true');
      for (const source of (partial ? runningSources : [...group.children]).slice(0, 4)) {
        const icon = source.querySelector('.background-running-icon').cloneNode(true);
        const layer = document.createElement('span');
        layer.className = 'background-avatar-layer';
        layer.append(icon);
        stack.append(layer);
      }
      if ((partial ? runningCount : visibleCount) > 4) {
        const more = document.createElement('span');
        more.className = 'background-avatar-layer';
        more.innerHTML = '<svg class="background-running-icon background-process-avatar background-more-avatar" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/></svg>';
        stack.append(more);
      }
      aggregate.querySelector('.background-running-icon').replaceWith(stack);
    }
    const expertCount = runningSources.filter(source=>source.dataset.backgroundKind === 'expert').length;
    const processCount = runningSources.filter(source=>source.dataset.backgroundKind === 'process').length;
    const aggregateLabel = allWorkTypes ? `${runningCount-processCount} 个团队成员和 ${processCount} 个后台程序 工作中` : kind === 'expert-agent' ? `${runningCount} 个团队成员 工作中` : process && !workCompleted && !allStopped && !inline ? `${visibleCount}个后台进程 运行中` : mixed ? '3个子智能体和1个后台进程 运行中' : `${partial ? runningCount : visibleCount}${process ? '个后台进程' : expert ? ' 个团队成员' : '个子智能体'}${inline ? '' : allStopped ? ' 已终止' : workCompleted ? ' 运行完成' : expert ? ' 工作中' : ' 运行中'}`;
    const aggregateCopy = aggregateLabel + (process || mixed ? '，后台进程不消耗积分' : '');
    aggregate.querySelector('.background-running-label').innerHTML = esc(aggregateCopy).replace('，后台进程不消耗积分', '<span class="background-credit-note">，后台进程不消耗积分</span>').replace(/(?:运行中|工作中).*$/, '<span class="background-current-action">$&</span>');
    const aggregateState = aggregate.querySelector('.background-artifact-state');
    if (aggregateState) aggregateState.textContent = allStopped ? '已终止' : workCompleted ? '运行完成' : '后台运行中';
    const disclosure = document.createElement('div');
    disclosure.className = 'background-agent-disclosure';
    const popup = document.createElement('div');
    popup.id = expert ? 'expertProgressChoices' : process ? 'backgroundProcessChoices' : 'backgroundAgentChoices';
    popup.className = 'background-agent-choices';
    popup.setAttribute('aria-label', allWorkTypes ? '工作中的团队成员和后台程序' : kind === 'expert-agent' ? '工作中的团队成员' : expert ? '执行中的团队成员' : mixed ? '后台运行的子智能体与进程' : process ? '后台运行的进程' : '后台运行的子智能体');
    popup.inert = true;
    aggregate.setAttribute('aria-controls', popup.id);
    aggregate.setAttribute('aria-expanded', 'false');
    aggregate.querySelector('.background-running-arrow').innerHTML = '<svg viewBox="0 0 24 24" class="ic background-disclosure-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const progressSections = new Map();
    if (mixedExperts) {
      const sections = [['team','团队成员']];
      if (allWorkTypes) sections.push(['process','后台程序']);
      for (const [type, title] of sections) {
        const section = document.createElement('details');
        section.className = 'background-progress-section';
        section.open = true;
        section.innerHTML = `<summary>${title}<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="background-progress-section-rows"></div>`;
        section.addEventListener('toggle', () => {
          disclosure.style.setProperty('--capsule-list-height', `${Math.min(popup.scrollHeight, 264)}px`);
          syncScrollThumb();
        });
        progressSections.set(type, section.querySelector('.background-progress-section-rows'));
        popup.append(section);
      }
    }
    let progressRowIndex = 0;
    for (const source of [...group.children]) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'background-agent-choice';
      const icon = source.querySelector('.background-running-icon').outerHTML;
      row.innerHTML = icon +
        '<span class="background-agent-choice-name"><span class="background-agent-choice-title">' + esc(source.dataset.summaryAgent) + '</span>' +
        (source.dataset.backgroundKind !== 'process' ? '<span class="background-agent-choice-detail" title="' + esc(source.dataset.agentDetail) + '">' + esc(source.dataset.agentDetail) + '</span>' : '') + '</span>' +
        '<span class="background-agent-choice-status"><small' + (source.dataset.agentStatus === '执行中' ? ' class="is-running"' : '') + '>' + (source.dataset.agentStatus === '执行中' ? '运行中' : source.dataset.agentStatus) + '</small><img class="background-agent-choice-arrow" src="assets/arrow-up-right-figma.svg" alt="" aria-hidden="true" width="18" height="18"></span>';
      if (source.dataset.backgroundKind !== 'process' && source.dataset.agentStatus === '执行中') {
        const title = source.dataset.summaryAgent;
        if (!backgroundAgentProgress.has(task)) backgroundAgentProgress.set(task, new Map());
        const progress = backgroundAgentProgress.get(task);
        if (!progress.has(title)) progress.set(title, [36,52,28,12,8][progressRowIndex] ?? 8);
        const number = row.querySelector('.background-agent-choice-status small');
        number.className = 'background-agent-progress';
        number.dataset.progressTitle = title;
        updateBackgroundAgentProgress(number, progress.get(title), false);
      }
      const detailNode = row.querySelector('.background-agent-choice-detail');
      if (detailNode && source.dataset.agentStatus === '执行中') {
        const steps = {
          '交叉核查门店履约明细':['正在比对订单明细与门店记录','正在检查缺失时间戳','正在核对异常归属'],
          '核对超时时长':['正在核对到店时间戳','正在比对出餐时间','正在整理持续时间最长的异常'],
          '评估影响范围':['正在统计受影响订单','正在比较各门店履约差异','正在汇总异常影响范围'],
          '复核分析结论':['正在比对分析结论与原始记录','正在核查结论依据','正在整理待确认事项'],
          '整理跟进建议':['正在汇总优先处理事项','正在整理门店跟进建议','正在检查建议可执行性']
        }[source.dataset.summaryAgent];
        if (steps) { detailNode.dataset.steps = JSON.stringify(steps); detailNode.dataset.stepIndex = '-1'; }
      }
      row.addEventListener('click', () => {setExpanded(false); source.click();});
      const sectionKey = source.dataset.backgroundKind === 'process' ? 'process' : 'team';
      (progressSections.get(sectionKey) || popup).append(row);
      progressRowIndex++;
    }
    const setExpanded = wireBackgroundDisclosure(disclosure, aggregate, popup);
    disclosure.append(aggregate, popup);
    if (task===backgroundAgentTask && document.documentElement.classList.contains('strategy-four-agents')) setExpanded(true);
    // Overlay scrollbar: never subtract width from the rows or hover surface.
    const scrollThumb = document.createElement('span');
    scrollThumb.className = 'background-list-scroll-thumb';
    scrollThumb.setAttribute('aria-hidden', 'true');
    disclosure.append(scrollThumb);
    const syncScrollThumb = () => {
      const height = popup.clientHeight;
      const range = popup.scrollHeight - height;
      scrollThumb.hidden = range <= 1;
      const track = Math.max(0, height - 20);
      const size = Math.min(track, Math.max(28, track * height / popup.scrollHeight));
      scrollThumb.style.height = `${size}px`;
      scrollThumb.style.bottom = `${44 + height - 10 - size - (range > 0 ? popup.scrollTop / range * (track - size) : 0)}px`;
    };
    popup.addEventListener('scroll', syncScrollThumb, {passive:true});
    let scrollDrag = null;
    scrollThumb.addEventListener('pointerdown', event => {
      event.preventDefault();event.stopPropagation();
      scrollDrag = {y:event.clientY, top:popup.scrollTop};
      scrollThumb.setPointerCapture(event.pointerId);
    });
    scrollThumb.addEventListener('pointermove', event => {
      if (!scrollDrag) return;
      const travel = popup.clientHeight - 20 - scrollThumb.offsetHeight;
      if (travel > 0) popup.scrollTop = scrollDrag.top + (event.clientY - scrollDrag.y) * (popup.scrollHeight - popup.clientHeight) / travel;
    });
    scrollThumb.addEventListener('lostpointercapture', () => {scrollDrag = null;});
    scrollThumb.addEventListener('click', event => event.stopPropagation());

    group.append(disclosure);
    requestAnimationFrame(() => {
      if (!disclosure.isConnected) return;
      if (!inline) {
        disclosure.classList.add('is-measuring-capsule');
        disclosure.style.setProperty('--capsule-closed-width', `${Math.ceil(aggregate.getBoundingClientRect().width)}px`);
        disclosure.classList.remove('is-measuring-capsule');
      }
      disclosure.style.setProperty('--capsule-list-height', `${Math.min(popup.scrollHeight, 264)}px`);
      syncScrollThumb();
      if (mixedExperts) setExpanded(true);
    });
  }

  function startWorkProgress(group,task,paused = () => false) {
    const stepAreaVisible = () => !group.hidden && !!group.querySelector('.background-agent-disclosure.is-open:not(.is-closing)');
    clearInterval(backgroundTaskStepTimer);
    backgroundTaskStepTimer = setInterval(() => {
      if (!group.isConnected) { clearInterval(backgroundTaskStepTimer); return; }
      if (document.hidden || paused() || !stepAreaVisible()) return;
      group.querySelectorAll('.background-agent-progress').forEach((node, index) => {
        const progress = backgroundAgentProgress.get(task);
        const next = Math.min(95, Number(node.dataset.progress) + ([3,5,4,2][index] ?? 2));
        progress.set(node.dataset.progressTitle, next);
        updateBackgroundAgentProgress(node, next);
      });
      group.querySelectorAll('.background-agent-choice-detail[data-steps], .background-current-action[data-steps]').forEach(async (node, rowIndex) => {
        if (node.dataset.animating) return;
        node.dataset.animating = 'true';
        const staggerDelay = [0, 0, 540, 780][rowIndex] ?? 780;
        if (staggerDelay) await new Promise(resolve => setTimeout(resolve, staggerDelay));
        if (!node.isConnected || document.hidden || reducedMotion.matches || !stepAreaVisible()) {
          delete node.dataset.animating;
          return;
        }
        const motion = stepMotion.exit(null, node, false, true);
        if (motion) await motion.finished;
        motion?.cancel();
        if (!node.isConnected) return;
        if (!stepAreaVisible()) { delete node.dataset.animating; return; }
        const steps = JSON.parse(node.dataset.steps);
        const index = (Number(node.dataset.stepIndex) + 1) % steps.length;
        node.dataset.stepIndex = String(index);
        node.textContent = steps[index];
        node.title = steps[index];
        stepMotion.enter(null, node, true);
        delete node.dataset.animating;
      });
    }, 3600);
  }

  function syncBackgroundAgentDemo(open, task) {
    clearInterval(backgroundTaskStepTimer);
    clearTimeout(backgroundAgentTimer);
    document.getElementById('expertWorkGroup')?.remove();
    document.getElementById('backgroundAgentQueue')?.remove();
    document.getElementById('backgroundCountSwitch')?.remove();
    document.getElementById('backgroundWorkGroup')?.remove();
    if (!open || ![backgroundAgentTask, backgroundProcessTask, backgroundMixedTask].includes(task)) return;
    const inline = false; // 回复结尾与正文链接方案已停用，保留渲染实现。
    const textLink = false; // 正文链接方案已停用。
    const process = task === backgroundProcessTask;
    const mixed = task === backgroundMixedTask;
    if (!backgroundAgentStarts.has(task)) backgroundAgentStarts.set(task, Date.now());
    const paint = () => {
      if (activeConversationTask !== task || conversationPage.hidden) return;
      // Background-work examples open after the main reply has handed off the work.
      const handedOff = true;
      const finished = true;
      const workCompleted = backgroundDemoCompleted.has(task);
      // Completion always follows the user's intervening conversation.
      if (workCompleted && !backgroundDemoFollowups.has(task)) backgroundDemoFollowups.set(task, new Date(backgroundDemoCompleted.get(task).getTime() - 60000));
      const followupAt = backgroundDemoFollowups.get(task);
      const demoState = workCompleted ? 'complete' : followupAt ? 'replied' : 'running';
      document.getElementById('backgroundCompletionTurn')?.remove();
      document.getElementById('backgroundFollowupTurn')?.remove();
      const content = conversationThread.querySelector('.assistant-content');
      content.innerHTML = `<div class="stage-thinking" data-global-state="${finished ? 'done' : 'running'}"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong>${finished ? '已完成' : '整理中'}</strong></div></div>
        <article class="md conversation-reply"><p>${mixed ? '本周履约概况已整理完成。3 个子智能体正在交叉核查明细、核对超时时长和评估影响范围，1 个后台进程正在导出文件。你可以继续对话，结果完成后会补充到当前任务。' : process ? (finished ? '本周履约概况已整理完成，完整明细仍在后台导出。你可以继续其他对话，文件生成后会补充到当前任务。' : '我先整理履约概况，并启动完整明细的导出。') : finished ? '本周履约概况已整理完成。明细的交叉核查已交给子智能体在后台继续，你可以继续其他对话，核查结果会在完成后补充。' : '我先整理履约概况，再让子智能体独立核查明细。'}</p></article>
        ${!process && handedOff && !finished ? '<ul class="background-agent-delegation"><li class="stage-delegation-node" data-state="running"><details><summary><img class="subagent-figma-icon" src="assets/subagent-tool-v2-figma.svg" width="16" height="16" alt=""><span class="stage-delegation-title">交叉核查门店履约明细</span><svg class="ic background-agent-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><p>比对订单明细与门店记录，检查缺失时间戳和异常归属。</p></details></li></ul>' : ''}`;
      document.getElementById('backgroundWorkGroup')?.remove();
      const count = mixed ? 4 : backgroundDemoCounts.get(task) || 1;
      const partial = !mixed && !process && backgroundDemoPartial.has(task) && !workCompleted;
      document.getElementById('backgroundCountSwitch')?.remove();
      const controls = document.createElement('div');
      controls.id = 'backgroundCountSwitch';
      controls.className = 'background-count-switch';
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', process ? '后台进程数量' : '子智能体数量');
      for (const value of (mixed ? [] : process ? [1, 3] : [1, 4, 5, 'partial', 50])) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = value === 'partial' ? '5 个 · 1 个已完成' : `${value} 个${process ? '后台进程' : '子智能体'}`;
        button.setAttribute('aria-pressed', String(value === 'partial' ? backgroundDemoPartial.has(task) : !backgroundDemoPartial.has(task) && count === value));
        button.addEventListener('click', () => {
          backgroundDemoCounts.set(task, value === 'partial' ? 5 : value);
          if (value === 'partial') backgroundDemoPartial.add(task);
          else backgroundDemoPartial.delete(task);
          clearTimeout(backgroundAgentTimer);
          paint();
          document.querySelector('#backgroundCountSwitch button[aria-pressed="true"]')?.focus({preventScroll:true});
        });
        controls.append(button);
      }
      for (const [state,label] of [['running','后台进行中'],['replied','新对话已回复'],['complete','完成态']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = state === 'complete' ? 'background-completion-toggle' : 'background-state-toggle';
        button.dataset.backgroundState = state;
        button.textContent = label;
        button.setAttribute('aria-pressed', String(demoState === state));
        button.addEventListener('click', async () => {
          if (controls.dataset.completing) return;
          if (state === 'complete' && !workCompleted && !inline && !textLink) {
            controls.dataset.completing = 'true';
            clearInterval(backgroundTaskStepTimer);
            await finishBackgroundCapsule(document.getElementById('backgroundWorkGroup'));
            if (!controls.isConnected) return;
          }
          setBackgroundDemoState(task, state);
          paint();
          document.querySelector(`#backgroundCountSwitch [data-background-state="${state}"]`)?.focus({preventScroll:true});
          document.getElementById(state === 'complete' ? 'backgroundCompletionTurn' : 'backgroundFollowupTurn')?.scrollIntoView({behavior:reducedMotion.matches ? 'auto' : 'smooth',block:'nearest'});
        });
        controls.append(button);
      }
      document.querySelector('.theme-panel').append(controls);
      if (finished) {
        const group = document.createElement('div');
        group.id = 'backgroundWorkGroup';
        group.className = 'background-work-group' + (inline ? ' background-work-group-inline' : '') + (workCompleted ? ' is-complete' : '');
        group.hidden = textLink || (workCompleted && !inline);
        const items = backgroundItemsForDisplay(task, mixed ? [...backgroundAgentItems.slice(0, 3), backgroundProcessItems[0]] : (process ? backgroundProcessItems : backgroundAgentItems).slice(0, count), (mixed || process) && !inline);
        const visibleCount = items.length;
        const hasDisclosure = visibleCount > 1 || (visibleCount === 1 && !inline);
        if (!visibleCount) group.hidden = true;
        const stoppedProcesses = backgroundDemoTerminated.get(task) || new Set();
        const allStopped = process && !workCompleted && items.every(([title])=>stoppedProcesses.has(title));
        if (allStopped) group.classList.add('is-complete');
        for (const [title, detail] of items) {
        const process = mixed ? backgroundProcessItems.some(item => item[0] === title) : task === backgroundProcessTask;
        const stopped = process && stoppedProcesses.has(title);
        const stateCopy = (stopped ? '已终止' : workCompleted ? '运行完成' : process && !inline && visibleCount === 1 ? '运行中' : '后台运行中') + (process ? '，后台进程不消耗积分' : '');
        const stateMarkup = esc(stateCopy).replace('，后台进程不消耗积分', '<span class="background-credit-note">，后台进程不消耗积分</span>');
        const capsule = document.createElement('button');
        capsule.className = 'background-agent-capsule' + (inline ? ' background-agent-capsule-inline' : '');
        capsule.type = 'button';
        const backgroundIcon = process
          ? '<svg class="background-running-icon background-process-avatar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.96967 7.46967C7.26256 7.17678 7.73744 7.17678 8.03033 7.46967L12.0303 11.4697C12.3232 11.7626 12.3232 12.2374 12.0303 12.5303L8.03033 16.5303C7.73744 16.8232 7.26256 16.8232 6.96967 16.5303C6.67678 16.2374 6.67678 15.7626 6.96967 15.4697L10.4393 12L6.96967 8.53033C6.67678 8.23744 6.67678 7.76256 6.96967 7.46967Z" fill="currentColor" stroke="none"/><path d="M11.5 15.25C11.0858 15.25 10.75 15.5858 10.75 16C10.75 16.4142 11.0858 16.75 11.5 16.75H16.5C16.9142 16.75 17.25 16.4142 17.25 16C17.25 15.5858 16.9142 15.25 16.5 15.25H11.5Z" fill="currentColor" stroke="none"/><path d="M8.367 1.25H15.633C16.7251 1.24999 17.5906 1.24999 18.2883 1.30699C19.0017 1.36527 19.6053 1.48688 20.1565 1.76772C21.0502 2.22312 21.7769 2.94978 22.2323 3.84355C22.5131 4.39472 22.6347 4.99834 22.693 5.71173C22.75 6.40935 22.75 7.27484 22.75 8.36698V15.633C22.75 16.7252 22.75 17.5906 22.693 18.2883C22.6347 19.0017 22.5131 19.6053 22.2323 20.1565C21.7769 21.0502 21.0502 21.7769 20.1565 22.2323C19.6053 22.5131 19.0017 22.6347 18.2883 22.693C17.5906 22.75 16.7252 22.75 15.633 22.75H8.36698C7.27484 22.75 6.40935 22.75 5.71173 22.693C4.99834 22.6347 4.39472 22.5131 3.84355 22.2323C2.94978 21.7769 2.22312 21.0502 1.76772 20.1565C1.48688 19.6053 1.36527 19.0017 1.30699 18.2883C1.24999 17.5906 1.24999 16.7252 1.25 15.633V8.367C1.24999 7.27486 1.24999 6.40935 1.30699 5.71173C1.36527 4.99834 1.48688 4.39472 1.76772 3.84355C2.22312 2.94978 2.94978 2.22312 3.84355 1.76772C4.39472 1.48688 4.99834 1.36527 5.71173 1.30699C6.40935 1.24999 7.27486 1.24999 8.367 1.25ZM5.83388 2.80201C5.21325 2.85271 4.829 2.94909 4.52453 3.10423C3.913 3.41582 3.41582 3.913 3.10423 4.52453C2.94909 4.829 2.85271 5.21325 2.80201 5.83388C2.75058 6.46327 2.75 7.26752 2.75 8.4V15.6C2.75 16.7325 2.75058 17.5367 2.80201 18.1661C2.85271 18.7867 2.94909 19.171 3.10423 19.4755C3.41582 20.087 3.913 20.5842 4.52453 20.8958C4.829 21.0509 5.21325 21.1473 5.83388 21.198C6.46327 21.2494 7.26752 21.25 8.4 21.25H15.6C16.7325 21.25 17.5367 21.2494 18.1661 21.198C18.7867 21.1473 19.171 21.0509 19.4755 20.8958C20.087 20.5842 20.5842 20.087 20.8958 19.4755C21.0509 19.171 21.1473 18.7867 21.198 18.1661C21.2494 17.5367 21.25 16.7325 21.25 15.6V8.4C21.25 7.26752 21.2494 6.46327 21.198 5.83388C21.1473 5.21325 21.0509 4.829 20.8958 4.52453C20.5842 3.913 20.087 3.41582 19.4755 3.10423C19.171 2.94909 18.7867 2.85271 18.1661 2.80201C17.5367 2.75058 16.7325 2.75 15.6 2.75H8.4C7.26752 2.75 6.46327 2.75058 5.83388 2.80201Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/></svg>'
          : `<img class="background-running-icon background-subagent-avatar" src="${demoAgentAvatarSrc(Math.max(0, backgroundAgentItems.findIndex(item => item[0] === title)))}" alt="" aria-hidden="true" width="24" height="24">`;
        const singleAgentAction = !process && visibleCount === 1 && !workCompleted ? '运行中' : '';
        const runningArrow = '<span class="background-running-arrow" aria-hidden="true"><img src="assets/arrow-up-right-figma.svg" alt="" width="24" height="24"></span>';
        capsule.innerHTML = inline
          ? '<span class="background-artifact-icon' + (process ? ' background-process-icon' : '') + '" aria-hidden="true">' + backgroundIcon + '</span><span class="background-artifact-info"><strong class="background-running-label">' + esc(title) + '</strong><small class="background-artifact-state">' + stateCopy + '</small></span>' + runningArrow
          : backgroundIcon + '<span class="background-running-label">' + esc(singleAgentAction ? '1个子智能体' : process && visibleCount === 1 ? '1个后台进程' : title) + (singleAgentAction ? ' <span class="background-current-action">' + esc(singleAgentAction) + '</span>' : ' <span class="' + (!stopped && !workCompleted ? 'background-current-action' : 'background-status-copy') + '">' + stateMarkup + '</span>') + '</span>' + runningArrow;
        capsule.dataset.backgroundKind = process ? 'process' : 'agent';
        capsule.dataset.backgroundTitle = title;
        capsule.dataset.summaryAgent = title;
        capsule.dataset.agentDetail = detail;
        capsule.dataset.agentStatus = stopped ? '已终止' : workCompleted || (partial && title === backgroundAgentItems[1][0]) ? '已完成' : '执行中';
        capsule.classList.toggle('is-terminated',stopped);
        if (process) capsule.addEventListener('background-terminate', () => {
          if (terminateBackgroundDemoProcess(task,title)) paint();
        });
        capsule.addEventListener('click', () => {
          if (!process) return openSubagentConversation(capsule);
          window.openBackgroundProcessWorkspace(capsule);
        });
        capsule.hidden = hasDisclosure;
        group.append(capsule);
        }
        if (hasDisclosure) mountWorkDisclosure(group,task,{kind:process ? 'process' : mixed ? 'mixed' : 'agent',inline,partial,workCompleted,allStopped});
        (inline ? content : conversationPage.querySelector('.conversation-composer-wrap')).append(group);
        if (hasDisclosure && !workCompleted) startWorkProgress(group,task);

        if (inline && !textLink) {
          const comparison = document.createElement('div');
          comparison.className = 'conversation-artifacts is-single background-artifact-comparison';
          comparison.setAttribute('aria-label','常规产物样式对比');
          comparison.innerHTML = renderConversationArtifact('门店履约分析.docx',0).replace('data-artifact-index=', 'data-background-artifact-name="门店履约分析.docx" data-artifact-index=');
          content.append(comparison);
        }

        if (textLink) {
          const paragraph = document.createElement('p');
          paragraph.className = 'background-process-links';
          paragraph.append(allStopped ? '后台进程已终止，你可以查看：' : workCompleted ? '后台进程已完成，你可以查看：' : '导出仍在后台继续，你可以查看：');
          [...group.querySelectorAll('.background-agent-capsule[data-background-kind="process"]')].forEach((source,index) => {
            if (index) paragraph.append('、');
            const link = document.createElement('a');
            link.className = 'background-process-text-link';
            link.href = '#background-process';
            link.innerHTML = '<span>' + esc(source.dataset.backgroundTitle) + '</span><img src="assets/arrow-up-right-figma.svg" width="16" height="16" alt="" aria-hidden="true">';
            link.addEventListener('click', event => {event.preventDefault();source.click();});
            paragraph.append(link);
          });
          paragraph.append('。');
          content.querySelector('.conversation-reply').append(paragraph);
        }



      }
      content.append(content.querySelector('.stage-thinking'));
      if (followupAt) {
        content.querySelector('.stage-thinking')?.remove();
        const followup = document.createElement('div');
        followup.id = 'backgroundFollowupTurn';
        followup.innerHTML = renderBackgroundFollowup(process, followupAt, workCompleted);
        conversationThread.append(followup);
      }
      if (workCompleted) {
        content.querySelector('.stage-thinking')?.remove();
        const turn = document.createElement('div');
        turn.id = 'backgroundCompletionTurn';
        turn.setAttribute('aria-live', 'polite');
        const names = process || count === 1 ? ['门店履约异常明细.xlsx'] : ['门店履约异常明细.xlsx', '门店履约分析.docx'];
        const summary = mixed ? '子智能体交叉核查与后台文件导出均已完成，核查结果和明细文件已补充到当前任务。' : process
          ? (count === 1 ? '门店履约明细已导出，我把文件补充到这里了。' : '3 个后台进程都已完成：明细导出、区域指标汇总和缺失记录检查已完成，结果已整理到文件中。')
          : (count === 1 ? '后台交叉核查已完成，我把核查结果整理好了。' : '4 个子智能体都已完成核查，我已汇总超时时长、影响范围与复核结论。');
        turn.innerHTML = renderConversationTurnTime(backgroundDemoCompleted.get(task)) +
          `<div class="conversation-message assistant-message"><div class="assistant-content">

            <article class="md conversation-reply"><p>${summary}</p><p>${process ? '文件包含各门店、时段的订单量、超时情况与行动跟踪，方便继续查看和跟进。' : '重点关注晚高峰的超时订单与运力匹配；需要人工确认的记录与后续行动已保留在明细中。'}</p></article>
            <div class="conversation-artifacts${names.length === 1 ? ' is-single' : ''}">${renderArtifactCardList(names.map((name, index) => renderConversationArtifact(name, index).replace('data-artifact-index=', `data-background-artifact-name="${esc(name)}" data-artifact-index=`)))}</div>
            <div class="stage-thinking" data-global-state="done"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong>已完成</strong></div></div>
          </div></div>`;
        conversationThread.append(turn);
      }
      renderSummaryContents();

    };
    paint();
  }
  let scheduledPageMode = false;
  function awaitingDemoPrompt(task) {
    return task === conversationTask && !startedConversationDemos.has(task);
  }
  const panelBack = document.getElementById('panelBack');
  const panelForward = document.getElementById('panelForward');
  const panelHistory = [{scheduled:false, task:null}];
  let panelIndex = 0;
  let restoringPanel = false;
  function syncPanelHistory(task) {
    const current = panelHistory[panelIndex];
    if (!restoringPanel && (current.task !== task || current.scheduled !== scheduledPageMode)) {
      panelHistory.splice(panelIndex + 1, Infinity, {scheduled:scheduledPageMode, task});
      panelIndex++;
    }
    panelBack.disabled = panelIndex === 0;
    panelForward.disabled = panelIndex === panelHistory.length - 1;
  }
  function revisitPanel(offset) {
    const entry = panelHistory[panelIndex + offset];
    if (!entry) return;
    panelIndex += offset;
    restoringPanel = true;
    try {
      if (scheduledPageMode !== entry.scheduled) setScheduledPageMode(entry.scheduled);
      setConversationOpen(Boolean(entry.task), entry.task);
    } finally {
      restoringPanel = false;
    }
  }
  panelBack.addEventListener('click', () => revisitPanel(-1));
  panelForward.addEventListener('click', () => revisitPanel(1));
  function setConversationOpen(open, task = activeConversationTask || conversationTask, { keepFilePreview = false } = {}) {
    messageFork?.close();
    if (!open || activeConversationTask !== task) {
      lineMotion.finish();
      if (activeConversationTask === expertTeamTask && teamFlow.phase===2) {
        conversationThread.querySelector('.assistant-content[data-et-phase="2"]')?.removeAttribute('data-et-phase');
      } else if (activeConversationTask === expertTeamTask && teamFlow.phase===3) {
        teamFlow.phase = 4;
        teamFlow.round.complete = true;
      }
    }
    closeSubagentConversation();
    if (open) {
      if (task === scheduledReportTask) {
        scheduledRuns.forEach(run => { if (run.status === 'new') run.status = ''; });
      } else {
        const openedRun = scheduledRuns.find(run => run.task === task);
        if (openedRun?.status === 'new') openedRun.status = '';
      }
    }
    if (open && scheduledRunTasks.has(task)) showScheduledTaskDetails(task);
    closeAccessMenus();
    closeConversationArtifactMenu();
    if (!open) closeConversationTaskMenu();
    if (open && activeConversationTask !== task) {
      const isolateForkDraft = task.dataset.conversationFork === 'true' || activeConversationTask?.dataset.conversationFork === 'true' || forkComposerContexts.has(task) || forkComposerContexts.has(activeConversationTask);
      if (isolateForkDraft && activeConversationTask) forkComposerContexts.set(activeConversationTask, {
        attachments: [...selectedLibraryFiles.get(conversationPrompt)], skills: [...selectedSkills.get(conversationPrompt)],
        connectors: [...selectedConnectors.get(conversationPrompt)], knowledge: [...(conversationPrompt.knowledgeBases || [])], knowledgeMode: conversationPrompt.knowledgeMode,
      });
      if (addMenuPage === 'knowledge') closeAddMenu();
      clearKnowledgeSelection(conversationPrompt);
      conversationThread.classList.toggle('fulfillment-thread', task === conversationTask);
      conversationThread.style.minHeight = '';
      if (activeConversationTask) setGoalMode(conversationPrompt, false);
      if (activeConversationTask) {
        conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
        conversationComposerDrafts.set(activeConversationTask, conversationPrompt.value);
      }
      activeConversationTask = task;
      if (isolateForkDraft) {
        const draft = forkComposerContexts.get(task);
        clearLibraryFileCards(conversationPrompt); clearSkillTags(conversationPrompt);
        selectedLibraryFiles.get(conversationPrompt).push(...(draft?.attachments || []));
        renderLibraryFileCards(conversationPrompt);
        (draft?.skills || []).forEach(name => addSkillTag(conversationPrompt, name));
        selectedConnectors.set(conversationPrompt, new Set(draft?.connectors || [])); renderConnectorTray(conversationPrompt);
        setKnowledgeSelection(conversationPrompt, draft?.knowledgeMode || 'off', draft?.knowledge || []);
      }
      conversationPrompt.value = conversationComposerDrafts.has(task) ? conversationComposerDrafts.get(task) :
        (awaitingDemoPrompt(task) ? conversationExamples.get(task).turns.at(-1).prompt : task === interventionTask ? window.CatPawQueueDemo.draft : '');
      resizeConversationPrompt();
      const example = conversationExamples.get(task);
      if (conversationThreads.has(task)) {
        conversationThread.innerHTML = conversationThreads.get(task);
      } else {
        const allTurns = example.turns || [example];
        const turns = awaitingDemoPrompt(task) ? allTurns.slice(0, -1) : allTurns;
        conversationThread.innerHTML = turns.map((turn, index) => {
          const { prompt, reply, replyHtml, afterReply, isGoal, attachments = [] } = turn;
          const mixedRound = task === expertAgentTask ? teamDemo.mixedReview : task === expertAgentProcessTask ? teamDemo.mixedProcessReview : null;
          const timestamp = initialConversationTime(task, turn, index);
          const date = timestamp ? new Date(timestamp) : mixedRound ? new Date(historyAnchor) : null;
          const hasReplyContent = Boolean(reply || replyHtml || afterReply || turn.scheduledCard);
          const turnArtifactsHtml = turn.files?.length
            ? `<div class="conversation-artifacts${turn.files.length === 1 ? ' is-single' : ''}" aria-label="对话产物">${renderArtifactCardList(turn.files.map(name => renderConversationArtifact(name, example.files.indexOf(name))))}</div>`
            : '';
          return (date ? renderConversationTurnTime(date) : '') +
          renderUserMessage(prompt, attachments.map(name => {
            const folder = FOLDERS.find(entry => entry.id === example.folderId);
            const node = folder?.files.find(file => file.name === name);
            return node ? { node, chain: [folder, node] } : null;
          }).filter(Boolean), isGoal) +
          `<div class="conversation-message assistant-message${mixedRound ? ' et-turn' : ''}"><div class="assistant-content">${replyHtml ? `<article class="md conversation-reply">${replyHtml}</article>` : reply ? `<article class="md conversation-reply">${renderMarkdown(reply)}</article>` : ''}` +
          (turn.scheduledCard ? renderConversationScheduledCard(turn.scheduledCard) : '') +
          (afterReply ? `<article class="md conversation-reply conversation-reply-followup">${renderMarkdown(afterReply)}</article>` : '') +
          (browserTasks.has(task) && index === turns.length - 1 ? browserControlDemo.initial(!reducedMotion.matches) : '') +
          (task === supplierComparisonTask && index === 0 ? supplierDemo.initial() : '') +
          (widgetCases.has(task) && index === 0 ? window.CatPawWidgetCases.renderReply(widgetCases.get(task).id) : '') +
          (task === interventionTask && index === 0 ? queueDemo.initial() : '') +
          (recoveryDemos.has(task) && index === 0 ? recoveryDemos.get(task).initial() : '') +
          (task === conversationTask ? renderEarlierTurnArtifacts(index) : '') +
          turnArtifactsHtml +
          (!(task === conversationTask && hasVersionDemoHistory()) && example.files.length && !turns.some(item => item.files?.length) && index === (task === conversationTask ? allTurns.length - 2 : turns.length - 1) ? '<div class="conversation-artifacts" id="conversationArtifacts" aria-label="对话产物"></div>' : '') +
          (task === conversationTask && startedConversationDemos.has(task) && index === turns.length - 1 ? renderConversationStage() : '') +
          (hasReplyContent ? renderMessageMeta('assistant', date, mixedRound ? mixedWorkPoints(mixedRound) : '') : '') +
          '</div></div>';
        }).join('');
      }
      if (task === conversationTask) {
        const stage = conversationThread.querySelector('.conversation-stage-demo');
        if (stage) {
          stage.classList.remove('is-entering');
          const frameIndex = Number(stage.dataset.stageFrame);
          const planToggle = stage.querySelector('.stage-plan-toggle');
          const planOpen = stage.dataset.planExpanded !== undefined ? stage.dataset.planExpanded === 'true' : planToggle ? planToggle.getAttribute('aria-expanded') === 'true' : frameIndex === 0;
          const thinkingOpen = stage.querySelector('.stage-thinking-toggle')?.getAttribute('aria-expanded') === 'true';
          stage.innerHTML = renderConversationStageBody(frameIndex, planOpen, -1, thinkingOpen);
          if(stage.dataset.acknowledgement&&stage.querySelector('.stage-acknowledgement p'))stage.querySelector('.stage-acknowledgement p').textContent=stage.dataset.acknowledgement;
        }
      }
      refreshConversationTurnTimes();
      if (task.dataset.conversationFork !== 'true') renderConversationArtifacts(task);
      const folder = FOLDERS.find((entry) => entry.id === example.folderId);
      if (folder) selectFolder(folder.id);
    }
    const workspace = rightPanel === 'tools' && !fullscreenConversationActive && openWorkspaces.find(item => item.id === activeWorkspace);
    artifactSelection?.taskChanged(webAnnotationOwner(workspace));
    mainView.classList.toggle('conversation-open', open);
    conversationPage.hidden = !open;
    syncSiteComposer();
    const liveDemo = open && task.dataset.conversationFork !== 'true';
    syncBackgroundAgentDemo(liveDemo, task);
    window.CatPawWidgetCases?.syncControls();
    if (open && task === expertTeamTask && !teamFlow.round) {
      startTeamTurn(teamDemo.prompt, [], []);
    } else {
      paintTeamTurn();
    }
    updateExpertTriggers();
    browserQueues.forEach((queue,key)=>queue.activate(liveDemo && key===task));
    queueDemo.activate(liveDemo && task === interventionTask);
    if (open && task === interventionTask && !new URLSearchParams(location.search).has('strategyScene') && !task.dataset.queueSeeded) {
      task.dataset.queueSeeded = 'true';
      for (const text of ['先只看华东区域，按门店整理问题。', '尚未核实的原因单独标出，并补上需要跟进的材料。']) {
        queueDemo.enqueue({text, rawText:text});
      }
      conversationPrompt.value = '';
      resizeConversationPrompt();
    }
    recoveryDemos.forEach((demo,key)=>demo.activate(liveDemo && task===key));
    browserControlDemo.activate(liveDemo && browserTasks.has(task) ? task : null);
    if(open && browserTasks.has(task) && !summaryPopover.hidden)setSummaryOpen(false);
    if (!open || task !== conversationTask) clearTimeout(stageAutoTimer);
    syncStageDemoControls();
    if (!open && workbenchExpanded) setWorkbenchExpanded(false);
    if (!open && !summaryPopover.hidden) setSummaryOpen(false);
    if (rightPanel === 'scheduled' && (!open || !scheduledRunTasks.has(task))) setRightPanel(null);
    if (content.classList.contains('wb-scheduled-overlay') && (!open || !scheduledRunTasks.has(task))) {
      content.classList.remove('wb-scheduled-overlay');
      syncScheduledPanelToggle();
    }
    updateSummaryArtifactBadge();
    document.querySelectorAll('.sidebar-scroll .task[aria-current]').forEach(item => item.removeAttribute('aria-current'));
    const selectedSidebarTask = open && scheduledRunTasks.has(activeConversationTask) && !createdScheduledTasks.has(activeConversationTask)
      ? scheduledReportTask : open ? activeConversationTask : null;
    selectedSidebarTask?.setAttribute('aria-current', 'page');
    if (scheduledPageMode) document.getElementById('homeNav').removeAttribute('aria-current');
    else document.getElementById('homeNav').setAttribute('aria-current', 'page');
    if (scheduledPageMode) document.getElementById('scheduledPageNav').setAttribute('aria-current', 'page');
    else document.getElementById('scheduledPageNav').removeAttribute('aria-current');
    document.getElementById('scheduledPage').hidden = !scheduledPageMode || open;
    document.querySelectorAll('.scheduled-sidebar-row[aria-current]').forEach(row => row.removeAttribute('aria-current'));
    if (scheduledPageMode && open && scheduledRunTasks.has(task)) {
      const canonicalTask = createdScheduledTasks.has(task) ? task : scheduledReportTask;
      document.querySelectorAll('.scheduled-sidebar-row').forEach(row => {
        if (scheduledPageTasks[Number(row.dataset.scheduledPageIndex)] === canonicalTask) row.setAttribute('aria-current', 'page');
      });
    }
    syncPanelHistory(open ? task : null);
    if (open) {
      updateConversationTaskTitle(task);
      conversationTaskMore.style.display = task.dataset.libraryConversation === 'true' || task.dataset.nocodeSiteId ? 'none' : '';
    }
    if (content.classList.contains('wb-expanded')) renderWorkspaceTabs();
    if (!summaryPopover.hidden || isScheduledPanelOpen()) renderSummaryContents();
    if (open) {
      if (task === conversationTask) scheduleStageAutoAdvance(conversationThread.querySelector('.conversation-stage-demo'));
      if (liveDemo && widgetCases.has(task)) conversationThread.querySelectorAll('[data-wvc-reply]').forEach(root => window.CatPawWidgetCases.playReply(root, renderWidgetStage, {stepMotion}));
      const keepScheduledPanel = scheduledRunTasks.has(task) &&
        (rightPanel === 'scheduled' && !content.classList.contains('wb-expanded') ||
          rightPanel === 'tools' && content.classList.contains('wb-scheduled-overlay'));
      if (keepFilePreview) syncAdaptiveLayout();
      else if (!keepScheduledPanel) setWorkbench(false);
      // Measure the composer after the conversation and its final layout are visible.
      syncComposerTags(conversationPrompt);
      resizeConversationPrompt();
      renderConversationTurnNav();
      requestAnimationFrame(() => {
        conversationScroll.scrollTop = task === conversationTask || browserTasks.has(task) ? conversationScroll.scrollHeight : 0;
        updateConversationTurnNav();
      });
    }
    refreshAnnotationTag();
  }

  const scheduledPage = document.getElementById('scheduledPage');
  const scheduledSidebarPinned = document.getElementById('scheduledSidebarPinned');
  const scheduledSidebarScroll = document.getElementById('scheduledSidebarScroll');
  const scheduledSidebarList = document.getElementById('scheduledSidebarList');
  const scheduledTemplateGrid = document.getElementById('scheduledTemplateGrid');
  let scheduledPageTasks = [];
  const scheduledPageTemplates = [
    { name:'每日工作日报', description:'整理今日的工作日志，生成日报摘要。', prompt:'整理今天的任务、对话和产物，生成一份简洁的工作日报，列出已完成事项、待处理问题和明日计划。', repeat:'工作日', time:'19:00' },
    { name:'每周工作周报', description:'汇总本周进度、成果与下周计划。', prompt:weeklyReportPrompt, repeat:'每周', time:'09:00' },
    { name:'每日日程提醒', description:'汇总今日日程与待办，准时提醒。', prompt:'每天早上汇总今日日程、临近截止的任务和需要提前准备的资料，给出一份简短提醒。', repeat:'每日', time:'08:30' },
    { name:'每周项目进展', description:'回顾项目进度与待确认事项。', prompt:'每周汇总各项目的完成进度、阻塞问题与下一步行动，列出需要我确认的事项。', repeat:'每周', time:'10:00' },
    { name:'月度经营提醒', description:'按月提醒关键经营节点。', prompt:'每月提醒我核对上月经营数据、待完成事项和本月关键节点。', repeat:'每月', time:'09:00' },
    { name:'每周资料整理', description:'整理一周新增资料和产物。', prompt:'每周整理新增资料和工作产物，按项目归档并标出需要复核的内容。', repeat:'每周', time:'17:00' },
  ];
  const scheduledPageMenu = document.createElement('div');
  scheduledPageMenu.className = 'scheduled-page-action-menu';
  scheduledPageMenu.setAttribute('role', 'menu');
  scheduledPageMenu.hidden = true;
  scheduledPageMenu.innerHTML = [
    ['run', '立即运行'], ['edit', '编辑'], ['history', '查看运行记录'], ['pause', '暂停任务'], ['delete', '删除任务'],
  ].map(([action, label]) => `<button type="button" role="menuitem" data-scheduled-page-action="${action}"><img src="assets/scheduled-menu-${action}.svg" alt="" width="16" height="16"><span>${label}</span></button>`).join('');
  document.body.append(scheduledPageMenu);
  let scheduledPageMenuTask = null;

  function scheduledOverviewTasks() {
    const all = [scheduledReportTask, ...document.querySelectorAll('.sidebar-scroll .task[data-task-type="scheduled"]')];
    return [...new Set(all)].filter(task => task.isConnected).sort((a, b) => Number(b.dataset.pinned === 'true') - Number(a.dataset.pinned === 'true'));
  }
  function renderScheduledTemplates() {
    scheduledTemplateGrid.innerHTML = scheduledPageTemplates.map((item, index) =>
      `<button class="scheduled-template-card" type="button" data-scheduled-template="${index}"><span class="scheduled-template-copy"><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small></span></button>`
    ).join('');
  }
  function renderScheduledOverview() {
    scheduledPageTasks = scheduledOverviewTasks();
    const sidebarGroups = [
      { label:'启用中', rows:[] },
      { label:'已暂停', rows:[] },
      { label:'已终止', rows:[] },
    ];
    scheduledPageTasks.forEach((task, index) => {
      const name = task.querySelector('.task-name')?.textContent.trim() || '定时任务';
      const config = createdScheduledTasks.get(task) || legacyScheduledConfig;
      const groupIndex = config.terminated ? 2 : config.paused ? 1 : 0;
      const current = !conversationPage.hidden && scheduledRunTasks.has(activeConversationTask) &&
        (createdScheduledTasks.has(activeConversationTask) ? activeConversationTask : scheduledReportTask) === task;
      const unread = task === scheduledReportTask && scheduledRuns.some(run => run.status === 'new');
      sidebarGroups[groupIndex].rows.push(`<div class="scheduled-sidebar-row" data-scheduled-page-index="${index}"${current ? ' aria-current="page"' : ''}><button type="button" data-scheduled-page-open="${index}" title="${esc(name)}"><span class="scheduled-sidebar-title">${esc(name)}</span><span class="scheduled-sidebar-schedule">${esc(config.schedule || '每日 09:00')}</span></button>${unread ? '<span class="scheduled-sidebar-state"><i class="dot-new" role="img" aria-label="新消息"></i></span>' : ''}<button class="scheduled-sidebar-row-more" type="button" data-scheduled-page-more="${index}" aria-label="${esc(name)}的更多操作"><img src="assets/scheduled-panel-more.svg" alt=""></button></div>`);
    });
    scheduledSidebarList.innerHTML = sidebarGroups.map(group =>
      `<section class="scheduled-sidebar-group" aria-label="${group.label}"><div class="section-label"><span>${group.label}</span></div>${group.rows.join('') || '<p class="scheduled-sidebar-empty">暂无任务</p>'}</section>`
    ).join('');
  }
  function setScheduledPageMode(enabled) {
    scheduledPageMode = enabled;
    win.classList.toggle('scheduled-view', enabled);
    document.querySelector('.sidebar-pinned').hidden = enabled;
    document.querySelector('.sidebar-scroll').hidden = enabled;
    scheduledSidebarPinned.hidden = !enabled;
    scheduledSidebarScroll.hidden = !enabled;
    if (enabled) document.getElementById('scheduledPageNav').setAttribute('aria-current', 'page');
    else document.getElementById('scheduledPageNav').removeAttribute('aria-current');
    if (enabled) {
      renderScheduledOverview();
      setConversationOpen(false);
      setRightPanel(null);
      if (win.classList.contains('collapsed')) setCollapsed(false);
      scheduledSidebarScroll.scrollTop = 0;
    } else {
      scheduledPage.hidden = true;
      document.getElementById('homeNav').setAttribute('aria-current', 'page');
    }
  }
  function openScheduledOverviewTask(index) {
    const task = scheduledPageTasks[index];
    if (!task) return;
    setConversationOpen(true, task === scheduledReportTask ? scheduledRuns[0].task : task);
    renderScheduledOverview();
  }
  function closeScheduledPageMenu() {
    scheduledPageMenu.hidden = true;
    scheduledPageMenuTask = null;
  }
  function openScheduledPageMenu(button, index) {
    const task = scheduledPageTasks[index];
    if (!task) return;
    scheduledPageMenuTask = task;
    const config = createdScheduledTasks.get(task) || legacyScheduledConfig;
    const pauseButton = scheduledPageMenu.querySelector('[data-scheduled-page-action="pause"]');
    pauseButton.querySelector('span').textContent = config.paused ? '启用任务' : '暂停任务';
    pauseButton.querySelector('img').src = config.paused ? 'assets/scheduled-menu-run.svg' : 'assets/scheduled-menu-pause.svg';
    pauseButton.disabled = Boolean(config.terminated);
    scheduledPageMenu.querySelector('[data-scheduled-page-action="run"]').disabled = Boolean(config.paused || config.terminated || config.demoState === 'running');
    scheduledPageMenu.hidden = false;
    const rect = button.getBoundingClientRect();
    placeWindowMenu(scheduledPageMenu, rect.right - scheduledPageMenu.offsetWidth, rect.bottom + 4, rect.top - 4);
    scheduledPageMenu.querySelector('button:not(:disabled)')?.focus();
  }
  [scheduledPage, scheduledSidebarScroll].forEach(area => area.addEventListener('click', event => {
    const more = event.target.closest('[data-scheduled-page-more]');
    if (more) { event.stopPropagation(); openScheduledPageMenu(more, Number(more.dataset.scheduledPageMore)); return; }
    const open = event.target.closest('[data-scheduled-page-open]');
    if (open) openScheduledOverviewTask(Number(open.dataset.scheduledPageOpen));
  }));
  scheduledPageMenu.addEventListener('click', event => {
    const action = event.target.closest('[data-scheduled-page-action]')?.dataset.scheduledPageAction;
    const task = scheduledPageMenuTask;
    if (!action || !task) return;
    closeScheduledPageMenu();
    if (action === 'run') {
      runScheduledTaskNow(task);
    } else if (action === 'history') {
      openScheduledOverviewTask(scheduledPageTasks.indexOf(task));
      setScheduledPanelOpen(true);
      document.getElementById('scheduledRunList').scrollIntoView({ block:'nearest' });
    } else if (action === 'pause') {
      const config = createdScheduledTasks.get(task) || legacyScheduledConfig;
      config.paused = !config.paused;
      if (selectedScheduledTask === task) showScheduledTaskDetails(task);
      renderScheduledOverview();
    } else {
      void runTaskMenuAction(action === 'edit' ? 'edit-scheduled' : action, task).then(renderScheduledOverview);
    }
  });
  document.addEventListener('pointerdown', event => { if (!scheduledPageMenu.contains(event.target) && !event.target.closest('[data-scheduled-page-more]')) closeScheduledPageMenu(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeScheduledPageMenu(); });
  window.addEventListener('scroll', closeScheduledPageMenu, true);
  document.getElementById('scheduledPageNav').addEventListener('click', event => { event.preventDefault(); setScheduledPageMode(true); });
  document.getElementById('scheduledSidebarCreate').addEventListener('click', () => setScheduledEditing(true, 'create'));
  scheduledTemplateGrid.addEventListener('click', event => {
    const button = event.target.closest('[data-scheduled-template]');
    if (!button) return;
    const template = scheduledPageTemplates[Number(button.dataset.scheduledTemplate)];
    setScheduledEditing(true, 'create');
    scheduledEditForm.elements.namedItem('name').value = template.name;
    scheduledEditForm.elements.namedItem('prompt').value = template.prompt;
    scheduledEditForm.elements.namedItem('repeat').value = template.repeat;
    scheduledEditForm.elements.namedItem('time').value = template.time;
    updateScheduledCustomRows();
    updateScheduledFieldCounts();
  });
  renderScheduledTemplates();
  renderScheduledOverview();
  conversationThread.addEventListener('click', event => {
    if (event.target.closest('.et-turn :is(.et-recruited,.slt-record,.slt-history) > summary')) conversationFollowLatest = false;
    const button = event.target.closest('[data-et-path]');
    if (button) {
      if (button.matches('.et-cost-link')) event.preventDefault();
      openSubagentConversation(button);
    }
  });
  conversationThread.addEventListener('click', event => {
    const button = event.target.closest('.stage-agent-open, .slt-dispatch-mention, .slt-member-status-row');
    if (!button) return;
    if (button.matches('.slt-dispatch-mention, .slt-member-status-row')) {
      const agentName = button.dataset.summaryAgent;
      const round = activeConversationTask === expertAgentProcessTask ? teamDemo.mixedProcessReview
        : activeConversationTask === expertAgentTask ? teamDemo.mixedReview
        : teamFlow.round;
      const children = round?.root?.children || [];
      const matchIndex = children.findIndex(node => node.name === agentName || (agentName === '开店选址评估专家' && node.name === '开店选址评估'));
      if (round && matchIndex >= 0) {
        button.dataset.etRound = String(round.id);
        button.dataset.etPath = String(matchIndex);
      }
    }
    openSubagentConversation(button);
  });
  document.getElementById('summaryAgentsMore').addEventListener('click', () => {
    const list = document.getElementById('summaryAgentsList');
    list.dataset.expanded = String(list.dataset.expanded !== 'true');
    renderSummaryAgents();
  });
  document.getElementById('summaryAgentsList').addEventListener('click', event => {
    const button = event.target.closest('[data-summary-agent]');
    if (button) openSubagentConversation(button);
  });
  new MutationObserver(() => renderSummaryAgents()).observe(conversationThread, {
    childList:true, subtree:true, attributes:true, attributeFilter:['data-state','data-paused-at']
  });
  new MutationObserver(() => { if (scheduledPageMode) renderScheduledOverview(); }).observe(looseTasksInner, { childList:true, subtree:true, characterData:true });

const conversationFileMentions = new Set();
const conversationPromptPreview = document.getElementById('conversationPromptPreview');

function syncConversationPromptPreview() {
  if (!conversationFileMentions.size || !conversationPrompt.value.includes('@')) {
    conversationPromptPreview.hidden = true;
    return;
  }
  const mentions = [...conversationFileMentions].sort((a, b) => b.length - a.length);
  const escaped = mentions.map(mention => mention.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = conversationPrompt.value.split(new RegExp(`(?<!\\S)(${escaped.join('|')})(?=\\s|$)`, 'g'));
  conversationPromptPreview.hidden = parts.length === 1;
  if (conversationPromptPreview.hidden) return;
  conversationPromptPreview.replaceChildren(...parts.map((part, index) => {
    if (index % 2 === 0) return document.createTextNode(part);
    const mention = document.createElement('span');
    mention.textContent = part;
    return mention;
  }), document.createTextNode('\u200b'));
  conversationPromptPreview.style.width = `${conversationPrompt.clientWidth}px`;
  conversationPromptPreview.style.height = `${conversationPrompt.clientHeight}px`;
  conversationPromptPreview.scrollTop = conversationPrompt.scrollTop;
}

function resizeConversationPrompt() {
conversationPrompt.style.height = 'auto';
conversationPrompt.style.height = `${Math.min(conversationPrompt.scrollHeight, 130)}px`;
    syncConversationPromptPreview();
    syncInterventionComposer();
}

  function teamIsVisible() {
    return activeConversationTask === expertTeamTask && !conversationPage.hidden;
  }
  function syncExpertProgress(round,phase) {
    const previous = document.getElementById('expertWorkGroup');
    const mixedReview = round === teamDemo.mixedReview || round === teamDemo.mixedProcessReview;
    const running = mixedReview || (phase === 2 && round?.recruit && teamIsVisible());
    if (previous && running && previous.dataset.round === String(round.id)) return;
    if (previous) {
      clearInterval(backgroundTaskStepTimer);
      if (previous.contains(document.activeElement)) conversationPrompt.focus({preventScroll:true});
      previous.remove();
    }
    if (!running) return;
    const group = document.createElement('div');
    group.id = 'expertWorkGroup';
    group.className = 'background-work-group';
    group.dataset.round = round.id;
    round.root.children.forEach((node,index) => {
      if (!mixedReview && node.kind !== (round.team ? 'member' : 'expert')) return;
      const source = document.createElement('button');
      source.type = 'button';
      source.hidden = true;
      source.className = 'background-agent-capsule';
      const agent = node.kind === 'agent';
      const process = node.kind === 'process';
      Object.assign(source.dataset,{backgroundKind:process ? 'process' : agent ? 'agent' : 'expert',summaryAgent:node.name,agentDetail:node.task,agentStatus:'执行中'});
      if (!agent && !process) Object.assign(source.dataset,{etRound:round.id,etPath:index});
      if (process) source.dataset.backgroundTitle = node.name;
      const portrait = agent ? `assets/subagent-soft-geometric/${node.avatar}.svg` : node.portrait || round.recruit?.image;
      const processSvg = '<svg class="background-running-icon background-process-avatar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.96967 7.46967C7.26256 7.17678 7.73744 7.17678 8.03033 7.46967L12.0303 11.4697C12.3232 11.7626 12.3232 12.2374 12.0303 12.5303L8.03033 16.5303C7.73744 16.8232 7.26256 16.8232 6.96967 16.5303C6.67678 16.2374 6.67678 15.7626 6.96967 15.4697L10.4393 12L6.96967 8.53033C6.67678 8.23744 6.67678 7.76256 6.96967 7.46967Z" fill="currentColor" stroke="none"/><path d="M11.5 15.25C11.0858 15.25 10.75 15.5858 10.75 16C10.75 16.4142 11.0858 16.75 11.5 16.75H16.5C16.9142 16.75 17.25 16.4142 17.25 16C17.25 15.5858 16.9142 15.25 16.5 15.25H11.5Z" fill="currentColor" stroke="none"/><path d="M8.367 1.25H15.633C16.7251 1.24999 17.5906 1.24999 18.2883 1.30699C19.0017 1.36527 19.6053 1.48688 20.1565 1.76772C21.0502 2.22312 21.7769 2.94978 22.2323 3.84355C22.5131 4.39472 22.6347 4.99834 22.693 5.71173C22.75 6.40935 22.75 7.27484 22.75 8.36698V15.633C22.75 16.7252 22.75 17.5906 22.693 18.2883C22.6347 19.0017 22.5131 19.6053 22.2323 20.1565C21.7769 21.0502 21.0502 21.7769 20.1565 22.2323C19.6053 22.5131 19.0017 22.6347 18.2883 22.693C17.5906 22.75 16.7252 22.75 15.633 22.75H8.36698C7.27484 22.75 6.40935 22.75 5.71173 22.693C4.99834 22.6347 4.39472 22.5131 3.84355 22.2323C2.94978 21.7769 2.22312 21.0502 1.76772 20.1565C1.48688 19.6053 1.36527 19.0017 1.30699 18.2883C1.24999 17.5906 1.24999 16.7252 1.25 15.633V8.367C1.24999 7.27486 1.24999 6.40935 1.30699 5.71173C1.36527 4.99834 1.48688 4.39472 1.76772 3.84355C2.22312 2.94978 2.94978 2.22312 3.84355 1.76772C4.39472 1.48688 4.99834 1.36527 5.71173 1.30699C6.40935 1.24999 7.27486 1.24999 8.367 1.25ZM5.83388 2.80201C5.21325 2.85271 4.829 2.94909 4.52453 3.10423C3.913 3.41582 3.41582 3.913 3.10423 4.52453C2.94909 4.829 2.85271 5.21325 2.80201 5.83388C2.75058 6.46327 2.75 7.26752 2.75 8.4V15.6C2.75 16.7325 2.75058 17.5367 2.80201 18.1661C2.85271 18.7867 2.94909 19.171 3.10423 19.4755C3.41582 20.087 3.913 20.5842 4.52453 20.8958C4.829 21.0509 5.21325 21.1473 5.83388 21.198C6.46327 21.2494 7.26752 21.25 8.4 21.25H15.6C16.7325 21.25 17.5367 21.2494 18.1661 21.198C18.7867 21.1473 19.171 21.0509 19.4755 20.8958C20.087 20.5842 20.5842 20.087 20.8958 19.4755C21.0509 19.171 21.1473 18.7867 21.198 18.1661C21.2494 17.5367 21.25 16.7325 21.25 15.6V8.4C21.25 7.26752 21.2494 6.46327 21.198 5.83388C21.1473 5.21325 21.0509 4.829 20.8958 4.52453C20.5842 3.913 20.087 3.41582 19.4755 3.10423C19.171 2.94909 18.7867 2.85271 18.1661 2.80201C17.5367 2.75058 16.7325 2.75 15.6 2.75H8.4C7.26752 2.75 6.46327 2.75058 5.83388 2.80201Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/></svg>';
      source.innerHTML = `${process ? processSvg : `<img class="background-running-icon background-subagent-avatar" src="${esc(portrait)}" alt="" width="24" height="24">`}<span class="background-running-label"></span><span class="background-running-arrow" aria-hidden="true"></span>`;
      source.addEventListener('click',()=>process ? window.openBackgroundProcessWorkspace(source) : openSubagentConversation(source));
      group.append(source);
    });
    if (!group.childElementCount) return;
    mountWorkDisclosure(group,round,{kind:round === teamDemo.mixedProcessReview ? 'expert-agent-process' : mixedReview ? 'expert-agent' : 'expert'});
    conversationComposer.closest('.conversation-composer-wrap').append(group);
    startWorkProgress(group,round,()=>!mixedReview && Boolean(teamFlow.pausedAt));
  }
  function teamAnswer(round,phase) {
    if (phase === 1) return '<article class="md conversation-reply"><p>我会先定位三里屯太古里，再分析周边竞争和到访客群。要让商圈选址专家团一起复核吗？</p></article>';
    const soloReview = round.recruit?.kind === 'expert';
    const expert = soloReview && round.root.children[0];
    const tool = round.recruit ? `<details class="stage-tool-call et-recruited"><summary>
      <span class="et-recruitment-icon" aria-hidden="true"><img src="assets/clarification/question-outline.svg" width="17" height="17" alt=""></span><span class="stage-tool-description">已询问用户问题</span><svg class="ic stage-call-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </summary><div class="stage-call-details et-asked-qa" role="group" aria-label="用户回答"><div class="et-asked-card"><div class="et-asked-card-head">共 1 个问题</div><div class="et-asked-card-body"><p class="et-asked-question">选择专家团</p><p class="et-asked-answer">${esc(round.recruit.name)}</p></div></div></div></details>` : '';
    const report = window.CatPawSanlitun;
    let execution;
    if (round.followupTurn) {
      const rows = `<p>我会按竞争强度、客群需求和铺位成本整理实地核验清单。</p>${tool}`;
      execution = phase === 2 ? `<div class="slt-reply slt-log">${rows}</div>` : report.processedHistory(rows);
    } else {
      execution = phase === 2 ? report.liveExecution(tool,soloReview) : report.execution(tool,soloReview);
    }
    const progress = phase === 2 ? `<div class="stage-thinking et-live-status" data-global-state="reading"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong class="stage-global-label">${round.followupTurn ? '正在核对选址数据' : '处理任务中'}</strong><span class="stage-elapsed" aria-label="任务累计用时">0秒</span></div></div>` : '';
    const result = phase < 3 ? '' : round.followupTurn ? `<div class="stage-result"><section class="stage-summary" aria-label="工作总结"><p>${esc(round.result)}</p>${renderStageResultSummary(false,round.summary)}</section></div>` : window.CatPawSanlitun.delivery();
    const meta = phase >= 3 ? renderMessageMeta('assistant',round.at,teamDemo.roundPoints(round,{openAgentDetails:true})) : '';
    return `<div class="et-stage">${execution}${progress}${result}</div>${meta}`;
  }
  async function streamTeamWork(content,round) {
    clearTimeout(teamClock);
    teamFlow.autoDeadline = 0;
    teamFlow.autoRemaining = null;
    const elapsedEl = content.querySelector('.et-live-status .stage-elapsed');
    let elapsedSeconds = 0;
    const elapsedTimer = elapsedEl ? setInterval(() => {
      if (!elapsedEl.isConnected || teamFlow.phase !== 2 || teamFlow.round !== round) { clearInterval(elapsedTimer); return; }
      if (teamFlow.pausedAt) return;
      elapsedSeconds += 1;
      elapsedEl.textContent = formatStageElapsed(elapsedSeconds);
    }, 1000) : null;
    const playback = lineMotion.play(lineMotion.replyItems(content));
    if (teamFlow.pausedAt) lineMotion.pause();
    const finished = await playback;
    if (elapsedTimer) clearInterval(elapsedTimer);
    if (finished && teamIsVisible() && teamFlow.phase===2 && teamFlow.round===round) {
      scheduleTeamSummary(600);
    }
  }
  function paintTeamTurn() {
    const {round,phase} = teamFlow;
    const visible = teamIsVisible();
    const progressRound = conversationPage.hidden ? round : activeConversationTask === expertAgentProcessTask ? teamDemo.mixedProcessReview : activeConversationTask === expertAgentTask ? teamDemo.mixedReview : round;
    syncExpertProgress(progressRound,phase);
    const asking = visible && phase === 1;
    teamRecommendation.hidden = !asking;
    conversationComposer.closest('.conversation-composer-wrap').classList.toggle('et-asking',asking);
    if (phase === 1) expertTeamTask.dataset.state = 'await';
    else delete expertTeamTask.dataset.state;
    expertTeamTask.querySelector('.task-state').innerHTML = phase === 1 ? '<em class="tag-await">待确认</em>' : '';
    if (!visible) return;
    if (asking) {
      teamRecommendation.innerHTML = teamDemo.question();
      updateTeamCountdown();
    }
    if (round) {
      let turn = conversationThread.querySelector(`[data-et-turn="${round.id}"]`);
      if (!turn) {
        turn = document.createElement('div');
        turn.className = 'et-turn';
        turn.dataset.etTurn = round.id;
        turn.innerHTML = renderConversationTurnTime(round.at) + teamFlow.sentHTML + '<div class="conversation-message assistant-message"><div class="assistant-content"></div></div>';
        conversationThread.append(turn);
      }
      if (turn) {
        const body = turn.querySelector('.conversation-message-body');
        body.querySelector('.et-sent-team')?.remove();
        if (phase >= 2 && round.recruit) body.insertAdjacentHTML('afterbegin',`<span class="et-sent-team">${teamDemo.avatar(round.recruit)}${round.recruit.name}</span>`);
        const content = turn.querySelector('.assistant-content');
        // Settling the existing reply preserves focus and expanded records.
        if (phase === 4 && content.dataset.etPhase === '3') content.dataset.etPhase = '4';
        if (content.dataset.etPhase !== String(phase)) {
          lineMotion.finish();
          const disclosure = content.querySelector('.et-recruited');
          const wasOpen = disclosure?.open;
          const focusedRecord = content.contains(document.activeElement) && document.activeElement.closest('details');
          content.innerHTML = teamAnswer(round,phase);
          const nextDisclosure = content.querySelector('.et-recruited');
          if (nextDisclosure && wasOpen) nextDisclosure.open = true;
          if (focusedRecord) {
            const header = content.querySelector('.slt-history > summary') || nextDisclosure?.firstElementChild;
            header?.focus({preventScroll:true});
          }
          content.dataset.etPhase = phase;
          if (!round.followupTurn && phase === 2) streamTeamWork(content,round);
          if (phase === 3) {
            const items = content.querySelectorAll('.slt-body > p, .slt-artifacts, .stage-summary > *, .conversation-message-meta');
            const playback = lineMotion.play(items);
            if (teamFlow.pausedAt) lineMotion.pause();
            playback.then(finished=>{
              if (finished && teamIsVisible() && teamFlow.round===round && teamFlow.phase===3) setTeamPhase(4);
            });
          }
        }
      }
    }
    renderConversationTurnNav();
    syncStageDemoControls();
  }
  function updateTeamCountdown() {
    const label = teamRecommendation.querySelector('[data-et-seconds]');
    if (label) label.textContent = Math.max(0,Math.ceil((teamFlow.deadline-(teamFlow.pausedAt || Date.now()))/1000)) + ' 秒后自动跳过';
  }
  function scheduleTeamSummary(delay) {
    teamFlow.autoDeadline = Date.now() + delay;
    teamFlow.autoRemaining = null;
    teamClock = setTimeout(()=>setTeamPhase(3),delay);
  }
  function setTeamPaused(paused) {
    if (!teamIsVisible() || teamFlow.phase === 4 || paused === Boolean(teamFlow.pausedAt)) return;
    if (paused) {
      teamFlow.pausedAt = Date.now();
      if (teamFlow.autoDeadline) {
        teamFlow.autoRemaining = Math.max(0,teamFlow.autoDeadline-Date.now());
        teamFlow.autoDeadline = 0;
        clearTimeout(teamClock);
      }
      lineMotion.pause();
    } else {
      if (teamFlow.phase === 1) teamFlow.deadline += Date.now()-teamFlow.pausedAt;
      teamFlow.pausedAt = 0;
      if (teamFlow.autoRemaining !== null) scheduleTeamSummary(teamFlow.autoRemaining);
      lineMotion.resume();
    }
    if (teamFlow.phase === 1) updateTeamCountdown();
    syncStageDemoControls();
  }
  function setTeamPhase(phase,useTeam=true) {
    lineMotion.finish();
    clearInterval(teamClock);
    teamFlow.pausedAt = 0;
    teamFlow.autoDeadline = 0;
    teamFlow.autoRemaining = null;
    const {round} = teamFlow;
    teamFlow.phase = phase;
    if (round) round.complete = phase === 4;
    if (phase === 1) {
      teamFlow.picked = false;
      if (teamFlow.priorExpert) expertSelections.set(expertTeamTask,teamFlow.priorExpert);
      else expertSelections.delete(expertTeamTask);
      teamFlow.deadline = Date.now()+20000;
      teamClock = setInterval(()=>{
        if (teamFlow.pausedAt) return;
        if (Date.now() >= teamFlow.deadline) setTeamPhase(2,false);
        else updateTeamCountdown();
      },250);
    }
    if (phase === 2) {
      backgroundAgentProgress.delete(round);
      teamDemo.configureRound(round,useTeam,teamFlow.priorExpert,teamFlow.picked || teamFlow.priorExpert);
      if (round.recruit) expertSelections.set(expertTeamTask,round.recruit.name);
      if (round.followupTurn) scheduleTeamSummary(4500);
    }
    updateExpertTriggers();
    if (phase >= 2) {
      for (const item of openWorkspaces) {
        if (!item.teamKey?.startsWith(round.id + '/')) continue;
        const path = item.teamKey.split('/')[1];
        const node = path.split('.').reduce((parent,index)=>parent?.children?.[index],round.root);
        if (node?.name === item.title) item.pane.innerHTML = teamDemo.panel(round,path,phase === 2,renderMessageMeta);
      }
    }
    paintTeamTurn();
    if (teamIsVisible() && (phase < 3 || conversationFollowLatest)) {
      requestAnimationFrame(()=>{conversationScroll.scrollTop=conversationScroll.scrollHeight;});
    }
  }
  function startTeamTurn(text,attachments,references) {
    const followup = teamDemo.rounds.some(round=>round.complete);
    const round = teamDemo.createRound(text,followup);
    teamFlow.round = round;
    teamFlow.sentHTML = renderUserMessage(text,attachments,false,references);
    teamFlow.priorExpert = expertSelections.get(expertTeamTask);
    teamFlow.picked = false;
    setTeamPhase(teamDemo.findChoice(teamFlow.priorExpert) ? 2 : 1);
  }
  function stepTeamTurn(direction) {
    const phase = teamFlow.phase;
    if (direction < 0) {
      if (phase > 1) setTeamPhase(phase-1,Boolean(teamFlow.round.recruit));
    } else if (phase === 4) setTeamPhase(1);
    else setTeamPhase(phase+1);
  }
  teamRecommendation.addEventListener('click',event=>{
    if (teamFlow.phase !== 1) return;
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-et-pick')) {
      teamFlow.picked = button.dataset.etPick;
      setTeamPhase(2);
    } else if (button.matches('[data-et-skip],[data-et-close]')) {
      setTeamPhase(2,false);
    } else {
      return;
    }
    if (event.detail === 0 || button.hasAttribute('data-et-close')) {
      conversationPrompt.focus({preventScroll:true});
    }
  });

function beginConversationTurn(message) {
  const text = typeof message === 'string' ? message : message.text;
  const attachments = typeof message === 'string' ? [] : message.attachments || [];
  const references = typeof message === 'string' ? [] : message.references || [];
  const annotationCount = references.filter(isChatAnnotation).length;
  if (!annotationCount && activeConversationTask === expertTeamTask && /三里屯|商圈|客群|选址|核验|竞品|租金|实地/.test(text)) {
    if (teamFlow.phase === 2 || teamFlow.phase === 3) setTeamPhase(4);
    startTeamTurn(text,attachments,references);
    return;
  }
  if (!annotationCount && activeConversationTask === supplierComparisonTask) {
    conversationThread.insertAdjacentHTML('beforeend', renderConversationTurnTime(new Date()) + renderUserMessage(text, attachments, false, references) +
      `<div class="conversation-message assistant-message"><div class="assistant-content">${supplierDemo.replyToText(text)}${renderMessageMeta('assistant')}</div></div>`);
    conversationThreads.set(supplierComparisonTask, conversationThread.innerHTML);
    moveConversationProgressToLatestTurn();
    renderConversationTurnNav();
    requestAnimationFrame(() => { conversationScroll.scrollTop = conversationScroll.scrollHeight; });
    return;
  }
  const receipt = annotationCount
    ? (annotationCount === 1 ? '收到，我会按截图里标出的位置调整。' : `收到这 ${annotationCount} 条批注了，我会对照截图逐处调整。`)
    : references.length
    ? `已收到针对「${references.map(ref => `${ref.fileName} · ${ref.label}`).join('」、「')}」的修改意见。当前为交互演示，尚未连接生成服务，产物内容没有改变。`
    : '已记录消息。当前原型未连接生成服务，文件内容没有更新；可继续查看原产物或补充要求。';
  conversationThread.insertAdjacentHTML('beforeend',
    renderConversationTurnTime(new Date()) + renderUserMessage(annotationCount ? message.rawText ?? text : text, attachments, false, references) +
    `<div class="conversation-message assistant-message"><div class="assistant-content"><p class="${annotationCount ? 'conversation-reply' : 'conversation-prototype-receipt'}">${esc(receipt)}</p>${renderMessageMeta('assistant')}</div></div>`);
  moveConversationProgressToLatestTurn();
  renderConversationTurnNav();
  requestAnimationFrame(() => { conversationScroll.scrollTop = conversationScroll.scrollHeight; });
}

  const positionedSupplierReplies = new WeakSet();
  window.CatPawWidgetCases.connectConversation({
    submitInvestigation(items, card) {
      if (widgetCases.get(activeConversationTask)?.id !== 'diagnose' || !conversationThread.contains(card)) return false;
      const text = '请根据刚才的履约分析，生成以下核查清单：\n' + items.map((item, index) => `${index + 1}. ${item}`).join('\n');
      conversationThread.insertAdjacentHTML('beforeend',
        renderConversationTurnTime(new Date()) + renderUserMessage(text, []) +
        `<div class="conversation-message assistant-message"><div class="assistant-content">${window.CatPawWidgetCases.renderInvestigationReply(items)}${renderMessageMeta('assistant')}</div></div>`);
      const root = Array.from(conversationThread.querySelectorAll('[data-wvc-reply]')).at(-1);
      window.CatPawWidgetCases.playReply(root, renderWidgetStage, {stepMotion});
      conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
      moveConversationProgressToLatestTurn();
      renderConversationTurnNav();
      requestAnimationFrame(() => { conversationScroll.scrollTop = conversationScroll.scrollHeight; });
      return true;
    },
    replyChanged(root) {
      if (widgetCases.has(activeConversationTask) && conversationThread.contains(root)) {
        conversationThreads.set(activeConversationTask, conversationThread.innerHTML);
        if (root.dataset.wvcReply === 'compare') {
          if (root.dataset.wvcPhase !== '3') positionedSupplierReplies.delete(root);
          else if (!positionedSupplierReplies.has(root)) {
            positionedSupplierReplies.add(root);
            requestAnimationFrame(async () => {
              await Promise.allSettled(root.getAnimations({subtree:true})
                .filter(animation => animation.effect?.getTiming().iterations !== Infinity)
                .map(animation => animation.finished));
              if (!root.isConnected || conversationPage.hidden || widgetCases.get(activeConversationTask)?.id !== 'compare') return;
              const widget = root.querySelector('[data-wvc-case="compare"]');
              if (!widget) return;
              const distance = Math.min(80, widget.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top - 24);
              if (distance > 0) conversationScroll.scrollTo({top:conversationScroll.scrollTop + distance,behavior:reducedMotion.matches?'instant':'smooth'});
            });
          }
        }
      }
    }
  });

  function sendConversationMessage() {
  const text = conversationPrompt.value.trim();
  const files = selectedLibraryFiles.get(conversationPrompt);
    const references = [...(artifactSelection?.entries() || [])];
    if (!text && !files.length && !selectedSkills.get(conversationPrompt).length && !conversationPrompt.knowledgeBases?.length && !references.length) return;
  if (!conversationGoalTag.hidden) {
    if (!text) return;
    updateGoal(conversationPrompt, text);
    conversationThread.insertAdjacentHTML('beforeend',
      renderConversationTurnTime(new Date()) + renderUserMessage(text, [], true) +
      `<div class="conversation-message assistant-message"><div class="assistant-content"><p>目标已设置，后续对话将以此为约束。</p>${renderMessageMeta('assistant')}</div></div>`);
    moveConversationProgressToLatestTurn();
    setGoalMode(conversationPrompt, false);
    renderConversationTurnNav();
    requestAnimationFrame(() => { conversationScroll.scrollTop = conversationScroll.scrollHeight; });
    conversationPrompt.value = '';
    clearKnowledgeSelection(conversationPrompt);
    resizeConversationPrompt();
    return;
  }
    const message = {
      text: [text, ...(conversationPrompt.knowledgeBases || []).map(name => `知识库:${name}`), ...selectedSkills.get(conversationPrompt).map(name => `skill:${name}`), ...[...selectedConnectors.get(conversationPrompt)].map(name => `MCP:${name}`)].filter(Boolean).join(' '),
      rawText:text,knowledge:[...(conversationPrompt.knowledgeBases || [])],knowledgeMode:conversationPrompt.knowledgeMode,skills:[...selectedSkills.get(conversationPrompt)],connectors:[...selectedConnectors.get(conversationPrompt)],
      attachments: [...files],
      references,
    };
    deliverConversationMessage(message);
    conversationPrompt.value = '';
    artifactSelection?.clear();
    clearSkillTags(conversationPrompt);
    clearLibraryFileCards(conversationPrompt);
    resizeConversationPrompt();
  }

  function isChatAnnotation(ref) {
    return ref.kind === 'site-region' || ref.kind === 'html-region' || ref.kind === 'html-title' || Boolean(ref.pptAnnotation);
  }

  function deliverConversationMessage(message) {
    if (activeConversationTask?.dataset?.conversationFork === 'true') {
      beginConversationTurn(message);
    } else if (message.references?.some(isChatAnnotation)) {
      beginConversationTurn(message);
    } else if (activeConversationTask === conversationTask && resumeConversationStageWithMessage(message)) {
      showConversationFeedback('已按补充要求继续');
    } else if (activeConversationTask === interventionTask && queueDemo.resume(message)) {
      showConversationFeedback('已按补充要求继续');
    } else if (activeConversationTask === interventionTask && queueDemo.enqueue(message)) {
      showConversationFeedback('已加入待发送队列');
    } else if (browserTasks.has(activeConversationTask) && browserControlDemo.acceptsQueuedMessages && browserQueues.get(activeConversationTask).enqueue(message)) {
      showConversationFeedback('已加入待发送队列');
    } else if (awaitingDemoPrompt(activeConversationTask)) {
      startedConversationDemos.add(activeConversationTask);
      conversationThread.insertAdjacentHTML('beforeend',
        renderConversationTurnTime(new Date()) + renderUserMessage(message.text, message.attachments, false, message.references) +
        `<div class="conversation-message assistant-message"><div class="assistant-content">${renderConversationStage(!reducedMotion.matches)}</div></div>`);
      renderConversationTurnNav();
      syncStageDemoControls();
      if (reducedMotion.matches) scheduleStageAutoAdvance(conversationThread.querySelector('.conversation-stage-demo'));
      requestAnimationFrame(() => {
        const sentMessage = Array.from(conversationThread.querySelectorAll('.user-message')).at(-1);
        if (!sentMessage) return;
        conversationScroll.scrollTop += sentMessage.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top - 12;
        lastConversationScrollTop = conversationScroll.scrollTop;
        conversationFollowLatest = true;
      });
    } else {
      beginConversationTurn(message);
    }
  }

  conversationExamples.forEach((example, task) => {
    task.addEventListener('click', (e) => {
      if (e.target.closest('.row-acts, .row-act')) return;
      e.preventDefault();
      if (task === conversationTask && versionPreviewActive) {
        versionPreviewActive = false;
        clearTimeout(stageAutoTimer);
        clearTimeout(stageAdvanceTimer);
        clearInterval(stageClockTimer);
        stageClockTimer = null;
        if (stageResultHistory.length) stageResultNode().preview.sheets = stageResultHistory[0];
        stageResultHistory.length = 0;
        startedConversationDemos.delete(task);
        conversationThreads.delete(task);
        conversationComposerDrafts.delete(task);
        if (activeConversationTask === task) activeConversationTask = null;
      }
      setConversationOpen(true, task);
    });
  });
  function returnHome(event) {
    event.preventDefault();
    if (siteComposer?.item) setWorkbench(false);
    setScheduledPageMode(false);
    setConversationOpen(false);
  }
  document.getElementById('homeNav').addEventListener('click', returnHome);
  document.getElementById('railBrand').addEventListener('click', returnHome);
  document.getElementById('railTasksNav').addEventListener('click', (event) => {
    event.preventDefault();
    if (scheduledPageMode) {
      setScheduledPageMode(false);
      setConversationOpen(false);
    }
    if (win.classList.contains('collapsed')) setCollapsed(false);
    document.querySelector('.sidebar-scroll').scrollTop = 0;
  });
  newTaskNav.addEventListener('click', (e) => {
    e.preventDefault();
    if (siteComposer?.item) setWorkbench(false);
    if (addMenuPage === 'knowledge') closeAddMenu();
    clearKnowledgeSelection(prompt);
    clearKnowledgeSelection(conversationPrompt);
    refreshSendState();
    setScheduledPageMode(false);
    setConversationOpen(false);
    requestAnimationFrame(() => prompt.focus());
  });
  conversationPrompt.addEventListener('input', resizeConversationPrompt);
  conversationPrompt.addEventListener('compositionstart', () => conversationPrompt.classList.add('is-composing'));
  conversationPrompt.addEventListener('compositionend', () => conversationPrompt.classList.remove('is-composing'));
  new ResizeObserver(syncConversationPromptPreview).observe(conversationPrompt);
  conversationPrompt.addEventListener('scroll', () => {
    conversationPromptPreview.scrollTop = conversationPrompt.scrollTop;
  });
  conversationPrompt.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    sendConversationMessage();
  });
  conversationSend.addEventListener('click', handleConversationComposerAction);
  let stopArtifactScrollAnchor = null;
  function anchorConversationToArtifact(button) {
    stopArtifactScrollAnchor?.();
    const top = button.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top;
    const previousOverflowAnchor = conversationScroll.style.overflowAnchor;
    conversationScroll.style.overflowAnchor = 'none';
    let frame;
    let active = true;
    const keepPosition = () => {
      if (!active) return;
      if (!button.isConnected) { stop(); return; }
      const currentTop = button.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top;
      conversationScroll.scrollTop += currentTop - top;
      updateConversationTurnNav();
      frame = requestAnimationFrame(keepPosition);
    };
    const stop = () => {
      active = false;
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      content.removeEventListener('transitionend', onTransitionEnd);
      conversationScroll.removeEventListener('wheel', stop);
      conversationScroll.removeEventListener('touchstart', stop);
      conversationScroll.style.overflowAnchor = previousOverflowAnchor;
      if (stopArtifactScrollAnchor === stop) stopArtifactScrollAnchor = null;
    };
    const onTransitionEnd = (event) => {
      if (event.target === content && event.propertyName === 'grid-template-columns') stop();
    };
    const timeout = setTimeout(stop, 500);
    content.addEventListener('transitionend', onTransitionEnd);
    conversationScroll.addEventListener('wheel', stop, { passive: true });
    conversationScroll.addEventListener('touchstart', stop, { passive: true });
    stopArtifactScrollAnchor = stop;
    frame = requestAnimationFrame(keepPosition);
  }
  conversationThread.addEventListener('click', (event) => {
    const trigger = event.target.closest('.conversation-subagent-toggle');
    if (!trigger || !conversationThread.contains(trigger)) return;
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', String(expanded));
    const items = trigger.nextElementSibling;
    items.inert = !expanded;
    items.setAttribute('aria-hidden', String(!expanded));
  });
  conversationThread.addEventListener('click', (event) => {
    const button = event.target.closest('[data-subagent-index]');
    if (!button || activeConversationTask !== conversationTask) return;
    const agent = conversationSubagents[Number(button.dataset.subagentIndex)];
    if (!agent) return;
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    const detail = button.nextElementSibling;
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', `${agent.work}，${agent.state === 'done' ? '已完成' : '进行中'}，${expanded ? '收起' : '展开'}详情`);
    detail.hidden = !expanded;
    detail.inert = !expanded;
    detail.setAttribute('aria-hidden', String(!expanded));
  });
  conversationThread.addEventListener('click', (event) => {
    const trigger = event.target.closest('.conversation-activity-thinking');
    if (!trigger || !conversationThread.contains(trigger)) return;
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', String(expanded));
    const details = trigger.nextElementSibling;
    details.inert = !expanded;
    details.setAttribute('aria-hidden', String(!expanded));
  });
  conversationThread.addEventListener('click', (event) => {
    const openScheduled = event.target.closest('[data-open-scheduled-card]');
    if (openScheduled && conversationThread.contains(openScheduled)) {
      const targetTask = scheduledCardTasksByKey.get(openScheduled.dataset.openScheduledCard);
      if (targetTask) {
        selectedScheduledTask = targetTask;
        showScheduledTaskDetails(targetTask);
        setScheduledEditing(true, 'edit');
      }
      return;
    }
    const openChatFile = event.target.closest('[data-open-chat-file]');
    if (openChatFile && conversationThread.contains(openChatFile)) {
      const example = conversationExamples.get(activeConversationTask);
      const folder = FOLDERS.find((entry) => entry.id === example?.folderId);
      const node = folder?.files.find((file) => file.name === openChatFile.dataset.openChatFile);
      if (node) openArtifactPreview(node, [folder, node], { fromConversation: true });
      return;
    }
    const button = event.target.closest('[data-read-file]');
    if (!button || (activeConversationTask !== conversationTask && activeConversationTask?.dataset.conversationFork !== 'true')) return;
    const example = conversationExamples.get(activeConversationTask);
    const folder = FOLDERS.find((entry) => entry.id === example.folderId);
    const node = folder?.files.find((file) => file.name === button.dataset.readFile);
    if (node) {
      anchorConversationToArtifact(button);
      openArtifactPreview(node, [folder, node], { fromConversation: true });
    }
  });
  const conversationArtifactMenu = document.createElement('div');
  conversationArtifactMenu.id = 'conversationArtifactMenu';
  conversationArtifactMenu.className = 'row-menu conversation-artifact-menu';
  conversationArtifactMenu.setAttribute('role', 'menu');
  conversationArtifactMenu.hidden = true;
  document.body.appendChild(conversationArtifactMenu);
  let artifactMenuTrigger = null;
  let artifactMenuTarget = null;

  function conversationArtifactTarget(card) {
    const inherited = messageFork?.artifactTarget(card);
    if (inherited) return { ...inherited, card };
    const example = conversationExamples.get(activeConversationTask);
    const folder = FOLDERS.find((entry) => entry.id === example?.folderId);
    const name = card.dataset.backgroundArtifactName || example?.files[Number(card.dataset.artifactIndex)];
    const node = example?.fileNodes?.[Number(card.dataset.artifactIndex)]
      || folder?.files.find((file) => file.name === name)
      || (name ? { name, kind: 'file' } : null);
    return node ? { node, chain: folder ? [folder, node] : [node], card } : null;
  }

  function closeConversationArtifactMenu(restoreFocus = false) {
    if (conversationArtifactMenu.hidden) return;
    conversationArtifactMenu.hidden = true;
    conversationArtifactMenu.classList.remove('open');
    artifactMenuTrigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus && artifactMenuTrigger?.isConnected) artifactMenuTrigger.focus();
    artifactMenuTrigger = null;
    artifactMenuTarget = null;
  }

  function renderConversationArtifactMenu() {
    const node = artifactMenuTarget.node;
    const config = openWithConfig(node);
    const apps = [[config.primary, config.label], ...config.apps];
    conversationArtifactMenu.setAttribute('aria-label', `「${node.name}」的文件操作`);
    conversationArtifactMenu.innerHTML =
      `<button class="row-menu-item" type="button" role="menuitem" data-artifact-action="open"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true">${FILE_ACTION_ICONS.reveal}</svg><span>打开文件夹</span></button>` +
      `<div class="conversation-artifact-menu-heading" role="presentation" data-divider>打开方式</div>` +
      apps.map(([icon, label]) =>
        `<button class="row-menu-item" type="button" role="menuitem" data-artifact-app="${esc(label)}"><span class="conversation-artifact-app-icon">${OPEN_WITH_ICONS[icon]}</span><span>${esc(label)}</span></button>`
      ).join('') +
      `<button class="row-menu-item" type="button" role="menuitem" data-artifact-action="chat" data-divider><svg viewBox="0 0 24 24" class="ic" aria-hidden="true">${FILE_ACTION_ICONS.chat}</svg><span>添加到对话</span></button>`;
  }

  function positionConversationArtifactMenu() {
    const rect = artifactMenuTrigger.getBoundingClientRect();
    conversationArtifactMenu.style.visibility = 'hidden';
    conversationArtifactMenu.style.transform = 'none';
    const bounds = menuBounds();
    const left = rect.right - conversationArtifactMenu.offsetWidth < bounds.left ? rect.left : rect.right - conversationArtifactMenu.offsetWidth;
    placeWindowMenu(conversationArtifactMenu, left, rect.bottom + 4, rect.top - 4);
    conversationArtifactMenu.style.transform = '';
    conversationArtifactMenu.style.visibility = '';
  }

  function downloadConversationArtifact(node) {
    const blob = conversationArtifactBlob(node);
    if (!blob) {
      showFileDetails('下载文件', `<p>「${esc(node.name)}」目前只有演示预览，没有可下载的原始文件，未开始下载。</p>`);
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = node.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  conversationThread.addEventListener('click', (event) => {
    const more = event.target.closest('.conversation-artifact-more');
    if (more && conversationThread.contains(more)) {
      event.stopPropagation();
      if (artifactMenuTrigger === more && !conversationArtifactMenu.hidden) { closeConversationArtifactMenu(); return; }
      closeConversationArtifactMenu();
      const target = conversationArtifactTarget(more.closest('.conversation-artifact'));
      if (!target) return;
      closeRowMenu();
      closeTreeContextMenu();
      closeConversationTaskMenu();
      artifactMenuTrigger = more;
      artifactMenuTarget = target;
      renderConversationArtifactMenu();
      conversationArtifactMenu.hidden = false;
      more.setAttribute('aria-expanded', 'true');
      positionConversationArtifactMenu();
      requestAnimationFrame(() => conversationArtifactMenu.classList.add('open'));
      conversationArtifactMenu.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });
      return;
    }
    const quickAction = event.target.closest('[data-artifact-quick-action]');
    if (quickAction && conversationThread.contains(quickAction)) {
      closeConversationArtifactMenu();
      const target = conversationArtifactTarget(quickAction.closest('.conversation-artifact'));
      if (target) artifactQuickActions[quickAction.dataset.artifactQuickAction]?.run(target.node);
      return;
    }
    const download = event.target.closest('[data-artifact-download]');
    if (download) {
      const target = conversationArtifactTarget(download.closest('.conversation-artifact'));
      if (target) downloadConversationArtifact(target.node);
      return;
    }
    const button = event.target.closest('[data-artifact-open]');
    if (!button || !activeConversationTask) return;
    const target = conversationArtifactTarget(button.closest('.conversation-artifact'));
    if (target) {
      closeConversationArtifactMenu();
      anchorConversationToArtifact(target.card);
      const version = Number(target.card.querySelector('[data-artifact-version]')?.dataset.artifactVersion);
      if (hasVersionDemoHistory() && target.node === stageResultNode() && version && version < stageArtifactVersion()) {
        if (!artifactVersionPreviewNodes.has(version)) {
          const record = artifactVersionRecords().find(entry => entry.version === version);
          if (record) artifactVersionPreviewNodes.set(version, {...target.node,artifactVersion:version,preview:{...target.node.preview,sheets:structuredClone(record.sheets)}});
        }
        const node = artifactVersionPreviewNodes.get(version);
        if (node) {openArtifactPreview(node,[...target.chain.slice(0,-1),node],{fromConversation:true});return;}
      }
      openArtifactPreview(target.node, target.chain, { fromConversation: true });
    }
  });

  conversationArtifactMenu.addEventListener('click', (event) => {
    const item = event.target.closest('[data-artifact-action], [data-artifact-app]');
    if (!item || !artifactMenuTarget) return;
    const action = item.dataset.artifactAction;
    const { node, chain, card } = artifactMenuTarget;
    closeConversationArtifactMenu();
    if (item.dataset.artifactApp) showFileDetails('打开文件', `<p>将使用 ${esc(item.dataset.artifactApp)} 打开「${esc(node.name)}」。</p><p>当前是交互原型，尚未连接本地应用，未实际打开文件。</p>`);
    else if (action === 'open') { anchorConversationToArtifact(card); openArtifactPreview(node, chain, { fromConversation: true }); }
    else if (action === 'chat') appendFileToConversation(node);
    else artifactQuickActions[action]?.run(node);
  });
  conversationArtifactMenu.addEventListener('keydown', (event) => {
    const items = Array.from(conversationArtifactMenu.querySelectorAll('[role="menuitem"]'));
    const index = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (!conversationArtifactMenu.contains(event.target) && !event.target.closest('.conversation-artifact-more')) closeConversationArtifactMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeConversationArtifactMenu(true);
  });
  window.addEventListener('resize', () => closeConversationArtifactMenu());
  window.addEventListener('scroll', () => closeConversationArtifactMenu(), true);

  /* ---------- 5.6 浏览器工作区 ---------- */
  function navigate(input) {
    const q = input.trim();
    if (!q) return;
    const isUrl = /^(https?:\/\/|[\w-]+\.[a-z]{2,})/i.test(q);
    const title = isUrl ? q.replace(/^https?:\/\//, '').split('/')[0] : q;
    urlInput.value = isUrl ? q : `搜索：${q}`;
    const item = openWorkspaces.find((workspace) => workspace.id === activeWorkspace && workspace.kind === 'browser');
    if (item) {
      item.title = title;
      item.url = urlInput.value;
      const tabTitle = workspaceTabs.querySelector(`[data-workspace-tab="${item.id}"] .workspace-tab-title`);
      if (tabTitle) tabTitle.textContent = title;
    }
    console.log('[CatPaw] 浏览器', isUrl ? '打开' : '搜索', '：', q);
  }

  urlInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || urlInput.readOnly) return;
    navigate(urlInput.value);
  });

  const SITES = { Google: 'https://www.google.com', GitHub: 'https://github.com', 学城: 'https://km.sankuai.com' };
  workbench.querySelectorAll('.wb-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const url = SITES[chip.textContent.trim()];
      if (url) navigate(url);
    });
  });

  // ⌘/Ctrl + T 与加号里的「浏览器」保持同一语义。
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 't') {
      if (rightPanel !== 'tools') return;
      e.preventDefault();
      createWorkspace('browser');
      urlInput.value = '';
    }
  });

  setWorkbench(false);


  /* ---------- 输入框添加信息：首页与对话页共用一个分级菜单 ---------- */
  const addMenu = document.createElement('div');
  addMenu.className = 'composer-add-menu';
  addMenu.id = 'composerAddMenu';
  addMenu.setAttribute('role', 'menu');
  addMenu.setAttribute('aria-label', '添加信息');
  addMenu.hidden = true;
  document.body.appendChild(addMenu);
  const addSubmenu = document.createElement('div');
  addSubmenu.className = 'composer-add-menu composer-add-submenu';
  addSubmenu.id = 'composerAddSubmenu';
  addSubmenu.setAttribute('role', 'menu');
  addSubmenu.setAttribute('aria-label', '添加信息子菜单');
  addSubmenu.hidden = true;
  document.body.appendChild(addSubmenu);
  let knowledgeScrollTimer;
  addSubmenu.addEventListener('scroll', event => {
    const list = event.target;
    if (!list.matches('.composer-knowledge-options')) return;
    list.classList.add('is-scrolling');
    clearTimeout(knowledgeScrollTimer);
    knowledgeScrollTimer = setTimeout(() => list.classList.remove('is-scrolling'), 650);
  }, { capture:true, passive:true });
  const addFileInput = document.createElement('input');
  addFileInput.type = 'file';
  addFileInput.multiple = true;
  addFileInput.hidden = true;
  document.body.appendChild(addFileInput);
  const attachedLocalFiles = new WeakMap();
  const libraryFileCards = new Map([
    [prompt, document.getElementById('homeFileCards')],
    [conversationPrompt, document.getElementById('conversationFileCards')],
  ]);
  const selectedLibraryFiles = new Map([...libraryFileCards.keys()].map(input => [input, []]));
  const addTriggers = Array.from(document.querySelectorAll('.composer-add-trigger'));
  const quickAddButtons = Array.from(document.querySelectorAll('.composer-quick-add-trigger'));
  const quickAddOverflowTriggers = Array.from(document.querySelectorAll('.composer-quick-add-overflow-trigger'));
  const quickAddOverflowMenu = document.createElement('div');
  quickAddOverflowMenu.id = 'conversationQuickAddOverflowMenu';
  quickAddOverflowMenu.className = 'compact-action-menu composer-quick-add-overflow-menu';
  quickAddOverflowMenu.setAttribute('role', 'menu');
  quickAddOverflowMenu.setAttribute('aria-label', '选择对话能力');
  quickAddOverflowMenu.hidden = true;
  document.body.appendChild(quickAddOverflowMenu);
  let activeQuickAddOverflowTrigger = null;
  let directAddTrigger = null;
  let addMenuPage = 'root';
  let addSubmenuTimer;
  const addLabels = { skill: '技能', expert: '专家', knowledge: '知识库', mcp: 'MCP' };
  // 原型没有实际广场接口：专家和 MCP 预置已添加示例，新增项保留在当前会话状态中。
  const installedAddItems = {
    knowledge: ['产品知识库', '项目知识库', '团队知识库', '门店运营知识库', '客户服务知识库', '数据分析知识库', '技术研发知识库', '培训与入职知识库'],
    skill: [],
    expert: ['数据分析师', '前端工程师', ...teamDemo.choices.map(choice=>choice.name), '数据开发', '产品顾问'],
    mcp: ['日历连接器', '文件系统连接器', '浏览器连接器'],
  };
  const legacySkillNames = {
    '数据分析': 'data-analysis', '文档写作': 'docx', '文档总结': 'document-summary',
    '网页制作': 'website-development', 'PPT 制作': 'pptx', 'App 设计与开发': 'app-development',
    '代码开发': 'code-development', '视觉设计': 'visual-design', '产品分析': 'product-analysis',
    'Docx': 'docx', 'PDF': 'pdf', 'skill creator': 'skill-creator',
  };
  function normalizeSkillName(name) {
    const clean = String(name || '').trim().replace(/^(?:@技能:|@?skill:)/i, '');
    return legacySkillNames[clean] || clean;
  }
  const skillDisplayNames = {
    'data-analysis': '数据分析', docx: '文档写作', 'document-summary': '文档总结',
    'website-development': '网页制作', pptx: '制作 PPT', 'app-development': 'App 设计与开发',
    'code-development': '代码开发', 'visual-design': '视觉设计',
    'product-analysis': '产品分析', pdf: 'PDF 处理', 'skill-creator': '创建技能',
  };
  const skillTagContainers = new Map([
    [prompt, document.getElementById('homeSkillTags')],
    [conversationPrompt, document.getElementById('conversationSkillTags')],
  ]);
  const selectedSkills = new Map([...skillTagContainers.keys()].map(input => [input, []]));
  const knowledgeTagContainers = new Map([
    [prompt, document.getElementById('homeKnowledgeTags')],
    [conversationPrompt, document.getElementById('conversationKnowledgeTags')],
  ]);
  const knowledgeTagIcon = prompt.closest('.composer').querySelector('[data-quick-add="knowledge"] .ic').outerHTML;
  knowledgeTagContainers.forEach((_, input) => { input.knowledgeBases = []; input.knowledgeMode = 'off'; });
  function setKnowledgeSelection(input, mode, names = []) {
    input.knowledgeMode = mode;
    input.knowledgeBases = mode === 'all' ? [...installedAddItems.knowledge] : mode === 'specified' ? [...new Set(names)] : [];
    renderKnowledgeTags(input);
  }
  function clearKnowledgeSelection(input) {
    setKnowledgeSelection(input, 'off');
  }
  function toggleEnterpriseKnowledge(input) {
    setKnowledgeSelection(input, input.knowledgeMode === 'off' ? 'all' : 'off');
  }
  function specifyKnowledge(input, name) {
    const names = input.knowledgeMode === 'specified' ? input.knowledgeBases : [];
    const selected = new Set([...names, name]);
    setKnowledgeSelection(input, 'specified', installedAddItems.knowledge.filter(item => selected.has(item)));
  }
  function removeSpecifiedKnowledge(input, index) {
    if (input.knowledgeMode !== 'specified') return;
    const names = input.knowledgeBases.filter((_, position) => position !== index);
    setKnowledgeSelection(input, names.length ? 'specified' : 'all', names);
  }
  function restoreKnowledgeSelection(input, message) {
    if (!message.knowledge?.length) return;
    if (message.knowledgeMode === 'all' || input.knowledgeMode === 'all') setKnowledgeSelection(input, 'all');
    else setKnowledgeSelection(input, 'specified', [...input.knowledgeBases, ...message.knowledge]);
  }
  function renderKnowledgeTags(input) {
    const container = knowledgeTagContainers.get(input);
    const mode = input.knowledgeMode;
    const trigger = input.closest('.conversation-composer, .composer').querySelector('.composer-quick-add-trigger[data-quick-add="knowledge"]');
    const labels = mode === 'specified' ? input.knowledgeBases : [];
    trigger.dataset.enabled = String(mode !== 'off');
    trigger.setAttribute('aria-label', mode === 'all' ? '知识库，使用全部企业知识' : mode === 'specified' ? `知识库，已指定 ${labels.length} 个` : '知识库');
    container.replaceChildren(...labels.map((name, index) => {
      const tag = document.createElement('span');
      tag.className = 'composer-skill-tag composer-knowledge-tag';
      tag.innerHTML = `<button class="composer-skill-tag-clear" type="button" data-knowledge-remove="${index}" title="移除知识库">${knowledgeTagIcon.replace('class="ic"', 'class="ic composer-skill-icon"')}${skillTagClearIcon}</button>
        <button class="composer-knowledge-tag-open" type="button" data-quick-add="knowledge" aria-haspopup="dialog" aria-controls="${addSubmenu.id}" aria-expanded="false"><span class="composer-knowledge-tag-label"></span></button>`;
      const open = tag.querySelector('.composer-knowledge-tag-open');
      open.setAttribute('aria-label', `继续选择知识库，已指定：${name}`);
      open.querySelector('.composer-knowledge-tag-label').textContent = name;
      tag.querySelector('[data-knowledge-remove]').setAttribute('aria-label', `移除知识库：${name}`);
      tag.title = name;
      return tag;
    }));
    container.hidden = !labels.length;
    syncComposerTags(input);
  }
  knowledgeTagContainers.forEach((container, input) => container.addEventListener('click', event => {
    const opener = event.target.closest('.composer-knowledge-tag-open');
    if (opener) {
      event.stopPropagation();
      closeQuickAddOverflowMenu();
      openDirectQuickAdd(opener);
      return;
    }
    const button = event.target.closest('[data-knowledge-remove]');
    if (!button) return;
    if (addMenuPage === 'knowledge') closeAddMenu();
    removeSpecifiedKnowledge(input, Number(button.dataset.knowledgeRemove));
    input.dispatchEvent(new Event('input', { bubbles:true }));
    focusAddInput(input);
  }));
  const skillTagIcon = '<svg viewBox="0 0 24 24" class="ic composer-skill-icon" aria-hidden="true"><rect x="3" y="3.5" width="18" height="17" rx="5.5"/><path d="M7.6 8v8M11.6 8v8M15.6 8l1.6 8"/></svg>';
  const skillTagClearIcon = '<svg viewBox="0 0 24 24" class="ic composer-skill-clear-icon" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg>';
  function syncComposerTags(input) {
    const tags = input.parentElement.querySelector('.composer-inline-tags');
    const width = tags.offsetWidth;
    const wrapped = width > 0 && input.clientWidth > 0 && width > input.clientWidth - (input === conversationPrompt ? 82 : 72);
    input.parentElement.classList.toggle('has-wrapped-tags', wrapped);
    input.parentElement.style.setProperty('--composer-tags-indent', width && !wrapped ? `${width + 4}px` : '0px');
  }
  const siteTagsResize = new ResizeObserver(() => {
    if (card.classList.contains('nocode-composer-active')) syncComposerTags(prompt);
  });
  siteTagsResize.observe(prompt);
  siteTagsResize.observe(prompt.parentElement.querySelector('.composer-inline-tags'));
  function renderSkillTags(input) {
    const container = skillTagContainers.get(input);
    const skills = selectedSkills.get(input);
    container.replaceChildren(...skills.map((name, index) => {
      const tag = document.createElement('span');
      tag.className = 'composer-skill-tag';
      const displayName = skillDisplayNames[name] || name;
      tag.title = displayName;
      tag.innerHTML = `<button class="composer-skill-tag-clear" type="button" data-skill-remove="${index}" title="移除技能">${skillTagIcon}${skillTagClearIcon}</button><span></span>`;
      tag.querySelector('button').setAttribute('aria-label', `移除技能：${displayName}`);
      tag.querySelector('span').textContent = displayName;
      return tag;
    }));
    container.hidden = !skills.length;
    syncComposerTags(input);
    syncQuickAddButtons();
  }
  function addSkillTag(input, name) {
    const skillName = normalizeSkillName(name);
    if (!skillName || selectedSkills.get(input).includes(skillName)) return;
    selectedSkills.get(input).push(skillName);
    renderSkillTags(input);
  }
  function clearSkillTags(input) {
    selectedSkills.get(input).length = 0;
    // Sending or replacing a draft clears its selected knowledge references too.
    clearKnowledgeSelection(input);
    renderSkillTags(input);
  }
  window.addEventListener('resize', () => skillTagContainers.forEach((_, input) => syncComposerTags(input)));
  skillTagContainers.forEach((container, input) => container.addEventListener('click', event => {
    const button = event.target.closest('[data-skill-remove]');
    if (!button) return;
    selectedSkills.get(input).splice(Number(button.dataset.skillRemove), 1);
    renderSkillTags(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    focusAddInput(input);
  }));
  const connectorTrays = new Map([
    [prompt, document.getElementById('connectorTray')],
    [conversationPrompt, document.getElementById('conversationConnectorTray')],
  ]);
  const selectedConnectors = new Map([...connectorTrays.keys()].map(input => [input, new Set()]));
  function activeConnectors() {
    return selectedConnectors.get(addTarget()) || selectedConnectors.get(prompt);
  }
  const galleryExamples = {
    knowledge: [],
    skill: ['document-summary', 'data-analysis', 'website-development'],
    expert: ['设计顾问', '内容策划', '自动化工程师'],
    mcp: ['知识库连接器', '项目管理连接器', '数据库连接器'],
  };
  // 沿用网站·NoCode 图标的耳朵与脸部轮廓，用面色和底色区分专家。
  const expertLooks = {
    '数据开发': 'data',
    '产品顾问': 'product',
    '数据分析师': 'analysis',
    '前端工程师': 'frontend',
    '设计顾问': 'design',
    '内容策划': 'content',
    '自动化工程师': 'automation',
  };
  const expertDescriptions = {
    '数据开发': '搭建数据流程，处理复杂数据任务',
    [teamDemo.name]: '专家团负责复核商圈竞争格局与到访客群',
    '产品顾问': '梳理用户需求，完善产品方案',
    '数据分析师': '洞察数据变化，提炼业务结论',
    '前端工程师': '实现页面交互，优化使用体验',
    '设计顾问': '打磨视觉方案，统一设计语言',
    '内容策划': '规划内容结构，写出清晰表达',
    '自动化工程师': '串联工具流程，减少重复操作',
  };
  const expertTeamBadgeMarkup = '<span class="market-team-badge" role="img" aria-label="专家团" title="专家团"><svg class="market-team-badge-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="0.45" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 7.25004C3.5 4.76474 5.51471 2.75 8 2.75C10.4853 2.75 12.5 4.76474 12.5 7.25004C12.5 9.73533 10.4853 11.7501 8 11.7501C5.51471 11.7501 3.5 9.73533 3.5 7.25004ZM8 4.25C6.34315 4.25 5 5.59316 5 7.25004C5 8.90692 6.34315 10.2501 8 10.2501C9.65685 10.2501 11 8.90692 11 7.25004C11 5.59316 9.65685 4.25 8 4.25Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/><path d="M15.6032 15.1157C16.174 14.8836 16.8121 14.75 17.5003 14.75C20.2959 14.75 22.25 16.9434 22.25 19C22.25 19.4142 22.5858 19.75 23 19.75C23.4142 19.75 23.75 19.4142 23.75 19C23.75 16.0566 21.0648 13.25 17.5003 13.25C16.6156 13.25 15.7858 13.4222 15.0382 13.7262C14.6545 13.8822 14.4699 14.3197 14.6259 14.7034C14.7819 15.0872 15.2195 15.2717 15.6032 15.1157Z" fill="currentColor"/><path d="M1.75 20.5C1.75 17.9835 4.29449 15.25 8.00041 15.25C11.7062 15.25 14.25 17.9834 14.25 20.5C14.25 20.9142 14.5858 21.25 15 21.25C15.4142 21.25 15.75 20.9142 15.75 20.5C15.75 17.0166 12.3892 13.75 8.00041 13.75C3.61176 13.75 0.25 17.0165 0.25 20.5C0.25 20.9142 0.585786 21.25 1 21.25C1.41421 21.25 1.75 20.9142 1.75 20.5Z" fill="currentColor"/><path d="M17.5 4.75C15.567 4.75 14 6.31701 14 8.25C14 10.183 15.567 11.75 17.5 11.75C19.4329 11.75 20.9999 10.183 20.9999 8.25C20.9999 6.31701 19.4329 4.75 17.5 4.75ZM15.5 8.25C15.5 7.14542 16.3954 6.25 17.5 6.25C18.6045 6.25 19.4999 7.14542 19.4999 8.25C19.4999 9.35458 18.6045 10.25 17.5 10.25C16.3954 10.25 15.5 9.35458 15.5 8.25Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></g></svg></span>';
  function expertOptionCopy(name) {
    const isTeam = teamDemo.findChoice(name)?.kind === 'team';
    return `<span class="expert-option-copy"><span class="expert-option-heading"><strong>${esc(name)}</strong>${isTeam ? expertTeamBadgeMarkup : ''}</span><small title="${esc(expertDescriptions[name] || '协助完成专业任务')}">${esc(expertDescriptions[name] || '协助完成专业任务')}</small></span>`;
  }
  function expertAvatar(name, rounded = false) {
    const teamChoice = teamDemo.findChoice(name);
    if (teamChoice) return `<img class="expert-avatar expert-avatar-rounded" src="${teamChoice.image}" alt="">`;
    const palette = expertLooks[name] || expertLooks['数据开发'];
    return `<svg class="expert-avatar${rounded ? ' expert-avatar-rounded' : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${rounded ? `<rect width="24" height="24" rx="6" fill="var(--expert-${palette}-background)"/>` : `<circle cx="12" cy="12" r="12" fill="var(--expert-${palette}-background)"/>`}<path d="M4.2 24V12.3c0-3.4 1-6.5 2.8-8.9l2 3.4a8.5 8.5 0 0 1 6.4-.5l1.3-2.9c2 2.8 3.3 5.6 3.3 8.9 0 3.2-1.2 5.3-3.2 6.1-.5.2-.6.5-.6 1V24Z" fill="var(--expert-${palette}-face)"/><circle cx="10.6" cy="11.7" r="1" fill="var(--expert-${palette}-accent)"/><circle cx="15.8" cy="11.4" r="1" fill="var(--expert-${palette}-accent)"/></svg>`;
  }
  // 连接器使用各自的服务头像，不把所有 MCP 都画成同一个通用插头。
  const connectorLooks = {
    '日历连接器': ['#e8f0ff', '<rect x="6" y="7" width="12" height="11" rx="2" fill="white" stroke="#4285f4" stroke-width="1.5"/><path d="M6 10h12M9 5.5v3M15 5.5v3" fill="none" stroke="#4285f4" stroke-width="1.5" stroke-linecap="round"/><path d="m10 14 1.4 1.4 2.8-3" fill="none" stroke="#34a853" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'],
    '文件系统连接器': ['#fff2db', '<path d="M4.5 8a2 2 0 0 1 2-2h4l1.7 1.8h5.3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2Z" fill="#f5b841"/><path d="M4.5 10.5h15v6a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2Z" fill="#f8cd70"/>'],
    '浏览器连接器': ['#e5f3ff', '<circle cx="12" cy="12" r="7.8" fill="#278ee5"/><path d="M4.7 10.8h14.6M12 4.3c-2.5 2-3.6 4.6-3.6 7.7s1.1 5.7 3.6 7.7c2.5-2 3.6-4.6 3.6-7.7S14.5 6.3 12 4.3Z" fill="none" stroke="white" stroke-width="1.25"/><path d="M6.1 15.6h11.8" stroke="white" stroke-width="1.2"/>'],
    '知识库连接器': ['#f0eafd', '<path d="M5 5.5c2.7-1.2 5-1 7 .4 2-1.4 4.3-1.6 7-.4v12.8c-2.7-1.2-5-1-7 .4-2-1.4-4.3-1.6-7-.4Z" fill="#9068d2"/><path d="M12 6v12.5M7 9h3M14 9h3M7 12h3M14 12h3" fill="none" stroke="white" stroke-width="1.2" stroke-linecap="round"/>'],
    '项目管理连接器': ['#fff0e8', '<rect x="5" y="5" width="14" height="14" rx="3" fill="#f28a4c"/><path d="M9 9h6M9 12h4M9 15h6" stroke="white" stroke-width="1.6" stroke-linecap="round"/>'],
    '数据库连接器': ['#e2f6f2', '<ellipse cx="12" cy="7" rx="6.3" ry="2.5" fill="#2fb89b"/><path d="M5.7 7v9.5c0 1.4 2.8 2.5 6.3 2.5s6.3-1.1 6.3-2.5V7" fill="#2fb89b"/><path d="M5.7 11.7c0 1.4 2.8 2.5 6.3 2.5s6.3-1.1 6.3-2.5" fill="none" stroke="white" stroke-width="1.2"/>'],
  };
  function connectorAvatar(name) {
    const look = connectorLooks[name];
    if (!look) {
      const hue = [...name].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 0);
      return `<span class="connector-avatar connector-avatar-fallback" style="--connector-hue:${hue}" aria-hidden="true">${esc(name.replace(/连接器$/, '').slice(0, 1))}</span>`;
    }
    return `<svg class="connector-avatar" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect width="24" height="24" rx="6" fill="${look[0]}"/>${look[1]}</svg>`;
  }
  const expertTriggers = [...document.querySelectorAll('.chip-agent')];
  const expertSelections = new Map();
  let activeExpertTrigger = null;
  function expertContext(trigger) {
    return trigger?.closest('.conversation-page') ? activeConversationTask : null;
  }
  function syncQuickAddButtons() {
    quickAddButtons.forEach(button => {
      const input = button.closest('.conversation-page') ? conversationPrompt : prompt;
      const kind = button.dataset.quickAdd;
      const selected = kind === 'expert' && expertSelections.has(input === prompt ? null : activeConversationTask);
      button.hidden = selected && button !== directAddTrigger;
      if (kind === 'mcp') {
        const count = selectedConnectors.get(input).size;
        button.dataset.enabled = String(count > 0);
        button.title = '选择连接器';
        button.setAttribute('aria-label', count ? `连接器，已启用 ${count} 个` : '连接器，未启用');
      }
    });
  }
  const expertMenu = document.createElement('div');
  expertMenu.className = 'expert-switch-menu';
  expertMenu.id = 'expertSwitchMenu';
  expertMenu.setAttribute('role', 'menu');
  expertMenu.setAttribute('aria-label', '选择专家');
  expertMenu.hidden = true;
  document.body.appendChild(expertMenu);
  function expertSwitchOptions(query = '') {
    const selectedExpert = expertSelections.get(expertContext(activeExpertTrigger));
    const search = query.trim().toLocaleLowerCase();
    const items = installedAddItems.expert.map((name,index) => ({name,index})).filter(({name}) => `${name} ${expertDescriptions[name] || ''}`.toLocaleLowerCase().includes(search));
    return items.length ? items.map(({name,index}) => `<button class="expert-switch-item" type="button" role="menuitemradio" aria-checked="${name === selectedExpert}" data-expert-index="${index}">${expertAvatar(name, true)}${expertOptionCopy(name)}${name === selectedExpert ? '<span class="expert-selected-label">已选</span>' : ''}</button>`).join('') : '<p class="composer-add-empty" role="status">没有匹配的专家</p>';
  }
  function renderExpertSwitchMenu() {
    expertMenu.innerHTML = `<label class="composer-search-field">${addIcon('search')}<input class="composer-add-input expert-switch-search" type="search" aria-label="搜索专家" placeholder="搜索专家" autocomplete="off"></label><div class="expert-switch-list">${expertSwitchOptions()}</div><div class="composer-add-divider" aria-hidden="true"></div><button class="composer-add-item composer-add-more" type="button" data-expert-market>${addIcon('expert')}<span>专家市场</span>${addIcon('chevron','composer-add-chevron')}</button>`;
  }
  function updateExpertTriggers() {
    expertTriggers.forEach(trigger => {
      const selectedExpert = expertSelections.get(expertContext(trigger));
      const chip = trigger.closest('.expert-chip');
      trigger.querySelector('.avatar').innerHTML = selectedExpert ? expertAvatar(selectedExpert, true) : '';
      trigger.querySelector('.expert-name').textContent = selectedExpert || '选择专家';
      trigger.setAttribute('aria-label', selectedExpert ? `切换专家，当前：${selectedExpert}` : '选择专家');
      chip.dataset.expertSelected = String(Boolean(selectedExpert));
      chip.hidden = !selectedExpert;
      chip.querySelector('.expert-clear').disabled = !selectedExpert;
    });
    syncQuickAddButtons();
    if (!fullscreenSiteInput.hidden) sizeFullscreenInput();
  }
  function selectExpert(name, trigger) {
    const context = expertContext(trigger);
    if (name) expertSelections.set(context, name);
    else expertSelections.delete(context);
    updateExpertTriggers();
  }
  function closeExpertMenu(restoreFocus = false) {
    expertMenu.hidden = true;
    activeExpertTrigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) activeExpertTrigger?.focus();
    activeExpertTrigger = null;
  }
  function placeExpertMenu() {
    if (!activeExpertTrigger || expertMenu.hidden) return;
    const trigger = activeExpertTrigger.getBoundingClientRect();
    const width = expertMenu.offsetWidth;
    const height = expertMenu.offsetHeight;
    expertMenu.style.left = `${Math.max(8, Math.min(trigger.left, window.innerWidth - width - 8))}px`;
    expertMenu.style.top = `${trigger.top - height - 6 >= 8 ? trigger.top - height - 6 : Math.min(trigger.bottom + 6, window.innerHeight - height - 8)}px`;
  }
  updateExpertTriggers();
  document.querySelectorAll('.expert-clear').forEach(button => button.addEventListener('click', event => {
    event.stopPropagation();
    const addTrigger = button.closest('.conversation-composer-actions, .composer-row, .fullscreen-chat')?.querySelector('.composer-add-trigger');
    selectExpert(null, button);
    closeExpertMenu();
    addTrigger?.focus();
  }));
  expertTriggers.forEach(trigger => {
    trigger.setAttribute('aria-controls', expertMenu.id);
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', event => {
      event.stopPropagation();
      if (activeExpertTrigger === trigger) { closeExpertMenu(); return; }
      closeExpertMenu();
      activeExpertTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      renderExpertSwitchMenu();
      expertMenu.hidden = false;
      placeExpertMenu();
      expertMenu.querySelector('.expert-switch-search')?.focus();
    });
  });
  expertMenu.addEventListener('input', event => {
    if (!event.target.matches('.expert-switch-search')) return;
    expertMenu.querySelector('.expert-switch-list').innerHTML = expertSwitchOptions(event.target.value);
    placeExpertMenu();
  });
  expertMenu.addEventListener('click', event => {
    if (event.target.closest('[data-expert-market]')) { closeExpertMenu(); openAddDialog('expert'); return; }
    const option = event.target.closest('[data-expert-index]');
    if (!option) return;
    selectExpert(installedAddItems.expert[Number(option.dataset.expertIndex)], activeExpertTrigger);
    closeExpertMenu(true);
  });
  document.addEventListener('click', event => {
    if (!expertMenu.hidden && !expertMenu.contains(event.target) && !event.target.closest('.chip-agent')) closeExpertMenu();
  });
  expertMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeExpertMenu(true); }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    if (event.target.matches('.expert-switch-search') && ['Home','End'].includes(event.key)) return;
    event.preventDefault();
    const options = [...expertMenu.querySelectorAll('[data-expert-index],[data-expert-market]')];
    const focused = options.indexOf(document.activeElement);
    const index = focused < 0 && event.key === 'ArrowUp' ? 0 : focused;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    options[next]?.focus();
  });
  window.addEventListener('resize', placeExpertMenu);
  const addDialog = document.createElement('dialog');
  let slashDialogTarget = null;
  addDialog.className = 'composer-add-dialog';
  addDialog.setAttribute('aria-label', '选择要添加的信息');
  document.body.appendChild(addDialog);
  let dialogPage = 'library';
  let dialogFolder = null;
  let dialogQuery = '';
  const addIcons = {
    search: '<path d="M16.489 17.5497C14.8753 18.922 12.7843 19.75 10.5 19.75C5.39137 19.75 1.25 15.6086 1.25 10.5C1.25 5.39137 5.39137 1.25 10.5 1.25C15.6086 1.25 19.75 5.39137 19.75 10.5C19.75 12.7843 18.922 14.8753 17.5497 16.489L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L16.489 17.5497ZM2.75 10.5C2.75 6.21979 6.21979 2.75 10.5 2.75C14.7802 2.75 18.25 6.21979 18.25 10.5C18.25 12.589 17.4235 14.485 16.0796 15.8788C16.0408 15.905 16.004 15.9353 15.9697 15.9697C15.9353 16.004 15.905 16.0408 15.8788 16.0796C14.485 17.4235 12.589 18.25 10.5 18.25C6.21979 18.25 2.75 14.7802 2.75 10.5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/>',
    file: '<path d="M13 3H7a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-8a2 2 0 0 0-.6-1.4l-5-5A2 2 0 0 0 13 3Z"/><path d="M14 3.5V7a2 2 0 0 0 2 2h3.5"/>',
    local: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/>',
    library: '<path d="M12 6.3c-2.1-1.5-4.7-1.8-7.4-1.2A2.1 2.1 0 0 0 3 7.2v11.2c0 .7.7 1.2 1.4 1 2.8-.7 5.5-.3 7.6 1.1 2.1-1.4 4.8-1.8 7.6-1.1.7.2 1.4-.3 1.4-1V7.2a2.1 2.1 0 0 0-1.6-2.1c-2.7-.6-5.3-.3-7.4 1.2Z"/><path d="M12 6.3v14.2M6 9.3c.8-.1 1.6 0 2.4.2M6 12.6c.8-.1 1.6 0 2.4.2"/>',
    skill: '<rect x="3" y="3.5" width="18" height="17" rx="5.5"/><path d="M7.6 8v8M11.6 8v8M15.6 8l1.6 8"/>',
    expert: '<g transform="translate(0.75 0.75) scale(1.0465)"><path d="M11.5273 0.75293C12.4035 0.221468 13.6798 -0.230179 15.1172 0.128906C17.1734 0.642775 18.0297 2.10414 18.2549 3.33496C19.0411 3.53306 20.07 4.05661 20.7998 5.15039C21.4309 6.09635 21.6081 7.08385 21.4404 8.00684C21.3196 8.67136 21.0255 9.27386 20.6367 9.78809C20.9182 10.2367 21.1011 10.7328 21.2188 11.1768C21.394 11.8382 21.454 12.4796 21.4541 12.8896L21.4502 13.1484C21.4111 14.422 21.0847 15.4007 20.6172 16.1484C20.2099 16.7997 19.7133 17.2442 19.2676 17.5518C19.0683 18.2215 18.6097 19.0775 17.9482 19.8076C17.1462 20.6926 15.9495 21.5 14.4043 21.5C12.9043 21.4998 11.8273 20.8639 11.1162 20.0625C10.9798 19.9087 10.86 19.747 10.75 19.585C10.6399 19.747 10.5203 19.9087 10.3838 20.0625C9.67266 20.864 8.59588 21.4999 7.0957 21.5C5.55044 21.4999 4.35376 20.6927 3.55176 19.8076C2.89027 19.0775 2.43267 18.2215 2.2334 17.5518C1.78768 17.2442 1.29112 16.7997 0.883789 16.1484C0.385022 15.3508 0.047064 14.2905 0.046875 12.8896C0.0468165 11.7174 0.409714 10.7124 0.969727 9.91992C0.529439 9.3776 0.191025 8.72962 0.0595703 8.00684C-0.108119 7.08389 0.0691754 6.09631 0.700195 5.15039C1.44817 4.02926 2.51065 3.50794 3.30371 3.32129C3.41373 2.86135 3.59345 2.33165 3.91504 1.83008C4.3985 1.07616 5.17367 0.431267 6.38379 0.128906C7.82092 -0.230067 9.0956 0.22255 9.97168 0.753906C10.2866 0.944954 10.5424 1.1792 10.749 1.44043C10.9558 1.17864 11.212 0.944278 11.5273 0.75293ZM9.15918 2.0918C8.5006 1.69237 7.65977 1.42372 6.76367 1.64746C5.94805 1.85129 5.50519 2.25096 5.2334 2.6748C4.94454 3.12544 4.8181 3.65139 4.73535 4.14746C4.67243 4.52478 4.34562 4.80162 3.96289 4.80176C3.65913 4.80196 2.65554 5.04206 2.00391 6.01855C1.59096 6.63754 1.50762 7.21584 1.60059 7.72754C1.6678 8.09674 1.83413 8.45834 2.0752 8.79102C2.82763 8.23601 3.69055 7.93282 4.48438 7.93262C4.9169 7.93262 5.26754 8.28357 5.26758 8.71582C5.26739 9.14794 4.9168 9.49805 4.48438 9.49805C3.35037 9.49862 1.61315 10.7139 1.61328 12.8896C1.61344 14.0277 1.88503 14.7941 2.21289 15.3184C2.46078 15.7147 2.75753 15.9992 3.04297 16.208L3.32129 16.3936L3.39258 16.4414C3.55061 16.5615 3.65842 16.7387 3.69141 16.9365C3.74905 17.2805 4.08226 18.0607 4.71289 18.7568C5.32916 19.4369 6.13522 19.9345 7.0957 19.9346C8.10085 19.9345 8.7648 19.527 9.21094 19.0244C9.65706 18.5216 9.88894 17.9131 9.9668 17.5117V15.0488C9.20523 15.2306 8.52696 15.201 7.98535 15.0928C7.59114 15.0139 7.27298 14.8948 7.04883 14.793C6.93656 14.742 6.84625 14.6949 6.78125 14.6582C6.74885 14.6399 6.72222 14.6237 6.70215 14.6113L6.66797 14.5889L6.66211 14.5859V14.585C6.66507 14.5798 6.70086 14.5255 7.0957 13.9336L6.66113 14.585C6.30126 14.3452 6.20448 13.8597 6.44434 13.5C6.68411 13.1406 7.16947 13.043 7.5293 13.2822V13.2813C7.53419 13.2842 7.54225 13.289 7.55273 13.2949C7.58155 13.3112 7.6305 13.3378 7.69727 13.3682C7.83192 13.4293 8.03619 13.5061 8.29395 13.5576C8.71422 13.6415 9.28846 13.6575 9.9668 13.415V6.89941C9.25437 6.94829 8.77352 7.18608 8.48926 7.32813C8.10246 7.52113 7.63282 7.36405 7.43945 6.97754C7.24643 6.591 7.40334 6.12097 7.79004 5.92773C8.14134 5.75219 8.8804 5.38279 9.9668 5.33008V4.0332C9.9667 3.10856 9.69156 2.41475 9.15918 2.0918ZM14.7373 1.64746C13.8412 1.42362 12.9995 1.69236 12.3408 2.0918C11.8088 2.41486 11.5333 3.10885 11.5332 4.0332V10.5146C12.3372 10.1497 12.992 10.0205 13.3613 10.0205C13.7936 10.0207 14.1445 10.3706 14.1445 10.8027C14.1445 11.2349 13.7937 11.5857 13.3613 11.5859C13.2237 11.5859 12.5167 11.697 11.5332 12.2793V17.5078C11.6103 17.9092 11.8406 18.5199 12.2881 19.0244C12.7342 19.5272 13.3988 19.9344 14.4043 19.9346C15.365 19.9346 16.1717 19.438 16.7881 18.7578C16.9641 18.5636 17.115 18.361 17.2451 18.165C16.4796 18.2087 15.5951 18.1126 14.6797 17.8076C14.2694 17.6709 14.0478 17.2265 14.1846 16.8164C14.3216 16.4067 14.7656 16.1847 15.1758 16.3213C16.5618 16.7829 17.7161 16.6066 18.2061 16.375C18.5606 16.1583 18.9662 15.833 19.2881 15.3184C19.5749 14.8596 19.8195 14.2159 19.876 13.2998L19.8877 12.8896C19.8876 12.6039 19.842 12.0979 19.7041 11.5771C19.5628 11.0439 19.3495 10.5888 19.0732 10.3125C18.7674 10.0068 18.7674 9.51171 19.0732 9.20605C19.5077 8.77183 19.8041 8.25653 19.9004 7.72754C19.9933 7.21584 19.909 6.63753 19.4961 6.01855C19.1311 5.47172 18.6547 5.15841 18.2539 4.98633C18.1571 5.66751 17.957 6.21549 17.6758 6.65723C17.2696 7.29514 16.7455 7.63853 16.3213 7.85059C15.9348 8.04332 15.4651 7.88684 15.2715 7.50098C15.078 7.11441 15.2343 6.64362 15.6211 6.4502C15.8926 6.31448 16.1518 6.13561 16.3545 5.81738C16.5599 5.4947 16.7537 4.95428 16.7539 4.01953C16.7542 3.24264 16.3319 2.04603 14.7373 1.64746Z" fill="currentColor" stroke="none"/></g>',
    mcp: '<path d="M2.6 11.3 10.8 3.2a3.54 3.54 0 0 1 5 5L11 13"/><path d="m13.2 5.7-5.4 5.4a3.5 3.5 0 0 0 4.9 4.9l5.3-5.3"/><path d="M15.8 8.2a3.54 3.54 0 0 1 5 5l-7.7 7.7 1.7 1.7"/>',
    goal: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="1.7"/><path d="M12 2.2V6m0 12v3.8M2.2 12H6m12 0h3.8"/>',
    back: '<path d="m11 5-7 7 7 7M4 12h16"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
  };
  addIcons.knowledge = addIcons.library;
  function addIcon(kind, extraClass = '') {
    return `<svg viewBox="0 0 24 24" class="ic ${extraClass}" aria-hidden="true">${addIcons[kind]}</svg>`;
  }
  // Keep the tooltip outside the horizontally scrolling connector tray.
  const connectorTooltip = document.createElement('span');
  connectorTooltip.className = 'connector-name-tooltip';
  connectorTooltip.hidden = true;
  connectorTooltip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(connectorTooltip);
  let connectorTooltipAnchor = null;
  function hideConnectorTooltip() {
    connectorTooltip.hidden = true;
    connectorTooltipAnchor = null;
  }
  function showConnectorTooltip(button) {
    connectorTooltipAnchor = button;
    connectorTooltip.textContent = button.dataset.connectorName;
    connectorTooltip.hidden = false;
    const anchor = button.getBoundingClientRect();
    const { width, height } = connectorTooltip.getBoundingClientRect();
    const left = anchor.left + (anchor.width - width) / 2;
    connectorTooltip.style.left = `${Math.max(8, Math.min(left, document.documentElement.clientWidth - width - 8))}px`;
    connectorTooltip.style.top = `${anchor.top >= height + 16 ? anchor.top - height - 8 : anchor.bottom + 8}px`;
  }
  window.addEventListener('scroll', hideConnectorTooltip, true);
  window.addEventListener('resize', hideConnectorTooltip);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideConnectorTooltip();
  });
  function renderConnectorTray(input) {
    const tray = connectorTrays.get(input);
    const names = [...selectedConnectors.get(input)];
    if (tray.contains(connectorTooltipAnchor)) hideConnectorTooltip();
    tray.hidden = names.length === 0;
    tray.replaceChildren(...names.map(name => {
      const button = document.createElement('button');
      button.className = 'connector-token-clear';
      button.type = 'button';
      button.setAttribute('aria-label', `关闭连接器：${name}`);
      button.dataset.connectorName = name;
      button.innerHTML = connectorAvatar(name) + skillTagClearIcon.replace('composer-skill-clear-icon', 'connector-clear-icon');
      button.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch') showConnectorTooltip(button);
      });
      button.addEventListener('pointerleave', () => {
        if (connectorTooltipAnchor === button && !button.matches(':focus-visible')) hideConnectorTooltip();
      });
      button.addEventListener('focus', () => {
        if (button.matches(':focus-visible')) showConnectorTooltip(button);
      });
      button.addEventListener('blur', () => {
        if (connectorTooltipAnchor === button && !button.matches(':hover')) hideConnectorTooltip();
      });
      return button;
    }));
    syncQuickAddButtons();
  }
  function clearConnectorTags(input) {
    selectedConnectors.get(input).clear();
    renderConnectorTray(input);
  }
  connectorTrays.forEach((tray, input) => tray.addEventListener('click', event => {
    const token = event.target.closest('[data-connector-name]');
    if (!token) return;
    selectedConnectors.get(input).delete(token.dataset.connectorName);
    renderConnectorTray(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    focusAddInput(input);
    if (activeAddTrigger && addTarget() === input && addMenuPage === 'mcp' && !addSubmenu.hidden) {
      renderAddList(addSubmenu.querySelector('.composer-add-input')?.value.trim() || '');
    }
  }));
  function addItem(kind, label, next = false) {
    const submenuAttrs = next && kind !== 'library' ? ` aria-haspopup="menu" aria-controls="${addSubmenu.id}" aria-expanded="${addMenuPage === kind}"` : '';
    return `<button class="composer-add-item" type="button" role="menuitem" data-add-kind="${kind}"${submenuAttrs}>${addIcon(kind)}<span>${esc(label)}</span>${next ? addIcon('chevron', 'composer-add-chevron') : ''}</button>`;
  }
  function addTarget() {
    return activeAddTrigger?.closest('.conversation-page') ? conversationPrompt : prompt;
  }
  function focusAddInput(input) {
    const visible = input === prompt && !fullscreenChat.hidden && !fullscreenSiteInput.hidden ? fullscreenSiteInput : input;
    visible.focus({preventScroll:true});
  }
  function appendAddReference(label) {
    const input = addTarget();
    if (!input) return;
    if (label.startsWith('skill:')) addSkillTag(input, label.slice(6));
    else input.value += `${input.value && !/\s$/.test(input.value) ? ' ' : ''}@${label} `;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    closeAddMenu();
    focusAddInput(input);
  }
  function renderLibraryFileCards(input) {
    const container = libraryFileCards.get(input);
    const entries = selectedLibraryFiles.get(input);
    container.hidden = entries.length === 0;
    container.innerHTML = entries.map((entry, index) => {
      const { node } = entry;
      prepareLocalImage(entry);
      const extension = node.name.split('.').pop().toLowerCase();
      const icon = artifactIconByExtension[extension] || 'doc';
      const folder = node.kind === 'folder';
      const preview = `<img src="${folder ? 'assets/library-page/folder.svg' : `assets/artifact-${icon}.svg`}" alt="">`;
      const removeLabel = folder ? '移除文件夹' : '移除文件';
      return `<div class="composer-file-card" title="${esc(node.name).replace(/"/g, '&quot;')}"><span class="composer-file-preview" aria-hidden="true">${preview}</span><span class="composer-file-name">${esc(node.name)}</span><button class="composer-file-remove" type="button" data-library-file-remove="${index}" aria-label="${removeLabel}：${esc(node.name).replace(/"/g, '&quot;')}" title="${removeLabel}"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg></button></div>`;
    }).join('');
  }
  libraryFileCards.forEach((container, input) => container.addEventListener('click', event => {
    const remove = event.target.closest('[data-library-file-remove]');
    if (!remove) return;
    selectedLibraryFiles.get(input).splice(Number(remove.dataset.libraryFileRemove), 1);
    renderLibraryFileCards(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    focusAddInput(input);
  }));
  function attachLibraryFile(entry, input = addTarget()) {
    if (!input || !entry) return;
    const entries = selectedLibraryFiles.get(input);
    if (!entries.some(item => item.node === entry.node)) entries.push(entry);
    renderLibraryFileCards(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    closeAddMenu();
    focusAddInput(input);
  }
  function clearLibraryFileCards(input) {
    selectedLibraryFiles.get(input).length = 0;
    renderLibraryFileCards(input);
  }
  function closeAddMenu(restoreFocus = false) {
    clearTimeout(addSubmenuTimer);
    if (typeof addSubmenu.getAnimations === 'function') addSubmenu.getAnimations({ subtree: true }).forEach(anim => anim.cancel());
    document.body.classList.remove('composer-add-panel-open');
    const focusTarget = directAddTrigger || activeAddTrigger;
    addMenu.hidden = true;
    addSubmenu.hidden = true;
    if (activeAddTrigger) activeAddTrigger.setAttribute('aria-expanded', 'false');
    if (directAddTrigger) directAddTrigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) focusTarget?.focus();
    activeAddTrigger = null;
    directAddTrigger = null;
    addMenuPage = 'root';
    syncQuickAddButtons();
  }
  function renderAddList(query = '') {
    const kind = addMenuPage;
    const list = addSubmenu.querySelector('.composer-add-list');
    if (!list || !addLabels[kind]) return;
    if (kind === 'knowledge') {
      const input = addTarget();
      const enabled = input.knowledgeMode !== 'off';
      list.hidden = !enabled;
      addSubmenu.querySelector('.composer-add-divider').hidden = !enabled;
      list.innerHTML = enabled ? installedAddItems.knowledge.map(name => `<button class="composer-add-item knowledge-option" type="button" data-knowledge-name="${esc(name)}" aria-label="指定：${esc(name)}">${knowledgeTagIcon}<span>${esc(name)}</span></button>`).join('') : '';
      addSubmenu.querySelector('.composer-knowledge-toggle').setAttribute('aria-checked', String(enabled));
      placeAddSubmenu();
      return;
    }
    const label = directAddTrigger && kind === 'mcp' ? '连接器' : addLabels[kind];
    const choices = directAddTrigger
      ? [...new Set([...installedAddItems[kind], ...galleryExamples[kind]])]
      : installedAddItems[kind];
    const selectedExpert = expertSelections.get(expertContext(activeAddTrigger));
    const items = choices.filter(name => name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
    list.innerHTML = items.length
      ? items.map((name, index) => `<button class="composer-add-item${kind === 'mcp' ? ' composer-connector-item' : ''}${kind === 'mcp' && activeConnectors().has(name) ? ' is-selected' : ''}" type="button" data-add-installed="${index}"${kind === 'mcp' ? ` role="switch" aria-checked="${activeConnectors().has(name)}"` : kind === 'expert' ? ` aria-pressed="${name === selectedExpert}"` : ''}>${kind === 'expert' ? expertAvatar(name, true) : kind === 'mcp' ? connectorAvatar(name) : addIcon(kind)}${kind === 'expert' ? expertOptionCopy(name) : `<span>${esc(name)}</span>`}${kind === 'expert' && name === selectedExpert ? '<span class="expert-selected-label">已选</span>' : ''}${kind === 'mcp' ? '<span class="composer-connector-switch" aria-hidden="true"><span class="composer-connector-switch-thumb"></span></span>' : ''}</button>`).join('')
      : `<p class="composer-add-empty">${query ? '没有匹配的' + label : '还没有添加' + label}</p>`;
    addSubmenu._visibleInstalled = items;
    placeAddSubmenu();
  }
  function renderAddMenu() {
    addMenu.innerHTML = addItem('file', '添加文件', true) + addItem('skill', '技能', true)
      + `<button class="composer-add-item composer-add-goal" type="button" role="menuitem" data-add-kind="goal">${addIcon('goal')}<span>目标</span><small>对话任务持续实现的目标</small></button>`
      + '<div class="composer-add-divider" role="separator" aria-label="分组"></div>'
      + addItem('expert', '专家', true) + addItem('mcp', 'MCP', true);
  }
  function renderAddSubmenu() {
    if (addMenuPage === 'root') { addSubmenu.hidden = true; return; }
    addSubmenu.setAttribute('role', addMenuPage === 'knowledge' ? 'dialog' : 'menu');
    addSubmenu.setAttribute('aria-label', addMenuPage === 'knowledge' ? '选择知识库' : '添加信息子菜单');
    const back = addItem('back', '返回');
    if (addMenuPage === 'file') {
      addSubmenu.innerHTML = (directAddTrigger ? '' : back) + addItem('local', '上传本地文件') + addItem('library', '从资料库添加', true);
    } else if (addMenuPage === 'library') {
      const entries = recentOpenedFiles.slice(0, 5);
      addSubmenu._libraryEntries = entries;
      addSubmenu.innerHTML = back + '<div class="composer-add-section">最近打开</div>'
        + (entries.length ? entries.map((entry, index) => `<button class="composer-add-item composer-add-file" type="button" data-add-library="${index}">${addIcon('file')}<span title="${esc(entry.node.name)}">${esc(entry.node.name)}</span><small>${esc(entry.chain.slice(0, -1).map(node => node.name).join(' / '))}</small></button>`).join('') : '<p class="composer-add-empty">还没有最近打开的文件</p>')
        + `<div class="composer-add-divider" aria-hidden="true"></div><button class="composer-add-item composer-add-more" type="button" data-add-open-dialog="library">${addIcon('library')}<span>浏览全部资料库文件</span>${addIcon('chevron', 'composer-add-chevron')}</button>`;
    } else if (addMenuPage === 'knowledge') {
      addSubmenu.innerHTML = `<div class="composer-add-item composer-add-more knowledge-enterprise-heading">${knowledgeTagIcon}<span>企业知识</span><button class="composer-knowledge-toggle" type="button" role="switch" aria-checked="false" aria-label="使用企业知识"><span></span></button></div>
        <div class="composer-add-divider" aria-hidden="true" hidden></div>
        <div class="composer-add-list composer-knowledge-options" role="group" aria-label="可指定的知识库"></div>`;
      renderAddList();
    } else if (addLabels[addMenuPage]) {
      const kind = addMenuPage;
      const label = directAddTrigger && kind === 'mcp' ? '连接器' : addLabels[kind];
      const searchLabel = directAddTrigger ? `搜索${label}` : `搜索已添加的${label}`;
      addSubmenu.innerHTML = (directAddTrigger ? '' : back) + `<label class="composer-search-field">${addIcon('search')}<input class="composer-add-input" id="composerAddSearch" type="search" aria-label="${searchLabel}" placeholder="${searchLabel}" autocomplete="off"></label><div class="composer-add-list"></div><div class="composer-add-divider" aria-hidden="true"></div><button class="composer-add-item composer-add-more" type="button" data-add-open-dialog="${kind}">${addIcon(kind)}<span>${kind === 'expert' ? '专家市场' : kind === 'mcp' ? '管理连接器' : ['skill', 'knowledge'].includes(kind) ? `管理${label}` : `去广场添加更多${label}`}</span>${addIcon('chevron', 'composer-add-chevron')}</button>`;
      renderAddList();
    }
    addSubmenu.hidden = false;
    if (!directAddTrigger) addMenu.hidden = true;
    addMenu.querySelectorAll('[aria-haspopup="menu"]').forEach(item => {
      item.setAttribute('aria-expanded', String(item.dataset.addKind === (addMenuPage === 'library' ? 'file' : addMenuPage)));
    });
    placeAddSubmenu();
  }
  function showAddSubmenu(kind, focus = false) {
    clearTimeout(addSubmenuTimer);
    if (addMenuPage !== kind || addSubmenu.hidden) {
      addMenuPage = kind;
      renderAddSubmenu();
    }
    if (focus) addSubmenu.querySelector('button')?.focus({preventScroll:true});
  }
  function hideAddSubmenu() {
    clearTimeout(addSubmenuTimer);
    addMenuPage = 'root';
    addSubmenu.hidden = true;
    if (activeAddTrigger && !directAddTrigger) { addMenu.hidden = false; placeAddMenu(); }
    addMenu.querySelectorAll('[aria-haspopup="menu"]').forEach(item => item.setAttribute('aria-expanded', 'false'));
  }
  function libraryEntries() {
    const entries = [];
    const visit = (nodes, chain) => (nodes || []).forEach(node => {
      const path = chain.concat(node);
      if (node.type === 'folder') visit(node.files, path);
      else entries.push({ node, chain: path });
    });
    FOLDERS.forEach(folder => visit(folder.files, [folder]));
    return entries;
  }
  function renderAddDialog() {
    const isLibrary = dialogPage === 'library';
    const title = isLibrary ? '从资料库添加' : `添加${addLabels[dialogPage]}`;
    addDialog.innerHTML = `<div class="composer-dialog-head"><div><h2>${title}</h2><p>${isLibrary ? '选择文件，添加到当前对话' : '广场示例 · 添加后可在加号菜单中使用'}</p></div><button type="button" class="composer-dialog-close" data-dialog-close aria-label="关闭">×</button></div>`
      + `<label class="composer-search-field">${addIcon('search')}<input class="composer-add-input composer-dialog-search" type="search" aria-label="搜索${isLibrary ? '资料库文件' : title}" placeholder="搜索${isLibrary ? '全部文件' : '广场' + addLabels[dialogPage]}" value="${esc(dialogQuery)}" autocomplete="off"></label>`
      + '<div class="composer-dialog-results"></div>';
    renderAddDialogResults();
  }
  function renderAddDialogResults() {
    const container = addDialog.querySelector('.composer-dialog-results');
    if (!container) return;
    if (dialogPage === 'library') {
      const all = libraryEntries();
      const nodes = dialogQuery ? all.filter(entry => entry.node.name.toLocaleLowerCase().includes(dialogQuery.toLocaleLowerCase()))
        : dialogFolder ? all.filter(entry => entry.chain[0] === dialogFolder) : all;
      const folders = !dialogQuery && !dialogFolder ? `<div class="composer-add-section">文件夹</div>${FOLDERS.map((folder, index) => `<button type="button" class="composer-dialog-row" data-dialog-folder="${index}">${addIcon('file')}<span>${esc(folder.name)}</span>${addIcon('chevron')}</button>`).join('')}` : '';
      container.innerHTML = (dialogFolder && !dialogQuery ? `<button type="button" class="composer-dialog-back" data-dialog-back>${addIcon('back')} 全部文件夹</button>` : '')
        + folders + `<div class="composer-add-section">${dialogQuery ? '搜索结果' : dialogFolder ? esc(dialogFolder.name) : '全部文件'}</div>`
        + (nodes.length ? nodes.map(entry => `<button type="button" class="composer-dialog-row" data-dialog-file="${all.indexOf(entry)}">${addIcon('file')}<span>${esc(entry.node.name)}<small>${esc(entry.chain.slice(0, -1).map(node => node.name).join(' / '))}</small></span>${addIcon('chevron')}</button>`).join('') : '<p class="composer-add-empty">没有找到文件</p>');
      addDialog._libraryEntries = all;
    } else {
      const examples = galleryExamples[dialogPage].filter(name => name.toLocaleLowerCase().includes(dialogQuery.toLocaleLowerCase()));
      container.innerHTML = examples.length ? examples.map(name => `<div class="composer-dialog-row">${dialogPage === 'expert' ? expertAvatar(name, true) : dialogPage === 'mcp' ? connectorAvatar(name) : addIcon(dialogPage)}${dialogPage === 'expert' ? expertOptionCopy(name) : `<span>${esc(name)}</span>`}<button type="button" class="composer-dialog-install" data-dialog-install="${esc(name)}" ${installedAddItems[dialogPage].includes(name) ? 'disabled' : ''}>${installedAddItems[dialogPage].includes(name) ? '已添加' : '添加'}</button></div>`).join('') : '<p class="composer-add-empty">没有匹配的结果</p>';
    }
  }
  function openAddDialog(page) {
    dialogPage = page;
    dialogFolder = null;
    dialogQuery = '';
    addMenu.hidden = true;
    addSubmenu.hidden = true;
    renderAddDialog();
    addDialog.showModal();
    addDialog.tabIndex = -1;
    addDialog.focus({preventScroll:true});
  }
  function returnFromAddDialog() {
    if (slashDialogTarget) {
      const input = slashDialogTarget;
      slashDialogTarget = null;
      closeAddMenu();
      input.focus();
      return;
    }
    if (!activeAddTrigger) return;
    if (!directAddTrigger) {
      addMenu.hidden = false;
      renderAddMenu();
      placeAddMenu();
    }
    renderAddSubmenu();
    (addSubmenu.hidden ? addMenu : addSubmenu).querySelector('.composer-add-input, button')?.focus();
  }
  addDialog.addEventListener('close', returnFromAddDialog);
  addDialog.addEventListener('input', event => {
    if (!event.target.matches('.composer-dialog-search')) return;
    dialogQuery = event.target.value.trim();
    renderAddDialogResults();
  });
  addDialog.addEventListener('click', event => {
    if (event.target === addDialog || event.target.closest('[data-dialog-close]')) { addDialog.close(); return; }
    const folder = event.target.closest('[data-dialog-folder]');
    if (folder) { dialogFolder = FOLDERS[Number(folder.dataset.dialogFolder)]; renderAddDialogResults(); return; }
    if (event.target.closest('[data-dialog-back]')) { dialogFolder = null; renderAddDialogResults(); return; }
    const file = event.target.closest('[data-dialog-file]');
    if (file) {
      const entry = addDialog._libraryEntries[Number(file.dataset.dialogFile)];
      addDialog.close();
      attachLibraryFile(entry);
      return;
    }
    const install = event.target.closest('[data-dialog-install]');
    if (install && !install.disabled) {
      installedAddItems[dialogPage].push(install.dataset.dialogInstall);
      renderAddDialogResults();
    }
  });
  function placeComposerAddPanel(panel) {
    const bounds = win.getBoundingClientRect();
    const wrap = activeAddTrigger.closest('.conversation-composer-wrap');
    const composer = activeAddTrigger.closest('.conversation-composer, .composer-card, .fullscreen-chat');
    const opensAbove = Boolean(wrap) || composer === fullscreenChat;
    const anchor = (composer || activeAddTrigger).getBoundingClientRect();
    // Anchor to the input itself, allowing the menu to overlay queued messages.
    const panelGap = addMenuPage === 'knowledge' ? 4 : 8;
    const bottom = anchor.top - panelGap;
    const availableHeight = opensAbove ? bottom - bounds.top - 8 : bounds.bottom - anchor.bottom - panelGap - 8;
    panel.style.width = `${anchor.width}px`;
    panel.style.maxHeight = `${Math.max(40, Math.min(390, availableHeight))}px`;
    const height = panel.getBoundingClientRect().height;
    panel.style.left = `${anchor.left}px`;
    panel.style.top = `${opensAbove ? Math.max(bounds.top + 8, bottom - height) : anchor.bottom + panelGap}px`;
    document.body.classList.toggle('composer-add-panel-open', Boolean(wrap));
  }
  function placeAddMenu() {
    if (!activeAddTrigger) return;
    if (directAddTrigger || !addSubmenu.hidden) { placeAddSubmenu(); return; }
    if (!addMenu.hidden) placeComposerAddPanel(addMenu);
  }
  function knowledgeToolbarAnchor(tagTrigger) {
    if (fullscreenChat.contains(tagTrigger)) return fullscreenChatAttach;
    const composer = tagTrigger.closest('.conversation-composer, .composer');
    const buttons = composer.querySelectorAll('.composer-quick-add-trigger[data-quick-add="knowledge"], .composer-quick-add-overflow-trigger');
    return [...buttons].find(button => button.getClientRects().length) || activeAddTrigger;
  }
  function placeAddSubmenu() {
    if (!activeAddTrigger || addSubmenu.hidden) return;
    if (!directAddTrigger) { placeComposerAddPanel(addSubmenu); return; }
    addSubmenu.style.width = '';
    addSubmenu.style.maxHeight = '';
    const bounds = win.getBoundingClientRect();
    const anchor = directAddTrigger.matches('.composer-knowledge-tag-open') ? knowledgeToolbarAnchor(directAddTrigger) : directAddTrigger;
    const parent = anchor.getBoundingClientRect();
    if (addMenuPage === 'knowledge') {
      // Anchor the panel above the toolbar and let the list scroll within the available space.
      const bottom = parent.top - 6;
      addSubmenu.style.maxHeight = `${Math.max(0, bottom - bounds.top - 8)}px`;
      const width = addSubmenu.getBoundingClientRect().width;
      addSubmenu.style.left = `${Math.max(bounds.left + 8, Math.min(parent.left, bounds.right - width - 8))}px`;
      addSubmenu.style.top = `${bottom - addSubmenu.getBoundingClientRect().height}px`;
      return;
    }
    const width = addSubmenu.getBoundingClientRect().width;
    const height = addSubmenu.getBoundingClientRect().height;
    if (directAddTrigger) {
      addSubmenu.style.left = `${Math.max(bounds.left + 8, Math.min(parent.left, bounds.right - width - 8))}px`;
      addSubmenu.style.top = `${parent.top - height - 6 >= bounds.top + 8 ? parent.top - height - 6 : Math.min(parent.bottom + 6, bounds.bottom - height - 8)}px`;
      return;
    }
    if (addMenu.hidden) return;
    const right = parent.right + 6;
    addSubmenu.style.left = `${right + width <= bounds.right - 8 ? right : Math.max(bounds.left + 8, parent.left - width - 6)}px`;
    addSubmenu.style.top = `${Math.max(bounds.top + 8, Math.min(parent.top, bounds.bottom - height - 8))}px`;
  }
  addTriggers.forEach(trigger => {
    if (trigger !== fullscreenChatAttach) trigger.setAttribute('aria-controls', addMenu.id);
    trigger.addEventListener('click', event => {
      event.stopPropagation();
      if (trigger === fullscreenChatAttach && fullscreenSiteInput.hidden) {
        referenceFullscreenFile();
        return;
      }
      if (activeAddTrigger === trigger && (!addMenu.hidden || !addSubmenu.hidden)) { closeAddMenu(); return; }
      closeAddMenu();
      activeAddTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
      addMenuPage = 'root';
      addMenu.hidden = false;
      renderAddMenu();
      placeAddMenu();
      addMenu.querySelector('.composer-add-input, button')?.focus();
    });
  });
  function closeQuickAddOverflowMenu(restoreFocus = false) {
    const trigger = activeQuickAddOverflowTrigger;
    quickAddOverflowMenu.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    activeQuickAddOverflowTrigger = null;
    if (restoreFocus) trigger?.focus();
  }
  function placeQuickAddOverflowMenu() {
    if (quickAddOverflowMenu.hidden || !activeQuickAddOverflowTrigger) return;
    const trigger = activeQuickAddOverflowTrigger.getBoundingClientRect();
    const bounds = win.getBoundingClientRect();
    const width = quickAddOverflowMenu.offsetWidth;
    const height = quickAddOverflowMenu.offsetHeight;
    quickAddOverflowMenu.style.left = `${Math.max(bounds.left + 8, Math.min(trigger.left, bounds.right - width - 8))}px`;
    quickAddOverflowMenu.style.top = `${trigger.top - height - 4 >= bounds.top + 8 ? trigger.top - height - 4 : Math.min(trigger.bottom + 4, bounds.bottom - height - 8)}px`;
  }
  function openDirectQuickAdd(button, anchor = button) {
    if (directAddTrigger === anchor && addMenuPage === button.dataset.quickAdd && !addSubmenu.hidden) { closeAddMenu(); return; }
    closeAddMenu();
    activeAddTrigger = anchor.closest('.conversation-composer, .composer, .fullscreen-chat')?.querySelector('.composer-add-trigger');
    directAddTrigger = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    addMenuPage = button.dataset.quickAdd;
    renderAddSubmenu();
    placeAddSubmenu();
    addSubmenu.querySelector(addMenuPage === 'knowledge' ? '.composer-knowledge-toggle' : 'button')?.focus({preventScroll:true});
  }
  quickAddButtons.forEach(button => {
    button.setAttribute('aria-controls', addSubmenu.id);
    button.addEventListener('click', event => {
      event.stopPropagation();
      closeQuickAddOverflowMenu();
      openDirectQuickAdd(button);
    });
  });
  const overflowIcons = {
    knowledge: knowledgeTagIcon,
    skill: '<img class="ic composer-overflow-img-icon" src="assets/composer-skill-figma.svg" alt="" aria-hidden="true">',
    expert: '<img class="ic composer-overflow-img-icon" src="assets/composer-expert-brain-figma.svg" alt="" aria-hidden="true">',
    mcp: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M2.6 11.3 10.8 3.2a3.54 3.54 0 0 1 5 5L11 13"/><path d="m13.2 5.7-5.4 5.4a3.5 3.5 0 0 0 4.9 4.9l5.3-5.3"/><path d="M15.8 8.2a3.54 3.54 0 0 1 5 5l-7.7 7.7 1.7 1.7"/></svg>',
  };
  function renderQuickAddOverflowMenu(trigger) {
    const composerRoot = trigger.closest('.conversation-composer, .composer, .fullscreen-chat');
    const hiddenButtons = Array.from(trigger.closest('.composer-quick-add').querySelectorAll('.composer-quick-add-trigger'))
      .filter(button => !button.hidden && !button.getClientRects().length);
    let hasTopGroup = false;
    let agentGroupDivided = false;
    const capabilityHtml = hiddenButtons
      .map(button => {
        const kind = button.dataset.quickAdd;
        const isTopGroup = kind === 'knowledge' || kind === 'expert';
        if (isTopGroup) hasTopGroup = true;
        const needsDivider = !isTopGroup && hasTopGroup && !agentGroupDivided;
        if (needsDivider) agentGroupDivided = true;
        const dividerAttr = needsDivider ? ' data-divider' : '';
        const activeKnowledge = kind === 'knowledge' && button.dataset.enabled === 'true' ? ` data-enabled="true" aria-label="${esc(button.getAttribute('aria-label'))}"` : '';
        const label = esc(button.querySelector('span:last-child')?.textContent.trim() || '');
        return `<button class="row-menu-item" type="button" role="menuitem" data-overflow-quick-add="${kind}"${dividerAttr}${activeKnowledge}>${overflowIcons[kind] || ''}<span>${label}</span></button>`;
      })
      .join('');
    let modelHtml = '';
    const checkSvg = '<svg class="ic composer-overflow-check" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';
    const modelPicker = composerRoot?.querySelector('.conversation-model-picker');
    const modelSelect = modelPicker?.querySelector('select.model-btn');
    const homeModelBtn = composerRoot?.querySelector('.composer-right > .model-btn');
    if (modelPicker && modelSelect && !modelPicker.getClientRects().length) {
      modelHtml = Array.from(modelSelect.options).map((option, idx) => {
        const checked = option.value === modelSelect.value;
        const dividerAttr = idx === 0 && capabilityHtml ? ' data-divider' : '';
        const leadIcon = option.value === 'auto'
          ? '<span class="ic" aria-hidden="true"></span>'
          : '<img class="ic composer-overflow-img-icon" src="assets/deepseek-model.svg" alt="" aria-hidden="true">';
        return `<button class="row-menu-item composer-overflow-model-item" type="button" role="menuitemradio" aria-checked="${checked}" data-overflow-model="${esc(option.value)}"${dividerAttr}>${leadIcon}<span>${esc(option.textContent.trim())}</span>${checkSvg}</button>`;
      }).join('');
    } else if (homeModelBtn && !homeModelBtn.getClientRects().length) {
      const currentHomeModel = homeModelBtn.dataset.model || 'auto';
      const homeOptions = [
        ['deepseek-v4.1-flash', 'DeepSeek-V4.1-Flash', '<img class="ic composer-overflow-img-icon" src="assets/deepseek-model.svg" alt="" aria-hidden="true">'],
        ['auto', 'Auto', '<span class="ic" aria-hidden="true"></span>'],
      ];
      modelHtml = homeOptions.map(([val, text, leadIcon], idx) => {
        const dividerAttr = idx === 0 && capabilityHtml ? ' data-divider' : '';
        return `<button class="row-menu-item composer-overflow-model-item" type="button" role="menuitemradio" aria-checked="${val === currentHomeModel}" data-overflow-home-model="${val}" data-overflow-home-label="${text}"${dividerAttr}>${leadIcon}<span>${text}</span>${checkSvg}</button>`;
      }).join('');
    }
    quickAddOverflowMenu.innerHTML = capabilityHtml + modelHtml;
  }
  quickAddOverflowTriggers.forEach(trigger => {
    trigger.addEventListener('click', event => {
      event.stopPropagation();
      if (activeQuickAddOverflowTrigger === trigger && !quickAddOverflowMenu.hidden) { closeQuickAddOverflowMenu(); return; }
      closeQuickAddOverflowMenu();
      closeAddMenu();
      activeQuickAddOverflowTrigger = trigger;
      renderQuickAddOverflowMenu(trigger);
      quickAddOverflowMenu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      placeQuickAddOverflowMenu();
      quickAddOverflowMenu.querySelector('button')?.focus();
    });
  });
  quickAddOverflowMenu.addEventListener('click', event => {
    const modelItem = event.target.closest('[data-overflow-model]');
    if (modelItem) {
      const trigger = activeQuickAddOverflowTrigger;
      const select = trigger?.closest('.conversation-composer, .composer, .fullscreen-chat')?.querySelector('select.model-btn');
      if (select && select.value !== modelItem.dataset.overflowModel) {
        select.value = modelItem.dataset.overflowModel;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      closeQuickAddOverflowMenu(true);
      return;
    }
    const homeModelItem = event.target.closest('[data-overflow-home-model]');
    if (homeModelItem) {
      const trigger = activeQuickAddOverflowTrigger;
      const btn = trigger?.closest('.composer')?.querySelector('.composer-right > .model-btn');
      if (btn) {
        btn.dataset.model = homeModelItem.dataset.overflowHomeModel;
        btn.textContent = homeModelItem.dataset.overflowHomeLabel;
      }
      closeQuickAddOverflowMenu(true);
      return;
    }
    const item = event.target.closest('[data-overflow-quick-add]');
    if (!item) return;
    const trigger = activeQuickAddOverflowTrigger;
    const button = Array.from(trigger?.closest('.composer-quick-add').querySelectorAll('.composer-quick-add-trigger') || [])
      .find(candidate => candidate.dataset.quickAdd === item.dataset.overflowQuickAdd);
    closeQuickAddOverflowMenu();
    if (button) openDirectQuickAdd(button, trigger);
  });
  quickAddOverflowMenu.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    closeQuickAddOverflowMenu(true);
  });
  document.addEventListener('click', event => {
    if (!quickAddOverflowMenu.hidden && !quickAddOverflowMenu.contains(event.target) && !activeQuickAddOverflowTrigger?.contains(event.target)) closeQuickAddOverflowMenu();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !quickAddOverflowMenu.hidden) closeQuickAddOverflowMenu(true);
  });
  const quickAddOverflowObserver = new ResizeObserver(entries => {
    entries.forEach(({ target, contentRect }) => {
      const trigger = target.querySelector('.composer-quick-add-overflow-trigger');
      const compact = contentRect.width <= 560;
      if (!compact) {
        if (activeQuickAddOverflowTrigger === trigger) closeQuickAddOverflowMenu();
        if (directAddTrigger === trigger) closeAddMenu();
      } else {
        if (activeQuickAddOverflowTrigger === trigger && !quickAddOverflowMenu.hidden) {
          renderQuickAddOverflowMenu(trigger);
          placeQuickAddOverflowMenu();
        }
        if (target.contains(directAddTrigger) && !directAddTrigger.getClientRects().length) closeAddMenu();
      }
    });
  });
  quickAddOverflowObserver.observe(document.querySelector('.conversation-composer-wrap'));
  quickAddOverflowObserver.observe(document.querySelector('.hero .composer'));
  window.addEventListener('resize', placeQuickAddOverflowMenu);
  // Categories open on click and replace the first level in the same panel.
  addMenu.addEventListener('click', event => {
    event.stopPropagation();
    const kind = event.target.closest('[data-add-kind]')?.dataset.addKind;
    if (kind === 'goal') openGoalInput(activeAddTrigger);
    else if (['file', 'skill', 'expert', 'mcp'].includes(kind)) showAddSubmenu(kind, true);
  });
  addSubmenu.addEventListener('click', event => {
    event.stopPropagation();
    const enterpriseToggle = event.target.closest('.composer-knowledge-toggle');
    if (addMenuPage === 'knowledge' && enterpriseToggle) {
      const input = addTarget();
      // Use a stable anchor if toggling off removes the tag that opened the picker.
      if (directAddTrigger?.matches('.composer-knowledge-tag-open')) {
        directAddTrigger = knowledgeToolbarAnchor(directAddTrigger);
        directAddTrigger.setAttribute('aria-expanded', 'true');
      }
      const wasEnabled = input.knowledgeMode !== 'off';
      const beforeRect = addSubmenu.getBoundingClientRect();
      if (typeof addSubmenu.getAnimations === 'function') addSubmenu.getAnimations({ subtree: true }).forEach(anim => anim.cancel());
      toggleEnterpriseKnowledge(input);
      const isEnabled = input.knowledgeMode !== 'off';
      const canAnimate = !reducedMotion.matches && typeof addSubmenu.animate === 'function';
      if (canAnimate && wasEnabled !== isEnabled) {
        const list = addSubmenu.querySelector('.composer-knowledge-options');
        const divider = addSubmenu.querySelector('.composer-add-divider');
        if (isEnabled) {
          if (list) list.style.pointerEvents = '';
          renderAddList();
          const afterRect = addSubmenu.getBoundingClientRect();
          if (Math.abs(afterRect.height - beforeRect.height) > 1) {
            addSubmenu.animate(
              [
                { height: `${beforeRect.height}px`, top: `${beforeRect.top}px` },
                { height: `${afterRect.height}px`, top: `${afterRect.top}px` },
              ],
              { duration: 200, easing: 'cubic-bezier(.23, 1, .32, 1)' }
            );
            list?.animate(
              [
                { opacity: 0, transform: 'translateY(-4px)' },
                { opacity: 1, transform: 'translateY(0)' },
              ],
              { duration: 180, easing: 'cubic-bezier(.23, 1, .32, 1)' }
            );
            divider?.animate(
              [{ opacity: 0 }, { opacity: 1 }],
              { duration: 160, easing: 'ease-out' }
            );
          }
        } else {
          enterpriseToggle.setAttribute('aria-checked', 'false');
          if (list) list.hidden = true;
          if (divider) divider.hidden = true;
          placeAddSubmenu();
          const afterRect = addSubmenu.getBoundingClientRect();
          if (Math.abs(afterRect.height - beforeRect.height) > 1 && list) {
            list.hidden = false;
            list.style.pointerEvents = 'none';
            if (divider) divider.hidden = false;
            const panelAnim = addSubmenu.animate(
              [
                { height: `${beforeRect.height}px`, top: `${beforeRect.top}px` },
                { height: `${afterRect.height}px`, top: `${afterRect.top}px` },
              ],
              { duration: 180, easing: 'cubic-bezier(.23, 1, .32, 1)' }
            );
            const listAnim = list.animate(
              [
                { opacity: 1, transform: 'translateY(0)' },
                { opacity: 0, transform: 'translateY(-4px)' },
              ],
              { duration: 140, easing: 'ease-out', fill: 'forwards' }
            );
            const dividerAnim = divider?.animate(
              [{ opacity: 1 }, { opacity: 0 }],
              { duration: 120, easing: 'ease-out', fill: 'forwards' }
            );
            panelAnim.onfinish = () => {
              list.style.pointerEvents = '';
              if (addMenuPage === 'knowledge' && !addSubmenu.hidden && input.knowledgeMode === 'off') renderAddList();
              listAnim.cancel();
              dividerAnim?.cancel();
            };
            panelAnim.oncancel = () => {
              list.style.pointerEvents = '';
            };
          } else {
            renderAddList();
          }
        }
      } else {
        renderAddList();
      }
      addSubmenu.querySelector('.composer-knowledge-toggle')?.focus({preventScroll:true});
      input.dispatchEvent(new Event('input', { bubbles:true }));
      return;
    }
    const knowledgeOption = event.target.closest('[data-knowledge-name]');
    if (addMenuPage === 'knowledge' && knowledgeOption) {
      const input = addTarget();
      specifyKnowledge(input, knowledgeOption.dataset.knowledgeName);
      closeAddMenu();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      focusAddInput(input);
      return;
    }
    const libraryButton = event.target.closest('[data-add-library]');
    if (libraryButton) {
      const entry = addSubmenu._libraryEntries[Number(libraryButton.dataset.addLibrary)];
      attachLibraryFile(entry);
      return;
    }
    const installedButton = event.target.closest('[data-add-installed]');
    if (installedButton) {
      const name = addSubmenu._visibleInstalled[Number(installedButton.dataset.addInstalled)];
      if (name && !installedAddItems[addMenuPage].includes(name)) installedAddItems[addMenuPage].push(name);
      if (name && addMenuPage === 'mcp') toggleConnector(installedButton, addSubmenu);
      else if (name && addMenuPage === 'expert') {
        const fullscreenSite = activeAddTrigger === fullscreenChatAttach;
        selectExpert(name, activeAddTrigger);
        closeAddMenu();
        if (fullscreenSite) focusAddInput(prompt);
      } else if (name) appendAddReference(`skill:${name}`);
      return;
    }
    const dialogButton = event.target.closest('[data-add-open-dialog]');
    if (dialogButton) { openAddDialog(dialogButton.dataset.addOpenDialog); return; }
    const kind = event.target.closest('[data-add-kind]')?.dataset.addKind;
    if (kind === 'back') {
      if (addMenuPage === 'library') showAddSubmenu('file', true);
      else if (directAddTrigger) closeAddMenu(true);
      else {
        const previousPage = addMenuPage;
        hideAddSubmenu();
        addMenu.querySelector(`[data-add-kind="${previousPage}"]`)?.focus({preventScroll:true});
      }
    } else if (kind === 'local') addFileInput.click();
    else if (kind === 'library') showAddSubmenu('library', true);
  });
  addFileInput.addEventListener('change', () => {
    const files = Array.from(addFileInput.files || []);
    if (files.length && activeAddTrigger) {
      const input = addTarget();
      attachedLocalFiles.set(input, [...(attachedLocalFiles.get(input) || []), ...files]);
      if (input === conversationPrompt) {
        files.forEach(file => {
          const node = { name: file.name, type: file.type };
          selectedLibraryFiles.get(input).push({ node, chain: [node], localFile: file });
        });
        renderLibraryFileCards(input);
      } else {
        files.forEach(file => {
          input.value += `${input.value && !/\s$/.test(input.value) ? ' ' : ''}@${file.name} `;
        });
      }
      input.dispatchEvent(new Event('input', { bubbles: true }));
      closeAddMenu();
      focusAddInput(input);
    }
    addFileInput.value = '';
  });
  function toggleConnector(button, menu) {
    const name = menu._visibleInstalled[Number(button.dataset.addInstalled)];
    if (!name) return;
    const connectors = activeConnectors();
    if (connectors.has(name)) connectors.delete(name);
    else connectors.add(name);
    const input = addTarget();
    renderConnectorTray(input);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    button.classList.toggle('is-selected', connectors.has(name));
    button.setAttribute('aria-checked', String(connectors.has(name)));
  }
  addSubmenu.addEventListener('input', event => {
    if (event.target.matches('#composerAddSearch')) renderAddList(event.target.value.trim());
  });
  [addMenu, addSubmenu].forEach(menu => menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (directAddTrigger) closeAddMenu(true);
      else if (menu === addSubmenu && addMenuPage !== 'root') {
        const kind = addMenuPage === 'library' ? 'file' : addMenuPage;
        hideAddSubmenu();
        addMenu.querySelector(`[data-add-kind="${kind}"]`)?.focus();
      } else closeAddMenu(true);
    } else if (menu === addMenu && event.key === 'ArrowRight') {
      const kind = event.target.closest('[data-add-kind]')?.dataset.addKind;
      if (['file', 'skill', 'expert', 'mcp'].includes(kind)) { event.preventDefault(); showAddSubmenu(kind, true); }
    } else if (menu === addSubmenu && addMenuPage !== 'knowledge' && event.key === 'ArrowLeft') {
      event.preventDefault();
      if (directAddTrigger) { closeAddMenu(true); return; }
      const kind = addMenuPage === 'library' ? 'file' : addMenuPage;
      hideAddSubmenu();
      addMenu.querySelector(`[data-add-kind="${kind}"]`)?.focus();
    }
  }));
  document.addEventListener('click', event => {
    if (event.target === addFileInput) return;
    if ((!addMenu.hidden || !addSubmenu.hidden) && !addMenu.contains(event.target) && !addSubmenu.contains(event.target) && !quickAddOverflowMenu.contains(event.target) && !event.target.closest('.composer-add-trigger, .composer-quick-add-trigger, .composer-quick-add-overflow-trigger')) closeAddMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (!addMenu.hidden || !addSubmenu.hidden)) closeAddMenu(true);
  });
  window.addEventListener('resize', placeAddMenu);
  let fullscreenComposerWidth = 0;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width !== fullscreenComposerWidth) {
      fullscreenComposerWidth = entry.contentRect.width;
      sizeFullscreenInput();
    }
    if (activeAddTrigger === fullscreenChatAttach) placeAddMenu();
  }).observe(fullscreenChat);
  window.addEventListener('scroll', placeAddMenu, true);

  /* 首页与对话输入框共用的 / 快捷菜单；原型未接入的功能不伪装成已执行。 */
  const slashMenu = document.createElement('div');
  slashMenu.id = 'composerSlashMenu';
  slashMenu.className = 'composer-slash-menu';
  slashMenu.setAttribute('role', 'menu');
  slashMenu.setAttribute('aria-label', '快捷功能');
  slashMenu.hidden = true;
  document.body.appendChild(slashMenu);
  const slashInputs = [prompt, conversationPrompt];
  const slashCommands = [
    { id: 'goal', label: 'Goal', description: '设置为任务持续努力实现的目标', icon: 'goal' },
    { id: 'new-chat', label: '新对话', description: '开始一个新的对话', icon: 'new-chat' },
    { id: 'settings', label: '打开设置', description: '查看应用设置', icon: 'settings' },
    { id: 'skills-gallery', label: 'Skills 广场', description: '浏览并添加 Skills', icon: 'skill' },
    { id: 'create-command', label: '创建快捷指令', description: '管理自定义快捷指令', icon: 'write' },
    { id: 'update', label: '更新妙手', description: '检查并安装最新版本', icon: 'refresh' },
    { id: 'pet', label: '宠物', description: '唤起桌面宠物', icon: 'pet' },
  ];
  const slashIcons = {
    'new-chat': '<path d="M7.5 3.5h9A4.5 4.5 0 0 1 21 8v6.5a4.5 4.5 0 0 1-4.5 4.5h-1.7l-2.2 1.8a1 1 0 0 1-1.2 0L9.2 19H7.5A4.5 4.5 0 0 1 3 14.5V8a4.5 4.5 0 0 1 4.5-4.5Z"/><path d="M12 8.5v6M9 11.5h6"/>',
    settings: '<path d="M10.1 3.5Q10.3 3 10.9 3h2.2q.6 0 .8.5l1 2.2q.9.3 1.6.9l1.8-.9q.6-.3 1 .3l1.7 2.9q.3.6-.3 1l-1.8 1q.2 1.1 0 2.2l1.8 1q.6.4.3 1l-1.7 2.9q-.4.6-1 .3l-1.8-.9q-.7.6-1.6.9l-1 2.2q-.2.5-.8.5h-2.2q-.6 0-.8-.5l-1-2.2q-.9-.3-1.6-.9l-1.8.9q-.6.3-1-.3L3 15q-.3-.6.3-1l1.8-1q-.2-1.1 0-2.2l-1.8-1q-.6-.4-.3-1l1.7-2.9q.4-.6 1-.3l1.8.9q.7-.6 1.6-.9Z"/><circle cx="12" cy="12" r="3"/>',
    write: '<path d="M5 21h14M6 14l9.5-9.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/>',
    refresh: '<g transform="translate(0 -.5)"><path d="M20.5 10a9 9 0 1 0 .5 4M20.5 5.5V10H16"/></g>',
    pet: '<path d="M5 9.2V5.5l3.2 2.1a9.3 9.3 0 0 1 7.6 0L19 5.5v3.7a7.5 7.5 0 0 1 1.5 4.6c0 4.1-3.5 7-8.5 7s-8.5-2.9-8.5-7A7.5 7.5 0 0 1 5 9.2Z"/><path d="M9 14h.01M15 14h.01M12 16.6v.1"/>',
    shortcuts: '<path d="M6.96967 7.46967C7.26256 7.17678 7.73744 7.17678 8.03033 7.46967L12.0303 11.4697C12.3232 11.7626 12.3232 12.2374 12.0303 12.5303L8.03033 16.5303C7.73744 16.8232 7.26256 16.8232 6.96967 16.5303C6.67678 16.2374 6.67678 15.7626 6.96967 15.4697L10.4393 12L6.96967 8.53033C6.67678 8.23744 6.67678 7.76256 6.96967 7.46967Z" fill="currentColor" stroke="none"/><path d="M11.5 15.25C11.0858 15.25 10.75 15.5858 10.75 16C10.75 16.4142 11.0858 16.75 11.5 16.75H16.5C16.9142 16.75 17.25 16.4142 17.25 16C17.25 15.5858 16.9142 15.25 16.5 15.25H11.5Z" fill="currentColor" stroke="none"/><path d="M8.367 1.25H15.633C16.7251 1.24999 17.5906 1.24999 18.2883 1.30699C19.0017 1.36527 19.6053 1.48688 20.1565 1.76772C21.0502 2.22312 21.7769 2.94978 22.2323 3.84355C22.5131 4.39472 22.6347 4.99834 22.693 5.71173C22.75 6.40935 22.75 7.27484 22.75 8.36698V15.633C22.75 16.7252 22.75 17.5906 22.693 18.2883C22.6347 19.0017 22.5131 19.6053 22.2323 20.1565C21.7769 21.0502 21.0502 21.7769 20.1565 22.2323C19.6053 22.5131 19.0017 22.6347 18.2883 22.693C17.5906 22.75 16.7252 22.75 15.633 22.75H8.36698C7.27484 22.75 6.40935 22.75 5.71173 22.693C4.99834 22.6347 4.39472 22.5131 3.84355 22.2323C2.94978 21.7769 2.22312 21.0502 1.76772 20.1565C1.48688 19.6053 1.36527 19.0017 1.30699 18.2883C1.24999 17.5906 1.24999 16.7252 1.25 15.633V8.367C1.24999 7.27486 1.24999 6.40935 1.30699 5.71173C1.36527 4.99834 1.48688 4.39472 1.76772 3.84355C2.22312 2.94978 2.94978 2.22312 3.84355 1.76772C4.39472 1.48688 4.99834 1.36527 5.71173 1.30699C6.40935 1.24999 7.27486 1.24999 8.367 1.25ZM5.83388 2.80201C5.21325 2.85271 4.829 2.94909 4.52453 3.10423C3.913 3.41582 3.41582 3.913 3.10423 4.52453C2.94909 4.829 2.85271 5.21325 2.80201 5.83388C2.75058 6.46327 2.75 7.26752 2.75 8.4V15.6C2.75 16.7325 2.75058 17.5367 2.80201 18.1661C2.85271 18.7867 2.94909 19.171 3.10423 19.4755C3.41582 20.087 3.913 20.5842 4.52453 20.8958C4.829 21.0509 5.21325 21.1473 5.83388 21.198C6.46327 21.2494 7.26752 21.25 8.4 21.25H15.6C16.7325 21.25 17.5367 21.2494 18.1661 21.198C18.7867 21.1473 19.171 21.0509 19.4755 20.8958C20.087 20.5842 20.5842 20.087 20.8958 19.4755C21.0509 19.171 21.1473 18.7867 21.198 18.1661C21.2494 17.5367 21.25 16.7325 21.25 15.6V8.4C21.25 7.26752 21.2494 6.46327 21.198 5.83388C21.1473 5.21325 21.0509 4.829 20.8958 4.52453C20.5842 3.913 20.087 3.41582 19.4755 3.10423C19.171 2.94909 18.7867 2.85271 18.1661 2.80201C17.5367 2.75058 16.7325 2.75 15.6 2.75H8.4C7.26752 2.75 6.46327 2.75058 5.83388 2.80201Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/>',
  };
  const slashIcon = kind => kind === 'expert' ? addIcon('expert') : `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true">${addIcons[kind] || slashIcons[kind]}</svg>`;
  let slashInput = null;
  let slashMatch = null;
  let slashPage = 'root';
  let slashActive = 0;
  let slashDismissed = null;
  function slashToken(input) {
    if (input.selectionStart !== input.selectionEnd) return null;
    const before = input.value.slice(0, input.selectionStart);
    const match = /(^|\s)\/([^\s/]*)$/u.exec(before);
    return match ? { start: before.length - match[2].length - 1, end: before.length, query: match[2] } : null;
  }
  function closeSlashMenu(dismiss = false) {
    if (dismiss && slashInput && slashMatch) slashDismissed = { input: slashInput, start: slashMatch.start, text: slashInput.value };
    slashMenu.hidden = true;
    slashInput?.setAttribute('aria-expanded', 'false');
    slashInput?.removeAttribute('aria-activedescendant');
    slashInput = null;
    slashMatch = null;
    slashPage = 'root';
  }
  function placeSlashMenu() {
    if (!slashInput || slashMenu.hidden) return;
    const anchor = slashInput.closest('.composer-card, .conversation-composer').getBoundingClientRect();
    const bounds = win.getBoundingClientRect();
    const availableAbove = Math.max(120, anchor.top - bounds.top - 14);
    slashMenu.style.width = `${Math.min(anchor.width, bounds.width - 16)}px`;
    slashMenu.style.maxHeight = `${Math.min(320, availableAbove)}px`;
    const width = slashMenu.offsetWidth;
    const height = slashMenu.offsetHeight;
    slashMenu.style.left = `${Math.max(bounds.left + 8, Math.min(anchor.left, bounds.right - width - 8))}px`;
    slashMenu.style.top = `${Math.max(bounds.top + 8, anchor.top - height - 6)}px`;
  }
  function setSlashActive(index) {
    const options = [...slashMenu.querySelectorAll('[data-slash-action]')];
    if (!options.length) { slashInput?.removeAttribute('aria-activedescendant'); return; }
    slashActive = (index + options.length) % options.length;
    options.forEach((option, i) => option.classList.toggle('is-active', i === slashActive));
    slashInput?.setAttribute('aria-activedescendant', options[slashActive].id);
    options[slashActive].scrollIntoView({ block: 'nearest' });
  }
  function slashRow(id, label, description, icon, next = false) {
    return `<button id="slash-option-${id}" class="composer-slash-item" type="button" role="menuitem" tabindex="-1" data-slash-action="${id}"${next ? ' aria-haspopup="menu"' : ''}>${slashIcon(icon)}<span class="composer-slash-copy"><strong>${esc(label)}</strong><small>${esc(description)}</small></span>${next ? addIcon('chevron', 'composer-slash-chevron') : ''}</button>`;
  }
  function renderSlashMenu() {
    if (!slashInput) return;
    const query = slashPage === 'root' ? slashMatch.query.toLocaleLowerCase() : '';
    const matches = ({ label, description }) => `${label} ${description}`.toLocaleLowerCase().includes(query);
    let rows;
    if (slashPage === 'shortcuts') {
      rows = slashCommands.filter(matches).map(({ id, label, description, icon }) => slashRow(id, label, description, icon)).join('');
    } else if (slashPage === 'experts') {
      const selectedExpert = expertSelections.get(expertContext(slashInput));
      slashMenu._experts = installedAddItems.expert;
      rows = slashMenu._experts.map((name, index) => {
        const isTeam = teamDemo.findChoice(name)?.kind === 'team';
        const desc = expertDescriptions[name] || '协助完成专业任务';
        const isSelected = name === selectedExpert;
        return `<button id="slash-option-expert-${index}" class="composer-slash-item" type="button" role="menuitemradio" aria-checked="${isSelected}" tabindex="-1" data-slash-action="expert-${index}">${expertAvatar(name, true)}<span class="composer-slash-copy"><span class="expert-option-heading"><strong>${esc(name)}</strong>${isTeam ? expertTeamBadgeMarkup : ''}</span><small>${esc(desc)}</small></span>${isSelected ? '<span class="expert-selected-label">已选</span>' : ''}</button>`;
      }).join('');
    } else if (slashPage === 'skills') {
      slashMenu._skills = installedAddItems.skill;
      rows = slashMenu._skills.map((name, index) => slashRow(`skill-${index}`, name, '添加到当前对话', 'skill')).join('');
      rows += slashRow('manage-skills', '管理技能', '浏览并添加 Skills', 'skill');
    } else {
      rows = [
        { id: 'experts', label: '专家', description: '选择专家或专家团', icon: 'expert' },
        { id: 'skills', label: '技能', description: '选择已添加的 Skills', icon: 'skill' },
        { id: 'shortcuts', label: '快捷功能', description: '打开常用操作', icon: 'shortcuts' },
      ].filter(matches).map(({ id, label, description, icon }) => slashRow(id, label, description, icon, true)).join('');
      if (query && !rows) rows = slashCommands.filter(matches).map(({ id, label, description, icon }) => slashRow(id, label, description, icon)).join('');
    }
    slashMenu.innerHTML = `<div class="composer-slash-scroll">${rows || '<p class="composer-add-empty">没有匹配的功能</p>'}<p class="composer-slash-notice" role="status" aria-live="polite" hidden></p></div><span class="composer-slash-scroll-thumb" aria-hidden="true" hidden></span>`;
    slashMenu.classList.remove('is-scrolling');
    clearTimeout(slashMenu._scrollTimer);
    const scroller = slashMenu.querySelector('.composer-slash-scroll');
    const thumb = slashMenu.querySelector('.composer-slash-scroll-thumb');
    const syncSlashThumb = () => {
      const range = scroller.scrollHeight - scroller.clientHeight;
      if (range <= 1) { thumb.hidden = true; return; }
      thumb.hidden = false;
      const track = Math.max(24, slashMenu.clientHeight - 12);
      const thumbH = Math.min(track, Math.max(28, Math.round(track * (scroller.clientHeight / scroller.scrollHeight))));
      const travel = Math.max(0, track - thumbH);
      thumb.style.height = `${thumbH}px`;
      thumb.style.transform = `translateY(${6 + Math.round((scroller.scrollTop / range) * travel)}px)`;
    };
    scroller.addEventListener('scroll', () => {
      syncSlashThumb();
      slashMenu.classList.add('is-scrolling');
      clearTimeout(slashMenu._scrollTimer);
      slashMenu._scrollTimer = setTimeout(() => slashMenu.classList.remove('is-scrolling'), 650);
    }, { passive: true });
    slashActive = 0;
    setSlashActive(0);
    placeSlashMenu();
    syncSlashThumb();
  }
  function updateSlashMenu(input) {
    if (document.activeElement !== input || input.closest('.conversation-page')?.hidden) { if (slashInput === input) closeSlashMenu(); return; }
    const token = slashToken(input);
    if (!token || (slashDismissed?.input === input && slashDismissed.start === token.start && slashDismissed.text === input.value)) {
      if (slashInput === input) closeSlashMenu();
      return;
    }
    slashDismissed = null;
    if (slashInput !== input || slashMatch?.start !== token.start) {
      closeSlashMenu();
      closeAddMenu();
      slashInput = input;
      slashPage = 'root';
    }
    slashMatch = token;
    input.setAttribute('aria-expanded', 'true');
    slashMenu.hidden = false;
    renderSlashMenu();
  }
  function consumeSlashToken() {
    const input = slashInput;
    const { start, end } = slashMatch;
    closeSlashMenu();
    input.setRangeText('', start, end, 'start');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
    return input;
  }
  function activateSlashAction(action) {
    if (action === 'experts' || action === 'skills' || action === 'shortcuts') { slashPage = action; renderSlashMenu(); return; }
    if (action.startsWith('expert-')) {
      const name = slashMenu._experts[Number(action.slice(7))];
      if (name) {
        const input = consumeSlashToken();
        const trigger = input.closest('.composer-card, .conversation-composer').querySelector('.chip-agent') || input;
        selectExpert(name, trigger);
      }
      return;
    }
    if (action === 'manage-skills' || action === 'skills-gallery') {
      const input = consumeSlashToken();
      slashDialogTarget = input;
      activeAddTrigger = input.closest('.composer-card, .conversation-composer').querySelector('.composer-add-trigger');
      addMenuPage = 'skill';
      openAddDialog('skill');
      return;
    }
    if (action.startsWith('skill-')) {
      const name = slashMenu._skills[Number(action.slice(6))];
      if (name) { const input = consumeSlashToken(); addSkillTag(input, name); input.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    if (action === 'goal') {
      const input = consumeSlashToken();
      setGoalMode(input, true);
    } else if (action === 'new-chat') {
      consumeSlashToken();
      newTaskNav.click();
    } else {
      const notice = slashMenu.querySelector('.composer-slash-notice');
      notice.hidden = false;
      notice.textContent = '此功能暂未接入原型';
      placeSlashMenu();
    }
  }
  slashInputs.forEach(input => {
    input.setAttribute('aria-haspopup', 'menu');
    input.setAttribute('aria-controls', slashMenu.id);
    input.setAttribute('aria-expanded', 'false');
    input.addEventListener('input', event => { if (!event.isComposing) updateSlashMenu(input); });
    input.addEventListener('compositionend', () => updateSlashMenu(input));
    input.addEventListener('click', () => updateSlashMenu(input));
    input.addEventListener('keyup', event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) updateSlashMenu(input); });
    input.addEventListener('keydown', event => {
      if (slashMenu.hidden || slashInput !== input || event.isComposing) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); closeSlashMenu(true); }
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setSlashActive(slashActive + (event.key === 'ArrowDown' ? 1 : -1)); }
      else if (event.key === 'ArrowLeft' && slashPage !== 'root') { event.preventDefault(); slashPage = 'root'; renderSlashMenu(); }
      else if ((event.key === 'Enter' && !event.shiftKey) || (event.key === 'ArrowRight' && slashMenu.querySelectorAll('[data-slash-action]')[slashActive]?.hasAttribute('aria-haspopup'))) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const action = slashMenu.querySelectorAll('[data-slash-action]')[slashActive]?.dataset.slashAction;
        if (action) activateSlashAction(action);
      }
    }, true);
  });
  slashMenu.addEventListener('pointerdown', event => { if (event.target.closest('button')) event.preventDefault(); });
  slashMenu.addEventListener('pointermove', event => {
    const item = event.target.closest('[data-slash-action]');
    if (item && !item.classList.contains('is-active')) setSlashActive([...slashMenu.querySelectorAll('[data-slash-action]')].indexOf(item));
  });
  slashMenu.addEventListener('click', event => {
    const item = event.target.closest('[data-slash-action]');
    if (item) activateSlashAction(item.dataset.slashAction);
    else if (event.target.closest('[data-slash-back]')) { slashPage = 'root'; renderSlashMenu(); slashInput.focus(); }
  });
  document.addEventListener('pointerdown', event => {
    if (!slashMenu.hidden && !slashMenu.contains(event.target) && event.target !== slashInput) closeSlashMenu(true);
  });
  slashInputs.forEach(input => input.addEventListener('blur', () => {
    requestAnimationFrame(() => { if (slashInput === input && document.activeElement !== input && !slashMenu.contains(document.activeElement)) closeSlashMenu(); });
  }));
  window.addEventListener('resize', placeSlashMenu);
  window.addEventListener('scroll', event => { if (!slashMenu.contains(event.target)) placeSlashMenu(); }, true);

  // 目标使用输入框内的单次输入模式；发送时记录为当前任务目标，而非普通提问。
  function setGoalMode(input, enabled, focus = true) {
    const tag = input === conversationPrompt ? conversationGoalTag : homeGoalTag;
    tag.hidden = !enabled;
    const regularPlaceholder = input === conversationPrompt ? '继续对话' : siteComposer?.item ? '输入更改的内容' : '描述你的需求，输出专业结果';
    input.placeholder = enabled ? '描述具体的技术目标、约束与验收口径' : regularPlaceholder;
    if (input === prompt) {
      promptChip.hidden = enabled || !promptGuide;
      syncComposerTags(input);
      autoResize();
      refreshSendState();
    } else {
      syncComposerTags(input);
      resizeConversationPrompt();
    }
    if (enabled && focus) focusAddInput(input);
  }
  function openGoalInput(trigger) {
    if (!trigger) return;
    const input = trigger.closest('.conversation-page') ? conversationPrompt : prompt;
    closeAddMenu();
    setGoalMode(input, true);
  }
  document.querySelectorAll('.composer-goal-summary').forEach(trigger => trigger.addEventListener('click', () => openGoalInput(trigger)));
  document.querySelectorAll('.composer-goal-tag-clear').forEach(button => button.addEventListener('click', () => {
    const input = button.closest('.conversation-page') ? conversationPrompt : prompt;
    setGoalMode(input, false);
    focusAddInput(input);
  }));
  function handleComposerTagDelete(event) {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.altKey || event.metaKey) return;
    const input = event.currentTarget;
    if (input.selectionStart !== 0 || input.selectionEnd !== 0) return;
    if (event.key !== 'Backspace' && !(event.key === 'Delete' && input.value.length === 0)) return;
    const tags = input.parentElement.querySelector('.composer-inline-tags');
    const remove = Array.from(tags.querySelectorAll('.prompt-chip-clear, .composer-goal-tag-clear, [data-knowledge-remove], [data-skill-remove]'))
      .filter(button => !button.disabled && button.getClientRects().length > 0).at(-1);
    if (!remove) return;
    event.preventDefault();
    remove.click();
    input.focus();
  }
  [prompt, conversationPrompt].forEach(input => input.addEventListener('keydown', handleComposerTagDelete));

  function updateGoal(input, value) {
    if (input === conversationPrompt && activeConversationTask) {
      conversationGoals.set(activeConversationTask, value || null);
    } else if (value) conversationGoals.set(input, value);
    else conversationGoals.delete(input);
    if (input === conversationPrompt) {
      if (!summaryPopover.hidden) renderSummaryContents();
      return;
    }
    const summary = homeGoalSummary;
    summary.textContent = `目标 · ${value}`;
    summary.title = `设置新目标：${value}`;
    summary.setAttribute('aria-label', `设置新目标：${value}`);
    summary.hidden = !value;
  }

  /* ---------- 5.8 自定义模版：本机配置与可移植分享 ---------- */
  const templateDialog = document.getElementById('templateDialog');
  const templateList = document.getElementById('templateList');
  const templateForm = document.getElementById('templateForm');
  const templateToolbar = document.getElementById('templateToolbar');
  const templateImport = document.getElementById('templateImport');
  const templateStatus = document.getElementById('templateStatus');
  const templateStorageKey = 'catpaw-custom-templates-v1';
  let templates = [];
  let editingTemplateId = null;
  let templateDraftSource = null;
  let templateReturnFocus = null;

  function normalizeTemplate(value) {
    if (!value || typeof value !== 'object' || typeof value.title !== 'string' || typeof value.prompt !== 'string'
      || !value.title.trim() || !value.prompt.trim()) return null;
    const list = items => Array.isArray(items) ? items.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean).slice(0, 20) : [];
    return {
      id: crypto.randomUUID(), title: value.title.trim().slice(0, 60),
      description: typeof value.description === 'string' ? value.description.trim().slice(0, 120) : '',
      prompt: value.prompt.trim().slice(0, 10000), skills: list(value.skills).map(normalizeSkillName), mcps: list(value.mcps),
      expert: typeof value.expert === 'string' ? value.expert.trim().slice(0, 60) : '',
      resources: list(value.resources),
      sop: value.sop && ['whole', 'revision'].includes(value.sop.scope)
        ? { scope: value.sop.scope, when: String(value.sop.when || '').slice(0, 1000),
          inputs: String(value.sop.inputs || '').slice(0, 1000), steps: String(value.sop.steps || '').slice(0, 3000),
          checks: String(value.sop.checks || '').slice(0, 1000) } : null,
      source: value.source && typeof value.source === 'object' && typeof value.source.file === 'string'
        ? { file: value.source.file.slice(0, 180), type: String(value.source.type || '').slice(0, 30), task: String(value.source.task || '').slice(0, 80) }
        : null,
    };
  }
  const exampleTemplates = [
    { title: '每周经营复盘', description: '汇总指标变化，形成可执行的周度复盘', prompt: '汇总本周经营指标，对比上周和目标，找出关键变化与异常，分析可能原因，并按优先级列出下周行动。', skills: ['data-analysis', 'docx'], mcps: [], expert: '数据分析师', resources: [], example: true },
    { title: '项目资料整理', description: '把零散材料整理成目录和摘要', prompt: '按照项目、日期和文件类型整理资料，识别重复及缺失项，输出清晰的目录与重点内容摘要。', skills: ['document-summary'], mcps: ['文件系统连接器'], expert: '', resources: [], example: true },
    { title: '产品方案评审', description: '用固定检查项快速审阅新方案', prompt: '审阅产品方案，梳理用户场景、关键流程、异常分支、依赖与风险，并列出待确认问题和改进建议。', skills: ['product-analysis'], mcps: [], expert: '产品顾问', resources: [], example: true },
  ];
  try {
    const saved = localStorage.getItem(templateStorageKey);
    const stored = saved === null ? exampleTemplates : JSON.parse(saved);
    if (Array.isArray(stored)) templates = stored.map(value => {
      const item = normalizeTemplate(value);
      return item && { ...item, id: typeof value.id === 'string' ? value.id : item.id, example: value.example === true };
    }).filter(Boolean);
    if (saved === null) localStorage.setItem(templateStorageKey, JSON.stringify(templates));
  } catch (_) { /* 存储不可用时仍可在本次会话使用。 */ }

  function templateMessage(text) {
    templateStatus.textContent = text;
    templateStatus.hidden = !text;
  }
  function saveTemplates() {
    try { localStorage.setItem(templateStorageKey, JSON.stringify(templates)); return true; }
    catch (_) { templateMessage('当前环境无法持久保存，模版仅在本次页面会话中可用。'); return false; }
  }
  function renderTemplates() {
    templateList.innerHTML = templates.length ? templates.map(item => {
      const tags = [...(item.source ? [`来源 · ${item.source.file} · ${item.source.type || '文件'}`] : []),
        ...item.skills.map(name => `skill:${name}`), ...item.mcps.map(name => `MCP · ${name}`),
        ...(item.expert ? [`专家 · ${item.expert}`] : []), ...(item.resources.length ? [`资料 · ${item.resources.length} 项（仅本机）`] : [])];
      const sop = item.sop ? `<details class="template-sop-detail"><summary>${item.sop.scope === 'revision' ? '修改方法' : '任务方法'} · 查看步骤和验收标准</summary><p><strong>适用：</strong>${esc(item.sop.when)}</p><p><strong>需要：</strong>${esc(item.sop.inputs)}</p><p><strong>步骤：</strong>${esc(item.sop.steps)}</p><p><strong>验收：</strong>${esc(item.sop.checks)}</p></details>` : '';
      return `<article class="template-item" data-template-id="${esc(item.id)}"><div class="template-item-main"><span class="template-item-mark" aria-hidden="true">✳</span><div><h3>${esc(item.title)}${item.example ? '<span class="template-example-tag">示例</span>' : ''}</h3><p>${esc(item.description || item.prompt)}</p><div class="template-tags">${tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div></div>${sop}<div class="template-item-actions"><button type="button" data-template-action="use">使用</button><button type="button" data-template-action="edit">编辑</button><button type="button" data-template-action="duplicate">复制</button><button type="button" data-template-action="share">分享</button><button type="button" class="template-danger" data-template-action="delete">删除</button></div></article>`;
    }).join('') : '<div class="template-empty"><span aria-hidden="true">✳</span><h3>把常用流程变成自己的模版</h3><p>组合 Prompt、Skill、MCP、专家和资料；使用时仍可在输入框里调整。</p><button type="button" class="template-create" data-template-action="new">创建第一个模版</button></div>';
  }
  function showTemplateList() {
    templateForm.hidden = true;
    document.getElementById('templateSourceField').hidden = true;
    templateToolbar.hidden = false;
    templateList.hidden = false;
    editingTemplateId = null;
    templateDraftSource = null;
    renderTemplates();
  }
  function editTemplate(item = null) {
    templateMessage('');
    templateForm.reset();
    editingTemplateId = item?.id || null;
    templateDraftSource = item?.source || null;
    document.getElementById('templateSourceField').hidden = !templateDraftSource;
    templateForm.elements.sourceFile.value = templateDraftSource?.file || '';
    document.getElementById('templateFormTitle').textContent = item ? '编辑模版' : '新建模版';
    if (item) for (const name of ['title', 'description', 'prompt', 'skills', 'mcps', 'expert', 'resources']) {
      templateForm.elements[name].value = Array.isArray(item[name]) ? item[name].join('，') : item[name];
    }
    templateToolbar.hidden = true;
    templateList.hidden = true;
    templateForm.hidden = false;
    templateForm.elements.title.focus();
  }
  function createTemplateFromArtifact(node, chain) {
    if (!isArtifactNode(node)) return;
    const task = taskForArtifact(chain);
    const example = task && conversationExamples.get(task);
    const lastPrompt = example?.turns?.findLast(turn => turn.reply && /已完成|已整理/.test(turn.reply))?.prompt || example?.prompt || '';
    const promptDraft = lastPrompt ? `${lastPrompt}\n\n请生成${node.name.split('.').pop()?.toUpperCase() || '同类型'}产物。` : `参考${node.name}生成同类型产物。`;
    const source = { file: node.name, type: artifactType(node) || '文件', task: task?.querySelector('.task-name')?.textContent.trim() || '' };
    templateReturnFocus = document.activeElement;
    templateMessage('');
    templateDialog.showModal();
    editTemplate({ title: `${node.name.replace(/\.[^.]+$/, '')}生成流程`.slice(0, 60),
      description: `基于${node.name}的可编辑生成流程`, prompt: promptDraft,
      skills: [], mcps: [], expert: '', resources: [], source });
    templateDraftSource = source;
    document.getElementById('templateFormTitle').textContent = '从产物保存模版';
    templateMessage('请检查并删改 Prompt 和引用；仅保存生成方法与来源，不保存产物内容或完整对话。');
  }
  const sopDialog = document.getElementById('sopDialog');
  const sopForm = document.getElementById('sopForm');
  const sopEvidence = document.getElementById('sopEvidence');
  const sopFormStatus = document.getElementById('sopFormStatus');
  let sopScope = 'whole';
  let editingSopId = null;
  function editSopTemplate(item) {
    templateReturnFocus = null;
    templateDialog.close();
    editingSopId = item.id;
    sopScope = item.sop.scope;
    sopForm.reset();
    sopDialog.querySelector('#sopDialogTitle').textContent = '编辑已保存的方法';
    sopDialog.querySelector('.sop-scope').hidden = true;
    const values = { title: item.title, when: item.sop.when, inputs: item.sop.inputs,
      steps: item.sop.steps, checks: item.sop.checks, prompt: item.prompt };
    for (const [name, value] of Object.entries(values)) sopForm.elements[name].value = value;
    sopFormStatus.hidden = true;
    sopEvidence.innerHTML = '<strong>修改保存内容</strong><p>下次使用以这里确认后的版本为准；原对话和文件仍不会附带。</p>';
    sopDialog.showModal();
  }
  document.getElementById('sopClose').addEventListener('click', () => sopDialog.close());
  document.getElementById('sopCancel').addEventListener('click', () => sopDialog.close());
  sopDialog.addEventListener('click', event => { if (event.target === sopDialog) sopDialog.close(); });
  sopDialog.addEventListener('close', () => {
    if (editingSopId) {
      editingSopId = null;
      showTemplateList();
      templateDialog.showModal();
      templateDialog.querySelector('.template-close').focus();
    }
  });
  sopForm.addEventListener('submit', event => {
    event.preventDefault();
    const fields = sopForm.elements;
    const values = Object.fromEntries(['title', 'when', 'inputs', 'steps', 'checks', 'prompt'].map(name => [name, fields[name].value.trim()]));
    if (!values.prompt) {
      sopForm.querySelector('.sop-prompt').open = true;
      fields.prompt.focus();
      sopFormStatus.textContent = '请填写下次使用的任务指令。';
      sopFormStatus.hidden = false;
      return;
    }
    const previous = editingSopId ? templates.find(value => value.id === editingSopId) : null;
    const item = normalizeTemplate({
      title: values.title, description: values.when, prompt: values.prompt,
      skills: previous?.skills || [], mcps: previous?.mcps || [], expert: previous?.expert || '', resources: previous?.resources || [],
      sop: { scope: sopScope, when: values.when, inputs: values.inputs, steps: values.steps, checks: values.checks },
    });
    if (!item) return;
    if (previous) templates[templates.indexOf(previous)] = { ...item, id: previous.id };
    else templates.unshift(item);
    const persisted = saveTemplates();
    editingSopId = null;
    sopDialog.close();
    showTemplateList();
    templateMessage(persisted ? '已保存任务方法；再次使用时会回填可编辑指令，文件与原对话不会附带。' : '仅在本次页面会话中可用；存储失败，请不要将其视为已持久保存。');
    templateDialog.showModal();
  });
  document.getElementById('templateClose').addEventListener('click', () => templateDialog.close());
  templateDialog.addEventListener('click', event => { if (event.target === templateDialog) templateDialog.close(); });
  templateDialog.addEventListener('close', () => {
    if (templateReturnFocus?.isConnected) templateReturnFocus.focus();
    templateReturnFocus = null;
  });
  const splitTemplateField = value => value.split(/[,，\n]/).map(part => part.trim()).filter(Boolean);
  templateForm.addEventListener('submit', event => {
    event.preventDefault();
    const fields = templateForm.elements;
    const item = normalizeTemplate({
      title: fields.title.value, description: fields.description.value, prompt: fields.prompt.value,
      skills: splitTemplateField(fields.skills.value), mcps: splitTemplateField(fields.mcps.value),
      expert: fields.expert.value, resources: splitTemplateField(fields.resources.value),
      source: templateDraftSource && fields.sourceFile.value.trim() ? { ...templateDraftSource, file: fields.sourceFile.value.trim() } : null,
      sop: editingTemplateId ? templates.find(value => value.id === editingTemplateId)?.sop : null,
    });
    if (!item) return;
    if (editingTemplateId) {
      const index = templates.findIndex(value => value.id === editingTemplateId);
      if (index < 0) return;
      templates[index] = { ...item, id: editingTemplateId, example: templates[index].example };
    } else templates.unshift(item);
    templateMessage('模版已保存。');
    saveTemplates();
    showTemplateList();
  });
  templateDialog.addEventListener('click', event => {
    const button = event.target.closest('[data-template-action]');
    if (!button) return;
    const action = button.dataset.templateAction;
    const item = templates.find(value => value.id === button.closest('[data-template-id]')?.dataset.templateId);
    if (action === 'new') editTemplate();
    else if (action === 'back') showTemplateList();
    else if (action === 'import') templateImport.click();
    else if (item && action === 'edit') {
      if (item.sop) editSopTemplate(item);
      else editTemplate(item);
    }
    else if (item && action === 'duplicate') {
      templates.unshift({ ...item, id: crypto.randomUUID(), example: false, title: `${item.title}（副本）`.slice(0, 60), skills: [...item.skills], mcps: [...item.mcps], resources: [...item.resources], sop: item.sop ? { ...item.sop } : null });
      saveTemplates(); renderTemplates(); templateMessage('已复制模版。');
    } else if (item && action === 'delete') {
      if (!window.confirm(`删除模版「${item.title}」？此操作不能撤销。`)) return;
      templates = templates.filter(value => value.id !== item.id);
      saveTemplates(); renderTemplates(); templateMessage('模版已删除。');
    } else if (item && action === 'use') {
      if (item.sop && !conversationPage.hidden) setConversationOpen(false);
      const references = [...item.mcps.map(name => `@MCP:${name}`),
        ...(item.expert ? [`@专家:${item.expert}`] : []), ...item.resources.map(name => `@${name}`)];
      const inputHint = item.sop ? (item.sop.scope === 'revision' ? '[请添加待修改的初稿和必要资料]' : '[请添加这次任务所需的资料]') : '';
      prompt.value = `${inputHint ? `${inputHint}\n\n` : ''}${item.prompt}${references.length ? `\n\n${references.join(' ')}` : ''}`;
      setPromptGuide('');
      clearSkillTags(prompt);
      clearConnectorTags(prompt);
      item.skills.forEach(name => addSkillTag(prompt, name));
      autoResize(); refreshSendState();
      templateDialog.close();
      requestAnimationFrame(() => { prompt.focus(); prompt.setSelectionRange(prompt.value.length, prompt.value.length); });
    } else if (item && action === 'share') {
      if (!window.confirm('将导出模版 JSON（不是在线分享），包含任务指令、SOP 步骤与验收标准（如有）、Skill、MCP、专家名称及来源产物信息；资料引用不会导出。请检查内容不包含敏感信息。继续？')) return;
      const { title, description, prompt: instruction, skills, mcps, expert, source, sop } = item;
      const payload = { format: 'catpaw-template', version: 1, template: { title, description, prompt: instruction, skills, mcps, expert, source, sop } };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title.replace(/[\\/:*?"<>|]/g, '-')}-模版.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      templateMessage('分享文件已导出；本机资料引用未包含在内。');
    }
  });
  templateImport.addEventListener('change', async () => {
    const file = templateImport.files?.[0];
    if (!file) return;
    try {
      if (file.size > 100000) throw new Error('文件过大');
      const payload = JSON.parse(await file.text());
      if (payload.format !== 'catpaw-template' || payload.version !== 1) throw new Error('格式不匹配');
      const imported = normalizeTemplate(payload.template);
      if (!imported) throw new Error('缺少模版名称或 Prompt');
      imported.resources = [];
      templates.unshift(imported);
      saveTemplates(); renderTemplates(); templateMessage(`已导入「${imported.title}」，可先编辑再使用。`);
    } catch (error) { templateMessage(`导入失败：${error.message}`); }
    templateImport.value = '';
  });

  /* ---------- 6. 交通灯（侧边栏 / 主区两处） ---------- */
  document.querySelectorAll('.light.close').forEach((btn) => {
    btn.addEventListener('click', () => {
      win.style.transition = 'opacity .2s ease, transform .2s ease';
      win.style.opacity = '0';
      win.style.transform = 'scale(.98)';
      setTimeout(() => {
        win.style.opacity = '';
        win.style.transform = '';
      }, 700);
    });
  });

  artifactSelection = window.ArtifactEditingDemo.create({
    root:toolFilePreviewBody,
    htmlTitle:toolFilePreviewTitle,
    htmlHover:document.getElementById('htmlAnnotationHover'),
    pptCropButton:toolFilePptCrop,
    htmlCropButton:toolFileHtmlCrop,
    wordCropButton:toolFileWordComment,
    getWorkspace:currentFileWorkspace,
    getTask:()=>activeConversationTask,
    taskForArtifact,
    ensureTask:ensureArtifactConversation,
    onSend:stageFileAnnotation,
    onStage:ref => stageFileAnnotation(ref, false),
    captureAnnotationAnchor:annotationMarkers.capture,
    onAnnotationEditorChange:updateAnnotationMarkers,
    onTextEdit(hit, ref) {
      if (ref.node?.preview?.kind === 'html') savePreviewHtml(hit, ref.node.preview);
    },
    renderWorkspace:renderToolFileWorkspace,
    referencesChanged() {
      refreshFullscreenInput();
      syncInterventionComposer();
      syncAnnotationMarkers();
    },
    focusComposer:()=>{
      const item=currentFileWorkspace();
      const owner=taskForArtifact(item?.chain);
      if(owner && (conversationPage.hidden || owner!==activeConversationTask)) setConversationOpen(true,owner);
      const input=fullscreenChat.hidden ? conversationPrompt : fullscreenChatInput;
      input.focus();
    },
    openReference:ref=>{
      if (ref.node === currentFileWorkspace()?.node) ensureArtifactConversation(ref.task);
      else if(ref.task && (conversationPage.hidden || activeConversationTask!==ref.task)) setConversationOpen(true,ref.task);
      openArtifactPreview(ref.node,ref.chain);
    },
    feedback:showConversationFeedback,
  });

  /* 初始化 */
  autoResize();
  refreshSendState();
  refreshClipped();
  let activeSidebarPage = null;
  let marketPage = null;
  let appsPage = null;
  let libraryPage = null;
  function showSidebarPage(page) {
    if (activeSidebarPage && activeSidebarPage !== page) activeSidebarPage.close();
    activeSidebarPage = page;
    content.hidden = Boolean(page);
    refreshAnnotationTag();
  }
  function enterSidebarPage(page) {
    setScheduledPageMode(false);
    setConversationOpen(false);
    setRightPanel(null);
    showSidebarPage(page);
  }
  // Presentation scenes reuse the real interactions, and only play while their slide is active.
  if (strategyScene && window.CatPawStrategyScenes.scenes[strategyScene]) {
    const sceneParams = new URLSearchParams(window.location.search);
    const snapshotFrame = ((sceneParams.get('strategyPanel') === 'process' && strategyScene === '2.1' &&
      ['0', '4', '10'].includes(sceneParams.get('strategyFrame'))) ||
      (sceneParams.get('strategyPanel') === 'layout' && strategyScene === '3.1' &&
      ['0', '1', '2'].includes(sceneParams.get('strategyFrame')))) ? Number(sceneParams.get('strategyFrame')) : null;
    const processPanelMode = sceneParams.get('strategyPanel') === 'process' && strategyScene === '2.1';
    const embeddedProcessConversation = strategyScene === '2.1' && sceneParams.get('strategyPanel') === 'conversation' && window.parent !== window;
    const processVisibleFrames = window.CatPawStrategyScenes.scenes['2.1'].map(step=>step.frame);
    const frameReady = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const report = type => window.parent.postMessage({ type, scene: strategyScene }, '*');
    let greetingDemoCursor = null;
    let continuedGreetingText = '';
    let promptHoverFrame = null;
    let processPlanningTimer = null;
    const isProcessActionScene = ['2.1-2','2.1-3','2.1-4'].includes(strategyScene);
    const usesSpotlight = false;
    if (strategyScene === '2.1-5') document.documentElement.classList.add('strategy-flat-composer');
    let spotlightOverlay = null, spotlightSvg = null, spotlightMaskPath = null, spotlightFrame = null;
    function stopStrategySpotlight() {
      cancelAnimationFrame(spotlightFrame);
      spotlightFrame = null;
      if (spotlightOverlay) spotlightOverlay.hidden = !document.documentElement.classList.contains('slide-outer-backdrop');
    }
    function showStrategySpotlight(selector) {
      cancelAnimationFrame(spotlightFrame);
      if (!spotlightOverlay) {
        spotlightOverlay=document.createElement('div');
        spotlightOverlay.className='strategy-spotlight';
        spotlightOverlay.setAttribute('aria-hidden','true');
        spotlightSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        spotlightSvg.setAttribute('preserveAspectRatio','none');
        spotlightMaskPath=document.createElementNS('http://www.w3.org/2000/svg','path');
        spotlightMaskPath.setAttribute('fill-rule','evenodd');
        spotlightSvg.append(spotlightMaskPath);
        spotlightOverlay.append(spotlightSvg);
        document.body.append(spotlightOverlay);
      }
      spotlightOverlay.setAttribute('data-focus-target',selector);
      spotlightOverlay.hidden=false;
      let lastBounds='';
      const update=()=>{
        spotlightFrame=null;
        if(!strategyDemoActive)return;
        const target=document.querySelector(selector);
        const clip=target?.closest('.conversation-scroll')?.getBoundingClientRect();
        const viewport={width:window.innerWidth,height:window.innerHeight};
        const rect=target?.getBoundingClientRect();
        const focusRect=rect?{left:rect.left-8,right:rect.right+8,top:rect.top,bottom:rect.bottom}:null;
        const bounds=window.CatPawStrategyScenes.spotlightBounds(focusRect,viewport,clip);
        const path=window.CatPawStrategyScenes.spotlightPath(viewport,bounds,8);
        if(path!==lastBounds){
          spotlightSvg.setAttribute('viewBox',`0 0 ${viewport.width} ${viewport.height}`);
          spotlightMaskPath.setAttribute('d',path);
          lastBounds=path;
        }
        spotlightFrame=requestAnimationFrame(update);
      };
      update();
    }

    function ensureStrategyDemoCursor(host = document.body) {
      if (!greetingDemoCursor) {
        greetingDemoCursor = document.createElement('div');
        greetingDemoCursor.className = 'strategy-greeting-cursor';
        greetingDemoCursor.setAttribute('aria-hidden', 'true');
        greetingDemoCursor.innerHTML = '<svg viewBox="0 0 28 34" fill="none"><path d="M3 3v24l6-6 5 10 5-2-5-10h10L3 3Z" fill="#fff" stroke="#202020" stroke-width="1.8" stroke-linejoin="round"/></svg>';
      }
      // A modal is in the browser's top layer: its pointer must live inside it.
      if (greetingDemoCursor.parentElement !== host) host.append(greetingDemoCursor);
      return greetingDemoCursor;
    }
    function positionCaseReuseCursor(selector = null) {
      const cursor = ensureStrategyDemoCursor(caseDialog);
      const target = selector ? caseDialog.querySelector(selector) : caseDialogSkill;
      if (!target) return;
      if (selector === '.case-dialog-prompt-box') target.scrollIntoView({ block:'nearest', behavior:'instant' });
      const rect = target.getBoundingClientRect();
      cursor.hidden = false;
      cursor.classList.remove('is-clicking');
      cursor.classList.toggle('is-moving', Boolean(selector));
      cursor.style.setProperty('--cursor-x', `${selector === '#caseDialogPrimary' ? rect.left + rect.width / 2 - 3 : rect.left + 20}px`);
      cursor.style.setProperty('--cursor-y', `${selector ? rect.top + Math.min(rect.height / 2, 22) - 3 : rect.top - 25}px`);
      trackCaseReuseHover();
    }
    function trackCaseReuseHover() {
      cancelAnimationFrame(promptHoverFrame);
      const box=caseDialog.querySelector('.case-dialog-prompt-box');
      const endsAt=performance.now()+1200;
      const tick=now=>{
        promptHoverFrame=null;
        if(!strategyDemoActive||!caseDialog.open||!box||!greetingDemoCursor||greetingDemoCursor.hidden){
          box?.classList.remove('strategy-case-prompt-hover');
          caseDialogPrimary.classList.remove('strategy-case-primary-hover');
          return;
        }
        const bounds=box.getBoundingClientRect(),cursor=greetingDemoCursor.getBoundingClientRect();
        const x=cursor.left+3,y=cursor.top+3;
        box.classList.toggle('strategy-case-prompt-hover',x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom);
        const button=caseDialogPrimary.getBoundingClientRect();
        caseDialogPrimary.classList.toggle('strategy-case-primary-hover',x>=button.left&&x<=button.right&&y>=button.top&&y<=button.bottom);
        if(now<endsAt)promptHoverFrame=requestAnimationFrame(tick);
      };
      promptHoverFrame=requestAnimationFrame(tick);
    }
    function syncPromptDemoHover() {
      if (!greetingDemoCursor || greetingDemoCursor.hidden) return;
      const rect = greetingDemoCursor.getBoundingClientRect();
      const hovered = document.elementFromPoint(rect.left + 3, rect.top + 3)?.closest('#primaryPrompts [data-prompt-category]');
      primaryPromptButtons.forEach(button=>button.classList.toggle('strategy-prompt-hover',button===hovered));
    }
    function trackPromptDemoHover() {
      cancelAnimationFrame(promptHoverFrame);
      const endsAt = performance.now() + 1200;
      const tick = now => {
        promptHoverFrame = null;
        if (!strategyDemoActive) return;
        syncPromptDemoHover();
        if (now < endsAt) promptHoverFrame = requestAnimationFrame(tick);
      };
      promptHoverFrame = requestAnimationFrame(tick);
    }
    function positionPromptDemoCursor(category) {
      const cursor = ensureStrategyDemoCursor();
      const target = category ? primaryPromptButtons.find(button=>button.dataset.promptCategory===category) : primaryPrompts;
      const rect = target.getBoundingClientRect();
      cursor.hidden = false;
      cursor.classList.remove('is-clicking');
      cursor.classList.toggle('is-moving', Boolean(category));
      cursor.style.setProperty('--cursor-x', `${rect.left + (category ? rect.width * .42 : 24) - 3}px`);
      cursor.style.setProperty('--cursor-y', `${rect.top + (category ? rect.height * .45 : -28) - 3}px`);
      trackPromptDemoHover();
    }
    function positionGreetingDemoCursor(approach = false) {
      ensureStrategyDemoCursor();
      const rect = (approach ? prompt : card).getBoundingClientRect();
      const x = approach ? rect.left + Math.min(80, rect.width * .2) : Math.min(window.innerWidth - 40, rect.right - 24);
      const y = approach ? rect.top + Math.min(18, rect.height / 2) : Math.min(window.innerHeight - 40, rect.bottom + 35);
      greetingDemoCursor.hidden = false;
      greetingDemoCursor.classList.toggle('is-moving', approach);
      greetingDemoCursor.style.setProperty('--cursor-x', `${x - 3}px`);
      greetingDemoCursor.style.setProperty('--cursor-y', `${y - 3}px`);
    }
    let cancelAnnotationDrag=null;
    function animateAnnotationDrag(target,x,y,duration,pointerId=91){
      cancelAnnotationDrag?.();
      const cursor=ensureStrategyDemoCursor();
      const startX=parseFloat(cursor.style.getPropertyValue('--cursor-x'))||x;
      const startY=parseFloat(cursor.style.getPropertyValue('--cursor-y'))||y;
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return new Promise(resolve=>{
        let frame=null,start=null;
        cursor.style.transition='none';
        const finish=()=>{
          cancelAnimationFrame(frame);
          cursor.style.removeProperty('transition');
          cancelAnnotationDrag=null;
          resolve();
        };
        cancelAnnotationDrag=finish;
        const tick=now=>{
          if(!strategyDemoActive){finish();return;}
          start??=now;
          const progress=reduced?1:Math.min(1,(now-start)/duration);
          const eased=progress*progress*(3-2*progress);
          const clientX=startX+(x-startX)*eased,clientY=startY+(y-startY)*eased;
          cursor.style.setProperty('--cursor-x',`${clientX}px`);
          cursor.style.setProperty('--cursor-y',`${clientY}px`);
          target.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,buttons:1,pointerId,clientX,clientY}));
          if(progress===1)finish();else frame=requestAnimationFrame(tick);
        };
        frame=requestAnimationFrame(tick);
      });
    }
    function stopStrategyDemo() {
      cancelAnnotationDrag?.();
      if(recoverySceneTasks[strategyScene])recoveryDemos.get(recoverySceneTasks[strategyScene]).activate(false);
      if(['2.2','2.2-2','2.2-3'].includes(strategyScene))queueDemo.stop();
      strategyDemoActive = false;
      stopStrategySpotlight();
      cancelAnimationFrame(promptHoverFrame);
      promptHoverFrame = null;
      caseDialog.querySelector('.case-dialog-prompt-box')?.classList.remove('strategy-case-prompt-hover');
      caseDialogPrimary.classList.remove('strategy-case-primary-hover','strategy-case-primary-pressed');
      clearTimeout(processPlanningTimer);
      processPlanningTimer = null;
      document.documentElement.classList.remove('strategy-demo-active');
      clearTimeout(stageAutoTimer);
      clearTimeout(stageAdvanceTimer);
      stageAdvanceTimer = null;
      clearInterval(stageClockTimer);
      stageClockTimer = null;
      clearTimeout(promptTransitionTimer);
      clearTimeout(caseTransitionTimer);
      stopPromptHint();
      stopGreetingTyping();
      if (greetingDemoCursor) greetingDemoCursor.hidden = true;
      primaryPromptButtons.forEach(button=>button.classList.remove('strategy-prompt-hover'));
      document.documentElement.classList.remove('strategy-greeting-zoom','strategy-greeting-prime','strategy-greeting-continuation','strategy-reuse-arrival');
      document.querySelectorAll('.conversation-stage-demo.is-entering').forEach(panel => panel.classList.remove('is-entering'));
    }
    function resetStrategyDemo({restartTask = true} = {}) {
      strategyDemoActive = true;
      if(recoverySceneTasks[strategyScene]){
        const task=recoverySceneTasks[strategyScene],demo=recoveryDemos.get(task);
        demo.activate(false);
        demo.reset();
        conversationThreads.delete(task);
        if(activeConversationTask===task)activeConversationTask=null;
      }
      if(['2.2','2.2-2','2.2-3'].includes(strategyScene)){
        queueDemo.reset();
        conversationThreads.delete(interventionTask);
        conversationComposerDrafts.delete(interventionTask);
        if(activeConversationTask===interventionTask)activeConversationTask=null;
      }
      if (strategyScene.startsWith('2.4-')) {
        supplierDemo.reset();
        conversationThreads.delete(supplierComparisonTask);
        conversationComposerDrafts.delete(supplierComparisonTask);
        if (activeConversationTask === supplierComparisonTask) activeConversationTask = null;
      }
      document.documentElement.classList.add('strategy-demo-active');
      document.documentElement.dataset.theme = 'light';
      const processPreview=document.getElementById('strategyProcessPanel');
      if(processPreview){
        if(restartTask){delete processPreview.dataset.startedAt;delete processPreview.dataset.finishedAt;}
        processPreview.scrollTop=0;
      }
      if (greetingDemoCursor) greetingDemoCursor.className = 'strategy-greeting-cursor';
      document.querySelectorAll('.strategy-demo-focus').forEach(el => el.classList.remove('strategy-demo-focus'));
      caseReturnFocus = null;
      closeCaseDialog();
      if (disclosureSettings.open) disclosureSettings.close();
      disclosureMode = 'work';
      disclosureSettings.querySelector('[value="work"]').checked = true;
      document.querySelectorAll('dialog[open]').forEach(dialog => {
        if (dialog !== caseDialog && dialog !== disclosureSettings) dialog.close();
      });
      if (activeSidebarPage) showSidebarPage(null);
      if (scheduledEditDrawer.classList.contains('open')) setScheduledEditing(false);
      if (scheduledPageMode) setScheduledPageMode(false);
      if (isScheduledPanelOpen()) setScheduledPanelOpen(false);
      document.getElementById('expertWorkGroup')?.remove();
      setSummaryOpen(false);
      artifactSelection.clear();
      setConversationOpen(false);
      setWorkbench(false);
      if (restartTask || !embeddedProcessConversation) setCollapsed(false);
      preferredPanelWidths.file = null;
      if (selectedPromptCategory) setPromptCategory(selectedPromptCategory, false);
      prompt.value = '';
      clearSkillTags(prompt);
      clearConnectorTags(prompt);
      clearLibraryFileCards(prompt);
      setPromptGuide('');
      restoreHomeGreeting();
      autoResize();
      refreshSendState();
      stopPromptHint();
      if (restartTask || !embeddedProcessConversation) conversationThread.querySelector('.conversation-stage-demo')?.remove();
    }
    function selectStrategyCategory(category) {
      if (selectedPromptCategory !== category) setPromptCategory(category, false);
      // Commit the target layout before the deck reveals this iframe.
      clearTimeout(promptTransitionTimer);
      clearTimeout(caseTransitionTimer);
      primaryPrompts.classList.remove('is-transitioning');
      primaryPrompts.classList.add('has-selection');
      renderSecondaryPrompts(category);
      renderCases(currentScope);
      casesEl.classList.remove('is-changing');
    }
    function showStrategyProcess(frameIndex, thinking = false) {
      if (!embeddedProcessConversation || conversationPage.hidden || activeConversationTask !== conversationTask) {
        setConversationOpen(true, conversationTask);
      }
      let panel = conversationThread.querySelector('.conversation-stage-demo');
      if (!panel) {
        const example = conversationExamples.get(conversationTask);
        const request = example.turns.at(-1).prompt;
        const versionScene = ['3.3','3.3-2'].includes(strategyScene);
        const previousTurns = versionScene ? example.turns.slice(0,-1).map(({prompt,reply,attachments = []},index) => {
          const folder = FOLDERS.find(entry => entry.id === example.folderId);
          const files = attachments.map(name => {
            const node = folder.files.find(file => file.name === name);
            return node ? {node,chain:[folder,node]} : null;
          }).filter(Boolean);
          return renderConversationTurnTime(new Date(initialConversationTime(conversationTask, example.turns[index], index))) + renderUserMessage(prompt,files) +
            `<div class="conversation-message assistant-message"><div class="assistant-content"><article class="md conversation-reply">${renderMarkdown(reply)}</article>${renderEarlierTurnArtifacts(index)}</div></div>`;
        }).join('') : '';
        conversationThread.innerHTML = previousTurns + renderUserMessage(request, []) +
          `<div class="conversation-message assistant-message"><div class="assistant-content">${renderConversationStage()}</div></div>`;
        panel = conversationThread.querySelector('.conversation-stage-demo');
        conversationPrompt.value = '';
        resizeConversationPrompt();
        renderConversationTurnNav();
      }
      if (embeddedProcessConversation) {
        renderStrategyProcessPhase(panel, frameIndex, true);
        syncInterventionComposer();
        renderConversationTurnNav();
        return panel;
      }
      if (strategyScene === '2.1-4' && conversationStageFrames[frameIndex].stage === 'done') {
        panel.dataset.startedAt = String(Date.now() - 38000);
        delete panel.dataset.finishedAt;
      }
      updateConversationStage(panel, frameIndex, frameIndex === 0, thinking);
      return panel;
    }
    function reportProcessProgress(frameIndex,panel) {
      const frame=conversationStageFrames[frameIndex];
      const visibleOnly = processPanelMode || embeddedProcessConversation;
      const completed = conversationStageFrames.slice(1, frameIndex).flatMap((event, index) =>
        event.call && (!visibleOnly || processVisibleFrames.includes(index + 1)) ? [{id:index + 1, name:event.tool}] : []);
      const tools = {current:frame.call ? {id:frameIndex, name:frame.tool} : null, completed};
      window.parent.postMessage({type:'catpaw:scene-progress',scene:strategyScene,frame:frameIndex,planCompleted:frame.planCompleted,activity:frame.tool || (frame.stage==='checkpoint'?'阶段总结':''),status:panel?.querySelector('.stage-global-label')?.textContent || conversationGlobalStates[frame.globalState],tools},'*');
    }
    function showStrategyProcessSnapshot(frameIndex, live = false) {
      document.documentElement.classList.add('strategy-process-panel');
      document.documentElement.classList.toggle('strategy-process-live', live);
      let panel = document.getElementById('strategyProcessPanel');
      if (!panel) {
        panel = document.createElement('section');
        panel.id = 'strategyProcessPanel';
        panel.className = 'conversation-stage-demo';
        panel.setAttribute('aria-label', '任务进程设计 Demo');
        document.body.append(panel);
      }
      renderStrategyProcessPhase(panel, frameIndex, live);
      if (live) requestAnimationFrame(()=>{
        if(strategyDemoActive && panel.dataset.stageFrame===String(frameIndex))panel.scrollTop=frameIndex===0?0:panel.scrollHeight;
      });
    }
    function renderStrategyProcessPhase(panel, frameIndex, live) {
      if (live && !panel.dataset.startedAt) {
        panel.dataset.startedAt = String(Date.now());
      }
      if (live) {
        clearInterval(stageClockTimer);
        stageClockTimer = null;
        if (conversationStageFrames[frameIndex].stage === 'done' && !panel.dataset.finishedAt) panel.dataset.finishedAt = String(Date.now());
        if (!panel.dataset.finishedAt) stageClockTimer = setInterval(()=>{if(strategyDemoActive && panel.isConnected)updateStageClock(panel)},1000);
      }
      // Show the same real revision card as the version-history demo after completion.
      if (conversationStageFrames[frameIndex].stage === 'done') {
        if (!stageResultHistory.length) {
          const node = stageResultNode();
          stageResultHistory.push(structuredClone(node.preview.sheets));
          node.preview.sheets[0].rows.sort((a,b) => Number(b[4])/Number(b[3]) - Number(a[4])/Number(a[3]));
        }
      } else if (stageResultHistory.length) {
        stageResultNode().preview.sheets = stageResultHistory[0];
        stageResultHistory.length = 0;
      }
      panel.dataset.stageFrame = String(frameIndex);
      const planOpen = panel.dataset.planExpanded === undefined ? frameIndex === 0 : panel.dataset.planExpanded === 'true';
      const historyOpen = panel.querySelector('.stage-thinking-toggle')?.getAttribute('aria-expanded') === 'true';
      panel.innerHTML = renderConversationStageBody(frameIndex, planOpen, -1, historyOpen, processVisibleFrames);
      panel.classList.toggle('is-entering', frameIndex === 0 && !reducedMotion.matches);
      clearTimeout(processPlanningTimer);
      if (live && frameIndex===0 && !reducedMotion.matches) {
        const status=panel.querySelector('.stage-global-label');
        const thinking=panel.querySelector('.stage-thinking');
        status.textContent=conversationGlobalStates.thinking;
        thinking.dataset.globalState='thinking';
        processPlanningTimer=setTimeout(()=>{
          processPlanningTimer=null;
          if(!strategyDemoActive||panel.dataset.stageFrame!=='0')return;
          status.textContent=conversationGlobalStates.planning;
          thinking.dataset.globalState='planning';
          reportProcessProgress(0,panel);
        },1950);
      }
      if (live) updateStageClock(panel);
      else panel.querySelector('.stage-elapsed').textContent = formatStageElapsed(frameIndex === 0 ? 0 : frameIndex === 4 ? 18 : 48);
    }
    function reserveStrategySplit() {
      // Reserve a readable conversation column at the deck's fixed 1200 px viewport.
      // The normal adaptive layout would otherwise promote this preview to full screen.
      const sidebarWidth = parseFloat(getComputedStyle(win).getPropertyValue('--user-sidebar-w')) || 320;
      preferredPanelWidths.file = Math.max(360, win.clientWidth - sidebarWidth - 340);
    }
    function showStrategyArtifact(kind = 'ppt', expanded = false) {
      setConversationOpen(true, artifactEditingTask);
      if (!expanded) reserveStrategySplit();
      const example = conversationExamples.get(artifactEditingTask);
      const folder = FOLDERS.find(entry => entry.id === example.folderId);
      const node = folder.files.find(file => example.files.includes(file.name) && file.preview?.kind === kind);
      openArtifactPreview(node, [folder, node]);
      const item = currentFileWorkspace();
      item.referenceSlide = 2;
      item.pptSelection = null;
      item.pptToolsExpanded = false;
      renderToolFileWorkspace(item);
      setCollapsed(expanded || strategyScene === '3.1');
      setWorkbenchExpanded(expanded);
    }
    async function presentStrategyStep(step) {
      document.querySelectorAll('.strategy-demo-focus').forEach(el => el.classList.remove('strategy-demo-focus'));
      let processPanel = null;
      switch (step.action) {
        case 'home': break;
        case 'prompt-hover-ready': positionPromptDemoCursor(); break;
        case 'prompt-hover-move': positionPromptDemoCursor(step.category); break;
        case 'prompt-hover': syncPromptDemoHover(); break;
        case 'prompt-category-click':
          greetingDemoCursor?.classList.add('is-clicking');
          primaryPromptButtons.find(button=>button.dataset.promptCategory===step.category)?.click();
          break;
        case 'prompt-hover-end':
          cancelAnimationFrame(promptHoverFrame);
          promptHoverFrame = null;
          if (greetingDemoCursor) greetingDemoCursor.hidden = true;
          primaryPromptButtons.forEach(button=>button.classList.remove('strategy-prompt-hover'));
          break;
        case 'greeting': showGreetingBubble(); break;
        case 'greeting-resume':
          document.documentElement.classList.add('strategy-greeting-prime','strategy-greeting-zoom');
          prompt.focus({preventScroll:true});
          stopGreetingTyping();
          if(continuedGreetingText){
            currentGreetingMessage=continuedGreetingText;
            currentGreetingContext='default';
            lastGreetingByContext.set('default',continuedGreetingText);
          }
          greetingBubble.textContent=currentGreetingMessage;
          greetingBubble.setAttribute('aria-label',currentGreetingMessage);
          break;
        case 'greeting-zoom-out':
          if (greetingDemoCursor) {
            greetingDemoCursor.classList.remove('is-clicking', 'is-moving');
            greetingDemoCursor.hidden = true;
          }
          document.documentElement.classList.remove('strategy-greeting-prime');
          document.documentElement.classList.add('strategy-greeting-continuation');
          void win.offsetWidth;
          document.documentElement.classList.remove('strategy-greeting-zoom');
          break;
        case 'prompt-secondary-pointer': {
          const target=secondaryPrompts.querySelector(`[data-secondary-index="${step.index}"]`);
          const rect=target.getBoundingClientRect();
          const cursor=ensureStrategyDemoCursor();
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+rect.width*.45-3}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+rect.height*.5-3}px`);
          break;
        }
        case 'prompt-secondary-click':
          greetingDemoCursor?.classList.add('is-clicking');
          secondaryPrompts.querySelector(`[data-secondary-index="${step.index}"]`)?.click();
          break;
        case 'greeting-ready': positionGreetingDemoCursor(); break;
        case 'greeting-pointer': positionGreetingDemoCursor(true); break;
        case 'greeting-click':
          greetingDemoCursor?.classList.add('is-clicking');
          prompt.focus({ preventScroll: true });
          document.documentElement.classList.add('strategy-greeting-zoom');
          break;
        case 'category': selectStrategyCategory(step.category); break;
        case 'case':
          selectStrategyCategory(step.category || 'analyze');
          openCaseDialog(visibleCaseData(currentScope)[0]);
          // Automatic slide playback should not leave the dialog's initial focus ring on screen.
          caseDialogClose.blur();
          break;
        case 'case-preview-pointer': {
          cancelAnimationFrame(promptHoverFrame);
          promptHoverFrame = null;
          primaryPromptButtons.forEach(button=>button.classList.remove('strategy-prompt-hover'));
          const target=casesEl.querySelector(`[data-case-index="${step.index}"]`);
          const rect=target.getBoundingClientRect();
          const cursor=ensureStrategyDemoCursor();
          cursor.hidden=false;
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+rect.width*.5-3}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+rect.height*.35-3}px`);
          break;
        }
        case 'case-preview-press': greetingDemoCursor?.classList.add('is-clicking'); break;
        case 'case-preview-open': {
          const target=casesEl.querySelector(`[data-case-index="${step.index}"]`);
          target.click();
          target.classList.remove('is-selected');
          caseDialogClose.blur();
          if(greetingDemoCursor)greetingDemoCursor.hidden=true;
          break;
        }
        case 'case-reuse-ready': positionCaseReuseCursor(); break;
        case 'case-reuse-pointer': positionCaseReuseCursor(step.target); break;
        case 'case-reuse-press':
          greetingDemoCursor?.classList.add('is-clicking');
          caseDialogPrimary.classList.add('strategy-case-primary-pressed');
          break;
        case 'reuse':
          cancelAnimationFrame(promptHoverFrame);
          promptHoverFrame = null;
          caseDialog.querySelector('.case-dialog-prompt-box')?.classList.remove('strategy-case-prompt-hover');
          ensureStrategyDemoCursor().hidden = true;
          caseDialogPrimary.click();
          caseDialogPrimary.classList.remove('strategy-case-primary-hover','strategy-case-primary-pressed');
          document.documentElement.classList.add('strategy-reuse-arrival');
          break;
        case 'reuse-composer-pointer':
          positionGreetingDemoCursor(true);
          greetingDemoCursor?.classList.remove('is-clicking');
          break;
        case 'suggestion':
          selectStrategyCategory('create');
          secondaryPrompts.querySelector('[data-secondary-index="1"]').click();
          break;
        case 'background-four-agents':
          document.documentElement.classList.add('strategy-four-agents');
          backgroundDemoCounts.set(backgroundAgentTask,4);
          setConversationOpen(true,backgroundAgentTask);
          break;
        case 'process-compose':
          setConversationOpen(true, conversationTask);
          conversationThread.replaceChildren();
          conversationPrompt.value = conversationExamples.get(conversationTask).turns.at(-1).prompt;
          resizeConversationPrompt();
          renderConversationTurnNav();
          break;
        case 'process-send':
          conversationThread.innerHTML = renderUserMessage(conversationPrompt.value);
          conversationPrompt.value = '';
          resizeConversationPrompt();
          renderConversationTurnNav();
          break;
        case 'process':
          if (processPanelMode) showStrategyProcessSnapshot(step.frame, snapshotFrame === null);
          else processPanel = showStrategyProcess(step.frame, step.thinking);
          break;
        case 'process-focus': break;
        case 'mode-settings':
          processPanel = showStrategyProcess(4);
          disclosureSettings.showModal();
          break;
        case 'recovery-start':
          setConversationOpen(true,recoverySceneTasks[strategyScene]);
          break;
        case 'recovery-pointer': {
          const target=conversationPage.querySelector(step.field?`[data-clarify-field="${step.field}"]`:`[data-recovery-action="${step.target}"]`);
          if(!target)break;
          const cursor=ensureStrategyDemoCursor();
          const rect=target.getBoundingClientRect();
          cursor.hidden=false;
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+rect.width/2}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+rect.height/2}px`);
          break;
        }
        case 'recovery-fill':
          greetingDemoCursor?.classList.add('is-clicking');
          recoveryDemos.get(recoverySceneTasks[strategyScene]).fill(step.field,step.value);
          break;
        case 'recovery-act':
          greetingDemoCursor?.classList.add('is-clicking');
          recoveryDemos.get(recoverySceneTasks[strategyScene]).act(step.target);
          break;
        case 'recovery-end':
          if(greetingDemoCursor)greetingDemoCursor.hidden=true;
          break;
        case 'intervention-stream': {
          setConversationOpen(true,interventionTask);
          conversationPrompt.value='';
          resizeConversationPrompt();
          const cursor=ensureStrategyDemoCursor();
          const rect=conversationPrompt.getBoundingClientRect();
          cursor.hidden=false;
          cursor.style.setProperty('--cursor-x',`${rect.left+25}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+15}px`);
          break;
        }
        case 'intervention-pause':
          greetingDemoCursor?.classList.add('is-clicking');
          conversationSend.click();
          break;
        case 'intervention-resume':
          conversationSend.click();
          if(greetingDemoCursor)greetingDemoCursor.hidden=true;
          break;
        case 'intervention-draft-pointer': {
          const cursor=ensureStrategyDemoCursor();
          const rect=conversationPrompt.getBoundingClientRect();
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+35}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+15}px`);
          break;
        }
        case 'intervention-draft': {
          greetingDemoCursor?.classList.add('is-clicking');
          conversationPrompt.focus({preventScroll:true});
          conversationPrompt.value=window.CatPawQueueDemo.draft;
          resizeConversationPrompt();
          break;
        }
        case 'intervention-start': {
          setConversationOpen(true,interventionTask);
          const cursor=ensureStrategyDemoCursor();
          const rect=conversationPrompt.getBoundingClientRect();
          cursor.hidden=false;
          cursor.style.setProperty('--cursor-x',`${rect.left+25}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+15}px`);
          break;
        }
        case 'intervention-pointer': {
          const cursor=ensureStrategyDemoCursor();
          const rect=conversationSend.getBoundingClientRect();
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+rect.width/2-3}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+rect.height/2-3}px`);
          break;
        }
        case 'intervention-send':
          greetingDemoCursor?.classList.add('is-clicking');
          conversationSend.click();
          break;
        case 'intervention-guide-pointer': {
          const button=document.getElementById('conversationQueueGroup').querySelector('[data-queue-action="send"]');
          if(!button)break;
          const cursor=ensureStrategyDemoCursor(),rect=button.getBoundingClientRect();
          cursor.classList.remove('is-clicking');cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+rect.width/2-3}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+rect.height/2-3}px`);
          break;
        }
        case 'intervention-guide':
          document.getElementById('conversationQueueGroup').querySelector('[data-queue-action="send"]')?.click();
          if(greetingDemoCursor)greetingDemoCursor.hidden=true;
          break;
        case 'development':
          disclosureSettings.close();
          disclosureMode = 'development'; // This scene does not persist a user setting.
          disclosureSettings.querySelector('[value="development"]').checked = true;
          processPanel = showStrategyProcess(step.frame);
          break;
        case 'revision-start': {
          versionPreviewActive = true;
          if(stageResultHistory.length)stageResultNode().preview.sheets=stageResultHistory[0];
          stageResultHistory.length=0;
          showStrategyProcess(10);
          conversationThread.querySelector('[data-stage-sort]')?.click();
          conversationThread.querySelector('.stage-result')?.scrollIntoView({block:'center'});
          break;
        }
        case 'revision-compare': {
          const details=conversationThread.querySelector('.stage-revision-details');
          if(details)details.open=true;
          conversationThread.querySelector('.stage-revision')?.scrollIntoView({block:'center'});
          break;
        }
        case 'revision-undo':
          conversationThread.querySelector('[data-stage-undo]')?.click();
          conversationThread.querySelector('.stage-result')?.scrollIntoView({block:'center'});
          break;
        case 'result-file': {
          const example = conversationExamples.get(conversationTask);
          const folder = FOLDERS.find(entry => entry.id === example.folderId);
          const node = folder.files.find(file => file.name === '门店履约异常明细.xlsx');
          reserveStrategySplit();
          openArtifactPreview(node, [folder, node]);
          break;
        }
        case 'supplier-start': setConversationOpen(true, supplierComparisonTask); break;
        case 'supplier-confirm': conversationThread.querySelector('[data-quote-form="conditions"]')?.requestSubmit(); break;
        case 'supplier-focus': break;
        case 'supplier-metric': conversationThread.querySelector(`[data-quote-metric="${step.metric}"]`)?.click(); break;
        case 'supplier-pick':
          conversationThread.querySelector('[data-quote-choice="supplier"][value="a"]')?.click();
          conversationThread.querySelector(`[data-quote-choice="format"][value="${step.format}"]`)?.click();
          break;
        case 'supplier-follow-up': {
          const checkbox = conversationThread.querySelector('[data-quote-choice="follow-up"][value="sample"]');
          if (checkbox && !checkbox.checked) checkbox.click();
          break;
        }
        case 'supplier-generate': conversationThread.querySelector('[data-quote-form="result"]')?.requestSubmit(); break;
        case 'supplier-note':
          conversationPrompt.value = '请先确认样品与验收标准，再跟进交期。';
          resizeConversationPrompt();
          sendConversationMessage();
          break;
        case 'supplier-update': conversationThread.querySelector('.assistant-message:last-child [data-quote-generate]')?.click(); break;
        case 'artifact-conversation': setConversationOpen(true, artifactEditingTask); break;
        case 'artifact-side': showStrategyArtifact(step.kind); break;
        case 'artifact-full': showStrategyArtifact(step.kind, true); break;
        case 'annotation-pointer': {
          const target=document.querySelector(step.target);
          if(!target)break;
          const rect=target.getBoundingClientRect(),cursor=ensureStrategyDemoCursor();
          cursor.hidden=false;cursor.classList.remove('is-clicking');cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${rect.left+rect.width*(step.x??.5)}px`);
          cursor.style.setProperty('--cursor-y',`${rect.top+rect.height*(step.y??.5)}px`);
          break;
        }
        case 'annotation-click':
          greetingDemoCursor?.classList.add('is-clicking');
          document.querySelector(step.target)?.click();
          break;
        case 'annotation-draw': {
          const canvas=document.querySelector('.artifact-annotation-canvas');
          if(!canvas)break;
          const rect=canvas.getBoundingClientRect();
          const x=rect.left+rect.width*step.x,y=rect.top+rect.height*step.y;
          if(step.event==='pointermove'){
            await animateAnnotationDrag(canvas,x,y,1000);
            break;
          }
          greetingDemoCursor.style.setProperty('--cursor-x',`${x}px`);
          greetingDemoCursor.style.setProperty('--cursor-y',`${y}px`);
          canvas.dispatchEvent(new PointerEvent(step.event,{bubbles:true,button:0,buttons:step.event==='pointerup'?0:1,pointerId:91,clientX:x,clientY:y}));
          break;
        }
        case 'annotation-chat':
          fullscreenChatInput.focus({preventScroll:true});
          fullscreenChatInput.value=step.text;
          fullscreenChatInput.dispatchEvent(new Event('input',{bubbles:true}));
          break;
        case 'annotation-crop-start': {
          const slide=toolFilePreviewBody.querySelector('.reference-slide');
          const rect=slide.getBoundingClientRect();
          const x=rect.left+rect.width*.18,y=rect.top+rect.height*.25;
          const cursor=ensureStrategyDemoCursor();
          cursor.hidden=false;cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x',`${x}px`);
          cursor.style.setProperty('--cursor-y',`${y}px`);
          slide.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,clientX:x,clientY:y}));
          break;
        }
        case 'annotation-crop-drag': {
          const rect=toolFilePreviewBody.querySelector('.reference-slide').getBoundingClientRect();
          const x=rect.left+rect.width*step.x,y=rect.top+rect.height*step.y;
          await animateAnnotationDrag(document,x,y,1100);
          break;
        }
        case 'annotation-crop-end':
          document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0}));
          break;
        case 'annotation-comment': {
          document.querySelector('[data-selection-comment]')?.click();
          const input=document.querySelector('.artifact-comment-editor textarea');
          if(input){input.value=step.text;input.dispatchEvent(new Event('input',{bubbles:true}));}
          break;
        }
        case 'annotation-add':
          document.querySelector('[data-selection-add]')?.click();
          break;
        case 'select-page':
          showStrategyArtifact('ppt', true);
          toolFilePreviewBody.querySelector('.reference-slide').click();
          break;
        case 'edit-artifact-text':
          showStrategyArtifact('ppt', true);
          toolFilePreviewBody.querySelector('.ppt-element-hit')?.click();
          break;
        case 'reference-page':
          showStrategyArtifact('ppt', true);
          artifactSelection.referencePptPage();
          fullscreenChatInput.value = '请把这一页的区域差异讲得更清楚，保留原始数据。';
          fullscreenChatInput.dispatchEvent(new Event('input', {bubbles:true}));
          break;
        case 'reference-another':
          toolFilePreviewBody.querySelector('[data-reference-slide="4"]').click();
          artifactSelection.referencePptPage();
          fullscreenChatInput.value = '第 3 页突出区域差异，第 5 页补充对应行动，保留原始数据。';
          fullscreenChatInput.dispatchEvent(new Event('input', {bubbles:true}));
          break;
        case 'placement-inline-artifacts': {
          setConversationOpen(true, artifactShowcaseTask);
          const group = conversationThread.querySelector('.assistant-message:last-child .conversation-artifacts');
          group?.scrollIntoView({ block: 'center', behavior: 'instant' });
          break;
        }
        case 'placement-inline-pointer': {
          const btn = conversationThread.querySelector('.conversation-artifacts-more') ||
            conversationThread.querySelector('.assistant-message:last-child .conversation-artifact-card');
          if (!btn) break;
          const rect = btn.getBoundingClientRect();
          const cursor = ensureStrategyDemoCursor();
          cursor.hidden = false;
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x', `${rect.left + Math.min(rect.width * 0.45, 90)}px`);
          cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.5}px`);
          break;
        }
        case 'placement-inline-expand': {
          const btn = conversationThread.querySelector('.conversation-artifacts-more');
          greetingDemoCursor?.classList.add('is-clicking');
          btn?.click();
          if (greetingDemoCursor) greetingDemoCursor.hidden = true;
          break;
        }
        case 'placement-capsule-open': {
          setConversationOpen(true, expertAgentProcessTask);
          paintTeamTurn();
          conversationScroll.scrollTop = conversationScroll.scrollHeight;
          break;
        }
        case 'placement-capsule-expand': {
          const group = document.getElementById('expertWorkGroup');
          const toggle = group?.querySelector('.background-work-toggle, summary, [aria-expanded="false"]');
          if (toggle) {
            const rect = toggle.getBoundingClientRect();
            const cursor = ensureStrategyDemoCursor();
            cursor.hidden = false;
            cursor.classList.add('is-moving');
            cursor.style.setProperty('--cursor-x', `${rect.left + Math.min(rect.width * 0.4, 120)}px`);
            cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.5}px`);
            if (toggle.tagName === 'SUMMARY') toggle.parentElement.open = true;
            else if (toggle.getAttribute('aria-expanded') === 'false') toggle.click();
          }
          break;
        }
        case 'placement-capsule-inspect': {
          reserveStrategySplit();
          const mention = conversationThread.querySelector('.slt-dispatch-mention') ||
            document.querySelector('#expertWorkGroup .background-agent-capsule');
          mention?.click();
          if (greetingDemoCursor) greetingDemoCursor.hidden = true;
          break;
        }
        case 'placement-summary-open': {
          setRightPanel(null);
          setConversationOpen(true, overviewTask);
          setSummaryOpen(true);
          break;
        }
        case 'placement-summary-float': {
          setConversationOpen(true, overviewTask);
          renderToolTree();
          setRightPanel('tree');
          setSummaryOpen(true);
          break;
        }
        case 'nocode-gallery': {
          appsPage?.open();
          const firstCard = document.querySelector('.nocode-card');
          if (firstCard) {
            const rect = firstCard.getBoundingClientRect();
            const cursor = ensureStrategyDemoCursor();
            cursor.hidden = false;
            cursor.classList.remove('is-clicking');
            cursor.classList.add('is-moving');
            cursor.style.setProperty('--cursor-x', `${rect.left + rect.width * 0.5}px`);
            cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.45}px`);
          }
          break;
        }
        case 'nocode-open-editor': {
          if (greetingDemoCursor) greetingDemoCursor.hidden = true;
          reserveStrategySplit();
          appsPage?.openAnnotationDemo();
          setCollapsed(true);
          setWorkbenchExpanded(false);
          break;
        }
        case 'nocode-mobile-toggle': {
          const deviceBtn = document.querySelector('.nocode-editor [data-tool="device"]');
          if (deviceBtn) {
            const rect = deviceBtn.getBoundingClientRect();
            const cursor = ensureStrategyDemoCursor();
            cursor.hidden = false;
            cursor.classList.add('is-moving', 'is-clicking');
            cursor.style.setProperty('--cursor-x', `${rect.left + rect.width * 0.5}px`);
            cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.5}px`);
            deviceBtn.click();
          }
          break;
        }
        case 'annotation-scribble': {
          const canvas = document.querySelector('.artifact-annotation-canvas');
          if (!canvas) break;
          const rect = canvas.getBoundingClientRect();
          const pathPoints = [
            [0.14, 0.30], [0.24, 0.20], [0.44, 0.18], [0.62, 0.24],
            [0.68, 0.36], [0.58, 0.48], [0.36, 0.52], [0.16, 0.45],
            [0.13, 0.32], [0.22, 0.26]
          ];
          const cursor = ensureStrategyDemoCursor();
          cursor.hidden = false;
          const [sx, sy] = pathPoints[0];
          const startX = rect.left + rect.width * sx;
          const startY = rect.top + rect.height * sy;
          cursor.style.setProperty('--cursor-x', `${startX}px`);
          cursor.style.setProperty('--cursor-y', `${startY}px`);
          canvas.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, button: 0, buttons: 1, pointerId: 92, clientX: startX, clientY: startY,
          }));
          for (const [px, py] of pathPoints.slice(1)) {
            const cx = rect.left + rect.width * px;
            const cy = rect.top + rect.height * py;
            await animateAnnotationDrag(canvas, cx, cy, 95, 92);
          }
          const [ex, ey] = pathPoints.at(-1);
          canvas.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, button: 0, buttons: 0, pointerId: 92,
            clientX: rect.left + rect.width * ex, clientY: rect.top + rect.height * ey,
          }));
          break;
        }
        case 'annotation-fill-note': {
          const input = document.getElementById('artifactCommentInput') ||
            document.querySelector('.artifact-comment-editor textarea');
          if (input) {
            input.focus({ preventScroll: true });
            input.value = step.text;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
          break;
        }
        case 'library-home-ready': {
          document.querySelector('.library-page [data-library-section="quick"]')?.click();
          const rect = card.getBoundingClientRect();
          const cursor = ensureStrategyDemoCursor();
          cursor.hidden = false;
          cursor.classList.remove('is-moving', 'is-clicking');
          cursor.style.setProperty('--cursor-x', `${Math.max(330, rect.left - 32)}px`);
          cursor.style.setProperty('--cursor-y', `${Math.max(220, rect.top + 28)}px`);
          break;
        }
        case 'library-rail-pointer': {
          const nav = document.getElementById('libraryPageNav');
          if (!nav) break;
          const rect = nav.getBoundingClientRect();
          const cursor = ensureStrategyDemoCursor();
          cursor.hidden = false;
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x', `${rect.left + rect.width * 0.5 - 3}px`);
          cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.5 - 3}px`);
          break;
        }
        case 'library-rail-click': {
          const nav = document.getElementById('libraryPageNav');
          if (!nav) break;
          const cursor = ensureStrategyDemoCursor();
          cursor.hidden = false;
          cursor.classList.add('is-clicking');
          nav.click();
          break;
        }
        case 'library-personal-pointer': {
          const target = document.querySelector('.library-page [data-library-section="personal"]');
          if (!target) break;
          const rect = target.getBoundingClientRect();
          const cursor = ensureStrategyDemoCursor();
          cursor.hidden = false;
          cursor.classList.remove('is-clicking');
          cursor.classList.add('is-moving');
          cursor.style.setProperty('--cursor-x', `${rect.left + Math.min(rect.width * 0.45, 76) - 3}px`);
          cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.5 - 3}px`);
          break;
        }
        case 'library-open-personal': {
          if (document.querySelector('.library-page')?.hidden) libraryPage?.open();
          greetingDemoCursor?.classList.add('is-clicking');
          document.querySelector('.library-page [data-library-section="personal"]')?.click();
          break;
        }
        case 'library-batch-select': {
          if (greetingDemoCursor) greetingDemoCursor.hidden = true;
          const ids = [...document.querySelectorAll('.library-page tbody [data-library-select]')]
            .slice(0, 2)
            .map(box => box.dataset.librarySelect);
          ids.forEach(id => {
            const box = document.querySelector(`.library-page tbody [data-library-select="${CSS.escape(id)}"]`);
            if (box && !box.checked) {
              box.checked = true;
              box.dispatchEvent(new Event('change', { bubbles: true }));
            }
          });
          break;
        }
        case 'library-open-move': {
          const moveBtn = document.querySelector('.library-page [data-library-batch="move"]');
          if (moveBtn && !moveBtn.disabled) {
            moveBtn.click();
            document.querySelector('dialog[open] :focus')?.blur();
          }
          break;
        }
        case 'library-open-team': {
          libraryPage?.open();
          document.querySelector('.library-page [data-library-section="headquarters"]')?.click();
          break;
        }
        case 'library-open-wiki': {
          document.querySelector('.library-page [data-team-tab="wiki"]')?.click();
          break;
        }
        case 'library-select-topic': {
          const topics = [...document.querySelectorAll('.library-page .wiki-topic-btn[data-topic]')];
          const target = topics[1] || topics[0];
          if (target) {
            const rect = target.getBoundingClientRect();
            const cursor = ensureStrategyDemoCursor();
            cursor.hidden = false;
            cursor.classList.add('is-moving', 'is-clicking');
            cursor.style.setProperty('--cursor-x', `${rect.left + Math.min(rect.width * 0.5, 90)}px`);
            cursor.style.setProperty('--cursor-y', `${rect.top + rect.height * 0.5}px`);
            target.click();
          }
          break;
        }
        case 'scheduled-cluster-list': {
          setScheduledPageMode(true);
          break;
        }
        case 'scheduled-open-runs': {
          if (!scheduledPageMode) setScheduledPageMode(true);
          openScheduledOverviewTask(0);
          setScheduledPanelOpen(true);
          break;
        }
        case 'scheduled-open-drawer': {
          if (!isScheduledPanelOpen()) {
            if (!scheduledPageMode) setScheduledPageMode(true);
            openScheduledOverviewTask(0);
            setScheduledPanelOpen(true);
          }
          setScheduledEditing(true, 'edit');
          break;
        }
      }
      await frameReady();
      if (!strategyDemoActive) return;
      if (processPanel) {
        if (embeddedProcessConversation && step.frame === 0) conversationScroll.scrollTop = 0;
        else conversationScroll.scrollTop += processPanel.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top - 18;
      }
      if (isProcessActionScene && step.focus) {
        const target=conversationThread.querySelector(step.focus);
        if(target){
          const bounds=target.getBoundingClientRect(),clip=conversationScroll.getBoundingClientRect();
          if(bounds.top<clip.top+18||bounds.bottom>clip.bottom-18)conversationScroll.scrollTop+=bounds.top-clip.top-18;
        }
      }
      if (strategyScene.startsWith('2.4-') && step.focus) {
        const target = conversationThread.querySelector(step.focus);
        if (target) conversationScroll.scrollTop += target.getBoundingClientRect().top - conversationScroll.getBoundingClientRect().top - 22;
      }
      if(strategyScene==='1.3-2'&&step.action==='greeting-click')window.parent.postMessage({type:'catpaw:greeting-state',scene:strategyScene,greeting:currentGreetingMessage},'*');
      if (usesSpotlight && step.focus) showStrategySpotlight(step.focus);
      else if (step.focus && !isProcessActionScene) document.querySelector(step.focus)?.classList.add('strategy-demo-focus');
      if (step.action === 'process') {
        if(processPanelMode&&document.getElementById('strategyProcessPanel')?.dataset.stageFrame!==String(step.frame))return;
        if(embeddedProcessConversation&&(!processPanel?.isConnected||processPanel.dataset.stageFrame!==String(step.frame)))return;
        reportProcessProgress(step.frame,processPanelMode?document.getElementById('strategyProcessPanel'):processPanel);
      }
    }
    const player = window.CatPawStrategyScenes.createPlayer({
      scene: strategyScene, snapshotFrame, reset: resetStrategyDemo, present: presentStrategyStep,
      stop: stopStrategyDemo, ready: () => report('catpaw:scene-prepared'),
    });
    window.addEventListener('message', event => {
      if (event.source !== window.parent || event.data?.scene !== strategyScene) return;
      if (event.data.type === 'catpaw:scene-activate') {
        if(strategyScene==='1.3-3')continuedGreetingText=typeof event.data.greetingText==='string'&&Array.from(event.data.greetingText).length<=12?event.data.greetingText:'';
        player.activate();
      }
      if (event.data.type === 'catpaw:scene-preview') player.preview();
      if (event.data.type === 'catpaw:scene-deactivate') player.deactivate();
      if (event.data.type === 'catpaw:scene-seek' && (processPanelMode || embeddedProcessConversation) && [0,1,4,10].includes(event.data.frame)) {
        if(event.data.frame===1)player.seek(1,{endFrame:10});
        else player.seek(event.data.frame);
      }
    });
    document.addEventListener('keydown', event => {
      if (!strategyDemoActive || window.parent === window || embeddedProcessConversation || !['ArrowRight','ArrowDown','PageDown',' ','ArrowLeft','ArrowUp','PageUp','Home','End'].includes(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.parent.postMessage({ type: 'catpaw:scene-key', scene: strategyScene, key: event.key }, '*');
    }, true);
    window.addEventListener('pagehide', () => player.deactivate());
    stopStrategyDemo();
    report('catpaw:scene-ready');
    if (window.parent === window) requestAnimationFrame(() => player.activate());
  }
  document.querySelector('.sidebar-rail').addEventListener('click', event => {
    if (!event.target.closest('#capabilityPageNav, #libraryPageNav, #nocodePageNav')) showSidebarPage(null);
  }, true);
  // The capability marketplace shares the composer's installed lists.
  marketPage = window.CatPawCapabilityMarket?.create({
    host:win,
    onOpen() { enterSidebarPage(marketPage); },
    getOwned(kind) { return installedAddItems[kind] || []; },
    onInstall(item) {
      const list=installedAddItems[item.kind];
      if(list&&!list.includes(item.name))list.push(item.name);
    },
    getOtherItems(kind) {
      const names=[...new Set([...(installedAddItems[kind]||[]),...(galleryExamples[kind]||[])])];
      return names.map(name=>({kind,name,category:kind==='mcp'?'开发工具':'内容创作',status:installedAddItems[kind].includes(name)?'已添加':'可添加',tags:[],description:kind==='mcp'?'连接工作资料与常用工具，在对话中按需启用。':'添加技能，在对话中复用专业工作方法。',avatar:kind==='mcp'?connectorAvatar(name):addIcon('skill')}));
    },
    onUse(item) {
      document.getElementById('homeNav').click();
      if(item.kind==='expert')selectExpert(item.name);
      else if(item.kind==='skill')addSkillTag(prompt,item.name);
      else if(item.kind==='mcp'){selectedConnectors.get(prompt).add(item.name);renderConnectorTray(prompt);}
      if(item.example)prompt.value=item.example;
      prompt.dispatchEvent(new Event('input',{bubbles:true}));
      prompt.focus();
    },
  });
  // Fifth rail entry: NoCode websites and applications.
  siteComposer = window.CatPawNoCodeComposer?.create({
    prompt,
    fullscreenInput: fullscreenSiteInput,
    captureSelections() {
      const files = selectedLibraryFiles.get(prompt);
      const skills = selectedSkills.get(prompt);
      const connectors = selectedConnectors.get(prompt);
      const expert = expertSelections.get(null);
      const goal = conversationGoals.get(prompt);
      const goalMode = !homeGoalTag.hidden;
      if (!files.length && !skills.length && !connectors.size && !expert && !goal && !goalMode &&
          prompt.knowledgeMode === 'off' && !promptGuide) return null;
      return {
        files, skills, connectors, expert, goal, goalMode,
        knowledgeMode: prompt.knowledgeMode, knowledgeBases: prompt.knowledgeBases,
        guide: promptGuide, guideLabel: promptChipText.textContent, guideIcon: promptChipSourceIcon.innerHTML,
      };
    },
    restoreSelections(draft) {
      selectedLibraryFiles.set(prompt, draft?.files || []);
      selectedSkills.set(prompt, draft?.skills || []);
      selectedConnectors.set(prompt, draft?.connectors || new Set());
      if (draft?.expert) expertSelections.set(null, teamDemo.findChoice(draft.expert)?.name || draft.expert);
      else expertSelections.delete(null);
      updateExpertTriggers();
      setKnowledgeSelection(prompt, draft?.knowledgeMode || 'off', draft?.knowledgeBases);
      renderSkillTags(prompt);
      renderLibraryFileCards(prompt);
      renderConnectorTray(prompt);
      updateGoal(prompt, draft?.goal || '');
      setPromptGuide(draft?.guide || '', draft?.guideLabel || '', draft?.guideIcon || '');
      if (draft?.goalMode || !homeGoalTag.hidden) setGoalMode(prompt, Boolean(draft?.goalMode), false);
    },
    referencesChanged:syncAnnotationMarkers,
    renderReference: ref => artifactSelection.renderDraftCard(ref),
    locateReference(site, ref) {
      if (!site) return;
      const pane = showSiteAnnotationPage(site);
      artifactSelection.locateSite(pane.querySelector('.nocode-editor-screen'), ref);
    },
    syncTags: () => syncComposerTags(prompt),
    refresh() {
      autoResize();
      refreshSendState();
      if (fullscreenChat.hidden) refreshAnnotationTag();
      else refreshFullscreenInput();
    },
  });
  function siteConversationTask(site) {
    let task = siteConversationTasks.get(site.id);
    if (!task) {
      task = document.createElement('a');
      task.dataset.nocodeSiteId = site.id;
      const name = document.createElement('span');
      name.className = 'task-name';
      task.append(name);
      conversationExamples.set(task, {files:[], turns:[]});
      siteConversationTasks.set(site.id, task);
    }
    task.querySelector('.task-name').textContent = site.name;
    return task;
  }
  function stageSiteAnnotation(site, ref) {
    if (siteComposer.item?.id !== site.id) return false;
    if (fullscreenChat.hidden && !conversationPage.hidden) setConversationOpen(false);
    siteComposer.addReference(ref);
    return true;
  }
  function showSiteAnnotationPage(site) {
    let workspace = siteWorkspaceForSidebar();
    if (workspace?.site.id !== site.id) {
      openSiteEditor(site);
      workspace = siteWorkspaceForSidebar();
    }
    const page = workspace.pane.querySelector('[data-tool="page"]');
    if (page.getAttribute('aria-pressed') !== 'true') page.click();
    return workspace.pane;
  }
  function siteAnnotationContext(site, button, host) {
    return {
      button, host, fileName:site.name,
      onTextEdit(hit) {
        if (typeof site.html === 'string') savePreviewHtml(hit, site);
        else window.CatPawNoCodeEditor.saveStarterText(site, host, hit.textNode);
        appsPage.saveSiteContent(site);
      },
      onStage:ref => stageSiteAnnotation(site, ref),
      refreshDraftPreview(ref) {
        if (siteComposer.references.includes(ref)) siteComposer.renderReferences();
      },
      onSend(ref) {
        if (!stageSiteAnnotation(site, ref)) return false;
        (fullscreenChat.hidden ? prompt : fullscreenSiteInput).focus({preventScroll:true});
        return true;
      },
    };
  }
  function reopenSiteConversation(site) {
    if (siteComposer?.item?.id !== site.id || !siteConversationTasks.has(site.id) || canSubmitSiteDraft()) return;
    const task = siteConversationTask(site);
    if (conversationPage.hidden || activeConversationTask !== task) setConversationOpen(true, task, {keepFilePreview:true});
  }
  function openSiteEditor(site) {
    showSidebarPage(null);
    let workspace = openWorkspaces.find(item => item.kind === 'nocode' && item.site.id === site.id);
    if (!workspace) {
      openWorkspaces = openWorkspaces.filter(item => !(item.kind === 'file' && item.implicit && !item.node));
      const pane = document.createElement('section');
      workspace = { id: `nocode-${++workspaceSeq}`, kind: 'nocode', pane };
      pane.className = 'wb-pane nocode-workspace-pane';
      pane.dataset.pane = 'nocode';
      pane.dataset.workspaceId = workspace.id;
      workbench.append(pane);
      openWorkspaces.push(workspace);
    }
    if (!workspace.site || workspace.title !== site.name || workspace.site.html !== site.html || workspace.site.thumbnail !== site.thumbnail) {
      workspace.dispose?.();
      workspace.title = site.name;
      workspace.site = site;
      workspace.pane.setAttribute('aria-label', `网站编辑器：${site.name}`);
      workspace.dispose = window.CatPawNoCodeEditor.mount(workspace.pane, site, {
        onAnnotate(button, host) {
          artifactSelection.toggleSite(siteAnnotationContext(site, button, host));
        },
        onCancelAnnotation(host) { artifactSelection.cancelSite(host); },
        onResetAnnotation(host) { artifactSelection.resetForPreview(host); },
        onViewChange:syncAnnotationMarkers,
      });
    }
    document.getElementById('homeNav').setAttribute('aria-current', 'page');
    fileTreeVisible = false;
    workspace.sidebarCollapsed = true;
    workbenchExpanded = false;
    activateWorkspace(workspace.id);
    setRightPanel('tools');
    reopenSiteConversation(site);
    workspaceTabs.querySelector(`[data-workspace-tab="${workspace.id}"]`)?.focus({ preventScroll: true });
  }
  appsPage = window.CatPawNoCodePage?.create({
    host:win,
    onOpen() { enterSidebarPage(appsPage); },
    onEdit: openSiteEditor,
    onCreate() {
      document.getElementById('homeNav').click();
      prompt.value='帮我创建一个网站或应用，';
      prompt.dispatchEvent(new Event('input',{bubbles:true}));
      prompt.focus();
      prompt.setSelectionRange(prompt.value.length,prompt.value.length);
    },
  });
  const libraryConversations = new Map();
  const libraryConversationTurns = new Map([
    ['门店履约指标看板', ['把门店履约数据整理成网页看板。', '已生成看板页面，可以在浏览器中查看。']],
    ['复盘周五午市出餐超时', ['帮我复盘周五午市抽查的 30 单，下次开餐前该怎么准备？', '6 单超过 12 分钟，都出现在第二批烤盘换盘时。下次午市提前备齐第二批配菜，换盘时核对餐号，再抽查同时段的 30 单。']],
    ['对比湖滨店与运河店客流', ['比较湖滨店和运河店周四的午市、晚市客流。', '湖滨店午市 86 人、晚市 112 人；运河店午市 104 人、晚市 92 人。两店全天客流接近，高峰落在不同餐段。']],
    ['整理试营业晚班交接事项', ['把试营业晚班已完成和早班待跟进的事整理成一份交接记录。', '晚班已盘点 48 张取餐牌，更换了 2 号取餐屏的电源线。早班要在 09:30 前复测叫号，并核对 6 套儿童餐具是否到货。']],
    ['整理门店例会纪要和待办', ['整理本周例会纪要，把午市排队问题和后续待办列出来。', '本周例会复盘了午市排队情况。请各门店在周五前汇总高峰时段的等位记录。']],
    ['策划周六午市新品试吃活动', ['帮我安排周六午市的新品试吃，写清楚怎么收集反馈。', '每桌可以选一份试吃小碟。餐后请服务员记录顾客对口味和分量的反馈。']],
  ]);
  // Some sidebar rows have only a title. Use their saved source conversation when available.
  function ensureSearchableThread(task, sourceFileName) {
    if (conversationExamples.has(task)) return;
    const name = task.querySelector('.task-name').textContent.trim();
    const source = libraryConversationTurns.get(name);
    const turns = source ? [{
      prompt: source[0],
      reply: sourceFileName ? source[1] + '\n\n已整理为《' + sourceFileName + '》。' : source[1],
    }] : [];
    conversationExamples.set(task, { files: [], turns });
    if (!turns.length) {
      conversationThreads.set(task, '<p class="conversation-prototype-receipt">当前设备未保存这条对话的历史消息。</p>');
    }
    if (task.isConnected) {
      task.addEventListener('click', event => {
        if (event.target.closest('.row-acts')) return;
        event.preventDefault();
        setConversationOpen(true, task);
      });
    }
  }
  function openLibraryConversation(file) {
    const title = String(file.conversationTitle || '').trim();
    if (!title) return;
    const sidebarTask = [...document.querySelectorAll('.sidebar-scroll .task')].find(
      row => row.querySelector('.task-name')?.textContent.trim() === title
    );
    let task = sidebarTask || libraryConversations.get(title);
    if (!task) {
      task = document.createElement('a');
      task.dataset.libraryConversation = 'true';
      const name = document.createElement('span');
      name.className = 'task-name';
      name.textContent = title;
      task.append(name);
      libraryConversations.set(title, task);
    }
    ensureSearchableThread(task, file.name);
    showSidebarPage(null);
    setConversationOpen(true, task);
    conversationPrompt.focus({ preventScroll: true });
  }
  function getSearchConversation(task) {
    const title = task.querySelector('.task-name').textContent.trim();
    const example = conversationExamples.get(task);
    const allTurns = example?.turns ?? (example ? [example] : []);
    const turns = awaitingDemoPrompt(task) ? allTurns.slice(0, -1) : allTurns;
    const last = turns.at(-1);
    let updatedAt = initialConversationTime(task, last, turns.length - 1);
    let messages = turns.flatMap(turn => [turn.prompt, turn.reply]).filter(Boolean);
    if (!example) messages = libraryConversationTurns.get(title) || [];

    // Use rendered messages after a thread has been opened, including turns sent in this session.
    let thread;
    if (task === activeConversationTask) {
      thread = conversationThread;
    } else if (conversationThreads.has(task)) {
      const template = document.createElement('template');
      template.innerHTML = conversationThreads.get(task);
      thread = template.content;
    }
    if (thread) {
      const textNodes = thread.querySelectorAll('.user-message .message-bubble, .assistant-content .conversation-reply, .assistant-content .conversation-prototype-receipt');
      const rendered = Array.from(textNodes, node => node.textContent.trim()).filter(Boolean);
      if (rendered.length) messages = rendered;
      const lastTime = Array.from(thread.querySelectorAll('.conversation-turn-time[datetime]')).at(-1);
      if (lastTime) updatedAt = Date.parse(lastTime.dateTime);
    }
    return { task, title, messages, updatedAt };
  }

  const searchFileNodes = new Map();
  function getWorkspaceSearchFiles() {
    const defaultFolder = FOLDERS.find(entry => entry.id === 'default') || FOLDERS[0];
    const now = Date.now();
    const results = [];
    const pptNode = defaultFolder?.files?.find(entry => entry.name === '季度经营复盘.pptx');
    if (pptNode) {
      results.push({
        id: 'workspace-ppt-quarterly-review',
        title: pptNode.name,
        location: defaultFolder.name,
        iconSrc: 'assets/artifact-ppt.svg',
        updatedAt: now + 30000,
        node: pptNode,
        folder: defaultFolder,
      });
    }
    const pngNode = defaultFolder?.files?.find(entry => entry.name === '履约异常趋势.png');
    if (pngNode) {
      results.push({
        id: 'workspace-png-fulfillment-trend',
        title: pngNode.name,
        location: defaultFolder.name,
        iconSrc: 'assets/artifact-image.svg',
        updatedAt: now + 20000,
        node: pngNode,
        folder: defaultFolder,
      });
    }
    const drawnImages = [
      { id: 'workspace-img-expansion', title: '门店选址热力图.jpg', src: 'assets/case-covers/expansion.jpg', offset: 10000 },
      { id: 'workspace-img-trends', title: 'Q3经营趋势图.jpg', src: 'assets/case-covers/trends.jpg', offset: -60000 },
    ];
    for (const img of drawnImages) {
      let node = searchFileNodes.get(img.id);
      if (!node) {
        node = {
          name: img.title,
          type: 'png',
          preview: {
            kind: 'image',
            art: `<img src="${img.src}" alt="${img.title}" style="display:block;max-width:100%;max-height:100%;border-radius:12px;object-fit:contain">`,
          },
        };
        searchFileNodes.set(img.id, node);
      }
      results.push({
        id: img.id,
        title: img.title,
        location: defaultFolder?.name || '默认文件夹',
        iconSrc: 'assets/artifact-image.svg',
        updatedAt: now + img.offset,
        node,
        folder: defaultFolder,
      });
    }
    return results;
  }
  window.CatPawConversationSearch.bind({
    getConversations() {
      const tasks = document.querySelectorAll('#looseTasks .task, #folderGroups .task');
      return Array.from(tasks, getSearchConversation);
    },
    getFiles() {
      const workspaceFiles = getWorkspaceSearchFiles();
      const seenTitles = new Set(workspaceFiles.map(file => file.title));
      const libraryFiles = (libraryPage?.getSearchFiles() || [])
        .filter(file => !seenTitles.has(file.name))
        .map(file => {
          const extension = (file.name.match(/\.([^.]+)$/)?.[1] || file.kind || '').toLowerCase();
          const icon = Object.hasOwn(artifactIconByExtension, extension) ? artifactIconByExtension[extension] : 'doc';
          return {
            id: file.id, title: file.name, content: file.content || '',
            location: file.location, iconSrc: `assets/artifact-${icon}.svg`, updatedAt: file.visited || 0,
          };
        });
      return [...workspaceFiles, ...libraryFiles];
    },
    openFile(file) {
      if (!file) return false;
      showSidebarPage(null);
      if (scheduledPageMode) setScheduledPageMode(false);
      if (file.node) {
        const chain = [file.folder || { name: file.location || '默认文件夹', type: 'dir' }, file.node];
        openFileWorkspace(file.node, chain, { path: file.location || file.title, previewMode: 'rendered' });
        return true;
      }
      const ext = (file.title.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
      const preview = ext === 'html' || ext === 'htm'
        ? { kind: 'html', html: file.content || '' }
        : { kind: 'markdown', text: ext === 'md' ? (file.content || `# ${file.title}\n`) : `# ${file.title}\n\n${file.content || '暂无预览内容'}` };
      let node = searchFileNodes.get(file.id);
      if (!node) {
        node = { name: file.title, type: 'file', preview };
        searchFileNodes.set(file.id, node);
      } else {
        node.name = file.title;
        node.preview = preview;
      }
      const chain = [{ name: file.location || '文件', type: 'dir' }, node];
      openFileWorkspace(node, chain, { path: file.location || file.title, previewMode: 'rendered' });
      return true;
    },
    openConversation(task) {
      if (!task.isConnected) return;
      showSidebarPage(null);
      if (scheduledPageMode) setScheduledPageMode(false);
      ensureSearchableThread(task);
      task.click();
      conversationPrompt.focus({ preventScroll: true });
    },
    onHighlight(task) {
      document.querySelectorAll('.task.is-search-hover').forEach(el => {
        if (el !== task) el.classList.remove('is-search-hover');
      });
      if (!task || !task.isConnected) return;
      let expanded = false;
      const deviceSection = task.closest('.device-group.folded');
      if (deviceSection) {
        deviceSection.classList.remove('folded');
        deviceFoldedState.set(deviceSection.dataset.deviceId, false);
        deviceSection.querySelector('.device-group-toggle')?.setAttribute('aria-expanded', 'true');
        expanded = true;
      }
      const group = task.closest('.group.folded');
      if (group) {
        group.classList.remove('folded');
        group.querySelector('[data-toggle-group]')?.setAttribute('aria-expanded', 'true');
        expanded = true;
      }
      const moreWrap = task.closest('[data-more].hidden');
      if (moreWrap) {
        moreWrap.classList.remove('hidden');
        const expandBtn = moreWrap.parentElement?.querySelector('[data-expand]');
        if (expandBtn) {
          expandBtn.textContent = '收起';
          expandBtn.setAttribute('aria-expanded', 'true');
        }
        expanded = true;
      }
      if (task.closest('#folderGroups') && toggleFoldersSection?.getAttribute('aria-expanded') !== 'true') {
        setSectionExpanded(toggleFoldersSection, folderGroupsEl, true);
        expanded = true;
      }
      if (expanded) {
        updateToggleAllFolders();
        requestAnimationFrame(refreshClipped);
      }
      task.classList.add('is-search-hover');
      task.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
  });

  libraryPage = window.CatPawLibraryPage?.create({
    host:win,
    renderMarkdown,
    onOpen() { enterSidebarPage(libraryPage); },
    onOpenConversation: openLibraryConversation,
    onAddToTask(file) {
      document.getElementById('homeNav').click();
      attachLibraryFile({ node: file, chain: [file] }, prompt);
    },
    revealSidebarText, cancelSidebarTextMotion,
  });
  const startupParams = new URLSearchParams(location.search);
  const recoveryCase = startupParams.get('recoveryCase');
  const refreshingFailureDemo = recoveryCase === 'failure' && startupParams.size === 1 &&
    performance.getEntriesByType('navigation')[0]?.type === 'reload';
  const linkedRecoveryTask = recoveryCase === 'failure' ? failureRecoveryTask : extraRecoveryCases.find(item=>item.mode===recoveryCase)?.task;
  if (startupParams.has('expertTeam') || startupParams.has('sanlitun')) {
    setConversationOpen(true, expertTeamTask);
  } else if (refreshingFailureDemo || startupParams.has('browserControl')) {
    setConversationOpen(true, browserControlTask);
  } else if (linkedRecoveryTask) {
    setConversationOpen(true, linkedRecoveryTask);
  }
  if (new URLSearchParams(location.search).has('backgroundProcess')) setConversationOpen(true, backgroundProcessTask);
  if (new URLSearchParams(location.search).has('backgroundAgent')) setConversationOpen(true, backgroundAgentTask);
  const linkedWidgetCase = document.getElementById('widgetCase-' + new URLSearchParams(location.search).get('widgetCase'));
  if (linkedWidgetCase && widgetCases.has(linkedWidgetCase)) setConversationOpen(true, linkedWidgetCase);
  const annotationDemo = startupParams.get('annotationDemo');
  if (annotationDemo === 'nocode') appsPage.openAnnotationDemo();
  if (annotationDemo === 'html') {
    const example = conversationExamples.get(conversationTask);
    const folder = FOLDERS.find(entry => entry.id === example.folderId);
    const node = folder.files.find(file => file.name === '门店履约异常看板.html');
    setConversationOpen(true, conversationTask);
    openArtifactPreview(node, [folder, node], {fromConversation:true});
  }
})();
