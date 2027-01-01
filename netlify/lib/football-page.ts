const TITLE = 'M Live Football | Live scores, tables and goal alerts';
const ABOUT = 'Live football scores, league tables, top scorers, line-ups and goal alerts for the Premier League, Champions League, LaLiga, Serie A, CAF Champions League and more.';
const PICTURE = 'https://modilabs.com.ng/assets/app/share.png';

/** Every page of the site is the same file. This swaps the portfolio's name, description and picture for the football ones. */
export function asFootball(html: string): string {
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`)
    .replace(/\s*<meta name="keywords"[^>]*>/, '')
    .replace(/(<meta name="author" content=")[^"]*/, '$1Modilabs')
    .replace(/(<meta property="og:site_name" content=")[^"]*/, '$1M Live Football')
    .replace(/(<meta (?:property="og|name="twitter):title" content=")[^"]*/g, `$1${TITLE}`)
    .replace(/(<meta (?:name="description|property="og:description|name="twitter:description)" content=")[^"]*/g, `$1${ABOUT}`)
    .replace(/(<meta (?:property="og|name="twitter):image" content=")[^"]*/g, `$1${PICTURE}`)
    .replace(/\/assets\/app\/site-/g, '/assets/app/football-');
}
