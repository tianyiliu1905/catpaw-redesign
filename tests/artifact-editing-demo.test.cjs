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
function setup({pptHeader=false,wordHeader=false,htmlHeader=false,annotation=false,htmlTitle,propertiesPanel,onSend,shouldStageWebAnnotation,captureAnnotationAnchor}={}) {
  const root=new Element(),doc=new Element(),label=new Element(),button=new Element();
  const selectionToolbar = new Element();
  selectionToolbar.append(button);
  const pptCrop=new Element(),wordCrop=new Element(),htmlCrop=new Element({referenceCrop:'批注'}),pptActions=[];
  const commentButton=new Element(),commentInput=new Element(),commentEditor=new Element(),commentCancel=new Element();
  const annotationPanel=annotation?new Element():null,annotationCanvas=annotation?new Element():null;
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
  const propertyControls = {'.artifact-properties':propertiesPanel,'[data-comment-expand]':expandButton};
  menu.querySelector=selector=>({'button':button,'[data-selection-add]':button,'[data-selection-send]':sendButton,'[data-selection-comment]':commentButton,'textarea':commentInput,'.artifact-comment-editor':commentEditor,'[data-comment-cancel]':commentCancel,'.artifact-selection-label':label,'.artifact-annotation':annotationPanel,'.artifact-annotation-canvas':annotationCanvas}[selector]||propertyControls[selector]||null);
  menu.contains=el=>[menu,button,commentButton,commentInput,commentEditor,commentCancel].includes(el);
  doc.createElement=()=>menu;doc.body={append(){}};doc.getElementById=id=>containers[id];
  let activeTask='review';let workspace;let focused=0;let located;
  const window=new Element();window.getSelection=()=>null;
  const context={window,document:doc,innerWidth:1200,innerHeight:800,requestAnimationFrame:cb=>cb()};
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
  const controller=api.create({root,htmlTitle,onSend,shouldStageWebAnnotation,captureAnnotationAnchor,htmlCropButton:htmlHeader?htmlCrop:undefined,pptCropButton:pptHeader?pptCrop:undefined,wordCropButton:wordHeader?wordCrop:undefined,getWorkspace:()=>workspace,getTask:()=>activeTask,taskForArtifact:()=> 'review',ensureTask:task=>{activeTask=task;},focusComposer:()=>focused++,renderWorkspace(){},openReference:ref=>{located=ref;},feedback(){}});
  const annotationButtons = Array.from(menu.innerHTML.matchAll(/<button\b[^>]*\bdata-annotation-tool="([^"]+)"/g),
    ([,annotationTool]) => new Element({annotationTool}));
  if (annotationPanel) annotationPanel.querySelectorAll=()=>annotationButtons;
  const select=async(start,end=start)=>{
    await root.fire('pointerdown',{button:0,target:start,preventDefault(){}});
    doc.elementFromPoint=()=>end;
    await doc.fire('pointermove',{clientX:120,clientY:120});
    await doc.fire('pointerup',{target:end});
  };
  return {context,htmlCrop,api,controller,cells,select,button,sendButton,commentButton,commentInput,commentEditor,commentCancel,menu,root,doc,window,containers,address,value,pptCrop,wordCrop,pptActions,annotationPanel,annotationCanvas,annotationButtons,annotationCalls,setWorkspace:item=>workspace=item,get focused(){return focused;},setTask:task=>activeTask=task,get located(){return located;}};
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

test('PPT screenshot annotations are exported into the conversation reference',async()=>{
  const s=setup({annotation:true}),node=s.api.files()[0],crop=new Element(),slide=new Element(),box=new Element();
  const item={node,chain:[{id:'default'},node],referenceSlide:0};s.setWorkspace(item);
  const snapshot={getContext:()=>({drawImage(){}}),toDataURL:()=> 'data:image/png;base64,cropped'};
  s.doc.createElement=()=>snapshot;
  s.root.querySelector=selector=>selector==='.reference-slide img'?{decode:async()=>{}}:selector==='.reference-crop-box'?box:selector==='[data-reference-crop]'?crop:slide;
  await s.root.fire('click',{target:{closest:selector=>selector==='[data-reference-crop]'?crop:null}});
  const slideTarget={closest:selector=>selector==='.reference-slide'?slide:null};
  await s.root.fire('pointerdown',{button:0,target:slideTarget,clientX:110,clientY:104,preventDefault(){}});
  await s.doc.fire('pointermove',{clientX:170,clientY:124});
  await s.doc.fire('pointerup',{target:slideTarget});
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
    await s.htmlCrop.fire('click');
    await htmlTitle.fire('click',{target:htmlTitle,clientX:105,clientY:110});
  }

  await selectTitle();
  s.commentInput.value = '缩短文件名';
  await s.sendButton.fire('click');
  await s.sendButton.fire('click');
  assert.equal(sent.length,1);
  assert.equal(sent[0].text,node.name);
  assert.equal(sent[0].comment,'缩短文件名');
  assert.equal(s.menu.hidden,true);

  await selectTitle();
  await s.commentInput.fire('keydown',{key:'Enter',preventDefault(){},stopPropagation(){}});
  assert.equal(sent.length,2);
  assert.equal(sent[1].comment,'');
  assert.equal(s.controller.entries().length,1);
  assert.equal(s.controller.entries()[0],draft);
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
  for (let i=0; i<2; i++) {
    await s.htmlCrop.fire('click');
    await htmlTitle.fire('click',{target:htmlTitle,clientX:105+i,clientY:110});
    s.commentInput.value = '相同批注';
    await s.sendButton.fire('click');
    await s.sendButton.fire('click');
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
  for (const button of [apply,cancel,center,bold]) button.closest = () => button;
  panel.querySelector = selector => selector === '[data-action="apply"]' ? apply : new Element();
  panel.querySelectorAll = selector => selector === 'button[data-prop]' ? [center,bold] : [];
  panel.ownerDocument = {createElement:()=>({getContext:()=>null})};

  const file = {name:'看板.html',preview:{kind:'html'}};
  const title = new Element();
  title.childNodes = [{nodeType:3,nodeValue:file.name,textContent:file.name,parentElement:title}];
  title.ownerDocument = {
    defaultView:{getComputedStyle:()=>({display:'block',flexDirection:'row',fontWeight:'400',textAlign:'left',...title.style})},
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
});

test('a text annotation references only the clicked visual fragment of a wrapped text node',async()=>{
  const title = new Element();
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
  for (const [index, expected] of ['first','😀second','third'].entries()) {
    await s.htmlCrop.fire('click');
    await title.fire('click',{target:title,clientX:125,clientY:110+index*20});
    await s.sendButton.fire('click');
    assert.equal(sent[index].text,expected);
  }
});
for (const surface of ['HTML', 'website']) {
  test(`${surface} drawn-region Send delivers the annotated image and note and preserves existing drafts`, async () => {
    const website = surface === 'website';
    const crop = new Element({referenceCrop:'批注'});
    const sent = [];
    const onSend = ref => sent.push(ref);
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
    if (website) s.controller.toggleSite({host,button:crop,onSend,onAdd:assert.fail});
    else await s.htmlCrop.fire('click');
    const eventSource = website ? s.doc : s.root;
    await eventSource.fire('pointerdown',{button:0,target,clientX:110,clientY:104,preventDefault(){}});
    await s.doc.fire('pointermove',{clientX:170,clientY:124});
    await s.doc.fire('pointerup',{target});

    assert.match(svg,/y="-80"/);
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
      await s.annotationPanel.fire('click',{target:{closest:()=>tool}});
      await s.annotationCanvas.fire('pointerdown',{button:0,pointerId:1,clientX:120,clientY:110,preventDefault(){}});
      await s.annotationCanvas.fire('pointermove',{pointerId:1,clientX:180,clientY:140});
      await s.annotationCanvas.fire('pointerup',{pointerId:1});
    }
    assert(s.annotationCalls.some(([method])=>method === 'strokeRect'));
    if (website) await s.sendButton.fire('click');
    else await s.commentInput.fire('keydown',{key:'Enter',preventDefault(){},stopPropagation(){}});
    await s.sendButton.fire('click');

    assert.equal(sent.length,1);
    const [ref] = sent;
    assert.equal(ref.kind,website ? 'site-region' : 'html-region');
    assert.equal(ref.image,'data:image/png;base64,annotated');
    assert.equal(ref.comment,'突出优先处理项');
    assert.deepEqual(ref.markerAnchor,{x:110,y:104});
    assert.equal(ref.scrollY,80);
    assert.equal(s.controller.entries().length,1);
    assert.equal(s.controller.entries()[0],draft);
    assert.equal(s.menu.hidden,true);
    assert.equal((website ? crop : s.htmlCrop).attributes['aria-pressed'],'false');
    if (website) s.controller.locateSite(host,ref);
    else {
      await s.doc.fire('click',{target:{closest:selector=>selector === '[data-artifact-reference]' ? {dataset:{artifactReference:ref.id}} : null}});
      assert.equal(s.located,ref);
    }
    assert.deepEqual(restored,[0,80]);
    assert.equal(box.hidden,false);
  });
}
