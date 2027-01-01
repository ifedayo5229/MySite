import { Refused } from '../lib/leaderboard';
import { getMood, vote } from '../lib/mood';
import { realMoodWorld } from '../lib/mood-world';

/** How fans of each side feel: GET reads a match, POST adds a tap. */
export default async (request: Request, context: { deploy: { context: string } }): Promise<Response> => {
  const world = realMoodWorld(context.deploy.context);
  try {
    if (request.method === 'GET') {
      const query = new URL(request.url).searchParams;
      // Everyone watching a match shares one saved copy, which keeps the number of requests down.
      return Response.json(await getMood(world, query.get('day'), query.get('match')), { headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=25, stale-while-revalidate=60',
        'Netlify-Vary': 'query=day|match'
      } });
    }
    const text = await request.text();
    if (text.length > 500) throw new Refused('That is too long.', 413);
    let body: unknown;
    try { body = JSON.parse(text); } catch { throw new Refused('Unknown request.'); }
    return Response.json(await vote(world, body), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const known = error instanceof Refused;
    if (!known) console.error(error);
    return Response.json({ message: known ? error.message : 'The fan mood is not answering. Try again soon.' }, { status: known ? error.status : 500, headers: { 'Cache-Control': 'no-store' } });
  }
};

export const config = {
  path: '/api/mood',
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
