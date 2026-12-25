import * as vscode from 'vscode';
import {randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {executable, pair} from './cli';

const ja = vscode.env.language.startsWith('ja');
const t = (en: string, jp: string) => ja ? jp : en;
const cli = () => executable(vscode.workspace.getConfiguration('ocov').get<string>('executable', '').trim());
const error = t('Check ocov.executable and run opencode service status in Windows.',
  'ocov.executable の設定と Windows での opencode service status の結果を確認してください。');

function page(url?: URL, status = '') {
  const nonce = randomBytes(18).toString('hex');
  return `<!doctype html><html lang="${ja ? 'ja' : 'en'}"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${url?.origin ?? "'none'"}; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
  <style nonce="${nonce}">
    body{padding:0;height:100vh;display:flex;flex-direction:column}
    nav{display:flex;flex-wrap:wrap;gap:5px;padding:6px}
    button{font:inherit;color:var(--vscode-button-secondaryForeground);background:var(--vscode-button-secondaryBackground);border:0;padding:5px 8px;cursor:pointer}
    button:hover{background:var(--vscode-button-secondaryHoverBackground)}
    iframe{width:100%;min-height:0;flex:1;border:0}p{padding:10px}
  </style></head><body><nav>
    <button id="reload">${t('Reconnect','再接続')}</button>
    <button id="browser">${t('Browser','ブラウザー')}</button>
    <button id="terminal">${t('Terminal','ターミナル')}</button>
  </nav>
  ${url ? `<iframe title="OpenCode V2" referrerpolicy="no-referrer" src="${url.href}"></iframe>` : `<p role="status">${status}</p>`}
  <script nonce="${nonce}">
    const api=acquireVsCodeApi();
    for(const button of document.querySelectorAll('button')) button.onclick=()=>api.postMessage(button.id);
  </script></body></html>`;
}

function resolveWebviewView(view: vscode.WebviewView) {
  const web = view.webview;
  web.options = {enableScripts:true, localResourceRoots:[]};
  let revision = 0;
  async function refresh() {
    const n = ++revision;
    web.html = page(undefined, t('Connecting to OpenCode…','OpenCode に接続中…'));
    try {
      const url = await pair(cli());
      if (n === revision) web.html = page(url);
    } catch {
      if (n === revision) web.html = page(undefined, error);
    }
  }
  const listener = web.onDidReceiveMessage(async action => {
    try {
      if (action === 'reload') return refresh();
      if (action === 'browser') {
        const uri = vscode.Uri.parse((await pair(cli())).href);
        if (!await vscode.env.openExternal(uri)) vscode.window.showErrorMessage(error);
      }
      if (action === 'terminal') {
        const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
        if (vscode.env.remoteName || (folder && folder.scheme !== 'file')) {
          return vscode.window.showWarningMessage(t('Use a local Windows workspace.', 'Windows のローカルフォルダーを開いてください。'));
        }
        vscode.window.createTerminal({name:'OpenCode V2',shellPath:cli(),cwd:folder ?? homedir()}).show();
      }
    } catch { vscode.window.showErrorMessage(error); }
  });
  view.onDidDispose(() => { revision++; listener.dispose(); });
  return refresh();
}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('ocov.chat', {resolveWebviewView}, {webviewOptions:{retainContextWhenHidden:true}}),
    vscode.commands.registerCommand('ocov.open', () => vscode.commands.executeCommand('ocov.chat.focus'))
  );
}
