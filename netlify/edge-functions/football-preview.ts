import { asFootball } from '../lib/football-page.ts';

/** Link previews, such as WhatsApp's, read the page without running it, so the football link needs its own tags. */
export default async (_request: Request, context: { next(): Promise<Response> }): Promise<Response> => {
  const page = await context.next();
  if (page.status !== 200 || !page.headers.get('content-type')?.includes('text/html')) return page;
  const headers = new Headers(page.headers);
  // These describe the page before the change.
  headers.delete('etag');
  headers.delete('content-length');
  return new Response(asFootball(await page.text()), { status: 200, headers });
};

export const config = { path: '/football', onError: 'bypass' };
