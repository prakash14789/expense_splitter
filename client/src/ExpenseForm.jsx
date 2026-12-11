import { useState } from 'react';
import { api, categoryLabel, getAvatarStyle, getInitials, rupees, toPaise } from './api.js';

const CATEGORIES = ['Food', 'Rent', 'Travel', 'Utilities', 'Shopping', 'Other'];
const QUICK_AMOUNTS = [50, 100, 500];

function initCustomShares(members, expense) {
  const initial = {};
  members.forEach((m) => {
    const val = expense?.shares?.[m];
    initial[m] = val != null ? String(val / 100) : '';
  });
  return initial;
}

// Used for both adding and editing an expense.
export default function ExpenseForm({ url, members, expense, onSaved, onCancel }) {
  const [description, setDescription] = useState(expense?.description || '');
  const [amount, setAmount] = useState(expense ? expense.amount / 100 : '');
  const [category, setCategory] = useState(expense?.category || 'Food');
  const [paidBy, setPaidBy] = useState(expense?.paidBy || members[0]);
  const [splitMode, setSplitMode] = useState(expense?.shares ? 'custom' : 'equal');
  const [splitAmong, setSplitAmong] = useState(expense?.splitAmong || members);
  const [customShares, setCustomShares] = useState(() => initCustomShares(members, expense));
  const [saveRecurring, setSaveRecurring] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggle = (name) =>
    setSplitAmong((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]));

  const paise = Number(amount) > 0 ? toPaise(amount) : 0;
  const perPerson = splitAmong.length > 0 && paise > 0 ? Math.round(paise / splitAmong.length) : 0;

  const customTotalPaise = members.reduce(
    (sum, m) => sum + (Number(customShares[m]) > 0 ? toPaise(customShares[m]) : 0),
    0
  );
  const remainingPaise = paise - customTotalPaise;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const body = { description, amount: toPaise(amount), category, paidBy };
    if (splitMode === 'custom') {
      const shares = {};
      members.forEach((m) => {
        shares[m] = Number(customShares[m]) > 0 ? toPaise(customShares[m]) : 0;
      });
      body.shares = shares;
    } else {
      body.splitAmong = splitAmong;
    }

    try {
      if (expense) {
        await api(`${url}/expenses/${expense._id}`, 'PUT', body);
      } else {
        await api(`${url}/expenses`, 'POST', body);
        if (saveRecurring) {
          await api(`${url}/recurring`, 'POST', body);
        }
      }
      setDescription('');
      setAmount('');
      setCustomShares(initCustomShares(members, null));
      setSaveRecurring(false);
      setError('');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={`card ${expense ? 'form-editing' : ''}`}>
      <div className="card-header">
        <div>
          <h3 className="card-title">{expense ? 'Edit expense' : 'Add expense'}</h3>
          <p className="card-subtitle">
            {expense
              ? 'Update the details below and save.'
              : 'Split equally or enter each person’s exact share.'}
          </p>
        </div>
        {expense && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>

      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="form-row-2">
          <label className="field">
            <span className="field-label">Description</span>
            <input
              className="input"
              placeholder="e.g. Groceries, Rent, Dinner"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={100}
              required
            />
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
            <div className="quick-picks">
              {QUICK_AMOUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="quick-pick-chip"
                  onClick={() => setAmount(String((Number(amount) || 0) + n))}
                >
                  +₹{n}
                </button>
              ))}
            </div>
          </label>

          <label className="field">
            <span className="field-label">Paid by</span>
            <select className="select" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {members.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field">
          <div className="split-header">
            <span className="field-label">Split method</span>
            <div className="split-mode-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={splitMode === 'equal'}
                className={`split-mode-tab ${splitMode === 'equal' ? 'active' : ''}`}
                onClick={() => setSplitMode('equal')}
              >
                Equal
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={splitMode === 'custom'}
                className={`split-mode-tab ${splitMode === 'custom' ? 'active' : ''}`}
                onClick={() => setSplitMode('custom')}
              >
                Custom
              </button>
            </div>
          </div>

          {splitMode === 'equal' ? (
            <>
              <div className="split-pills">
                {members.map((m) => {
                  const selected = splitAmong.includes(m);
                  return (
                    <label key={m} className={`split-pill ${selected ? 'selected' : ''}`}>
                      <input type="checkbox" checked={selected} onChange={() => toggle(m)} />
                      <span className="split-check" aria-hidden="true">
                        {selected ? '✓' : ''}
                      </span>
                      <span>{m}</span>
                    </label>
                  );
                })}
              </div>

              {perPerson > 0 && (
                <span className="split-preview">
                  {rupees(perPerson)} per person ({splitAmong.length}{' '}
                  {splitAmong.length === 1 ? 'person' : 'people'})
                </span>
              )}
            </>
          ) : (
            <div className="custom-shares-list">
              {members.map((m) => (
                <div key={m} className="custom-share-row">
                  <span className="row-person">
                    <span className="avatar avatar-sm" style={getAvatarStyle(m)}>
                      {getInitials(m)}
                    </span>
                    <span className="row-name">{m}</span>
                  </span>
                  <div className="input-prefix-wrap custom-share-input">
                    <span className="input-prefix">₹</span>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      value={customShares[m] ?? ''}
                      onChange={(e) =>
                        setCustomShares((prev) => ({ ...prev, [m]: e.target.value }))
                      }
                    />
                  </div>
                </div>
              ))}
              {paise > 0 && (
                <div
                  className={`split-preview ${
                    remainingPaise === 0 ? 'good-text' : 'danger-text'
                  }`}
                >
                  {remainingPaise === 0
                    ? `All ${rupees(paise)} assigned ✓`
                    : remainingPaise > 0
                      ? `${rupees(remainingPaise)} left to assign`
                      : `Over by ${rupees(Math.abs(remainingPaise))}`}
                </div>
              )}
            </div>
          )}
        </div>

        {!expense && (
          <label className="check-row">
            <input
              type="checkbox"
              checked={saveRecurring}
              onChange={(e) => setSaveRecurring(e.target.checked)}
            />
            <span>Save as recurring bill template (for 1-click monthly logging)</span>
          </label>
        )}

        {error && <p className="alert-error">{error}</p>}

        <div className="btn-row">
          <button className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? (expense ? 'Saving...' : 'Adding...') : expense ? 'Save changes' : 'Add expense'}
          </button>
          {expense && (
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
