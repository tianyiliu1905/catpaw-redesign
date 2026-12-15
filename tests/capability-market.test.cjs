const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(){
 const created=[],nav={attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.listeners[k]=v}};
 function node(){return {hidden:false,open:false,value:'',innerHTML:'',attrs:{},listeners:{},parentElement:{classList:{toggle(){}}},classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.listeners[k]=v},appendChild(){},scrollBy(){},showModal(){this.open=true},close(){this.open=false},getAttribute(k){return this.attrs[k]}}}
 const rail=node(),children={};const host=node();let opened=0,used=null;const owned=[];
 const ctx={localStorage:{getItem:()=>null,setItem(){}},clearTimeout(){},setTimeout(){return 1},document:{getElementById:()=>nav,querySelector:()=>rail,querySelectorAll:()=>[],createElement(){const n=node();n.querySelector=selector=>children[selector]||(children[selector]=node());n.querySelectorAll=()=>[];created.push(n);return n}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('expert-team-catalog.js','utf8'),ctx);vm.runInContext(fs.readFileSync('capability-market.js','utf8'),ctx);
 const app=ctx.CatPawCapabilityMarket.create({host,onOpen(){opened++},getOwned:()=>owned,onInstall:item=>owned.push(item.name),onUse:item=>used=item,getOtherItems:()=>[]});
 const page=created[0];
 function click(selector,dataset){page.listeners.click({target:{closest:s=>s===selector?{dataset}:null}})}
 return {ctx,app,page,created,children,nav,owned,click,get opened(){return opened},get used(){return used}};
}
test('capability marketplace opens with original cards and closes without losing its owned list',()=>{
 const h=setup();h.app.open();assert.equal(h.opened,1);assert.equal(h.page.hidden,false);assert.equal(h.nav.attrs['aria-current'],'page');
 assert.equal((h.children['.market-cards'].innerHTML.match(/class="market-card"/g)||[]).length,6);
 const recommendations = Array.from(h.ctx.CatPawExpertTeams);
 const teamNames = ['商圈选址专家团','市场调研团'];
 const featuredHtml = h.children['.market-featured-track'].innerHTML;
 assert.match(featuredHtml,/data-market-detail="商圈选址专家团" aria-haspopup="dialog">商圈选址专家团<\/button><span class="market-team-badge" role="img" aria-label="专家团" title="专家团"><svg class="market-team-badge-icon"/);
 assert.ok(featuredHtml.includes('src="assets/expert-teams/group-portraits/location-assessment-v1.png"'));
 assert.match(featuredHtml, /<div class="market-feature-intro">[\s\S]*?<p>[^<]+<\/p>\s*<\/div><\/div>\s*<button type="button" class="market-install catpaw-primary-small" data-market-install="[^"]+">安装<\/button>\s*<div class="market-badges"><span class="market-badge market-badge-status/);
 assert.ok(featuredHtml.includes('market-badge-status free') && featuredHtml.includes('a2aec.svg') && featuredHtml.includes('限免'));
 assert.ok(featuredHtml.includes('market-badge-auth') && featuredHtml.includes('4a050.svg') && featuredHtml.includes('需授权'));
 const allCards = h.children['.market-cards'].innerHTML;
 assert.ok(featuredHtml.includes('market-badge-divider') && allCards.includes('market-badge-divider'));
 const teamFilter = {target:{dataset:{expertType:'team'}}};
 h.page.listeners.change(teamFilter);
 const cards = h.children['.market-cards'].innerHTML;
 assert.deepEqual(Array.from(cards.matchAll(/data-market-item="([^"]+)"/g),match=>match[1]),teamNames);
 for(const choice of recommendations) {
   assert.ok(allCards.includes('src="'+choice.image+'"'));
   assert.ok(allCards.includes(choice.reason));
   assert.ok(fs.statSync(choice.image).size>0);
 }
 h.page.listeners.change({target:{dataset:{expertType:'expert'}}});
 assert.ok(h.children['.market-cards'].innerHTML.includes('data-market-item="经营分析专家"'));
 h.page.listeners.change({target:{dataset:{expertType:'all'}}});
 h.click('[data-market-source]',{marketSource:'enterprise'});
 assert.ok(h.children['.market-cards'].innerHTML.includes('企业微信助手'));assert.ok(!h.children['.market-cards'].innerHTML.includes('美团本地生活'));
 h.click('[data-market-install]',{marketInstall:'企业微信助手'});assert.ok(h.owned.includes('企业微信助手'));
 h.click('[data-market-source]',{marketSource:'installed'});assert.equal((h.children['.market-cards'].innerHTML.match(/class="market-card"/g)||[]).length,1);
 h.click('[data-market-install]',{marketInstall:'企业微信助手'});assert.equal(h.used.name,'企业微信助手');assert.equal(h.page.hidden,true);
});
test('search, category filtering and empty states are functional',()=>{
 const h=setup();h.app.open();h.click('[data-market-source]',{marketSource:'market'});const search=h.children.input;
 search.value='PPT';search.listeners.input();assert.ok(h.children['.market-cards'].innerHTML.includes('PPT 制作专家'));assert.ok(!h.children['.market-cards'].innerHTML.includes('企业微信助手'));
 search.value='不存在';search.listeners.input();assert.ok(h.children['.market-cards'].innerHTML.includes('没有找到匹配的专家'));
 search.value='';search.listeners.input();h.click('[data-market-category]',{marketCategory:'投资理财'});assert.equal((h.children['.market-cards'].innerHTML.match(/class="market-card"/g)||[]).length,2);
 h.click('[data-market-kind]',{marketKind:'skill'});assert.equal(search.placeholder,'搜索技能');assert.equal(h.children['.market-featured'].hidden,true);
});
test('every referenced Figma source asset is local and nonempty',()=>{
 const source=fs.readFileSync('capability-market.js','utf8');
 const names=new Set([...source.matchAll(/['"]([a-z0-9]+\.(?:svg|png))['"]/g)].map(m=>m[1]));
 for(const name of names)assert.ok(fs.statSync('assets/capability-market/'+name).size>0,name);
 assert.ok(!source.includes('figma.com/api'));
});
test('long team titles use trailing ellipsis while keeping the team badge always visible',()=>{
 const css=fs.readFileSync('capability-market.css','utf8');
 assert.match(css,/\.market-feature-intro h3:has\(\.market-team-badge\),\.market-card h3:has\(\.market-team-badge\)\{display:flex;align-items:center;gap:6px\}/);
 assert.match(css,/\.market-team-badge\{[^}]*flex:none/);
 assert.match(css,/\.market-detail-trigger\s*\{[^}]*min-width:0;[^}]*overflow:hidden;\s*text-overflow:ellipsis;\s*white-space:nowrap/);
});
test('detail dialog header shows team and status badges beside title',()=>{
 const h=setup();h.app.open();
 const detail=h.created[2];
 h.click('[data-market-detail]',{marketDetail:'市场调研团'});
 assert.match(detail.innerHTML,/<h2 id="market-detail-title">市场调研团<\/h2><div class="market-detail-head-badges"><span class="market-team-badge" role="img" aria-label="专家团" title="专家团"><svg class="market-team-badge-icon"[\s\S]*?<\/svg><\/span><span class="market-badge market-badge-status ">可使用<\/span><\/div>/);
 h.click('[data-market-detail]',{marketDetail:'商圈选址专家团'});
 assert.match(detail.innerHTML,/<h2 id="market-detail-title">商圈选址专家团<\/h2><div class="market-detail-head-badges"><span class="market-team-badge" role="img" aria-label="专家团" title="专家团"><svg class="market-team-badge-icon"[\s\S]*?<\/svg><\/span><span class="market-badge market-badge-status free">/);
 assert.ok(detail.innerHTML.includes('class="market-team-member-copy"') && detail.innerHTML.includes('class="market-detail-expand market-team-member-expand"'));
 h.click('[data-market-detail]',{marketDetail:'美团本地生活'});
 assert.ok(detail.innerHTML.includes('<h2 id="market-detail-title">美团本地生活</h2><div class="market-detail-head-badges">'));
 assert.ok(!detail.innerHTML.includes('market-team-badge') && detail.innerHTML.includes('限免') && detail.innerHTML.includes('需授权'));
 assert.ok(detail.innerHTML.includes('class="market-detail-meta"') && detail.innerHTML.includes('@CatPaw') && detail.innerHTML.includes('v2.0') && detail.innerHTML.includes('安装次数 200'));
});
