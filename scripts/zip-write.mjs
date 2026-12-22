import { crc32, deflateRawSync } from 'node:zlib';

/** A zip from { name: text }, for the demo file and the tests. Same input, same bytes. */
export function makeZip(files) {
  const local = [];
  const central = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name);
    const raw = Buffer.from(text);
    const data = deflateRawSync(raw);
    const h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0);
    h.writeUInt16LE(8, 4);
    h.writeUInt16LE(0x5c21, 8); // 1 January 2026, so the bytes don't change with the clock
    h.writeUInt32LE(crc32(raw), 10);
    h.writeUInt32LE(data.length, 14);
    h.writeUInt32LE(raw.length, 18);
    h.writeUInt16LE(n.length, 22);
    local.push(Buffer.from('PK\x03\x04', 'latin1'), h, n, data);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    central.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, tail, n);
    at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central);
  const count = Object.keys(files).length;
  const end = Buffer.alloc(18);
  end.writeUInt16LE(count, 4);
  end.writeUInt16LE(count, 6);
  end.writeUInt32LE(dir.length, 8);
  end.writeUInt32LE(at, 12);
  return Buffer.concat([...local, dir, Buffer.from('PK\x05\x06', 'latin1'), end]);
}
