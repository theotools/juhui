/**
 * 最近操作紀錄（D1 audit 表）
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

  try {
    const res = await env.DB.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 50').all();
    return Response.json(res.results ?? []);
  } catch {
    return Response.json([]);
  }
});
