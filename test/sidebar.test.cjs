const {test}=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
const vm=require('node:vm');

test('linked webview renders reply stats without forwarding message content', async t=>{
  let provider,receive,handler;
  const listen=()=>({dispose(){}});
  const vscode={env:{language:'ja'},workspace:{isTrusted:true,
    workspaceFolders:[{uri:{scheme:'file',fsPath:'C:\\example'}}],getConfiguration:()=>({get:(k,d)=>d}),
    onDidChangeWorkspaceFolders:listen,onDidChangeConfiguration:listen},commands:{registerCommand:listen},
    window:{onDidChangeActiveTextEditor:listen,registerWebviewViewProvider:(id,p)=>{provider=p;return listen()}}};
  const load=Module._load;
  t.mock.method(Module,'_load',function(id,...args){return id==='vscode'?vscode:load.call(this,id,...args)});
  const cli=require('../dist/cli');
  t.mock.method(cli,'executable',()=> 'mock.exe');
  t.mock.method(cli,'pair',async()=>new URL('http://127.0.0.1:28894/auth/connect/demo'));
  t.mock.method(cli,'linkedPage',async()=>'');
  const proto=require('../dist/workspace').WorkspaceChat.prototype;
  t.mock.method(proto,'open',async()=>({id:'ses_example',title:'test'}));
  t.mock.method(proto,'update',async()=>{});
  t.mock.method(proto,'usage',async()=>({items:[{seconds:211,end:Date.now(),rate:59.4,cost:1.61,content:'private text'}]}));
  const ext=require('../dist/extension');
  ext.activate({subscriptions:[],workspaceState:{get:()=>null,update:listen}});
  const webview={onDidReceiveMessage(fn){receive=fn;return listen()},postMessage(data){
    assert.ok(!JSON.stringify(data).includes('private text'));
    handler?.({data});
  }};
  const el=()=>({querySelector:()=>({}),setAttribute(){},replaceChildren(){},append(){}});
  const summary=el(),details={...el(),querySelector:s=>s==='summary'?summary:el()};
  await provider.resolveWebviewView({visible:true,webview,onDidDispose:listen,onDidChangeVisibility:listen});
  t.after(()=>ext.deactivate());
  const script=webview.html.match(/<script nonce="\w+">([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script,{acquireVsCodeApi:()=>({postMessage:listen}),window:{addEventListener:(n,h)=>handler=h},
    document:{querySelectorAll:()=>[],querySelector:()=>({contentWindow:{}}),getElementById:id=>id==='replies'?details:el(),createElement:el}});
  await receive('ready');
  await receive('usage');
  assert.equal(summary.textContent,'直近の回答 · 3分 31秒 · 59.4 tok/s · $1.61');
  assert.equal(details.hidden,false);
});
