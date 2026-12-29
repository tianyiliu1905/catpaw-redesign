(() => {
  const specimenSelector = [
    ':is(.sample, .button-variants, .demo-shell, .menu-specimens, .upload-progress-specimens, .toast-specimens, .banner-specimens, .dialog-specimens, .input-specimens) :is(button, input, textarea, a.ds-button, a.ds-toast-link)',
    '.input-specimens :is(.wecom-secret-wrap, .ds-ped-field, .market-search, .ds-composer-search, .wecom-search-box, .ds-search-bar-field)',
    '.dialog-specimens .ds-dialog-specimen',
    '.upload-progress-specimens .library-upload-progress',
    '.toast-specimens .ds-toast',
    '.banner-specimens .ds-inline-banner',
    '.ds-summary-popover',
    '.ds-summary-popover :is(.ds-sum-toggle, .ds-sum-file-row, .ds-sum-todo li, .ds-sum-agent-row, .ds-sum-process-entry, .ds-sum-process-stop)',
    '#icons :is(.ds-icon-head-actions button, .ds-icon-tab, .ds-icon-card, .ds-icon-well, .ds-icon-select-wrap)',
    '.menu-specimens [role="group"]', '.compose', '.stage-plan-step',
    '.swatch', '#type-scale td > span', '.scale i'
  ].join(', ');

  function targets(topic) {
    return Array.from(topic.querySelectorAll(specimenSelector)).filter(element => element.getClientRects().length);
  }

  function name(element) {
    const labelledBy = element.getAttribute('aria-labelledby');
    if (labelledBy) return labelledBy.split(/\s+/).map(id => document.getElementById(id)?.textContent.trim()).filter(Boolean).join(' ');
    if (element.hasAttribute('aria-label')) return element.getAttribute('aria-label');
    if (element.labels?.length) return element.labels[0].textContent.trim();
    if (element.matches('.scale i')) {
      const scaleName = element.closest('[data-topic], .panel, .example').querySelector('h3').textContent;
      return scaleName + ' · ' + element.nextElementSibling.textContent.replace(/px$/, '') + 'px';
    }
    if (element.matches('#type-scale td > span')) return element.closest('tr').querySelector('th').textContent.trim();
    if (element.matches('.compose')) return element.closest('[data-topic], .panel, .example').querySelector('h3').textContent.trim();
    if (element.matches('.swatch')) return element.querySelector('strong').textContent.trim();
    if (element.matches('.stage-plan-step')) return element.lastElementChild.textContent.trim();
    if (element.matches('.ds-sum-agent-row')) {
      const title = element.querySelector('.ds-sum-agent-name')?.textContent.trim() || '';
      const status = element.querySelector('.ds-sum-agent-status')?.textContent.trim() || '';
      return status ? title + '（' + status + '）' : title;
    }
    if (element.matches('.ds-sum-todo li')) return element.querySelector('.ds-sum-todo-text')?.textContent.trim() || element.textContent.trim();
    if (element.matches('.ds-sum-process-entry')) return element.querySelector('.ds-sum-process-copy span')?.textContent.trim() || '后台进程';
    if (element.matches('.ds-icon-card')) return '图标卡片（' + (element.querySelector('h4')?.textContent.trim() || '') + '）';
    if (element.matches('.ds-icon-well')) return '图标画布（' + (element.closest('.ds-icon-card')?.querySelector('h4')?.textContent.trim() || '24×24') + '）';
    if (element.matches('.ds-icon-select-wrap')) return '缩放预览选择器';
    return element.textContent.trim();
  }

  function textElement(element) {
    if (element.matches('input[type="checkbox"]')) return element.labels[0];
    if (element.matches('input, textarea')) return element;
    if (element.matches('.wecom-secret-wrap, .ds-ped-field, .market-search, .ds-composer-search, .wecom-search-box, .ds-search-bar-field')) return element.querySelector('input');
    if (element.matches('.ds-dialog-specimen')) return element.querySelector('h2');
    if (element.matches('.ds-toast')) return element.querySelector('.ds-toast-message');
    if (element.matches('.ds-summary-popover')) return element.querySelector('.ds-sum-toggle');
    if (element.matches('.ds-sum-agent-row')) return element.querySelector('.ds-sum-agent-name');
    if (element.matches('.ds-sum-todo li')) return element.querySelector('.ds-sum-todo-text');
    if (element.matches('.ds-sum-process-entry')) return element.querySelector('.ds-sum-process-copy span');
    if (element.matches('.ds-icon-card')) return element.querySelector('h4');
    if (element.matches('.ds-icon-well')) return null;
    if (element.matches('.ds-icon-select-wrap')) return element.querySelector('select');
    if (element.matches('.compose')) return element.querySelector('textarea');
    if (element.matches('.stage-plan-step')) return element.lastElementChild;
    if (element.matches('.swatch')) return element.querySelector('strong');
    if (element.matches('[role="group"]')) return element.querySelector('button span');
    if (!element.textContent.trim()) return null;
    return element.querySelector(':scope > :is(strong, span):not([aria-hidden="true"])') || element;
  }

  function pixels(value) {
    return Number(value.toFixed(2)) + 'px';
  }

  function edgeGap(a, b) {
    const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    if (yOverlap > 0 && xOverlap <= 0) return -xOverlap;
    if (xOverlap > 0 && yOverlap <= 0) return -yOverlap;
    return null;
  }

  function spacing(element) {
    const result = [];
    const isCheckbox = element.matches('input[type="checkbox"]');
    const row = isCheckbox ? element.closest('label') : element;
    const node = isCheckbox ? row?.querySelector('input') : element.querySelector(':scope > :is(svg, img, .button-spinner)');
    const rowStyle = getComputedStyle(row);
    if (node && row.textContent.trim() && rowStyle.display.includes('flex')) {
      const gap = Number.parseFloat(rowStyle.columnGap);
      if (Number.isFinite(gap)) result.push({label: isCheckbox ? '勾选框与文字' : '图文间距', value: pixels(gap)});
    }
    if (element.matches('.ds-toast')) {
      const content = element.querySelector('.ds-toast-content');
      const contentGap = content && Number.parseFloat(getComputedStyle(content).columnGap);
      if (Number.isFinite(contentGap)) result.push({label: '图文间距', value: pixels(contentGap)});
      if (element.querySelector('.ds-toast-actions')) {
        const actionsGap = Number.parseFloat(rowStyle.columnGap);
        if (Number.isFinite(actionsGap)) result.push({label: '图文与操作', value: pixels(actionsGap)});
      }
      return result;
    }
    const peers = [row.nextElementSibling, row.previousElementSibling];
    for (const peer of peers) {
      if (!peer || !peer.matches('label, button, input, textarea, .ds-button, .stage-plan-step, .swatch, .ds-sum-file-row, .ds-sum-todo li, .ds-sum-agent-row') || !peer.getClientRects().length) continue;
      const gap = edgeGap(row.getBoundingClientRect(), peer.getBoundingClientRect());
      if (gap !== null) {
        result.push({label: peer === row.nextElementSibling ? '距下一项' : '距上一项', value: pixels(gap)});
        break;
      }
    }
    const sample = element.parentElement;
    if (element.matches('input:not([type="checkbox"]), textarea') && sample.matches('.sample') && sample.childElementCount === 1) {
      const neighbours = [[sample.previousElementSibling, 'h3', '距标题'], [sample.nextElementSibling, 'small', '距说明']];
      for (const [neighbour, selector, label] of neighbours) {
        if (!neighbour?.matches(selector) || !neighbour.getClientRects().length) continue;
        const gap = edgeGap(element.getBoundingClientRect(), neighbour.getBoundingClientRect());
        if (gap !== null) result.push({label, value: pixels(gap)});
      }
    }
    return result;
  }

  function read(element) {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const label = textElement(element);
    const type = label && getComputedStyle(label);
    return {
      width: rect.width,
      height: rect.height,
      padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(Number.parseFloat),
      fontSize: type?.fontSize || '',
      lineHeight: type?.lineHeight || '',
      fontWeight: type?.fontWeight || '',
      radius: style.borderRadius,
      spacing: spacing(element)
    };
  }

  window.CatPawMeasurements = {targets, name, read};
})();
