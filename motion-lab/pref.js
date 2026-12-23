/* Synchronous pre-paint restore for Motion Lab background & sidebar state. */
(() => {
  const root = document.documentElement;
  const presets = {
    tulips: ['#c6dad4', '../assets/desktop-tulips.png'],
    'off-white': ['#f5f5f5', ''],
    neutral: ['#e9e9e7', ''],
    blue: ['#cddfee', ''],
    mint: ['#d3e4da', ''],
    pink: ['#eed7df', ''],
    slate: ['#555e69', ''],
    'emerald-mist-valley-v3': ['#6c9476', 'assets/backgrounds/emerald-mist-valley-v3-4k.png'],
    'lavender-salt-flat': ['#b5a0cc', 'assets/backgrounds/lavender-salt-flat-4k.png'],
    'obsidian-tidal-basin': ['#3e696c', 'assets/backgrounds/obsidian-tidal-basin-4k.png'],
    'ivory-chalk-valley': ['#d4c8b8', 'assets/backgrounds/ivory-chalk-valley-4k.png'],
    'wine-clay-badlands': ['#995d59', 'assets/backgrounds/wine-clay-badlands-4k.png'],
    'silver-lichen-highlands': ['#acaaa4', 'assets/backgrounds/silver-lichen-highlands-4k.png'],
  };
  let savedBg = 'tulips';
  let savedHidden = false;
  let savedLang = 'zh';
  try {
    const bg = localStorage.getItem('motion-lab-background');
    if (bg && presets[bg]) savedBg = bg;
    savedHidden = localStorage.getItem('motion-lab-sidebar-hidden') === '1';
    const lang = localStorage.getItem('motion-lab-lang');
    if (lang === 'en' || lang === 'zh') savedLang = lang;
  } catch {}
  const [color, image] = presets[savedBg];
  root.dataset.labBackground = savedBg;
  root.dataset.labHasWallpaper = image ? '1' : '0';
  root.dataset.labLang = savedLang;
  root.style.setProperty('--lab-background', color);
  root.style.setProperty('--lab-wallpaper', image ? `url("${new URL(image, document.baseURI).href}")` : 'none');
  if (savedHidden) root.classList.add('lab-sidebar-hidden');
})();
