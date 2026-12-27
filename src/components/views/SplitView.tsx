import React from 'react';
import { Coffee, Pause, Play, RotateCcw, SkipForward, Sparkles, Users } from 'lucide-react';
import { ACCENT_PALETTES } from '../../data/presets';
import type {
  ConnectedDevice,
  DerivedTimerSnapshot,
  PingKind,
  SyncMode,
  UserProfile,
  WorldConfig,
} from '../../types/state';
import { formatClock } from '../../utils/timerMath';
import { DioramaCanvas } from '../DioramaCanvas';

interface SplitViewProps {
  syncMode: SyncMode;
  userA: UserProfile;
  userB: UserProfile;
  snapA: DerivedTimerSnapshot;
  snapB: DerivedTimerSnapshot;
  worldA: WorldConfig;
  worldB: WorldConfig;
  activeUserId: 'userA' | 'userB';
  devices: ConnectedDevice[];
  onTimerAction: (action: 'toggle' | 'reset' | 'skip', target: 'shared' | 'userA' | 'userB') => void;
  onToggleSyncMode: (mode: SyncMode) => void;
  onSendPing: (kind: PingKind, text: string, toUserId: 'userA' | 'userB') => void;
  onOpenSync: () => void;
}

export const SplitView: React.FC<SplitViewProps> = ({
  syncMode,
  userA,
  userB,
  snapA,
  snapB,
  worldA,
  worldB,
  activeUserId,
  devices,
  onTimerAction,
  onToggleSyncMode,
  onSendPing,
  onOpenSync,
}) => {
  const cards = [
    { user: userA, snap: snapA, world: worldA, partner: userB, partnerSnap: snapB },
    { user: userB, snap: snapB, world: worldB, partner: userA, partnerSnap: snapA },
  ];

  return (
    <section className="split-view">
      <div className="split-topbar">
        <div className="split-mode-toggle">
          <button
            type="button"
            className={syncMode === 'shared' ? 'active' : ''}
            onClick={() => onToggleSyncMode('shared')}
          >
            Shared Clock
          </button>
          <button
            type="button"
            className={syncMode === 'independent' ? 'active' : ''}
            onClick={() => onToggleSyncMode('independent')}
          >
            Independent Co-Work
          </button>
        </div>
        <button type="button" className="dock-pill" onClick={onOpenSync}>
          <Users size={13} />
          <span>{devices.length || 1} connected · Customize</span>
        </button>
      </div>

      <div className="split-grid">
        {cards.map(({ user, snap, world }) => {
          const palette = ACCENT_PALETTES[user.accent] || ACCENT_PALETTES['summit-gold'];
          const userDevices = devices.filter((d) => d.userId === user.id);
          const isMe = user.id === activeUserId;
          const isRunning = snap.status === 'running';
          const target = syncMode === 'shared' ? 'shared' : user.id;

          return (
            <article
              key={user.id}
              className={`split-card ${isMe ? 'split-card-self' : ''}`}
              style={{ borderColor: `${palette.hex}44` }}
            >
              <div className="split-card-canvas">
                <DioramaCanvas
                  world={world}
                  trailProgress={snap.trailProgress}
                  lightingValue={snap.lightingValue}
                  accentColor={palette.hex}
                  accentRgb={palette.rgb}
                  isBreak={snap.phase === 'break'}
                  isRunning={isRunning}
                  showLabels={false}
                  compact={true}
                />
                <div className="split-card-shade" />
                <div className="split-card-header">
                  <div className="split-avatar" style={{ backgroundColor: palette.hex }}>
                    {user.initials}
                  </div>
                  <div>
                    <div className="split-user-name">
                      {user.name} {isMe && <span className="you-tag">YOU</span>}
                    </div>
                    <div className="split-user-status">{user.statusText || world.name}</div>
                  </div>
                </div>

                <div className="split-card-clock-block">
                  <span className="hud-phase-label" style={{ color: palette.hex }}>
                    {snap.phaseLabel}
                  </span>
                  <div className="split-clock">{formatClock(snap.displayMs)}</div>
                  <div className="split-elevation">
                    {world.metricLabel} {snap.elevation} {world.metricUnit} · {snap.subStatusText}
                  </div>
                </div>
              </div>

              <div className="split-card-footer">
                <div className="split-device-tags">
                  {userDevices.length > 0 ? (
                    userDevices.map((d) => (
                      <span key={d.deviceId} className="dash-device-badge">
                        {d.deviceName} · {d.activeInterface}
                      </span>
                    ))
                  ) : (
                    <span className="dash-device-badge">Pref: {user.deviceInterfaces.desktop} / {user.deviceInterfaces.mobile}</span>
                  )}
                </div>

                <div className="split-actions">
                  {(syncMode === 'shared' || isMe) && (
                    <>
                      <button type="button" className="ctrl-btn" onClick={() => onTimerAction('reset', target)} aria-label="Reset">
                        <RotateCcw size={15} />
                      </button>
                      <button
                        type="button"
                        className="ctrl-btn ctrl-btn-primary"
                        style={{ backgroundColor: isRunning ? 'rgba(255,255,255,0.08)' : palette.hex, color: isRunning ? '#fff' : '#11141b' }}
                        onClick={() => onTimerAction('toggle', target)}
                      >
                        {isRunning ? <Pause size={15} /> : <Play size={15} />}
                        <span>{isRunning ? 'Pause' : 'Start'}</span>
                      </button>
                      <button type="button" className="ctrl-btn" onClick={() => onTimerAction('skip', target)} aria-label="Skip">
                        <SkipForward size={15} />
                      </button>
                    </>
                  )}
                  {!isMe && (
                    <>
                      <button
                        type="button"
                        className="ctrl-btn"
                        onClick={() => onSendPing('cheer', 'Sending focus vibes!', user.id)}
                      >
                        <Sparkles size={15} style={{ color: palette.hex }} />
                        <span>Cheer</span>
                      </button>
                      <button
                        type="button"
                        className="ctrl-btn"
                        onClick={() => onSendPing('break', 'Break soon?', user.id)}
                      >
                        <Coffee size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
