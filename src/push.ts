const encoder = new TextEncoder();
const SUBJECT = "https://croute-que-croute.tartinesauvage.fr";
const RECORD_SIZE = 4096;
const JWT_S = 12 * 3600;
const JWT_REUSE_MS = 6 * 3600 * 1000;
const HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const ENDPOINT_MAX = 1024;

export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushMessage {
  title: string;
  body: string;
  tag: string;
  ttl: number;
}

export type Delivery = "ok" | "gone" | "failed";

export const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function fromB64(text: string) {
  try {
    return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

const ONE = new Uint8Array([1]);

export async function encrypt(payload: Uint8Array, uaPublic: Uint8Array, authSecret: Uint8Array, fixed?: { keys: CryptoKeyPair; salt: Uint8Array }) {
  const keys = fixed?.keys ?? ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const asPublic = new Uint8Array((await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey } as unknown as SubtleCryptoDeriveKeyAlgorithm, keys.privateKey, 256));
  const ikm = await hmac(await hmac(authSecret, shared), concat(encoder.encode("WebPush: info\0"), uaPublic, asPublic, ONE));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(encoder.encode("Content-Encoding: aes128gcm\0"), ONE))).slice(0, 16);
  const nonce = (await hmac(prk, concat(encoder.encode("Content-Encoding: nonce\0"), ONE))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(payload, new Uint8Array([2]))));
  const header = new Uint8Array(21);
  header.set(salt);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  return concat(header, asPublic, sealed);
}

export function cleanSub(value: unknown): PushSub | null {
  if (!value || typeof value !== "object") return null;
  const { endpoint, keys } = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > ENDPOINT_MAX || !keys || typeof keys !== "object") return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password || !HOSTS.some((h) => h.test(url.hostname))) return null;
  const { p256dh, auth } = keys;
  if (typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 100 || auth.length > 40) return null;
  const pub = fromB64(p256dh), secret = fromB64(auth);
  if (!pub || pub.length !== 65 || pub[0] !== 4 || !secret || secret.length !== 16) return null;
  return { endpoint, p256dh: toB64(pub), auth: toB64(secret) };
}

export const pushReady = (env: Env) => !!env.VAPID_PUBLIC && !!env.VAPID_PRIVATE;

let signer: { pub: string; key: Promise<CryptoKey> } | null = null;

function signingKey(env: Env) {
  if (!signer || signer.pub !== env.VAPID_PUBLIC) {
    const pub = fromB64(env.VAPID_PUBLIC!) ?? new Uint8Array();
    const jwk = { kty: "EC", crv: "P-256", x: toB64(pub.slice(1, 33)), y: toB64(pub.slice(33, 65)), d: env.VAPID_PRIVATE, ext: true };
    const key = crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    key.catch(() => (signer = null));
    signer = { pub: env.VAPID_PUBLIC!, key };
    return key;
  }
  return signer.key;
}

const tokens = new Map<string, { at: number; pub: string; header: string }>();

export async function vapid(env: Env, endpoint: string, now: number) {
  const aud = new URL(endpoint).origin, hit = tokens.get(aud);
  if (hit && hit.pub === env.VAPID_PUBLIC && now >= hit.at && now - hit.at < JWT_REUSE_MS) return hit.header;
  const part = (data: unknown) => toB64(encoder.encode(JSON.stringify(data)));
  const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud, exp: Math.floor(now / 1000) + JWT_S, sub: SUBJECT })}`;
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await signingKey(env), encoder.encode(unsigned)));
  const header = `vapid t=${unsigned}.${toB64(signature)}, k=${env.VAPID_PUBLIC}`;
  tokens.set(aud, { at: now, pub: env.VAPID_PUBLIC!, header });
  return header;
}

export async function deliver(env: Env, sub: PushSub, message: PushMessage, now = Date.now()): Promise<Delivery> {
  try {
    const { ttl, ...shown } = message;
    const body = await encrypt(encoder.encode(JSON.stringify(shown)), fromB64(sub.p256dh)!, fromB64(sub.auth)!);
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        authorization: await vapid(env, sub.endpoint, now),
        "content-encoding": "aes128gcm",
        "content-type": "application/octet-stream",
        ttl: String(ttl),
        urgency: "high",
        topic: message.tag,
      },
      body,
    });
    if (res.body) await res.body.cancel().catch(() => {});
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok ? "ok" : "failed";
  } catch {
    return "failed";
  }
}
