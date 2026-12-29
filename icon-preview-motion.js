/* Motion for the icon catalog. The SVG displayed at rest and exported stays intact. */
(() => {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const easeOut = 'cubic-bezier(.23, 1, .32, 1)';
  const midpoint = .38;
  const track = (target, action, { delay = 0, origin = '12px 12px', duration = 250 } = {}) => ({
    target, action, delay, origin, duration
  });
  const move = (target, x, y, options) => track(target, `translate(${x}px, ${y}px)`, options);
  const turn = (target, angle, options) => track(target, `rotate(${angle}deg)`, options);
  const scale = (target, x, y, options) => track(target, `scale(${x}, ${y})`, options);
  const marks = (target, options) => scale(target, .75, .75, options);
  const openPages = [move(1, 0, -2.6)];
  const split = (index, ...paths) => ({ index, paths });

  const motions = {
    // Core Navigation & Folders (Demo Figma icons)
    home: [move(0, 0, -1.2), scale(1, 1, .92, { origin: '12px 22px' })],
    'new-task': [move([1, 2], 1.4, -1.4)],
    'scheduled-task': [turn(2, 36, { origin: '12px 12.5px' }), move([0, 1], 0, -.9)],
    library: [scale('glyph', .92, .95, { origin: '12px 14px' })],
    'experts-skills-connectors': [scale(1, 1, .76, { origin: '15.5px 18.5px' }), scale(2, 1, 1.24, { origin: '8.5px 18.5px', delay: 45 })],
    'website-nocode': [scale([0, 1], 1, .16, { origin: '12px 12.6px' })],
    phone: [turn('glyph', -8, { origin: '12px 20px' })],
    folder: [scale('glyph', .93, .9, { origin: '12px 20px' })],
    'open-folder': [scale(1, 1, .78, { origin: '12px 21px' })],
    'folder-cloud': [move(1, 0, -1.6)],
    'folder-remote': [move(1, 0, -1.4)],

    // Navigation & States
    'sidebar-expanded': [move('glyph', -1.8, 0)],
    'sidebar-collapsed': [move(1, 2.2, 0)],
    'sidebar-back': [move('glyph', -2.4, 0)],
    'sidebar-forward': [move('glyph', 2.4, 0)],
    notification: [turn('glyph', -14, { origin: '12px 3px' })],
    'summary-list': [move('glyph', 1.6, 0)],
    'quick-clock': [turn('glyph', 24)],
    'team-space': [move('glyph', 0, -1.8)],
    'outputs-box': [scale('glyph', .9, .9)],
    'request-user-input': [move('glyph', 0, -1.8)],
    subagent: [scale([2, 3], 1, .18, { origin: '12px 15px' }), move(4, 0, -1.1)],
    points: [move('glyph', 0, -1.8)],
    settings: [turn(0, 60, { duration: 300 })],
    target: [scale(0, .88, .88), scale(1, 1.35, 1.35, { delay: 52 }), scale(2, .91, .91)],
    pet: [scale(1, 1, .26, { origin: '12px 14px' })],
    check: [marks('glyph', { origin: '9.5px 16.5px' })],
    'status-complete': [marks(1)],
    'status-incomplete': [scale(0, .78, .78)],
    'status-in-progress': [{ ...turn('glyph', 360, { duration: 580 }), onceAround: true }],

    // Folders & Sorting
    'project-plus': [marks('glyph')],
    pin: [move('glyph', 0, 2)],
    archive: [move(0, 0, -1.6)],
    'folder-move': [move('glyph', 2, 0)],
    'folder-remove': [marks(1)],
    sort: [move(0, 0, -2), move(1, 0, 2)],
    'list-view': [move([1, 2, 3], 1.6, 0)],
    columns: [scale('glyph', .92, .94)],
    favorite: [scale('glyph', 1.15, 1.15)],
    updated: [turn('glyph', -24)],
    'collapse-all': [move(0, 0, 2.2), move(1, 0, -2.2)],
    'expand-all': [move(0, 0, -2.2), move(1, 0, 2.2)],
    layers: [move(0, 0, -1.8), move(1, 0, -1, { delay: 44 })],

    // Conversation & Composer
    expert: [scale('glyph', .91, .93)],
    'expert-chevron': [move(0, 0, -1.8), move(1, 0, 1.8)],
    'expert-cap': [move('glyph', 0, -1.8)],
    skill: [turn('glyph', -6, { origin: '12px 18px' })],
    mcp: [move(0, -1, -.7), move(2, 1, .7, { delay: 35 })],
    shortcuts: [move(0, 1.5, 0), scale(1, .72, 1, { origin: '11.5px 16px', delay: 40 })],
    'add-to-conversation': [marks(0)],
    conversation: [scale('glyph', .9, .86, { origin: '5px 19px' })],
    plus: [marks('glyph')],
    send: [move('glyph', 0, -2.8)],
    stop: [scale('glyph', .82, .82)],
    play: [move('glyph', 2.6, 0)],
    'process-stop': [scale('glyph', .88, .88)],
    'follow-up-suggestion': [move('glyph', 2.4, 0)],
    copy: [move(1, 2, 2)],
    'thumbs-up': [turn('glyph', -16, { origin: '6px 17px' })],
    'thumbs-down': [turn('glyph', -16, { origin: '18px 7px' })],
    branch: [move(2, 0, -1.8), marks(1, { delay: 85, origin: '6px 18px' })],
    share: [move('glyph', 1.8, -1.3)],
    download: [move(0, 0, 2.1), move(1, 0, .85, { delay: 80, duration: 180 })],
    upload: [move(0, 0, -2.3), move(1, 0, .65, { delay: 65, duration: 180 })],
    'cloud-upload': [move(0, 0, -2.2)],
    delete: [move(0, 0, -1.6)],
    close: [track('glyph', 'rotate(18deg) scale(.78)')],
    more: [move(0, 0, -2, { duration: 180 }), move(1, 0, -2, { duration: 180, delay: 55 }), move(2, 0, -2, { duration: 180, delay: 110 })],
    'chevron-right': [move('glyph', 2.7, 0)],
    'chevron-down': [move('glyph', 0, 2.6)],
    'safe-house': [marks(1)],

    // Panels & Tools
    'panel-right': [move('glyph', 1.6, 0)],
    'file-tree': [move('glyph', 1.6, 0)],
    maximize: [move(0, 1.35, -1.35), move(1, -1.35, 1.35)],
    minimize: [move('glyph', 0, 0), scale('glyph', .86, .86)],
    search: [track('glyph', 'translate(1.7px, -1.1px) rotate(-12deg)', { origin: '10.5px 10.5px' })],
    terminal: [move(0, 1.5, 0), scale(1, .72, 1, { origin: '11.5px 16px', delay: 40 })],
    'browser-monitor': [move(0, 0, -1.4)],
    browser: [scale(2, .35, 1)],
    'window-pointer': [move(4, -1.6, -1.6)],
    'annotation-ruler-pen': [turn('glyph', -10)],
    'annotation-writing-pen': [move('glyph', 1.4, -1.4)],
    'annotation-trash': [move(0, 0, -1.6)],
    diff: [marks(1)],
    file: [scale(1, .63, .76, { origin: '14px 3.5px' })],
    link: [move(0, 1.65, 0), move(1, -1.65, 0)],
    unlink: [move(0, -1.5, 0), move(1, 1.5, 0), marks(2)],
    'arrow-up-right': [move('glyph', 1.8, -1.8)],
    eye: [scale(0, .78, .78), scale(1, 1, .76)],
    'eye-off': [scale([0, 1], 1, .78), marks(2, { delay: 40 })],
    back: [move('glyph', -2.5, 0)],
    forward: [move('glyph', 2.5, 0)],
    undo: [turn('glyph', -20)],
    redo: [turn('glyph', 20)],
    refresh: [{ ...turn('glyph', -360, { duration: 520 }), onceAround: true }],
    'pause-circle': [scale(1, .86, .78)],
    'toolbox-closed': [move(0, 0, -1.7), marks(3, { delay: 60, origin: '12px 13px' })],
    'toolbox-open': [move(0, 0, -1.5)],

    // Quick Entries & Devices
    'prompt-develop': [scale(1, .86, 1)],
    'prompt-analyze': [scale(1, 1, .82, { origin: '12px 16px' })],
    'prompt-create': [move(1, .8, -1.2), scale(2, 1, .8, { origin: '12px 17px', delay: 45 })],
    'prompt-research': [track('glyph', 'translate(1.4px, -1px) rotate(-8deg)', { origin: '10.5px 10.5px' })],
    write: [track(1, [
      { transform: 'none' },
      { transform: 'translate(0, 1.5px) rotate(3deg)', offset: .22 },
      { transform: 'translate(2.5px, 1.4px) rotate(-5deg)', offset: .59 },
      { transform: 'translate(1.5px, -.8px) rotate(-8deg)', offset: .78, easing: easeOut },
      { transform: 'none' }
    ], { origin: '5px 18px', duration: 280 })],
    'device-local': [move(0, 0, -1.4)],
    'device-cloud': [move('glyph', 0, -1.6)],
    sun: [turn(1, 45, { duration: 290 })],
    moon: [turn('glyph', 18)]
  };

  const separations = {
    'collapse-all': [split(0, 'm7 5 5 5 5-5', 'M7 19l5-5 5 5')],
    'expand-all': [split(0, 'm7 10 5-5 5 5', 'M7 14l5 5 5-5')],
    layers: [split(0, 'M4.1 7.3 11.1 3.4q.9-.5 1.8 0l7 3.9q1.2.7 0 1.4l-7 3.9q-.9.5-1.8 0l-7-3.9q-1.2-.7 0-1.4Z', 'M3.8 12.5l7.3 4.1q.9.5 1.8 0l7.3-4.1', 'M3.8 17l7.3 4.1q.9.5 1.8 0l7.3-4.1')],
    more: [split(0, 'children')],
    maximize: [split(0, 'm14 10 7-7m-7 0h7v7', 'M10 14l-7 7m0-7v7h7')],
    link: [split(0, 'M10.2 6H8.5a6 6 0 0 0 0 12h1.7', 'M13.8 6h1.7a6 6 0 0 1 0 12h-1.7', 'M8 12h8')],
    unlink: [split(0, 'M10.2 6H8.5a6 6 0 0 0 0 12h1.7', 'M13.8 6h1.7a6 6 0 0 1 0 12h-1.7', 'M5 5l14 14')],
    browser: [split(1, 'M3 12h18', 'M12 3c-2.5 2.5-3.8 5.5-3.8 9s1.3 6.5 3.8 9c2.5-2.5 3.8-5.5 3.8-9S14.5 5.5 12 3Z')],
    write: [split(0, 'M5 21h14', 'M6 14l9.5-9.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z')]
  };

  let previewId = 0;
  function makePreview(svg) {
    const preview = svg.cloneNode(true);
    preview.setAttribute('aria-hidden', 'true');
    preview.removeAttribute('role');
    preview.removeAttribute('aria-label');
    preview.classList.add('motion-layer');
    const suffix = `-animated-${++previewId}`;
    for (const node of preview.querySelectorAll('[id]')) {
      const oldId = node.id;
      node.id += suffix;
      for (const reference of preview.querySelectorAll('*')) {
        for (const attribute of reference.attributes) {
          if (attribute.value === `url(#${oldId})`) attribute.value = `url(#${node.id})`;
        }
      }
    }
    return preview;
  }

  function separateParts(glyph, filename) {
    for (const { index, paths } of separations[filename] ?? []) {
      const part = glyph.children[index];
      if (!part) continue;
      if (paths[0] === 'children') {
        if (!part.children.length) continue;
        const pieces = [...part.children].map(child => {
          const piece = part.cloneNode(false);
          piece.append(child);
          return piece;
        });
        part.replaceWith(...pieces);
        continue;
      }
      if (part.localName !== 'path') continue;
      part.replaceWith(...paths.map(d => {
        const piece = part.cloneNode(false);
        piece.setAttribute('d', d);
        return piece;
      }));
    }
  }

  function buildMotion(svg, filename) {
    const name = filename.replace(/\.svg$/, '');
    const recipes = motions[name] ?? (/^open-pages-(?:[1-9]|9-plus)$/.test(name) ? openPages : [scale('glyph', .9, .9)]);
    const preview = makePreview(svg);
    const glyph = document.createElementNS(svgNamespace, 'g');
    glyph.append(...Array.from(preview.children).filter(part => part.localName !== 'defs'));
    preview.append(glyph);
    separateParts(glyph, name);
    const parts = Array.from(glyph.children);

    const tracks = recipes.map(recipe => {
      if (recipe.target === 'glyph') return { ...recipe, layer: glyph };
      const indices = (Array.isArray(recipe.target) ? recipe.target : [recipe.target]).filter(i => parts[i]);
      if (!indices.length) return { ...recipe, layer: glyph };
      const layer = document.createElementNS(svgNamespace, 'g');
      parts[indices[0]].before(layer);
      for (const index of indices) layer.append(parts[index]);
      return { ...recipe, layer };
    });
    return { preview, tracks };
  }

  window.playIconPreview = (svg, filename) => {
    const { preview, tracks } = buildMotion(svg, filename);
    svg.after(preview);
    const animations = tracks.map(({ layer, action, delay, duration, origin, onceAround }) => {
      layer.style.transformOrigin = origin;
      const customFrames = Array.isArray(action);
      const frames = customFrames ? action : onceAround
        ? [{ transform: 'none' }, { transform: action }]
        : [
            { transform: 'none', easing: easeOut },
            { transform: action, offset: midpoint, easing: 'ease-in-out' },
            { transform: 'none' }
          ];
      return layer.animate(frames, { duration, delay, fill: customFrames ? 'both' : 'none' });
    });
    const finished = Promise.allSettled(animations.map(animation => animation.finished));
    const stop = () => {
      animations.forEach(animation => animation.cancel());
      preview.remove();
    };
    finished.then(stop);
    return { finished, stop };
  };
})();
