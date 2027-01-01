import { Match, MatchDetails, Outcome, Prediction } from '../../models/live-football.model';

/** The match so far in a few short lines, for someone who has just arrived. */
export function catchUp(match: Match, details: MatchDetails | null, chance?: Prediction | null): string[] {
  const { home, away } = match;
  if (match.state === 'pre') return [...form(match), ...likely(match, chance)];
  if (!match.hasScore) return [`This match is marked: ${match.status}.`];

  const live = match.state === 'in';
  const [h, a] = [+home.score, +away.score];
  const leader = h > a ? home : a > h ? away : null;
  const score = leader === away ? `${a}-${h}` : `${h}-${a}`;
  const lines = [leader
    ? `${leader.name} ${live ? 'lead' : 'won'} ${score}${live ? ` (${match.status})` : ''}.`
    : `It ${live ? 'is' : 'finished'} ${score}${live ? ` (${match.status})` : ''}.`];

  const scorers = [home, away].map((t, i) => {
    const goals = match.events.filter(e => e.score && e.home === !i).map(e => `${e.text} ${e.minute}`.trim());
    return goals.length ? `${goals.join(', ')} for ${t.name}` : '';
  }).filter(Boolean);
  if (scorers.length) lines.push(`Goals: ${scorers.join('; ')}.`);

  const comeback = comebackLine(match, live);
  if (comeback) lines.push(comeback);

  [home, away].forEach((t, i) => {
    const off = match.events.filter(e => e.redCard && e.home === !i);
    if (off.length) lines.push(`${t.name} ${live ? 'are down to' : 'finished with'} ${11 - off.length} players after ${off.map(e => `${e.text.replace(' (red card)', '')} was sent off at ${e.minute}`).join(' and ')}.`);
  });

  const better = pressure(match, details, live);
  if (better) lines.push(better);
  return live ? [...lines, ...likely(match, chance)] : lines;
}

/** For a team that was behind and is now level or in front. */
function comebackLine(match: Match, live: boolean): string {
  const [h, a] = [+match.home.score, +match.away.score];
  let worst = { side: '', by: 0, from: '' };
  for (const e of match.events.filter(x => x.score)) {
    const [x, y] = e.score.split(' - ').map(Number);
    const by = Math.abs(x - y);
    const side = x < y ? 'home' : 'away';
    const recovered = side === 'home' ? h >= a : a >= h;
    if (by > worst.by && recovered) worst = { side, by, from: `${Math.max(x, y)}-${Math.min(x, y)}` };
  }
  if (!worst.by) return '';
  const team = worst.side === 'home' ? match.home.name : match.away.name;
  return `${team} ${live ? 'have come' : 'came'} back from ${worst.from} down${h === a ? ' to level' : ''}.`;
}

function pressure(match: Match, details: MatchDetails | null, live: boolean): string {
  const stat = (label: string) => details?.stats.find(s => s.label === label);
  const shots = stat('Shots on target'), ball = stat('Possession');
  if (!shots) return '';
  const [h, a] = [+shots.home, +shots.away];
  if (h + a < 3) return live ? 'There have been few clear chances.' : 'There were few clear chances.';
  if (h === a) return `It ${live ? 'has been' : 'was'} even, with ${h} shots on target each.`;
  const atHome = h > a;
  const held = ball ? `, and ${atHome ? ball.home : ball.away} of the ball` : '';
  return `${(atHome ? match.home : match.away).name} ${live ? 'have had' : 'had'} more shots on target, ${Math.max(h, a)} to ${Math.min(h, a)}${held}.`;
}

function likely(match: Match, chance?: Prediction | null): string[] {
  if (!chance) return [];
  const best = (['home', 'draw', 'away'] as Outcome[]).reduce((x, y) => chance[y] > chance[x] ? y : x);
  const what = best === 'draw' ? 'a draw' : `a win for ${match[best].name}`;
  return [`${match.state === 'in' ? 'From here' : 'Before kick-off'}, the most likely result is ${what} (${Math.round(chance[best] * 100)}%).`];
}

function form(match: Match): string[] {
  return [match.home, match.away].filter(t => t.form).map(t => {
    const won = (t.form!.match(/W/g) ?? []).length;
    return `${t.name} have won ${won || 'none'} of their last ${t.form!.length}.`;
  });
}
