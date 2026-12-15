const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {createMessageStore, canSend, editPayload} = require('../conversation-message-edit.js');

test('editing preserves attachment, citation and capability context without mutating the original message', () => {
  const store = createMessageStore();
  const file = {node:{name:'参考.xlsx'},localFile:{name:'参考.xlsx'}};
  const reference = {id:'selection-1',kind:'word',fileName:'报告.docx',label:'第 2 段',text:'引用原文'};
  const input = {text:'旧要求 知识库:经营 skill:分析 MCP:资料',rawText:'旧要求',attachments:[file],references:[reference],knowledge:['经营'],knowledgeMode:'selected',skills:['分析'],connectors:['资料'],isGoal:false};
  const id = store.register(input);
  input.attachments.length = 0;
  input.references.length = 0;
  const original = store.get(id);
  const edited = editPayload(original, '新要求\n保留换行');
  assert.equal(edited.text, '新要求\n保留换行 知识库:经营 skill:分析 MCP:资料');
  assert.equal(edited.rawText, '新要求\n保留换行');
  assert.equal(edited.attachments[0], file);
  assert.equal(edited.references[0], reference);
  assert.equal(edited.knowledgeMode, 'selected');
  edited.attachments.length = 0;
  edited.references.length = 0;
  assert.equal(original.rawText, '旧要求');
  assert.equal(original.attachments.length, 1);
  assert.equal(original.references.length, 1);
});

test('unchanged and empty plain text cannot erase history; retained material allows clearing text', () => {
  const plain = {rawText:'原消息',attachments:[],references:[]};
  assert.equal(canSend(plain, '原消息'), false);
  assert.equal(canSend(plain, ' \n '), false);
  assert.equal(canSend(plain, '新消息'), true);
  assert.equal(canSend({...plain, attachments:[{node:{name:'数据.xlsx'}}]}, ''), true);
  assert.equal(canSend({...plain, references:[{id:'r1'}]}, ''), true);
  assert.equal(canSend({...plain, rawText:'',references:[{id:'r1'}]}, ''), false);
});

test('raw multiline text is normalized for textarea round trips, not parsed as HTML', () => {
  const store = createMessageStore();
  const id = store.register({text:'<img onerror=alert(1)>\r\n第二行',attachments:[]});
  const original = store.get(id);
  assert.equal(original.rawText,'<img onerror=alert(1)>\n第二行');
  assert.equal(canSend(original, original.rawText),false);
  assert.equal(editPayload(original,'<script>example</script>').rawText,'<script>example</script>');
});

function historyHarness() {
  const source = fs.readFileSync('app.js','utf8');
  const start = source.indexOf('  function sendEditedHistoryMessage(');
  const end = source.indexOf('\n  messageEditor =', start);
  const store = createMessageStore();
  const task = {dataset:{}};
  const files = [{name:'原产物.xlsx',preview:{sheets:[{rows:[['原值']]}]}}];
  const calls = [], cache = new Map(), goals = new Map();
  let blocked = false;
  const thread = {
    nodes:[],
    get innerHTML(){return this.nodes.map(n=>`${n.kind}:${n.text}`).join('|');},
    querySelectorAll(selector){return selector === '.user-message' ? this.nodes.filter(n=>n.kind==='user') : [];},
    insertAdjacentHTML(position,html){assert.equal(position,'beforeend');this.nodes.push(node('assistant',html));},
  };
  function node(kind,text,id) {
    const n = {kind,text,dataset:id?{messageId:id}:{},
      get nextElementSibling(){return thread.nodes[thread.nodes.indexOf(n)+1]||null;},
      get nextSibling(){return this.nextElementSibling;},
      get previousElementSibling(){return thread.nodes[thread.nodes.indexOf(n)-1]||null;},
      querySelectorAll(){return [];},
      querySelector(){return {focus(){calls.push('focus');}};},
      getBoundingClientRect(){return {top:100};},
      remove(){thread.nodes.splice(thread.nodes.indexOf(n),1);},
      insertAdjacentHTML(position,payload){
        assert.equal(position,'beforebegin');
        thread.nodes.splice(thread.nodes.indexOf(n),0,node('user',payload.rawText,payload.id));
      },
    };
    return n;
  }
  function user(text, extra={}) {
    const payload={text,rawText:text,attachments:[],references:[],...extra};
    return node('user',text,store.register(payload));
  }
  const first=user('保留的第一轮');
  const target=user('待编辑的第二轮',{attachments:[{node:files[0]}],references:[{id:'r1'}]});
  const later=user('应移除的第三轮',{isGoal:true});
  thread.nodes=[first,node('assistant','第一轮回复'),target,node('assistant','第二轮旧回复'),later,node('assistant','第三轮旧回复')];
  const ctx={
    activeConversationTask:task,historyEditRestriction:()=>blocked?'等待完成':'',messageStore:store,conversationThread:thread,
    isChatAnnotation:()=>false,
    renderUserMessage(text,attachments,isGoal,references,context){return {...context,id:store.register({...context,text,attachments,references,isGoal})};},
    renderMessageMeta:()=>'',conversationGoals:goals,conversationExamples:new Map([[task,{goal:'原始目标',files}]]),conversationThreads:cache,
    syncBackgroundAgentDemo:()=>calls.push('background-inactive'),browserQueues:new Map(),queueDemo:{activate:()=>calls.push('queue-inactive')},
    recoveryDemos:new Map(),browserControlDemo:{activate:()=>calls.push('browser-inactive')},renderConversationTurnNav:()=>calls.push('nav'),syncStageDemoControls:()=>calls.push('controls'),summaryPopover:{hidden:true},
    conversationScroll:{scrollTop:0},showConversationFeedback:message=>calls.push(message),versionPreviewActive:true,
  };
  vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
  return {ctx,task,thread,store,first,target,later,files,cache,goals,calls,setBlocked:value=>blocked=value};
}

test('sending an edit replaces the selected turn, retains the prefix, deletes later records and caches the new history', () => {
  const h=historyHarness();
  const fileSnapshot=JSON.stringify(h.files);
  const oldTargetId=h.target.dataset.messageId,laterId=h.later.dataset.messageId;
  const payload=editPayload(h.store.get(oldTargetId),'改后的第二轮');
  assert.equal(h.ctx.sendEditedHistoryMessage(h.target,payload),true);
  assert.equal(h.thread.nodes[0],h.first);
  assert.equal(h.thread.nodes[1].text,'第一轮回复');
  assert.equal(h.thread.nodes.length,4);
  assert.equal(h.thread.nodes[2].text,'改后的第二轮');
  assert.match(h.thread.nodes[3].text,/当前为交互演示/);
  assert.doesNotMatch(h.thread.innerHTML,/第二轮旧回复|应移除的第三轮|第三轮旧回复/);
  assert.equal(h.store.get(oldTargetId),undefined);
  assert.equal(h.store.get(laterId),undefined);
  assert.equal(h.store.get(h.thread.nodes[2].dataset.messageId).attachments[0].node,h.files[0]);
  assert.equal(h.cache.get(h.task),h.thread.innerHTML,'task-switch snapshot must contain the truncated history');
  assert.equal(h.task.dataset.messageHistoryEdited,'true');
  assert.equal(h.goals.get(h.task),'原始目标','a removed later goal must not remain active');
  assert.equal(JSON.stringify(h.files),fileSnapshot,'artifact content and versions are unchanged');
});

test('a task that becomes busy before Send cannot lose any history', () => {
  const h=historyHarness();
  const before=h.thread.innerHTML;
  h.setBlocked(true);
  assert.equal(h.ctx.sendEditedHistoryMessage(h.target,editPayload(h.store.get(h.target.dataset.messageId),'新内容')),false);
  assert.equal(h.thread.innerHTML,before);
  assert.equal(h.task.dataset.messageHistoryEdited,undefined);
  assert.equal(h.cache.size,0);
});

test('a second edit uses the new message record and still preserves earlier history', () => {
  const h=historyHarness();
  h.ctx.sendEditedHistoryMessage(h.target,editPayload(h.store.get(h.target.dataset.messageId),'第二轮修改一次'));
  const replacement=h.thread.nodes[2];
  h.ctx.sendEditedHistoryMessage(replacement,editPayload(h.store.get(replacement.dataset.messageId),'第二轮修改两次'));
  assert.equal(h.thread.nodes.length,4);
  assert.equal(h.thread.nodes[0],h.first);
  assert.equal(h.thread.nodes[2].text,'第二轮修改两次');
  assert.doesNotMatch(h.cache.get(h.task),/第二轮修改一次/);
});

function controllerHarness() {
  const {createController}=require('../conversation-message-edit.js');
  const handlers={},documentHandlers={},calls=[];
  let blocked='',form;
  const classes=()=>({contains:()=>false,add(){},remove(){},toggle(){}});
  const control=()=>({listeners:{},classList:classes(),style:{},dataset:{},scrollHeight:70,clientHeight:70,value:'',
    addEventListener(type,fn){this.listeners[type]=fn;},focus(){calls.push('focus');},setSelectionRange(){},
  });
  const input=control(),send=control(),cancelButton=control();
  const bubble={classList:classes()};
  const body={querySelector:()=>bubble,insertBefore(){}};
  const node={dataset:{messageId:'message-1'},classList:classes(),querySelector:()=>body,getBoundingClientRect:()=>({top:100})};
  const attributes={};
  const trigger={dataset:{},hidden:false,isConnected:true,title:'',
    getAttribute:name=>attributes[name]??null,setAttribute(name,value){attributes[name]=value;},removeAttribute(name){delete attributes[name];},
    closest:()=>node,focus(){calls.push('trigger-focus');}};
  const thread={ownerDocument:{addEventListener(type,fn,capture){assert.equal(capture,true);documentHandlers[type]=fn;},defaultView:{getComputedStyle:()=>({lineHeight:'22px',paddingTop:'2px',paddingBottom:'2px'})},
    createElement(){form={className:'',listeners:{},setAttribute(){},innerHTML:'',
      querySelector:selector=>selector==='textarea'?input:selector==='[data-edit-send]'?send:cancelButton,
      contains:target=>target===form || [input,send,cancelButton].includes(target),
      addEventListener(type,fn){this.listeners[type]=fn;},remove(){calls.push('remove-form');}};return form;},
  },contains:()=>true,querySelectorAll:()=>[trigger],addEventListener:(type,fn)=>handlers[type]=fn};
  const original={rawText:'原内容',text:'原内容',attachments:[],references:[]};
  const controller=createController({thread,scroll:{scrollTop:0},readMessage:()=>original,getRestriction:()=>blocked,
    onFeedback:message=>calls.push(message),onSend:(node,payload)=>{calls.push(payload.rawText);return true;}});
  return {controller,input,send,cancelButton,trigger,calls,get form(){return form;},setBlocked:value=>blocked=value,
    open(){handlers.click({target:{closest:()=>trigger}});},
    type(value){input.value=value;input.listeners.input();},
    interact(type,target={}){
      const result={prevented:false,stopped:false};
      documentHandlers[type]({type,target,preventDefault(){result.prevented=true;},stopPropagation(){result.stopped=true;}});
      return result;
    },
  };
}

test('an outside click closes an unchanged editor, including after reverting the text', () => {
  const h=controllerHarness();h.open();
  assert.deepEqual(h.interact('pointerdown'),{prevented:false,stopped:false});
  assert.equal(h.controller.editing,true,'pointer down alone should not dismiss the editor');
  assert.deepEqual(h.interact('click'),{prevented:false,stopped:false});
  assert.equal(h.controller.editing,false);
  h.open();h.type('修改后');h.type('原内容');
  h.interact('click');
  assert.equal(h.controller.editing,false);
  assert.ok(!h.calls.includes('trigger-focus'),'allow the outside click to choose focus');
});

test('a changed draft blocks outside interactions even when the draft cannot be sent', () => {
  const h=controllerHarness();h.open();h.type('');
  assert.equal(h.send.disabled,true);
  assert.deepEqual(h.interact('pointerdown'),{prevented:true,stopped:true});
  assert.deepEqual(h.interact('click'),{prevented:true,stopped:true});
  assert.deepEqual(h.interact('click',h.input),{prevented:false,stopped:false});
  assert.equal(h.controller.editing,true);
  assert.equal(h.input.value,'');
  h.cancelButton.listeners.click();
  assert.equal(h.controller.editing,false);
});

test('Send click commits once without relying on native form submission', () => {
  const h=controllerHarness();h.open();h.type('通过鼠标发送的新内容');
  let prevented=false;
  h.send.listeners.click({preventDefault(){prevented=true;}});
  assert.equal(prevented,true);
  assert.equal(h.calls.filter(value=>value==='通过鼠标发送的新内容').length,1);
  assert.equal(h.controller.editing,false);
});

test('IME composition cannot submit or cancel; Escape afterwards cancels without changing history', () => {
  const h=controllerHarness();h.open();h.type('中文编辑内容');
  const event={key:'Enter',ctrlKey:true,isComposing:true,preventDefault(){},stopPropagation(){}};
  h.input.listeners.keydown(event);
  assert.equal(h.controller.editing,true);
  assert.ok(!h.calls.includes('中文编辑内容'));
  h.input.listeners.keydown({...event,key:'Escape'});
  assert.equal(h.controller.editing,true);
  h.input.listeners.keydown({...event,key:'Escape',isComposing:false});
  assert.equal(h.controller.editing,false);
  assert.ok(!h.calls.includes('中文编辑内容'));
  assert.ok(h.calls.includes('trigger-focus'));
});

test('Send rechecks task availability after editing has started', () => {
  const h=controllerHarness();h.open();h.type('新的内容');h.setBlocked('请先完成当前任务');
  h.send.listeners.click({preventDefault(){}});
  assert.equal(h.controller.editing,true);
  assert.ok(!h.calls.includes('新的内容'));
  assert.ok(!h.calls.includes('请先完成当前任务'));
  assert.equal(h.trigger.hidden,true);
  assert.equal(h.send.disabled,true);
});


test('busy conversations hide edit entries without feedback and restore them when ready', () => {
  const h=controllerHarness();
  h.setBlocked('请先完成当前任务及待确认事项，再编辑历史消息。');
  h.controller.refreshAvailability();
  assert.equal(h.trigger.hidden,true);
  assert.equal(h.trigger.title,'编辑');
  assert.equal(h.trigger.dataset.tooltip,'编辑');
  assert.equal(h.trigger.getAttribute('aria-disabled'),null);
  h.open();
  assert.equal(h.controller.editing,false);
  assert.equal(h.form,undefined);
  assert.deepEqual(h.calls,[],'a stale click must not show a busy-task tooltip or feedback');
  h.setBlocked('');
  h.controller.refreshAvailability();
  assert.equal(h.trigger.hidden,false);
  h.open();
  assert.equal(h.controller.editing,true);
});
