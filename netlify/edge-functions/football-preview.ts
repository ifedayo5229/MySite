import { asFootball } from '../lib/football-page.ts';

/** Link previews, such as WhatsApp's, read the page without running it, so the football link needs its own tags. */
export default async (request: Request, context: { next(request: Request): Promise<Response> }): Promise<Response> => {
  // WhatsApp can ask for only the first part of the page, and browsers only for a changed one. Always get it whole.
  const whole = new Request(request);
  ['range', 'if-range', 'if-none-match', 'if-modified-since'].forEach(name => whole.headers.delete(name));
  const page = await context.next(whole);
  if (page.status !== 200 || !page.headers.get('content-type')?.includes('text/html')) return page;
  const headers = new Headers(page.headers);
  // These describe the page before the change.
  headers.delete('etag');
  headers.delete('content-length');
  headers.delete('accept-ranges');
  return new Response(asFootball(await page.text(), new URL(request.url).pathname), { status: 200, headers });
};

export const config = { path: ['/football', '/football/*', '/live'], onError: 'bypass' };
