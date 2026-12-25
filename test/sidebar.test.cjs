const {test}=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
const vm=require('node:vm');

test('linked webview renders reply stats without forwarding message content', async t=>{
  let provider,receive,handler,start,end,shared,choice,latest,visibility,resolveSlow,follow=true;
  const listen=()=>({dispose(){}});
  const vscode={env:{language:'ja'},workspace:{isTrusted:true,
    workspaceFolders:[{uri:{scheme:'file',fsPath:'C:\\example'}}],getConfiguration:()=>({get:(k,d)=>k==='followSession'?follow:d}),
    getWorkspaceFolder:()=>({uri:{fsPath:'C:\\example'}}),
    onDidChangeWorkspaceFolders:listen,onDidChangeConfiguration:listen,onDidChangeTextDocument:listen},commands:{registerCommand:listen},
    languages:{getDiagnostics:()=>[],onDidChangeDiagnostics:listen},
    window:{onDidChangeTextEditorSelection:listen,onDidStartTerminalShellExecution:f=>{start=f;return listen()},onDidEndTerminalShellExecution:f=>{end=f;return listen()},
      showWarningMessage:async()=>choice,
      onDidChangeActiveTextEditor:listen,registerWebviewViewProvider:(id,p)=>{provider=p;return listen()}}};
  const load=Module._load;
  t.mock.method(Module,'_load',function(id,...args){return id==='vscode'?vscode:load.call(this,id,...args)});
  const cli=require('../dist/cli');
  t.mock.method(cli,'executable',()=> 'mock.exe');
  t.mock.method(cli,'pair',async()=>new URL('http://127.0.0.1:28894/auth/connect/demo'));
  t.mock.method(cli,'linkedPage',async()=>'');
  let opened;
  t.mock.method(require('../dist/sessionView'),'sessionView',async()=>({base:new URL('http://127.0.0.1:1234/demo/'),open:(_,id)=>{opened=id;return ''},dispose(){}}));
  const proto=require('../dist/workspace').WorkspaceChat.prototype;
  t.mock.method(proto,'open',async()=>({id:'ses_example',title:'test'}));
  const writes=[];
  t.mock.method(proto,'update',async(session,data)=>{shared=data;writes.push([session.id,data])});
  const calls=[];
  t.mock.method(proto,'displaySession',async function(id){
    if(id==='ses_slow') await new Promise(resolve=>{resolveSlow=resolve});
    if(id==='ses_missing') throw Error('deleted');
    return {chat:{root:'D:\\other',usage:this.usage,update:this.update},session:{id,title:'Other'}};
  });
  t.mock.method(proto,'usage',async(session,force,includeHistory)=>{
    calls.push([session.id,force,includeHistory]);
    return {cost:includeHistory?0:8.45,items:includeHistory?[{seconds:211,end:Date.now(),rate:59.4,cost:1.61,content:'private text'}]:undefined};
  });
  const ext=require('../dist/extension');
  const saved=new Map();
  ext.activate({subscriptions:[],workspaceState:{get:key=>saved.get(key),update:async(k,v)=>saved.set(k,v)}});
  const webview={onDidReceiveMessage(fn){receive=fn;return listen()},postMessage(data){
    if(data.usage) latest=data.usage;
    assert.ok(!JSON.stringify(data).includes('private text'));
    handler?.({data});
  }};
  const el=()=>({querySelector:()=>({}),setAttribute(){},replaceChildren(){},append(){}});
  const summary=el(),details={...el(),querySelector:s=>s==='summary'?summary:el()};
  await provider.resolveWebviewView({visible:true,webview,onDidDispose:listen,onDidChangeVisibility:f=>{visibility=f;return listen()}});
  t.after(()=>ext.deactivate());
  const script=webview.html.match(/<script nonce="\w+">([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script,{acquireVsCodeApi:()=>({postMessage:listen}),window:{addEventListener:(n,h)=>handler=h},
    document:{querySelectorAll:()=>[],querySelector:()=>({contentWindow:{}}),getElementById:id=>id==='replies'?details:el(),createElement:el}});
  await receive('ready');
  assert.equal(writes.length,0);
  const pos={line:0,character:0};
  vscode.window.activeTextEditor={document:{uri:{scheme:'file',fsPath:'C:\\example\\a.ts'},offsetAt:p=>p.character,getText:()=> 'code'},
    selection:{start:pos,active:pos,end:{...pos,character:4},isEmpty:false}};
  await receive({session:'ses_example'});
  assert.equal(summary.textContent,'直近の回答 · 3分 31秒 · 59.4 tok/s · $1.61');
  assert.equal(details.hidden,false);
  await receive({session:'ses_other'});
  assert.deepEqual(writes[1],['ses_example',undefined]);
  assert.equal(writes[2][0],'ses_other');
  assert.equal(shared.workspaceRoot,'C:\\example');
  assert.equal(shared.selection.text,'code');
  assert.equal(details.hidden,true);
  assert.match(latest.label,/\$8\.45/);
  assert.deepEqual(calls.at(-1),['ses_other',true,false]);
  visibility();
  assert.equal(calls.length,3);
  await receive({session:''});
  assert.deepEqual(writes.at(-1),['ses_other',undefined]);
  assert.equal(latest.label,'— · —');
  await receive({session:'ses_example'});
  assert.equal(details.hidden,false);
  const execution={cwd:{scheme:'file',fsPath:'C:\\example'},async *read(){yield 'private text'}};
  start({execution});await end({execution,exitCode:1});
  await new Promise(resolve=>setTimeout(resolve,400));
  assert.equal(shared.terminal,undefined);
  await receive('failure'); // dismiss preview
  assert.equal(shared.terminal,undefined);
  choice='会話に共有';await receive('failure');
  assert.deepEqual(shared.terminal,{exitCode:1,output:'private text'});
  choice='消去';await receive('failure');
  assert.equal(shared.terminal,undefined);
  choice='会話に共有';start({execution});await end({execution,exitCode:1});await receive('failure');
  assert.ok(shared.terminal);
  const slow=receive({session:'ses_slow'});
  await receive({session:'ses_other'});
  resolveSlow();await slow;
  assert.equal(shared.terminal,undefined);
  assert.ok(!writes.some(([id])=>id==='ses_slow'));
  await receive({session:'ses_example'});
  follow=false;
  await receive({session:'ses_other'});
  assert.equal(writes.at(-1)[0],'ses_example');
  assert.equal(shared.selection.text,'code');
  const key='ocov.pin:c:\\example';
  choice=undefined;await receive('pin');
  assert.equal(saved.get(key),undefined);
  choice='固定する';await receive('pin');
  assert.equal(saved.get(key),'ses_other');
  assert.equal(writes.at(-1)[0],'ses_other');
  follow=true;
  await receive({session:'ses_example'});
  assert.equal(writes.at(-1)[0],'ses_other');
  assert.equal(shared.selection.text,'code');
  assert.equal(calls.at(-1)[0],'ses_example');
  await receive('reload');await receive('ready');
  assert.equal(opened,'ses_other');
  assert.equal(writes.at(-1)[0],'ses_other');
  await receive({session:'ses_example'});
  choice='固定解除';await receive('pin');
  assert.equal(saved.get(key),undefined);
  assert.deepEqual(writes.at(-2),['ses_other',undefined]);
  assert.equal(writes.at(-1)[0],'ses_example');
  saved.set(key,'ses_missing');
  await receive('reload');await receive('ready');await receive({session:'ses_example'});
  assert.equal(shared,undefined);
  assert.equal(saved.get(key),'ses_missing');
});
