import { useCallback, useEffect, useState } from 'react';
import {
  api,
  categoryLabel,
  formatDateTime,
  formatShortDate,
  getAvatarStyle,
  getInitials,
  rupees,
} from './api.js';
import ExpenseForm from './ExpenseForm.jsx';
import { ConfettiBurst, Toast } from './FunFX.jsx';

const ACTION_LABELS = {
  group_created: { label: 'Created', cls: 'badge-neutral' },
  member_joined: { label: 'Joined', cls: 'badge-neutral' },
  expense_added: { label: 'Added', cls: 'badge-neutral' },
  expense_edited: { label: 'Edited', cls: 'badge-warn' },
  expense_deleted: { label: 'Deleted', cls: 'badge-danger' },
  payment_sent: { label: 'Sent', cls: 'badge-warn' },
  payment_confirmed: { label: 'Verified', cls: 'badge-good' },
  payment_declined: { label: 'Declined', cls: 'badge-danger' },
};

const CATEGORY_COLORS = {
  Rent: '#6366f1',
  Food: '#f59e0b',
  Travel: '#0ea5e9',
  Utilities: '#10b981',
  Shopping: '#ec4899',
  Other: '#64748b',
};

export default function GroupDetail({ groupId, user, onBack }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [section, setSection] = useState('overview');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');
  const [confettiKey, setConfettiKey] = useState(0);
  const url = `/groups/${groupId}`;

  const notify = (msg, celebrate = false) => {
    setToast(msg);
    if (celebrate) setConfettiKey((k) => k + 1);
    setTimeout(() => setToast(''), 2400);
  };

  const load = useCallback(
    () => api(url).then(setData).catch((e) => setError(e.message)),
    [url]
  );

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        load();
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [load]);

  async function run(id, action, successMsg, celebrate = false) {
    setBusyId(id);
    try {
      await action();
      setError('');
      await load();
      if (successMsg) notify(successMsg, celebrate);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function deleteGroup() {
    if (!window.confirm('Delete this group and all its expenses?')) return;
    setBusyId('delete-group');
    try {
      await api(url, 'DELETE');
      onBack();
    } catch (err) {
      setError(err.message);
      setBusyId('');
    }
  }

  async function leaveGroup() {
    if (!window.confirm('Leave this group? Your balance must be ₹0.00.')) return;
    setBusyId('leave-group');
    try {
      await api(`${url}/leave`, 'POST');
      onBack();
    } catch (err) {
      setError(err.message);
      setBusyId('');
    }
  }

  if (!data) {
    return (
      <div className="stack">
        <div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            ← All groups
          </button>
        </div>
        <div className="card">
          <p className={error ? 'alert-error' : 'card-subtitle'}>{error || 'Loading group details...'}</p>
        </div>
      </div>
    );
  }

  const {
    group,
    expenses,
    balances,
    settlements,
    paymentRequests = [],
    activities = [],
    recurringBills = [],
  } = data;
  const isOwner = String(group.owner) === String(user?.id);
  const realExpenses = expenses.filter((x) => !x.isSettlement);
  const totalSpent = realExpenses.reduce((sum, x) => sum + x.amount, 0);
  const byCategory = {};
  realExpenses.forEach((x) => {
    const cat = x.category || 'Other';
    byCategory[cat] = (byCategory[cat] || 0) + x.amount;
  });
  const categoryRows = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const earliestMs = realExpenses.reduce((min, x) => {
    const t = new Date(x.createdAt).getTime();
    return Number.isFinite(t) && t < min ? t : min;
  }, Date.now());
  const activeDays = Math.max(1, Math.ceil((Date.now() - earliestMs) / (1000 * 60 * 60 * 24)));
  const avgDailyGroup = Math.round(totalSpent / activeDays);
  const inviteUrl = group.inviteCode ? `${window.location.origin}/?invite=${group.inviteCode}` : '';

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically — select and copy the link manually.');
    }
  }

  return (
    <div>
      <ConfettiBurst trigger={confettiKey} />
      <Toast message={toast} />
      <div className="detail-header">
        <div className="detail-title-row">
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
              ← All groups
            </button>
          </div>
          <h1 className="detail-title">{group.name}</h1>
          <div className="chip-list">
            {group.members.map((m) => (
              <span key={m} className="member-chip">
                <span className="member-chip-dot" style={getAvatarStyle(m)}>
                  {getInitials(m)}
                </span>
                {m}
              </span>
            ))}
          </div>
        </div>

        {isOwner ? (
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={deleteGroup}
            disabled={busyId === 'delete-group'}
          >
            {busyId === 'delete-group' ? 'Deleting...' : 'Delete group'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={leaveGroup}
            disabled={busyId === 'leave-group'}
          >
            {busyId === 'leave-group' ? 'Leaving...' : 'Leave group'}
          </button>
        )}
      </div>

      {error && <p className="alert-error">{error}</p>}

      {inviteUrl && (
        <section className="card invite-card">
          <div className="invite-info">
            <div className="card-title">Invite link</div>
            <p className="card-subtitle">
              Share this link with registered users so they can join this group.
            </p>
          </div>
          <div className="invite-row">
            <input
              className="input invite-input"
              value={inviteUrl}
              readOnly
              onFocus={(e) => e.target.select()}
              aria-label="Group invite link"
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={copyInvite}>
              {copied ? 'Copied ✓' : 'Copy link'}
            </button>
          </div>
        </section>
      )}

      <div className="stats-strip stats-strip-4">
        <div className="stat-card">
          <div className="stat-label">Total spent</div>
          <div className="stat-value">{rupees(totalSpent)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg. daily</div>
          <div className="stat-value">{rupees(avgDailyGroup)}</div>
          <div className="stat-sub">{activeDays} {activeDays === 1 ? 'day' : 'days'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Expenses</div>
          <div className="stat-value">{realExpenses.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending settlements</div>
          <div className="stat-value">{settlements.length + paymentRequests.length}</div>
        </div>
      </div>

      <div className="subtabs" role="tablist" aria-label="Group sections">
        <button
          type="button"
          role="tab"
          aria-selected={section === 'overview'}
          className={`subtab ${section === 'overview' ? 'active' : ''}`}
          onClick={() => setSection('overview')}
        >
          Overview &amp; Split
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'history'}
          className={`subtab ${section === 'history' ? 'active' : ''}`}
          onClick={() => setSection('history')}
        >
          History ({expenses.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'activity'}
          className={`subtab ${section === 'activity' ? 'active' : ''}`}
          onClick={() => setSection('activity')}
        >
          Activity Monitor ({activities.length})
        </button>
      </div>

      {section === 'overview' && (
        <div className="detail-grid">
          <div className="stack">
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Balances</h2>
                  <p className="card-subtitle">Net standing for each member</p>
                </div>
              </div>
              <ul className="row-list">
                {Object.entries(balances).map(([name, value]) => {
                  const badgeClass =
                    value < 0 ? 'badge-danger' : value > 0 ? 'badge-good' : 'badge-neutral';
                  const label =
                    value < 0
                      ? `Owes ${rupees(Math.abs(value))}`
                      : value > 0
                        ? `Gets ${rupees(value)}`
                        : 'Settled';

                  return (
                    <li key={name} className="row-item">
                      <span className="row-person">
                        <span className="avatar avatar-sm" style={getAvatarStyle(name)}>
                          {getInitials(name)}
                        </span>
                        <span className="row-name">{name}</span>
                      </span>
                      <span className={`badge ${badgeClass}`}>{label}</span>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Settle up</h2>
                  <p className="card-subtitle">Send payment acknowledgement &amp; confirm receipt</p>
                </div>
              </div>

              {paymentRequests.length > 0 && (
                <div className="pending-block">
                  <div className="pending-heading">Awaiting confirmation</div>
                  <ul className="row-list">
                    {paymentRequests.map((p) => {
                      const canConfirm =
                        user?.name?.trim().toLowerCase() === p.to.trim().toLowerCase() || isOwner;
                      const confirmKey = `confirm-${p._id}`;
                      const declineKey = `decline-${p._id}`;
                      return (
                        <li key={p._id} className="row-item row-item-pending">
                          <div className="settle-text">
                            <strong>{p.from}</strong> sent <span className="money">{rupees(p.amount)}</span> to{' '}
                            <strong>{p.to}</strong>
                          </div>
                          {canConfirm ? (
                            <div className="btn-row">
                              <button
                                type="button"
                                className="btn btn-good btn-sm"
                                disabled={busyId === confirmKey}
                                onClick={() =>
                                  run(
                                    confirmKey,
                                    () => api(`${url}/payments/${p._id}/confirm`, 'POST'),
                                    '🎉 Payment verified & marked paid!',
                                    true
                                  )
                                }
                              >
                                {busyId === confirmKey ? 'Saving...' : 'Confirm received'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-ghost btn-sm"
                                disabled={busyId === declineKey}
                                onClick={() =>
                                  run(declineKey, () => api(`${url}/payments/${p._id}/decline`, 'POST'))
                                }
                              >
                                Decline
                              </button>
                            </div>
                          ) : (
                            <span className="badge badge-warn">Waiting for {p.to}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {settlements.length === 0 && paymentRequests.length === 0 ? (
                <div className="empty-state empty-state-compact">
                  <div className="empty-icon empty-icon-good" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </div>
                  <p className="empty-title">Everyone is settled 🎉</p>
                  <p className="empty-desc">No pending payments in this group.</p>
                </div>
              ) : (
                settlements.length > 0 && (
                  <ul className="row-list">
                    {settlements.map((s) => {
                      const key = `settle-${s.from}-${s.to}`;
                      const hasPending = paymentRequests.some(
                        (p) => p.from === s.from && p.to === s.to
                      );
                      const isDebtor =
                        user?.name?.trim().toLowerCase() === s.from.trim().toLowerCase();
                      return (
                        <li key={`${s.from}-${s.to}`} className="row-item">
                          <div className="settle-text">
                            <strong>{s.from}</strong> owes <strong>{s.to}</strong>{' '}
                            <span className="money">{rupees(s.amount)}</span>
                          </div>
                          {hasPending ? (
                            <span className="badge badge-warn">Pending confirmation</span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === key}
                              onClick={() =>
                                run(
                                  key,
                                  () =>
                                    api(`${url}/payments`, 'POST', {
                                      from: s.from,
                                      to: s.to,
                                      amount: s.amount,
                                    }),
                                  `📨 Sent payment acknowledgement to ${s.to}!`
                                )
                              }
                            >
                              {busyId === key
                                ? 'Sending...'
                                : isDebtor
                                  ? `I paid ${s.to}`
                                  : 'Send acknowledgement'}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )
              )}
            </section>
          </div>

          <div className="stack">
            {group.members.length < 2 ? (
              <section className="card">
                <div className="empty-state empty-state-compact">
                  <p className="empty-title">Waiting for others to join</p>
                  <p className="empty-desc">
                    Share the invite link above so at least one more person joins before splitting expenses.
                  </p>
                </div>
              </section>
            ) : (
              <ExpenseForm
                key={editing?._id || 'new'}
                url={url}
                members={group.members}
                expense={editing}
                onSaved={() => {
                  setEditing(null);
                  load();
                }}
                onCancel={() => setEditing(null)}
              />
            )}

            {recurringBills.length > 0 && (
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Recurring bills</h2>
                    <p className="card-subtitle">Re-log monthly bills in one click</p>
                  </div>
                </div>
                <ul className="row-list">
                  {recurringBills.map((b) => {
                    const logKey = `rec-log-${b._id}`;
                    const delKey = `rec-del-${b._id}`;
                    return (
                      <li key={b._id} className="row-item">
                        <div className="expense-info">
                          <div className="expense-desc">
                            {b.description} · <span className="money">{rupees(b.amount)}</span>
                          </div>
                          <div className="expense-meta">
                            Paid by {b.paidBy} · {b.category || 'Utilities'}
                            {b.lastLoggedAt && <> · Last: {formatShortDate(b.lastLoggedAt)}</>}
                          </div>
                        </div>
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={busyId === logKey}
                            onClick={() =>
                              run(
                                logKey,
                                () => api(`${url}/recurring/${b._id}/log`, 'POST'),
                                `⚡ Logged "${b.description}"!`
                              )
                            }
                          >
                            {busyId === logKey ? 'Logging...' : 'Log now'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            disabled={busyId === delKey}
                            onClick={() =>
                              run(delKey, () => api(`${url}/recurring/${b._id}`, 'DELETE'))
                            }
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {categoryRows.length > 0 && (
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Spending by category</h2>
                    <p className="card-subtitle">Breakdown of group expenses</p>
                  </div>
                </div>
                <div className="cat-bars">
                  {categoryRows.map(([cat, total]) => {
                    const pct = totalSpent > 0 ? Math.round((total / totalSpent) * 100) : 0;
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
        </div>
      )}

      {section === 'history' && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Expense &amp; settlement history</h2>
              <p className="card-subtitle">
                {expenses.length} {expenses.length === 1 ? 'entry' : 'entries'} recorded
              </p>
            </div>
          </div>

          {expenses.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <p className="empty-title">No expenses yet</p>
              <p className="empty-desc">Switch to Overview &amp; Split to add the first expense.</p>
            </div>
          ) : (
            <ul className="row-list">
              {expenses.map((x) => {
                const delKey = `del-${x._id}`;
                const dateLabel = formatShortDate(x.createdAt);
                return (
                  <li
                    key={x._id}
                    className={`expense-item ${x.isSettlement ? 'is-settlement' : ''}`}
                  >
                    <div className="expense-left">
                      <span className="avatar" style={getAvatarStyle(x.paidBy)}>
                        {getInitials(x.paidBy)}
                      </span>
                      <div className="expense-info">
                        <div className="expense-desc-row">
                          <span className="expense-desc">{x.description}</span>
                          {x.isSettlement ? (
                            <span className="badge-payment">Payment</span>
                          ) : (
                            x.category && <span className="badge badge-neutral">{categoryLabel(x.category)}</span>
                          )}
                        </div>
                        <div className="expense-meta">
                          Paid by {x.paidBy}
                          {!x.isSettlement && x.shares && <> · Custom split</>}
                          {!x.isSettlement && !x.shares && x.splitAmong?.length > 0 && (
                            <> · Split among {x.splitAmong.length}</>
                          )}
                          {dateLabel && <> · {dateLabel}</>}
                        </div>
                      </div>
                    </div>

                    <div className="expense-right">
                      <span className="expense-amount">{rupees(x.amount)}</span>
                      <div className="btn-row">
                        {!x.isSettlement && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setEditing(x);
                              setSection('overview');
                            }}
                          >
                            Edit
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          disabled={busyId === delKey}
                          onClick={() =>
                            run(delKey, () => api(`${url}/expenses/${x._id}`, 'DELETE'))
                          }
                        >
                          {busyId === delKey ? '...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {section === 'activity' && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Activity monitor</h2>
              <p className="card-subtitle">
                Complete audit log of who added expenses, joined, or verified payments
              </p>
            </div>
            <span className="count-pill">{activities.length} events</span>
          </div>

          {activities.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <p className="empty-title">No activity recorded yet</p>
              <p className="empty-desc">Actions in this group will appear here in real time.</p>
            </div>
          ) : (
            <ul className="activity-list activity-list-full">
              {activities.map((a) => {
                const tag = ACTION_LABELS[a.action] || { label: 'Update', cls: 'badge-neutral' };
                return (
                  <li key={a._id} className="activity-item">
                    <span className="avatar avatar-sm" style={getAvatarStyle(a.actor)}>
                      {getInitials(a.actor)}
                    </span>
                    <div className="activity-body">
                      <div className="activity-msg">{a.message}</div>
                      <div className="activity-time">{formatDateTime(a.createdAt)}</div>
                    </div>
                    <span className={`badge ${tag.cls}`}>{tag.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
