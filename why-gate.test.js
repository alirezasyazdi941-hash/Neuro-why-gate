import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStore } from './memory-store.js';
import { CognitiveAgent } from './cognitive-agent.js';

const make=(opts={})=>new CognitiveAgent({memory:new MemoryStore(),threshold:.3,...opts});

test('gate explains itself and skips BM25 for arithmetic',()=>{
  const agent=make(),r=agent.answer('۱۲ × (۳ + ۴)');
  assert.equal(r.answer,'84');assert.equal(r.kind,'ast');
  assert.ok(r.trace.some(([title])=>title==='M0 · چرا؟'));
  assert.ok(r.trace.some(([title,detail])=>title.startsWith('M5')&&detail.includes('غیرضروری')));
  assert.ok(agent.whySummary().skippedActions>=1);
});
test('query without a goal triggers no action',()=>{
  const agent=make(),r=agent.answer('؟ !');
  assert.equal(r.answer,null);assert.equal(r.kind,'abstain');assert.equal(agent.whySummary().rejected,1);
});
test('off mode keeps original behaviour and adds no M0',()=>{
  const agent=make({whyMode:'off'}),r=agent.answer('پایتخت فرانسه کجاست؟');
  assert.match(r.answer,/پاریس/);assert.ok(!r.trace.some(([title])=>title.startsWith('M0')));assert.equal(agent.whyLog.length,0);
});
test('always mode still answers factual queries',()=>{
  const r=make().answer('پایتخت فرانسه کجاست؟');assert.match(r.answer,/پاریس/);
});
test('adaptive habit with no candidate falls back and counts the miss',()=>{
  const agent=make({whyMode:'adaptive',history:{'fact:recall':{wins:20,losses:2}}}),r=agent.answer('پایتخت فرانسه کجاست؟');
  assert.match(r.answer,/پاریس/);assert.equal(agent.whySummary().fallbacks,1);
});
test('feedback labels the why record and yields a Brier score',()=>{
  const agent=make(),r=agent.answer('۱۲ × (۳ + ۴)');agent.recordFeedback(r,true);
  const s=agent.whySummary();assert.equal(s.labeled,1);assert.ok(s.brier>=0&&s.brier<=1);
});
