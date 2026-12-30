import { follow, getKeys } from '../lib/alerts';
import { realAlertsWorld } from '../lib/alerts-world';
import { Refused } from '../lib/leaderboard';

/** Goal alerts for a closed page: GET gives the key a browser needs, POST says what it follows. */
export default async (request: Request, context: { deploy: { context: string } }): Promise<Response> => {
  const world = realAlertsWorld(context.deploy.context);
  const headers = { 'Cache-Control': 'no-store' };
  try {
    if (request.method === 'GET') return Response.json({ key: (await getKeys(world)).publicKey }, { headers });
    const text = await request.text();
    if (text.length > 3000) throw new Refused('That is too long.', 413);
    let body: unknown;
    try { body = JSON.parse(text); } catch { throw new Refused('Unknown request.'); }
    return Response.json(await follow(world, body), { headers });
  } catch (error) {
    if (error instanceof Refused) return Response.json({ message: error.message }, { status: error.status, headers });
    console.error(error);
    return Response.json({ message: 'Alerts are not answering. Try again soon.' }, { status: 500, headers });
  }
};

export const config = {
  path: '/api/alerts',
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
