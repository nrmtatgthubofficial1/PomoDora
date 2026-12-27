import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  Image as ImageIcon,
  Keyboard,
  LayoutGrid,
  Mountain,
  Users,
  Volume2,
  X,
  type LucideIcon,
} from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
  accentColor: string;
  onOpenSync?: () => void;
  onOpenSettings?: () => void;
}

interface SlideDef {
  id: string;
  eyebrow: string;
  title: string;
  icon: LucideIcon;
  body: string;
  bullets: Array<{ label: string; detail: string }>;
}

const SLIDES: SlideDef[] = [
  {
    id: 'welcome',
    eyebrow: 'WELCOME TO POMODORA',
    title: 'A Pomodoro timer that feels like a journey',
    icon: Mountain,
    body: 'Instead of staring at a boring ticking clock, watch a glowing golden trail climb across 4K painted worlds as your focus session unfolds — from dusk, through deep night, into dawn alpenglow.',
    bullets: [
      { label: '50 / 10 × 3 Default Rhythm', detail: 'Matches the classic 3-hour Sea to Summit journey, or customize any duration & rounds.' },
      { label: 'Gentle Transition Cues', detail: '5 soft countdown taps before every change, followed by a warm harmonica chord.' },
      { label: 'Ambient Brown Noise', detail: 'Built-in deep brown noise plus ocean surf, soft rain, ridge wind & campfire — zero external files.' },
    ],
  },
  {
    id: 'worlds',
    eyebrow: '9 × 4K UHD WORLDS',
    title: 'Explore crisp 4K worlds & jump anywhere',
    icon: ImageIcon,
    body: 'Switch between 9 ultra-sharp 3840×2160 worlds (Alpine, Water, Nature, Cosmic & Fantasy) or upload your own personal 4K wallpaper stored offline in your browser.',
    bullets: [
      { label: 'Interactive Trail & Bar', detail: 'Click any waypoint directly on the map — or any segment on the timeline bar — to jump there.' },
      { label: 'Quick Adjust', detail: 'Use −5m / +5m buttons to nudge time, or press G anytime to cycle to the next 4K world.' },
      { label: 'Cinema Auto-Fade', detail: 'While focusing, controls softly fade out so the 4K artwork stays calm and distraction-free.' },
    ],
  },
  {
    id: 'interfaces',
    eyebrow: '5 ADAPTIVE INTERFACES',
    title: 'Different screens, different layouts',
    icon: LayoutGrid,
    body: 'Switch layouts anytime from the top bar — or let PomoDora automatically give laptops, tablets, and phones their own tailored interface.',
    bullets: [
      { label: 'Diorama & Zen Minimal', detail: 'Full-bleed 4K painted world with top-left clock, or oversized distraction-free clock.' },
      { label: 'Cockpit (Desktop)', detail: 'Framed live map alongside your Checkpoints, Field Notes writer, mixer & connected devices.' },
      { label: 'Remote (Mobile) & Duo', detail: 'Thumb-friendly pocket controller for phones, and a side-by-side Split Arena for two users.' },
    ],
  },
  {
    id: 'sync',
    eyebrow: 'TWO USERS & MULTI-DEVICE SYNC',
    title: 'Climb together across PC, laptop & phone',
    icon: Users,
    body: 'Open the Sync Hub to connect multiple devices on your Wi-Fi (just scan the built-in QR code!). Two users can share one clock or run independent timers side by side.',
    bullets: [
      { label: 'Shared vs Independent', detail: 'Sync one authoritative clock across every screen, or body-double with separate timers & orbs.' },
      { label: 'Per-User Device Layouts', detail: 'User A can view Diorama on PC & Remote on Phone while User B uses Zen or Duo on Laptop.' },
      { label: 'Remote Control & Cheers', detail: 'Switch another connected device’s layout remotely and send silent Wave / Cheer pings.' },
    ],
  },
  {
    id: 'tools',
    eyebrow: 'EXTRAS & SHORTCUTS',
    title: 'Everything you need, tucked away calmly',
    icon: Compass,
    body: 'Open Field Notes for distraction-free writing with soft key sounds, Checkpoints for per-leg tasks, Audio Mixer for 7 ambient channels, and Logbook for focus streaks & CSV export.',
    bullets: [
      { label: 'Space / N / R', detail: 'Start or pause, skip to next phase, or reset the journey.' },
      { label: 'G / M / H / F', detail: 'Cycle 4K world, mute audio, pure video UI mode, or fullscreen.' },
      { label: 'W / T / J / A / D / S / ?', detail: 'Open Writer, Tasks, Journal, Audio, Sync Hub, Settings, or this Tutorial.' },
    ],
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({
  open,
  onClose,
  accentColor,
  onOpenSync,
  onOpenSettings,
}) => {
  const [step, setStep] = useState(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Reset to step 1 only when the modal opens (not on every parent timer tick!)
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setStep((s) => Math.min(SLIDES.length - 1, s + 1));
      else if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
      else if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const slide = SLIDES[step];
  const Icon = slide.icon;
  const isLast = step === SLIDES.length - 1;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card tutorial-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="PomoDora Tutorial"
      >
        <div className="drawer-header">
          <div className="drawer-title-group">
            <span className="tutorial-brand-dot" style={{ backgroundColor: accentColor }} />
            <h2>PomoDora Guide</h2>
            <span className="dev-badge">by NRMT</span>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close tutorial">
            <X size={18} />
          </button>
        </div>

        <div className="tutorial-body">
          <div className="tutorial-icon-ring" style={{ borderColor: `${accentColor}55`, color: accentColor }}>
            <Icon size={26} />
          </div>

          <div className="tutorial-eyebrow" style={{ color: accentColor }}>
            {slide.eyebrow} · {step + 1}/{SLIDES.length}
          </div>

          <h3 className="tutorial-title">{slide.title}</h3>
          <p className="tutorial-lead">{slide.body}</p>

          <div className="tutorial-bullet-grid">
            {slide.bullets.map((b) => (
              <div key={b.label} className="tutorial-bullet-card">
                <strong style={{ color: accentColor }}>{b.label}</strong>
                <span>{b.detail}</span>
              </div>
            ))}
          </div>

          {step === 4 && (
            <div className="tutorial-mini-icons">
              <span><Volume2 size={13} /> 7-channel mixer</span>
              <span><Feather size={13} /> Field Notes writer</span>
              <span><Keyboard size={13} /> Full hotkeys</span>
            </div>
          )}

          {isLast && (onOpenSync || onOpenSettings) && (
            <div className="tutorial-quick-links">
              {onOpenSettings && (
                <button
                  type="button"
                  className="ctrl-btn"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                >
                  <ImageIcon size={14} /> Browse 4K Worlds
                </button>
              )}
              {onOpenSync && (
                <button
                  type="button"
                  className="ctrl-btn"
                  onClick={() => {
                    onClose();
                    onOpenSync();
                  }}
                >
                  <Users size={14} /> Open Sync & QR Hub
                </button>
              )}
            </div>
          )}
        </div>

        <div className="tutorial-footer">
          <div className="tutorial-credit">
            Developed by <strong>NRMT</strong> · © 2026 All Rights Reserved
          </div>

          <div className="tutorial-nav">
            <div className="tutorial-dots" role="tablist" aria-label="Tutorial steps">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  className={`tutorial-dot ${idx === step ? 'active' : ''}`}
                  style={idx === step ? { backgroundColor: accentColor } : undefined}
                  onClick={() => setStep(idx)}
                  aria-label={`Step ${idx + 1}: ${s.title}`}
                />
              ))}
            </div>

            <div className="tutorial-btns">
              {step === 0 ? (
                <button type="button" className="ctrl-btn" onClick={onClose}>
                  Skip
                </button>
              ) : (
                <button type="button" className="ctrl-btn" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                  <ChevronLeft size={15} /> Back
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn-primary"
                  style={{ backgroundColor: accentColor, color: '#11141b' }}
                  onClick={onClose}
                >
                  Start Climbing
                </button>
              ) : (
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn-primary"
                  style={{ backgroundColor: accentColor, color: '#11141b' }}
                  onClick={() => setStep((s) => Math.min(SLIDES.length - 1, s + 1))}
                >
                  Next <ChevronRight size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
