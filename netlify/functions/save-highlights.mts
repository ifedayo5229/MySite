import { LEAGUES } from '../../src/app/services/football/leagues';
import { getHighlights } from '../lib/highlights';
import { realHighlightsWorld } from '../lib/highlights-world';

/** Channel feeds only hold the newest videos, so this saves the links each night, even if nobody visited. */
export default async (): Promise<void> => {
  const world = realHighlightsWorld();
  const days = [1, 2, 3].map(n => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10));
  const leagues = LEAGUES.filter(l => l.slug === 'eng.1' || l.matchHighlights);
  const done = await Promise.allSettled(leagues.flatMap(l => days.map(day => getHighlights(world, l.slug, day))));
  done.forEach(d => { if (d.status === 'rejected') console.error(d.reason); });
};

export const config = { schedule: '30 3 * * *' };
