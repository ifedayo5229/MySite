import { getStore } from '@netlify/blobs';
import { HighlightsWorld } from './highlights';

export function realHighlightsWorld(): HighlightsWorld {
  const blobs = getStore('highlights');
  const read = async (url: string) => {
    const answer = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
    return answer;
  };
  return {
    store: { get: key => blobs.get(key, { type: 'json' }), set: (key, value) => blobs.setJSON(key, value) },
    fetchJson: async url => (await read(url)).json(),
    fetchText: async url => (await read(url)).text(),
    now: () => Date.now()
  };
}
