const {test}=require('node:test');
const assert=require('node:assert/strict');
const {replies,replyLabel,summarize}=require('../dist/replies');
const user={type:'user',created:0}, idle={type:'idle'};
const step={type:'assistant',finish:'tool-calls',cost:0.03,tokens:20,duration:500,completed:1000};
const final={...step,finish:'stop',cost:0.12,completed:211000,tokens:277,duration:4500};
test('one cost includes tool steps but ignores unfinished replies and synthetic events',()=>{
  const items=replies([step,user,idle,final,{type:'synthetic'},step,user,idle,final,user]);
  assert.equal(items.length,2);
  assert.equal(replyLabel(items[0],true),'3分 31秒 · 59.4 tok/s · $0.15');
  assert.equal(items[1].cost,0.12);
});
test('do not count a truncated or unfinished turn, or assign missing fees a zero',()=>{
  assert.deepEqual(replies([step,user,idle,final]),[]);
  assert.equal(replies([final,{...step,cost:undefined},user])[0].cost,undefined);
  assert.match(replyLabel({seconds:4,cost:0.002},false),/\$0.0020/);
});
test('strip content and count output and reasoning over streaming duration',()=>{
  const summary=summarize({type:'assistant',time:{created:0,firstToken:200,streamed:700},tokens:{output:10,reasoning:2},content:[{type:'reasoning',text:'abc'}]});
  assert.equal(summary.tokens,12);
  assert.equal(summary.duration,500);
  assert.equal('content' in summary,false);
});
