import { normalize, tokenize } from './text.js';

// Deterministic lexical feature hashing (not a pretrained semantic language model).
export const DIMENSIONS = 256;
function hash(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
export function embed(text){
  const vector=new Float32Array(DIMENSIONS);
  for(const word of tokenize(text)){
    vector[hash(`w:${word}`)%DIMENSIONS]+=1;
    const padded=` ${normalize(word)} `;
    for(let i=0;i<padded.length-2;i++)vector[hash(`c:${padded.slice(i,i+3)}`)%DIMENSIONS]+=.35;
  }
  let norm=Math.sqrt(vector.reduce((sum,n)=>sum+n*n,0))||1;
  for(let i=0;i<vector.length;i++)vector[i]/=norm;
  return vector;
}
export function cosine(a,b){let sum=0;for(let i=0;i<DIMENSIONS;i++)sum+=(a[i]||0)*(b[i]||0);return sum}
export function toArray(vector){return Array.from(vector)}
export function fromArray(array){return Float32Array.from(array||[])}
