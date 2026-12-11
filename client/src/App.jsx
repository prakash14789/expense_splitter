import { useCallback, useEffect, useState } from 'react';
import { api, clearToken, getAvatarStyle, getInitials, getToken } from './api.js';
import AuthForm from './AuthForm.jsx';
import GroupList from './GroupList.jsx';
import GroupDetail from './GroupDetail.jsx';
import PersonalTracker from './PersonalTracker.jsx';

function readInviteFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('invite') || '';
  if (code) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  return code;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getToken()));
  const [pendingInvite, setPendingInvite] = useState(() => readInviteFromUrl());
  const [tab, setTab] = useState('groups');
  const [groups, setGroups] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState('');

  const loadGroups = useCallback(
    () => api('/groups').then(setGroups).catch((e) => setError(e.message)),
    []
  );

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((data) => {
        setUser(data.user);
        return loadGroups();
      })
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, [loadGroups]);

  useEffect(() => {
    if (!user || !pendingInvite) return;
    const code = pendingInvite;
    setPendingInvite('');
    api('/groups/join', 'POST', { code })
      .then((data) => {
        setTab('groups');
        setSelectedId(data.group._id);
        return loadGroups();
      })
      .catch((e) => setError(e.message));
  }, [user, pendingInvite, loadGroups]);

  const handleAuth = (authedUser) => {
    setUser(authedUser);
    setError('');
    setSelectedId(null);
    loadGroups();
  };

  const handleLogout = () => {
    clearToken();
    setUser(null);
    setGroups([]);
    setSelectedId(null);
    setError('');
  };

  const goHome = () => {
    setTab('groups');
    setSelectedId(null);
    loadGroups();
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand" onClick={user ? goHome : undefined}>
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
                <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
              </svg>
            </span>
            <span>
              <span className="brand-title">Expense Splitter</span>
              <span className="brand-sub" style={{ display: 'block' }}>
                Shared bills &amp; instant settlements
              </span>
            </span>
          </button>

          {user && (
            <div className="topbar-user">
              <span className="topbar-badge">
                {groups.length} {groups.length === 1 ? 'group' : 'groups'}
              </span>
              <span className="member-chip">
                <span className="member-chip-dot" style={getAvatarStyle(user.name)}>
                  {getInitials(user.name)}
                </span>
                {user.name}
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="page-main">
        {error && <p className="alert-error">{error}</p>}
        {checkingAuth ? (
          <div className="auth-wrap">
            <div className="card">
              <p className="card-subtitle">Checking your session...</p>
            </div>
          </div>
        ) : !user ? (
          <AuthForm onAuth={handleAuth} hasInvite={Boolean(pendingInvite)} />
        ) : (
          <>
            <nav className="app-tabs" aria-label="Primary views">
              <button
                type="button"
                className={`app-tab ${tab === 'groups' ? 'active' : ''}`}
                onClick={() => setTab('groups')}
              >
                Split Groups
              </button>
              <button
                type="button"
                className={`app-tab ${tab === 'tracker' ? 'active' : ''}`}
                onClick={() => {
                  setTab('tracker');
                  setSelectedId(null);
                }}
              >
                Personal Tracker
              </button>
            </nav>

            {tab === 'tracker' ? (
              <PersonalTracker user={user} onUserUpdate={setUser} />
            ) : selectedId ? (
              <GroupDetail groupId={selectedId} user={user} onBack={goHome} />
            ) : (
              <GroupList
                user={user}
                groups={groups}
                onSelect={setSelectedId}
                onCreated={loadGroups}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
