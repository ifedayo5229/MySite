export interface League {
  slug: string;
  /** The league's number in ESPN's list of all matches. */
  feedId: string;
  name: string;
  /** The league's own YouTube channel, for highlights. */
  channelId?: string;
  /** Set when the channel posts highlights of each match. */
  matchHighlights?: boolean;
  /** For a channel that posts every goal of a round in one video: the search that finds them. */
  roundHighlights?: string;
  /** The league's own list of broadcasters by country. */
  watchUrl?: string;
  /** Shown in Nigeria by SuperSport, on DStv and GOtv. */
  superSport?: boolean;
}

export interface MatchTeam { id: string; name: string; shortName?: string; logo?: string; score: string; winner: boolean;
  /** Last five results, such as "WWDLW". */
  form?: string;
  /** Finished games in the league. Missing for cup ties. */
  games?: number;
}

export type Outcome = 'home' | 'draw' | 'away';

/** Chances from 0 to 1 that add up to 1. */
export type Prediction = Record<Outcome, number> & { /** The likeliest score for each result, home goals first. */ scores?: Record<Outcome, [number, number]> };

/** Decimal odds before kick-off. */
export interface BookmakerOdds extends Record<Outcome, number> { bookmaker: string; }

export interface Pick {
  matchId: string; league: string; day: string; home: string; away: string; kickoff: number;
  choice: Outcome; points: number; result?: 'won' | 'lost' | 'void';
}

/** One month of a friends group. */
export interface Board {
  code: string; name: string;
  /** "2027-01" */
  month: string;
  /** Best first. */
  rows: { nick: string; points: number; right: number; settled: number }[];
  /** Who won the month before. */
  last?: { month: string; nick: string; points: number };
}

export interface MatchEvent {
  minute: string;
  text: string;
  home: boolean;
  redCard: boolean;
  /** How far along the timeline it sits, 0 to 100. */
  position: number;
  /** The score once this goal went in. Empty for a red card. */
  score: string;
  /** Who scored or was sent off. Missing for own goals. */
  playerId?: string;
}

/** A goal being shown on a match card. */
export interface GoalMoment { team: string; score: string; text: string; minute: string; live: boolean; }

export interface Match {
  id: string;
  kickoff: Date;
  state: 'pre' | 'in' | 'post';
  /** "34'", "HT", "FT", "Postponed" and so on. */
  status: string;
  /** False before kick-off, and for matches that were called off. */
  hasScore: boolean;
  home: MatchTeam;
  away: MatchTeam;
  /** How a penalty shoot-out stands or ended. Empty without one. */
  penalties: string;
  venue: string;
  usTv: string;
  odds: BookmakerOdds | null;
  events: MatchEvent[];
  /** How much of the match has been played, 0 to 100. */
  progress: number;
}

/** The club a visitor follows. */
export interface MyClub { id: string; name: string; logo?: string;
  /** The league tab it was picked from. */
  league: string;
}

/** A followed club's next or current match. */
export interface ClubMatch { league: string; competition: string; day: string; match: Match; }

export interface Scorer { id?: string; name: string; team: string; teamId: string; total: number; played: number;
  /** How many of them came in a match being played now. */
  now?: number;
}

export interface TopPlayers { goals: Scorer[]; assists: Scorer[]; }

export interface CommentaryLine { minute: string; text: string; goal: boolean; }

export interface Player {
  id?: string;
  name: string;
  /** Without the first name. */
  shortName?: string;
  number: string;
  position: string;
  /** The player's numbered place in the formation. */
  spot?: string;
  cameOn: boolean;
  wentOff: boolean;
}

export interface Lineup { team: string; formation: string; starters: Player[]; substitutes: Player[]; }

export interface MatchStat { label: string; home: string; away: string; }

/** A news story on another site. */
export interface NewsStory { title: string; url: string; date: Date; about: string; }

export interface MatchDetails {
  /** Newest first. */
  commentary: CommentaryLine[];
  /** Home then away. Empty until the teams are announced. */
  lineups: Lineup[];
  stats: MatchStat[];
  /** ESPN's short clips, for the few leagues that have them. */
  clips: { title: string; url: string }[];
  /** Who made each goal, in the order they went in. */
  goals: { assistId?: string }[];
  /** The written report or preview of this match. */
  report: NewsStory | null;
  attendance: number;
  /** The feed has a place for these but has left it empty in every league checked. */
  officials: { name: string; role: string }[];
}

export interface InjuredPlayer { name: string; status: 'Out' | 'Suspended' | 'Doubtful' | 'Not available'; news: string;
  /** When Fantasy Premier League last changed this entry. */
  updated: Date | null;
  /** The report it links to, usually on the club's own site. */
  source: { name: string; url: string } | null;
}

export interface InjuryNews {
  /** Everyone who is out or doubtful. Null when there is no full list for the club, only headlines. */
  players: InjuredPlayer[] | null;
  headlines: { title: string; url: string; date: Date }[];
}

export interface ClubResult { id: string; date: Date; opponent: string; atHome: boolean; score: string; result: 'W' | 'D' | 'L'; }

export interface ClubReport {
  next: Match | null;
  /** Newest first, up to five, in this league. */
  results: ClubResult[];
  /** Changes to the starting eleven between the last two league matches. Empty when either line-up is missing. */
  cameIn: string[];
  droppedOut: string[];
}

export interface LeagueMatch { league: League; day: string; match: Match; }

export interface MatchDay {
  /** yyyy-mm-dd */
  day: string;
  /** Days with matches. Empty when the league does not list them. */
  matchDays: string[];
  matches: Match[];
}

export interface TableRow {
  id: string; games: number; scored: number; conceded: number;
  rank: number; team: string; logo?: string; note?: string;
  played: string; won: string; drawn: string; lost: string; goalDifference: string; points: string;
  /** Set while the row counts a match that the feed's own table does not have yet. The team's own goals come first. */
  now?: { score: string; playing: boolean; result: 'winning' | 'drawing' | 'losing' };
  /** Places gained since that match began. Below zero for places lost. */
  moved?: number;
}

export interface LeagueTable { name: string; rows: TableRow[]; }
