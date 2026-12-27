import React from 'react';
import { Coffee, Compass, Hand, Sparkles, Trophy } from 'lucide-react';
import type { FloatingPing } from '../types/state';

interface FloatingPingsProps {
  pings: FloatingPing[];
}

const ICONS = {
  wave: Hand,
  cheer: Sparkles,
  break: Coffee,
  focus: Compass,
  summit: Trophy,
};

export const FloatingPings: React.FC<FloatingPingsProps> = ({ pings }) => {
  if (pings.length === 0) return null;
  return (
    <div className="floating-pings" aria-live="polite">
      {pings.map((p) => {
        const Icon = ICONS[p.kind] || Sparkles;
        return (
          <div
            key={p.id}
            className="floating-ping-chip"
            style={{ borderColor: p.color, boxShadow: `0 8px 32px rgba(0,0,0,0.4), 0 0 20px ${p.color}33` }}
          >
            <span className="ping-icon" style={{ color: p.color }}>
              <Icon size={15} />
            </span>
            <span className="ping-copy">
              <strong>{p.fromName}</strong>
              {p.text ? ` · ${p.text}` : ''}
            </span>
          </div>
        );
      })}
    </div>
  );
};
