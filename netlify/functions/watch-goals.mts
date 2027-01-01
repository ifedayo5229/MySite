import { isOurs, watchGoals } from '../lib/alerts';
import { realAlertsWorld } from '../lib/alerts-world';

/** From where check-goals stops until the next one starts. */
const WATCH_MS = 31_000;

/** The second half of each minute while a match is on. Only check-goals can start it. */
export default async (request: Request, context: { deploy: { context: string } }): Promise<Response> => {
  const world = realAlertsWorld(context.deploy.context);
  if (!await isOurs(world, request.headers.get('x-watch'))) return new Response(null, { status: 403 });
  await watchGoals(world, WATCH_MS);
  return new Response(null, { status: 204 });
};

export const config = { path: '/api/watch-goals', method: 'POST' };
