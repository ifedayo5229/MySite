import { password, watchGoals } from '../lib/alerts';
import { realAlertsWorld } from '../lib/alerts-world';

/** This may run for 30 seconds, and the next one starts after 60. */
const WATCH_MS = 24_000;

/**
 * Every minute is about 45,000 runs a month, and the second half of each minute with a match on adds at most as many again.
 * The free plan has 125,000 for the whole site, however long each one takes.
 */
export default async (_: Request, context: { deploy: { context: string }; site: { url?: string } }): Promise<void> => {
  const world = realAlertsWorld(context.deploy.context);
  if (!await watchGoals(world, WATCH_MS)) return;
  // The other function takes over. Its answer comes only when it is done, so this does not wait for it.
  await fetch(`${context.site.url ?? 'https://modilabs.com.ng'}/api/watch-goals`, {
    method: 'POST', headers: { 'x-watch': await password(world) }, signal: AbortSignal.timeout(2_000)
  }).then(answer => { if (!answer.ok) console.error(`watch-goals answered ${answer.status}`); }, error => { if (error.name !== 'TimeoutError') console.error(error); });
};

export const config = { schedule: '* * * * *' };
