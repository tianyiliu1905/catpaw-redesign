const test = require('node:test');
const assert = require('node:assert/strict');
const {createQueue,toastPolicy} = require('../catpaw-toast.js');

test('dismiss controls and display time follow the Toast type',()=>{
  const link={label:'查看文件'}, actions=[{label:'恢复'}];
  for (const [options,duration,close] of [
    [{},5000,false], [{icon:'info'},5000,false], [{link},10000,false],
    [{actions},10000,true], [{actions:[{},{}]},10000,true],
    [{link,actions},10000,true], [{icon:'warning',actions},10000,true],
    [{icon:'error',persistent:true,close:true},Infinity,true],
    [{icon:'offline',persistent:true,actions},Infinity,false],
    [{persistent:true,close:true},Infinity,true],
    [{icon:'loading'},Infinity,false], [{actions:[{busy:true}]},Infinity,true]
  ]) assert.deepEqual(toastPolicy(options),{duration,close});
});

function setup(){
  let now = 0;
  const timers = new Map(), visible = [];
  const queue = createQueue(item=>{
    visible.unshift(item);
    return {render(){}, remove(){visible.splice(visible.indexOf(item),1);}};
  },{
    now:()=>now,
    set(fn,delay){timers.set(fn,now+delay);return fn;},
    clear(fn){timers.delete(fn);}
  });
  function tick(ms){
    const until=now+ms;
    while(timers.size){
      const [fn,time]=[...timers].sort((a,b)=>a[1]-b[1])[0];
      if(time>until)break;
      now=time;timers.delete(fn);fn();
    }
    now=until;
  }
  return {show:queue.show,tick,values:()=>visible.map(item=>item.options.message)};
}

test('newest first, queued notices only start their countdown when shown',()=>{
  const h=setup();
  h.show({message:'1'});h.tick(1000);
  h.show({message:'2'});h.show({message:'3'});h.show({message:'4'});
  assert.deepEqual(h.values(),['3','2','1']);
  h.tick(4000);assert.deepEqual(h.values(),['4','3','2']);
  h.tick(4999);assert.deepEqual(h.values(),['4']);
  h.tick(1);assert.deepEqual(h.values(),[]);
});
test('actions and links use 10 seconds, overlapping hover, focus and busy states preserve remaining time',()=>{
  for(const option of [{actions:[{}]},{link:{}}]){
    const h=setup(),item=h.show({message:'undo',...option});
    h.tick(6000);item.pause('hover',true);item.pause('focus',true);
    h.tick(15000);item.pause('hover',false);item.pause('running',true);item.pause('focus',false);
    h.tick(5000);item.pause('running',false);
    h.tick(3999);assert.deepEqual(h.values(),['undo']);
    h.tick(1);assert.deepEqual(h.values(),[]);
  }
});
test('a task changes in place and only its final feedback expires',()=>{
  const h=setup();
  const original=h.show({key:'task',message:'offline',persistent:true});
  h.show({message:'other',persistent:true});h.tick(60000);
  assert.equal(h.show({key:'task',icon:'loading',message:'waiting'}),original);
  h.tick(60000);assert.deepEqual(h.values(),['other','waiting']);
  original.update({message:'done'});h.tick(5000);assert.deepEqual(h.values(),['other']);
});
test('closing a queued or visible task ignores stale async results and repeated closes',()=>{
  const h=setup();
  const [one,,,four]=[1,2,3,4,5].map(message=>h.show({message}));
  four.close();one.close();one.close();one.update({message:'stale'});
  assert.deepEqual(h.values(),[5,3,2]);
});
test('repeated short feedback restarts its timeout without duplicating the notification',()=>{
  const h=setup();
  h.show({key:'copy',message:'copy'});h.tick(4900);
  h.show({key:'copy',message:'copy'});h.tick(4999);
  assert.deepEqual(h.values(),['copy']);h.tick(1);assert.deepEqual(h.values(),[]);
});

test('recovery keeps one notification while retrying and removes it on leaving the task',()=>{
  const {createController}=require('../recovery-conversation-demo.js');
  const h=setup();
  let notice;
  const toast={show(options){notice=h.show(options);return notice;}};
  const thread={querySelector:()=>({outerHTML:''}),addEventListener(){}};
  const controller=createController({thread,mode:'exhausted',toast,setTimer:()=>1,clearTimer(){}});
  controller.activate(true);
  controller.act('finish');
  const original=notice;
  assert.equal(notice.options.icon,'loading');
  controller.act('cancel');
  assert.equal(notice.options.actions[1].label,'重试');
  assert.deepEqual(toastPolicy(notice.options),{duration:10000,close:true});
  notice.options.actions[1].run();
  assert.equal(notice,original);
  assert.equal(notice.options.actions[1].busy,true);
  assert.equal(controller.stage,'retrying');
  controller.activate(false);
  assert.deepEqual(h.values(),[]);
});
