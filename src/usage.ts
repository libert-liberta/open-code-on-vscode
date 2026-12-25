export interface ContextUsage {
  compacted?:boolean;
  window:{measured:number; lastOutput:number; lastReasoning:number; limit:number};
}

const valid = (n:unknown): n is number => typeof n==='number' && Number.isFinite(n) && n>=0;

export function meter(context:ContextUsage|undefined, cost:number|undefined, ja:boolean) {
  const w=context?.window;
  const count=w && [w.measured,w.lastOutput,w.lastReasoning].every(valid) && !(context?.compacted && !w.measured)
    ? w.measured+w.lastOutput+w.lastReasoning : undefined;
  const limit=w && valid(w.limit) && w.limit>0 ? w.limit : undefined;
  const percent=count!==undefined && limit ? Math.min(100,Math.round(count/limit*100)) : undefined;
  const tokens=count===undefined?'—':count<1000?String(count):count<999500?`${Math.round(count/1000)}k`:`${+(count/1e6).toFixed(2)}M`;
  const dollars=valid(cost)?`$${cost.toFixed(2)}`:'—';
  const full=(n?:number)=>n?.toLocaleString('en-US')??'—';
  const description=`${ja?'連携先のコンテキスト':'Linked chat context'}: ${full(count)} / ${full(limit)} ${percent===undefined?'':`(${percent}%)`}\n`+
    `${ja?'会話の累計料金':'Session cost'}: ${dollars} USD`;
  return {label:`${tokens} · ${dollars}`,percent,description};
}
