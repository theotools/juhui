/**
 * 人工入庫片單的列表 / 上下架 / 刪除
 */
import { requireAdmin, withAuth } from './_auth';

interface Env {
  DB?: D1Database;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  ALLOW_EMAILS?: string;
}

export const onRequestGet: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  await requireAdmin(request, env);
  if (!env.DB) return Response.json([]);

  const q = new URL(request.url).searchParams.get('q') ?? '';
  try {
    const res = await env.DB.prepare(
      `SELECT slug, kind, name, year, episodes, hidden, updated_at FROM titles
       WHERE name LIKE ?1 ORDER BY updated_at DESC LIMIT 200`
    )
      .bind(`%${q}%`)
      .all();
    return Response.json(res.results ?? []);
  } catch {
    return Response.json([]);
  }
});
export const onRequestPatch: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DB) return Response.json({ ok: false, error: 'no db' }, { status: 500 });

  const { slug, hidden } = (await request.json()) as { slug?: string; hidden?: boolean };
  if (!slug) return Response.json({ ok: false, error: 'no slug' }, { status: 400 });

  await env.DB.prepare('UPDATE titles SET hidden = ?1, updated_at = ?2 WHERE slug = ?3')
    .bind(hidden ? 1 : 0, new Date().toISOString(), slug)
    .run();

  await env.DB.prepare('INSERT INTO audit (at, actor, action, target) VALUES (?1,?2,?3,?4)')
    .bind(new Date().toISOString(), actor, hidden ? 'unpublish' : 'publish', slug)
    .run()
    .catch(() => {});

  return Response.json({ ok: true });
});
export const onRequestDelete: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DB) return Response.json({ ok: false, error: 'no db' }, { status: 500 });

  const slug = new URL(request.url).searchParams.get('slug');
  if (!slug) return Response.json({ ok: false, error: 'no slug' }, { status: 400 });

  await env.DB.prepare('DELETE FROM titles WHERE slug = ?1').bind(slug).run();
  await env.DB.prepare('INSERT INTO audit (at, actor, action, target) VALUES (?1,?2,?3,?4)')
    .bind(new Date().toISOString(), actor, 'delete', slug)
    .run()
    .catch(() => {});

  return Response.json({ ok: true });
});