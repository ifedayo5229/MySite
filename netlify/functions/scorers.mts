import { Refused } from '../lib/leaderboard';
import { topPlayers } from '../lib/scorers';

const world = {
  fetchJson: async (url: string) => {
    const answer = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
    return answer.json();
  },
  now: () => Date.now()
};

/** Top scorers and assists. The page asks again after each goal, with a new count so that it does not get the old copy. */
export default async (request: Request): Promise<Response> => {
  try {
    return Response.json(await topPlayers(world, new URL(request.url).searchParams.get('league')), { headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=45, stale-while-revalidate=300',
      'Netlify-Vary': 'query=league|goals'
    } });
  } catch (error) {
    if (!(error instanceof Refused)) console.error(error);
    return Response.json({ message: 'The top players did not load.' }, { status: error instanceof Refused ? error.status : 502, headers: { 'Cache-Control': 'no-store' } });
  }
};

export const config = {
  path: '/api/scorers',
  method: 'GET',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
