import { isOurs, watchGoals } from '../lib/alerts';
import { realAlertsWorld } from '../lib/alerts-world';

/** Netlify stops this after 30 seconds, and being stopped halfway could lose an alert. */
const WATCH_MS = 26_000;

/** The second half of each minute while a match is on. Only check-goals can start it. */
export default async (request: Request, context: { deploy: { context: string } }): Promise<Response> => {
  const world = realAlertsWorld(context.deploy.context);
  if (!await isOurs(world, request.headers.get('x-watch'))) return new Response(null, { status: 403 });
  await watchGoals(world, WATCH_MS);
  return new Response(null, { status: 204 });
};

export const config = { path: '/api/watch-goals', method: 'POST' };
