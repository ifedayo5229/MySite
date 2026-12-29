import { getStore } from '@netlify/blobs';
import { World } from './leaderboard';

/** Previews get a store of their own, so testing never touches the real leaderboard. */
export function realWorld(deployContext: string): World {
  const blobs = getStore({ name: deployContext === 'production' ? 'leaderboard' : 'leaderboard-preview', consistency: 'strong' });
  return {
    store: {
      get: key => blobs.get(key, { type: 'json' }),
      set: (key, value) => blobs.setJSON(key, value),
      delete: key => blobs.delete(key),
      list: async prefix => (await blobs.list({ prefix })).blobs.map(b => b.key)
    },
    fetchJson: async url => {
      const answer = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
      return answer.json();
    },
    now: () => Date.now()
  };
}
