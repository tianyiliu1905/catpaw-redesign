/* Shared background preference for all Motion Lab pages. */
(() => {
 const root=document.documentElement;
 const chinese = root.lang.startsWith('zh');
 const heading = document.querySelector('.lab-navigation-heading');
 const picker = heading && document.createElement('details');
 if (picker) {
  const palette = [
   {id:'tulips', label:chinese ? '郁金香壁纸' : 'Tulip wallpaper', color:'#c6dad4', image:'../assets/desktop-tulips.png'},
   {id:'off-white', label:'#F5F5F5', color:'#f5f5f5'},
   {id:'neutral', label:chinese ? '浅灰' : 'Light gray', color:'#e9e9e7'},
   {id:'blue', label:chinese ? '浅蓝' : 'Soft blue', color:'#cddfee'},
   {id:'mint', label:chinese ? '浅绿' : 'Soft green', color:'#d3e4da'},
   {id:'pink', label:chinese ? '浅粉' : 'Soft pink', color:'#eed7df'},
   {id:'slate', label:chinese ? '石板灰' : 'Slate', color:'#555e69'},
  ];
  const landscapes = [
   ['emerald-mist-valley-v3', '绿色山谷 · 薄雾', '#6c9476'],
   ['lavender-salt-flat', '淡紫盐湖', '#b5a0cc'],
   ['obsidian-tidal-basin', '墨绿火山海湾', '#3e696c'],
   ['ivory-chalk-valley', '象牙白峡谷', '#d4c8b8'],
   ['wine-clay-badlands', '酒红荒原', '#995d59'],
   ['silver-lichen-highlands', '银灰高地', '#acaaa4'],
  ];
  for (const [id, label, color] of landscapes) {
   palette.push({id, label, color, image:`assets/backgrounds/${id}-4k.png`, thumbnail:`assets/backgrounds/thumbnails/${id}.jpg`});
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
  apply(palette.some(option => option.id === saved) ? saved : 'tulips');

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
  displayControls.innerHTML='<label>Display <select id="caseDisplay"><option value="single">1 animation</option><option value="all">All 4 animations</option></select></label><div class="lab-case-navigation" role="group" aria-label="Switch animation case"><button type="button" id="previousCase" aria-label="Previous animation">←</button><span id="casePosition" role="status" aria-live="polite"></span><button type="button" id="nextCase" aria-label="Next animation">→</button></div>';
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
 document.addEventListener('keydown',event=>{
  if(!event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||event.repeat||event.isComposing)return;
  if(event.code!=='Backslash'&&event.key!=='\\')return;
  event.preventDefault();
  setSidebarHidden(!root.classList.contains('lab-sidebar-hidden'));
 });

})();
