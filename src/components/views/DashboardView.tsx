import React, { useState } from 'react';
import {
  Check,
  Laptop,
  Monitor,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CLOCK_STYLES, NOISE_CHANNELS } from '../../data/presets';
import { soundEngine } from '../../audio/soundEngine';
import type {
  AudioMixSettings,
  ConnectedDevice,
  DerivedTimerSnapshot,
  NoiseChannelId,
  TaskItem,
  UserProfile,
  WorldConfig,
} from '../../types/state';
import { formatClock } from '../../utils/timerMath';
import { DioramaCanvas } from '../DioramaCanvas';

interface DashboardViewProps {
  world: WorldConfig;
  snapshot: DerivedTimerSnapshot;
  user: UserProfile;
  accentColor: string;
  accentRgb: string;
  partnerProgress: number | null;
  partnerColor: string;
  partnerName: string;
  tasks: TaskItem[];
  noteContent: string;
  audioMix: AudioMixSettings;
  devices: ConnectedDevice[];
  onTogglePlay: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSeekMs: (elapsedMs: number) => void;
  onSetTasks: (tasks: TaskItem[]) => void;
  onUpdateNote: (val: string) => void;
  onUpdateAudio: (patch: Partial<AudioMixSettings>) => void;
  onUpdateChannel: (ch: NoiseChannelId, val: number) => void;
  onOpenSync: () => void;
  onQuickCheer: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  world,
  snapshot,
  user,
  accentColor,
  accentRgb,
  partnerProgress,
  partnerColor,
  partnerName,
  tasks,
  noteContent,
  audioMix,
  devices,
  onTogglePlay,
  onReset,
  onSkip,
  onSeekMs,
  onSetTasks,
  onUpdateNote,
  onUpdateAudio,
  onUpdateChannel,
  onOpenSync,
  onQuickCheer,
}) => {
  const [newTask, setNewTask] = useState('');
  const clockMeta = CLOCK_STYLES.find((c) => c.id === user.clockStyle) || CLOCK_STYLES[0];
  const isRunning = snapshot.status === 'running';
  const wordCount = noteContent.trim() ? noteContent.trim().split(/\s+/).length : 0;

  const visibleTasks = tasks.filter((t) => t.scope === 'shared' || t.scope === user.id);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = newTask.trim();
    if (!txt) return;
    onSetTasks([
      ...tasks,
      {
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: txt,
        done: false,
        scope: user.id,
        legIndex: snapshot.currentLegIndex,
        createdAtMs: Date.now(),
      },
    ]);
    setNewTask('');
  };

  return (
    <section className="dashboard-view">
      <div className="dash-grid">
        {/* Left column: live framed diorama + transport + quick sound rack */}
        <div className="dash-col dash-col-main">
          <div className="dash-card dash-map-card">
            <div className="dash-map-frame">
              <DioramaCanvas
                world={world}
                trailProgress={snapshot.trailProgress}
                lightingValue={snapshot.lightingValue}
                accentColor={accentColor}
                accentRgb={accentRgb}
                isBreak={snapshot.phase === 'break'}
                isRunning={isRunning}
                showLabels={true}
                partnerProgress={user.showPartnerOrb ? partnerProgress : null}
                partnerColor={partnerColor}
                partnerName={partnerName}
                compact={false}
              />
              <div className="dash-map-overlay">
                <span className="hud-phase-label" style={{ color: accentColor }}>
                  {snapshot.phaseLabel}
                </span>
                <div
                  className="dash-clock"
                  style={{ fontFamily: clockMeta.fontFamily, fontWeight: clockMeta.weight }}
                >
                  {formatClock(snapshot.displayMs)}
                </div>
                <div className="dash-sub-meta">
                  <span>{world.metricLabel} {snapshot.elevation} {world.metricUnit}</span>
                  <span>·</span>
                  <span>{snapshot.subStatusText}</span>
                </div>
              </div>
            </div>

            <div className="dash-timeline-row">
              <div className="hud-segment-bar" style={{ width: '100%', maxWidth: 'none' }}>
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
                      title={`${seg.type} · ${seg.label}`}
                    >
                      <span className="hud-seg-fill" style={{ width: `${fill * 100}%`, backgroundColor: accentColor }} />
                    </button>
                  );
                })}
              </div>

              <div className="dash-transport">
                <button type="button" className="ctrl-btn" onClick={onReset} title="Reset">
                  <RotateCcw size={15} />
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
                  {isRunning ? <Pause size={16} /> : <Play size={16} />}
                  <span>{isRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button type="button" className="ctrl-btn" onClick={onSkip} title="Skip">
                  <SkipForward size={15} />
                </button>
                <button
                  type="button"
                  className="ctrl-btn"
                  onClick={() => onUpdateAudio({ muted: !audioMix.muted })}
                  title="Mute / Unmute"
                >
                  {audioMix.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
              </div>
            </div>
          </div>

          <div className="dash-card dash-audio-card">
            <div className="dash-card-header">
              <span>Ambient Soundscape</span>
              <span className="dash-card-meta">{audioMix.muted ? 'Muted' : `${Math.round(audioMix.masterVolume * 100)}%`}</span>
            </div>
            <div className="dash-mixer-grid">
              {NOISE_CHANNELS.slice(0, 5).map((ch) => (
                <label key={ch.id} className="dash-slider-row">
                  <span>{ch.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={audioMix.channels[ch.id] || 0}
                    style={{ accentColor }}
                    onChange={(e) => onUpdateChannel(ch.id, Number(e.target.value))}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Tasks, Quick Field Notes, Connected Devices */}
        <div className="dash-col dash-col-side">
          <div className="dash-card">
            <div className="dash-card-header">
              <span>Checkpoints</span>
              <span className="dash-card-meta">
                {visibleTasks.filter((t) => t.done).length}/{visibleTasks.length} done
              </span>
            </div>
            <form onSubmit={handleAddTask} className="inline-add-form">
              <input
                type="text"
                placeholder="Add a focus checkpoint…"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
              />
              <button type="submit" style={{ backgroundColor: accentColor, color: '#11141b' }} aria-label="Add task">
                <Plus size={15} />
              </button>
            </form>
            <div className="task-list compact-scroll">
              {visibleTasks.map((t) => (
                <div key={t.id} className={`task-row ${t.done ? 'done' : ''}`}>
                  <button
                    type="button"
                    className="task-check"
                    style={t.done ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
                    onClick={() => onSetTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                  >
                    {t.done && <Check size={12} color="#11141b" />}
                  </button>
                  <span className="task-text">{t.text}</span>
                  <button
                    type="button"
                    className="task-del"
                    onClick={() => onSetTasks(tasks.filter((x) => x.id !== t.id))}
                    aria-label="Delete task"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="dash-card dash-notes-card">
            <div className="dash-card-header">
              <span>Field Notes</span>
              <span className="dash-card-meta">{wordCount} words</span>
            </div>
            <textarea
              className="dash-textarea"
              placeholder="Write calmly without leaving your climb…"
              value={noteContent}
              onChange={(e) => onUpdateNote(e.target.value)}
              onKeyDown={(e) => {
                if (audioMix.keySounds && e.key.length === 1) {
                  soundEngine.playSoftKey(0.45);
                }
              }}
            />
          </div>

          <div className="dash-card">
            <div className="dash-card-header">
              <span>Connected Devices</span>
              <button type="button" className="text-link-btn" style={{ color: accentColor }} onClick={onOpenSync}>
                Pair / Manage
              </button>
            </div>
            <div className="dash-device-list">
              {devices.length === 0 ? (
                <p className="muted-empty">Offline solo mode. Start the local server to sync with phone or partner.</p>
              ) : (
                devices.slice(0, 4).map((d) => {
                  const Icon = d.deviceClass === 'mobile' ? Smartphone : d.deviceClass === 'tablet' ? Laptop : Monitor;
                  return (
                    <div key={d.deviceId} className="dash-device-row">
                      <Icon size={14} className="dock-dim-icon" />
                      <span className="dash-device-name">{d.deviceName}</span>
                      <span className="dash-device-badge">{d.activeInterface}</span>
                    </div>
                  );
                })
              )}
            </div>
            {devices.length > 1 && (
              <button type="button" className="ghost-wide-btn" onClick={onQuickCheer}>
                <Sparkles size={14} style={{ color: accentColor }} />
                Send quiet sparkle cheer
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
