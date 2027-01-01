// Store entries without compression so a photo or document is copied byte for byte.
const checksums = Uint32Array.from({ length: 256 }, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) {
    byte = (byte >>> 1) ^ ((byte & 1) ? 0xedb88320 : 0);
  }
  return byte;
});

function header(length, fields) {
  const view = new DataView(new ArrayBuffer(length));
  for (const [offset, value, width] of fields) {
    if (width === 4) view.setUint32(offset, value, true);
    else view.setUint16(offset, value, true);
  }
  return view.buffer;
}

// Callers limit each archive to 500 entries and 200 MiB, well within ZIP32.
export async function archive(entries, progress) {
  const parts = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  const encoder = new TextEncoder();
  for (const { file, path } of entries) {
    const name = encoder.encode(path);
    const bytes = new Uint8Array(await file.arrayBuffer());
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) {
      crc = (crc >>> 8) ^ checksums[(crc ^ bytes[i]) & 255];
    }
    const local = header(30, [
      [0, 0x04034b50, 4], [4, 20], [6, 0x800], [12, 33],
      [14, ~crc, 4], [18, bytes.length, 4], [22, bytes.length, 4], [26, name.length]
    ]);
    const central = header(46, [[0, 0x02014b50, 4], [4, 20], [42, offset, 4]]);
    new Uint8Array(central).set(new Uint8Array(local, 4), 6);
    parts.push(local, name, bytes);
    directory.push(central, name);
    directorySize += central.byteLength + name.length;
    offset += local.byteLength + name.length + bytes.length;
    progress();
  }
  const end = header(22, [
    [0, 0x06054b50, 4], [8, entries.length], [10, entries.length],
    [12, directorySize, 4], [16, offset, 4]
  ]);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

export function uniquePath(folder, name, used) {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = name.slice(stem.length);
  let path = folder + name;
  let suffix = 2;
  while (used.has(path.normalize("NFC").toUpperCase())) {
    path = folder + stem + " (" + suffix++ + ")" + extension;
  }
  used.add(path.normalize("NFC").toUpperCase());
  return path;
}

export function validName(name) {
  return name && !/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]|[. ]$/.test(name) &&
    !/^(con|aux|prn|nul|com[1-9]|lpt[1-9]) *(?:\.|$)/i.test(name) &&
    new TextEncoder().encode(name).length <= 240;
}
