import { neon } from "@neondatabase/serverless";
import { LILY_VISITOR_MAX, type LilyNote } from "../shared/lily-schema.js";

// Visitors' lilies, stored in Postgres when DATABASE_URL is set (it has to be on
// Vercel, where memory doesn't survive between requests) and in memory otherwise,
// for local development.

// Each browser may leave one lily. A shared network (a dorm, an office) may leave a
// few, so people behind the same address aren't locked out, but one person can't
// fill the pond by clearing their browser.
const PER_NETWORK = 3;
// A ceiling for the whole site, so a flood from many addresses at once can't bury
// the pond before anyone notices.
const PER_HOUR = Number(process.env.LILY_HOURLY_LIMIT) || 10;

// With LILY_REVIEW=on, new lilies stay hidden from everyone but their author until
// approved through the admin endpoints.
export const reviewing = () => /^(1|on|true|yes)$/i.test(process.env.LILY_REVIEW ?? "");

export type NewLily = { visitor: string; network: string; note: string; sprite: number; palette: number };
export type AddResult =
  | { ok: true; lily: LilyNote }
  | { ok: false; reason: "exists"; lily: LilyNote }
  | { ok: false; reason: "network" | "busy" | "full" };
export type AdminLily = LilyNote & { approved: boolean };

interface LilyStore {
  list(limit: number): Promise<LilyNote[]>;
  mine(visitor: string): Promise<LilyNote | null>;
  add(lily: NewLily): Promise<AddResult>;
  remove(id: number): Promise<boolean>;
  approve(id: number): Promise<boolean>;
  all(pendingOnly: boolean, limit: number): Promise<AdminLily[]>;
  // Whether the pond has room for another visitor's lily (pending ones count too).
  full(): Promise<boolean>;
}

type Row = { id: number; name: string; note: string; sprite: number; palette: number; created_at: string | Date; approved?: boolean };
const toNote = (r: Row): LilyNote => ({
  id: Number(r.id), name: r.name, note: r.note, sprite: r.sprite, palette: r.palette,
  createdAt: new Date(r.created_at).toISOString(),
});

class PgStore implements LilyStore {
  private sql: ReturnType<typeof neon>;
  private ready: Promise<unknown> | null = null;
  constructor(url: string) { this.sql = neon(url); }
  private init() {
    this.ready ??= (async () => {
      await this.sql`
        CREATE TABLE IF NOT EXISTS lily_notes (
          id SERIAL PRIMARY KEY,
          client_id TEXT NOT NULL UNIQUE,
          network TEXT NOT NULL,
          name TEXT NOT NULL,
          note TEXT NOT NULL,
          sprite INT NOT NULL,
          palette INT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;
      await this.sql`ALTER TABLE lily_notes ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT true`;
      await this.sql`CREATE INDEX IF NOT EXISTS lily_notes_network ON lily_notes (network)`;
      await this.sql`CREATE INDEX IF NOT EXISTS lily_notes_created ON lily_notes (created_at DESC)`;
    })();
    return this.ready;
  }
  async list(limit: number) {
    await this.init();
    const rows = await this.sql`SELECT id, name, note, sprite, palette, created_at FROM lily_notes WHERE approved ORDER BY created_at DESC LIMIT ${limit}`;
    return (rows as Row[]).map(toNote);
  }
  async mine(visitor: string) {
    await this.init();
    const rows = await this.sql`SELECT id, name, note, sprite, palette, created_at FROM lily_notes WHERE client_id = ${visitor}` as Row[];
    return rows.length ? toNote(rows[0]) : null;
  }
  async add(l: NewLily): Promise<AddResult> {
    await this.init();
    const existing = await this.mine(l.visitor);
    if (existing) return { ok: false, reason: "exists", lily: existing };
    // One statement checks both limits and inserts, so parallel requests can't
    // slip past a count taken a moment earlier.
    const rows = await this.sql`
      INSERT INTO lily_notes (client_id, network, name, note, sprite, palette, approved)
      SELECT ${l.visitor}, ${l.network}, '', ${l.note}, ${l.sprite}, ${l.palette}, ${!reviewing()}
      WHERE (SELECT count(*) FROM lily_notes WHERE network = ${l.network}) < ${PER_NETWORK}
        AND (SELECT count(*) FROM lily_notes WHERE created_at > now() - interval '1 hour') < ${PER_HOUR}
        AND (SELECT count(*) FROM lily_notes) < ${LILY_VISITOR_MAX}
      ON CONFLICT (client_id) DO NOTHING
      RETURNING id, name, note, sprite, palette, created_at` as Row[];
    if (rows.length) return { ok: true, lily: toNote(rows[0]) };
    const lily = await this.mine(l.visitor);
    if (lily) return { ok: false, reason: "exists", lily };
    if (await this.full()) return { ok: false, reason: "full" };
    const counted = await this.sql`SELECT count(*)::int AS n FROM lily_notes WHERE network = ${l.network}` as { n: number }[];
    return { ok: false, reason: counted[0].n >= PER_NETWORK ? "network" : "busy" };
  }
  async full() {
    await this.init();
    const rows = await this.sql`SELECT count(*)::int AS n FROM lily_notes` as { n: number }[];
    return rows[0].n >= LILY_VISITOR_MAX;
  }
  async approve(id: number) {
    await this.init();
    const rows = await this.sql`UPDATE lily_notes SET approved = true WHERE id = ${id} RETURNING id` as unknown[];
    return rows.length > 0;
  }
  async all(pendingOnly: boolean, limit: number) {
    await this.init();
    const rows = await this.sql`
      SELECT id, name, note, sprite, palette, created_at, approved FROM lily_notes
      WHERE approved = false OR ${!pendingOnly} ORDER BY created_at DESC LIMIT ${limit}` as Row[];
    return rows.map(r => ({ ...toNote(r), approved: !!r.approved }));
  }
  async remove(id: number) {
    await this.init();
    const rows = await this.sql`DELETE FROM lily_notes WHERE id = ${id} RETURNING id` as unknown[];
    return rows.length > 0;
  }
}

type MemRow = LilyNote & { visitor: string; network: string; approved: boolean };
const strip = ({ visitor: _v, network: _n, approved: _a, ...note }: MemRow): LilyNote => note;

class MemStore implements LilyStore {
  private rows: MemRow[] = [];
  private next = 1;
  async list(limit: number) {
    return this.rows.filter(r => r.approved).reverse().slice(0, limit).map(strip);
  }
  async mine(visitor: string) {
    const r = this.rows.find(r => r.visitor === visitor);
    return r ? strip(r) : null;
  }
  async add(l: NewLily): Promise<AddResult> {
    const existing = await this.mine(l.visitor);
    if (existing) return { ok: false, reason: "exists", lily: existing };
    if (await this.full()) return { ok: false, reason: "full" };
    if (this.rows.filter(r => r.network === l.network).length >= PER_NETWORK) return { ok: false, reason: "network" };
    const hourAgo = Date.now() - 3600_000;
    if (this.rows.filter(r => Date.parse(r.createdAt) > hourAgo).length >= PER_HOUR) return { ok: false, reason: "busy" };
    const lily: LilyNote = {
      id: this.next++, name: "", note: l.note, sprite: l.sprite, palette: l.palette,
      createdAt: new Date().toISOString(),
    };
    this.rows.push({ ...lily, visitor: l.visitor, network: l.network, approved: !reviewing() });
    return { ok: true, lily };
  }
  async full() {
    return this.rows.length >= LILY_VISITOR_MAX;
  }
  async approve(id: number) {
    const r = this.rows.find(r => r.id === id);
    if (r) r.approved = true;
    return !!r;
  }
  async all(pendingOnly: boolean, limit: number) {
    return this.rows.filter(r => !pendingOnly || !r.approved).reverse().slice(0, limit)
      .map(r => ({ ...strip(r), approved: r.approved }));
  }
  async remove(id: number) {
    const before = this.rows.length;
    this.rows = this.rows.filter(r => r.id !== id);
    return this.rows.length < before;
  }
}

let store: LilyStore | null = null;
export const lilyStore = (): LilyStore => {
  if (store) return store;
  const url = process.env.DATABASE_URL;
  // On Vercel, memory is wiped between requests, so a database is required there.
  if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is not set, so lilies can't be saved");
  store = url ? new PgStore(url) : new MemStore();
  return store;
};
