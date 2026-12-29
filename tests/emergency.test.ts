import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { cleanPhone, validateEmergencyContact } from "../src/lib/emergency.ts";
import { buildEmergencyContactPdf } from "../src/lib/emergency-pdf.ts";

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

function signaturePng(): Buffer {
  const width = 32;
  const height = 32;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rows = Buffer.alloc((width * 3 + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(rows)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function signatureDataUrl(): string {
  return `data:image/png;base64,${signaturePng().toString("base64")}`;
}

const validBody = {
  employeeName: "Test Employee",
  primaryName: "Alex Sample",
  primaryPhone: "(555) 010-0100",
  primaryRelation: "Sibling",
  secondaryName: "",
  secondaryPhone: "",
  secondaryRelation: "",
  signatureDataUrl: signatureDataUrl(),
  signedDate: "2026-12-29",
};

describe("emergency contact validation", () => {
  it("accepts common phone number formats", () => {
    assert.equal(cleanPhone("(555) 010-0100"), "(555) 010-0100");
    assert.equal(cleanPhone("555-010-0100"), "555-010-0100");
    assert.equal(cleanPhone("555.010.0100"), "555.010.0100");
    assert.equal(cleanPhone("+1 555 010 0100"), "+1 555 010 0100");
    assert.equal(cleanPhone("5550100100"), "5550100100");
    assert.equal(cleanPhone("not-a-phone"), null);
  });

  it("requires primary contact fields and allows a blank secondary contact", () => {
    const parsed = validateEmergencyContact(validBody);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.value.secondaryName, null);
    }
  });

  it("requires every secondary field when any one is filled in", () => {
    const parsed = validateEmergencyContact({
      ...validBody,
      secondaryName: "Jordan Sample",
    });
    assert.equal(parsed.ok, false);
  });
});

describe("emergency contact PDF", () => {
  it("builds a one-page PDF with fake test data", async () => {
    const pdfBytes = await buildEmergencyContactPdf({
      employeeName: "Test Employee",
      primaryName: "Alex Sample",
      primaryPhone: "(555) 010-0100",
      primaryRelation: "Sibling",
      secondaryName: "Jordan Sample",
      secondaryPhone: "555-010-0199",
      secondaryRelation: "Friend",
      signedDate: "2026-12-29",
      signaturePng: signaturePng(),
    });
    assert.equal(Buffer.from(pdfBytes).subarray(0, 4).toString("ascii"), "%PDF");
    const pdf = await PDFDocument.load(pdfBytes);
    assert.equal(pdf.getPageCount(), 1);
    assert.match(pdf.getTitle() ?? "", /Emergency Contact Info/);
  });
});
