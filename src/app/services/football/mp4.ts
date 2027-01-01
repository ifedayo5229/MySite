/** Puts H.264 frames from the browser's own encoder into an MP4 file. One silent picture track, which is all these videos need. */
export interface Frame { data: Uint8Array; key: boolean; }

const join = (parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const u32 = (...n: number[]) => join(n.map(x => new Uint8Array([x >>> 24, x >>> 16, x >>> 8, x])));
const u16 = (...n: number[]) => join(n.map(x => new Uint8Array([x >>> 8, x])));
const word = (s: string) => new Uint8Array([...s].map(x => x.charCodeAt(0)));
const box = (name: string, ...parts: Uint8Array[]) => { const body = join(parts); return join([u32(body.length + 8), word(name), body]); };
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** "settings" is what the encoder gives as its decoder description. */
export function toMp4(frames: Frame[], settings: Uint8Array, width: number, height: number, fps: number): Blob {
  const TICKS = 1000, each = 512, scale = fps * each;
  const long = frames.length * each, seconds = Math.round(frames.length / fps * TICKS);
  const avc1 = box('avc1', u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff),
    box('avcC', settings), box('colr', word('nclx'), u16(1, 1, 1), new Uint8Array([0])));
  const keys = frames.flatMap((f, i) => f.key ? [i + 1] : []);
  const moov = (start: number) => box('moov',
    box('mvhd', u32(0, 0, 0, TICKS, seconds, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, 2)),
    box('trak',
      box('tkhd', u32(3, 0, 0, 1, 0, seconds, 0, 0), u16(0, 0, 0, 0), MATRIX, u32(width * 65536, height * 65536)),
      box('mdia',
        box('mdhd', u32(0, 0, 0, scale, long), u16(0x55c4, 0)),
        box('hdlr', u32(0, 0), word('vide'), u32(0, 0, 0), word('Video\0')),
        box('minf',
          box('vmhd', u32(1), u16(0, 0, 0, 0)),
          box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
          box('stbl',
            box('stsd', u32(0, 1), avc1),
            box('stts', u32(0, 1, frames.length, each)),
            box('stss', u32(0, keys.length, ...keys)),
            box('stsc', u32(0, 1, 1, frames.length, 1)),
            box('stsz', u32(0, 0, frames.length, ...frames.map(f => f.data.length))),
            box('stco', u32(0, 1, start)))))));
  const ftyp = box('ftyp', word('isom'), u32(512), word('isomiso2avc1mp41'));
  const size = frames.reduce((n, f) => n + f.data.length, 0);
  const head = join([ftyp, moov(ftyp.length + moov(0).length + 8), u32(size + 8), word('mdat')]);
  return new Blob([head, ...frames.map(f => f.data as Uint8Array)], { type: 'video/mp4' });
}
