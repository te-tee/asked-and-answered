// The file check for PDFs: words left under a black box, redactions marked but never applied, comments, hidden layers,
// files attached inside, and an earlier version kept in the file. A small reader for the parts of the format this
// needs. It draws nothing: it follows where text and filled shapes land on the page, in order, and reports text that a
// later shape covers, because a covered word can still be copied out.
// Not covered: a picture laid over text, and words inside a scanned image.

import { inflate } from './zip.js';

const MAX_PAGES = 300;
const MAX_STREAM = 40 * 1024 * 1024;
const bad = (m) => Object.assign(new Error(m), { unreadable: true });

// ---- Objects ------------------------------------------------------------------------------------------------------
// names are { n }, references { ref }, strings { s } (bytes as latin1), operators { op }

const WS = new Set(['\0', '\t', '\n', '\f', '\r', ' ']);
const DELIM = new Set(['(', ')', '<', '>', '[', ']', '{', '}', '/', '%']);

class Reader {
  constructor(src, at = 0) {
    this.s = src;
    this.i = at;
  }
  ws() {
    const { s } = this;
    for (;;) {
      if (WS.has(s[this.i])) this.i += 1;
      else if (s[this.i] === '%') while (this.i < s.length && s[this.i] !== '\n' && s[this.i] !== '\r') this.i += 1;
      else return;
    }
  }
  word() {
    const from = this.i;
    while (this.i < this.s.length && !WS.has(this.s[this.i]) && !DELIM.has(this.s[this.i])) this.i += 1;
    return this.s.slice(from, this.i);
  }
  string() {
    const { s } = this;
    let depth = 1;
    let out = '';
    this.i += 1;
    while (this.i < s.length) {
      const c = s[this.i++];
      if (c === '\\') {
        const e = s[this.i++];
        if (e >= '0' && e <= '7') {
          let o = e;
          while (o.length < 3 && s[this.i] >= '0' && s[this.i] <= '7') o += s[this.i++];
          out += String.fromCharCode(parseInt(o, 8) & 255);
        } else if (e === '\r') {
          if (s[this.i] === '\n') this.i += 1;
        } else if (e !== '\n') out += { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[e] ?? e ?? '';
      } else if (c === '(') {
        depth += 1;
        out += c;
      } else if (c === ')') {
        if (--depth === 0) break;
        out += c;
      } else out += c;
    }
    return { s: out };
  }
  /** The next value, or undefined at the end. refs: read "12 0 R" as a reference (not inside page content). */
  next(refs = true, depth = 0) {
    this.ws();
    const { s } = this;
    if (this.i >= s.length) return undefined;
    if (depth > 60) throw bad('The PDF is nested too deeply to read.');
    const c = s[this.i];
    if (c === '/') {
      this.i += 1;
      return { n: this.word().replace(/#([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))) };
    }
    if (c === '(') return this.string();
    if (c === '<' && s[this.i + 1] === '<') {
      this.i += 2;
      const d = {};
      for (;;) {
        this.ws();
        if (this.i >= s.length) return d;
        if (s[this.i] === '>') {
          this.i += 2;
          return d;
        }
        const k = this.next(refs, depth + 1);
        const v = this.next(refs, depth + 1);
        if (k?.n !== undefined) d[k.n] = v;
      }
    }
    if (c === '<') {
      const end = s.indexOf('>', this.i);
      const hex = s.slice(this.i + 1, end < 0 ? s.length : end).replace(/[^0-9a-f]/gi, '');
      this.i = end < 0 ? s.length : end + 1;
      let out = '';
      for (let k = 0; k < hex.length; k += 2) out += String.fromCharCode(parseInt(hex.slice(k, k + 2).padEnd(2, '0'), 16));
      return { s: out };
    }
    if (c === '[') {
      this.i += 1;
      const a = [];
      for (;;) {
        this.ws();
        if (this.i >= s.length) return a;
        if (s[this.i] === ']') {
          this.i += 1;
          return a;
        }
        a.push(this.next(refs, depth + 1));
      }
    }
    if (DELIM.has(c)) {
      this.i += 1;
      return { op: c };
    }
    const w = this.word();
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(w)) {
      if (refs && /^\d+$/.test(w)) {
        const m = /^\s+(\d+)\s+R(?![A-Za-z])/.exec(s.slice(this.i, this.i + 24));
        if (m) {
          this.i += m[0].length;
          return { ref: Number(w) };
        }
      }
      return Number(w);
    }
    return w === 'true' ? true : w === 'false' ? false : w === 'null' ? null : { op: w };
  }
}

const latin1 = (bytes) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
};
const isDict = (d) => d && typeof d === 'object' && !Array.isArray(d);
/** A PDF text string: UTF-16 when it says so, else close enough to latin1. */
const human = (v) => {
  const s = v?.s ?? '';
  if (!s.startsWith('\u00fe\u00ff')) return s;
  let out = '';
  for (let i = 2; i + 1 < s.length; i += 2) out += String.fromCharCode((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1));
  return out;
};

class Pdf {
  constructor(bytes) {
    this.bytes = bytes;
    this.s = latin1(bytes);
    this.objs = new Map();
    this.replaced = 0;
    this.root = null;
    this.info = null;
    this.unread = 0;
  }
  get(v) {
    for (let i = 0; i < 20 && v?.ref !== undefined; i++) v = this.objs.get(v.ref);
    return v?.ref !== undefined ? undefined : v;
  }
  async load() {
    const { s } = this;
    const re = /(\d+)\s+\d+\s+obj\b|\btrailer\b/g;
    const list = [];
    for (let m; (m = re.exec(s)); ) {
      const r = new Reader(s, re.lastIndex);
      const v = r.next();
      if (m[1] === undefined) {
        if (isDict(v)) this.trailer(v);
        continue;
      }
      r.ws();
      if (isDict(v) && s.startsWith('stream', r.i)) {
        let from = r.i + 6;
        if (s[from] === '\r') from += 1;
        if (s[from] === '\n') from += 1;
        const len = typeof v.Length === 'number' ? v.Length : -1;
        let to = len >= 0 && /^\s*endstream/.test(s.slice(from + len, from + len + 14)) ? from + len : s.indexOf('endstream', from);
        if (to < 0) to = s.length;
        Object.defineProperty(v, 'raw', { value: this.bytes.subarray(from, to) });
        r.i = to;
      }
      re.lastIndex = Math.max(re.lastIndex, r.i);
      list.push([Number(m[1]), v]);
    }
    const put = (k, v) => {
      if (this.objs.has(k)) this.replaced += 1;
      this.objs.set(k, v);
    };
    // the encryption entry decides first: nothing inside a locked file can be trusted
    for (const [, v] of list) if (isDict(v) && v.Type?.n === 'XRef') this.trailer(v);
    if (this.locked) throw bad('It is locked, so its contents can’t be checked. Save it without a password or restrictions.');
    for (const [k, v] of list) {
      put(k, v);
      if (!isDict(v) || v.Type?.n !== 'ObjStm' || !v.raw) continue;
      const data = await this.data(v);
      if (data === null) throw bad('Part of the PDF can’t be read.');
      const r = new Reader(data);
      const heads = [];
      for (let i = 0; i < (this.get(v.N) ?? 0); i++) heads.push([r.next(false), r.next(false)]);
      for (const [num, off] of heads) if (typeof num === 'number') put(num, new Reader(data, (this.get(v.First) ?? 0) + off).next());
    }
    if (!isDict(this.get(this.root))) this.root = [...this.objs.values()].filter((o) => isDict(o) && o.Type?.n === 'Catalog').at(-1);
    if (!isDict(this.get(this.root))) throw bad('It has no pages this check can find.');
  }
  trailer(t) {
    if (t.Encrypt) this.locked = true;
    if (t.Root) this.root = t.Root;
    if (t.Info) this.info = t.Info;
  }
  /** A stream's contents as latin1, or null when it is packed in a way we don't read. */
  async data(o) {
    if (!o?.raw) return null;
    const filters = [this.get(o.Filter)].flat().filter(Boolean).map((f) => this.get(f)?.n);
    let b = o.raw;
    for (const f of filters) {
      if (f === 'FlateDecode' || f === 'Fl') {
        try {
          b = await inflate(b, 'deflate', MAX_STREAM);
        } catch {
          // a stray byte after the data upsets the strict reader: drop trailing line ends and try once more
          let end = b.length;
          while (end && (b[end - 1] === 10 || b[end - 1] === 13)) end -= 1;
          try {
            b = await inflate(b.subarray(0, end), 'deflate', MAX_STREAM);
          } catch {
            return null;
          }
        }
      } else if (f === 'ASCII85Decode' || f === 'A85') b = ascii85(b);
      else if (f === 'ASCIIHexDecode' || f === 'AHx') b = Uint8Array.from(latin1(b).replace(/[^0-9a-f]/gi, '').match(/../g) ?? [], (x) => parseInt(x, 16));
      else return null;
    }
    const parms = this.get([this.get(o.DecodeParms)].flat()[0]);
    if (isDict(parms) && (this.get(parms.Predictor) ?? 1) > 1) return null; // only images and cross-reference tables use these
    return latin1(b);
  }
}

function ascii85(b) {
  const out = [];
  let group = [];
  const flush = (k) => {
    const len = k.length;
    while (k.length < 5) k.push(84);
    const v = k.reduce((a, x) => a * 85 + x, 0);
    out.push(...[24, 16, 8, 0].map((sh) => Math.floor(v / 2 ** sh) & 255).slice(0, len - 1));
  };
  for (const c of b) {
    if (c === 126) break;
    if (c === 122 && !group.length) out.push(0, 0, 0, 0);
    else if (c >= 33 && c <= 117) {
      group.push(c - 33);
      if (group.length === 5) {
        flush(group);
        group = [];
      }
    }
  }
  if (group.length > 1) flush(group);
  return Uint8Array.from(out);
}

// ---- Fonts --------------------------------------------------------------------------------------------------------

const code = (s) => [...s].reduce((a, c) => a * 256 + c.charCodeAt(0), 0);
const utf16 = (s) => human({ s: `\u00fe\u00ff${s}` });

function readCMap(src) {
  const map = new Map();
  const r = new Reader(src);
  let args = [];
  for (let t; (t = r.next(false)) !== undefined; ) {
    if (t?.op === undefined) {
      args.push(t);
      continue;
    }
    if (t.op === 'endbfchar') for (let i = 0; i + 1 < args.length; i += 2) map.set(code(args[i].s ?? ''), utf16(args[i + 1].s ?? ''));
    if (t.op === 'endbfrange') {
      for (let i = 0; i + 2 < args.length; i += 3) {
        const lo = code(args[i].s ?? '');
        const hi = Math.min(code(args[i + 1].s ?? ''), lo + 65535);
        const to = args[i + 2];
        for (let c = lo; c <= hi; c++) {
          if (Array.isArray(to)) map.set(c, utf16(to[c - lo]?.s ?? ''));
          else {
            const base = utf16(to?.s ?? '');
            map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + c - lo));
          }
        }
      }
    }
    args = [];
  }
  return map;
}

async function loadFont(pdf, ref) {
  const f = pdf.get(ref);
  const font = { two: false, width: () => 0.5, map: null };
  if (!isDict(f)) return font;
  const uni = pdf.get(f.ToUnicode);
  const src = uni?.raw ? await pdf.data(uni) : null;
  if (src) font.map = readCMap(src);
  if (f.Subtype?.n === 'Type0') {
    font.two = true;
    const d = pdf.get([pdf.get(f.DescendantFonts)].flat()[0]) ?? {};
    const w = new Map();
    const list = (pdf.get(d.W) ?? []).map((x) => pdf.get(x));
    for (let i = 0; i < list.length; ) {
      if (Array.isArray(list[i + 1])) {
        list[i + 1].forEach((x, k) => w.set(list[i] + k, pdf.get(x)));
        i += 2;
      } else {
        for (let c = list[i]; c <= Math.min(list[i + 1], list[i] + 65535); c++) w.set(c, list[i + 2]);
        i += 3;
      }
    }
    const dw = pdf.get(d.DW) ?? 1000;
    font.width = (c) => (w.get(c) ?? dw) / 1000;
  } else {
    const ws = pdf.get(f.Widths);
    const first = pdf.get(f.FirstChar) ?? 0;
    const unit = f.Subtype?.n === 'Type3' ? pdf.get(f.FontMatrix)?.[0] ?? 0.001 : 0.001;
    if (Array.isArray(ws)) font.width = (c) => (pdf.get(ws[c - first]) ?? 500) * unit;
  }
  return font;
}

// ---- Pages --------------------------------------------------------------------------------------------------------

const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const at = (m, x, y) => [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]];
const boxOf = (pts) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const meet = (a, b) => (a ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : b);
/** Is this path an upright rectangle? Its box when so, else null. */
function rectOf(pts) {
  const p = pts.filter((q, i) => !i || Math.abs(q[0] - pts[i - 1][0]) > 0.01 || Math.abs(q[1] - pts[i - 1][1]) > 0.01);
  if (p.length === 5 && Math.abs(p[0][0] - p[4][0]) < 0.01 && Math.abs(p[0][1] - p[4][1]) < 0.01) p.pop();
  if (p.length !== 4) return null;
  const upright = p.every((q, i) => {
    const o = p[(i + 1) % 4];
    return Math.abs(q[0] - o[0]) < 0.5 || Math.abs(q[1] - o[1]) < 0.5;
  });
  return upright ? boxOf(p) : null;
}

/** Every letter on a page in drawing order ({ x, y, h, ch, end }), with `under` set when a later shape covers it. */
class Page {
  constructor(pdf, fonts) {
    this.pdf = pdf;
    this.fonts = fonts;
    this.glyphs = [];
    this.invisible = 0;
    this.unread = 0;
  }
  cover(box) {
    if (!box || box[2] - box[0] < 2 || box[3] - box[1] < 2) return;
    for (const g of this.glyphs) if (!g.under && g.x > box[0] && g.x < box[2] && g.y > box[1] && g.y < box[3]) g.under = true;
  }
  async run(src, resources, ctm, depth = 0, start = null) {
    const { pdf } = this;
    const res = pdf.get(resources) ?? {};
    const from = (kind, name) => pdf.get((pdf.get(res[kind]) ?? {})[name]);
    let g = start ?? { ctm, clip: null, clipOdd: false, solid: true, alpha: 1, font: null, size: 1, tc: 0, tw: 0, tz: 1, tl: 0, rise: 0, tr: 0 };
    g = { ...g, ctm };
    const stack = [];
    let tm = [1, 0, 0, 1, 0, 0];
    let line = tm;
    let shapes = []; // each a list of points
    let pen = null;
    let clipNext = false;
    let a = [];
    const r = new Reader(src);
    const num = (i) => (typeof a[i] === 'number' ? a[i] : 0);
    const move = (x, y) => {
      line = mul([1, 0, 0, 1, x, y], line);
      tm = line;
    };
    const show = (str) => {
      const f = g.font ?? { two: false, width: () => 0.5, map: null };
      const step = f.two ? 2 : 1;
      for (let i = 0; i + step <= str.length; i += step) {
        const c = f.two ? (str.charCodeAt(i) << 8) | str.charCodeAt(i + 1) : str.charCodeAt(i);
        const w = f.width(c) * g.size;
        const trm = mul(tm, g.ctm);
        const ch = f.map?.get(c) ?? (f.two ? '\ufffd' : String.fromCharCode(c));
        const [x, y] = at(trm, (w * g.tz) / 2, g.rise + g.size * 0.3);
        const [ex, ey] = at(trm, w * g.tz, g.rise + g.size * 0.3);
        const [sx, sy] = at(trm, 0, g.rise + g.size * 0.3);
        const h = Math.hypot(trm[2], trm[3]) * Math.abs(g.size);
        if (g.tr === 3 || g.tr === 7) {
          if (ch.trim()) this.invisible += 1;
        }
        this.glyphs.push({ x, y, sx, sy, ex, ey, h, ch, under: false });
        tm = mul([1, 0, 0, 1, (w + g.tc + (!f.two && c === 32 ? g.tw : 0)) * g.tz, 0], tm);
      }
    };
    const paint = (fill) => {
      if (fill && g.solid && g.alpha > 0.9 && !g.clipOdd) {
        for (const s of shapes) {
          const box = rectOf(s);
          if (box) this.cover(g.clip ? meet(g.clip, box) : box);
        }
      }
      if (clipNext) {
        const box = shapes.length === 1 ? rectOf(shapes[0]) : null;
        if (box) g.clip = meet(g.clip, box);
        else g.clipOdd = true; // a clip that isn't one rectangle: too uncertain to call anything under it covered
        clipNext = false;
      }
      shapes = [];
      pen = null;
    };
    for (let t; (t = r.next(false)) !== undefined; ) {
      if (t?.op === undefined) {
        if (a.length < 400) a.push(t);
        continue;
      }
      switch (t.op) {
        case 'q': stack.push({ ...g }); break;
        case 'Q': if (stack.length) g = stack.pop(); break;
        case 'cm': g.ctm = mul([num(0), num(1), num(2), num(3), num(4), num(5)], g.ctm); break;
        case 're': {
          const [x, y, w, h] = [num(0), num(1), num(2), num(3)];
          shapes.push([at(g.ctm, x, y), at(g.ctm, x + w, y), at(g.ctm, x + w, y + h), at(g.ctm, x, y + h)]);
          pen = null;
          break;
        }
        case 'm': pen = [at(g.ctm, num(0), num(1))]; shapes.push(pen); break;
        case 'l': pen?.push(at(g.ctm, num(0), num(1))); break;
        case 'c': case 'v': case 'y': pen?.push(at(g.ctm, num(0), num(1)), at(g.ctm, num(a.length - 2), num(a.length - 1))); break;
        case 'W': case 'W*': clipNext = true; break;
        case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': paint(true); break;
        case 'S': case 's': case 'n': paint(false); break;
        case 'g': case 'rg': case 'k': case 'sc': case 'cs': g.solid = true; break;
        case 'scn': g.solid = a.at(-1)?.n === undefined; break;
        case 'gs': {
          const e = from('ExtGState', a[0]?.n);
          if (isDict(e) && e.ca !== undefined) g.alpha = pdf.get(e.ca) ?? 1;
          if (isDict(e) && e.BM !== undefined && !['Normal', 'Compatible'].includes([pdf.get(e.BM)].flat()[0]?.n)) g.alpha = 0; // blended: the text shows through
          break;
        }
        case 'BT': tm = [1, 0, 0, 1, 0, 0]; line = tm; break;
        case 'Tf': {
          const ref = (pdf.get(res.Font) ?? {})[a[0]?.n];
          const key = ref?.ref ?? ref;
          if (!this.fonts.has(key)) this.fonts.set(key, await loadFont(pdf, ref));
          g.font = this.fonts.get(key);
          g.size = num(1);
          break;
        }
        case 'Tc': g.tc = num(0); break;
        case 'Tw': g.tw = num(0); break;
        case 'Tz': g.tz = num(0) / 100; break;
        case 'TL': g.tl = num(0); break;
        case 'Ts': g.rise = num(0); break;
        case 'Tr': g.tr = num(0); break;
        case 'Td': move(num(0), num(1)); break;
        case 'TD': g.tl = -num(1); move(num(0), num(1)); break;
        case 'Tm': tm = [num(0), num(1), num(2), num(3), num(4), num(5)]; line = tm; break;
        case 'T*': move(0, -g.tl); break;
        case 'Tj': show(a[0]?.s ?? ''); break;
        case "'": move(0, -g.tl); show(a[0]?.s ?? ''); break;
        case '"': g.tw = num(0); g.tc = num(1); move(0, -g.tl); show(a[2]?.s ?? ''); break;
        case 'TJ':
          for (const x of Array.isArray(a[0]) ? a[0] : []) {
            if (typeof x === 'number') tm = mul([1, 0, 0, 1, (-x / 1000) * g.size * g.tz, 0], tm);
            else if (x?.s) show(x.s);
          }
          break;
        case 'Do': {
          const o = from('XObject', a[0]?.n);
          if (o?.Subtype?.n !== 'Form' || depth > 6) break;
          const inner = await pdf.data(o);
          if (inner === null) {
            this.unread += 1;
            break;
          }
          const m = (pdf.get(o.Matrix) ?? [1, 0, 0, 1, 0, 0]).map((x) => pdf.get(x));
          const fm = mul(m, g.ctm);
          const bb = (pdf.get(o.BBox) ?? []).map((x) => pdf.get(x));
          const clip = bb.length === 4 ? meet(g.clip, boxOf([at(fm, bb[0], bb[1]), at(fm, bb[2], bb[1]), at(fm, bb[2], bb[3]), at(fm, bb[0], bb[3])])) : g.clip;
          await this.run(inner, o.Resources ?? resources, fm, depth + 1, { ...g, clip });
          break;
        }
        case 'BI': { // an inline picture: skip its bytes
          const m = /\sEI(?=\s|$)/.exec(src.slice(r.i));
          r.i = m ? r.i + m.index + 3 : src.length;
          break;
        }
        default:
      }
      a = [];
    }
  }
  /** The page's words, or only the covered ones, with spaces and lines put back from the positions. */
  text(pick = () => true) {
    let out = '';
    let last = null;
    for (const g of this.glyphs) {
      if (!pick(g)) {
        if (last) out += ' ';
        last = null;
        continue;
      }
      if (last) {
        const gap = Math.hypot(g.sx - last.ex, g.sy - last.ey);
        if (Math.abs(g.y - last.y) > g.h * 0.5) out += '\n';
        else if (gap > g.h * 0.15) out += ' ';
      }
      out += g.ch;
      last = g;
    }
    return out.replace(/[ \t]+/g, ' ').trim();
  }
}

const NOTES = new Set(['Text', 'Highlight', 'Underline', 'StrikeOut', 'Squiggly', 'Caret', 'Ink', 'Stamp', 'Square', 'Circle', 'Line', 'Polygon', 'PolyLine', 'FileAttachment']);
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const short = (s, max = 60) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** @returns { read, text, findings } where a finding may carry `hidden`, the hidden words, for the caller to scan */
export async function checkPdf(bytes) {
  const pdf = new Pdf(bytes);
  await pdf.load();
  const root = pdf.get(pdf.root);
  const pages = [];
  const seen = new Set();
  const walk = (ref, res) => {
    const node = pdf.get(ref);
    if (!isDict(node) || seen.has(node)) return;
    seen.add(node);
    const r = node.Resources ?? res;
    const kids = pdf.get(node.Kids);
    if (Array.isArray(kids)) for (const k of kids) walk(k, r);
    else pages.push({ node, resources: r });
  };
  walk(root.Pages, null);
  if (!pages.length) throw bad('It has no pages this check can find.');

  const fonts = new Map();
  const covered = [];
  let marked = 0;
  const comments = [];
  let invisible = 0;
  let unread = 0;
  let text = '';
  for (const [i, p] of pages.slice(0, MAX_PAGES).entries()) {
    const page = new Page(pdf, fonts);
    const parts = [];
    for (const c of [pdf.get(p.node.Contents)].flat()) {
      const o = pdf.get(c);
      if (!o) continue;
      const d = await pdf.data(o);
      if (d === null) unread += 1;
      else parts.push(d);
    }
    await page.run(parts.join('\n'), p.resources, [1, 0, 0, 1, 0, 0]);
    for (const ref of pdf.get(p.node.Annots) ?? []) {
      const an = pdf.get(ref);
      const kind = an?.Subtype?.n;
      if (!kind) continue;
      if (kind === 'Redact') marked += 1;
      else if (NOTES.has(kind) && human(pdf.get(an.Contents)).trim()) comments.push(human(pdf.get(an.Contents)));
      // a filled box added as a comment hides words the same way a drawn one does
      const fill = pdf.get(an.IC);
      const rect = (pdf.get(an.Rect) ?? []).map((x) => pdf.get(x));
      if (kind === 'Square' && Array.isArray(fill) && fill.length && (pdf.get(an.CA) ?? 1) > 0.9 && rect.length === 4) page.cover(boxOf([[rect[0], rect[1]], [rect[2], rect[3]]]));
    }
    invisible += page.invisible;
    unread += page.unread;
    const under = page.text((g) => g.under);
    if (under.replace(/\s/g, '').length >= 2) covered.push({ page: i + 1, text: under });
    text += `${page.text((g) => !g.under)}\n`;
  }

  const findings = [];
  if (covered.length) {
    const words = covered.map((c) => c.text).join(' ');
    // a font without a letter table gives gibberish: say the words are there, and don't show or scan the noise
    const letters = words.replace(/\s/g, '');
    const readable = !words.includes('\ufffd') && letters.replace(/[^\p{L}\p{N}]/gu, '').length >= letters.length * 0.7;
    findings.push({ level: 'stop', id: 'covered', title: `Words are still there under a box on ${covered.length === 1 ? `page ${covered[0].page}` : `${covered.length} pages`}`, detail: readable ? `Anyone can copy them out: “${short(words)}”.` : 'Anyone can copy them out.', hidden: readable ? words : '' });
  }
  if (marked) findings.push({ level: 'stop', id: 'marked', title: `${plural(marked, 'redaction')} marked but not applied`, detail: 'The words underneath are still in the file until the redaction is applied.' });
  if (comments.length) findings.push({ level: 'stop', id: 'comments', title: plural(comments.length, 'comment'), detail: `The first reads: “${short(comments[0], 80)}”.`, hidden: comments.join('\n') });
  const attached = [...pdf.objs.values()].filter((o) => isDict(o) && o.EF && (o.Type?.n === 'Filespec' || o.Type?.n === 'F' || o.F || o.UF));
  if (attached.length) findings.push({ level: 'stop', id: 'embedded', title: `${plural(attached.length, 'file')} attached inside`, detail: `${short(attached.map((o) => human(pdf.get(o.UF ?? o.F))).filter(Boolean).join(', ') || 'It goes out whole')}. It isn’t checked here.` });
  const layers = pdf.get(pdf.get(root.OCProperties)?.D);
  const off = pdf.get(layers?.OFF) ?? [];
  if (off.length || layers?.BaseState?.n === 'OFF') findings.push({ level: 'stop', id: 'layers', title: off.length ? plural(off.length, 'hidden layer') : 'Hidden layers', detail: 'A layer that is switched off still goes out, and anyone can switch it on.' });
  if (invisible) findings.push({ level: 'look', id: 'invisible', title: 'Invisible text behind the page', detail: 'Scanned pages often have it, to be searchable. If something was blacked out on the scan, its words may still be there.' });
  if (pdf.replaced) findings.push({ level: 'look', id: 'versions', title: 'An earlier version may still be inside', detail: 'The PDF was changed after it was first saved, and the old parts were kept. Print it to a new PDF to drop them.' });
  if (unread) findings.push({ level: 'look', id: 'partly', title: 'Part of a page couldn’t be read', detail: 'Look through the file yourself before it goes.' });
  if (pages.length > MAX_PAGES) findings.push({ level: 'look', id: 'pages', title: `Only the first ${MAX_PAGES} pages were read`, detail: `The file has ${pages.length}.` });
  const author = human(pdf.get(pdf.get(pdf.info)?.Author)).trim();
  if (author) findings.push({ level: 'note', id: 'author', title: `The file's properties name ${short(author, 40)}`, detail: 'Anyone who opens it can see who made it.' });
  if (!text.trim() && !covered.length) findings.push({ level: 'look', id: 'scan', title: 'No text to read', detail: 'The pages are probably pictures. Words inside a picture aren’t checked.' });
  return { read: plural(pages.length, 'page'), text, findings };
}
