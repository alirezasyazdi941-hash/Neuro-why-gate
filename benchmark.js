import { MemoryStore } from './memory-store.js';
import { searchBM25 } from './bm25.js';
import { calculate } from './safe-calculator.js';
const TOPICS=[['قهوه','اسپرسو','کافه','دمنوش','لاته'],['فوتبال','گل','استادیوم','پنالتی','لیگ'],['پایتون','کد','تابع','دیباگ','کتابخانه'],['سفر','هتل','بلیط','شمال','ساحل'],['موسیقی','گیتار','کنسرت','آهنگ','ملودی']];
function seeded(seed=42){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export async function runBenchmark(){
  const random=seeded(),pick=a=>a[Math.floor(random()*a.length)],memory=new MemoryStore(),flat=[];
  for(let day=0;day<5;day++){
    for(let i=0;i<10;i++){const topic=TOPICS[i%TOPICS.length],text=`${topic[0]} ${pick(topic)} ${pick(topic)} تجربه روز ${day}`;flat.push(text);memory.encode(text,.55,`topic-${i%5}`);}
    for(let i=0;i<8;i++){const text=Array.from({length:4},()=>`noise${Math.floor(random()*10000)}`).join(' ');flat.push(text);memory.encode(text,.15,'noise');}
    memory.consolidate({similarityThreshold:.43});
  }
  let hybridHits=0,ragHits=0,queries=0;const t0=performance.now();
  for(let topicIndex=0;topicIndex<TOPICS.length;topicIndex++)for(let sample=0;sample<4;sample++){
    const topic=TOPICS[topicIndex],query=`${pick(topic)} ${pick(topic)}`;
    const hybrid=memory.recall(query,3),rag=searchBM25(query,flat,{limit:3});
    if(hybrid.some(x=>x.item.text.includes(topic[0])))hybridHits++;
    if(rag.some(x=>x.text.includes(topic[0])))ragHits++;
    queries++;
  }
  const elapsed=performance.now()-t0;
  const calcChecks=[['۱۲ × (۳ + ۴)','84'],['2^10','1024'],['100 / 8','12.5'],['۷۲ - ۲۵','47']];
  const passed=calcChecks.filter(([q,a])=>calculate(q)===a).length;
  return {queries,hybridAccuracy:hybridHits/queries,ragAccuracy:ragHits/queries,episodic:memory.episodic.length,semantic:memory.semantic.length,calculatorPassed:passed,calculatorTotal:calcChecks.length,elapsed};
}
