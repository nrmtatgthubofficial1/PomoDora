import { DEFAULT_AUDIO_MIX, createDefaultRoomState } from '../data/defaults';
import type { AudioMixSettings, JournalEntry, LocalDevicePrefs, RoomState } from '../types/state';
import { detectDeviceClass, generateDeviceId, getDefaultDeviceName } from './device';

const KEY_ROOM_CACHE = 'pomodora:room:v1';
const KEY_DEVICE = 'pomodora:device:v1';
const KEY_AUDIO = 'pomodora:audio:v1';
const KEY_TUTORIAL = 'pomodora:tutorial-seen:v1';

export function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(KEY_TUTORIAL) === 'true';
  } catch {
    return false;
  }
}

export function markTutorialSeen(): void {
  try {
    localStorage.setItem(KEY_TUTORIAL, 'true');
  } catch {
    // ignore
  }
}

export function loadDevicePrefs(): LocalDevicePrefs {
  const dc = detectDeviceClass();
  const fallback: LocalDevicePrefs = {
    deviceId: generateDeviceId(),
    deviceName: getDefaultDeviceName(dc),
    userId: 'userA',
    pinnedInterface: null,
    worldOverride: null,
    wakeLockEnabled: true,
    notificationsEnabled: false,
    hapticsEnabled: true,
    breathingPattern: 'calm',
    wordGoal: 500,
    hideChrome: false,
  };
  try {
    const raw = localStorage.getItem(KEY_DEVICE);
    if (!raw) {
      localStorage.setItem(KEY_DEVICE, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveDevicePrefs(prefs: LocalDevicePrefs): void {
  try {
    localStorage.setItem(KEY_DEVICE, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function loadAudioMix(): AudioMixSettings {
  try {
    const raw = localStorage.getItem(KEY_AUDIO);
    if (!raw) return DEFAULT_AUDIO_MIX;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_AUDIO_MIX,
      ...parsed,
      channels: {
        ...DEFAULT_AUDIO_MIX.channels,
        ...(parsed.channels || {}),
      },
    };
  } catch {
    return DEFAULT_AUDIO_MIX;
  }
}

export function saveAudioMix(mix: AudioMixSettings): void {
  try {
    localStorage.setItem(KEY_AUDIO, JSON.stringify(mix));
  } catch {
    // ignore
  }
}

export function loadCachedRoom(roomId: string): RoomState {
  try {
    const raw = localStorage.getItem(`${KEY_ROOM_CACHE}:${roomId}`);
    if (!raw) return createDefaultRoomState(roomId);
    const parsed = JSON.parse(raw);
    return { ...createDefaultRoomState(roomId), ...parsed };
  } catch {
    return createDefaultRoomState(roomId);
  }
}

export function saveCachedRoom(room: RoomState): void {
  try {
    localStorage.setItem(`${KEY_ROOM_CACHE}:${room.roomId}`, JSON.stringify(room));
  } catch {
    // ignore
  }
}

export function exportJournalCsv(entries: JournalEntry[]): void {
  const header = 'Date,User,World,Preset,FocusMinutes,Rounds,PeakElevation,Unit,Note';
  const rows = entries.map((e) => {
    const date = new Date(e.completedAtMs).toISOString();
    const note = `"${(e.note || '').replace(/"/g, '""')}"`;
    return `${date},${e.userId},${e.worldId},"${e.presetName}",${e.focusMinutes},${e.roundsCompleted},${e.peakElevation},${e.metricUnit},${note}`;
  });
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pomodora-journal-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
