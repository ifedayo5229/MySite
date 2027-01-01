import { clearOldMonths } from '../lib/leaderboard';
import { clearOldMoods } from '../lib/mood';
import { realMoodWorld } from '../lib/mood-world';
import { realWorld } from '../lib/world';

/** Runs every morning, so a failed run is made up the next day. The leaderboard only has work to do once a month. */
export default async (_: Request, context: { deploy: { context: string } }): Promise<void> => {
  console.log(`Deleted ${await clearOldMonths(realWorld(context.deploy.context))} old entries`);
  console.log(`Deleted ${await clearOldMoods(realMoodWorld(context.deploy.context))} old moods`);
};

export const config = { schedule: '0 6 * * *' };
