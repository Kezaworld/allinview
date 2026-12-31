import { useEffect, useRef, useState } from 'react';
import type { AppState } from './lib/types';
import { BLANK_STATE, EXAMPLE_STATE, uid } from './lib/types';
import { loadSaved, save, eraseSaved, exportJson, importJson, blank } from './lib/store';
import { monthsToDebtFree, debtFreeDate, money } from './lib/payoff';
import { PREMIUM_PRICES, FREE_TRIAL, purchase, restorePurchases, getEntitlement, STORE_NAME, STORE_SETTINGS, PRIVACY_URL, TERMS_URL, TERMS_LABEL } from './lib/storekit';
import { requestReminder, cancelReminder, hasScheduledReminder, storageGet, storageSet, isNative } from './lib/native';
import './App.css';

type SectionKey = 'income' | 'essentials' | 'savings' | 'debts' | 'split' | 'tips' | 'premium' | 'data' | 'help' | 'feedback';

const SECTION_TITLES: Record<SectionKey, string> = {
  income: 'Money in',
  essentials: 'Essential expenses',
  savings: 'Savings',
  debts: 'Debts',
  split: 'Your money split · 75 · 15 · 10',
  tips: 'Tips',
  premium: 'Premium',
  data: 'Your data',
  help: 'Help',
  feedback: 'Feedback',
};


const LOGO_SRC = 'data:image/png;base64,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';
function BrandHeader() {
  return (
    <header className="brand-header">
      <img className="brand-logo" src={LOGO_SRC} alt="" aria-hidden="true" />
      <div className="brand-text">
        <h1>AllinView</h1>
      </div>
    </header>
  );
}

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
  // On app open every collapsible section starts collapsed (Clare, Dec 31,
  // 2026) — she opens what she wants to review herself.
  const [collapsed, setCollapsed] = useState<Partial<Record<SectionKey, boolean>>>({
    income: true,
    essentials: true,
    savings: true,
    debts: true,
    split: true,
    premium: true,
    tips: true,
    data: true,
    help: true,
    feedback: true,
  });
  const [collapsedItems, setCollapsedItems] = useState<Record<string, boolean>>({});
  const [savingProgressOpen, setSavingProgressOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<AppState[]>([]);
  const [notice, setNotice] = useState('');
  const [previewExample, setPreviewExample] = useState(false);
  const [showEraseConfirm, setShowEraseConfirm] = useState(false);
  const [reminderScheduled, setReminderScheduled] = useState(false);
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
  // Snowball order (Clare, Dec 31, 2026): debts always display smallest
  // balance first, largest last, re-sorting automatically as amounts are
  // entered or edited. A brand-new blank debt stays at the end while it
  // is being filled in, and paid-off debts settle at the bottom.
  const sortedDebts = [...draft.debts].sort((a, b) => {
    const rank = (d: typeof a) => (d.paid ? 2 : !d.label.trim() && !d.balance && !d.monthlyPayment ? 1 : 0);
    return rank(a) - rank(b) || a.balance - b.balance;
  });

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

  // A reminder scheduled in an earlier session (or before an update) is
  // still pending on the device — check on open so "Remove reminder"
  // shows whenever one is actually scheduled (Clare, Dec 31, 2026).
  useEffect(() => {
    let cancelled = false;
    void hasScheduledReminder().then((scheduled) => {
      if (!cancelled) setReminderScheduled(scheduled);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const requestReminderPermission = async () => {
    // Native build: Capacitor LocalNotifications. Web build: browser permission, in-app reminders.
    const result = await requestReminder('AllinView', 'Check your money plan today.');
    setReminderScheduled(result.scheduled);
    setNotice(result.message);
  };

  const removeReminder = async () => {
    const result = await cancelReminder();
    setReminderScheduled(result.scheduled);
    setNotice(result.message);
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
  // Every item starts collapsed on app open (Clare, Dec 31, 2026); only a
  // newly added blank item opens (add buttons set it explicitly) so it can
  // be filled in, then collapsed by its title.
  const itemCollapsed = (id: string, _hasContent?: boolean) => collapsedItems[id] ?? true;
  const toggleItem = (id: string, _hasContent?: boolean) =>
    setCollapsedItems((c) => ({ ...c, [id]: !(c[id] ?? true) }));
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
          type="number" step="0.01" inputMode="decimal"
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
        <BrandHeader />
        <p role="status">Checking your membership…</p>
      </main>
    );
  }
  if (isNative && !PREVIEW_UNLOCK && gate === 'locked') {
    return (
      <main className="app">
        <BrandHeader />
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
      <BrandHeader />

      {/* AGREED SUMMARY SCREEN */}
      <section className="summary" aria-label="Summary View">
        <h2 className="summary-title">Summary View</h2>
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
        <button type="button" className={`saving-progress-head${!savingProgressOpen && !allDebtsPaid ? ' closed' : ''}`} aria-expanded={savingProgressOpen} onClick={() => setSavingProgressOpen((v) => !v)}>
          <span>SAVING PROGRESS</span>
          <strong>{money(totalSaved)} saved</strong>
          <span className="collapse-arrow" aria-hidden="true">{savingProgressOpen ? '▾' : '▸'}</span>
        </button>
        {savingProgressOpen && (
          <>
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
          </>
        )}
        {allDebtsPaid && (
          <div className="celebration" role="status">
            🎉 Debt free! Every debt in your list is marked paid.
          </div>
        )}
      </section>

      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          {reminderScheduled && (
            <button type="button" className="remove-reminder" onClick={removeReminder}>
              Remove reminder
            </button>
          )}
        </div>
      )}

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
                <input aria-label="Goal total" type="number" step="0.01" inputMode="decimal" value={draft.emergencyFundTarget || ''}
                  onChange={(ev) => update((d) => { d.emergencyFundTarget = Number(ev.target.value); return d; })} placeholder="Goal total" />
              </label>
              <label>Saved so far
                <input aria-label="Saved so far" type="number" step="0.01" inputMode="decimal" value={draft.emergencyFundSaved || ''}
                  onChange={(ev) => update((d) => { d.emergencyFundSaved = Number(ev.target.value); return d; })} placeholder="Saved so far" />
              </label>
              <label>Monthly savings
                <input aria-label="Monthly savings" type="number" step="0.01" inputMode="decimal" value={draft.emergencyFundMonthly ?? ''}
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
                    <input aria-label="Goal total" type="number" step="0.01" inputMode="decimal" value={g.target || ''}
                      onChange={(ev) => patchGoal({ target: Number(ev.target.value) })} placeholder="Goal total" />
                  </label>
                  <label>Saved so far
                    <input aria-label="Saved so far" type="number" step="0.01" inputMode="decimal" value={g.saved || ''}
                      onChange={(ev) => patchGoal({ saved: Number(ev.target.value) })} placeholder="Saved so far" />
                  </label>
                  <label>Monthly savings
                    <input aria-label="Monthly savings" type="number" step="0.01" inputMode="decimal" value={g.monthlyAmount ?? ''}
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
          <p className="hint">Tap a debt title to open or collapse it. Debts are automatically in snowball order — smallest amount first, largest last.</p>
          {sortedDebts.map((d) => {
            const hasContent = !!(d.label.trim() || d.balance || d.monthlyPayment);
            return (
            <div className="item-card" key={d.id}>
              {itemHead(d.id, (d.label.trim() || 'New debt') + (d.paid ? ' · Paid ✓' : ''), d.balance, hasContent)}
              {!itemCollapsed(d.id, hasContent) && (
              <div className="row debt-row item-body">
              <input aria-label="Debt name" value={d.label}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.label = ev.target.value; return x; })} placeholder="Debt" />
              <input aria-label="Balance" type="number" step="0.01" inputMode="decimal" value={d.balance || ''}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.balance = Number(ev.target.value); return x; })} placeholder="Balance" />
              <input aria-label="APR percent" type="number" step="0.01" inputMode="decimal" value={d.aprPercent || ''}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.aprPercent = Number(ev.target.value); return x; })} placeholder="APR %" />
              <input aria-label="Monthly payment" type="number" step="0.01" inputMode="decimal" value={d.monthlyPayment || ''}
                onChange={(ev) => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.monthlyPayment = Number(ev.target.value); return x; })} placeholder="Payment / mo" />
              <button type="button" className={d.paid ? 'mark-paid is-paid' : 'mark-paid'} aria-pressed={!!d.paid}
                onClick={() => update((x) => { const y = x.debts.find((z) => z.id === d.id); if (y) y.paid = !y.paid; return x; })}>
                {d.paid ? 'Paid ✓ — Mark unpaid' : 'Mark paid'}
              </button>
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
          Of your total income ({money(totalIncome)}): main {money(totalIncome * 0.75)} (<span className="split-percent">75%</span>), investments {money(totalIncome * 0.15)} (<span className="split-percent">15%</span>), savings {money(totalIncome * 0.1)} (<span className="split-percent">10%</span>).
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

      {section('tips', (
        <div className="tips-content">
          <h3>When you eliminate a debt, here is what you actually gain:</h3>
          <ul>
            <li><strong>Freedom:</strong> Your monthly income stops belonging to past purchases and lenders. Every cleared payment turns back into cash flow you control.</li>
            <li><strong>Peace:</strong> Fewer due dates, balances, and interest charges mean less background stress and simpler monthly budgeting.</li>
            <li><strong>Wealth:</strong> Money that used to cover interest charges can go straight toward compounding in savings or investments instead.</li>
            <li><strong>Security:</strong> With lower fixed monthly obligations, your baseline cost of living drops—making it much easier to weather unexpected expenses or income changes.</li>
            <li><strong>Options:</strong> Having breathing room in your budget lets you make choices based on what you want (travel, career moves, big goals) rather than what your bills dictate.</li>
          </ul>
          <h3>Practical Tips to Pay It Off Faster</h3>
          <ol>
            <li>
              <strong>List every balance in one place.</strong>
              <ul>
                <li><strong>A)</strong> List every single monthly expense. Doesn't matter how small. It all adds up in the end.</li>
                <li><strong>B)</strong> Write down each debt's balance, minimum payment, and interest rate (APR) so you have a clear picture of what you're working with.</li>
              </ul>
            </li>
            <li>
              <strong>Pick a payoff order.</strong>
              <ul>
                <li><strong>Debt Snowball:</strong> Pay minimums on everything, then put every extra dollar toward the smallest balance first. Clearing an account quickly frees up its monthly payment and builds momentum.</li>
                <li><strong>Debt Avalanche:</strong> Pay minimums on everything, then put every extra dollar toward the highest APR first. This saves the most money on interest over time.</li>
              </ul>
            </li>
            <li><strong>Roll payments forward.</strong> When one debt hits $0.00, don't let that freed-up monthly payment disappear into everyday spending—redirect it straight into the next debt until all of them are gone.</li>
            <li><strong>Track your progress visually.</strong> Seeing a balance shrink or a payoff bar fill up reinforces the habit and keeps you motivated when progress feels slow.</li>
          </ol>
          <h3>Self-Love</h3>
          <p>While you're working hard to pay off your debt, don't forget to pour a little love into yourself. You deserve care, joy, and happiness along the way. <strong>Life is for the living.</strong></p>
          <p><strong>Example:</strong></p>
          <ul>
            <li><strong>A)</strong> You could get a massage to de-stress</li>
            <li><strong>B)</strong> Go to a nice restaurant</li>
            <li><strong>C)</strong> Buy something nice</li>
          </ul>
        </div>
      ))}

      {section('data', (
        <>
          <p>Your entries live on this device only. Nothing is sent to a server by this app.</p>
          <div className="actions">
            <button onClick={handleExport}>Export (download file)</button>
            <button onClick={() => fileRef.current?.click()}>Import (choose file)</button>
            <button onClick={rolloverMonth}>Roll over to next month</button>
            <button onClick={undo} disabled={undoStack.length === 0}>Undo last change</button>
            <button onClick={() => setShowEraseConfirm(true)}>Erase saved entries</button>
            <button onClick={requestReminderPermission}>Allow reminders</button>
            {reminderScheduled && (
              <button type="button" className="remove-reminder" onClick={removeReminder}>
                Remove reminder
              </button>
            )}
            <button onClick={loadExample}>Load example numbers</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void handleImportFile(f); ev.target.value = ''; }} />
          {previewExample && <p className="hint">Example numbers shown. They are not saved unless you edit them.</p>}
          <p className="hint">Reminders: in the app, “Allow reminders” schedules a native local notification on this device. Tap “Remove reminder” to cancel it. On the web, reminders stay in-app.</p>
        </>
      ))}

      {section('help', (
        <ul>
          <li>Your numbers save automatically on this device as you type. To delete them, use “Erase saved entries” under Your data.</li>
          <li>Debts are listed smallest-first. Open a debt and tap “Mark paid” when it is gone; tap “Mark unpaid” to undo.</li>
          <li>“Every month” items roll forward when you tap “Roll over to next month”.</li>
          <li>Export downloads a file you can keep or move to another device. Import reads that file back.</li>
          <li>Privacy policy: <a href={PRIVACY_URL}>AllinView Privacy Policy</a>. Terms of use: <a href={TERMS_URL}>{TERMS_LABEL}</a>.</li>
        </ul>
      ))}

      {section('feedback', (
        <FeedbackForm onSent={() => setNotice('Feedback saved on this device only. It is not sent anywhere in this rebuild step.')} />
      ))}

      {showEraseConfirm && (
        <div className="confirm-overlay" onClick={() => setShowEraseConfirm(false)}>
          <div
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="erase-confirm-title"
            onClick={(ev) => ev.stopPropagation()}
          >
            <p id="erase-confirm-title" className="confirm-question">
              Are you sure you want to delete this information?
            </p>
            <div className="confirm-actions">
              <button type="button" onClick={() => setShowEraseConfirm(false)}>No</button>
              <button
                type="button"
                className="confirm-yes"
                onClick={async () => {
                  setShowEraseConfirm(false);
                  await eraseSaved();
                  setSaved(null);
                  setPreviewExample(false);
                  setDraft(blank());
                  setNotice('Saved entries erased from this device.');
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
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
