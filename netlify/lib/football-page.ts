import { nameOf, REVIEWS } from '../../src/app/pages/reviews/reviews.data.ts';

const SITE = 'https://modilabs.com.ng';
const TITLE = 'M Live Football | Live scores, tables and goal alerts';
const ABOUT = 'Live football scores, league tables, top scorers, line-ups and goal alerts for the Premier League, Champions League, LaLiga, Serie A, CAF Champions League and more.';
const PICTURE = SITE + '/assets/app/share.png';

/** What a shared link says. Each preview and review has its own words and picture. */
function words(path: string): { title: string; about: string; picture: string } {
  const list = '/football/reviews';
  if (!path.startsWith(list)) return { title: TITLE, about: ABOUT, picture: PICTURE };
  const review = REVIEWS.find(r => path.replace(/\/$/, '') === `${list}/${r.slug}`);
  if (!review) return { title: 'Match previews and reviews | M Live Football', about: 'What to expect before the match, and what the numbers say after it.', picture: PICTURE };
  const own = review.parts.find(p => p.picture)?.picture;
  return { title: nameOf(review), about: review.summary, picture: own ? SITE + own.src : PICTURE };
}

const safe = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/\$/g, '$$$$');

/** The pages that search engines should know about. */
export function siteMap(): string {
  const paths = ['/', '/football', '/football/reviews', ...REVIEWS.map(r => `/football/reviews/${r.slug}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`;
}

/** Every page of the site is the same file. This swaps the portfolio's name, description and picture for the football ones. */
export function asFootball(html: string, path = '/football'): string {
  const { title, about, picture } = words(path);
  // /live is the short link to the same page, so search engines should list only one of them.
  const address = SITE + (path.startsWith('/football') ? path.replace(/\/$/, '') : '/football');
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${safe(title)}</title>`)
    .replace(/\s*<meta name="keywords"[^>]*>/, '')
    .replace(/(<meta name="author" content=")[^"]*/, '$1Modilabs')
    .replace(/(<meta property="og:site_name" content=")[^"]*/, '$1M Live Football')
    .replace(/(<meta (?:property="og|name="twitter):title" content=")[^"]*/g, `$1${safe(title)}`)
    .replace(/(<meta (?:name="description|property="og:description|name="twitter:description)" content=")[^"]*/g, `$1${safe(about)}`)
    .replace(/(<meta (?:property="og|name="twitter):image" content=")[^"]*/g, `$1${picture}`)
    .replace('</head>', `  <link rel="canonical" href="${safe(address)}">\n</head>`)
    .replace(/\/assets\/app\/site-/g, '/assets/app/football-');
}
