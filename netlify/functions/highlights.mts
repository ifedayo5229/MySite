import { getHighlights } from '../lib/highlights';
import { realHighlightsWorld } from '../lib/highlights-world';

/** The YouTube highlights video of each finished match in one league on one day. */
export default async (request: Request): Promise<Response> => {
  const query = new URL(request.url).searchParams;
  try {
    const videos = await getHighlights(realHighlightsWorld(), query.get('league') ?? '', query.get('day') ?? '');
    return Response.json({ videos }, { headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=300, stale-while-revalidate=600',
      'Netlify-Vary': 'query=league|day'
    } });
  } catch (error) {
    console.error(error);
    return Response.json({ message: 'The highlights did not load.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
};

export const config = {
  path: '/api/highlights',
  method: 'GET',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
