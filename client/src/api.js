const TOKEN_KEY = 'expense_splitter_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Small wrapper around fetch so every call handles errors and auth the same way.
export async function api(path, method = 'GET', body) {
  const token = getToken();
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body && JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Cannot reach the server');
  return data;
}

// The server stores paise; the UI shows rupees.
export const rupees = (paise) =>
  `₹${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const toPaise = (value) => Math.round(Number(value) * 100);

const AVATAR_PALETTES = [
  { bg: '#e0e7ff', fg: '#3730a3' },
  { bg: '#d1fae5', fg: '#065f46' },
  { bg: '#fef3c7', fg: '#92400e' },
  { bg: '#fce7f3', fg: '#9d174d' },
  { bg: '#e0f2fe', fg: '#075985' },
  { bg: '#f3e8ff', fg: '#6b21a8' },
  { bg: '#ffedd5', fg: '#9a3412' },
];

export function getAvatarStyle(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const { bg, fg } = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  return { backgroundColor: bg, color: fg };
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatShortDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const CATEGORY_EMOJIS = {
  Food: '🍕',
  Rent: '🏠',
  Travel: '✈️',
  Utilities: '⚡',
  Shopping: '🛍️',
  Health: '🩺',
  Other: '✨',
};

export const categoryLabel = (cat = 'Other') =>
  `${CATEGORY_EMOJIS[cat] || '✨'} ${cat}`;
