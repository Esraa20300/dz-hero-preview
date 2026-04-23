/* global React, BIMScene, BIM_STAGES */
const { useState, useEffect, useRef } = React;

function Navbar() {
  const links = [
    { label: 'Services', href: '#services' },
    { label: 'TwinMs', href: '#twinms' },
    { label: 'TwinMaq', href: '#twinmaq' },
    { label: 'Projects', href: '#projects' },
    { label: 'Vision 2030', href: '#vision' },
    { label: 'About', href: '#about' },
  ];
  return (
    <header className="dz-navbar">
      <a href="#" className="dz-navbar__logo" aria-label="Design Zone home">
        <img src="../../assets/logos/dz-horizontal-navy.png" alt="Design Zone — Engineering Solutions Provider" className="dz-navbar__logo-img" />
      </a>
      <nav className="dz-navbar__nav" aria-label="Primary">
        {links.map(l => (
          <a key={l.href} href={l.href} className="dz-navbar__link">{l.label}</a>
        ))}
      </nav>
      <div className="dz-navbar__cta">
        <span className="dz-navbar__iso dz-caption">ISO 19650 Certified</span>
        <a href="#contact" className="dz-btn dz-btn--aqua dz-btn--sm">Contact</a>
      </div>
    </header>
  );
}

function Hero() {
  const STAGES = window.BIM_STAGES || [];
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const timerRef = useRef(null);

  // Auto-advance
  useEffect(() => {
    if (!playing) return;
    timerRef.current = setInterval(() => {
      setActive(prev => (prev + 1) % STAGES.length);
    }, 2600);
    return () => clearInterval(timerRef.current);
  }, [playing, STAGES.length]);

  const jumpTo = (i) => {
    setActive(i);
    setPlaying(false);
  };
  const togglePlay = () => setPlaying(p => !p);
  const restart = () => { setActive(0); setPlaying(true); };

  const current = STAGES[active] || { label: '' };

  return (
    <section className="dz-hero" aria-labelledby="hero-title">
      <div className="dz-hero__scene">
        <BIMScene activeStage={active} />
      </div>
      <div className="dz-hero__vignette" aria-hidden="true" />
      <div className="dz-hero__pattern" aria-hidden="true" />

      <div className="dz-hero__content">
        <div className="dz-hero__eyebrow">
          <span className="dz-hero__eyebrow-dot" />
          <span className="dz-caption">Engineering Solutions Provider · ISO&nbsp;19650 Certified</span>
        </div>

        <h1 id="hero-title" className="dz-hero__title">
          Every stage of your <span className="dz-hero__title-accent">BIM Journey</span>,<br/>
          in one place.
        </h1>

        <p className="dz-hero__lead">
          From the first programming brief to digital twin handover, Design Zone
          covers the entire construction lifecycle in a single federated model.
        </p>

        <div className="dz-hero__ctas">
          <a href="#contact" className="dz-btn dz-btn--aqua">
            Book a consultation
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8h9M8 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </a>
          <a href="#projects" className="dz-btn dz-btn--ghost">View projects</a>
        </div>
      </div>

      {/* ── Lifecycle timeline UI ── */}
      <div className="dz-lifecycle" aria-label="BIM lifecycle timeline">
        <div className="dz-lifecycle__head">
          <div>
            <span className="dz-caption dz-lifecycle__eyebrow">
              Stage {String(active + 1).padStart(2,'0')} / {String(STAGES.length).padStart(2,'0')}
            </span>
            <div className="dz-lifecycle__current" key={active}>
              {current.label}
            </div>
          </div>
          <div className="dz-lifecycle__controls">
            <button className="dz-lifecycle__btn" onClick={restart} aria-label="Restart">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M2 7a5 5 0 1 1 1.46 3.54" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
                <path d="M2 3v4h4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <button className="dz-lifecycle__btn dz-lifecycle__btn--primary" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing
                ? <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.5" height="9" fill="currentColor"/><rect x="7.5" y="1.5" width="2.5" height="9" fill="currentColor"/></svg>
                : <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.5 L10 6 L2.5 10.5 Z" fill="currentColor"/></svg>
              }
            </button>
          </div>
        </div>

        <ol className="dz-lifecycle__steps">
          {STAGES.map((s, i) => {
            const state = i < active ? 'done' : i === active ? 'active' : 'upcoming';
            return (
              <li key={s.id} className={`dz-step dz-step--${state}`}>
                <button
                  className="dz-step__btn"
                  onClick={() => jumpTo(i)}
                  aria-current={i === active ? 'step' : undefined}
                >
                  <span className="dz-step__num">{String(i + 1).padStart(2,'0')}</span>
                  <span className="dz-step__label">{s.label}</span>
                  <span className="dz-step__bar" aria-hidden="true"/>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

window.Navbar = Navbar;
window.Hero = Hero;
