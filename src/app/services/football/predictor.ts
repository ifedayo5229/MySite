import { LeagueTable, Match, MatchTeam, Outcome, Prediction, TableRow } from '../../models/live-football.model';

const HOME_ADVANTAGE = 1.15;
/** Games' worth of league average mixed into each team's record, so a few early results do not decide it. */
const AVERAGE_GAMES = 5;
const MIN_GAMES = 3;
const MAX_GOALS = 10;

/**
 * Chances of each result. Expected goals come from what both teams have scored and conceded this season,
 * nudged by the last five results, and a Poisson model turns them into chances.
 * During a match it counts the goals already scored and only the time that is left.
 */
export function predict(match: Match, tables: LeagueTable[]): Prediction | null {
  const rows = tables.flatMap(t => t.rows);
  const home = rows.find(r => r.id === match.home.id);
  const away = rows.find(r => r.id === match.away.id);
  const games = rows.reduce((n, r) => n + r.games, 0);
  const average = rows.reduce((n, r) => n + r.scored, 0) / games;
  if (!home || !away || !average || Math.min(home.games, away.games) < MIN_GAMES || match.state === 'post') return null;

  const rate = (goals: number, row: TableRow) => (goals + AVERAGE_GAMES * average) / (row.games + AVERAGE_GAMES) / average;
  const live = match.state === 'in';
  // Added time still leaves a little to play.
  const left = live ? Math.max(0.03, 1 - match.progress / 100) : 1;
  const homeGoals = average * rate(home.scored, home) * rate(away.conceded, away) * HOME_ADVANTAGE * form(match.home) * left;
  const awayGoals = average * rate(away.scored, away) * rate(home.conceded, home) / HOME_ADVANTAGE * form(match.away) * left;
  const lead = live ? +match.home.score - +match.away.score : 0;

  let win = 0, draw = 0, lose = 0;
  const likeliest: Record<Outcome, number> = { home: -1, draw: -1, away: -1 };
  const scores: Record<Outcome, [number, number]> = { home: [0, 0], draw: [0, 0], away: [0, 0] };
  for (let h = 0; h <= MAX_GOALS; h++) {
    for (let a = 0; a <= MAX_GOALS; a++) {
      const chance = poisson(h, homeGoals) * poisson(a, awayGoals);
      const difference = lead + h - a;
      const result = difference > 0 ? 'home' : difference < 0 ? 'away' : 'draw';
      if (chance > likeliest[result]) {
        likeliest[result] = chance;
        scores[result] = [h + (live ? +match.home.score : 0), a + (live ? +match.away.score : 0)];
      }
      if (difference > 0) win += chance; else if (difference < 0) lose += chance; else draw += chance;
    }
  }
  const total = win + draw + lose;
  return { home: win / total, draw: draw / total, away: lose / total, scores };
}

/** The points for getting a result right. A less likely one is worth more. */
export function worth(chance: number): number { return Math.round(10 / Math.max(chance, 0.02)); }

/** 0.92 after five defeats, 1.08 after five wins. */
function form(team: MatchTeam): number {
  if (!team.form) return 1;
  const points = [...team.form].reduce((n, r) => n + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0);
  return 0.92 + 0.16 * points / (3 * team.form.length);
}

function poisson(goals: number, expected: number): number {
  let chance = Math.exp(-expected);
  for (let i = 1; i <= goals; i++) chance *= expected / i;
  return chance;
}
