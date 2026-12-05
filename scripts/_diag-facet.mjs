// 檢查 tv 頁卡嘅 data-genres 分布
import { readFileSync } from 'node:fs';

const c = readFileSync('dist/tv/index.html', 'utf8');
const m = [...c.matchAll(/data-genres="([^"]*)"/g)].map((x) => x[1]);
console.log('tv 頁卡數:', m.length);
console.log('data-genres 樣本（頭 12）:');
m.slice(0, 12).forEach((g) => console.log('  "' + g + '"'));
console.log('含「古装」嘅卡:', m.filter((g) => g.includes('古装')).length);
console.log('含「古装」但喺第一頁 24 張入面:', m.slice(0, 24).filter((g) => g.includes('古装')).length);
