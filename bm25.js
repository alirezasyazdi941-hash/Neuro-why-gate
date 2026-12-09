import { tokenize } from './text.js';
export function searchBM25(query,documents,{limit=5,k1=1.5,b=.75}={}){
  const terms=tokenize(query), docs=documents.map(text=>({text,tokens:tokenize(text)}));
  if(!terms.length||!docs.length)return [];
  const avg=docs.reduce((s,d)=>s+d.tokens.length,0)/docs.length||1,df=new Map();
  for(const doc of docs)for(const term of new Set(doc.tokens))df.set(term,(df.get(term)||0)+1);
  return docs.map(doc=>{let score=0,matched=0;for(const term of new Set(terms)){const tf=doc.tokens.filter(t=>t===term).length;if(!tf)continue;matched++;const idf=Math.log(1+(docs.length-(df.get(term)||0)+.5)/((df.get(term)||0)+.5));score+=idf*(tf*(k1+1))/(tf+k1*(1-b+b*doc.tokens.length/avg));}return {text:doc.text,score,coverage:matched/new Set(terms).size};}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit);
}
