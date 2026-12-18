/* Local sample uploads and WeCom document import progress for the library. */
(function (root) {
  let nextTitleId = 0;

  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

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
        <span class="upload-progress-scroll-thumb" aria-hidden="true" hidden></span>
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
    const scrollThumb = panel.querySelector('.upload-progress-scroll-thumb');
    let opener;
    let timer;
    let wecomTimeouts = [];
    let localBatches = [];
    let wecomRows = [];

    function formatBytes(bytes) {
      return bytes < 1024 ? Math.round(bytes) + ' B' : Number((bytes / 1024).toFixed(1)) + ' KB';
    }

    function setExpanded(expanded) {
      body.hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.title = expanded ? '收起上传详情' : '展开上传详情';
      toggle.setAttribute('aria-label', toggle.title);
    }

    function allTransfers() {
      const list = [];
      for (const batch of localBatches) {
        for (const item of batch.items) list.push(item);
      }
      return list;
    }

    const rowCancelSvg = '<svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m4.25 4.25 7.5 7.5m0-7.5-7.5 7.5"/></svg>';
    function rowCancelButton() {
      return `<button type="button" class="upload-progress-cancel" data-tooltip="取消上传" data-tooltip-placement="left" aria-label="取消上传">${rowCancelSvg}</button>`;
    }

    function removeRowDom(row) {
      if (typeof row.remove === 'function') row.remove();
      else if (Array.isArray(files.children)) {
        const idx = files.children.indexOf(row);
        if (idx !== -1) files.children.splice(idx, 1);
      }
    }

    function cancelLocalItem(target) {
      for (let bIdx = 0; bIdx < localBatches.length; bIdx++) {
        const batch = localBatches[bIdx];
        if (batch.committed || target.complete) continue;
        const iIdx = batch.items.indexOf(target);
        if (iIdx === -1) continue;
        batch.items.splice(iIdx, 1);
        removeRowDom(target.row);
        if (!batch.items.length) localBatches.splice(bIdx, 1);
        if (!allTransfers().length && !wecomRows.length) close();
        else syncQueuePanel();
        return;
      }
    }

    function cancelWeComItem(record) {
      if (record.resolved) return;
      const idx = wecomRows.indexOf(record);
      if (idx === -1) return;
      clearTimeout(record.timeoutId);
      wecomRows.splice(idx, 1);
      removeRowDom(record.row);
      syncWeComActiveRows();
      if (!allTransfers().length && !wecomRows.length) close();
      else syncQueuePanel();
    }

    /* WeCom imports have no byte progress; only the doc being processed spins, waiting rows read 排队中 as lightweight status copy. */
    function syncWeComActiveRows() {
      let active = false;
      for (const item of wecomRows) {
        if (item.resolved) continue;
        if (!active) {
          active = true;
          item.row.dataset.state = 'importing';
          item.detail.textContent = '正在上传…';
        } else {
          item.row.dataset.state = 'queued';
          item.detail.textContent = '排队中';
        }
      }
    }

    function transferRow(sample, duration) {
      const row = document.createElement('div');
      row.className = 'upload-progress-file';
      row.dataset.state = 'uploading';
      row.innerHTML = `${fileIcon(sample)}
        <div class="upload-progress-copy">
          <button type="button" class="upload-progress-name" disabled></button>
          <span class="upload-progress-detail"></span>
        </div>
        <div class="upload-progress-trailing">
          <span class="upload-progress-value" aria-hidden="true"></span>
          <span class="upload-progress-ring" role="progressbar" aria-valuemin="0" aria-valuemax="100"></span>
          ${rowCancelButton()}
        </div>`;
      const name = row.querySelector('.upload-progress-name');
      name.textContent = name.title = sample.name;
      const ring = row.querySelector('.upload-progress-ring');
      ring.setAttribute('aria-label', sample.name + '上传进度');
      const cancelBtn = row.querySelector('.upload-progress-cancel');
      cancelBtn.setAttribute('aria-label', '取消上传：' + sample.name);
      files.appendChild(row);
      const item = {
        sample,
        row,
        name,
        ring,
        cancelBtn,
        duration,
        bytes: 0,
        complete: false,
        detail: row.querySelector('.upload-progress-detail'),
        trailing: row.querySelector('.upload-progress-trailing'),
        value: row.querySelector('.upload-progress-value')
      };
      cancelBtn.onclick = () => cancelLocalItem(item);
      return item;
    }

    function stopLocalInterval() {
      clearInterval(timer);
      timer = undefined;
    }

    function stopTimer() {
      stopLocalInterval();
      while (wecomTimeouts.length) clearTimeout(wecomTimeouts.pop());
    }

    function clearQueueDom() {
      stopTimer();
      if (files.replaceChildren) files.replaceChildren();
      else files.innerHTML = '';
      localBatches = [];
      wecomRows = [];
    }

    function renderRowRetry(trailing, label, handler) {
      trailing.innerHTML = '<button type="button" class="upload-progress-retry">重试</button>';
      trailing.hidden = false;
      const retryBtn = trailing.querySelector('.upload-progress-retry');
      retryBtn.setAttribute('aria-label', '重试上传：' + label);
      retryBtn.onclick = handler;
      return retryBtn;
    }

    function commitLocalBatch(batch) {
      if (batch.committed) return;
      batch.committed = true;
      let entries;
      try {
        entries = batch.commitFn(batch.items.map(item => item.sample));
        batch.failed = false;
      } catch {
        batch.failed = true;
        for (const { sample, row, detail, trailing } of batch.items) {
          row.dataset.state = 'error';
          detail.textContent = '保存失败';
          renderRowRetry(trailing, sample.name, () => retryFailedLocalBatches());
        }
        return;
      }
      batch.items.forEach(({ sample, row, name, detail, trailing }, index) => {
        const entry = entries?.[index] || sample;
        row.dataset.state = 'complete';
        detail.textContent = '上传完成';
        trailing.hidden = true;
        name.textContent = entry.name;
        name.title = '查看资料：' + entry.name;
        name.setAttribute('aria-label', name.title);
        name.disabled = false;
        name.onclick = () => {
          close();
          batch.viewFn?.([entry]);
        };
      });
    }

    function retryFailedLocalBatches() {
      for (const batch of localBatches) {
        if (batch.failed) {
          batch.committed = false;
          batch.failed = false;
          commitLocalBatch(batch);
        }
      }
      syncQueuePanel();
    }

    function isBusy() {
      const localPending = localBatches.some(batch => !batch.committed);
      const wecomPending = wecomRows.some(item => !item.resolved);
      return localPending || wecomPending;
    }

    function syncQueuePanel() {
      const transfers = allTransfers();
      const hasLocal = transfers.length > 0;
      const hasWeCom = wecomRows.length > 0;
      if (!hasLocal && !hasWeCom) return;

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let totalBytes = 0;
      let transferredBytes = 0;
      let finishedLocal = 0;
      let localSucceeded = 0;
      let localSucceededBytes = 0;
      let localFailed = 0;

      for (const batch of localBatches) {
        const elapsed = Math.max(0, now - batch.startedAt);
        let batchAllReached = true;
        for (const item of batch.items) {
          totalBytes += item.sample.size;
          if (batch.committed) {
            transferredBytes += item.sample.size;
            finishedLocal++;
            if (batch.failed) localFailed++;
            else {
              localSucceeded++;
              localSucceededBytes += item.sample.size;
            }
            continue;
          }
          const bytes = Math.min(item.sample.size, Math.floor(item.sample.size * elapsed / item.duration));
          const complete = bytes === item.sample.size;
          const percent = complete ? 100 : Math.floor(bytes * 100 / item.sample.size);
          item.bytes = bytes;
          item.complete = complete;
          transferredBytes += bytes;
          if (complete) finishedLocal++;
          else batchAllReached = false;
          item.row.dataset.state = complete ? 'complete' : 'uploading';
          item.detail.textContent = complete ? '上传完成' : formatBytes(bytes) + ' / ' + formatBytes(item.sample.size);
          item.trailing.hidden = complete;
          item.value.textContent = percent + '%';
          item.ring.style.setProperty('--progress', percent + '%');
          item.ring.setAttribute('aria-valuenow', String(percent));
        }
        if (!batch.committed) {
          if (batchAllReached) {
            commitLocalBatch(batch);
            for (const transferred of batch.items) {
              if (batch.failed) localFailed++;
              else {
                localSucceeded++;
                localSucceededBytes += transferred.sample.size;
              }
            }
          }
        }
      }

      const pendingLocal = localBatches.some(batch => !batch.committed);
      if (!pendingLocal) stopLocalInterval();

      let resolvedWeCom = 0;
      let wecomSucceeded = 0;
      let wecomSucceededBytes = 0;
      let wecomFailed = 0;
      for (const item of wecomRows) {
        if (!item.resolved) continue;
        resolvedWeCom++;
        if (item.task.outcome === 'success' && item.entry) {
          wecomSucceeded++;
          wecomSucceededBytes += Math.max(0, Number(item.entry?.size ?? item.task?.size) || 0);
        }
        else if (item.task.outcome !== 'skipped') wecomFailed++;
      }
      const pendingWeCom = resolvedWeCom < wecomRows.length;
      const uploadedSummaryText = (uploaded, total, bytes) => (
        bytes > 0 ? `已上传 ${uploaded}/${total} 个任务，共 ${formatBytes(bytes)}` : `已上传 ${uploaded}/${total} 个任务`
      );
      const resultTitle = (failed, succeeded = 1) => (failed > 0 ? '上传失败' : succeeded > 0 ? '全部上传成功' : '上传完成');

      /* 1. Pure local / cloud byte-stream upload */
      if (hasLocal && !hasWeCom) {
        delete panel.dataset.mode;
        panel.setAttribute('aria-label', '文件上传');
        fill.setAttribute('aria-valuemin', '0');
        fill.setAttribute('aria-valuemax', '100');
        fill.setAttribute('aria-label', '总上传进度');

        if (pendingLocal) {
          panel.dataset.state = 'uploading';
          const percent = totalBytes ? transferredBytes * 100 / totalBytes : 100;
          fill.style.width = percent + '%';
          fill.setAttribute('aria-valuenow', String(Math.floor(percent)));
          info.textContent = uploadedSummaryText(finishedLocal, transfers.length, transferredBytes);
          action.hidden = false;
          action.textContent = '全部取消上传';
          if (title.textContent !== '上传中') title.textContent = '上传中';
          return;
        }

        if (localFailed > 0) {
          panel.dataset.state = 'error';
          fill.style.width = '0%';
          title.textContent = resultTitle(localFailed);
          info.textContent = uploadedSummaryText(localSucceeded, transfers.length, localSucceededBytes);
          action.hidden = false;
          action.textContent = '全部重试';
          return;
        }

        panel.dataset.state = 'complete';
        title.textContent = resultTitle(0);
        fill.style.width = '100%';
        fill.setAttribute('aria-valuenow', '100');
        info.textContent = uploadedSummaryText(localSucceeded, transfers.length, localSucceededBytes);
        if (document.activeElement === action) toggle.focus({ preventScroll: true });
        action.hidden = true;
        return;
      }

      /* 2. Pure WeCom document snapshot upload (shares unified 上传 copy with autonomous uploads) */
      if (!hasLocal && hasWeCom) {
        panel.dataset.mode = 'wecom';
        panel.setAttribute('aria-label', '文件上传');
        fill.removeAttribute('aria-valuenow');
        fill.removeAttribute('aria-valuemin');
        fill.removeAttribute('aria-valuemax');
        fill.setAttribute('aria-label', '正在上传文档');

        if (pendingWeCom) {
          panel.dataset.state = 'importing';
          title.textContent = '上传中';
          fill.style.width = '100%';
          info.textContent = uploadedSummaryText(wecomSucceeded, wecomRows.length, wecomSucceededBytes);
          action.hidden = false;
          action.textContent = '全部取消上传';
          return;
        }

        if (!wecomFailed && document.activeElement === action) toggle.focus({ preventScroll: true });
        action.hidden = !wecomFailed;
        if (wecomFailed) action.textContent = '全部重试';
        title.textContent = resultTitle(wecomFailed, wecomSucceeded);
        fill.style.width = wecomFailed ? '0%' : '100%';
        panel.dataset.state = wecomFailed ? (wecomFailed === wecomRows.length ? 'error' : 'mixed') : 'complete';
        info.textContent = uploadedSummaryText(wecomSucceeded, wecomRows.length, wecomSucceededBytes);
        return;
      }

      /* 3. Concurrent / Mixed queue (local upload + WeCom import sharing unified 上传 copy) */
      panel.dataset.mode = 'mixed';
      panel.setAttribute('aria-label', '文件上传');
      const totalCount = transfers.length + wecomRows.length;

      if (pendingLocal || pendingWeCom) {
        title.textContent = '上传中';
        action.hidden = false;
        action.textContent = '全部取消上传';
        if (pendingLocal) {
          panel.dataset.state = 'uploading';
          const percent = totalBytes ? transferredBytes * 100 / totalBytes : 100;
          fill.style.width = percent + '%';
          fill.setAttribute('aria-valuemin', '0');
          fill.setAttribute('aria-valuemax', '100');
          fill.setAttribute('aria-valuenow', String(Math.floor(percent)));
          fill.setAttribute('aria-label', '总上传进度');
          info.textContent = uploadedSummaryText(finishedLocal + wecomSucceeded, totalCount, transferredBytes + wecomSucceededBytes);
        } else {
          panel.dataset.state = 'importing';
          fill.style.width = '100%';
          fill.removeAttribute('aria-valuenow');
          fill.removeAttribute('aria-valuemin');
          fill.removeAttribute('aria-valuemax');
          fill.setAttribute('aria-label', '正在上传文档');
          info.textContent = uploadedSummaryText(localSucceeded + wecomSucceeded, totalCount, localSucceededBytes + wecomSucceededBytes);
        }
        return;
      }

      const totalSucceeded = localSucceeded + wecomSucceeded;
      const totalFailed = localFailed + wecomFailed;
      if (!totalFailed && document.activeElement === action) toggle.focus({ preventScroll: true });
      action.hidden = !totalFailed;
      if (totalFailed) action.textContent = '全部重试';
      title.textContent = resultTitle(totalFailed, totalSucceeded);
      fill.style.width = totalFailed ? '0%' : '100%';
      panel.dataset.state = totalFailed ? (totalFailed === totalCount ? 'error' : 'mixed') : 'complete';
      info.textContent = uploadedSummaryText(totalSucceeded, totalCount, localSucceededBytes + wecomSucceededBytes);
    }

    function enqueueLocalTransfers(selectedSamples, commitFn, viewFn) {
      if (!isBusy()) clearQueueDom();
      const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const items = selectedSamples.map((sample, index) => transferRow(
        { ...sample, size: Math.max(1, Number(sample.size) || 1200) },
        2800 + index * 2600
      ));
      localBatches.push({
        items,
        startedAt,
        commitFn: commitFn || commit,
        viewFn: viewFn || viewFiles,
        committed: false,
        failed: false
      });
      panel.hidden = false;
      setExpanded(true);
      if (!timer) timer = setInterval(syncQueuePanel, 100);
      syncQueuePanel();
    }

    function closePicker() {
      if (!dialog.open) return;
      dialog.close();
      if (opener && document.activeElement === opener) opener.blur();
    }

    function close() {
      const restoreFocus = dialog.open || panel.contains(document.activeElement);
      if (dialog.open) dialog.close();
      clearQueueDom();
      panel.hidden = true;
      delete panel.dataset.state;
      delete panel.dataset.mode;
      fill.style.width = '';
      if (restoreFocus) opener?.focus({ preventScroll: true });
      opener = null;
    }

    function open(trigger) {
      if (dialog.open) return;
      if (!isBusy() && panel.dataset.state === 'error' && !panel.dataset.mode) {
        opener = trigger;
        panel.hidden = false;
        setExpanded(true);
        action.focus({ preventScroll: true });
        return;
      }
      opener = trigger;
      choices.forEach(({ checkbox }, index) => { checkbox.checked = index === 0; });
      primary.disabled = !choices.length;
      dialog.showModal();
      (choices[0]?.checkbox || cancel).focus();
    }

    function uploadFiles(items, overrides = {}) {
      const selected = (items || []).filter(Boolean);
      if (!selected.length) return;
      if (!isBusy() && panel.dataset.state === 'error' && !panel.dataset.mode) {
        opener = overrides.opener || opener;
        panel.hidden = false;
        setExpanded(true);
        action.focus({ preventScroll: true });
        return;
      }
      opener = overrides.opener || opener || null;
      enqueueLocalTransfers(selected, overrides.commit || commit, overrides.viewFiles || viewFiles);
    }

    /* WeCom batch/link import progress & result summary; merges seamlessly when local uploads are already running. */
    function importWeComDocs(tasks, overrides = {}) {
      const listTasks = (tasks || []).filter(Boolean);
      if (!listTasks.length) return;
      if (!isBusy()) clearQueueDom();
      opener = overrides.opener || opener || null;
      const commitTask = overrides.commitTask;
      const onLocate = overrides.viewFiles || viewFiles;
      const destination = overrides.destinationLabel || '团队资料库';

      panel.hidden = false;
      setExpanded(true);

      const addedRows = listTasks.map(task => {
        const row = document.createElement('div');
        row.className = 'upload-progress-file wecom-progress-file';
        row.dataset.state = 'importing';
        row.innerHTML = `${fileIcon({ ...task, source: 'wecom' })}
          <div class="upload-progress-copy">
            <button type="button" class="upload-progress-name" disabled></button>
            <span class="upload-progress-detail">正在上传…</span>
          </div>
          <div class="upload-progress-trailing">
            <span class="wecom-importing-spinner" aria-hidden="true"></span>
            ${rowCancelButton()}
          </div>`;
        const name = row.querySelector('.upload-progress-name');
        name.textContent = name.title = task.name;
        const cancelBtn = row.querySelector('.upload-progress-cancel');
        cancelBtn.setAttribute('aria-label', '取消上传：' + task.name);
        files.appendChild(row);
        const record = {
          task,
          row,
          name,
          cancelBtn,
          destination,
          commitTask,
          onLocate,
          detail: row.querySelector('.upload-progress-detail'),
          trailing: row.querySelector('.upload-progress-trailing'),
          resolved: false,
          timeoutId: null,
          entry: null
        };
        cancelBtn.onclick = () => cancelWeComItem(record);
        wecomRows.push(record);
        return record;
      });

      syncWeComActiveRows();
      syncQueuePanel();

      /* Resolve items sequentially so succeeded docs stream into the library in real time while keeping indeterminate progress */
      addedRows.forEach((item, index) => scheduleWeComItem(item, 950 + index * 420));
    }

    function scheduleWeComItem(item, delay) {
      const id = setTimeout(() => resolveWeComItem(item), delay);
      item.timeoutId = id;
      wecomTimeouts.push(id);
    }

    function resolveWeComItem(item) {
      item.resolved = true;
      const { task, row, name, detail, trailing } = item;
      if (task.outcome === 'skipped') {
        row.dataset.state = 'skipped';
        detail.textContent = '已跳过，' + (task.reason || '当前资料库已存在该文档');
        trailing.textContent = '';
        trailing.hidden = true;
      } else if (task.outcome === 'error') {
        row.dataset.state = 'error';
        detail.textContent = '上传失败，' + (task.reason || '无文档导出权限');
        renderRowRetry(trailing, task.name, () => retryWeComItem(item));
      } else {
        try {
          const created = item.commitTask ? item.commitTask(task) : task;
          item.entry = created;
          row.dataset.state = 'complete';
          detail.textContent = '上传完成';
          trailing.textContent = '';
          trailing.hidden = true;
          name.textContent = created.name;
          name.title = '查看资料：' + created.name;
          name.setAttribute('aria-label', name.title);
          name.disabled = false;
          name.onclick = () => {
            close();
            item.onLocate?.([created]);
          };
        } catch (_) {
          item.task = { ...task, outcome: 'error' };
          row.dataset.state = 'error';
          detail.textContent = '上传失败，本地空间不足，未能保存快照';
          renderRowRetry(trailing, task.name, () => retryWeComItem(item));
        }
      }
      syncWeComActiveRows();
      syncQueuePanel();
    }

    function retryWeComItem(item) {
      if (!item.resolved || item.task.outcome !== 'error') return;
      item.task = { ...item.task, outcome: 'success' };
      item.entry = null;
      item.resolved = false;
      item.row.dataset.state = 'importing';
      item.detail.textContent = '正在上传…';
      item.trailing.innerHTML = `<span class="wecom-importing-spinner" aria-hidden="true"></span>${rowCancelButton()}`;
      item.trailing.hidden = false;
      const cancelBtn = item.trailing.querySelector('.upload-progress-cancel');
      cancelBtn.setAttribute('aria-label', '取消上传：' + item.task.name);
      item.cancelBtn = cancelBtn;
      cancelBtn.onclick = () => cancelWeComItem(item);
      syncWeComActiveRows();
      syncQueuePanel();
      scheduleWeComItem(item, 950);
    }

    function retryFailedQueue() {
      retryFailedLocalBatches();
      let retried = false;
      for (const item of wecomRows) {
        if (item.resolved && item.task.outcome === 'error') {
          retried = true;
          retryWeComItem(item);
        }
      }
      if (retried) syncQueuePanel();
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
      enqueueLocalTransfers(selected.map(({ sample }) => sample), commit, viewFiles);
    });
    cancel.addEventListener('click', () => {
      if (isBusy()) closePicker();
      else close();
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (isBusy()) closePicker();
      else close();
    });
    action.addEventListener('click', () => {
      if (!isBusy() && panel.dataset.state === 'error' && !panel.dataset.mode) retryFailedLocalBatches();
      else if (!isBusy() && (panel.dataset.state === 'error' || panel.dataset.state === 'mixed')) retryFailedQueue();
      else if (isBusy()) close();
    });
    function updateProgressScrollThumb() {
      if (!scrollThumb || !files) return;
      const maxScroll = files.scrollHeight - files.clientHeight;
      if (maxScroll <= 1) {
        scrollThumb.hidden = true;
        return;
      }
      scrollThumb.hidden = false;
      const trackTop = (files.offsetTop || 40) + 3;
      const trackHeight = Math.max(24, files.clientHeight - 6);
      const thumbHeight = Math.max(28, Math.round(trackHeight * (files.clientHeight / files.scrollHeight)));
      const travel = Math.max(0, trackHeight - thumbHeight);
      const y = Math.round((files.scrollTop / maxScroll) * travel);
      scrollThumb.style.top = `${trackTop}px`;
      scrollThumb.style.height = `${thumbHeight}px`;
      scrollThumb.style.transform = `translateY(${y}px)`;
    }

    let progressScrollTimer;
    files.addEventListener('scroll', () => {
      updateProgressScrollThumb();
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
})(typeof globalThis !== 'undefined' ? globalThis : window);
