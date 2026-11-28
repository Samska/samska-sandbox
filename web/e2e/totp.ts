import { createHmac } from "node:crypto";

// Authenticator-app codes (RFC 6238, HMAC-SHA1, 6 digits, 30 second steps) for the end-to-end test.
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(text: string): Buffer {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const character of text.replace(/\s/g, "")) {
    buffer = (buffer << 5) | alphabet.indexOf(character);
    bits += 5;

    if (bits >= 8) {
      bytes.push((buffer >> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

export function currentStep(): number {
  return Math.floor(Date.now() / 30_000);
}

export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac("sha1", decodeBase32(secret)).update(counter).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const binary =
    ((hash[offset] & 0x7f) << 24) |
    (hash[offset + 1] << 16) |
    (hash[offset + 2] << 8) |
    hash[offset + 3];

  return String(binary % 1_000_000).padStart(6, "0");
}
