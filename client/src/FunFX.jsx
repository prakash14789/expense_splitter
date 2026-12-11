import { useEffect, useState } from 'react';

const CONFETTI_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9'];

export function ConfettiBurst({ trigger }) {
  const [pieces, setPieces] = useState([]);

  useEffect(() => {
    if (!trigger) return;
    const next = Array.from({ length: 24 }, (_, i) => ({
      id: `${trigger}-${i}`,
      left: 10 + Math.random() * 80,
      delay: Math.random() * 0.25,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      dx: (Math.random() - 0.5) * 140,
    }));
    setPieces(next);
    const timer = setTimeout(() => setPieces([]), 1600);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (pieces.length === 0) return null;

  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            '--dx': `${p.dx}px`,
          }}
        />
      ))}
    </div>
  );
}

export function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="toast-pill" role="status" aria-live="polite">
      {message}
    </div>
  );
}
