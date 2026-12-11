import { useMemo, useState } from 'react';
import { api, getAvatarStyle, getInitials } from './api.js';

const PRESETS = [
  { label: 'Apartment / Roommates', name: 'Apartment 4B', members: '' },
  { label: 'Weekend Trip', name: 'Goa Trip', members: '' },
  { label: 'Dinner Out', name: 'Friday Dinner', members: '' },
];

export default function GroupList({ user, groups, onSelect, onCreated }) {
  const [name, setName] = useState('');
  const [members, setMembers] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [inviteInput, setInviteInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const parsedMembers = useMemo(() => {
    const extra = members.split(',').map((m) => m.trim()).filter(Boolean);
    const hasCreator = extra.some((m) => m.toLowerCase() === user.name.toLowerCase());
    return hasCreator ? extra : [user.name, ...extra];
  }, [members, user.name]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await api('/groups', 'POST', { name, members: parsedMembers });
      setName('');
      setMembers('');
      setError('');
      await onCreated();
      onSelect(created._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setJoining(true);
    setJoinError('');
    try {
      const data = await api('/groups/join', 'POST', { code: inviteInput });
      setInviteInput('');
      await onCreated();
      onSelect(data.group._id);
    } catch (err) {
      setJoinError(err.message);
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="home-grid">
      <div className="stack">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">New group</h2>
              <p className="card-subtitle">
                Create a group and share its invite link so others can join.
              </p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field-label">Group name</span>
              <input
                className="input"
                placeholder="e.g. Goa Trip or Apartment 4B"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">Extra names (optional)</span>
              <input
                className="input"
                placeholder="Leave blank to invite via link, or add names"
                value={members}
                onChange={(e) => setMembers(e.target.value)}
              />
              <span className="field-hint">
                You ({user.name}) are added automatically. Friends can join using the invite link.
              </span>
            </label>

            <div className="chip-list" aria-label="Member preview">
              {parsedMembers.map((m, idx) => (
                <span key={`${m}-${idx}`} className="member-chip">
                  <span className="member-chip-dot" style={getAvatarStyle(m)}>
                    {getInitials(m)}
                  </span>
                  {m}
                </span>
              ))}
            </div>

            {error && <p className="alert-error">{error}</p>}

            <button className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? 'Creating group...' : 'Create & get invite link'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Join a group</h2>
              <p className="card-subtitle">Paste an invite link or code shared by a friend.</p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleJoin}>
            <label className="field">
              <span className="field-label">Invite link or code</span>
              <input
                className="input"
                placeholder="Paste link or code here"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                required
              />
            </label>
            {joinError && <p className="alert-error">{joinError}</p>}
            <button className="btn btn-secondary btn-full" disabled={joining}>
              {joining ? 'Joining...' : 'Join group'}
            </button>
          </form>
        </section>
      </div>

      <section>
        <div className="section-head">
          <h2 className="section-title">Your groups</h2>
          <span className="count-pill">{groups.length} total</span>
        </div>

        {groups.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <p className="empty-title">No groups yet</p>
            <p className="empty-desc">
              Create a group on the left to get an invite link, or join one with a link.
            </p>
          </div>
        ) : (
          <div className="groups-list">
            {groups.map((g) => (
              <button
                type="button"
                key={g._id}
                className="group-card"
                onClick={() => onSelect(g._id)}
              >
                <div className="group-card-main">
                  <div className="expense-desc-row">
                    <h3 className="group-card-title">{g.name}</h3>
                    {g.awaitingMeCount > 0 ? (
                      <span className="badge badge-warn">
                        {g.awaitingMeCount} to confirm
                      </span>
                    ) : g.pendingCount > 0 ? (
                      <span className="badge badge-neutral">
                        {g.pendingCount} pending
                      </span>
                    ) : null}
                  </div>
                  <div className="group-card-meta">
                    <div className="avatar-stack" aria-hidden="true">
                      {g.members.slice(0, 4).map((m) => (
                        <span key={m} className="avatar avatar-sm" style={getAvatarStyle(m)}>
                          {getInitials(m)}
                        </span>
                      ))}
                    </div>
                    <span>{g.members.join(', ')}</span>
                  </div>
                </div>
                <span className="group-card-arrow">
                  Open
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="quick-section">
          <div className="section-head">
            <h3 className="section-title">Quick-start templates</h3>
            <span className="field-hint">Click to pre-fill</span>
          </div>
          <div className="preset-grid">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="preset-card"
                onClick={() => {
                  setName(p.name);
                  setMembers(p.members);
                  setError('');
                }}
              >
                <span className="preset-title">{p.label}</span>
                <span className="preset-meta">Creates group + invite link</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card how-card">
          <h3 className="card-title">How Expense Splitter works</h3>
          <div className="how-steps">
            <div className="how-step">
              <span className="how-num">1</span>
              <div>
                <div className="how-title">Create &amp; invite</div>
                <div className="how-desc">Share your group’s invite link with members.</div>
              </div>
            </div>
            <div className="how-step">
              <span className="how-num">2</span>
              <div>
                <div className="how-title">Record bills</div>
                <div className="how-desc">Split equally or enter custom shares.</div>
              </div>
            </div>
            <div className="how-step">
              <span className="how-num">3</span>
              <div>
                <div className="how-title">Settle up</div>
                <div className="how-desc">See minimal payments and mark paid.</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
