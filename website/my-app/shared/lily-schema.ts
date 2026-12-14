import { z } from "zod";

// The question every visitor answers when they leave a lily in the pond.
export const LILY_PROMPT = "Give the most impactful piece of advice you have received";

export const LILY_SPRITE_COUNT = 4;
export const LILY_PALETTE_COUNT = 5;
export const LILY_NOTE_MAX = 280;
// The pond holds at most this many lilies, counting the 5 it starts with. Once it's
// full, nobody else can add one.
export const LILY_POND_MAX = 20;
export const LILY_DEFAULT_COUNT = 5;
export const LILY_VISITOR_MAX = LILY_POND_MAX - LILY_DEFAULT_COUNT;

// Strip control characters, invisible and text-direction characters (which can
// disguise what a note says), and collapse runs of blank lines.
const clean = (s: string) => s
  .normalize("NFC")
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
  .replace(/[ \t]{3,}/g, "  ")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

// Links, email addresses and phone numbers aren't allowed: the pond is for advice,
// not for advertising or for sharing anyone's contact details.
const LINKISH = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|ru|xyz|app|dev|info|biz|ly|gg|me|tk)\b)/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const PHONE = /(\+?\d[\s().-]?){9,}/;

// What the browser sends. Who the visitor is comes from a signed cookie the server
// set, never from the request body.
export const lilyFormSchema = z.object({
  note: z.string().max(LILY_NOTE_MAX * 2).transform(clean)
    .pipe(z.string()
      .min(4, "Share a little more advice")
      .max(LILY_NOTE_MAX, `Keep it under ${LILY_NOTE_MAX} characters`)
      .refine(s => !LINKISH.test(s), "Links aren't allowed")
      .refine(s => !EMAIL.test(s) && !PHONE.test(s), "Please leave out contact details")),
  sprite: z.number().int().min(0).max(LILY_SPRITE_COUNT - 1),
  palette: z.number().int().min(0).max(LILY_PALETTE_COUNT - 1),
  formToken: z.string().max(200),
  // Hidden from people; bots that fill in every field give themselves away.
  website: z.string().max(200).optional(),
  turnstile: z.string().max(2048).optional(),
}).strict();

export type LilyForm = z.infer<typeof lilyFormSchema>;

// What the pond shows: never the visitor's id or network.
export type LilyNote = {
  id: number;
  name: string;
  note: string;
  sprite: number;
  palette: number;
  createdAt: string;
};
