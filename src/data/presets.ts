import type {
  AccentPaletteId,
  ClockStyle,
  InterfaceMode,
  NoiseChannelId,
  SessionPreset,
} from '../types/state';

export const SESSION_PRESETS: SessionPreset[] = [
  {
    id: 'classic-summit',
    name: 'Classic Summit',
    description: '3 × 50/10 — the original 3-hour journey',
    focusMinutes: 50,
    breakMinutes: 10,
    rounds: 3,
    preStartSeconds: 5,
    includeFinalBreak: true,
  },
  {
    id: 'pomodoro-sprint',
    name: 'Ridge Sprint',
    description: '4 × 25/5 — classic agile Pomodoro',
    focusMinutes: 25,
    breakMinutes: 5,
    rounds: 4,
    preStartSeconds: 5,
    includeFinalBreak: true,
  },
  {
    id: 'deep-expedition',
    name: 'Deep Expedition',
    description: '2 × 90/20 — ultradian deep-work climb',
    focusMinutes: 90,
    breakMinutes: 20,
    rounds: 2,
    preStartSeconds: 5,
    includeFinalBreak: true,
  },
  {
    id: 'quick-ascent',
    name: 'Quick Ascent',
    description: '3 × 15/3 — gentle momentum starter',
    focusMinutes: 15,
    breakMinutes: 3,
    rounds: 3,
    preStartSeconds: 5,
    includeFinalBreak: true,
  },
  {
    id: 'demo-preview',
    name: 'Demo Trail',
    description: '3 × 1/0.5 — fast 4-min preview climb',
    focusMinutes: 1,
    breakMinutes: 1,
    rounds: 3,
    preStartSeconds: 3,
    includeFinalBreak: true,
  },
];

export interface AccentPalette {
  id: AccentPaletteId;
  name: string;
  hex: string;
  rgb: string;
  softBg: string;
}

export const ACCENT_PALETTES: Record<AccentPaletteId, AccentPalette> = {
  'summit-gold': {
    id: 'summit-gold',
    name: 'Summit Gold',
    hex: '#e6b85c',
    rgb: '230, 184, 92',
    softBg: 'rgba(230, 184, 92, 0.16)',
  },
  'glacier-teal': {
    id: 'glacier-teal',
    name: 'Glacier Teal',
    hex: '#67d4c8',
    rgb: '103, 212, 200',
    softBg: 'rgba(103, 212, 200, 0.16)',
  },
  'alpenglow-rose': {
    id: 'alpenglow-rose',
    name: 'Alpenglow Rose',
    hex: '#f09aa2',
    rgb: '240, 154, 162',
    softBg: 'rgba(240, 154, 162, 0.16)',
  },
  'forest-sage': {
    id: 'forest-sage',
    name: 'Forest Sage',
    hex: '#92cf9d',
    rgb: '146, 207, 157',
    softBg: 'rgba(146, 207, 157, 0.16)',
  },
  'midnight-violet': {
    id: 'midnight-violet',
    name: 'Twilight Iris',
    hex: '#b3a1f7',
    rgb: '179, 161, 247',
    softBg: 'rgba(179, 161, 247, 0.16)',
  },
  'amber-ember': {
    id: 'amber-ember',
    name: 'Amber Ember',
    hex: '#f09d5e',
    rgb: '240, 157, 94',
    softBg: 'rgba(240, 157, 94, 0.16)',
  },
};

export const ACCENT_LIST = Object.values(ACCENT_PALETTES);

export interface InterfaceMeta {
  id: InterfaceMode;
  name: string;
  shortName: string;
  description: string;
  bestFor: string;
}

export const INTERFACE_MODES: InterfaceMeta[] = [
  {
    id: 'diorama',
    name: 'Sea to Summit Diorama',
    shortName: 'Diorama',
    description: 'Full-bleed painted world with top-left thin clock, trail & ambient FX',
    bestFor: 'Desktop / TV / Tablet',
  },
  {
    id: 'minimal',
    name: 'Pure Zen Minimal',
    shortName: 'Zen',
    description: 'Oversized calm clock floating over dusk-to-dawn ambient gradient',
    bestFor: 'Zero distraction',
  },
  {
    id: 'dashboard',
    name: 'Expedition Cockpit',
    shortName: 'Cockpit',
    description: 'Split desk workspace: map preview, tasks, writer, sound mixer & devices',
    bestFor: 'Laptop / PC',
  },
  {
    id: 'companion',
    name: 'Pocket Remote',
    shortName: 'Remote',
    description: 'Thumb-friendly circular arc, giant controls, quick sounds & cheers',
    bestFor: 'Mobile / Side screen',
  },
  {
    id: 'split',
    name: 'Duo Arena',
    shortName: 'Duo',
    description: 'Side-by-side live view of both users, progress trails & silent pings',
    bestFor: 'Two users together',
  },
];

export const CLOCK_STYLES: Array<{ id: ClockStyle; name: string; fontFamily: string; weight: number }> = [
  { id: 'thin-sans', name: 'Thin Geometric', fontFamily: "'Jost', 'Inter', system-ui, sans-serif", weight: 200 },
  { id: 'serif', name: 'Editorial Serif', fontFamily: "'Cormorant Garamond', Georgia, serif", weight: 300 },
  { id: 'mono', name: 'Mono Telemetry', fontFamily: "'IBM Plex Mono', ui-monospace, monospace", weight: 300 },
  { id: 'rounded', name: 'Clean Sans', fontFamily: "'Inter', system-ui, sans-serif", weight: 300 },
];

export const NOISE_CHANNELS: Array<{ id: NoiseChannelId; label: string; hint: string }> = [
  { id: 'brown', label: 'Brown Noise', hint: 'Warm deep focus rumble' },
  { id: 'pink', label: 'Pink Noise', hint: 'Balanced velvet static' },
  { id: 'white', label: 'White Noise', hint: 'Crisp masking hiss' },
  { id: 'surf', label: 'Ocean Surf', hint: 'Slow rolling shoreline waves' },
  { id: 'rain', label: 'Soft Rain', hint: 'Gentle alpine drizzle' },
  { id: 'wind', label: 'Ridge Wind', hint: 'Airy high-altitude breeze' },
  { id: 'campfire', label: 'Campfire', hint: 'Subtle hearth crackle' },
];

export const BREAK_PROMPTS = [
  'Drop your shoulders and soften your jaw.',
  'Look at something 20 feet away for 20 seconds.',
  'Take a slow sip of water.',
  'Roll your neck gently from left to right.',
  'Stand up, stretch both arms overhead, exhale long.',
  'Close your eyes and notice five distant sounds.',
];
