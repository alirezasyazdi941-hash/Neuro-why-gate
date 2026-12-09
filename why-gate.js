import { successRate } from './decision-planner.js';

// off      : no gate (original behaviour, baseline arm)
// always   : full deliberation before every query
// adaptive : deliberate, but a well-practised habit (n>=8, success>=0.8) takes a fast path
export const WHY_MODES = ['off', 'always', 'adaptive'];

const KINDS = ['recall', 'ast', 'retrieval'];
const COST = { recall: 0.05, ast: 0.02, retrieval: 0.15 }; // relative cost of running each strategy
const f = x => Number(x).toFixed(2);

/**
 * Ask "why?" before acting. Returns a structured, loggable decision:
 *  1. purpose   – is there a goal at all?
 *  2. necessity – is this strategy needed given what is already known?
 *  3. gain      – does expected utility (same form as the planner: 1.5p-0.5) beat its cost?
 *  4. habit     – (adaptive) can a well-practised strategy go alone?
 * The caller must fall back to skipped strategies if the plan yields no candidate.
 */
export function askWhy({ domain, tokens, recallScore = 0, history = {}, mode = 'always', minGain = 0.1 }) {
  if (!tokens.length) {
    return { mode, proceed: false, goal: null, plan: [], skipped: [...KINDS], habitual: false, predicted: 0,
      reasons: ['هیچ هدف قابل‌تشخیصی در پرسش نیست؛ هیچ کنشی اجرا نمی‌شود.'] };
  }
  const reasons = [];
  const goal = domain === 'math' ? 'محاسبه دقیق نتیجه' : 'یافتن پاسخ پشتیبانی‌شده از حافظه یا دانش';
  const rate = Object.fromEntries(KINDS.map(k => [k, successRate(domain, k, history)]));
  const need = { recall: true, ast: domain === 'math', retrieval: true };

  // 2. necessity
  if (domain === 'math' && rate.ast.mean >= 0.7) {
    need.retrieval = false;
    reasons.push(`محاسبه امن با موفقیت ${f(rate.ast.mean)} کافی است؛ جست‌وجوی متنی ضروری نیست.`);
  }
  if (domain === 'fact' && recallScore >= 0.8 && rate.recall.mean >= 0.6) {
    need.retrieval = false;
    reasons.push(`حافظه با امتیاز ${f(recallScore)} پاسخ قوی دارد؛ جست‌وجوی BM25 ضروری نیست.`);
  }

  // 3. expected gain versus cost
  for (const k of KINDS) {
    if (!need[k] || (k === 'ast' && domain === 'math')) continue;
    const gain = 1.5 * rate[k].mean - 0.5 - COST[k];
    if (gain < minGain) {
      need[k] = false;
      reasons.push(`${k}: سود مورد انتظار ${f(gain)} کمتر از حداقل ${f(minGain)} است؛ حذف شد.`);
    }
  }
  if (!KINDS.some(k => need[k])) { need.recall = true; reasons.push('حداقل یک مسیر باید فعال بماند؛ recall نگه داشته شد.'); }

  let plan = KINDS.filter(k => need[k]);
  const best = [...plan].sort((a, b) => rate[b].mean - rate[a].mean)[0];

  // 4. habit fast path
  let habitual = false;
  if (mode === 'adaptive' && plan.length > 1 && rate[best].n >= 8 && rate[best].mean >= 0.8) {
    habitual = true;
    plan = [best];
    reasons.push(`عادت پایدار: ${best} با n=${rate[best].n} و موفقیت ${f(rate[best].mean)}؛ مسیر سریع.`);
  }
  if (!reasons.length) reasons.push('همه مسیرها ضروری و سودمند ارزیابی شدند.');

  return { mode, proceed: true, goal, plan, skipped: KINDS.filter(k => !plan.includes(k)), habitual,
    predicted: rate[best].mean, reasons };
}
