export const normalize = value => String(value ?? '').replace(/[ي]/g,'ی').replace(/[ك]/g,'ک').replace(/\u200c/g,' ').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).toLowerCase();
const STOP = new Set('و در به از که این را با است برای آن یک هم یا تا بر هر نیز می شد شده شود بود باشد دارد چه چی چیست کیست کجاست کجا کدام چرا چگونه چطور چند کن بگو درباره'.split(' '));
export const tokenize = value => normalize(value).replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(w=>w.length>1&&!STOP.has(w));
export const escapeHTML = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
