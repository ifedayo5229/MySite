import { getStore } from '@netlify/blobs';
import { MoodWorld } from './mood';

const FEED = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=';
const KEEP_MS = 10 * 60_000;
const MAX_KEPT = 200;
/** One look at a match serves every tap for the next few minutes. */
const kickoffs = new Map<string, { at: number; time: number | null }>();

/** Previews get a store of their own, so testing never touches the real moods. */
export function realMoodWorld(deployContext: string): MoodWorld {
  const blobs = getStore({ name: deployContext === 'production' ? 'mood' : 'mood-preview', consistency: 'strong' });
  return {
    store: {
      set: (key, value) => blobs.setJSON(key, value),
      delete: key => blobs.delete(key),
      list: async prefix => (await blobs.list(prefix ? { prefix } : {})).blobs.map(b => b.key)
    },
    kickoff: async match => {
      const kept = kickoffs.get(match);
      if (kept && Date.now() - kept.at < KEEP_MS) return kept.time;
      const answer = await fetch(FEED + match, { signal: AbortSignal.timeout(6000) });
      if (!answer.ok && answer.status !== 404) throw new Error(`${answer.status} for match ${match}`);
      const time = answer.ok ? Date.parse((await answer.json()).header?.competitions?.[0]?.date) || null : null;
      if (kickoffs.size >= MAX_KEPT) kickoffs.clear();
      kickoffs.set(match, { at: Date.now(), time });
      return time;
    },
    now: () => Date.now()
  };
}
