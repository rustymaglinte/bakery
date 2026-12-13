import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";

// "Manage your order" links carry a token derived from a random per-order
// nonce and a server secret: token = HMAC-SHA256(key, nonce). The database
// stores the nonce and SHA-256(token) for lookup, so a database leak alone
// doesn't expose working links, while the server can rebuild a link later.
export function createTokenService(secret) {
  const key = createHash("sha256").update(`order-links:${secret}`).digest();
  const tokenFor = (nonce) => createHmac("sha256", key).update(nonce).digest("base64url");
  return {
    issue() {
      const nonce = randomBytes(16).toString("base64url");
      const token = tokenFor(nonce);
      return { nonce, token, hash: hashToken(token) };
    },
    tokenFor,
  };
}

export const hashToken = (token) => createHash("sha256").update(token).digest("hex");

export const isWellFormedToken = (value) => /^[A-Za-z0-9_-]{43}$/.test(value);

// Short code for the counter, without look-alike characters (0/O, 1/I/L).
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newOrderNumber() {
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `MB-${code}`;
}
