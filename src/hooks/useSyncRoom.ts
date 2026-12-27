import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultRoomState } from '../data/defaults';
import type {
  DeviceClass,
  FloatingPing,
  InterfaceMode,
  JournalEntry,
  LocalDevicePrefs,
  PairingInfo,
  PingKind,
  RoomState,
  SyncMode,
  TaskItem,
  TimerConfig,
  UserProfile,
  WorldId,
} from '../types/state';
import { detectDeviceClass, getBrowserLabel } from '../utils/device';
import { loadCachedRoom, saveCachedRoom } from '../utils/storage';

export type ConnectionStatus = 'connecting' | 'online' | 'offline';

interface UseSyncRoomArgs {
  roomId: string;
  devicePrefs: LocalDevicePrefs;
  onRemoteInterfaceAssigned: (mode: InterfaceMode, fromName: string) => void;
  onRemoteUserAssigned: (userId: 'userA' | 'userB') => void;
  onPingReceived: (ping: FloatingPing) => void;
}

function getTotalDurationMsLocal(config: TimerConfig): number {
  const pre = Math.max(0, config.preStartSeconds) * 1000;
  const focus = Math.max(1, config.focusMinutes) * 60 * 1000;
  const brk = Math.max(0, config.breakMinutes) * 1000 * 60;
  const breakCount = config.includeFinalBreak ? config.rounds : Math.max(0, config.rounds - 1);
  return pre + config.rounds * focus + breakCount * brk;
}

const ENV_SYNC_URL = (import.meta.env.VITE_SYNC_URL || '').trim().replace(/\/+$/, '');

function resolveEndpoints(): { apiBase: string; wsUrl: string; isExternal: boolean } {
  if (ENV_SYNC_URL) {
    const httpBase = ENV_SYNC_URL
      .replace(/^wss:\/\//i, 'https://')
      .replace(/^ws:\/\//i, 'http://')
      .replace(/\/ws$/i, '');
    const wsBase = httpBase
      .replace(/^https:\/\//i, 'wss://')
      .replace(/^http:\/\//i, 'ws://');
    return { apiBase: httpBase, wsUrl: `${wsBase}/ws`, isExternal: true };
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return {
    apiBase: '',
    wsUrl: `${protocol}//${window.location.host}/ws`,
    isExternal: false,
  };
}

function isLikelyStaticHost(): boolean {
  if (ENV_SYNC_URL) return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host.endsWith('.github.io') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.pages.dev')
  );
}

export function useSyncRoom({
  roomId,
  devicePrefs,
  onRemoteInterfaceAssigned,
  onRemoteUserAssigned,
  onPingReceived,
}: UseSyncRoomArgs) {
  const normalizedRoom = (roomId || 'SUMMIT-101').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24) || 'SUMMIT-101';

  const [room, setRoom] = useState<RoomState>(() => loadCachedRoom(normalizedRoom));
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [pairingInfo, setPairingInfo] = useState<PairingInfo>({
    port: typeof window !== 'undefined' && window.location.port ? Number(window.location.port) : 4173,
    lanIps: [],
    urls:
      typeof window !== 'undefined'
        ? [`${window.location.origin}${window.location.pathname.replace(/\/$/, '')}`]
        : ['http://localhost:4173'],
    clientsCount: 1,
    roomsCount: 1,
    uptimeSec: 0,
    online: false,
  });
  const [deviceClass, setDeviceClass] = useState<DeviceClass>(() => detectDeviceClass());

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<number | null>(null);
  const retryCount = useRef(0);
  const prefsRef = useRef(devicePrefs);
  const dcRef = useRef(deviceClass);
  const onInterfaceRef = useRef(onRemoteInterfaceAssigned);
  const onUserRef = useRef(onRemoteUserAssigned);
  const onPingRef = useRef(onPingReceived);

  prefsRef.current = devicePrefs;
  dcRef.current = deviceClass;
  onInterfaceRef.current = onRemoteInterfaceAssigned;
  onUserRef.current = onRemoteUserAssigned;
  onPingRef.current = onPingReceived;

  // Track responsive viewport changes for automatic device-class interface switching
  useEffect(() => {
    const handleResize = () => {
      const next = detectDeviceClass();
      setDeviceClass(next);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const fetchPairingInfo = useCallback(async () => {
    const shareBase = `${window.location.origin}${window.location.pathname.replace(/\/$/, '')}`;
    if (isLikelyStaticHost()) {
      setPairingInfo((prev) => ({
        ...prev,
        urls: [shareBase],
        online: false,
      }));
      return;
    }
    try {
      const { apiBase } = resolveEndpoints();
      const res = await fetch(`${apiBase}/api/info`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setPairingInfo({ ...data, online: true });
    } catch {
      setPairingInfo((prev) => ({
        ...prev,
        urls: [shareBase],
        online: false,
      }));
    }
  }, []);

  const sendRaw = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // Load cached state when roomId changes
  useEffect(() => {
    setRoom(loadCachedRoom(normalizedRoom) || createDefaultRoomState(normalizedRoom));
  }, [normalizedRoom]);

  // Persist room cache locally for seamless offline-first startup
  useEffect(() => {
    saveCachedRoom(room);
  }, [room]);

  // WebSocket lifecycle with static-host detection & exponential backoff reconnect
  useEffect(() => {
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const { wsUrl } = resolveEndpoints();
      setStatus((prev) => (prev === 'online' ? 'online' : 'connecting'));

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        setStatus('offline');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        retryCount.current = 0;
        setStatus('online');
        const p = prefsRef.current;
        ws.send(
          JSON.stringify({
            type: 'join',
            roomId: normalizedRoom,
            deviceId: p.deviceId,
            deviceName: p.deviceName,
            deviceClass: dcRef.current,
            userId: p.userId,
            pinnedInterface: p.pinnedInterface,
            browserLabel: getBrowserLabel(),
          })
        );
        ws.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));
        void fetchPairingInfo();
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (typeof msg.serverNow === 'number') {
          setServerOffsetMs(msg.serverNow - Date.now());
        }
        if (msg.type === 'pong' && typeof msg.clientTime === 'number') {
          setLatencyMs(Math.max(1, Math.round((Date.now() - msg.clientTime) / 2)));
        } else if (msg.type === 'joined' || msg.type === 'room:state') {
          if (msg.room) {
            setRoom(msg.room);
          }
        } else if (msg.type === 'notes:updated') {
          setRoom((prev) => ({
            ...prev,
            notes: { ...prev.notes, [msg.scope]: msg.content },
            rev: msg.rev || prev.rev + 1,
          }));
        } else if (msg.type === 'device:interface_assigned') {
          onInterfaceRef.current(msg.interfaceMode, msg.fromName || 'Partner');
        } else if (msg.type === 'device:user_assigned') {
          onUserRef.current(msg.userId);
        } else if (msg.type === 'ping:received' && msg.ping) {
          onPingRef.current(msg.ping);
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setStatus('offline');
        const delay = Math.min(8000, 900 * Math.pow(1.5, retryCount.current));
        retryCount.current += 1;
        reconnectTimer.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    const startSync = async () => {
      // On pure static hosts (GitHub Pages / Netlify / Vercel without VITE_SYNC_URL),
      // stay cleanly in offline-first Solo mode with zero console WebSocket errors.
      if (isLikelyStaticHost()) {
        setStatus('offline');
        void fetchPairingInfo();
        return;
      }
      // Probe /api/health once before opening WS when using same-origin server
      const { apiBase, isExternal } = resolveEndpoints();
      if (!isExternal) {
        try {
          const probe = await fetch(`${apiBase}/api/health`, { cache: 'no-store' });
          if (!probe.ok || disposed) {
            if (!disposed) setStatus('offline');
            return;
          }
        } catch {
          if (!disposed) setStatus('offline');
          return;
        }
      }
      if (!disposed) connect();
    };

    void startSync();
    const pingLoop = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));
      }
    }, 15000);

    return () => {
      disposed = true;
      clearInterval(pingLoop);
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [normalizedRoom, fetchPairingInfo]);

  // Sync device metadata whenever user switches profile, device name, layout, or viewport class
  const sendDeviceUpdate = useCallback(
    (activeInterface: InterfaceMode, prefs: LocalDevicePrefs, dc: DeviceClass) => {
      sendRaw({
        type: 'device:update',
        deviceName: prefs.deviceName,
        userId: prefs.userId,
        deviceClass: dc,
        pinnedInterface: prefs.pinnedInterface,
        activeInterface,
      });
    },
    [sendRaw]
  );

  // Timer actions with optimistic local update for offline resilience
  const timerAction = useCallback(
    (
      action: 'start' | 'pause' | 'toggle' | 'reset' | 'skip' | 'seek' | 'configure' | 'complete',
      target?: 'shared' | 'userA' | 'userB',
      payload?: Record<string, unknown>
    ) => {
      const resolvedTarget = target || (room.syncMode === 'shared' ? 'shared' : devicePrefs.userId);
      const sent = sendRaw({
        type: 'timer:action',
        target: resolvedTarget,
        action,
        payload,
      });
      if (!sent) {
        // Pure local offline fallback
        const now = Date.now() + serverOffsetMs;
        setRoom((prev) => {
          const next = structuredClone(prev);
          const t = resolvedTarget === 'shared' ? next.sharedTimer : next.userTimers[resolvedTarget];
          const totalMs = getTotalDurationMsLocal(t.config);
          const currentElapsed =
            t.status === 'running' && t.startedAtMs
              ? Math.min(totalMs, t.elapsedMs + Math.max(0, now - t.startedAtMs))
              : t.elapsedMs;

          if (action === 'start') {
            t.elapsedMs = currentElapsed >= totalMs ? 0 : currentElapsed;
            t.status = 'running';
            t.startedAtMs = now;
          } else if (action === 'pause') {
            t.elapsedMs = currentElapsed;
            t.startedAtMs = null;
            t.status = currentElapsed >= totalMs ? 'completed' : 'paused';
          } else if (action === 'toggle') {
            if (t.status === 'running') {
              t.elapsedMs = currentElapsed;
              t.startedAtMs = null;
              t.status = 'paused';
            } else {
              t.elapsedMs = currentElapsed >= totalMs ? 0 : currentElapsed;
              t.startedAtMs = now;
              t.status = 'running';
            }
          } else if (action === 'reset') {
            t.status = 'ready';
            t.elapsedMs = 0;
            t.startedAtMs = null;
          } else if (action === 'seek') {
            const targetMs = Math.max(0, Math.min(totalMs, Number(payload?.elapsedMs || 0)));
            t.elapsedMs = targetMs;
            if (targetMs >= totalMs) {
              t.status = 'completed';
              t.startedAtMs = null;
            } else if (t.status === 'running') {
              t.startedAtMs = now;
            } else {
              t.status = targetMs === 0 ? 'ready' : 'paused';
              t.startedAtMs = null;
            }
          } else if (action === 'skip') {
            const pre = Math.max(0, t.config.preStartSeconds) * 1000;
            const focus = Math.max(1, t.config.focusMinutes) * 60 * 1000;
            const brk = Math.max(0, t.config.breakMinutes) * 60 * 1000;
            const bounds: number[] = [];
            let cur = 0;
            if (pre > 0) {
              cur += pre;
              bounds.push(cur);
            }
            for (let i = 0; i < t.config.rounds; i++) {
              cur += focus;
              bounds.push(cur);
              if (brk > 0 && (i < t.config.rounds - 1 || t.config.includeFinalBreak)) {
                cur += brk;
                bounds.push(cur);
              }
            }
            const nx = bounds.find((b) => b > currentElapsed + 300);
            if (nx === undefined || nx >= totalMs) {
              t.elapsedMs = totalMs;
              t.status = 'completed';
              t.startedAtMs = null;
            } else {
              t.elapsedMs = nx;
              t.startedAtMs = t.status === 'running' ? now : null;
              if (t.status !== 'running') t.status = 'paused';
            }
          } else if (action === 'configure' && payload?.config) {
            t.config = { ...(payload.config as TimerConfig) };
            t.status = 'ready';
            t.elapsedMs = 0;
            t.startedAtMs = null;
          } else if (action === 'complete') {
            t.elapsedMs = totalMs;
            t.status = 'completed';
            t.startedAtMs = null;
          }
          t.rev += 1;
          next.rev += 1;
          return next;
        });
      }
    },
    [devicePrefs.userId, room.syncMode, sendRaw, serverOffsetMs]
  );

  const updateRoomMeta = useCallback(
    (patch: { roomName?: string; syncMode?: SyncMode; sharedWorldId?: WorldId }) => {
      setRoom((prev) => ({ ...prev, ...patch, rev: prev.rev + 1 }));
      sendRaw({ type: 'room:update_meta', ...patch });
    },
    [sendRaw]
  );

  const updateUserProfile = useCallback(
    (userId: 'userA' | 'userB', patch: Partial<UserProfile>) => {
      setRoom((prev) => {
        const nextUser = { ...prev.users[userId], ...patch };
        if (patch.deviceInterfaces) {
          nextUser.deviceInterfaces = {
            ...prev.users[userId].deviceInterfaces,
            ...patch.deviceInterfaces,
          };
        }
        return {
          ...prev,
          users: { ...prev.users, [userId]: nextUser },
          rev: prev.rev + 1,
        };
      });
      sendRaw({ type: 'user:update', userId, patch });
    },
    [sendRaw]
  );

  const assignRemoteDeviceInterface = useCallback(
    (targetDeviceId: string, interfaceMode: InterfaceMode) => {
      sendRaw({ type: 'device:set_interface', targetDeviceId, interfaceMode });
    },
    [sendRaw]
  );

  const assignRemoteDeviceUser = useCallback(
    (targetDeviceId: string, userId: 'userA' | 'userB') => {
      sendRaw({ type: 'device:set_user', targetDeviceId, userId });
    },
    [sendRaw]
  );

  const setTasks = useCallback(
    (tasks: TaskItem[]) => {
      setRoom((prev) => ({ ...prev, tasks, rev: prev.rev + 1 }));
      sendRaw({ type: 'tasks:set', tasks });
    },
    [sendRaw]
  );

  const updateNote = useCallback(
    (scope: 'shared' | 'userA' | 'userB', content: string) => {
      setRoom((prev) => ({
        ...prev,
        notes: { ...prev.notes, [scope]: content },
        rev: prev.rev + 1,
      }));
      sendRaw({ type: 'notes:update', scope, content });
    },
    [sendRaw]
  );

  const addJournalEntry = useCallback(
    (entry: JournalEntry) => {
      setRoom((prev) => ({
        ...prev,
        journal: [entry, ...prev.journal].slice(0, 200),
        rev: prev.rev + 1,
      }));
      sendRaw({ type: 'journal:add', entry });
    },
    [sendRaw]
  );

  const sendPing = useCallback(
    (kind: PingKind, text: string, color: string, toUserId: 'all' | 'userA' | 'userB' = 'all') => {
      const sent = sendRaw({ type: 'ping:send', kind, text, color, toUserId });
      if (!sent) {
        onPingRef.current({
          id: `local-${Date.now()}`,
          fromUserId: devicePrefs.userId,
          fromName: room.users[devicePrefs.userId]?.name || 'You',
          toUserId,
          kind,
          text,
          color,
          createdAtMs: Date.now(),
        });
      }
    },
    [devicePrefs.userId, room.users, sendRaw]
  );

  return {
    room,
    roomId: normalizedRoom,
    status,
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
  };
}
