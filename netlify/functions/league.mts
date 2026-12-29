import { Refused, act, getBoard } from '../lib/leaderboard';
import { realWorld } from '../lib/world';

/** The friends leaderboard: GET reads a group's board, POST does everything else. */
export default async (request: Request, context: { deploy: { context: string } }): Promise<Response> => {
  const world = realWorld(context.deploy.context);
  try {
    if (request.method === 'GET') {
      const board = await getBoard(world, new URL(request.url).searchParams.get('code'));
      // Everyone in a group shares one saved copy for a minute, which keeps the number of requests down.
      return Response.json({ board }, { headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=60, stale-while-revalidate=120',
        'Netlify-Vary': 'query=code'
      } });
    }
    const text = await request.text();
    if (text.length > 1000) throw new Refused('That is too long.', 413);
    let body: unknown;
    try { body = JSON.parse(text); } catch { throw new Refused('Unknown request.'); }
    return Response.json(await act(world, body), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof Refused) return Response.json({ message: error.message }, { status: error.status, headers: { 'Cache-Control': 'no-store' } });
    console.error(error);
    return Response.json({ message: 'The leaderboard is not answering. Try again soon.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
};

export const config = {
  path: '/api/league',
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
