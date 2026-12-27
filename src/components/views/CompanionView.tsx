import React from 'react';
import {
  Check,
  Coffee,
  Compass,
  Hand,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CLOCK_STYLES } from '../../data/presets';
import type {
  AudioMixSettings,
  DerivedTimerSnapshot,
  NoiseChannelId,
  PingKind,
  TaskItem,
  UserProfile,
  WorldConfig,
} from '../../types/state';
import { formatClock } from '../../utils/timerMath';

interface CompanionViewProps {
  world: WorldConfig;
  snapshot: DerivedTimerSnapshot;
  user: UserProfile;
  accentColor: string;
  tasks: TaskItem[];
  audioMix: AudioMixSettings;
  onTogglePlay: () => void;
  onReset: () => void;
  onSkip: () => void;
  onNudgeMinutes: (deltaMin: number) => void;
  onToggleChannel: (ch: NoiseChannelId) => void;
  onToggleMute: () => void;
  onToggleTask: (id: string) => void;
  onSendPing: (kind: PingKind, text: string) => void;
  onOpenSync: () => void;
}

export const CompanionView: React.FC<CompanionViewProps> = ({
  world,
  snapshot,
  user,
  accentColor,
  tasks,
  audioMix,
  onTogglePlay,
  onReset,
  onSkip,
  onNudgeMinutes,
  onToggleChannel,
  onToggleMute,
  onToggleTask,
  onSendPing,
  onOpenSync,
}) => {
  const clockMeta = CLOCK_STYLES.find((c) => c.id === user.clockStyle) || CLOCK_STYLES[0];
  const isRunning = snapshot.status === 'running';
  const radius = 104;
  const circ = 2 * Math.PI * radius;
  const strokeDash = circ * (1 - snapshot.segmentProgress);
  const myTasks = tasks.filter((t) => t.scope === 'shared' || t.scope === user.id).slice(0, 4);

  return (
    <section
      className="companion-view"
      style={{
        background: `linear-gradient(170deg, ${world.themeColors.minimalNight[1]} 0%, #090e19 55%, #070b14 100%)`,
      }}
    >
      <div className="companion-scroll">
        {/* Hero circular thumb-friendly timer */}
        <div className="companion-ring-wrap">
          <svg viewBox="0 0 240 240" className="companion-ring-svg">
            <circle cx="120" cy="120" r={radius} stroke="rgba(255,255,255,0.09)" strokeWidth="5" fill="none" />
            <circle
              cx="120"
              cy="120"
              r={radius}
              stroke={accentColor}
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circ}
              strokeDashoffset={strokeDash}
              transform="rotate(-90 120 120)"
              style={{ transition: 'stroke-dashoffset 0.35s linear' }}
            />
          </svg>
          <div className="companion-ring-content">
            <span className="hud-phase-label" style={{ color: accentColor }}>
              {snapshot.phaseLabel}
            </span>
            <div
              className="companion-clock"
              style={{ fontFamily: clockMeta.fontFamily, fontWeight: clockMeta.weight }}
            >
              {formatClock(snapshot.displayMs)}
            </div>
            <span className="companion-elevation">
              {snapshot.elevation} / {world.peakElevation} {world.metricUnit}
            </span>
            <span className="companion-sub">{snapshot.subStatusText}</span>
          </div>
        </div>

        {/* Big thumb controls */}
        <div className="companion-controls">
          <button type="button" className="comp-circle-btn" onClick={onReset} aria-label="Reset">
            <RotateCcw size={19} />
          </button>
          <button
            type="button"
            className="comp-circle-btn comp-nudge-btn"
            onClick={() => onNudgeMinutes(-5)}
            aria-label="Back 5 minutes"
          >
            <Minus size={14} />5
          </button>
          <button
            type="button"
            className="comp-play-btn"
            style={{
              backgroundColor: isRunning ? 'rgba(255,255,255,0.1)' : accentColor,
              color: isRunning ? '#ffffff' : '#11141b',
              borderColor: `${accentColor}aa`,
            }}
            onClick={onTogglePlay}
            aria-label={isRunning ? 'Pause' : 'Play'}
          >
            {isRunning ? <Pause size={30} /> : <Play size={30} style={{ marginLeft: 3 }} />}
          </button>
          <button
            type="button"
            className="comp-circle-btn comp-nudge-btn"
            onClick={() => onNudgeMinutes(5)}
            aria-label="Forward 5 minutes"
          >
            <Plus size={14} />5
          </button>
          <button type="button" className="comp-circle-btn" onClick={onSkip} aria-label="Next phase">
            <SkipForward size={19} />
          </button>
        </div>

        {/* Quick ambient sound pills */}
        <div className="companion-card">
          <div className="dash-card-header">
            <span>Quick Audio</span>
            <button type="button" className="text-link-btn" onClick={onToggleMute} style={{ color: accentColor }}>
              {audioMix.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>{audioMix.muted ? 'Unmute' : 'Mute'}</span>
            </button>
          </div>
          <div className="chip-row">
            {(['brown', 'surf', 'rain', 'wind', 'campfire'] as NoiseChannelId[]).map((ch) => {
              const active = !audioMix.muted && (audioMix.channels[ch] || 0) > 0.05;
              return (
                <button
                  key={ch}
                  type="button"
                  className={`pill-toggle ${active ? 'active' : ''}`}
                  style={active ? { borderColor: accentColor, color: accentColor, backgroundColor: `${accentColor}1c` } : undefined}
                  onClick={() => onToggleChannel(ch)}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick reactions for partner / second screen */}
        <div className="companion-card">
          <div className="dash-card-header">
            <span>Send to Partner / PC</span>
            <button type="button" className="text-link-btn" onClick={onOpenSync} style={{ color: accentColor }}>
              Switch View
            </button>
          </div>
          <div className="reaction-strip">
            <button type="button" onClick={() => onSendPing('wave', 'Wave!')}>
              <Hand size={16} />
              <span>Wave</span>
            </button>
            <button type="button" onClick={() => onSendPing('cheer', 'Keep climbing!')}>
              <Sparkles size={16} />
              <span>Cheer</span>
            </button>
            <button type="button" onClick={() => onSendPing('focus', 'Locking in')}>
              <Compass size={16} />
              <span>Focus</span>
            </button>
            <button type="button" onClick={() => onSendPing('break', 'Tea / water?')}>
              <Coffee size={16} />
              <span>Break</span>
            </button>
            <button type="button" onClick={() => onSendPing('summit', 'Summit push!')}>
              <Trophy size={16} />
              <span>Summit</span>
            </button>
          </div>
        </div>

        {/* Active checkpoint checklist */}
        {myTasks.length > 0 && (
          <div className="companion-card">
            <div className="dash-card-header">
              <span>Checkpoints</span>
              <span className="dash-card-meta">Leg {snapshot.currentLegIndex + 1}</span>
            </div>
            <div className="task-list">
              {myTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`task-row task-row-btn ${t.done ? 'done' : ''}`}
                  onClick={() => onToggleTask(t.id)}
                >
                  <span
                    className="task-check"
                    style={t.done ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
                  >
                    {t.done && <Check size={12} color="#11141b" />}
                  </span>
                  <span className="task-text">{t.text}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
