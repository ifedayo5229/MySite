/** Shared by the page and the server, which store a mood or a saying as its place in these lists. Add new ones at the end. */
export const MOODS = [
  { face: '😡', name: 'Angry' }, { face: '😬', name: 'Nervous' }, { face: '😐', name: 'Calm' }, { face: '🙂', name: 'Hopeful' }, { face: '🤩', name: 'Buzzing' }
];
export const SAYINGS = [
  'What a goal!', 'We can still win this', 'Come on!', 'Ref, what was that?', 'Make a change, coach',
  'What a save!', 'Defend properly!', 'It is over for us', 'Best team in the world', 'My heart!'
];
/** People can join in from an hour before kick-off until the talk after the match. */
export const OPENS_MS = 60 * 60_000;
export const CLOSES_MS = 3.5 * 60 * 60_000;

export type Side = 'home' | 'away';
export interface MoodSide { people: number; /** How many feel each mood now, in the order of the list. */ moods: number[]; }
export interface FanMood {
  home: MoodSide; away: MoodSide;
  /** Every five minutes: each side's mood from 0 to 4. Null before anyone on that side has answered. */
  points: { at: number; home: number | null; away: number | null }[];
  /** What people said lately, most common first. */
  said: { say: number; side: Side; count: number }[];
}
