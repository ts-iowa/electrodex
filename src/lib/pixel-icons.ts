/**
 * 16 × 16 pixel icons, drawn as character maps. Each character is a palette key (see PALETTE);
 * '.' is transparent. Colours come from CSS custom properties so icons follow the skin.
 */

export const PALETTE: Record<string, string> = {
  k: 'var(--px-k)', // outline
  w: 'var(--px-w)', // white / paper
  g: 'var(--px-g)', // light grey (bezel)
  d: 'var(--px-d)', // dark grey (bevel shadow)
  b: 'var(--px-b)', // blue (text lines)
  r: 'var(--px-r)', // red pen
  y: 'var(--px-y)', // manila / wood
  c: 'var(--px-c)', // CRT screen
  t: 'var(--px-t)', // phosphor trace
};

export const ICONS = {
  /** Cup electrode whose lead wire becomes a spike-and-wave (the Electrodex mark). */
  app: [
    '................',
    '..........r.....',
    '..........r.....',
    '..........r.....',
    '..........r.....',
    '.kkkkk....r..r..',
    'kgggggk...r.r.r.',
    'kgwwwgk...r.r.r.',
    'kgwdwgkkkkr.r..r',
    'kgwwwgk...rrr...',
    'kgggggk....r....',
    '.kkkkk..........',
    '................',
    '................',
    '................',
    '................',
  ],
  /** Review monitor with a spike-and-wave on the screen: the Reading Station. */
  station: [
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwdk',
    'kwkkkkkkkkkkkkdk',
    'kwkccctcccccckdk',
    'kwkccctccttcckdk',
    'kwkccctctcctckdk',
    'kwkttttctccctkdk',
    'kwkcccctccccckdk',
    'kwkcccccccccckdk',
    'kwkkkkkkkkkkkkdk',
    'kwgggggggggggrdk',
    'kddddddddddddddk',
    'kkkkkkkkkkkkkkkk',
    '....kddddddk....',
    '..kkkkkkkkkkkk..',
    '................',
  ],
  /** Card file: the Dex. */
  dex: [
    '................',
    '...kkkkk........',
    '..kwwwwwk.......',
    '.kkkkkkkkkkkkkk.',
    '.kwwwwwwwwwwwwk.',
    '.kwrrrrwwwwwwwk.',
    '.kwwwwwwwwwwwwk.',
    '.kwbbbbbbbbbwwk.',
    '.kwwwwwwwwwwwwk.',
    '.kwbbbbbbwwwwwk.',
    '.kwwwwwwwwwwwwk.',
    '.kkkkkkkkkkkkkk.',
    '.kyyyyyyyyyyyyk.',
    '.kyyyykkkkyyyyk.',
    '.kyyyyyyyyyyyyk.',
    '.kkkkkkkkkkkkkk.',
  ],
  /** Document with an "i": About. */
  about: [
    '..kkkkkkkkk.....',
    '..kwwwwwwwkk....',
    '..kwwwwwwwkwk...',
    '..kwwwwwwwkkkk..',
    '..kwwwwwwwwwwk..',
    '..kwwwwbbwwwwk..',
    '..kwwwwwwwwwwk..',
    '..kwwwbbbwwwwk..',
    '..kwwwwbbwwwwk..',
    '..kwwwwbbwwwwk..',
    '..kwwwwbbwwwwk..',
    '..kwwwbbbbwwwk..',
    '..kwwwwwwwwwwk..',
    '..kwwwwwwwwwwk..',
    '..kkkkkkkkkkkk..',
    '................',
  ],
  /** Folder: source code. */
  source: [
    '................',
    '................',
    '.kkkkk..........',
    'kyyyyyk.........',
    'kkkkkkkkkkkkkkk.',
    'kyyyyyyyyyyyyyk.',
    'kyyyyyyyyyyyyyk.',
    'kyyyykyyykyyyyk.',
    'kyyykyyyyykyyyk.',
    'kyykyyyyyyykyyk.',
    'kyyykyyyyykyyyk.',
    'kyyyykyyykyyyyk.',
    'kyyyyyyyyyyyyyk.',
    'kkkkkkkkkkkkkkk.',
    '................',
    '................',
  ],
} satisfies Record<string, string[]>;

export type IconName = keyof typeof ICONS;

/** One rect per horizontal run of a colour. */
export function iconRects(name: IconName): Array<{ x: number; y: number; w: number; fill: string }> {
  const rows = ICONS[name];
  const out: Array<{ x: number; y: number; w: number; fill: string }> = [];
  rows.forEach((row, y) => {
    if (row.length !== 16) throw new Error(`Icon "${name}" row ${y} is ${row.length} wide, not 16`);
    let x = 0;
    while (x < 16) {
      const ch = row[x];
      let w = 1;
      while (x + w < 16 && row[x + w] === ch) w++;
      if (ch !== '.') {
        const fill = PALETTE[ch];
        if (!fill) throw new Error(`Icon "${name}" uses unknown colour "${ch}"`);
        out.push({ x, y, w, fill });
      }
      x += w;
    }
  });
  return out;
}
