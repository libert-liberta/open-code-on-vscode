interface Message {
  type:string;
  time:{created:number;completed?:number;firstToken?:number;streamed?:number};
  tokens?:{output:number;reasoning:number};
  content?:{type:string;text?:string}[];
  cost?:number;
  finish?:string;
}

export interface Reply { end:number; seconds:number; rate?:number; cost?:number }

// Retain only timings and numeric usage from the local message history.
export function summarize(m:Message) {
  const {created,completed,firstToken,streamed}=m.time;
  const tokens=m.tokens ? m.tokens.output+m.tokens.reasoning : undefined;
  let duration:number|undefined;
  if (streamed!==undefined && tokens!==undefined) {
    const visible=m.content?.reduce((n,p)=>n+(p.type==='reasoning'?p.text?.length??0:0),0)??0;
    const decode=streamed-(firstToken??created);
    duration=visible<(m.tokens?.reasoning??0) || tokens>decode*3 ? streamed-created : decode;
  }
  return {type:m.type,created,completed,finish:m.finish,cost:m.cost,tokens,duration};
}

// The API returns newest first. Only count a turn when its start is present,
// so a page boundary cannot silently turn part of a reply into its full cost.
export function replies(rows:ReturnType<typeof summarize>[]):Reply[] {
  const result:Reply[]=[];
  let steps:typeof rows=[];
  let ended=false;
  for(const row of rows){
    if(row.type==='assistant') {steps.push(row);continue;}
    if(row.type==='idle') {steps=[];ended=true;continue;}
    if(row.type!=='user') continue;
    const last=steps[0];
    if(last?.completed && (ended || (last.finish && last.finish!=='tool-calls'))){
      let cost=0, tokens=0, ms=0;
      for(const step of steps){
        cost+=step.cost??NaN;
        tokens+=step.tokens??NaN;
        ms+=step.duration??NaN;
      }
      result.push({end:last.completed,seconds:Math.max(0,Math.round((last.completed-row.created)/1000)),
        rate:ms>0 && tokens>0 ? tokens*1000/ms : undefined,
        cost:Number.isFinite(cost) && cost>=0 ? cost : undefined});
    }
    steps=[];ended=false;
  }
  return result.slice(0,10);
}

export function replyLabel(r:Reply,ja:boolean) {
  const min=Math.floor(r.seconds/60),sec=r.seconds%60;
  const time=(min?min+(ja?'分 ':'m '):'')+sec+(ja?'秒':'s');
  const amount=r.cost===undefined?'—':r.cost>0 && r.cost<0.0001?'<$0.0001':`$${r.cost.toFixed(r.cost>0 && r.cost<0.01?4:2)}`;
  return [time,r.rate===undefined?'':`${r.rate.toFixed(1)} tok/s`,amount].filter(Boolean).join(' · ');
}
