import { readEnv, type SiteEnv } from './site.ts';

let read: SiteEnv | undefined;
/** Read at the first request, never at build time: one image serves every environment. */
export const env = (): SiteEnv => (read ??= readEnv(process.env));
