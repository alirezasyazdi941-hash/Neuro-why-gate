import { MemoryStore } from './memory-store.js';
import { CognitiveAgent, DEFAULT_KNOWLEDGE } from './cognitive-agent.js';
const KEY='ycca-neuromem-unified-v1';
function parse(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function migrateLegacy(){
  const ycca=parse('ycca0'),neuro=parse('neuromem_hash');
  const memory=new MemoryStore(),knowledge=[...DEFAULT_KNOWLEDGE],history={};
  if(ycca){for(const fact of ycca.kb||[])if(typeof fact==='string'&&!knowledge.includes(fact))knowledge.push(fact);
    for(const item of ycca.ep||[])if(item.q&&item.ans)memory.encode(`${item.q} ${item.ans}`,item.s??.5,'migrated-ycca');
    for(const [legacyKey,value] of Object.entries(ycca.arms||{})){
      const key=legacyKey.endsWith(':rag')?legacyKey.replace(/:rag$/,':retrieval'):legacyKey;
      history[key]={wins:Number(value.w??value.wins??1),losses:Number(value.l??value.losses??1)};
    }
  }
  if(neuro){
    for(const item of neuro.ep||[])if(item.text)memory.encode(item.text,item.imp??.5,'migrated-neuromem');
    for(const item of neuro.sem||[])if(item.text)memory.encode(item.text,item.imp??.5,'migrated-neuromem-semantic');
    memory.day=Math.max(memory.day,neuro.day||0);
  }
  return new CognitiveAgent({memory,knowledge,history});
}
export function loadAgent(){
  const saved=parse(KEY);
  if(saved?.version===1)return new CognitiveAgent({memory:new MemoryStore(saved.memory),knowledge:saved.knowledge||DEFAULT_KNOWLEDGE,history:saved.history||{},threshold:saved.threshold,whyMode:saved.whyMode,whyLog:saved.whyLog,whyStats:saved.whyStats});
  return migrateLegacy();
}
export function saveAgent(agent){
  try{localStorage.setItem(KEY,JSON.stringify({version:1,memory:agent.memory.toJSON(),knowledge:agent.knowledge,history:agent.history,threshold:agent.threshold,whyMode:agent.whyMode,whyLog:agent.whyLog,whyStats:agent.whyStats,savedAt:new Date().toISOString()}));return true;}
  catch(error){console.warn('Persistence failed:',error);return false;}
}
export function exportAgent(agent){return new Blob([JSON.stringify({schema:'ycca-neuromem-agent',version:1,exportedAt:new Date().toISOString(),memory:agent.memory.toJSON(),knowledge:agent.knowledge,history:agent.history,whyMode:agent.whyMode,whyLog:agent.whyLog,whyStats:agent.whyStats},null,2)],{type:'application/json'});}
export function importAgent(agent,data){if(data?.schema!=='ycca-neuromem-agent'||data.version!==1)throw new Error('فرمت فایل پشتیبان معتبر نیست.');agent.memory=new MemoryStore(data.memory);agent.knowledge=Array.isArray(data.knowledge)?data.knowledge:DEFAULT_KNOWLEDGE;agent.history=data.history||{};if(data.whyMode)agent.whyMode=data.whyMode;agent.whyLog=Array.isArray(data.whyLog)?data.whyLog:[];if(data.whyStats)agent.whyStats={...agent.whyStats,...data.whyStats};return agent;}
