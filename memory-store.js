import { embed, cosine, toArray, fromArray } from './embedding.js';

const MAX_WORKING=7, MAX_EPISODIC=500, MAX_SEMANTIC=300;
const keywords = texts => {
  const counts=new Map();
  for(const text of texts)for(const word of String(text).split(/\s+/).filter(x=>x.length>2))counts.set(word,(counts.get(word)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([word])=>word);
};
const normalizeVector = values => {const v=Float32Array.from(values);let n=Math.sqrt(v.reduce((s,x)=>s+x*x,0))||1;for(let i=0;i<v.length;i++)v[i]/=n;return v};

export class MemoryStore {
  constructor(state={}){
    this.day=Number.isInteger(state.day)?state.day:0;this.nextId=Number.isInteger(state.nextId)?state.nextId:1;
    this.episodic=(state.episodic||[]).map(x=>({...x,vector:fromArray(x.vector)}));
    this.semantic=(state.semantic||[]).map(x=>({...x,vector:fromArray(x.vector)}));
    this.working=this.episodic.slice(-MAX_WORKING);
  }
  encode(text,importance=.5,source='user'){
    const item={id:this.nextId++,text:String(text).trim(),vector:embed(text),importance:Math.max(0,Math.min(1,Number(importance)||0)),strength:1,createdAt:Date.now(),day:this.day,source};
    this.episodic.push(item);this.working.push(item);
    if(this.working.length>MAX_WORKING)this.working.shift();
    if(this.episodic.length>MAX_EPISODIC)this.episodic.splice(0,this.episodic.length-MAX_EPISODIC);
    return item;
  }
  recall(query,limit=5){
    const q=embed(query), candidates=[...this.episodic.map(item=>({item,type:'episodic'})),...this.semantic.map(item=>({item,type:'semantic'}))];
    return candidates.map(x=>({...x,score:.72*cosine(q,x.item.vector)+.18*Math.min(1,x.item.strength||0)+.10*(x.item.importance||0)})).sort((a,b)=>b.score-a.score).slice(0,limit);
  }
  consolidate({similarityThreshold=.48}={}){
    this.day++;
    for(const item of this.episodic)item.strength*=.78;
    for(const item of this.semantic)item.strength=Math.min(1.5,item.strength*.97);
    const ranked=[...this.episodic].sort((a,b)=>(b.importance*b.strength)-(a.importance*a.strength));
    const consumed=new Set();
    for(const item of ranked){
      if(consumed.has(item.id))continue;
      let match=this.semantic.find(memory=>cosine(memory.vector,item.vector)>=similarityThreshold);
      if(match){const oldCount=match.count||1;match.vector=normalizeVector(match.vector.map((v,i)=>v*oldCount+item.vector[i]));match.count=oldCount+1;match.strength=Math.min(1.5,match.strength+.16);match.importance=Math.max(match.importance,item.importance);match.keywords=keywords([match.text,item.text]);match.text=match.text===item.text?match.text:`${match.text} · ${item.text}`;consumed.add(item.id);continue;}
      const cluster=ranked.filter(other=>!consumed.has(other.id)&&cosine(other.vector,item.vector)>=similarityThreshold);
      if(cluster.length>=2){const sum=new Float32Array(item.vector.length);for(const entry of cluster)entry.vector.forEach((v,i)=>sum[i]+=v);
        this.semantic.push({id:this.nextId++,text:cluster.map(x=>x.text).join(' · '),vector:normalizeVector(sum),count:cluster.length,strength:1.15,importance:Math.max(...cluster.map(x=>x.importance)),keywords:keywords(cluster.map(x=>x.text)),createdAt:Date.now()});
        cluster.forEach(x=>consumed.add(x.id));
      }
    }
    this.episodic=this.episodic.filter(item=>!consumed.has(item.id)&&!(item.strength<.25&&item.importance<.45));
    this.working=this.working.filter(item=>this.episodic.some(x=>x.id===item.id)).slice(-MAX_WORKING);
    if(this.semantic.length>MAX_SEMANTIC)this.semantic.splice(0,this.semantic.length-MAX_SEMANTIC);
    return {day:this.day,consolidated:consumed.size,episodic:this.episodic.length,semantic:this.semantic.length};
  }
  toJSON(){return {day:this.day,nextId:this.nextId,episodic:this.episodic.map(x=>({...x,vector:toArray(x.vector)})),semantic:this.semantic.map(x=>({...x,vector:toArray(x.vector)}))};}
}
