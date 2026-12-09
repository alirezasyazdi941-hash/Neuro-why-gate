const PRIOR={math:{ast:[8,1],retrieval:[1,6],recall:[4,1]},fact:{retrieval:[3,2],recall:[4,1],ast:[1,4]}};
const clamp=x=>Math.max(0,Math.min(1,x));
function sampleNormal(){const u=Math.random()||1e-9,v=Math.random()||1e-9;return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
export function planCandidates(domain,candidates,history,{samples=240}={}){
  const scored=candidates.map(candidate=>{
    const key=`${domain}:${candidate.kind}`,prior=PRIOR[domain]?.[candidate.kind]||[1,1],record=history[key]||{wins:prior[0],losses:prior[1]};
    const n=record.wins+record.losses,mean=record.wins/n,sd=Math.sqrt(mean*(1-mean)/(n+1));let utility=0;
    for(let i=0;i<samples;i++){const p=clamp(mean+sd*sampleNormal());utility+=p-.5*(1-p);}
    return {...candidate,estimatedSuccess:mean,utility:utility/samples,historyKey:key};
  }).sort((a,b)=>b.utility-a.utility);
  return scored;
}

export function successRate(domain,kind,history={}){const prior=PRIOR[domain]?.[kind]||[1,1],r=history[`${domain}:${kind}`]||{wins:prior[0],losses:prior[1]};const n=r.wins+r.losses;return {mean:r.wins/n,n};}
