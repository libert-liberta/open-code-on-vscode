import * as vscode from 'vscode';
import {randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {executable, pair, linkedPage} from './cli';
import {basename} from 'node:path';
import {activePath, Session, WorkspaceChat} from './workspace';

const ja = vscode.env.language.startsWith('ja');
const t = (en: string, jp: string) => ja ? jp : en;
const cli = () => executable(vscode.workspace.getConfiguration('ocov').get<string>('executable', '').trim());
const error = t('Check ocov.executable and run opencode service status in Windows.',
  'ocov.executable の設定と Windows での opencode service status の結果を確認してください。');

function page(url?: URL, status = '', session?:Session) {
  const nonce = randomBytes(18).toString('hex');
  return `<!doctype html><html lang="${ja ? 'ja' : 'en'}"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${url?.origin ?? "'none'"}; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
  <style nonce="${nonce}">
    body{padding:0;height:100vh;display:flex;flex-direction:column}
    nav{display:flex;flex-wrap:wrap;gap:5px;padding:6px}
    button{font:inherit;color:var(--vscode-button-secondaryForeground);background:var(--vscode-button-secondaryBackground);border:0;padding:5px 8px;cursor:pointer}
    button:hover{background:var(--vscode-button-secondaryHoverBackground)}
    iframe{width:100%;min-height:0;flex:1;border:0}p{padding:10px}
    #info{overflow-wrap:anywhere;padding:0 8px 6px;font-size:12px;white-space:pre-line}
  </style></head><body><nav>
    <button id="reload">${t('Reconnect','再接続')}</button>
    <button id="browser">${t('Browser','ブラウザー')}</button>
    <button id="terminal">${t('Terminal','ターミナル')}</button>
    ${session ? `<button id="choose">${t('Link chat','連携先')}</button><button id="toggle">${t('File sharing','ファイル共有')}</button>` : ''}
  </nav><div id="info" role="status"></div>
  ${url ? `<iframe title="OpenCode V2" referrerpolicy="no-referrer" ${session?'':`src="${url.href}"`}></iframe>` : `<p role="status">${status}</p>`}
  <script nonce="${nonce}">
    const api=acquireVsCodeApi();
    for(const button of document.querySelectorAll('button')) button.onclick=()=>api.postMessage(button.id);
    window.addEventListener('message',event=>{
      if(event.source===document.querySelector('iframe')?.contentWindow) return;
      ${url && session ? `if(event.data?.navigate?.startsWith('${url.origin}/?')) document.querySelector('iframe').src=event.data.navigate;` : ''}
      if(typeof event.data?.info==='string') document.getElementById('info').textContent=event.data.info;
    });
    ${url && session ? `api.postMessage('ready');` : ''}
  </script></body></html>`;
}

function resolveWebviewView(view: vscode.WebviewView, state:vscode.Memento) {
  const web = view.webview;
  web.options = {enableScripts:true, localResourceRoots:[]};
  let disposed=false;
  let linked:{chat:WorkspaceChat,session:Session}|undefined;
  let queue=Promise.resolve();
  let info='';
  let pending:URL|undefined;
  const config=()=>vscode.workspace.getConfiguration('ocov');
  const sharing=()=>config().get('shareActiveFile',true);
  const folder=()=>{
    if (vscode.env.remoteName || !vscode.workspace.isTrusted || !config().get('workspaceChat',true)) return;
    const folders=vscode.workspace.workspaceFolders?.filter(f=>f.uri.scheme==='file') ?? [];
    const uri=vscode.window.activeTextEditor?.document.uri;
    const active=uri && vscode.workspace.getWorkspaceFolder(uri);
    return folders.find(f=>f.uri.fsPath===active?.uri.fsPath) ??
      folders.find(f=>f.uri.fsPath===linked?.chat.root) ?? folders[0];
  };
  function show(value:string) {
    info=value;
    if (!disposed) void web.postMessage({info});
  }
  async function clear() {
    const previous=linked;
    linked=undefined;
    if (previous) {
      try { await previous.chat.update(previous.session); }
      catch { if (!disposed) void vscode.window.showWarningMessage(t('Could not clear the previous chat’s editor context.','前の会話のエディター情報を削除できませんでした。')); }
    }
  }
  async function sync() {
    if (disposed || !linked) return;
    const {chat,session}=linked;
    const doc=vscode.window.activeTextEditor?.document;
    const file=sharing() && doc?.uri.scheme==='file' && vscode.workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath===chat.root ? doc.uri.fsPath : undefined;
    const path=activePath(chat.root,file);
    const label=`${basename(chat.root)} → ${session.title}\n`;
    try {
      await chat.update(session,file);
      const detail=path ? path+t(' (saved version)','（保存済みの内容）') :
        sharing()?t('No file shared','共有対象なし'):t('Sharing off','共有オフ');
      show(label+detail);
    } catch { show(label+t('Sync failed. Previous context may remain.','同期失敗。以前の情報が残っている可能性があります。')); }
  }
  async function refresh(selection?:string) {
    if (disposed) return;
    const root=folder()?.uri.fsPath;
    await clear();
    web.html = page(undefined, t('Connecting to OpenCode…','OpenCode に接続中…'));
    try {
      const exe=cli();
      const url=await pair(exe);
      if (root && !disposed) {
        const chat=new WorkspaceChat(exe,root);
        const key='ocov.link:'+root.toLowerCase();
        const session=await chat.open(selection ?? state.get<string>(key));
        await state.update(key,session.id);
        linked={chat,session};
      }
      if (disposed) return;
      info='';
      pending=linked ? url : undefined;
      web.html=page(url,'',linked?.session);
      await sync();
    } catch {
      if (!disposed) web.html = page(undefined, error);
    }
  }
  function schedule(job:()=>Promise<void>) {
    queue=queue.then(job).catch(()=>show(t('Sync failed. Check the linked chat.','同期に失敗しました。連携先を確認してください。')));
    return queue;
  }
  let timer:NodeJS.Timeout|undefined;
  function changed() {
    clearTimeout(timer);
    timer=setTimeout(()=>schedule(async()=>{
      if (folder()?.uri.fsPath!==linked?.chat.root) await refresh();
      else await sync();
    }),180);
  }
  const listener = web.onDidReceiveMessage(async action => {
    try {
      if (action === 'ready' && pending && linked) {
        const link=pending, target=linked;
        pending=undefined;
        try {
          const navigate=await linkedPage(link,target.session.id);
          if (target===linked && !disposed) await web.postMessage({navigate,info});
        } catch {
          if (target===linked && !disposed) {
            web.html=page(undefined,error);
            await schedule(clear);
          }
        }
        return;
      }
      if (action === 'reload') return schedule(refresh);
      if (action === 'toggle') return config().update('shareActiveFile',!sharing(),vscode.ConfigurationTarget.Global);
      if (action === 'choose' && linked) {
        const current=linked;
        const options=(await current.chat.list()).map(s=>({label:s.title,description:s.id,id:s.id}));
        const pick=await vscode.window.showQuickPick([{label:t('New linked chat','新しい連携チャット'),id:'',description:''},...options],{placeHolder:current.chat.root});
        if (pick) return schedule(async()=>{if (linked===current && folder()?.uri.fsPath===current.chat.root) await refresh(pick.id);});
      }
      if (action === 'browser') {
        const uri = vscode.Uri.parse((await pair(cli())).href);
        if (!await vscode.env.openExternal(uri)) vscode.window.showErrorMessage(error);
      }
      if (action === 'terminal') {
        const dir = folder()?.uri ?? vscode.workspace.workspaceFolders?.[0]?.uri;
        if (vscode.env.remoteName || (dir && dir.scheme !== 'file')) {
          return vscode.window.showWarningMessage(t('Use a local Windows workspace.', 'Windows のローカルフォルダーを開いてください。'));
        }
        vscode.window.createTerminal({name:'OpenCode V2',shellPath:cli(),cwd:dir ?? homedir()}).show();
      }
    } catch { vscode.window.showErrorMessage(error); }
  });
  const events=[listener,vscode.window.onDidChangeActiveTextEditor(changed),
    vscode.workspace.onDidChangeWorkspaceFolders(changed),
    vscode.workspace.onDidChangeConfiguration(e=>{if(e.affectsConfiguration('ocov')) changed();})];
  const stop=()=>{
    if (!disposed) {
      disposed=true;
      clearTimeout(timer);
      events.forEach(e=>e.dispose());
      schedule(clear);
    }
    return queue;
  };
  shutdown=stop;
  view.onDidDispose(stop);
  return schedule(refresh);
}

let shutdown:(()=>Promise<void>)|undefined;
export function deactivate() {return shutdown?.();}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('ocov.chat', {resolveWebviewView:view=>resolveWebviewView(view,context.workspaceState)}, {webviewOptions:{retainContextWhenHidden:true}}),
    vscode.commands.registerCommand('ocov.open', () => vscode.commands.executeCommand('ocov.chat.focus'))
  );
}
