import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** 清理合併時加嘅後綴：`360zy (wwzy)²²` → `360zy`；重複 merge 可能疊多層，loop 清到冇為止 */
export const cleanLineName = (raw = '') => {
  let s = String(raw).trim();
  for (let i = 0; i < 4; i++) {
    const next = s.replace(/\s*\([^)]+\)²*$/u, '').replace(/²+$/u, '').trim();
    if (next === s) break;
    s = next;
  }
  return s;
};

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** 由 library 內每條 line 嘅 health / speed / latency / weight 計源級 ranking */
export function computeSourceHealth(lib, meta = {}) {
  const agg = new Map();
  for (const t of lib) {
    for (const l of t.lines ?? []) {
      const name = cleanLineName(l.name);
      if (!name) continue;
      const a =
        agg.get(name) ??
        { name, lines: 0, ok: 0, dead: 0, unknown: 0, fail: 0, weightSum: 0, speed: [], latency: [] };
      a.lines++;
      if (l.health === 'ok') a.ok++;
      else if (l.health === 'dead') a.dead++;
      else a.unknown++;
      a.fail += l.fail ?? 0;
      a.weightSum += Number(l.weight ?? 5);
      if (Number(l.speed) > 0) a.speed.push(Number(l.speed));
      if (Number(l.latency) > 0) a.latency.push(Number(l.latency));
      agg.set(name, a);
    }
  }
  const sources = [...agg.values()]
    .map((a) => {
      const known = a.ok + a.dead;
      const healthRate = known ? a.ok / known : 0.5;
      const medianSpeed = median(a.speed);
      const avgSpeed = a.speed.length ? Math.round(a.speed.reduce((x, y) => x + y, 0) / a.speed.length) : 0;
      const medianLatency = median(a.latency);
      const avgWeight = Math.round((a.weightSum / Math.max(1, a.lines)) * 10) / 10;
      const score = Math.round(healthRate * 1000 + medianSpeed + avgWeight * 20);
      return {
        name: a.name,
        lines: a.lines,
        ok: a.ok,
        dead: a.dead,
        unknown: a.unknown,
        fail: a.fail,
        speedSamples: a.speed.length,
        medianSpeed,
        avgSpeed,
        medianLatency,
        avgWeight,
        healthRate: Math.round(healthRate * 1000) / 1000,
        score,
      };
    })
    .sort((a, b) => b.score - a.score || b.medianSpeed - a.medianSpeed)
    .map((r, i) => ({ rank: i + 1, ...r }));
  return {
    generatedAt: new Date().toISOString(),
    sampledTitles: meta.sampledTitles ?? null,
    totalTitles: lib.length,
    speedTest: !!meta.speedTest,
    sources,
  };
}

/** 寫去 public/lib（Astro build 前）＋ dist/lib（postbuild），兩邊都保持有檔 */
export async function writeSourceHealth(health, { publicLib = 'public/lib', distLib = 'dist/lib' } = {}) {
  const body = JSON.stringify(health);
  for (const dir of [publicLib, distLib]) {
    if (!dir) continue;
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'source-health.json'), body);
  }
}
