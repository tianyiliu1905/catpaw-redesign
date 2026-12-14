const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(savedItems){
 const nodes=[],children={},edited=[];
 function node(){return {hidden:false,value:'',innerHTML:'',style:{},attrs:{},listeners:{},offsetHeight:90,classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.listeners[k]=v},appendChild(){},focus(){},getBoundingClientRect:()=>({left:0,top:0,right:800,bottom:500,width:800,height:500}),querySelectorAll:()=>[],querySelector:s=>children[s]||(children[s]=node())}}
 const nav=node(),rail=node(),host=node();let opened=0,created=0;
 const ctx={localStorage:{getItem:()=>savedItems?JSON.stringify(savedItems):null,setItem(key,value){savedItems=JSON.parse(value)}},clearTimeout(){},setTimeout(){return 1},crypto:{randomUUID:()=>String(nodes.length)},document:{getElementById:()=>nav,querySelector:()=>rail,querySelectorAll:()=>[],createElement(){const n=node();nodes.push(n);return n}}};
 ctx.CatPawToast={
  feedback(message,icon){ctx.notice={message,icon};},
  removed(names,restore){ctx.notice={names,restore};}
 };
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('nocode-page.js','utf8'),ctx);
 const api=ctx.CatPawNoCodePage.create({host,onOpen(){opened++},onCreate(){created++},onEdit(item){edited.push(item)}}),page=nodes[0];
 function click(selector,dataset,cardId){
  const target={dataset,setAttribute(){},getBoundingClientRect:()=>({left:0,top:0,right:100,bottom:40})};
  const card=cardId&&{querySelector:s=>s==='[data-nocode-open]'?{dataset:{nocodeOpen:cardId}}:null};
  page.listeners.click({target:{closest:s=>s===selector?target:s==='.nocode-card'?card:null}});
 }
 return {ctx,api,page,nav,children,click,edited,get opened(){return opened},get created(){return created}};
}
test('fifth entry renders seven original gallery cards and create returns to conversation flow',()=>{
 const h=setup();h.api.open();assert.equal(h.opened,1);assert.equal(h.nav.attrs['aria-current'],'page');assert.equal(h.page.hidden,false);
 assert.equal((h.children['.nocode-grid'].innerHTML.match(/class="nocode-card"/g)||[]).length,7);
 h.children.input.value='不存在';h.children.input.listeners.input();assert.ok(h.children['.nocode-grid'].innerHTML.includes('没有找到'));
 h.click('[data-nocode-create]',{});assert.equal(h.created,1);assert.equal(h.page.hidden,true);
});
test('more menu duplicates and recoverably removes entries',()=>{
 const h=setup();h.api.open();h.click('[data-nocode-more]',{nocodeMore:'site-0'},'site-0');h.click('[data-nocode-action]',{nocodeAction:'duplicate'});
 assert.equal((h.children['.nocode-grid'].innerHTML.match(/class="nocode-card"/g)||[]).length,8);
 h.click('[data-nocode-more]',{nocodeMore:'site-0'});h.click('[data-nocode-action]',{nocodeAction:'remove'});
 assert.equal((h.children['.nocode-grid'].innerHTML.match(/class="nocode-card"/g)||[]).length,7);
 h.ctx.notice.restore();assert.equal((h.children['.nocode-grid'].innerHTML.match(/class="nocode-card"/g)||[]).length,8);
 assert.equal(h.edited.length,0);
});
test('opening a saved card passes its site content and gallery cover to the editor',()=>{
 const item={id:'saved-site',name:'门店看板',type:'网站',image:'eadf3.png',html:'<h1>门店看板</h1>',updated:12};
 const h=setup([item]);
 h.api.open();
 h.click('[data-nocode-open]',{nocodeOpen:item.id});
 assert.equal(h.page.hidden,true);
 assert.equal(h.edited.length,1);
 const {id,name,html,image,thumbnail}=h.edited[0];
 assert.deepEqual({id,name,html,image},{id:item.id,name:item.name,html:item.html,image:item.image});
 assert.equal(thumbnail,'assets/nocode-page/eadf3.png');
});
test('the card title opens the same site editor as its thumbnail',()=>{
 const h=setup();h.api.open();
 h.click('h2',{},'site-1');
 assert.equal(h.page.hidden,true);
 assert.equal(h.edited[0].id,'site-1');
 assert.equal(h.edited[0].thumbnail,'assets/nocode-page/eadf3.png');
});
test('reopening the gallery restores edited starter copy and imported HTML by site ID',()=>{
 const imported={id:'import',name:'Example',type:'网站',updated:0,html:'<p>Original</p>'};
 const starter={id:'starter',name:'Example',type:'网站',updated:0,image:'68077.png'};
 const gallery=setup([starter,imported]);
 gallery.api.saveSiteContent({...starter,textEdits:{2:'',4:'<new copy>'}});
 gallery.api.saveSiteContent({...imported,html:'<p>New &amp; improved</p>'});
 const saved=JSON.parse(gallery.ctx.localStorage.getItem('catpaw-nocode-items'));
 const reopened=setup(saved);
 for(const id of [starter.id,imported.id])reopened.click('[data-nocode-open]',{nocodeOpen:id});
 assert.deepEqual({...reopened.edited[0].textEdits},{2:'',4:'<new copy>'});
 assert.equal(reopened.edited[0].html,undefined);
 assert.equal(reopened.edited[1].html,'<p>New &amp; improved</p>');
 assert.equal(reopened.edited[1].textEdits,undefined);
});
test('type, search and updated ordering preserve the gallery records',()=>{
 const h=setup();const items=[{name:'A',type:'网站',updated:1},{name:'B',type:'应用',updated:3},{name:'C',type:'网站/应用',updated:2},{name:'D',type:'网站',updated:5,deleted:true}];
 const result=h.ctx.CatPawNoCodePage.filterItems(items,'','网站');assert.deepEqual(Array.from(result,x=>x.name),['C','A']);assert.equal(items.length,4);
 assert.equal(h.ctx.CatPawNoCodePage.filterItems(items,'b').length,1);
});
test('design thumbnails and toolbar icons exist locally; no temporary URLs remain',()=>{
 const source=fs.readFileSync('nocode-page.js','utf8');for(const name of new Set([...source.matchAll(/['"]([a-z0-9]+\.(?:svg|png))['"]/g)].map(x=>x[1])))assert.ok(fs.statSync('assets/nocode-page/'+name).size>0,name);
 assert.ok(!source.includes('figma.com/api'));
 const html=fs.readFileSync('index.html','utf8');assert.ok(html.includes('id="nocodePageNav"'));assert.match(html,/src="\.\/catpaw-cloud\.js[?"]/);
 const loader=fs.readFileSync('catpaw-cloud.js','utf8');
 const scripts=loader.match(/var APP_SCRIPTS = \[([\s\S]*?)\];/)[1];
 const filenames=Array.from(scripts.matchAll(/'\.\/([^'?]+)(?:\?[^']*)?'/g),match=>match[1]);
 assert.ok(filenames.includes('library-upload-demo.js')&&filenames.indexOf('library-upload-demo.js')<filenames.indexOf('library-page.js'));
 for(const dependency of ['nocode-page.js','nocode-editor.js','nocode-composer.js','library-page.js']){
  assert.ok(filenames.includes(dependency)&&filenames.indexOf(dependency)<filenames.indexOf('app.js'),dependency+' must load before app.js');
 }
});
