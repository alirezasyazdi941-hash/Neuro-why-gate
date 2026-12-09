import { CognitiveAgent } from './cognitive-agent.js';
import { loadAgent, saveAgent, exportAgent, importAgent } from './persistence.js';
import { runBenchmark } from './benchmark.js';
import { escapeHTML } from './text.js';

const $=selector=>document.querySelector(selector);
let agent=loadAgent(),lastResult=null,lastQuery='';
const persist=()=>{const ok=saveAgent(agent);$('#runtimeStatus').textContent=ok?'موتور محلی · ذخیره شد':'خطای ذخیره‌سازی محلی';};
const fmt=value=>Number(value).toFixed(2);
function renderStats(){
  const w=agent.whySummary();$('#whyStats').textContent=w.n?`دروازه «چرا»: ${w.n} پرسش · ${w.skippedActions} مسیر حذف · ${w.fallbacks} بازگشت · ${w.rejected} بدون هدف${w.brier===null?'':` · Brier پیش‌بینی ${w.brier.toFixed(3)}`}`:'';
  $('#statMem').textContent=agent.memory.episodic.length+agent.memory.semantic.length;
  $('#statSem').textContent=agent.memory.semantic.length;
  $('#statDay').textContent=agent.memory.day;
  $('#wmCount').textContent=`${agent.memory.working.length}/7`;
  $('#epCount').textContent=agent.memory.episodic.length;
  $('#semCount').textContent=agent.memory.semantic.length;
  const list=(items,format)=>items.length?items.map(format).join(''):'<p class="muted">هنوز موردی ثبت نشده است.</p>';
  $('#workingList').innerHTML=list(agent.memory.working,item=>`<div class="memory-item">${escapeHTML(item.text)}<small>اهمیت ${(item.importance*10).toFixed(0)}/10</small></div>`);
  $('#episodicList').innerHTML=list([...agent.memory.episodic].reverse().slice(0,30),item=>`<div class="memory-item">${escapeHTML(item.text)}<small>قدرت ${fmt(item.strength)} · اهمیت ${(item.importance*10).toFixed(0)}/10</small></div>`);
  $('#semanticList').innerHTML=list([...agent.memory.semantic].reverse().slice(0,30),item=>`<div class="memory-item"><strong>${escapeHTML((item.keywords||[]).join('، ')||'مفهوم تثبیت‌شده')}</strong><br>${escapeHTML(item.text)}<small>ترکیب ${item.count||1} تجربه · قدرت ${fmt(item.strength)}</small></div>`);
  $('#knowledgeList').innerHTML=list(agent.knowledge, fact=>`<div class="knowledge-item">${escapeHTML(fact)}</div>`);
}
function renderTrace(trace){$('#trace').innerHTML=trace.map(([title,detail])=>`<div class="trace-item"><b>${escapeHTML(title)}</b><p>${escapeHTML(detail)}</p></div>`).join('');}
function ask(){
  const query=$('#question').value.trim();if(!query)return;
  agent.threshold=Math.max(.1,Math.min(.95,Number($('#threshold').value)||.55));agent.whyMode=$('#whyMode').value;lastQuery=query;
  lastResult=agent.answer(query);
  const answer=$('#answer');answer.classList.remove('empty');
  if(lastResult.answer===null)answer.innerHTML=`<strong class="abstain">اطلاعات کافی نیست — نمی‌دانم.</strong><span class="confidence">اطمینان ${Math.round(lastResult.confidence*100)}٪</span>`;
  else answer.innerHTML=`<strong>${escapeHTML(lastResult.answer)}</strong><span class="confidence">${escapeHTML(lastResult.kind)} · ${Math.round(lastResult.confidence*100)}٪ · ${lastResult.elapsed.toFixed(1)}ms</span>`;
  renderTrace(lastResult.trace);$('#feedback').classList.toggle('hidden',lastResult.answer===null);persist();
}
function feedback(correct){if(!lastResult)return;agent.recordFeedback(lastResult,correct);if(correct&&lastResult.answer)agent.memory.encode(`${lastQuery} ${lastResult.answer}`,Math.max(.55,lastResult.confidence),'confirmed-answer');persist();renderStats();$('#runtimeStatus').textContent=correct?'بازخورد مثبت ثبت شد':'بازخورد منفی ثبت شد';}
$('#askBtn').addEventListener('click',ask);
$('#question').addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.metaKey||event.ctrlKey))ask();});
$('#correctBtn').addEventListener('click',()=>feedback(true));
$('#wrongBtn').addEventListener('click',()=>feedback(false));
$('#teachBtn').addEventListener('click',()=>{const correction=$('#correctionText').value.trim();if(!correction||!lastQuery)return;agent.addKnowledge(`${lastQuery} ${correction}`);agent.memory.encode(`${lastQuery} ${correction}`,1,'user-correction');$('#correctionText').value='';persist();renderStats();$('#runtimeStatus').textContent='اصلاح به دانش و حافظه افزوده شد';});
$('#saveMemory').addEventListener('click',()=>{const text=$('#memoryText').value.trim();if(!text)return;agent.memory.encode(text,Math.max(0,Math.min(10,Number($('#importance').value)||0))/10);$('#memoryText').value='';persist();renderStats();});
$('#memoryText').addEventListener('keydown',event=>{if(event.key==='Enter')$('#saveMemory').click();});
$('#recallBtn').addEventListener('click',()=>{const query=$('#recallQuery').value.trim();if(!query)return;const results=agent.memory.recall(query,5);$('#recallResults').innerHTML=results.length?results.map(({item,type,score})=>`<div class="result-item"><span class="result-type">${type==='semantic'?'معنایی':'رویدادی'} · ${fmt(score)}</span>${escapeHTML(item.text)}</div>`).join(''):'<p class="muted">مورد مرتبطی پیدا نشد.</p>';persist();});
$('#recallQuery').addEventListener('keydown',event=>{if(event.key==='Enter')$('#recallBtn').click();});
$('#sleepBtn').addEventListener('click',()=>{const result=agent.memory.consolidate();persist();renderStats();$('#recallResults').innerHTML=`<p class="muted">چرخه ${result.day} انجام شد؛ ${result.consolidated} تجربه در فرایند تثبیت ادغام شد.</p>`;});
$('#addKnowledge').addEventListener('click',()=>{const text=$('#knowledgeText').value.trim();if(!text)return;agent.addKnowledge(text);$('#knowledgeText').value='';persist();renderStats();});
$('#knowledgeText').addEventListener('keydown',event=>{if(event.key==='Enter')$('#addKnowledge').click();});
$('#exportBtn').addEventListener('click',()=>{const blob=exportAgent(agent),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='ycca-neuromem-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('#importBtn').addEventListener('click',()=>$('#importFile').click());
$('#importFile').addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());agent=importAgent(agent,data);persist();renderStats();$('#runtimeStatus').textContent='پشتیبان با موفقیت بازیابی شد';}catch(error){$('#runtimeStatus').textContent=`ورود ناموفق: ${error.message}`;}finally{event.target.value='';}});
$('#benchmarkBtn').addEventListener('click',async()=>{const button=$('#benchmarkBtn');button.disabled=true;button.textContent='در حال اجرای آزمون…';try{const result=await runBenchmark();$('#benchmarkResults').innerHTML=`<table><thead><tr><th>معیار</th><th>مقدار</th></tr></thead><tbody><tr><td>دقت بازیابی NeuroMem@3</td><td>${(result.hybridAccuracy*100).toFixed(0)}٪</td></tr><tr><td>دقت BM25 ساده@3</td><td>${(result.ragAccuracy*100).toFixed(0)}٪</td></tr><tr><td>حافظه رویدادی باقی‌مانده</td><td>${result.episodic}</td></tr><tr><td>مفاهیم معنایی</td><td>${result.semantic}</td></tr><tr><td>آزمون محاسبه امن</td><td>${result.calculatorPassed}/${result.calculatorTotal}</td></tr><tr><td>زمان آزمون</td><td>${result.elapsed.toFixed(1)}ms</td></tr></tbody></table><p class="sub">داده مصنوعی و مجموعه کوچک است؛ نتیجه معیار علمی یا تضمین عملکرد روی داده واقعی نیست.</p>`;}catch(error){$('#benchmarkResults').textContent=`آزمون ناموفق: ${error.message}`;}finally{button.disabled=false;button.textContent='اجرای دوباره آزمون';}});

$('#whyMode').value=agent.whyMode;renderStats();persist();
