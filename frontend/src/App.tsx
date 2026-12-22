import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Landmark,
  LayoutDashboard,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  WalletCards,
  X,
} from 'lucide-react';
import LandingPage from './LandingPage';

// Uses VITE_API_BASE_URL in decoupled cloud deployments (e.g. Vercel -> Railway/Render),
// falling back to same-origin '/api/v1' for Vite dev proxy and Nginx Docker Compose.
const rawApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const API = rawApiBase.endsWith('/api/v1') ? rawApiBase : `${rawApiBase}/api/v1`;

type Route = 'landing' | 'login' | 'workspace';
type Tx = { id: string; merchant: string; amount: number; status: string; createdAt: string };
type Account = { id: string; accountNumber: string; balance: number; currency: string };
type Case = {
  id: string;
  title: string;
  category: string;
  severity: string;
  amount: number;
  status: string;
  owner: string;
  evidence: string;
  createdAt: string;
};
type Overview = {
  availableBalance: number;
  processedVolume: number;
  paymentCount: number;
  openExceptions: number;
  exposure: number;
  settlementHealth: string;
};

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n || 0);

// Seeded preview records (mirrors backend DataInitializer.java) so clicking
// "Open workspace" / demo CTAs always lands straight inside the interactive
// dashboard even before signing in to the live Spring Boot API.
const DEMO_ACCOUNTS: Account[] = [
  { id: 'acc-1', accountNumber: 'FC-100001', balance: 1842680, currency: 'INR' },
  { id: 'acc-2', accountNumber: 'FC-100002', balance: 824920, currency: 'INR' },
];

const DEMO_CASES: Case[] = [
  {
    id: 'exc-1',
    title: 'Gateway settlement missing for captured payments',
    category: 'SETTLEMENT',
    severity: 'HIGH',
    amount: 482000,
    status: 'OPEN',
    owner: 'Nisha · Payments Ops',
    evidence:
      '17 payments were captured successfully; 14 await the next T+1 file and 3 have no matching gateway settlement reference.',
    createdAt: new Date(Date.now() - 1000 * 60 * 38).toISOString(),
  },
  {
    id: 'exc-2',
    title: 'Beneficiary verification needs review',
    category: 'VENDOR',
    severity: 'MEDIUM',
    amount: 128500,
    status: 'OPEN',
    owner: 'Arjun · Risk',
    evidence:
      'Two vendor payout requests changed bank details after approval. Maker-checker confirmation is required.',
    createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
  },
  {
    id: 'exc-3',
    title: 'Refund posted after settlement cutoff',
    category: 'RECONCILIATION',
    severity: 'LOW',
    amount: 18750,
    status: 'OPEN',
    owner: 'Unassigned',
    evidence:
      'One refund is correctly ledgered but will appear in tomorrow\'s settlement reconciliation window.',
    createdAt: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
  },
];

const DEMO_TX: Tx[] = [
  {
    id: 'PAY-94820-IN',
    merchant: 'Nimbus Commerce',
    amount: 25000,
    status: 'SETTLED',
    createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
  },
  {
    id: 'PAY-94788-IN',
    merchant: 'Kaveri Logistics',
    amount: 48000,
    status: 'SETTLED',
    createdAt: new Date(Date.now() - 1000 * 60 * 62).toISOString(),
  },
  {
    id: 'PAY-94714-IN',
    merchant: 'Vertex Cloud',
    amount: 12500,
    status: 'SETTLED',
    createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
  },
];

function buildDemoSummary(accList: Account[], caseList: Case[], txList: Tx[]) {
  const open = caseList.filter((c) => c.status === 'OPEN');
  const availableBalance = accList.reduce((sum, a) => sum + Number(a.balance || 0), 0);
  const processedVolume = txList.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const exposure = open.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const settlementHealth = open.some((c) => c.severity === 'HIGH')
    ? 'ATTENTION'
    : open.length
    ? 'WATCH'
    : 'HEALTHY';

  const overview: Overview = {
    availableBalance,
    processedVolume,
    paymentCount: txList.length,
    openExceptions: open.length,
    exposure,
    settlementHealth,
  };

  const explain = open.length
    ? {
        confidence: '98%',
        headline: `${open.length} open item${open.length === 1 ? '' : 's'} represent ${inr(
          exposure
        )} awaiting operator review.`,
        summary: `Operating cash across ${accList.length} accounts totals ${inr(
          availableBalance
        )}. Most variance comes from "${open[0].title}" owned by ${open[0].owner}.`,
        nextAction: `Inspect and resolve "${open[0].title}" before end-of-day close.`,
      }
    : {
        confidence: '100%',
        headline: 'Every rupee across accounts and ledger is reconciled.',
        summary: `Operating cash stands at ${inr(
          availableBalance
        )} with zero open exceptions and ${txList.length} balanced payments recorded.`,
        nextAction: 'All clear — ready for T+1 settlement close.',
      };

  return { overview, explain };
}

function getRouteFromPath(): Route {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/login')) return 'login';
  if (path.startsWith('/workspace') || path.startsWith('/app')) return 'workspace';
  return 'landing';
}

function Login({
  onReady,
  onBack,
}: {
  onReady: (t: string) => void;
  onBack: () => void;
}) {
  const [email, setEmail] = useState('admin@finclear.local');
  const [password, setPassword] = useState('Admin@12345');
  const [error, setError] = useState('');

  async function login(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await fetch(API + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) throw Error();
      const x = await r.json();
      localStorage.setItem('finclear_token', x.token);
      onReady(x.token);
    } catch {
      setError('Could not sign in. Start the FinClear demo API first.');
    }
  }

  return (
    <div className="login">
      <form className="loginCard" onSubmit={login}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 24,
          }}
        >
          <div className="brand" style={{ marginBottom: 0 }}>
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                background: '#173f35',
                color: '#b8f559',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Sparkles size={17} />
            </span>{' '}
            FinClear
          </div>
          <button
            type="button"
            onClick={onBack}
            className="ghost"
            style={{ padding: '7px 11px', fontSize: 11, borderRadius: 999 }}
          >
            <ArrowLeft size={13} /> Overview
          </button>
        </div>
        <small>FINANCIAL TRUTH LAYER</small>
        <h1>Make every rupee explainable.</h1>
        <p>Sign in to the live CashOps workspace.</p>
        <label htmlFor="finclear-email">Work email</label>
        <input
          id="finclear-email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="finclear-password">Password</label>
        <input
          id="finclear-password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="primary full" style={{ marginTop: 18 }}>
          Enter workspace <ArrowUpRight size={16} />
        </button>
        {error && <p className="danger">{error}</p>}
        <em>Demo account pre-filled</em>
      </form>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(localStorage.getItem('finclear_token') || '');
  const [route, setRoute] = useState<Route>(() => getRouteFromPath());
  const [page, setPage] = useState('Command center');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [cases, setCases] = useState<Case[]>([]);
  const [tx, setTx] = useState<Tx[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [explain, setExplain] = useState<any>(null);
  const [modal, setModal] = useState(false);
  const [merchant, setMerchant] = useState('Nimbus Commerce');
  const [amount, setAmount] = useState('25000');
  const [notice, setNotice] = useState('');

  const navigate = useCallback((next: Route) => {
    const path = next === 'landing' ? '/' : next === 'login' ? '/login' : '/workspace';
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const auth = useCallback(
    (h: Record<string, string> = {}) => ({ ...h, Authorization: 'Bearer ' + token }),
    [token]
  );

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const urls = [
        '/control/overview',
        '/control/exceptions',
        '/payments',
        '/accounts',
        '/control/explain',
      ];
      const res = await Promise.all(urls.map((u) => fetch(API + u, { headers: auth() })));
      if (res[0].status === 401) {
        localStorage.removeItem('finclear_token');
        setToken('');
        navigate('login');
        return;
      }
      setOverview(await res[0].json());
      setCases(await res[1].json());
      setTx(await res[2].json());
      setAccounts(await res[3].json());
      setExplain(await res[4].json());
    } catch {
      /* A later background refresh will retry automatically. */
    }
  }, [token, auth, navigate]);

  const isDemo = !token;

  useEffect(() => {
    if (route !== 'workspace') return;
    if (!token) {
      // Seed interactive local preview data when entering dashboard without logging in
      setAccounts((prev) => (prev.length ? prev : DEMO_ACCOUNTS));
      setCases((prev) => (prev.length ? prev : DEMO_CASES));
      setTx((prev) => (prev.length ? prev : DEMO_TX));
      return;
    }
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load, route, token]);

  useEffect(() => {
    if (!isDemo || route !== 'workspace' || !accounts.length) return;
    const summary = buildDemoSummary(accounts, cases, tx);
    setOverview(summary.overview);
    setExplain(summary.explain);
  }, [isDemo, route, accounts, cases, tx]);

  const toast = (x: string) => {
    setNotice(x);
    setTimeout(() => setNotice(''), 3000);
  };

  async function createPayment() {
    const a = accounts[0];
    if (!a) return;
    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0 || parsedAmount > a.balance) {
      return toast('Payment rejected: verify available balance.');
    }

    if (isDemo) {
      const ref = `PAY-${Math.floor(10000 + Math.random() * 89999)}-IN`;
      setAccounts((prev) =>
        prev.map((item, idx) =>
          idx === 0 ? { ...item, balance: item.balance - parsedAmount } : item
        )
      );
      setTx((prev) => [
        {
          id: ref,
          merchant: merchant.trim() || 'Counterparty',
          amount: parsedAmount,
          status: 'SETTLED',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setModal(false);
      return toast(`Demo payment committed (${ref}). Balance & ledger refreshed.`);
    }

    const r = await fetch(API + '/payments', {
      method: 'POST',
      headers: auth({
        'Content-Type': 'application/json',
        'Idempotency-Key': crypto.randomUUID(),
      }),
      body: JSON.stringify({
        accountId: a.id,
        merchant,
        amount: parsedAmount,
        currency: a.currency,
      }),
    });
    if (!r.ok) return toast('Payment rejected: verify available balance.');
    setModal(false);
    toast('Payment committed. Ledger and balance refreshed.');
    load();
  }

  async function resolve(id: string) {
    if (isDemo) {
      setCases((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'RESOLVED' } : item))
      );
      return toast('Exception resolved and demo audit state updated.');
    }
    const r = await fetch(API + '/control/exceptions/' + id + '/resolve', {
      method: 'POST',
      headers: auth(),
    });
    if (r.ok) {
      toast('Exception resolved and audit state updated.');
      load();
    }
  }

  if (route === 'landing') {
    return (
      <LandingPage
        onOpenLogin={() => navigate('login')}
        onEnterWorkspace={() => navigate('workspace')}
      />
    );
  }

  if (route === 'login') {
    return (
      <Login
        onBack={() => navigate('landing')}
        onReady={(t) => {
          setToken(t);
          navigate('workspace');
        }}
      />
    );
  }

  const nav = [
    ['Command center', LayoutDashboard],
    ['Exception inbox', AlertTriangle],
    ['Money movement', CircleDollarSign],
    ['Ledger', ReceiptText],
    ['Controls', ShieldCheck],
  ];

  return (
    <div className="cashApp">
      <aside>
        <div
          className="brand"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('landing')}
          title="Back to FinClear overview"
        >
          <Sparkles /> FinClear
        </div>
        <div className="workspaceTag">
          <b>NORTHSTAR / INDIA</b>
          <small>CashOps workspace</small>
        </div>
        {nav.map(([n, I]: any) => (
          <button
            className={page === n ? 'active' : ''}
            onClick={() => setPage(n)}
            key={n}
          >
            <I size={17} />
            {n}
            {n === 'Exception inbox' &&
              cases.filter((x) => x.status === 'OPEN').length > 0 && (
                <i>{cases.filter((x) => x.status === 'OPEN').length}</i>
              )}
          </button>
        ))}
        <div className="sideEnd">
          <small>
            <b /> {isDemo ? 'DEMO MODE · LOCAL PREVIEW' : 'LIVE DATA · 5s SYNC'}
          </small>
          {isDemo ? (
            <button onClick={() => navigate('login')}>
              <LogOut size={17} /> Log in
            </button>
          ) : (
            <button
              onClick={() => {
                localStorage.removeItem('finclear_token');
                setToken('');
                navigate('landing');
              }}
            >
              <LogOut size={17} /> Sign out
            </button>
          )}
        </div>
      </aside>
      <main>
        <header>
          <div>
            <small>
              FINCLEAR <ChevronRight size={12} /> {page.toUpperCase()}
            </small>
            <h2>{page}</h2>
          </div>
          <div className="topActions">
            <button className="ghost" onClick={load}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button className="primary" onClick={() => setModal(true)}>
              <Plus size={16} /> New payment
            </button>
          </div>
        </header>
        <section>
          {page === 'Command center' ? (
            <Command
              overview={overview}
              explain={explain}
              cases={cases}
              tx={tx}
              onResolve={resolve}
              setPage={setPage}
            />
          ) : page === 'Exception inbox' ? (
            <Inbox cases={cases} onResolve={resolve} />
          ) : (
            <Movement tx={tx} accounts={accounts} />
          )}
        </section>
      </main>
      {modal && (
        <div className="modalBg" onClick={() => setModal(false)}>
          <div className="paymentModal" onClick={(e) => e.stopPropagation()}>
            <button className="x" onClick={() => setModal(false)}>
              <X />
            </button>
            <small>LIVE MONEY MOVEMENT</small>
            <h2>Create controlled payment</h2>
            <p>
              This operation is idempotent, balance-checked, ledgered, and audited.
            </p>
            <label>Counterparty</label>
            <input value={merchant} onChange={(e) => setMerchant(e.target.value)} />
            <label>Amount (INR)</label>
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <div className="accountLine">
              <Landmark size={16} />
              {accounts[0]?.accountNumber} · {inr(accounts[0]?.balance || 0)} available
            </div>
            <button className="primary full" onClick={createPayment}>
              Authorize &amp; post <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
      )}
      {notice && (
        <div className="notice">
          <CheckCircle2 size={16} />
          {notice}
        </div>
      )}
    </div>
  );
}

function Command({
  overview,
  explain,
  cases,
  tx,
  onResolve,
  setPage,
}: {
  overview: Overview | null;
  explain: any;
  cases: Case[];
  tx: Tx[];
  onResolve: (id: string) => void;
  setPage: (x: string) => void;
}) {
  const open = cases.filter((x) => x.status === 'OPEN');
  return (
    <>
      <div className="intro">
        <small>THE FINANCIAL TRUTH LAYER</small>
        <h1>
          Every rupee has a story.
          <br />
          <em>Now you can read it.</em>
        </h1>
        <p>Live operational truth across payments, settlements, controls, and the ledger.</p>
      </div>
      <div className="metrics">
        {[
          ['Available cash', inr(overview?.availableBalance || 0), WalletCards],
          ['Processed volume', inr(overview?.processedVolume || 0), CircleDollarSign],
          ['Open exceptions', String(overview?.openExceptions || 0), AlertTriangle],
          ['Money at risk', inr(overview?.exposure || 0), Landmark],
        ].map(([a, b, I]: any) => (
          <div className="metric" key={a}>
            <span>
              {a}
              <I size={16} />
            </span>
            <strong>{b}</strong>
            <small>Synced from financial records</small>
          </div>
        ))}
      </div>
      <div className="grid">
        <div className="explain">
          <div className="eyeline">
            <span>
              <Sparkles size={14} /> EXPLAIN THIS MONEY
            </span>
            <b>{explain?.confidence} CONFIDENCE</b>
          </div>
          <h3>{explain?.headline}</h3>
          <p>{explain?.summary}</p>
          <div className="next">
            <ArrowUpRight size={17} />
            <div>
              <small>RECOMMENDED NEXT ACTION</small>
              <b>{explain?.nextAction}</b>
            </div>
          </div>
        </div>
        <div className="health">
          <small>SETTLEMENT HEALTH</small>
          <h3>{overview?.settlementHealth === 'HEALTHY' ? 'All clear' : 'Needs attention'}</h3>
          <p>{open.length} unresolved items need an operator decision before close.</p>
          <button className="ghost" onClick={() => setPage('Exception inbox')}>
            Open inbox <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="sectionTitle">
        <div>
          <small>PRIORITY QUEUE</small>
          <h3>Exceptions that need a decision</h3>
        </div>
        <button className="ghost" onClick={() => setPage('Exception inbox')}>
          View all
        </button>
      </div>
      <div className="caseList">
        {open.slice(0, 3).map((x) => (
          <CaseRow item={x} onResolve={onResolve} key={x.id} />
        ))}
      </div>
      <div className="sectionTitle">
        <div>
          <small>LIVE LEDGER ACTIVITY</small>
          <h3>Most recent money movements</h3>
        </div>
      </div>
      <div className="activity">
        {tx.length ? (
          tx.slice(0, 4).map((x) => (
            <div key={x.id}>
              <span className="icon">
                <CircleDollarSign size={16} />
              </span>
              <p>
                <b>{x.merchant}</b>
                <small>{new Date(x.createdAt).toLocaleString()}</small>
              </p>
              <strong>{inr(Number(x.amount))}</strong>
              <em>{x.status}</em>
            </div>
          ))
        ) : (
          <p style={{ padding: 17 }}>No payments recorded yet.</p>
        )}
      </div>
    </>
  );
}

function CaseRow({ item, onResolve }: { item: Case; onResolve: (id: string) => void }) {
  return (
    <div className="case">
      <span className={'severity ' + item.severity.toLowerCase()} />
      <div>
        <small>
          {item.category} · {item.severity} PRIORITY
        </small>
        <h4>{item.title}</h4>
        <p>{item.evidence}</p>
        <footer>
          {item.owner} <b>{inr(Number(item.amount))}</b>
        </footer>
      </div>
      {item.status === 'OPEN' ? (
        <button className="resolve" onClick={() => onResolve(item.id)}>
          Resolve <CheckCircle2 size={15} />
        </button>
      ) : (
        <span className="resolved">Resolved</span>
      )}
    </div>
  );
}

function Inbox({ cases, onResolve }: { cases: Case[]; onResolve: (id: string) => void }) {
  return (
    <>
      <div className="pageIntro">
        <small>EXCEPTION INBOX</small>
        <h1>Turn broken money flows into decisions.</h1>
        <p>Every exception carries impact, evidence, ownership, and a defensible resolution path.</p>
      </div>
      <div className="caseList">
        {cases.map((x) => (
          <CaseRow item={x} onResolve={onResolve} key={x.id} />
        ))}
      </div>
    </>
  );
}

function Movement({ tx, accounts }: { tx: Tx[]; accounts: Account[] }) {
  return (
    <>
      <div className="pageIntro">
        <small>LIVE FINANCIAL RECORDS</small>
        <h1>Money movement, without the mystery.</h1>
        <p>Every payment below is created through the API, balance checked, and written to the ledger.</p>
      </div>
      <div className="recordCard">
        <div className="accountStrip">
          <WalletCards />
          <div>
            <small>PRIMARY OPERATING ACCOUNT</small>
            <b>
              {accounts[0]?.accountNumber || 'Loading'} · {inr(accounts[0]?.balance || 0)}
            </b>
          </div>
        </div>
        <div className="tableHead">
          <span>REFERENCE</span>
          <span>COUNTERPARTY</span>
          <span>AMOUNT</span>
          <span>STATE</span>
        </div>
        {tx.map((x) => (
          <div className="tableRow" key={x.id}>
            <small>{x.id}</small>
            <b>{x.merchant}</b>
            <strong>{inr(Number(x.amount))}</strong>
            <em>{x.status}</em>
          </div>
        ))}
      </div>
    </>
  );
}

export default App;
