import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, looksLikeMath } from './safe-calculator.js';
import { MemoryStore } from './memory-store.js';
import { searchBM25 } from './bm25.js';
import { CognitiveAgent } from './cognitive-agent.js';

test('safe calculator handles precedence, parentheses and Persian digits',()=>{
  assert.equal(calculate('۱۲ × (۳ + ۴)'),'84');
  assert.equal(calculate('2^10'),'1024');
  assert.equal(calculate('100 / 8'),'12.5');
  assert.equal(calculate('-2^2'),'-4');
});
test('safe calculator rejects executable or malformed input',()=>{
  assert.throws(()=>calculate('alert(1)'));
  assert.throws(()=>calculate('2/0'));
  assert.equal(looksLikeMath('قیمت دلار امروز'),false);
});
test('BM25 ranks a matching document first',()=>{
  const result=searchBM25('پایتخت فرانسه کجاست',['نویسنده شاهنامه فردوسی است','پایتخت فرانسه پاریس است']);
  assert.equal(result[0].text,'پایتخت فرانسه پاریس است');
});
test('memory encodes, recalls and persists vectors',()=>{
  const memory=new MemoryStore();memory.encode('امروز قهوه اسپرسو در کافه خوردم',.8);
  assert.match(memory.recall('قهوه اسپرسو',1)[0].item.text,/قهوه/);
  const restored=new MemoryStore(memory.toJSON());assert.equal(restored.episodic.length,1);
});
test('agent routes arithmetic through AST and retrieves facts',()=>{
  const memory=new MemoryStore(),agent=new CognitiveAgent({memory,threshold:.3});
  const math=agent.answer('۱۲ × (۳ + ۴)');assert.equal(math.answer,'84');assert.equal(math.kind,'ast');
  const fact=agent.answer('پایتخت فرانسه کجاست؟');assert.match(fact.answer,/پاریس/);
});
