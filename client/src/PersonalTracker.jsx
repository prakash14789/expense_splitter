import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, categoryLabel, formatShortDate, rupees, toPaise } from './api.js';
import { Toast } from './FunFX.jsx';

const CATEGORIES = ['Food', 'Travel', 'Bills', 'Shopping', 'Health', 'Other'];

const QUICK_PICKS = [
  { label: '☕ Coffee ₹60', description: 'Coffee', amount: '60', category: 'Food' },
  { label: '🚇 Metro ₹40', description: 'Metro', amount: '40', category: 'Travel' },
  { label: '🍱 Lunch ₹180', description: 'Lunch', amount: '180', category: 'Food' },
  { label: '🛒 Groceries ₹350', description: 'Groceries', amount: '350', category: 'Shopping' },
];

const CATEGORY_COLORS = {
  Food: '#f59e0b',
  Travel: '#0ea5e9',
  Bills: '#6366f1',
  Shopping: '#ec4899',
  Health: '#10b981',
  Other: '#64748b',
};

const todayInputValue = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const currentMonthValue = () => todayInputValue().slice(0, 7);

export default function PersonalTracker({ user, onUserUpdate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [spentAt, setSpentAt] = useState(todayInputValue);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const [filterCat, setFilterCat] = useState('All');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [budgetInput, setBudgetInput] = useState(() =>
    user?.monthlyBudget ? String(user.monthlyBudget / 100) : ''
  );
  const [savingBudget, setSavingBudget] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2400);
  };

  const load = useCallback(() => {
    setLoading(true);
    api('/personal-expenses')
      .then((data) => {
        setItems(data);
        setError('');
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(x) {
    setEditing(x);
    setDescription(x.description);
    setAmount(String(x.amount / 100));
    setCategory(x.category || 'Other');
    const d = new Date(x.spentAt || x.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setSpentAt(key);
  }

  function cancelEdit() {
    setEditing(null);
    setDescription('');
    setAmount('');
    setCategory('Food');
    setSpentAt(todayInputValue());
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    const body = { description, amount: toPaise(amount), category, spentAt };
    try {
      if (editing) {
        await api(`/personal-expenses/${editing._id}`, 'PUT', body);
        showToast('✨ Expense updated!');
        cancelEdit();
      } else {
        await api('/personal-expenses', 'POST', body);
        setDescription('');
        setAmount('');
        showToast('✨ Expense logged!');
      }
      setError('');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setBusyId(id);
    try {
      await api(`/personal-expenses/${id}`, 'DELETE');
      setItems((prev) => prev.filter((x) => x._id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleSaveBudget(e) {
    e.preventDefault();
    setSavingBudget(true);
    setError('');
    try {
      const paise = Number(budgetInput) > 0 ? toPaise(budgetInput) : 0;
      const data = await api('/auth/budget', 'PUT', { monthlyBudget: paise });
      onUserUpdate?.(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingBudget(false);
    }
  }

  const stats = useMemo(() => {
    const now = new Date();
    const todayKey = todayInputValue();
    const [selY, selM] = selectedMonth.split('-').map(Number);
    const isCurrentMonth = selY === now.getFullYear() && selM - 1 === now.getMonth();
    const daysInMonth = new Date(selY, selM, 0).getDate();
    const elapsedDays = isCurrentMonth ? now.getDate() : daysInMonth;

    let todayTotal = 0;
    let monthTotal = 0;
    let allTotal = 0;
    const byCategory = {};

    for (const item of items) {
      allTotal += item.amount;
      const d = new Date(item.spentAt || item.createdAt);
      const itemKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (itemKey === todayKey) todayTotal += item.amount;
      if (d.getFullYear() === selY && d.getMonth() === selM - 1) {
        monthTotal += item.amount;
        const cat = item.category || 'Other';
        byCategory[cat] = (byCategory[cat] || 0) + item.amount;
      }
    }

    const avgDaily = Math.round(monthTotal / Math.max(1, elapsedDays));
    const projectedMonth = avgDaily * daysInMonth;
    const categoryRows = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

    return {
      todayTotal,
      monthTotal,
      allTotal,
      avgDaily,
      dayOfMonth: elapsedDays,
      projectedMonth,
      categoryRows,
    };
  }, [items, selectedMonth]);

  const budgetPaise = user?.monthlyBudget || 0;
  const budgetPct = budgetPaise > 0 ? Math.min(100, Math.round((stats.monthTotal / budgetPaise) * 100)) : 0;
  const overBudget = budgetPaise > 0 && stats.monthTotal > budgetPaise;
  const overPace = budgetPaise > 0 && stats.projectedMonth > budgetPaise;

  const filteredItems = useMemo(() => {
    const [selY, selM] = selectedMonth.split('-').map(Number);
    return items.filter((x) => {
      const d = new Date(x.spentAt || x.createdAt);
      const inMonth = d.getFullYear() === selY && d.getMonth() === selM - 1;
      const inCat = filterCat === 'All' || (x.category || 'Other') === filterCat;
      return inMonth && inCat;
    });
  }, [items, filterCat, selectedMonth]);

  return (
    <div>
      <Toast message={toast} />
      {error && <p className="alert-error">{error}</p>}

      <div className="month-bar">
        <label className="month-picker-label">
          <span className="field-label">Viewing month</span>
          <input
            className="input month-input"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value || currentMonthValue())}
          />
        </label>
      </div>

      <div className="stats-strip stats-strip-4">
        <div className="stat-card">
          <div className="stat-label">Today</div>
          <div className="stat-value">{rupees(stats.todayTotal)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">This month</div>
          <div className="stat-value">{rupees(stats.monthTotal)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg. daily usage</div>
          <div className="stat-value">{rupees(stats.avgDaily)}</div>
          <div className="stat-sub">over {stats.dayOfMonth} days</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total tracked</div>
          <div className="stat-value">{rupees(stats.allTotal)}</div>
          <div className="stat-sub">{items.length} entries</div>
        </div>
      </div>

      <section className="card budget-card">
        <div className="budget-top">
          <div>
            <h2 className="card-title">Monthly budget &amp; pace</h2>
            <p className="card-subtitle">
              {budgetPaise > 0
                ? `${rupees(stats.monthTotal)} of ${rupees(budgetPaise)} used this month (${budgetPct}%)`
                : 'Set a monthly limit to track whether your daily pace is on target.'}
            </p>
          </div>

          <form className="budget-form" onSubmit={handleSaveBudget}>
            <div className="input-prefix-wrap budget-input-wrap">
              <span className="input-prefix">₹</span>
              <input
                className="input"
                type="number"
                min="0"
                step="1"
                placeholder="Monthly limit"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
              />
            </div>
            <button className="btn btn-secondary btn-sm" disabled={savingBudget}>
              {savingBudget ? 'Saving...' : 'Save budget'}
            </button>
          </form>
        </div>

        {budgetPaise > 0 && (
          <div className="budget-meter-wrap">
            <div className="cat-track">
              <div
                className="cat-fill"
                style={{
                  width: `${budgetPct}%`,
                  backgroundColor: overBudget ? '#dc2626' : overPace ? '#f59e0b' : '#059669',
                }}
              />
            </div>
            <div className="budget-meta">
              <span className={`badge ${overBudget ? 'badge-danger' : overPace ? 'badge-warn' : 'badge-good'}`}>
                {overBudget
                  ? `Over budget by ${rupees(stats.monthTotal - budgetPaise)}`
                  : overPace
                    ? `Over pace · Projected ${rupees(stats.projectedMonth)}`
                    : `On track · Projected ${rupees(stats.projectedMonth)}`}
              </span>
              {!overBudget && (
                <span className="field-hint">
                  {rupees(budgetPaise - stats.monthTotal)} remaining this month
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="home-grid">
        <div className="stack">
          <section className={`card ${editing ? 'form-editing' : ''}`}>
            <div className="card-header">
              <div>
                <h2 className="card-title">{editing ? 'Edit expense' : 'Log personal expense'}</h2>
                <p className="card-subtitle">
                  {editing ? 'Update the details below.' : 'Track your own daily spending.'}
                </p>
              </div>
              {editing && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
            </div>

            <div className="quick-picks" aria-label="Quick fill">
              {QUICK_PICKS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  className="quick-pick-chip"
                  onClick={() => {
                    setDescription(q.description);
                    setAmount(q.amount);
                    setCategory(q.category);
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>

            <form className="form-stack" onSubmit={handleSubmit}>
              <label className="field">
                <span className="field-label">Description</span>
                <input
                  className="input"
                  placeholder="e.g. Coffee, Metro card, Lunch"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={100}
                  required
                />
              </label>

              <div className="form-row-2">
                <label className="field">
                  <span className="field-label">Amount</span>
                  <div className="input-prefix-wrap">
                    <span className="input-prefix">₹</span>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                    />
                  </div>
                </label>

                <label className="field">
                  <span className="field-label">Category</span>
                  <select
                    className="select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="field">
                <span className="field-label">Date</span>
                <input
                  className="input"
                  type="date"
                  value={spentAt}
                  onChange={(e) => setSpentAt(e.target.value)}
                  required
                />
              </label>

              <div className="btn-row">
                <button className="btn btn-primary btn-full" disabled={submitting}>
                  {submitting ? 'Saving...' : editing ? 'Save changes' : 'Add expense'}
                </button>
                {editing && (
                  <button type="button" className="btn btn-secondary" onClick={cancelEdit}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          {stats.categoryRows.length > 0 && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Spending by category</h2>
                  <p className="card-subtitle">Share of total tracked spend</p>
                </div>
              </div>

              <div className="cat-bars">
                {stats.categoryRows.map(([cat, total]) => {
                  const pct = stats.allTotal > 0 ? Math.round((total / stats.allTotal) * 100) : 0;
                  return (
                    <div key={cat} className="cat-bar-row">
                      <div className="cat-bar-top">
                        <span className="cat-bar-name">
                          <span
                            className="cat-dot"
                            style={{ backgroundColor: CATEGORY_COLORS[cat] || '#64748b' }}
                          />
                          {categoryLabel(cat)}
                        </span>
                        <span className="cat-bar-val">
                          {rupees(total)} <span className="cat-bar-pct">({pct}%)</span>
                        </span>
                      </div>
                      <div className="cat-track">
                        <div
                          className="cat-fill"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: CATEGORY_COLORS[cat] || '#64748b',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Personal history</h2>
              <p className="card-subtitle">
                {filteredItems.length} {filteredItems.length === 1 ? 'expense' : 'expenses'}
              </p>
            </div>
          </div>

          <div className="filter-pills" role="group" aria-label="Filter by category">
            {['All', ...CATEGORIES].map((c) => (
              <button
                key={c}
                type="button"
                className={`filter-pill ${filterCat === c ? 'active' : ''}`}
                onClick={() => setFilterCat(c)}
              >
                {c}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="card-subtitle">Loading expenses...</p>
          ) : filteredItems.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <p className="empty-title">No expenses recorded</p>
              <p className="empty-desc">
                {filterCat === 'All'
                  ? 'Log your first personal expense to see your daily average.'
                  : `No expenses in ${filterCat} yet.`}
              </p>
            </div>
          ) : (
            <ul className="row-list">
              {filteredItems.map((x) => (
                <li key={x._id} className="expense-item">
                  <div className="expense-left">
                    <span
                      className="cat-badge-dot"
                      style={{ backgroundColor: CATEGORY_COLORS[x.category] || '#64748b' }}
                      aria-hidden="true"
                    />
                    <div className="expense-info">
                      <div className="expense-desc-row">
                        <span className="expense-desc">{x.description}</span>
                        <span className="badge badge-neutral">{categoryLabel(x.category || 'Other')}</span>
                      </div>
                      <div className="expense-meta">{formatShortDate(x.spentAt || x.createdAt)}</div>
                    </div>
                  </div>
                  <div className="expense-right">
                    <span className="expense-amount">{rupees(x.amount)}</span>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => startEdit(x)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        disabled={busyId === x._id}
                        onClick={() => handleDelete(x._id)}
                      >
                        {busyId === x._id ? '...' : 'Delete'}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
