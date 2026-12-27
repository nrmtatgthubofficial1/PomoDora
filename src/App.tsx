import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { FloatingPings } from './components/FloatingPings';
import { TopDock } from './components/TopDock';
import { AudioMixerDrawer } from './components/panels/AudioMixerDrawer';
import { JournalDrawer } from './components/panels/JournalDrawer';
import { SettingsDrawer } from './components/panels/SettingsDrawer';
import { SyncHubModal } from './components/panels/SyncHubModal';
import { TasksDrawer } from './components/panels/TasksDrawer';
import { TutorialModal } from './components/panels/TutorialModal';
import { WriterDrawer } from './components/panels/WriterDrawer';
import { CompanionView } from './components/views/CompanionView';
import { DashboardView } from './components/views/DashboardView';
import { DioramaView } from './components/views/DioramaView';
import { MinimalView } from './components/views/MinimalView';
import { SplitView } from './components/views/SplitView';
import { ACCENT_PALETTES, INTERFACE_MODES, SESSION_PRESETS } from './data/presets';
import {
  clearCustomWallpaper,
  loadCustomWallpaper,
  readFileAsDataUrl,
  saveCustomWallpaper,
} from './utils/customWallpapers';
import { WORLD_LIST, WORLDS } from './data/worlds';
import { useSyncRoom } from './hooks/useSyncRoom';
import type {
  AudioMixSettings,
  FloatingPing,
  InterfaceMode,
  LocalDevicePrefs,
  NoiseChannelId,
  PingKind,
  WorldId,
} from './types/state';
import { requestWakeLock, sendLocalNotification, triggerHaptic } from './utils/device';
import {
  hasSeenTutorial,
  loadAudioMix,
  loadDevicePrefs,
  markTutorialSeen,
  saveAudioMix,
  saveDevicePrefs,
} from './utils/storage';
import { deriveTimerSnapshot, formatClock } from './utils/timerMath';

type OpenPanel = null | 'sync' | 'audio' | 'writer' | 'tasks' | 'journal' | 'settings' | 'tutorial';

function getInitialRoomId(): string {
  if (typeof window === 'undefined') return 'SUMMIT-101';
  const params = new URLSearchParams(window.location.search);
  const q = params.get('room');
  return q ? q.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24) || 'SUMMIT-101' : 'SUMMIT-101';
}

export const App: React.FC = () => {
  const [roomId, setRoomId] = useState<string>(getInitialRoomId);
  const [devicePrefs, setDevicePrefs] = useState<LocalDevicePrefs>(() => loadDevicePrefs());
  const [audioMix, setAudioMix] = useState<AudioMixSettings>(() => loadAudioMix());
  const [openPanel, setOpenPanel] = useState<OpenPanel>(() => (hasSeenTutorial() ? null : 'tutorial'));
  const [pings, setPings] = useState<FloatingPing[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [pipActive, setPipActive] = useState(false);
  const [customWallpaper, setCustomWallpaper] = useState<{ dataUrl: string; name: string } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const lastTapSecRef = useRef<number | null>(null);
  const loggedCompletionRef = useRef<string | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const pipWinRef = useRef<Window | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateDevicePrefs = useCallback((patch: Partial<LocalDevicePrefs>) => {
    setDevicePrefs((prev) => {
      const next = { ...prev, ...patch };
      saveDevicePrefs(next);
      return next;
    });
  }, []);

  const handlePingReceived = useCallback(
    (ping: FloatingPing) => {
      setPings((prev) => [...prev.slice(-4), ping]);
      if (devicePrefs.hapticsEnabled) triggerHaptic([14, 30, 14]);
      window.setTimeout(() => {
        setPings((prev) => prev.filter((item) => item.id !== ping.id));
      }, 4800);
    },
    [devicePrefs.hapticsEnabled]
  );

  const handleRemoteInterfaceAssigned = useCallback(
    (mode: InterfaceMode, fromName: string) => {
      updateDevicePrefs({ pinnedInterface: mode });
      const meta = INTERFACE_MODES.find((m) => m.id === mode);
      showToast(`${fromName} switched this device to ${meta?.name || mode}`);
    },
    [showToast, updateDevicePrefs]
  );

  const handleRemoteUserAssigned = useCallback(
    (userId: 'userA' | 'userB') => {
      updateDevicePrefs({ userId });
      showToast(`This device is now assigned to ${userId === 'userA' ? 'Profile 1' : 'Profile 2'}`);
    },
    [showToast, updateDevicePrefs]
  );

  const {
    room,
    status: connectionStatus,
    serverOffsetMs,
    latencyMs,
    pairingInfo,
    deviceClass,
    fetchPairingInfo,
    sendDeviceUpdate,
    timerAction,
    updateRoomMeta,
    updateUserProfile,
    assignRemoteDeviceInterface,
    assignRemoteDeviceUser,
    setTasks,
    updateNote,
    addJournalEntry,
    sendPing,
  } = useSyncRoom({
    roomId,
    devicePrefs,
    onRemoteInterfaceAssigned: handleRemoteInterfaceAssigned,
    onRemoteUserAssigned: handleRemoteUserAssigned,
    onPingReceived: handlePingReceived,
  });

  // Load user's custom 4K wallpaper from IndexedDB on startup
  useEffect(() => {
    void loadCustomWallpaper().then((saved) => {
      if (saved) setCustomWallpaper(saved);
    });
  }, []);

  // High-precision local UI ticker synchronized with server clock offset
  useEffect(() => {
    const id = window.setInterval(() => setTickNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const nowServerMs = tickNow + serverOffsetMs;
  const activeUser = room.users[devicePrefs.userId] || room.users.userA;
  const partnerUser = devicePrefs.userId === 'userA' ? room.users.userB : room.users.userA;
  const activePalette = ACCENT_PALETTES[activeUser.accent] || ACCENT_PALETTES['summit-gold'];
  const partnerPalette = ACCENT_PALETTES[partnerUser.accent] || ACCENT_PALETTES['glacier-teal'];

  // Resolve adaptive interface: explicit device pin -> user's device-class layout -> default interface
  const activeInterface: InterfaceMode =
    devicePrefs.pinnedInterface ||
    activeUser.deviceInterfaces[deviceClass] ||
    activeUser.defaultInterface ||
    'diorama';

  // Resolve active world
  const activeWorldId: WorldId = devicePrefs.worldOverride || activeUser.worldId || room.sharedWorldId || 'sea-to-summit';
  const activeWorld = WORLDS[activeWorldId] || WORLDS['sea-to-summit'];
  const worldA = WORLDS[room.users.userA.worldId] || WORLDS['sea-to-summit'];
  const worldB = WORLDS[room.users.userB.worldId] || WORLDS['sea-to-summit'];

  // Active & partner timer snapshots
  const timerAObj = room.syncMode === 'shared' ? room.sharedTimer : room.userTimers.userA;
  const timerBObj = room.syncMode === 'shared' ? room.sharedTimer : room.userTimers.userB;
  const snapA = useMemo(() => deriveTimerSnapshot(timerAObj, worldA, nowServerMs), [timerAObj, worldA, nowServerMs]);
  const snapB = useMemo(() => deriveTimerSnapshot(timerBObj, worldB, nowServerMs), [timerBObj, worldB, nowServerMs]);

  const activeTimerObj = devicePrefs.userId === 'userA' ? timerAObj : timerBObj;
  const activeSnapshot = devicePrefs.userId === 'userA' ? snapA : snapB;
  const partnerSnapshot = devicePrefs.userId === 'userA' ? snapB : snapA;

  // Report device metadata updates back to room server
  useEffect(() => {
    if (connectionStatus === 'online') {
      sendDeviceUpdate(activeInterface, devicePrefs, deviceClass);
    }
  }, [activeInterface, devicePrefs.deviceName, devicePrefs.userId, devicePrefs.pinnedInterface, deviceClass, connectionStatus, sendDeviceUpdate]);

  // Keep ambient audio engine synced to play state & user mix (with subtle break ducking)
  useEffect(() => {
    const shouldPlay =
      activeSnapshot.status === 'running' &&
      (activeSnapshot.phase === 'focus' || activeSnapshot.phase === 'break' || activeSnapshot.phase === 'prestart');
    const duckFactor = activeSnapshot.phase === 'break' ? 0.62 : 1.0;
    soundEngine.applyMix(audioMix, shouldPlay, duckFactor);
  }, [audioMix, activeSnapshot.status, activeSnapshot.phase]);

  // 5-tap countdown cues + phase-transition harmonica chord + notifications + journal auto-log
  useEffect(() => {
    const currPhase = activeSnapshot.phase;
    const isRunning = activeSnapshot.status === 'running';

    // 5 gentle countdown taps before phase end
    if (
      isRunning &&
      audioMix.countdownTaps &&
      !audioMix.muted &&
      (currPhase === 'prestart' || currPhase === 'focus' || currPhase === 'break') &&
      activeSnapshot.secondsUntilPhaseEnd >= 1 &&
      activeSnapshot.secondsUntilPhaseEnd <= 5
    ) {
      if (lastTapSecRef.current !== activeSnapshot.secondsUntilPhaseEnd) {
        lastTapSecRef.current = activeSnapshot.secondsUntilPhaseEnd;
        soundEngine.playCountdownTap(audioMix.cueVolume);
      }
    } else if (activeSnapshot.secondsUntilPhaseEnd > 6) {
      lastTapSecRef.current = null;
    }

    // Phase boundary transition cue
    if (prevPhaseRef.current && prevPhaseRef.current !== currPhase && isRunning) {
      if (currPhase === 'focus') {
        if (!audioMix.muted) soundEngine.playTransitionCue(audioMix.cueStyle, 'focus', audioMix.cueVolume);
        if (devicePrefs.hapticsEnabled) triggerHaptic([20, 40, 20]);
        if (devicePrefs.notificationsEnabled) {
          sendLocalNotification('Focus Leg Started', `${activeWorld.name} · ${activeSnapshot.subStatusText}`);
        }
      } else if (currPhase === 'break') {
        const isFinal = activeSnapshot.currentLegIndex >= activeTimerObj.config.rounds - 1;
        if (!audioMix.muted) {
          soundEngine.playTransitionCue(audioMix.cueStyle, isFinal ? 'summit' : 'break', audioMix.cueVolume);
        }
        if (devicePrefs.hapticsEnabled) triggerHaptic([35, 60, 35]);
        if (devicePrefs.notificationsEnabled) {
          sendLocalNotification(
            isFinal ? 'Summit Reached!' : 'Break Time',
            activeSnapshot.subStatusText
          );
        }
      }
    }

    // Auto-log expedition completion once per timer run
    if (currPhase === 'completed' && prevPhaseRef.current !== 'completed') {
      const completionKey = `${activeTimerObj.rev}-${activeTimerObj.updatedAtMs}`;
      if (loggedCompletionRef.current !== completionKey) {
        loggedCompletionRef.current = completionKey;
        if (!audioMix.muted) soundEngine.playTransitionCue(audioMix.cueStyle, 'summit', audioMix.cueVolume);
        const presetMeta = SESSION_PRESETS.find((p) => p.id === activeTimerObj.config.presetId);
        addJournalEntry({
          id: `j-${Date.now()}`,
          userId: room.syncMode === 'shared' ? 'both' : devicePrefs.userId,
          worldId: activeWorld.id,
          presetName: presetMeta?.name || 'Custom Climb',
          focusMinutes: activeTimerObj.config.focusMinutes * activeTimerObj.config.rounds,
          roundsCompleted: activeTimerObj.config.rounds,
          peakElevation: activeWorld.peakElevation,
          metricUnit: activeWorld.metricUnit,
          note: `Reached ${activeWorld.waypoints[activeWorld.waypoints.length - 1].shortLabel}.`,
          completedAtMs: Date.now(),
        });
        showToast(`Summit reached! Saved to Expedition Logbook.`);
      }
    }

    prevPhaseRef.current = currPhase;
  }, [
    activeSnapshot.phase,
    activeSnapshot.status,
    activeSnapshot.secondsUntilPhaseEnd,
    activeSnapshot.currentLegIndex,
    activeSnapshot.subStatusText,
    activeTimerObj,
    activeWorld,
    audioMix,
    devicePrefs.hapticsEnabled,
    devicePrefs.notificationsEnabled,
    devicePrefs.userId,
    room.syncMode,
    addJournalEntry,
    showToast,
  ]);

  // Document title reflects live timer cleanly in browser/desktop tab
  useEffect(() => {
    const timeStr = formatClock(activeSnapshot.displayMs);
    document.title =
      activeSnapshot.status === 'running'
        ? `${timeStr} · ${activeSnapshot.phaseLabel} — PomoDora`
        : 'PomoDora — 4K Diorama Pomodoro by NRMT';
  }, [activeSnapshot.displayMs, activeSnapshot.phaseLabel, activeSnapshot.status]);

  // Wake Lock API so phone / laptop stays awake while focusing
  useEffect(() => {
    let cancelled = false;
    const manage = async () => {
      if (devicePrefs.wakeLockEnabled && activeSnapshot.status === 'running') {
        if (!wakeLockRef.current) {
          const lock = await requestWakeLock();
          if (cancelled && lock) void lock.release();
          else wakeLockRef.current = lock;
        }
      } else if (wakeLockRef.current) {
        void wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    };
    void manage();
    return () => {
      cancelled = true;
    };
  }, [devicePrefs.wakeLockEnabled, activeSnapshot.status]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleTogglePlay = useCallback(() => {
    soundEngine.unlock();
    if (devicePrefs.hapticsEnabled) triggerHaptic(14);
    timerAction('toggle');
  }, [devicePrefs.hapticsEnabled, timerAction]);

  const handleReset = useCallback(() => {
    soundEngine.unlock();
    timerAction('reset');
  }, [timerAction]);

  const handleSkip = useCallback(() => {
    soundEngine.unlock();
    timerAction('skip');
  }, [timerAction]);

  const handleSeekMs = useCallback(
    (ms: number) => {
      soundEngine.unlock();
      timerAction('seek', undefined, { elapsedMs: ms });
    },
    [timerAction]
  );

  const handleNudgeMinutes = useCallback(
    (deltaMin: number) => {
      soundEngine.unlock();
      const target = Math.max(0, Math.min(activeSnapshot.totalDurationMs, activeSnapshot.elapsedMs + deltaMin * 60000));
      timerAction('seek', undefined, { elapsedMs: target });
      showToast(`${deltaMin > 0 ? '+' : ''}${deltaMin}m`);
    },
    [activeSnapshot.elapsedMs, activeSnapshot.totalDurationMs, showToast, timerAction]
  );

  const handleSelectWorld = useCallback(
    (wid: WorldId, applySuggestedAudio = false) => {
      setCustomWallpaper(null);
      void clearCustomWallpaper();
      updateDevicePrefs({ worldOverride: null });
      updateUserProfile(devicePrefs.userId, { worldId: wid });
      const meta = WORLDS[wid];
      if (applySuggestedAudio && meta?.suggestedAudio) {
        setAudioMix((prev) => {
          const resetChannels = {
            brown: 0,
            pink: 0,
            white: 0,
            surf: 0,
            rain: 0,
            wind: 0,
            campfire: 0,
          };
          const next = { ...prev, channels: { ...resetChannels, ...meta.suggestedAudio } };
          saveAudioMix(next);
          return next;
        });
      }
      showToast(`${meta?.name || wid} · 4K UHD`);
    },
    [devicePrefs.userId, showToast, updateDevicePrefs, updateUserProfile]
  );

  const handleCycleWorld = useCallback(() => {
    const idx = WORLD_LIST.findIndex((w) => w.id === activeWorldId);
    const next = WORLD_LIST[(idx + 1) % WORLD_LIST.length];
    handleSelectWorld(next.id, false);
  }, [activeWorldId, handleSelectWorld]);

  const handleUploadCustomWallpaper = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        await saveCustomWallpaper(dataUrl, file.name);
        setCustomWallpaper({ dataUrl, name: file.name });
        showToast(`Loaded custom wallpaper: ${file.name}`);
      } catch {
        showToast('Could not load wallpaper image.');
      }
    },
    [showToast]
  );

  const handleClearCustomWallpaper = useCallback(() => {
    setCustomWallpaper(null);
    void clearCustomWallpaper();
    showToast('Returned to built-in 4K world');
  }, [showToast]);

  const handleUpdateAudio = useCallback((patch: Partial<AudioMixSettings>) => {
    soundEngine.unlock();
    setAudioMix((prev) => {
      const next = { ...prev, ...patch };
      saveAudioMix(next);
      return next;
    });
  }, []);

  const handleUpdateChannel = useCallback((ch: NoiseChannelId, val: number) => {
    soundEngine.unlock();
    setAudioMix((prev) => {
      const next = { ...prev, muted: false, channels: { ...prev.channels, [ch]: val } };
      saveAudioMix(next);
      return next;
    });
  }, []);

  const handleToggleChannel = useCallback((ch: NoiseChannelId) => {
    soundEngine.unlock();
    setAudioMix((prev) => {
      const cur = prev.channels[ch] || 0;
      const next = { ...prev, muted: false, channels: { ...prev.channels, [ch]: cur > 0.05 ? 0 : 0.62 } };
      saveAudioMix(next);
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleRequestNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      showToast('Notifications are not supported in this browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    updateDevicePrefs({ notificationsEnabled: perm === 'granted' });
    showToast(perm === 'granted' ? 'Notifications enabled!' : 'Notifications declined.');
  }, [showToast, updateDevicePrefs]);

  // Document Picture-in-Picture mini floating window (Edge/Chrome desktop)
  const supportsPiP = typeof window !== 'undefined' && 'documentPictureInPicture' in window;
  const handleTogglePiP = useCallback(async () => {
    const pipApi = (window as unknown as { documentPictureInPicture?: { requestWindow(opts: { width: number; height: number }): Promise<Window> } }).documentPictureInPicture;
    if (!pipApi) return;
    if (pipWinRef.current && !pipWinRef.current.closed) {
      pipWinRef.current.close();
      pipWinRef.current = null;
      setPipActive(false);
      return;
    }
    try {
      const win = await pipApi.requestWindow({ width: 260, height: 140 });
      pipWinRef.current = win;
      setPipActive(true);
      win.document.body.style.cssText =
        'margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0e1726;color:#f8fafc;font-family:Inter,system-ui,sans-serif;cursor:pointer;user-select:none;';
      win.document.body.innerHTML = `<div id="ph" style="font-size:10px;letter-spacing:.26em;color:${activePalette.hex};margin-bottom:4px"></div><div id="cl" style="font-size:44px;font-weight:200;font-variant-numeric:tabular-nums"></div><div id="sub" style="font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.55);margin-top:4px"></div>`;
      win.document.body.onclick = () => handleTogglePlay();
      win.addEventListener('pagehide', () => {
        setPipActive(false);
        pipWinRef.current = null;
      });
    } catch {
      showToast('Mini window blocked by browser.');
    }
  }, [activePalette.hex, handleTogglePlay, showToast]);

  useEffect(() => {
    const win = pipWinRef.current;
    if (!pipActive || !win || win.closed) return;
    const ph = win.document.getElementById('ph');
    const cl = win.document.getElementById('cl');
    const sub = win.document.getElementById('sub');
    if (ph) ph.textContent = activeSnapshot.phaseLabel;
    if (cl) cl.textContent = formatClock(activeSnapshot.displayMs);
    if (sub) sub.textContent = `${activeWorld.metricLabel} ${activeSnapshot.elevation} ${activeWorld.metricUnit}`;
  }, [pipActive, activeSnapshot, activeWorld]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        if (e.key === 'Escape') setOpenPanel(null);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          handleTogglePlay();
          break;
        case 'r':
          handleReset();
          break;
        case 'n':
          handleSkip();
          break;
        case 'm':
          handleUpdateAudio({ muted: !audioMix.muted });
          break;
        case 'f':
          handleToggleFullscreen();
          break;
        case 'h':
          updateDevicePrefs({ hideChrome: !devicePrefs.hideChrome });
          break;
        case 'w':
          setOpenPanel((p) => (p === 'writer' ? null : 'writer'));
          break;
        case 't':
          setOpenPanel((p) => (p === 'tasks' ? null : 'tasks'));
          break;
        case 'j':
          setOpenPanel((p) => (p === 'journal' ? null : 'journal'));
          break;
        case 's':
          setOpenPanel((p) => (p === 'settings' ? null : 'settings'));
          break;
        case 'd':
          setOpenPanel((p) => (p === 'sync' ? null : 'sync'));
          break;
        case 'g':
          handleCycleWorld();
          break;
        case 'a':
          setOpenPanel((p) => (p === 'audio' ? null : 'audio'));
          break;
        case '?':
          setOpenPanel((p) => (p === 'tutorial' ? null : 'tutorial'));
          break;
        case 'escape':
          setOpenPanel(null);
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    audioMix.muted,
    devicePrefs.hideChrome,
    handleCycleWorld,
    handleReset,
    handleSkip,
    handleToggleFullscreen,
    handleTogglePlay,
    handleUpdateAudio,
    updateDevicePrefs,
  ]);

  const handleSelectInterface = useCallback(
    (mode: InterfaceMode) => {
      updateDevicePrefs({ pinnedInterface: mode });
    },
    [updateDevicePrefs]
  );

  const handleChangeRoomId = useCallback(
    (nextId: string) => {
      const cleaned = nextId.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24) || 'SUMMIT-101';
      setRoomId(cleaned);
      const url = new URL(window.location.href);
      url.searchParams.set('room', cleaned);
      window.history.replaceState({}, '', url.toString());
      showToast(`Joined room ${cleaned}`);
    },
    [showToast]
  );

  const handleSendPing = useCallback(
    (kind: PingKind, text: string, toUserId: 'all' | 'userA' | 'userB' = 'all') => {
      sendPing(kind, text, activePalette.hex, toUserId);
      showToast(`Sent: ${text}`);
    },
    [activePalette.hex, sendPing, showToast]
  );

  // MediaSession lock-screen controls (mobile & desktop keyboards)
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${activeSnapshot.phaseLabel} · ${activeWorld.name}`,
        artist: `${activeSnapshot.elevation} ${activeWorld.metricUnit} · PomoDora by NRMT`,
      });
      navigator.mediaSession.setActionHandler('play', () => timerAction('start'));
      navigator.mediaSession.setActionHandler('pause', () => timerAction('pause'));
      navigator.mediaSession.setActionHandler('nexttrack', () => timerAction('skip'));
    } catch {
      // ignore unsupported handlers
    }
  }, [activeSnapshot.phaseLabel, activeSnapshot.elevation, activeWorld, timerAction]);

  const partnerOrbProgress =
    room.syncMode === 'independent' && activeUser.showPartnerOrb ? partnerSnapshot.trailProgress : null;

  return (
    <main className="app-shell">
      <TopDock
        activeInterface={activeInterface}
        onSelectInterface={handleSelectInterface}
        activeUser={activeUser}
        accentColor={activePalette.hex}
        deviceClass={deviceClass}
        connectionStatus={connectionStatus}
        connectedCount={room.devices.length || 1}
        isMuted={audioMix.muted}
        hideChrome={devicePrefs.hideChrome}
        isFullscreen={isFullscreen}
        onToggleMute={() => handleUpdateAudio({ muted: !audioMix.muted })}
        onToggleHideChrome={() => updateDevicePrefs({ hideChrome: !devicePrefs.hideChrome })}
        onToggleFullscreen={handleToggleFullscreen}
        onCycleWorld={handleCycleWorld}
        onOpenPanel={(p) => setOpenPanel(p)}
        onQuickCheer={() => handleSendPing('cheer', 'Keep climbing!')}
        onTogglePiP={handleTogglePiP}
        supportsPiP={supportsPiP}
      />

      {activeInterface === 'diorama' && (
        <DioramaView
          world={activeWorld}
          customImageUrl={customWallpaper?.dataUrl || null}
          snapshot={activeSnapshot}
          user={activeUser}
          accentColor={activePalette.hex}
          accentRgb={activePalette.rgb}
          partnerProgress={partnerOrbProgress}
          partnerColor={partnerPalette.hex}
          partnerName={partnerUser.name}
          hideChrome={devicePrefs.hideChrome}
          breathingPattern={devicePrefs.breathingPattern}
          onTogglePlay={handleTogglePlay}
          onReset={handleReset}
          onSkip={handleSkip}
          onSeekMs={handleSeekMs}
          onNudgeMinutes={handleNudgeMinutes}
        />
      )}

      {activeInterface === 'minimal' && (
        <MinimalView
          world={activeWorld}
          snapshot={activeSnapshot}
          user={activeUser}
          accentColor={activePalette.hex}
          breathingPattern={devicePrefs.breathingPattern}
          hideChrome={devicePrefs.hideChrome}
          onTogglePlay={handleTogglePlay}
          onReset={handleReset}
          onSkip={handleSkip}
          onSeekMs={handleSeekMs}
        />
      )}

      {activeInterface === 'dashboard' && (
        <DashboardView
          world={activeWorld}
          snapshot={activeSnapshot}
          user={activeUser}
          accentColor={activePalette.hex}
          accentRgb={activePalette.rgb}
          partnerProgress={partnerOrbProgress}
          partnerColor={partnerPalette.hex}
          partnerName={partnerUser.name}
          tasks={room.tasks}
          noteContent={room.notes[devicePrefs.userId] || ''}
          audioMix={audioMix}
          devices={room.devices}
          onTogglePlay={handleTogglePlay}
          onReset={handleReset}
          onSkip={handleSkip}
          onSeekMs={handleSeekMs}
          onSetTasks={setTasks}
          onUpdateNote={(val) => updateNote(devicePrefs.userId, val)}
          onUpdateAudio={handleUpdateAudio}
          onUpdateChannel={handleUpdateChannel}
          onOpenSync={() => setOpenPanel('sync')}
          onQuickCheer={() => handleSendPing('cheer', 'Keep climbing!')}
        />
      )}

      {activeInterface === 'companion' && (
        <CompanionView
          world={activeWorld}
          snapshot={activeSnapshot}
          user={activeUser}
          accentColor={activePalette.hex}
          tasks={room.tasks}
          audioMix={audioMix}
          onTogglePlay={handleTogglePlay}
          onReset={handleReset}
          onSkip={handleSkip}
          onNudgeMinutes={handleNudgeMinutes}
          onToggleChannel={handleToggleChannel}
          onToggleMute={() => handleUpdateAudio({ muted: !audioMix.muted })}
          onToggleTask={(id) => setTasks(room.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))}
          onSendPing={(kind, text) => handleSendPing(kind, text)}
          onOpenSync={() => setOpenPanel('sync')}
        />
      )}

      {activeInterface === 'split' && (
        <SplitView
          syncMode={room.syncMode}
          userA={room.users.userA}
          userB={room.users.userB}
          snapA={snapA}
          snapB={snapB}
          worldA={worldA}
          worldB={worldB}
          activeUserId={devicePrefs.userId}
          devices={room.devices}
          onTimerAction={(action, target) => {
            soundEngine.unlock();
            timerAction(action, target);
          }}
          onToggleSyncMode={(mode) => updateRoomMeta({ syncMode: mode })}
          onSendPing={(kind, text, toUserId) => handleSendPing(kind, text, toUserId)}
          onOpenSync={() => setOpenPanel('sync')}
        />
      )}

      <FloatingPings pings={pings} />
      {toast && <div className="toast-pill">{toast}</div>}

      <SyncHubModal
        open={openPanel === 'sync'}
        onClose={() => setOpenPanel(null)}
        room={room}
        roomId={roomId}
        connectionStatus={connectionStatus}
        latencyMs={latencyMs}
        pairingInfo={pairingInfo}
        devicePrefs={devicePrefs}
        deviceClass={deviceClass}
        onChangeRoomId={handleChangeRoomId}
        onUpdateRoomMeta={updateRoomMeta}
        onUpdateLocalDevice={updateDevicePrefs}
        onUpdateUserProfile={updateUserProfile}
        onAssignRemoteInterface={assignRemoteDeviceInterface}
        onAssignRemoteUser={assignRemoteDeviceUser}
        onRefreshPairing={() => void fetchPairingInfo()}
        onQuickCheer={(toUserId) => handleSendPing('cheer', 'Keep climbing!', toUserId)}
      />

      <AudioMixerDrawer
        open={openPanel === 'audio'}
        onClose={() => setOpenPanel(null)}
        audioMix={audioMix}
        accentColor={activePalette.hex}
        onUpdateAudio={handleUpdateAudio}
        onUpdateChannel={handleUpdateChannel}
      />

      <WriterDrawer
        open={openPanel === 'writer'}
        onClose={() => setOpenPanel(null)}
        room={room}
        userId={devicePrefs.userId}
        accentColor={activePalette.hex}
        keySounds={audioMix.keySounds}
        wordGoal={devicePrefs.wordGoal}
        onUpdateNote={updateNote}
        onToggleKeySounds={() => handleUpdateAudio({ keySounds: !audioMix.keySounds })}
        onUpdateWordGoal={(goal) => updateDevicePrefs({ wordGoal: goal })}
      />

      <TasksDrawer
        open={openPanel === 'tasks'}
        onClose={() => setOpenPanel(null)}
        tasks={room.tasks}
        userId={devicePrefs.userId}
        rounds={activeTimerObj.config.rounds}
        currentLegIndex={activeSnapshot.currentLegIndex}
        accentColor={activePalette.hex}
        onSetTasks={setTasks}
      />

      <JournalDrawer
        open={openPanel === 'journal'}
        onClose={() => setOpenPanel(null)}
        entries={room.journal}
        activeUserId={devicePrefs.userId}
        activeWorldId={activeWorld.id}
        accentColor={activePalette.hex}
        onAddEntry={addJournalEntry}
      />

      <SettingsDrawer
        open={openPanel === 'settings'}
        onClose={() => setOpenPanel(null)}
        config={activeTimerObj.config}
        totalDurationMs={activeSnapshot.totalDurationMs}
        elapsedMs={activeSnapshot.elapsedMs}
        user={activeUser}
        worldId={activeWorld.id}
        customWallpaperName={customWallpaper?.name || null}
        accentColor={activePalette.hex}
        activeInterface={activeInterface}
        devicePrefs={devicePrefs}
        onConfigureTimer={(cfg) => timerAction('configure', undefined, { config: cfg })}
        onSeekMs={handleSeekMs}
        onSelectWorld={handleSelectWorld}
        onUploadCustomWallpaper={(f) => void handleUploadCustomWallpaper(f)}
        onClearCustomWallpaper={handleClearCustomWallpaper}
        onSelectInterface={handleSelectInterface}
        onUpdateUser={(patch) => updateUserProfile(devicePrefs.userId, patch)}
        onUpdateDevicePrefs={updateDevicePrefs}
        onRequestNotifications={() => void handleRequestNotifications()}
        onOpenTutorial={() => setOpenPanel('tutorial')}
      />

      <TutorialModal
        open={openPanel === 'tutorial'}
        onClose={() => {
          markTutorialSeen();
          setOpenPanel(null);
        }}
        accentColor={activePalette.hex}
        onOpenSync={() => {
          markTutorialSeen();
          setOpenPanel('sync');
        }}
        onOpenSettings={() => {
          markTutorialSeen();
          setOpenPanel('settings');
        }}
      />
    </main>
  );
};

export default App;
