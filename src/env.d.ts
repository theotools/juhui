/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SITE?: string;
  readonly PUBLIC_CF_BEACON?: string;
  readonly PUBLIC_CF_IMAGES_HASH?: string;
  readonly PUBLIC_MEILI_HOST?: string;
  readonly PUBLIC_MEILI_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
