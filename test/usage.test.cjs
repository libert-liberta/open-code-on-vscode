const {test}=require('node:test');
const assert=require('node:assert/strict');
const {meter}=require('../dist/usage');
const window={measured:130000,lastOutput:800,lastReasoning:200,limit:262000};
test('matches desktop context and cost label',()=>{
  const result=meter({window},8.451,true);
  assert.equal(result.label,'131k · $8.45');
  assert.equal(result.percent,50);
  assert.match(result.description,/131,000 \/ 262,000/);
});
test('zero, unavailable and compacted readings remain distinct',()=>{
  const empty={measured:0,lastOutput:0,lastReasoning:0,limit:0};
  assert.equal(meter({window:empty},0,false).label,'0 · $0.00');
  assert.equal(meter(undefined,undefined,true).label,'— · —');
  assert.equal(meter({window:empty,compacted:true},1,true).label,'— · $1.00');
  assert.equal(meter({window:{...window,limit:1}},0,false).percent,100);
});
