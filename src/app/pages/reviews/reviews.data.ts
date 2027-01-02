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
    slug: 'bournemouth-aston-villa-review-2-january-2027',
    kind: 'Review',
    match: 'Bournemouth 1-1 Aston Villa',
    headline: 'A goal each, and a fair draw',
    summary: 'Rayan struck early, McGinn answered, and the shots finished 12 to 13.',
    league: 'Premier League',
    kickoff: '2027-01-02T17:30:00Z',
    parts: [
      {
        text: 'Rayan put Bournemouth ahead on 17 minutes, set up by Alex Scott. John McGinn levelled on 59 with a left-footed shot into the top corner.',
        picture: {
          src: '/assets/reviews/bournemouth-aston-villa-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Bournemouth had 12 shots and Aston Villa had 13.', caption: 'Every shot in the match. Bournemouth attack to the right.'
        }
      },
      { heading: 'Nothing between them', text: 'Villa had 62% of the ball and 13 shots. Bournemouth had 12, and got more of them on target: seven against five.' },
      { heading: 'My prediction', text: 'I said 2-1 to Bournemouth: wrong. Villa earned their point.' }
    ]
  },
  {
    slug: 'brentford-crystal-palace-review-2-january-2027',
    kind: 'Review',
    match: 'Brentford 4-4 Crystal Palace',
    headline: 'Eight goals, and the last in the 99th minute',
    summary: 'Brentford led 4-2 with three minutes left and still did not win.',
    league: 'Premier League',
    kickoff: '2027-01-02T15:00:00Z',
    parts: [
      {
        text: 'Palace led twice before the break, both times on fast breaks. Brentford then scored three in 20 minutes to go 4-2 up, with Igor Thiago getting his second on 78.',
        picture: {
          src: '/assets/reviews/brentford-crystal-palace-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Brentford had 15 shots and Crystal Palace had 15.', caption: 'Every shot in the match. Brentford attack to the right.'
        }
      },
      { heading: 'Palace would not stop', text: 'McNeil made it 4-3 on 87 minutes and Pino hit the post in added time. Then Disasi scored in the 99th minute. Both teams finished with 15 shots.' },
      { heading: 'My prediction', text: 'I said 2-0 to Brentford: wrong, and nowhere near it.' }
    ]
  },
  {
    slug: 'liverpool-coventry-review-2-january-2027',
    kind: 'Review',
    match: 'Liverpool 2-1 Coventry',
    headline: 'Saved in added time',
    summary: 'Thirty shots, and Liverpool still needed a 91st-minute header.',
    league: 'Premier League',
    kickoff: '2027-01-02T15:00:00Z',
    parts: [
      {
        text: 'Victor Torp gave Coventry a half-time lead from a tight angle. Trey Nyoni levelled on 69 minutes, and Mac Allister headed in Szoboszlai\'s cross in the 91st.',
        picture: {
          src: '/assets/reviews/liverpool-coventry-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Liverpool had 30 shots and Coventry had 14.', caption: 'Every shot in the match. Liverpool attack to the right.'
        }
      },
      { heading: 'One-way traffic', text: 'Liverpool had 77% of the ball, 16 corners and 30 shots, 20 of them after the break. Coventry made eight saves and were minutes from a point.' },
      { heading: 'My prediction', text: 'I said 2-0 to Liverpool: right winner, wrong score.' }
    ]
  },
  {
    slug: 'arsenal-ipswich-review-2-january-2027',
    kind: 'Review',
    match: 'Arsenal 2-0 Ipswich',
    headline: 'Patience, then two from Ødegaard',
    summary: 'Ipswich held on for 54 minutes before Ødegaard scored twice.',
    league: 'Premier League',
    kickoff: '2027-01-02T15:00:00Z',
    parts: [
      {
        text: 'It was goalless at half-time, with Arsenal only seven shots to six ahead. Ødegaard scored from outside the box on 54 minutes, then from a difficult angle on 83. Both came after corners.',
        picture: {
          src: '/assets/reviews/arsenal-ipswich-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Arsenal had 24 shots and Ipswich had 8.', caption: 'Every shot in the match. Arsenal attack to the right.'
        }
      },
      { heading: 'The second half was different', text: 'Arsenal had 17 shots after the break and Ipswich had two. Nine saves kept the score down.' },
      { heading: 'My prediction', text: 'I said 2-0 to Arsenal: exactly right.' }
    ]
  },
  {
    slug: 'nottingham-forest-fulham-review-2-january-2027',
    kind: 'Review',
    match: 'Nottm Forest 1-0 Fulham',
    headline: 'Less of the ball, more of the chances',
    summary: 'Forest had 36% of the ball, more than twice the shots, and the only goal.',
    league: 'Premier League',
    kickoff: '2027-01-02T15:00:00Z',
    parts: [
      {
        text: 'Neco Williams scored the only goal on 73 minutes, set up by James McAtee. Igor Jesus had already hit the bar for Forest in the first half.',
        picture: {
          src: '/assets/reviews/nottingham-forest-fulham-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Nottm Forest had 15 shots and Fulham had 6.', caption: 'Every shot in the match. Nottm Forest attack to the right.'
        }
      },
      { heading: 'Ten men held on', text: 'Liam Delap was sent off a minute after the goal for a second yellow card. Fulham had 64% of the ball but only two shots on target all match.' },
      { heading: 'My prediction', text: 'I said 1-0 to Forest: exactly right.' }
    ]
  },
  {
    slug: 'sunderland-hull-review-2-january-2027',
    kind: 'Review',
    match: 'Sunderland 0-1 Hull',
    headline: 'Six shots were enough',
    summary: 'Sunderland had 17 shots, and Hull took the points with a header.',
    league: 'Premier League',
    kickoff: '2027-01-02T15:00:00Z',
    parts: [
      {
        text: 'Semi Ajayi headed in Sorba Thomas\'s cross after a corner on 50 minutes. Hull had only six shots in the match.',
        picture: {
          src: '/assets/reviews/sunderland-hull-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Sunderland had 17 shots and Hull had 6.', caption: 'Every shot in the match. Sunderland attack to the right.'
        }
      },
      { heading: 'Plenty of shots, few on target', text: 'Sunderland had 65% of the ball and 17 shots, but only three were on target, the same as Hull. Le Fée hit the post on 83 minutes.' },
      { heading: 'My prediction', text: 'I said 1-0 to Hull: exactly right.' }
    ]
  },
  {
    slug: 'brighton-man-united-review-2-january-2027',
    kind: 'Review',
    match: 'Brighton 4-2 Man United',
    headline: 'Twice pulled level, twice back in front',
    summary: 'Brighton had twice as many shots, and United are still without an away league win.',
    league: 'Premier League',
    kickoff: '2027-01-02T12:30:00Z',
    parts: [
      {
        text: 'De Cuyper scored on 9 minutes. After the break came three goals in five minutes: Struijk\'s own goal, Hinshelwood\'s reply, and Mbeumo\'s header for 2-2.',
        picture: {
          src: '/assets/reviews/brighton-man-united-shots.jpg', width: 980, height: 404,
          alt: 'Shot map. Brighton had 20 shots and Man United had 10.', caption: 'Every shot in the match. Brighton attack to the right.'
        }
      },
      { heading: 'Brighton finished stronger', text: 'Gómez made it 3-2 on 69 minutes and Gross added the fourth on 82. Brighton had 20 shots and United had 10. United have now gone ten away league games without a win.' },
      { heading: 'My prediction', text: 'I said 2-0 to Brighton: right winner, wrong score.' }
    ]
  },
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
