const heading = document.querySelector('.detail-header h1');
const backLink = document.querySelector('.detail-back');
const context = new URLSearchParams(location.hash.slice(1));
let title = context.get('name') || heading.textContent;

// File previews can isolate each document's storage. The list also carries an edited name in the link.
try {
  const record = JSON.parse(localStorage.getItem('catpaw.interaction-requirements.v1.' + heading.dataset.recordId));
  if (typeof record?.title === 'string' && record.title.trim()) title = record.title;
} catch { /* The header also works with the name supplied by the list. */ }
heading.textContent = title;
document.title = title + ' · CatPaw Desktop';

const searchQuery = context.get('q');
if (searchQuery) backLink.hash = new URLSearchParams({ q: searchQuery }).toString();
