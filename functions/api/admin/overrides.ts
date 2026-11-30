/**
 * 人工上下架 / 改名 / 置頂
 *   GET  → 現有 overrides
 *   PUT  → 把 patch 併入 src/data/overrides.json 並 commit 到 GitHub
 *
 * 每次改動都會寫 audit（D1）。
 */
import { requireAdmin, withAuth } from './_auth';

interface Env {
  DB?: D1Database;
  GH_OWNER?: string;
  GH_REPO?: string;
  GH_BRANCH?: string;
  GH_TOKEN?: string;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  ALLOW_EMAILS?: string;
}

const PATH = 'src/data/overrides.json';

/** 本機（冇 GH_* 設定）用嘅記憶體 fallback，令 /admin 喺 dev 都撳得 */
const memStore: { data: Record<string, any> } = { data: {} };

const hasGH = (env: Env) => !!(env.GH_OWNER && env.GH_REPO && env.GH_TOKEN);

const api = (env: Env) =>
  `https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/${PATH}`;

const ghHeaders = (env: Env) => ({
  Authorization: `Bearer ${env.GH_TOKEN}`,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'juhui-admin',
});

/** Git 用 base64 存 UTF-8；Workers 冇 Buffer，所以自己 encode／decode */
const decodeB64 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));

const encodeB64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};

async function readFile(env: Env): Promise<{ data: Record<string, any>; sha?: string }> {
  if (!hasGH(env)) return { data: memStore.data };

  const r = await fetch(`${api(env)}?ref=${env.GH_BRANCH ?? 'main'}`, { headers: ghHeaders(env) });
  if (r.status === 404) return { data: {} };
  if (!r.ok) throw new Response('github read failed', { status: 502 });
  const j = (await r.json()) as { content: string; sha: string };
  return { data: JSON.parse(decodeB64(j.content)), sha: j.sha };
}

const b64 = (s: string) => encodeB64(s);

export const onRequestGet: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  await requireAdmin(request, env);
  const { data } = await readFile(env);
  return Response.json(data);
});

export const onRequestPut: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);

  let patch: Record<string, any>;
  try {
    patch = (await request.json()) as Record<string, any>;
  } catch {
    return Response.json({ ok: false, error: 'bad json' }, { status: 400 });
  }

  const { data, sha } = await readFile(env);

  for (const [slug, v] of Object.entries(patch)) {
    if (!slug || typeof v !== 'object' || v === null) continue;
    const cur = (data[slug] ?? {}) as Record<string, any>;
    const next: Record<string, any> = { ...cur, ...(v as Record<string, any>) };
    for (const k of Object.keys(next)) if (next[k] === null || next[k] === '') delete next[k];
    if (Object.keys(next).length) data[slug] = next;
    else delete data[slug];
  }

  // 冇設定 GH_* → 本機模式，只存記憶體（重啟就冇，但方便試後台）
  if (hasGH(env)) {
    const r = await fetch(api(env), {
      method: 'PUT',
      headers: ghHeaders(env),
      body: JSON.stringify({
        message: `admin: ${Object.keys(patch).length} 項調整`,
        content: b64(JSON.stringify(data, null, 2)),
        branch: env.GH_BRANCH ?? 'main',
        ...(sha ? { sha } : {}),
      }),
    });
    if (!r.ok) return new Response(await r.text(), { status: 502 });
  } else {
    memStore.data = data;
  }

  // 審計
  if (env.DB) {
    await env.DB.prepare('INSERT INTO audit (at, actor, action, target, detail) VALUES (?1,?2,?3,?4,?5)')
      .bind(
        new Date().toISOString(),
        actor,
        'override',
        Object.keys(patch).join(','),
        (hasGH(env) ? JSON.stringify(patch) : `local: ${JSON.stringify(patch)}`).slice(0, 800)
      )
      .run()
      .catch(() => {});
  }

  return Response.json({ ok: true, count: Object.keys(data).length, local: !hasGH(env) });
});