const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(saved=null,onOpenConversation){
 const timers=[],storage=new Map();
 const nodes=[],children={};function node(){return {children:[],showModal(){this.open=true},close(){this.open=false},hidden:false,value:'',innerHTML:'',attrs:{},style:{},listeners:{},offsetHeight:150,classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.listeners[k]=v},appendChild(){},focus(){},querySelectorAll:()=>[],querySelector:s=>children[s]||(children[s]=node()),getBoundingClientRect:()=>({left:0,top:0,width:900,height:700})}}
 const nav=node(),rail=node(),host=node();let opened=0;const ctx={Blob,crypto:require('node:crypto').webcrypto,localStorage:{getItem:key=>storage.get(key)??(key==='catpaw-library-files'?JSON.stringify(saved):null),setItem(key,value){storage.set(key,value)}},setTimeout(fn){timers.push(fn);return timers.length},clearTimeout(){},document:{addEventListener(){},getElementById:()=>nav,querySelector:()=>rail,querySelectorAll:()=>[],createElement(){const n=node();nodes.push(n);return n}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('library-page.js','utf8'),ctx);const api=ctx.CatPawLibraryPage.create({host,onOpenConversation,onOpen(){opened++}}),page=nodes[0];
 children['#libraryCreatePanel'].hidden=true;
 function click(selector,dataset){const control=Object.assign(node(),{dataset,getBoundingClientRect:()=>({right:150,bottom:90})});page.listeners.click({target:{closest:s=>s===selector?control:null}});return control;}
 return {ctx,api,page,nav,nodes,children,click,flush:()=>timers.splice(0).forEach(fn=>fn()),get opened(){return opened}};
}
test('library entry displays sample files and searchable empty state',()=>{
 const h=setup();h.api.open();assert.equal(h.page.hidden,false);assert.equal(h.opened,1);assert.equal(h.nav.attrs['aria-current'],'page');assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,23);assert.doesNotMatch(h.children.tbody.innerHTML,/folder-meetings/);
 const trigger=h.click('[data-library-search]',{}),dialog=h.nodes.find(n=>n.id==='librarySearchPanel');
 assert.equal(trigger.attrs['aria-expanded'],'true');assert.equal(dialog.open,true);
 const results=h.children['#librarySearchResults'];
 assert.equal(h.children['.library-search-caption'].textContent,'最近浏览');
 h.children.input.value='.html';h.children.input.listeners.input();assert.match(results.innerHTML,/interactive-dashboard.html/);
 h.children.input.value='不存在';h.children.input.listeners.input();assert.match(results.innerHTML,/没有找到匹配的资料/);
 h.page.listeners.keydown({key:'Escape'});assert.equal(trigger.attrs['aria-expanded'],'false');assert.equal(dialog.open,false);assert.equal(h.children.input.value,'');assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,23);
 h.api.close();assert.equal(h.page.hidden,true);
});
test('favorites and recent-view filters preserve underlying files',()=>{
 const h=setup();h.api.open();h.click('[data-library-more]',{libraryMore:'file-0'});h.click('[data-library-action]',{libraryAction:'favorite'});h.click('[data-library-tab]',{libraryTab:'favorites'});assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,1);
 const result=h.ctx.CatPawLibraryPage.filterItems([{name:'a',visited:4,updated:1},{name:'b',visited:6,updated:2},{name:'c',visited:0,updated:3}],'viewed');assert.deepEqual(Array.from(result,x=>x.name),['b','a']);
});
test('File actions use the reference groups and adapt to read-only files and folders',()=>{
 const h=setup();h.api.open();
 const actions=id=>{
  h.click('[data-library-more]',{libraryMore:id});
  return Array.from(h.children['.library-menu'].innerHTML.matchAll(/data-library-action="([^"]+)"( data-divider)?/g),match=>[match[1],Boolean(match[2])]);
 };
 assert.deepEqual(actions('file-0'),[
  ['task',false],['rename',true],['share',false],['move',false],['favorite',false],['download',true],['remove',false]
 ]);
 assert.match(h.children['.library-menu'].innerHTML,/class="row-menu-item danger"[^>]*data-library-action="remove"/);
 assert.deepEqual(actions('file-3').map(([key])=>key),['task','share','favorite','download']);
 assert.deepEqual(actions('folder-meetings').slice(-2),[['favorite',false],['remove',true]]);
});
test('remove supports restoring the same file',()=>{
 const h=setup();h.api.open();h.click('[data-library-more]',{libraryMore:'file-0'});h.click('[data-library-action]',{libraryAction:'remove'});assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,22);h.children.button.onclick();assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,23);
});
test('all three full pages retain distinct rail targets and local design assets',()=>{
 const html=fs.readFileSync('index.html','utf8');for(const id of ['capabilityPageNav','libraryPageNav','nocodePageNav'])assert.ok(html.includes('id="'+id+'"'));
 const source=fs.readFileSync('library-page.js','utf8');for(const name of new Set([...source.matchAll(/['"]([a-z0-9]+\.svg)['"]/g)].map(x=>x[1])))assert.ok(fs.statSync('assets/library-page/'+name).size>0,name);
 assert.ok(!source.includes('figma.com/api'));
});

test('personal sample files appear in saved libraries without duplicating restored entries',()=>{
 const h=setup([{id:'sample-feedback',section:'personal',name:'反馈草稿.md',content:'已编辑',updated:1}]);
 h.api.open();
 h.click('[data-library-section]',{librarySection:'personal'});
 assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,4);
 assert.match(h.children.tbody.innerHTML,/folder\.svg.*?会议资料/);
 assert.doesNotMatch(h.children.tbody.innerHTML,/每周例会纪要/);
 assert.match(h.children.tbody.innerHTML,/反馈草稿/);
 assert.match(h.children.tbody.innerHTML,/门店巡检清单/);
});

test('Cloud outputs list three sized samples and open their file previews',()=>{
 const h=setup();
 h.api.open();
 h.click('[data-library-section]',{librarySection:'outputs'});
 assert.match(h.children.tbody.innerHTML,/interactive-dashboard\.html/);
 assert.doesNotMatch(h.children.tbody.innerHTML,/cloud-output-/);
 h.click('[data-output-storage]',{outputStorage:'cloud'});
 assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,3);
 assert.doesNotMatch(h.children.tbody.innerHTML,/interactive-dashboard\.html/);

 const editor=h.nodes.find(node=>node.className==='library-preview');
 editor.contains=()=>true;
 editor.lastElementChild={setAttribute(){}};
 const open=id=>h.click('[data-library-open]',{libraryOpen:id});
 open('cloud-output-lunch-review');
 assert.match(h.children['[data-library-document]'].innerHTML,/30 单/);
 open('cloud-output-store-traffic');
 assert.match(h.children.iframe.srcdoc,/<table>.*湖滨店/s);
 open('cloud-output-handover');
 assert.match(h.children['[data-library-document]'].innerHTML,/<pre[^>]*>.*取餐屏/s);

 const saved=JSON.parse(h.ctx.localStorage.getItem('catpaw-library-files'));
 const cloud=saved.filter(file=>file.section==='outputs'&&file.storage==='cloud');
 assert.equal(cloud.length,3);
 for(const file of cloud)assert.equal(file.size,Buffer.byteLength(file.content));
});

function contextCellMarkup(h,id,column){
 const row=h.children.tbody.innerHTML.split('</tr>').find(markup=>markup.includes(`data-library-open="${id}"`));
 assert.ok(row,`expected a row for ${id}`);
 return row.match(new RegExp(`<td class="library-${column}"[^>]*>(.*?)</td>`))?.[1];
}

function contextCell(h,id,column){
 return contextCellMarkup(h,id,column)?.replace(/<[^>]+>/g,'');
}

test('Quick Access and Personal Space list owning space and conversation, while My Outputs lists the conversation',()=>{
 const restored={section:'outputs',content:'已保存',updated:1,visited:2};
 const h=setup([
  {...restored,id:'file-2',name:'已编辑看板.html'},
  {...restored,id:'user-output',name:'核对清单.md',conversationTitle:'复核 <A&B>'},
  {...restored,id:'output-folder',name:'汇总',kind:'folder'}
 ]);
 const assertColumns=(...visible)=>{
  for(const key of ['space','location']){
   assert.equal(h.children[`th.library-${key}`].hidden,!visible.includes(key),key+' heading');
   assert.equal(h.children[`[data-column-option="${key}"]`].hidden,!visible.includes(key),key+' picker option');
  }
 };
 const section=key=>h.click('[data-library-section]',{librarySection:key});
 h.api.open();
 assert.match(h.page.innerHTML,/<th[^>]*class="library-space"[^>]*>归属资料<\/th>/);
 assert.match(h.page.innerHTML,/<th[^>]*class="library-location"[^>]*>定位<\/th>/);
 section('outputs');
 assertColumns('location');
 assert.equal(contextCell(h,'user-output','space'),undefined);
 assert.equal(contextCell(h,'file-2','location'),'门店履约指标看板');
 assert.equal(contextCell(h,'user-output','location'),'复核 &lt;A&amp;B&gt;');
 assert.equal(contextCell(h,'output-folder','location'),'—');
 h.click('[data-output-storage]',{outputStorage:'cloud'});
 assertColumns('location');
 assert.equal(contextCell(h,'cloud-output-lunch-review','location'),'复盘周五午市出餐超时');
 assert.equal(contextCell(h,'cloud-output-store-traffic','location'),'对比湖滨店与运河店客流');
 assert.equal(contextCell(h,'cloud-output-handover','location'),'整理试营业晚班交接事项');
 section('quick');
 assertColumns('space','location');
 assert.equal(contextCell(h,'user-output','space'),'我的资料');
 assert.equal(contextCell(h,'user-output','location'),'复核 &lt;A&amp;B&gt;');
 assert.equal(contextCell(h,'cloud-output-handover','location'),'整理试营业晚班交接事项');
 assert.equal(contextCell(h,'sample-campaign-brief','location'),'策划周六午市新品试吃活动');
 assert.equal(contextCell(h,'sample-store-checklist','location'),'—');
 section('personal');
 assertColumns('space','location');
 assert.equal(contextCell(h,'sample-campaign-brief','space'),'我的资料');
 assert.equal(contextCell(h,'sample-campaign-brief','location'),'策划周六午市新品试吃活动');
 assert.equal(contextCell(h,'sample-store-checklist','location'),'—');
});

test('Location buttons use the shared conversation tooltip and open the selected file across library views',()=>{
 const base={section:'outputs',content:'',updated:1,visited:2};
 const saved=[
  {...base,id:'first',name:'初稿.md',conversationTitle:'工作计划'},
  {...base,id:'second',name:'终稿.md',conversationTitle:'工作计划'},
  {...base,id:'unattached',name:'单独上传.md'}
 ];
 const opened=[];
 const h=setup(saved,file=>opened.push(file));
 h.api.open();
 for(const [section,linked,unattached] of [
  ['quick','second','unattached'],
  ['outputs','second','unattached'],
  ['personal','sample-campaign-brief','sample-store-checklist']
 ]){
  h.click('[data-library-section]',{librarySection:section});
  const link=contextCellMarkup(h,linked,'location');
  assert.match(link,/<button\b/);
  assert.ok(link.includes(`data-library-conversation="${linked}"`));
  assert.match(link,/\bdata-tooltip="跳转对话"/);
  assert.match(link,/\bdata-tooltip-placement="top"/);
  assert.equal(contextCell(h,unattached,'location'),'—');
  assert.doesNotMatch(contextCellMarkup(h,unattached,'location'),/<button\b|<a\b|tabindex=|data-tooltip=/);
  h.click('[data-library-conversation]',{libraryConversation:unattached});
  h.click('[data-library-conversation]',{libraryConversation:linked});
 }
 assert.deepEqual(opened.map(file=>[file.id,file.name,file.conversationTitle]),[
  ['second','终稿.md','工作计划'],['second','终稿.md','工作计划'],
  ['sample-campaign-brief','新品试吃活动方案.md','策划周六午市新品试吃活动']
 ]);
});

test('Restoring cloud outputs preserves saved changes and keeps removed samples in the recycle bin',()=>{
 const restored={section:'outputs',storage:'cloud',content:'用户保存的内容',updated:8,visited:7};
 const edited={...restored,id:'cloud-output-lunch-review',name:'我的午市复盘.md'};
 const removed={...restored,id:'cloud-output-handover',name:'试营业交接记录.txt',deleted:true};
 const uploaded={...restored,id:'user-cloud-file',name:'补货安排.md'};
 const h=setup([edited,removed,uploaded]);
 h.api.open();
 h.click('[data-library-section]',{librarySection:'outputs'});
 h.click('[data-output-storage]',{outputStorage:'cloud'});
 const rows=h.children.tbody.innerHTML;
 assert.equal((rows.match(/<tr>/g)||[]).length,3);
 assert.match(rows,/我的午市复盘/);assert.match(rows,/门店客流对比/);assert.match(rows,/补货安排/);
 assert.doesNotMatch(rows,/试营业交接记录/);
 assert.equal(contextCell(h,edited.id,'location'),'复盘周五午市出餐超时');
 assert.equal(contextCell(h,uploaded.id,'location'),'—');
 h.click('[data-library-more]',{libraryMore:'cloud-output-store-traffic'});
 h.click('[data-library-action]',{libraryAction:'favorite'});
 const saved=JSON.parse(h.ctx.localStorage.getItem('catpaw-library-files'));
 for(const expected of [
  {...edited,conversationTitle:'复盘周五午市出餐超时'},
  {...removed,conversationTitle:'整理试营业晚班交接事项'},
  uploaded
 ]){
  assert.deepEqual(saved.filter(file=>file.id===expected.id),[expected]);
 }
});
test('library sidebar collapses and reopens with the current section intact',()=>{
 const h=setup();h.api.open();
 h.click('[data-library-section]',{librarySection:'headquarters'});
 for(const action of ['collapse','expand']){
  h.click('[data-library-sidebar]',{librarySidebar:action});
  assert.equal(h.children['#librarySidebar'].inert,action==='collapse');
  assert.equal(h.page.attrs['data-sidebar-collapsed'],String(action==='collapse'));
  assert.equal(h.children['[data-library-sidebar="expand"]'].hidden,action==='expand');
  assert.equal(h.children['[data-library-heading]'].textContent,'烤棠总部资料库');
 }
});
test('team knowledge opens topics from its directory, cites sources, and republishes after deletion',()=>{
 const h=setup();h.api.open();
 h.click('[data-library-section]',{librarySection:'headquarters'});
 const view=h.children['.library-team-view'];
 assert.match(view.innerHTML,/门店日常运营手册.md/);
 const teamControl='.library-team-view button';
 h.click(teamControl,{teamTab:'wiki'});
 assert.match(view.innerHTML,/<aside aria-label="主题目录">/);
 assert.match(view.innerHTML,/data-wiki-group="门店运营" aria-expanded="true"[^>]*><svg class="wiki-node-icon wiki-chevron"/);
 assert.match(view.innerHTML,/class="wiki-topic-toggle-row" data-wiki-toggle="team-operations" aria-expanded="true"[^>]*><svg class="wiki-node-icon wiki-chevron"/);
 assert.doesNotMatch(view.innerHTML,/data-topic="team-operations"/);
 assert.match(view.innerHTML,/data-topic="team-service"[^>]*><svg class="wiki-node-icon wiki-file-icon"/);
 assert.match(view.innerHTML,/data-topic="subtopic:team-operations"[^>]*><svg class="wiki-node-icon wiki-file-icon"/);
 assert.match(view.innerHTML,/<h2>开店前检查<\/h2>/);
 assert.match(view.innerHTML,/data-topic="subtopic:team-operations" aria-current="page"/);
 assert.match(view.innerHTML,/<ul class="wiki-subtopics" aria-label="营业前准备与检查的子主题">/);
 h.ctx.CSS={escape:v=>v};
 h.click(teamControl,{wikiToggle:'team-operations'});
 assert.match(view.innerHTML,/<ul class="wiki-subtopics" aria-label="营业前准备与检查的子主题" hidden>/);
 assert.match(view.innerHTML,/<h2>开店前检查<\/h2>/);
 h.click(teamControl,{wikiToggle:'team-operations'});
 assert.match(view.innerHTML,/<ul class="wiki-subtopics" aria-label="营业前准备与检查的子主题">/);
 h.click(teamControl,{wikiGroup:'门店运营'});
 assert.match(view.innerHTML,/data-wiki-group="门店运营" aria-expanded="false"/);
 assert.match(view.innerHTML,/wiki-topic-standalone"><ul><li><button[^>]*data-topic="team-service"/);
 h.click(teamControl,{wikiGroup:'门店运营'});
 assert.match(view.innerHTML,/data-wiki-group="门店运营" aria-expanded="true"/);
 h.click(teamControl,{topic:'subtopic:team-operations'});
 assert.match(view.innerHTML,/<h2>开店前检查<\/h2>/);
 assert.match(view.innerHTML,/data-topic="subtopic:team-operations" aria-current="page"/);
 assert.match(view.innerHTML,/来源资料（7）/);
 assert.equal((view.innerHTML.match(/data-source="/g)||[]).length,5);
 assert.match(view.innerHTML,/data-wiki-sources="subtopic:team-operations" aria-expanded="false"><span>展开<\/span>/);
 h.click(teamControl,{wikiSources:'subtopic:team-operations'});
 assert.equal((view.innerHTML.match(/data-source="/g)||[]).length,7);
 assert.match(view.innerHTML,/data-wiki-sources="subtopic:team-operations" aria-expanded="true"><span>收起<\/span>/);
 h.click(teamControl,{wikiSources:'subtopic:team-operations'});
 assert.equal((view.innerHTML.match(/data-source="/g)||[]).length,5);
 h.click(teamControl,{topic:'team-service'});
 assert.match(view.innerHTML,/<h2>巡检与闭店交接<\/h2>/);
 assert.match(view.innerHTML,/wiki-topic-card/);
 h.click(teamControl,{topic:'subtopic:team-checklist'});
 assert.match(view.innerHTML,/<h2>晨会与确认<\/h2>/);
 assert.match(view.innerHTML,/来源资料（1）.*data-source="team-checklist"/s);
 assert.doesNotMatch(view.innerHTML,/知识总览|data-directory/);
 h.click('[data-library-more]',{libraryMore:'team-checklist'});
 h.click('[data-library-action]',{libraryAction:'remove'});
 assert.match(view.innerHTML,/更新中/);
 h.click(teamControl,{source:'team-checklist'});
 assert.match(h.children['.library-feedback'].innerHTML,/无法访问/);
 h.flush();
 assert.match(view.innerHTML,/<h2>开店前检查<\/h2>/);
 assert.match(view.innerHTML,/来源资料（6）.*data-source="team-operations"/s);
 assert.doesNotMatch(view.innerHTML,/data-topic="subtopic:team-checklist"/);
 assert.doesNotMatch(view.innerHTML,/更新中/);
});
test('Quick Access defaults to 最近浏览, excludes unopened files and offers favorites',()=>{
 const files=[['new-edit',9,1],['unopened',10,0],['last-opened',2,8]].map(([id,updated,visited])=>({id,name:id+'.md',content:'',updated,visited}));
 const h=setup(files);h.api.open();
 const tabs=Array.from(h.page.innerHTML.matchAll(/data-library-tab="([^"]+)"[^>]*>([^<]+)<\/button>/g),m=>[m[1],m[2]]);
 assert.deepEqual(tabs,[['viewed','最近浏览'],['favorites','我收藏的']]);
 const order=Array.from(h.children.tbody.innerHTML.matchAll(/data-library-open="([^"]+)"/g),m=>m[1]).filter(id=>files.some(f=>f.id===id));
 assert.deepEqual(order,['last-opened','new-edit']);
});

test('Quick Access and team file sorting cycle through descending, ascending and the original view order',()=>{
 const files=[
  {id:'sort-old',updated:1,visited:2,size:300},
  {id:'sort-middle',updated:2,visited:3,size:100},
  {id:'sort-new',updated:3,visited:1,size:200}
 ].map(file=>({...file,name:file.id+'.md',section:'headquarters',content:''}));
 const h=setup(files);
 const sort=key=>h.click('[data-library-sort]',{librarySort:key});
 const section=key=>h.click('[data-library-section]',{librarySection:key});
 function checkOrder(table,rows,keys){
  const buttons=keys.map(key=>({
   dataset:{librarySort:key},parentElement:h.ctx.document.createElement('th'),
   querySelector:()=>({})
  }));
  table.querySelectorAll=selector=>selector==='[data-library-sort]'?buttons:[];
  return (order,activeKey,direction)=>{
   const ids=Array.from(rows.innerHTML.matchAll(/data-library-open="(sort-[^"]+)"/g),match=>match[1]);
   assert.deepEqual(ids,order);
   for(const button of buttons){
    const key=button.dataset.librarySort;
    assert.equal(button.parentElement.attrs['aria-sort'],key===activeKey?direction:undefined,key);
   }
  };
 }
 const quick=checkOrder(h.children['.library-table'],h.children.tbody,['visited','size']);
 const teamView=h.children['.library-team-view'];
 const team=checkOrder(teamView,teamView,['updated','size']);
 const lastVisitedFirst=['sort-middle','sort-old','sort-new'];
 const newestFirst=['sort-new','sort-middle','sort-old'];
 const smallestFirst=['sort-middle','sort-new','sort-old'];
 const largestFirst=['sort-old','sort-new','sort-middle'];
 function cycle(check,key,descending,ascending,original){
  sort(key);check(descending,key,'descending');
  sort(key);check(ascending,key,'ascending');
  sort(key);check(original);
 }

 h.api.open();
 quick(lastVisitedFirst);
 cycle(quick,'visited',lastVisitedFirst,[...lastVisitedFirst].reverse(),lastVisitedFirst);
 cycle(quick,'size',largestFirst,smallestFirst,lastVisitedFirst);
 sort('visited');quick(lastVisitedFirst,'visited','descending');
 sort('size');quick(largestFirst,'size','descending');
 sort('size');quick(smallestFirst,'size','ascending');

 section('headquarters');
 team(newestFirst);
 cycle(team,'size',largestFirst,smallestFirst,newestFirst);
 sort('size');team(largestFirst,'size','descending');
 cycle(team,'updated',newestFirst,[...newestFirst].reverse(),newestFirst);
 section('quick');
 quick(smallestFirst,'size','ascending');
});

test('Create offers three file types in editable spaces while folder creation uses the toolbar shortcut',()=>{
 for(const [type,name] of Object.entries({md:'测试.md',docx:'测试.docx',xlsx:'测试.xlsx'})){
  const h=setup();
  h.api.open();
  h.click('[data-library-section]',{librarySection:'supply'});
  assert.equal(h.children['[data-output-folder]'].hidden,false);
  assert.equal(h.children['[data-create-kind="folder"]'].hidden,true);
  h.click('[data-library-create]',{});
  assert.equal(h.children['#libraryCreatePanel'].hidden,false);
  const dialog=h.nodes.find(n=>n.className?.includes('library-create-dialog'));
  const form=dialog.querySelector('form'),input={focus(){},select(){this.selected=true}};
  form.elements={name:input};
  h.click('[data-create-kind]',{createKind:type});
  assert.equal(dialog.open,true);
  assert.match(dialog.innerHTML,/创建位置： 采购与供应链/);
  assert.ok(input.selected);
  input.value=type==='md'?'测试.md':'测试';
  form.onsubmit({preventDefault(){}});
  assert.equal(dialog.open,false);
  assert.ok(h.children['.library-team-view'].innerHTML.includes(name));
 }
});

function movePicker(h,id){
 h.click('[data-library-more]',{libraryMore:id});
 h.click('[data-library-action]',{libraryAction:'move'});
 return moveBrowser(h);
}
function moveBrowser(h){
 const dialog=h.nodes.find(node=>node.className?.includes('library-create-dialog'));
 assert.equal(dialog.open,true);
 const form=dialog.querySelector('form');
 const navigate=index=>form.onclick({target:{closest:selector=>selector==='[data-move-target]'?{dataset:{moveTarget:String(index)}}:null}});
 const options=()=>new Map(Array.from(form.querySelector('.library-move-folders').innerHTML.matchAll(/data-move-target="(\d+)" title="([^"]+)"/g),m=>[m[2],m[1]]));
 navigate(-1);
 return {dialog,get options(){return options();},browse(label){
  navigate(-1);
  let current='';
  while(current!==label){
   const next=Array.from(options()).find(([path])=>path===label||label.startsWith(path+' / '));
   assert.ok(next,label);
   current=next[0];navigate(next[1]);
  }
 },choose(label){
  this.browse(label);
  form.onsubmit({preventDefault(){}});
 }};
}

test('Moving a folder commits its descendants together and excludes its subtree and read-only destinations',()=>{
 const record={section:'personal',content:'',updated:1};
 const saved=[
  {...record,id:'move-parent',name:'待归档',kind:'folder'},
  {...record,id:'move-child',parentId:'move-parent',name:'第一周',kind:'folder'},
  {...record,id:'move-note',parentId:'move-child',name:'清单.md',content:'保留内容'},
  {...record,id:'move-deleted',parentId:'move-parent',name:'旧版.md',deleted:true},
  {...record,id:'move-target',section:'supply',name:'归档',kind:'folder'}
 ];
 const h=setup(saved);h.api.open();
 const picker=movePicker(h,'move-parent');
 const destination='采购与供应链 / 归档';
 picker.browse('我的资料');
 assert.equal(picker.dialog.querySelector('form').querySelector('[type="submit"]').disabled,true);
 for(const label of picker.options.keys())assert.doesNotMatch(label,/待归档|第一周|我的产物|门店培训与服务|新店筹备资料库/);
 const store=h.ctx.localStorage,write=store.setItem;
 store.setItem=()=>{throw Error('storage full')};
 picker.choose(destination);
 assert.equal(picker.dialog.open,true);
 assert.deepEqual(JSON.parse(store.getItem('catpaw-library-files')),saved);
 store.setItem=write;
 picker.choose(destination);
 assert.equal(picker.dialog.open,false);
 const result=JSON.parse(store.getItem('catpaw-library-files'));
 for(const before of saved.slice(0,4)){
  const after=result.find(file=>file.id===before.id);
  assert.equal(after.section,'supply');
  assert.equal(after.parentId,before.id==='move-parent'?'move-target':before.parentId);
  assert.equal(after.content,before.content);assert.equal(after.deleted,before.deleted);
 }
});

test('Moving the seeded meeting note to Personal Space root survives a reload',()=>{
 const h=setup();h.api.open();
 movePicker(h,'sample-meeting-notes').choose('我的资料');
 const reloaded=setup(JSON.parse(h.ctx.localStorage.getItem('catpaw-library-files')));
 reloaded.api.open();
 reloaded.click('[data-library-section]',{librarySection:'personal'});
 assert.match(reloaded.children.tbody.innerHTML,/data-library-open="sample-meeting-notes"/);
});

test('Personal Space filters by origin, including saved demo files',()=>{
 const h=setup([{id:'sample-campaign-brief',section:'personal',name:'活动方案.md',updated:1,content:''}]);
 h.api.open();
 h.click('[data-library-section]',{librarySection:'personal'});
 const choose=value=>h.click('[data-filter-option]',{filterKey:'source',filterOption:value});
 choose('conversation');
 assert.match(h.children.tbody.innerHTML,/活动方案.md/);
 assert.doesNotMatch(h.children.tbody.innerHTML,/门店巡检清单/);
 choose('upload');
 assert.match(h.children.tbody.innerHTML,/门店巡检清单/);
 assert.doesNotMatch(h.children.tbody.innerHTML,/活动方案.md/);
 choose('all');
 assert.match(h.children.tbody.innerHTML,/会议资料/);
 assert.match(h.children.tbody.innerHTML,/活动方案.md/);
});

test('Folder shortcut creates in outputs, personal space, and editable team spaces while staying hidden in read-only spaces',()=>{
 const h=setup();h.api.open();
 const shortcut=h.children['[data-output-folder]'];
 const menuFolder=h.children['[data-create-kind="folder"]'];
 assert.equal(shortcut.hidden,true);
 for(const [section,storage,tab] of [
  ['outputs','local',null],
  ['outputs','cloud',null],
  ['personal',null,null],
  ['headquarters',null,'wiki'],
  ['supply',null,null]
 ]){
  h.click('[data-library-section]',{librarySection:section});
  if(storage)h.click('[data-output-storage]',{outputStorage:storage});
  else if(section==='personal')h.click('[data-filter-option]',{filterKey:'source',filterOption:'conversation'});
  if(tab)h.click('.library-team-view button',{teamTab:tab});
  assert.equal(shortcut.hidden,false,section);
  assert.equal(menuFolder.hidden,true,section);
  const dialog=h.nodes.find(node=>node.className?.includes('library-create-dialog'));
  const form=dialog.querySelector('form');
  form.elements={name:{focus(){},select(){}}};
  h.click('[data-output-folder]',{});
  form.elements.name.value='资料-'+(storage||section);
  form.onsubmit({preventDefault(){}});
  const container=section==='headquarters'||section==='supply'?h.children['.library-team-view']:h.children.tbody;
  assert.ok(container.innerHTML.includes(form.elements.name.value));
  const folder=JSON.parse(h.ctx.localStorage.getItem('catpaw-library-files')).find(file=>file.name===form.elements.name.value);
  assert.equal(folder.kind,'folder');assert.equal(folder.section,section);assert.equal(folder.storage,storage||undefined);
 }
 for(const section of ['training','opening']){
  h.click('[data-library-section]',{librarySection:section});
  assert.equal(shortcut.hidden,true,section);
 }
});

test('Quick Access filters tabs by the displayed owning space',()=>{
 const saved=[
  {id:'legacy',name:'未归档.md',content:'',updated:1,visited:2,favorite:true},
  {id:'output',section:'outputs',name:'个人产物.md',content:'',updated:1,favorite:true},
  {id:'incoming',section:'supply',name:'收到的团队资料.md',content:'',updated:1,sharedWithMe:true},
  {id:'outgoing',section:'supply',name:'发给好友的资料.md',content:'',updated:1,shared:true}
 ];
 const h=setup(saved);
 h.api.open();
 const pick=value=>h.click('[data-filter-option]',{filterKey:'space',filterOption:value});
 const tab=value=>h.click('[data-library-tab]',{libraryTab:value});
 const rows=()=>h.children.tbody.innerHTML;
 pick('personal');tab('favorites');
 assert.match(rows(),/未归档\.md/);assert.match(rows(),/个人产物\.md/);
 pick('supply');assert.equal(rows(),'');
 pick('all');
 tab('viewed');
 assert.match(rows(),/未归档\.md/);
 assert.doesNotMatch(rows(),/个人产物\.md|收到的团队资料\.md|发给好友的资料\.md/);
});

test('Quick Access combines source, space and tab while preserving the independent Personal Space filter',()=>{
 const base={section:'personal',content:'',updated:1,visited:2};
 const files=[
  {...base,id:'personal-upload',name:'个人上传.md',source:'upload',favorite:true},
  {...base,id:'team-upload',section:'supply',name:'团队上传.md',source:'upload',sharedWithMe:true},
  {...base,id:'output',section:'outputs',name:'对话产物.md',conversationTitle:'复盘午市',favorite:true},
  {...base,id:'personal-chat',name:'对话记录.md',source:'conversation',sharedWithMe:true},
  {...base,id:'manual',name:'新建文档.md'}
 ];
 const h=setup(files);
 const pick=(filterKey,filterOption)=>h.click('[data-filter-option]',{filterKey,filterOption});
 const section=librarySection=>h.click('[data-library-section]',{librarySection});
 const tab=libraryTab=>h.click('[data-library-tab]',{libraryTab});
 const visible=()=>files.filter(file=>h.children.tbody.innerHTML.includes(`data-library-open="${file.id}"`)).map(file=>file.id);
 const assertSourceControls=activeFilter=>{
  assert.equal(h.children['th.library-source'].hidden,activeFilter===null);
  assert.equal(h.children['[data-column-option="source"]'].hidden,activeFilter===null);
  for(const filter of ['source','quickSource']){
   assert.equal(h.children[`[data-library-filter="${filter}"]`].hidden,filter!==activeFilter);
  }
 };
 h.api.open();
 assertSourceControls('quickSource');
 assert.match(h.page.innerHTML,/<th[^>]*class="library-source"[^>]*>来源<\/th>/);
 assert.equal(contextCell(h,'personal-upload','source'),'个人添加');
 assert.equal(contextCell(h,'output','source'),'个人聊天');
 assert.equal(contextCell(h,'manual','source'),'—');
 pick('quickSource','upload');pick('space','personal');
 assert.deepEqual(visible(),['personal-upload']);
 tab('favorites');assert.deepEqual(visible(),['personal-upload']);
 pick('space','supply');assert.deepEqual(visible(),[]);
 section('personal');
 assertSourceControls('source');
 assert.equal(contextCell(h,'personal-upload','source'),'个人添加');
 assert.equal(contextCell(h,'personal-chat','source'),'个人聊天');
 assert.equal(contextCell(h,'manual','source'),'—');
 pick('source','conversation');assert.deepEqual(visible(),['personal-chat']);
 section('quick');tab('viewed');
 assert.deepEqual(visible(),['team-upload']);
 pick('space','personal');pick('quickSource','conversation');
 tab('favorites');assert.deepEqual(visible(),['output']);
 pick('quickSource','all');tab('viewed');
 assert.deepEqual(visible(),['personal-upload','output','personal-chat','manual']);
 section('personal');
 assert.deepEqual(visible(),['personal-chat']);
 pick('source','all');assert.deepEqual(visible(),['personal-upload','personal-chat','manual']);
 section('outputs');
 assertSourceControls(null);
 assert.equal(contextCell(h,'output','source'),undefined);
});

test('Batch deletion preserves selection on failed saves and restores folder descendants with undo',()=>{
 const h=setup();
 h.ctx.CSS={escape:value=>value};
 h.api.open();
 h.click('[data-library-section]',{librarySection:'personal'});
 const select=id=>h.page.listeners.change({target:{matches:()=>true,dataset:{librarySelect:id},checked:true}});
 select('folder-meetings');
 select('sample-feedback');
 const toolbar=h.nodes.find(node=>node.className==='library-batch-actions');
 assert.match(toolbar.innerHTML,/已选择 2 项/);
 h.click('[data-library-batch]',{libraryBatch:'remove'});
 const dialog=h.nodes.find(node=>node.className?.includes('library-create-dialog'));
 const form=dialog.querySelector('form');
 const storage=h.ctx.localStorage,write=storage.setItem;
 storage.setItem=()=>{throw Error('storage full')};
 form.onsubmit({preventDefault(){}});
 assert.match(form.querySelector('.library-move-error').textContent,/未能保存/);
 assert.match(toolbar.innerHTML,/已选择 2 项/);
 assert.equal(dialog.open,true);
 storage.setItem=write;
 form.onsubmit({preventDefault(){}});
 const ids=['folder-meetings','sample-meeting-notes','sample-feedback'];
 const saved=()=>JSON.parse(storage.getItem('catpaw-library-files'));
 assert.ok(saved().filter(file=>ids.includes(file.id)).every(file=>file.deleted));
 h.children['.library-feedback'].querySelector('button').onclick();
 assert.ok(saved().filter(file=>ids.includes(file.id)).every(file=>!file.deleted));
});

test('Batch movement preserves a selected folder hierarchy and retries failed saves atomically',()=>{
 const h=setup();
 h.ctx.CSS={escape:value=>value};
 h.api.open();
 h.click('[data-library-section]',{librarySection:'personal'});
 for(const id of ['folder-meetings','sample-feedback']){
  h.page.listeners.change({target:{matches:()=>true,dataset:{librarySelect:id},checked:true}});
 }
 h.click('[data-library-batch]',{libraryBatch:'move'});
 const picker=moveBrowser(h);
 picker.browse('烤棠总部资料库');
 const dialog=picker.dialog;
 const form=dialog.querySelector('form');
 const storage=h.ctx.localStorage,write=storage.setItem,before=storage.getItem('catpaw-library-files');
 storage.setItem=()=>{throw Error('storage full')};
 form.onsubmit({preventDefault(){}});
 assert.equal(storage.getItem('catpaw-library-files'),before);
 assert.match(form.querySelector('.library-move-error').textContent,/未能保存/);
 storage.setItem=write;
 form.onsubmit({preventDefault(){}});
 const saved=JSON.parse(storage.getItem('catpaw-library-files'));
 for(const id of ['folder-meetings','sample-meeting-notes','sample-feedback']){
  assert.equal(saved.find(file=>file.id===id).section,'headquarters');
 }
 assert.equal(saved.find(file=>file.id==='sample-meeting-notes').parentId,'folder-meetings');
 assert.equal(saved.find(file=>file.id==='folder-meetings').parentId,null);
});

test('Headquarters upload demo commits the selection once and preserves existing files on replay',()=>{
 const h=setup();
 let workflow;
 h.ctx.CatPawLibraryUploadDemo={create(options){workflow=options;return {open(){},closePicker(){}}}};
 h.api.open();
 h.click('[data-library-section]',{librarySection:'headquarters'});
 assert.doesNotMatch(h.page.innerHTML,/data-upload-kind="demo"/);
 h.click('[data-upload-kind]',{uploadKind:'file'});
 const sample=workflow.samples[0];
 const store=h.ctx.localStorage;
 const save=store.setItem;
 store.setItem=()=>{throw new Error('storage full')};
 assert.throws(()=>workflow.commit([sample]),/storage full/);
 assert.ok(!h.children['.library-team-view'].innerHTML.includes(sample.name));
 store.setItem=save;
 const [original]=workflow.commit([sample]);
 const [copy]=workflow.commit([sample]);
 assert.equal(original.name,sample.name);
 assert.equal(copy.name,original.name.replace('.md',' (2).md'));
 const uploaded=JSON.parse(store.getItem('catpaw-library-files')).filter(file=>file.content===sample.content);
 assert.deepEqual(uploaded.map(file=>file.id),[copy.id,original.id]);
 assert.ok(uploaded.every(file=>file.section==='headquarters'&&file.source==='upload'));
 assert.ok(h.children['.library-team-view'].innerHTML.includes(copy.name));
});

test('Background headquarters upload preserves Quick Access favorites until View files is chosen',()=>{
 const h=setup([{id:'favorite',section:'personal',name:'收藏资料.md',content:'',updated:1,favorite:true}]);
 let workflow;
 h.ctx.CatPawLibraryUploadDemo={
  create(options){workflow=options;return {open(){},closePicker(){}}}
 };
 h.api.open();
 h.click('[data-library-section]',{librarySection:'headquarters'});
 h.click('[data-upload-kind]',{uploadKind:'file'});
 h.click('[data-library-section]',{librarySection:'quick'});
 h.click('[data-library-tab]',{libraryTab:'favorites'});
 const favorites=h.children.tbody.innerHTML;
 assert.match(favorites,/data-library-open="favorite"/);

 const entries=workflow.commit([workflow.samples[0]]);
 h.flush();
 const heading=h.children['[data-library-heading]'];
 assert.equal(heading.textContent,'快速访问');
 assert.equal(h.children.tbody.innerHTML,favorites);

 const teamView=h.children['.library-team-view'];
 const uploadedRow=`data-library-open="${entries[0].id}"`;
 let focused=false;
 teamView.querySelector(`[${uploadedRow}]`).focus=()=>{focused=true};
 workflow.viewFiles(entries);
 assert.equal(heading.textContent,'烤棠总部资料库');
 assert.equal(teamView.hidden,false);
 assert.match(teamView.innerHTML,/data-team-tab="files" aria-selected="true"/);
 assert.ok(teamView.innerHTML.includes(uploadedRow));
 assert.ok(focused);
});

test('Local output cloud upload button starts upload progress panel and copies file to cloud outputs while keeping local copy',()=>{
 const h=setup();
 let started=null;
 h.ctx.CatPawLibraryUploadDemo={
  create(options){
   return {
    open(){},closePicker(){},
    uploadFiles(files,overrides){started={options,files,overrides};}
   };
  }
 };
 h.api.open();
 h.click('[data-library-section]',{librarySection:'outputs'});
 assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,5);
 assert.match(h.children.tbody.innerHTML,/data-library-open="file-2"[\s\S]*?data-cloud-status="pending"[\s\S]*?未上传/);
 assert.match(h.children.tbody.innerHTML,/data-library-cloud-upload="file-2"/);
 h.click('[data-library-cloud-upload]',{libraryCloudUpload:'file-2'});
 assert.ok(started);
 assert.equal(started.files.length,1);
 assert.equal(started.files[0].id,'file-2');

 const entries=started.overrides.commit(started.files);
 assert.equal(entries.length,1);
 assert.equal(entries[0].section,'outputs');
 assert.equal(entries[0].storage,'cloud');
 assert.equal(entries[0].name,'interactive-dashboard.html');
 assert.ok(h.children.tbody.innerHTML.includes('data-library-open="file-2"'));
 assert.match(h.children.tbody.innerHTML,/data-library-open="file-2"[\s\S]*?data-cloud-status="uploaded"[\s\S]*?已上传/);

 started.overrides.viewFiles(entries);
 assert.ok(h.children.tbody.innerHTML.includes(`data-library-open="${entries[0].id}"`));

 const reuploaded=started.overrides.commit(started.files);
 assert.equal(reuploaded[0].id,entries[0].id);
});

test('Client WeCom documents and upload entry are available in editable team spaces, with read-only preview, importer sync menu, and lightweight expired alert',()=>{
 const storage=new Map(),nodes=[],children={};
 function node(){return {children:[],showModal(){this.open=true},close(){this.open=false},hidden:false,value:'',innerHTML:'',attrs:{},style:{},listeners:{},offsetHeight:150,classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.listeners[k]=v},appendChild(){},focus(){},querySelectorAll:()=>[],querySelector:s=>children[s]||(children[s]=node()),getBoundingClientRect:()=>({left:0,top:0,width:900,height:700})}}
 const nav=node(),rail=node(),host=node(),body=node();
 const ctx={Blob,CSS:{escape:v=>v},crypto:require('node:crypto').webcrypto,localStorage:{getItem:k=>storage.get(k)??null,setItem(k,v){storage.set(k,v)}},setTimeout:()=>1,clearTimeout(){},document:{body,addEventListener(){},getElementById:()=>nav,querySelector:()=>rail,querySelectorAll:()=>[],createElement(){const n=node();nodes.push(n);return n}}};
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('library-wecom-demo.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync('library-page.js','utf8'),ctx);
 const api=ctx.CatPawLibraryPage.create({host}),page=nodes.find(n=>n.className==='library-page');
 const click=(selector,dataset)=>{const control=Object.assign(node(),{dataset,getBoundingClientRect:()=>({right:150,bottom:90})});page.listeners.click({target:{closest:s=>s===selector?control:null}});return control;};
 api.open();

 const wecomUploadOption=children['[data-upload-kind="wecom"]'];
 assert.equal(wecomUploadOption.hidden,true,'hidden in Quick Access');
 click('[data-library-section]',{librarySection:'personal'});
 assert.equal(wecomUploadOption.hidden,true,'hidden in Personal Space');
 click('[data-library-section]',{librarySection:'training'});
 assert.equal(wecomUploadOption.hidden,true,'hidden in read-only team space');

 click('[data-library-section]',{librarySection:'headquarters'});
 assert.equal(wecomUploadOption.hidden,false,'visible in editable team space');

 const teamView=children['.library-team-view'];
 assert.match(teamView.innerHTML,/2026Q2 门店巡检 SOP/);
 assert.match(teamView.innerHTML,/data-wecom-origin="wecom-hq-sop"[^>]*data-tooltip="打开企业微信原文档"/);
 assert.match(teamView.innerHTML,/team-switch[\s\S]*?<\/div>\s*<div class="ds-inline-banner is-warning library-wecom-alert"[\s\S]*?企微授权已失效，自动更新已暂停[\s\S]*?data-wecom-fix[\s\S]*?<table class="team-files"/);

 const menuActions=id=>{
  click('[data-library-more]',{libraryMore:id});
  return Array.from(children['.library-menu'].innerHTML.matchAll(/data-library-action="([^"]+)"/g),m=>m[1]);
 };
 assert.deepEqual(menuActions('wecom-hq-sop'),['wecomSyncNow','wecomToggleAuto','task','share','move','favorite','download','remove']);
 assert.deepEqual(menuActions('wecom-hq-quote'),['task','share','move','favorite','download','remove']);

 /* Dismissing the lightweight alert hides it across team spaces for the session */
 click('[data-wecom-dismiss-alert]',{wecomDismissAlert:''});
 assert.doesNotMatch(teamView.innerHTML,/library-wecom-alert/);

 /* Opening a WeCom document opens read-only snapshot preview with 仅查看 tag, 打开原文档 ↗, and no 编辑 button */
 const editor=nodes.find(n=>n.className==='library-preview');
 editor.contains=()=>true;editor.lastElementChild={setAttribute(){}};
 click('[data-library-open]',{libraryOpen:'wecom-hq-sop'});
 assert.match(editor.innerHTML,/workspace-tab-title[^>]*>2026Q2 门店巡检 SOP<\/span><span class="workspace-tab-readonly-tag">仅查看<\/span><button[^>]*class="workspace-tab-close"/);
 assert.match(editor.innerHTML,/打开原文档[\s\S]*?↗/);
 assert.doesNotMatch(editor.innerHTML,/data-library-edit/);

 /* Non-WeCom document preview tab does not show 仅查看 tag */
 click('[data-library-open]',{libraryOpen:'file-0'});
 assert.doesNotMatch(editor.innerHTML,/workspace-tab-readonly-tag/);
});

test('Upload progress panel merges concurrent WeCom imports and local file uploads in both directions',()=>{
 let clock=1000,intervalFn=null;
 const timeouts=[];
 function makeEl(){
  const sub={};
  let text='';
  return {
   dataset:{},attrs:{},style:{setProperty(k,v){this[k]=v}},listeners:{},children:[],hidden:false,open:false,disabled:false,innerHTML:'',
   get textContent(){return text},
   set textContent(v){text=String(v);this.children=[]},
   classList:{add(){},remove(){},toggle(){}},
   setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},
   addEventListener(k,v){this.listeners[k]=v},
   appendChild(c){this.children.push(c);return c},
   replaceChildren(){this.children=[];this.innerHTML=''},
   contains(){return false},focus(){},blur(){},showModal(){this.open=true},close(){this.open=false},
   querySelector(s){return sub[s]||(sub[s]=makeEl())}
  };
 }
 const host=makeEl(),progressHost=makeEl();
 const ctx={
  performance:{now:()=>clock},
  setInterval(fn){intervalFn=fn;return 77},
  clearInterval(){intervalFn=null},
  setTimeout(fn,ms){const t={fn,at:clock+ms,cleared:false};timeouts.push(t);return t},
  clearTimeout(t){if(t)t.cleared=true},
  document:{activeElement:null,createElement:()=>makeEl()}
 };
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('library-upload-demo.js','utf8'),ctx);
 const committedLocal=[],committedWeCom=[];
 const demo=ctx.CatPawLibraryUploadDemo.create({
  host,progressHost,fileIcon:()=>'<img alt="">',
  samples:[{name:'周末午市接待指引.md',size:1400}],
  commit(list){committedLocal.push(...list);return list},
  viewFiles(){}
 });
 const panel=progressHost.children[0];
 const title=panel.querySelector('.upload-progress-title');
 const info=panel.querySelector('.upload-progress-info');
 const files=panel.querySelector('.upload-progress-files');

 /* Direction 1: WeCom import in progress -> user uploads a local file */
 demo.importWeComDocs([
  {name:'排班规范',outcome:'success',wecomAutoSync:true},
  {name:'巡检SOP',outcome:'skipped',reason:'当前资料库已存在该文档'}
 ],{destinationLabel:'烤棠总部资料库',commitTask:t=>{committedWeCom.push(t);return t}});
 assert.equal(panel.dataset.mode,'wecom');
 assert.equal(panel.dataset.state,'importing');
 assert.equal(title.textContent,'上传中');
 assert.equal(info.textContent,'已上传 0/2 个任务');
 assert.equal(panel.querySelector('.upload-progress-action').textContent,'全部取消上传');
 assert.equal(files.children[0].dataset.state,'importing','first WeCom row is the active one');
 assert.equal(files.children[0].querySelector('.upload-progress-detail').textContent,'正在上传…');
 assert.equal(files.children[1].dataset.state,'queued','waiting WeCom rows use lightweight queued copy');
 assert.equal(files.children[1].querySelector('.upload-progress-detail').textContent,'排队中');

 clock+=500;
 demo.uploadFiles([{name:'高峰候位登记模板.md',size:2400}]);
 assert.equal(panel.dataset.mode,'mixed');
 assert.equal(panel.dataset.state,'uploading');
 assert.equal(title.textContent,'上传中');
 assert.equal(files.children.length,3);
 assert.match(info.textContent,/^已上传 \d+\/\d+ 个任务/);

 /* Advance past WeCom completions while local file is still uploading */
 clock+=1500;
 for(const t of timeouts){if(!t.cleared&&t.at<=clock){t.cleared=true;t.fn();}}
 intervalFn();
 assert.equal(panel.dataset.mode,'mixed');
 assert.equal(title.textContent,'上传中');
 assert.equal(committedWeCom.length,1);
 assert.equal(files.children[0].querySelector('.upload-progress-trailing').hidden,true,'imported WeCom row hides trailing badge');
 assert.equal(files.children[0].querySelector('.upload-progress-detail').textContent,'上传完成');
 assert.equal(files.children[1].querySelector('.upload-progress-trailing').hidden,true,'skipped WeCom row hides trailing badge');

 /* Finish local file upload -> unified summary (skipped items are not counted as failures) */
 clock+=2000;
 intervalFn();
 assert.equal(panel.dataset.mode,'mixed');
 assert.equal(panel.dataset.state,'complete');
 assert.equal(title.textContent,'全部上传成功');
 assert.equal(info.textContent,'已上传 2/3 个任务，共 2.3 KB');
 assert.equal(committedLocal.length,1);

 /* Direction 2: Local file upload in progress -> user starts WeCom import */
 demo.uploadFiles([{name:'新店开业清单.md',size:2000}]);
 assert.equal(panel.dataset.mode,undefined);
 assert.equal(title.textContent,'上传中');
 assert.equal(files.children.length,1,'new batch clears previously finished batch');

 clock+=400;
 demo.importWeComDocs([{name:'冷链巡查表',outcome:'success'}],{destinationLabel:'烤棠总部资料库',commitTask:t=>t});
 assert.equal(panel.dataset.mode,'mixed');
 assert.equal(title.textContent,'上传中');
 assert.equal(files.children.length,2);

 clock+=4000;
 for(const t of timeouts){if(!t.cleared&&t.at<=clock){t.cleared=true;t.fn();}}
 if(intervalFn)intervalFn();
 assert.equal(panel.dataset.mode,'mixed');
 assert.equal(panel.dataset.state,'complete');
 assert.equal(title.textContent,'全部上传成功');
 assert.equal(panel.querySelector('.upload-progress-fill').style.width,'100%');
 assert.match(info.textContent,/^已上传 2\/2 个任务，共 /);

 /* WeCom failed count ignores skipped items; summary strip reports uploaded count only */
 demo.importWeComDocs([
  {name:'权限受限文档',outcome:'error',reason:'原文档已关闭导出权限'},
  {name:'重复文档',outcome:'skipped',reason:'当前资料库已存在该文档'},
  {name:'可导入文档',outcome:'success',size:1024}
 ],{destinationLabel:'烤棠总部资料库',commitTask:t=>t});
 assert.equal(title.textContent,'上传中');
 clock+=3000;
 for(const t of timeouts){if(!t.cleared&&t.at<=clock){t.cleared=true;t.fn();}}
 assert.equal(panel.dataset.mode,'wecom');
 assert.equal(panel.dataset.state,'mixed');
 assert.equal(title.textContent,'上传失败');
 assert.equal(info.textContent,'已上传 1/3 个任务，共 1 KB');

 /* WeCom all-skipped batch has no failures -> completed title and zero uploaded count */
 demo.importWeComDocs([
  {name:'已存在A',outcome:'skipped'},
  {name:'已存在B',outcome:'skipped'}
 ],{destinationLabel:'烤棠总部资料库',commitTask:t=>t});
 clock+=1500;
 for(const t of timeouts){if(!t.cleared&&t.at<=clock){t.cleared=true;t.fn();}}
 assert.equal(panel.dataset.state,'complete');
 assert.equal(title.textContent,'上传完成');
 assert.equal(info.textContent,'已上传 0/2 个任务');

 /* Per-row hover cancel removes individual active task and closes panel if last task is cancelled */
 demo.uploadFiles([{name:'待取消A.md',size:2000},{name:'待保留B.md',size:2000}]);
 assert.equal(title.textContent,'上传中');
 files.children[0].querySelector('.upload-progress-cancel').onclick();
 assert.equal(files.children.length,1);
 assert.equal(title.textContent,'上传中');
 files.children[0].querySelector('.upload-progress-cancel').onclick();
 assert.equal(panel.hidden,true);
});

test('Failed upload rows and the summary strip both expose text-style retry actions',()=>{
 let clock=1000,intervalFn=null;
 const timeouts=[];
 function makeEl(){
  const sub={};
  let text='';
  return {
   dataset:{},attrs:{},style:{setProperty(k,v){this[k]=v}},listeners:{},children:[],hidden:false,open:false,disabled:false,innerHTML:'',
   get textContent(){return text},
   set textContent(v){text=String(v);this.children=[]},
   classList:{add(){},remove(){},toggle(){}},
   setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},
   addEventListener(k,v){this.listeners[k]=v},
   appendChild(c){this.children.push(c);return c},
   replaceChildren(){this.children=[];this.innerHTML=''},
   contains(){return false},focus(){},blur(){},showModal(){this.open=true},close(){this.open=false},
   querySelector(s){return sub[s]||(sub[s]=makeEl())}
  };
 }
 const host=makeEl(),progressHost=makeEl();
 const ctx={
  performance:{now:()=>clock},
  setInterval(fn){intervalFn=fn;return 77},
  clearInterval(){intervalFn=null},
  setTimeout(fn,ms){const t={fn,at:clock+ms,cleared:false};timeouts.push(t);return t},
  clearTimeout(t){if(t)t.cleared=true},
  document:{activeElement:null,createElement:()=>makeEl()}
 };
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('library-upload-demo.js','utf8'),ctx);
 const demo=ctx.CatPawLibraryUploadDemo.create({
  host,progressHost,fileIcon:()=>'<img alt="">',
  samples:[{name:'本地.md',size:1200}],
  commit(list){return list},viewFiles(){}
 });
 const panel=progressHost.children[0];
 const title=panel.querySelector('.upload-progress-title');
 const info=panel.querySelector('.upload-progress-info');
 const files=panel.querySelector('.upload-progress-files');
 const action=panel.querySelector('.upload-progress-action');

 /* WeCom failed item shows a row-level 重试 text button plus summary 重试 action */
 demo.importWeComDocs([{name:'权限受限文档',outcome:'error',reason:'原文档已关闭导出权限'}],{commitTask:t=>t});
 clock+=2000;
 for(const t of timeouts){if(!t.cleared&&t.at<=clock){t.cleared=true;t.fn();}}
 assert.equal(panel.dataset.state,'error');
 assert.equal(title.textContent,'上传失败');
 assert.equal(action.hidden,false);
 assert.equal(action.textContent,'全部重试');
 const trailing=files.children[0].querySelector('.upload-progress-trailing');
 assert.equal(trailing.hidden,false);
 assert.match(trailing.innerHTML,/class="upload-progress-retry">重试</);

 /* Row-level retry puts the failed doc back into uploading and finishes it */
 trailing.querySelector('.upload-progress-retry').onclick();
 assert.equal(panel.dataset.state,'importing');
 assert.equal(title.textContent,'上传中');
 clock+=2000;
 for(const t of timeouts){if(!t.cleared&&t.at<=clock){t.cleared=true;t.fn();}}
 assert.equal(panel.dataset.state,'complete');
 assert.equal(title.textContent,'全部上传成功');
 assert.equal(action.hidden,true);

 /* Local save failure exposes the same row retry + summary retry actions */
 let failOnce=true;
 demo.uploadFiles([{name:'本地.md',size:1200}],{commit(list){
  if(failOnce){failOnce=false;throw new Error('quota');}
  return list;
 }});
 clock+=4000;
 intervalFn();
 assert.equal(panel.dataset.state,'error');
 assert.equal(title.textContent,'上传失败');
 assert.equal(info.textContent,'已上传 0/1 个任务');
 assert.equal(action.hidden,false);
 assert.equal(action.textContent,'全部重试');
 const localTrailing=files.children[0].querySelector('.upload-progress-trailing');
 assert.match(localTrailing.innerHTML,/class="upload-progress-retry">重试</);
 localTrailing.querySelector('.upload-progress-retry').onclick();
 assert.equal(panel.dataset.state,'complete');
 assert.equal(title.textContent,'全部上传成功');
});

test('Team spaces expose column visibility picker on files tab and preserve hidden columns',()=>{
 const h=setup();
 h.api.open();
 h.click('[data-library-section]',{librarySection:'headquarters'});
 const teamView=h.children['.library-team-view'];
 assert.match(teamView.innerHTML,/team-columns[\s\S]*?data-team-column="author" checked[\s\S]*?更新人/);
 assert.match(teamView.innerHTML,/data-team-column="updated" checked[\s\S]*?修改时间/);
 assert.match(teamView.innerHTML,/data-team-column="size" checked[\s\S]*?大小/);
 assert.match(teamView.innerHTML,/<th scope="col" class="library-author">更新人<\/th>/);
 assert.match(teamView.innerHTML,/<td class="library-author">/);

 /* Unchecking author persists across sort / tab / space switches for that team space */
 h.page.listeners.change({target:{matches:s=>s==='[data-team-column]',dataset:{teamColumn:'author'},checked:false}});
 h.click('[data-library-sort]',{librarySort:'updated'});
 assert.match(teamView.innerHTML,/data-team-column="author"><span>更新人<\/span>/);
 assert.match(teamView.innerHTML,/data-team-column="updated" checked><span>修改时间<\/span>/);

 /* AI 知识 wiki tab hides the table column picker */
 h.click('.library-team-view button',{teamTab:'wiki'});
 assert.doesNotMatch(teamView.innerHTML,/team-columns/);

 /* Read-only team space has its own independent column picker on files tab */
 h.click('[data-library-section]',{librarySection:'training'});
 assert.match(teamView.innerHTML,/team-columns[\s\S]*?data-team-column="author" checked/);
});

test('Library feedback uses unified global Toast (.ds-toast) structure for notifications and undo actions',()=>{
 const h=setup();
 h.api.open();
 assert.match(h.page.innerHTML,/class="ds-toast ds-toast-floating library-feedback"/);
 h.click('[data-library-notifications]',{});
 assert.match(h.children['.library-feedback'].innerHTML,/assets\/toast\/info\.svg[\s\S]*?class="ds-toast-message">暂无新通知<\/p>/);
 h.click('[data-library-more]',{libraryMore:'file-0'});
 h.click('[data-library-action]',{libraryAction:'remove'});
 assert.match(h.children['.library-feedback'].innerHTML,/assets\/toast\/success\.svg[\s\S]*?class="ds-toast-btn">撤销<\/button>/);
});

test('Library lists display bottom pagination, navigate across pages, and hide on empty or wiki views',()=>{
 const extras=Array.from({length:13},(_,i)=>({id:`extra-${i}`,name:`补充资料-${i}.md`,section:'personal',content:'x',updated:i+1,visited:i+1}));
 const h=setup(extras);
 h.api.open();
 const pager=h.children['.library-pagination'];
 assert.equal(pager.hidden,false);
 assert.match(pager.innerHTML,/共 31 个/);
 assert.match(pager.innerHTML,/>1 \/ 2</);
 assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,30);
 h.click('[data-library-page]',{libraryPage:'next'});
 assert.match(pager.innerHTML,/>2 \/ 2</);
 assert.equal((h.children.tbody.innerHTML.match(/<tr>/g)||[]).length,1);
 h.click('[data-library-page]',{libraryPage:'prev'});
 assert.match(pager.innerHTML,/>1 \/ 2</);
 h.click('[data-library-tab]',{libraryTab:'favorites'});
 assert.equal(pager.hidden,true);
 h.click('[data-library-section]',{librarySection:'headquarters'});
 assert.equal(pager.hidden,false);
 assert.match(pager.innerHTML,/共 \d+ 个/);
 h.click('.library-team-view button',{teamTab:'wiki'});
 assert.equal(pager.hidden,true);
});

test('Opening a folder navigates to its secondary list view with breadcrumbs above table header and contextual creation',()=>{
 const h=setup();
 h.api.open();
 h.click('[data-library-section]',{librarySection:'personal'});
 h.click('[data-library-open]',{libraryOpen:'folder-meetings'});
 const heading=h.children['[data-library-heading]'];
 const crumb=h.children['[data-library-breadcrumb]'];
 assert.equal(heading.textContent,'我的资料');
 assert.equal(crumb.hidden,false);
 assert.match(crumb.innerHTML,/data-library-folder=""[^>]*>我的资料<\/button>.*library-crumb-sep.*>会议资料</);
 assert.match(h.children.tbody.innerHTML,/sample-meeting-notes/);
 assert.doesNotMatch(h.children.tbody.innerHTML,/folder-meetings/);
 const dialog=h.nodes.find(n=>n.className==='nocode-rename library-create-dialog');
 const form=dialog.querySelector('form');
 form.elements={name:{focus(){},select(){}}};
 h.click('[data-output-folder]',{});
 assert.match(dialog.innerHTML,/创建位置： 我的资料 \/ 会议资料/);
 form.onsubmit({preventDefault(){}});
 const created=JSON.parse(h.ctx.localStorage.getItem('catpaw-library-files')).find(f=>f.parentId==='folder-meetings'&&f.kind==='folder');
 assert.ok(created);
 h.click('[data-library-folder]',{libraryFolder:''});
 assert.equal(heading.textContent,'我的资料');
 assert.equal(crumb.hidden,true);
 assert.match(h.children.tbody.innerHTML,/folder-meetings/);
});
