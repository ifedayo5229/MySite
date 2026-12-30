import { checkGoals } from '../lib/alerts';
import { realAlertsWorld } from '../lib/alerts-world';

/** Every minute is about 45,000 runs a month. The free plan has 125,000 for the whole site. */
export default async (_: Request, context: { deploy: { context: string } }): Promise<void> => {
  const sent = await checkGoals(realAlertsWorld(context.deploy.context));
  if (sent) console.log(`Sent ${sent} goal alerts`);
};

export const config = { schedule: '* * * * *' };
