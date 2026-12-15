const test = require('node:test');
const assert = require('node:assert/strict');
const {createMessageStore, editPayload} = require('../conversation-message-edit.js');
const {copyMessageRecord} = require('../conversation-fork.js');

function fixture() {
  const store = createMessageStore();
  const file = {name:'资料.xlsx', preview:{sheets:[{rows:[['原值']]}]}};
  const localFile = new Blob(['attachment']);
  const id = store.register({text:'结合资料分析',rawText:'结合资料分析',isGoal:true,
    attachments:[{node:file,chain:[file],localFile}],
    references:[{id:'citation-1',fileName:'报告.docx',label:'第 2 段',text:'引用原文'}],
    knowledge:['经营资料'],knowledgeMode:'specified',skills:['分析'],connectors:['文件'],
  });
  return {store,id,file,localFile};
}

test('fork preserves attachment resources, citations and capability context with independent records', () => {
  const {store,id,file,localFile}=fixture();
  const fork=copyMessageRecord(store,id), original=store.get(id), copied=store.get(fork);
  assert.notEqual(fork,id);
  assert.deepEqual(copied,original);
  assert.notEqual(copied.attachments,original.attachments);
  assert.notEqual(copied.attachments[0],original.attachments[0]);
  assert.notEqual(copied.references[0],original.references[0]);
  assert.equal(copied.attachments[0].node,file,'files remain shared demo resources');
  assert.equal(copied.attachments[0].localFile,localFile,'local uploads remain usable');
  copied.references[0].label='分支中的引用标签';
  copied.skills.push('写作');
  assert.equal(original.references[0].label,'第 2 段');
  assert.deepEqual(original.skills,['分析']);
});

test('editing or removing source records does not erase inherited messages', () => {
  const {store,id}=fixture();
  const fork=copyMessageRecord(store,id), original=store.get(id);
  const edited=editPayload(store.get(fork),'分支中的新要求');
  const replacement=store.register(edited);
  store.remove(fork);
  assert.equal(store.get(id),original);
  assert.equal(original.rawText,'结合资料分析');
  store.remove(id);
  assert.equal(store.get(replacement).rawText,'分支中的新要求');
  assert.equal(store.get(replacement).references[0].text,'引用原文');
});

test('repeated and nested branches receive separate IDs and do not share editable metadata', () => {
  const {store,id}=fixture();
  const first=copyMessageRecord(store,id), second=copyMessageRecord(store,id), nested=copyMessageRecord(store,first);
  assert.equal(new Set([id,first,second,nested]).size,4);
  store.get(first).rawText='第一条分支修改';
  store.get(nested).knowledge.push('嵌套分支的资料');
  store.remove(first);
  assert.equal(store.get(second).rawText,'结合资料分析');
  assert.equal(store.get(nested).rawText,'结合资料分析');
  assert.deepEqual(store.get(id).knowledge,['经营资料']);
  assert.deepEqual(store.get(second).knowledge,['经营资料']);
});

test('missing source records do not produce empty replacement messages', () => {
  const {store}=fixture();
  assert.equal(copyMessageRecord(store,'no-such-message'),null);
});

test('unavailable fork sources show the matching recovery action or a short error', () => {
  const { sourceNotice } = require('../conversation-fork.js');
  const { toastPolicy } = require('../catpaw-toast.js');
  const restore = () => 'restored';
  const openTrash = () => 'opened trash';
  const archived = sourceNotice('archived', restore, openTrash);
  assert.equal(archived.message, '原对话已归档');
  assert.equal(archived.actions[0].label, '取消归档并打开');
  assert.equal(archived.actions[0].run(), 'restored');
  assert.deepEqual(toastPolicy(archived), { duration:6000, close:true });
  const trashed = sourceNotice('trashed', restore, openTrash);
  assert.equal(trashed.message + trashed.link.label, '原对话已移入回收站');
  assert.equal(trashed.link.run(), 'opened trash');
  assert.equal(trashed.actions[0].label, '恢复并打开');
  assert.equal(trashed.actions[0].run(), 'restored');
  assert.deepEqual(toastPolicy(trashed), { duration:6000, close:true });
  const deleted = sourceNotice('deleted', restore, openTrash);
  assert.deepEqual(deleted, { icon:'error', message:'原对话已删除，无法打开' });
  assert.deepEqual(toastPolicy(deleted), { duration:3000, close:false });
});
