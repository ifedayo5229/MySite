/** Also read by netlify/lib/football-page.ts, so keep this file free of imports. */
export interface Review {
  /** The end of its web address. Never change it once it is published. */
  slug: string;
  kind: 'Preview' | 'Review';
  /** "Leeds 3-1 Everton" after the match, "Leeds v Everton" before it. */
  match: string;
  headline: string;
  /** One sentence for the list and for link previews. */
  summary: string;
  league: string;
  kickoff: string;
  parts: { heading?: string; text: string; picture?: { src: string; alt: string; caption: string; width: number; height: number } }[];
}

/** Newest first. The first one is also shown on the football page. */
export const REVIEWS: Review[] = [
  {
    slug: 'brighton-man-united-preview-2-january-2027',
    kind: 'Preview',
    match: 'Brighton v Man United',
    headline: 'Can United end their away run?',
    summary: 'Brighton have lost once at home all season. United have not won away in the league.',
    league: 'Premier League',
    kickoff: '2027-01-02T12:30:00Z',
    parts: [
      { text: 'Brighton are third and have lost only once at home all season. Man United are 15th and still looking for their first away league win.' },
      { heading: 'Brighton at home', text: 'Six wins, one draw and one defeat in eight games, with 21 goals scored and only three let in. They beat Arsenal 3-0 there. No team in the league has conceded fewer than their 12.' },
      { heading: 'United away', text: 'No wins in nine: three draws and six defeats, with 19 goals conceded. The good news is that they have just won two in a row 2-0, both at home. Bruno Fernandes is their top scorer with eight.' },
      { heading: 'My prediction', text: 'Brighton to win, 2-0.' }
    ]
  },
  {
    slug: 'leeds-everton-review-1-january-2027',
    kind: 'Review',
    match: 'Leeds 3-1 Everton',
    headline: 'Won by half-time',
    summary: 'Three goals from seven first-half shots settled it early.',
    league: 'Premier League',
    kickoff: '2027-01-01T20:00:00Z',
    parts: [
      {
        text: 'Leeds needed only seven shots to score three times before the break. Okafor finished a fast break on 9 minutes, Longstaff scored from outside the box on 24, and Calvert-Lewin made it three just before half-time.',
        picture: {
          src: '/assets/reviews/leeds-everton-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Leeds had 14 shots and Everton had 9.', caption: 'Every shot in the match. Leeds attack to the right.'
        }
      },
      { heading: 'Everton woke up too late', text: 'Everton had two shots in the first half and seven in the second. Alcaraz volleyed one in on 80 minutes, but it was only their second shot on target.' },
      { heading: 'My prediction', text: 'I said 1-0 to Leeds: right winner, wrong score.' }
    ]
  }
];

/** "Leeds 3-1 Everton: won by half-time" */
export const nameOf = (r: Review): string => `${r.match}: ${r.headline[0].toLowerCase()}${r.headline.slice(1)}`;
