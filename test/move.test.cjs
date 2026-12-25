const {test}=require('node:test');
const assert=require('node:assert/strict');
const {WorkspaceChat}=require('../dist/workspace');
const root='C:\\old',dest='D:\\new project';
const session={id:'ses_test',location:{directory:root}};
test('verify source, busy state and destination before accepting a move',async()=>{
  const chat=new WorkspaceChat('mock',root);
  let current=session,posts=0,cleaned=false;
  chat.api=async()=>current;
  chat.request=async(method,path,body)=>{
    assert.equal(method,'post');assert.equal(path,'/api/session/ses_test/move');
    assert.deepEqual(body,{directory:dest,delivery:'queue'});
    assert.ok(cleaned);posts++;
    if(posts===2) current={...session,location:{directory:dest}};
  };
  await assert.rejects(chat.move(session,root));
  await assert.rejects(chat.move(session,'relative'));
  current={...session,location:{directory:dest}};
  await assert.rejects(chat.move(session,dest));
  current={...session,time:{busy:5,idle:2}};
  assert.equal(await chat.move(session,dest,async()=>{cleaned=true}),'busy');
  assert.equal(cleaned,false);assert.equal(posts,0);
  current=session;
  assert.equal(await chat.move(session,dest,async()=>{cleaned=true}),'pending');
  assert.equal(await chat.move(session,dest),'moved');
});
