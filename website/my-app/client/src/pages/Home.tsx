import { Fragment, useEffect, useRef, useState } from 'react';
import { startBlossom } from '@/lib/blossom';
import { startBridge, type BridgeControl, type LilyNote, type PondHover } from '@/lib/bridge';
import { LilyDialog, LilyTip } from './LilyNotes';
import { BackgroundMusic } from './BackgroundMusic';
import './home.css';

const links = [
  {
    label: 'Resume',
    href: 'https://drive.google.com/file/d/1LleYELYB_C0Wi-9sxv6Tu199lioxdsFO/view?usp=sharing',
  },
  { label: 'LinkedIn', href: 'https://linkedin.com/in/dheeraj-gosula' },
  { label: 'GitHub', href: 'https://github.com/Dheeraj-G' },
];

const experience = [
  {
    org: 'Google',
    role: 'Software Engineering Intern',
    period: 'May 2026 – Aug 2026',
    text: "Built an automated Flight Data Recorder in C++ inside Curator, the metadata service of Colossus (Google's distributed file system), helping engineers diagnose slow operations during outages across 700+ storage cells. Added rate-limited latency triggers at RPC entry points that held up under 7,000+ QPS load tests, and fixed a file history defect during B-tree metadata compactions.",
  },
  {
    org: 'Nationwide Insurance',
    role: 'Software Engineering Intern',
    period: 'May 2025 – Sep 2025',
    text: "Built an internal tool with Angular, Python and Flask that automated business logic for Nationwide's annuity customer correspondence, raising efficiency 30% across business units. Helped design an ETL pipeline in Spring Boot, and sped up deploys 50% with CI/CD on GitHub Actions, Docker and Kubernetes.",
  },
  {
    org: 'Riverside Research Institute',
    role: 'Software Developer Intern',
    period: 'May 2024 – Dec 2024',
    text: 'Opened up 1K+ research documents by integrating a closed-network LLM with a document database using RAG (Python, Flask, Vue.js, Docker, AWS). Automated infrastructure and CI/CD on AWS EKS and EC2, and built AI-powered dashboards monitoring 1.5K+ space objects for the US Space Force.',
  },
];

const projects = [
  {
    name: 'LeVision',
    href: 'https://github.com/osu-kbs-capstone-sp2026-brew/LeVision',
    text: 'A basketball coaching assistant that turns game footage and ESPN data into player and team statistics.',
    tech: 'Next.js · Supabase · Python · Roboflow',
  },
  {
    name: 'StudyPath',
    href: 'https://github.com/Dheeraj-G/StudyPath',
    text: 'Personalized learning roadmaps and quizzes generated from uploaded PDFs, images and audio.',
    tech: 'Next.js · Flask · LangGraph · GCP · D3.js',
  },
  {
    name: 'BuckEye',
    href: 'https://github.com/Dheeraj-G/BuckEye',
    text: 'Real-time library seat availability at Ohio State from live camera feeds, saving students 20+ minutes of searching.',
    tech: 'YOLOv11 · React · Flask · Multithreading',
  },
  {
    name: 'VibeCheck',
    href: 'https://github.com/Dheeraj-G/VibeCheck',
    text: 'Vibe-matched song recommendations for 20+ users that learn your taste over time.',
    tech: 'Next.js · Spotify API · Ollama',
  },
  {
    name: 'KCleaner',
    href: 'https://github.com/Dheeraj-G/Cleaning-Mode',
    text: 'A macOS utility that locks the keyboard so you can clean it.',
    tech: 'Swift · Cocoa',
  },
  {
    name: 'Perspective Generator',
    href: 'https://github.com/Dheeraj-G/Perspective-Generator',
    text: 'Three different takes on any issue, to help you see it from new angles.',
    tech: 'OpenAI API · React · Flask',
  },
];

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const petalsRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const bridgeRef = useRef<HTMLDivElement>(null);
  const bridgeCanvasRef = useRef<HTMLCanvasElement>(null);
  const liliesRef = useRef<HTMLCanvasElement>(null);

  const heroTextRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const pondRef = useRef<BridgeControl | null>(null);

  // Lilies visitors have left, and this visitor's own (if they've left one).
  const [mine, setMine] = useState<LilyNote | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [tip, setTip] = useState<{ hover: PondHover; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !heroRef.current || !bridgeRef.current || !bridgeCanvasRef.current) return;
    // Lay out the bridge first so the page height is settled before petals are seeded.
    const stopBridge = startBridge(bridgeRef.current, bridgeCanvasRef.current, heroRef.current, liliesRef.current ?? undefined, {
      onHover: (hover, x, y) => setTip(hover ? { hover, x, y } : null),
      onHeronClick: () => setDialogOpen(true),
    });
    pondRef.current = stopBridge;
    let cancelled = false;
    fetch('/api/lilies', { credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : null)
      .then((data: { lilies: LilyNote[]; mine: LilyNote | null; full?: boolean } | null) => {
        if (cancelled || !data) return;
        setMine(data.mine);
        // Once the pond is full, only visitors who left a lily can click the heron
        // (to see theirs); for everyone else the option to add one is gone.
        stopBridge.setHeronOpen(!data.full || !!data.mine);
        // Your own lily is always on the pond; everyone else's take turns.
        const others = data.lilies.filter(l => l.id !== data.mine?.id);
        stopBridge.setNotes(data.mine ? [data.mine, ...others] : others);
      })
      .catch(() => {});
    // Pull the content up so About starts to come into view just as the hero's
    // name and links scroll out of the top of the window.
    const alignContent = () => {
      const text = heroTextRef.current, content = contentRef.current, first = content?.firstElementChild;
      if (!text || !content || !first) return;
      content.style.marginTop = '0px';
      const textBottom = text.getBoundingClientRect().bottom + scrollY;
      const natural = first.getBoundingClientRect().top + scrollY;
      const target = textBottom + innerHeight + 16;
      content.style.marginTop = `${Math.min(0, target - natural)}px`;
    };
    alignContent();
    document.fonts?.ready.then(alignContent);
    addEventListener('resize', alignContent);
    const stopBlossom = startBlossom(canvasRef.current, petalsRef.current ?? undefined);
    return () => {
      cancelled = true;
      pondRef.current = null;
      removeEventListener('resize', alignContent);
      stopBlossom();
      stopBridge();
    };
  }, []);

  return (
    <div className="blossom-page">
      <canvas ref={liliesRef} className="blossom-lilies" aria-hidden="true" />
      <canvas ref={petalsRef} className="blossom-petals" aria-hidden="true" />
      <header ref={heroRef} className="blossom-scene">
        <canvas ref={canvasRef} aria-hidden="true" />
        <div ref={heroTextRef} className="blossom-hero">
          <h1>Dheeraj Gosula</h1>
          <nav aria-label="Profile links">
            {links.map((link, i) => (
              <Fragment key={link.label}>
                {i > 0 && <span aria-hidden="true">|</span>}
                <a href={link.href} target="_blank" rel="noopener noreferrer">
                  {link.label}
                </a>
              </Fragment>
            ))}
          </nav>
        </div>
      </header>

      <div ref={bridgeRef} className="blossom-bridge" aria-hidden="true">
        <canvas ref={bridgeCanvasRef} />
      </div>

      <main ref={contentRef} className="blossom-content">
        <section id="about">
          <p>I'm a Software Engineer that likes art. I believe creativity can drive meaningful change.</p>
        </section>

        <section id="experience">
          <h2>Experience</h2>
          <ul className="blossom-list">
            {experience.map((item) => (
              <li key={item.org}>
                <div className="blossom-row">
                  <h3>{item.org}</h3>
                  <span className="blossom-meta">{item.period}</span>
                </div>
                <p className="blossom-role">{item.role}</p>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="projects">
          <h2>Projects</h2>
          <ul className="blossom-list">
            {projects.map((item) => (
              <li key={item.name}>
                <div className="blossom-row">
                  <h3>
                    <a href={item.href} target="_blank" rel="noopener noreferrer">
                      {item.name}
                    </a>
                  </h3>
                  <span className="blossom-meta">{item.tech}</span>
                </div>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
        </section>
        <footer className="blossom-credit">
          Inspiration from{' '}
          <a href="https://rjackman.com" target="_blank" rel="noopener noreferrer">rjackman.com</a>
        </footer>
      </main>

      {tip && <LilyTip hover={tip.hover} x={tip.x} y={tip.y} ownLily={!!mine} />}
      <BackgroundMusic />
      {dialogOpen && (
        <LilyDialog
          mine={mine}
          onClose={() => setDialogOpen(false)}
          onPlanted={(lily) => { setMine(lily); pondRef.current?.plantNote(lily); }}
        />
      )}
    </div>
  );
}
