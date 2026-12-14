import { useEffect, useRef, useState } from 'react';

// Background music for the pond, on loop. Put the track at client/public/music/background.m4a.
// Browsers don't let a page play sound until the visitor interacts with it, so the
// music starts on their first click, tap or key press (or right away, if the browser
// allows it). The button in the corner turns it off and on, and the choice is remembered.
const SRC = '/music/background.m4a';
const MUTED_KEY = 'pond-muted';
const VOLUME = 0.35;

const savedMuted = () => {
  try { return localStorage.getItem(MUTED_KEY) === '1'; } catch { return false; }
};

export function BackgroundMusic() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [available, setAvailable] = useState(true);
  const [muted, setMuted] = useState(savedMuted);
  const [playing, setPlaying] = useState(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    const a = new Audio(SRC);
    a.loop = true;
    a.volume = VOLUME;
    a.preload = 'auto';
    audio.current = a;

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    // No track uploaded (or it can't be played): hide the button.
    const onError = () => setAvailable(false);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('error', onError);

    const start = () => { if (!mutedRef.current && a.paused) a.play().catch(() => {}); };
    // Try straight away; if the browser says no, wait for the first interaction.
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    const onFirst = () => { start(); events.forEach(e => removeEventListener(e, onFirst, true)); };
    if (!mutedRef.current) {
      a.play().catch(() => events.forEach(e => addEventListener(e, onFirst, true)));
    }

    // Quiet while the tab is in the background; pick up again on return.
    let wasPlaying = false;
    const onVisibility = () => {
      if (document.hidden) { wasPlaying = !a.paused; a.pause(); }
      else if (wasPlaying) start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      events.forEach(e => removeEventListener(e, onFirst, true));
      document.removeEventListener('visibilitychange', onVisibility);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('error', onError);
      a.pause();
      a.src = '';
      audio.current = null;
    };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    const next = !muted;
    setMuted(next);
    try { localStorage.setItem(MUTED_KEY, next ? '1' : '0'); } catch { /* private mode */ }
    if (next) a.pause();
    else a.play().catch(() => {});
  };

  if (!available) return null;
  const on = playing && !muted;
  return (
    <button
      type="button"
      className="pond-sound"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? 'Turn music off' : 'Turn music on'}
      title={on ? 'Turn music off' : 'Turn music on'}
    >
      <span aria-hidden="true">{on ? '♪' : '♪̸'}</span>
      <span className="pond-sound-label">{on ? 'Sound on' : 'Sound off'}</span>
    </button>
  );
}
