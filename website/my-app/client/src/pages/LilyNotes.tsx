import { useEffect, useRef, useState, type FormEvent } from 'react';
import { drawLilyPreview, LILY_PALETTES, LILY_SPRITES, type LilyNote, type PondHover } from '@/lib/bridge';
import { LILY_NOTE_MAX, LILY_PROMPT } from '@shared/lily-schema';

// Cloudflare Turnstile, loaded only when the server has a bot-check key configured.
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
  }
}
let turnstileScript: Promise<void> | null = null;
const loadTurnstile = () => turnstileScript ??= new Promise<void>((resolve, reject) => {
  const el = document.createElement('script');
  el.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  el.async = true;
  el.onload = () => resolve();
  el.onerror = () => { turnstileScript = null; reject(new Error('Bot check failed to load')); };
  document.head.appendChild(el);
});

const FLOWER_NAMES = ['Open', 'Star', 'Bud', 'Cup'];
const COLOR_NAMES = ['White', 'Blush', 'Rose', 'Butter', 'Lilac'];
const rgb = ([r, g, b]: number[]) => `rgb(${r}, ${g}, ${b})`;

function Preview({ sprite, palette, cell }: { sprite: number; palette: number; cell?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) drawLilyPreview(ref.current, sprite, palette, cell); }, [sprite, palette, cell]);
  return <canvas ref={ref} aria-hidden="true" />;
}

// The note shown beside the pointer when it rests on a visitor's lily (or the heron).
export function LilyTip({ hover, x, y, ownLily }: { hover: PondHover; x: number; y: number; ownLily?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x + 16, top: y + 16 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    // Keep it on screen: flip to the other side of the pointer near the edges.
    const left = x + 16 + w > innerWidth - 8 ? Math.max(8, x - 16 - w) : x + 16;
    const top = y + 16 + h > innerHeight - 8 ? Math.max(8, y - 16 - h) : y + 16;
    setPos({ left, top });
  }, [x, y, hover]);
  return (
    <div ref={ref} className="lily-tip" role="tooltip" style={pos}>
      {hover.kind === 'heron' ? (
        <p className="lily-tip-hint">{ownLily ? 'See the lily you left' : 'Leave a lily with a piece of advice'}</p>
      ) : (
        <>
          <p className="lily-tip-note">{hover.note.note}</p>
          {hover.note.name && <p className="lily-tip-name">{hover.note.name}</p>}
        </>
      )}
    </div>
  );
}

type Props = { mine: LilyNote | null; onClose: () => void; onPlanted: (lily: LilyNote) => void };

// Leaving a lily: answer the prompt, pick a flower and a color, sign it (or not).
export function LilyDialog({ mine, onClose, onPlanted }: Props) {
  const [note, setNote] = useState('');
  const [sprite, setSprite] = useState(() => Math.floor(Math.random() * LILY_SPRITES.length));
  const [palette, setPalette] = useState(() => Math.floor(Math.random() * LILY_PALETTES.length));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<{ token: string; siteKey: string | null; reviewed: boolean } | null>(null);
  const [check, setCheck] = useState('');
  const [trap, setTrap] = useState('');
  const checkBox = useRef<HTMLDivElement>(null);
  const checkId = useRef<string | null>(null);
  const firstField = useRef<HTMLTextAreaElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    (mine ? closeButton.current : firstField.current)?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [mine, onClose]);

  // Opening the form asks the server for a short-lived token tied to this visitor.
  const loadForm = () => fetch('/api/lilies/form', { credentials: 'same-origin' })
    .then(r => r.json())
    .then(d => {
      if (!d.formToken) throw new Error();
      setForm({ token: d.formToken, siteKey: d.turnstileSiteKey ?? null, reviewed: !!d.reviewed });
    })
    .catch(() => setError("Couldn't reach the pond. Please try again later."));
  useEffect(() => { if (!mine) loadForm(); }, [mine]);

  useEffect(() => {
    const siteKey = form?.siteKey;
    if (!siteKey || !checkBox.current || checkId.current) return;
    let gone = false;
    loadTurnstile().then(() => {
      if (gone || !checkBox.current || !window.turnstile) return;
      checkId.current = window.turnstile.render(checkBox.current, {
        sitekey: siteKey, theme: 'dark', action: 'lily',
        callback: (t: string) => setCheck(t),
        'expired-callback': () => setCheck(''),
        'error-callback': () => setCheck(''),
      });
    }).catch(() => setError("The bot check couldn't load. Please try again later."));
    return () => {
      gone = true;
      if (checkId.current) { window.turnstile?.remove(checkId.current); checkId.current = null; }
    };
  }, [form?.siteKey]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending || !form) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/lilies', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note, sprite, palette, formToken: form.token,
          ...(trap ? { website: trap } : {}),
          ...(form.siteKey ? { turnstile: check } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      // A used bot check can't be reused; a failed attempt needs a fresh one.
      if (!res.ok && checkId.current) { window.turnstile?.reset(checkId.current); setCheck(''); }
      if (res.ok && data.lily) { onPlanted(data.lily); onClose(); return; }
      // Already left one (from another tab, say): show it instead.
      if (res.status === 409 && data.lily) { onPlanted(data.lily); return; }
      setError(data.error || 'Something went wrong. Please try again.');
    } catch {
      setError("Couldn't reach the pond. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="lily-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lily-dialog" role="dialog" aria-modal="true" aria-labelledby="lily-title">
        <button ref={closeButton} type="button" className="lily-close" onClick={onClose} aria-label="Close">×</button>
        {mine ? (
          <>
            <h2 id="lily-title">Your lily is on the pond</h2>
            <div className="lily-preview"><Preview sprite={mine.sprite} palette={mine.palette} cell={10} /></div>
            <p className="lily-prompt">{LILY_PROMPT}</p>
            <blockquote className="lily-mine">{mine.note}</blockquote>
            <p className="lily-fine">Each visitor can leave one lily. Thanks for leaving yours.</p>
          </>
        ) : (
          <form onSubmit={submit}>
            <h2 id="lily-title">Leave a lily</h2>
            <p className="lily-fine">
              Your lily will drift on the pond for everyone who visits, and anyone who hovers over it
              will see your answer. You can leave one.
              {form?.reviewed && ' Lilies are reviewed before other visitors can see them.'}
            </p>
            <label className="lily-field">
              <span className="lily-prompt">{LILY_PROMPT}</span>
              <textarea
                ref={firstField}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={LILY_NOTE_MAX}
                rows={4}
                required
              />
              <span className="lily-count">{note.length}/{LILY_NOTE_MAX}</span>
            </label>

            <div className="lily-pickers">
              <div className="lily-preview"><Preview sprite={sprite} palette={palette} cell={10} /></div>
              <div>
                <fieldset className="lily-choice">
                  <legend>Flower</legend>
                  {LILY_SPRITES.map((_, i) => (
                    <button key={i} type="button" aria-pressed={sprite === i} aria-label={FLOWER_NAMES[i]} title={FLOWER_NAMES[i]} onClick={() => setSprite(i)}>
                      <Preview sprite={i} palette={palette} cell={4} />
                    </button>
                  ))}
                </fieldset>
                <fieldset className="lily-choice lily-colors">
                  <legend>Color</legend>
                  {LILY_PALETTES.map((p, i) => (
                    <button key={i} type="button" aria-pressed={palette === i} aria-label={COLOR_NAMES[i]} title={COLOR_NAMES[i]}
                      style={{ background: `linear-gradient(135deg, ${rgb(p.H)}, ${rgb(p.P)})` }} onClick={() => setPalette(i)} />
                  ))}
                </fieldset>
              </div>
            </div>

            {/* Hidden from people and screen readers; only bots fill it in. */}
            <div className="lily-trap" aria-hidden="true">
              <label>Website<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label>
            </div>
            {form?.siteKey && <div ref={checkBox} className="lily-check" />}

            {error && <p className="lily-error" role="alert">{error}</p>}
            <button type="submit" className="lily-submit"
              disabled={sending || !form || note.trim().length < 4 || (!!form.siteKey && !check)}>
              {sending ? 'Setting it on the water…' : 'Set it on the water'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
