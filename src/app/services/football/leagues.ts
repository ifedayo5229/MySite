import { League } from '../../models/live-football.model';

/** The leagues and cups on the football page, in the order of the tabs. */
export const LEAGUES: League[] = [
  { slug: 'eng.1', feedId: '700', name: 'Premier League', channelId: 'UCG5qGWdu8nIRZqJ_GgDwQ-w', roundHighlights: 'every goal from matchweek', watchUrl: 'https://www.premierleague.com/en/media/broadcasters', superSport: true },
  { slug: 'eng.fa', feedId: '3918', name: 'FA Cup', channelId: 'UCChcWqwYXCEs657MQ00qVWA', matchHighlights: true },
  { slug: 'eng.league_cup', feedId: '3920', name: 'Carabao Cup' },
  { slug: 'uefa.champions', feedId: '775', name: 'Champions League', channelId: 'UCyGa1YEx9ST66rYrJTGIKOw', roundHighlights: 'every champions league goal from matchday', watchUrl: 'https://www.uefa.com/uefachampionsleague/news/0253-0d82037aaedd-f371c464f919-1000--where-to-watch-the-champions-league/', superSport: true },
  { slug: 'uefa.europa', feedId: '776', name: 'Europa League' },
  { slug: 'uefa.europa.conf', feedId: '20296', name: 'Conference League' },
  { slug: 'esp.1', feedId: '740', name: 'LaLiga', channelId: 'UCTv-XvfzLX3i4IGWAm4sbmA', matchHighlights: true, watchUrl: 'https://www.laliga.com/en-GB/where-to-watch-laliga-easports', superSport: true },
  { slug: 'esp.copa_del_rey', feedId: '3951', name: 'Copa del Rey' },
  { slug: 'ita.1', feedId: '730', name: 'Serie A', channelId: 'UCBJeMCIeLQos7wacox4hmLQ', matchHighlights: true, superSport: true },
  { slug: 'ita.coppa_italia', feedId: '3956', name: 'Coppa Italia' },
  { slug: 'ger.1', feedId: '720', name: 'Bundesliga', channelId: 'UC6UL29enLNe4mqwTfAyeNuw', matchHighlights: true },
  { slug: 'ger.dfb_pokal', feedId: '3954', name: 'DFB-Pokal' },
  { slug: 'fra.1', feedId: '710', name: 'Ligue 1', channelId: 'UCQsH5XtIc9hONE1BQjucM0g', matchHighlights: true, watchUrl: 'https://ligue1.com/en/broadcasters', superSport: true },
  { slug: 'fra.coupe_de_france', feedId: '3952', name: 'Coupe de France' },
  { slug: 'usa.1', feedId: '770', name: 'MLS', channelId: 'UCSZbXT5TLLW_i-5W8FZpFsg', matchHighlights: true },
  { slug: 'usa.open', feedId: '5337', name: 'US Open Cup' },
  { slug: 'ksa.1', feedId: '21231', name: 'Saudi Pro League' },
  { slug: 'ksa.kings.cup', feedId: '22057', name: 'Saudi King\'s Cup' },
  { slug: 'afc.champions', feedId: '3902', name: 'AFC Champions League', channelId: 'UCnj0TjaM0wyxkAWW_nz8_1g', matchHighlights: true },
  { slug: 'jpn.1', feedId: '750', name: 'J.League' },
  { slug: 'chn.1', feedId: '8376', name: 'Chinese Super League' },
  { slug: 'ind.1', feedId: '8316', name: 'Indian Super League' },
  { slug: 'caf.champions', feedId: '2391', name: 'CAF Champions League' }
];
