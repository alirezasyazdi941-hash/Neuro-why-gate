# YCCA × NeuroMem — Unified Cognitive Agent

A modular, local-first browser application that combines the YCCA cognitive control loop with NeuroMem's working, episodic and semantic memory model.

## What is combined

- **YCCA cognitive core:** query normalization, domain routing, safe arithmetic AST, BM25 knowledge retrieval, candidate ranking, feedback-based strategy estimates, confidence threshold and explicit abstention.
- **NeuroMem memory engine:** working memory, episodic encoding, similarity retrieval, importance/strength scoring, sleep-cycle consolidation and semantic summaries.
- **Unified feedback loop:** user feedback updates strategy statistics; confirmed answers can be stored as experiences; corrections update both the knowledge base and memory.
- **Local persistence:** versioned `localStorage` state, import/export JSON backup, and best-effort migration from the original `ycca0` and `neuromem_hash` localStorage keys.
- **No backend, API key, npm runtime dependency or language model required in the browser.**

## Project structure (flat)

```text
index.html
styles.css
main.js
cognitive-agent.js
persistence.js
benchmark.js
text.js
why-gate.js
memory-store.js
embedding.js
bm25.js
decision-planner.js
safe-calculator.js
core.test.js
why-gate.test.js
package.json
ARCHITECTURE.md
```

## Run

This project uses native ES modules. Serve the folder over HTTP/HTTPS; opening `index.html` directly as `file://` is not supported consistently by browsers.

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` or deploy the folder contents to any static host such as GitHub Pages. No build step is needed.

## Test

Requires Node.js 18+ for the test runner. The browser application itself does not require Node.js.

```bash
npm test
```

## Important technical boundaries

1. The default embedding is **deterministic lexical feature hashing with character n-grams**, not a pretrained semantic embedding model. Similarity is approximate and language understanding is limited.
2. BM25 is lexical retrieval, not generative RAG. The application selects stored text; it does not synthesize grounded prose with an LLM.
3. Monte Carlo ranking uses small Beta-like normal approximations over feedback counts. Its scores are heuristic and are not calibrated probabilities.
4. Sleep consolidation is a lightweight clustering/retention heuristic inspired by complementary learning systems, not a biologically faithful model.
5. The benchmark uses synthetic data and is an engineering smoke test, not evidence of scientific superiority. Use independent, representative datasets for research claims.
6. Storage is browser-local and subject to browser quota/clearing. Export backups regularly when data matters.
7. No server-side Node.js execution or general-purpose autonomous agent is claimed.

## Data migration

On first launch, if the unified state is absent, the app attempts a best-effort import from the old YCCA key (`ycca0`) and NeuroMem hash key (`neuromem_hash`). Imported records are re-embedded with the current 256-dimensional feature hasher. The original keys are not deleted or modified. Export a JSON backup before clearing browser storage.

## Privacy

Questions, knowledge, feedback and memories stay in the current browser's local storage. The optional network embedding mode from the original NeuroMem prototype is intentionally not included in this merged offline-first edition.

## دروازه «چرا» (Why-Gate)

پیش از اجرای هر مسیر (recall، محاسبه امن، BM25) عامل از خودش می‌پرسد «چرا؟» و پاسخ ساختاریافته را در ردّ پردازش (M0) می‌نویسد:

1. **هدف:** پرسش هدف قابل‌تشخیص دارد؟ در غیر این صورت هیچ کنشی اجرا نمی‌شود.
2. **ضرورت:** با دانسته‌های فعلی این مسیر لازم است؟ (مثلاً BM25 برای حساب ساده)
3. **سود در برابر هزینه:** سودمندی مورد انتظار (`1.5p-0.5`) منهای هزینه نسبی مسیر باید از حداقل بیشتر باشد.
4. **عادت (حالت تطبیقی):** مسیر کاملاً تمرین‌شده (n≥8 و موفقیت≥0.8) به‌تنهایی اجرا می‌شود.

اگر مسیر انتخاب‌شده نامزدی نداشته باشد، مسیرهای حذف‌شده اجرا می‌شوند و «بازگشت» ثبت می‌شود (خطای دروازه). هر تصمیم در `whyLog` (حداکثر ۲۰۰ مورد) با پیش‌بینی موفقیت ذخیره می‌شود و پس از بازخورد کاربر، Brier پیش‌بینی دروازه محاسبه می‌شود.

حالت‌ها: `off` (خط پایه) · `always` · `adaptive` — از لیست «دروازه چرا» در رابط انتخاب می‌شود و برای آزمایش E6 پروپوزال آماده است.

**محدودیت‌ها:** هزینه‌های نسبی مسیرها (`COST`) و آستانه‌ها دست‌تنظیم‌اند و هنوز آزمایش نشده‌اند؛ دروازه روی داده سنتتیک کوچک سنجیده نشده است و ادعای برتری ندارد.
