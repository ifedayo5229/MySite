import { siteMap } from '../lib/football-page.ts';

/** Made from the list of reviews, so a new one is included without another change. */
export default (): Response => new Response(siteMap(), { headers: { 'content-type': 'application/xml; charset=utf-8' } });

export const config = { path: '/sitemap.xml' };
