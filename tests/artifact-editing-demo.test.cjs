const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// DOM doubles exercise selection and draft lifecycle without a browser session.
class Element {
  constructor(dataset = {}) {this.dataset=dataset;this.listeners={};this.style={};this.hidden=false;this.innerHTML='';this.textContent='';this.value='';this.attributes={};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)};}
  addEventListener(type,fn){(this.listeners[type] ||= []).push(fn);}
  async fire(type,event={}){for(const fn of this.listeners[type]||[])await fn(event);}
  click(){for(const fn of this.listeners.click||[])fn({});}
  append(child){child.parent=this;child.parentElement=this;}
  remove(){this.parent=null;}
  setAttribute(name,value){this.attributes[name]=value;}
  focus(){this.focused=true;}
  getBoundingClientRect(){return {left:100,top:100,bottom:132,width:120,height:32};}
  closest(selector){return selector.includes('data-excel-row')&&this.dataset.excelRow!==undefined?this:null;}
  querySelector(){return null;}
  querySelectorAll(){return [];}
  contains(target){return target===this;}
  scrollIntoView(){}
}
function setup({pptHeader=false,wordHeader=false,htmlHeader=false,annotation=false,htmlTitle,propertiesPanel,onSend,shouldStageWebAnnotation,captureAnnotationAnchor,editorMarker,onAnnotationEditorChange}={}) {
  const root=new Element(),doc=new Element(),label=new Element(),button=new Element();
  const selectionToolbar = new Element();
  selectionToolbar.append(button);
  const pptCrop=new Element(),wordCrop=new Element(),htmlCrop=new Element({referenceCrop:'批注'}),pptActions=[];
  const commentButton=new Element(),commentInput=new Element(),commentEditor=new Element(),commentCancel=new Element();
  const annotationPanel=annotation?new Element():null,annotationCanvas=annotation?new Element():null;
  const palette=annotation?new Element():null;
  if (palette) {
    palette.hidden = true;
    palette.offsetWidth = 160;
    palette.offsetHeight = 32;
    palette.style.setProperty = (name,value) => { palette.style[name] = value; };
  }
  const annotationCalls=[];
  if(annotation){
    const context=Object.fromEntries(['clearRect','drawImage','save','restore','beginPath','ellipse','stroke','strokeRect','moveTo','lineTo'].map(name=>[name,(...args)=>annotationCalls.push([name,...args])]));
    annotationCanvas.getContext=()=>context;
    annotationCanvas.getBoundingClientRect=()=>({left:100,top:100,width:240,height:169});
    annotationCanvas.toDataURL=()=> 'data:image/png;base64,annotated';
  }
  const containers={conversationReferences:new Element(),fullscreenReferences:new Element()};
  const sendButton=new Element();
  const menu=new Element();menu.offsetWidth=260;menu.offsetHeight=44;
  const expandButton = new Element();
  const propertyControls = {'.artifact-editor-marker':editorMarker,'.artifact-properties':propertiesPanel,'[data-comment-expand]':expandButton,'[data-comment-delete]':new Element(),'.artifact-annotation-palette':palette};
  menu.querySelector=selector=>({'button':button,'[data-selection-add]':button,'[data-selection-send]':sendButton,'[data-selection-comment]':commentButton,'textarea':commentInput,'.artifact-comment-editor':commentEditor,'[data-comment-cancel]':commentCancel,'.artifact-selection-label':label,'.artifact-annotation':annotationPanel,'.artifact-annotation-canvas':annotationCanvas}[selector]||propertyControls[selector]||null);
  menu.contains=el=>[menu,button,commentButton,commentInput,commentEditor,commentCancel].includes(el);
  doc.createElement=()=>menu;doc.body={append(){}};doc.getElementById=id=>containers[id];
  let activeTask='review';let workspace;let focused=0;let located;
  const window=new Element();window.getSelection=()=>null;
  const context={window,document:doc,innerWidth:1200,innerHeight:800,setTimeout,clearTimeout,requestAnimationFrame:cb=>cb()};
  vm.createContext(context);vm.runInContext(fs.readFileSync('ppt-workbar.js','utf8'),context);window.PptWorkbench.install=()=>({action:(item,name)=>pptActions.push({item,name})});vm.runInContext(fs.readFileSync('artifact-editing-demo.js','utf8'),context);
  const api=window.ArtifactEditingDemo;
  if (propertiesPanel) {
    vm.runInContext(fs.readFileSync('annotation-properties.js','utf8'),context);
    window.ArtifactProperties = context.ArtifactProperties;
  }
  const nodes=api.files();workspace={node:nodes[1],chain:[{id:'default'},nodes[1]],officeSheet:0};
  const cells=[];
  for(let r=0;r<3;r++)for(let c=0;c<4;c++)cells.push(new Element({excelRow:String(r),excelColumn:String(c)}));
  const address=new Element(),value=new Element();
  root.contains=el=>cells.includes(el);
  root.querySelectorAll=selector=>selector.includes('td[data-excel-row]')?cells:[];
  root.querySelector=selector=>selector.includes('data-excel-address')?address:selector.includes('data-excel-value')?value:null;
  const controller=api.create({root,htmlTitle,onSend,shouldStageWebAnnotation,captureAnnotationAnchor,onAnnotationEditorChange,htmlCropButton:htmlHeader?htmlCrop:undefined,pptCropButton:pptHeader?pptCrop:undefined,wordCropButton:wordHeader?wordCrop:undefined,getWorkspace:()=>workspace,getTask:()=>activeTask,taskForArtifact:()=> 'review',ensureTask:task=>{activeTask=task;},focusComposer:()=>focused++,renderWorkspace(){},openReference:ref=>{located=ref;},feedback(){}});
  const annotationButtons = Array.from(menu.innerHTML.matchAll(/<button\b[^>]*\bdata-annotation-tool="([^"]+)"/g),
    ([,annotationTool]) => new Element({annotationTool}));
  const swatches = Array.from(menu.innerHTML.matchAll(/\bdata-annotation-color="([^"]+)"/g),
    ([,annotationColor]) => new Element({annotationColor}));
  if (annotationPanel) {
    annotationPanel.querySelectorAll=selector=>selector==='[data-annotation-tool]'?annotationButtons:[];
    palette.querySelectorAll=selector=>selector==='[data-annotation-color]'?swatches:[];
    palette.contains=el=>el===palette || swatches.includes(el);
  }
  for (const tool of annotationButtons) tool.closest=selector=>selector==='[data-annotation-tool]'?tool:null;
  for (const swatch of swatches) swatch.closest=selector=>selector==='[data-annotation-color]'?swatch:null;
  const select=async(start,end=start)=>{
    await root.fire('pointerdown',{button:0,target:start,preventDefault(){}});
    doc.elementFromPoint=()=>end;
    await doc.fire('pointermove',{clientX:120,clientY:120});
    await doc.fire('pointerup',{target:end});
  };
  return {context,htmlCrop,api,controller,cells,select,button,sendButton,commentButton,commentInput,commentEditor,commentCancel,menu,root,doc,window,containers,address,value,pptCrop,wordCrop,pptActions,annotationPanel,annotationCanvas,annotationButtons,annotationCalls,palette,swatches,setWorkspace:item=>workspace=item,get focused(){return focused;},setTask:task=>activeTask=task,get located(){return located;}};
}
test('queued references return to the draft without duplicates and remain isolated by task',async()=>{
  const s=setup();await s.select(s.cells[0]);await s.button.fire('click');
  const refs=s.controller.entries().slice();s.controller.clear();
  s.controller.restoreDraft(refs);s.controller.restoreDraft(refs);
  assert.equal(s.controller.entries().length,1);assert.equal(s.controller.entries()[0],refs[0]);
  assert.equal(s.containers.conversationReferences.hidden,false);
  s.setTask('another');s.controller.taskChanged();assert.equal(s.controller.entries().length,0);
  s.setTask('review');s.controller.taskChanged();assert.equal(s.controller.entries().length,1);
});

test('three linked artifacts, five distinct PPT pages and local inline thumbnails',()=>{
  const {api}=setup();const files=api.files();
  assert.deepEqual(Array.from(files,n=>n.preview.kind),['ppt','excel','word']);
  const first=api.renderPpt(files[0].preview,{node:files[0],referenceSlide:0});
  const third=api.renderPpt(files[0].preview,{node:files[0],referenceSlide:2});
  assert.equal((first.match(/data-reference-slide=/g)||[]).length,5);
  assert.match(third,/data-reference-slide="2" aria-label="第 3 页：[^"]+" aria-current="page"/);
  assert.doesNotMatch(third,/第 3 \/ 5 页/);assert.notEqual(first,third);
  assert.match(third,/data:image\/svg\+xml/);
});
test('PPT preview is available through the file menu action',()=>{
  const s=setup(),node=s.api.files()[0];
  s.controller.previewPpt();
  assert.equal(s.pptActions.length,0);
  const item={node,chain:[{id:'default'},node],referenceSlide:0};
  s.setWorkspace(item);
  s.controller.previewPpt();
  assert.equal(s.pptActions.length,1);
  assert.equal(s.pptActions[0].name,'present');
  assert.equal(s.pptActions[0].item,item);
  item.pptPresent=true;
  s.controller.previewPpt();
  assert.equal(s.pptActions.length,1);
});
test('Excel rectangle includes header, original range and exact selected values',async()=>{
  const s=setup();await s.select(s.cells[1],s.cells[10]);
  assert.equal(s.controller.entries().length,0,'selection does not automatically attach');
  assert.equal(s.menu.hidden,false);
  await s.button.fire('click');
  const ref=s.controller.entries()[0];
  assert.equal(ref.label,'区域经营 · B2:C4');
  assert.deepEqual(JSON.parse(JSON.stringify(ref.rows)),[['410','480'],['350','420'],['287','340']]);
  assert.equal(ref.columns.length,2);assert.equal(s.focused,1);
  assert.match(s.containers.conversationReferences.innerHTML,/B2:C4/);
  assert.equal(s.containers.conversationReferences.innerHTML,s.containers.fullscreenReferences.innerHTML);
});
test('reverse drag yields the same range and repeated selection is deduplicated',async()=>{
  const s=setup();await s.select(s.cells[10],s.cells[1]);await s.button.fire('click');
  await s.select(s.cells[1],s.cells[10]);await s.button.fire('click');
  assert.equal(s.controller.entries().length,1);assert.equal(s.controller.entries()[0].label,'区域经营 · B2:C4');
});
test('drafts stay with their conversation and selection snapshots survive clearing',async()=>{
  const s=setup();await s.select(s.cells[0]);await s.button.fire('click');
  const sent=s.controller.entries().slice();
  s.setTask('another');s.controller.taskChanged();assert.equal(s.controller.entries().length,0);assert(s.containers.conversationReferences.hidden);
  s.setTask('review');s.controller.taskChanged();assert.equal(s.controller.entries().length,1);
  s.controller.clear();assert.equal(s.controller.entries().length,0);
  assert.match(s.controller.renderSent(sent),/华东/);
  const target={closest:selector=>selector==='[data-artifact-reference]'?{dataset:{artifactReference:sent[0].id}}:null};
  await s.doc.fire('click',{target});assert.equal(s.located.id,sent[0].id);
});

test('draft annotation details stay open across an L-shaped pointer path to a row action', () => {
  const source = fs.readFileSync('app.js', 'utf8');
  const start = source.indexOf('  function trackDraftAnnotationPointer(');
  assert.notEqual(start, -1);
  const textarea = {tagName:'TEXTAREA'};
  const action = {tagName:'BUTTON'};
  const tag = {
    getBoundingClientRect:() => ({left:100, right:172, top:180, bottom:204}),
    matches:() => false,
  };
  const panel = {
    hidden:false,
    contains:target => target === action,
    getBoundingClientRect:() => ({left:100, right:452, top:52, bottom:168}),
  };
  const context = vm.createContext({
    fullscreenAnnotationCount:tag, annotationDetails:panel,
    annotationCountWrap:{
      classList:{contains:() => false},
      contains:target => target === tag || target === action,
    },
    document:{activeElement:textarea},
    hideAnnotationDetails() { panel.hidden = true; },
  });
  vm.runInContext(source.slice(start, source.indexOf('\n  }', start) + 4), context);
  function move(x, y, target = textarea) {
    context.trackDraftAnnotationPointer({type:'pointermove', pointerType:'mouse', clientX:x, clientY:y, target});
  }
  move(145, 191, tag);
  context.trackDraftAnnotationPointer({type:'pointerleave', pointerType:'mouse', target:tag, relatedTarget:textarea, clientX:173, clientY:191});
  assert.equal(panel.hidden, false);
  for (const [x, y] of [[175,191], [270,191], [435,191], [435,180], [435,173], [435,170], [435,169]]) {
    move(x, y);
    assert.equal(panel.hidden, false, `Pointer at ${x},${y} on its way to the action`);
  }
  move(435, 149, action);
  assert.equal(panel.hidden, false);
  move(465, 171);
  assert.equal(panel.hidden, true);
});

test('sent web annotations keep screenshots above the bubble and individual notes in the linked detail panel', () => {
  const source = fs.readFileSync('app.js', 'utf8');
  const context = vm.createContext({
    artifactSelection:setup().controller,
    fullscreenAnnotationCount:{querySelector:() => ({outerHTML:'<svg></svg>'})},
    nextSentAnnotationId:0,
    renderMessageMeta:() => '',
    renderSentAttachment:entry => `<button>${entry.node.name}</button>`,
  });
  for (const name of ['esc', 'isChatAnnotation', 'annotationTargetLabel', 'renderAnnotationChanges', 'renderAnnotationDetailContent', 'renderSentAnnotations', 'renderUserMessage']) {
    const start = source.indexOf(`  function ${name}(`);
    assert.notEqual(start, -1, name);
    vm.runInContext(source.slice(start, source.indexOf('\n  }', start) + 4), context);
  }
  const image = 'data:image/png;base64,annotated';
  const site = {id:'one', kind:'site-region', image, comment:'初稿'};
  const file = {id:'two', kind:'html-title', nodeName:'h2', image, comment:'第二条意见',
    propertyEdits:[{property:'padding-left', from:'20px', to:'24px'}]};
  const word = {id:'doc', kind:'word', fileName:'汇报.docx', label:'第一段', text:'文档段落'};
  const attachment = {node:{name:'参考.pdf'}};
  site.comment = '改成 <新标题>';

  const sent = context.renderUserMessage('', [attachment], false, [site, word, file]);
  assert.match(sent, /class="artifact-sent-references".*data-artifact-reference="doc".*文档段落.*class="message-bubble sent-annotation-bubble"/s);
  assert.equal(sent.split(`src="${image}"`).length - 1, 2);
  assert.match(sent, /<div class="sent-annotation-images">(?:<img [^>]+>){2}<\/div><div class="message-bubble sent-annotation-bubble">/);
  assert.equal(sent.split('class="sent-annotation-count"').length - 1, 1);
  const linkedId = sent.match(/popovertarget="([^"]+)"/)[1];
  assert.ok(sent.includes(`aria-controls="${linkedId}"`));
  assert.ok(sent.includes(`id="${linkedId}"`));
  assert.match(sent, /2条批注<\/button>/);
  const panel = sent.match(/class="sent-annotation-panel"[^>]*popover="auto"[^>]*>(.*?)<\/ol>/s)[1];
  assert.match(panel, /选择区域.*改成 &lt;新标题&gt;/s);
  assert.match(panel, /&lt;h2&gt;.*padding-left: 20px → 24px.*第二条意见/s);
  assert.doesNotMatch(sent, /sent-annotation-prose|初稿/);
  assert.match(sent, /class="conversation-sent-attachments"><button>参考.pdf/);

  const withProse = context.renderUserMessage('第二条意见', [], false, [site, file]);
  assert.notEqual(withProse.match(/popovertarget="([^"]+)"/)[1], linkedId);
  assert.match(withProse, /class="annotation-detail-note">第二条意见<\/p>/);
  assert.match(withProse, /class="sent-annotation-prose">第二条意见<\/p>/);
  const withoutImage = context.renderUserMessage('文字意见', [], false, [{...file, image:null}]);
  assert.match(withoutImage, /1条批注<\/button>/);
  assert.doesNotMatch(withoutImage, /sent-annotation-images/);
  const ordinary = context.renderUserMessage('普通消息', [], false, [word]);
  assert.match(ordinary, /文档段落.*<div class="message-bubble">普通消息<\/div>/s);
  assert.doesNotMatch(ordinary, /sent-annotation-count/);
});

test('Escape dismisses selection without adding a draft',async()=>{
  const s=setup();await s.select(s.cells[0]);await s.doc.fire('keydown',{key:'Escape'});
  assert(s.menu.hidden);await s.button.fire('click');assert.equal(s.controller.entries().length,0);
});
test('Word selection carries exact text and offsets, and escapes quoted content',async()=>{
  const s=setup(),node=s.api.files()[2];
  s.setWorkspace({node,chain:[{id:'default'},node]});
  const parent=new Element();parent.closest=()=>({querySelector:()=>({textContent:'二、原因分析'})});
  const textNode={nodeType:3,parentElement:parent};
  const text='原因尚未确认 <待核对>';
  const range={startContainer:textNode,endContainer:textNode,startOffset:0,toString:()=>text,getBoundingClientRect:()=>parent.getBoundingClientRect(),cloneRange:()=>({selectNodeContents(){},setEnd(){},toString:()=> '前面的内容。'})};
  s.root.contains=()=>true;s.root.querySelector=()=>({contains:()=>true});
  s.window.getSelection=()=>({rangeCount:1,isCollapsed:false,getRangeAt:()=>range,toString:()=>text});
  await s.doc.fire('pointerup',{target:parent});
  s.controller.commentWordSelection();
  assert.equal(s.commentEditor.hidden,false);
  await s.button.fire('click');
  const ref=s.controller.entries()[0];
  assert.equal(ref.kind,'word');assert.equal(ref.text,text);assert.equal(ref.start,6);assert.equal(ref.end,6+text.length);
  assert.match(s.containers.conversationReferences.innerHTML,/&lt;待核对&gt;/);
});
test('PPT crop uses normalized slide coordinates and stores the actual image snapshot',async()=>{
  const s=setup(),node=s.api.files()[0],crop=new Element(),slide=new Element(),box=new Element();
  const item={node,chain:[{id:'default'},node],referenceSlide:2};s.setWorkspace(item);
  const img={decode:async()=>{}};let drawing;
  const canvas={getContext:()=>({drawImage:(...args)=>drawing=args}),toDataURL:()=> 'data:image/png;base64,cropped'};
  s.doc.createElement=()=>canvas;
  s.root.querySelector=selector=>selector==='.reference-slide img'?img:selector==='.reference-crop-box'?box:selector==='[data-reference-crop]'?crop:slide;
  const cropTarget={closest:selector=>selector==='[data-reference-crop]'?crop:null};
  await s.root.fire('click',{target:cropTarget});
  const slideTarget={closest:selector=>selector==='.reference-slide'?slide:null};
  await s.root.fire('pointerdown',{button:0,target:slideTarget,clientX:110,clientY:104,preventDefault(){}});
  await s.doc.fire('pointermove',{clientX:170,clientY:124});
  await s.doc.fire('pointerup',{target:slideTarget});
  await s.commentButton.fire('click');s.commentInput.value='标题缩短一些，保留季度与部门';
  await s.button.fire('click');
  const ref=s.controller.entries()[0];
  assert.equal(ref.slide,2);assert.equal(ref.image,'data:image/png;base64,cropped');assert.match(ref.label,/标注区域/);
  assert.equal(ref.comment,'标题缩短一些，保留季度与部门');
  assert.match(s.controller.renderSent([ref]),/标题缩短一些，保留季度与部门/);
  assert.equal(canvas.width,480);assert.equal(canvas.height,338);
  assert.equal(drawing[0],img);assert.equal(drawing[1],80);assert.equal(drawing[2],67.5);
});

async function startPptDrawing(options = {}) {
  const s=setup({annotation:true,...options}),node=s.api.files()[0],crop=new Element(),slide=new Element(),box=new Element();
  const item={node,chain:[{id:'default'},node],referenceSlide:0};s.setWorkspace(item);
  const snapshot={getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/png;base64,cropped'};
  s.doc.createElement=()=>snapshot;
  s.root.querySelector=selector=>selector==='.reference-slide img'?{decode:async()=>{}}:selector==='.reference-crop-box'?box:selector==='[data-reference-crop]'?crop:slide;
  await s.root.fire('click',{target:{closest:selector=>selector==='[data-reference-crop]'?crop:null}});
  const slideTarget={closest:selector=>selector==='.reference-slide'?slide:null};
  await s.root.fire('pointerdown',{button:0,target:slideTarget,clientX:110,clientY:104,preventDefault(){}});
  await s.doc.fire('pointermove',{clientX:170,clientY:124});
  await s.doc.fire('pointerup',{target:slideTarget});
  return {s, slide, item};
}

test('PPT annotations share compact Send and keep the annotation mode active for the next pick',async()=>{
  const sent=[];
  const {s}=await startPptDrawing({pptHeader:true,onSend:ref=>sent.push(ref)});
  assert(s.menu.classes.has('artifact-web-comment'));
  assert.equal(s.commentInput.rows,1);
  s.commentInput.value='突出区域表现';
  await s.sendButton.fire('click');
  await s.sendButton.fire('click');
  assert.equal(sent.length,1);
  assert.equal(sent[0].pptAnnotation,true);
  assert.equal(sent[0].comment,'突出区域表现');
  assert.match(s.controller.renderSent(sent),/data-web-annotation/);
  assert(s.root.classes.has('reference-cropping'));
});

test('reopening a PPT region follows slide identity and preserves drawings through comment edits',async()=>{
  const {s,slide,item}=await startPptDrawing({pptHeader:true});
  s.commentInput.value='原批注';
  await s.sendButton.fire('click');
  const original=s.controller.entries()[0];
  original.drawingTool='arrow';original.drawingColor='#0285ff';
  const page=item.node.preview.deck.shift();item.node.preview.deck.push(page);
  s.context.Image=class {width=480;height=338;async decode(){}};
  let saves=0,deletes=0;
  const edit=()=>s.controller.reopenAnnotation(original,{
    onSave(ref,updated){assert.equal(ref,original);Object.assign(ref,updated);saves++;},
    onDelete(ref){assert.equal(ref,original);deletes++;}
  });
  assert(await edit());
  assert.equal(item.node.preview.deck[item.referenceSlide].id,original.slideId);
  assert.equal(s.annotationCanvas.parent,slide);
  assert.equal(s.annotationCanvas.dataset.drawingTool,'arrow');
  assert.equal(s.swatches.find(button=>button.dataset.annotationColor==='#0285ff').attributes['aria-pressed'],'true');
  const image=original.image;
  s.commentInput.value='更新批注';
  await s.sendButton.fire('click');
  assert.equal(saves,1);assert.equal(original.comment,'更新批注');assert.equal(original.image,image);
  assert(await edit());
  await s.menu.querySelector('[data-comment-delete]').fire('click');
  assert.equal(deletes,1);assert.equal(s.menu.hidden,true);
  item.node.preview.deck=item.node.preview.deck.filter(page=>page.id!==original.slideId);
  assert.equal(await edit(),false);
});

test('PPT screenshot annotations are exported into the conversation reference',async()=>{
  const {s,slide} = await startPptDrawing();
  assert.equal(s.annotationPanel.hidden,false);
  assert(s.menu.classes.has('artifact-annotation-inline'));
  assert.equal(s.annotationCanvas.parent,slide);
  assert(Math.abs(parseFloat(s.annotationCanvas.style.left)-8.3333)<.01);
  assert.equal(parseFloat(s.annotationCanvas.style.top),12.5);
  assert.deepEqual(s.annotationButtons.map(tool=>tool.dataset.annotationTool),['circle','rect','line','arrow','pen']);
  assert.doesNotMatch(s.menu.innerHTML,/artifact-annotation-text/);
  for(const tool of s.annotationButtons){
    await s.annotationPanel.fire('click',{target:{closest:selector=>selector==='[data-annotation-tool]'?tool:null}});
    assert.equal(tool.attributes['aria-pressed'],'true');
    await s.annotationCanvas.fire('pointerdown',{button:0,pointerId:1,clientX:120,clientY:110,preventDefault(){}});
    await s.annotationCanvas.fire('pointermove',{pointerId:1,clientX:180,clientY:140});
    await s.annotationCanvas.fire('pointerup',{pointerId:1});
  }
  const rectangle=s.annotationCalls.find(([name])=>name==='strokeRect');
  assert(rectangle);
  [40,20,120,60].forEach((expected,index)=>assert(Math.abs(rectangle[index+1]-expected)<0.001));
  assert(s.annotationCalls.some(([name])=>name==='ellipse'));
  await s.button.fire('click');
  assert(!s.menu.classes.has('artifact-annotation-inline'));
  const ref=s.controller.entries()[0];
  assert.equal(ref.image,'data:image/png;base64,annotated');
  assert.match(s.controller.renderSent([ref]),/data:image\/png;base64,annotated/);
});

test('the selected palette stays open while editing and each stroke keeps its color on export',async()=>{
  const {s} = await startPptDrawing();
  s.root.contains = target => target === s.annotationCanvas;
  const context = s.annotationCanvas.getContext('2d');
  const visibleStrokes = [];
  const exports = [];
  context.clearRect = () => { visibleStrokes.length = 0; };
  context.stroke = () => visibleStrokes.push(context.strokeStyle);
  s.annotationCanvas.toDataURL = type => {
    assert.equal(type, 'image/png');
    exports.push([...visibleStrokes]);
    return 'data:image/png;base64,' + Buffer.from(visibleStrokes.join(',')).toString('base64');
  };
  async function drawStroke(pointerId) {
    const down = {button:0,pointerId,clientX:120,clientY:110,target:s.annotationCanvas,preventDefault(){}};
    await s.doc.fire('pointerdown',down);
    await s.annotationCanvas.fire('pointerdown',down);
    await s.annotationCanvas.fire('pointermove',{pointerId,clientX:180,clientY:140});
    await s.annotationCanvas.fire('pointerup',{pointerId});
    assert.equal(s.palette.hidden,false);
  }
  const arrow = s.annotationButtons.find(button => button.dataset.annotationTool === 'arrow');
  const pen = s.annotationButtons.find(button => button.dataset.annotationTool === 'pen');
  const blue = s.swatches.find(button => button.dataset.annotationColor === '#0285ff');
  assert.equal(s.palette.hidden,true);
  await s.annotationPanel.fire('pointerover',{target:arrow,pointerType:'mouse'});
  await s.annotationPanel.fire('focusin',{target:arrow});
  assert.equal(s.palette.hidden,true);
  await s.annotationPanel.fire('click',{target:arrow});
  assert.equal(s.palette.hidden,false);
  await s.annotationPanel.fire('pointerover',{target:pen,pointerType:'mouse'});
  assert.equal(arrow.attributes['aria-expanded'],'true');
  assert.equal(s.annotationCanvas.dataset.drawingTool,'arrow');
  await drawStroke(1);
  await s.annotationPanel.fire('click',{target:pen});
  await s.annotationPanel.fire('click',{target:blue});
  assert.equal(s.palette.hidden,false);
  assert.equal(blue.attributes['aria-pressed'],'true');
  assert.equal(pen.attributes['aria-expanded'],'true');
  assert.equal(s.annotationCanvas.dataset.drawingTool,'pen');
  await s.doc.fire('pointerdown',{button:0,target:s.commentInput});
  s.doc.activeElement = s.commentInput;
  await s.annotationPanel.fire('focusout',{target:blue,relatedTarget:s.commentInput});
  assert.equal(s.palette.hidden,false);
  await drawStroke(2);
  await s.menu.fire('keydown',{key:'Escape',target:s.commentInput,preventDefault(){},stopPropagation(){}});
  assert.equal(s.palette.hidden,true);
  assert.equal(s.menu.hidden,false);
  const red = '#ef4444';
  assert.deepEqual(exports,[[red,red],[red,red,'#0285ff']]);
  await s.button.fire('click');
  const [ref] = s.controller.entries();
  assert.equal(Buffer.from(ref.image.split(',')[1], 'base64').toString(), [red,red,'#0285ff'].join(','));
});

test('PPT header crop control and scripted page reference retain their actions',async()=>{
  const s=setup({pptHeader:true}),node=s.api.files()[0],item={node,chain:[{id:'default'},node],referenceSlide:0};
  s.setWorkspace(item);
  await s.pptCrop.fire('click');
  assert.equal(s.pptCrop.attributes['aria-pressed'],'true');
  assert.equal(s.pptCrop.textContent,'取消框选');
  assert(s.root.classes.has('reference-cropping'));
  await s.pptCrop.fire('click');
  assert.equal(s.pptCrop.attributes['aria-pressed'],'false');
  assert(!s.root.classes.has('reference-cropping'));
  s.controller.referencePptPage();
  assert.equal(s.pptActions.length,1);
  assert.equal(s.pptActions[0].item,item);
  assert.equal(s.pptActions[0].name,'reference');
});
test('DOCX header uses the same region annotation control as PPT',async()=>{
  const s=setup({wordHeader:true}),node=s.api.files()[2];
  s.setWorkspace({node,chain:[{id:'default'},node]});
  await s.wordCrop.fire('click');
  assert.equal(s.wordCrop.attributes['aria-pressed'],'true');
  assert.equal(s.wordCrop.textContent,'取消框选');
  assert(s.root.classes.has('reference-cropping'));
  s.controller.cancel();
  assert.equal(s.wordCrop.attributes['aria-pressed'],'false');
  assert.equal(s.wordCrop.textContent,'标注区域');
  assert(!s.root.classes.has('reference-cropping'));
});
test('switching annotation surfaces resets the old button and ignores cancellation from an inactive site', async () => {
  const s = setup({htmlHeader:true});
  const node = {name:'看板.html',preview:{kind:'html'}};
  s.setWorkspace({node,chain:[node]});
  const site = () => ({button:new Element({referenceCrop:'批注'}),host:new Element()});
  const first = site(), second = site();

  await s.htmlCrop.fire('click');
  assert.equal(s.htmlCrop.textContent,'批注');
  assert.equal(s.htmlCrop.attributes['aria-pressed'],'true');
  s.controller.toggleSite(first);
  assert.equal(s.htmlCrop.attributes['aria-pressed'],'false');
  assert.equal(s.htmlCrop.textContent,'批注');
  assert.equal(first.button.textContent,'批注');
  assert.equal(first.button.attributes['aria-pressed'],'true');

  s.controller.toggleSite(second);
  s.controller.cancelSite(first.host);
  assert.equal(first.button.textContent,'批注');
  assert.equal(second.button.attributes['aria-pressed'],'true');
  assert(second.host.classes.has('site-annotation-active'));

  s.controller.toggleSite(second);
  assert.equal(second.button.attributes['aria-pressed'],'false');
  assert(!second.host.classes.has('site-annotation-active'));
});
test('crop label changes without replacing its icon',async()=>{
  const s=setup({pptHeader:true}),node=s.api.files()[0];
  s.setWorkspace({node,chain:[{id:'default'},node],referenceSlide:0});
  const label=new Element();
  s.pptCrop.querySelector=selector=>selector==='.file-ppt-action-label'?label:null;
  s.pptCrop.innerHTML='<svg class="ic"></svg><span class="file-ppt-action-label"></span>';
  await s.pptCrop.fire('click');
  assert.equal(label.textContent,'取消框选');
  assert.match(s.pptCrop.innerHTML,/<svg/);
  s.controller.cancel();
  assert.equal(label.textContent,'标注区域');
  assert.match(s.pptCrop.innerHTML,/<svg/);
});

test('annotation editor keeps selection until explicitly added and safely preserves multiline comments',async()=>{
  const s=setup();await s.select(s.cells[0],s.cells[5]);
  await s.commentButton.fire('click');
  assert.equal(s.commentEditor.hidden,false);assert.equal(s.commentInput.focused,true);
  assert.equal(s.controller.entries().length,0);
  s.commentInput.value='  保留原始数据\n突出 <华东>，不要推断原因  ';
  await s.commentInput.fire('keydown',{key:'Enter',ctrlKey:true,preventDefault(){},stopPropagation(){}});
  const ref=s.controller.entries()[0];
  assert.equal(ref.comment,'保留原始数据\n突出 <华东>，不要推断原因');
  assert.equal(ref.label,'区域经营 · A2:B3');
  assert.match(s.containers.conversationReferences.innerHTML,/突出 &lt;华东&gt;/);
  assert.equal(s.containers.conversationReferences.innerHTML,s.containers.fullscreenReferences.innerHTML);
  const sent=s.controller.entries().slice();s.controller.clear();
  assert.match(s.controller.renderSent(sent),/保留原始数据/);
});

test('different annotations on the same selection remain separate while duplicate notes are deduplicated',async()=>{
  const s=setup();
  for(const comment of ['补充统计口径','保留数据，调整格式','补充统计口径']){
    await s.select(s.cells[0]);await s.commentButton.fire('click');s.commentInput.value=comment;await s.button.fire('click');
  }
  assert.equal(s.controller.entries().length,2);
  assert.deepEqual(Array.from(s.controller.entries(),ref=>ref.comment),['补充统计口径','保留数据，调整格式']);
});

test('canceling an annotation keeps the reference available and does not leak text into the next selection',async()=>{
  const s=setup();await s.select(s.cells[0]);await s.commentButton.fire('click');s.commentInput.value='取消的意见';
  await s.commentInput.fire('keydown',{key:'Escape',preventDefault(){},stopPropagation(){}});
  assert.equal(s.menu.hidden,false);assert.equal(s.commentEditor.hidden,true);assert.equal(s.commentInput.value,'');
  await s.button.fire('click');assert.equal(s.controller.entries()[0].comment,'');
  await s.select(s.cells[1]);assert.equal(s.commentInput.value,'');
});

test('fullscreen conversation can send an annotated selection without requiring duplicate input text',async()=>{
  const s=setup();await s.select(s.cells[0]);await s.commentButton.fire('click');s.commentInput.value='补充华东区域的跟进建议';await s.button.fire('click');
  let message;
  const input={value:'',dispatchEvent(){},focus(){}};
  const context={fullscreenChatInput:input,currentFileWorkspace:()=>({node:{name:'季度经营数据.xlsx'},chain:[]}),artifactSelection:s.controller,
    taskForArtifact:()=> 'review',activeConversationTask:'review',conversationPage:{hidden:false},toolFilePreviewBody:{scrollTop:0},
    beginConversationTurn:received=>{message=received;},Event:class Event{}};
  const source=fs.readFileSync('app.js','utf8');
  const code=source.slice(source.indexOf('  function sendFullscreenFileRequest()'),source.indexOf('  function modifyArtifact('));
  vm.runInNewContext(code+';sendFullscreenFileRequest();',context);
  assert.equal(message.text,'');assert.equal(message.references[0].comment,'补充华东区域的跟进建议');
  assert.equal(message.attachments.length,0);assert.equal(s.controller.entries().length,0);
});

test('an expanded HTML send opens the owning task in the background and keeps focus in the preview',()=>{
  const s = setup();
  const node = {name:'看板.html',preview:{kind:'html'}};
  const file = {node,chain:[node],previewMode:'artifact'};
  const note = {id:'html-note',kind:'html-region',comment:'放大标题'};
  const other = {id:'other-note',kind:'material'};
  s.controller.restoreDraft([note],'review');
  s.controller.restoreDraft([other],'other');
  const input = {value:'调整首页',dispatchEvent(){},focus(options){this.focused=true;this.preventedScroll=options?.preventScroll;}};
  const messages = [];
  const context = {
    fullscreenChatInput:input, currentFileWorkspace:()=>file, artifactSelection:s.controller,
    taskForArtifact:()=> 'review', activeConversationTask:'other', conversationPage:{hidden:true},
    setConversationOpen(open, task, options) {
      assert.equal(open,true);
      assert.equal(task,'review');
      assert.equal(options.keepFilePreview,true);
      context.activeConversationTask=task;
      context.conversationPage.hidden=false;
    },
    beginConversationTurn(message) {
      assert.equal(context.activeConversationTask,'review');
      assert.equal(context.conversationPage.hidden,false);
      messages.push(message);
    },
    CONVERSATION_TAB_ID:'conversation', activateWorkspace:()=>assert.fail('The preview tab must stay selected'),
    conversationPrompt:{focus:()=>assert.fail('The background chat must not take focus')},
    isChatAnnotation:ref=>ref.kind==='html-region', Event:class Event{}
  };
  const source = fs.readFileSync('app.js','utf8');
  const send = source.slice(source.indexOf('  function sendFullscreenFileRequest()'),source.indexOf('  function modifyArtifact('));
  vm.runInNewContext(send+';sendFullscreenFileRequest();',context);
  assert.equal(messages.length,1);
  assert.equal(messages[0].text,'调整首页');
  assert.equal(messages[0].references[0],note);
  assert.equal(s.controller.entries('review').length,0);
  assert.equal(s.controller.entries('other')[0],other);
  assert.equal(input.value,'');
  assert.equal(input.focused,true);
  assert.equal(input.preventedScroll,true);
});

test('compact Send delivers the selected reference once and keeps separate composer drafts',async()=>{
  const htmlTitle = new Element();
  const node = {name:'看板.html',preview:{kind:'html'}};
  htmlTitle.childNodes = [{nodeType:3,textContent:node.name,parentElement:htmlTitle}];
  htmlTitle.ownerDocument = {createRange:()=>({
    setStart(){},setEnd(){},getClientRects:()=>[htmlTitle.getBoundingClientRect()]
  })};
  const sent = [];
  const s = setup({htmlHeader:true,htmlTitle,onSend:ref=>sent.push(ref)});
  await s.select(s.cells[0]);
  await s.button.fire('click');
  const [draft] = s.controller.entries();
  s.setWorkspace({node,chain:[node]});
  async function selectTitle() {
    await htmlTitle.fire('click',{target:htmlTitle,clientX:105,clientY:110});
  }

  await s.htmlCrop.fire('click');
  await selectTitle();
  s.commentInput.value = '缩短文件名';
  await s.sendButton.fire('click');
  await s.sendButton.fire('click');
  assert.equal(sent.length,1);
  assert.equal(sent[0].text,node.name);
  assert.equal(sent[0].comment,'缩短文件名');
  assert.equal(s.menu.hidden,true);
  assert.equal(s.htmlCrop.attributes['aria-pressed'],'true');

  await selectTitle();
  await s.commentInput.fire('keydown',{key:'Enter',preventDefault(){},stopPropagation(){}});
  assert.equal(sent.length,2);
  assert.equal(sent[1].comment,'');
  assert.notEqual(sent[0].id,sent[1].id);
  assert.equal(s.controller.entries().length,1);
  assert.equal(s.controller.entries()[0],draft);
});
test('unsent editor markers stay blank and reopening a staged annotation reuses its number', async () => {
  const node = {name:'看板.html',preview:{kind:'html'}};
  const workspace = {id:'file',kind:'file',node,chain:[node]};
  const title = new Element(), marker = new Element();
  title.childNodes = [{nodeType:3,textContent:node.name,parentElement:title}];
  title.ownerDocument = {createRange:()=>({setStart(){},setEnd(){},getClientRects:()=>[title.getBoundingClientRect()]})};
  marker.hidden = true;
  marker.offsetWidth = 24;
  let savedPins;
  const context = vm.createContext({
    rightPanel:'tools', fullscreenConversationActive:false, activeWorkspace:workspace.id, openWorkspaces:[workspace],
    taskForArtifact:() => 'review', toolFilePreviewBody:new Element(), toolFilePreviewTitle:title,
    annotationMarkers:{update(host, entries) { savedPins = Array.from(entries, entry => entry.number); }},
  });
  const source = fs.readFileSync('app.js','utf8');
  const start = source.indexOf('  function updateAnnotationMarkers()');
  assert.notEqual(start,-1);
  vm.runInContext(source.slice(start, source.indexOf('\n  }',start) + 4), context);
  const s = setup({htmlHeader:true,htmlTitle:title,editorMarker:marker,
    onAnnotationEditorChange:context.updateAnnotationMarkers,
    onSend:ref => s.controller.restoreDraft([ref],ref.task),
  });
  s.menu.style.setProperty = (name, value) => { s.menu.style[name] = value; };
  s.setWorkspace(workspace);
  context.artifactSelection = s.controller;
  const pick = () => title.fire('click',{target:title,clientX:105,clientY:110});
  const cancel = () => s.commentInput.fire('keydown',{key:'Escape',preventDefault(){},stopPropagation(){}});
  function expectBlankMarker() {
    assert.equal(marker.hidden,false);
    assert.equal(marker.textContent,'');
  }
  await s.htmlCrop.fire('click');
  await pick();
  expectBlankMarker();
  assert.equal(s.controller.entries().length,0);
  await s.sendButton.fire('click');
  assert.deepEqual(savedPins,[1]);
  await pick();
  expectBlankMarker();
  await cancel();
  assert.equal(marker.hidden,true);
  assert.equal(s.controller.entries().length,1);
  await pick();
  expectBlankMarker();
  await s.sendButton.fire('click');
  assert.deepEqual(savedPins,[1,2]);
  assert.ok(await s.controller.reopenAnnotation(s.controller.entries()[0],{onSave:assert.fail,onDelete:assert.fail}));
  assert.equal(marker.hidden,false);
  assert.equal(marker.textContent,'1');
  assert.equal(marker.attributes['aria-label'],'第1条批注');
  assert.deepEqual(savedPins,[2]);
  await cancel();
  assert.equal(marker.hidden,true);
  assert.deepEqual(savedPins,[1,2]);
  await pick();
  expectBlankMarker();
});
test('the HTML annotation dialog follows a click on a wide title and fits inside the preview pane',async()=>{
  const title = new Element();
  const file = {name:'项目进展与结论汇总.html',preview:{kind:'html'}};
  const pane = {left:100,top:80,right:1000,bottom:650};
  let titleTop = 240;
  title.closest = selector => selector === '.wb-pane' ? {getBoundingClientRect:()=>pane} : null;
  title.getBoundingClientRect = () => ({left:140,top:titleTop,width:850,height:40,right:990,bottom:titleTop+40});
  title.childNodes = [{nodeType:3,textContent:file.name,parentElement:title}];
  title.ownerDocument = {createRange:()=>({
    setStart(){},setEnd(){},getClientRects:()=>[title.getBoundingClientRect()]
  })};
  const s = setup({htmlHeader:true,htmlTitle:title});
  s.menu.style.setProperty = (key,value) => { s.menu.style[key] = value; };
  s.setWorkspace({node:file,chain:[file]});
  await s.htmlCrop.fire('click');
  const clickAt = (x,y) => title.fire('click',{target:title,button:0,detail:1,pointerType:'mouse',clientX:x,clientY:y});

  await clickAt(570,256);
  assert.equal(s.menu.hidden,false);
  assert.equal(s.menu.style.left,'570px');
  assert.equal(s.menu.style.top,'264px');

  titleTop = 605;
  await clickAt(970,635);
  const rightGap = pane.right - (parseFloat(s.menu.style.left) + s.menu.offsetWidth);
  assert(rightGap >= 0 && rightGap <= 8, `dialog should reach the right edge within the pane gutter, got ${rightGap}px`);
  assert.equal(parseFloat(s.menu.style.top) + s.menu.offsetHeight,635-8);
});
test('fullscreen HTML annotations accumulate by pick, stay with the file owner and clear on send',async()=>{
  const htmlTitle = new Element();
  const file = {name:'看板.html',preview:{kind:'html'}};
  htmlTitle.childNodes = [{nodeType:3,textContent:file.name,parentElement:htmlTitle}];
  htmlTitle.ownerDocument = {createRange:()=>({
    setStart(){},setEnd(){},getClientRects:()=>[htmlTitle.getBoundingClientRect()]
  })};
  const s = setup({htmlHeader:true,htmlTitle,onSend:assert.fail,shouldStageWebAnnotation:()=>true,
    captureAnnotationAnchor(host, hit, point) {
      assert.equal(host, htmlTitle);
      assert.equal(hit.isTitle, true);
      return {x:point.clientX, y:point.clientY};
    }
  });
  s.setTask('other');
  s.setWorkspace({node:file,chain:[file]});
  const other = {id:'other-draft',kind:'material',label:'资料'};
  s.controller.restoreDraft([other]);
  await s.htmlCrop.fire('click');
  for (let i=0; i<2; i++) {
    await htmlTitle.fire('click',{target:htmlTitle,clientX:105+i,clientY:110});
    s.commentInput.value = '相同批注';
    await s.sendButton.fire('click');
    await s.sendButton.fire('click');
    assert.equal(s.htmlCrop.attributes['aria-pressed'],'true');
  }
  const refs = s.controller.entries('review');
  assert.equal(refs.length,2);
  assert.notEqual(refs[0].id,refs[1].id);
  assert.deepEqual(refs[0].markerAnchor,{x:105,y:110});
  assert.deepEqual(refs[1].markerAnchor,{x:106,y:110});
  assert.equal(refs[1].comment,'相同批注');
  assert.equal(s.controller.entries()[0],other);
  assert.match(s.containers.conversationReferences.innerHTML,/other-draft/);
  assert.doesNotMatch(s.containers.conversationReferences.innerHTML,/data-web-annotation/);
  assert.equal((s.containers.fullscreenReferences.innerHTML.match(/data-web-annotation/g)||[]).length,2);
  const remove = {dataset:{artifactReferenceRemove:refs[0].id}};
  s.containers.fullscreenReferences.contains = element => element === remove;
  await s.doc.fire('click',{target:{closest:selector=>selector==='[data-artifact-reference-remove]' ? remove : null}});
  assert.equal(s.controller.entries('review').length,1);
  s.controller.clear('review');
  assert.equal(s.containers.fullscreenReferences.hidden,true);
  assert.equal(s.controller.entries()[0],other);
  await s.doc.fire('click',{target:{closest:selector=>selector==='[data-artifact-reference]' ? {dataset:{artifactReference:refs[1].id}} : null}});
  assert.equal(s.located,refs[1]);
});
test('Apply stages one annotation for a batch of property changes and Cancel keeps the count', async () => {
  const panel = new Element();
  panel.style.setProperty = (name,value) => { panel.style[name] = value; };
  const apply = new Element({action:'apply'});
  const cancel = new Element({action:'cancel'});
  const center = new Element({prop:'textAlign',value:'center'});
  const bold = new Element({prop:'decoration',value:'bold'});
  const fixed = new Element({prop:'widthMode',value:'fixed'});
  for (const button of [apply,cancel,center,bold,fixed]) button.closest = () => button;
  const fields = ['paddingX','text'].map(prop => {
    const field = new Element({prop});
    field.type = prop === 'text' ? 'text' : 'number';
    field.matches = () => true;
    field.validity = {valid:true};
    field.setCustomValidity = error => { field.validity.valid = !error; };
    return field;
  });
  panel.querySelector = selector => selector === '[data-action="apply"]' ? apply : new Element();
  panel.querySelectorAll = selector => selector === 'button[data-prop]' ? [center,bold,fixed] : selector.startsWith('input[data-prop]') ? fields : [];
  panel.ownerDocument = {createElement:()=>({getContext:()=>null})};

  const file = {name:'看板.html',preview:{kind:'html'}};
  const title = new Element();
  title.localName = 'span';
  title.childNodes = [{nodeType:3,nodeValue:file.name,textContent:file.name,parentElement:title}];
  title.contains = target => target === title || target === title.childNodes[0];
  title.computedStyleMap = () => new Map([['width',title.style.width || 'auto']]);
  title.ownerDocument = {
    defaultView:{getComputedStyle:()=>({display:'block',width:'120px',paddingLeft:'2px',paddingRight:'9px',flexDirection:'row',fontWeight:'400',textAlign:'left',...title.style})},
    createRange:()=>({setStart(){},setEnd(){},getClientRects:()=>[title.getBoundingClientRect()]})
  };
  const s = setup({htmlHeader:true,htmlTitle:title,propertiesPanel:panel,onSend:assert.fail});
  s.setWorkspace({node:file,chain:[file]});
  const click = target => panel.fire('click',{target});
  async function openSelection() {
    await title.fire('click',{target:title,clientX:105,clientY:110});
    await s.menu.querySelector('[data-comment-expand]').fire('click');
    assert.equal(panel.hidden,false);
  }

  await s.htmlCrop.fire('click');
  await openSelection();
  assert.equal(apply.disabled,true);
  await click(center);
  await click(bold);
  assert.equal(s.controller.entries().length,0);
  await click(apply);
  await click(apply);
  assert.equal(title.style.textAlign,'center');
  assert.equal(title.style.fontWeight,'700');
  assert.equal(s.controller.entries().length,1);
  assert.equal(s.menu.hidden,true);

  await openSelection();
  await click(bold);
  await click(cancel);
  assert.equal(title.style.fontWeight,'700');
  assert.equal(s.controller.entries().length,1);
  await s.menu.querySelector('[data-comment-expand]').fire('click');
  await click(bold);
  await click(apply);
  assert.equal(title.style.fontWeight,'400');
  const refs = s.controller.entries();
  assert.equal(refs.length,2);
  assert.notEqual(refs[0].id,refs[1].id);
  assert.deepEqual(structuredClone(refs[0].propertyChanges),{
    fontWeight:{from:'400',to:'700'}, textAlign:{from:'left',to:'center'}
  });
  assert.deepEqual(structuredClone(refs[1].propertyChanges),{fontWeight:{from:'700',to:'400'}});
  assert.equal(refs[1].nodeName,'span');
  assert.deepEqual(structuredClone(refs[1].propertyEdits),[{property:'font-weight',from:'700',to:'400'}]);

  await openSelection();
  await click(fixed);
  fields[0].value = '12';
  await panel.fire('input',{target:fields[0]});
  fields[1].value = '门店看板';
  await panel.fire('input',{target:fields[1]});
  await click(apply);
  const changed = s.controller.entries()[2];
  assert.equal(changed.text,'门店看板');
  assert.deepEqual(structuredClone(changed.propertyEdits),[
    {property:'width',from:'auto',to:'120px'},
    {property:'padding-left',from:'2px',to:'12px'},
    {property:'padding-right',from:'9px',to:'12px'},
    {property:'textContent',from:'看板.html',to:'门店看板'}
  ]);

  // A rebuilt preview can have different computed styles when the original draft is reopened.
  const original = refs[0];
  original.comment = '初稿';
  title.style.textAlign = 'left';
  title.style.fontWeight = '400';
  const editOptions = {onSave(saved, update) {
    assert.equal(saved, original);
    Object.assign(saved,update);
    s.controller.renderDrafts();
  }, onDelete:assert.fail};
  assert(await s.controller.reopenAnnotation(original, editOptions));
  assert.equal(s.commentInput.value,'初稿');
  assert.equal(panel.hidden,false);
  assert.equal(bold.attributes['aria-pressed'],'true');
  assert.equal(apply.disabled,true);
  await click(bold);
  await click(cancel);
  assert.equal(original.propertyChanges.fontWeight.to,'700');
  assert.equal(title.style.textAlign,'left');
  assert(await s.controller.reopenAnnotation(original, editOptions));
  await click(bold);
  s.commentInput.value = '只保留居中';
  await click(apply);
  assert.equal(s.controller.entries().length,3);
  assert.equal(s.controller.entries()[0],original);
  assert.equal(original.comment,'只保留居中');
  assert.deepEqual(structuredClone(original.propertyEdits),[{property:'text-align',from:'left',to:'center'}]);
  assert.deepEqual(structuredClone(original.propertyChanges),{textAlign:{from:'left',to:'center'}});
  assert.equal(title.style.textAlign,'center');
});

test('reopening a region restores its marked PNG and scroll only after decode, and cancels stale edits',async()=>{
  const s = setup({annotation:true});
  const host = new Element(), crop = new Element({referenceCrop:'批注'}), box = new Element();
  Object.assign(host,{clientLeft:0,clientTop:0,clientWidth:120,clientHeight:32,scrollTop:400});
  host.querySelector = selector => selector === '.reference-crop-box' ? box : null;
  host.scrollTo = ({top}) => { host.scrollTop = top; };
  let resolveDecode;
  s.context.Image = class {
    width = 96;
    height = 24;
    decode() { return new Promise(resolve => { resolveDecode=resolve; }); }
  };
  const original = {id:'region',kind:'site-region',label:'标注区域',image:'data:image/png;base64,previous',
    comment:'改背景',box:{x:0.1,y:0.2,w:0.4,h:0.5},annotationScreenshot:true,scrollY:25,drawingTool:'pen',drawingColor:'#0285ff'};
  let saves=0,deletes=0;
  const edit = () => s.controller.reopenAnnotation(original,{
    siteContext:{host,button:crop},
    onSave(ref,update){ assert.equal(ref,original); Object.assign(ref,update); saves++; },
    onDelete(ref){ assert.equal(ref,original); deletes++; }
  });
  let opened = edit();
  assert.equal(host.scrollTop,400);
  resolveDecode();
  assert(await opened);
  await s.doc.fire('scroll',{target:host});
  assert.equal(host.scrollTop,25);
  assert.equal(s.menu.hidden,false);
  assert.equal(s.commentInput.value,'改背景');
  assert.equal(s.annotationCanvas.dataset.drawingTool,'pen');
  assert.equal(s.palette.hidden,false);
  assert.equal(s.annotationButtons.find(button => button.dataset.annotationTool === 'pen').attributes['aria-expanded'],'true');
  assert.deepEqual(s.swatches.filter(button => button.attributes['aria-pressed'] === 'true').map(button => button.dataset.annotationColor), ['#0285ff']);
  assert.equal(s.annotationCalls.find(([name])=>name==='drawImage')[1].src,original.image);
  s.commentInput.value='保留之前的标记';
  await s.annotationCanvas.fire('pointerdown',{button:0,pointerId:1,clientX:120,clientY:110,preventDefault(){}});
  await s.annotationCanvas.fire('pointermove',{pointerId:1,clientX:180,clientY:140});
  await s.annotationCanvas.fire('pointerup',{pointerId:1});
  assert.equal(original.image,'data:image/png;base64,previous');
  await s.sendButton.fire('click');
  assert.equal(saves,1);
  assert.equal(original.comment,'保留之前的标记');
  assert.equal(original.image,'data:image/png;base64,annotated');
  opened=edit();
  resolveDecode();
  assert(await opened);
  await s.menu.querySelector('[data-comment-delete]').fire('click');
  assert.equal(deletes,1);
  assert.equal(saves,1);
  host.scrollTop=400;
  opened=edit();
  s.controller.cancelSite(host);
  resolveDecode();
  assert.equal(await opened,false);
  assert.equal(host.scrollTop,400);
  assert.equal(s.menu.hidden,true);
});

test('a text annotation references only the clicked visual fragment of a wrapped text node',async()=>{
  const title = new Element();
  title.localName = 'span';
  const text = '  first 😀second third  ';
  const lines = ['  first ', '😀second ', 'third  '];
  const file = {name:text,preview:{kind:'html'}};
  title.childNodes = [{nodeType:3,textContent:text,parentElement:title}];
  title.getBoundingClientRect = () => ({left:100,top:100,width:120,height:60});
  title.ownerDocument = {createRange() {
    let start = 0, end = text.length;
    return {
      setStart(node, value) {start=value;},
      setEnd(node, value) {end=value;},
      getClientRects() {
        let offset = 0;
        return lines.flatMap((line,index) => {
          const first = Math.max(start,offset), last = Math.min(end,offset+line.length);
          const left = 100 + 8 * (first-offset);
          offset += line.length;
          return first < last ? [{left,top:100+index*20,width:8*(last-first),height:20}] : [];
        });
      },
    };
  }};
  const sent = [];
  const s = setup({htmlHeader:true,htmlTitle:title,onSend:ref=>sent.push(ref)});
  s.setWorkspace({node:file,chain:[file]});
  await s.htmlCrop.fire('click');
  for (const [index, expected] of ['first','😀second','third'].entries()) {
    await title.fire('click',{target:title,clientX:125,clientY:110+index*20});
    await s.sendButton.fire('click');
    assert.equal(sent[index].text,expected);
    assert.equal(sent[index].nodeName,'span');
  }
});
function createSiteDraft(item, locateReference) {
  const prompt = new Element();
  prompt.value = '主页草稿';
  prompt.placeholder = '描述你的需求';
  prompt.setAttribute('aria-label','输入任务');
  prompt.getAttribute = key => prompt.attributes[key] ?? null;
  const card = new Element();
  const controls = {};
  const tags = {prepend:label=>controls.label=label};
  prompt.parentElement = {
    before:thumbnail=>controls.thumbnail=thumbnail,
    after:list=>controls.references=list,
    closest:()=>card,
    querySelector:()=>tags
  };
  const chat = {querySelector:()=>({before:list=>controls.fullscreenReferences=list})};
  const context = {document:{createElement:()=>new Element()}};
  vm.runInNewContext(fs.readFileSync('nocode-composer.js','utf8'),context);
  const composer = context.CatPawNoCodeComposer.create({
    prompt, fullscreenInput:{closest:()=>chat}, locateReference, renderReference:ref=>ref.comment, syncTags(){}, refresh(){}
  });
  composer.open(item);
  return {composer, prompt, card, controls};
}
test('the home site composer restores the home draft and keeps text and annotations with each site', async () => {
  const first = {id:'site-1',name:'网站',thumbnail:'first.png'};
  const second = {id:'site-2',name:'网站',thumbnail:'second.png'};
  const located = [];
  const {composer, prompt, card, controls} = createSiteDraft(first,(site,ref)=>located.push({site,ref}));
  const firstRef = {id:'selection-1',kind:'site-region',comment:'调整标题'};
  const secondRef = {id:'selection-2',kind:'site-region',comment:'调整导航'};

  assert(card.classes.has('nocode-composer-active'));
  assert.equal(controls.thumbnail.src,first.thumbnail);
  assert.match(controls.label.innerHTML,/编辑网站/);
  assert.equal(prompt.placeholder,'输入更改的内容');
  assert.equal(prompt.value,'');
  prompt.value = '修改第一版';
  composer.addReference(firstRef);
  composer.open(second);
  assert.equal(controls.thumbnail.src,second.thumbnail);
  assert.equal(prompt.value,'');
  assert.equal(composer.references.length,0);
  prompt.value = '修改第二版';
  composer.addReference(secondRef);

  composer.close();
  assert.equal(card.classes.has('nocode-composer-active'),false);
  assert.equal(prompt.value,'主页草稿');
  assert.equal(prompt.placeholder,'描述你的需求');
  assert.equal(prompt.getAttribute('aria-label'),'输入任务');
  composer.open(first);
  assert.equal(prompt.value,'修改第一版');
  assert.deepEqual(Array.from(composer.references),[firstRef]);
  for (const list of [controls.references,controls.fullscreenReferences]) {
    assert.equal(list.innerHTML,firstRef.comment);
    const button = new Element({artifactReference:firstRef.id});
    await list.fire('click',{target:{closest:()=>button},stopPropagation(){}});
  }
  assert.deepEqual(located,[{site:first,ref:firstRef},{site:first,ref:firstRef}]);
  composer.clearReferences();
  composer.open(second);
  assert.equal(prompt.value,'修改第二版');
  assert.deepEqual(Array.from(composer.references),[secondRef]);
  composer.open(first);
  assert.equal(composer.references.length,0);
});
for (const surface of ['HTML preview', 'NoCode preview', 'NoCode fullscreen draft']) {
  test(`${surface} supports consecutive region annotations until the toolbar exits the mode`, async () => {
    const website = surface !== 'HTML preview';
    const crop = new Element({referenceCrop:'批注'});
    const sent = [];
    const site = {id:'site-0',name:'测试网站'};
    const siteComposer = surface === 'NoCode fullscreen draft' && createSiteDraft(site).composer;
    const onSend = ref => siteComposer ? siteComposer.addReference(ref) : sent.push(ref);
    const s = setup({htmlHeader:true, annotation:true, onSend:website ? assert.fail : onSend,
      captureAnnotationAnchor(targetHost, hit, point) {
        assert.equal(targetHost,host);
        assert.equal(hit,null);
        return {x:point.clientX,y:point.clientY};
      }
    });
    await s.select(s.cells[0]);
    await s.button.fire('click');
    const [draft] = s.controller.entries();
    const node = {name:'看板.html',preview:{kind:'html'}};
    s.setWorkspace({node,chain:[node]});

    const host = new Element(), box = new Element();
    Object.assign(host,{clientLeft:0,clientTop:0,clientWidth:120,clientHeight:32});
    const clone = {style:{backgroundImage:'',setProperty(){}},querySelectorAll:()=>[],setAttribute(){}};
    const page = {scrollWidth:120,scrollHeight:300,cloneNode:()=>clone,querySelectorAll:()=>[]};
    let restored, svg;
    const frame = {addEventListener(){},contentDocument:{documentElement:page},
      contentWindow:{scrollX:0,scrollY:80,scrollTo:(...args)=>{restored=args;}}};
    host.querySelector = selector => selector.endsWith('iframe') ? frame : box;
    s.root.querySelector = selector => selector === '.reference-html' ? host : null;
    s.context.getComputedStyle = () => [];
    s.context.XMLSerializer = class {serializeToString(){return '<html><body>看板</body></html>';}};
    s.context.Image = class {set src(value){svg=decodeURIComponent(value);} async decode(){}};
    s.doc.createElement = () => ({getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/png;base64,original'});
    const target = {closest:selector=>selector === '.reference-html' ? host : null};
    host.contains = el => el === target;
    const eventSource = website ? s.doc : s.root;
    const toggleMode = () => website ? s.controller.toggleSite({host,button:crop,onSend}) : s.htmlCrop.fire('click');
    const toolbarButton = website ? crop : s.htmlCrop;
    async function drawRegion(left) {
      s.annotationCanvas.getBoundingClientRect = () => ({left,top:104,width:60,height:20,right:left+60,bottom:124});
      await eventSource.fire('pointerdown',{button:0,target,clientX:left,clientY:104,preventDefault(){}});
      await s.doc.fire('pointermove',{clientX:left+60,clientY:124});
      await s.doc.fire('pointerup',{target,pointerType:'mouse',clientX:left+58,clientY:123});
    }
    await toggleMode();
    await drawRegion(110);

    const pressedTools = () => s.annotationButtons.filter(tool => tool.attributes['aria-pressed'] === 'true');
    assert(s.annotationButtons.every(tool => tool.attributes['aria-pressed'] === 'false'));
    assert.match(svg,/y="-80"/);
    assert.equal(s.menu.style.left,'168px');
    assert.equal(s.menu.style.top,'131px');
    assert.equal(s.annotationCanvas.parent,host);
    assert.equal(s.annotationPanel.hidden,false);
    assert.equal(s.commentEditor.hidden,false);
    assert.equal(s.commentInput.rows,1);
    assert.equal(s.commentInput.focused,true);
    assert.notEqual(s.button.parentElement,s.commentEditor);
    assert(s.menu.classes.has('artifact-web-comment'));
    assert(s.menu.classes.has('artifact-annotation-inline'));
    s.commentInput.value = '突出优先处理项';
    for (const tool of s.annotationButtons) {
      await s.annotationPanel.fire('click',{target:tool});
      assert.deepEqual(pressedTools(),[tool]);
      await s.annotationCanvas.fire('pointerdown',{button:0,pointerId:1,clientX:120,clientY:110,preventDefault(){}});
      await s.annotationCanvas.fire('pointermove',{pointerId:1,clientX:180,clientY:140});
      await s.annotationCanvas.fire('pointerup',{pointerId:1});
    }
    assert(s.annotationCalls.some(([method])=>method === 'strokeRect'));
    if (website) await s.sendButton.fire('click');
    else await s.commentInput.fire('keydown',{key:'Enter',preventDefault(){},stopPropagation(){}});
    await s.sendButton.fire('click');

    const records = () => siteComposer ? siteComposer.references : sent;
    assert.equal(records().length,1);
    const [ref] = records();
    assert.equal(ref.kind,website ? 'site-region' : 'html-region');
    assert.equal(ref.image,'data:image/png;base64,annotated');
    assert.equal(ref.comment,'突出优先处理项');
    assert.deepEqual(ref.markerAnchor,{x:110,y:104});
    assert.equal(ref.scrollY,80);
    assert.equal(s.controller.entries().length,1);
    assert.equal(s.controller.entries()[0],draft);
    assert.equal(s.menu.hidden,true);
    assert.equal(toolbarButton.attributes['aria-pressed'],'true');

    await drawRegion(125);
    s.commentInput.value = '舍弃这条批注';
    await s.commentInput.fire('keydown',{key:'Escape',preventDefault(){},stopPropagation(){}});
    assert.equal(s.menu.hidden,true);
    assert.equal(records().length,1);
    assert.equal(toolbarButton.attributes['aria-pressed'],'true');

    await drawRegion(130);
    assert.equal(pressedTools().length,0);
    await s.annotationCanvas.fire('pointerdown',{button:0,pointerId:2,clientX:135,clientY:110,preventDefault(){}});
    await s.annotationCanvas.fire('pointermove',{pointerId:2,clientX:178,clientY:118});
    await s.annotationCanvas.fire('pointerup',{pointerId:2});
    assert.equal(s.commentInput.value,'');
    s.commentInput.value = '另一处也需要修改';
    await s.sendButton.fire('click');
    assert.equal(records().length,2);
    const second = records()[1];
    assert.notEqual(ref.id,second.id);
    assert.notDeepEqual(ref.box,second.box);
    assert.deepEqual(second.markerAnchor,{x:130,y:104});
    assert.equal(second.image,'data:image/png;base64,original');
    assert.equal(second.comment,'另一处也需要修改');
    assert.equal(ref.comment,'突出优先处理项');
    assert.equal(toolbarButton.attributes['aria-pressed'],'true');
    await toggleMode();
    assert.equal(toolbarButton.attributes['aria-pressed'],'false');
    await drawRegion(120);
    assert.equal(s.menu.hidden,true);
    assert.equal(records().length,2);
    if (website) s.controller.locateSite(host,ref);
    else {
      await s.doc.fire('click',{target:{closest:selector=>selector === '[data-artifact-reference]' ? {dataset:{artifactReference:ref.id}} : null}});
      assert.equal(s.located,ref);
    }
    assert.deepEqual(restored,[0,80]);
    assert.equal(box.hidden,false);
  });
}
