import React, { useEffect, useRef, useState } from 'react';
import { Minus, Pause, Play, Plus, RotateCcw, SkipForward } from 'lucide-react';
import { CLOCK_STYLES } from '../../data/presets';
import type { DerivedTimerSnapshot, UserProfile, WorldConfig } from '../../types/state';
import { formatClock } from '../../utils/timerMath';
import { DioramaCanvas } from '../DioramaCanvas';
import { BreakBreathingOverlay } from '../panels/BreakBreathingOverlay';

interface DioramaViewProps {
  world: WorldConfig;
  customImageUrl?: string | null;
  snapshot: DerivedTimerSnapshot;
  user: UserProfile;
  accentColor: string;
  accentRgb: string;
  partnerProgress: number | null;
  partnerColor: string;
  partnerName: string;
  hideChrome: boolean;
  breathingPattern: 'box' | '4-7-8' | 'calm';
  onTogglePlay: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSeekMs: (elapsedMs: number) => void;
  onNudgeMinutes: (deltaMin: number) => void;
}

export const DioramaView: React.FC<DioramaViewProps> = ({
  world,
  customImageUrl = null,
  snapshot,
  user,
  accentColor,
  accentRgb,
  partnerProgress,
  partnerColor,
  partnerName,
  hideChrome,
  breathingPattern,
  onTogglePlay,
  onReset,
  onSkip,
  onSeekMs,
  onNudgeMinutes,
}) => {
  const clockMeta = CLOCK_STYLES.find((c) => c.id === user.clockStyle) || CLOCK_STYLES[0];
  const isRunning = snapshot.status === 'running';
  const isBreak = snapshot.phase === 'break';

  // Cinema idle auto-fade while running so the 4K artwork shines distraction-free
  const [idle, setIdle] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const wake = () => {
      setIdle(false);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (isRunning) {
        idleTimerRef.current = window.setTimeout(() => setIdle(true), 4200);
      }
    };
    wake();
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [isRunning]);

  const handleWaypointClick = (fraction: number) => {
    const targetSeg =
      fraction >= 0.99
        ? snapshot.segments[snapshot.segments.length - 1]
        : snapshot.segments.find((s) => s.type === 'focus' && Math.abs(s.startFraction - fraction) < 0.08);
    if (targetSeg) {
      onSeekMs(fraction >= 0.99 ? targetSeg.endMs : targetSeg.startMs);
    } else {
      onSeekMs(Math.round(snapshot.totalDurationMs * fraction));
    }
  };

  return (
    <section className={`diorama-view ${idle && isRunning ? 'cinema-idle' : ''}`}>
      <DioramaCanvas
        world={world}
        customImageUrl={customImageUrl}
        trailProgress={snapshot.trailProgress}
        lightingValue={snapshot.lightingValue}
        accentColor={accentColor}
        accentRgb={accentRgb}
        isBreak={isBreak}
        isRunning={isRunning}
        showLabels={user.showMapLabels}
        partnerProgress={user.showPartnerOrb ? partnerProgress : null}
        partnerColor={partnerColor}
        partnerName={partnerName}
        onWaypointClick={handleWaypointClick}
      />

      {/* Exact reverse-engineered top-left HUD stack */}
      <div className={`diorama-hud hud-${user.hudPosition}`}>
        <div className="hud-phase-label" style={{ color: accentColor }}>
          {snapshot.phaseLabel}
        </div>

        <div
          className="hud-clock"
          style={{
            fontFamily: clockMeta.fontFamily,
            fontWeight: clockMeta.weight,
          }}
        >
          {formatClock(snapshot.displayMs)}
        </div>

        {/* Proportional segmented timeline bar (long focus, short break — clickable to jump/preview!) */}
        <div className="hud-segment-bar" role="group" aria-label="Journey chapters">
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
                title={`${seg.type === 'focus' ? 'Focus' : 'Break'} · ${seg.label} (click to jump)`}
                aria-label={`Jump to ${seg.type} ${seg.label}`}
              >
                <span
                  className="hud-seg-fill"
                  style={{
                    width: `${Math.round(fill * 1000) / 10}%`,
                    backgroundColor: accentColor,
                  }}
                />
              </button>
            );
          })}
        </div>

        <div className="hud-meta-line">
          <span>{world.metricLabel}</span>
          <span className="hud-meta-value">
            {snapshot.elevation} {world.metricUnit}
          </span>
        </div>

        <div className="hud-sub-status">{snapshot.subStatusText}</div>
      </div>

      {/* Gentle optional breathing guide on breaks */}
      <BreakBreathingOverlay
        pattern={breathingPattern}
        accentColor={accentColor}
        legIndex={snapshot.currentLegIndex}
        visible={isBreak && user.breathingGuide && !hideChrome}
      />

      {/* Minimal whisper-quiet floating transport controls */}
      {!hideChrome && (
        <div className="diorama-controls">
          <button
            type="button"
            className="ctrl-btn"
            onClick={onReset}
            title="Reset journey (R)"
            aria-label="Reset timer"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            className="ctrl-btn hide-sm"
            onClick={() => onNudgeMinutes(-5)}
            title="Jump back 5 min"
            aria-label="Back 5 minutes"
          >
            <Minus size={13} />
            <span className="ctrl-mini-label">5m</span>
          </button>
          <button
            type="button"
            className="ctrl-btn ctrl-btn-primary"
            style={{
              backgroundColor: isRunning ? 'rgba(18, 24, 38, 0.74)' : accentColor,
              color: isRunning ? '#f8fafc' : '#12151c',
              borderColor: isRunning ? `${accentColor}88` : accentColor,
            }}
            onClick={onTogglePlay}
            title={isRunning ? 'Pause (Space)' : 'Start journey (Space)'}
            aria-label={isRunning ? 'Pause' : 'Start'}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} style={{ marginLeft: 2 }} />}
            <span>{isRunning ? 'Pause' : snapshot.status === 'paused' ? 'Resume' : 'Begin Climb'}</span>
          </button>
          <button
            type="button"
            className="ctrl-btn hide-sm"
            onClick={() => onNudgeMinutes(5)}
            title="Advance 5 min"
            aria-label="Forward 5 minutes"
          >
            <Plus size={13} />
            <span className="ctrl-mini-label">5m</span>
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={onSkip}
            title="Skip to next chapter (N)"
            aria-label="Skip phase"
          >
            <SkipForward size={15} />
          </button>
        </div>
      )}

      {/* Subtle 4K world chip in bottom-right corner */}
      {!hideChrome && (
        <div className="world-corner-badge">
          <span className="res-badge">4K UHD</span>
          <span>{customImageUrl ? 'Custom Wallpaper' : world.name}</span>
        </div>
      )}
    </section>
  );
};
