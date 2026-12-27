import React from 'react';
import {
  BookOpen,
  CheckSquare,
  Eye,
  EyeOff,
  Feather,
  HelpCircle,
  Image as ImageIcon,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  PictureInPicture2,
  Settings,
  Smartphone,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { INTERFACE_MODES } from '../data/presets';
import type { ConnectionStatus } from '../hooks/useSyncRoom';
import type { DeviceClass, InterfaceMode, UserProfile } from '../types/state';

interface TopDockProps {
  activeInterface: InterfaceMode;
  onSelectInterface: (mode: InterfaceMode) => void;
  activeUser: UserProfile;
  accentColor: string;
  deviceClass: DeviceClass;
  connectionStatus: ConnectionStatus;
  connectedCount: number;
  isMuted: boolean;
  hideChrome: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleHideChrome: () => void;
  onToggleFullscreen: () => void;
  onCycleWorld: () => void;
  onOpenPanel: (panel: 'sync' | 'audio' | 'writer' | 'tasks' | 'journal' | 'settings' | 'tutorial') => void;
  onQuickCheer: () => void;
  onTogglePiP?: () => void;
  supportsPiP?: boolean;
}

export const TopDock: React.FC<TopDockProps> = ({
  activeInterface,
  onSelectInterface,
  activeUser,
  accentColor,
  deviceClass,
  connectionStatus,
  connectedCount,
  isMuted,
  hideChrome,
  isFullscreen,
  onToggleMute,
  onToggleHideChrome,
  onToggleFullscreen,
  onCycleWorld,
  onOpenPanel,
  onQuickCheer,
  onTogglePiP,
  supportsPiP,
}) => {
  const DeviceIcon = deviceClass === 'mobile' ? Smartphone : deviceClass === 'tablet' ? Laptop : Monitor;

  if (hideChrome) {
    return (
      <button
        type="button"
        className="unhide-chrome-btn"
        onClick={onToggleHideChrome}
        title="Show controls (H)"
        aria-label="Show controls"
      >
        <Eye size={16} />
      </button>
    );
  }

  return (
    <header className={`top-dock ${activeInterface === 'companion' ? 'top-dock-compact' : ''}`}>
      <div className="top-dock-group">
        <button
          type="button"
          className="dock-pill dock-profile-pill"
          onClick={() => onOpenPanel('sync')}
          title="Users, Devices & Sync Hub (D)"
        >
          <span className="dock-dot" style={{ backgroundColor: accentColor }} />
          <span className="dock-label-strong">{activeUser.name}</span>
          <DeviceIcon size={13} className="dock-dim-icon" />
          <span className={`sync-chip sync-${connectionStatus}`}>
            {connectionStatus === 'online' ? <Wifi size={11} /> : <WifiOff size={11} />}
            <span>{connectionStatus === 'online' ? connectedCount : 'Solo'}</span>
          </span>
        </button>

        {activeInterface !== 'companion' && (
          <nav className="interface-switcher" aria-label="Interface layout">
            {INTERFACE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`iface-tab ${activeInterface === m.id ? 'active' : ''}`}
                style={activeInterface === m.id ? { color: accentColor, borderColor: `${accentColor}66` } : undefined}
                onClick={() => onSelectInterface(m.id)}
                title={`${m.name} — ${m.bestFor}`}
              >
                {m.shortName}
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className="top-dock-group">
        {connectedCount > 1 && (
          <button
            type="button"
            className="dock-icon-btn"
            onClick={onQuickCheer}
            title="Send a gentle sparkle cheer"
            aria-label="Send cheer"
          >
            <Sparkles size={15} />
          </button>
        )}
        <button
          type="button"
          className="dock-icon-btn"
          onClick={onCycleWorld}
          title="Switch 4K Wallpaper World (G)"
          aria-label="Switch wallpaper world"
        >
          <ImageIcon size={15} />
        </button>
        <button
          type="button"
          className="dock-icon-btn"
          onClick={() => onOpenPanel('tasks')}
          title="Tasks & Checkpoints (T)"
          aria-label="Tasks"
        >
          <CheckSquare size={15} />
        </button>
        <button
          type="button"
          className="dock-icon-btn hide-xs"
          onClick={() => onOpenPanel('writer')}
          title="Field Notes Writer (W)"
          aria-label="Writer"
        >
          <Feather size={15} />
        </button>
        <button
          type="button"
          className="dock-icon-btn hide-xs"
          onClick={() => onOpenPanel('journal')}
          title="Expedition Journal & Stats (J)"
          aria-label="Journal"
        >
          <BookOpen size={15} />
        </button>
        <button
          type="button"
          className={`dock-icon-btn ${isMuted ? 'is-muted' : ''}`}
          onClick={() => onOpenPanel('audio')}
          onContextMenu={(e) => {
            e.preventDefault();
            onToggleMute();
          }}
          title="Ambient Audio Mixer (Right-click or M to mute)"
          aria-label="Audio mixer"
        >
          {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
        <button
          type="button"
          className="dock-icon-btn"
          onClick={() => onOpenPanel('sync')}
          title="Pair Phone / Dual Users / Interfaces (D)"
          aria-label="Sync and devices"
        >
          <Users size={15} />
        </button>
        {supportsPiP && onTogglePiP && (
          <button
            type="button"
            className="dock-icon-btn hide-sm"
            onClick={onTogglePiP}
            title="Pop out mini floating timer"
            aria-label="Pop out mini timer"
          >
            <PictureInPicture2 size={15} />
          </button>
        )}
        <button
          type="button"
          className="dock-icon-btn hide-sm"
          onClick={onToggleHideChrome}
          title="Pure Video Mode — hide UI (H)"
          aria-label="Hide UI"
        >
          <EyeOff size={15} />
        </button>
        <button
          type="button"
          className="dock-icon-btn hide-sm"
          onClick={onToggleFullscreen}
          title="Fullscreen (F)"
          aria-label="Fullscreen"
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
        <button
          type="button"
          className="dock-icon-btn hide-xs"
          onClick={() => onOpenPanel('tutorial')}
          title="Tutorial & About PomoDora by NRMT (?)"
          aria-label="Tutorial and help"
        >
          <HelpCircle size={15} />
        </button>
        <button
          type="button"
          className="dock-icon-btn"
          onClick={() => onOpenPanel('settings')}
          title="Settings & Presets (S)"
          aria-label="Settings"
        >
          <Settings size={15} />
        </button>
      </div>
    </header>
  );
};
