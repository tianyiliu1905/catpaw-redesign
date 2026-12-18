/* Continuous portfolio reading, using the existing content and scene renderers. */
(function(){
  const original=CatPawStrategyJournal.create;
  CatPawStrategyJournal.create=function(options){
    if(!document.documentElement.classList.contains('case-study-view'))return original(options);
    const {stage,canvas,pages,slides,ranges,onChange,onLayout,initialIndex}=options;
    document.body.insertAdjacentHTML('afterbegin','<header class="case-tools"><a href="#evolution">CATPAW / 设计策略</a><a href="./index.html" target="_blank" rel="noopener">打开 Demo ↗</a></header><nav class="case-nav" aria-label="项目章节"></nav>');
    const nav=document.querySelector('.case-nav');
    const entries=[['项目背景',0],['设计总览',slides.findIndex(s=>s.kind==='overview')],...ranges.map((r,i)=>[['发起任务','推进任务','协作迭代'][i],r.start])];
    entries.forEach(([label,index])=>{if(index<0)return;const a=document.createElement('a');a.href='#'+slides[index].no;a.textContent=label;nav.append(a);});
    let active=-1,queued=false;
    pages.forEach((page,i)=>{
      page.classList.add('case-section');
      page.querySelectorAll('.design-slot .demo-slot-body iframe[data-src]').forEach(frame=>{
        const src=new URL(frame.dataset.src,document.baseURI);
        src.searchParams.set('slideBackdrop','outer');
        frame.dataset.src=src.href;
      });
      page.dataset.caseIndex=i;
      const alias=document.createElement('span');alias.id=slides[i].no;alias.className='case-anchor';page.prepend(alias);
      if(slides[i].kind==='chapter')page.classList.add('case-chapter');
      const routeMap=page.querySelector('.interruption-route-map');
      if(routeMap){
        const design=page.querySelector('.design-slot');
        const comparison=document.createElement('div');
        comparison.className='interruption-comparison';
        design.before(comparison);
        comparison.append(routeMap,design);
      }
    });
    const carouselRows=[];
    const slideToCarousel=new Map();
    const PLAYBACK_RATE=window.CatPawStrategyScenes?.playbackRate||1;
    const END_HOLD_MS=Math.round(2200/PLAYBACK_RATE);
    function sceneDuration(sceneName){
      const steps=window.CatPawStrategyScenes?.scenes?.[sceneName];
      if(!Array.isArray(steps)||steps.length<=1)return 0;
      const scale=window.CatPawStrategyScenes?.stepHold||(ms=>Math.round(ms/PLAYBACK_RATE));
      const base=steps.reduce((total,step)=>total+(step.hold?scale(Number(step.hold)):0),0);
      return base>0?base+END_HOLD_MS:0;
    }
    function slidePlaybackDuration(page){
      const frames=[...page.querySelectorAll('.demo-viewport iframe[data-scene]')];
      if(!frames.length)return 0;
      return Math.max(0,...frames.map(frame=>sceneDuration(frame.dataset.scene)));
    }
    function stopCarouselProgress(ctrl,{keepCurrent=false}={}){
      if(!ctrl)return;
      if(ctrl.animation){ctrl.animation.cancel();ctrl.animation=null;}
      clearTimeout(ctrl.timer);ctrl.timer=0;
      ctrl.playing=false;
      ctrl.playingPage=null;
      ctrl.barEl.classList.remove('is-playing');
      ctrl.fills.forEach(fill=>{fill.style.transform='';});
      if(!keepCurrent){
        ctrl.segments.forEach(seg=>seg.classList.remove('is-current'));
      }
    }
    function syncCarouselActive(activePage){
      carouselRows.forEach(ctrl=>{
        ctrl.manualSeek=false;
        const idx=ctrl.items.indexOf(activePage);
        if(idx<0){
          stopCarouselProgress(ctrl,{keepCurrent:false});
          return;
        }
        stopCarouselProgress(ctrl,{keepCurrent:true});
        ctrl.segments.forEach((seg,i)=>seg.classList.toggle('is-current',i===idx));
      });
    }
    function startSlideProgress(page){
      const ctrl=slideToCarousel.get(page);
      if(!ctrl||document.hidden)return;
      const idx=ctrl.items.indexOf(page);
      const duration=slidePlaybackDuration(page);
      if(idx<0||duration<=0)return;
      stopCarouselProgress(ctrl,{keepCurrent:true});
      ctrl.segments.forEach((seg,i)=>seg.classList.toggle('is-current',i===idx));
      const fill=ctrl.fills[idx];
      ctrl.playing=true;
      ctrl.playingPage=page;
      ctrl.barEl.classList.add('is-playing');
      function finishAndAdvance(){
        ctrl.animation=null;
        ctrl.timer=0;
        ctrl.playing=false;
        ctrl.playingPage=null;
        ctrl.barEl.classList.remove('is-playing');
        fill.style.transform='';
        if(pages[active]!==page||document.hidden||ctrl.items.length<2||!ctrl.row)return;
        const nextIdx=(idx+1)%ctrl.items.length;
        const nextPage=ctrl.items[nextIdx];
        const targetLeft=Math.max(0,nextPage.offsetLeft-ctrl.items[0].offsetLeft);
        releaseWheelRow();
        ctrl.row.scrollTo({left:targetLeft,behavior:'smooth'});
      }
      if(typeof fill.animate==='function'){
        const animation=fill.animate(
          [{transform:'scaleX(0)'},{transform:'scaleX(1)'}],
          {duration,easing:'linear',fill:'forwards'}
        );
        ctrl.animation=animation;
        animation.onfinish=()=>{
          if(ctrl.animation!==animation)return;
          animation.cancel();
          finishAndAdvance();
        };
      }else{
        fill.style.transform='scaleX(1)';
        ctrl.timer=setTimeout(finishAndAdvance,duration);
      }
    }
    function mountCarouselBars(){
      const processSlide=canvas.querySelector('#slide-2\\.1');
      if(processSlide){
        const processHeader=processSlide.querySelector('.process-pair > .process-header');
        if(processHeader){
          const barEl=document.createElement('div');
          barEl.className='case-carousel-bar';
          barEl.setAttribute('role','group');
          barEl.setAttribute('aria-label','按任务阶段切换信息重点 播放进度');
          const segment=document.createElement('button');
          segment.type='button';
          segment.className='case-carousel-segment';
          segment.setAttribute('aria-label','重播三阶段同步演示');
          segment.title='重播三阶段同步演示';
          const track=document.createElement('span');
          track.className='case-carousel-track';
          const fill=document.createElement('span');
          fill.className='case-carousel-fill';
          track.append(fill);
          segment.append(track);
          barEl.append(segment);
          processHeader.prepend(barEl);
          const ctrl={
            row:null,
            items:[processSlide],
            barEl,
            segments:[segment],
            fills:[fill],
            playing:false,
            playingPage:null,
            manualSeek:false,
            animation:null,
            timer:0,
          };
          segment.addEventListener('click',()=>{
            ctrl.manualSeek=false;
            const frame=processSlide.querySelector('.demo-viewport iframe[data-scene]');
            if(frame?.dataset.connected==='true'){
              frame.contentWindow?.postMessage({type:'catpaw:scene-activate',scene:frame.dataset.scene},'*');
            }else if(slidePlaybackDuration(processSlide)>0){
              startSlideProgress(processSlide);
            }
          });
          processSlide.addEventListener('click',event=>{
            if(!event.target.closest('[data-process-frame]'))return;
            ctrl.manualSeek=true;
            stopCarouselProgress(ctrl,{keepCurrent:true});
          });
          carouselRows.push(ctrl);
          slideToCarousel.set(processSlide,ctrl);
        }
      }
      carouselRows.forEach(ctrl=>{
        const {row,items}=ctrl;
        if(!row||items.length<2)return;
        const barEl=document.createElement('div');
        barEl.className='case-carousel-bar';
        barEl.setAttribute('role','group');
        barEl.setAttribute('aria-label',`${row.getAttribute('aria-label')||'演示轮播'} 播放进度`);
        const segments=[];
        const fills=[];
        items.forEach((targetPage,segIndex)=>{
          targetPage.querySelectorAll('.action-detail > .label').forEach(label=>{
            if(/设计动作\s*\d+(?:\.\d+)*/.test(label.textContent))label.remove();
          });
          targetPage.querySelectorAll('.mainline > span').forEach(span=>{
            if(/设计动作\s*\d+(?:\.\d+)*/.test(span.textContent)){
              const cleaned=span.textContent.replace(/\s*·\s*设计动作\s*\d+(?:\.\d+)*/,'').replace(/设计动作\s*\d+(?:\.\d+)*/,'').trim();
              if(cleaned)span.textContent=cleaned;
              else span.remove();
            }
          });
          const segment=document.createElement('button');
          segment.type='button';
          segment.className='case-carousel-segment';
          const targetTitle=targetPage.querySelector('.action-detail h3')?.textContent?.trim()
            ||targetPage.querySelector('.mainline span')?.textContent?.trim()
            ||`第 ${segIndex+1} 项`;
          segment.setAttribute('aria-label',`第 ${segIndex+1} / ${items.length} 项：${targetTitle}`);
          segment.title=targetTitle;
          const track=document.createElement('span');
          track.className='case-carousel-track';
          const fill=document.createElement('span');
          fill.className='case-carousel-fill';
          track.append(fill);
          segment.append(track);
          segment.addEventListener('click',()=>{
            releaseWheelRow();
            if(pages[active]===targetPage){
              const frames=[...targetPage.querySelectorAll('.demo-viewport iframe[data-scene]')];
              let sent=false;
              frames.forEach(frame=>{
                if(frame.dataset.connected==='true'){
                  sent=true;
                  frame.contentWindow?.postMessage({type:'catpaw:scene-activate',scene:frame.dataset.scene},'*');
                }
              });
              if(!sent&&slidePlaybackDuration(targetPage)>0)startSlideProgress(targetPage);
              return;
            }
            const targetLeft=Math.max(0,targetPage.offsetLeft-items[0].offsetLeft);
            row.scrollTo({left:targetLeft,behavior:'smooth'});
          });
          barEl.append(segment);
          segments.push(segment);
          fills.push(fill);
        });
        row.before(barEl);
        ctrl.barEl=barEl;
        ctrl.segments=segments;
        ctrl.fills=fills;
        items.forEach(page=>slideToCarousel.set(page,ctrl));
      });
    }
    function createActionRow(items,label){
      const row=document.createElement('div');
      row.className='case-action-row';
      row.tabIndex=0;
      row.setAttribute('role','region');
      row.setAttribute('aria-label',label);
      items[0].before(row);
      row.append(...items);
      row.addEventListener('scroll',scheduleTrack,{passive:true});
      carouselRows.push({
        row,
        items,
        barEl:null,
        segments:[],
        fills:[],
        playing:false,
        playingPage:null,
        animation:null,
        timer:0,
      });
      return row;
    }
    function createTitledActionRow(items,label){
      const row=createActionRow(items,label);
      const intro=document.createElement('header');
      intro.className='slide';
      intro.append(items[0].querySelector('.mainline'),items[0].querySelector('h1'));
      row.before(intro);
      items.slice(1).forEach(page=>page.querySelectorAll('.mainline,h1').forEach(node=>node.remove()));
      const copyBlocks=items.map(page=>page.querySelector('.left-content'));
      const alignDemos=new ResizeObserver(()=>{
        const height=Math.max(...copyBlocks.map(block=>block.offsetHeight));
        copyBlocks.forEach(block=>{block.style.marginBottom=(28+height-block.offsetHeight)+'px';});
      });
      copyBlocks.forEach(block=>alignDemos.observe(block));
    }
    createTitledActionRow(pages.filter((_,i)=>slides[i].pointNo==='1.1'),'直观了解功能 · 左右滑动查看任务入口和案例成品');
    const processActions=pages.filter((_,i)=>{
      const slide=slides[i];
      return slide.pointNo==='2.1'&&slide.kind==='action';
    });
    createTitledActionRow(processActions,'清晰掌握进展 · 左右滑动查看工作初始、工作中、后台运行和工作结束');
    const recoveryActions=pages.filter((_,i)=>slides[i].pointNo==='2.3'&&slides[i].kind==='action');
    createActionRow(recoveryActions,'顺畅恢复任务 · 左右滑动查看三个设计动作');

    const interruptionPages=pages.filter(page=>page.classList.contains('interruption-action-slide'));
    const interruptionRow=createActionRow(interruptionPages,'灵活调整方向 · 左右滑动查看三个设计动作');
    interruptionRow.classList.add('case-interruption-row');
    const sharedConcern=interruptionPages[0].querySelector('.user-concern');
    sharedConcern.classList.add('case-interruption-concern');
    sharedConcern.querySelector('p').textContent='“我想随时暂停看看进度再继续，漏了要求也能先记下来，或者让它马上按新要求做。”';
    interruptionRow.before(sharedConcern);
    interruptionPages.forEach(page=>{
      page.querySelectorAll(':scope > .mainline, :scope > h1, .user-concern').forEach(node=>node.remove());
    });
    const greetingPages=pages.filter((_,i)=>slides[i].pointNo==='1.3'&&slides[i].kind==='action');
    const greetingRow=createActionRow(greetingPages,'轻松表达需求 · 左右滑动查看三个设计动作');
    greetingRow.classList.add('case-greeting-row');
    const intro=document.createElement('header');
    intro.className='slide case-greeting-intro';
    const firstGreeting=greetingPages[0];
    intro.append(firstGreeting.querySelector('.mainline'),firstGreeting.querySelector('h1'),firstGreeting.querySelector('.user-concern'));
    intro.querySelector('.user-concern p').textContent=slides[Number(firstGreeting.dataset.caseIndex)].question;
    greetingPages.slice(1).forEach(page=>{
      page.querySelectorAll(':scope > .mainline,:scope > h1,.user-concern').forEach(node=>node.remove());
    });
    greetingRow.before(intro);

    // Keep previews level when either description wraps to another line.
    const descriptions=greetingPages.map(page=>page.querySelector('.action-detail'));
    const resizeDescriptions=new ResizeObserver(()=>{
      const height=Math.max(...descriptions.map(node=>node.getBoundingClientRect().height));
      greetingRow.style.setProperty('--description-height',height+'px');
    });
    descriptions.forEach(node=>resizeDescriptions.observe(node));
    mountCarouselBars();

    function activate(index){
      if(index===active)return;
      syncCarouselActive(pages[index]);
      active=index;onChange(index);
      // Every section remains readable and interactive in the continuous document.
      pages.forEach(page=>{page.inert=false;page.classList.remove('preparing');});
      const chapter=index<ranges[ranges.length-1].end&&[...entries].reverse().find(([,start])=>index>=start);
      [...nav.children].forEach(a=>{if(chapter&&a.hash==='#'+slides[chapter[1]].no)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
      pages.slice(Math.max(0,index-1),index+2).forEach(onLayout);
    }
    function seek(index){
      index=Math.max(0,Math.min(pages.length-1,index));
      activate(index);
      const page=pages[index];
      releaseWheelRow();
      lenis?.reset();
      page.scrollIntoView({block:'start',inline:page.matches('#slide-context,#slide-overview')?'nearest':'start'});
      lenis?.reset();
    }
    const cover=canvas.querySelector('.strategy-demo-cover');
    if(cover){
      const themeButtons=[...cover.querySelectorAll('[data-cover-set-theme]')];
      themeButtons.forEach(button=>{
        button.addEventListener('click',()=>{
          const nextTheme=button.dataset.coverSetTheme==='dark'?'dark':'light';
          cover.dataset.coverTheme=nextTheme;
          themeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.coverSetTheme===nextTheme)));
        });
      });
    }
    const journeyInk=canvas.querySelector('.context-journey-ink');
    const journeyPhrase=canvas.querySelector('.context-journey span');
    const journeyDestination=canvas.querySelector('#slide-overview h1');
    function positionJourneyInk(){
      if(!journeyInk||!journeyPhrase||!journeyDestination)return;
      const origin=journeyInk.getBoundingClientRect();
      const from=journeyPhrase.getBoundingClientRect();
      const range=document.createRange();
      range.selectNodeContents(journeyDestination);
      const to=range.getBoundingClientRect();
      const left=from.left-origin.left;
      const start=left+from.width*.48;
      const y=from.bottom-origin.top;
      const tipX=to.left-origin.left+to.width*.84;
      const tipY=to.top-origin.top-7;
      journeyInk.children[0].setAttribute('d',`M ${left-3} ${y+1} Q ${left+from.width*.54} ${y-5} ${left+from.width+6} ${y+1}`);
      journeyInk.children[1].setAttribute('d',`M ${start} ${y+1}
        C ${start-3} ${y+56}, ${tipX+26} ${tipY-69}, ${tipX} ${tipY}`);
      const arrowhead=journeyInk.children[2];
      arrowhead.setAttribute('transform',`rotate(10 ${tipX} ${tipY})`);
      arrowhead.setAttribute('d',`M ${tipX-3.8} ${tipY-19.6}
        Q ${tipX+1.3} ${tipY-19}, ${tipX+6.8} ${tipY-13.6}
        Q ${tipX+7.9} ${tipY-12.6}, ${tipX+6.8} ${tipY-11}
        Q ${tipX+4.2} ${tipY-5.1}, ${tipX} ${tipY}
        Q ${tipX-1.3} ${tipY-2.4}, ${tipX-1.7} ${tipY-6.1}
        Q ${tipX-2.2} ${tipY-8.8}, ${tipX-2.9} ${tipY-10.6}`);
    }
    if(journeyInk&&journeyPhrase&&journeyDestination){
      const journeyResize=new ResizeObserver(positionJourneyInk);
      [journeyInk.closest('.slide'),journeyPhrase,journeyDestination].forEach(node=>journeyResize.observe(node));
    }
    function fit(){pages.forEach(onLayout);positionJourneyInk();}
    function track(){queued=false;const y=window.innerHeight*.35;let index=0;pages.forEach((p,i)=>{const rect=p.getBoundingClientRect();if(rect.top>y)return;const row=p.parentElement;if(row.classList.contains('case-action-row')&&Math.abs(rect.left-row.getBoundingClientRect().left)>(rect.width+24)/2)return;index=i;});activate(index);}
    function scheduleTrack(){if(!queued){queued=true;requestAnimationFrame(track);}}

    const horizontalRowSelector='.case-action-row,.recovery-pattern-grid,.interruption-comparison,.chapter-questions';
    let wheelRow=null;
    let wheelOffset=0;
    function releaseWheelRow(){
      wheelRow=null;
    }
    function acceptsPageWheel(event){
      if(event.defaultPrevented||event.ctrlKey||event.metaKey||!event.cancelable)return false;
      if(event.shiftKey||Math.abs(event.deltaX)>=Math.abs(event.deltaY)){
        releaseWheelRow();
        return false;
      }
      if(!(event.target instanceof Element)||event.target.closest('input,textarea,select,[contenteditable],:popover-open'))return false;
      for(let element=event.target;element&&element!==stage;element=element.parentElement){
        const remaining=event.deltaY>0?element.scrollHeight-element.clientHeight-element.scrollTop:element.scrollTop;
        if(remaining>1&&/^(auto|scroll)$/.test(getComputedStyle(element).overflowY))return false;
      }
      return true;
    }
    function scrollHoveredRow(event){
      const target=event.target;
      if(!(target instanceof Element))return;
      const actionRow=target.closest('.case-action-row');
      if(actionRow&&!target.closest('.design-slot,.demo-viewport,.interruption-route-map')){
        releaseWheelRow();
        const horizontalWheel=event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY);
        if(horizontalWheel&&event.cancelable&&!event.ctrlKey&&!event.metaKey)event.preventDefault();
        return;
      }
      if(!acceptsPageWheel(event))return;
      let row=target.closest(horizontalRowSelector);
      while(row&&row.scrollWidth-row.clientWidth<=1){
        row=row.parentElement?.closest(horizontalRowSelector);
      }
      if(!row){
        releaseWheelRow();
        return;
      }
      if(wheelRow!==row){
        wheelRow=row;
        wheelOffset=row.scrollLeft;
      }
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?row.clientWidth:1);
      const nextOffset=Math.max(0,Math.min(row.scrollWidth-row.clientWidth,wheelOffset+delta));
      if(nextOffset===wheelOffset){
        releaseWheelRow();
        return;
      }
      event.preventDefault();
      if(lenis?.isScrolling==='smooth')lenis.reset();
      wheelOffset=nextOffset;
      row.scrollLeft=wheelOffset;
    }
    const lenis=typeof window.Lenis==='function'?new window.Lenis({
      autoRaf:true,
      virtualScroll({event}){
        return event.type==='wheel'&&!lenis.prefersReducedMotion&&acceptsPageWheel(event);
      }
    }):null;
    stage.addEventListener('wheel',scrollHoveredRow,{passive:false});
    stage.addEventListener('pointerdown',releaseWheelRow,{passive:true});
    stage.addEventListener('keydown',event=>{
      if(event.key==='ArrowLeft'||event.key==='ArrowRight')releaseWheelRow();
    });
    window.addEventListener('message',event=>{
      if(event.data?.type!=='catpaw:scene-prepared')return;
      const frame=Array.from(canvas.querySelectorAll('iframe[data-scene]')).find(item=>item.contentWindow===event.source);
      if(!frame||frame.dataset.scene!==event.data.scene)return;
      const page=frame.closest('.slide');
      const ctrl=slideToCarousel.get(page);
      if(!ctrl||ctrl.manualSeek||pages[active]!==page||document.hidden)return;
      if(!ctrl.playing||ctrl.playingPage!==page)startSlideProgress(page);
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)carouselRows.forEach(ctrl=>stopCarouselProgress(ctrl,{keepCurrent:true}));
    });
    window.addEventListener('scroll',scheduleTrack,{passive:true});
    window.addEventListener('resize',fit);
    stage.setAttribute('aria-label','CatPaw 设计作品集');
    activate(initialIndex);requestAnimationFrame(()=>{fit();if(initialIndex)seek(initialIndex);});
    return {seek,fit,update:track,step:delta=>seek(active+delta)};
  };
})();
