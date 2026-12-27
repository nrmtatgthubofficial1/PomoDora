import React, { useEffect, useState } from 'react';
import { BREAK_PROMPTS } from '../../data/presets';

interface BreakBreathingOverlayProps {
  pattern: 'box' | '4-7-8' | 'calm';
  accentColor: string;
  legIndex: number;
  visible: boolean;
}

const PATTERNS = {
  calm: [
    { label: 'Breathe in', sec: 4, scale: 1.25 },
    { label: 'Breathe out', sec: 6, scale: 0.85 },
  ],
  box: [
    { label: 'Inhale', sec: 4, scale: 1.25 },
    { label: 'Hold', sec: 4, scale: 1.25 },
    { label: 'Exhale', sec: 4, scale: 0.85 },
    { label: 'Rest', sec: 4, scale: 0.85 },
  ],
  '4-7-8': [
    { label: 'Inhale', sec: 4, scale: 1.25 },
    { label: 'Hold', sec: 7, scale: 1.25 },
    { label: 'Exhale', sec: 8, scale: 0.85 },
  ],
};

export const BreakBreathingOverlay: React.FC<BreakBreathingOverlayProps> = ({
  pattern,
  accentColor,
  legIndex,
  visible,
}) => {
  const steps = PATTERNS[pattern];
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setStepIdx(0);
    let idx = 0;
    let timer = 0;
    const tick = () => {
      const dur = steps[idx].sec * 1000;
      timer = window.setTimeout(() => {
        idx = (idx + 1) % steps.length;
        setStepIdx(idx);
        tick();
      }, dur);
    };
    tick();
    return () => clearTimeout(timer);
  }, [pattern, visible, steps]);

  if (!visible) return null;
  const active = steps[stepIdx] || steps[0];
  const prompt = BREAK_PROMPTS[legIndex % BREAK_PROMPTS.length];

  return (
    <div className="breathing-pill" role="status" aria-live="polite">
      <div
        className="breathing-orb"
        style={{
          borderColor: `${accentColor}99`,
          boxShadow: `0 0 24px ${accentColor}33`,
          transform: `scale(${active.scale})`,
          transitionDuration: `${active.sec}s`,
        }}
      />
      <div className="breathing-copy">
        <span className="breathing-phase" style={{ color: accentColor }}>
          {active.label} · {active.sec}s
        </span>
        <span className="breathing-prompt">{prompt}</span>
      </div>
    </div>
  );
};
