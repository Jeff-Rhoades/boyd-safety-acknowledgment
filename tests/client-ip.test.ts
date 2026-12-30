import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientIp } from "../src/lib/validate.ts";

function requestWith(headers: Record<string, string>): Request {
  return new Request("http://127.0.0.1:3000/api/done", { headers });
}

describe("clientIp", () => {
  it("uses the address the host appends, not a visitor-supplied address at the front", () => {
    const ip = clientIp(
      requestWith({
        "x-forwarded-for": "203.0.113.9, 198.51.100.20",
        "x-real-ip": "203.0.113.9",
      }),
    );
    assert.equal(ip, "198.51.100.20");
  });

  it("uses a single forwarded address when that is the only hop", () => {
    assert.equal(clientIp(requestWith({ "x-forwarded-for": "198.51.100.20" })), "198.51.100.20");
  });

  it("falls back to x-real-ip and otherwise unknown", () => {
    assert.equal(clientIp(requestWith({ "x-real-ip": "198.51.100.20" })), "198.51.100.20");
    assert.equal(clientIp(requestWith({})), "unknown");
  });
});
