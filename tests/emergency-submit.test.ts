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
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(rows)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString("base64")}`;
}

describe("emergency contact submit", () => {
  it("rejects a partial secondary contact", async () => {
    const response = await fetch("http://127.0.0.1:3000/api/emergency-contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:3000",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify({
        employeeName: "Test Employee",
        primaryName: "Alex Sample",
        primaryPhone: "555-010-0100",
        primaryRelation: "Sibling",
        secondaryName: "Jordan Sample",
        secondaryPhone: "",
        secondaryRelation: "",
        signatureDataUrl: signaturePngDataUrl(),
        signedDate: "2026-12-29",
      }),
    });
    assert.equal(response.status, 400);
  });

  it("saves a signed PDF with fake data and does not list submissions publicly", async () => {
    const response = await fetch("http://127.0.0.1:3000/api/emergency-contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://127.0.0.1:3000",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify({
        employeeName: "Test Employee",
        primaryName: "Alex Sample",
        primaryPhone: "(555) 010-0100",
        primaryRelation: "Sibling",
        secondaryName: "",
        secondaryPhone: "",
        secondaryRelation: "",
        signatureDataUrl: signaturePngDataUrl(),
        signedDate: "2026-12-29",
      }),
    });
    const data = (await response.json()) as {
      filename?: string;
      pdfBase64?: string;
      error?: string;
    };
    assert.equal(response.status, 200, data.error ?? "submit failed");
    assert.ok(data.pdfBase64 && data.pdfBase64.length > 100);
    assert.equal(Buffer.from(data.pdfBase64, "base64").subarray(0, 4).toString("ascii"), "%PDF");

    const publicList = await fetch("http://127.0.0.1:3000/api/admin/emergency-contacts");
    assert.equal(publicList.status, 401);

    const ackPage = await fetch("http://127.0.0.1:3000/");
    const ackHtml = await ackPage.text();
    assert.equal(ackPage.status, 200);
    assert.match(ackHtml, /Handbook and Safety Acknowledgment/);
    assert.doesNotMatch(ackHtml, /emergency-contact/);
  });
});
