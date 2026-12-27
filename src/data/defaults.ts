import type { AudioMixSettings, RoomState, TimerConfig, TimerState } from '../types/state';

export function createDefaultTimerConfig(): TimerConfig {
  return {
    presetId: 'classic-summit',
    focusMinutes: 50,
    breakMinutes: 10,
    rounds: 3,
    preStartSeconds: 5,
    includeFinalBreak: true,
    autoAdvance: true,
  };
}

export function createDefaultTimerState(updatedBy = 'local'): TimerState {
  return {
    status: 'ready',
    config: createDefaultTimerConfig(),
    elapsedMs: 0,
    startedAtMs: null,
    rev: 1,
    updatedBy,
    updatedAtMs: Date.now(),
  };
}

export function createDefaultRoomState(roomId = 'SUMMIT-101'): RoomState {
  const now = Date.now();
  return {
    roomId,
    roomName: 'Sea to Summit Basecamp',
    syncMode: 'shared',
    sharedWorldId: 'sea-to-summit',
    sharedTimer: createDefaultTimerState('local'),
    userTimers: {
      userA: createDefaultTimerState('userA'),
      userB: createDefaultTimerState('userB'),
    },
    users: {
      userA: {
        id: 'userA',
        name: 'Explorer',
        initials: 'EX',
        accent: 'summit-gold',
        statusText: 'Deep focus expedition',
        defaultInterface: 'diorama',
        deviceInterfaces: {
          desktop: 'diorama',
          tablet: 'dashboard',
          mobile: 'companion',
        },
        worldId: 'sea-to-summit',
        clockStyle: 'thin-sans',
        hudPosition: 'top-left',
        showMapLabels: true,
        showPartnerOrb: true,
        receivePings: true,
        breathingGuide: true,
      },
      userB: {
        id: 'userB',
        name: 'Voyager',
        initials: 'VY',
        accent: 'glacier-teal',
        statusText: 'Climbing steadily',
        defaultInterface: 'minimal',
        deviceInterfaces: {
          desktop: 'split',
          tablet: 'diorama',
          mobile: 'companion',
        },
        worldId: 'sea-to-summit',
        clockStyle: 'serif',
        hudPosition: 'top-left',
        showMapLabels: true,
        showPartnerOrb: true,
        receivePings: true,
        breathingGuide: true,
      },
    },
    devices: [],
    tasks: [
      {
        id: 'seed-1',
        text: 'Pick your #1 deep-work goal for Leg 1',
        done: false,
        scope: 'shared',
        legIndex: 0,
        createdAtMs: now,
      },
      {
        id: 'seed-2',
        text: 'Push past the valley up to the West Ridge',
        done: false,
        scope: 'userA',
        legIndex: 1,
        createdAtMs: now + 1,
      },
      {
        id: 'seed-3',
        text: 'Review notes & wrap up cleanly at the Summit',
        done: false,
        scope: 'shared',
        legIndex: 2,
        createdAtMs: now + 2,
      },
    ],
    notes: {
      shared: '',
      userA: '',
      userB: '',
    },
    journal: [],
    rev: 1,
    updatedAtMs: now,
  };
}

export const DEFAULT_AUDIO_MIX: AudioMixSettings = {
  masterVolume: 0.65,
  muted: false,
  channels: {
    brown: 0.72,
    pink: 0,
    white: 0,
    surf: 0.14,
    rain: 0,
    wind: 0,
    campfire: 0,
  },
  cueStyle: 'harmonica',
  cueVolume: 0.7,
  countdownTaps: true,
  keySounds: true,
};
