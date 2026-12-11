/* Selected website context for the home task composer. */
(function (root) {
  'use strict';

  function create({ prompt, fullscreenInput, renderReference, locateReference, syncTags, refresh, referencesChanged, captureSelections, restoreSelections }) {
    const entry = prompt.parentElement;
    const card = entry.closest('.composer-card');
    const tags = entry.querySelector('.composer-inline-tags');
    const thumbnail = document.createElement('img');
    thumbnail.className = 'nocode-composer-thumbnail';
    thumbnail.alt = '';

    const label = document.createElement('label');
    label.htmlFor = prompt.id;
    label.className = 'nocode-composer-label';
    label.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>编辑网站';

    const drafts = new Map();
    let item = null;
    let references = [];
    let homeDraft;
    let homeSelections;
    let previousPlaceholder;
    let previousLabel;

    function createReferenceList() {
      const list = document.createElement('div');
      list.className = 'artifact-reference-drafts nocode-reference-drafts';
      list.setAttribute('aria-label', '网站批注');
      list.hidden = true;
      list.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || !item) return;
        // Site and file cards share markup. This list owns only this site's draft.
        event.stopPropagation();
        const removeId = button.dataset.artifactReferenceRemove;
        if (removeId) {
          references = references.filter(ref => ref.id !== removeId);
          renderReferences();
          (list === fullscreenReferences ? fullscreenInput : prompt).focus();
          return;
        }
        const ref = references.find(entry => entry.id === button.dataset.artifactReference);
        if (ref) locateReference(item, ref);
      });
      return list;
    }
    const homeReferences = createReferenceList();
    homeReferences.id = 'homeSiteReferences';
    const fullscreenReferences = createReferenceList();
    fullscreenReferences.id = 'fullscreenSiteReferences';
    function renderReferences() {
      const cards = references.map(renderReference).join('');
      for (const list of [homeReferences, fullscreenReferences]) {
        list.innerHTML = cards;
        list.hidden = !references.length;
      }
      referencesChanged?.();
      refresh();
    }
    function addReference(ref) {
      if (!item || references.some(entry => entry.id === ref.id)) return;
      references = [...references, ref];
      renderReferences();
    }
    function clearReferences() {
      references = [];
      renderReferences();
    }
    function saveSiteDraft() {
      const selections = captureSelections?.();
      if (prompt.value || references.length || selections) drafts.set(item.id, { text: prompt.value, references, selections });
      else drafts.delete(item.id);
    }

    function open(next) {
      if (item) {
        saveSiteDraft();
      } else {
        homeDraft = prompt.value;
        homeSelections = captureSelections?.();
        previousPlaceholder = prompt.placeholder;
        previousLabel = prompt.getAttribute('aria-label');
        entry.before(thumbnail);
        entry.after(homeReferences);
        fullscreenInput.closest('.fullscreen-chat').querySelector('#fullscreenReferences').before(fullscreenReferences);
        tags.prepend(label);
        card.classList.add('nocode-composer-active');
      }
      item = next;
      thumbnail.src = next.thumbnail;
      thumbnail.title = next.name;
      label.title = next.name;
      const draft = drafts.get(next.id);
      prompt.value = draft?.text || '';
      references = draft?.references || [];
      prompt.placeholder = '输入更改的内容';
      prompt.setAttribute('aria-label', '编辑网站：' + next.name);
      restoreSelections?.(draft?.selections);
      syncTags();
      renderReferences();
    }

    function close() {
      if (!item) return;
      saveSiteDraft();
      item = null;
      thumbnail.remove();
      label.remove();
      homeReferences.remove();
      fullscreenReferences.remove();
      references = [];
      card.classList.remove('nocode-composer-active');
      prompt.value = homeDraft;
      restoreSelections?.(homeSelections);
      prompt.placeholder = previousPlaceholder;
      if (previousLabel === null) prompt.removeAttribute('aria-label');
      else prompt.setAttribute('aria-label', previousLabel);
      syncTags();
      renderReferences();
    }

    return { open, close, addReference, clearReferences, renderReferences, get references() { return references; }, get item() { return item; } };
  }

  root.CatPawNoCodeComposer = { create };
})(globalThis);
