/** Reads a chosen file into text the visualizer can parse. Nothing leaves the browser. */

export interface FileSheet { name: string; text: string; }

export const FILE_TYPES = '.xlsx,.xls,.ods,.csv,.tsv,.txt,.json';
const EXCEL = ['xlsx', 'xls', 'ods'];
const MAX_MB = 5;

/** Its message is written for the person using the page. */
export class FileProblem extends Error {}

export async function readDataFile(file: File): Promise<FileSheet[]> {
  const ext = file.name.split('.').pop()!.toLowerCase();
  if (!FILE_TYPES.split(',').includes('.' + ext)) throw new FileProblem('That type of file cannot be read. Choose an Excel, CSV or JSON file.');
  if (file.size > MAX_MB * 1024 * 1024) throw new FileProblem(`That file is over ${MAX_MB} MB. Choose a smaller one, or paste part of it below.`);
  if (file.size === 0) throw new FileProblem('That file is empty.');

  const bytes = await file.arrayBuffer();
  const sheets = EXCEL.includes(ext) ? await readWorkbook(bytes) : [{ name: file.name, text: decode(bytes) }];
  if (!sheets.some(s => s.text.trim())) throw new FileProblem('No data was found in that file.');
  return sheets;
}

/** UTF-8 first. Older Excel CSV files use Windows-1252, and its "Unicode text" is UTF-16. */
function decode(bytes: ArrayBuffer): string {
  const [a, b] = new Uint8Array(bytes);
  if (a === 0xff && b === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

async function readWorkbook(bytes: ArrayBuffer): Promise<FileSheet[]> {
  // Loaded only when someone opens a spreadsheet, because the library is large.
  const XLSX = await import('xlsx');
  let book: import('xlsx').WorkBook;
  try {
    book = XLSX.read(bytes, { type: 'array', cellNF: true });
  } catch (e) {
    throw new FileProblem(/password/i.test(String(e))
      ? 'That spreadsheet has a password. Remove it in Excel, then try again.'
      : 'That spreadsheet could not be opened. Save it again in Excel, or export it as CSV.');
  }

  const date1904 = !!book.Workbook?.WBProps?.date1904;
  const cellText = (cell: import('xlsx').CellObject): string => {
    if (cell.v === undefined || cell.v === null || cell.t === 'e') return '';
    if (cell.t === 'n') {
      const value = cell.v as number;
      if (cell.z && XLSX.SSF.is_date(String(cell.z))) {
        if (value < 1) return cell.w || '';
        const d = XLSX.SSF.parse_date_code(value, { date1904 });
        return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
      }
      return String(Number(value.toPrecision(12)));
    }
    return String(cell.v).replace(/\s+/g, ' ').trim();
  };

  return book.SheetNames
    .filter((_, i) => !book.Workbook?.Sheets?.[i]?.Hidden)
    .map(name => {
      const grid: string[][] = [];
      const sheet = book.Sheets[name];
      for (const address of Object.keys(sheet)) {
        if (address[0] === '!') continue;
        const { r, c } = XLSX.utils.decode_cell(address);
        const text = cellText(sheet[address]);
        if (text) (grid[r] ||= [])[c] = text;
      }
      return { name, text: toCsv(grid.filter(row => row)) };
    })
    .filter(s => s.text);
}

function toCsv(rows: string[][]): string {
  // Skip a title above the table: the column names are the first row with two or more cells filled.
  const start = Math.max(0, rows.findIndex(row => row.filter(v => v).length > 1));
  const table = rows.slice(start);
  const width = table.reduce((w, row) => Math.max(w, row.length), 0);
  const used = Array.from({ length: width }, (_, c) => c).filter(c => table.some(row => row[c]));
  const quote = (v = '') => /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  return table.map(row => used.map(c => quote(row[c])).join(',')).join('\n');
}
