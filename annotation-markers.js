/* Numbered draft annotations, drawn outside the pages being edited. */
(() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

  function previewSpace(host) {
    const frame = host.querySelector(':scope > iframe');
    const rect = (frame || host).getBoundingClientRect();
    const sx = rect.width / ((frame || host).offsetWidth || 1);
    const sy = rect.height / ((frame || host).offsetHeight || 1);
    const left = rect.left + (frame || host).clientLeft * sx;
    const top = rect.top + (frame || host).clientTop * sy;
    const doc = frame ? frame.contentDocument : host.ownerDocument;
    return {
      root: frame ? doc?.documentElement : host, frame, doc,
      bounds: {left, top, right:left + (frame || host).clientWidth * sx, bottom:top + (frame || host).clientHeight * sy},
      toClient(x, y) { return frame ? {x:left + x * sx, y:top + y * sy} : {x, y}; },
      toPage(x, y) { return frame ? {x:(x - left) / sx, y:(y - top) / sy} : {x, y}; }
    };
  }

  function fraction(point, rect) {
    return {x:clamp((point.x - rect.left) / (rect.width || 1), 0, 1),
      y:clamp((point.y - rect.top) / (rect.height || 1), 0, 1)};
  }

  function characterRect(node, offset) {
    if (node?.nodeType !== 3 || offset < 0 || offset >= node.length) return null;
    const range = node.ownerDocument.createRange();
    range.setStart(node, offset);
    range.setEnd(node, offset + 1);
    const rect = range.getBoundingClientRect();
    return rect.height && rect.width ? rect : null;
  }

  function capture(host, hit, point) {
    if (!host || !Number.isFinite(point?.clientX) || !Number.isFinite(point?.clientY)) return null;
    const view = previewSpace(host);
    if (!view.root) return null;
    const local = view.toPage(point.clientX, point.clientY);
    const element = hit?.element || view.doc.elementFromPoint(local.x, local.y);
    if (!element || !view.root.contains(element)) return null;
    // Element indices survive rebuilding a preview and ignore formatting whitespace.
    const path = [];
    for (let child = element; child !== view.root; child = child.parentElement) {
      path.unshift(Array.prototype.indexOf.call(child.parentElement.children, child));
    }
    const anchor = {path, tag:element.localName, ...fraction(local, element.getBoundingClientRect())};
    if (hit?.textNode) {
      const caret = view.doc.caretPositionFromPoint?.(local.x, local.y);
      const range = caret ? null : view.doc.caretRangeFromPoint?.(local.x, local.y);
      if ((caret?.offsetNode || range?.startContainer) === hit.textNode) {
        const offset = Math.min(caret?.offset ?? range.startOffset, hit.textNode.length - 1);
        // A caret in the right half of a glyph can lie just beyond that glyph.
        for (const index of [offset, offset - 1]) {
          const rect = characterRect(hit.textNode, index);
          if (rect && local.x >= rect.left && local.x <= rect.right && local.y >= rect.top && local.y <= rect.bottom) {
            anchor.character = {node:Array.prototype.indexOf.call(element.childNodes, hit.textNode),
              offset:index, ...fraction(local, rect)};
            break;
          }
        }
      }
    }
    return anchor;
  }

  function anchorPoint(ref, view) {
    const anchor = ref.markerAnchor;
    if (anchor && view.root) {
      const element = anchor.path.reduce((el, index) => el?.children[index], view.root);
      if (element?.localName === anchor.tag) {
        const char = anchor.character;
        const charRect = char && characterRect(element.childNodes[char.node], char.offset);
        const rect = charRect || element.getBoundingClientRect();
        const ratio = charRect ? char : anchor;
        if (rect.width && rect.height) {
          return view.toClient(rect.left + rect.width * ratio.x, rect.top + rect.height * ratio.y);
        }
      }
    }
    const b = view.bounds;
    if (ref.kind === 'html-title') return {x:b.left, y:b.top};
    if (!ref.box) return null;
    const scroll = view.frame?.contentWindow;
    return {
      x:b.left + ref.box.x * (b.right - b.left) + (ref.scrollX || 0) - (scroll?.scrollX ?? view.root?.scrollLeft ?? 0),
      y:b.top + ref.box.y * (b.bottom - b.top) + (ref.scrollY || 0) - (scroll?.scrollY ?? view.root?.scrollTop ?? 0)
    };
  }

  function intersect(a, b) {
    return {left:Math.max(a.left,b.left), top:Math.max(a.top,b.top),
      right:Math.min(a.right,b.right), bottom:Math.min(a.bottom,b.bottom)};
  }

  function positionPin(pin, point, bounds, occupied, layerRect, scaleX, scaleY) {
    if (!point || bounds.right <= bounds.left || bounds.bottom <= bounds.top ||
        point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom) {
      pin.hidden = true;
      return;
    }
    pin.hidden = false;
    const {width, height} = pin.getBoundingClientRect();
    const left = clamp(point.x, bounds.left, bounds.right - width);
    const top = clamp(point.y - height, bounds.top, bounds.bottom - height);
    const fits = p => p.left >= bounds.left && p.top >= bounds.top &&
      p.left + width <= bounds.right && p.top + height <= bounds.bottom &&
      occupied.every(o => p.left >= o.right || p.left + width <= o.left || p.top >= o.bottom || p.top + height <= o.top);
    let spot = {left, top};
    if (!fits(spot)) {
      const alternatives = [];
      for (const other of occupied) {
        alternatives.push({left:other.right + 2, top}, {left:other.left - width - 2, top},
          {left, top:other.bottom + 2}, {left, top:other.top - height - 2});
      }
      const distance = p => (p.left - left) ** 2 + (p.top - top) ** 2;
      spot = alternatives.sort((a,b) => distance(a) - distance(b)).find(fits) || spot;
    }
    occupied.push({...spot, right:spot.left + width, bottom:spot.top + height});
    pin.style.left = (spot.left - layerRect.left) / scaleX + 'px';
    pin.style.top = (spot.top - layerRect.top) / scaleY + 'px';
  }

  function create() {
    let host, title, entries = [], layer, tick;
    let resize, mutations, frameDoc;
    const pins = new Map();

    function schedule() {
      if (!tick) tick = requestAnimationFrame(draw);
    }

    function watchFrame(doc) {
      if (doc === frameDoc) return;
      frameDoc?.removeEventListener('scroll', schedule, true);
      frameDoc?.removeEventListener('load', schedule, true);
      mutations.disconnect();
      mutations.observe(host, {childList:true, subtree:true, characterData:true, attributes:true});
      frameDoc = doc;
      if (doc?.documentElement) {
        doc.addEventListener('scroll', schedule, true);
        doc.addEventListener('load', schedule, true);
        mutations.observe(doc.documentElement, {childList:true, subtree:true, characterData:true, attributes:true});
      }
    }

    function draw() {
      tick = 0;
      if (!host || !layer) return;
      const page = previewSpace(host);
      watchFrame(page.frame ? page.doc : null);
      const titleView = title && previewSpace(title);
      const filePane = host.closest('.tool-file-preview-body');
      const pageBounds = filePane ? intersect(page.bounds, filePane.getBoundingClientRect()) : page.bounds;
      const screen = {left:0, top:0, right:innerWidth, bottom:innerHeight};
      const layerRect = layer.getBoundingClientRect();
      const scaleX = layerRect.width / layer.offsetWidth || 1;
      const scaleY = layerRect.height / layer.offsetHeight || 1;
      const occupied = [];
      for (const {ref} of entries) {
        const pin = pins.get(ref.id);
        const isTitle = ref.kind === 'html-title';
        const view = isTitle ? titleView : page;
        if (!view?.root || !host.isConnected || (!isTitle && host.classList.contains('is-empty'))) {
          pin.hidden = true;
          continue;
        }
        const bounds = intersect(screen, isTitle ? title.parentElement.getBoundingClientRect() : pageBounds);
        positionPin(pin, anchorPoint(ref, view), bounds, occupied, layerRect, scaleX, scaleY);
      }
    }

    function disconnect() {
      cancelAnimationFrame(tick);
      tick = 0;
      window.removeEventListener('resize', schedule);
      document.removeEventListener('scroll', schedule, true);
      host?.removeEventListener('load', schedule, true);
      frameDoc?.removeEventListener('scroll', schedule, true);
      frameDoc?.removeEventListener('load', schedule, true);
      frameDoc = undefined;
      resize?.disconnect();
      mutations?.disconnect();
      layer?.remove();
      pins.clear();
      layer = null;
    }

    function update(nextHost, nextEntries, nextTitle) {
      if (!nextEntries.length) nextHost = null;
      if (host !== nextHost || title !== nextTitle) {
        disconnect();
        host = nextHost;
        title = nextTitle;
        if (host) {
          layer = document.createElement('div');
          layer.className = 'artifact-annotation-marker-layer';
          layer.setAttribute('role','group');
          layer.setAttribute('aria-label','页面批注');
          (host.closest('.workbench') || document.body).append(layer);
          resize = new ResizeObserver(schedule);
          resize.observe(host);
          if (title) resize.observe(title);
          mutations = new MutationObserver(schedule);
          window.addEventListener('resize', schedule);
          document.addEventListener('scroll', schedule, true);
          host.addEventListener('load', schedule, true);
        }
      }
      entries = nextEntries;
      if (!host) return;
      const current = new Set();
      for (const {ref, number} of entries) {
        current.add(ref.id);
        let pin = pins.get(ref.id);
        if (!pin) {
          pin = document.createElement('span');
          pin.className = 'artifact-annotation-marker';
          pin.dataset.annotationId = ref.id;
          pin.setAttribute('role','img');
          pins.set(ref.id,pin);
          layer.append(pin);
        }
        pin.textContent = String(number);
        pin.setAttribute('aria-label', '第' + number + '条批注');
      }
      for (const [id,pin] of pins) {
        if (!current.has(id)) { pin.remove(); pins.delete(id); }
      }
      schedule();
    }
    return {capture, update};
  }

  window.ArtifactAnnotationMarkers = {create};
})();
