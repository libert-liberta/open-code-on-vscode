import type * as vscode from 'vscode';
import {stripVTControlCharacters} from 'node:util';
import {activePath} from './workspace';

export type TerminalFailure={exitCode:number;output:string};
export type TerminalMode='off'|'confirm'|'auto';
type Point={line:number;column:number};
type Problem={file:string;at:Point;severity:'error'|'warning';message:string};
export interface EditorContext {
  workspaceRoot?:string;
  activeFile?:string;
  dirty?:boolean;
  cursor?:Point;
  selection?:{start:Point;endExclusive:Point;text:string;truncated:boolean};
  problems?:Problem[];
  terminal?:TerminalFailure;
}

export function sanitize(text:string) {
  return stripVTControlCharacters(text).replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'')
    .replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/gi,'[redacted]')
    .replace(/(?:^|\n)[^\n]*(?:\b(?:authorization|cookie|password|passwd|secret|token|api[_-]?key)\b\s*["']?\s*[:=]|(?:token|secret|password|api[_-]?key)\s*=|\bbearer\s+|\/auth\/connect\/|:\/\/[^\s/]+:[^\s/]+@)[^\n]*/gi,'\n[redacted]')
    .replace(/\b(?:gh[pousr]_|github_pat_|sk-|AKIA)[a-zA-Z0-9_-]{12,}/g,'[redacted]');
}

const point=(p:vscode.Position):Point=>({line:p.line+1,column:p.character+1});

export function editorContext(v:typeof vscode,root:string,settings:vscode.WorkspaceConfiguration):EditorContext {
  const editor=v.window.activeTextEditor;
  const doc=editor?.document;
  const relative=(uri:vscode.Uri)=>uri.scheme==='file' && v.workspace.getWorkspaceFolder(uri)?.uri.fsPath===root ? activePath(root,uri.fsPath):undefined;
  const activeFile=doc && relative(doc.uri);
  const result:EditorContext={};
  if (activeFile && editor && doc) {
    result.activeFile=activeFile;
    result.dirty=doc.isDirty;
    const sel=editor.selection;
    if (settings.get('shareCursor',true)) result.cursor=point(sel.active);
    if (!sel.isEmpty && settings.get('shareSelection',true)) {
      const start=doc.offsetAt(sel.start),end=doc.offsetAt(sel.end);
      const truncated=end-start>2000;
      const range=truncated?new v.Range(sel.start,doc.positionAt(start+2000)):sel;
      result.selection={start:point(sel.start),endExclusive:point(sel.end),text:sanitize(doc.getText(range)).slice(0,2000),truncated};
    }
  }
  if (settings.get('shareProblems',true)) {
    const groups:Problem[][]=[[],[],[],[]];
    for(const [uri,diagnostics] of v.languages.getDiagnostics()) {
      const file=relative(uri);
      if (!file) continue;
      for(const d of diagnostics) {
        if (d.severity!==v.DiagnosticSeverity.Error && d.severity!==v.DiagnosticSeverity.Warning) continue;
        const group=groups[(file===activeFile?0:2)+d.severity];
        if(group.length<8) group.push({file,at:point(d.range.start),severity:d.severity===0?'error':'warning',message:sanitize(d.message.slice(0,500)).slice(0,250)});
      }
    }
    const problems=groups.flat().slice(0,8);
    if(problems.length) result.problems=problems;
  }
  return result;
}

// Shell integration streams are only available from the start of the execution.
// Keep a bounded tail in memory; never request the command line or terminal history.
export function captureFailures(v:typeof vscode, scope:()=>string|undefined, receive:(failure:TerminalFailure)=>void) {
  let generation=0;
  let latest=0;
  const streams=new Map<vscode.TerminalShellExecution,{scope:string;tail:Promise<string>}>();
  async function read(execution:vscode.TerminalShellExecution,epoch:number) {
    let tail='';
    try {
      for await(const chunk of execution.read()) {
        if(epoch!==generation) return '';
        tail=(tail+chunk.slice(-6000)).slice(-6000);
      }
      return sanitize(tail).trim().slice(-1500);
    } catch { return ''; }
  }
  const start=v.window.onDidStartTerminalShellExecution(e=>{
    const key=scope();
    const cwd=e.execution.cwd??e.shellIntegration.cwd;
    if (!key || cwd?.scheme!=='file' || v.workspace.getWorkspaceFolder(cwd)?.uri.fsPath!==key) return;
    streams.set(e.execution,{scope:key,tail:read(e.execution,generation)});
  });
  const end=v.window.onDidEndTerminalShellExecution(async e=>{
    const stream=streams.get(e.execution);
    streams.delete(e.execution);
    if (!stream || e.exitCode===undefined || e.exitCode===0) return;
    const seq=++latest;
    const output=await stream.tail;
    if (output && seq===latest && scope()===stream.scope) receive({exitCode:e.exitCode,output});
  });
  function reset() {generation++;latest++;streams.clear();}
  return {reset,dispose(){reset();start.dispose();end.dispose();}};
}
