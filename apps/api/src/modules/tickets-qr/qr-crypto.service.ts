import { Injectable } from "@nestjs/common";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";
import { QrTicketPayloadSchema, type QrTicketPayload } from "@bus360/contracts";

export interface QrVerificationOutcome {
  valid: boolean;
  payload?: QrTicketPayload;
  reason?: "MALFORMED" | "UNSUPPORTED_VERSION" | "UNKNOWN_KID" | "INVALID_SIGNATURE" | "EXPIRED";
}

/**
 * Compact Ed25519 QR token signer & verifier.
 * Format: B360.1.<base64url(payloadJson)>.<base64url(signature)>
 * Supports key rotation via `kid` lookup map for zero-downtime offline Checker PWAs.
 */
@Injectable()
export class QrCryptoService {
  private readonly activeKid: string;
  private readonly privateKey: KeyObject;
  private readonly publicKeys = new Map<string, KeyObject>();

  constructor(keys?: { activeKid: string; privateKeyPem: string; publicKeyPem: string }) {
    if (keys) {
      this.activeKid = keys.activeKid;
      this.privateKey = createPrivateKeySafe(keys.privateKeyPem);
      this.publicKeys.set(keys.activeKid, createPublicKeySafe(keys.publicKeyPem));
    } else if (process.env.QR_PRIVATE_KEY_PEM && process.env.QR_PUBLIC_KEY_PEM) {
      this.activeKid = process.env.QR_SIGNING_KID ?? "k1";
      this.privateKey = createPrivateKeySafe(process.env.QR_PRIVATE_KEY_PEM);
      this.publicKeys.set(this.activeKid, createPublicKeySafe(process.env.QR_PUBLIC_KEY_PEM));
    } else if (process.env.NODE_ENV === "production") {
      throw new Error("QR_PRIVATE_KEY_PEM and QR_PUBLIC_KEY_PEM must be set in production");
    } else {
      // Ephemeral development-only keypair (never used in production)
      const generated = generateKeyPairSync("ed25519");
      this.activeKid = process.env.QR_SIGNING_KID ?? "k1-dev";
      this.privateKey = generated.privateKey;
      this.publicKeys.set(this.activeKid, generated.publicKey);
    }
  }

  getPublicKeyPem(kid = this.activeKid): string | null {
    const key = this.publicKeys.get(kid);
    if (!key) return null;
    return key.export({ type: "spki", format: "pem" }).toString();
  }

  signTicket(payload: Omit<QrTicketPayload, "v" | "kid">): {
    token: string;
    payloadHash: string;
    kid: string;
  } {
    const fullPayload: QrTicketPayload = QrTicketPayloadSchema.parse({
      ...payload,
      v: 1,
      kid: this.activeKid,
    });
    const encodedPayload = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
    const signingInput = Buffer.from(`B360.1.${encodedPayload}`, "utf8");
    const signature = sign(null, signingInput, this.privateKey).toString("base64url");
    const token = `B360.1.${encodedPayload}.${signature}`;
    const payloadHash = createHash("sha256").update(token).digest("hex");

    return { token, payloadHash, kid: this.activeKid };
  }

  verifyTicket(token: string, nowEpochSec = Math.floor(Date.now() / 1000)): QrVerificationOutcome {
    const parts = token.split(".");
    if (parts.length !== 4 || parts[0] !== "B360") {
      return { valid: false, reason: "MALFORMED" };
    }
    const [, version, encodedPayload, encodedSig] = parts;
    if (version !== "1" || !encodedPayload || !encodedSig) {
      return { valid: false, reason: "UNSUPPORTED_VERSION" };
    }

    let parsedPayload: QrTicketPayload;
    try {
      const json = Buffer.from(encodedPayload, "base64url").toString("utf8");
      parsedPayload = QrTicketPayloadSchema.parse(JSON.parse(json));
    } catch {
      return { valid: false, reason: "MALFORMED" };
    }

    const publicKey = this.publicKeys.get(parsedPayload.kid);
    if (!publicKey) {
      return { valid: false, reason: "UNKNOWN_KID" };
    }

    const signingInput = Buffer.from(`B360.1.${encodedPayload}`, "utf8");
    const signature = Buffer.from(encodedSig, "base64url");
    const signatureValid = verify(null, signingInput, publicKey, signature);
    if (!signatureValid) {
      return { valid: false, reason: "INVALID_SIGNATURE" };
    }

    if (parsedPayload.exp < nowEpochSec) {
      return { valid: false, payload: parsedPayload, reason: "EXPIRED" };
    }

    return { valid: true, payload: parsedPayload };
  }
}

function createPrivateKeySafe(pem: string): KeyObject {
  return createPrivateKey(pem.replace(/\\n/g, "\n"));
}

function createPublicKeySafe(pem: string): KeyObject {
  return createPublicKey(pem.replace(/\\n/g, "\n"));
}
