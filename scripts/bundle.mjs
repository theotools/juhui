/**
 * 打包全部原始碼做一個 markdown（俾另一個 AI / 模型一次過食晒）
 *
 *   npm run bundle
 *   → ../juhui-codebundle.md   （檔案路徑 + 全文，可用 fenced code 貼去任何模型）
 *
 * 只收 git 追蹤緊嘅檔案，所以 node_modules / dist / generated 唔會入去。
 */
import { execSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '..', 'juhui-codebundle.md');

const files = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .map((s) => s.trim())
  .filter(Boolean)
  .sort();

let out = `# 剧汇 JUHUI — 完整原始碼包\n\n`;
out += `> 由 \`npm run bundle\` 自動產生 · ${new Date().toISOString()} · ${files.length} 個檔案\n\n`;
out += `接手前先睇 **AGENTS.md**（現況＋禁忌）同 **TUTORIAL.md**（逐步操作），呢個包只係 code。\n\n`;
out += `## 快速驗證（改完嘢最低門檻）\n\n`;
out += '```bash\nnpm install && npx playwright install chromium\nnpm run dev      # http://localhost:4321\nnpm run check    # astro check → 0 errors\nnpm run test:smoke\nnpx playwright test   # 1 skipped（未採集）+ 12 passed\n```\n\n---\n';

for (const f of files) {
  const lang = f.endsWith('.astro') ? 'astro' : f.endsWith('.ts') ? 'ts' : f.endsWith('.mjs') || f.endsWith('.js') ? 'js' : f.endsWith('.css') ? 'css' : f.endsWith('.json') ? 'json' : f.endsWith('.md') ? 'md' : f.endsWith('.html') ? 'html' : f.endsWith('.svg') ? 'xml' : f.endsWith('.sql') ? 'sql' : f.endsWith('.yml') ? 'yaml' : '';
  let body = '';
  try {
    body = await readFile(path.join(ROOT, f), 'utf8');
  } catch {
    continue;
  }
  out += `\n## \`${f}\`\n\n\`\`\`${lang}\n${body.replace(/```/g, '``\u200b`')}\n\`\`\`\n`;
}

await writeFile(OUT, out);
console.log(`✓ 寫入 ${OUT}（${files.length} 檔，${(out.length / 1024).toFixed(0)} KB）`);
