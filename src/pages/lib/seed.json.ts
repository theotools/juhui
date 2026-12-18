import type { APIRoute } from 'astro';
import { seedCatalog } from '../../data/catalog';

/**
 * build 期輸出嘅手寫種子片（24 部）— 唔喺採集 library.json 入面，
 * 但佢哋係首頁 hero／精選主力，搜尋索引一定要有。
 * postbuild 讀完就會將呢個檔由 dist 刪走（唔想公開多一個內部檔）。
 */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(seedCatalog), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
