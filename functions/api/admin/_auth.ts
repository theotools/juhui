import { jwtVerify, createRemoteJWKSet } from 'jose';

export interface AccessEnv {
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  ALLOW_EMAILS?: string;
}

/**
 * 驗證 Cloudflare Access JWT。
 * 除咗邊緣層，Function 內再驗一次 aud / issuer / email。
 *
 * 回傳 actor email；失敗丟 Response —— 所以 handler 一定要包 `withAuth`。
 */
export async function requireAdmin(request: Request, env: AccessEnv): Promise<string> {
  const team = env.ACCESS_TEAM ?? '';
  const aud = env.ACCESS_AUD ?? '';

  // 未設定 Access（本機 wrangler pages dev）→ 用 dev 身份放行
  // ⚠️ production 一定要設 ACCESS_TEAM，否則後台等於無鎖
  if (!team) return 'dev@local';

  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) throw new Response('no token', { status: 401 });

  const jwks = createRemoteJWKSet(new URL(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`));

  let payload: Record<string, unknown>;
  try {
    const res = await jwtVerify(token, jwks, {
      issuer: `https://${team}.cloudflareaccess.com`,
      // AUD tag（新版 dashboard 好難搵到）係可選：有設就多驗一層，冇設靠 issuer + email 白名單
      ...(aud ? { audience: aud } : {}),
    });
    payload = res.payload as Record<string, unknown>;
  } catch {
    throw new Response('invalid token', { status: 401 });
  }

  const email = String(payload.email ?? '').toLowerCase();
  if (!email) throw new Response('no email in token', { status: 403 });

  const allow = String(env.ALLOW_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (allow.length && !allow.includes(email)) throw new Response('email not allowed', { status: 403 });

  return email;
}

/**
 * 包住 handler，令 `throw new Response(...)` 變成真正嘅 HTTP response。
 *
 * ⚠️ Cloudflare Pages Functions **唔會**自動將 thrown Response 轉做回應
 * （嗰個係 Remix/React Router 嘅慣例）。冇呢個 wrapper 就會變 500 `Error: [object Response]`。
 */
export function withAuth<E extends AccessEnv>(handler: PagesFunction<E>): PagesFunction<E> {
  return async (ctx) => {
    try {
      return await handler(ctx);
    } catch (e) {
      if (e instanceof Response) return e;
      throw e;
    }
  };
}
