// Read a zip file (Excel and Word files are zips) with nothing but the platform's own inflate, in the browser and in
// Node. Sizes are capped while unpacking, so a small file can't unpack into a huge one.

const MAX_TOTAL = 80 * 1024 * 1024;
const MAX_ENTRIES = 5000;
const bad = (m) => Object.assign(new Error(m), { unreadable: true });

/** Unpack deflate ('deflate-raw' in zips, 'deflate' in PDFs), stopping at `max` bytes. */
export async function inflate(bytes, format = 'deflate-raw', max = MAX_TOTAL) {
  const ds = new DecompressionStream(format);
  const w = ds.writable.getWriter();
  // errors surface on the reader; these promises only need a handler
  w.write(bytes).catch(() => {});
  w.close().catch(() => {});
  const r = ds.readable.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > max) {
      r.cancel().catch(() => {});
      throw bad('It unpacks to more than this check can read.');
    }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** @returns { names, text(name) } for a zip's entries. Throws { unreadable } when it isn't a zip we can read. */
export function openZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= 0 && i > bytes.length - 66000; i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw bad('The file is damaged or not what its name says.');
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  if (count > MAX_ENTRIES) throw bad('It has more parts than this check can read.');
  const entries = new Map();
  try {
    for (let i = 0; i < count; i++) {
      if (v.getUint32(at, true) !== 0x02014b50) throw bad('The file is damaged.');
      const nameLen = v.getUint16(at + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen)).replace(/^\//, '');
      entries.set(name, { flags: v.getUint16(at + 8, true), method: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), offset: v.getUint32(at + 42, true) });
      at += 46 + nameLen + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
  } catch (e) {
    throw e.unreadable ? e : bad('The file is damaged.');
  }
  let left = MAX_TOTAL;
  return {
    names: [...entries.keys()],
    async text(name) {
      const e = entries.get(name);
      if (!e) return null;
      if (e.flags & 1) throw bad('It is locked with a password.');
      if (e.offset + 30 > bytes.length) throw bad('The file is damaged.');
      const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
      const raw = bytes.subarray(start, start + e.size);
      let data = raw;
      if (e.method === 8) data = await inflate(raw, 'deflate-raw', left).catch((err) => { throw err.unreadable ? err : bad('The file is damaged.'); });
      else if (e.method !== 0) throw bad('It is packed in a way this check can’t read.');
      left -= data.length;
      if (left < 0) throw bad('It unpacks to more than this check can read.');
      return new TextDecoder().decode(data);
    },
  };
}
