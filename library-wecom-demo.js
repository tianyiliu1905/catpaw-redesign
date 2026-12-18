/* Enterprise WeChat (WeCom) document authorization, import, and demo controls for team libraries. */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'catpaw-wecom-auth';
  const MAX_BATCH_SELECT = 20;

  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  /* Colored WeCom brand/file icons (preserved across themes per design.md). */
  const wecomMenuBadge = `<svg class="wecom-menu-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
    <rect x="1.5" y="1.5" width="13" height="13" rx="3.5" fill="#267EF0"/>
    <path d="M4.6 5.3h6.8M4.6 8h6.8M4.6 10.7h4.3" stroke="#fff" stroke-width="1.35" stroke-linecap="round"/>
  </svg>`;

  const wecomQrBadge = `<svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#267EF0"/>
    <rect x="1.5" y="1.5" width="29" height="29" rx="6.5" stroke="#fff" stroke-width="2"/>
    <path d="M9.5 11h13M9.5 16h13M9.5 21h8.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`;

  const wecomLockIllustration = `<svg viewBox="0 0 56 56" width="56" height="56" fill="none" aria-hidden="true">
    <rect x="4" y="4" width="48" height="48" rx="14" fill="var(--wecom-illus-bg, rgba(38,126,240,.1))"/>
    <path d="M18 16.5A3.5 3.5 0 0 1 21.5 13h9.6c.9 0 1.8.4 2.5 1l4.4 4.4c.6.7 1 1.6 1 2.5v16.6A3.5 3.5 0 0 1 35.5 41h-14A3.5 3.5 0 0 1 18 37.5v-21Z" fill="#267EF0" fill-opacity=".16" stroke="#267EF0" stroke-width="1.7"/>
    <path d="M22.5 23h9M22.5 27.5h6.5" stroke="#267EF0" stroke-width="1.7" stroke-linecap="round"/>
    <rect x="30.5" y="29.5" width="12" height="9.5" rx="2.5" fill="var(--surface-bg)" stroke="#267EF0" stroke-width="1.7"/>
    <path d="M33.5 29.5v-2a3 3 0 0 1 6 0v2" stroke="#267EF0" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`;

  /* 24x24 outline icons from icon-preview.html */
  const icons = {
    close: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg>',
    more: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g></svg>',
    unlink: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.2 6H8.5a6 6 0 0 0 0 12h1.7M13.8 6h1.7a6 6 0 0 1 0 12h-1.7M5 5l14 14"/></svg>',
    search: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.7"/><path d="m15.95 15.95 4.55 4.55"/></svg>',
    refresh: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(0 -.5)"><path d="M20.5 10a9 9 0 1 0 .5 4M20.5 5.5V10H16"/></g></svg>',
    eye: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>',
    eyeOff: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/><path d="M4.5 4.5 19.5 19.5"/></svg>',
    chevronDown: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    check: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>',
    folder: '<img class="library-file-icon" src="assets/library-page/folder.svg" alt="">'
  };

  function wecomTypeIcon(kind) {
    const sheet = kind === 'sheet';
    return `<img class="library-file-icon wecom-doc-icon" src="${sheet ? 'assets/artifact-excel.svg' : 'assets/artifact-doc.svg'}" alt="${sheet ? '企微表格' : '企微文档'}">`;
  }

  /* Candidate WeCom online documents & spreadsheets returned by "选择文档" (Comment #2: docs & sheets only). */
  const remoteCatalog = [
    {
      remoteId: 'wecom-remote-shift',
      name: '华东区门店排班与交接规范',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaShiftRule2026',
      recentLabel: '今天 15:40',
      size: 18600,
      content: '# 华东区门店排班与交接规范\n\n## 排班原则\n工作日按午晚双高峰排班，周末及法定节假日提前 30 分钟补齐迎宾与传菜岗。单班次连续在岗不超过 8 小时。\n\n## 交接班核对项\n1. 收银备用金与异常退单登记表当面签字交接。\n2. 冷藏柜、冷冻柜温控巡检记录补齐。\n3. 客诉未结工单需在企微门店群同步当班店长。\n'
    },
    {
      remoteId: 'wecom-remote-ice-loss',
      name: '夏季冰饮原料损耗核算表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaIceLoss2026',
      recentLabel: '今天 11:20',
      size: 24200,
      content: '# 夏季冰饮原料损耗核算表\n\n| 原料名称 | 标准出杯量 | 本周实盘损耗率 | 预警阈值 | 责任岗位 |\n| --- | --- | --- | --- | --- |\n| 冷萃茉莉茶底 | 220 ml/杯 | 2.1% | 3.0% | 水吧早班 |\n| 鲜切香水柠檬 | 35 g/杯 | 4.6% | 4.0% | 备餐岗（需复核） |\n| 手作黑糖珍珠 | 50 g/杯 | 3.2% | 4.5% | 水吧晚班 |\n| 冷藏厚椰乳 | 80 ml/杯 | 1.8% | 2.5% | 水吧全天 |\n'
    },
    {
      remoteId: 'wecom-remote-q2-sop',
      name: '2026Q2 门店巡检 SOP',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaACcSOP2026Q2',
      recentLabel: '今天 09:35',
      size: 25190,
      content: '# 2026Q2 门店巡检 SOP\n\n## 巡检频次与打分标准\n区域督导每双周完成一次全项到店巡检，满分 100 分，低于 85 分需在 48 小时内提交整改照片。\n\n## 重点核查模块\n- **前厅动线**：候位叫号屏音量正常、菜单灯箱无缺货漏贴、餐桌翻台清洁不超过 3 分钟。\n- **后厨食安**：开封效期标签完整、生熟砧板分区存放、留样盒记录齐全。\n'
    },
    {
      remoteId: 'wecom-remote-complaint',
      name: '外卖差评回复与客诉升级指引',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaComplaint2026',
      recentLabel: '昨天 18:45',
      size: 16800,
      content: '# 外卖差评回复与客诉升级指引\n\n## 响应时效\n门店收到平台一星/二星评价后，值班经理须在 2 小时内完成电话回访并在后台实事求是回复。\n\n## 升级红线\n涉及异物、食安不适或疑似批量撒漏的订单，立即暂停同批次原料出品，并在 30 分钟内上报区域运营经理。\n'
    },
    {
      remoteId: 'wecom-remote-coldchain',
      name: '门店冷链温控每日巡查表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaColdChain2026',
      recentLabel: '昨天 15:10',
      size: 19400,
      content: '# 门店冷链温控每日巡查表\n\n| 设备编号 | 标准温区 | 09:00 开店前 | 15:00 午市后 | 21:30 闭店前 | 状态 |\n| --- | --- | --- | --- | --- | --- |\n| 1号前厅饮品冷藏柜 | 0–4 °C | 2.4 °C | 3.1 °C | 2.6 °C | 正常 |\n| 2号后厨肉品冷冻柜 | -18 °C 以下 | -20.2 °C | -19.5 °C | -20.0 °C | 正常 |\n| 3号备餐台沙拉冷井 | 0–5 °C | 3.0 °C | 4.2 °C | 3.5 °C | 正常 |\n'
    },
    {
      remoteId: 'wecom-remote-trial-review',
      name: '新店试营业首周复盘模板',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaTrialWeek2026',
      recentLabel: '12-15 16:30',
      size: 14900,
      content: '# 新店试营业首周复盘模板\n\n## 核心指标概览\n按日记录午晚市翻台率、平均出餐时长、退菜率及大众点评新增评价关键词。\n\n## 待办闭环表\n逐项列出设备调试、人员排班缺口与首批顾客高频反馈菜品。\n'
    },
    {
      remoteId: 'wecom-remote-supplier-score',
      name: '供应商季度考核评分表',
      wecomKind: 'sheet',
      wecomUrl: 'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaSupplierQ4',
      recentLabel: '12-14 10:15',
      size: 21500,
      content: '# 供应商季度考核评分表\n\n| 供应商 | 准时到货率 (40%) | 抽检合格率 (40%) | 售后响应 (20%) | 综合得分 |\n| --- | --- | --- | --- | --- |\n| 青禾生鲜供应链 | 99.2% | 99.5% | 96 分 | 98.7 |\n| 华东乳品直配中心 | 98.5% | 100% | 94 分 | 98.2 |\n| 绿源包材印务 | 95.0% | 98.0% | 90 分 | 95.2 |\n'
    },
    {
      remoteId: 'wecom-remote-restricted',
      name: '区域督导暗访原始记录',
      wecomKind: 'doc',
      wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaSecretAudit',
      recentLabel: '12-13 19:05',
      size: 12400,
      failReason: '原文档已关闭导出权限',
      content: ''
    }
  ];

  function loadAuth() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (parsed && ['unbound', 'credential_expired', 'unauthorized', 'auth_expired', 'authorized'].includes(parsed.status)) {
        return { status: parsed.status, botId: parsed.botId || 'bot_miaoshou_8842' };
      }
    } catch (_) { /* ignore storage parse issues */ }
    /* Default to passive 7-day auth expiration so the lightweight alert and recovery flow are immediately visible. */
    return { status: 'auth_expired', botId: 'bot_miaoshou_8842' };
  }

  function create({
    host,
    getSpaceInfo,
    getFolders,
    hasDuplicateInSpace,
    onImportBatch,
    onAuthChanged,
    onFeedback
  }) {
    let auth = loadAuth();
    let sessionAlertDismissed = false;
    let opener = null;
    let pendingIntent = null; /* null | { type: 'sync' | 'enableAuto', file, callback } */
    let currentSection = 'headquarters';
    let targetFolderId = null;

    /* Dialog UI internal state */
    let viewMode = 'bind'; /* 'bind' | 'grant' | 'import' | 'confirm-unbind' */
    let previousModeBeforeConfirm = 'import';
    let bindTab = 'qr'; /* 'qr' | 'manual' */
    let importTab = 'select'; /* 'select' | 'link' */
    let secretVisible = false;
    let botIdDraft = '';
    let secretDraft = '';
    let bindError = '';
    let bindNotice = '';
    let grantNotice = '';
    let searchQuery = '';
    let refreshedJustNow = false;
    let selectedRemoteIds = new Set();
    let autoUpdateChecked = false;
    let linkUrlDraft = '';
    let linkNameDraft = '';
    let linkError = '';
    let moreMenuOpen = false;
    let folderMenuOpen = false;

    function persistAuth() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(auth)); } catch (_) { /* ignore */ }
    }

    function setAuthStatus(status, botId) {
      auth = { status, botId: botId !== undefined ? botId : auth.botId };
      if (status === 'authorized') sessionAlertDismissed = false;
      if (status === 'auth_expired' || status === 'credential_expired') sessionAlertDismissed = false;
      persistAuth();
      onAuthChanged?.(auth);
    }

    function isAuthorized() {
      return auth.status === 'authorized';
    }

    function isPassivelyExpired() {
      return auth.status === 'auth_expired' || auth.status === 'credential_expired';
    }

    function alertMessage() {
      return auth.status === 'credential_expired'
        ? '企微机器人凭证已失效'
        : '企微授权已失效';
    }

    function shouldShowAlert(hasSelfAutoSyncDocs) {
      return Boolean(hasSelfAutoSyncDocs) && isPassivelyExpired() && !sessionAlertDismissed;
    }

    function dismissAlertForSession() {
      sessionAlertDismissed = true;
      onAuthChanged?.(auth);
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'library-wecom-dialog';
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-labelledby', 'libraryWecomDialogTitle');
    host.appendChild(dialog);

    const scrollTimers = new WeakMap();
    dialog.addEventListener('scroll', event => {
      const pane = event.target;
      if (!pane?.classList) return;
      pane.classList.add('is-scrolling');
      clearTimeout(scrollTimers.get(pane));
      scrollTimers.set(pane, setTimeout(() => pane.classList.remove('is-scrolling'), 650));
    }, { capture: true, passive: true });

    function modeForCurrentAuth() {
      if (auth.status === 'unbound' || auth.status === 'credential_expired') return 'bind';
      if (auth.status === 'unauthorized' || auth.status === 'auth_expired') return 'grant';
      return 'import';
    }

    function currentDestinationLabel() {
      const space = getSpaceInfo?.(currentSection) || { label: '团队资料库' };
      const folders = getFolders?.(currentSection) || [];
      const folder = folders.find(item => item.id === targetFolderId);
      return folder ? `${space.label} / ${folder.name}` : space.label;
    }

    function filteredCatalog() {
      const q = searchQuery.trim().toLowerCase();
      return q ? remoteCatalog.filter(doc => doc.name.toLowerCase().includes(q)) : remoteCatalog;
    }

    function renderBindView() {
      const isQr = bindTab === 'qr';
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <div class="wecom-dialog-title-row">
              <h2 id="libraryWecomDialogTitle">授权企业微信文档</h2>
              <button type="button" class="wecom-guide-link" data-wecom-guide>操作指引 <span aria-hidden="true">↗</span></button>
            </div>
            <p class="wecom-dialog-subtitle">绑定企微智能机器人后即可导入并同步企业微信文档</p>
          </div>
          <div class="wecom-dialog-head-actions">
            <button type="button" class="wecom-icon-btn" data-wecom-close aria-label="关闭弹窗">${icons.close}</button>
          </div>
        </header>
        <div class="wecom-dialog-tabs library-tabs" role="tablist" aria-label="绑定方式">
          <button type="button" role="tab" data-wecom-bind-tab="qr" aria-selected="${isQr}">扫码授权</button>
          <button type="button" role="tab" data-wecom-bind-tab="manual" aria-selected="${!isQr}">手动填写凭证</button>
        </div>
        ${isQr ? `
          <div class="wecom-dialog-body wecom-qr-body">
            <button type="button" class="wecom-qr-card" data-wecom-scan-qr aria-label="点击演示使用企业微信扫码完成绑定与授权" title="点击演示扫码完成授权">
              <img src="assets/scheduled-channel-qr.png" width="176" height="176" alt="企业微信机器人授权二维码">
              <span class="wecom-qr-center-badge">${wecomQrBadge}</span>
            </button>
            <p class="wecom-qr-prompt">请使用企业微信扫描二维码，创建或绑定智能机器人</p>
            <p class="wecom-qr-subhint">已有 Bot ID 与 Secret？可切换<button type="button" class="wecom-inline-link" data-wecom-bind-tab="manual">「手动填写凭证」</button></p>
            ${bindNotice ? `<p class="wecom-inline-notice" role="status">${escape(bindNotice)}</p>` : ''}
          </div>
        ` : `
          <form class="wecom-manual-form" data-wecom-manual-form novalidate>
            <div class="wecom-dialog-body wecom-form-body">
              <div class="wecom-field">
                <div class="wecom-field-label-row">
                  <label for="wecomBotIdInput">Bot ID <span class="wecom-required" aria-hidden="true">*</span></label>
                  <button type="button" class="wecom-inline-link" data-wecom-fill-sample>填入示例凭证</button>
                </div>
                <input id="wecomBotIdInput" class="wecom-input" name="botId" autocomplete="off" placeholder="请输入企业微信智能机器人的 Bot ID" value="${escape(botIdDraft)}" required>
              </div>
              <div class="wecom-field">
                <label for="wecomSecretInput">Secret <span class="wecom-required" aria-hidden="true">*</span></label>
                <div class="wecom-secret-wrap">
                  <input id="wecomSecretInput" class="wecom-input" name="secret" type="${secretVisible ? 'text' : 'password'}" autocomplete="off" placeholder="请输入机器人的 Secret" value="${escape(secretDraft)}" required>
                  <button type="button" class="wecom-secret-toggle" data-wecom-toggle-secret aria-label="${secretVisible ? '隐藏密钥' : '显示密钥'}" title="${secretVisible ? '隐藏密钥' : '显示密钥'}">${secretVisible ? icons.eyeOff : icons.eye}</button>
                </div>
                <small class="wecom-field-help">可在企业微信「智能机器人」配置页获取 Bot ID 与 Secret</small>
              </div>
              ${bindError ? `<p class="wecom-form-error" role="alert">${escape(bindError)}</p>` : ''}
              ${bindNotice ? `<p class="wecom-inline-notice" role="status">${escape(bindNotice)}</p>` : ''}
            </div>
            <footer class="wecom-dialog-footer">
              <div class="wecom-footer-actions">
                <button type="button" class="ds-button" data-wecom-close>取消</button>
                <button type="submit" class="ds-button primary">立即授权</button>
              </div>
            </footer>
          </form>
        `}`;
    }

    function renderHeadMenuButton() {
      return `
        <div class="wecom-more-wrap">
          <button type="button" class="wecom-icon-btn" data-wecom-more aria-label="更多账号操作" aria-haspopup="menu" aria-expanded="${moreMenuOpen}">${icons.more}</button>
          <div class="compact-action-menu wecom-more-menu" role="menu" ${moreMenuOpen ? '' : 'hidden'}>
            <button type="button" class="row-menu-item danger" role="menuitem" data-wecom-request-unbind>${icons.unlink}<span>解除绑定</span></button>
          </div>
        </div>`;
    }

    function renderGrantView() {
      const expired = auth.status === 'auth_expired';
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <h2 id="libraryWecomDialogTitle">导入企业微信文档</h2>
          </div>
          <div class="wecom-dialog-head-actions">
            ${renderHeadMenuButton()}
            <button type="button" class="wecom-icon-btn" data-wecom-close aria-label="关闭弹窗">${icons.close}</button>
          </div>
        </header>
        <div class="wecom-dialog-body wecom-grant-body">
          <div class="wecom-grant-illus">${wecomLockIllustration}</div>
          <h3 class="wecom-grant-title">${expired ? '企业微信文档授权已到期' : '请先完成企业微信文档授权'}</h3>
          <p class="wecom-grant-desc">前往企业微信完成文档访问授权后，返回点击「我已授权」即可${pendingIntent ? '恢复同步' : '导入'}</p>
          ${grantNotice ? `<p class="wecom-inline-notice" role="status">${escape(grantNotice)}</p>` : ''}
        </div>
        <footer class="wecom-dialog-footer">
          <div class="wecom-footer-actions">
            <button type="button" class="ds-button" data-wecom-confirm-granted>我已授权</button>
            <button type="button" class="ds-button primary" data-wecom-open-grant>前往授权 <span aria-hidden="true">↗</span></button>
          </div>
        </footer>`;
    }

    function renderUnbindConfirmView() {
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <h2 id="libraryWecomDialogTitle">解除绑定企业微信机器人？</h2>
          </div>
          <div class="wecom-dialog-head-actions">
            <button type="button" class="wecom-icon-btn" data-wecom-cancel-unbind aria-label="返回">${icons.close}</button>
          </div>
        </header>
        <div class="wecom-dialog-body wecom-confirm-body">
          <p>解除绑定（<code>${escape(auth.botId)}</code>）后，已导入的企微文档将保留当前快照版本并停止自动更新。同一人重新绑定后可自动恢复同步。</p>
        </div>
        <footer class="wecom-dialog-footer">
          <div class="wecom-footer-actions">
            <button type="button" class="ds-button" data-wecom-cancel-unbind>取消</button>
            <button type="button" class="ds-button destructive" data-wecom-confirm-unbind>解除绑定</button>
          </div>
        </footer>`;
    }

    function renderDestinationPicker() {
      const space = getSpaceInfo?.(currentSection) || { label: '团队资料库' };
      const folders = getFolders?.(currentSection) || [];
      if (targetFolderId && !folders.some(folder => folder.id === targetFolderId)) {
        targetFolderId = null;
      }
      const options = [
        { id: '', label: `${space.label}（根目录）`, isRoot: true },
        ...folders.map(folder => ({ id: folder.id, label: `${space.label} / ${folder.name}`, name: folder.name }))
      ];
      return `
        <div class="wecom-destination-bar">
          <span class="wecom-destination-label">导入位置</span>
          <div class="wecom-folder-picker">
            <button type="button" class="wecom-folder-trigger" data-wecom-folder-trigger aria-haspopup="menu" aria-expanded="${folderMenuOpen}">
              ${icons.folder}
              <span class="wecom-folder-current">${escape(currentDestinationLabel())}</span>
              ${icons.chevronDown}
            </button>
            <div class="compact-action-menu wecom-folder-menu" role="menu" aria-label="选择导入目录" ${folderMenuOpen ? '' : 'hidden'}>
              ${options.map(opt => {
                const checked = (targetFolderId || '') === opt.id;
                return `<button type="button" class="row-menu-item" role="menuitemradio" aria-checked="${checked}" data-wecom-folder-option="${escape(opt.id)}">
                  ${icons.folder}
                  <span>${escape(opt.isRoot ? opt.label : opt.name)}</span>
                  <span class="wecom-folder-check" aria-hidden="true">${checked ? icons.check : ''}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
        </div>`;
    }

    function renderImportView() {
      const isSelect = importTab === 'select';
      const docs = filteredCatalog();
      const count = selectedRemoteIds.size;
      const limitReached = count >= MAX_BATCH_SELECT;
      return `
        <header class="wecom-dialog-head">
          <div class="wecom-dialog-title-group">
            <h2 id="libraryWecomDialogTitle">导入企业微信文档</h2>
          </div>
          <div class="wecom-dialog-head-actions">
            ${renderHeadMenuButton()}
            <button type="button" class="wecom-icon-btn" data-wecom-close aria-label="关闭弹窗">${icons.close}</button>
          </div>
        </header>
        ${renderDestinationPicker()}
        <div class="wecom-dialog-tabs library-tabs" role="tablist" aria-label="导入方式">
          <button type="button" role="tab" data-wecom-import-tab="select" aria-selected="${isSelect}">选择文档</button>
          <button type="button" role="tab" data-wecom-import-tab="link" aria-selected="${!isSelect}">通过链接导入</button>
        </div>
        ${isSelect ? `
          <div class="wecom-dialog-body wecom-select-body">
            <p class="wecom-select-hint">仅展示近期访问的企微文档与表格，未找到可切换<button type="button" class="wecom-inline-link" data-wecom-import-tab="link">「通过链接导入」</button></p>
            <div class="wecom-select-toolbar">
              <label class="wecom-search-box">
                ${icons.search}
                <input type="search" data-wecom-search placeholder="搜索文档名称" aria-label="搜索文档名称" value="${escape(searchQuery)}" autocomplete="off">
              </label>
              <button type="button" class="wecom-refresh-btn" data-wecom-refresh aria-label="刷新文档列表" data-tooltip="${refreshedJustNow ? '已刷新最新列表' : '刷新列表'}" data-tooltip-placement="top">${icons.refresh}</button>
            </div>
            <div class="wecom-doc-table-wrap" role="region" aria-label="近期访问的企微文档">
              ${docs.length ? `
                <table class="wecom-doc-table">
                  <thead>
                    <tr><th scope="col">文档名称</th><th scope="col">最近查看</th></tr>
                  </thead>
                  <tbody>
                    ${docs.map(doc => {
                      const checked = selectedRemoteIds.has(doc.remoteId);
                      const disabled = !checked && limitReached;
                      return `<tr class="${checked ? 'is-selected' : ''}">
                        <td>
                          <label class="wecom-doc-row-label${disabled ? ' is-disabled' : ''}">
                            <input type="checkbox" class="ds-checkbox" data-wecom-doc-check="${escape(doc.remoteId)}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
                            ${wecomTypeIcon(doc.wecomKind)}
                            <span class="wecom-doc-row-title" title="${escape(doc.name)}">${escape(doc.name)}</span>
                          </label>
                        </td>
                        <td class="wecom-doc-time">${escape(refreshedJustNow && doc.recentLabel.startsWith('今天') ? '刚刚' : doc.recentLabel)}</td>
                      </tr>`;
                    }).join('')}
                  </tbody>
                </table>
              ` : `<p class="wecom-doc-empty">未找到包含“${escape(searchQuery)}”的文档，可切换「通过链接导入」</p>`}
            </div>
          </div>
          <footer class="wecom-dialog-footer wecom-import-footer">
            <label class="wecom-autosync-toggle">
              <input type="checkbox" role="switch" data-wecom-autosync ${autoUpdateChecked ? 'checked' : ''}>
              <span class="wecom-autosync-copy">
                <strong>自动更新</strong>
                <small>限 20 篇/人/日，静态文档建议关闭</small>
              </span>
            </label>
            <div class="wecom-footer-actions">
              <span class="wecom-select-counter" aria-live="polite">已选 ${count} / ${MAX_BATCH_SELECT}</span>
              <button type="button" class="ds-button" data-wecom-close>取消</button>
              <button type="button" class="ds-button primary" data-wecom-submit-batch ${count === 0 ? 'disabled' : ''}>立即导入${count > 0 ? ` (${count})` : ''}</button>
            </div>
          </footer>
        ` : `
          <form class="wecom-link-form" data-wecom-link-form novalidate>
            <div class="wecom-dialog-body wecom-form-body">
              <div class="wecom-field">
                <div class="wecom-field-label-row">
                  <label for="wecomLinkUrlInput">企微文档链接 <span class="wecom-required" aria-hidden="true">*</span></label>
                  <button type="button" class="wecom-inline-link" data-wecom-fill-link>填入示例链接</button>
                </div>
                <input id="wecomLinkUrlInput" class="wecom-input" name="wecomUrl" autocomplete="off" placeholder="请粘贴企业微信文档分享链接，如 https://doc.weixin.qq.com/doc/..." value="${escape(linkUrlDraft)}" required>
              </div>
              <div class="wecom-field">
                <label for="wecomLinkNameInput">文档名称 <span class="wecom-required" aria-hidden="true">*</span></label>
                <input id="wecomLinkNameInput" class="wecom-input" name="docName" maxlength="120" autocomplete="off" placeholder="请输入导入后的文档展示名称" value="${escape(linkNameDraft)}" required>
              </div>
              ${linkError ? `<p class="wecom-form-error" role="alert">${escape(linkError)}</p>` : ''}
            </div>
            <footer class="wecom-dialog-footer wecom-import-footer">
              <label class="wecom-autosync-toggle">
                <input type="checkbox" role="switch" data-wecom-autosync ${autoUpdateChecked ? 'checked' : ''}>
                <span class="wecom-autosync-copy">
                  <strong>自动更新</strong>
                  <small>限 20 篇/人/日，静态文档建议关闭</small>
                </span>
              </label>
              <div class="wecom-footer-actions">
                <button type="button" class="ds-button" data-wecom-close>取消</button>
                <button type="submit" class="ds-button primary">立即导入</button>
              </div>
            </footer>
          </form>
        `}`;
    }

    function renderDialog(preserveSearchFocus = false) {
      dialog.dataset.mode = viewMode;
      if (viewMode === 'bind') dialog.innerHTML = renderBindView();
      else if (viewMode === 'grant') dialog.innerHTML = renderGrantView();
      else if (viewMode === 'confirm-unbind') dialog.innerHTML = renderUnbindConfirmView();
      else dialog.innerHTML = renderImportView();

      if (preserveSearchFocus) {
        const searchInput = dialog.querySelector('[data-wecom-search]');
        if (searchInput) {
          searchInput.focus();
          const len = searchInput.value.length;
          try { searchInput.setSelectionRange(len, len); } catch (_) { /* ignore */ }
        }
      }
    }

    function closeDialog(restoreFocus = true) {
      moreMenuOpen = false;
      folderMenuOpen = false;
      pendingIntent = null;
      if (dialog.open) dialog.close();
      if (restoreFocus && opener) {
        opener.focus?.({ preventScroll: true });
      }
      opener = null;
    }

    function openDialog({ section = 'headquarters', folderId = null, trigger = null, intent = null } = {}) {
      currentSection = section;
      targetFolderId = folderId || null;
      opener = trigger;
      pendingIntent = intent;
      moreMenuOpen = false;
      folderMenuOpen = false;
      bindError = '';
      bindNotice = '';
      grantNotice = '';
      linkError = '';
      searchQuery = '';
      refreshedJustNow = false;
      /* Per PRD: 自动更新开关每次打开默认关闭，仅对本次新导入文档生效 */
      autoUpdateChecked = false;
      selectedRemoteIds = new Set();
      importTab = 'select';
      viewMode = modeForCurrentAuth();
      renderDialog();
      if (!dialog.open) dialog.showModal();
      dialog.focus?.({ preventScroll: true });
    }

    function completeAuthorizationAndProceed() {
      setAuthStatus('authorized');
      if (pendingIntent?.callback) {
        const cb = pendingIntent.callback;
        closeDialog(true);
        cb();
        return;
      }
      viewMode = 'import';
      renderDialog();
      dialog.focus?.({ preventScroll: true });
    }

    function buildImportTaskFromDoc(doc) {
      if (doc.failReason) {
        return {
          name: doc.name,
          wecomKind: doc.wecomKind,
          wecomUrl: doc.wecomUrl,
          size: doc.size,
          outcome: 'error',
          reason: doc.failReason
        };
      }
      const duplicated = hasDuplicateInSpace?.(currentSection, doc.wecomUrl, doc.name);
      if (duplicated) {
        return {
          name: doc.name,
          wecomKind: doc.wecomKind,
          wecomUrl: doc.wecomUrl,
          size: doc.size,
          outcome: 'skipped',
          reason: '当前资料库已存在该文档'
        };
      }
      return {
        name: doc.name,
        wecomKind: doc.wecomKind,
        wecomUrl: doc.wecomUrl,
        size: doc.size || 16800,
        content: doc.content,
        section: currentSection,
        parentId: targetFolderId || null,
        wecomAutoSync: autoUpdateChecked,
        outcome: 'success'
      };
    }

    function validateLinkInput(rawUrl, rawName) {
      const url = rawUrl.trim();
      const name = rawName.trim();
      if (!url) return { error: '请粘贴企业微信文档分享链接' };
      if (!/^https?:\/\/(doc\.weixin\.qq\.com|work\.weixin\.qq\.com)\/\S+/i.test(url)) {
        return { error: '链接格式有误，请粘贴有效的企业微信文档或表格链接（doc.weixin.qq.com）' };
      }
      if (/\/(slide|form|mind|collect|wedrive)\b|\.(pdf|pptx?|docx?|zip)(\?|$)/i.test(url)) {
        return { error: '暂不支持该类型，仅支持导入企业微信在线文档和表格' };
      }
      if (!name) return { error: '请输入导入后的文档展示名称' };
      if (hasDuplicateInSpace?.(currentSection, url, name)) {
        return { error: '当前资料库已存在同链接或同名企微文档，无需重复导入' };
      }
      const isSheet = /\/sheet\/|sheet/i.test(url);
      return {
        url,
        name,
        wecomKind: isSheet ? 'sheet' : 'doc',
        content: isSheet
          ? `# ${name}\n\n| 指标项 | 本周数值 | 上周对比 | 备注 |\n| --- | --- | --- | --- |\n| 门店标准执行达标率 | 96.5% | +1.8% | 由企业微信表格同步 |\n| 重点待整改项闭环率 | 100% | 持平 | 已按期复核 |\n`
          : `# ${name}\n\n## 文档摘要\n本资料通过企业微信链接导入，保留导入时刻的只读快照内容。\n\n## 执行要点\n- 请各门店值班经理对照最新标准落实日常核查。\n- 原文档如有修订，导入人可在列表菜单执行「立即更新」或开启每日自动更新。\n`
      };
    }

    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (moreMenuOpen || folderMenuOpen) {
        moreMenuOpen = false;
        folderMenuOpen = false;
        renderDialog();
        return;
      }
      closeDialog(true);
    });

    dialog.addEventListener('input', event => {
      const target = event.target;
      if (target.matches('[data-wecom-search]')) {
        searchQuery = target.value;
        renderDialog(true);
        return;
      }
      if (target.name === 'botId') {
        botIdDraft = target.value;
        bindError = '';
      } else if (target.name === 'secret') {
        secretDraft = target.value;
        bindError = '';
      } else if (target.name === 'wecomUrl') {
        linkUrlDraft = target.value;
        linkError = '';
        /* Auto-suggest title when pasting a known catalog URL and name is blank (PRD P1 optimization). */
        const matched = remoteCatalog.find(item => item.wecomUrl === linkUrlDraft.trim());
        if (matched && !linkNameDraft.trim()) {
          linkNameDraft = matched.name;
          const nameInput = dialog.querySelector('#wecomLinkNameInput');
          if (nameInput) nameInput.value = linkNameDraft;
        }
      } else if (target.name === 'docName') {
        linkNameDraft = target.value;
        linkError = '';
      }
    });

    function syncBatchSelectionDom() {
      const count = selectedRemoteIds.size;
      const limitReached = count >= MAX_BATCH_SELECT;
      dialog.querySelectorAll('[data-wecom-doc-check]').forEach(box => {
        const checked = selectedRemoteIds.has(box.dataset.wecomDocCheck);
        const disabled = !checked && limitReached;
        box.checked = checked;
        box.disabled = disabled;
        box.closest('tr')?.classList.toggle('is-selected', checked);
        box.closest('.wecom-doc-row-label')?.classList.toggle('is-disabled', disabled);
      });
      const counter = dialog.querySelector('.wecom-select-counter');
      if (counter) counter.textContent = `已选 ${count} / ${MAX_BATCH_SELECT}`;
      const submitBtn = dialog.querySelector('[data-wecom-submit-batch]');
      if (submitBtn) {
        submitBtn.disabled = count === 0;
        submitBtn.textContent = `立即导入${count > 0 ? ` (${count})` : ''}`;
      }
    }

    dialog.addEventListener('change', event => {
      const target = event.target;
      if (target.matches('[data-wecom-doc-check]')) {
        const id = target.dataset.wecomDocCheck;
        if (target.checked) {
          if (selectedRemoteIds.size < MAX_BATCH_SELECT) selectedRemoteIds.add(id);
        } else {
          selectedRemoteIds.delete(id);
        }
        syncBatchSelectionDom();
        return;
      }
      if (target.matches('[data-wecom-autosync]')) {
        autoUpdateChecked = target.checked;
      }
    });

    dialog.addEventListener('submit', event => {
      if (event.target.matches('[data-wecom-manual-form]')) {
        event.preventDefault();
        const botId = botIdDraft.trim();
        const secret = secretDraft.trim();
        if (!botId || !secret) {
          bindError = !botId ? '请输入企业微信智能机器人的 Bot ID' : '请输入机器人的 Secret';
          renderDialog();
          dialog.querySelector(!botId ? '#wecomBotIdInput' : '#wecomSecretInput')?.focus();
          return;
        }
        /* Manual credential binding transitions to ② 待授权 to verify document access permission. */
        setAuthStatus('unauthorized', botId);
        grantNotice = '智能机器人已绑定，请前往企业微信确认开通文档访问权限。';
        viewMode = 'grant';
        renderDialog();
        dialog.querySelector('[data-wecom-open-grant]')?.focus();
        return;
      }
      if (event.target.matches('[data-wecom-link-form]')) {
        event.preventDefault();
        const result = validateLinkInput(linkUrlDraft, linkNameDraft);
        if (result.error) {
          /* Per PRD: 链接导入提交时若重复或校验不通过，不关闭弹窗，弹窗内提示具体原因 */
          linkError = result.error;
          renderDialog();
          dialog.querySelector(!linkUrlDraft.trim() || result.error.includes('链接') ? '#wecomLinkUrlInput' : '#wecomLinkNameInput')?.focus();
          return;
        }
        const task = {
          name: result.name,
          wecomKind: result.wecomKind,
          wecomUrl: result.url,
          size: new Blob([result.content]).size,
          content: result.content,
          section: currentSection,
          parentId: targetFolderId || null,
          wecomAutoSync: autoUpdateChecked,
          outcome: 'success'
        };
        const savedTrigger = opener;
        closeDialog(false);
        onImportBatch?.([task], {
          section: currentSection,
          parentId: targetFolderId || null,
          destinationLabel: currentDestinationLabel(),
          opener: savedTrigger
        });
      }
    });

    dialog.addEventListener('click', event => {
      /* Dismiss dropdown menus inside dialog when clicking outside them */
      if (moreMenuOpen && !event.target.closest('.wecom-more-wrap')) {
        moreMenuOpen = false;
        renderDialog();
      }
      if (folderMenuOpen && !event.target.closest('.wecom-folder-picker')) {
        folderMenuOpen = false;
        renderDialog();
      }

      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
          closeDialog(true);
        }
        return;
      }

      if (event.target.closest('[data-wecom-close]')) {
        closeDialog(true);
        return;
      }
      if (event.target.closest('[data-wecom-guide]')) {
        bindNotice = '已在新窗口打开《企业微信智能机器人配置与文档导入操作手册》。';
        renderDialog();
        return;
      }
      const bindTabBtn = event.target.closest('[data-wecom-bind-tab]');
      if (bindTabBtn) {
        bindTab = bindTabBtn.dataset.wecomBindTab;
        bindError = '';
        bindNotice = '';
        renderDialog();
        dialog.querySelector(`[data-wecom-bind-tab="${bindTab}"]`)?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-scan-qr]')) {
        /* QR scan binds bot and grants permissions synchronously (per PRD Table 1). */
        setAuthStatus('authorized', 'bot_miaoshou_8842');
        onFeedback?.('扫码绑定成功，已完成企业微信文档授权');
        completeAuthorizationAndProceed();
        return;
      }
      if (event.target.closest('[data-wecom-fill-sample]')) {
        botIdDraft = 'bot_kaotang_hq_01';
        secretDraft = 'sec_9f82a7c4e1b04d3a8821';
        bindError = '';
        renderDialog();
        dialog.querySelector('[data-wecom-manual-form] [type="submit"]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-toggle-secret]')) {
        secretVisible = !secretVisible;
        renderDialog();
        dialog.querySelector('[data-wecom-toggle-secret]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-more]')) {
        moreMenuOpen = !moreMenuOpen;
        folderMenuOpen = false;
        renderDialog();
        if (moreMenuOpen) dialog.querySelector('[data-wecom-request-unbind]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-request-unbind]')) {
        moreMenuOpen = false;
        previousModeBeforeConfirm = viewMode;
        viewMode = 'confirm-unbind';
        renderDialog();
        dialog.querySelector('[data-wecom-cancel-unbind]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-cancel-unbind]')) {
        viewMode = previousModeBeforeConfirm;
        renderDialog();
        dialog.querySelector('[data-wecom-more]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-confirm-unbind]')) {
        setAuthStatus('unbound', '');
        botIdDraft = '';
        secretDraft = '';
        bindTab = 'qr';
        bindNotice = '已解除机器人绑定，存量企微文档已保留当前版本并暂停自动更新。';
        viewMode = 'bind';
        renderDialog();
        dialog.querySelector('[data-wecom-scan-qr]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-open-grant]')) {
        grantNotice = '已打开企业微信客户端授权确认页，授权完成后请点击下方「我已授权」。';
        renderDialog();
        dialog.querySelector('[data-wecom-confirm-granted]')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-confirm-granted]')) {
        onFeedback?.('企业微信文档授权校验通过，已恢复同步');
        completeAuthorizationAndProceed();
        return;
      }
      if (event.target.closest('[data-wecom-folder-trigger]')) {
        folderMenuOpen = !folderMenuOpen;
        moreMenuOpen = false;
        renderDialog();
        if (folderMenuOpen) dialog.querySelector('.wecom-folder-menu [aria-checked="true"]')?.focus();
        return;
      }
      const folderOption = event.target.closest('[data-wecom-folder-option]');
      if (folderOption) {
        targetFolderId = folderOption.dataset.wecomFolderOption || null;
        folderMenuOpen = false;
        renderDialog();
        dialog.querySelector('[data-wecom-folder-trigger]')?.focus();
        return;
      }
      const importTabBtn = event.target.closest('[data-wecom-import-tab]');
      if (importTabBtn) {
        importTab = importTabBtn.dataset.wecomImportTab;
        linkError = '';
        renderDialog();
        dialog.querySelector(`[data-wecom-import-tab="${importTab}"]`)?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-refresh]')) {
        refreshedJustNow = true;
        renderDialog();
        const btn = dialog.querySelector('[data-wecom-refresh]');
        btn?.classList.add('is-spinning');
        btn?.focus();
        setTimeout(() => btn?.classList.remove('is-spinning'), 420);
        return;
      }
      if (event.target.closest('[data-wecom-fill-link]')) {
        linkUrlDraft = 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaWinterMenuSOP';
        linkNameDraft = '冬季锅底出品与摆盘标准 SOP';
        linkError = '';
        renderDialog();
        dialog.querySelector('#wecomLinkNameInput')?.focus();
        return;
      }
      if (event.target.closest('[data-wecom-submit-batch]')) {
        const chosen = remoteCatalog.filter(doc => selectedRemoteIds.has(doc.remoteId));
        if (!chosen.length) return;
        const tasks = chosen.map(buildImportTaskFromDoc);
        const savedTrigger = opener;
        closeDialog(false);
        onImportBatch?.(tasks, {
          section: currentSection,
          parentId: targetFolderId || null,
          destinationLabel: currentDestinationLabel(),
          opener: savedTrigger
        });
      }
    });

    /* Floating prototype controls outside .window for quick design review of all WeCom states */
    let demoBar = null;
    let demoCollapsed = typeof root.innerWidth === 'number' ? root.innerWidth < 1640 : false;
    if (typeof document !== 'undefined' && document.body && typeof document.body.appendChild === 'function') {
      demoBar = document.createElement('div');
      demoBar.className = 'stage-demo-controls wecom-demo-controls';
      demoBar.setAttribute('role', 'group');
      demoBar.setAttribute('aria-label', '企微文档原型状态切换');
      demoBar.hidden = true;
      document.body.appendChild(demoBar);

      demoBar.addEventListener('click', event => {
        if (event.target.closest('[data-wecom-demo-toggle]')) {
          demoCollapsed = !demoCollapsed;
          renderDemoBar();
          demoBar.querySelector('[data-wecom-demo-toggle]')?.focus();
          return;
        }
        const stateBtn = event.target.closest('[data-wecom-demo-state]');
        if (stateBtn) {
          const next = stateBtn.dataset.wecomDemoState;
          setAuthStatus(next, next === 'unbound' ? '' : (auth.botId || 'bot_miaoshou_8842'));
          if (dialog.open) {
            viewMode = modeForCurrentAuth();
            renderDialog();
          }
          if (typeof root.innerWidth === 'number' && root.innerWidth < 1640) demoCollapsed = true;
          renderDemoBar();
          return;
        }
        if (event.target.closest('[data-wecom-demo-mixed]')) {
          /* Preview the mixed importing -> success / skipped / failed floating progress panel */
          if (dialog.open) closeDialog(false);
          if (typeof root.innerWidth === 'number' && root.innerWidth < 1640) {
            demoCollapsed = true;
            renderDemoBar();
          }
          const sampleTasks = [
            buildImportTaskFromDoc(remoteCatalog[0]),
            {
              name: '2026Q2 门店巡检 SOP',
              wecomKind: 'doc',
              wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaACcSOP2026Q2',
              size: 25190,
              outcome: 'skipped',
              reason: '当前资料库已存在该文档'
            },
            buildImportTaskFromDoc(remoteCatalog[7])
          ];
          /* Ensure the first item always demonstrates a clean success even on repeated clicks */
          if (sampleTasks[0].outcome === 'skipped') {
            sampleTasks[0] = {
              name: '华东区门店排班与交接规范（修订版）',
              wecomKind: 'doc',
              wecomUrl: 'https://doc.weixin.qq.com/doc/w3_AQkA8wbaShiftRule' + Date.now(),
              size: 18600,
              content: remoteCatalog[0].content,
              section: currentSection,
              parentId: null,
              wecomAutoSync: true,
              outcome: 'success'
            };
          }
          onImportBatch?.(sampleTasks, {
            section: currentSection,
            parentId: null,
            destinationLabel: getSpaceInfo?.(currentSection)?.label || '烤棠总部资料库',
            opener: null
          });
        }
      });
    }

    function renderDemoBar() {
      if (!demoBar) return;
      demoBar.classList.toggle('is-collapsed', demoCollapsed);
      const states = [
        ['unbound', '① 未绑定'],
        ['auth_expired', '② 授权已失效'],
        ['authorized', '③ 已授权']
      ];
      demoBar.innerHTML = `
        <div class="stage-demo-header">
          <span class="stage-demo-title">交互演示，企微接入</span>
          <button type="button" class="stage-demo-toggle" data-wecom-demo-toggle aria-label="${demoCollapsed ? '展开交互演示' : '收起交互演示'}" title="${demoCollapsed ? '展开交互演示' : '收起交互演示'}" aria-expanded="${!demoCollapsed}">
            <svg class="ic stage-demo-minimize-icon" viewBox="0 0 24 24" aria-hidden="true" ${demoCollapsed ? 'hidden' : ''}><path d="M5 12h14"/></svg>
            <svg class="ic stage-demo-expand-icon" viewBox="0 0 24 24" aria-hidden="true" ${demoCollapsed ? '' : 'hidden'}><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m10 8 4 4-4 4"/></svg>
          </button>
        </div>
        <div class="stage-demo-body wecom-demo-body" ${demoCollapsed ? 'hidden' : ''}>
          <div class="wecom-demo-pills" role="group" aria-label="切换企微授权状态">
            ${states.map(([key, label]) => {
              const active = auth.status === key || (key === 'auth_expired' && (auth.status === 'unauthorized' || auth.status === 'credential_expired'));
              return `<button type="button" class="wecom-demo-pill${active ? ' is-active' : ''}" data-wecom-demo-state="${key}" aria-pressed="${active}">${label}</button>`;
            }).join('')}
          </div>
          <button type="button" class="wecom-demo-action" data-wecom-demo-mixed>演示：导入进度与混合结果浮层</button>
        </div>`;
    }

    function setDemoContext({ visible, section }) {
      if (section) currentSection = section;
      if (!demoBar) return;
      demoBar.hidden = !visible;
      if (visible) renderDemoBar();
    }

    return {
      openDialog,
      closeDialog,
      isAuthorized,
      isPassivelyExpired,
      shouldShowAlert,
      alertMessage,
      dismissAlertForSession,
      setAuthStatus,
      getAuth: () => ({ ...auth }),
      setDemoContext,
      wecomMenuBadge
    };
  }

  root.CatPawLibraryWeCom = { create, wecomMenuBadge, wecomTypeIcon, remoteCatalog };
})(typeof globalThis !== 'undefined' ? globalThis : window);
