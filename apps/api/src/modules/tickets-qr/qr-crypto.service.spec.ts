import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { QrCryptoService } from "./qr-crypto.service";

describe("QrCryptoService (Ed25519)", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const service = new QrCryptoService({
    activeKid: "k-test-1",
    privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
  });

  const basePayload = {
    tid: "tkt_001",
    trp: "trp_001",
    op: "STARLINE_BD",
    st: "B2",
    sg: [0, 3] as [number, number],
    jti: "jti-unique-12345678",
    iat: 1_700_000_000,
    exp: 1_700_050_000,
  };

  it("signs and verifies a compact QR token without exposing PII", () => {
    const { token, payloadHash, kid } = service.signTicket(basePayload);
    expect(token.startsWith("B360.1.")).toBe(true);
    expect(token.length).toBeLessThan(320); // stays compact for fast QR scan
    expect(payloadHash).toHaveLength(64);
    expect(kid).toBe("k-test-1");

    const result = service.verifyTicket(token, 1_700_010_000);
    expect(result.valid).toBe(true);
    expect(result.payload?.st).toBe("B2");
  });

  it("rejects tampered payload bytes", () => {
    const { token } = service.signTicket(basePayload);
    const parts = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ ...basePayload, v: 1, kid: "k-test-1", st: "A1" }),
      "utf8",
    ).toString("base64url");
    const tampered = `${parts[0]}.${parts[1]}.${tamperedPayload}.${parts[3]}`;

    expect(service.verifyTicket(tampered, 1_700_010_000)).toEqual({
      valid: false,
      reason: "INVALID_SIGNATURE",
    });
  });

  it("rejects expired QR tokens", () => {
    const { token } = service.signTicket(basePayload);
    const result = service.verifyTicket(token, 1_700_060_000);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("EXPIRED");
  });
});
