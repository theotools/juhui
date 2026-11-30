/**
 * 批量匯入（貼 JSON → D1 titles 表）
 *   POST /api/admin/import
 *
 * 只寫 D1；網站要更新就撳「儲存並重建」或由 deploy hook 觸發。
 */
import { requireAdmin, withAuth } from './_auth';
import { normalize, type Row } from './_validate';

interface Env {
  DB: D1Database;
  DEPLOY_HOOK?: string;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  ALLOW_EMAILS?: string;
}

const MAX = 500;

export const onRequestPost: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DB) return Response.json({ ok: false, error: 'D1 未綁定' }, { status: 500 });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'bad json' }, { status: 400 });
  }

  const arr = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : body ? [body] : [];
  if (!arr.length) return Response.json({ ok: false, error: '冇資料' }, { status: 400 });
  if (arr.length > MAX) return Response.json({ ok: false, error: `一次最多 ${MAX} 筆` }, { status: 413 });

  const rows: Row[] = [];
  const errors: string[] = [];
  arr.forEach((raw: unknown, i: number) => {
    const r = normalize(raw, i);
    if (typeof r === 'string') errors.push(r);
    else rows.push(r);
  });
  if (!rows.length) return Response.json({ ok: false, errors }, { status: 422 });

  const now = new Date().toISOString();

  const stmts = rows.map((r) =>
    env.DB.prepare(
      `INSERT INTO titles (slug, kind, name, name_tw, year, rating, status, episodes,
         genres, region, poster, synopsis, lines, hidden, source, created_at, updated_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,0,'import',?14,?14)
       ON CONFLICT(slug) DO UPDATE SET
         kind=excluded.kind, name=excluded.name, name_tw=excluded.name_tw,
         year=excluded.year, rating=excluded.rating, status=excluded.status,
         episodes=excluded.episodes, genres=excluded.genres, region=excluded.region,
         poster=excluded.poster, synopsis=excluded.synopsis, lines=excluded.lines,
         hidden=0, updated_at=excluded.updated_at`
    ).bind(
      r.slug,
      r.kind,
      r.name,
      r.name_tw,
      r.year,
      r.rating,
      r.status,
      r.episodes,
      r.genres,
      r.region,
      r.poster,
      r.synopsis,
      r.lines,
      now
    )
  );

  for (let i = 0; i < stmts.length; i += 20) {
    await env.DB.batch(stmts.slice(i, i + 20));
  }

  await env.DB.prepare('INSERT INTO audit (at, actor, action, target, detail) VALUES (?1,?2,?3,?4,?5)')
    .bind(now, actor, 'import', `${rows.length} 筆`, errors.slice(0, 5).join(' | '))
    .run()
    .catch(() => {});

  // 匯入成功才觸發重建
  let deploy: { ok?: boolean; status?: number } | null = null;
  if (env.DEPLOY_HOOK) {
    try {
      const r = await fetch(env.DEPLOY_HOOK, { method: 'POST' });
      deploy = { ok: r.ok, status: r.status };
    } catch {
      deploy = { ok: false };
    }
  }

  return Response.json({ ok: true, imported: rows.length, errors, deploy });
});