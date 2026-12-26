import {
  createHash,
  createHmac,
  timingSafeEqual,
  randomBytes,
} from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest();
export const same = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  timingSafeEqual(digest(a), digest(b));

export function createAuth(secret, password) {
  if (typeof password !== "string" || password.length < 12)
    throw new Error("Set OWNER_PASSWORD (at least 12 characters)");
  if (typeof secret !== "string" || secret.length < 32)
    throw new Error("Set SESSION_SECRET (at least 32 characters)");
  const sign = (payload) =>
    createHmac("sha256", secret).update(payload).digest("base64url");
  function issue() {
    const payload = Buffer.from(
      JSON.stringify({
        exp: Date.now() + 8 * 60 * 60 * 1000,
        nonce: randomBytes(16).toString("hex"),
      }),
    ).toString("base64url");
    return payload + "." + sign(payload);
  }
  function valid(token) {
    if (!token || token.length > 512) return false;
    const [payload, signature, extra] = token.split(".");
    if (extra !== undefined || !payload || !same(signature, sign(payload)))
      return false;
    try {
      return JSON.parse(Buffer.from(payload, "base64url")).exp > Date.now();
    } catch {
      return false;
    }
  }
  // This is a single-owner service: a modest global login rate limit is sufficient.
  let attempts = [];
  return {
    login(value) {
      const now = Date.now();
      attempts = attempts.filter((time) => now - time < 60000);
      if (attempts.length >= 10)
        return {
          status: 429,
          error: "Too many attempts. Try again in a minute.",
        };
      attempts.push(now);
      if (!same(value, password))
        return { status: 401, error: "Incorrect password" };
      return { status: 200, token: issue() };
    },
    valid,
  };
}
