import {execFile} from 'node:child_process';
import {statSync} from 'node:fs';
import {dirname, isAbsolute, join} from 'node:path';
import {promisify} from 'node:util';

export function executable(setting: string): string {
  const local = process.env.LOCALAPPDATA;
  const dirs = (process.env.PATH ?? '').split(';').filter(d => isAbsolute(d));
  const paths = setting ? [setting] : [
    ...(local ? [join(local, 'Programs', 'OpenCode', 'opencode.exe')] : []),
    ...dirs.map(d => join(d, 'opencode.exe'))
  ];
  for (const file of paths) {
    if (!isAbsolute(file) || !/\.exe$/i.test(file)) continue;
    try { if (statSync(file).isFile()) return file; } catch { /* try next directory */ }
  }
  throw new Error('CLI unavailable');
}

export function localLink(output: string): URL {
  for (const text of output.split(/\r?\n/)) {
    const line = text.trim();
    if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/auth\/connect\/[A-Za-z0-9._~%=-]+$/.test(line)) continue;
    const url = new URL(line);
    if (url.pathname.startsWith('/auth/connect/') && url.pathname.length > 14) return url;
  }
  throw new Error('No local pairing link');
}

export async function pair(file: string): Promise<URL> {
  const result = await promisify(execFile)(file, ['pair'], {
    windowsHide: true, timeout: 20000, cwd: dirname(file), encoding: 'utf8'
  });
  return localLink(result.stdout + '\n' + result.stderr);
}
