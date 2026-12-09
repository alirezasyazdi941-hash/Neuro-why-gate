import { tokenize } from './text.js';
import { searchBM25 } from './bm25.js';
import { calculate, looksLikeMath } from './safe-calculator.js';
import { planCandidates } from './decision-planner.js';
import { askWhy, WHY_MODES } from './why-gate.js';

export const DEFAULT_KNOWLEDGE=[
 'پایتخت ایران تهران است','پایتخت فرانسه پاریس است','پایتخت ژاپن توکیو است','بلندترین قله ایران دماوند است',
 'حافظه رویدادی تجربه‌های مشخص را همراه با زمینه و زمان نگه می‌دارد','تثبیت حافظه می‌تواند تجربه‌های تکرارشونده را به دانش فشرده‌تر تبدیل کند',
 'فراشناخت شامل پایش و ارزیابی میزان اطمینان در تصمیم‌گیری است','آب در فشار استاندارد در حدود صد درجه سانتی‌گراد می‌جوشد',
 'نویسنده شاهنامه فردوسی است','بزرگ‌ترین سیاره منظومه شمسی مشتری است','ابن‌سینا نویسنده کتاب قانون در طب است'
];
const fmt=x=>Number(x).toFixed(2);
const WHY_LOG_MAX=200;
export class CognitiveAgent {
  constructor({memory,knowledge=DEFAULT_KNOWLEDGE,history={},threshold=.55,whyMode='always',whyLog=[],whyStats}={}){
    this.memory=memory;this.knowledge=[...knowledge];this.history=history;this.threshold=threshold;
    this.whyMode=WHY_MODES.includes(whyMode)?whyMode:'always';
    this.whyLog=Array.isArray(whyLog)?whyLog.slice(-WHY_LOG_MAX):[];
    this.whyStats={n:0,skipped:0,fallbacks:0,rejected:0,labeled:0,brier:0,...(whyStats||{})};
  }
  addKnowledge(text){const clean=String(text).trim();if(clean&&!this.knowledge.includes(clean))this.knowledge.push(clean);return this.knowledge.length;}
  _logWhy(entry){
    const id=(this.whyLog.at(-1)?.id||0)+1;this.whyLog.push({id,t:Date.now(),outcome:null,...entry});
    if(this.whyLog.length>WHY_LOG_MAX)this.whyLog.shift();return id;
  }
  whySummary(){
    const s=this.whyStats;
    return {n:s.n,skippedActions:s.skipped,fallbacks:s.fallbacks,rejected:s.rejected,labeled:s.labeled,brier:s.labeled?s.brier/s.labeled:null};
  }
  answer(query){
    const start=performance.now(),trace=[],tokens=tokenize(query),math=looksLikeMath(query),domain=math?'math':'fact';
    trace.push(['M1 · ادراک',`دامنه ${math?'ریاضی':'دانش/حافظه'}؛ ${tokens.length} واژه کلیدی استخراج شد.`]);
    trace.push(['M2–M3 · توجه و حافظه کاری',`${this.memory.working.length}/7 مورد در حافظه کاری نگهداری می‌شود.`]);
    const recalled=this.memory.recall(query,3),bestRecall=recalled[0];   // cheap probe: always visible to the gate

    // M0 · WHY-GATE: ask "why?" before any strategy runs
    const why=this.whyMode==='off'?null:askWhy({domain,tokens,recallScore:bestRecall?.score??0,history:this.history,mode:this.whyMode});
    const plan=new Set(why?why.plan:['recall','ast','retrieval']);
    if(why){
      this.whyStats.n++;this.whyStats.skipped+=why.skipped.length;
      trace.push(['M0 · چرا؟',`${why.proceed?`هدف: ${why.goal}`:'بدون هدف'} · مسیر: ${why.plan.join('، ')||'—'}${why.skipped.length?` · حذف: ${why.skipped.join('، ')}`:''}${why.habitual?' · عادت':''}. ${why.reasons.join(' ')}`]);
      if(!why.proceed){
        this.whyStats.rejected++;
        const whyId=this._logWhy({q:String(query).slice(0,120),domain,mode:why.mode,goal:null,plan:[],skipped:why.skipped,predicted:0,kind:'abstain',fallback:false});
        return {answer:null,confidence:0,kind:'abstain',domain,trace,whyId,elapsed:performance.now()-start};
      }
    }

    const candidates=[];let hits=[];
    const runRecall=()=>{if(bestRecall&&bestRecall.score>=.42)candidates.push({kind:'recall',answer:bestRecall.item.text,confidence:Math.min(.94,bestRecall.score),source:'memory',detail:bestRecall});};
    const runAst=()=>{try{candidates.push({kind:'ast',answer:calculate(query),confidence:.98,source:'calculator'});}catch(error){trace.push(['M7 · محاسبه امن',error.message]);}};
    const runRetrieval=()=>{
      hits=searchBM25(query,this.knowledge,{limit:3});
      if(hits[0]){const top=hits[0],margin=hits[1]?(top.score-hits[1].score)/Math.max(top.score,1e-9):1;const confidence=Math.min(.91,top.coverage*(.55+.35*Math.min(1,margin)));if(confidence>=.12)candidates.push({kind:'retrieval',answer:top.text,confidence,source:'knowledge',detail:top});}
    };
    const runners={recall:runRecall,ast:()=>{if(math)runAst();},retrieval:runRetrieval};
    if(plan.has('recall'))runRecall();
    trace.push(['M4 · حافظه رویدادی/معنایی',bestRecall?`نزدیک‌ترین مورد: «${bestRecall.item.text.slice(0,100)}»؛ امتیاز ${fmt(bestRecall.score)}.`:'مورد مرتبطی در حافظه شخصی پیدا نشد.']);
    if(math&&plan.has('ast'))runAst();
    if(plan.has('retrieval'))runRetrieval();
    trace.push(['M5 · حافظه معنایی و BM25',!plan.has('retrieval')?'دروازه «چرا» این مسیر را غیرضروری دانست و اجرا نشد.':hits[0]?`بهترین سند: «${hits[0].text}»؛ پوشش واژگانی ${(hits[0].coverage*100).toFixed(0)}٪.`:'سند قابل‌بازیابی پیدا نشد.']);
    trace.push(['M6 · مسیریابی رویه‌ای',math?'مسیر محاسبه امن AST در اولویت است؛ بازیابی به‌عنوان شاهد مکمل بررسی می‌شود.':'مسیر حافظه و بازیابی دانش برای پرسش انتخاب شد.']);

    // Safety net: if the gate skipped everything useful, run what it skipped and count the miss.
    let fallback=false;
    if(!candidates.length&&why&&why.skipped.length){
      fallback=true;this.whyStats.fallbacks++;
      for(const k of why.skipped)runners[k]();
      trace.push(['M0 · بازگشت',`مسیر انتخاب‌شده نامزدی نداشت؛ ${why.skipped.join('، ')} اجرا شد (خطای دروازه ثبت شد).`]);
    }

    if(!candidates.length){
      trace.push(['M8–M10 · پیش‌بینی و برنامه‌ریزی','هیچ نامزد پاسخ معتبری وجود ندارد؛ عامل از پاسخ‌سازی خودداری می‌کند.']);
      const whyId=why?this._logWhy({q:String(query).slice(0,120),domain,mode:why.mode,goal:why.goal,plan:why.plan,skipped:why.skipped,predicted:why.predicted,kind:'abstain',fallback}):null;
      return {answer:null,confidence:0,kind:'abstain',domain,trace,whyId,elapsed:performance.now()-start};
    }
    const ranked=planCandidates(domain,candidates,this.history);
    const chosen=ranked[0];
    trace.push(['M8–M10 · مدل جهان و برنامه‌ریزی',ranked.map(x=>`${x.kind}: برآورد موفقیت ${fmt(x.estimatedSuccess)}؛ سودمندی ${fmt(x.utility)}`).join(' · ')]);
    const confidence=Math.min(chosen.confidence,Math.max(.05,chosen.estimatedSuccess*.65+chosen.confidence*.35));
    const abstain=confidence<this.threshold;
    trace.push(['M11 · کنترل اجرایی',abstain?`اطمینان ${fmt(confidence)} کمتر از آستانه ${fmt(this.threshold)} است؛ پاسخ متوقف شد.`:`پاسخ با اطمینان ${fmt(confidence)} از آستانه عبور کرد.`]);
    trace.push(['M7 · راهبرد پاسخ',`راهبرد منتخب: ${chosen.kind}${abstain?'؛ عدم پاسخ':''}.`]);
    trace.push(['M12 · فراشناخت',`اطمینان تخمینی ${(confidence*100).toFixed(0)}٪؛ این امتیاز کالیبراسیون علمی تضمین‌شده نیست.`]);
    const whyId=why?this._logWhy({q:String(query).slice(0,120),domain,mode:why.mode,goal:why.goal,plan:why.plan,skipped:why.skipped,predicted:why.predicted,kind:chosen.kind,fallback}):null;
    return {answer:abstain?null:chosen.answer,confidence,kind:chosen.kind,domain,trace,whyId,elapsed:performance.now()-start,candidates:ranked};
  }
  recordFeedback(result,correct){
    if(!result||!result.kind||result.kind==='abstain')return;
    const key=`${result.domain}:${result.kind}`;this.history[key]??={wins:1,losses:1};this.history[key][correct?'wins':'losses']++;
    const entry=result.whyId?this.whyLog.find(x=>x.id===result.whyId):null;
    if(entry&&entry.outcome===null){entry.outcome=correct?1:0;this.whyStats.labeled++;this.whyStats.brier+=(entry.predicted-entry.outcome)**2;}
  }
}
