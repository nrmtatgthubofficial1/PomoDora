import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Laptop,
  Monitor,
  RefreshCw,
  Smartphone,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ACCENT_LIST, ACCENT_PALETTES, INTERFACE_MODES } from '../../data/presets';
import type { ConnectionStatus } from '../../hooks/useSyncRoom';
import type {
  ConnectedDevice,
  DeviceClass,
  InterfaceMode,
  LocalDevicePrefs,
  PairingInfo,
  RoomState,
  SyncMode,
  UserProfile,
} from '../../types/state';

interface SyncHubModalProps {
  open: boolean;
  onClose: () => void;
  room: RoomState;
  roomId: string;
  connectionStatus: ConnectionStatus;
  latencyMs: number | null;
  pairingInfo: PairingInfo;
  devicePrefs: LocalDevicePrefs;
  deviceClass: DeviceClass;
  onChangeRoomId: (id: string) => void;
  onUpdateRoomMeta: (patch: { roomName?: string; syncMode?: SyncMode }) => void;
  onUpdateLocalDevice: (patch: Partial<LocalDevicePrefs>) => void;
  onUpdateUserProfile: (userId: 'userA' | 'userB', patch: Partial<UserProfile>) => void;
  onAssignRemoteInterface: (deviceId: string, mode: InterfaceMode) => void;
  onAssignRemoteUser: (deviceId: string, userId: 'userA' | 'userB') => void;
  onRefreshPairing: () => void;
  onQuickCheer: (toUserId: 'userA' | 'userB' | 'all') => void;
}

export const SyncHubModal: React.FC<SyncHubModalProps> = ({
  open,
  onClose,
  room,
  roomId,
  connectionStatus,
  latencyMs,
  pairingInfo,
  devicePrefs,
  deviceClass,
  onChangeRoomId,
  onUpdateRoomMeta,
  onUpdateLocalDevice,
  onUpdateUserProfile,
  onAssignRemoteInterface,
  onAssignRemoteUser,
  onRefreshPairing,
  onQuickCheer,
}) => {
  const [tab, setTab] = useState<'devices' | 'profiles' | 'pair'>('devices');
  const [roomInput, setRoomInput] = useState(roomId);
  const [selectedUrlIdx, setSelectedUrlIdx] = useState(0);
  const [qrSvg, setQrSvg] = useState('');
  const [copied, setCopied] = useState(false);

  const pairBaseUrl = (
    pairingInfo.urls[selectedUrlIdx] ||
    pairingInfo.urls[0] ||
    (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '')
  )
    .replace(/\/index\.html$/i, '')
    .replace(/\/+$/, '');
  const pairUrl = `${pairBaseUrl}/?room=${encodeURIComponent(roomId)}`;

  useEffect(() => {
    setRoomInput(roomId);
  }, [roomId]);

  useEffect(() => {
    if (!open || !pairUrl) return;
    let alive = true;
    QRCode.toString(pairUrl, {
      type: 'svg',
      margin: 1,
      width: 196,
      color: { dark: '#0f172a', light: '#f8fafc' },
    })
      .then((svg) => {
        if (alive) setQrSvg(svg);
      })
      .catch(() => {
        if (alive) setQrSvg('');
      });
    return () => {
      alive = false;
    };
  }, [open, pairUrl]);

  if (!open) return null;

  const activeUser = room.users[devicePrefs.userId];
  const accent = ACCENT_PALETTES[activeUser.accent]?.hex || '#e6b85c';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pairUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const renderDeviceIcon = (dc: DeviceClass) =>
    dc === 'mobile' ? <Smartphone size={16} /> : dc === 'tablet' ? <Laptop size={16} /> : <Monitor size={16} />;

  const renderUserCard = (uid: 'userA' | 'userB') => {
    const u = room.users[uid];
    const pal = ACCENT_PALETTES[u.accent] || ACCENT_PALETTES['summit-gold'];
    const isMe = devicePrefs.userId === uid;
    return (
      <div key={uid} className="profile-editor-card" style={{ borderColor: `${pal.hex}44` }}>
        <div className="profile-editor-head">
          <div className="split-avatar" style={{ backgroundColor: pal.hex }}>
            {u.initials}
          </div>
          <div className="profile-title-wrap">
            <input
              className="profile-name-input"
              value={u.name}
              onChange={(e) => onUpdateUserProfile(uid, { name: e.target.value })}
              placeholder={uid === 'userA' ? 'User A' : 'User B'}
            />
            <span className="muted-tiny">{uid === 'userA' ? 'Profile 1' : 'Profile 2'}</span>
          </div>
          <button
            type="button"
            className={`pill-toggle ${isMe ? 'active' : ''}`}
            style={isMe ? { borderColor: pal.hex, color: pal.hex, backgroundColor: `${pal.hex}1c` } : undefined}
            onClick={() => onUpdateLocalDevice({ userId: uid, pinnedInterface: null })}
          >
            {isMe ? 'Active here' : 'Use on this device'}
          </button>
        </div>

        <input
          className="field-input"
          placeholder="Current focus status (e.g. Writing chapter 2)"
          value={u.statusText}
          onChange={(e) => onUpdateUserProfile(uid, { statusText: e.target.value })}
        />

        <div className="field-label">Orb & Accent Theme</div>
        <div className="swatch-row">
          {ACCENT_LIST.map((sw) => (
            <button
              key={sw.id}
              type="button"
              className={`swatch-dot ${u.accent === sw.id ? 'selected' : ''}`}
              style={{ backgroundColor: sw.hex }}
              title={sw.name}
              onClick={() => onUpdateUserProfile(uid, { accent: sw.id })}
            />
          ))}
        </div>

        <div className="field-label">Interface per Device Type</div>
        <div className="device-iface-grid">
          {(['desktop', 'tablet', 'mobile'] as DeviceClass[]).map((dc) => (
            <label key={dc} className="device-iface-select">
              <span className="device-iface-label">
                {renderDeviceIcon(dc)}
                {dc === 'desktop' ? 'Laptop / PC' : dc === 'tablet' ? 'Tablet' : 'Mobile'}
              </span>
              <select
                value={u.deviceInterfaces[dc]}
                onChange={(e) =>
                  onUpdateUserProfile(uid, {
                    deviceInterfaces: {
                      ...u.deviceInterfaces,
                      [dc]: e.target.value as InterfaceMode,
                    },
                  })
                }
              >
                {INTERFACE_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.shortName} — {m.bestFor}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        {!isMe && (
          <button type="button" className="ghost-wide-btn" onClick={() => onQuickCheer(uid)}>
            <Sparkles size={14} style={{ color: pal.hex }} />
            Send sparkle cheer to {u.name}
          </button>
        )}
      </div>
    );
  };

  const liveDevices: ConnectedDevice[] = room.devices;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sync and Devices Hub">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <Users size={18} style={{ color: accent }} />
            <h2>Sync, Users & Adaptive Interfaces</h2>
            <span className={`sync-chip sync-${connectionStatus}`}>
              {connectionStatus === 'online' ? <Wifi size={11} /> : <WifiOff size={11} />}
              <span>
                {connectionStatus === 'online'
                  ? `Live${latencyMs ? ` · ${latencyMs}ms` : ''}`
                  : 'Offline Solo'}
              </span>
            </span>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs">
          <button type="button" className={tab === 'devices' ? 'active' : ''} onClick={() => setTab('devices')}>
            Connected Devices ({liveDevices.length})
          </button>
          <button type="button" className={tab === 'profiles' ? 'active' : ''} onClick={() => setTab('profiles')}>
            Two Users & Auto-Layouts
          </button>
          <button type="button" className={tab === 'pair' ? 'active' : ''} onClick={() => setTab('pair')}>
            QR Code & Room Pairing
          </button>
        </div>

        <div className="modal-body">
          {/* Sync mode banner */}
          <div className="sync-mode-bar">
            <div>
              <strong>Sync Mode</strong>
              <p className="muted-tiny">
                {room.syncMode === 'shared'
                  ? 'One shared clock across both users & all connected devices.'
                  : 'Each user runs their own clock; each user’s devices stay synced together.'}
              </p>
            </div>
            <div className="split-mode-toggle">
              <button
                type="button"
                className={room.syncMode === 'shared' ? 'active' : ''}
                onClick={() => onUpdateRoomMeta({ syncMode: 'shared' })}
              >
                Shared
              </button>
              <button
                type="button"
                className={room.syncMode === 'independent' ? 'active' : ''}
                onClick={() => onUpdateRoomMeta({ syncMode: 'independent' })}
              >
                Independent
              </button>
            </div>
          </div>

          {tab === 'devices' && (
            <div className="sync-section">
              <div className="this-device-box">
                <div className="field-label">This Device ({deviceClass})</div>
                <div className="this-device-row">
                  <input
                    className="field-input"
                    value={devicePrefs.deviceName}
                    onChange={(e) => onUpdateLocalDevice({ deviceName: e.target.value })}
                    placeholder="Device name"
                  />
                  <select
                    className="field-select"
                    value={devicePrefs.userId}
                    onChange={(e) => onUpdateLocalDevice({ userId: e.target.value as 'userA' | 'userB' })}
                  >
                    <option value="userA">{room.users.userA.name}</option>
                    <option value="userB">{room.users.userB.name}</option>
                  </select>
                  <select
                    className="field-select"
                    value={devicePrefs.pinnedInterface || 'auto'}
                    onChange={(e) =>
                      onUpdateLocalDevice({
                        pinnedInterface: e.target.value === 'auto' ? null : (e.target.value as InterfaceMode),
                      })
                    }
                  >
                    <option value="auto">Auto ({activeUser.deviceInterfaces[deviceClass]})</option>
                    {INTERFACE_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        Pin: {m.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-label">Live Connected Devices (Control any screen remotely)</div>
              {liveDevices.length === 0 ? (
                <div className="empty-state-box">
                  <p>No live WebSocket server detected yet — working smoothly in offline solo mode.</p>
                  <p className="muted-tiny">
                    Run <code>npm start</code> or double-click <code>Launch-Desktop.bat</code> to sync laptops, PCs & phones in real time.
                  </p>
                </div>
              ) : (
                <div className="device-roster">
                  {liveDevices.map((d) => {
                    const isSelf = d.deviceId === devicePrefs.deviceId;
                    const owner = room.users[d.userId];
                    const pal = ACCENT_PALETTES[owner.accent]?.hex || '#e6b85c';
                    return (
                      <div key={d.deviceId} className="device-roster-row">
                        <div className="device-roster-id">
                          <span className="device-type-icon" style={{ color: pal }}>
                            {renderDeviceIcon(d.deviceClass)}
                          </span>
                          <div>
                            <div className="device-roster-name">
                              {d.deviceName} {isSelf && <span className="you-tag">THIS</span>}
                            </div>
                            <div className="muted-tiny">
                              {d.browserLabel} · {d.deviceClass} · live
                            </div>
                          </div>
                        </div>

                        <div className="device-roster-controls">
                          <select
                            className="field-select-sm"
                            value={d.userId}
                            onChange={(e) => onAssignRemoteUser(d.deviceId, e.target.value as 'userA' | 'userB')}
                            aria-label={`Assign user for ${d.deviceName}`}
                          >
                            <option value="userA">{room.users.userA.name}</option>
                            <option value="userB">{room.users.userB.name}</option>
                          </select>
                          <select
                            className="field-select-sm"
                            value={d.activeInterface}
                            onChange={(e) =>
                              onAssignRemoteInterface(d.deviceId, e.target.value as InterfaceMode)
                            }
                            aria-label={`Assign interface for ${d.deviceName}`}
                          >
                            {INTERFACE_MODES.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.shortName}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'profiles' && (
            <div className="profiles-grid">
              {renderUserCard('userA')}
              {renderUserCard('userB')}
            </div>
          )}

          {tab === 'pair' && (
            <div className="pair-layout">
              <div className="qr-box">
                {qrSvg ? (
                  <div className="qr-svg-wrap" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                ) : (
                  <div className="qr-placeholder">Generating QR…</div>
                )}
                <span className="muted-tiny">Scan with phone camera on same Wi-Fi</span>
              </div>

              <div className="pair-details">
                <div className="field-label">Expedition Room Code</div>
                <form
                  className="inline-add-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onChangeRoomId(roomInput);
                  }}
                >
                  <input
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    placeholder="SUMMIT-101"
                  />
                  <button type="submit" style={{ backgroundColor: accent, color: '#11141b' }}>
                    Join
                  </button>
                </form>

                <div className="field-label">Pairing URL</div>
                {pairingInfo.urls.length > 1 && (
                  <select
                    className="field-select"
                    value={selectedUrlIdx}
                    onChange={(e) => setSelectedUrlIdx(Number(e.target.value))}
                  >
                    {pairingInfo.urls.map((u, idx) => (
                      <option key={u} value={idx}>
                        {u}
                      </option>
                    ))}
                  </select>
                )}
                <div className="pair-url-row">
                  <code>{pairUrl}</code>
                  <button type="button" className="ctrl-btn" onClick={handleCopy} title="Copy link">
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                  <button type="button" className="ctrl-btn" onClick={onRefreshPairing} title="Refresh LAN IPs">
                    <RefreshCw size={14} />
                  </button>
                </div>
                <p className="muted-tiny">
                  Tip: Open this URL on your phone & tap <strong>Add to Home Screen</strong> to install as a full-screen mobile app. On Windows/Mac Edge or Chrome, click the Install icon in the address bar for a standalone desktop app!
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="modal-dev-footer">
          <strong>PomoDora</strong> · Developed by <strong>NRMT</strong> · © 2026 All Rights Reserved
        </div>
      </div>
    </div>
  );
};
