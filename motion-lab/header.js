/* Shared background preference for all Motion Lab pages. */
(() => {
 const root=document.documentElement;
 const chinese = root.lang.startsWith('zh');
 const heading = document.querySelector('.lab-navigation-heading');
 const picker = heading && document.createElement('details');
 if (picker) {
  const palette = [
   {id:'off-white', label:'#F5F5F5', color:'#f5f5f5'},
   {id:'neutral', label:chinese ? '浅灰' : 'Light gray', color:'#e9e9e7'},
   {id:'blue', label:chinese ? '浅蓝' : 'Soft blue', color:'#cddfee'},
   {id:'mint', label:chinese ? '浅绿' : 'Soft green', color:'#d3e4da'},
   {id:'pink', label:chinese ? '浅粉' : 'Soft pink', color:'#eed7df'},
   {id:'slate', label:chinese ? '石板灰' : 'Slate', color:'#555e69'},
  ];
  const landscapes = [
   ['emerald-mist-valley-v3', '绿色山谷，薄雾', '#6c9476'],
   ['tulips', chinese ? '郁金香壁纸' : 'Tulip wallpaper', '#c6dad4', '../assets/desktop-tulips.png'],
   ['obsidian-tidal-basin', '墨绿火山海湾', '#3e696c'],
   ['ivory-chalk-valley', '象牙白峡谷', '#d4c8b8'],
   ['wine-clay-badlands', '酒红荒原', '#995d59'],
   ['silver-lichen-highlands', '银灰高地', '#acaaa4'],
  ];
  for (const [id, label, color, customImage] of landscapes) {
   palette.push({
    id,
    label,
    color,
    image: customImage || `assets/backgrounds/${id}-4k.png`,
    thumbnail: customImage || `assets/backgrounds/thumbnails/${id}.jpg`,
   });
  }

  const summary = document.createElement('summary');
  summary.title = chinese ? '更换背景' : 'Change background';
  summary.setAttribute('aria-label', summary.title);
  summary.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17Z" fill="currentColor" stroke="none"/></svg>';
  const options = document.createElement('div');
  options.className = 'lab-background-options';
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', chinese ? '背景' : 'Background');
  picker.className = 'lab-background-picker';
  picker.append(summary, options);
  const actions = document.createElement('div');
  actions.className = 'lab-heading-actions';
  actions.append(picker);
  heading.append(actions);

  const imageUrl = path => `url("${new URL(path, document.baseURI).href}")`;
  for (const background of palette) {
   const button = document.createElement('button');
   button.type = 'button';
   button.dataset.labBackground = background.id;
   button.setAttribute('aria-label', background.label);
   button.title = background.label;
   button.style.setProperty('--swatch', background.color);
   if (background.image) {
    button.style.setProperty('--swatch-image', imageUrl(background.thumbnail || background.image));
   }
   if (background.thumbnail) button.className = 'lab-landscape-option';
   options.append(button);
  }

  function apply(id) {
   const background = palette.find(option => option.id === id);
   if (!background) return;
   root.dataset.labBackground = id;
   root.dataset.labHasWallpaper = background.image ? '1' : '0';
   root.style.setProperty('--lab-background', background.color);
   root.style.setProperty('--lab-wallpaper', background.image ? imageUrl(background.image) : 'none');
   for (const button of options.children) {
    button.setAttribute('aria-pressed', String(button.dataset.labBackground === id));
   }
  }
  const storageKey = 'motion-lab-background';
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  apply(palette.some(option => option.id === saved) ? saved : 'off-white');

  picker.addEventListener('click', event => {
   const button = event.target.closest('button[data-lab-background]');
   if (!button) return;
   apply(button.dataset.labBackground);
   try { localStorage.setItem(storageKey, button.dataset.labBackground); } catch {}
   picker.open = false;
   summary.focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
   if (!picker.contains(event.target)) picker.open = false;
  });
  picker.addEventListener('keydown', event => {
   if (event.key !== 'Escape') return;
   picker.open = false;
   summary.focus();
  });
  window.addEventListener('storage', event => {
   if (event.key === storageKey) apply(event.newValue);
  });
 }

 const caseGrid=document.querySelector('.comparisons, .task-experiments');
 if(caseGrid){
  const cases=[...caseGrid.children].filter(node=>node.matches('.comparison, .task-case'));
  let activeCase=0;
  const displayControls=document.createElement('div');
  displayControls.className='control-group lab-display-controls';
  displayControls.innerHTML='<label>Display <select id="caseDisplay"><option value="single">1 animation</option><option value="all">All 4 animations</option></select></label><div class="lab-case-navigation" role="group" aria-label="Switch animation case"><button type="button" id="previousCase" aria-label="Previous animation"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5.5 8.5 12 15 18.5"/></svg></button><span id="casePosition" role="status" aria-live="polite"></span><button type="button" id="nextCase" aria-label="Next animation"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5.5 15.5 12 9 18.5"/></svg></button></div>';
  document.querySelector('.lab-chrome .toolbar').append(displayControls);
  const displaySelect=document.getElementById('caseDisplay');
  displaySelect.querySelector('option[value="all"]').textContent=chinese?`全部 ${cases.length} 个样例`:`All ${cases.length} animations`;
  if(chinese){
   displayControls.querySelector('label').firstChild.textContent='显示方式 ';
   displaySelect.querySelector('option[value="single"]').textContent='单个样例';
   displayControls.querySelector('.lab-case-navigation').setAttribute('aria-label','切换样例');
   document.getElementById('previousCase').setAttribute('aria-label','上一个样例');
   document.getElementById('nextCase').setAttribute('aria-label','下一个样例');
  }
  displaySelect.value='all';
  function showCases(){
   const single=displaySelect.value==='single';
   root.dataset.caseView=single?'single':'all';
   caseGrid.classList.toggle('focused',single);
   cases.forEach((panel,index)=>{panel.hidden=single&&index!==activeCase;});
   displayControls.querySelector('.lab-case-navigation').hidden=!single;
   document.getElementById('casePosition').textContent=`${activeCase+1} / ${cases.length}`;
   window.dispatchEvent(new Event('lab-case-change'));
  }
  displaySelect.addEventListener('change',showCases);
  document.getElementById('previousCase').onclick=()=>{activeCase=(activeCase+cases.length-1)%cases.length;showCases();};
  document.getElementById('nextCase').onclick=()=>{activeCase=(activeCase+1)%cases.length;showCases();};
  showCases();
 }
 const sidebar=document.querySelector('.lab-sidebar');
 const sidebarStorageKey='motion-lab-sidebar-hidden';
 const sidebarIcon='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>';
 let sidebarFocus=null;
 let collapseBtn=null;
 let reopenBtn=null;
 function setSidebarHidden(hidden, persist = true) {
  root.classList.toggle('lab-sidebar-hidden', hidden);
  if (sidebar) sidebar.inert = hidden;
  if (collapseBtn) collapseBtn.setAttribute('aria-expanded', String(!hidden));
  if (reopenBtn) reopenBtn.setAttribute('aria-expanded', String(!hidden));
  if (persist) { try { localStorage.setItem(sidebarStorageKey, hidden ? '1' : '0'); } catch {} }
  if (hidden) {
   if (picker) picker.open = false;
   if (sidebar?.contains(document.activeElement)) {
    sidebarFocus = document.activeElement;
    reopenBtn?.focus({preventScroll:true});
   }
  } else if (sidebarFocus?.isConnected) {
   sidebarFocus.focus({preventScroll:true});
   sidebarFocus = null;
  }
 }
 if (sidebar) {
  collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'lab-sidebar-toggle';
  collapseBtn.title = chinese ? '收起侧栏 (⌘\\)' : 'Hide sidebar (⌘\\)';
  collapseBtn.setAttribute('aria-label', collapseBtn.title);
  collapseBtn.innerHTML = sidebarIcon;
  collapseBtn.addEventListener('click', () => setSidebarHidden(true));
  const headingActions = heading?.querySelector('.lab-heading-actions') || heading;
  headingActions?.append(collapseBtn);

  reopenBtn = document.createElement('button');
  reopenBtn.type = 'button';
  reopenBtn.className = 'lab-sidebar-reopen';
  reopenBtn.title = chinese ? '展开侧栏 (⌘\\)' : 'Show sidebar (⌘\\)';
  reopenBtn.setAttribute('aria-label', reopenBtn.title);
  reopenBtn.innerHTML = sidebarIcon;
  reopenBtn.addEventListener('click', () => setSidebarHidden(false));
  document.body.append(reopenBtn);

  let savedHidden = false;
  try { savedHidden = localStorage.getItem(sidebarStorageKey) === '1'; } catch {}
  setSidebarHidden(savedHidden, false);
 }

 // Shared ZH / EN language toggle placed beside the background picker.
 const langStorageKey = 'motion-lab-lang';
 const navLabels = {
  'index.html': ['文本与工具', 'Text & tools'],
  'task-plan.html': ['任务列表', 'Task list'],
  'agent-motion.html': ['成员派发', 'Subagent motion'],
  'percentage.html': ['百分比进度', 'Percentage'],
  'background-motion.html': ['背景动效', 'Background'],
  'voice-motion.html': ['语音输入', 'Voice input'],
  'conversation-motion.html': ['对话动效', 'Conversation'],
 };
 const dictPairs = [
  ['播放', 'Play'],
  ['暂停', 'Pause'],
  ['继续', 'Resume'],
  ['重播', 'Replay'],
  ['上一步', 'Previous'],
  ['下一步', 'Next'],
  ['完成首项', 'Complete first'],
  ['系统已减少动态效果', 'Reduced motion'],
  ['场景', 'Scene'],
  ['完整流程', 'Full workflow'],
  ['最后一步到结果', 'Final step to result'],
  ['速度', 'Speed'],
  ['任务数量', 'Tasks'],
  ['3 项', '3 tasks'],
  ['8 项', '8 tasks'],
  ['纹理强度', 'Intensity'],
  ['滚动方式', 'Scroll mode'],
  ['整屏平滑推进', 'Smooth glide'],
  ['底部阻尼跟随', 'Damped follow'],
  ['逐行缓动步进', 'Step by line'],
  ['原生硬吸附', 'Raw snap'],
  ['显示方式', 'Display'],
  ['单个样例', 'Single case'],
 ];
 const zhToEn = new Map(dictPairs);
 const enToZh = new Map(dictPairs.map(([zh, en]) => [en, zh]));
 let currentLang = 'zh';
 try {
  const savedLang = localStorage.getItem(langStorageKey);
  if (savedLang === 'en' || savedLang === 'zh') currentLang = savedLang;
 } catch {}

 const langBtn = document.createElement('button');
 langBtn.type = 'button';
 langBtn.className = 'lab-lang-toggle';
 const headingActions = heading?.querySelector('.lab-heading-actions');
 if (headingActions) headingActions.prepend(langBtn);

 let translating = false;
 function translateString(str, targetLang) {
  const trimmed = str.trim();
  if (!trimmed) return str;
  const allMatchZh = trimmed.match(/^全部\s+(\d+)\s+个样例$/);
  if (allMatchZh) return targetLang === 'en' ? `All ${allMatchZh[1]} cases` : trimmed;
  const allMatchEn = trimmed.match(/^All\s+(\d+)\s+(?:cases|animations)$/);
  if (allMatchEn) return targetLang === 'zh' ? `全部 ${allMatchEn[1]} 个样例` : `All ${allMatchEn[1]} cases`;
  const mapped = targetLang === 'en' ? zhToEn.get(trimmed) : enToZh.get(trimmed);
  return mapped ? str.replace(trimmed, mapped) : str;
 }

 function translateControls(targetLang) {
  translating = true;
  try {
   document.querySelectorAll('.lab-sidebar nav a').forEach(link => {
    const href = (link.getAttribute('href') || '').split('?')[0];
    const pair = navLabels[href];
    if (pair) link.textContent = targetLang === 'en' ? pair[1] : pair[0];
   });
   const chrome = document.querySelector('.lab-sidebar .lab-chrome');
   if (chrome) {
    chrome.querySelectorAll('button, option').forEach(el => {
     if (el.children.length === 0) {
      const next = translateString(el.textContent, targetLang);
      if (next !== el.textContent) el.textContent = next;
     }
    });
    chrome.querySelectorAll('label, .intensity-label').forEach(el => {
     for (const node of el.childNodes) {
      if (node.nodeType === 3) {
       const next = translateString(node.nodeValue, targetLang);
       if (next !== node.nodeValue) node.nodeValue = next;
      }
     }
    });
   }
   const summaryEl = picker?.querySelector('summary');
   if (summaryEl) {
    summaryEl.title = targetLang === 'en' ? 'Change background' : '更换背景';
    summaryEl.setAttribute('aria-label', summaryEl.title);
   }
   if (collapseBtn) {
    collapseBtn.title = targetLang === 'en' ? 'Hide sidebar (⌘\\)' : '收起侧栏 (⌘\\)';
    collapseBtn.setAttribute('aria-label', collapseBtn.title);
   }
   if (reopenBtn) {
    reopenBtn.title = targetLang === 'en' ? 'Show sidebar (⌘\\)' : '展开侧栏 (⌘\\)';
    reopenBtn.setAttribute('aria-label', reopenBtn.title);
   }
  } finally {
   translating = false;
  }
 }

 function applyLang(lang, persist = true) {
  currentLang = lang === 'en' ? 'en' : 'zh';
  root.dataset.labLang = currentLang;
  root.lang = currentLang === 'en' ? 'en' : 'zh-CN';
  langBtn.textContent = currentLang === 'en' ? '中' : 'EN';
  langBtn.title = currentLang === 'en' ? '切换到中文' : 'Switch to English';
  langBtn.setAttribute('aria-label', langBtn.title);
  translateControls(currentLang);
  if (persist) {
   try { localStorage.setItem(langStorageKey, currentLang); } catch {}
  }
  window.dispatchEvent(new CustomEvent('lab-lang-change', { detail: { lang: currentLang } }));
 }

 langBtn.addEventListener('click', () => {
  applyLang(currentLang === 'en' ? 'zh' : 'en');
 });

 const chromeObserverTarget = document.querySelector('.lab-sidebar .lab-chrome');
 if (chromeObserverTarget) {
  new MutationObserver(() => {
   if (!translating && currentLang === 'en') translateControls('en');
  }).observe(chromeObserverTarget, { childList: true, subtree: true, characterData: true });
 }

 window.addEventListener('storage', event => {
  if (event.key === langStorageKey && (event.newValue === 'en' || event.newValue === 'zh')) {
   applyLang(event.newValue, false);
  }
 });

 applyLang(currentLang, false);

 document.addEventListener('keydown',event=>{
  if(!event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||event.repeat||event.isComposing)return;
  if(event.code!=='Backslash'&&event.key!=='\\')return;
  event.preventDefault();
  setSidebarHidden(!root.classList.contains('lab-sidebar-hidden'));
 });

})();
