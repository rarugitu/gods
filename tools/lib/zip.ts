// A small reader for zip archives (stored and deflated entries, no zip64, no
// encryption). Polona delivers the recognised text of a scan as a zip.

import { crc32, inflateRawSync } from "node:zlib";

export class ZipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZipError";
  }
}

export interface ZipEntry {
  name: string;
  /** Uncompressed size in bytes. */
  size: number;
  /** Reads and checks (CRC-32) the content. */
  read(): Buffer;
}

const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

export function readZip(data: Buffer): ZipEntry[] {
  // The end record is at most 22 + 65535 bytes from the end.
  let end = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 65557); i--) {
    if (data.readUInt32LE(i) === END_SIGNATURE) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new ZipError("not a zip archive: no end record");
  const count = data.readUInt16LE(end + 10);
  const directorySize = data.readUInt32LE(end + 12);
  const directoryOffset = data.readUInt32LE(end + 16);
  if (count === 0xffff || directoryOffset === 0xffffffff) {
    throw new ZipError("zip64 archives are not supported");
  }
  if (directoryOffset + directorySize > data.length) {
    throw new ZipError("damaged zip archive: directory out of range");
  }
  const entries: ZipEntry[] = [];
  let at = directoryOffset;
  for (let n = 0; n < count; n++) {
    if (data.readUInt32LE(at) !== CENTRAL_SIGNATURE) {
      throw new ZipError(`damaged zip archive: bad directory entry ${n}`);
    }
    const flags = data.readUInt16LE(at + 8);
    const method = data.readUInt16LE(at + 10);
    const expectedCrc = data.readUInt32LE(at + 16);
    const compressedSize = data.readUInt32LE(at + 20);
    const size = data.readUInt32LE(at + 24);
    const nameLength = data.readUInt16LE(at + 28);
    const extraLength = data.readUInt16LE(at + 30);
    const commentLength = data.readUInt16LE(at + 32);
    const localOffset = data.readUInt32LE(at + 42);
    const name = data.subarray(at + 46, at + 46 + nameLength).toString("utf8");
    at += 46 + nameLength + extraLength + commentLength;
    if ((flags & 1) !== 0) {
      throw new ZipError(`zip entry ${name} is encrypted`);
    }
    if (compressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new ZipError("zip64 archives are not supported");
    }
    entries.push({
      name,
      size,
      read(): Buffer {
        if (data.readUInt32LE(localOffset) !== LOCAL_SIGNATURE) {
          throw new ZipError(`damaged zip archive: bad header of ${name}`);
        }
        const start =
          localOffset +
          30 +
          data.readUInt16LE(localOffset + 26) +
          data.readUInt16LE(localOffset + 28);
        const raw = data.subarray(start, start + compressedSize);
        let content: Buffer;
        if (method === 0) {
          content = Buffer.from(raw);
        } else if (method === 8) {
          content = inflateRawSync(raw);
        } else {
          throw new ZipError(`zip entry ${name}: unknown method ${method}`);
        }
        if (content.length !== size || crc32(content) !== expectedCrc) {
          throw new ZipError(`zip entry ${name}: size or checksum is wrong`);
        }
        return content;
      },
    });
  }
  return entries;
}
