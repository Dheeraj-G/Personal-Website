# Personal website

A pixel-art cherry blossom pond, built with Vite, React and Express and deployed on Vercel.
Visitors can click the heron to leave a lily with a piece of advice.

## Structure

- `client/` — the page (React). The scene is drawn in `client/src/lib/bridge.ts` and `blossom.ts`.
- `server/` — the API: lilies (`lilies.ts`), security (`security.ts`), routes, and the local dev server.
- `api/` — the Vercel serverless entry point that wraps the server.
- `shared/` — the lily form rules, shared by the page and the server.

## Local development

```bash
npm install
npm run dev
```

The site runs at http://localhost:5000. Without `DATABASE_URL`, lilies are kept in memory and
reset when the server restarts.

## Settings

See `.env.example`. On Vercel, `DATABASE_URL` and `POND_SECRET` are required.
