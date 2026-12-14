import type { Express, Request } from "express";
import { lilyFormSchema } from "../shared/lily-schema.js";
import { lilyStore, reviewing } from "./lilies.js";
import {
  apiHeaders, checkFormToken, clientIp, formToken, networkOf, rateLimit, safeEqual,
  sameOrigin, turnstileEnabled, verifyTurnstile, visitorId,
} from "./security.js";
import { createServer, type Server } from "http";

export async function registerRoutes(app: Express): Promise<Server | null> {
  // Every API response gets strict headers, and anything that changes data must be
  // JSON from this site's own pages.
  app.disable("x-powered-by");
  app.use("/api", apiHeaders, sameOrigin);

  // ---- Lilies left in the pond by visitors ----
  // Who a visitor is comes from a signed, HttpOnly cookie the server issues (see
  // security.ts), so it survives refreshes and can't be made up or edited by hand.

  // Everyone's lilies, newest first, plus this visitor's own lily if they have one.
  app.get("/api/lilies", rateLimit("lily-read", 120, 60 * 1000), async (req, res) => {
    try {
      const visitor = visitorId(req, res, true)!;
      const store = lilyStore();
      const [lilies, mine, full] = await Promise.all([store.list(300), store.mine(visitor), store.full()]);
      return res.json({ success: true, lilies, mine, full });
    } catch (error) {
      console.error("Lily list error:", error);
      return res.status(500).json({ success: false, error: "Couldn't load the pond" });
    }
  });

  // Opening the form: a short-lived token tied to this visitor, and the bot-check
  // key if one is configured.
  app.get("/api/lilies/form", rateLimit("lily-form", 30, 10 * 60 * 1000), (req, res) => {
    const visitor = visitorId(req, res, true)!;
    return res.json({
      success: true,
      formToken: formToken(visitor),
      turnstileSiteKey: turnstileEnabled() ? process.env.TURNSTILE_SITE_KEY || null : null,
      reviewed: reviewing(),
    });
  });

  app.post("/api/lilies", rateLimit("lily-add", 8, 10 * 60 * 1000), async (req, res) => {
    const visitor = visitorId(req, res, false);
    if (!visitor) return res.status(400).json({ success: false, error: "Please reload the page and try again." });

    const parsed = lilyFormSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.issues[0]?.message || "Invalid lily" });
    }
    const form = parsed.data;
    // Filled-in hidden field: a bot. Answer as if it worked and keep nothing.
    if (form.website) return res.status(201).json({ success: true, lily: null });
    const tokenError = checkFormToken(visitor, form.formToken);
    if (tokenError) return res.status(400).json({ success: false, error: tokenError });
    if (!(await verifyTurnstile(form.turnstile, clientIp(req)))) {
      return res.status(400).json({ success: false, error: "Please complete the check and try again." });
    }

    try {
      const result = await lilyStore().add({
        visitor, network: networkOf(req), note: form.note, sprite: form.sprite, palette: form.palette,
      });
      if (result.ok) return res.status(201).json({ success: true, lily: result.lily, reviewed: reviewing() });
      if (result.reason === "exists") {
        return res.status(409).json({ success: false, error: "You've already left a lily in the pond.", lily: result.lily });
      }
      if (result.reason === "full") {
        return res.status(403).json({ success: false, error: "The pond is full, so no more lilies can be added." });
      }
      if (result.reason === "busy") {
        return res.status(503).json({ success: false, error: "The pond is busy right now. Please try again later." });
      }
      return res.status(429).json({ success: false, error: "Too many lilies have come from your network already." });
    } catch (error) {
      console.error("Lily add error:", error);
      return res.status(500).json({ success: false, error: "Couldn't save your lily" });
    }
  });

  // ---- Moderation ----
  // Requires LILY_ADMIN_TOKEN (at least 32 characters), sent as
  // "Authorization: Bearer <token>". Attempts are rate limited.
  const isAdmin = (req: Request) => {
    const token = process.env.LILY_ADMIN_TOKEN;
    const sent = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    return !!token && token.length >= 32 && !!sent && safeEqual(sent, token);
  };
  const admin = rateLimit("admin", 20, 15 * 60 * 1000);
  const lilyId = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : null);

  app.get("/api/admin/lilies", admin, async (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ success: false, error: "Not allowed" });
    try {
      const lilies = await lilyStore().all(req.query.status === "pending", 500);
      return res.json({ success: true, lilies });
    } catch (error) {
      console.error("Lily admin list error:", error);
      return res.status(500).json({ success: false, error: "Couldn't load lilies" });
    }
  });

  app.post("/api/admin/lilies/:id/approve", admin, async (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ success: false, error: "Not allowed" });
    const id = lilyId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, error: "Bad id" });
    try {
      const ok = await lilyStore().approve(id);
      return res.status(ok ? 200 : 404).json({ success: ok });
    } catch (error) {
      console.error("Lily approve error:", error);
      return res.status(500).json({ success: false, error: "Couldn't approve the lily" });
    }
  });

  app.delete("/api/admin/lilies/:id", admin, async (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ success: false, error: "Not allowed" });
    const id = lilyId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, error: "Bad id" });
    try {
      const ok = await lilyStore().remove(id);
      return res.status(ok ? 200 : 404).json({ success: ok });
    } catch (error) {
      console.error("Lily remove error:", error);
      return res.status(500).json({ success: false, error: "Couldn't remove the lily" });
    }
  });

  // Anything else under /api is a plain 404, not the page.
  app.all("/api/*", (_req, res) => res.status(404).json({ success: false, error: "Not found" }));

  // Only create HTTP server if not in Vercel serverless environment
  if (process.env.VERCEL) {
    return null;
  }

  const httpServer = createServer(app);
  return httpServer;
}
