(() => {
  // The published guide has its own host. A local review uses the adjacent prototype.
  if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    for (const link of document.querySelectorAll('.prototype-link')) {
      const demo = new URL(link.href).searchParams.get('annotationDemo');
      link.href = '../index.html?annotationDemo=' + encodeURIComponent(demo);
    }
  }
  const sections = [...document.querySelectorAll('.chapter')];
  const tabs = [...document.querySelectorAll('[data-chapter]')];
  const bar = document.querySelector('.review-bar');
  const frames = [...document.querySelectorAll('.frame-thumb')];
  const dialog = document.getElementById('frame-dialog');
  const fullImage = document.getElementById('full-frame');
  const zoom = document.getElementById('zoom-frame');
  const previous = document.getElementById('previous-frame');
  const next = document.getElementById('next-frame');
  let current = 0;
  let opener;

  function markChapter() {
    const stickyBottom = bar.getBoundingClientRect().bottom + 2;
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    const section = atEnd ? sections[sections.length - 1]
      : sections.filter(item => item.getBoundingClientRect().top <= stickyBottom).pop() || sections[0];
    tabs.forEach(tab => {
      if (tab.dataset.chapter === section.id) tab.setAttribute('aria-current', 'location');
      else tab.removeAttribute('aria-current');
    });
  }
  tabs.forEach(tab => tab.addEventListener('click', () => {
    const section = document.getElementById(tab.dataset.chapter);
    section.querySelector('h2').focus({ preventScroll: true });
    window.scrollBy({ top: section.getBoundingClientRect().top - bar.offsetHeight });
  }));
  window.addEventListener('scroll', markChapter, { passive: true });
  window.addEventListener('resize', markChapter);
  markChapter();

  function setZoom(enlarged) {
    dialog.toggleAttribute('data-zoom', enlarged);
    zoom.textContent = enlarged ? '适应窗口' : '放大';
    zoom.setAttribute('aria-pressed', String(enlarged));
  }
  function showFrame(index) {
    if (index < 0 || index >= frames.length) return;
    current = index;
    const figure = frames[index].closest('figure');
    const image = figure.querySelector('img');
    document.getElementById('frame-title').textContent = figure.querySelector('h3').textContent;
    document.getElementById('frame-note').textContent = figure.querySelector('figcaption p').textContent;
    fullImage.src = image.src;
    fullImage.alt = image.alt;
    previous.disabled = index === 0;
    next.disabled = index === frames.length - 1;
    setZoom(false);
    fullImage.parentElement.scrollTo(0, 0);
  }
  frames.forEach((button, index) => button.addEventListener('click', () => {
    opener = button;
    showFrame(index);
    dialog.showModal();
  }));
  previous.addEventListener('click', () => showFrame(current - 1));
  next.addEventListener('click', () => showFrame(current + 1));
  zoom.addEventListener('click', () => setZoom(!dialog.hasAttribute('data-zoom')));
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showFrame(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  document.getElementById('close-frame').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
})();
