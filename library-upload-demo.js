/* Local sample uploads and WeCom document import progress for the library. */
(function (root) {
  let nextTitleId = 0;

  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const checkBadgeSvg = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.2 3 3 6-6.2"/></svg>';

  function create({ host, progressHost, fileIcon, samples, commit, viewFiles }) {
    const dialog = document.createElement('dialog');
    const titleId = 'library-demo-upload-title-' + ++nextTitleId;
    dialog.className = 'library-demo-upload';
    dialog.dataset.state = 'selecting';
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = `
      <header class="demo-upload-header"><h2 id="${titleId}">上传文件（模拟）</h2></header>
      <p class="demo-upload-destination">上传至 烤棠总部资料库</p>
      <div class="demo-upload-files"></div>
      <footer class="demo-upload-actions">
        <button type="button" class="ds-button" data-cancel>取消</button>
        <button type="button" class="ds-button primary" data-primary>开始上传</button>
      </footer>`;
    host.appendChild(dialog);

    const list = dialog.querySelector('.demo-upload-files');
    const cancel = dialog.querySelector('[data-cancel]');
    const primary = dialog.querySelector('[data-primary]');
    const choices = samples.map(sample => {
      const row = document.createElement('label');
      row.className = 'demo-upload-file';
      row.innerHTML = `<input type="checkbox" class="ds-checkbox">${fileIcon(sample)}
        <span class="demo-upload-name"></span><small class="demo-upload-value"></small>`;
      const checkbox = row.querySelector('input');
      checkbox.setAttribute('aria-label', sample.name);
      row.querySelector('.demo-upload-name').textContent = sample.name;
      row.querySelector('.demo-upload-value').textContent = formatBytes(sample.size);
      list.appendChild(row);
      return { checkbox, sample };
    });

    const panel = document.createElement('section');
    const bodyId = 'library-upload-progress-body-' + nextTitleId;
    panel.className = 'library-upload-progress';
    panel.setAttribute('aria-label', '文件上传');
    panel.hidden = true;
    panel.innerHTML = `
      <header class="upload-progress-header">
        <span class="upload-progress-title" role="status"></span>
        <button type="button" class="upload-progress-toggle" aria-controls="${bodyId}">
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 6 4.5 4.5L12.5 6"/></svg>
        </button>
        <button type="button" class="upload-progress-close" aria-label="关闭上传面板" title="关闭上传面板">
          <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m4 4 8 8m0-8-8 8"/></svg>
        </button>
      </header>
      <div class="upload-progress-body" id="${bodyId}">
        <div class="upload-progress-summary">
          <span class="upload-progress-fill" role="progressbar" aria-label="总上传进度" aria-valuemin="0" aria-valuemax="100"></span>
          <span class="upload-progress-info"></span>
          <button type="button" class="upload-progress-action"></button>
        </div>
        <div class="upload-progress-files"></div>
      </div>`;
    progressHost.appendChild(panel);
    const title = panel.querySelector('.upload-progress-title');
    const body = panel.querySelector('.upload-progress-body');
    const fill = panel.querySelector('.upload-progress-fill');
    const info = panel.querySelector('.upload-progress-info');
    const action = panel.querySelector('.upload-progress-action');
    const toggle = panel.querySelector('.upload-progress-toggle');
    const dismiss = panel.querySelector('.upload-progress-close');
    const files = panel.querySelector('.upload-progress-files');
    let opener;
    let timer;
    let wecomTimeouts = [];
    let transfers = [];
    let activeCommit = commit;
    let activeViewFiles = viewFiles;

    function formatBytes(bytes) {
      return bytes < 1024 ? Math.round(bytes) + ' B' : Number((bytes / 1024).toFixed(1)) + ' KB';
    }

    function setExpanded(expanded) {
      body.hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.title = expanded ? '收起上传详情' : '展开上传详情';
      toggle.setAttribute('aria-label', toggle.title);
    }

    function transferRow(sample) {
      const row = document.createElement('div');
      row.className = 'upload-progress-file';
      row.innerHTML = `${fileIcon(sample)}
        <div class="upload-progress-copy">
          <button type="button" class="upload-progress-name" disabled></button>
          <span class="upload-progress-detail"></span>
        </div>
        <div class="upload-progress-trailing">
          <span class="upload-progress-value" aria-hidden="true"></span>
          <span class="upload-progress-ring" role="progressbar" aria-valuemin="0" aria-valuemax="100"></span>
        </div>`;
      const name = row.querySelector('.upload-progress-name');
      name.textContent = name.title = sample.name;
      const ring = row.querySelector('.upload-progress-ring');
      ring.setAttribute('aria-label', sample.name + '上传进度');
      files.appendChild(row);
      return {
        sample, row, name, ring,
        detail: row.querySelector('.upload-progress-detail'),
        trailing: row.querySelector('.upload-progress-trailing'),
        value: row.querySelector('.upload-progress-value')
      };
    }

    function stopTimer() {
      clearInterval(timer);
      timer = undefined;
      while (wecomTimeouts.length) clearTimeout(wecomTimeouts.pop());
    }

    function resetProgressRole() {
      delete panel.dataset.mode;
      panel.setAttribute('aria-label', '文件上传');
      fill.setAttribute('aria-valuemin', '0');
      fill.setAttribute('aria-valuemax', '100');
      fill.setAttribute('aria-label', '总上传进度');
    }

    function finish() {
      stopTimer();
      let entries;
      try {
        entries = activeCommit(transfers.map(transfer => transfer.sample));
      } catch {
        panel.dataset.state = 'error';
        title.textContent = '上传失败';
        info.textContent = '文件保存失败';
        action.textContent = '重试上传';
        for (const { row, detail } of transfers) {
          row.dataset.state = 'error';
          detail.textContent = '保存失败';
        }
        return;
      }
      panel.dataset.state = 'complete';
      title.textContent = '全部上传成功';
      const totalBytes = transfers.reduce((sum, transfer) => sum + transfer.sample.size, 0);
      info.textContent = '已上传 ' + transfers.length + ' 个任务，共 ' + formatBytes(totalBytes);
      if (document.activeElement === action) toggle.focus({ preventScroll: true });
      action.hidden = true;
      transfers.forEach(({ sample, row, name, detail }, index) => {
        const entry = entries?.[index] || sample;
        row.dataset.state = 'complete';
        detail.textContent = '上传完成';
        name.textContent = entry.name;
        name.title = '查看资料：' + entry.name;
        name.setAttribute('aria-label', name.title);
        name.disabled = false;
        name.onclick = () => {
          close();
          activeViewFiles?.([entry]);
        };
      });
    }

    function start() {
      resetProgressRole();
      panel.dataset.state = 'uploading';
      panel.hidden = false;
      setExpanded(true);
      action.hidden = false;
      action.textContent = '取消全部上传';
      const totalBytes = transfers.reduce((sum, transfer) => sum + transfer.sample.size, 0);
      const started = performance.now();
      function update() {
        const elapsed = performance.now() - started;
        let transferred = 0;
        let finished = 0;
        transfers.forEach(({ sample, row, detail, trailing, value, ring }, index) => {
          const duration = 2800 + index * 2600;
          const bytes = Math.min(sample.size, Math.floor(sample.size * elapsed / duration));
          const complete = bytes === sample.size;
          const percent = complete ? 100 : Math.floor(bytes * 100 / sample.size);
          transferred += bytes;
          if (complete) finished++;
          row.dataset.state = complete ? 'complete' : 'uploading';
          detail.textContent = complete ? '上传完成' : formatBytes(bytes) + ' / ' + formatBytes(sample.size);
          trailing.hidden = complete;
          value.textContent = percent + '%';
          ring.style.setProperty('--progress', percent + '%');
          ring.setAttribute('aria-valuenow', String(percent));
        });
        const percent = totalBytes ? transferred * 100 / totalBytes : 100;
        fill.style.width = percent + '%';
        fill.setAttribute('aria-valuenow', String(Math.floor(percent)));
        info.textContent = '速度：' + formatBytes(elapsed ? transferred * 1000 / elapsed : 0) + '/s';
        const heading = '上传中 ' + finished + '/' + transfers.length;
        if (title.textContent !== heading) title.textContent = heading;
        if (finished === transfers.length) finish();
      }
      timer = setInterval(update, 100);
      update();
    }

    function closePicker() {
      if (!dialog.open) return;
      dialog.close();
      if (opener && document.activeElement === opener) opener.blur();
    }

    function close() {
      const restoreFocus = dialog.open || panel.contains(document.activeElement);
      stopTimer();
      if (dialog.open) dialog.close();
      panel.hidden = true;
      delete panel.dataset.state;
      delete panel.dataset.mode;
      fill.style.width = '';
      files.replaceChildren();
      transfers = [];
      if (restoreFocus) opener?.focus({ preventScroll: true });
      opener = null;
    }

    function isBusy() {
      return panel.dataset.state === 'uploading' || panel.dataset.state === 'importing';
    }

    function open(trigger) {
      if (dialog.open) return;
      if (isBusy() || (panel.dataset.state === 'error' && panel.dataset.mode !== 'wecom')) {
        opener = trigger;
        panel.hidden = false;
        setExpanded(true);
        (panel.dataset.state === 'error' ? action : toggle).focus({ preventScroll: true });
        return;
      }
      close();
      opener = trigger;
      activeCommit = commit;
      activeViewFiles = viewFiles;
      choices.forEach(({ checkbox }, index) => { checkbox.checked = index === 0; });
      primary.disabled = !choices.length;
      dialog.showModal();
      (choices[0]?.checkbox || cancel).focus();
    }

    function uploadFiles(items, overrides = {}) {
      const selected = (items || []).filter(Boolean);
      if (!selected.length) return;
      if (isBusy() || (panel.dataset.state === 'error' && panel.dataset.mode !== 'wecom')) {
        opener = overrides.opener || opener;
        panel.hidden = false;
        setExpanded(true);
        (panel.dataset.state === 'error' ? action : toggle).focus({ preventScroll: true });
        return;
      }
      close();
      opener = overrides.opener || null;
      activeCommit = overrides.commit || commit;
      activeViewFiles = overrides.viewFiles || viewFiles;
      transfers = selected.map(sample => transferRow({ ...sample, size: Math.max(1, Number(sample.size) || 1200) }));
      start();
    }

    /* WeCom batch/link import progress & result summary (no byte speed or percentage; supports success/skip/fail). */
    function importWeComDocs(tasks, overrides = {}) {
      const listTasks = (tasks || []).filter(Boolean);
      if (!listTasks.length) return;
      close();
      opener = overrides.opener || null;
      const commitTask = overrides.commitTask;
      const onLocate = overrides.viewFiles || viewFiles;
      const destination = overrides.destinationLabel || '团队资料库';

      panel.dataset.mode = 'wecom';
      panel.dataset.state = 'importing';
      panel.setAttribute('aria-label', '企业微信文档导入');
      panel.hidden = false;
      setExpanded(true);

      title.textContent = `正在导入企微文档 0/${listTasks.length}`;
      fill.style.width = '100%';
      fill.removeAttribute('aria-valuenow');
      fill.removeAttribute('aria-valuemin');
      fill.removeAttribute('aria-valuemax');
      fill.setAttribute('aria-label', '正在导入企微文档');
      info.textContent = `导入至 ${destination}`;
      const subinfo = document.createElement('span');
      subinfo.className = 'upload-progress-subinfo';
      subinfo.textContent = '正在同步文档快照';
      info.appendChild(subinfo);
      action.hidden = false;
      action.textContent = '取消导入';

      const rows = listTasks.map(task => {
        const row = document.createElement('div');
        row.className = 'upload-progress-file wecom-progress-file';
        row.dataset.state = 'importing';
        row.innerHTML = `${fileIcon({ ...task, source: 'wecom' })}
          <div class="upload-progress-copy">
            <button type="button" class="upload-progress-name" disabled></button>
            <span class="upload-progress-detail">正在导入…</span>
          </div>
          <div class="upload-progress-trailing">
            <span class="wecom-importing-spinner" aria-hidden="true"></span>
          </div>`;
        const name = row.querySelector('.upload-progress-name');
        name.textContent = name.title = task.name;
        files.appendChild(row);
        return {
          task,
          row,
          name,
          detail: row.querySelector('.upload-progress-detail'),
          trailing: row.querySelector('.upload-progress-trailing'),
          resolved: false,
          entry: null
        };
      });

      function finalizeSummary() {
        let succeeded = 0;
        let skipped = 0;
        let failed = 0;
        for (const item of rows) {
          if (item.task.outcome === 'success' && item.entry) succeeded++;
          else if (item.task.outcome === 'skipped') skipped++;
          else failed++;
        }

        if (document.activeElement === action) toggle.focus({ preventScroll: true });
        action.hidden = true;
        fill.style.width = '0%';

        if (failed === rows.length) {
          panel.dataset.state = 'error';
          title.textContent = '企微文档导入失败';
        } else if (succeeded === rows.length) {
          panel.dataset.state = 'complete';
          title.textContent = `导入成功 ${succeeded}/${rows.length}`;
        } else {
          panel.dataset.state = 'mixed';
          title.textContent = '企微文档导入完成';
        }

        const segments = [];
        if (succeeded > 0 || (!skipped && !failed)) {
          segments.push(`<span class="wecom-count-chip is-success"><i aria-hidden="true"></i>成功 ${succeeded}</span>`);
        }
        if (skipped > 0) segments.push(`<span class="wecom-count-chip is-skipped"><i aria-hidden="true"></i>跳过 ${skipped}</span>`);
        if (failed > 0) segments.push(`<span class="wecom-count-chip is-error"><i aria-hidden="true"></i>失败 ${failed}</span>`);
        info.innerHTML = `<span class="wecom-summary-chips">${segments.join('')}</span>`;
      }

      /* Resolve items sequentially so succeeded docs stream into the library in real time while keeping indeterminate progress */
      rows.forEach((item, index) => {
        const delay = 950 + index * 420;
        const id = setTimeout(() => {
          item.resolved = true;
          const { task, row, name, detail, trailing } = item;
          if (task.outcome === 'skipped') {
            row.dataset.state = 'skipped';
            detail.textContent = '已跳过，' + (task.reason || '当前资料库已存在该文档');
            trailing.innerHTML = '<span class="wecom-result-badge is-skipped">已跳过</span>';
          } else if (task.outcome === 'error') {
            row.dataset.state = 'error';
            detail.textContent = '导入失败，' + (task.reason || '无文档导出权限');
            trailing.innerHTML = '<span class="wecom-result-badge is-error">失败</span>';
          } else {
            try {
              const created = commitTask ? commitTask(task) : task;
              item.entry = created;
              row.dataset.state = 'complete';
              detail.textContent = `已导入至 ${destination}${task.wecomAutoSync ? '，自动更新已开启' : ''}`;
              trailing.innerHTML = `<span class="wecom-result-badge is-success">${checkBadgeSvg}已导入</span>`;
              name.textContent = created.name;
              name.title = '查看资料：' + created.name;
              name.setAttribute('aria-label', name.title);
              name.disabled = false;
              name.onclick = () => {
                close();
                onLocate?.([created]);
              };
            } catch (_) {
              task.outcome = 'error';
              row.dataset.state = 'error';
              detail.textContent = '导入失败，本地空间不足，未能保存快照';
              trailing.innerHTML = '<span class="wecom-result-badge is-error">失败</span>';
            }
          }
          const resolvedCount = rows.filter(r => r.resolved).length;
          if (resolvedCount < rows.length) {
            title.textContent = `正在导入企微文档 ${resolvedCount}/${rows.length}`;
          } else {
            finalizeSummary();
          }
        }, delay);
        wecomTimeouts.push(id);
      });
    }

    list.addEventListener('change', () => {
      primary.disabled = !choices.some(({ checkbox }) => checkbox.checked);
    });
    primary.addEventListener('click', () => {
      if (!dialog.open) return;
      const selected = choices.filter(({ checkbox }) => checkbox.checked);
      if (!selected.length) return;
      dialog.close();
      opener?.focus({ preventScroll: true });
      transfers = selected.map(({ sample }) => transferRow(sample));
      start();
    });
    cancel.addEventListener('click', close);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    action.addEventListener('click', () => {
      if (panel.dataset.state === 'error' && panel.dataset.mode !== 'wecom') finish();
      else if (isBusy()) close();
    });
    let progressScrollTimer;
    body.addEventListener('scroll', () => {
      body.classList.add('is-scrolling');
      clearTimeout(progressScrollTimer);
      progressScrollTimer = setTimeout(() => body.classList.remove('is-scrolling'), 650);
    }, { passive: true });
    toggle.addEventListener('click', () => setExpanded(body.hidden));
    function dismissPanel() {
      if (isBusy()) {
        const restoreFocus = panel.contains(document.activeElement);
        panel.hidden = true;
        if (restoreFocus) opener?.focus({ preventScroll: true });
      } else {
        close();
      }
    }
    dismiss.addEventListener('click', dismissPanel);
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismissPanel();
      }
    });
    return { open, closePicker, uploadFiles, importWeComDocs };
  }

  root.CatPawLibraryUploadDemo = { create };
})(window);
