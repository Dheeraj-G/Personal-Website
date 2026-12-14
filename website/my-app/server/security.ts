import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import type { NextFunction, Request, Response } from "express";

// Shared protections for the API: who a visitor is, where a request comes from,
// how often it may be made, and what the responses allow the browser to do.

const IS_PROD = !!process.env.VERCEL || process.env.NODE_ENV === "production";

// One secret signs visitor cookies and form tokens and salts network hashes. It must
// be set in production; without it anyone could forge an identity.
let devSecret: string | null = null;
export const serverSecret = () => {
  const s = process.env.POND_SECRET;
  if (s && s.length >= 32) return s;
  if (IS_PROD) throw new Error("POND_SECRET must be set (32+ characters)");
  devSecret ??= randomUUID() + randomUUID();
  return devSecret;
};

const hmac = (value: string) => createHmac("sha256", serverSecret()).update(value).digest("base64url");

export const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// ---- The visitor's address ----
// Only Vercel's own headers are trusted, and only on Vercel (they're set by its edge
// and can't be supplied by the client). Locally the socket address is used. IPv6
// visitors are grouped by their /64, since one connection usually owns a whole /64
// and could otherwise rotate addresses freely.
export const clientIp = (req: Request) => {
  let ip = "";
  if (process.env.VERCEL) {
    const h = req.headers["x-real-ip"] ?? req.headers["x-vercel-forwarded-for"];
    ip = (Array.isArray(h) ? h[0] : h ?? "").split(",")[0].trim();
  }
  ip ||= req.socket.remoteAddress || "unknown";
  ip = ip.replace(/^::ffff:/, "");
  if (ip.includes(":")) ip = ip.split(":").slice(0, 4).join(":") + "::/64";
  return ip;
};
// Stored only as a keyed one-way hash, never the address itself.
export const networkOf = (req: Request) => hmac(`net:${clientIp(req)}`);

// ---- Who the visitor is ----
// The server issues each browser a random id in a signed cookie that page scripts
// can't read or change (HttpOnly), that's only sent to this site (SameSite=Strict),
// and only over HTTPS in production (Secure). A forged or edited cookie fails the
// signature check. Refreshing keeps the same cookie.
const COOKIE = "pond_visitor";
const COOKIE_AGE = 60 * 60 * 24 * 400; // the longest browsers allow (400 days)

const readCookie = (req: Request, name: string) => {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
};

export const visitorId = (req: Request, res: Response, issue: boolean): string | null => {
  const raw = readCookie(req, COOKIE);
  if (raw) {
    const [id, sig] = raw.split(".");
    if (id && sig && /^[0-9a-f-]{36}$/.test(id) && safeEqual(sig, hmac(`visitor:${id}`))) return id;
  }
  if (!issue) return null;
  const id = randomUUID();
  res.append("Set-Cookie", [
    `${COOKIE}=${encodeURIComponent(`${id}.${hmac(`visitor:${id}`)}`)}`,
    "Path=/api", `Max-Age=${COOKIE_AGE}`, "HttpOnly", "SameSite=Strict", IS_PROD ? "Secure" : "",
  ].filter(Boolean).join("; "));
  return id;
};

// ---- Form tokens ----
// A short-lived token, tied to the visitor, handed out when the form opens. A
// submission must carry one that is at least a few seconds old (people take time to
// write; scripts don't) and not stale.
const TOKEN_MIN_MS = 3000, TOKEN_MAX_MS = 2 * 60 * 60 * 1000;
export const formToken = (visitor: string) => {
  const t = Date.now().toString(36);
  return `${t}.${hmac(`form:${visitor}:${t}`)}`;
};
export const checkFormToken = (visitor: string, token: unknown): string | null => {
  if (typeof token !== "string") return "Please reopen the form and try again.";
  const [t, sig] = token.split(".");
  if (!t || !sig || !safeEqual(sig, hmac(`form:${visitor}:${t}`))) return "Please reopen the form and try again.";
  const age = Date.now() - parseInt(t, 36);
  if (!(age >= 0) || age > TOKEN_MAX_MS) return "This form expired. Please reopen it and try again.";
  if (age < TOKEN_MIN_MS) return "That was quick! Please take a moment and try again.";
  return null;
};

// ---- Bot check (Cloudflare Turnstile) ----
// Optional: when TURNSTILE_SECRET_KEY is set, every submission must carry a token
// Cloudflare has verified as coming from a person.
export const turnstileEnabled = () => !!process.env.TURNSTILE_SECRET_KEY;
export const verifyTurnstile = async (token: unknown, ip: string): Promise<boolean> => {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const data = await r.json() as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
};

// ---- Same-site requests only ----
// Anything that changes data must be JSON sent from this site's own pages, which
// stops other sites from submitting forms on a visitor's behalf (CSRF).
export const sameOrigin = (req: Request, res: Response, next: NextFunction) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  // Admin calls authenticate with a bearer token, which browsers never attach on
  // their own, so another site can't forge them; they come from a terminal.
  if (req.path.startsWith("/admin/")) return next();
  if (!req.is("application/json")) return res.status(415).json({ success: false, error: "Unsupported content type" });
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] && process.env.VERCEL ? String(req.headers["x-forwarded-host"]) : req.headers.host;
  let ok = false;
  try { ok = !!origin && !!host && new URL(origin).host === host; } catch { ok = false; }
  if (!ok) return res.status(403).json({ success: false, error: "Cross-site request blocked" });
  next();
};

// ---- Rate limits ----
// A sliding window per network, per action. Serverless instances each keep their
// own window, so this slows bursts; the database cap is the hard limit.
const windows = new Map<string, number[]>();
export const rateLimit = (name: string, max: number, windowMs: number) =>
  (req: Request, res: Response, next: NextFunction) => {
    const key = `${name}:${networkOf(req)}`, now = Date.now();
    const hits = (windows.get(key) ?? []).filter(t => now - t < windowMs);
    if (hits.length >= max) {
      res.set("Retry-After", String(Math.ceil((windowMs - (now - hits[0])) / 1000)));
      return res.status(429).json({ success: false, error: "Too many requests. Please try again later." });
    }
    hits.push(now);
    windows.set(key, hits);
    if (windows.size > 5000) for (const [k, v] of Array.from(windows)) if (now - v[v.length - 1] > windowMs) windows.delete(k);
    next();
  };

// ---- Response headers for the API ----
export const apiHeaders = (_req: Request, res: Response, next: NextFunction) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  });
  res.removeHeader("X-Powered-By");
  next();
};

// Errors never reveal internal details to the browser.
export const safeErrors = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = Number(err?.status || err?.statusCode) || 500;
  if (status >= 500) console.error("API error:", err);
  const message = status === 413 ? "Request too large" : status < 500 ? "Bad request" : "Something went wrong";
  if (!res.headersSent) res.status(status).json({ success: false, error: message });
};
