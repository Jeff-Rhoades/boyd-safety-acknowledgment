import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deflateSync } from "node:zlib";

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([length, typeBuf, data, crc]);
}

function signaturePngDataUrl(): string {
  const width = 32;
  const height = 32;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    rows[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const i = row + 1 + x * 3;
      rows[i] = 20;
      rows[i + 1] = 20;
      rows[i + 2] = 20;
    }
  }
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(rows)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString("base64")}`;
}

describe("submit fallback", () => {
  it("saves the signed PDF and returns confirmation data when automatic email is unavailable", async () => {
    const response = await fetch("http://127.0.0.1:3000/api/submit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:3000",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify({
        employeeName: "Test Employee",
        startDate: "2027-01-15",
        ackManual: true,
        ackSafety: true,
        ackOrientation: true,
        signatureDataUrl: signaturePngDataUrl(),
        typedName: "Test Employee",
        signedDate: "2026-12-29",
      }),
    });

    const data = (await response.json()) as {
      filename?: string;
      emailed?: boolean;
      pdfBase64?: string;
      error?: string;
    };

    assert.equal(response.status, 200, data.error ?? "submit failed");
    assert.equal(data.emailed, false);
    assert.ok(data.filename);
    assert.ok(data.pdfBase64 && data.pdfBase64.length > 100);
    const pdf = Buffer.from(data.pdfBase64, "base64");
    assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  });
});
