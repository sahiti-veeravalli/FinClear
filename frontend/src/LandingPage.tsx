import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  FileCheck2,
  Github,
  KeyRound,
  Landmark,
  Layers,
  Lock,
  Mail,
  ReceiptText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import './landing.css';

type ScenarioId = 'settled' | 'pending' | 'variance';
type LensId = 'cash' | 'ledger' | 'audit';
type LaneId = 'auth' | 'ledger' | 'settle';

interface Scenario {
  id: ScenarioId;
  label: string;
  badge: string;
  amount: number;
  title: string;
  owner: string;
  desc: string;
  ref: string;
  debitAccount: string;
  creditAccount: string;
  eventName: string;
  outboxState: string;
}

const SCENARIOS: Record<ScenarioId, Scenario> = {
  settled: {
    id: 'settled',
    label: 'Settled',
    badge: 'Matched · T+0',
    amount: 25000,
    title: 'Nimbus Commerce payout',
    owner: 'Auto-reconciled',
    desc: 'Balance locked, idempotency verified, double-entry journal posted, and settlement reference matched cleanly.',
    ref: 'PAY-94820-IN',
    debitAccount: '1010 · Operating Cash',
    creditAccount: '2040 · Merchant Payable',
    eventName: 'PAYMENT_SETTLED',
    outboxState: 'PUBLISHED · 14ms',
  },
  pending: {
    id: 'pending',
    label: 'Pending',
    badge: 'Review · Medium',
    amount: 128500,
    title: 'Beneficiary verification review',
    owner: 'Arjun · Risk',
    desc: 'Two vendor payout requests updated bank details after approval. Maker-checker confirmation required before release.',
    ref: 'EXC-20194-VN',
    debitAccount: '1010 · Operating Cash',
    creditAccount: '2090 · Pending Hold',
    eventName: 'BENEFICIARY_HOLD',
    outboxState: 'AWAITING APPROVAL',
  },
  variance: {
    id: 'variance',
    label: 'Variance',
    badge: 'Flagged · High',
    amount: 482000,
    title: 'Gateway settlement missing',
    owner: 'Nisha · Payments Ops',
    desc: '17 payments were captured successfully; 14 await the T+1 file and 3 have no matching gateway settlement reference.',
    ref: 'EXC-48200-ST',
    debitAccount: '1120 · Gateway Receivable',
    creditAccount: '2150 · Reconciliation Suspense',
    eventName: 'SETTLEMENT_GAP_OPEN',
    outboxState: 'QUEUED · RETRY #1',
  },
};

const LANES: {
  id: LaneId;
  className: string;
  label: string;
  tag: string;
  detailTitle: string;
  detailBody: string;
}[] = [
  {
    id: 'auth',
    className: 'fc-lane--lime',
    label: 'Authorized · T+0',
    tag: 'IDEMPOTENCY KEY',
    detailTitle: 'Zero duplicate debits',
    detailBody:
      'Every payment request requires an Idempotency-Key header so retries safely return the original committed record.',
  },
  {
    id: 'ledger',
    className: 'fc-lane--forest',
    label: 'Ledgered · Atomic',
    tag: 'PESSIMISTIC LOCK',
    detailTitle: 'Balance locked inside one transaction',
    detailBody:
      'Spring Data JPA acquires a pessimistic lock on the account, validates funds with BigDecimal, and writes balanced journal entries.',
  },
  {
    id: 'settle',
    className: 'fc-lane--amber',
    label: 'Settled · T+1',
    tag: 'OUTBOX + AUDIT',
    detailTitle: 'Event-ready reconciliation trail',
    detailBody:
      'An immutable audit log and transactional outbox event commit alongside the payment—ready for Kafka/Redis publishing.',
  },
];

const HERO_PHRASES = [
  'explains every settlement variance',
  'locks balances before debiting',
  'posts balanced journal entries',
];

const TRUST_ITEMS = [
  { label: 'Idempotency Keys', icon: KeyRound },
  { label: 'Pessimistic Locking', icon: Lock },
  { label: 'Double-Entry Ledger', icon: ReceiptText },
  { label: 'BigDecimal Precision', icon: Landmark },
  { label: 'JWT Security', icon: ShieldCheck },
  { label: 'Transactional Outbox', icon: Layers },
  { label: 'Immutable Audit Trail', icon: FileCheck2 },
];

const STACK_PILLS = [
  { label: 'React + TypeScript', icon: Code2 },
  { label: 'Spring Boot 3 + JPA', icon: Terminal },
  { label: 'MySQL 8', icon: Database },
  { label: 'JWT + Spring Security', icon: ShieldCheck },
  { label: 'Kafka + Redis Outbox', icon: Layers },
  { label: 'Docker Compose', icon: CheckCircle2 },
];

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

interface LandingPageProps {
  onOpenLogin: () => void;
  onEnterWorkspace: () => void;
}

const CursorArrow: React.FC<{ color: string }> = ({ color }) => (
  <svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path
      d="M2.2 1.8L15.6 7.4L9.2 9.4L6.8 15.8L2.2 1.8Z"
      fill={color}
      stroke="#ffffff"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenLogin,
  onEnterWorkspace,
}) => {
  const [heroIndex, setHeroIndex] = useState(0);
  const [scenarioId, setScenarioId] = useState<ScenarioId>('settled');
  const [lens, setLens] = useState<LensId>('cash');
  const [activeLane, setActiveLane] = useState<LaneId>('ledger');
  const [customSim, setCustomSim] = useState<Scenario | null>(null);

  const [demoBalance, setDemoBalance] = useState(1842680);
  const [lastPayment, setLastPayment] = useState<{
    merchant: string;
    amount: number;
    key: string;
  } | null>(null);
  const [toast, setToast] = useState('');

  const [scrolled, setScrolled] = useState(false);
  const [overDark, setOverDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [scrubberVisible, setScrubberVisible] = useState(false);
  const [scrubberProgress, setScrubberProgress] = useState(0);

  const showcaseRef = useRef<HTMLElement | null>(null);
  const darkBandRef = useRef<HTMLElement | null>(null);
  const footerBandRef = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  // Auto-advance Hero 3-card showcase
  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroIndex((i) => (i + 1) % 3);
    }, 4500);
    return () => window.clearInterval(id);
  }, []);

  // Scroll-reveal observer for crisp entrance animations
  useEffect(() => {
    const els = document.querySelectorAll('.fc-reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Scroll choreography: navbar collapse, dark-band color inversion, bottom scrubber needle
  useEffect(() => {
    let raf = 0;
    const update = () => {
      const y = window.scrollY;
      setScrolled(y > 88);

      // Check if top-right floating nav sits over a dark band
      const probeY = 42;
      const darkEls = [darkBandRef.current, footerBandRef.current].filter(
        Boolean
      ) as HTMLElement[];
      const isDark = darkEls.some((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= probeY && r.bottom >= probeY;
      });
      setOverDark(isDark);

      // Bottom scrubber visibility & smooth playhead progress during showcase section
      if (showcaseRef.current) {
        const r = showcaseRef.current.getBoundingClientRect();
        const vh = window.innerHeight;
        const visible = r.top < vh * 0.65 && r.bottom > vh * 0.35;
        setScrubberVisible(visible);
        if (visible) {
          const total = Math.max(1, r.height - vh * 0.3);
          const prog = Math.min(1, Math.max(0, (vh * 0.45 - r.top) / total));
          setScrubberProgress(prog);
        }
      }
    };

    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const scenario = customSim ?? SCENARIOS[scenarioId];
  const currentLane = useMemo(
    () => LANES.find((l) => l.id === activeLane) ?? LANES[1],
    [activeLane]
  );

  const scrubberPhase =
    scrubberProgress < 0.33 ? 0 : scrubberProgress < 0.68 ? 1 : 2;
  const needleLeft = `${14 + scrubberProgress * 72}%`;

  const scrollToId = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const selectScenario = (id: ScenarioId) => {
    setCustomSim(null);
    setScenarioId(id);
  };

  const simulatePayment = (merchant: string, amount: number) => {
    if (demoBalance < amount) {
      setDemoBalance(1842680);
    }
    const key = `IDEM-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const ref = `PAY-${Math.floor(10000 + Math.random() * 89999)}-IN`;
    setDemoBalance((b) => (b >= amount ? b - amount : 1842680 - amount));
    setLastPayment({ merchant, amount, key });
    setScenarioId('settled');
    setCustomSim({
      id: 'settled',
      label: 'Settled',
      badge: 'Posted · Simulated',
      amount,
      title: `${merchant} payout`,
      owner: 'Auto-reconciled',
      desc: `Simulated payment authorized under ${key}. Balance locked, BigDecimal journal posted, and outbox event queued cleanly.`,
      ref,
      debitAccount: '1010 · Operating Cash',
      creditAccount: `2040 · ${merchant} Payable`,
      eventName: 'PAYMENT_POSTED',
      outboxState: 'PUBLISHED · 12ms',
    });
    setToast(`Posted ${inr(amount)} to ${merchant} · ${key}`);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  };

  const copyDemoCreds = () => {
    navigator.clipboard?.writeText('admin@finclear.local / Admin@12345').catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const cycleHero = () => setHeroIndex((i) => (i + 1) % 3);

  return (
    <div className="fc-page">
      {/* =================================================================
          Floating Collapsing Navbar (Slate signature + smart color invert)
         ================================================================= */}
      <nav
        className={`fc-nav ${scrolled ? 'is-scrolled' : ''} ${overDark ? 'is-dark' : ''}`}
        aria-label="Primary navigation"
      >
        <button
          className="fc-nav-brand"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          type="button"
        >
          <span className="fc-nav-logo-mark">
            <Sparkles size={17} />
          </span>
          FinClear
        </button>

        <div className="fc-nav-center">
          <button
            type="button"
            className="is-active"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            Overview
          </button>
          <button type="button" onClick={() => scrollToId('fc-playground')}>
            Live Demo
          </button>
          <button type="button" onClick={() => scrollToId('fc-timeline')}>
            Settlement
          </button>
          <button type="button" onClick={() => scrollToId('fc-dark-pivot')}>
            Architecture
          </button>
        </div>

        <div className="fc-nav-right">
          <button className="fc-nav-login" type="button" onClick={onOpenLogin}>
            Log in
          </button>
          <button
            className="fc-nav-menu-btn"
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} /> : <SlidersHorizontal size={17} />}
          </button>
          <button
            className="fc-pill-btn fc-pill-btn--primary fc-nav-cta"
            type="button"
            onClick={onEnterWorkspace}
          >
            Open workspace
          </button>

          {menuOpen && (
            <div className="fc-menu-popover">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                Overview <ArrowUpRight size={14} />
              </button>
              <button type="button" onClick={() => scrollToId('fc-playground')}>
                Interactive Demo <ArrowUpRight size={14} />
              </button>
              <button type="button" onClick={() => scrollToId('fc-timeline')}>
                Settlement Flow <ArrowUpRight size={14} />
              </button>
              <button type="button" onClick={() => scrollToId('fc-dark-pivot')}>
                Architecture <ArrowUpRight size={14} />
              </button>
              <div className="fc-menu-popover-divider" />
              <button type="button" onClick={onOpenLogin}>
                Log in <ArrowUpRight size={14} />
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* =================================================================
          Section 1: Hero + 3-Card Interactive Showcase Carousel
         ================================================================= */}
      <header className="fc-hero">
        <div className="fc-hero-top">
          <div className="fc-eyebrow">
            <span className="fc-eyebrow-dot" />
            Financial Truth Layer · CashOps Command Center
          </div>
          <h1>
            Every rupee.
            <br />
            <em>Explained. Verified.</em>
          </h1>
          <p className="fc-hero-sub">
            One calm workspace for balances, reconciliation exceptions, controlled
            payments, and double-entry ledger truth.
          </p>
          <div className="fc-hero-actions">
            <button
              className="fc-pill-btn fc-pill-btn--primary"
              type="button"
              onClick={onEnterWorkspace}
            >
              Open workspace <ArrowUpRight size={16} />
            </button>
            <button
              className="fc-pill-btn fc-pill-btn--white"
              type="button"
              onClick={onEnterWorkspace}
            >
              Try live demo
            </button>
          </div>
        </div>

        <div className="fc-carousel-wrap">
          <div className="fc-carousel-stage">
            {/* Card 0: Command Center Balance */}
            <article
              className={`fc-hero-card fc-hero-card--forest ${
                heroIndex === 0 ? 'is-active' : ''
              }`}
              onClick={() => setHeroIndex(0)}
            >
              <div>
                <div className="fc-story-bars">
                  {[0, 1, 2].map((b) => (
                    <span className="fc-story-track" key={b}>
                      <span
                        className={`fc-story-fill ${
                          b < heroIndex
                            ? 'is-done'
                            : b === heroIndex && heroIndex === 0
                            ? 'is-running'
                            : ''
                        }`}
                      />
                    </span>
                  ))}
                </div>
                <div className="fc-card-kicker">
                  <span>FC-100001 · LIVE CASH</span>
                  <span className="fc-card-badge">98% CONFIDENCE</span>
                </div>
                <div className="fc-card-big-num">{inr(demoBalance)}</div>
                <p className="fc-card-caption">
                  Available operating balance synced from ledger records.
                </p>
              </div>
              <div>
                <div className="fc-mini-bars" aria-hidden="true">
                  {[42, 62, 54, 78, 66, 94, 82].map((h, idx) => (
                    <span
                      key={idx}
                      className={`fc-mini-bar ${
                        idx === 5 ? 'is-peak' : idx === 3 || idx === 6 ? 'is-mid' : ''
                      }`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
                <div className="fc-mini-tx-row">
                  <span>{lastPayment ? lastPayment.merchant : 'Nimbus Commerce'}</span>
                  <strong>{inr(lastPayment ? lastPayment.amount : 25000)}</strong>
                </div>
              </div>
            </article>

            {/* Card 1: Exception Inbox */}
            <article
              className={`fc-hero-card fc-hero-card--paper fc-hero-card--light ${
                heroIndex === 1 ? 'is-active' : ''
              }`}
              onClick={() => setHeroIndex(1)}
            >
              <div>
                <div className="fc-story-bars">
                  {[0, 1, 2].map((b) => (
                    <span className="fc-story-track" key={b}>
                      <span
                        className={`fc-story-fill ${
                          b < heroIndex
                            ? 'is-done'
                            : b === heroIndex && heroIndex === 1
                            ? 'is-running'
                            : ''
                        }`}
                      />
                    </span>
                  ))}
                </div>
                <div className="fc-card-kicker">
                  <span>EXCEPTION INBOX</span>
                  <span className="fc-card-badge">3 OPEN</span>
                </div>
                <div className="fc-card-big-num">₹6,29,250</div>
                <p className="fc-card-caption">
                  Money at risk prioritized with evidence and ownership.
                </p>
              </div>
              <div className="fc-mini-exc-list">
                <div className="fc-mini-exc">
                  <span className="fc-exc-bar fc-exc-bar--high" />
                  <div>
                    <b>Gateway settlement missing</b>
                    <small>Nisha · Payments Ops</small>
                  </div>
                  <span>₹4,82,000</span>
                </div>
                <div className="fc-mini-exc">
                  <span className="fc-exc-bar fc-exc-bar--med" />
                  <div>
                    <b>Beneficiary verification</b>
                    <small>Arjun · Risk</small>
                  </div>
                  <span>₹1,28,500</span>
                </div>
                <div className="fc-mini-exc">
                  <span className="fc-exc-bar fc-exc-bar--low" />
                  <div>
                    <b>Refund after cutoff</b>
                    <small>Unassigned</small>
                  </div>
                  <span>₹18,750</span>
                </div>
              </div>
            </article>

            {/* Card 2: Double-Entry Ledger */}
            <article
              className={`fc-hero-card fc-hero-card--mint fc-hero-card--light ${
                heroIndex === 2 ? 'is-active' : ''
              }`}
              onClick={() => setHeroIndex(2)}
            >
              <div>
                <div className="fc-story-bars">
                  {[0, 1, 2].map((b) => (
                    <span className="fc-story-track" key={b}>
                      <span
                        className={`fc-story-fill ${
                          b < heroIndex
                            ? 'is-done'
                            : b === heroIndex && heroIndex === 2
                            ? 'is-running'
                            : ''
                        }`}
                      />
                    </span>
                  ))}
                </div>
                <div className="fc-card-kicker">
                  <span>DOUBLE-ENTRY LEDGER</span>
                  <span className="fc-card-badge">BALANCED</span>
                </div>
                <div className="fc-card-big-num">Δ ₹0.00</div>
                <p className="fc-card-caption">
                  Fixed-precision BigDecimal journals committed atomically.
                </p>
              </div>
              <div>
                <div className="fc-ledger-lines">
                  <div className="fc-ledger-line">
                    <span>
                      <em className="fc-dr">DR</em> Operating Cash
                    </span>
                    <b className="fc-mono">₹25,000</b>
                  </div>
                  <div className="fc-ledger-line">
                    <span>
                      <em className="fc-cr">CR</em> Merchant Payable
                    </span>
                    <b className="fc-mono">₹25,000</b>
                  </div>
                </div>
                <div className="fc-ledger-check">
                  <CheckCircle2 size={13} /> IDEMPOTENCY LOCKED
                </div>
              </div>
            </article>
          </div>

          {/* Floating Hero Caption & Controls Pill (Slate signature) */}
          <div className="fc-hero-float-bar">
            <div className="fc-hero-float-copy">
              <b>FinClear</b>
              <span key={heroIndex}>{HERO_PHRASES[heroIndex]}</span>
            </div>
            <div className="fc-hero-float-chips">
              <button
                className="fc-swatch-chip"
                type="button"
                title="Cycle showcase view"
                onClick={cycleHero}
              >
                <span
                  className="fc-swatch-dot"
                  style={{ background: '#173f35' }}
                />
                <span
                  className="fc-swatch-dot"
                  style={{ background: '#b8f559' }}
                />
              </button>
              <button
                className="fc-mode-chip"
                type="button"
                title="Next slide"
                onClick={cycleHero}
              >
                0{heroIndex + 1}/03 →
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Subtle Single-Row Trust Marquee */}
      <div className="fc-marquee-band" aria-label="Core financial guarantees">
        <div className="fc-marquee-track">
          {[...TRUST_ITEMS, ...TRUST_ITEMS].map(({ label, icon: Icon }, i) => (
            <span className="fc-trust-pill" key={`${label}-${i}`}>
              <Icon size={14} /> {label}
            </span>
          ))}
        </div>
      </div>

      {/* =================================================================
          Section 2: Compact Scroll-Synced Interactive Showcase
         ================================================================= */}
      <section className="fc-showcase" ref={showcaseRef}>
        <div className="fc-section-head fc-reveal" id="fc-playground">
          <div>
            <span className="fc-eyebrow" style={{ marginBottom: 0 }}>
              Interactive CashOps Demo
            </span>
            <h2>Inspect, simulate, and reconcile in real time.</h2>
          </div>
          <p>
            Use the dock to toggle exception states, switch data lenses, or post a
            simulated idempotent payment directly into the preview balance.
          </p>
        </div>

        {/* Beat A: Interactive Reconciliation Playground (Slate 3-tray dock style) */}
        <div className="fc-playground fc-reveal fc-reveal-delay-1">
          <div className={`fc-canvas-stage fc-canvas-stage--${scenarioId}`}>
            <div className="fc-canvas-card" key={`${scenario.ref}-${lens}`}>
              <div className="fc-canvas-card-head">
                <span className={`fc-status-pill fc-status-pill--${scenarioId}`}>
                  {scenarioId === 'settled' ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <AlertTriangle size={13} />
                  )}
                  {scenario.badge}
                </span>
                <span className="fc-mono" style={{ fontSize: 10.5, color: '#64776f' }}>
                  {scenario.ref}
                </span>
              </div>

              <div className="fc-canvas-amount">{inr(scenario.amount)}</div>
              <h3 className="fc-canvas-title">{scenario.title}</h3>
              <p className="fc-canvas-desc">{scenario.desc}</p>

              <div className="fc-canvas-detail-box">
                {lens === 'cash' && (
                  <>
                    <div className="fc-canvas-kv">
                      <span>Account</span>
                      <b>FC-100001 · INR</b>
                    </div>
                    <div className="fc-canvas-kv">
                      <span>Owner</span>
                      <b>{scenario.owner}</b>
                    </div>
                    <div className="fc-canvas-kv">
                      <span>Settlement Health</span>
                      <b>{scenarioId === 'settled' ? 'HEALTHY' : 'NEEDS ACTION'}</b>
                    </div>
                  </>
                )}

                {lens === 'ledger' && (
                  <>
                    <div className="fc-canvas-kv">
                      <span>Debit</span>
                      <b>{scenario.debitAccount}</b>
                    </div>
                    <div className="fc-canvas-kv">
                      <span>Credit</span>
                      <b>{scenario.creditAccount}</b>
                    </div>
                    <div className="fc-canvas-kv">
                      <span>Journal Variance</span>
                      <b>₹0.00 · BALANCED</b>
                    </div>
                  </>
                )}

                {lens === 'audit' && (
                  <>
                    <div className="fc-canvas-kv">
                      <span>Outbox Event</span>
                      <b>{scenario.eventName}</b>
                    </div>
                    <div className="fc-canvas-kv">
                      <span>Delivery Status</span>
                      <b>{scenario.outboxState}</b>
                    </div>
                    <div className="fc-canvas-kv">
                      <span>Last Key</span>
                      <b>{lastPayment?.key || 'IDEM-7F2A9'}</b>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="fc-canvas-footer-strip">
              <div className="fc-balance-chip">
                <span>Live preview cash</span>
                <strong>{inr(demoBalance)}</strong>
              </div>
              {toast && (
                <div className="fc-sim-toast" role="status">
                  <Check size={14} /> {toast}
                </div>
              )}
            </div>
          </div>

          {/* 3-Tray Control Dock (homage to Slate's Design Playground dock) */}
          <aside className="fc-dock" aria-label="Interactive demo controls">
            <div>
              <span className="fc-dock-label">01 · Record State</span>
              <div className="fc-dock-tray">
                <button
                  type="button"
                  className={`fc-dock-swatch fc-dock-swatch--lime ${
                    scenarioId === 'settled' ? 'is-active' : ''
                  }`}
                  onClick={() => selectScenario('settled')}
                >
                  <CheckCircle2 size={16} />
                  Settled
                </button>
                <button
                  type="button"
                  className={`fc-dock-swatch fc-dock-swatch--amber ${
                    scenarioId === 'pending' ? 'is-active' : ''
                  }`}
                  onClick={() => selectScenario('pending')}
                >
                  <AlertTriangle size={16} />
                  Pending
                </button>
                <button
                  type="button"
                  className={`fc-dock-swatch fc-dock-swatch--coral ${
                    scenarioId === 'variance' ? 'is-active' : ''
                  }`}
                  onClick={() => selectScenario('variance')}
                >
                  <ShieldCheck size={16} />
                  Variance
                </button>
              </div>
            </div>

            <div>
              <span className="fc-dock-label">02 · Inspect Lens</span>
              <div className="fc-dock-tray">
                <button
                  type="button"
                  className={`fc-dock-lens ${lens === 'cash' ? 'is-active' : ''}`}
                  onClick={() => setLens('cash')}
                >
                  <Landmark size={16} />₹ Cash
                </button>
                <button
                  type="button"
                  className={`fc-dock-lens ${lens === 'ledger' ? 'is-active' : ''}`}
                  onClick={() => setLens('ledger')}
                >
                  <ReceiptText size={16} />
                  Ledger
                </button>
                <button
                  type="button"
                  className={`fc-dock-lens ${lens === 'audit' ? 'is-active' : ''}`}
                  onClick={() => setLens('audit')}
                >
                  <Layers size={16} />
                  Audit
                </button>
              </div>
            </div>

            <div>
              <span className="fc-dock-label">03 · Simulate Payment</span>
              <div className="fc-dock-tray">
                <button
                  type="button"
                  className="fc-dock-merchant"
                  onClick={() => simulatePayment('Nimbus', 25000)}
                >
                  Nimbus
                  <small>−₹25k</small>
                </button>
                <button
                  type="button"
                  className="fc-dock-merchant"
                  onClick={() => simulatePayment('Kaveri', 48000)}
                >
                  Kaveri
                  <small>−₹48k</small>
                </button>
                <button
                  type="button"
                  className="fc-dock-merchant"
                  onClick={() => simulatePayment('Vertex', 12500)}
                >
                  Vertex
                  <small>−₹12.5k</small>
                </button>
              </div>
            </div>
          </aside>
        </div>

        {/* Beat B: Oversized Settlement Timeline + Live Operator Cursors */}
        <div
          className="fc-timeline-card fc-reveal fc-reveal-delay-2"
          id="fc-timeline"
        >
          <div className="fc-timeline-head">
            <div>
              <span className="fc-mono" style={{ fontSize: 10, color: '#478464', letterSpacing: '0.1em' }}>
                ATOMIC SETTLEMENT FLOW
              </span>
              <h3>From tap to balanced ledger in one commit.</h3>
            </div>
            <div className="fc-timeline-detail-pill">
              <b>{currentLane.detailTitle}:</b> {currentLane.detailBody}
            </div>
          </div>

          <div className="fc-lanes">
            <div className="fc-playhead" aria-hidden="true">
              <span className="fc-playhead-badge">09:30 IST</span>
            </div>

            {LANES.map((lane) => (
              <button
                key={lane.id}
                type="button"
                className={`fc-lane-btn ${lane.className} ${
                  activeLane === lane.id ? 'is-active' : ''
                }`}
                onClick={() => setActiveLane(lane.id)}
              >
                <span>{lane.label}</span>
                <small>{lane.tag}</small>
              </button>
            ))}

            {/* Drifting Figma-style Operator Cursors (Slate Collaborate touch) */}
            <div className="fc-cursor" style={{ right: '14%', top: '8%' }}>
              <CursorArrow color="#173f35" />
              <span className="fc-cursor-tag fc-cursor-tag--lime">
                Nisha · Matched!
              </span>
            </div>
            <div className="fc-cursor fc-cursor--alt" style={{ left: '28%', bottom: '2%' }}>
              <CursorArrow color="#da715b" />
              <span className="fc-cursor-tag fc-cursor-tag--forest">
                Arjun · Verified ✓
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Synced Bottom Scrubber Pill (visible only while in showcase) */}
      <div
        className={`fc-scrubber-dock ${scrubberVisible ? 'is-visible' : ''}`}
        role="navigation"
        aria-label="Showcase progress"
      >
        <span className="fc-scrubber-needle" style={{ left: needleLeft }} />
        <button
          type="button"
          className={`fc-scrubber-step ${scrubberPhase === 0 ? 'is-active' : ''}`}
          onClick={() => scrollToId('fc-playground')}
        >
          Ingest
        </button>
        <span className="fc-scrubber-ticks" aria-hidden="true">
          <i />
          <i />
        </span>
        <button
          type="button"
          className={`fc-scrubber-step ${scrubberPhase === 1 ? 'is-active' : ''}`}
          onClick={() => scrollToId('fc-playground')}
        >
          Reconcile
        </button>
        <span className="fc-scrubber-ticks" aria-hidden="true">
          <i />
          <i />
        </span>
        <button
          type="button"
          className={`fc-scrubber-step ${scrubberPhase === 2 ? 'is-active' : ''}`}
          onClick={() => scrollToId('fc-timeline')}
        >
          Close
        </button>
      </div>

      {/* =================================================================
          Section 3: Dark Contrast Pivot Band (Inline UI Tiles in H2)
         ================================================================= */}
      <section className="fc-dark-band" id="fc-dark-pivot" ref={darkBandRef}>
        <div className="fc-dark-inner fc-reveal">
          <h2 className="fc-inline-display">
            One
            <span className="fc-inline-tile fc-tile-check">
              <CheckCircle2 size={18} /> T+0
            </span>
            ledger
            <span className="fc-inline-tile fc-tile-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            for every
            <span className="fc-inline-tile fc-tile-alert">
              ₹6.29L Δ
            </span>
            rupee.
          </h2>
          <p className="fc-dark-sub">
            Built as a production-minded CashOps prototype with a JWT-protected
            Spring Boot API, pessimistic locking, and an event-ready
            transactional outbox.
          </p>
          <div className="fc-stack-grid">
            {STACK_PILLS.map(({ label, icon: Icon }) => (
              <span className="fc-stack-pill" key={label}>
                <Icon size={14} /> {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================
          Section 4: Final CTA + Slate-Style Diagonal Ribbon Footer Card
         ================================================================= */}
      <div className="fc-cta-footer-shell" ref={footerBandRef}>
        <section className="fc-final-cta fc-reveal">
          <div
            className="fc-cursor"
            style={{ left: '6%', top: '34%' }}
            aria-hidden="true"
          >
            <CursorArrow color="#b8f559" />
          </div>
          <div
            className="fc-cursor fc-cursor--alt"
            style={{ right: '8%', top: '28%' }}
            aria-hidden="true"
          >
            <CursorArrow color="#da715b" />
          </div>
          <h2>
            Your next close is
            <br />
            already explained.
          </h2>
          <p>
            Launch the live FinClear CashOps workspace and trace every payment
            from authorization straight to the ledger.
          </p>
          <button
            className="fc-pill-btn fc-pill-btn--lime"
            type="button"
            onClick={onEnterWorkspace}
          >
            Launch live console <ArrowUpRight size={16} />
          </button>
        </section>

        {/* Diagonal Artwork Stage behind Floating Rounded White Footer Poster-Card */}
        <footer className="fc-footer-stage">
          <div className="fc-footer-art" aria-hidden="true">
            <div className="fc-art-grid-slab" />
            <div className="fc-art-mint-slash" />
            <div className="fc-art-lime-ribbon" />
            <div className="fc-art-halftone" />
          </div>

          <div className="fc-footer-card">
            <div className="fc-footer-cols">
              <div className="fc-footer-col">
                <h4>Product</h4>
                <ul>
                  <li>
                    <button type="button" onClick={onEnterWorkspace}>
                      Command Center
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={onEnterWorkspace}>
                      Exception Inbox
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-playground')}>
                      Money Movement
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-playground')}>
                      Double-Entry Ledger
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-timeline')}>
                      Controls &amp; Policies
                    </button>
                  </li>
                </ul>
              </div>

              <div className="fc-footer-col">
                <h4>Capabilities</h4>
                <ul>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-timeline')}>
                      Idempotent Payments
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-timeline')}>
                      Pessimistic Locking
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-playground')}>
                      Audit Logs
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-timeline')}>
                      Transactional Outbox
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-dark-pivot')}>
                      T+1 Reconciliation
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-dark-pivot')}>
                      BigDecimal Precision
                    </button>
                  </li>
                </ul>
              </div>

              <div className="fc-footer-col">
                <h4>Developers</h4>
                <ul>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-dark-pivot')}>
                      Architecture Overview
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => scrollToId('fc-playground')}>
                      Ledger Model
                    </button>
                  </li>
                  <li>
                    <a
                      href="/swagger-ui/index.html"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Swagger API <ArrowUpRight size={13} />
                    </a>
                  </li>
                  <li>
                    <a
                      href="/actuator/health"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Health Endpoint <ArrowUpRight size={13} />
                    </a>
                  </li>
                </ul>
              </div>

              <div className="fc-footer-col">
                <h4>FinClear</h4>
                <ul>
                  <li>
                    <button type="button" onClick={onOpenLogin}>
                      Sign in
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={onEnterWorkspace}>
                      Live Workspace
                    </button>
                  </li>
                  <li>
                    <a
                      href="https://github.com/sahiti-veeravalli/FinClear"
                      target="_blank"
                      rel="noreferrer"
                    >
                      GitHub <ArrowUpRight size={13} />
                    </a>
                  </li>
                  <li>
                    <button type="button" onClick={() => setFabOpen(true)}>
                      Demo Credentials
                    </button>
                  </li>
                </ul>
              </div>
            </div>

            <div className="fc-footer-mid">
              {/* Vertically stacked rounded-square social buttons */}
              <div className="fc-social-stack">
                <a
                  className="fc-social-btn"
                  href="https://github.com/sahiti-veeravalli/FinClear"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="FinClear on GitHub"
                >
                  <Github size={17} />
                </a>
                <a
                  className="fc-social-btn"
                  href="https://mail.google.com/mail/?view=cm&fs=1&to=sahithi.veeravalli19@gmail.com"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Email Sahithi Veeravalli in Gmail"
                >
                  <Mail size={17} />
                </a>
              </div>
            </div>

            <div className="fc-footer-bottom">
              <span>© FinClear 2026. All rights reserved.</span>
              <div className="fc-footer-legal-links">
                <button type="button" onClick={() => scrollToId('fc-dark-pivot')}>
                  Security
                </button>
                <button type="button" onClick={() => scrollToId('fc-timeline')}>
                  Reliability
                </button>
                <button type="button" onClick={onOpenLogin}>
                  Console
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Floating bottom-right electric-lime quick demo button */}
      <div className="fc-fab-wrap">
        {fabOpen && (
          <div className="fc-fab-card">
            <small>DEMO ACCESS</small>
            <h5>Jump straight into FinClear</h5>
            <div className="fc-cred-box">
              <span>admin@finclear.local</span>
              <span>Admin@12345</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="fc-pill-btn fc-pill-btn--primary"
                style={{ flex: 1, padding: '10px 14px', fontSize: 12 }}
                onClick={onEnterWorkspace}
              >
                Open demo <ArrowUpRight size={14} />
              </button>
              <button
                type="button"
                className="fc-pill-btn fc-pill-btn--white"
                style={{ padding: '10px 12px', fontSize: 12 }}
                onClick={copyDemoCreds}
                aria-label="Copy demo credentials"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
          </div>
        )}
        <button
          type="button"
          className="fc-fab"
          aria-label="Open quick demo credentials"
          onClick={() => setFabOpen((o) => !o)}
        >
          {fabOpen ? <X size={20} /> : <Sparkles size={20} />}
        </button>
      </div>
    </div>
  );
};

export default LandingPage;
