/**
 * 公開 proxy（/m3u8、/img/ext）共用防護
 *
 * 只靠網址字串唔夠：要擋埋私有 IPv4 段、IPv6 literal、奇怪主機名，
 * 同埋 redirect 之後再 check 一次（避免 302 去 127.0.0.1／metadata）。
 * 呢度係基本防護，唔係完整 DNS rebinding 防禦；高風險時可再收緊 ALLOW_HOSTS。
 */

const BLOCKED_NAME = /(^|\.)(localhost|local|internal|home\.arpa)$/i;

function ipv4Octets(host: string): number[] | null {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.some((n) => n > 255) ? [0, 0, 0, 0] : parts;
}

/** 私有／保留 IPv4：0/8、10/8、100.64/10、127/8、169.254/16、172.16/12、192.168/16、CGNAT、multicast 等 */
export function isPrivateHost(hostname: string): boolean {
  let h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (BLOCKED_NAME.test(h) || h === 'metadata.google.internal') return true;
  // 任何 IPv6 literal 都先擋（我哋片源／海報都用域名，唔需要 IPv6 literal）
  if (h.includes(':')) return true;

  const ip = ipv4Octets(h);
  if (ip) {
    const [a, b] = ip;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0) return true; // 192.0.0/24 / 192.0.2/24
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51) return true;
    if (a === 203 && b === 0) return true;
    if (a >= 224) return true;
  }
  return false;
}

export function parseAllowHosts(raw: string | undefined): string[] {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function assertSafeUrl(raw: string, allowHosts: string[] = []): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('bad url');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('protocol');
  if (u.username || u.password) throw new Error('credentials not allowed');
  if (isPrivateHost(u.hostname)) throw new Error('private host');

  if (allowHosts.length) {
    const h = u.hostname.toLowerCase();
    if (!allowHosts.some((a) => h === a || h.endsWith(`.${a}`))) throw new Error('host not allowed');
  }
  return u;
}

export type FetchInit = RequestInit & { cf?: Record<string, unknown> };

/** fetch + 手動跟 redirect，每一跳都重新行 assertSafeUrl */
export async function fetchWithRedirects(
  raw: string,
  init: FetchInit,
  allowHosts: string[] = [],
  maxRedirects = 3
): Promise<{ res: Response; url: URL }> {
  let current = assertSafeUrl(raw, allowHosts);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(current.href, { ...init, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(res.status)) return { res, url: current };
    const loc = res.headers.get('location');
    if (!loc) return { res, url: current };
    try {
      await res.body?.cancel();
    } catch {}
    current = assertSafeUrl(new URL(loc, current).href, allowHosts);
  }
  throw new Error('too many redirects');
}
