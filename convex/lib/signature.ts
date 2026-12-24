// HMAC-SHA256 over "<timestamp>.<scope>.<body>", hex encoded.
// `scope` is the path for calls into Convex, so a signature for one endpoint is useless on another.
const encoder = new TextEncoder();
const MAX_AGE_SECONDS = 300;

const importKey = (secret: string, usage: "sign" | "verify") =>
  crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );

export async function sign(
  secret: string,
  timestamp: string,
  scope: string,
  body: string,
) {
  const mac = await crypto.subtle.sign(
    "HMAC",
    await importKey(secret, "sign"),
    encoder.encode(`${timestamp}.${scope}.${body}`),
  );
  return [...new Uint8Array(mac)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verify(
  secret: string,
  {
    timestamp,
    signature,
    scope,
    body,
    now,
  }: {
    timestamp: string | null;
    signature: string | null;
    scope: string;
    body: string;
    now: number;
  },
) {
  if (
    !timestamp ||
    !signature ||
    !/^\d+$/.test(timestamp) ||
    !/^[0-9a-f]{64}$/.test(signature)
  )
    return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) return false;
  const bytes = Uint8Array.from(signature.match(/../g)!, (h) =>
    parseInt(h, 16),
  );
  // subtle.verify compares in constant time.
  return await crypto.subtle.verify(
    "HMAC",
    await importKey(secret, "verify"),
    bytes,
    encoder.encode(`${timestamp}.${scope}.${body}`),
  );
}
