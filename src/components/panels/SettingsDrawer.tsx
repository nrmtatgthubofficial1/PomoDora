import React, { useRef, useState } from 'react';
import { Bell, Compass, Download, HelpCircle, Settings, Sun, Trash2, Upload, X } from 'lucide-react';
import { ACCENT_LIST, CLOCK_STYLES, INTERFACE_MODES, SESSION_PRESETS } from '../../data/presets';
import { WORLD_LIST } from '../../data/worlds';
import type {
  ClockStyle,
  HudPosition,
  InterfaceMode,
  LocalDevicePrefs,
  TimerConfig,
  UserProfile,
  WorldCategory,
  WorldId,
} from '../../types/state';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  config: TimerConfig;
  totalDurationMs: number;
  elapsedMs: number;
  user: UserProfile;
  worldId: WorldId;
  customWallpaperName: string | null;
  accentColor: string;
  activeInterface: InterfaceMode;
  devicePrefs: LocalDevicePrefs;
  onConfigureTimer: (cfg: TimerConfig) => void;
  onSeekMs: (ms: number) => void;
  onSelectWorld: (worldId: WorldId, applySuggestedAudio?: boolean) => void;
  onUploadCustomWallpaper: (file: File) => void;
  onClearCustomWallpaper: () => void;
  onSelectInterface: (mode: InterfaceMode) => void;
  onUpdateUser: (patch: Partial<UserProfile>) => void;
  onUpdateDevicePrefs: (patch: Partial<LocalDevicePrefs>) => void;
  onRequestNotifications: () => void;
  onOpenTutorial: () => void;
}

const CATEGORIES: Array<{ id: WorldCategory; label: string }> = [
  { id: 'all', label: 'All 4K' },
  { id: 'alpine', label: 'Alpine' },
  { id: 'water', label: 'Water' },
  { id: 'nature', label: 'Nature' },
  { id: 'cosmic', label: 'Cosmic' },
  { id: 'fantasy', label: 'Fantasy' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  config,
  totalDurationMs,
  elapsedMs,
  user,
  worldId,
  customWallpaperName,
  accentColor,
  activeInterface,
  devicePrefs,
  onConfigureTimer,
  onSeekMs,
  onSelectWorld,
  onUploadCustomWallpaper,
  onClearCustomWallpaper,
  onSelectInterface,
  onUpdateUser,
  onUpdateDevicePrefs,
  onRequestNotifications,
  onOpenTutorial,
}) => {
  const [category, setCategory] = useState<WorldCategory>('all');
  const [matchAudio, setMatchAudio] = useState(true);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const filteredWorlds =
    category === 'all' ? WORLD_LIST : WORLD_LIST.filter((w) => w.category === category);
  const activeWorld = WORLD_LIST.find((w) => w.id === worldId) || WORLD_LIST[0];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-card drawer-wide" onClick={(e) => e.stopPropagation()} aria-label="Settings and Presets">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <Settings size={18} style={{ color: accentColor }} />
            <h2>Expedition Settings</h2>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* 4K Wallpaper Gallery */}
          <div className="section-head-row">
            <div className="field-label" style={{ marginTop: 0 }}>
              <Compass size={13} /> 4K Ultra HD Worlds ({WORLD_LIST.length})
            </div>
            <label className="mini-check">
              <input type="checkbox" checked={matchAudio} onChange={(e) => setMatchAudio(e.target.checked)} />
              <span>Auto-match audio</span>
            </label>
          </div>

          <div className="chip-row">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`pill-toggle ${category === c.id ? 'active' : ''}`}
                style={category === c.id ? { borderColor: accentColor, color: accentColor } : undefined}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="world-picker-grid">
            {filteredWorlds.map((w) => (
              <button
                key={w.id}
                type="button"
                className={`world-card-btn ${!customWallpaperName && worldId === w.id ? 'active' : ''}`}
                style={!customWallpaperName && worldId === w.id ? { borderColor: accentColor } : undefined}
                onClick={() => onSelectWorld(w.id, matchAudio)}
                title={w.tagline}
              >
                <div className="world-thumb-wrap">
                  <img src={w.thumbUrl || w.imageUrl} alt={w.name} className="world-thumb" loading="lazy" />
                  <span className="thumb-res-pill">{w.resolutionLabel}</span>
                </div>
                <div className="world-card-meta">
                  <strong>{w.name}</strong>
                  <span>{w.peakElevation} {w.metricUnit}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Upload custom 4K wallpaper + download active 4K world */}
          <div className="wallpaper-actions-row">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadCustomWallpaper(file);
                e.target.value = '';
              }}
            />
            <button type="button" className="ctrl-btn" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Upload 4K Wallpaper
            </button>
            <a
              className="ctrl-btn"
              href={activeWorld.imageUrl}
              download={`${activeWorld.id}-4k.webp`}
              style={{ textDecoration: 'none' }}
            >
              <Download size={14} /> Save {activeWorld.name} 4K
            </a>
            {customWallpaperName && (
              <button type="button" className="ctrl-btn" onClick={onClearCustomWallpaper} title="Remove custom wallpaper">
                <Trash2 size={14} /> Clear
              </button>
            )}
          </div>
          {customWallpaperName && (
            <p className="muted-tiny">Active custom wallpaper: <strong>{customWallpaperName}</strong> (stored locally in IndexedDB).</p>
          )}

          {/* Lighting / Journey Preview Scrubber */}
          <div className="field-label">
            <Sun size={13} /> Preview Journey & Lighting (Dusk → Night → Dawn)
          </div>
          <input
            type="range"
            className="scrub-slider"
            min={0}
            max={Math.max(1000, totalDurationMs)}
            step={1000}
            value={Math.min(elapsedMs, totalDurationMs)}
            style={{ accentColor }}
            onChange={(e) => onSeekMs(Number(e.target.value))}
          />
          <div className="scrub-quick-row">
            <button type="button" className="pill-toggle" onClick={() => onSeekMs(0)}>Dusk</button>
            <button type="button" className="pill-toggle" onClick={() => onSeekMs(totalDurationMs * 0.45)}>Night</button>
            <button type="button" className="pill-toggle" onClick={() => onSeekMs(totalDurationMs * 0.86)}>Dawn</button>
            <button type="button" className="pill-toggle" onClick={() => onSeekMs(totalDurationMs)}>Summit</button>
          </div>

          {/* Timer presets */}
          <div className="field-label">Session Presets</div>
          <div className="preset-list">
            {SESSION_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-btn ${config.presetId === p.id ? 'active' : ''}`}
                style={config.presetId === p.id ? { borderColor: accentColor } : undefined}
                onClick={() =>
                  onConfigureTimer({
                    presetId: p.id,
                    focusMinutes: p.focusMinutes,
                    breakMinutes: p.breakMinutes,
                    rounds: p.rounds,
                    preStartSeconds: p.preStartSeconds,
                    includeFinalBreak: p.includeFinalBreak,
                    autoAdvance: config.autoAdvance,
                  })
                }
              >
                <div>
                  <strong>{p.name}</strong>
                  <span className="muted-tiny">{p.description}</span>
                </div>
                <span className="dash-device-badge">
                  {p.rounds}×{p.focusMinutes}/{p.breakMinutes}
                </span>
              </button>
            ))}
          </div>

          {/* Custom builder */}
          <div className="field-label">Custom Rhythm</div>
          <div className="custom-rhythm-grid">
            <label>
              <span>Focus (m)</span>
              <input
                type="number"
                min={1}
                max={180}
                value={config.focusMinutes}
                onChange={(e) =>
                  onConfigureTimer({ ...config, presetId: 'custom', focusMinutes: Math.max(1, Number(e.target.value) || 50) })
                }
              />
            </label>
            <label>
              <span>Break (m)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={config.breakMinutes}
                onChange={(e) =>
                  onConfigureTimer({ ...config, presetId: 'custom', breakMinutes: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </label>
            <label>
              <span>Rounds</span>
              <input
                type="number"
                min={1}
                max={8}
                value={config.rounds}
                onChange={(e) =>
                  onConfigureTimer({ ...config, presetId: 'custom', rounds: Math.max(1, Math.min(8, Number(e.target.value) || 3)) })
                }
              />
            </label>
            <label>
              <span>Start Cue (s)</span>
              <input
                type="number"
                min={0}
                max={30}
                value={config.preStartSeconds}
                onChange={(e) =>
                  onConfigureTimer({ ...config, presetId: 'custom', preStartSeconds: Math.max(0, Number(e.target.value) || 0) })
                }
              />
            </label>
          </div>

          {/* Interface & Aesthetics */}
          <div className="field-label">Interface on This Device</div>
          <div className="chip-row">
            {INTERFACE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`pill-toggle ${activeInterface === m.id ? 'active' : ''}`}
                style={activeInterface === m.id ? { borderColor: accentColor, color: accentColor } : undefined}
                onClick={() => onSelectInterface(m.id)}
              >
                {m.shortName}
              </button>
            ))}
          </div>

          <div className="field-label">Accent Color</div>
          <div className="swatch-row">
            {ACCENT_LIST.map((sw) => (
              <button
                key={sw.id}
                type="button"
                className={`swatch-dot ${user.accent === sw.id ? 'selected' : ''}`}
                style={{ backgroundColor: sw.hex }}
                title={sw.name}
                onClick={() => onUpdateUser({ accent: sw.id })}
              />
            ))}
          </div>

          <div className="field-label">Clock Typography</div>
          <div className="chip-row">
            {CLOCK_STYLES.map((cs) => (
              <button
                key={cs.id}
                type="button"
                className={`pill-toggle ${user.clockStyle === cs.id ? 'active' : ''}`}
                style={user.clockStyle === cs.id ? { borderColor: accentColor, color: accentColor } : undefined}
                onClick={() => onUpdateUser({ clockStyle: cs.id as ClockStyle })}
              >
                {cs.name}
              </button>
            ))}
          </div>

          <div className="field-label">HUD Position (Diorama View)</div>
          <div className="chip-row">
            {(['top-left', 'top-right', 'center', 'bottom-left'] as HudPosition[]).map((pos) => (
              <button
                key={pos}
                type="button"
                className={`pill-toggle ${user.hudPosition === pos ? 'active' : ''}`}
                style={user.hudPosition === pos ? { borderColor: accentColor, color: accentColor } : undefined}
                onClick={() => onUpdateUser({ hudPosition: pos })}
              >
                {pos}
              </button>
            ))}
          </div>

          <div className="field-label">Breathing Pacer (On Breaks)</div>
          <div className="chip-row">
            {(['calm', 'box', '4-7-8'] as const).map((bp) => (
              <button
                key={bp}
                type="button"
                className={`pill-toggle ${devicePrefs.breathingPattern === bp ? 'active' : ''}`}
                style={devicePrefs.breathingPattern === bp ? { borderColor: accentColor, color: accentColor } : undefined}
                onClick={() => onUpdateDevicePrefs({ breathingPattern: bp })}
              >
                {bp}
              </button>
            ))}
          </div>

          <div className="toggle-stack">
            <label className="toggle-row">
              <span>Show on-map waypoint labels</span>
              <input type="checkbox" checked={user.showMapLabels} onChange={(e) => onUpdateUser({ showMapLabels: e.target.checked })} />
            </label>
            <label className="toggle-row">
              <span>Show partner orb on diorama trail</span>
              <input type="checkbox" checked={user.showPartnerOrb} onChange={(e) => onUpdateUser({ showPartnerOrb: e.target.checked })} />
            </label>
            <label className="toggle-row">
              <span>Show gentle breathing guide on breaks</span>
              <input type="checkbox" checked={user.breathingGuide} onChange={(e) => onUpdateUser({ breathingGuide: e.target.checked })} />
            </label>
            <label className="toggle-row">
              <span>Keep screen awake while focusing</span>
              <input
                type="checkbox"
                checked={devicePrefs.wakeLockEnabled}
                onChange={(e) => onUpdateDevicePrefs({ wakeLockEnabled: e.target.checked })}
              />
            </label>
            <button type="button" className="ghost-wide-btn" onClick={onRequestNotifications}>
              <Bell size={14} />
              {devicePrefs.notificationsEnabled ? 'Notifications enabled' : 'Enable desktop / mobile notifications'}
            </button>
          </div>

          <div className="shortcuts-hint">
            <span><code>Space</code> Play/Pause</span>
            <span><code>N</code> Skip</span>
            <span><code>G</code> Next World</span>
            <span><code>R</code> Reset</span>
            <span><code>M</code> Mute</span>
            <span><code>H</code> Pure UI</span>
            <span><code>F</code> Fullscreen</span>
            <span><code>W</code> Writer</span>
            <span><code>T</code> Tasks</span>
            <span><code>D</code> Sync</span>
            <span><code>?</code> Guide</span>
          </div>

          <button type="button" className="ghost-wide-btn" onClick={onOpenTutorial}>
            <HelpCircle size={14} style={{ color: accentColor }} />
            Open PomoDora Tutorial
          </button>

          <div className="about-nrmt-footer">
            <strong>PomoDora</strong> · Developed by <strong>NRMT</strong>
            <span>© 2026 NRMT — All Rights Reserved</span>
          </div>
        </div>
      </aside>
    </div>
  );
};
