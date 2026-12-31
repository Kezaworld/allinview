import { useEffect, useRef, useState } from 'react';
import type { AppState } from './lib/types';
import { BLANK_STATE, EXAMPLE_STATE, uid } from './lib/types';
import { loadSaved, save, eraseSaved, exportJson, importJson, blank } from './lib/store';
import { monthsToDebtFree, debtFreeDate, money } from './lib/payoff';
import { PREMIUM_PRICES, FREE_TRIAL, purchase, restorePurchases, getEntitlement, STORE_NAME, STORE_SETTINGS, PRIVACY_URL, TERMS_URL, TERMS_LABEL } from './lib/storekit';
import { requestReminder, storageGet, storageSet, isNative } from './lib/native';
import './App.css';

type SectionKey = 'income' | 'essentials' | 'savings' | 'debts' | 'split' | 'premium' | 'data' | 'help' | 'feedback';

const SECTION_TITLES: Record<SectionKey, string> = {
  income: 'Money in',
  essentials: 'Essential expenses',
  savings: 'Savings',
  debts: 'Debts',
  split: 'Your money split · 75 · 15 · 10',
  premium: 'Premium',
  data: 'Your data',
  help: 'Help',
  feedback: 'Feedback',
};

export default function App() {
  // Fresh installs start BLANK. The example draft is opt-in only (demo/preview use).
  // Saved entries load asynchronously: Capacitor Preferences on iOS, localStorage on the web.
  const [draft, setDraft] = useState<AppState>(() => blank());
  // WHOLE-APP PAYWALL LOCK (Clare, Nov 3, 2026): Premium IS the whole app.
  // No free basic tier, no free use after one month. Every user gets a free
  // first month, then must pay $0.99/month or $11.99/year to keep using
  // AllinView. On the native iOS app only, the app checks the StoreKit
  // entitlement on launch: an active entitlement — including a subscription
  // still in its free trial, which StoreKit reports as a current entitlement —
  // unlocks the app; anything else shows ONLY the lock screen below, never
  // the budget/debt/savings app. A failed StoreKit check never unlocks the
  // app on iOS; it stays locked with a retry button. On the web build there
  // is no StoreKit, so the gate is 'web' and the app renders exactly as
  // before (Premium section notice only) — the web build is never locked out.
  type GateState = 'checking' | 'locked' | 'unlocked' | 'web';
  const PREVIEW_UNLOCK = import.meta.env.VITE_ALLINVIEW_PREVIEW === '1';
  const [gate, setGate] = useState<GateState>(isNative && !PREVIEW_UNLOCK ? 'checking' : 'web');
  const [gateBusy, setGateBusy] = useState(false);
  useEffect(() => {
    if (!isNative || PREVIEW_UNLOCK) return;
    let cancelled = false;
    void getEntitlement().then((e) => {
      if (!cancelled) setGate(e.active ? 'unlocked' : 'locked');
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const recheckGate = async () => {
    setGateBusy(true);
    try {
      const e = await getEntitlement();
      setGate(e.active ? 'unlocked' : 'locked');
      if (!e.active) setNotice('No active membership found. Start your free month below, or tap “Restore purchases” if you already subscribed.');
    } finally {
      setGateBusy(false);
    }
  };
  const handleGatePurchase = async (plan: 'monthly' | 'yearly') => {
    setGateBusy(true);
    try {
      const r = await purchase(plan);
      if (r.ok && r.entitlement?.active) {
        setGate('unlocked');
        setNotice(r.reason);
      } else {
        setNotice(r.reason);
      }
    } finally {
      setGateBusy(false);
    }
  };
  const handleGateRestore = async () => {
    setGateBusy(true);
    try {
      const r = await restorePurchases();
      if (r.ok && r.entitlement?.active) {
        setGate('unlocked');
        setNotice(r.reason);
      } else {
        setNotice(r.reason);
      }
    } finally {
      setGateBusy(false);
    }
  };

  const [saved, setSaved] = useState<AppState | null>(null);
  const loadedRef = useRef(false);
  useEffect(() => {
    // Saved entries load only once the app is unlocked (or on the web build),
    // so no user data is loaded behind the lock screen on iOS.
    if (isNative && !PREVIEW_UNLOCK && gate !== 'unlocked') return;
    let cancelled = false;
    void loadSaved().then((s) => {
      if (!cancelled) {
        if (s) {
          setDraft(s);
          setSaved(s);
        }
        loadedRef.current = true;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [gate]);
  const [collapsed, setCollapsed] = useState<Partial<Record<SectionKey, boolean>>>({
    debts: false,
    split: true,
    premium: true,
    data: true,
    help: true,
    feedback: true,
  });
  const [collapsedItems, setCollapsedItems] = useState<Record<string, boolean>>({});
  const [undoStack, setUndoStack] = useState<AppState[]>([]);
  const [notice, setNotice] = useState('');
  const [previewExample, setPreviewExample] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pushUndo = (prev: AppState) => setUndoStack((s) => [...s.slice(-19), prev]);
  const update = (fn: (d: AppState) => AppState) => {
    setPreviewExample(false);
    setDraft((d) => {
      pushUndo(d);
      return fn(structuredClone(d));
    });
  };

  const totalIncome = draft.income.reduce((s, e) => s + e.amount, 0);
  const totalEssentials = draft.essentials.reduce((s, e) => s + e.amount, 0);
  const balance = totalIncome - totalEssentials;
  // Monthly savings per labeled item: Clare's editable amount wins;
  // blank/old data falls back to auto (goal left / 12). Reached goal = 0.
  const monthlyFor = (target: number, saved: number, explicit?: number) =>
    target > 0 && saved >= target ? 0 : explicit ?? (target > saved ? (target - saved) / 12 : 0);
  const efMonthly = monthlyFor(draft.emergencyFundTarget, draft.emergencyFundSaved, draft.emergencyFundMonthly);
  const goalMonthly = draft.savingsGoals.reduce(
    (s, g) => s + monthlyFor(g.target, g.saved, g.monthlyAmount),
    0,
  );
  const savingsPerMonth = efMonthly + goalMonthly;
  const monthlyDebtPayment = draft.debts
    .filter((d) => !d.paid)
    .reduce((s, d) => s + d.monthlyPayment, 0);
  const disposable = balance - monthlyDebtPayment - savingsPerMonth;
  const totalDebt = draft.debts.filter((d) => !d.paid).reduce((s, d) => s + d.balance, 0);
  const months = monthsToDebtFree(draft.debts);
  const efPct =
    draft.emergencyFundTarget > 0
      ? Math.min(100, Math.round((draft.emergencyFundSaved / draft.emergencyFundTarget) * 100))
      : 0;
  const totalSaved = draft.emergencyFundSaved + draft.savingsGoals.reduce((s, g) => s + g.saved, 0);
  const totalSavingsGoal = draft.emergencyFundTarget + draft.savingsGoals.reduce((s, g) => s + g.target, 0);
  const allDebtsPaid = draft.debts.length > 0 && draft.debts.every((d) => d.paid);

  const toggle = (k: SectionKey) => setCollapsed((c) => ({ ...c, [k]: !c[k] }));

  // Auto-save (Clare, Dec 29, 2026): no Save button. Every change saves
  // itself on this device after a short pause. Example numbers are the
  // only exception — they are never saved until the user edits them.
  useEffect(() => {
    if (!loadedRef.current || previewExample) return;
    const t = setTimeout(() => {
      void save(draft).then((next) => setSaved(next));
    }, 600);
    return () => clearTimeout(t);
  }, [draft, previewExample]);

  const handleExport = () => {
    const blob = new Blob([exportJson(draft)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'allinview-export.json';
    a.click();
    URL.revokeObjectURL(a.href);
    setNotice('Export downloaded. Nothing was sent anywhere.');
  };

  const handleImportFile = async (file: File) => {
    try {
      const next = importJson(await file.text());
      pushUndo(draft);
      setDraft(next);
      setPreviewExample(false);
      setNotice('Import loaded. It saves automatically on this device.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not read that file.');
    }
  };

  const rolloverMonth = () => {
    update((d) => {
      // Recurring entries roll forward: unpaid recurring items stay, paid flags reset.
      // One-off paid items stay paid (they do not reappear next month).
      d.income.forEach((e) => {
        if (e.recurring) e.paid = false;
      });
      d.essentials.forEach((e) => {
        if (e.recurring) e.paid = false;
      });
      const advance = (target: number, saved: number, explicit?: number) => {
        const next = saved + monthlyFor(target, saved, explicit);
        return target > 0 ? Math.min(target, next) : next;
      };
      d.emergencyFundSaved = advance(d.emergencyFundTarget, d.emergencyFundSaved, d.emergencyFundMonthly);
      d.savingsGoals.forEach((g) => {
        g.saved = advance(g.target, g.saved, g.monthlyAmount);
      });
      return d;
    });
    setNotice('Month rolled over: recurring items reset, savings advanced one month.');
  };

  const bulkMarkPaid = (section: 'income' | 'essentials') => {
    update((d) => {
      d[section].forEach((e) => {
        e.paid = true;
      });
      return d;
    });
  };

  const undo = () => {
    setUndoStack((s) => {
      const prev = s[s.length - 1];
      if (prev) setDraft(prev);
      return s.slice(0, -1);
    });
  };

  const loadExample = () => {
    pushUndo(draft);
    setDraft(structuredClone(EXAMPLE_STATE));
    setPreviewExample(true);
    setNotice('Example numbers only — they are not saved unless you edit them.');
  };

  const requestReminderPermission = async () => {
    // Native build: Capacitor LocalNotifications. Web build: browser permission, in-app reminders.
    setNotice(await requestReminder('AllinView', 'Check your money plan today.'));
  };

  const sectionTotals: Partial<Record<SectionKey, number>> = {
    income: totalIncome,
    essentials: totalEssentials,
    savings: totalSaved,
    debts: totalDebt,
    split: totalIncome,
  };
  const section = (key: SectionKey, body: React.ReactNode) => (
    <section className={key === 'split' ? 'card split-card' : 'card'} key={key}>
      <button className="section-head" onClick={() => toggle(key)} aria-expanded={!collapsed[key]}>
        <span className="section-title">{SECTION_TITLES[key]}</span>
        <span className="section-head-right">
          {sectionTotals[key] !== undefined && <span className="section-total">{money(sectionTotals[key])}</span>}
          <span className="collapse-arrow" aria-hidden="true">{collapsed[key] ? '▸' : '▾'}</span>
        </span>
      </button>
      {!collapsed[key] && <div className="section-body">{body}</div>}
    </section>
  );

  // Each added item collapses under its own title inside its section.
  // Existing named items start collapsed (clean list); a newly added blank
  // item starts open so it can be filled in, then collapsed by its title.
  const itemCollapsed = (id: string, hasContent: boolean) => collapsedItems[id] ?? hasContent;
  const toggleItem = (id: string, hasContent: boolean) =>
    setCollapsedItems((c) => ({ ...c, [id]: !(c[id] ?? hasContent) }));
  const itemHead = (id: string, title: string, amount: number | string, hasContent: boolean) => (
    <button type="button" className="item-head" onClick={() => toggleItem(id, hasContent)} aria-expanded={!itemCollapsed(id, hasContent)}>
      <span className="item-title">{title}</span>
      <span className="section-head-right">
        <span className="item-total">{typeof amount === 'number' ? money(amount) : amount}</span>
        <span className="collapse-arrow" aria-hidden="true">{itemCollapsed(id, hasContent) ? '▸' : '▾'}</span>
      </span>
    </button>
  );

  const entryRows = (
    list: AppState['income'],
    fallbackTitle: string,
    onChange: (id: string, patch: Partial<AppState['income'][number]>) => void,
  ) =>
    list.map((e) => {
      const hasContent = !!(e.label.trim() || e.amount);
      return (
      <div className="item-card" key={e.id}>
        {itemHead(e.id, e.label.trim() || fallbackTitle, e.amount, hasContent)}
        {!itemCollapsed(e.id, hasContent) && (
        <div className="row item-body">
        <input
          aria-label="Label"
          value={e.label}
          onChange={(ev) => onChange(e.id, { label: ev.target.value })}
          placeholder="Label"
        />
        <input
          aria-label="Amount"
          type="number"
          value={e.amount || ''}
          onChange={(ev) => onChange(e.id, { amount: Number(ev.target.value) })}
          placeholder="0"
        />
        <label className="check">
          <input
            type="checkbox"
            checked={!!e.paid}
            onChange={(ev) => onChange(e.id, { paid: ev.target.checked })}
          />{' '}
          Paid
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={!!e.recurring}
            onChange={(ev) => onChange(e.id, { recurring: ev.target.checked })}
          />{' '}
          Every month
        </label>
        </div>
        )}
      </div>
      );
    });

  const addEntry = (sectionName: 'income' | 'essentials') => {
    const id = uid();
    setCollapsedItems((c) => ({ ...c, [id]: false }));
    update((d) => {
      d[sectionName].push({ id, label: '', amount: 0 });
      return d;
    });
  };

  // Lock screen: rendered INSTEAD of the app, never behind or beside it.
  // On the web build gate is 'web' and this branch never runs.
  if (isNative && gate === 'checking') {
    return (
      <main className="app">
        <header>
          <h1>AllinView</h1>
          <p className="tagline">See what&apos;s left to spend.</p>
        </header>
        <p role="status">Checking your membership…</p>
      </main>
    );
  }
  if (isNative && !PREVIEW_UNLOCK && gate === 'locked') {
    return (
      <main className="app">
        <header>
          <h1>AllinView</h1>
          <p className="tagline">See what&apos;s left to spend.</p>
        </header>
        <section className="card" aria-label="AllinView membership">
          <h2>AllinView membership</h2>
          <p>
            AllinView is a membership app. Your first month is free for everyone.
            After that, membership is {PREMIUM_PRICES.monthly}, or {PREMIUM_PRICES.yearly},
            to keep using AllinView. Nothing is free after the first month.
          </p>
          <p>Tap a plan to start your free month. You can cancel anytime in {STORE_SETTINGS}.</p>
          <div className="actions">
            <button disabled={gateBusy} onClick={() => void handleGatePurchase('monthly')}>Monthly — $0.99, first month free</button>
            <button disabled={gateBusy} onClick={() => void handleGatePurchase('yearly')}>Yearly — $11.99, first month free</button>
            <button disabled={gateBusy} onClick={() => void handleGateRestore()}>Restore purchases</button>
            <button disabled={gateBusy} onClick={() => void recheckGate()}>Check again</button>
          </div>
          <p className="hint">Membership is billed through {STORE_NAME}. Subscriptions renew automatically unless cancelled in {STORE_SETTINGS}. If you already subscribed on another device, tap “Restore purchases”.</p>
          {notice && <p className="notice" role="status">{notice}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="app">
      <header>
        <h1>AllinView</h1>
        <p className="tagline">See what&apos;s left to spend.</p>
        {saved?.savedAt && <p className="saved-note">Last saved on this device: {new Date(saved.savedAt).toLocaleString()}</p>}
      </header>

      {/* AGREED SUMMARY SCREEN */}
      <section className="summary" aria-label="Summary">
        <details>
          <summary>What paying off your debts gets you</summary>
          <p>When a debt is gone, its monthly payment is yours again — for savings, or for breathing room.</p>
        </details>
        <div className="grid3">
          <div><span>Total income / month</span><strong>{money(totalIncome)}</strong></div>
          <div className="red"><span>Essential expenses / month</span><strong>−{money(totalEssentials)}</strong></div>
          <div><span>Balance after essentials</span><strong>{money(balance)}</strong></div>
          <div className="red"><span>Monthly debt payment</span><strong>−{money(monthlyDebtPayment)}</strong></div>
          <div className="green"><span>Savings per month</span><strong>{money(savingsPerMonth)}</strong></div>
          <div className={`oval ${disposable >= 0 ? 'green positive' : 'negative'}`}><span>Disposable income</span><strong>{disposable < 0 ? `−${money(-disposable)}` : money(disposable)}</strong></div>
          <div className="red"><span>Total debt</span><strong>{money(totalDebt)}</strong></div>
          <div><span>Your debt-free date</span><strong>{debtFreeDate(months)}</strong></div>
        </div>
        {/* One clean progress bar per labeled savings item (Clare, Dec 29, 2026) */}
        {[
          { id: 'emergency-fund', label: draft.emergencyFundLabel?.trim() || 'Emergency fund', saved: draft.emergencyFundSaved, target: draft.emergencyFundTarget, monthly: efMonthly },
          ...draft.savingsGoals.map((g) => ({ id: g.id, label: g.label.trim() || 'New savings', saved: g.saved, target: g.target, monthly: monthlyFor(g.target, g.saved, g.monthlyAmount) })),
        ].filter((x) => x.target > 0 || x.saved > 0).map((x) => {
          const pct = x.target > 0 ? Math.min(100, Math.round((x.saved / x.target) * 100)) : 0;
          return (
            <div className="ef" key={x.id}>
              <span>{x.label} progress — {pct}%</span>
              <strong>{money(x.saved)} of {money(x.target)} saved</strong>
              <span>{money(x.monthly)}/mo</span>
              <progress value={pct} max={100} />
            </div>
          );
        })}
        <div className="total-saved">
          <span>Total savings available</span>
          <strong>{money(totalSaved)} saved of {money(totalSavingsGoal)} in goals</strong>
          <small>All your labeled savings goals added together</small>
        </div>
        {allDebtsPaid && (
          <div className="celebration" role="status">
            🎉 Debt free! Every debt in your list is marked paid.
          </div>
        )}
        <p className="manual-note">Saved automatically on this device.</p>
      </section>

      {notice && <p className="notice" role="status">{notice}</p>}

      {section('income', (
        <>
          {entryRows(draft.income, 'New income', (id, patch) =>
            update((d) => {
              const e = d.income.find((x) => x.id === id);
              if (e) Object.assign(e, patch);
              return d;
            }),
          )}
          <div className="actions">
            <button onClick={() => addEntry('income')}>Add income</button>
            <button onClick={() => bulkMarkPaid('income')}>Mark all paid</button>
          </div>
        </>
      ))}

      {section('essentials', (
        <>
          {entryRows(draft.essentials, 'New expense', (id, patch) =>
            update((d) => {
              const e = d.essentials.find((x) => x.id === id);
              if (e) Object.assign(e, patch);
              return d;
            }),
          )}
          <div className="actions">
            <button onClick={() => addEntry('essentials')}>Add expense</button>
            <button onClick={() => bulkMarkPaid('essentials')}>Mark all paid</button>
          </div>
        </>
      ))}

      {section('savings', (
        <>
          <p className="hint"><strong>Total savings goals: {money(totalSavingsGoal)} • Saved so far: {money(totalSaved)}</strong></p>
          <p className="hint">Tap a savings title to open or collapse it. Add as many labeled savings as you like — for example Emergency fund, Travel, or Leisure.</p>
          <div className="item-card">
            {itemHead('emergency-fund', draft.emergencyFundLabel?.trim() || 'Emergency fund', `${money(draft.emergencyFundSaved)} of ${money(draft.emergencyFundTarget)}`, !!(draft.emergencyFundTarget || draft.emergencyFundSaved || draft.emergencyFundMonthly))}
            {!itemCollapsed('emergency-fund', !!(draft.emergencyFundTarget || draft.emergencyFundSaved || draft.emergencyFundMonthly)) && (
            <div className="item-body savings-fields">
              <label>Label
                <input aria-label="Savings label" value={draft.emergencyFundLabel ?? 'Emergency fund'}
                  onChange={(ev) => update((d) => { d.emergencyFundLabel = ev.target.value; return d; })} placeholder="Emergency fund" />
              </label>
              <label>Goal total
                <input aria-label="Goal total" type="number" value={draft.emergencyFundTarget || ''}
                  onChange={(ev) => update((d) => { d.emergencyFundTarget = Number(ev.target.value); return d; })} placeholder="Goal total" />
              </label>
              <label>Saved so far
                <input aria-label="Saved so far" type="number" value={draft.emergencyFundSaved || ''}
                  onChange={(ev) => update((d) => { d.emergencyFundSaved = Number(ev.target.value); return d; })} placeholder="Saved so far" />
              </label>
              <label>Monthly savings
                <input aria-label="Monthly savings" type="number" value={draft.emergencyFundMonthly ?? ''}
                  onChange={(ev) => update((d) => { d.emergencyFundMonthly = ev.target.value === '' ? undefined : Number(ev.target.value); return d; })} placeholder="Monthly savings" />
              </label>
              {draft.emergencyFundMonthly === undefined && draft.emergencyFundTarget > draft.emergencyFundSaved && (
                <p className="hint">Auto monthly: {money((draft.emergencyFundTarget - draft.emergencyFundSaved) / 12)}/mo. Type your own amount to change it.</p>
              )}
              <progress value={efPct} max={100} /> <span>{efPct}% funded</span>
            </div>
            )}
          </div>
          {draft.savingsGoals.map((g) => {
            const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
            const hasContent = !!(g.label.trim() || g.target || g.saved || g.monthlyAmount);
            const patchGoal = (patch: Partial<typeof g>) =>
              update((d) => { const x = d.savingsGoals.find((y) => y.id === g.id); if (x) Object.assign(x, patch); return d; });
            return (
              <div className="goal item-card" key={g.id}>
                {itemHead(g.id, g.label.trim() || 'New savings', `${money(g.saved)} of ${money(g.target)}`, hasContent)}
                {!itemCollapsed(g.id, hasContent) && (
                <div className="item-body savings-fields">
                  <label>Label
                    <input aria-label="Savings label" value={g.label}
                      onChange={(ev) => patchGoal({ label: ev.target.value })} placeholder="Travel, Leisure…" />
                  </label>
                  <label>Goal total
                    <input aria-label="Goal total" type="number" value={g.target || ''}
                      onChange={(ev) => patchGoal({ target: Number(ev.target.value) })} placeholder="Goal total" />
                  </label>
                  <label>Saved so far
                    <input aria-label="Saved so far" type="number" value={g.saved || ''}
                      onChange={(ev) => patchGoal({ saved: Number(ev.target.value) })} placeholder="Saved so far" />
                  </label>
                  <label>Monthly savings
                    <input aria-label="Monthly savings" type="number" value={g.monthlyAmount ?? ''}
                      onChange={(ev) => patchGoal({ monthlyAmount: ev.target.value === '' ? undefined : Number(ev.target.value) })} placeholder="Monthly savings" />
                  </label>
                  {g.monthlyAmount === undefined && g.target > g.saved && (
                    <p className="hint">Auto monthly: {money((g.target - g.saved) / 12)}/mo. Type your own amount to change it.</p>
                  )}
                  <progress value={pct} max={100} /> <span>{pct}% funded</span>
                </div>
                )}
              </div>
            );
          })}
          <button onClick={() => { const id = uid(); setCollapsedItems((c) => ({ ...c, [id]: false })); update((d) => { d.savingsGoals.push({ id, label: '', target: 0, saved: 0 }); return d; }); }}>Add another savings</button>
        </>
      ))}

      {section('debts', (
        <>
          <p className="hint">Tap a debt title to open or collapse it. Debts are paid smallest-first.</p>
          {draft.debts.map((d) => {
            const hasContent = !!(d.label.trim() || d.balance || d.monthlyPayment);
            return (
            <div className="item-card" key={d.id}>
              {itemHead(d.id, d.label.trim() || 'New debt', d.balance, hasContent)}
              {!itemCollapsed(d.id, hasContent) && (
              <div className="row debt-row item-body">
              <input aria-label="Debt name" value={d.label}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.label = ev.target.value; return x; })} placeholder="Debt" />
              <input aria-label="Balance" type="number" value={d.balance || ''}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.balance = Number(ev.target.value); return x; })} placeholder="Balance" />
              <input aria-label="APR percent" type="number" value={d.aprPercent || ''}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.aprPercent = Number(ev.target.value); return x; })} placeholder="APR %" />
              <input aria-label="Monthly payment" type="number" value={d.monthlyPayment || ''}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.monthlyPayment = Number(ev.target.value); return x; })} placeholder="Payment / mo" />
              <label className="check">
                <input type="checkbox" checked={!!d.paid}
                  onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.paid = ev.target.checked; return x; })} /> Paid off
              </label>
              </div>
              )}
            </div>
            );
          })}
          <div className="actions">
            <button onClick={() => { const id = uid(); setCollapsedItems((c) => ({ ...c, [id]: false })); update((d) => { d.debts.push({ id, label: '', balance: 0, aprPercent: 0, monthlyPayment: 0 }); return d; }); }}>Add debt</button>
            <button onClick={() => update((d) => { d.debts.forEach((x) => { x.paid = true; }); return d; })}>Mark all debts paid</button>
          </div>
        </>
      ))}

      {section('split', (
        <p>
          Of your total income ({money(totalIncome)}): main {money(totalIncome * 0.75)} (75%), investments {money(totalIncome * 0.15)} (15%), savings {money(totalIncome * 0.1)} (10%).
          Information only — this does not move any money.
        </p>
      ))}

      {section('premium', (
        <>
          <p>First month free on both plans. Then {PREMIUM_PRICES.monthly}, or {PREMIUM_PRICES.yearly}. Cancel anytime.</p>
          <div className="actions">
            <button onClick={async () => { const r = await purchase('monthly'); setNotice(r.reason); }}>Monthly — $0.99</button>
            <button onClick={async () => { const r = await purchase('yearly'); setNotice(r.reason); }}>Yearly — $11.99</button>
            <button onClick={async () => { const r = await restorePurchases(); setNotice(r.reason); }}>Restore purchases</button>
          </div>
          <p className="hint">Premium is billed through {STORE_NAME}. Subscriptions renew automatically unless cancelled in {STORE_SETTINGS}.</p>
        </>
      ))}

      {section('data', (
        <>
          <p>Your entries live on this device only. Nothing is sent to a server by this app.</p>
          <div className="actions">
            <button onClick={handleExport}>Export (download file)</button>
            <button onClick={() => fileRef.current?.click()}>Import (choose file)</button>
            <button onClick={rolloverMonth}>Roll over to next month</button>
            <button onClick={undo} disabled={undoStack.length === 0}>Undo last change</button>
            <button onClick={async () => { await eraseSaved(); setSaved(null); setPreviewExample(false); setDraft(blank()); setNotice('Saved entries erased from this device.'); }}>Erase saved entries</button>
            <button onClick={requestReminderPermission}>Allow reminders</button>
            <button onClick={loadExample}>Load example numbers</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void handleImportFile(f); ev.target.value = ''; }} />
          {previewExample && <p className="hint">Example numbers shown. They are not saved unless you edit them.</p>}
          <p className="hint">Reminders: in the app, “Allow reminders” schedules a native local notification on this device. On the web, reminders stay in-app.</p>
        </>
      ))}

      {section('help', (
        <ul>
          <li>Your numbers save automatically on this device as you type. To delete them, use “Erase saved entries” under Your data.</li>
          <li>Debts are listed smallest-first. Mark a debt “Paid off” when it is gone.</li>
          <li>“Every month” items roll forward when you tap “Roll over to next month”.</li>
          <li>Export downloads a file you can keep or move to another device. Import reads that file back.</li>
          <li>Privacy policy: <a href={PRIVACY_URL}>AllinView Privacy Policy</a>. Terms of use: <a href={TERMS_URL}>{TERMS_LABEL}</a>.</li>
        </ul>
      ))}

      {section('feedback', (
        <FeedbackForm onSent={() => setNotice('Feedback saved on this device only. It is not sent anywhere in this rebuild step.')} />
      ))}
    </main>
  );
}

function FeedbackForm({ onSent }: { onSent: () => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');
  const [name, setName] = useState('');
  return (
    <form onSubmit={async (ev) => {
      ev.preventDefault();
      // Stored on-device only in this step (Capacitor Preferences on iOS, localStorage on web);
      // a real backend endpoint is a later decision.
      const existing = JSON.parse((await storageGet('allinview:feedback')) ?? '[]') as unknown[];
      await storageSet('allinview:feedback', JSON.stringify([...existing, { a, b, c, name, at: new Date().toISOString() }]));
      setA(''); setB(''); setC(''); setName('');
      onSent();
    }}>
      <label>What works well?<textarea value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>What is confusing?<textarea value={b} onChange={(e) => setB(e.target.value)} /></label>
      <label>What would you change?<textarea value={c} onChange={(e) => setC(e.target.value)} /></label>
      <label>Your name (optional)<input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <button type="submit">Send feedback</button>
      <p className="hint">In this rebuild step, feedback is saved on this device only and is not emailed or uploaded.</p>
    </form>
  );
}
