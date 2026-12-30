import { getStore } from '@netlify/blobs';
import webpush from 'web-push';
import { AlertsWorld } from './alerts';

/** Previews get a store of their own, so testing never reaches real visitors. */
export function realAlertsWorld(deployContext: string): AlertsWorld {
  const blobs = getStore({ name: deployContext === 'production' ? 'alerts' : 'alerts-preview', consistency: 'strong' });
  return {
    store: {
      get: key => blobs.get(key, { type: 'json' }),
      set: (key, value) => blobs.setJSON(key, value),
      delete: key => blobs.delete(key),
      list: async prefix => (await blobs.list({ prefix })).blobs.map(b => b.key)
    },
    fetchJson: async url => {
      const answer = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!answer.ok) throw new Error(`${answer.status} from ${url}`);
      return answer.json();
    },
    now: () => Date.now(),
    newKeys: () => webpush.generateVAPIDKeys(),
    send: async (to, text, keys) => {
      try {
        const answer = await webpush.sendNotification(to, text, {
          vapidDetails: { subject: 'https://modilabs.com.ng', ...keys },
          // A phone that is off or out of reach does not want the goal much later.
          TTL: 20 * 60, urgency: 'high', timeout: 8000
        });
        return answer.statusCode;
      } catch (error: any) {
        if (error?.statusCode) return error.statusCode;
        throw error;
      }
    }
  };
}
