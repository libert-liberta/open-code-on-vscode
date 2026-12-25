import * as vscode from 'vscode';
import {randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {executable, pair, linkedPage} from './cli';
import {basename} from 'node:path';
import {Session, WorkspaceChat} from './workspace';
import {captureFailures,editorContext,TerminalFailure,TerminalMode} from './context';
import {meter} from './usage';
import {replyLabel} from './replies';
import {sessionView} from './sessionView';

const ja = vscode.env.language.startsWith('ja');
const t = (en: string, jp: string) => ja ? jp : en;
const cli = () => executable(vscode.workspace.getConfiguration('ocov').get<string>('executable', '').trim());
const error = t('Check ocov.executable and run opencode service status in Windows.',
  'ocov.executable の設定と Windows での opencode service status の結果を確認してください。');

function page(url?: URL, status = '', session?:Session, track=false) {
  const nonce = randomBytes(18).toString('hex');
  return `<!doctype html><html lang="${ja ? 'ja' : 'en'}"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${url?.origin ?? "'none'"}; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
  <style nonce="${nonce}">
    body{padding:0;height:100vh;display:flex;flex-direction:column}
    nav{display:flex;flex-wrap:wrap;gap:5px;padding:6px}
    button{font:inherit;color:var(--vscode-button-secondaryForeground);background:var(--vscode-button-secondaryBackground);border:0;padding:5px 8px;cursor:pointer}
    button:hover{background:var(--vscode-button-secondaryHoverBackground)}
    iframe{width:100%;min-height:0;flex:1;border:0}p{padding:10px}
    .details{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:0 8px 6px}
    #info{flex:1 1 135px;min-width:0;overflow-wrap:anywhere;font-size:12px;white-space:pre-line}
    #usage{display:inline-flex;align-items:center;gap:7px;margin-left:auto;padding:4px 0;color:var(--vscode-descriptionForeground);background:none;font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap;flex-shrink:0}
    #usage:hover,#usage:focus-visible{color:var(--vscode-foreground)}
    #usage svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.6;transform:rotate(-90deg)}
    #arc{stroke:var(--vscode-foreground);transition:stroke-dashoffset .25s}
    #replies{border-top:1px solid var(--vscode-panel-border);color:var(--vscode-descriptionForeground);font-size:12px;font-variant-numeric:tabular-nums;max-height:30vh;overflow:auto}
    #replies summary{cursor:pointer;padding:6px 8px}#replies summary:hover{color:var(--vscode-foreground)}
    #replies section{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;padding:4px 8px}
  </style></head><body><nav>
    <button id="reload">${t('Reconnect','再接続')}</button>
    <button id="browser">${t('Browser','ブラウザー')}</button>
    <button id="terminal">${t('Terminal','ターミナル')}</button>
    ${session ? `<button id="choose">${t('Link chat','連携先')}</button><button id="pin">${t('Pin this chat','この会話を固定')}</button><button id="toggle">${t('Context sharing','情報共有')}</button><button id="failure">${t('Terminal error','端末エラー')}</button>` : ''}
  </nav><div class="details"><div id="info" role="status"></div>
  ${session||track?`<button id="usage" title="${t('Refresh usage','使用量を更新')}"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" opacity=".45"/><circle id="arc" cx="8" cy="8" r="7" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><span>— · —</span></button>`:''}</div>
  ${url ? `<iframe title="OpenCode V2" referrerpolicy="no-referrer" ${session||track?'':`src="${url.href}"`}></iframe>` : `<p role="status">${status}</p>`}
  ${session?`<details id="replies" hidden><summary></summary><div></div></details>`:''}
  <script nonce="${nonce}">
    const api=acquireVsCodeApi();
    for(const button of document.querySelectorAll('button')) button.onclick=()=>api.postMessage(button.id);
    window.addEventListener('message',event=>{
      if(event.source===document.querySelector('iframe')?.contentWindow){
        ${url && track ? `if(event.origin==='${url.origin}' && typeof event.data?.ocovSession==='string') api.postMessage({session:event.data.ocovSession});` : ''}
        return;
      }
      ${url && (session||track) ? `if(event.data?.navigate?.startsWith('${url.origin}/')) document.querySelector('iframe').src=event.data.navigate;` : ''}
      if(typeof event.data?.info==='string') document.getElementById('info').textContent=event.data.info;
      const pin=document.getElementById('pin');
      if(pin && typeof event.data?.pinned==='boolean') pin.textContent=event.data.pinned?'${t('Unpin','固定解除')}':'${t('Pin this chat','この会話を固定')}';
      const usage=event.data?.usage, button=document.getElementById('usage');
      if(button && usage){
        button.querySelector('span').textContent=usage.label;
        button.title=usage.description+'\\n${t('Click to refresh','クリックで更新')}';
        button.setAttribute('aria-label',button.title);
        document.getElementById('arc').setAttribute('stroke-dashoffset',String(100-(usage.percent??0)));
      }
      const history=document.getElementById('replies'), items=event.data?.replies;
      if(history && Array.isArray(items)){
        history.hidden=!items.length;
        if(!items.length) return;
        const summary=history.querySelector('summary');
        summary.textContent='${t('Last reply','直近の回答')} · '+items[0].label;
        summary.title='${t('Recent reply costs (USD)','表示中の回答別料金（米ドル）')}';
        history.querySelector('div').replaceChildren(...items.map(item=>{
          const row=document.createElement('section'),date=document.createElement('time'),text=document.createElement('span');
          date.textContent=new Date(item.end).toLocaleString('${ja?'ja-JP':'en-US'}',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
          text.textContent=item.label;
          row.append(date,text);return row;
        }));
      }
    });
    ${url && (session||track) ? `api.postMessage('ready');` : ''}
  </script></body></html>`;
}

function resolveWebviewView(view: vscode.WebviewView, state:vscode.Memento) {
  const web = view.webview;
  web.options = {enableScripts:true, localResourceRoots:[]};
  let disposed=false;
  let linked:{chat:WorkspaceChat,session:Session}|undefined;
  let shell:Awaited<ReturnType<typeof sessionView>>|undefined;
  let displayed:typeof linked;
  let recipient:typeof linked;
  let pinId:string|undefined;
  let pinned:typeof linked;
  const pinKey=(root:string)=>'ocov.pin:'+root.toLowerCase();
  const follows=()=>!pinId && config().get('followSession',true);
  const destination=()=>linked && (pinId?pinned:follows()?(shell?displayed:undefined):linked);
  let requested='';
  let generation=0;
  let queue=Promise.resolve();
  let info='';
  let pending:URL|undefined;
  let usageTimer:NodeJS.Timeout|undefined;
  let reading:typeof linked;
  async function display(id:string) {
    const owner=linked;
    if (disposed || (id && !/^ses_[A-Za-z0-9_-]+$/.test(id))) return;
    if (requested===id && displayed) return;
    requested=id;
    const n=++generation;
    displayed=undefined;
    if (linked && follows()) {
      resetTerminal();
      show(t('Sharing paused','共有待機中'));
      const cleanup=schedule(unlink);
      if(!id) await cleanup;
    }
    clearTimeout(usageTimer);
    void web.postMessage({usage:meter(undefined,undefined,ja),replies:[]});
    if (!id) return;
    try {
      const target=pinned?.session.id===id?pinned:owner && id===owner.session.id?owner:await (owner?.chat??new WorkspaceChat(cli(),homedir())).displaySession(id);
      if (n!==generation || disposed || owner!==linked) return;
      displayed=target;
      await Promise.all([refreshUsage(true),owner && follows()?schedule(sync):undefined]);
    } catch {
      if(n===generation && !disposed && view.visible) usageTimer=setTimeout(()=>void refreshUsage(true),12000);
    }
  }
  async function refreshUsage(force=false) {
    const target=displayed;
    if (disposed || !view.visible) return;
    if (!target) { if(requested && force) await display(requested); return; }
    if (!force && reading===target) return;
    const n=++generation;
    clearTimeout(usageTimer);
    reading=target;
    let usage=meter(undefined,undefined,ja);
    let replies:{end:number;label:string}[]=[];
    try {
      const {context,cost,items}=await target.chat.usage(target.session,force,target===(pinned??linked));
      usage=meter(context,cost,ja);
      usage.description=target.session.title+'\n'+usage.description;
      replies=(items??[]).map(r=>({end:r.end,label:replyLabel(r,ja)}));
    } catch { /* An unavailable session must not look free. */ }
    if (n!==generation) return;
    reading=undefined;
    if (!disposed && displayed===target && view.visible) {
      void web.postMessage({usage,replies});
      usageTimer=setTimeout(refreshUsage,12000);
    }
  }
  const config=()=>vscode.workspace.getConfiguration('ocov');
  const sharing=()=>config().get('shareActiveFile',true);
  const terminalMode=()=>config().get<TerminalMode>('terminalOutput','confirm');
  let failure:TerminalFailure|undefined;
  let approved=false;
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
    if (!disposed) void web.postMessage({info,pinned:!!pinId});
  }
  async function clear() {
    clearTimeout(usageTimer);
    generation++;requested='';displayed=undefined;reading=undefined;
    shell?.dispose();shell=undefined;
    resetTerminal();
    pinId=undefined;pinned=undefined;
    linked=undefined;
    await unlink();
  }
  function resetTerminal() {capture.reset();failure=undefined;approved=false;}
  async function unlink() {
    const previous=recipient;
    recipient=undefined;
    if (previous) {
      try { await previous.chat.update(previous.session); }
      catch { if (!disposed) void vscode.window.showWarningMessage(t('Could not clear the previous chat’s editor context.','前の会話のエディター情報を削除できませんでした。')); }
    }
  }
  async function sync() {
    if (disposed || !linked) return;
    const root=linked.chat.root;
    const target=destination();
    if(recipient && recipient!==target) await unlink();
    if(disposed || target!==destination()) return;
    if(!target) return show(pinId?t('Pinned chat unavailable. Sharing paused. Reconnect or unpin.','固定先を取得できません。共有停止中です。再接続または固定解除してください。'):t('Sharing paused','共有待機中'));
    const {chat,session}=target;
    const enabled=sharing() && folder()?.uri.fsPath===root;
    const data=enabled?editorContext(vscode,root,config()):{};
    if (enabled && approved && failure && terminalMode()!=='off') data.terminal=failure;
    if(Object.keys(data).length && root.toLowerCase()!==chat.root.toLowerCase()) data.workspaceRoot=root;
    const label=(pinId?t('Pinned: ','固定先: '):t('Share to: ','共有先: '))+`${basename(root)} → ${session.title}\n`;
    try {
      if(enabled || recipient) {
        recipient=target;
        await chat.update(session,data);
        if(!enabled) recipient=undefined;
      }
      if(target!==destination()) return;
      const details:string[]=[];
      if(data.activeFile) details.push(data.activeFile+(data.dirty?' *':''));
      if(data.cursor) details.push(`Ln ${data.cursor.line}, Col ${data.cursor.column}`);
      if(data.selection) {
        const s=data.selection;
        details.push(t('Selection ','選択 ')+`${s.start.line}:${s.start.column}–${s.endExclusive.line}:${s.endExclusive.column}`+(s.truncated?' …':''));
      }
      if(data.problems) details.push(t('Problems: ','問題: ')+data.problems.length);
      if(data.terminal) details.push(t('Terminal shared','端末共有中')+` (${data.terminal.exitCode})`);
      else if(enabled && failure) details.push(t('Terminal error ready to review','端末エラーあり（未共有）'));
      show(label+(details.join(' · ') || (enabled?t('No context','共有対象なし'):t('Sharing off','共有オフ'))));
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
        pinId=state.get<string>(pinKey(root));
        if(pinId) {
          pinned=pinId===session.id?linked:await chat.displaySession(pinId).catch(()=>undefined);
          if(pinned?.session.time?.archived) pinned=undefined;
        }
      }
      if (disposed) return;
      info='';
      shell=await sessionView(url).catch(()=>undefined);
      pending=linked || shell ? url : undefined;
      if(disposed) {shell?.dispose();return;}
      web.html=page(shell?.base??url,'',linked?.session,!!shell);
      await sync();
    } catch {
      if (!disposed) web.html = page(undefined, error);
    }
  }
  function schedule(job:()=>Promise<void>) {
    queue=queue.then(job).catch(()=>show(t('Sync failed. Check the linked chat.','同期に失敗しました。連携先を確認してください。')));
    return queue;
  }
  async function togglePin() {
    const owner=linked,previous=pinId,target=displayed;
    if(!owner) return;
    const root=owner.chat.root;
    if(!previous && (!shell || !target || target.session.time?.archived)) {
      return vscode.window.showInformationMessage(t('Open an active chat and wait for its usage to load.','有効な会話を開き、使用量が読み込まれてからお試しください。'));
    }
    const confirm=previous?t('Unpin','固定解除'):t('Pin','固定する');
    const answer=await vscode.window.showWarningMessage(previous?
      t('Unpin and resume your sharing settings?','固定を解除し、通常の共有設定に戻しますか？'):
      t('Keep sharing with this chat even when viewing other chats?','別の会話を開いても、この会話への共有を続けますか？'),
      {modal:true,detail:previous?(pinned?.session.title??previous):`${root} → ${target!.session.title}\n${target!.chat.root}\n${target!.session.id}`},confirm);
    if(answer!==confirm) return;
    return schedule(async()=>{
      if(disposed || owner!==linked || previous!==pinId || folder()?.uri.fsPath!==root || (!previous && target!==displayed)) return;
      const next=previous?undefined:target;
      await state.update(pinKey(root),next?.session.id);
      resetTerminal();
      pinned=next;pinId=next?.session.id;
      await sync();
      void refreshUsage(true);
    });
  }
  let timer:NodeJS.Timeout|undefined;
  let queued=false;
  function changed() {
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if (queued || disposed) return;
      queued=true;
      void schedule(async()=>{
        queued=false;
        if (folder()?.uri.fsPath!==linked?.chat.root) await refresh();
        else await sync();
      });
    },300);
  }
  const capture=captureFailures(vscode,()=>{
    if(disposed || !destination() || !sharing() || terminalMode()==='off' || folder()?.uri.fsPath!==linked?.chat.root) return;
    return linked?.chat.root;
  },item=>{
    failure=item;
    approved=terminalMode()==='auto';
    changed();
  });
  async function terminalReview() {
    const item=failure,target=destination();
    if(!target || !sharing() || terminalMode()==='off') {
      return vscode.window.showInformationMessage(t('Enable context sharing and ocov.terminalOutput first.','情報共有をオンにし、ocov.terminalOutput を有効にしてください。'));
    }
    if(!item) return vscode.window.showInformationMessage(t('No failure captured. Run a command in a VS Code terminal with shell integration in this folder.','失敗したコマンドの出力がありません。このフォルダーでシェル統合が有効な VS Code ターミナルからコマンドを実行してください。'));
    const share=t('Share with chat','会話に共有'),discard=t('Clear','消去');
    const answer=await vscode.window.showWarningMessage(
      `${target.session.title} · ${t('Terminal exit code','終了コード')} ${item.exitCode}`,
      {modal:true,detail:t('Check for secrets before sharing.','共有前に機密情報がないか確認してください。')+'\n\n'+item.output},
      ...(approved?[discard]:[share,discard]));
    if(!answer || target!==destination() || item!==failure || disposed) return;
    approved=answer===share;
    if(!approved) failure=undefined;
    await schedule(sync);
  }
  const listener = web.onDidReceiveMessage(async action => {
    try {
      if(shell && typeof action?.session==='string') return display(action.session);
      if (action === 'ready' && pending && (linked || shell)) {
        const link=pending, target=linked;
        pending=undefined;
        try {
          const start=pinned??target;
          const navigate=shell?shell.open(link,start?.session.id):await linkedPage(link,start!.session.id);
          if (target===linked && !disposed) {
            await web.postMessage({navigate,info,pinned:!!pinId});
            if (!shell && start) void display(start.session.id);
          }
        } catch {
          if (target===linked && !disposed) {
            web.html=page(undefined,error);
            await schedule(clear);
          }
        }
        return;
      }
      if (action === 'reload') return schedule(refresh);
      if (action === 'usage') return refreshUsage(true);
      if (action === 'toggle') return config().update('shareActiveFile',!sharing(),vscode.ConfigurationTarget.Global);
      if (action === 'failure') return terminalReview();
      if (action === 'pin') return togglePin();
      if (action === 'choose' && linked) {
        if(pinId) return vscode.window.showInformationMessage(t('Unpin before changing the linked chat.','連携先を変更するには、先に固定を解除してください。'));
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
  const events=[listener,capture,vscode.window.onDidChangeActiveTextEditor(changed),
    vscode.window.onDidChangeTextEditorSelection(e=>{if(e.textEditor===vscode.window.activeTextEditor && sharing()) changed();}),
    vscode.workspace.onDidChangeTextDocument(e=>{if(e.document===vscode.window.activeTextEditor?.document && sharing()) changed();}),
    vscode.languages.onDidChangeDiagnostics(()=>{if(sharing() && config().get('shareProblems',true)) changed();}),
    view.onDidChangeVisibility(()=>{if(view.visible) void refreshUsage(true); else clearTimeout(usageTimer);}),
    vscode.workspace.onDidChangeWorkspaceFolders(changed),
    vscode.workspace.onDidChangeConfiguration(e=>{
      if(!e.affectsConfiguration('ocov')) return;
      if(!sharing() || e.affectsConfiguration('ocov.terminalOutput') || e.affectsConfiguration('ocov.followSession') || !config().get('workspaceChat',true)) {
        resetTerminal();
      }
      changed();
    })];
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
