const {test}=require('node:test');
const assert=require('node:assert/strict');
const {sanitize,editorContext,captureFailures}=require('../dist/context');
const root='C:\\project';
const file=name=>({scheme:'file',fsPath:root+'\\'+name});
const uri=file('a.ts');
const start={line:1,character:4},end={line:2,character:0};
const settings={get:(_,fallback)=>fallback};
const workspace={getWorkspaceFolder:u=>u.fsPath.startsWith(root)?{uri:{fsPath:root}}:undefined};
const diagnostic=(severity,message)=>({severity,message,range:{start}});
function fixture(){
  const document={uri,isDirty:true,offsetAt:p=>p.line===1?5:10,getText:()=> 'demo\n'};
  const selection={active:start,start,end,isEmpty:false};
  return {workspace,window:{activeTextEditor:{document,selection}},DiagnosticSeverity:{Error:0,Warning:1},
    languages:{getDiagnostics:()=>[
      [file('.env'),[diagnostic(0,'excluded')]],
      [file('b.ts'),Array(12).fill(diagnostic(1,'warning'))],
      [uri,[diagnostic(0,'syntax'),diagnostic(2,'skip')]]
    ]}};
}
test('reverse selection, dirty buffer, cursor, and one-based Problems ranges',()=>{
  const data=editorContext(fixture(),root,settings);
  assert.deepEqual(data.cursor,{line:2,column:5});
  assert.equal(data.dirty,true);
  assert.deepEqual(data.selection,{start:data.cursor,endExclusive:{line:3,column:1},text:'demo\n',truncated:false});
  assert.equal(data.problems.length,8);
  assert.deepEqual(data.problems[0],{file:'a.ts',severity:'error',at:data.cursor,message:'syntax'});
  assert.ok(data.problems.every(p=>p.message!=='excluded' && p.message!=='skip'));
});
test('clears old selections, respects settings and excluded editors',()=>{
  const v=fixture();v.window.activeTextEditor.selection.isEmpty=true;
  assert.equal(editorContext(v,root,settings).selection,undefined);
  assert.deepEqual(editorContext(v,root,{get:()=>false}),{activeFile:'a.ts',dirty:true});
  v.window.activeTextEditor.document.uri=file('.env.local');
  assert.deepEqual(editorContext(v,root,{get:()=>false}),{});
});
test('bounds large selections before reading the buffer',()=>{
  const v=fixture();const doc=v.window.activeTextEditor.document;
  doc.offsetAt=p=>p===start?5:9000;doc.positionAt=n=>n;
  v.Range=class {constructor(start,end){this.end=end}};
  doc.getText=r=>{assert.equal(r.end,2005);return 'A'.repeat(2000)};
  assert.equal(editorContext(v,root,settings).selection.truncated,true);
});
test('removes ANSI and common secrets from shared data',()=>{
  const clean=sanitize('\x1b[31merror\x1b[0m\r\nAuthorization: Bearer abc\nAPI_KEY=private\nhttps://localhost/auth/connect/private');
  assert.match(clean,/^error\n/);assert.doesNotMatch(clean,/private|abc|\x1b/);
});
test('capture only failed commands within the linked folder and drop superseded streams',async()=>{
  let start,end,scope=root;const seen=[];const disposable={dispose(){}};
  const v={workspace,window:{onDidStartTerminalShellExecution:f=>{start=f;return disposable},onDidEndTerminalShellExecution:f=>{end=f;return disposable}}};
  const capture=captureFailures(v,()=>scope,e=>seen.push(e));
  const execution={cwd:file('src'),async *read(){yield 'A'.repeat(1700);yield '\x1b[31mfailed\x1b[0m'}};
  start({execution});await end({execution,exitCode:0});
  start({execution});capture.reset();await end({execution,exitCode:2});
  scope='D:\\other';start({execution});await end({execution,exitCode:2});
  scope=root;start({execution});await end({execution,exitCode:2});
  assert.equal(seen.length,1);assert.equal(seen[0].exitCode,2);
  assert.equal(seen[0].output.length,1500);assert.match(seen[0].output,/failed$/);
  capture.dispose();
});
