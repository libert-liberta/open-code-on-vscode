import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';

// OpenCode's web app publishes its active chat in the browser history. Host just
// the static shell on loopback: the app still pairs directly with OpenCode.
export async function sessionView(link:URL) {
  if (link.protocol!=='http:' || link.hostname!=='127.0.0.1' || !link.port) throw new Error('Expected local OpenCode');
  const origin=link.origin;
  const response=await fetch(origin+'/',{redirect:'error',signal:AbortSignal.timeout(6000)});
  const html=await response.text();
  if(!response.ok || !html.includes('src="boot.js') || !html.includes('id="page"')) throw new Error('Unsupported web app');
  const nonce=randomBytes(18).toString('hex');
  const path=`/${nonce}/`;
  const script=`<script nonce="${nonce}">
    let last;
    function reportSession(){
      const params=new URLSearchParams(location.search);
      const id=params.get('session')||'';
      if(id===last) return;
      last=id;
      parent.postMessage({ocovSession:id},'*');
    }
    setInterval(reportSession,300);
    addEventListener('pageshow',reportSession);
  </script>`;
  const shell=html.replace('<meta charset="utf-8">',`<meta charset="utf-8"><base href="${origin}/">${script}`);
  const server=createServer((req,res)=>{
    const address=server.address();
    if(!address || typeof address==='string' || req.headers.host!==`127.0.0.1:${address.port}` ||
      req.method!=='GET' || req.url?.split('?')[0]!==path) {
      res.writeHead(404).end();return;
    }
    res.writeHead(200,{
      'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':`default-src 'self' ${origin}; base-uri ${origin}; script-src ${origin} 'nonce-${nonce}' 'wasm-unsafe-eval'; style-src 'self' ${origin} 'unsafe-inline'; img-src 'self' data: https: blob: ${origin}; font-src ${origin} data:; media-src ${origin} data: blob:; connect-src ${origin} data: blob:; worker-src 'self' blob:; object-src 'none'`
    }).end(shell);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();
  if(!address || typeof address==='string') {server.close();throw new Error('Cannot open local app');}
  const base=new URL(`http://127.0.0.1:${address.port}${path}`);
  return {
    base,
    open(pair:URL,id?:string) {
      if(pair.origin!==origin || (id && !/^ses_[a-zA-Z0-9_-]+$/.test(id))) throw new Error('Invalid chat');
      const url=new URL(base);
      url.searchParams.set('server',origin);
      if (id) url.searchParams.set('session',id);
      url.hash='pair='+pair.pathname.slice('/auth/connect/'.length);
      return url.href;
    },
    dispose(){server.close();server.closeAllConnections();}
  };
}
