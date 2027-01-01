/** Shared by the page and the server, so that a reminder and the flier it opens agree. */
export interface Fixture { id: string; league?: string; kickoff: number; home: string; away: string; }

/** Every match in the first two is big enough. In the others it takes one of the clubs below. */
const LEAGUE_WORTH: Record<string, number> = { 'uefa.champions': 4, 'eng.1': 3, 'uefa.europa': 1, 'eng.fa': 1, 'eng.league_cup': 1, 'esp.copa_del_rey': 1, 'ita.coppa_italia': 1, 'ger.dfb_pokal': 1, 'fra.coupe_de_france': 1, 'esp.1': 1, 'ita.1': 1, 'ger.1': 1, 'fra.1': 1, 'caf.champions': 1 };
const CLUB_WORTH = 3;
const ENOUGH = 3;
const BIG_CLUBS = new Set([
  '359', '363', '364', '382', '360', '367', // Arsenal, Chelsea, Liverpool, Manchester City, Manchester United, Tottenham
  '86', '83', '1068', // Real Madrid, Barcelona, Atletico Madrid
  '132', '124', '160', // Bayern Munich, Borussia Dortmund, Paris Saint-Germain
  '111', '110', '103', '114' // Juventus, Inter, Milan, Napoli
]);

/** The one match worth a flier, or null. Between equals it is the later one, when more people are free. */
export function bigMatch<T extends Fixture>(fixtures: T[], now: number): T | null {
  const worth = (f: T) => {
    const league = LEAGUE_WORTH[f.league ?? ''];
    return league ? league + CLUB_WORTH * [f.home, f.away].filter(id => BIG_CLUBS.has(id)).length : 0;
  };
  return fixtures.filter(f => nigerianDay(f.kickoff) === nigerianDay(now) && worth(f) >= ENOUGH)
    .sort((a, b) => worth(b) - worth(a) || b.kickoff - a.kickoff || +a.id - +b.id)[0] ?? null;
}

export function nigerianDay(time: number): string { return new Date(time).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }); }

/** "9pm" or "8:30pm", in Nigeria. */
export function nigerianTime(time: number): string {
  const { hour, minute } = clock(time);
  return `${hour % 12 || 12}${minute ? `:${`${minute}`.padStart(2, '0')}` : ''}${hour < 12 ? 'am' : 'pm'}`;
}

/** "today", "tonight", or the day for a match on another date. */
export function nigerianWhen(time: number, now: number): string {
  if (nigerianDay(time) !== nigerianDay(now)) return new Date(time).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' });
  return clock(time).hour >= 18 ? 'tonight' : 'today';
}

/** Nigeria is an hour ahead of UTC all year. */
export function clock(time: number): { hour: number; minute: number } {
  const there = new Date(time + 3_600_000);
  return { hour: there.getUTCHours(), minute: there.getUTCMinutes() };
}
