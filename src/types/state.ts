export type WorldId =
  | 'sea-to-summit'
  | 'surface-to-abyss'
  | 'basecamp-to-orbit'
  | 'volcano-caldera'
  | 'canyon-to-mesa'
  | 'dolomites-peaks'
  | 'cloud-archipelago'
  | 'glacier-aurora'
  | 'bamboo-sanctuary';

export type WorldCategory = 'all' | 'alpine' | 'nature' | 'water' | 'cosmic' | 'fantasy';

export type AmbientParticleKind =
  | 'spindrift'
  | 'bubbles'
  | 'stardust'
  | 'fireflies'
  | 'dust'
  | 'snow'
  | 'cloudmotes'
  | 'embers';

export type InterfaceMode = 'diorama' | 'minimal' | 'dashboard' | 'companion' | 'split';

export type DeviceClass = 'desktop' | 'tablet' | 'mobile';

export type SyncMode = 'shared' | 'independent';

export type AccentPaletteId =
  | 'summit-gold'
  | 'glacier-teal'
  | 'alpenglow-rose'
  | 'forest-sage'
  | 'midnight-violet'
  | 'amber-ember';

export type ClockStyle = 'thin-sans' | 'serif' | 'mono' | 'rounded';

export type HudPosition = 'top-left' | 'top-right' | 'center' | 'bottom-left';

export type CueStyle = 'harmonica' | 'bowl' | 'chime' | 'silent';

export type NoiseChannelId = 'brown' | 'pink' | 'white' | 'surf' | 'rain' | 'wind' | 'campfire';

export type TimerStatus = 'ready' | 'running' | 'paused' | 'completed';

export type PingKind = 'wave' | 'cheer' | 'break' | 'focus' | 'summit';

export interface WaypointDef {
  id: string;
  label: string;
  shortLabel: string;
  elevation: number;
  x: number; // normalized 0..1 on diorama canvas
  y: number; // normalized 0..1 on diorama canvas
  labelOffsetX?: number;
  labelOffsetY?: number;
  labelAlign?: 'left' | 'center' | 'right';
}

export interface Point2D {
  x: number;
  y: number;
}

export interface WorldConfig {
  id: WorldId;
  name: string;
  tagline: string;
  category: Exclude<WorldCategory, 'all'>;
  resolutionLabel: string;
  imageUrl: string;
  thumbUrl?: string;
  metricLabel: string; // ALTITUDE | DEPTH | ELEVATION
  metricUnit: string;  // M | KM
  startElevation: number;
  peakElevation: number;
  defaultAccent: string;
  particleKind: AmbientParticleKind;
  suggestedAudio: Partial<Record<NoiseChannelId, number>>;
  waypoints: WaypointDef[]; // 4 primary waypoints for 3-leg classic journey
  /** Detailed spline control points normalized 0..1, grouped into 3 focus legs (0->1, 1->2, 2->3). */
  routeSegments: [Point2D[], Point2D[], Point2D[]];
  /** Optional river/stream/waterfall/aurora highlight curves for ambient code animation. */
  waterCurves?: Point2D[][];
  surfCurves?: Point2D[][];
  auroraCurves?: Point2D[][];
  lakeRegions?: Array<{ x: number; y: number; rx: number; ry: number }>;
  spindriftOrigin?: { x: number; y: number; dirX: number; dirY: number };
  themeColors: {
    baseBg: string;
    duskTint: string;
    nightTint: string;
    dawnTint: string;
    glowRgb: string;
    minimalDusk: [string, string, string];
    minimalNight: [string, string, string];
    minimalDawn: [string, string, string];
  };
}

export interface SessionPreset {
  id: string;
  name: string;
  description: string;
  focusMinutes: number;
  breakMinutes: number;
  rounds: number;
  preStartSeconds: number;
  includeFinalBreak: boolean;
}

export interface TimerConfig {
  presetId: string;
  focusMinutes: number;
  breakMinutes: number;
  rounds: number;
  preStartSeconds: number;
  includeFinalBreak: boolean;
  autoAdvance: boolean;
}

export interface TimerState {
  status: TimerStatus;
  config: TimerConfig;
  /** Elapsed milliseconds along the full journey timeline when paused/stopped or at startedAt */
  elapsedMs: number;
  /** Authoritative server epoch ms when current running stretch began (null if not running) */
  startedAtMs: number | null;
  /** Monotonic revision for conflict resolution */
  rev: number;
  updatedBy: string;
  updatedAtMs: number;
}

export interface UserProfile {
  id: 'userA' | 'userB';
  name: string;
  initials: string;
  accent: AccentPaletteId;
  customColor?: string;
  statusText: string;
  defaultInterface: InterfaceMode;
  deviceInterfaces: Record<DeviceClass, InterfaceMode>;
  worldId: WorldId;
  clockStyle: ClockStyle;
  hudPosition: HudPosition;
  showMapLabels: boolean;
  showPartnerOrb: boolean;
  receivePings: boolean;
  breathingGuide: boolean;
}

export interface ConnectedDevice {
  deviceId: string;
  userId: 'userA' | 'userB';
  deviceName: string;
  deviceClass: DeviceClass;
  activeInterface: InterfaceMode;
  pinnedInterface: InterfaceMode | null;
  connectedAtMs: number;
  lastSeenMs: number;
  pingMs: number;
  browserLabel: string;
}

export interface TaskItem {
  id: string;
  text: string;
  done: boolean;
  scope: 'shared' | 'userA' | 'userB';
  legIndex: number; // 0..rounds-1, or -1 for any
  createdAtMs: number;
}

export interface JournalEntry {
  id: string;
  userId: 'userA' | 'userB' | 'both';
  worldId: WorldId;
  presetName: string;
  focusMinutes: number;
  roundsCompleted: number;
  peakElevation: number;
  metricUnit: string;
  note: string;
  completedAtMs: number;
}

export interface FloatingPing {
  id: string;
  fromUserId: 'userA' | 'userB';
  fromName: string;
  toUserId: 'all' | 'userA' | 'userB';
  kind: PingKind;
  text: string;
  color: string;
  createdAtMs: number;
}

export interface RoomState {
  roomId: string;
  roomName: string;
  syncMode: SyncMode;
  sharedWorldId: WorldId;
  sharedTimer: TimerState;
  userTimers: Record<'userA' | 'userB', TimerState>;
  users: Record<'userA' | 'userB', UserProfile>;
  devices: ConnectedDevice[];
  tasks: TaskItem[];
  notes: {
    shared: string;
    userA: string;
    userB: string;
  };
  journal: JournalEntry[];
  rev: number;
  updatedAtMs: number;
}

export interface AudioMixSettings {
  masterVolume: number; // 0..1
  muted: boolean;
  channels: Record<NoiseChannelId, number>; // 0..1
  cueStyle: CueStyle;
  cueVolume: number; // 0..1
  countdownTaps: boolean;
  keySounds: boolean;
}

export interface LocalDevicePrefs {
  deviceId: string;
  deviceName: string;
  userId: 'userA' | 'userB';
  pinnedInterface: InterfaceMode | null;
  worldOverride: WorldId | null;
  wakeLockEnabled: boolean;
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
  breathingPattern: 'box' | '4-7-8' | 'calm';
  wordGoal: number;
  hideChrome: boolean;
}

export interface PairingInfo {
  port: number;
  lanIps: string[];
  urls: string[];
  clientsCount: number;
  roomsCount: number;
  uptimeSec: number;
  online: boolean;
}

export interface TimelineSegment {
  index: number;
  type: 'prestart' | 'focus' | 'break';
  legIndex: number; // 0-based focus leg (for break, the leg just completed)
  startMs: number;
  endMs: number;
  durationMs: number;
  label: string;
  fromWaypointIndex: number;
  toWaypointIndex: number;
  startFraction: number; // 0..1 along the visual trail
  endFraction: number;   // 0..1 along the visual trail
}

export interface DerivedTimerSnapshot {
  status: TimerStatus;
  phase: 'ready' | 'prestart' | 'focus' | 'break' | 'completed';
  phaseLabel: string; // READY | FOCUS | BREAK | PAUSED | COMPLETE
  displayMs: number;  // remaining ms shown in giant clock
  elapsedMs: number;
  totalDurationMs: number;
  overallProgress: number; // 0..1 full timeline
  segmentProgress: number; // 0..1 inside active segment
  activeSegment: TimelineSegment;
  segments: TimelineSegment[]; // excluding prestart (for proportional segment bar)
  trailProgress: number; // 0..1 position along painted world path
  elevation: number;
  subStatusText: string; // STARTING IN 5 | NEXT THE LOWER LAKE | RESTING AT THE LOWER LAKE | AT THE SUMMIT
  lightingPhase: 'dusk' | 'night' | 'dawn';
  /** 0 = pure dusk, 1 = deep night, 2 = golden dawn alpenglow */
  lightingValue: number;
  preStartCountdownSec: number; // 5..1 during prestart
  secondsUntilPhaseEnd: number; // for 5-tap countdown cue
  currentLegIndex: number; // 0-based focus leg
  completedFocusLegs: number;
}
