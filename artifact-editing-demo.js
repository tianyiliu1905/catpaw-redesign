/* 产物选区引用：前端交互演示，不连接文件生成或修改服务。 */
(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const slides = [
    {title:'季度经营复盘', subtitle:'2026 Q3 · 服务零售事业部', lines:['稳增长 · 提效率', '经营数据、区域表现与下一步行动']},
    {title:'核心经营指标', subtitle:'季度概览', lines:['营收 1,240 万元', '环比增长 18.4%', '平均履约率 92.6%']},
    {title:'区域业绩表现', subtitle:'华东区域履约率低于整体水平', lines:['华东　480 万元　履约率 89.2%', '华南　420 万元　履约率 94.1%', '华北　340 万元　履约率 94.2%']},
    {title:'门店优秀案例', subtitle:'先验证，再推广', lines:['静安寺店：高峰前置备货', '徐家汇店：出餐与配送交接复核', '下一步：验证相同措施在华东其他门店的效果']},
    {title:'下一步行动', subtitle:'把复盘结论转为跟进计划', lines:['华东：核对晚高峰履约明细', '门店：试行高峰交接检查表', '项目组：每周复核履约率与异常原因']},
  ];
  const deck = item => window.PptWorkbench.model(item,slides);
  const slideImage = (index,item) => {deck(item);return window.PptWorkbench.image(item,index);};
  const slideText = (index,item) => {deck(item);return window.PptWorkbench.text(item,index);};
  function files() {
    return [
      {name:'季度经营复盘.pptx',type:'ppt',artifact:true,sizeBytes:1100000,preview:{kind:'ppt',referenceDemo:true}},
      {name:'季度经营数据.xlsx',type:'excel',artifact:true,sizeBytes:42600,preview:{kind:'excel',referenceDemo:true,sheets:[
        {name:'区域经营',columns:['区域','上季度营收（万元）','本季度营收（万元）','履约率'],rows:[['华东','410','480','89.2%'],['华南','350','420','94.1%'],['华北','287','340','94.2%']]},
        {name:'跟进计划',columns:['对象','行动','负责人','截止时间'],rows:[['华东区域','核对晚高峰履约明细','区域运营','10月30日'],['试点门店','试行交接检查表','门店经理','11月2日'],['项目组','复核履约率与异常原因','数据分析','每周一']]},
      ]}},
      {name:'季度经营复盘说明.docx',type:'word',artifact:true,sizeBytes:28400,preview:{kind:'word',referenceDemo:true,title:'季度经营复盘说明',subtitle:'2026 Q3 · 服务零售事业部 · 示例数据',sections:[
        {heading:'一、季度经营概况',paragraphs:['本季度营收 1,240 万元，较上季度增长约 18.4%，平均履约率为 92.6%。营收增长与履约改善需要分别评价，避免只根据整体增长判断各区域经营质量。']},
        {heading:'二、区域表现与原因分析',paragraphs:['华东区域本季度营收 480 万元，履约率为 89.2%，低于整体水平。当前材料尚不足以确认具体原因，建议结合晚高峰订单明细，核对出餐、到店与交接时间。','华南与华北区域履约率分别为 94.1% 和 94.2%。后续可以对比不同区域的高峰排班与交接流程，验证哪些措施适合推广。']},
        {heading:'三、下一步行动',paragraphs:['区域运营先核对华东晚高峰异常明细；试点门店使用交接检查表；项目组每周复核履约率变化。责任归属与改善目标应在明细核验后确认。']},
      ]}},
    ];
  }
  function renderPpt(preview,item) {return window.PptWorkbench.render(item,slides);}
  function clipped(rect, bounds) {
    const left = Math.max(rect.left, bounds.left), top = Math.max(rect.top, bounds.top);
    const right = Math.min(rect.left + rect.width, bounds.left + bounds.width);
    const bottom = Math.min(rect.top + rect.height, bounds.top + bounds.height);
    return right > left && bottom > top ? {left, top, right, bottom, width:right-left, height:bottom-top} : null;
  }
  function previewCoordinates(host, frame) {
    const bounds = frame?.getBoundingClientRect?.() || host.getBoundingClientRect();
    const scaleX = frame?.offsetWidth ? bounds.width / frame.offsetWidth : 1;
    const scaleY = frame?.offsetHeight ? bounds.height / frame.offsetHeight : 1;
    const originX = frame ? bounds.left + (frame.clientLeft || 0) * scaleX : 0;
    const originY = frame ? bounds.top + (frame.clientTop || 0) * scaleY : 0;
    return {bounds,scaleX,scaleY,originX,originY};
  }
  function projectPreviewRect(host, frame, site, source, coordinates = previewCoordinates(host, frame)) {
    const {bounds,scaleX,scaleY,originX,originY} = coordinates;
    const viewport = site ? siteViewport(host) : host.closest?.('.tool-file-preview-body')?.getBoundingClientRect();
    const visible = viewport ? clipped(bounds, viewport) : bounds;
    return visible && clipped({
      left:originX + source.left * scaleX, top:originY + source.top * scaleY,
      width:source.width * scaleX, height:source.height * scaleY
    }, visible);
  }
  function htmlAnnotationTarget(host, title, event, site = false) {
    const {clientX, clientY, target} = event;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const containsPoint = (rect, x, y, tolerance = 0) => rect && rect.width > 0 && rect.height > 0 &&
      x >= rect.left - tolerance && x <= rect.left + rect.width + tolerance &&
      y >= rect.top - tolerance && y <= rect.top + rect.height + tolerance;

    function textAt(element, x, y, tolerance = 0) {
      const doc = element.ownerDocument;
      const range = doc?.createRange?.();
      if (!range) return null;
      // Inlines can draw text while passing pointer events through to their parent.
      const caret = doc.caretPositionFromPoint?.(x, y)?.offsetNode || doc.caretRangeFromPoint?.(x, y)?.startContainer;
      const nodes = Array.from(element.childNodes || []);
      if (caret?.nodeType === 3 && caret.parentElement !== element && element.contains(caret)) nodes.unshift(caret);
      for (const node of nodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const value = node.textContent;
        let startOffset = value.length - value.trimStart().length;
        let endOffset = value.trimEnd().length;
        range.setStart(node, startOffset);
        range.setEnd(node, endOffset);
        const rects = range.getClientRects ? Array.from(range.getClientRects()) : [range.getBoundingClientRect()];
        const rect = rects.find(box => containsPoint(box, x, y, tolerance));
        if (!rect) continue;
        const line = rects.indexOf(rect);
        if (event.type === 'pointermove') return {rect,node,line};
        if (rects.length > 1) {
          // The same text node can wrap across several lines or bidirectional fragments.
          // Locate the first and last DOM offsets painted inside the highlighted fragment.
          function touchesFragment(start, end) {
            range.setStart(node,start);
            range.setEnd(node,end);
            return Array.from(range.getClientRects()).some(box => box.width > 0 &&
              Math.abs(box.top - rect.top) < 0.5 && box.left < rect.left + rect.width && box.left + box.width > rect.left);
          }
          function firstOffset(low, high, matches) {
            while (low < high) {
              const middle = Math.floor((low + high) / 2);
              if (matches(middle)) high = middle;
              else low = middle + 1;
            }
            return low;
          }
          startOffset = firstOffset(startOffset,endOffset, offset => touchesFragment(startOffset,offset + 1));
          endOffset = firstOffset(startOffset,endOffset, offset => !touchesFragment(offset,endOffset));
          const fragment = value.slice(startOffset,endOffset);
          if (!fragment.trim()) continue;
          // Keep wrapping spaces in the surrounding copy when this line is replaced.
          startOffset += fragment.length - fragment.trimStart().length;
          endOffset -= fragment.length - fragment.trimEnd().length;
        }
        return {text:value.slice(startOffset,endOffset), rect, node, line, startOffset, endOffset};
      }
      return null;
    }

    if (title && (!target || target === title.parentElement || title.contains(target))) {
      const bounds = title.getBoundingClientRect();
      const hit = containsPoint(bounds, clientX, clientY, 5) && textAt(title, clientX, clientY, 5);
      const rect = hit && clipped(hit.rect, bounds);
      if (rect) return {kind:'text', rect, text:hit.text, element:hit.node.parentElement, textNode:hit.node,
        line:hit.line, startOffset:hit.startOffset, endOffset:hit.endOffset, isTitle:true};
    }
    if (!host || (target && !host.contains(target) && target.closest?.('.reference-html') !== host)) return null;
    if (target?.closest?.('.artifact-annotation-canvas, .reference-crop-box, .artifact-selection-menu')) return null;
    const frame = host.querySelector(site ? ':scope > iframe' : 'iframe');
    const inline = site && !frame;
    const doc = inline ? host.ownerDocument : frame?.contentDocument;
    if (!doc?.elementFromPoint) return null;
    const coordinates = previewCoordinates(host,frame);
    const {bounds,scaleX,scaleY,originX,originY} = coordinates;
    if (!containsPoint(bounds, clientX, clientY)) return null;
    const x = (clientX - originX) / scaleX, y = (clientY - originY) / scaleY;
    const element = doc.elementFromPoint(x, y);
    if (!element || (inline && (element === host || !host.contains(element)))) return null;
    const hit = textAt(element, x, y);
    if (!hit && (element === doc.documentElement || element === doc.body)) return null;
    const projectRect = source => projectPreviewRect(host,frame,site,source);
    const rect = projectPreviewRect(host,frame,site,hit?.rect || element.getBoundingClientRect(),coordinates);
    if (!rect) return null;
    const text = hit?.text || element.getAttribute?.('aria-label') || element.getAttribute?.('alt') ||
      (element.innerText || element.textContent || '').trim().replace(/\s+/g, ' ') || element.localName || '元素';
    return {kind:hit ? 'text' : 'element', rect, text, isTitle:false, host,
      element:hit?.node.parentElement || element, textNode:hit?.node, line:hit?.line,
      startOffset:hit?.startOffset, endOffset:hit?.endOffset, projectRect};
  }
  function siteViewport(host) {
    const rect = host.getBoundingClientRect();
    return {left:rect.left + host.clientLeft, top:rect.top + host.clientTop, width:host.clientWidth, height:host.clientHeight};
  }
  function create(options) {
    const {root, getWorkspace, getTask, focusComposer, openReference} = options;
    const drafts = new Map();
    const registry = new Map();
    let nextId = 0, pending = null, drag = null, cropMode = false, activeCropButton = null, generation = 0;
    let site = null, siteHighlightHost = null;
    let editing = null;
    const thumbnailCaptures = new WeakMap();
    // A file node or NoCode screen identifies the preview across content re-renders.
    let webPreview = null;
    const annotationColors = [
      ['红色', '#ef4444'], ['橙色', '#f97316'], ['黄色', '#facc15'],
      ['绿色', '#42c979'], ['蓝色', '#0285ff'], ['紫色', '#9255dc'],
    ];
    let annotationColor = annotationColors[0][1];
    const menu = document.createElement('div');
    menu.className = 'artifact-selection-menu';
    menu.setAttribute('role','dialog'); menu.setAttribute('aria-label','引用所选内容'); menu.hidden = true;
    menu.innerHTML = `
      <div class="artifact-selection-toolbar">
        <span class="artifact-selection-label"></span>
        <button type="button" data-selection-comment aria-expanded="false" aria-controls="artifactCommentEditor"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M7 9h10M7 13h7"/></svg>添加批注</button>
        <button type="button" data-selection-add aria-label="添加到对话" title="添加到对话"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 3C7 3 3 6.8 3 11.5c0 1.5.42 2.92 1.15 4.15L3.57 19q-.27 1.55 1.16 1.13l3.97-.71c1.04.38 2.15.58 3.3.58 5 0 9-3.8 9-8.5S17 3 12 3Z"/><path d="M12 8.5v6M9 11.5h6"/></svg><span>添加到对话</span></button>
      </div>
      <div class="artifact-comment-editor" id="artifactCommentEditor" hidden>
        <span class="artifact-editor-marker artifact-annotation-marker-number" role="img" hidden></span>
        <button type="button" data-comment-expand aria-label="展开属性面板" title="展开属性面板" aria-expanded="false" aria-controls="artifactProperties">
          <svg viewBox="0 0 24 24" class="ic" aria-hidden="true" filter="url(#artifact-toolbar-icon-color)"><image href="assets/annotation-ruler-pen.svg" width="24" height="24"/></svg>
        </button>
        <button type="button" data-comment-delete aria-label="删除批注" title="删除批注">
          <svg viewBox="0 0 24 24" class="ic" aria-hidden="true">
            <defs><filter id="annotation-delete-ink" color-interpolation-filters="sRGB"><feFlood flood-color="currentColor"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs>
            <image href="assets/annotation-trash.svg" width="24" height="24" filter="url(#annotation-delete-ink)"/>
          </svg>
        </button>
        <textarea id="artifactCommentInput" rows="3" aria-label="所选内容的批注" placeholder="输入修改意见"></textarea>
        <button type="button" data-selection-send aria-label="发送" title="发送">
          <svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="m5.5 11.5 6.5-6.5 6.5 6.5M12 5v14"/></svg>
        </button>
        <div class="artifact-comment-footer"><span>批注会随选区一起带入对话</span><button type="button" data-comment-cancel>取消批注</button></div>
      </div>
      <div class="artifact-annotation" hidden>
        <div class="artifact-annotation-tools" role="toolbar" aria-label="截图标注工具">
          <button type="button" data-annotation-tool="circle" aria-label="画圆形"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg></button>
          <button type="button" data-annotation-tool="rect" aria-label="画矩形"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/></svg></button>
          <button type="button" data-annotation-tool="line" aria-label="画直线"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 19 20 5"/></svg></button>
          <button type="button" data-annotation-tool="arrow" aria-label="画箭头"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 19 20 5m-7 0h7v7"/></svg></button>
          <button type="button" data-annotation-tool="pen" aria-label="画笔">
            <svg viewBox="0 0 24 24" class="ic" aria-hidden="true">
              <mask id="annotation-writing-pen-mask" style="mask-type:alpha"><image href="assets/annotation-writing-pen.svg" width="24" height="24"/></mask>
              <rect width="24" height="24" fill="currentColor" stroke="none" mask="url(#annotation-writing-pen-mask)"/>
            </svg>
          </button>
          <div class="artifact-annotation-palette" id="artifactAnnotationPalette" role="group" aria-label="标注颜色" hidden>
            ${annotationColors.map(([label, value]) => `<button type="button" data-annotation-color="${value}" aria-label="${label}" aria-pressed="${value === annotationColor}" style="--annotation-color:${value}"><span class="artifact-annotation-swatch" aria-hidden="true"></span></button>`).join('')}
          </div>
        </div>
        <div class="artifact-annotation-preview"><canvas class="artifact-annotation-canvas" aria-label="原产物选区，可使用上方工具标注"></canvas></div>
      </div>
      <section id="artifactProperties" class="artifact-properties" aria-label="元素属性" hidden></section>`;
    document.body.append(menu);
    const commentButton=menu.querySelector('[data-selection-comment]');
    const addButton=menu.querySelector('[data-selection-add]');
    const selectionToolbar=addButton.parentElement;
    const sendButton=menu.querySelector('[data-selection-send]');
    const deleteButton=menu.querySelector('[data-comment-delete]');
    const expandButton=menu.querySelector('[data-comment-expand]');
    const commentEditor=menu.querySelector('.artifact-comment-editor');
    const editorMarker=menu.querySelector('.artifact-editor-marker');
    const commentInput=menu.querySelector('textarea');
    const propertiesPanel=menu.querySelector('.artifact-properties');
    let propertyTarget=null, inlineEdit=null;
    const properties = propertiesPanel && window.ArtifactProperties.create(propertiesPanel, {
      onApply:propertiesApplied, onCancel:() => closeProperties(true)
    });
    const annotationPanel=menu.querySelector('.artifact-annotation');
    const annotationCanvas=menu.querySelector('.artifact-annotation-canvas');
    const annotationPalette=menu.querySelector('.artifact-annotation-palette');
    let paletteAnchor = null;
    let annotationBase=null,annotationShapes=[],annotationDraft=null,annotationPointer=null;
    let selectionRect=null, dialogAnchor=null;
    const {htmlTitle, htmlHover} = options;
    let hoverHost = null;
    function clearHtmlHover() {
      if (!hoverHost) return;
      delete hoverHost.dataset.annotationHover;
      hoverHost = null;
      htmlHover.hidden = true;
    }
    function updateHtmlHover(event) {
      if (!htmlHover || !cropMode || (!site && activeCropButton !== options.htmlCropButton && activeCropButton !== options.pptCropButton) || drag || !menu.hidden ||
          event.pointerType === 'touch' || event.buttons) {
        clearHtmlHover();
        return;
      }
      const host = site?.host || event.target.closest?.(activeCropButton === options.pptCropButton ? '.reference-slide' : '.reference-html');
      let hit;
      if (host && activeCropButton === options.pptCropButton) {
        const bounds = host.getBoundingClientRect(), pos = point(event,bounds);
        const element = [...deck(getWorkspace())[getWorkspace().referenceSlide||0].elements].reverse().find(e=>pos.x*960>=e.x&&pos.x*960<=e.x+e.w&&pos.y*540>=e.y&&pos.y*540<=e.y+e.h);
        if (element) hit = {kind:element.type==='text'?'text':'element',rect:{left:bounds.left+element.x*bounds.width/960,top:bounds.top+element.y*bounds.height/540,width:element.w*bounds.width/960,height:element.h*bounds.height/540}};
      } else hit = (host || htmlTitle?.contains(event.target)) && htmlAnnotationTarget(host, site ? null : htmlTitle, event, Boolean(site));
      if (!hit) { clearHtmlHover(); return; }
      const nextHost = hit.isTitle ? htmlTitle : host;
      if (hoverHost !== nextHost) clearHtmlHover();
      hoverHost = nextHost;
      hoverHost.dataset.annotationHover = hit.kind;
      htmlHover.dataset.kind = hit.kind;
      const {left, top, width, height} = hit.rect;
      Object.assign(htmlHover.style, {left:left+'px', top:top+'px', width:width+'px', height:height+'px'});
      htmlHover.style.setProperty('--pointer-x', event.clientX+'px');
      htmlHover.style.setProperty('--pointer-y', event.clientY+'px');
      htmlHover.hidden = false;
    }
    const conversationDrafts = document.getElementById('conversationReferences');
    const fullscreenDrafts = document.getElementById('fullscreenReferences');
    const entries = (task = getTask()) => drafts.get(task) || [];
    const previewTask = () => options.taskForArtifact(getWorkspace()?.chain) || getTask();
    function clearHighlights() {
      siteHighlightHost?.querySelector(':scope > .reference-crop-box')?.remove();
      siteHighlightHost = null;
      htmlTitle?.classList.remove('reference-title-selected');
      root.querySelectorAll('.reference-cell-selected,.reference-page-selected').forEach(el=>el.classList.remove('reference-cell-selected','reference-page-selected'));
      if (window.CSS?.highlights) CSS.highlights.delete('artifact-word-selection');
      root.querySelectorAll('.reference-crop-box').forEach(el=>el.hidden=true);
    }
    function hide(clear = false) {
      closeColorPalette();
      finishTextEdit();
      closeProperties();
      clearHtmlHover();
      const pptTarget = propertyTarget?.pptElement && root.querySelector('.ppt-annotation-target');
      if (pptTarget) {
        pptTarget.remove();
        const item = getWorkspace();
        const image = root.querySelector('.reference-slide > img');
        if (image && item?.node?.preview?.kind === 'ppt') image.src = slideImage(item.referenceSlide || 0,item);
      }
      generation++;
      menu.hidden = true;
      menu.classList.remove('artifact-annotation-inline');
      pending = propertyTarget = selectionRect = dialogAnchor = editing = null;
      if (editorMarker && !editorMarker.hidden) {
        editorMarker.hidden = true;
        options.onAnnotationEditorChange?.();
      }
      commentInput.value = '';
      commentEditor.hidden = true;
      commentButton.setAttribute('aria-expanded','false');
      annotationBase = annotationDraft = annotationPointer = null;
      annotationShapes = [];
      annotationCanvas?.remove();
      if (annotationPanel) annotationPanel.hidden = true;
      if (clear) clearHighlights();
    }
    function setCropButtonState(button, pressed) {
      const text = button.dataset.referenceCrop || (pressed ? '取消框选' : '标注区域');
      const label = button.querySelector('.file-ppt-action-label') || button;
      label.textContent = text;
      button.title = text;
      button.setAttribute('aria-pressed', String(pressed));
    }
    function clearSelection() {
      drag = null;
      hide(true);
    }
    function cancel() {
      const previous=activeCropButton;
      clearSelection();
      cropMode = false;
      activeCropButton = null;
      root.classList.remove('reference-cropping');
      [...new Set([options.pptCropButton,options.wordCropButton,options.htmlCropButton,previous].filter(Boolean))].forEach(button=>{
        setCropButtonState(button,false);
      });
      site?.host.classList.remove('site-annotation-active');
      site = null;
      webPreview = null;
    }
    function resetForPreview(owner) {
      if (owner && owner === webPreview) clearSelection();
      else cancel();
    }
    function toggleCrop(crop){
      const next=activeCropButton!==crop||!cropMode;
      cancel();
      cropMode=next;activeCropButton=next?crop:null;
      if (next && (crop === options.htmlCropButton || crop === options.pptCropButton)) webPreview = getWorkspace().node;
      setCropButtonState(crop,cropMode);
      root.classList.toggle('reference-cropping',cropMode);
    }
    function toggleSite(context) {
      const next = site?.host !== context.host;
      cancel();
      if (!next) return;
      site = context;
      webPreview = site.host;
      activeCropButton = site.button;
      cropMode = true;
      setCropButtonState(site.button,true);
      site.host.classList.add('site-annotation-active');
    }
    function cancelSite(host) {
      if (site && (!host || site.host === host)) cancel();
      else if (siteHighlightHost && (!host || siteHighlightHost === host)) {
        siteHighlightHost.querySelector(':scope > .reference-crop-box')?.remove();
        siteHighlightHost = null;
      }
    }
    function base(item,kind,label) { return {id:`selection-${++nextId}`,node:item.node,chain:item.chain.slice(),task:options.taskForArtifact(item.chain) || getTask(),kind,label,fileName:item.node.name}; }
    function positionPropertiesPanel(bar, bounds) {
      const gap = 8;
      const width = Math.min(360, bounds.right - bounds.left);
      const above = bar.top - gap - bounds.top;
      const below = bounds.bottom - bar.bottom - gap;
      // Keep the inspector below the comment input; flip above when space is limited.
      const placeBelow = below >= 220 || below >= above;
      const left = Math.max(bounds.left, Math.min(bar.left, bounds.right - width));
      const maxHeight = Math.max(0, placeBelow ? below : above);
      const top = placeBelow ? bar.bottom + gap : null;
      propertiesPanel.style.width = width + 'px';
      propertiesPanel.style.left = left + 'px';
      propertiesPanel.style.setProperty('--artifact-properties-max-height', maxHeight + 'px');
      propertiesPanel.style.top = top === null ? 'auto' : top + 'px';
      propertiesPanel.style.bottom = top === null ? (innerHeight - bar.top + gap) + 'px' : 'auto';
    }
    function positionMenu() {
      if(!selectionRect)return;
      const rect=annotationBase&&pending?.annotationScreenshot?annotationCanvas.getBoundingClientRect():selectionRect;
      const anchorHost = propertyTarget?.host || (propertyTarget?.isTitle && htmlTitle) || (pending?.annotationScreenshot && (site?.host || root));
      const pane = anchorHost?.closest?.('.wb-pane')?.getBoundingClientRect();
      const leftEdge = Math.max(8,pane?.left ?? 8);
      const rightEdge = Math.min(innerWidth-8,pane?.right ?? innerWidth-8);
      const markerSpace = editorMarker && !editorMarker.hidden ? editorMarker.offsetWidth + 8 : 0;
      if (pane || markerSpace) menu.style.setProperty('--annotation-pane-width',Math.max(0,rightEdge-leftEdge-markerSpace)+'px');
      const width=menu.offsetWidth,height=menu.offsetHeight;
      const topEdge = Math.max(8,pane?.top ?? 8);
      const bottomEdge = Math.min(innerHeight,pane?.bottom ?? innerHeight) - 8;
      const x = dialogAnchor ? rect.left + dialogAnchor.x * rect.width : rect.left;
      const y = dialogAnchor ? rect.top + dialogAnchor.y * rect.height : null;
      const below = (y ?? rect.bottom) + 8;
      const above = (y ?? rect.top) - 8 - height;
      // Open above an upward drag to keep the selected drawing area clear.
      const preferAbove = pending?.annotationScreenshot && dialogAnchor?.y < 0.5;
      const placeAbove = (preferAbove && above >= topEdge) || below + height > bottomEdge;
      const top = placeAbove ? above : below;
      menu.style.left = Math.max(leftEdge + markerSpace,Math.min(x,rightEdge-width)) + 'px';
      menu.style.top = Math.max(topEdge,Math.min(top,bottomEdge-height)) + 'px';
      if (propertiesPanel && !propertiesPanel.hidden) {
        positionPropertiesPanel(menu.getBoundingClientRect(), {
          left:leftEdge, right:rightEdge, top:topEdge, bottom:bottomEdge
        });
      }
      if (paletteAnchor) positionColorPalette();
    }
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(positionMenu).observe(menu);
    function isWebAnnotation(ref) {
      return ['html-title','html-region','site-region'].includes(ref?.kind) || Boolean(ref?.kind === 'ppt' && ref.pptAnnotation);
    }
    function openProperties() {
      const hit = propertyTarget;
      const supportedProperties = hit?.pptElement ? ['width','height','opacity', ...(hit.kind === 'text'
        ? ['text','color','fontFamily','fontSize','fontWeight','textAlign','decoration','fontStyle','textDecoration','backgroundColor']
        : hit.pptElement.type === 'shape' ? ['backgroundColor','radius'] : [])] : undefined;
      properties.open(hit.element,hit.textNode,editing?.original.propertyChanges,{supportedProperties,elementTag:hit.pptElement?.type,
        excludedValues:hit.pptElement ? {textAlign:['justify']} : undefined});
    }
    function pptTarget(item, element) {
      const host = root.querySelector('.reference-slide');
      const rect = host.getBoundingClientRect(), scale = rect.width / 960;
      const target = document.createElement('div');
      target.className = 'ppt-annotation-target';
      Object.assign(target.style, {position:'absolute',left:element.x/9.6+'%',top:element.y/5.4+'%',width:element.w+'px',height:element.h+'px',
        transform:`scale(${scale})`,transformOrigin:'top left',boxSizing:'border-box',margin:'0',padding:'0',
        color:element.color || '#183f42',backgroundColor:element.type === 'shape' ? element.color : element.highlight || 'transparent',
        fontFamily:element.fontFamily || 'PingFang SC, Microsoft YaHei, sans-serif',fontSize:(element.size || 24)+'px',
        fontWeight:element.fontWeight || (element.bold ? '600':'400'),fontStyle:element.italic ? 'italic':'normal',
        lineHeight:String(element.lineHeight || 1.25),textAlign:element.align || 'left',
        textDecoration:[element.underline?'underline':'',element.strike?'line-through':''].filter(Boolean).join(' ') || 'none',
        borderRadius:(element.radius ?? 10)+'px',opacity:String(element.opacity ?? 1),whiteSpace:'pre-wrap'});
      if (element.type === 'text') target.textContent = element.text;
      host.append(target);
      if (element.type === 'text') host.querySelector('img').src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.PptWorkbench.svg(item,item.referenceSlide,element.id));
      const node = element.type === 'text' ? target.firstChild : null;
      return {kind:node?'text':'element',element:target,textNode:node,startOffset:0,endOffset:node?.length,
        text:element.text || element.type,host,pptElement:element,pptItem:item,rect:target.getBoundingClientRect(),projectRect:rect=>rect};
    }
    function syncPptTarget(hit, changes = {}) {
      const item = hit.pptItem, element = hit.pptElement;
      window.PptWorkbench.commit(item, () => {
        for (const [key,change] of Object.entries(changes)) {
          const value = change.to;
          if (key === 'text') element.text = value;
          if (key === 'width') element.w = Math.max(1,Number(value));
          if (key === 'height') element.h = Math.max(1,Number(value));
          if (key === 'fontSize') element.size = Math.max(1,Number(value));
          if (key === 'fontWeight') {element.fontWeight = value;element.bold = Number(value) >= 600;}
          if (key === 'fontFamily') element.fontFamily = value;
          if (key === 'color' && element.type === 'text') element.color = value;
          if (key === 'backgroundColor') {if(element.type === 'shape')element.color=value;else element.highlight=value;}
          if (key === 'textAlign') element.align = value;
          if (key === 'fontStyle') element.italic = value === 'italic';
          if (key === 'textDecoration') {element.underline=value.includes('underline');element.strike=value.includes('line-through');}
          if (key === 'opacity') element.opacity = Number(value)/100;
          if (key === 'radius') element.radius = Number(value);
        }
      });
      if (pending) {
        pending.box = {x:element.x/960,y:element.y/540,w:element.w/960,h:element.h/540};
        pending.pageText = slideText(item.referenceSlide,item);
        pending.image = slideImage(item.referenceSlide,item);
      }
      const preview = root.querySelector('.reference-slide > img');
      if (preview) preview.src = element.type === 'text'
        ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.PptWorkbench.svg(item,item.referenceSlide,element.id))
        : slideImage(item.referenceSlide,item);
      const thumbnail = root.querySelector(`[data-reference-slide="${item.referenceSlide}"] img`);
      if (thumbnail) thumbnail.src = slideImage(item.referenceSlide,item);
      const undoButton = root.querySelector('[data-ppt-action="undo"]');
      if (undoButton) undoButton.disabled = !item.node.preview.history.past.length;
      const redoButton = root.querySelector('[data-ppt-action="redo"]');
      if (redoButton) redoButton.disabled = !item.node.preview.history.future.length;
    }
    function showPptElement(item, element, pointer) {
      const index=item.referenceSlide||0, hit=pptTarget(item,element);
      const box={x:element.x/960,y:element.y/540,w:element.w/960,h:element.h/540};
      drawBox(box,hit.host,hit.kind);
      show({...base(item,'ppt',`第 ${index+1} 页`),pptAnnotation:true,slide:index,slideId:deck(item)[index].id,elementId:element.id,
        targetKind:hit.kind,nodeName:element.type,box,text:element.text || element.type,image:slideImage(index,item),pageText:slideText(index,item)},hit.rect,hit,pointer);
    }
    function updateEditorMarker(refs) {
      if (!editorMarker || editorMarker.hidden || !isWebAnnotation(pending)) return;
      const index = refs.findIndex(ref => ref.id === pending.id);
      editorMarker.textContent = index < 0 ? '' : String(index + 1);
      editorMarker.setAttribute('aria-label', index < 0 ? '待发送批注' : '第' + (index + 1) + '条批注');
      return pending.id;
    }
    function setPropertiesExpanded(expanded) {
      const label = expanded ? '收起属性面板' : '展开属性面板';
      expandButton.setAttribute('aria-expanded', String(expanded));
      expandButton.setAttribute('aria-label', label);
      expandButton.title = label;
      menu.classList.toggle('properties-open',expanded);
    }
    function closeProperties(returnFocus = false) {
      if (!properties) return;
      if (!propertiesPanel.hidden) properties.close();
      setPropertiesExpanded(false);
      if (returnFocus) {
        positionMenu();
        expandButton.focus({preventScroll:true});
      }
    }
    function measureTarget(hit) {
      const {element,textNode:node} = hit;
      let source = element.getBoundingClientRect();
      if (node?.isConnected) {
        const range = element.ownerDocument.createRange();
        range.setStart(node,Math.min(hit.startOffset ?? 0,node.length));
        range.setEnd(node,Math.min(hit.endOffset ?? node.length,node.length));
        const lines = range.getClientRects();
        source = lines.length ? range.getBoundingClientRect() : source;
      }
      return hit.projectRect ? hit.projectRect(source) : source;
    }
    function updateTextAnchor(hit, rect) {
      if (!rect || !pending) return;
      selectionRect = rect;
      const viewport = site ? siteViewport(hit.host) : hit.host.getBoundingClientRect();
      pending.box = relativeBox(rect,viewport);
      if (!inlineEdit) drawBox(pending.box,hit.host,'text');
      positionMenu();
    }
    function finishTextEdit(action = 'commit') {
      if (!inlineEdit) return;
      const {field,hit,before,after,original,changed,selectionStyle} = inlineEdit;
      inlineEdit = null;
      let value = original;
      if (action === 'delete') value = '';
      else if (action === 'commit' && changed) value = field.textContent ? field.innerText : '';
      const node = hit.textNode;
      node.data = before.data + value + after.data;
      field.replaceWith(node);
      before.remove();
      after.remove();
      selectionStyle?.remove();
      hit.endOffset = hit.startOffset + value.length;
      if (pending.textAnchor) pending.textAnchor.end = hit.endOffset;
      hit.text = value;
      pending.text = value;
      if (value !== original) {
        pending.propertyEdits = [{property:'textContent', from:original, to:value}];
        if (hit.pptElement) syncPptTarget(hit,{text:{from:original,to:value}});
        else (site || options).onTextEdit?.(hit,pending);
      }
      if (value && !hit.pptElement) updateTextAnchor(hit,measureTarget(hit));
      else if (value) positionMenu();
      else hide(true);
    }
    function beginTextEdit(hit) {
      const node = hit.textNode, doc = node.ownerDocument;
      const field = doc.createElement('span');
      field.className = 'artifact-inline-text';
      field.contentEditable = 'plaintext-only';
      field.setAttribute('role','textbox');
      field.setAttribute('aria-label','编辑所选文字');
      field.style.cssText = 'all:unset;display:inline;cursor:text;user-select:text;outline:0';
      const original = node.data.slice(hit.startOffset,hit.endOffset);
      field.textContent = original;
      const before = doc.createTextNode(node.data.slice(0,hit.startOffset));
      const after = doc.createTextNode(node.data.slice(hit.endOffset));
      const frame = doc.defaultView.frameElement;
      let selectionStyle;
      if (frame) {
        selectionStyle = doc.createElement('style');
        const green = getComputedStyle(hit.host).getPropertyValue('--brand-green');
        selectionStyle.textContent = '.artifact-inline-text::selection{background:color-mix(in srgb,' + green + ' 25%,transparent);color:inherit}';
        doc.head.append(selectionStyle);
      }
      const edit = {field,hit,before,after,original,selectionStyle,frame,changed:false};
      inlineEdit = edit;
      node.replaceWith(before,field,after);
      hit.host.querySelector('.reference-crop-box').hidden = true;
      field.addEventListener('input',() => {
        edit.changed = true;
        updateTextAnchor(hit,hit.projectRect(field.getBoundingClientRect()));
      });
      field.addEventListener('blur',() => {
        if (inlineEdit?.field === field) finishTextEdit();
      });
      field.addEventListener('keydown',event => {
        event.stopPropagation();
        if (event.isComposing || (event.key !== 'Escape' && event.key !== 'Enter')) return;
        event.preventDefault();
        finishTextEdit(event.key === 'Escape' ? 'revert' : 'commit');
        (menu.hidden ? activeCropButton : commentInput)?.focus({preventScroll:true});
      });
      field.focus({preventScroll:true});
      const range = doc.createRange();
      range.selectNodeContents(field);
      const selection = doc.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    // Capture mode intercepts iframe pointer events. Place the native text caret at the
    // corresponding point inside the frame so clicking and dragging still edit in place.
    function placeFrameCaret(event, extend = false) {
      const edit = inlineEdit;
      if (!edit?.frame) return false;
      const {frame,field} = edit, doc = field.ownerDocument;
      const bounds = frame.getBoundingClientRect();
      const x = (event.clientX - bounds.left) * frame.offsetWidth / bounds.width - frame.clientLeft;
      const y = (event.clientY - bounds.top) * frame.offsetHeight / bounds.height - frame.clientTop;
      if (!extend && !Array.from(field.getClientRects()).some(rect =>
        x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)) return false;
      const point = doc.caretPositionFromPoint?.(x,y);
      const range = point ? null : doc.caretRangeFromPoint?.(x,y);
      const node = point?.offsetNode || range?.startContainer;
      if (!node || !field.contains(node)) return false;
      const offset = point?.offset ?? range.startOffset;
      event.preventDefault();
      const selection = doc.getSelection();
      if (extend || event.shiftKey) selection.extend(node,offset);
      else selection.collapse(node,offset);
      edit.pointerId = event.pointerId;
      return true;
    }
    async function propertiesApplied(element, propertyChanges, propertyEdits) {
      const hit = propertyTarget;
      if (!pending || !hit || hit.element !== element) return;
      const owner = site;
      if (hit.pptElement) syncPptTarget(hit,propertyChanges);
      const rect = measureTarget(hit);
      const text = propertyChanges.text?.to ?? (hit.kind === 'text' ? pending.text :
        element.getAttribute('aria-label') || element.getAttribute('alt') || element.textContent);
      const changes = {...pending.propertyChanges};
      for (const [key, change] of Object.entries(propertyChanges)) {
        changes[key] = {from:changes[key]?.from ?? change.from, to:change.to};
        if (changes[key].from === change.to) delete changes[key];
      }
      const edits = new Map((pending.propertyEdits || []).map(edit => [edit.property, edit]));
      for (const edit of propertyEdits) {
        const from = edits.get(edit.property)?.from ?? edit.from;
        if (from === edit.to) edits.delete(edit.property);
        else edits.set(edit.property, {...edit, from});
      }
      const ref = {...pending, text:text.trim().replace(/\s+/g, ' '), comment:commentInput.value.trim(), propertyChanges:changes, propertyEdits:[...edits.values()]};
      if (ref.textAnchor && propertyChanges.text) ref.textAnchor = {...ref.textAnchor, start:0, end:text.length};
      const saved = editing?.original || ref;
      let thumbnail;
      if (hit.pptElement) {
        ref.box = {...pending.box};
        ref.image = slideImage(hit.pptItem.referenceSlide,hit.pptItem);
      } else if (rect && hit.host) {
        const viewport = owner ? siteViewport(hit.host) : hit.host.getBoundingClientRect();
        ref.box = relativeBox(rect,viewport);
        // Keep the selected image available if the user sends before this refresh finishes.
        thumbnail = captureHtmlRegion(hit.host,ref,viewport,Boolean(owner))
          .then(canvas => canvas.toDataURL('image/png')).catch(() => null);
      }
      if (editing) {
        if (editing.onSave(saved,ref) === false) {clearSelection();return;}
      } else if (owner) owner.onStage(ref);
      else if (options.onStage) {
        if (options.onStage(ref) === false) return;
      } else restoreDraft([ref],ref.task);
      hide(true);
      activeCropButton?.focus({preventScroll:true});
      // A slow image capture must never delay or re-add an applied annotation.
      if (thumbnail) {
        thumbnailCaptures.set(saved,thumbnail);
        const image = await thumbnail;
        if (!image || thumbnailCaptures.get(saved) !== thumbnail) return;
        thumbnailCaptures.delete(saved);
        saved.image = image;
        if (owner) owner.refreshDraftPreview(saved);
        else if (entries(saved.task).includes(saved)) renderDrafts();
      }
    }
    function show(ref, rect, hit = null, pointer = null) {
      closeProperties();
      propertyTarget = hit;
      const webAnnotation = isWebAnnotation(ref);
      if (webAnnotation && hit?.element?.localName) ref.nodeName = hit.element.localName.toLowerCase();
      if (webAnnotation && hit?.textNode) {
        ref.textAnchor = {index:Array.from(hit.element?.childNodes || []).indexOf(hit.textNode),
          start:hit.startOffset, end:hit.endOffset};
      }
      const drawing = Boolean(ref.annotationScreenshot && annotationPanel);
      const compact = webAnnotation || drawing;
      const editableText = !editing && hit?.kind === 'text' && !hit.isTitle;
      if (deleteButton) {
        deleteButton.title = editableText ? '删除所选文字' : '删除批注';
        deleteButton.setAttribute('aria-label',deleteButton.title);
      }
      menu.classList.toggle('artifact-web-comment',webAnnotation);
      menu.classList.toggle('artifact-target-comment',webAnnotation && !drawing);
      menu.classList.toggle('artifact-annotation-inline',drawing);
      if (drawing && !webAnnotation) commentEditor.append(addButton);
      else if (addButton.parentElement === commentEditor) selectionToolbar.append(addButton);
      commentInput.rows = compact ? 1 : 3;
      dialogAnchor = Number.isFinite(pointer?.clientX) && Number.isFinite(pointer?.clientY)
        ? point(pointer,rect) : null;
      pending=ref;selectionRect=rect;commentInput.value=ref.comment||'';commentEditor.hidden=!compact&&!ref.comment;
      commentButton.setAttribute('aria-expanded',String(!commentEditor.hidden));
      if(annotationPanel)annotationPanel.hidden=!ref.annotationScreenshot;
      menu.querySelector('.artifact-selection-label').textContent=ref.label;menu.hidden=false;
      if (editorMarker) editorMarker.hidden = !webAnnotation;
      if (webAnnotation) options.onAnnotationEditorChange?.();
      positionMenu();
      if (editableText) beginTextEdit(hit);
      else if (compact) commentInput.focus({preventScroll:true});
    }
    function card(ref, removable) {
      const annotation = isWebAnnotation(ref);
      return `<div class="artifact-reference-card"${annotation ? ' data-web-annotation' : ''}><button type="button" data-artifact-reference="${ref.id}" title="回到引用位置：${escape(ref.label)}">${ref.image ? `<img src="${ref.image}" alt="引用的页面或区域">` : `<span class="artifact-reference-type">${ref.kind==='excel'?'表格':ref.kind==='material'?'资料':'文字'}</span>`}<span class="artifact-reference-copy"><strong>${escape(ref.fileName)} · ${escape(ref.label)}</strong>${ref.comment ? `<span class="artifact-reference-comment">${escape(ref.comment)}</span>` : ''}<small>${escape(ref.text)}</small></span></button>${removable ? `<button class="artifact-reference-remove" type="button" data-artifact-reference-remove="${ref.id}" aria-label="移除引用：${escape(ref.label)}">×</button>`:''}</div>`;
    }
    function renderDraftList(container, refs) {
      container.hidden = !refs.length;
      container.innerHTML = refs.map(ref => card(ref,true)).join('');
    }
    function renderDrafts() {
      renderDraftList(conversationDrafts,entries());
      renderDraftList(fullscreenDrafts,entries(previewTask()));
      options.referencesChanged?.();
    }
    function restoreDraft(refs, task = getTask()) {
      const list = entries(task).slice();
      for (const ref of refs) {
        if (!list.some(entry => entry.id === ref.id)) list.push(ref);
        registry.set(ref.id,ref);
      }
      drafts.set(task,list);
      renderDrafts();
    }
    function renderSent(refs = []) {return refs.length ? `<div class="artifact-sent-references">${refs.map(ref=>card(ref,false)).join('')}</div>`:'';}
    function submitSelection() {
      finishTextEdit();
      if(!pending) return;
      const ref={...pending,comment:commentInput.value.trim()};
      if (ref.annotationScreenshot && isWebAnnotation(ref) && annotationCanvas?.dataset.drawingTool) {
        ref.drawingTool = annotationCanvas.dataset.drawingTool;
        ref.drawingColor = annotationColor;
      }
      if (editing) {
        if (!annotationShapes.length && editing.original.image) ref.image = editing.original.image;
        editing.onSave(editing.original,ref);
        clearSelection();
        activeCropButton?.focus({preventScroll:true});
        return;
      }
      if (isWebAnnotation(ref)) {
        if (ref.kind !== 'site-region' && options.shouldStageWebAnnotation?.(ref)) {
          clearSelection();
          restoreDraft([ref],ref.task);
          document.getElementById('fullscreenChatInput')?.focus({preventScroll:true});
          return;
        }
        const send = ref.kind === 'site-region' ? site.onSend : options.onSend;
        if (send) {if (send(ref) === false) return;}
        else restoreDraft([ref],ref.task);
        if (ref.kind !== 'site-region') registry.set(ref.id,ref);
        clearSelection();
        return;
      }
      options.ensureTask(ref.task);
      const list=entries().slice();
      if(!list.some(entry=>entry.node===ref.node&&entry.label===ref.label&&entry.text===ref.text&&(entry.comment||'')===ref.comment&&JSON.stringify(entry.box)===JSON.stringify(ref.box)&&entry.image===ref.image)){list.push(ref);registry.set(ref.id,ref);}
      drafts.set(getTask(),list);hide();renderDrafts();focusComposer();
    }
    menu.addEventListener('pointerdown',event=>{if(event.target!==commentInput&&!propertiesPanel?.contains(event.target))event.preventDefault();});
    addButton.addEventListener('click',submitSelection);
    sendButton?.addEventListener('click',submitSelection);
    deleteButton?.addEventListener('click', () => {
      if (editing) {
        thumbnailCaptures.delete(editing.original);
        editing.onDelete(editing.original);
        clearSelection();
        activeCropButton?.focus({preventScroll:true});
        return;
      }
      const hit = propertyTarget;
      if (hit?.kind === 'text' && !hit.isTitle) {
        if (inlineEdit) finishTextEdit('delete');
        else {
          hit.textNode.deleteData(hit.startOffset,hit.endOffset-hit.startOffset);
          if (hit.pptElement) syncPptTarget(hit,{text:{from:hit.pptElement.text,to:hit.element.textContent}});
          else (site || options).onTextEdit?.(hit,pending);
        }
      }
      hide(true);
      activeCropButton?.focus({preventScroll:true});
    });
    expandButton?.addEventListener('click', () => {
      finishTextEdit();
      if (!propertyTarget || !properties) return;
      if (!propertiesPanel.hidden) {closeProperties(true);return;}
      openProperties();
      setPropertiesExpanded(true);
      positionMenu();
      expandButton.focus({preventScroll:true});
    });
    commentButton.addEventListener('click',()=>{
      commentEditor.hidden=false;commentButton.setAttribute('aria-expanded','true');positionMenu();commentInput.focus({preventScroll:true});
    });
    function dismissComment() {
      commentInput.value='';commentEditor.hidden=true;commentButton.setAttribute('aria-expanded','false');positionMenu();commentButton.focus({preventScroll:true});
    }
    menu.querySelector('[data-comment-cancel]').addEventListener('click',dismissComment);
    commentInput.addEventListener('keydown',event=>{
      if(event.isComposing)return;
      const compact = isWebAnnotation(pending) || pending?.annotationScreenshot;
      const singleLine = compact && commentInput.rows === 1;
      if(event.key==='Enter'){
        if(event.metaKey||event.ctrlKey||(singleLine&&!event.shiftKey)){event.preventDefault();event.stopPropagation();submitSelection();}
        else if(singleLine&&event.shiftKey){commentInput.rows=4;positionMenu();}
      }
      if(event.key==='Escape'){
        event.preventDefault();event.stopPropagation();
        if(!compact){dismissComment();return;}
        if(propertiesPanel && !propertiesPanel.hidden){closeProperties(true);return;}
        if(commentInput.rows>1){commentInput.rows=1;positionMenu();return;}
        const button = activeCropButton;
        resetForPreview(webPreview);
        button?.focus({preventScroll:true});
      }
    });
    function drawAnnotation(shape,ctx,width,height) {
      const a=shape.start,b=shape.end||a;
      const x=a.x*width,y=a.y*height,dx=(b.x-a.x)*width,dy=(b.y-a.y)*height;
      ctx.save();
      ctx.strokeStyle = shape.color;
      ctx.lineWidth = Math.max(2,Math.min(width,height)/180);
      ctx.lineCap = ctx.lineJoin = 'round';
      if(shape.tool==='circle'){
        ctx.beginPath();ctx.ellipse(x+dx/2,y+dy/2,Math.max(1,Math.abs(dx)/2),Math.max(1,Math.abs(dy)/2),0,0,Math.PI*2);ctx.stroke();
      }else if(shape.tool==='rect'){
        ctx.strokeRect(x,y,dx,dy);
      }else if(shape.tool==='pen'){
        const points=shape.points||[a];ctx.beginPath();ctx.moveTo(points[0].x*width,points[0].y*height);
        if(points.length===1)ctx.lineTo(points[0].x*width+.1,points[0].y*height+.1);
        else points.slice(1).forEach(p=>ctx.lineTo(p.x*width,p.y*height));
        ctx.stroke();
      }else{
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();
        if(shape.tool==='arrow'){
          const angle=Math.atan2(dy,dx),head=Math.max(10,Math.min(width,height)/24);
          ctx.beginPath();ctx.moveTo(x+dx-head*Math.cos(angle-.55),y+dy-head*Math.sin(angle-.55));ctx.lineTo(x+dx,y+dy);ctx.lineTo(x+dx-head*Math.cos(angle+.55),y+dy-head*Math.sin(angle+.55));ctx.stroke();
        }
      }
      ctx.restore();
    }
    function renderAnnotation() {
      if(!annotationCanvas||!annotationBase)return;
      const ctx=annotationCanvas.getContext('2d');if(!ctx)return;
      ctx.clearRect(0,0,annotationCanvas.width,annotationCanvas.height);
      ctx.drawImage(annotationBase,0,0,annotationCanvas.width,annotationCanvas.height);
      annotationShapes.forEach(shape=>drawAnnotation(shape,ctx,annotationCanvas.width,annotationCanvas.height));
      if(annotationDraft)drawAnnotation(annotationDraft,ctx,annotationCanvas.width,annotationCanvas.height);
    }
    function selectAnnotationTool(button) {
      annotationCanvas.dataset.drawingTool = button?.dataset.annotationTool || '';
      annotationDraft = null;
      annotationPointer = null;
      annotationPanel.querySelectorAll('[data-annotation-tool]').forEach(tool => {
        tool.setAttribute('aria-pressed', String(tool === button));
      });
      if (button) openColorPalette(button);
      else closeColorPalette();
    }
    function startAnnotation(snapshot) {
      if(!annotationCanvas||!annotationPanel)return;
      const host=site?.host || root.querySelector(pending?.kind==='html-region'?'.reference-html':pending?.kind==='word-region'?'.word-page':'.reference-slide');
      if(!host||!pending?.box)return;
      annotationBase=snapshot;annotationShapes=[];
      annotationCanvas.width=snapshot.width;annotationCanvas.height=snapshot.height;
      placeBox(annotationCanvas,pending.box,site?.host);
      host.append(annotationCanvas);
      selectAnnotationTool(null);
      renderAnnotation();positionMenu();
    }
    function annotationPoint(event) {return point(event,annotationCanvas.getBoundingClientRect());}
    function positionColorPalette() {
      const tool = paletteAnchor.getBoundingClientRect();
      const toolbar = annotationPanel.getBoundingClientRect();
      const pane = annotationCanvas.closest('.wb-pane')?.getBoundingClientRect();
      const leftEdge = Math.max(8, pane?.left ?? 0);
      const rightEdge = Math.min(innerWidth - 8, pane?.right ?? innerWidth);
      const topEdge = Math.max(8, pane?.top ?? 0);
      const bottomEdge = Math.min(innerHeight - 8, pane?.bottom ?? innerHeight);
      const {offsetWidth:width, offsetHeight:height} = annotationPalette;
      const left = Math.max(leftEdge, Math.min(tool.left - 4, rightEdge - width));
      const below = bottomEdge - toolbar.bottom;
      const editorTop = menu.getBoundingClientRect().top;
      const above = editorTop - topEdge;
      const placeBelow = below >= height + 8 || below >= above;
      const top = placeBelow ? toolbar.bottom + 8 : editorTop - height - 8;
      annotationPalette.dataset.placement = placeBelow ? 'below' : 'above';
      annotationPalette.style.left = left + 'px';
      annotationPalette.style.top = Math.max(topEdge, Math.min(top, bottomEdge - height)) + 'px';
      annotationPalette.style.setProperty('--palette-pointer-x', (tool.left + tool.width / 2 - left) + 'px');
    }
    function openColorPalette(button) {
      if (!annotationPalette) return;
      paletteAnchor?.setAttribute('aria-expanded','false');
      paletteAnchor = button;
      button.setAttribute('aria-expanded','true');
      annotationPalette.hidden = false;
      positionColorPalette();
    }
    function closeColorPalette(restoreFocus = false) {
      if (!paletteAnchor) return;
      if (restoreFocus && annotationPalette.contains(document.activeElement)) paletteAnchor.focus({preventScroll:true});
      paletteAnchor.setAttribute('aria-expanded','false');
      paletteAnchor = null;
      annotationPalette.hidden = true;
    }
    if(annotationPanel&&annotationCanvas){
      if (annotationPalette) {
        for (const tool of annotationPanel.querySelectorAll('[data-annotation-tool]')) {
          tool.setAttribute('aria-controls', annotationPalette.id);
          tool.setAttribute('aria-expanded', 'false');
        }
        annotationPanel.addEventListener('keydown', event => {
          const tool = event.target.closest('[data-annotation-tool]');
          const colors = [...annotationPalette.querySelectorAll('[data-annotation-color]')];
          if (tool && event.key === 'ArrowDown') {
            event.preventDefault();
            selectAnnotationTool(tool);
            colors.find(button => button.dataset.annotationColor === annotationColor).focus();
          } else if (colors.includes(event.target) && ['ArrowLeft','ArrowRight'].includes(event.key)) {
            event.preventDefault();
            const direction = event.key === 'ArrowRight' ? 1 : -1;
            colors[(colors.indexOf(event.target) + direction + colors.length) % colors.length].focus();
          }
        });
        menu.addEventListener('keydown', event => {
          if (event.key !== 'Escape' || !paletteAnchor || event.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          closeColorPalette(true);
        }, true);
      }
      annotationPanel.addEventListener('click',event=>{
        const swatch = event.target.closest('[data-annotation-color]');
        if (swatch && paletteAnchor) {
          annotationColor = swatch.dataset.annotationColor;
          annotationPalette.querySelectorAll('[data-annotation-color]').forEach(button => {
            button.setAttribute('aria-pressed', String(button === swatch));
          });
          return;
        }
        const button=event.target.closest('[data-annotation-tool]');if(!button)return;
        selectAnnotationTool(button);
        renderAnnotation();positionMenu();
      });
      annotationCanvas.addEventListener('pointerdown',event=>{
        const tool = annotationCanvas.dataset.drawingTool;
        if(event.button!==0||!annotationBase||!tool)return;
        event.preventDefault();const start=annotationPoint(event);
        annotationPointer=event.pointerId;
        annotationDraft = {tool, color:annotationColor, start, end:start, points:tool==='pen' ? [start] : undefined};
        if(event.isTrusted)annotationCanvas.setPointerCapture?.(event.pointerId);
      });
      annotationCanvas.addEventListener('pointermove',event=>{
        if(!annotationDraft||event.pointerId!==annotationPointer)return;
        const end=annotationPoint(event);annotationDraft.end=end;
        if(annotationDraft.tool==='pen')annotationDraft.points.push(end);
        renderAnnotation();
      });
      const finishAnnotation=event=>{
        if(!annotationDraft||event.pointerId!==annotationPointer)return;
        const shape=annotationDraft;annotationDraft=null;annotationPointer=null;
        if(shape.tool==='pen'||Math.hypot((shape.end.x-shape.start.x)*annotationCanvas.width,(shape.end.y-shape.start.y)*annotationCanvas.height)>3){
          annotationShapes.push(shape);renderAnnotation();pending.image=annotationCanvas.toDataURL('image/png');
        }else renderAnnotation();
      };
      annotationCanvas.addEventListener('pointerup',finishAnnotation);
      annotationCanvas.addEventListener('pointercancel',event=>{if(event.pointerId===annotationPointer){annotationDraft=null;annotationPointer=null;renderAnnotation();}});
    }
    function pageReference(item,element) {
      clearHighlights();element.classList.add('reference-page-selected');
      const index=item.referenceSlide||0;
      show({...base(item,'ppt',`第 ${index+1} 页`),slide:index,slideId:deck(item)[index].id,image:slideImage(index,item),text:slideText(index,item)},element.getBoundingClientRect());
    }
    function markCells(start,end) {
      const r0=Math.min(start.r,end.r),r1=Math.max(start.r,end.r),c0=Math.min(start.c,end.c),c1=Math.max(start.c,end.c);
      root.querySelectorAll('td[data-excel-row]').forEach(cell=>{
        const r=Number(cell.dataset.excelRow),c=Number(cell.dataset.excelColumn);
        cell.classList.toggle('reference-cell-selected',r>=r0&&r<=r1&&c>=c0&&c<=c1);
      });
      return {r0,r1,c0,c1};
    }
    function excelReference(item,start,end,rect) {
      const bounds=markCells(start,end),{r0,r1,c0,c1}=bounds;
      const sheetIndex=item.officeSheet||0,sheet=item.node.preview.sheets[sheetIndex];
      const rowIndices=[...new Set([...root.querySelectorAll('td[data-excel-row]')].map(cell=>Number(cell.dataset.excelRow)))].filter(row=>row>=r0&&row<=r1).sort((a,b)=>a-b);
      const address=rowIndices.length===r1-r0+1
        ? `${String.fromCharCode(65+c0)}${r0+2}${r0===r1&&c0===c1?'':`:${String.fromCharCode(65+c1)}${r1+2}`}`
        : rowIndices.map(row=>`${String.fromCharCode(65+c0)}${row+2}${c0===c1?'':`:${String.fromCharCode(65+c1)}${row+2}`}`).join('、');
      const columns=sheet.columns.slice(c0,c1+1),rows=rowIndices.map(row=>sheet.rows[row].slice(c0,c1+1));
      const text=[columns.join(' / '),...rows.map(row=>row.join(' / '))].join('\n');
      show({...base(item,'excel',`${sheet.name} · ${address}`),sheet:sheetIndex,bounds,rowIndices,columns,rows,text},rect);
      root.querySelector('[data-excel-address]:not(td)').textContent=address;
      root.querySelector('[data-excel-value]').textContent=rows.map(row=>row.join(' / ')).join('；');
    }
    function selectWord() {
      const item=getWorkspace(),selection=window.getSelection();
      if(!item?.node?.preview?.referenceDemo||item.node.preview.kind!=='word'||!selection?.rangeCount||selection.isCollapsed) return;
      const range=selection.getRangeAt(0),page=root.querySelector('.word-page');
      if(!page?.contains(range.startContainer)||!page.contains(range.endContainer)) return;
      const text=selection.toString().trim();if(!text) return;
      const prefix=range.cloneRange();prefix.selectNodeContents(page);prefix.setEnd(range.startContainer,range.startOffset);
      const start=prefix.toString().length,end=start+range.toString().length;
      const parent=range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement;
      const section=parent.closest('.word-section');
      const label=section?.querySelector('h2')?.textContent||'所选文字';
      if(window.CSS?.highlights) CSS.highlights.set('artifact-word-selection',new Highlight(range.cloneRange()));
      show({...base(item,'word',label),text,start,end},range.getBoundingClientRect());
    }
    function restoreWord(ref) {
      const page=root.querySelector('.word-page');if(!page)return;
      const walker=document.createTreeWalker(page,NodeFilter.SHOW_TEXT);
      const range=document.createRange();let pos=0,start=false,node;
      while((node=walker.nextNode())){
        const next=pos+node.length;
        if(!start&&ref.start<=next){range.setStart(node,Math.max(0,ref.start-pos));start=true;}
        if(start&&ref.end<=next){range.setEnd(node,Math.max(0,ref.end-pos));break;} pos=next;
      }
      if(start){const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);if(window.CSS?.highlights)CSS.highlights.set('artifact-word-selection',new Highlight(range));range.startContainer.parentElement?.scrollIntoView({block:'center'});}
    }
    function locate(ref) {
      resetForPreview(ref.node);openReference(ref);
      const item=getWorkspace();
      if(ref.kind==='ppt'){
        const index=ref.slideId ? deck(item).findIndex(p=>p.id===ref.slideId) : ref.slide||0;
        if(index<0){options.feedback('引用的页面已删除，可撤销删除后再定位；消息中保留了原内容。');return;}
        item.referenceSlide=index;item.pptSelection=ref.elementId||null;options.renderWorkspace(item);
      }
      if(ref.kind==='excel'){item.officeSheet=ref.sheet;item.officeFilter='';options.renderWorkspace(item);}
      requestAnimationFrame(()=>{
        if(ref.kind==='word')restoreWord(ref);
        if(ref.kind==='html-region'){
          const host=root.querySelector('.reference-html'),frame=host?.querySelector('iframe');
          const restoreScroll=()=>frame?.contentWindow?.scrollTo(ref.scrollX||0,ref.scrollY||0);
          frame?.addEventListener('load',restoreScroll,{once:true});
          restoreScroll();
          if(host&&ref.box)drawBox(ref.box,host,ref.targetKind);
        }
        if(ref.kind==='html-title')htmlTitle?.classList.add('reference-title-selected');
        if(ref.kind==='word-region'){
          const page=root.querySelector('.word-page');
          page?.scrollIntoView({block:'center'});
          if(page&&ref.box)drawBox(ref.box,page);
        }
        if(ref.kind==='excel'){
          markCells({r:ref.bounds.r0,c:ref.bounds.c0},{r:ref.bounds.r1,c:ref.bounds.c1});
          root.querySelectorAll('td[data-excel-row]').forEach(cell=>{if(!ref.rowIndices.includes(Number(cell.dataset.excelRow)))cell.classList.remove('reference-cell-selected');});
          root.querySelector(`[data-excel-row="${ref.bounds.r0}"][data-excel-column="${ref.bounds.c0}"]`)?.scrollIntoView({block:'center',inline:'center'});
        }
        if(ref.kind==='ppt'){
          root.querySelector('.reference-slide')?.classList.add('reference-page-selected');
          if(ref.elementId){
            const element=deck(item)[item.referenceSlide].elements.find(e=>e.id===ref.elementId);
            if(element)drawBox({x:element.x/960,y:element.y/540,w:element.w/960,h:element.h/540});
            else options.feedback('引用的元素已删除；消息中仍保留原内容。');
          }else if(ref.box)drawBox(ref.box);
        }
      });
    }
    function placeBox(element, box, scrollHost) {
      const x = box.x * 100 + '%', y = box.y * 100 + '%';
      element.style.left = scrollHost?.scrollLeft ? `calc(${x} + ${scrollHost.scrollLeft}px)` : x;
      element.style.top = scrollHost?.scrollTop ? `calc(${y} + ${scrollHost.scrollTop}px)` : y;
      element.style.width = box.w * 100 + '%';
      element.style.height = box.h * 100 + '%';
    }
    function locateSite(host, ref) {
      if (!host || ref?.kind !== 'site-region' || !ref.box) return;
      resetForPreview(host);
      const frame = host.querySelector(':scope > iframe');
      if (frame?.contentDocument) frame.contentWindow.scrollTo(ref.scrollX,ref.scrollY);
      else host.scrollTo(ref.scrollX,ref.scrollY);
      siteHighlightHost = host;
      drawBox(ref.box,host,ref.targetKind);
    }
    function drawBox(box,host=root.querySelector('.reference-slide'),targetKind) {
      if(!host)return;
      let el=host===root.querySelector('.reference-slide')
        ? root.querySelector('.reference-crop-box')
        : host.querySelector('.reference-crop-box');
      if(!el){el=document.createElement('div');el.className='reference-crop-box';host.append(el);}
      if(targetKind)el.dataset.kind=targetKind;
      else delete el.dataset.kind;
      if (site?.host === host) siteHighlightHost = host;
      el.hidden=false;
      placeBox(el,box,siteHighlightHost === host ? host : null);
    }
    let offlineSiteImages;
    function offlineSiteImage(src) {
      if (location.protocol !== 'file:') return null;
      const name = src.slice(src.lastIndexOf('/') + 1);
      const bundled = window.CatPawNoCodePage?.initial.some(item => item.image === name);
      if (!bundled || new URL('assets/nocode-page/' + name,document.baseURI).href !== src) return null;
      if (!offlineSiteImages) {
        // file:// images taint a canvas. Load the encoded starter artwork only on its first offline capture.
        offlineSiteImages = new Promise(resolve => {
          const script = document.createElement('script');
          script.src = new URL('assets/nocode-page/annotation-images.js',document.baseURI).href;
          script.onload = () => {script.remove();resolve(window.CatPawNoCodeAnnotationImages);};
          script.onerror = () => {script.remove();offlineSiteImages = null;resolve(null);};
          document.head.append(script);
        });
      }
      return offlineSiteImages.then(images => images?.[name]);
    }
    async function embedSiteImages(originals,copies) {
      // An SVG used as a canvas image cannot load its own external image resources.
      const assets = new Map();
      async function readImage(src) {
        if (src.startsWith('data:')) return src;
        if (!assets.has(src)) {
          assets.set(src,(async () => {
            const bundled = await offlineSiteImage(src);
            if (bundled) return bundled;
            const image = new Image();
            if (new URL(src,document.baseURI).origin !== location.origin) image.crossOrigin = 'anonymous';
            image.src = src;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            canvas.getContext('2d').drawImage(image,0,0);
            return canvas.toDataURL('image/png');
          })().catch(() => null));
        }
        return assets.get(src);
      }
      await Promise.all(originals.map(async (node,index) => {
        const copy = copies[index];
        if (node.localName === 'img') {
          const src = await readImage(node.currentSrc || node.src);
          if (src) {copy.removeAttribute('srcset');copy.src = src;}
        }
        let background = copy.style.backgroundImage;
        for (const match of background.matchAll(/url\("([^"]+)"\)/g)) {
          const src = await readImage(match[1]);
          if (src) background = background.replace(match[0],`url("${src}")`);
        }
        copy.style.backgroundImage = background;
      }));
    }
    async function captureWordRegion(page,box,viewport=null){
      const width=Math.round(viewport?.width||page.getBoundingClientRect().width),height=Math.round(viewport?.height||page.getBoundingClientRect().height);
      const source=page.cloneNode(true);
      const originals=[page,...page.querySelectorAll('*')],copies=[source,...source.querySelectorAll('*')];
      originals.forEach((node,index)=>{
        const style=page.ownerDocument?.defaultView?.getComputedStyle(node)||getComputedStyle(node),copy=copies[index];
        if(!copy)return;
        for(const key of style)copy.style.setProperty(key,style.getPropertyValue(key),style.getPropertyPriority(key));
      });
      if (viewport?.embedImages) await embedSiteImages(originals,copies);
      source.querySelectorAll('.reference-crop-box,.artifact-annotation-canvas').forEach(node=>node.remove());
      source.style.margin='0';source.style.width=`${width}px`;if(!viewport)source.style.height=`${height}px`;
      source.setAttribute('xmlns','http://www.w3.org/1999/xhtml');
      const markup=new XMLSerializer().serializeToString(source);
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject x="${-(viewport?.scrollX||0)}" y="${-(viewport?.scrollY||0)}" width="${viewport?Math.max(width,page.scrollWidth):width}" height="${viewport?Math.max(height,page.scrollHeight):height}">${markup}</foreignObject></svg>`;
      const image=new Image();image.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(box.w*width));canvas.height=Math.max(1,Math.round(box.h*height));
      canvas.getContext('2d').drawImage(image,box.x*width,box.y*height,box.w*width,box.h*height,0,0,canvas.width,canvas.height);
      return canvas;
    }
    function point(event,rect) {return {x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};}
    function relativeBox(rect, viewport) {
      return {x:(rect.left-viewport.left)/viewport.width, y:(rect.top-viewport.top)/viewport.height,
        w:rect.width/viewport.width, h:rect.height/viewport.height};
    }
    function savedNodeHit(ref, host, frame, isSite) {
      const isTitle = ref.kind === 'html-title';
      const tree = isTitle ? htmlTitle : frame ? frame.contentDocument?.documentElement : host;
      if (!tree) return null;
      const anchor = ref.markerAnchor;
      const element = Array.isArray(anchor?.path)
        ? anchor.path.reduce((parent,index) => parent?.children?.[index],tree)
        : isTitle ? htmlTitle : null;
      const tag = ref.nodeName || anchor?.tag;
      if (!element || (tag && element.localName !== tag)) return null;
      const kind = isTitle ? 'text' : ref.targetKind || 'element';
      const hit = {element, kind, isTitle, host:isTitle ? null : host, text:ref.text};
      if (kind === 'text') {
        const nodes = Array.from(element.childNodes || []);
        const chosen = nodes[ref.textAnchor?.index ?? anchor?.character?.node];
        const textNode = chosen?.nodeType === 3 ? chosen : nodes.find(node => node.nodeType === 3 && node.textContent.includes(ref.text));
        if (!textNode) return null;
        const value = textNode.textContent;
        const start = ref.textAnchor?.start ?? value.indexOf(ref.text);
        hit.startOffset = Math.max(0, Math.min(start,value.length));
        hit.endOffset = Math.min(value.length, ref.textAnchor?.end ?? hit.startOffset + ref.text.length);
        hit.textNode = textNode;
      }
      if (!isTitle) hit.projectRect = source => projectPreviewRect(host,frame,isSite,source);
      hit.rect = measureTarget(hit);
      if (!hit.rect && !isTitle) {
        element.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
        hit.rect = measureTarget(hit);
      }
      return hit.rect ? hit : null;
    }

    async function reopenAnnotation(ref, {siteContext, onSave, onDelete}) {
      if (!isWebAnnotation(ref)) return false;
      if (ref.kind === 'ppt') {
        const item = getWorkspace();
        if (item?.node !== ref.node) return false;
        const index = ref.slideId ? deck(item).findIndex(page=>page.id===ref.slideId) : ref.slide || 0;
        if (index < 0) {options.feedback('此批注对应的幻灯片已删除。');return false;}
        cancel();
        item.referenceSlide = index;item.pptSelection = null;
        options.renderWorkspace(item);
        toggleCrop(options.pptCropButton);
        const ticket = generation;
        let snapshot;
        if (ref.annotationScreenshot) {
          try {snapshot = new Image();snapshot.src=ref.image;await snapshot.decode();}
          catch {if(ticket===generation)options.feedback('这条批注的截图无法打开。');return false;}
        }
        if (ticket !== generation || getWorkspace() !== item) return false;
        const element = ref.elementId && deck(item)[index].elements.find(element=>element.id===ref.elementId);
        if (!ref.annotationScreenshot && !element) {options.feedback('此批注对应的元素已删除。');return false;}
        editing = {original:ref,onSave,onDelete};
        const draft = {...ref};
        if (element && !snapshot) {
          const hit = pptTarget(item,element);
          drawBox(ref.box,hit.host,hit.kind);
          show(draft,hit.rect,hit);
          if (properties) {openProperties();setPropertiesExpanded(true);positionMenu();}
        } else {
          const host = root.querySelector('.reference-slide'), rect = host.getBoundingClientRect(), box = ref.box;
          drawBox(box,host);
          show(draft,{left:rect.left+box.x*rect.width,top:rect.top+box.y*rect.height,width:box.w*rect.width,height:box.h*rect.height,bottom:rect.top+(box.y+box.h)*rect.height});
          startAnnotation(snapshot);
          if (ref.drawingTool) {
            if (annotationColors.some(([,color])=>color===ref.drawingColor)) annotationColor=ref.drawingColor;
            annotationPalette?.querySelectorAll('[data-annotation-color]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.annotationColor===annotationColor)));
            selectAnnotationTool(Array.from(annotationPanel.querySelectorAll('[data-annotation-tool]')).find(button=>button.dataset.annotationTool===ref.drawingTool));
          }
        }
        return true;
      }
      const isSite = ref.kind === 'site-region';
      const isTitle = ref.kind === 'html-title';
      const host = isSite ? siteContext?.host : root.querySelector('.reference-html');
      if (isSite ? !host : getWorkspace()?.node !== ref.node || (!host && !isTitle)) return false;
      if (isSite && site?.host !== host) toggleSite(siteContext);
      else if (!isSite && webPreview !== ref.node) toggleCrop(options.htmlCropButton);
      else clearSelection();
      const ticket = generation;
      const frame = !isTitle && host.querySelector(isSite ? ':scope > iframe' : 'iframe');
      if (frame?.hasAttribute?.('srcdoc') && frame.contentDocument?.URL === 'about:blank') {
        await new Promise(resolve => {
          const finish = () => { clearTimeout(timeout); frame.removeEventListener('load',finish); resolve(); };
          const timeout = setTimeout(finish, 1500);
          frame.addEventListener('load',finish,{once:true});
        });
      }
      if (ticket !== generation) return false;
      const drawing = !isTitle && (ref.annotationScreenshot || (!ref.targetKind && !ref.nodeName));
      let snapshot;
      if (drawing) {
        if (!ref.image || !ref.box) {options.feedback('这条批注的截图无法打开。');return false;}
        try {
          snapshot = new Image();
          snapshot.src = ref.image;
          await snapshot.decode();
        } catch {
          if (ticket === generation) options.feedback('这条批注的截图无法打开。');
          return false;
        }
      }
      if (ticket !== generation) return false;
      // Restore scroll after decode: its scroll event then repositions the mounted editor.
      if (!isTitle) {
        const scroller = frame?.contentWindow || host;
        scroller.scrollTo?.({left:ref.scrollX || 0,top:ref.scrollY || 0,behavior:'instant'});
      }
      const hit = drawing ? null : savedNodeHit(ref,host,frame,isSite);
      if (!drawing && !hit) {options.feedback('此批注对应的网页元素已不可用。');return false;}
      editing = {original:ref, onSave, onDelete};
      const draft = {...ref};
      if (drawing) {
        const viewport = isSite ? siteViewport(host) : host.getBoundingClientRect();
        const left = viewport.left + ref.box.x * viewport.width, top = viewport.top + ref.box.y * viewport.height;
        const width = ref.box.w * viewport.width, height = ref.box.h * viewport.height;
        draft.annotationScreenshot = true;
        drawBox(ref.box,host);
        show(draft,{left,top,width,height,bottom:top+height});
        startAnnotation(snapshot);
        if (ref.drawingTool) {
          const tool = Array.from(annotationPanel.querySelectorAll('[data-annotation-tool]')).find(button => button.dataset.annotationTool === ref.drawingTool);
          if (annotationColors.some(([,value]) => value === ref.drawingColor)) annotationColor = ref.drawingColor;
          annotationPalette?.querySelectorAll('[data-annotation-color]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.annotationColor === annotationColor)));
          selectAnnotationTool(tool);
        }
      } else {
        if (isTitle) htmlTitle.classList.add('reference-title-selected');
        else {
          const viewport = isSite ? siteViewport(host) : host.getBoundingClientRect();
          draft.box = relativeBox(hit.rect,viewport);
          drawBox(draft.box,host,hit.kind);
        }
        show(draft,hit.rect,hit);
        properties?.open(hit.element,hit.textNode,ref.propertyChanges);
        if (properties) setPropertiesExpanded(true);
        positionMenu();
      }
      return true;
    }
    async function captureHtmlRegion(host,ref,viewport,isSite) {
      const frame = host.querySelector(isSite ? ':scope > iframe' : 'iframe');
      const page = frame ? frame.contentDocument.documentElement : host.firstElementChild;
      return captureWordRegion(page,ref.box,{width:viewport.width,height:viewport.height,
        scrollX:ref.scrollX,scrollY:ref.scrollY,embedImages:isSite});
    }
    function startHtmlSelection(event, host, item) {
      if (inlineEdit?.field.contains(event.target) || (inlineEdit?.hit.host === host && placeFrameCaret(event))) return;
      const rect = site ? siteViewport(host) : host.getBoundingClientRect();
      if (event.clientX > rect.left + rect.width || event.clientY > rect.top + rect.height) return;
      event.preventDefault();
      hide(true);
      drag = {kind:site ? 'site-region' : 'html-region',item,host,rect,start:point(event,rect),
        hit:htmlAnnotationTarget(host,site ? null : htmlTitle,event,Boolean(site))};
    }
    root.addEventListener('click',event=>{
      const item=getWorkspace();if(!item?.node?.preview?.referenceDemo||item.pptPresent)return;
      const thumb=event.target.closest('[data-reference-slide]');
      if(thumb){cancel();item.referenceSlide=Number(thumb.dataset.referenceSlide);item.pptSelection=null;options.renderWorkspace(item);return;}
      const crop=event.target.closest('[data-reference-crop]');
      if(crop){toggleCrop(crop);return;}
      if(event.target.closest('.reference-slide')&&!cropMode)pageReference(item,root.querySelector('.reference-slide'));
    });
    options.pptCropButton?.addEventListener('click',()=>{
      const item=getWorkspace();
      if(item?.node?.preview?.kind==='ppt'&&item.node.preview.referenceDemo&&!item.pptPresent)toggleCrop(options.pptCropButton);
    });
    options.wordCropButton?.addEventListener('click',()=>{
      const item=getWorkspace();
      if(item?.node?.preview?.kind==='word'&&item.node.preview.referenceDemo)toggleCrop(options.wordCropButton);
    });
    options.htmlCropButton?.addEventListener('click',()=>{
      if(getWorkspace()?.node?.preview?.kind==='html')toggleCrop(options.htmlCropButton);
    });
    htmlTitle?.addEventListener('click', async event => {
      if (!cropMode || activeCropButton !== options.htmlCropButton) return;
      const hit = htmlAnnotationTarget(null, htmlTitle, event);
      if (!hit) return;
      hide(true);
      const selectionGeneration = generation;
      const ref = base(getWorkspace(),'html-title','文件名');
      try {
        const canvas = await captureWordRegion(htmlTitle, relativeBox(hit.rect, htmlTitle.getBoundingClientRect()));
        ref.image = canvas.toDataURL('image/png');
      } catch { /* Keep the filename available as a text reference if the image cannot be captured. */ }
      if (generation !== selectionGeneration) return;
      htmlTitle.classList.add('reference-title-selected');
      const markerAnchor = options.captureAnnotationAnchor?.(htmlTitle,hit,event);
      show({...ref, text:hit.text, markerAnchor}, hit.rect, hit, event);
    });
    document.addEventListener('pointerout', event => {
      if (hoverHost && !hoverHost.contains(event.relatedTarget)) clearHtmlHover();
    });
    root.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      const item=getWorkspace();if(!item?.node?.preview?.referenceDemo&&item?.node?.preview?.kind!=='html')return;
      const cell=event.target.closest('td[data-excel-row]');
      if(cell){event.preventDefault();hide(true);const start={r:Number(cell.dataset.excelRow),c:Number(cell.dataset.excelColumn)};drag={kind:'excel',item,start,end:start,cell};markCells(start,start);return;}
      const html=event.target.closest('.reference-html');
      if (html && cropMode && event.target !== annotationCanvas) {
        startHtmlSelection(event,html,item);
        return;
      }
      const slide=event.target.closest('.reference-slide');
      if(slide&&cropMode&&event.target!==annotationCanvas){
        if (inlineEdit?.field.contains(event.target)) return;
        event.preventDefault();hide(true);const rect=slide.getBoundingClientRect(),start=point(event,rect);
        const element=[...deck(item)[item.referenceSlide||0].elements].reverse().find(e=>start.x*960>=e.x&&start.x*960<=e.x+e.w&&start.y*540>=e.y&&start.y*540<=e.y+e.h);
        drag={kind:'ppt',item,host:slide,rect,start,hit:element?{pptElement:element,rect:{left:rect.left+element.x*rect.width/960,top:rect.top+element.y*rect.height/540,width:element.w*rect.width/960,height:element.h*rect.height/540}}:null};return;
      }
      const page=event.target.closest('.word-page');
      if(page&&cropMode&&item.node.preview.kind==='word'&&event.target!==annotationCanvas){event.preventDefault();hide(true);const rect=page.getBoundingClientRect();drag={kind:'word-region',item,host:page,rect,start:point(event,rect)};}
    });
    document.addEventListener('pointermove',event=>{
      if (inlineEdit?.pointerId != null && inlineEdit.pointerId === event.pointerId) {placeFrameCaret(event,true);return;}
      if(!drag){updateHtmlHover(event);return;}
      if(drag.kind==='excel'){
        const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest('td[data-excel-row]');
        if(cell&&root.contains(cell)){drag.end={r:Number(cell.dataset.excelRow),c:Number(cell.dataset.excelColumn)};drag.cell=cell;markCells(drag.start,drag.end);}
      } else {
        const p=point(event,drag.rect),a=drag.start;
        if (drag.hit) {
          if (Math.hypot((p.x-a.x)*drag.rect.width, (p.y-a.y)*drag.rect.height) < 5) return;
          drag.hit = null;
        }
        drag.box={x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w:Math.abs(a.x-p.x),h:Math.abs(a.y-p.y)};drawBox(drag.box,drag.host);
      }
    });
    document.addEventListener('pointerup',async event=>{
      if (inlineEdit?.pointerId != null && inlineEdit.pointerId === event.pointerId) {delete inlineEdit.pointerId;return;}
      if(!drag){if(root.contains(event.target))selectWord();return;}
      const selection=drag;drag=null;
      if(selection.kind==='excel'){excelReference(selection.item,selection.start,selection.end,selection.cell.getBoundingClientRect());return;}
      const {item,rect,hit}=selection;
      let box=selection.box;
      const cropGeneration=generation;
      if (hit) {
        box = relativeBox(hit.rect,rect);
        drawBox(box,selection.host,hit.kind);
      } else if(!box||box.w*rect.width<8||box.h*rect.height<8){hide(true);return;}
      if (selection.kind === 'ppt' && hit) {
        showPptElement(item,hit.pptElement,event);
        return;
      }
      if(selection.kind==='html-region' || selection.kind==='site-region'){
        const activeSite = selection.kind === 'site-region' ? site : null;
        const stillCurrent = () => generation === cropGeneration && (activeSite ? site === activeSite : getWorkspace() === item);
        const label = hit ? (hit.kind === 'text' ? '所选文字' : '所选元素') : '标注区域';
        const ref = activeSite ? {kind:'site-region',id:`selection-${++nextId}`,label,fileName:activeSite.fileName || '网站预览'} : base(item,'html-region',label);
        const pin = hit ? selection.start : box;
        const markerAnchor = options.captureAnnotationAnchor?.(selection.host,hit,{
          clientX:rect.left + pin.x * rect.width, clientY:rect.top + pin.y * rect.height
        });
        Object.assign(ref,{box,targetKind:hit?.kind,text:hit?.text||'网页局部截图',markerAnchor});
        const anchor = hit?.rect || {
          left:rect.left+box.x*rect.width, top:rect.top+box.y*rect.height,
          width:box.w*rect.width, height:box.h*rect.height, bottom:rect.top+(box.y+box.h)*rect.height
        };
        try{
          const host = selection.host;
          const frame = host.querySelector(activeSite ? ':scope > iframe' : 'iframe');
          ref.scrollX = frame ? frame.contentWindow.scrollX : host.scrollLeft;
          ref.scrollY = frame ? frame.contentWindow.scrollY : host.scrollTop;
          const canvas=await captureHtmlRegion(host,ref,rect,Boolean(activeSite));
          if(!stillCurrent())return;
          show({...ref,image:canvas.toDataURL('image/png'),annotationScreenshot:!hit},anchor,hit,event);
          if(!hit)startAnnotation(canvas);
        }catch{
          if(!stillCurrent())return;
          if(hit)show(ref,anchor,hit,event);
          else options.feedback('截图未完成，请等待网页加载后重新框选。');
        }
        return;
      }
      if(selection.kind==='word-region'){
        try{
          const canvas=await captureWordRegion(selection.host,box);
          if(generation!==cropGeneration||getWorkspace()!==item)return;
          show({...base(item,'word-region','标注区域'),box,image:canvas.toDataURL('image/png'),annotationScreenshot:true,text:'文档局部截图'}, {left:rect.left+box.x*rect.width,top:rect.top+box.y*rect.height,bottom:rect.top+(box.y+box.h)*rect.height});
          startAnnotation(canvas);
        }catch{options.feedback('截图未完成，请重新框选。');}
        return;
      }
      const index=item.referenceSlide||0;
      const img=root.querySelector('.reference-slide img');
      try {
        await img.decode();
        if(generation!==cropGeneration||getWorkspace()!==item||(item.referenceSlide||0)!==index)return;
        const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(box.w*960));canvas.height=Math.max(1,Math.round(box.h*540));
        canvas.getContext('2d').drawImage(img,box.x*960,box.y*540,box.w*960,box.h*540,0,0,canvas.width,canvas.height);
        show({...base(item,'ppt',`第 ${index+1} 页 标注区域`),pptAnnotation:true,slide:index,slideId:deck(item)[index].id,box,image:canvas.toDataURL('image/png'),annotationScreenshot:true,text:deck(item)[index].title+'（局部截图）',pageText:slideText(index,item)},{left:rect.left+box.x*rect.width,top:rect.top+box.y*rect.height,width:box.w*rect.width,height:box.h*rect.height,bottom:rect.top+(box.y+box.h)*rect.height},null,event);
        startAnnotation(canvas);
      } catch {options.feedback('截图未完成，请重新框选，或选择整页添加到对话。');}
    });
    document.addEventListener('pointercancel',()=>{
      if (!webPreview || drag) resetForPreview(webPreview);
    });
    root.addEventListener('keyup',event=>{if(event.key.startsWith('Arrow')||event.key==='Shift')selectWord();});
    root.addEventListener('keydown',event=>{
      if (cropMode && getWorkspace()?.node?.preview?.kind === 'ppt' && ['Enter',' '].includes(event.key) && event.target.matches('[data-ppt-element]')) {
        event.preventDefault();event.stopImmediatePropagation();hide(true);
        const item=getWorkspace(),element=deck(item)[item.referenceSlide||0].elements.find(element=>element.id===event.target.dataset.pptElement);
        if (element) showPptElement(item,element);
        return;
      }
      if(!cropMode&&!getWorkspace()?.pptPresent&&(event.key==='Enter'||event.key===' ')&&event.target.matches('.reference-slide')){event.preventDefault();pageReference(getWorkspace(),event.target);addButton.focus();}
      const cell=event.target.closest('td[data-excel-row]');
      if(cell&&event.key==='Enter'&&getWorkspace()?.node?.preview?.referenceDemo){event.preventDefault();const p={r:Number(cell.dataset.excelRow),c:Number(cell.dataset.excelColumn)};excelReference(getWorkspace(),p,p,cell.getBoundingClientRect());addButton.focus();}
    });
    document.addEventListener('pointerdown',event=>{
      if (site?.host.contains(event.target)) {
        if (event.button === 0 && event.target !== annotationCanvas) startHtmlSelection(event,site.host,null);
        return;
      }
      if(!menu.contains(event.target)&&!root.contains(event.target))hide();
    },true);
    document.addEventListener('click',event=>{
      if (!site?.host.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
    },true);
    document.addEventListener('keydown',event=>{
      if(event.key!=='Escape' || event.defaultPrevented) return;
      if (paletteAnchor) {event.preventDefault();closeColorPalette(true);}
      else if(propertiesPanel && !propertiesPanel.hidden) {event.preventDefault();closeProperties(true);}
      else resetForPreview(webPreview);
    });
    document.addEventListener('scroll',event=>{
      if(inlineEdit) updateTextAnchor(inlineEdit.hit,inlineEdit.hit.projectRect(inlineEdit.field.getBoundingClientRect()));
      else if(annotationBase&&pending?.annotationScreenshot)positionMenu();
      else if (editing && propertyTarget) {
        selectionRect = measureTarget(propertyTarget) || selectionRect;
        positionMenu();
      }
      else if(!menu.contains(event.target))hide();
    },true);
    window.addEventListener('resize',()=>{
      if (inlineEdit) updateTextAnchor(inlineEdit.hit,inlineEdit.hit.projectRect(inlineEdit.field.getBoundingClientRect()));
      else if (propertiesPanel && !propertiesPanel.hidden) {
        selectionRect = measureTarget(propertyTarget) || selectionRect;
        positionMenu();
      } else if (annotationBase && pending?.annotationScreenshot) positionMenu();
      else hide();
    });
    window.addEventListener('blur',()=>{if(!inlineEdit && (!propertiesPanel || propertiesPanel.hidden))resetForPreview(webPreview);});
    document.addEventListener('click',event=>{
      const remove=event.target.closest('[data-artifact-reference-remove]');
      if(remove){
        const task = fullscreenDrafts.contains(remove) ? previewTask() : getTask();
        drafts.set(task,entries(task).filter(ref=>ref.id!==remove.dataset.artifactReferenceRemove));
        renderDrafts();
        return;
      }
      const link=event.target.closest('[data-artifact-reference]');
      if(link){const ref=registry.get(link.dataset.artifactReference);if(ref)locate(ref);}
    });
    const pptWorkbench=window.PptWorkbench.install({root,getWorkspace,renderWorkspace:options.renderWorkspace,cancelSelection:cancel,feedback:options.feedback,
      reference:async(item,element)=>{
        cancel();const index=item.referenceSlide||0,page=deck(item)[index],rect=root.querySelector('.reference-slide').getBoundingClientRect();
        if(element){
          const box={x:element.x/960,y:element.y/540,w:element.w/960,h:element.h/540};
          const ref={...base(item,'ppt',`第 ${index+1} 页 · 所选元素`),slide:index,slideId:page.id,elementId:element.id,box,text:element.text||element.rows?.map(row=>row.join(' / ')).join('；')||'图片或形状',image:slideImage(index,item)};
          try {const source=new Image();source.src=ref.image;await source.decode();const c=document.createElement('canvas');c.width=Math.max(1,Math.round(box.w*960));c.height=Math.max(1,Math.round(box.h*540));c.getContext('2d').drawImage(source,box.x*960,box.y*540,box.w*960,box.h*540,0,0,c.width,c.height);ref.image=c.toDataURL('image/png');}catch{/* Keep full-page snapshot if crop cannot be decoded. */}
          if(getWorkspace()!==item||getTask()!==ref.task)return;show(ref,rect);
        }else pageReference(item,root.querySelector('.reference-slide'));
        submitSelection();
      },
    });
    return {entries,renderSent,renderDrafts,cancel,resetForPreview,toggleSite,cancelSite,locateSite,reopenAnnotation,updateEditorMarker,renderDraftCard:ref=>card(ref,true),
      commentWordSelection(){
        const item=getWorkspace();
        if(item?.node?.preview?.kind!=='word'||!item.node.preview.referenceDemo)return;
        selectWord();
        if(pending?.kind!=='word'||pending.node!==item.node){
          options.feedback('先划选文档中的文字，再点击批注。');
          return;
        }
        commentButton.click();
      },
      referencePptPage(){
        const item=getWorkspace();
        if(item?.node?.preview?.kind==='ppt'&&item.node.preview.referenceDemo&&!item.pptPresent)pptWorkbench.action(item,'reference');
      },
      previewPpt(){
        const item=getWorkspace();
        if(item?.node?.preview?.kind==='ppt'&&item.node.preview.referenceDemo&&!item.pptPresent)pptWorkbench.action(item,'present');
      },
      restoreDraft,
      clear(task = getTask()){drafts.delete(task);renderDrafts();},
      taskChanged(owner){resetForPreview(owner);renderDrafts();}};
  }
  window.ArtifactEditingDemo={files,renderPpt,create};
})();
