// Reads a small JPEG just far enough to judge it: the average of every 8 by 8 square, and how much is in it.
// A copy of a rover photo is 1 to 10 KB, so this takes about a millisecond (docs/plans/curiosity.md, "Photos").

/** One picture in squares. y is brightness, 0 to 255; cb and cr are color, 0 for gray (all 0 in a gray picture); busy is how much detail a square has. */
export interface Squares { w: number; h: number; cols: number; rows: number; y: Float32Array; cb: Float32Array; cr: Float32Array; busy: Float32Array }

interface Codes { /** By code length: the first code, how many, and where their symbols start. */ first: Int32Array; count: Uint8Array; from: Int32Array; symbols: Uint8Array; /** By the next 8 bits, for codes no longer than that: length << 8 | symbol, or 0. */ quick: Uint16Array }
interface Part { id: number; h: number; v: number; q: Uint8Array | Uint16Array; dc: Codes; ac: Codes; last: number; cols: number; mean: Float32Array; busy: Float32Array }

function codes(counts: Uint8Array, symbols: Uint8Array): Codes {
  const first = new Int32Array(17), from = new Int32Array(17), count = new Uint8Array(17), quick = new Uint16Array(256);
  for (let n = 1, code = 0, at = 0; n <= 16; n++) {
    first[n] = code; from[n] = at; count[n] = counts[n - 1];
    if (n <= 8) for (let k = 0; k < count[n]; k++) quick.fill(n << 8 | symbols[at + k], (code + k) << (8 - n), (code + k + 1) << (8 - n));
    code = (code + count[n]) << 1; at += count[n];
  }
  return { first, count, from, symbols, quick };
}

/** Null if it isn't a whole, plain (baseline) JPEG. */
export function squares(jpeg: Uint8Array): Squares | null {
  const tables: (Uint8Array | Uint16Array)[] = [], dc: Codes[] = [], ac: Codes[] = [];
  let w = 0, h = 0, every = 0, i = 2, parts: Part[] = [];
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return null;
  const two = (k: number) => jpeg[k] << 8 | jpeg[k + 1];
  for (;;) {
    if (i + 4 > jpeg.length || jpeg[i] !== 0xff) return null;
    const mark = jpeg[i + 1], end = i + 2 + two(i + 2);
    let k = i + 4;
    if (mark === 0xdb) while (k < end) {
      const t = jpeg[k++], wide = t >> 4, q = wide ? new Uint16Array(64) : new Uint8Array(64);
      for (let n = 0; n < 64; n++, k += wide ? 2 : 1) q[n] = wide ? two(k) : jpeg[k];
      tables[t & 15] = q;
    } else if (mark === 0xc4) while (k < end) {
      const t = jpeg[k++], counts = jpeg.subarray(k, k + 16), all = counts.reduce((a, b) => a + b, 0);
      (t >> 4 ? ac : dc)[t & 15] = codes(counts, jpeg.subarray(k + 16, k + 16 + all));
      k += 16 + all;
    } else if (mark === 0xc0 || mark === 0xc1) {
      h = two(k + 1); w = two(k + 3);
      parts = Array.from({ length: jpeg[k + 5] }, (_, n) => ({ id: jpeg[k + 6 + 3 * n], h: jpeg[k + 7 + 3 * n] >> 4, v: jpeg[k + 7 + 3 * n] & 15, tq: jpeg[k + 8 + 3 * n] })) as unknown as Part[];
      for (const p of parts) p.q = tables[(p as unknown as { tq: number }).tq];
    } else if (mark > 0xc1 && mark < 0xd0) return null; // progressive, and other rare kinds
    else if (mark === 0xdd) every = two(k);
    else if (mark === 0xda) {
      for (let n = 0; n < jpeg[k]; n++) { const p = parts.find((q) => q.id === jpeg[k + 1 + 2 * n]); if (p) { p.dc = dc[jpeg[k + 2 + 2 * n] >> 4]; p.ac = ac[jpeg[k + 2 + 2 * n] & 15]; } }
      i = end;
      break;
    }
    i = end;
  }
  if (!w || !h || w * h > 4e6 || !parts.length || parts.some((p) => !p.q || !p.dc || !p.ac)) return null;
  const maxH = Math.max(...parts.map((p) => p.h)), maxV = Math.max(...parts.map((p) => p.v));
  const across = Math.ceil(w / 8 / maxH), down = Math.ceil(h / 8 / maxV);
  for (const p of parts) { p.last = 0; p.cols = across * p.h; p.mean = new Float32Array(p.cols * down * p.v); p.busy = new Float32Array(p.mean.length); }

  // The bits not used yet, and how many. Past the end, or at a marker, zeros come in, and spent counts how many of them.
  let hold = 0, bits = 0, spent = 0, over = false;
  const fill = () => {
    while (bits <= 16) {
      let b = 0;
      if (i < jpeg.length && (jpeg[i] !== 0xff || jpeg[i + 1] === 0)) { b = jpeg[i]; i += b === 0xff ? 2 : 1; } else spent += 8;
      hold = (hold << 8 | b) & 0xffffff; bits += 8;
    }
  };
  const symbol = (t: Codes) => {
    if (bits < 16) fill();
    const next = t.quick[hold >> (bits - 8) & 255];
    if (next) { bits -= next >> 8; return next & 255; }
    for (let n = 9; n <= 16; n++) { const d = (hold >> (bits - n) & ((1 << n) - 1)) - t.first[n]; if (d >= 0 && d < t.count[n]) { bits -= n; return t.symbols[t.from[n] + d]; } }
    over = true;
    return 0;
  };
  const number = (n: number) => {
    if (!n) return 0;
    if (bits < n) fill();
    bits -= n;
    const v = hold >> bits & ((1 << n) - 1);
    return v < 1 << (n - 1) ? v - (1 << n) + 1 : v;
  };

  for (let m = 0; m < across * down; m++) {
    if (spent > bits) return null; // cut short
    if (every && m && m % every === 0) {
      hold = bits = spent = 0;
      while (i + 1 < jpeg.length && !(jpeg[i] === 0xff && jpeg[i + 1] >= 0xd0 && jpeg[i + 1] <= 0xd7)) i++;
      i += 2;
      for (const p of parts) p.last = 0;
    }
    const mx = m % across, my = Math.floor(m / across);
    for (const p of parts) for (let v = 0; v < p.v; v++) for (let u = 0; u < p.h; u++) {
      p.last += number(symbol(p.dc));
      let sum = 0;
      for (let k = 1; k < 64 && !over;) {
        const s = symbol(p.ac), zeros = s >> 4, n = s & 15;
        if (!n) { if (zeros < 15) break; k += 16; continue; }
        k += zeros;
        const c = number(n) * (p.q[k] ?? 0);
        sum += c * c; k++;
      }
      if (over) return null;
      const at = (my * p.v + v) * p.cols + mx * p.h + u;
      p.mean[at] = p.last * p.q[0] / 8;
      p.busy[at] = Math.sqrt(sum) / 8;
    }
  }
  if (spent > bits) return null; // cut short
  const [Y, B, R] = parts, cols = Math.floor(w * Y.h / maxH / 8) || 1, rows = Math.floor(h * Y.v / maxV / 8) || 1, n = cols * rows;
  const out: Squares = { w, h, cols, rows, y: new Float32Array(n), cb: new Float32Array(n), cr: new Float32Array(n), busy: new Float32Array(n) };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = r * cols + c;
    out.y[k] = Y.mean[r * Y.cols + c] + 128; out.busy[k] = Y.busy[r * Y.cols + c];
    if (B && R) for (const [p, to] of [[B, out.cb], [R, out.cr]] as const) to[k] = p.mean[Math.floor(r * p.v / Y.v) * p.cols + Math.floor(c * p.h / Y.h)];
  }
  return out;
}
