/**
 * 手動觸發 Cloudflare Pages Deploy Hook
 * 60 秒去抖，防連按。
 */
import { requireAdmin, withAuth } from './_auth';

interface Env {
  DB?: D1Database;
  DEPLOY_HOOK?: string;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  ALLOW_EMAILS?: string;
}

export const onRequestPost: PagesFunction<Env> = withAuth<Env>(async ({ request, env }) => {
  const actor = await requireAdmin(request, env);
  if (!env.DEPLOY_HOOK) return Response.json({ ok: false, error: 'DEPLOY_HOOK 未設定' }, { status: 500 });

  if (env.DB) {
    const last = await env.DB.prepare(`SELECT at FROM audit WHERE action = 'deploy' ORDER BY id DESC LIMIT 1`)
      .first<{ at: string }>()
      .catch(() => null);

    if (last && Date.now() - Date.parse(last.at) < 60_000) {
      return Response.json({ ok: true, skipped: true, reason: '60 秒內已觸發' });
    }
  }

  const r = await fetch(env.DEPLOY_HOOK, { method: 'POST' });

  if (env.DB) {
    await env.DB.prepare('INSERT INTO audit (at, actor, action, target) VALUES (?1,?2,?3,?4)')
      .bind(new Date().toISOString(), actor, 'deploy', String(r.status))
      .run()
      .catch(() => {});
  }

  return Response.json({ ok: r.ok, status: r.status });
});
