import { normalize } from './text.js';

// Recursive-descent arithmetic parser. Never uses eval() or Function().
export function calculate(expression){
  const source=normalize(expression).replace(/[=؟?]/g,'').replace(/×/g,'*').replace(/÷/g,'/').replace(/\s+/g,'');
  const tokens=source.match(/\d+(?:\.\d+)?|[()+\-*/^]/g)||[];
  if(!tokens.length||tokens.join('')!==source)throw new Error('عبارت ریاضی معتبر نیست.');
  let index=0;
  const primary=()=>{const token=tokens[index++];if(token==='('){const value=additive();if(tokens[index++]!==')')throw new Error('پرانتز بسته نشده است.');return value;}if(token==='-' )return -unary();if(token==='+')return unary();if(token===undefined||!Number.isFinite(Number(token)))throw new Error('عدد مورد انتظار بود.');return Number(token);};
  const power=()=>{const base=primary();if(tokens[index]==='^'){index++;return Math.pow(base,power());}return base;};
  const unary=()=>{if(tokens[index]==='-'){index++;return -unary();}if(tokens[index]==='+'){index++;return unary();}return power();};
  const multiplicative=()=>{let value=unary();while(tokens[index]==='*'||tokens[index]==='/'){const op=tokens[index++],right=unary();value=op==='*'?value*right:value/right;}return value;};
  function additive(){let value=multiplicative();while(tokens[index]==='+'||tokens[index]==='-'){const op=tokens[index++],right=multiplicative();value=op==='+'?value+right:value-right;}return value;}
  const result=additive();if(index!==tokens.length||!Number.isFinite(result))throw new Error('محاسبه نامعتبر یا خارج از محدوده است.');return Number.isInteger(result)?String(result):String(Number(result.toFixed(8)));
}
export function looksLikeMath(query){const s=normalize(query).replace(/[=؟?]/g,'').replace(/[×÷]/g,'*');return /\d/.test(s)&&/[+\-*/^]/.test(s)&&/^[\d\s.+\-*/^()]+$/.test(s);}
