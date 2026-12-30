import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

export const LIB_PATH = 'src/data/generated/library.json';
export const SEED_PATH = 'src/data/generated/library-seed.json.gz';

/** 讀片庫：優先 library.json（cache），CI checkout 冇就 fallback gzip 種子 */
export async function loadLibrary() {
  try {
    const lib = JSON.parse(await readFile(LIB_PATH, 'utf8'));
    if (Array.isArray(lib) && lib.length) return lib;
  } catch {}
  const seed = JSON.parse(gunzipSync(await readFile(SEED_PATH)).toString('utf8'));
  return Array.isArray(seed) ? seed : [];
}
