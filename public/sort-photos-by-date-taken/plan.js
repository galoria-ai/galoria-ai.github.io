import { uniquePath, validName } from "./zip.js";

export const samples = [
  { name: "IMG_001.jpg", taken: "2023-05-18" },
  { name: "IMG_001.jpg", taken: "2023-05-22" },
  { name: "Beach.jpg", taken: "2024-02-01" },
  { name: "Scan.jpg" }
];

// Only follow offsets inside a bounded JPEG APP1 segment, relative to its TIFF header.
function originalDate(view) {
  const little = view.getUint16(0) === 0x4949;
  const short = at => view.getUint16(at, little);
  const long = at => view.getUint32(at, little);
  if ((!little && short(0) !== 0x4d4d) || short(2) !== 42) return;
  function tag(offset, id, type, count) {
    const entries = short(offset);
    if (offset + 2 + entries * 12 > view.byteLength) return;
    for (let n = 0; n < entries; n++) {
      const at = offset + 2 + 12 * n;
      if (short(at) === id && short(at + 2) === type && long(at + 4) === count) return long(at + 8);
    }
  }
  const exif = tag(long(4), 0x8769, 4, 1);
  if (!exif) return;
  const date = tag(exif, 0x9003, 2, 20);
  if (!date || date + 20 > view.byteLength) return;
  const stamp = new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset + date, 19));
  if (!/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(stamp)) return;
  const iso = stamp.slice(0, 10).replaceAll(":", "-");
  const parsed = new Date(iso + "T00:00:00Z");
  if (+iso.slice(0, 4) > 0 && Number.isFinite(+parsed) && parsed.toISOString().startsWith(iso)) return iso;
}

export function captureDate(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 2 || view.getUint16(0) !== 0xffd8) return;
  let at = 2;
  while (at + 4 <= view.byteLength && view.getUint8(at++) === 255) {
    while (at < view.byteLength && view.getUint8(at) === 255) at++;
    if (at + 3 > view.byteLength) return;
    const marker = view.getUint8(at++);
    if (marker === 0xda || marker === 0xd9) return;
    const size = view.getUint16(at);
    if (size < 2 || at + size > view.byteLength) return;
    if (marker === 0xe1 && size >= 16 && view.getUint32(at + 2) === 0x45786966 && view.getUint16(at + 6) === 0) {
      try {
        const date = originalDate(new DataView(buffer, at + 8, size - 8));
        if (date) return date;
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
      }
    }
    at += size;
  }
}

export async function inspect(file) {
  if (!/\.(jpg|jpeg|jpe)$/i.test(file.name)) return null;
  const taken = captureDate(await file.slice(0, 1024 * 1024).arrayBuffer());
  return { file, name: file.name, taken, modified: file.lastModified };
}

export function plan(files, options) {
  const used = new Set();
  return files.filter(Boolean).map(item => {
    const { name, taken, modified } = item;
    const fallback = !taken && options.fallback === "modified" && modified > 0;
    const local = new Date(modified);
    const month = String(local.getMonth() + 1).padStart(2, "0");
    const day = String(local.getDate()).padStart(2, "0");
    const date = taken || (fallback ? [local.getFullYear(), month, day].join("-") : "");
    const folder = date ? date.slice(0, Number(options.depth)).replaceAll("-", "/") : "Unknown date";
    const safe = validName(name) ? name : "Photo.jpg";
    const path = uniquePath(folder + "/", safe, used);
    if (!validName(path.split("/").pop())) throw Error("Shorten long photo names before exporting.");
    return { file: item.file, name, path, detail: taken ? "EXIF " + taken : fallback ? "Modified " + date : "No capture date" };
  }).sort((a, b) => a.path.localeCompare(b.path));
}
