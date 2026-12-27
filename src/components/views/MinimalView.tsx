import React from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { CLOCK_STYLES } from '../../data/presets';
import type { DerivedTimerSnapshot, UserProfile, WorldConfig } from '../../types/state';
import { formatClock } from '../../utils/timerMath';
import { BreakBreathingOverlay } from '../panels/BreakBreathingOverlay';

interface MinimalViewProps {
  world: WorldConfig;
  snapshot: DerivedTimerSnapshot;
  user: UserProfile;
  accentColor: string;
  breathingPattern: 'box' | '4-7-8' | 'calm';
  hideChrome: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSeekMs: (elapsedMs: number) => void;
}

export const MinimalView: React.FC<MinimalViewProps> = ({
  world,
  snapshot,
  user,
  accentColor,
  breathingPattern,
  hideChrome,
  onTogglePlay,
  onReset,
  onSkip,
  onSeekMs,
}) => {
  const clockMeta = CLOCK_STYLES.find((c) => c.id === user.clockStyle) || CLOCK_STYLES[0];
  const palette =
    snapshot.lightingPhase === 'dusk'
      ? world.themeColors.minimalDusk
      : snapshot.lightingPhase === 'night'
        ? world.themeColors.minimalNight
        : world.themeColors.minimalDawn;
  const isRunning = snapshot.status === 'running';
  const isBreak = snapshot.phase === 'break';

  return (
    <section
      className="minimal-view"
      style={{
        background: `radial-gradient(circle at 50% 30%, ${palette[2]}88 0%, ${palette[1]} 45%, ${palette[0]} 100%)`,
      }}
    >
      {/* Ambient breathing aura orb */}
      <div
        className={`minimal-aura ${isRunning ? 'aura-pulse' : ''}`}
        style={{ background: `radial-gradient(circle, ${accentColor}24 0%, transparent 68%)` }}
      />

      <div className="minimal-center">
        <div className="minimal-phase" style={{ color: accentColor }}>
          {snapshot.phaseLabel} · {world.name.toUpperCase()}
        </div>

        <button
          type="button"
          className="minimal-clock-btn"
          onClick={onTogglePlay}
          title="Tap clock to start or pause"
          style={{
            fontFamily: clockMeta.fontFamily,
            fontWeight: clockMeta.weight,
          }}
        >
          {formatClock(snapshot.displayMs)}
        </button>

        <div className="minimal-sub">{snapshot.subStatusText}</div>
        <div className="minimal-metric">
          {world.metricLabel} {snapshot.elevation} / {world.peakElevation} {world.metricUnit}
        </div>

        {/* Hairline horizon segmented progress bar */}
        <div className="minimal-horizon">
          {snapshot.segments.map((seg) => {
            const fill =
              snapshot.elapsedMs >= seg.endMs
                ? 1
                : snapshot.elapsedMs <= seg.startMs
                  ? 0
                  : (snapshot.elapsedMs - seg.startMs) / Math.max(1, seg.durationMs);
            return (
              <button
                key={seg.index}
                type="button"
                className={`hud-seg hud-seg-${seg.type}`}
                style={{ flexGrow: Math.max(0.18, seg.durationMs / 60000) }}
                onClick={() => onSeekMs(seg.startMs)}
                title={`${seg.type === 'focus' ? 'Focus' : 'Break'} · ${seg.label}`}
              >
                <span
                  className="hud-seg-fill"
                  style={{ width: `${fill * 100}%`, backgroundColor: accentColor }}
                />
              </button>
            );
          })}
        </div>

        {!hideChrome && (
          <div className="minimal-actions">
            <button type="button" className="ctrl-btn" onClick={onReset} aria-label="Reset">
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              className="ctrl-btn ctrl-btn-primary"
              style={{
                backgroundColor: isRunning ? 'rgba(255,255,255,0.08)' : accentColor,
                color: isRunning ? '#f8fafc' : '#11141b',
                borderColor: `${accentColor}88`,
              }}
              onClick={onTogglePlay}
            >
              {isRunning ? <Pause size={17} /> : <Play size={17} style={{ marginLeft: 2 }} />}
              <span>{isRunning ? 'Pause' : 'Start Focus'}</span>
            </button>
            <button type="button" className="ctrl-btn" onClick={onSkip} aria-label="Skip phase">
              <SkipForward size={16} />
            </button>
          </div>
        )}
      </div>

      <BreakBreathingOverlay
        pattern={breathingPattern}
        accentColor={accentColor}
        legIndex={snapshot.currentLegIndex}
        visible={isBreak && user.breathingGuide && !hideChrome}
      />
    </section>
  );
};
