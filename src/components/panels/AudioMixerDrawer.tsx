import React from 'react';
import { Bell, Music, Volume2, VolumeX, X } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { NOISE_CHANNELS } from '../../data/presets';
import type { AudioMixSettings, CueStyle, NoiseChannelId } from '../../types/state';

interface AudioMixerDrawerProps {
  open: boolean;
  onClose: () => void;
  audioMix: AudioMixSettings;
  accentColor: string;
  onUpdateAudio: (patch: Partial<AudioMixSettings>) => void;
  onUpdateChannel: (ch: NoiseChannelId, val: number) => void;
}

export const AudioMixerDrawer: React.FC<AudioMixerDrawerProps> = ({
  open,
  onClose,
  audioMix,
  accentColor,
  onUpdateAudio,
  onUpdateChannel,
}) => {
  if (!open) return null;

  const applyPreset = (name: 'video-classic' | 'coastal' | 'cabin' | 'library') => {
    const map = {
      'video-classic': { brown: 0.78, pink: 0, white: 0, surf: 0.08, rain: 0, wind: 0, campfire: 0 },
      coastal: { brown: 0.3, pink: 0, white: 0, surf: 0.75, rain: 0, wind: 0.22, campfire: 0 },
      cabin: { brown: 0.35, pink: 0, white: 0, surf: 0, rain: 0.65, wind: 0.15, campfire: 0.58 },
      library: { brown: 0.42, pink: 0.38, white: 0.1, surf: 0, rain: 0.22, wind: 0, campfire: 0 },
    };
    onUpdateAudio({ muted: false, channels: map[name] });
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-card" onClick={(e) => e.stopPropagation()} aria-label="Ambient Audio Mixer">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <Volume2 size={18} style={{ color: accentColor }} />
            <h2>Ambient Audio Mixer</h2>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="audio-master-row">
            <button
              type="button"
              className="ctrl-btn"
              onClick={() => onUpdateAudio({ muted: !audioMix.muted })}
            >
              {audioMix.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              <span>{audioMix.muted ? 'Unmute' : 'Mute'}</span>
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audioMix.masterVolume}
              style={{ accentColor, flex: 1 }}
              onChange={(e) => onUpdateAudio({ masterVolume: Number(e.target.value), muted: false })}
            />
            <span className="hud-meta-value">{Math.round(audioMix.masterVolume * 100)}%</span>
          </div>

          <div className="field-label">Quick Soundscapes</div>
          <div className="chip-row">
            <button type="button" className="pill-toggle" onClick={() => applyPreset('video-classic')}>
              Pure Brown
            </button>
            <button type="button" className="pill-toggle" onClick={() => applyPreset('coastal')}>
              Coastal Surf
            </button>
            <button type="button" className="pill-toggle" onClick={() => applyPreset('cabin')}>
              Rainy Cabin
            </button>
            <button type="button" className="pill-toggle" onClick={() => applyPreset('library')}>
              Deep Study
            </button>
          </div>

          <div className="field-label">Channels (Per-device mix)</div>
          <div className="channel-stack">
            {NOISE_CHANNELS.map((ch) => {
              const val = audioMix.channels[ch.id] || 0;
              return (
                <div key={ch.id} className="channel-row">
                  <div className="channel-label-block">
                    <span className="channel-name">{ch.label}</span>
                    <span className="muted-tiny">{ch.hint}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={val}
                    style={{ accentColor }}
                    onChange={(e) => onUpdateChannel(ch.id, Number(e.target.value))}
                  />
                  <span className="channel-pct">{Math.round(val * 100)}%</span>
                </div>
              );
            })}
          </div>

          <div className="field-label">Transition Chime</div>
          <div className="chip-row">
            {(['harmonica', 'bowl', 'chime', 'silent'] as CueStyle[]).map((style) => (
              <button
                key={style}
                type="button"
                className={`pill-toggle ${audioMix.cueStyle === style ? 'active' : ''}`}
                style={audioMix.cueStyle === style ? { borderColor: accentColor, color: accentColor } : undefined}
                onClick={() => onUpdateAudio({ cueStyle: style })}
              >
                {style === 'harmonica' ? 'Harmonica' : style === 'bowl' ? 'Bowl' : style === 'chime' ? 'Chime' : 'Silent'}
              </button>
            ))}
          </div>

          <div className="cue-preview-row">
            <button
              type="button"
              className="ctrl-btn"
              onClick={() => soundEngine.playCountdownTap(audioMix.cueVolume)}
            >
              <Bell size={14} /> Preview Tap
            </button>
            <button
              type="button"
              className="ctrl-btn"
              onClick={() => soundEngine.playTransitionCue(audioMix.cueStyle, 'break', audioMix.cueVolume)}
            >
              <Music size={14} /> Preview Chord
            </button>
          </div>

          <div className="toggle-stack">
            <label className="toggle-row">
              <span>5 gentle taps before phase switch</span>
              <input
                type="checkbox"
                checked={audioMix.countdownTaps}
                onChange={(e) => onUpdateAudio({ countdownTaps: e.target.checked })}
              />
            </label>
            <label className="toggle-row">
              <span>Soft keystroke sound in Field Notes</span>
              <input
                type="checkbox"
                checked={audioMix.keySounds}
                onChange={(e) => onUpdateAudio({ keySounds: e.target.checked })}
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
};
